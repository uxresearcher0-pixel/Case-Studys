# Discovery

## Verified facts
- The owner built A11yLens and supplied two versions. v14 (`A11yLens_Extension_2.zip`) came first, then v15 (`A11yLens_Extension_v15.zip`, the review target).
- v15 is a Chrome MV3 extension with:
  - A side panel (`sidepanel.html`, `.css`, `.js`, about 2,170 lines of JS).
  - A content script (`content.js`, about 3,530 lines). It builds the in-page drawer, on-page inspect card, overlays and screen reader bar.
  - A background service worker.
- v15 permissions: activeTab, scripting, storage, sidePanel, tabs, downloads, and host access to `<all_urls>`.
- New in v15 compared with v14:
  - Live inspect with "Copy for Doc".
  - Annotated screenshots saved to `Downloads/A11yLens_Shots/` (through `chrome.downloads`).
  - Screenshot paths included in the exports.
- The owner asked to "update the UI without losing the functionality", then review it, then add it to the portfolio.

## Source inventory
| Source | Location | Status |
|---|---|---|
| v14 source | scratch copy, not kept in the repo; its results are kept in `evidence/tests/results/v14-results.json` | Inspected and tested |
| v15 source | `evidence/original-v15/` (read-only copy) | Inspected and tested |
| v15 screenshots (taken in this project) | `evidence/screenshots-original-v15/` | Captured headless at 400 px panel width |
| Owner's portfolio style reference | shahriarshanto.online (read only, not changed) | Viewed |

## Findings on v15 (before redesign)
Each finding is labelled with how it was established. See `evidence/evidence-register.md` for method and output.

- **Observed (axe-core 4.10.2):** the side panel had colour-contrast failures in every tab:

  | Tab | Contrast failures | Missing landmark |
  |---|---|---|
  | Issues | 6 | 1 |
  | Matrix | 3 | 1 |
  | SR log | 4 | 1 |
  | Keyboard | 4 | 1 |
  | Headings | 3 | 1 |
  | Checklist | 3 | 1 |

- **Observed (script measurement):**
  - About 1,300 text elements were smaller than 12 px; most text was 9–11.5 px.
  - 16 of 231 controls were smaller than 24 px.
- **Observed (code reading):**
  - Tabs had no arrow-key support, `aria-controls` or tab panels.
  - The collapse headers were clickable `div`s that couldn't be reached by keyboard.
  - There were no focus styles and no dark theme.
  - Emoji were part of button labels.
- **Observed (screenshot):** the controls took about 45% of the panel height before any results appeared.
- **Observed (code reading):** the v15 code escapes HTML in the documentation bundle and cleans up the download path. Downloads use `conflictAction: "overwrite"`.

## Publication permission and IP
- The extension is the owner's own work.
- The bundled fonts are Atkinson Hyperlegible Next and JetBrains Mono, both under the SIL Open Font License. Their licence files are in `redesign/extension/fonts/`.
- Publishing a portfolio case study needs separate owner approval.

## Gaps and risks
- No user research or usability testing exists. None is claimed.
- No manual screen reader testing (NVDA, JAWS or VoiceOver) has been done on the redesign.
- Tests ran in headless Chromium against one demo page (`evidence/tests/demo-site/`). Behaviour on other sites isn't verified.
- The "Copy for Doc" export and the annotated PNG keep the original v15 styling, because they are output documents rather than UI.
