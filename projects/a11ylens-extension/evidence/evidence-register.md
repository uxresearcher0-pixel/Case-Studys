# Evidence register — A11yLens UI redesign

**Classes:** Verified (owner statement or source fact), Observed (tool output or measurement in this project), Inferred, Proposed, Unknown.

**Environment for every test:**
- Headless Chromium through Playwright, with the extension loaded unpacked.
- The demo page `tests/demo-site/index.html`, served locally on port 8765. It contains deliberate defects.
- The side panel opened as `chrome-extension://<id>/sidepanel.html` at 400 px wide. `chrome.tabs.query` was patched so the panel targets the demo page.
- axe-core 4.10.2, rules `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa` and `best-practice`.

**Not done:**
- No real users.
- No screen reader (NVDA, JAWS, VoiceOver).
- No other browsers.
- No sites other than the demo page.
- Automated results cannot establish WCAG conformance.

## 1. Functional regression (`tests/lens-harness.js`)
The same script was run on v14, v15 and the redesign. Results are in `tests/results/*.json`.

| Check | v15 (original) | Redesign | Class |
|---|---|---|---|
| Audit summary | 41 nodes, 22 findings, 9 categories, 19 with screen reader impact | identical | Observed |
| Scores | health 5/100 (F); critical/serious 6 / 7; moderate/minor 6 / 3; SR 19; 9 categories | identical | Observed |
| Cards, groups, category chips | 22 / 9 / 10 | identical | Observed |
| Group by (groups, cards) | category 9,22 · severity 4,22 · WCAG 12,22 · POUR 4,22 · region 4,22 · verdict 3,22 · none 0,22 | identical | Observed |
| Severity filter | valid only 18 · SR 19 · critical 6 · serious 7 · moderate 6 · minor 3 · all 22 | identical | Observed |
| Search "contrast" / first chip | 1 / 4 | identical | Observed |
| Collapse all groups / cards | 9 / 22 | identical | Observed |
| Card buttons | copy locator, copy fix, highlight, screenshot, copy for doc | identical | Observed |
| Exports (bytes) | Excel 88,821 · CSV 27,078 · HTML 78,491 | identical | Observed |
| Full-page SR transcript / Tab order | 19 entries / 11 stops, then "Step 2 / 11" after Next | identical | Observed |
| Headings overlay, grayscale, text spacing | 2 headings · `grayscale(1)` · 1.92 px letter spacing | identical | Observed |
| Hide controls | deck collapses | identical | Observed |
| Live inspect click on an issue | `live-inspect-panel status-issue` | identical | Observed |
| Saved storage keys | audit cache, last count, SR history | identical | Observed |
| Script errors | 0 | 0 | Observed |

Only three values differ, all in the visible-text character counts of tab panels:
- SR log: 341 to 325.
- Keyboard: 24 to 28.
- Checklist: 1,109 to 1,108.

Each comes from relabelled UI text: "← Previous" / "Next →", shorter SR log button labels and the reworded checklist intro. (Observed)

v14 and v15 results are identical apart from the version in export file names. (Observed)

## 2. v15 feature test (`tests/lens-v15.js`)
- **On-page card buttons:** Copy for Doc, PNG, Copy Fix, Copy Paths and Save PNG.
- **Panel banner:** Copy for Doc, PNG, Paths and ✕.
- **Clipboard:** Copy for Doc puts the full documentation text on the clipboard.
- **PNG download path:** `Downloads/A11yLens_Shots/…_ISSUE.png`.
- **CSV:** includes the screenshot path.
- **Pass state:** clicking the h1 gives the pass state.
- **Errors:** 0, both before and after the redesign. (Observed)

## 3. Side panel accessibility (`tests/lens-axe2.js`)
| Measure | v15 (original) | Redesign, light | Redesign, dark | Class |
|---|---|---|---|---|
| axe violations, Issues tab | color-contrast ×6, region ×1 | 0 | 0 | Observed |
| axe violations, Matrix / SR log / Keyboard / Headings / Checklist | contrast ×3 / ×4 / ×4 / ×3 / ×3, plus region ×1 each | 0 in every tab | 0 in every tab | Observed |
| Text elements under 12 px | about 1,300 (mostly 9–11.5 px) | 0 | 0 | Observed |
| Controls under 24 px | 16 of 231 | only inline links inside sentences (exempt under WCAG 2.5.8) | same | Observed |
| Tabs | no arrow keys, no `aria-controls` | roving tabindex, arrow keys, Home and End, tab panels | same | Observed (code) |
| Collapse controls | clickable `div` | `role="button"`, keyboard operable, `aria-expanded` | same | Observed (code) |
| Focus indicator | none | 2 px outline on `:focus-visible` | same | Observed (code) |
| Dark theme | none | follows the system setting | — | Observed |

## 4. In-page UI (`tests/lens-ui.js`)
This covered the inspect card (issue and pass states), the drawer, the edge tab and the screen reader bar, in light and dark.
- **Size:** no text under 12 px and no buttons under 24 px in any of them. (Observed)
- **axe:** `color-contrast` and `target-size` checks found no violations in the extension's own nodes. The demo page's own defects are excluded. (Observed)
- **Overlays:** the tab-order badges, heading pills and role labels were raised to 12 px. Labels are white text on muted dark colours: `#8a3324`, `#34495a`, `#4f6a80`, `#3f6b6a`, `#6b5310`, `#5a3f69` and `#35552f`. Each is at least 4.5:1 by calculation. (Inferred from colour values, not tool-checked on every page.)

## 5. Design decisions (owner, this session)
| Decision | Class |
|---|---|
| Keep every ID, button and behaviour; prove it with the functional test | Verified (owner approval) |
| No black: soft neutral, natural palette | Verified (owner request) |
| Dusty-blue accent, lighter main button, neutral logo, cooler background | Verified (owner choice from four rendered options) |
| Softer severity tints, fewer coloured borders, paler accent, flat surfaces, keep dark theme | Verified (owner choice) |
| Apply the same look to the drawer and on-page UI | Verified (owner request) |
| The Copy for Doc export and annotated PNG keep the v15 styling | Proposed (left for an owner decision) |

## 6. Files changed (original v15 to redesign)
- **Rewritten:** `sidepanel.html` (structure and ARIA) and `sidepanel.css`.
- **Style changes only in `content.js`:** the drawer, inspect card, overlays and SR bar. One inline note became a class, and the close button gained an `aria-label`.
- **`sidepanel.js`:** only the deck button labels changed, to "Show controls" / "Hide controls".
- **Added:**
  - `sidepanel-a11y.js`, a UI-only keyboard and ARIA layer.
  - `fonts/`, the OFL fonts with licences.
- **`manifest.json`:** the new files were added to `web_accessible_resources`.
- **`icons/*.png`:** recoloured from navy to dusty blue.
- `background.js`, the audit logic, the export builders and the canvas annotation are unchanged. (Observed by `diff`)

## 7. Live-site audit: pu.edu.bd (2026-12-22)
The owner asked to use https://pu.edu.bd/ (Presidency University) as a live test target. Outputs are in `live-audit-pu-edu-bd-2026-12-22/`. The script is `tests/pu-audit.js`.

**Method:**
- The redesigned extension audited the live home page in headless Chromium, at desktop (1280×800) and phone (390×844) widths.
- The page's HTML, images and fonts loaded from the live site.
- Three libraries (Bootstrap 5.3.2, Font Awesome 6.5.0, Swiper 11.0.5) are hosted on CDNs this environment can't reach. They were served from the identical npm versions instead. The screenshots confirm the page rendered normally.
- axe-core 4.10.2 was run separately on the same page as a cross-check.

| Measure | Desktop | Phone | Class |
|---|---|---|---|
| A11yLens summary | 2,199 nodes, 139 findings, 7 categories, 64 with SR impact | 140 findings, 65 with SR impact | Observed |
| Severity (critical / serious / moderate / minor) | 6 / 31 / 76 / 26 | 7 / 31 / 76 / 26 | Observed |
| Tab stops | 190 | 177 | Observed |
| axe-core violations | color-contrast ×31, target-size ×28, link-name ×5, select-name ×1 | the same, plus button-name ×1 (unnamed menu button) | Observed |

**Top A11yLens rules (desktop):**
- Low contrast ×53.
- Ambiguous link text ×24.
- Small targets ×20 (slider dots).
- New window without warning ×17.
- Placeholder-only form labels ×8.
- Skipped heading levels ×7.
- Links with no name ×5 (icon-only social links).
- Missing autocomplete ×2.
- No skip link, no `main` landmark, and an unlabelled `select` (1 each).

**Agreement:** A11yLens and axe-core agree on contrast, small targets, unnamed links, the unlabelled select and, on phones, the unnamed menu toggle. Both tools flagged it as critical. (Observed)

**Limits:**
- Home page only, captured on one date. The live site may change.
- No manual or screen reader checks, and no conformance claim.
- The counts are different measures: A11yLens groups its findings differently from axe-core, so the two sets of numbers don't map one to one.
- Publishing this audit of a third-party site, and its screenshots, needs owner approval.

## 8. Case-study page (`showcase/`, 2026-12-22)
- **axe-core 4.10.2, full rule set:** 0 violations at 1440 px (light and dark), 390 px (light) and 320 px (dark). Script: `tests/cs-check.js`. (Observed)
- **Size and reflow:** no text under 12 px, no standalone control under 24 px, and no horizontal scroll at 320 px. (Observed)
- **Keyboard:** the theme tabs work with arrow keys. Screenshots open in a dialog with Enter, close with Escape, and focus returns to the trigger. Images follow the page theme. Script: `tests/cs-keys.js`. (Observed)
- **Live-site images:** the drawer and inspect captures of pu.edu.bd come from a second run (`tests/pu-hero.js`). That run reported 135 findings, against 139 in the first run, because the rotating hero slider changes what's on the page. The page states this. (Observed)
- **Personas:** working profiles from the owner's practice, labelled as such, not research participants. (Proposed)
- **Not checked:** a manual screen reader pass of the case-study page.
- **Product-story revision (same day):** the page was restructured into Ideate, Define, Build, Rebuild and Use at the owner's request. The facts come from the v15 source and the v14 release notes, as listed in `plan.md`. The users, needs and manual workflow are labelled "From practice" (Proposed) and are waiting for the owner's confirmation. After the revision, axe-core still reports 0 violations at all four width and theme combinations, and the keyboard checks pass. (Observed)
- **Live-site screenshots (same day):** at the owner's request, every screenshot of the extension on the case-study page now comes from the public pu.edu.bd home page; none of them uses the test page. This covers the v15 "before" panels and inspect card, the rebuilt panel tabs in light and dark, the inspect card, the screen reader bar, the drawer, the tab-order overlay, and an annotated PNG saved with the extension's own PNG button at 1280×846. Scripts: `evidence/tests/pu-shots.js` and `pu-png.js`. The source captures are in `live-audit-pu-edu-bd-2026-12-22/case-study-captures/`. The hero slider was paused on its first slide for consistency. The regression rows still describe the test-page run, because that is where the regression test ran. After the swap, axe-core reports 0 violations at all four width and theme combinations, and the keyboard checks pass. (Observed)
- **Portfolio package (same day):** built `dist/a11ylens-portfolio-upload.zip` (`case-studies/a11ylens/`) with root-absolute paths, Open Graph tags and a 1600×1200 thumbnail, following the live Markwell page. The thumbnail source is `evidence/tests/thumbnail-source.html`. Served locally at the real path: no failed requests, all three fonts loaded, no broken images, axe-core 0 violations. Card copy is in `portfolio/PORTFOLIO_HANDOFF.md`. Not published. (Observed)

## 9. Added checks and tools (2026-12-22)
The owner asked to add the ideas listed under "For a11y-extension, from TAC" in the local comparison report. They are written from scratch, and no code from the other extension was copied. The new code is in `content.js` (rules 17–21 and the dialog focus watcher) and `sidepanel-extras.js`, with small hooks in `sidepanel.js`, `sidepanel.html`, `sidepanel.css` and `manifest.json`.
- **Planted-issue page** (`tests/borrowed-fixture/index.html`): all 11 planted problems are reported. That covers 2 field and icon contrast, 1 outline removed, 1 faint focus ring, 1 colour-only link, 4 inside a shadow root, and the dialog that doesn't move focus in or return it. The passing versions of each (bordered field, dark icon, replaced focus ring, underlined link, named shadow button, a `<dialog>` that returns focus) are not flagged. Script: `tests/new-rules-test.js`. (Observed)
- **Panel** (`tests/panel-extras-test.js`, 420 px wide): Save baseline, fix one issue, add one, then rescan. The result was 1 fixed, 1 new and 9 still open, with the right items listed. Guided tests: Pass/Fail recorded by mouse and with arrow keys, and notes saved. Results persist after reloading the panel. JSON, CSV, Excel and HTML exports all contain the guided results and the retest diff. axe-core 4.10.2 reports 0 violations on the Issues and Checklist tabs. No text is under 12 px and no control is under 24 px. No console errors. (Observed)
- **Regression** (`tests/lens-harness.js`, demo page): findings, KPIs, filters, grouping, tab contents and inspect all match `results/redesign-results.json`. The expected differences: the three exports are larger (they gained two sections), the Checklist tab has new content, and the harness's old checkbox step no longer applies. (Observed)
- **Live page, pu.edu.bd home** (same run, old and new engine side by side, `tests/real-audit.js`): the old rules gave identical counts (135 findings). The new code added 10 non-text contrast findings:
  - 6 form fields with #DEE2E6 borders on white (1.30:1);
  - the WhatsApp button (white icon on #25D366, 1.98:1);
  - 3 controls over the hero image or a gradient, marked Needs Review.

  Scan time was about 100 ms. The site had changed since the first audit (139 findings), so these numbers aren't comparable with section 7. (Observed)
- **Limits:**
  - The dialog watcher only sees changes made after A11yLens is injected.
  - Closed shadow roots and cross-origin stylesheets can't be inspected.
  - The colour checks read computed colours, not rendered pixels.
  - No screen reader pass was done on the new panel controls. (Unknown)


- **Version (2026-12-23):** at the owner's request, the version went from 15.0.0 to 15.1.0. The change covers the manifest, the panel badge and the export report headings. Export file names are unchanged. The zipped build reports 15.1.0, shows "v15.1", and still catches all 12 findings on the planted-issue page. (Observed)

## 10. Case study updated for v15.1 (2026-12-23)
- **New section "Iterate · v15.1"** (`#v151`): three new features (07–09) with light and dark captures from the pu.edu.bd home page at 400 px. The facts, hero, nav, features 01, 05 and 06, development, evidence and lessons were updated to match. The rebuild screenshots are unchanged and now say they were taken before v15.1. Script: `tests/pu-v151-shots.js`. (Observed)
- **Capture method:** the hero slider and both Bootstrap carousels were paused, so the two scans saw the same slides. An earlier attempt without pausing the chairman carousel showed 4 "fixed" and 4 "new" items that were only the carousel rotating. A trial fix (field borders #6C757D, transition off) was applied in the browser between the baseline and the retest. The result was 145 → 139: 6 fixed, 0 new, 139 still open. The guided tests are shown with nothing recorded. (Observed)
- **Checks:**
  - axe-core 4.10.2: 0 violations at 1440 light, 1440 dark, 390 light and 320 dark.
  - No text under 12 px, no standalone target under 24 px, and no horizontal scroll.
  - Keyboard checks pass (theme tabs, image dialog, focus return).
  - Scripts: `tests/cs-check.js`, `tests/cs-keys.js`. (Observed)
- **Portfolio package:** rebuilt `dist/a11ylens-portfolio-upload.zip`. The thumbnail now reads 41 audit rules. Served at `/case-studies/a11ylens/`: no failed requests, fonts loaded, all images rendered, and axe-core reported 0 violations. Not published. (Observed)
- **Owner decision (2026-12-23):** keep the mention of the comparison with a colleague's extension. Neither the colleague nor the tool is named. (Observed)


## 11. v15.2: closing the comparison gaps (2026-12-24)
The owner asked to close the gaps found in a comparison report against another accessibility extension. All code is written from scratch; nothing was copied from the other extension. The bundled axe-core 4.10.2 is used unchanged under MPL-2.0 (`vendor/`).
- **What was built:**
  - privacy redaction;
  - journey reports across pages;
  - rules 22–24 (data tables, date pickers, custom dropdowns, tabs, 1.4.13 content on hover or focus, 2.5.3 Label in Name);
  - an axe-core cross-check;
  - a contrast checker tab with EyeDropper;
  - focus path recording;
  - a toolbar badge;
  - the screen reader bar relabelled "estimated".

  Details and limits are in the extension README. (Observed)
- **Not built:** a bridge to a real screen reader, an MCP server, Markdown ticket export, and automatic scanning. (Observed)
- **Planted-issue page** (`tests/v152-fixture/`, script `tests/v152-test.js`, results `results/v152/v152-results.json`):
  - 14 v15.2 findings on page 1: 2 sort headers that are mouse-only, a missing `aria-sort`, 3 click-only rows, 3 row checkboxes all named "Select", an unfocusable calendar icon, a date field with no format, a tablist with two selected tabs, a hover-only submenu, an orphan tooltip, and 2 Label in Name mismatches.
  - The correct versions are not flagged: the sortable table with `aria-sort` and buttons, the linked rows, the named row checkboxes, the appointment field with a format and a proper calendar button, the good tabs, the `:focus-within` menu, and the linked tooltip.
  - A div dropdown and a hover-only tooltip icon are not reported again by the new rules, because rule 10 already reports them as clickable elements without a role. (Observed)
- **Redaction:** with it on, the exported audit JSON contained no planted name, email or long number. The URL read `index.html#/records/NNN`, with the query string removed. Every finding carried `redacted: true`. The blur rule for screenshots was present in the page. The screenshot blur itself was not captured in this run. (Observed)
- **Journey:** two pages added; CSV, Excel and HTML downloaded. The CSV reported 29 findings, 27 unique, and 2 found on both pages (skip link and Label in Name). (Observed)
- **axe-core cross-check** on page 2: 3 findings from both tools, 3 from A11yLens only, 0 from axe only. Every finding was tagged, and the JSON export included `redacted`, `crossCheck` and `focusTrace`. (Observed)
- **Contrast tab:** #999999 on white gave 2.84:1 and all five checks failed. The suggested #767676 rechecked at 4.54:1. An invalid hex is marked `aria-invalid`. (Observed)
- **Focus path:** Tab onto an off-screen link was flagged Off screen. Removing the focused element was flagged Lost. Leaving the page is not flagged, because the page no longer has focus. The Covered flag was not exercised by this test. (Observed / Unknown)
- **Badge:** the toolbar badge read "22" after the first scan. (Observed)
- **Name without version (owner request, 2026-12-24):** the extension is now called "A11yLens" in Chrome, the panel header has no version badge, and report headings and export file names no longer carry a version (for example `a11ylens_categorized_audit.csv`). The version number is kept only in the manifest's required `version` field (15.2.0), the JSON export's tool metadata and the README changelog. The zip folder is `A11yLens/`. Rerunning `tests/v152-test.js` after the rename gave the same results, with no console errors. (Observed)
- **Panel accessibility:** axe-core 4.10.2 reported 0 violations on the Keyboard, Contrast and Issues views with the new panels open. No new control is under 24 px and no new text is under 12 px. No console errors. The panel also loads with the new tools in the in-page drawer. (Observed)
- **Regression:**
  - Demo page (`tests/lens-harness.js`): the same 22 findings, KPIs, filters and grouping as `results/v15-results.json`. The exports are larger, and the Checklist and Keyboard tabs have new content.
  - `tests/new-rules-test.js` still reports every v15.1 planted issue, with 0 new v15.2 findings on that page.
  - `tests/panel-extras-test.js`: retest, guided tests and exports all pass.

  (Observed)
- **Not checked:** no screen reader pass on the new controls, and no new live-site audit. The EyeDropper isn't available in headless Chromium, so Pick wasn't exercised. (Unknown)

## 12. Case study updated for v15.2 (2026-12-24)
- **New section "Iterate · v15.2"** (`#v152`, features 10–14). Captures of the pu.edu.bd home page and the Vision and Mission page, at 400 px in light and dark, with redaction on and carousels paused. Script: `tests/pu-v152-shots.js`. Two runs gave identical numbers. (Observed)
- **Numbers shown on the page, from the capture run:**
  - Home page: 157 findings, 12 of them from the new rules. 8 are menu toggles without `aria-expanded` and 4 are hover rules without a focus version. All 12 are Needs Review.
  - axe-core 4.10.2 cross-check: 57 from both tools, 100 from A11yLens only, and 8 from axe-core only. All 8 axe-only items are `target-size` on slider and carousel dots.
  - Journey (home and Vision and Mission): 191 findings, 174 unique, 15 on both pages. Of those, 9 are in the main menu, 4 are on the WhatsApp and Messenger buttons, 1 is the missing skip link and 1 is the missing main landmark.
  - Contrast checker opened from the EN language button finding (`a.lang-btn.active`): white on #DD5928, 3.79:1, suggested #1B1B1B.
  - Focus path: 24 Tab presses, 0 flagged. Redaction masked the phone number and email in recorded names, but not the street address.

  (Observed)
- **Small product fix found while capturing:** opening the contrast checker from a finding now scrolls the Contrast tab into view in the tab strip (`sidepanel-tools.js`). The extension zip was rebuilt. (Observed)
- **Page facts updated:** 53 rules (distinct rule IDs in `content.js`, the same count that gave 41 for v15.1), 7 tabs, about 8,600 lines without axe-core, and version 15.2. The thumbnail now reads 53 audit rules. (Observed)
- **Checks:**
  - axe-core 4.10.2: 0 violations at 1440 light, 1440 dark, 390 light and 320 dark.
  - No text under 12 px, no standalone target under 24 px, and no horizontal scroll (`tests/cs-check.js`).
  - Keyboard checks pass (`tests/cs-keys.js`). Its hidden zoom-button count rose from 7 to 12: one `display:none` button for each of the 5 new image pairs in the inactive theme. These can't take focus.

  (Observed)
- **Packages:** rebuilt `dist/a11ylens-portfolio-upload.zip` (same transform as before; it reproduces the previous package exactly from the previous page), `dist/a11ylens-extension-case-study.zip` and `dist/a11ylens-extension-redesign.zip`. The portfolio package was served at `/case-studies/a11ylens/`: no failed requests, fonts loaded, all images rendered, and axe-core reported 0 violations. Not published. (Observed)

