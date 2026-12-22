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
