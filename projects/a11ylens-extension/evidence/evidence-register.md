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


## 13. v15.3: screen reader verification, privacy by default, component checks, passive scanning and AI agents (2026-12-24)
The owner asked to close five gaps from their comparison chart: privacy posture, screen reader verification, widget and rule depth, toolbar badge and passive scanning, and AI coding agent automation. Their choices: both screen reader tiers, redaction on by default with a stricter mode and per-site settings, passive scanning opt-in per site, and both a headless MCP server and a live browser bridge. Manifest version 15.3.0; the name stays "A11yLens". (Verified, owner request)

- **What was built** (Observed; details in `redesign/extension/README.md`):
  - Privacy: redaction Standard by default, plus Strict and per-site levels, a privacy line in every export, and Delete saved data. Strict masks quoted page text and the page title, and blurs all page text in screenshots except the reported element.
  - Screen reader verification, tier 1: comparison with Chrome's accessibility tree through `chrome.debugger`, in `ax-verify.js`, shared with the MCP server.
  - Screen reader verification, tier 2: NVDA speech capture through a native messaging bridge and an NVDA add-on (`redesign/bridge/`), paired with focus steps by time.
  - Rules 25 and 26: 21 new rule IDs for ARIA widget patterns and 12 more WCAG criteria. The count is now 74 rule IDs across 32 criteria in `content.js` (53 and 20 in v15.2, counted the same way).
  - The target size (2.5.8) spacing test now includes the 24 px circles of neighbouring small targets.
  - Passive scanning per site with a severity-coloured badge.
  - Markdown tickets, an MCP server (`redesign/mcp-server/`) and a live agent relay through the bridge.
- **Planted-issue page** (`tests/v153-fixture/`, script `tests/v153-test.js`, results `tests/results/v153/v153-e2e.json`): all 15 checks pass. (Observed)
  - Privacy: with no saved settings the level was Standard, and the exported JSON held none of the planted record number, email or phone number. CSV, HTML, JSON and Markdown exports each stated "redaction standard".
  - Strict mode for this site only: no planted name and no "Record saved" text in the audit, and the title read `[text]`. During capture the page carried the strict class, one element kept, and the heading was blurred; afterwards both were removed.
  - Rules: every new rule fired on its planted case. The slider is reported by the older required-state rule under the same criterion, so the new range rule correctly skips it. The carousel was seen moving.
  - Target size: the three 8 px dots were reported.
  - Passive scanning: the badge showed a count with "automatic scan" in its tooltip, rose after 3 unlabeled images were added, and cleared when the switch was turned off.
  - Accessibility tree: 45 elements checked, 5 missing-name findings confirmed, 0 contradicted. The tag attributes were removed afterwards, and the extension could attach again, so it had detached.
  - NVDA, with the stand-in `tests/fake-nvda/fake_nvda.py`, which loads the real add-on file with stub NVDA modules:
    - Of 6 focus steps, 4 matched (67–80% word overlap). The deliberately wrong utterance was marked Differs and the silent step Nothing spoken.
    - `capture.on` and `speech.jsonl` were gone after stop.
    - A separate run checked both speech hooks and that nothing is written before capture starts.
  - Live agent bridge:
    - `agent.json` mode was 600. A wrong token was refused, and an unknown `eval` command was refused.
    - Through the MCP server: the live audit (33 findings, no planted data), tickets, highlight, axe-core and the accessibility tree check all returned. The panel logged each command.
    - After the switch was turned off, `agent.json` was gone and the live tool returned an error.
  - Delete saved data removed the stored audit, baselines and journey. The panel re-creates an empty guided-test record when it reloads.
  - Panel: axe-core 4.10.2 found 0 violations on the Issues and SR log tabs with the new boxes open. No new text is under 12 px, no new control is under 24 px, and there are no console errors.
- **MCP server, headless** (`tests/mcp-headless-test.mjs`, `results/v153/mcp-headless.json`): PASS. (Observed)
  - `audit_url` found 29 findings with no planted data. The other tools all returned: `list_findings`, `get_finding` and `markdown_tickets`.
  - `cross_check_axe`: 9 from both tools, 5 from axe only (`listitem`, `meta-viewport`; the A11yLens viewport finding is page-level and can't be matched by element).
  - `verify_accessibility_tree`: 41 checked, 2 confirmations.
  - Strict mode removed the planted name. A `file://` URL was refused, and the live tools reported that no browser was sharing.
- **Live site, pu.edu.bd home page** (`tests/pu-v153.js`, `results/v153/pu-v153.json`). Carousels ran for 9 s before they were paused. (Observed)
  - 172 findings, 7 of them from the new rules: 5 carousels seen moving with no pause control (2.2.2, Needs Review), 1 video without a caption track (Needs Review), and a 61 px sticky header that may cover focus (Needs Review).
  - axe-core cross-check: 65 from both tools, 107 from A11yLens only, **0 from axe only**. In v15.2 there were 8, all target-size on slider dots; the spacing fix now reports them (28 target-size findings).
  - Accessibility tree check: 300 elements checked. 282 match, 8 are close matches (trailing icon glyphs), and 6 missing-name findings are confirmed, with 0 contradicted.
  - The remaining 10 differences are real estimate errors:
    - On 9 club cards, A11yLens orders the words of the name differently from Chrome.
    - On the main navigation, A11yLens gives a name from content where Chrome gives none.
- **Problems found and fixed during testing** (Observed):
  - Strict mode left the page title unmasked.
  - Strict blur was disabled when the first finding was the `<html>` element.
  - The skip-if-already-flagged guard hid new criteria on elements that had another finding. It now skips only the same criterion.
  - Passive scans never ran on pages with a running carousel, because class changes kept pushing the debounce back. A due scan is now kept, and class changes are ignored.
  - My first target size change wrongly dropped the check of the neighbour itself, which lost one demo finding. Restored: the circle must touch neither the neighbour nor its circle.
  - Icon-font glyphs in Chrome's names caused 5 false contradictions on pu.edu.bd. Private-use characters now count as no name.
  - Plain wrappers that Chrome prunes ("uninteresting") were reported as hidden from AT.
  - The MCP server couldn't load the shared modules under the repository's `"type": "module"`. It now loads them in a sandbox.
- **Regression:** (Observed)
  - Demo page (`tests/lens-harness.js`): the same 22 findings, KPIs, filters, grouping, SR log, Tab order and headings as `results/v15-results.json`.
  - Borrowed-feature page: the same 10 findings as v15.2, rule for rule. `tests/new-rules-test.js` and `tests/panel-extras-test.js` still pass.
  - The in-page drawer loads the new scripts, with the default privacy level Standard.
  - `tests/v152-test.js` is now out of date: it expects redaction off by default and the old switch.
- **Test setup:** the test copy of the extension moves `nativeMessaging` from optional to required permissions, so headless Chromium needs no permission prompt. No other file differs.
- **Found by the owner after release to their own Chrome:** Chrome reported "Permission 'debugger' cannot be listed as optional. This permission will be omitted." Chrome doesn't allow `debugger` as an optional permission, so on a real install the tree check would have had no permission. The test copy had hidden this, because it moved both permissions to required. Fixed: `debugger` is now a required permission (Chrome mentions it at install), and the check still only attaches when the analyst presses Check against Chrome. The tests were rerun with only `nativeMessaging` moved. (Observed) The bridge was installed into the test browser profile with `install-bridge.mjs --user-data-dir`. (Verified)
- **Not tested** (Unknown):
  - The NVDA add-on inside real NVDA on Windows.
  - The installer's Windows registry step.
  - The permission prompts themselves.
  - A screen reader pass over the new panel controls.
  - Agent use from a real AI coding client, beyond the MCP SDK client in the tests.
  - These are labelled untested in the READMEs.

## 14. Case study updated for v15.3 (2026-12-24)
- **New section "Iterate · v15.3"** (`#v153`, features 15–18). Captures of the pu.edu.bd home page in a 400 px panel, light and dark, at the default Standard redaction. The carousels ran for 9 s, then were paused. Script: `tests/pu-v153-shots.js`. Both themes gave identical numbers. (Observed)
- **Numbers shown on the page, from the capture run:** (Observed)
  - 172 findings. The toolbar badge read "172", with the tooltip "6 critical, 36 serious, 104 moderate, 26 minor · automatic scan".
  - 5 carousels seen moving with no pause control (2.2.2).
  - Accessibility tree check: 300 checked, 290 agree (282 match, 8 close), 10 name differences, 6 missing names confirmed, 0 contradicted. The tag attributes were removed afterwards.
  - The ticket view shows a critical unlabeled footer link marked "Confirmed by accessibility tree".
  - 0 axe-core-only findings comes from section 13.
- **Product fixes found while capturing:** (Observed)
  - The tree check's table broke words mid-word in the 400 px panel ("Elem ent"). Cells now break only long words, and the selector column has a minimum width.
  - The owner loaded the build in their own Chrome and got "Permission 'debugger' cannot be listed as optional". `debugger` is now a required permission. Loading the fixed build unmodified in Chromium grants `debugger`, and the committed v15.3 build did not. `tests/v153-test.js` (15 of 15) and `tests/mcp-headless-test.mjs` were rerun on the fixed manifest and pass.
- **Page facts updated:** 74 rules across 32 criteria, 5 export formats, an NVDA bridge and an MCP server, version 15.3. The thumbnail now reads 74 audit rules. (Observed)
- **Checks:** (Observed)
  - axe-core 4.10.2: 0 violations at 1440 light, 1440 dark, 390 light and 320 dark.
  - No text under 12 px, no standalone target under 24 px, and no horizontal scroll (`tests/cs-check.js`).
  - Keyboard checks pass (`tests/cs-keys.js`). Hidden zoom buttons rose from 12 to 16, one `display:none` button for each of the 4 new image pairs in the inactive theme.
- **Packages:** rebuilt `dist/a11ylens-portfolio-upload.zip` (the transform reproduces the previous package exactly from the previous page), `dist/a11ylens-extension-case-study.zip` and `dist/a11ylens-extension-redesign.zip`. The portfolio package was served at `/case-studies/a11ylens/`: no failed requests, the three fonts loaded, all images rendered (apart from the closed lightbox's empty placeholder), and axe-core reported 0 violations. Not published. (Observed)
