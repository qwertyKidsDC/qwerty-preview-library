#!/usr/bin/env python3
"""Browser checks for every form, using imaginary people.

Each check behaves like a visitor: press the button, read the first error,
answer that question, and press the button again until the review appears.
"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_site import serve

FORM_PAGES = (
    "enrol/classes.html", "enrol/camps.html", "contact.html", "thelab.html",
    "adults.html", "kids-coding-classes.html", "teen-coding-classes.html",
)
ENROLMENT_PAGES = ("enrol/classes.html", "enrol/camps.html")
SCREENS = ((1440, 900), (390, 844))
# No form is longer than this. Reaching it means an answer is not being accepted.
MOST_QUESTIONS = 60


def made_up_answer(field, number):
    """A different imaginary answer each time, so two contacts never match."""
    kind = field.get_attribute("type")
    if kind == "email":
        return f"person{number}@example.com"
    if kind == "tel":
        return f"0400 000 {number:03}"
    return f"Example {number}"


def answer(field, number):
    if field.get_attribute("type") in ("radio", "checkbox"):
        field.check()
    elif field.evaluate("field => field.tagName") == "SELECT":
        field.select_option(index=1)
    else:
        field.fill(made_up_answer(field, number))


def answer_until_review(page):
    """Follow the form's own error messages until it accepts the answers."""
    for number in range(MOST_QUESTIONS):
        page.locator(".form-submit").click()
        if page.locator(".form-done").is_visible():
            return number
        assert page.locator("#form-error").is_visible(), "A refused form must say why"
        field = page.locator('[aria-invalid="true"]')
        assert field.count() == 1, "Exactly one question should be marked"
        assert field.evaluate("field => field === document.activeElement"), "The marked question needs focus"
        answer(field, number)
    raise AssertionError("The form never reached its review")


def check_camp_hours(page):
    """Extended hours are offered for kids only. The hours shown follow each child's age group."""
    extended = page.locator("#extended-hours")
    kids_hours = page.locator("#kids-camp-hours")
    teen_hours = page.locator("#teens-camp-hours")
    first_child = page.locator("#child-0-camp-age")

    first_child.select_option("kids")
    assert extended.is_visible() and kids_hours.is_visible() and not teen_hours.is_visible()
    extended.check()

    first_child.select_option("teens")
    assert not extended.is_visible() and not extended.is_checked()
    assert teen_hours.is_visible() and not kids_hours.is_visible()

    page.locator("#form-add-child").click()
    page.locator("#child-1-camp-age").select_option("kids")
    assert extended.is_visible() and kids_hours.is_visible() and teen_hours.is_visible()

    page.locator("#form-remove-child").click()
    assert not extended.is_visible() and not kids_hours.is_visible()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=Path("site-quality-report"))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    root = Path(__file__).resolve().parents[2] / "qwertylabs"

    with serve(root) as origin, sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for path in FORM_PAGES:
            # Enrolment asks returning families fewer questions, so test both routes.
            families = ("new", "returning") if path in ENROLMENT_PAGES else (None,)
            for family in families:
                for width, height in SCREENS:
                    context = browser.new_context(viewport={"width": width, "height": height})
                    page = context.new_page()
                    errors, posts = [], []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.on("request", lambda request: posts.append(request.url) if request.method == "POST" else None)
                    response = page.goto(f"{origin}/{path}", wait_until="load")
                    assert response and response.ok, path
                    assert page.locator(".studio-form").is_visible(), path
                    assert page.locator("[data-form-mascot]").count() == 1, path

                    if family:
                        page.locator(f'input[name="family-type"][value="{family}"]').check()
                    if path == "enrol/camps.html":
                        check_camp_hours(page)
                    asked = answer_until_review(page)
                    assert asked, "An unfinished form must not be accepted"
                    assert not posts, "The local review must not send anything"
                    assert not errors, errors

                    name = "-".join(filter(None, (Path(path).stem, family, str(width))))
                    page.screenshot(path=str(args.out / f"form-{name}.png"), full_page=True)
                    print(f"{path} {family or ''} {width}px: review reached after {asked} answers")

                    page.locator("#form-start-again").click()
                    assert page.locator(".studio-form").is_visible(), "The form must come back"
                    context.close()
        browser.close()
    print("All form checks passed.")


if __name__ == "__main__":
    main()
