# Qwerty Labs — source standards

The website is plain HTML, CSS and JavaScript. Keep the approved visual design, content, and artwork intact when changing code.

## Shared foundations

- Use semantic HTML and descriptive component names. The homepage is its own layout; the Kids page defines the reusable subpage layout.
- The root `data-brand` selects the accent: Lab blue #0F6DFC, Kids green #92D644, Adults pink #F66DC1, Teens orange #FF9029. Shared ivory and ink are CSS variables.
- Keep shared rules in assets/css/style.css. Phone layout adjustments belong in assets/css/mobile.css. Repeated selectors in different media conditions may be necessary; remove duplication only after checking cascade and computed styles.
- Keep common behaviour in assets/js/script.js and form-specific behaviour in assets/js/forms.js. No inline styling or page-specific hacks where a shared component is appropriate.
- Write content in HTML. Menus, forms and their messages are in the pages; JavaScript opens, shows, checks and lists. The one small script in each `<head>` adds the `js` class so the phone menu can start closed.
- Each form sits in a `data-form-app` wrapper. A follow-up question is a `<fieldset class="form-conditional">`, hidden and disabled until needed. Error wording lives beside its question in `data-error`.
- Photographs and painted artwork are WebP. Use SVG only for drawings made of shapes. When replacing artwork, compare it with the original enlarged, on the dark background: paper grain disappears first.
- The header and footer are written out in every page. Change them all together; the style contract checks that they match.
- Each page has a home-screen icon. Public pages also have `og:` sharing tags that repeat their title, description and canonical address. The business name, address and phone on the home and contact pages must match the footer.
- Keep descriptive lowercase filenames, relative internal URLs, appropriate alt text, and keyboard-accessible controls. No cache-busting development parameters in HTML. External service parameters are intentional.

## Layout: one drawing that grows

The site uses generous screen space on large monitors. Keep it that way.

- Up to 760px wide, the phone rules in `mobile.css` apply. Wider than that, the page grows with the window until it reaches `--page-max` (1824px at the usual text size).
- Pictures, paper and spacing are measured in `--u`: one pixel of the original 986px drawing. Write `calc(120 * var(--u))` and the shape keeps its proportions at every width. On phones, `--u` is simply 1px.
- Text uses the `--text-*` variables. They are `rem` on phones and `clamp(smallest, rem + vw, largest)` on wider screens, so text still grows when a visitor zooms or chooses a larger font. Do not size reading text with `--u`, `px` or `vw` alone. The exceptions are lettering that has to fit artwork: the large phone headings, the Menu button and the big quotation marks.
- There is one layout breakpoint (the home page announcement and footer links have small extra rules of their own). Phone rules use `max-width: 760px`; wider-screen rules use `min-width: 760.02px`, because a zoomed window can be a fraction of a pixel wide.
- Do not add CSS `zoom` or resize the page with JavaScript.
- Fit containers to text, not text to containers. Let paper and tape grow with their words.
- The layout needs a current browser (container query units and `:has()`).
- After a layout change, look at 320, 390, 760, 761, 768, 1440, 1920 and 2560px, and zoom a large window to 200%.

## The home page announcement

Edit the words and link in `index.html`, beside the "Lab Messengers" comment.

- `data-enabled="false"` switches it off when there is no news.
- `data-expires` hides it automatically. Write local time with its offset from UTC, for example `2027-01-30T00:00:00+11:00` (+11:00 during daylight saving, +10:00 otherwise).
- It stays hidden when JavaScript is unavailable, so it can never outlive its date.
- In a window at least 1200px wide and 420px tall, `script.js` moves the note into its own column beside the page, where it stays in view while you scroll. Otherwise it sits between the audience cards and the featured project. There is only ever one note.
- That size rule is written twice, in `style.css` and `script.js`. Change both together; the style check compares them.
- The home page is narrower beside the note, so `--page-vw` sizes its lettering to match. Keep it a share of the window (`.82vw`). Subtracting pixels makes headings shrink when someone zooms in.
- `.site` uses `overflow: clip`. Changing it to `hidden` stops the note staying in view.

## Mascots

- Hero scenes and footer mascots are listed in `assets/js/script.js`. Add the picture to `assets/mascots/`, then add its name to the list. Phones choose from the shorter `mobileSceneIds` list.
- Hero pictures are 1240 x 955 WebP with transparency.
- Form pages show a holler mascot whose words come from the page and `forms.js`. Keep its note beside the form it talks about.

## Checks before deployment

Run these from the repository root. They only read the site.

| Command | What it checks |
|---|---|
| `python3 website/_maintenance/qwertylabs/check_style_contract.py` | Shared header, footer and stylesheets; the single breakpoint; no zooming; announcement settings. Needs only Python. |
| `python website/_maintenance/qwertylabs/check_site.py` | Links, images, mascot files, CSS and JavaScript; seven screen sizes; screen use, titles on their paper, text growth under zoom, announcement dates and position, menus and keyboard. Needs the Python packages `beautifulsoup4`, `tinycss2`, `pillow` and `playwright`, plus `axe-core` for accessibility. |
| `python website/_maintenance/qwertylabs/test_forms.py` | Every form with imaginary answers, from first error to review. Needs `playwright`. |

Then review desktop, tablet and phone screenshots, videos, maps, reduced motion and real devices by eye. Noindex remains until public launch. Forms are local-only and do not submit; connect and test the secure backend before accepting personal data. Preserve the privately shared PWYW page and the old tools.html redirect.

The Git history is the archive, not the public website directory.
