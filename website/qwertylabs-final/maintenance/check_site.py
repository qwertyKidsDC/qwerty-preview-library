#!/usr/bin/env python3
"""Qwerty Labs quality gate. Read-only checks against the actual site.

Run from repository root:
  python website/_maintenance/qwertylabs/check_site.py --static-only
  python website/_maintenance/qwertylabs/check_site.py
Requires: beautifulsoup4, tinycss2, playwright; axe-core for WCAG tests.
"""
from __future__ import annotations

import argparse
from collections import Counter
from contextlib import contextmanager
from datetime import datetime, timedelta
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import subprocess
import sys
import threading
from urllib.parse import unquote, urlsplit

from bs4 import BeautifulSoup
import tinycss2
from PIL import Image

COMPLETE = (
    "index.html", "kids.html", "adults.html", "teens.html", "thelab.html",
    "contact.html", "a-kids-pov.html", "kit-and-code.html",
    "kids-coding-classes.html", "coding-camp.html", "teen-coding-classes.html",
    "teen-coding-camp.html", "info/class-details.html", "info/camp-details.html",
    "info/child-safety.html", "info/privacy.html", "info/booking-terms.html", "info/code-of-conduct.html",
    "javascript-explained.html", "project-code-cloud.html", "info/pwyw.html",
    "enrol/classes.html", "enrol/camps.html",
)
PAGES = COMPLETE
# Every page is opened at each of these. "desktop-motion" repeats the desktop view
# with animation switched on; the others ask for reduced motion.
VIEWPORTS = (
    ("large-desktop", 2560, 1440), ("desktop", 1440, 900), ("desktop-motion", 1440, 900),
    ("small-desktop", 1200, 800), ("tablet", 768, 1024), ("mobile", 390, 844),
    ("narrow", 320, 640),
)
# Zoom: a window at 200% behaves like one half as wide, with everything drawn twice
# as large. Each kind of text must grow by at least this much when someone zooms in.
ZOOM_WINDOWS = ((1440, 900), (1920, 1080))
ZOOM_GROWTH = {
    "body": 1.2, ".subpage-section__copy p": 1.2, ".form-field label": 1.2,
    ".footer-card-links a": 1.2,
    # Big display lettering grows more gently, but must never shrink.
    ".hero h1": 1.0, ".hero-tagline": 1.0, ".navigation-group > a": 1.0,
}


def record(report, code, detail, blocking=True):
    report["failures" if blocking else "review"].append(
        {"code": code, "detail": detail}
    )


def check_sources(root, report):
    css_files = ("assets/css/style.css", "assets/css/mobile.css")
    css = "\n".join((root / name).read_text(encoding="utf-8") for name in css_files)
    # A no-JavaScript visit displays the hero image declared in HTML.
    # Keep the tall rocket out of every static hero fallback.
    for file in root.rglob("*.html"):
        document = BeautifulSoup(file.read_text(encoding="utf-8"), "html.parser")
        hero = document.select_one(".hero img.hero-mascots")
        if hero and "mascots/hero/rocket-control.webp" in hero.get("src", ""):
            record(report, "nojs_rocket_hero_fallback", file.name)

    cache_versions = {}
    for name in PAGES:
        file = root / name
        if not file.is_file():
            record(report, "page_missing", name)
            continue
        document = BeautifulSoup(file.read_text(encoding="utf-8"), "html.parser")
        if not document.html or document.html.get("lang") != "en-AU":
            record(report, "language", name)
        if name in COMPLETE:
            sheets = [
                urlsplit(link.get("href", "")).path
                for link in document.select('link[rel="stylesheet"]')
                if not link.get("href", "").startswith(("https:", "http:", "//"))
            ]
            if sheets != list(css_files):
                record(report, "css_files", f"{name}: {sheets}")
            cache_versions[name] = tuple(
                link.get("href", "") for link in document.select('link[rel="stylesheet"]')
                if urlsplit(link.get("href", "")).path in css_files
            )
            want_layout = "site" if name == "index.html" else "subpage"
            if document.html.get("data-layout") != want_layout:
                record(report, "layout", name)
            if document.select("[style],style"):
                record(report, "inline_css", name)
            hero = document.select_one(".hero img.hero-mascots")
            expected = hero.get("src", "") if hero else ""
            if not hero or not expected.startswith("assets/mascots/hero/") or any(
                hero.get(k) != v for k, v in
                (("src", expected), ("width", "1240"), ("height", "955"))
            ):
                record(report, "hero_asset_contract", f"{name}: {expected}")
            if any(len(document.select(t)) != 1 for t in ("header", "main", "footer", "h1")):
                record(report, "landmarks", name)
        ids = [node.get("id") for node in document.select("[id]")]
        duplicate = [k for k, v in Counter(ids).items() if v > 1]
        if duplicate:
            record(report, "duplicate_ids", f"{name}: {duplicate}")
        for node in document.select("[aria-labelledby],[aria-describedby]"):
            for attr in ("aria-labelledby", "aria-describedby"):
                for token in node.get(attr, "").split():
                    if token not in ids:
                        record(report, "aria_target", f"{name}: {token}")
        for img in document.select("img"):
            if not img.has_attr("alt"):
                record(report, "image_alt", f"{name}: {img.get('src')}")
        for node in document.select("[src],[href],[poster]"):
            for attr in ("src", "href", "poster"):
                value = node.get(attr)
                if node.name == "base":
                    continue
                if not value or value.startswith(
                    ("https:", "http:", "//", "mailto:", "tel:", "sms:", "data:", "javascript:")
                ):
                    continue
                u = urlsplit(value)
                if not u.path:
                    if u.fragment and u.fragment not in ids:
                        record(report, "local_anchor", f"{name}: {value}")
                    continue
                target = (root / unquote(u.path)).resolve()
                if not target.is_relative_to(root.resolve()):
                    record(report, "asset_escape", f"{name}: {value}")
                elif not target.is_file():
                    record(report, "missing_asset", f"{name}: {value}")
        for button in document.select("button"):
            if not button.get_text(strip=True) and not button.get("aria-label"):
                record(report, "button_name", f"{name}: unnamed button")

    # The introductory blurb precedes the photo for reading order on every
    # page, while desktop CSS may still place the photo in the left column.
    for file in root.rglob("*.html"):
        doc = BeautifulSoup(file.read_text(encoding="utf-8"), "html.parser")
        for section in doc.select(".featured-section--subpage"):
            children = [child for child in section.children if getattr(child, "name", None)]
            roles = [
                "intro" if "subpage-intro" in child.get("class", []) else
                "photo" if "photo-collage" in child.get("class", []) else ""
                for child in children
            ]
            if "intro" in roles and "photo" in roles and roles.index("intro") > roles.index("photo"):
                record(report, "intro_reading_order", file.name)

    # Mascots chosen by script.js are not named in any page, so check them here.
    script = (root / "assets/js/script.js").read_text(encoding="utf-8")
    footer_list = re.search(r"Footer fun[\s\S]*?const choices = \[([\s\S]*?)\]", script)
    footer = re.findall(r"'([\w-]+)'", footer_list.group(1)) if footer_list else []
    heroes = re.findall(r"src: '([^']+)'", script)
    if not footer or not heroes:
        record(report, "mascot_lists", "could not read the mascot lists in script.js")
    for source in heroes + [f"assets/mascots/footer/{name}.webp" for name in footer]:
        if not (root / source).is_file():
            record(report, "mascot_file_missing", source)

    if len(set(cache_versions.values())) != 1:
        record(report, "cache_version", cache_versions)
    report["css_version"] = list(next(iter(cache_versions.values()), ()))
    # Check the image bytes, not just the width/height attributes in HTML.
    for filename in sorted((root / "assets" / "mascots" / "hero").glob("*.webp")):
        with Image.open(filename) as asset:
            if asset.size != (1240, 955) or "A" not in asset.getbands():
                record(report, "hero_dimensions_or_alpha",
                       f"{filename}: {asset.size}, {asset.mode}")
    selectors = []
    invalid = []
    duplicate_properties = []
    typography_values = {}

    def walk(nodes, scope=()):
        for node in nodes:
            if node.type == "error":
                invalid.append(str(node))
            elif node.type == "at-rule" and node.content is not None:
                if node.at_keyword in ("font-face", "page", "property"):
                    declarations = tinycss2.parse_declaration_list(
                        node.content, skip_whitespace=True, skip_comments=True
                    )
                    invalid.extend(str(x) for x in declarations if x.type == "error")
                else:
                    media_scope = scope + ((node.at_keyword, tinycss2.serialize(node.prelude).strip()),)
                    walk(tinycss2.parse_rule_list(
                        node.content, skip_whitespace=True, skip_comments=True
                    ), media_scope)
            elif node.type == "qualified-rule":
                selector = tinycss2.serialize(node.prelude).strip()
                selectors.append((scope, selector))
                declarations = tinycss2.parse_declaration_list(
                    node.content, skip_whitespace=True, skip_comments=True
                )
                invalid.extend(f"{selector}: {x}" for x in declarations if x.type == "error")
                properties = Counter(d.name for d in declarations if d.type == "declaration")
                duplicate_properties.extend(
                    f"{selector}: {name}" for name, count in properties.items() if count > 1
                )
                for d in declarations:
                    if d.type == "declaration" and d.name.startswith("--text-"):
                        value = tinycss2.serialize(d.value).strip()
                        typography_values.setdefault(value, set()).add(d.name)

    walk(tinycss2.parse_stylesheet(css, skip_whitespace=True, skip_comments=True))
    if invalid:
        record(report, "css_syntax", invalid[:15])
    repeated = [
        {"scope": list(scope), "selector": selector, "count": n}
        for (scope, selector), n in Counter(selectors).items() if n > 1
    ]
    report["css"] = {"rules": len(selectors), "repeated_selectors": repeated,
                     "duplicate_properties": duplicate_properties}
    if duplicate_properties:
        record(report, "duplicate_css_properties", duplicate_properties)
    duplicate_sizes = {value: sorted(names) for value, names in typography_values.items() if len(names) > 1}
    report["css"]["duplicate_typography_values"] = duplicate_sizes
    if duplicate_sizes:
        record(report, "duplicate_typography_values", duplicate_sizes)
    if repeated:
        record(report, "css_repeat_review", repeated, blocking=False)
    # CSS usage covers every HTML page and script in this site directory,
    # including unlisted pages. Layout/WCAG gates remain scoped to
    # approved public pages; this is the selector usage inventory only.
    html_classes = set()
    for file in sorted(root.rglob("*.html")):
        doc = BeautifulSoup(file.read_text(encoding="utf-8"), "html.parser")
        for node in doc.select("[class]"):
            html_classes.update(node.get("class", []))
    script_sources = "\n".join(
        file.read_text(encoding="utf-8") for file in sorted((root / "assets" / "js").glob("*.js"))
    )
    # Pages also hold a small script in <head>, which adds the "js" class.
    inline_scripts = "\n".join(
        script.get_text()
        for file in sorted(root.rglob("*.html"))
        for script in BeautifulSoup(file.read_text(encoding="utf-8"), "html.parser").select("script:not([src])")
    )
    css_classes = set()
    for scope, selector in selectors:
        css_classes.update(re.findall(r"\.([a-zA-Z_][\w-]*)", selector))
    unused_classes = sorted(c for c in css_classes if c not in html_classes and
                            not re.search(r"(?<![\w-])" + re.escape(c) + r"(?![\w-])", script_sources + inline_scripts))
    report["css"]["unused_classes"] = unused_classes
    if unused_classes:
        record(report, "unused_css_classes", unused_classes)
    for name in ("assets/js/script.js", "assets/js/forms.js"):
        result = subprocess.run(
            ["node", "--check", str(root / name)], capture_output=True, text=True
        )
        if result.returncode:
            record(report, "javascript_syntax", f"{name}: {result.stderr}")
    # Inventory includes dynamic mascot filenames, referenced by the shared script.
    combined = "\n".join((root / name).read_text(encoding="utf-8")
                         for name in PAGES if (root / name).is_file())
    combined += css + script_sources
    image_files = [p for p in (root / "assets").rglob("*") if p.is_file() and p.suffix.lower() in {".webp", ".png", ".jpg", ".svg", ".mp4"}]
    report["asset_inventory"] = {
        "total": len(image_files),
        "not_directly_used": [
            p.relative_to(root).as_posix() for p in image_files
            if p.relative_to(root).as_posix() not in combined
            and p.name not in combined
        ],
    }


@contextmanager
def serve(root):
    class Quiet(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(root), **kwargs)
        def log_message(self, *args): pass
    server = ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()
        thread.join(timeout=5)


def layout_checks(page, view, width, report):
    """The approved layout: generous on large screens, titles on their paper."""
    state = page.evaluate("""() => {
        const sheet = document.querySelector('.cardboard-page').getBoundingClientRect();
        // The home page announcement can sit beside the page, so count its column too.
        const beside = document.querySelector('.home-messenger-rail > *');
        const right = beside ? beside.parentElement.getBoundingClientRect().right : sheet.right;
        const line = document.querySelector('.hero-tagline');
        const paper = document.querySelector('.hero-paper .paper-bg');
        return {
            page: right - sheet.left,
            window: document.documentElement.clientWidth,
            subtitle: line && paper ?
                line.getBoundingClientRect().bottom - paper.getBoundingClientRect().bottom : null,
        };
    }""")
    # Wider than a phone, the page fills at least 90% of the window, until it
    # reaches its widest size (--page-max, 1824px at the usual text size).
    if width > 760 and state["page"] < min(0.9 * state["window"], 1800):
        record(report, "wide_screen_space",
               f"{view}: page {state['page']:.0f}px in a {state['window']}px window")
    if state["subtitle"] is not None and state["subtitle"] > -4:
        record(report, "subtitle_off_paper", f"{view}: {state['subtitle']:.0f}px")


def zoom_checks(browser, url, name, report):
    for width, height in ZOOM_WINDOWS:
        sizes = []
        for zoom in (1, 1.1, 2):
            context = browser.new_context(
                viewport={"width": round(width / zoom), "height": round(height / zoom)},
                reduced_motion="reduce",
            )
            page = context.new_page()
            page.goto(url, wait_until="load")
            sizes.append(page.evaluate("""selectors => selectors.map(selector => {
                const el = document.querySelector(selector);
                return el && el.getClientRects().length ?
                    parseFloat(getComputedStyle(el).fontSize) : null;
            })""", list(ZOOM_GROWTH)))
            context.close()
        for (selector, least), normal, slight, zoomed in zip(ZOOM_GROWTH.items(), *sizes):
            # The first step of zooming must not make anything smaller on screen.
            if normal and slight and 1.1 * slight < normal - 0.15:
                record(report, "zoom_text_shrinks",
                       f"{name} {width}px at 110%: {selector} {normal:.1f}px "
                       f"shows at {1.1 * slight:.1f}px")
            if normal and zoomed and 2 * zoomed / normal < least:
                record(report, "zoom_text_growth",
                       f"{name} {width}px at 200%: {selector} grows {2 * zoomed / normal:.2f}x")


def announcement_checks(browser, origin, root, report):
    """The home announcement shows while switched on and current, then hides itself."""
    document = BeautifulSoup((root / "index.html").read_text(encoding="utf-8"), "html.parser")
    note = document.select_one("[data-home-messenger]")
    if not note:
        return
    expires = datetime.fromisoformat(note["data-expires"])
    enabled = note.get("data-enabled") == "true"
    for days, shown in ((-1, enabled), (1, False)):
        for width, height in ((1440, 900), (390, 800)):
            context = browser.new_context(
                viewport={"width": width, "height": height}, reduced_motion="reduce"
            )
            context.clock.set_fixed_time(expires + timedelta(days=days))
            page = context.new_page()
            page.goto(f"{origin}/index.html", wait_until="load")
            visible = page.locator("[data-home-messenger]").is_visible()
            if visible != shown:
                record(report, "announcement_dates",
                       f"{days:+d} day from expiry at {width}px: expected visible={shown}")
            elif shown and width >= 1200:
                # Large screens: beside the page, and still in view after scrolling.
                page.evaluate("scrollTo(0, document.documentElement.scrollHeight)")
                place = page.evaluate("""() => {
                    const note = document.querySelector('[data-home-messenger]').getBoundingClientRect();
                    const sheet = document.querySelector('.cardboard-page').getBoundingClientRect();
                    return {top: note.top, bottom: note.bottom, gap: note.left - sheet.right};
                }""")
                if place["gap"] < -1 or place["top"] < 0 or place["bottom"] > height:
                    record(report, "announcement_beside_page", place)
            context.close()


def browser_checks(root, output, report):
    from playwright.sync_api import sync_playwright
    axe = root.parents[1] / "node_modules" / "axe-core" / "axe.min.js"
    if not axe.is_file():
        record(report, "axe_not_installed", "axe-core missing: cannot verify WCAG")
    # Read the mobile whitelist from the production script, not a second
    # hard-coded list that could drift out of sync.
    source = (root / "assets/js/script.js").read_text(encoding="utf-8")
    pool_match = re.search(r"const mobileSceneIds = new Set\(\[([\s\S]*?)\]\)", source)
    mobile_scene_ids = set(re.findall(r"'([^']+)'", pool_match.group(1))) if pool_match else set()
    all_scene_ids = set(re.findall(r"\{ id: '([^']+)'", source))
    if not mobile_scene_ids or not mobile_scene_ids.issubset(all_scene_ids):
        record(report, "mobile_hero_scene_pool", sorted(mobile_scene_ids))
    measurements = []
    with serve(root) as origin, sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        for name in PAGES:
            for mode, width, height in VIEWPORTS:
                context = browser.new_context(
                    viewport={"width": width, "height": height},
                    reduced_motion="no-preference" if mode == "desktop-motion" else "reduce",
                )
                page = context.new_page()
                page_errors = []
                page.on("pageerror", lambda err: page_errors.append(str(err)))
                page.goto(f"{origin}/{name}", wait_until="load")
                page.evaluate("document.fonts.ready")
                # Off-screen images are intentionally lazy-loaded. Trigger their
                # download before classifying a file as broken.
                page.evaluate("""async () => {
                    const imgs = [...document.images];
                    imgs.forEach(img => { img.loading = 'eager'; });
                    await Promise.all(imgs.map(img => img.decode().catch(() => {})));
                }""")
                invalid_images = page.evaluate("""() => [...document.images]
                    .filter(img => img.naturalWidth === 0)
                    .map(img => img.getAttribute('src'))""")
                if invalid_images:
                    record(report, "image_load", f"{name} {mode}: {invalid_images}")
                if page_errors:
                    record(report, "script_runtime", f"{name} {mode}: {page_errors}")
                overflow = page.evaluate(
                    "document.documentElement.scrollWidth - document.documentElement.clientWidth"
                )
                if overflow > 4:
                    record(report, "horizontal_overflow", f"{name} {mode}: {overflow}px")
                layout_checks(page, f"{name} {mode}", width, report)
                if mode == "desktop":
                    evidence = page.evaluate("""() => {
                        const img = document.querySelector('.hero-mascots');
                        const next = document.querySelector('.hero + section');
                        if (!img || !next) return null;
                        const a=img.getBoundingClientRect();
                        const b=next.getBoundingClientRect();
                        return {heroImageBottom:a.bottom, nextSectionTop:b.top,
                                offset:b.top-a.bottom};
                    }""")
                    measurements.append({"page": name, "hero": evidence})
                if name == "index.html":
                    current = page.locator(".hero img.hero-mascots").get_attribute("data-hero-scene")
                    expected_pool = mobile_scene_ids if mode == "mobile" else all_scene_ids
                    if current not in expected_pool:
                        record(report, "hero_scene_viewport_pool", f"{mode}: {current}")
                if name == "index.html" and mode == "mobile":
                    layout = page.evaluate("""() => {
                        const intro = document.querySelector('.hero-description');
                        const art = document.querySelector('.hero .hero-mascots');
                        const cards = document.querySelector('.audience-cards');
                        const blurb = document.querySelector('.footer-scene__content > p');
                        const photo = document.querySelector('.footer-scene__photo');
                        const fonts = [
                            '.audience-card h2', '.project-label-text',
                            '.footer-scene__tape-text'
                        ].map(sel => getComputedStyle(
                            document.querySelector(sel)).fontSize);
                        return {
                            // The illustration contains intentional transparent padding.
                            // Its box sits close to the intro; small gaps and slight overlap are both acceptable.
                            intro_art_overlap: Math.round(
                                intro.getBoundingClientRect().bottom -
                                art.getBoundingClientRect().top),
                            art_before_cards: art.getBoundingClientRect().bottom <=
                                              cards.getBoundingClientRect().top + 2,
                            blurb_before_photo: blurb.getBoundingClientRect().bottom <=
                                                photo.getBoundingClientRect().top + 2,
                            font_sizes: fonts
                        };
                    }""")
                    if not layout["art_before_cards"]:
                        record(report, "mobile_home_hero_order", layout)
                    if not -12 <= layout["intro_art_overlap"] <= 20:
                        record(report, "mobile_home_intro_mascot_spacing", layout)
                    if not layout["blurb_before_photo"]:
                        record(report, "mobile_project_order", layout)
                    if len(set(layout["font_sizes"])) != 1:
                        record(report, "mobile_home_heading_size", layout["font_sizes"])
                if name == "index.html" and mode == "desktop":
                    headings = page.evaluate("""() => {
                        const properties = [
                            'fontFamily', 'fontSize', 'fontWeight', 'lineHeight',
                            'letterSpacing', 'textTransform', 'transform'
                        ];
                        return ['.project-label-text', '.footer-scene__tape-text']
                            .map(selector => {
                                const css = getComputedStyle(
                                    document.querySelector(selector));
                                return Object.fromEntries(properties.map(
                                    prop => [prop, css[prop]]));
                            });
                    }""")
                    if headings[0] != headings[1]:
                        record(report, "desktop_project_heading_style", headings)
                if page.locator(".featured-section--subpage .subpage-intro").count() and page.locator(
                    ".featured-section--subpage .photo-collage"
                ).count():
                    geometry = page.evaluate("""() => {
                        const intro = document.querySelector('.featured-section--subpage .subpage-intro')
                            .getBoundingClientRect();
                        const photo = document.querySelector('.featured-section--subpage .photo-collage')
                            .getBoundingClientRect();
                        return {
                            intro_bottom: intro.bottom,
                            photo_top: photo.top,
                            intro_left: intro.left,
                            photo_right: photo.right
                        };
                    }""")
                    if mode == "mobile" and geometry["intro_bottom"] > geometry["photo_top"] + 2:
                        record(report, "mobile_intro_photo_order", f"{name}: {geometry}")
                    if mode == "desktop" and geometry["photo_right"] > geometry["intro_left"] + 200:
                        record(report, "desktop_intro_photo_layout", f"{name}: {geometry}")
                screenshot = output / "screenshots" / f"{name[:-5]}-{mode}.jpg"
                screenshot.parent.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(screenshot), type="jpeg", quality=84, full_page=True, animations="disabled")
                if axe.is_file():
                    page.add_script_tag(path=str(axe))
                    violations = page.evaluate("""async () => {
                        const r = await axe.run(document, {runOnly: {type: 'tag',
                            values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
                        return r.violations.map(v=>({
                            id:v.id, impact:v.impact,
                            targets:v.nodes.slice(0,8).map(n=>n.target)}));
                    }""")
                    for v in violations:
                        blocking = v["impact"] in ("serious", "critical")
                        record(report, "axe_" + v["id"],
                               f"{name} {mode} ({v['impact']}): {v['targets']}",
                               blocking=blocking)
                # A real keyboard press, not .focus(), triggers :focus-visible.
                page.keyboard.press("Tab")
                keyboard = page.evaluate("""() => {
                    const el = document.activeElement;
                    const css = getComputedStyle(el);
                    return {skip:el.classList.contains('skip-to-content'),
                            outline:css.outlineStyle};
                }""")
                if not keyboard["skip"] or keyboard["outline"] == "none":
                    record(report, "keyboard_skip_link",
                           f"{name} {mode}: {keyboard}")
                if mode == "mobile":
                    menu = page.locator(".mobile-menu-toggle")
                    if menu.count() != 1:
                        record(report, "mobile_menu_missing", name)
                    else:
                        menu.click()
                        if menu.get_attribute("aria-expanded") != "true":
                            record(report, "mobile_menu_open", name)
                        group = page.locator(".navigation-group").first
                        heading = group.locator(".navigation-mobile-heading")
                        before_url = page.url
                        heading.click()
                        if heading.get_attribute("aria-expanded") != "true":
                            record(report, "mobile_submenu_open", name)
                        if page.url != before_url:
                            record(report, "mobile_group_unexpected_navigation", name)
                        if name == "index.html":
                            page.screenshot(
                                path=str(output / "screenshots" / "index-mobile-menu-open.jpg"),
                                type="jpeg", quality=84, animations="disabled"
                            )
                        overview = group.locator(".navigation-submenu a").first
                        if not overview.is_visible() or overview.get_attribute("href") != "kids.html":
                            record(report, "mobile_overview_link", name)
                        page.keyboard.press("Escape")
                        if heading.get_attribute("aria-expanded") != "false":
                            record(report, "mobile_submenu_escape", name)
                        page.keyboard.press("Escape")
                        if menu.get_attribute("aria-expanded") != "false":
                            record(report, "mobile_menu_escape", name)
                context.close()
            zoom_checks(browser, f"{origin}/{name}", name, report)
        announcement_checks(browser, origin, root, report)
        browser.close()
    report["browser"] = {"views": len(PAGES)*len(VIEWPORTS),
                         "hero_measurements": measurements}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2] / "qwertylabs")
    parser.add_argument("--out", type=Path, default=Path("site-quality-report"))
    parser.add_argument("--static-only", action="store_true")
    args = parser.parse_args()
    report = {"pages": list(PAGES), "failures": [], "review": []}
    check_sources(args.root.resolve(), report)
    if not args.static_only:
        browser_checks(args.root.resolve(), args.out, report)
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print("Qwerty Labs quality gate:",
          len(report["failures"]), "failures,",
          len(report["review"]), "review items")
    for item in report["failures"][:40]:
        print("FAIL", item["code"], item["detail"])
    for item in report["review"][:15]:
        print("REVIEW", item["code"], str(item["detail"])[:250])
    return 1 if report["failures"] else 0


if __name__ == "__main__":
    sys.exit(main())
