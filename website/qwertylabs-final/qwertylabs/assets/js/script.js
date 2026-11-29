/* Qwerty Labs: page behaviour.

   Every page loads this one file. Each block looks for the elements it needs and
   does nothing if they are not on that page. Without JavaScript the pages can
   still be read, and every menu link can still be reached.

   In order:
     Favicon           a different mascot in the browser tab
     Cursors           an arrow and a hand in the page's accent colour
     Announcement      the "holler" note on the home page
     Menus             mouse, keyboard, touch and phones
     Audience cards    the whole paper is clickable
     Picture frames    a slightly different tilt each visit
     Video replay      framed videos that replay on request
     Copyright year
     Newsletter        a preview only; nothing is sent
     Mascots           a shuffle bag, the hero scene and the footer mascot
*/
"use strict";

/* Pick a mascot. Any mascot. Even the tiny icon in your browser tab gets a turn. */
(() => {
  const icons = [
    "assets/design/favicon-q.png",
    "assets/design/favicon-d1.png",
    "assets/design/favicon-six-pin.png"
  ];
  const link = document.querySelector('link[rel="icon"]');
  if (link) link.href = icons[Math.floor(Math.random() * icons.length)];
})();

/* Paired cursors. One CSS theme token selects the colour, so one drawing suits
   every page. (The wordmarks are plain HTML images; they work even without
   JavaScript.) */
(() => {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const token = name => style.getPropertyValue(name).trim();
  const accent = token('--brand-accent');
  const ivory = token('--color-ivory');
  const ink = token('--color-ink');
  if (!accent || !ivory || !ink) return;

  const arrow = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="32" viewBox="0 0 26 32">
    <path d="M2 1 L2 25 L8 19 L13 29 L18 26 L13 16 L23 16 Z"
      fill="${accent}" stroke="${ivory}" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
  const hand = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="40" viewBox="0 0 36 40">
    <path d="M11 17V6a3.5 3.5 0 0 1 7 0v10-3a3.25 3.25 0 0 1 6.5 0v3-1a3.25 3.25 0 0 1 6.5 0v5h1.5a3 3 0 0 1 3 3v6.5a8 8 0 0 1-8 8H16a8 8 0 0 1-6.6-3.5L2 23.5a3.25 3.25 0 0 1 5.4-3.6L11 24Z"
      fill="${accent}" stroke="${ink}" stroke-width="2"
      stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;
  const cursor = (svg, x, y, fallback) =>
    `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y}, ${fallback}`;

  root.style.setProperty('--arrow-cursor', cursor(arrow, 2, 1, 'auto'));
  root.style.setProperty('--hand-cursor', cursor(hand, 15, 3, 'pointer'));
  root.classList.add('brand-cursor');
})();

/* Holler mascots: one announcement, one link, one expiry.
   On large screens the note waits beside the page and stays in view as you scroll.
   On smaller screens it sits between the audience cards and the featured project.
   Edit the words in index.html; set data-enabled="false" when there is no news. */
(() => {
  const note = document.querySelector('[data-home-messenger]');
  const inline = document.querySelector('[data-messenger-inline]');
  const rail = document.querySelector('[data-messenger-rail]');
  if (!note || !inline || !rail) return;
  const expires = Date.parse(note.dataset.expires || '');
  // Keep these numbers the same as the matching media query in style.css.
  const roomBeside = window.matchMedia('(min-width: 1200px) and (min-height: 420px)');
  const update = () => {
    note.hidden = note.dataset.enabled !== 'true' ||
      (Number.isFinite(expires) && Date.now() >= expires);
    // There is only one note. appendChild moves it; it does not make a copy.
    const home = !note.hidden && roomBeside.matches ? rail : inline;
    if (note.parentElement !== home) home.appendChild(note);
  };
  update();
  roomBeside.addEventListener('change', update);
  // A page restored with the Back button may be days old.
  window.addEventListener('pageshow', update);
})();

/* Menus: one pattern for mouse, keyboard, touch and screen readers.
   The HTML already holds every link and button; this script opens and closes
   them. Without it, CSS lists the links on phones and opens the desktop menus
   on hover and keyboard focus. */
(() => {
  const nav = document.querySelector('.navigation');
  const menuButton = document.querySelector('.mobile-menu-toggle');
  if (!nav || !menuButton) return;

  const groups = [...nav.querySelectorAll('.navigation-group')];
  const mobileViewport = window.matchMedia('(max-width: 760px)');
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');

  // Open one group (or none), and tell screen readers what happened.
  const setOpen = (activeGroup, show) => {
    for (const group of groups) {
      const expanded = group === activeGroup && show;
      group.classList.toggle('is-open', expanded);
      group.querySelectorAll('button[aria-expanded]').forEach(button => {
        button.setAttribute('aria-expanded', String(expanded));
      });
    }
  };

  // The whole menu, on phones.
  const setMenuOpen = show => {
    const expanded = show && mobileViewport.matches;
    nav.classList.toggle('is-menu-open', expanded);
    menuButton.setAttribute('aria-expanded', String(expanded));
    if (!expanded) setOpen(null, false);
  };

  // An event listener waits for something to happen. This one waits for a click.
  menuButton.addEventListener('click', () => {
    setMenuOpen(!nav.classList.contains('is-menu-open'));
  });

  for (const group of groups) {
    const parent = group.querySelector(':scope > a, :scope > .navigation-menu-label');
    const toggle = group.querySelector('.navigation-toggle');
    const toggleGroup = () => setOpen(group, !group.classList.contains('is-open'));

    // Phones show one full-width button per group, labelled like its link.
    const heading = document.createElement('button');
    heading.type = 'button';
    heading.className = 'navigation-mobile-heading';
    heading.classList.toggle('navigation-current', parent.classList.contains('navigation-current'));
    heading.textContent = parent.textContent.trim();
    heading.setAttribute('aria-controls', toggle.getAttribute('aria-controls'));
    heading.setAttribute('aria-expanded', 'false');
    group.prepend(heading);

    heading.addEventListener('click', toggleGroup);
    toggle.addEventListener('click', toggleGroup);

    // "Enrol" has no page of its own, so clicking its label opens the menu.
    if (parent.matches('.navigation-menu-label')) {
      parent.addEventListener('click', () => {
        if (!mobileViewport.matches) setOpen(group, true);
      });
    }

    // Desktop: open on keyboard focus (except on the arrow, which toggles) and hover.
    group.addEventListener('focusin', event => {
      if (!mobileViewport.matches && event.target !== toggle) setOpen(group, true);
    });
    // Desktop only: on phones, closing here would move the list under the
    // visitor's finger between pressing and releasing the next heading.
    group.addEventListener('focusout', event => {
      if (!mobileViewport.matches && !group.contains(event.relatedTarget)) setOpen(null, false);
    });
    group.addEventListener('mouseenter', () => {
      if (!mobileViewport.matches && canHover.matches) setOpen(group, true);
    });
    group.addEventListener('mouseleave', () => {
      if (!mobileViewport.matches && canHover.matches &&
          !group.contains(document.activeElement)) {
        setOpen(null, false);
      }
    });
  }

  document.addEventListener('pointerdown', event => {
    if (!nav.contains(event.target) && !menuButton.contains(event.target)) {
      setOpen(null, false);
      if (mobileViewport.matches) setMenuOpen(false);
    } else if (!event.target.closest('.navigation-group')) {
      setOpen(null, false);
    }
  });

  // Escape closes the open group first, then the phone menu.
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const opened = groups.find(group => group.classList.contains('is-open'));
    if (opened) {
      opened.querySelector(mobileViewport.matches
        ? '.navigation-mobile-heading' : ':scope > a, :scope > .navigation-menu-label').focus();
      setOpen(null, false);
    } else if (nav.classList.contains('is-menu-open')) {
      setMenuOpen(false);
      menuButton.focus();
    }
  });
  mobileViewport.addEventListener('change', () => setMenuOpen(false));

  // Seen by the small script in <head>: the menu is working.
  window.menuReady = true;
})();

/* Home audience cards: the heading and the arrow are real links. This also lets
   mouse and touch users click anywhere on the paper. */
(() => {
  document.querySelectorAll('.audience-cards .audience-card').forEach(card => {
    const link = card.querySelector('h2 a');
    if (!link) return;
    card.addEventListener('click', event => {
      if (!event.target.closest('a')) link.click();
    });
  });
})();

/* Picture frames: the approved framed artwork varies slightly in tilt on each
   visit. Other frames stay fixed. Every subpage shares this, and CSS supplies the
   usual angle if it does not run. */
(() => {
  for (const [selector, minimum, maximum] of [
    ['.subpage-art--clockwise', 3, 10],
    ['.subpage-art--landscape', 2, 9]
  ]) {
    document.querySelectorAll(selector).forEach(frame => {
      const angle = minimum + Math.random() * (maximum - minimum);
      frame.style.setProperty('--frame-tilt', angle.toFixed(1) + 'deg');
    });
  }
})();

/* Framed replay: one silent scroll play, silent rollover, explicit sound on supported clips.
   The poster remains visible before and after playback. */
(() => {
  const button = document.querySelector('.cloud-replay');
  const video = button?.querySelector('video');
  if (!button || !video) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  let playbackMode = null;
  let attemptId = 0;
  const idleLabel = button.getAttribute('aria-label') || 'Replay the Project Code Cloud video';
  const hasSound = button.hasAttribute('data-replay-sound');
  const playingLabel = button.dataset.stopLabel || 'Stop the Project Code Cloud video';
  const soundLabel = button.querySelector('.cloud-replay__sound-label');

  const reset = () => {
    // Invalidate any outstanding play() promise before hiding the video.
    attemptId += 1;
    video.pause();
    video.muted = true;
    try { video.currentTime = 0; }
    catch (_) { /* Media may not be ready yet. */ }
    button.classList.remove('is-playing');
    if (soundLabel) soundLabel.textContent = 'Play with sound';
    button.setAttribute('aria-label', idleLabel);
    playbackMode = null;
  };

  const play = (mode) => {
    if (playbackMode) return;
    playbackMode = mode;
    video.muted = !(hasSound && mode === 'manual');
    button.setAttribute('aria-label', hasSound && mode !== 'manual' ? idleLabel : playingLabel);
    if (soundLabel && mode === 'manual') soundLabel.textContent = 'Stop video';
    const currentAttempt = ++attemptId;
    try { video.currentTime = 0; }
    catch (_) { /* Playback will still start from the beginning. */ }
    try {
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') {
        // A late rejection must not interrupt a newer manual replay.
        attempt.catch(() => {
          if (currentAttempt === attemptId) reset();
        });
      }
    } catch (_) {
      // Older media implementations may throw instead of rejecting.
      if (currentAttempt === attemptId) reset();
    }
  };

  video.addEventListener('playing', () => {
    // Ignore a delayed media event after the viewer stops playback.
    if (!playbackMode) { video.pause(); return; }
    button.classList.add('is-playing');
  });
  video.addEventListener('ended', reset);
  video.addEventListener('error', reset);

  button.addEventListener('mouseenter', () => {
    if (canHover.matches && !prefersReducedMotion.matches) play('hover');
  });
  button.addEventListener('mouseleave', () => {
    if (playbackMode === 'hover') reset();
  });
  button.addEventListener('click', () => {
    // An intentional click on a silent preview starts the sound-enabled replay.
    if (hasSound && playbackMode && playbackMode !== 'manual') {
      reset();
      play('manual');
      return;
    }
    if (playbackMode) { reset(); return; }
    play('manual');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playbackMode) reset();
  });
  const onMotionChange = (event) => {
    if (event.matches && playbackMode && playbackMode !== 'manual') reset();
  };
  if (prefersReducedMotion.addEventListener) {
    prefersReducedMotion.addEventListener('change', onMotionChange);
  } else {
    prefersReducedMotion.addListener?.(onMotionChange);
  }

  // Only one automatic attempt per page load, after enough of the image is visible.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.45)) return;
      observer.disconnect();
      if (!prefersReducedMotion.matches) play('intro');
    }, { threshold: 0.45 });
    observer.observe(button);
  }
})();

/* Update the copyright year automatically, retaining the 2026 HTML fallback. */
(() => {
  const year = document.getElementById('copyright-year');
  if (year) year.textContent = String(new Date().getFullYear());
})();

/* Newsletter design preview: no data is stored or sent. */
document.querySelectorAll('.footer-newsletter').forEach(form => {
  const output = form.querySelector('output');
  const name = form.querySelector('input[type="text"]');
  const email = form.querySelector('input[type="email"]');
  if (!output || !name || !email) return;
  form.noValidate = true;
  let attempted = false;
  const validate = () => {
    const bad = !name.value.trim() ? name : !email.value.trim() || !email.validity.valid ? email : null;
    name.removeAttribute('aria-invalid');
    email.removeAttribute('aria-invalid');
    if (bad) {
      bad.setAttribute('aria-invalid', 'true');
      output.textContent = bad === name ? 'Please enter your name.' : 'Please check your email address.';
    } else output.textContent = '';
    return bad;
  };
  form.addEventListener('input', () => {
    if (attempted) validate();
    else output.textContent = '';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    attempted = true;
    const bad = validate();
    if (bad) { bad.focus(); return; }
    output.textContent = 'Thanks, ' + name.value.trim() + '! Email: ' + email.value.trim() + '. Preview only — nothing sent.';
    attempted = false;
  });
  form.querySelector('button').disabled = false;
});

/* A shuffle bag is like drawing cards from a hat: each mascot gets a turn.
   Random doesn't have to mean repetitive.
   Fisher–Yates shuffles the list. Session storage remembers the next card. */
function chooseMascot(choices, storageKey) {
  let saved = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(storageKey) || '{}') || {};
  } catch (_error) {
    // If storage is blocked, we can still choose a mascot.
  }

  let order = saved.order;
  let index = saved.index;
  const valid = Array.isArray(order) &&
    order.length === choices.length &&
    new Set(order).size === choices.length &&
    order.every(choice => choices.includes(choice));

  if (!valid || !Number.isInteger(index) || index < 0 || index >= choices.length) {
    order = [...choices];
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // Don't repeat the last mascot when we start a fresh shuffle.
    if (order.length > 1 && order[0] === saved.last) {
      [order[0], order[1]] = [order[1], order[0]];
    }
    index = 0;
  }

  const selected = order[index];
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({
      order, index: index + 1, last: selected
    }));
  } catch (_error) {
    // The artwork still works without storage.
  }
  return selected;
}

/* Hero rotation: desktop uses every approved scene, while mobile rotates
   medium-height compositions that share a similar visual footprint. */
(() => {
  const hero = document.querySelector('.hero img.hero-mascots');
  if (!hero) return;

  const allScenes = [
    { id: 'robot-workshop', src: 'assets/mascots/hero/robot-workshop.webp', alt: 'Q Key, Six Pin and D1 building a cardboard robot in their workshop' },
    { id: 'weather-station', src: 'assets/mascots/hero/weather-station.webp', alt: 'Q Key, Six Pin and D1 testing a handmade weather station' },
    { id: 'control-console', src: 'assets/mascots/hero/control-console.webp', alt: 'Q Key, Six Pin and D1 operating a cardboard control console' },
    { id: 'submarine-controls', src: 'assets/mascots/hero/submarine-controls.webp', alt: 'Q Key, Six Pin and D1 using a cardboard submarine control station' },
    { id: 'smart-speaker', src: 'assets/mascots/hero/smart-speaker.webp', alt: 'Q Key, Six Pin and D1 making a smart speaker' },
    { id: 'virtual-reality', src: 'assets/mascots/hero/virtual-reality.webp', alt: 'Q Key, Six Pin and D1 experimenting with virtual reality' },
    { id: 'robot-arm', src: 'assets/mascots/hero/robot-arm.webp', alt: 'Q Key, Six Pin and D1 building a cardboard robotic arm' },
    { id: 'drawing-tablet', src: 'assets/mascots/hero/drawing-tablet.webp', alt: 'Q Key, Six Pin and D1 drawing on a tablet' },
    { id: 'colourful-pinball', src: 'assets/mascots/hero/colourful-pinball.webp', alt: 'Q Key, Six Pin and D1 playing a colourful pinball game' },
    { id: 'workshop-device', src: 'assets/mascots/hero/workshop-device.webp', alt: 'Q Key, Six Pin and D1 making an electronic workshop device' },
    { id: 'satellite-link', src: 'assets/mascots/hero/satellite-link.webp', alt: 'Q Key, Six Pin and D1 testing a satellite link' },
    { id: 'rocket-control', src: 'assets/mascots/hero/rocket-control.webp', alt: 'Q Key, Six Pin and D1 using a rocket control console' },
    { id: 'virtual-reality-headset', src: 'assets/mascots/hero/virtual-reality-headset.webp', alt: 'Q Key, Six Pin and D1 trying a virtual reality headset' },
    { id: 'solar-rover', src: 'assets/mascots/hero/solar-rover.webp', alt: 'Q Key, Six Pin and D1 testing a solar-powered rover' },
    { id: 'drawing-plotter', src: 'assets/mascots/hero/drawing-plotter.webp', alt: 'Q Key, Six Pin and D1 operating a drawing plotter' },
    { id: 'keyboard-synthesiser', src: 'assets/mascots/hero/keyboard-synthesiser.webp', alt: 'Q Key, Six Pin and D1 playing an electronic keyboard synthesiser' },
  ];
  // Desktop has the full curated rotation; mobile uses the medium-sized subset.
  const mobileSceneIds = new Set([
    'robot-workshop',
    'control-console',
    'smart-speaker',
    'virtual-reality',
    'robot-arm',
    'drawing-tablet',
    'colourful-pinball',
    'workshop-device'
  ]);
  const mobileViewport = window.matchMedia('(max-width: 760px)');
  const isMobile = mobileViewport.matches;
  const mobileScenes = allScenes.filter(scene => mobileSceneIds.has(scene.id));
  const scenes = isMobile ? mobileScenes : allScenes;
  const storageKey = isMobile ? 'qwertylabs-hero-mobile' : 'qwertylabs-hero-desktop';
  const selectedId = chooseMascot(scenes.map(scene => scene.id), storageKey);
  const selected = scenes.find(scene => scene.id === selectedId);
  if (!selected) return;

  const fallbackSrc = hero.getAttribute('src');
  const fallbackAlt = hero.getAttribute('alt');
  hero.onerror = () => {
    hero.onerror = null;
    hero.src = fallbackSrc;
    hero.alt = fallbackAlt;
  };
  hero.src = selected.src;
  hero.alt = selected.alt;
  hero.dataset.heroScene = selected.id;

  // Narrowing a desktop window should not leave a tall desktop-only scene
  // in the mobile layout. The normal shuffle applies again on the next load.
  mobileViewport.addEventListener('change', () => {
    if (!mobileViewport.matches || mobileSceneIds.has(hero.dataset.heroScene)) return;
    const replacement = mobileScenes[Math.floor(Math.random() * mobileScenes.length)];
    hero.src = replacement.src;
    hero.alt = replacement.alt;
    hero.dataset.heroScene = replacement.id;
  });
})();

/* Footer fun: rotate approved no-tech mascot cut-outs without repeats. */
(() => {
  const mascot = document.querySelector('.lab-footer .country-ack__mascot');
  if (!mascot) return;

  const choices = [
    'q-skateboard',
    'q-beanbag',
    'six-pin-d1-sitting-around',
    'six-pin-d1-popcorn',
    'q-six-pin-skateboards',
    'six-pin-d1-wagon',
    'q-cardboard-blocks',
    'd1-cardboard-tent',
    'six-pin-lying-on-tummy',
    'q-paper-nest'
  ];
  const selected = chooseMascot(choices, 'qwertylabs-footer-mascots');

  const fallback = mascot.getAttribute('src');
  mascot.addEventListener('error', () => {
    mascot.src = fallback;
  }, { once: true });
  mascot.src = 'assets/mascots/footer/' + selected + '.webp';
})();

