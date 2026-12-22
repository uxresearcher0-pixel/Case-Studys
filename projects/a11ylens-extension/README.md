# A11yLens extension — UI redesign

A11yLens is a Chrome (Manifest V3) extension built by Shahriar Shanto, UX Engineer. It audits a web page against WCAG 2.2 AA and WAI-ARIA 1.2 and lets you click any element to inspect it. It can also capture annotated screenshots and export reports.

This project redesigns the extension's interface **without changing what it does**.

| Item | Where |
|---|---|
| Original v15 source (read-only) | `evidence/original-v15/` |
| Original v15 screenshots | `evidence/screenshots-original-v15/` |
| Redesigned extension (load unpacked) | `redesign/extension/` |
| Redesign previews | `redesign/preview-*.png`, `redesign/colour-options.png` |
| Redesign plan and decisions | `redesign/REDESIGN_PLAN.md` |
| Regression and accessibility tests | `evidence/tests/` |
| Evidence register (what was checked, and how) | `evidence/evidence-register.md` |
| Discovery and plan | `discovery.md`, `plan.md` |
| Packaged zips | `dist/a11ylens-extension-redesign.zip` (extension) and `dist/a11ylens-extension-case-study.zip` (case study), at the repository root |
| Live-site audit | `evidence/live-audit-pu-edu-bd-2026-12-22/` |

## Status

- The side panel, in-page drawer, edge tab, on-page inspect card, page overlays and screen reader bar are all redesigned.
- The redesign is built and passes automated regression and accessibility checks (see the evidence register).
- **Added later at the owner's request:** five new automated checks (non-text contrast, focus outline removed, colour-only links, open shadow DOM, dialog focus), plus retest against a saved baseline, guided manual tests and JSON export. See `redesign/extension/README.md` and section 9 of the evidence register. The original features are unchanged.
- **Not yet:** testing with real users or with assistive technology such as NVDA or VoiceOver. Nothing here claims WCAG conformance.
- **Case study:** `showcase/index.html` is built in the portfolio case-study style. It is packaged as `dist/a11ylens-extension-case-study.zip` and **not published**; publishing it needs approval.

## Try it

1. Open `chrome://extensions` and turn on Developer mode.
2. Choose **Load unpacked** and select `redesign/extension/` (or the folder inside the zip).
3. Open any web page, open the A11yLens side panel, and select **Run deep audit**.
