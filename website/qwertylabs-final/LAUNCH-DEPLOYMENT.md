# Qwerty Labs — production handover
29 November 2026 · Prepared against the final preview at commit 53312ca0616b759eeda08e882b6e693574f97df1.

This file belongs outside the public website directory. Do not upload it to public_html.

## Source and backup
- Source: website/qwertylabs-final/qwertylabs/
- Snapshot branch: qwertylabs-prelaunch-2026-11-29
- Take a separate backup of the existing live site and private configuration before deployment; do not store credentials, real submissions or backups of private data in GitHub.
- Preserve CSS and all assets. Deploy the contents of the qwertylabs folder, not the enclosing folder.

## Launch indexing
All 23 known HTML pages currently contain a staging-only robots meta tag (noindex,nofollow). Do not remove it from the GitHub preview.
On a production copy, remove the staging robots tag and its adjacent staging comment for the 18 sitemap pages only:
- index.html
- kids.html
- adults.html
- teens.html
- thelab.html
- contact.html
- kids-coding-classes.html
- coding-camp.html
- teen-coding-classes.html
- teen-coding-camp.html
- kit-and-code.html
- project-code-cloud.html
- a-kids-pov.html
- tech-gifts-2026.html
- info/child-safety.html
- info/privacy.html
- info/booking-terms.html
- info/code-of-conduct.html

Keep the two enrolment forms and the two practical-details pages out of the sitemap; use noindex,follow on those four production pages. Keep info/pwyw.html noindex,nofollow and unlinked; noindex is not access control.
Check production robots.txt and sitemap.xml return HTTP 200 and all sitemap URLs return HTTP 200, have self-referencing canonical URLs and are indexable. Check that no server-level X-Robots-Tag blocks those URLs. Submit sitemap to Search Console only after these checks.

## Old domain redirects — prepare now, activate after new site works
Source domain: https://qwertykids.com (current legacy WordPress site). Destination: https://qwertylabs.au.
The following paths were identified from the old homepage navigation/footer and publicly indexed pages. Some old pages could not be fetched; the full legacy sitemap was unavailable. Verify additional URLs using old hosting, Search Console or WordPress export before migration.

| Old path | New path | Note |
| --- | --- | --- |
| / | / | Home |
| /kids-coding-classes/ | /kids-coding-classes.html | Main class information; includes links to teens |
| /coding-camp/ | /coding-camp.html | Camp information |
| /kids-coding-classes-enrolment/ | /enrol/classes.html | Both age groups |
| /coding-camp-enrolment/ | /enrol/camps.html | Both age groups |
| /coding-camp-details/ | /info/camp-details.html | Practical details |
| /contact-us/ | /contact.html | Contact |
| /kids-coding/ | /thelab.html | About |
| /coding-classes-for-kids/ | /kit-and-code.html | Languages and tools |
| /kids-coding-technology/ | /kit-and-code.html | Technology |
| /coding-at-qwertykids/ | /a-kids-pov.html | Student perspective |
| /child-safe-policy/ | /info/child-safety.html | Child safety |
| /terms-and-conditions/ | /info/booking-terms.html | Terms |
| /privacy-policy | /info/privacy.html | Privacy |
| /gift-guide/ | /tech-gifts-2026.html | Latest gift guide |
| /top-tech-gifts-for-kids/ | /tech-gifts-2026.html | Historical 2022 guide; verify preference to replace vs archive |

Review separately: /creative-kids-voucher/ (no confirmed equivalent); /website-disclaimer (no confirmed equivalent). Do not blanket-redirect unrelated or unknown pages to the homepage.
Use permanent 301 redirects on the OLD host, with exact path matching (accept trailing slash or not), preserving relevant query strings; no chains. Do not enable until all destinations work and forms have passed testing. Keep legacy site available until then.
Configure www.qwertylabs.au and qwertylabs.com.au (including www if configured) to redirect to the corresponding path on https://qwertylabs.au; test TLS for each host before redirecting.

## Forms and payments — blockers
The existing assets/js/forms.js submit handler explicitly prevents sending, and assets/js/script.js footer newsletter handler is a design preview that does not send/store. Do not open the production site for enrolments until these are connected and tested.
Booking terms already describe requests, availability confirmation, payment details and confirmed bookings after acceptance/payment; this matches the intended manual invoice process. End-to-end verification still required.
Ensure messages containing child health or other sensitive details remain in protected storage; email alerts should use a reference and minimal necessary information. Test form validation, abuse protection, delivery, acknowledgements, failures and capacity handling with synthetic data only. Keep Stripe secrets outside the public tree and GitHub. Test before enabling live payments.

## Final deployment gates
- Backup live files and private configuration securely; remove temporary test PHP files.
- Confirm exact public prices, session availability and camp dates; test all live form endpoints.
- Verify actual HTTPS and canonical-host redirects, internal links and images on production.
- Confirm newsletter consent and unsubscribe handling; update privacy disclosures if processing changes.
- Submit sitemap and update existing Google Business Profile (do not create a duplicate).
- Activate old-domain redirects and test each mapped URL.
