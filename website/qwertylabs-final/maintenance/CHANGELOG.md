# Final change log, 29 November 2026

Compared with the supplied website (main commit 5ad157d). The website is still plain HTML, CSS and JavaScript, with the same pages, approved copy and artwork.

## Changes

**Layout (approved preview)**
- A fluid CSS layout replaces JavaScript scaling. The page grows with the window to 1824px, artwork keeps its proportions, and text responds to zoom and font settings.
- The holiday camp announcement keeps its original size and place. On large screens it sits beside the home page and stays in view as you scroll; on smaller screens it sits between the audience cards and the featured project. As on the supplied website, the home page is narrower than other pages when the note is beside it.
- Subtitles on six pages no longer fall off their title paper. At 600–760px that paper is about 44px taller.

**Menus and page structure**
- Menus are written in the HTML and work with keyboard, touch, no JavaScript and a failed script.
- Fixed: tapping a second phone menu heading did nothing.
- Footer cards moved into the footer, introductions are paragraphs, and extra section labels were removed, including the incorrect "ages 7 to 17".
- Repaired two YouTube links and the mBot video button name.

**Forms**
- Questions are written in the HTML. The form script went from 669 to 484 lines.
- Approved error wording appears beside each question, in page order, and is linked for screen readers.
- Removing a child updates the camp hours. A phone number made only of spaces is refused. Comment boxes are slightly taller.
- Without JavaScript, enrolment pages show the same "please text" note as the other forms.

**Artwork and speed**
- 36 SVG files holding bitmaps are now WebP (7.4 to 3.8 MB), keeping transparency and paper grain. The largest picture went from 3.1 to 0.57 MB.
- Six incorrect image sizes corrected. The whole website went from 28.5 to 22.4 MB.

**Code and upkeep**
- Tidied CSS and JavaScript, removed obsolete rules, scripts and files, and kept or updated the teaching comments.
- Added sharing text on 18 public pages, business details on Home and Contact, and a home-screen icon.
- Updated the maintenance notes, form test, browser check, style check and workflow.

**Unchanged, pending your decisions:** returning-family permissions, class availability, booking details and policies, backend, payments and search indexing.

## Test results

| Check | Result |
|---|---|
| Screenshots: 23 pages at 15 widths (345) | No script errors, broken images or sideways scrolling |
| Against the approved layout preview (138 views, 6 widths) | 17 pages match (under 0.1% of pixels visibly different). 5 form pages differ by the earlier form changes (15px shorter to 6px taller). The home page differs by 2px at 768 and 1024px, and by the announcement column at 1440 and 1920px |
| Against the supplied website, up to 390px wide | Matching apart from the 5 form pages |
| Headings and text inside their artwork, 16 widths (320–2560px) | No findings |
| Typefaces, weights and capitals | Match the supplied website. Smallest text at 768px rose from 8.4 to 12px |
| Forms against the supplied website, 2,800 random steps | No differences in questions, mascot comments, acceptance or review |
| Error messages (306) | Pass |
| Form test, phone and desktop (18 runs) | Pass |
| Menus (236 checks) | Pass |
| Announcement position, scrolling, resizing, keyboard and dates; holler mascots and rotation (478 checks) | Pass |
| Home page lettering while zooming, 3 window sizes at 6 zoom levels | Never shrinks |
| Style check, file references, script syntax | Pass |
| Browser quality check, 7 screen sizes and zoom | 1 failure: accessibility scanner not installed |
| New automated checks against 15 deliberate faults | All caught; clean copies pass |
| Typical page weight | 3.9 to 2.85 MB; heaviest 6.6 to 3.7 MB |
| Page jumping on a slowed phone connection (12 loads) | Supplied website: 6 loads jumped. Now: none |

## Limitations

- **Not run:** the HTML validator (vnu) and accessibility scanner (axe-core) were not installed. A local stand-in replaced the CSS parser (tinycss2). The first workflow run may report problems not seen here.
- **Not tested:** the real fonts (substitutes were used), YouTube and map embeds, Safari, Firefox, physical devices and screen readers.
- **Zoom on large windows:** at 200%, body text grows about 1.25 to 1.3 times (more on the home page) and large headings by less. At 400% body text is 2.1 to 2.6 times its starting size; headings in a 1920px window are just under 2 times.
- **Browsers:** the layout needs current versions (container query units and `:has()`).
- **Soft artwork:** some small pictures display larger than their files. Footer mascots reach 218px and some 700px photos 982px. Larger originals would fix this.
- If the main script is badly delayed, the home page can draw full width for a moment before making room for the announcement. In 15 loads at three connection speeds, the note was always in place first.
- The home-screen icon was enlarged from a 64px original.
- The first hero mascot (217 KB) downloads before the rotating one replaces it.
- Framed mascots and dark footer paper were left as supplied to protect their texture.

## Decisions needed

1. Should returning families skip the terms and medical permission?
2. Which classes are full or unavailable, and for which ages? What booking details should change?
3. Launch: backend, payments, search indexing, five missing canonical links, "preview" wording, public email link and server redirects (`redirects.md`).
4. Please click both repaired YouTube links.
5. Supply a checked transcript for the Space Station video captions.
6. Choose a sharing preview picture, and send a home-screen icon original of 180px or more.
7. Should the first hero mascot join the rotation?
8. Approve a 404 page. Suggested: "This page has wandered off. Try the home page, or text us on 0405 950 850."
9. Lighten the blue slightly for contrast? Use "programme" or "Programs"?
