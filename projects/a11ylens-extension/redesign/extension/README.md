# A11yLens v15.0 — UI refresh (redesign build)

This build keeps every v15 feature and changes only the interface:
- A soft neutral palette with a dusty-blue accent, plus light and dark themes.
- Text 12 px or larger, controls 24 px or larger, and visible focus.
- Arrow-key tabs and keyboard-operable collapse controls (`sidepanel-a11y.js`).
- The in-page drawer, on-page inspect card, overlays and screen reader bar are restyled to match.
- Fonts: Atkinson Hyperlegible Next and JetBrains Mono (SIL OFL, see `fonts/`).

Load it from `chrome://extensions`: turn on Developer mode, choose Load unpacked, and select this folder.

## Added checks and tools (2026-12-22)
These came out of a side-by-side review against a colleague's extension. They are written from scratch for A11yLens.

**New automated checks** (`content.js`, rules 17–21):
- **Non-text contrast (1.4.11):** form field edges, icon-only buttons and links, and focus outline colours under 3:1. When the backdrop is an image, a gradient or content under a positioned control, the finding is marked Needs Review, because computed colours can't measure it.
- **Focus outline removed (2.4.7):** `:focus` rules that set `outline: none` with nothing visible in its place. These are marked Needs Review, because another rule may still style focus. The `:focus:not(:focus-visible)` pattern is skipped. Cross-origin stylesheets can't be read, and the number skipped is reported in `analytics.extraChecks`.
- **Links told apart by colour alone (1.4.1):** links inside sentences with no underline or other cue, whose colour is under 3:1 from the surrounding text.
- **Open shadow DOM:** unnamed controls, unlabelled fields, images without alt, and text contrast inside web components. Selectors read `host >>> inner`.
- **Dialog and popover focus (2.4.3):** while the page is open, A11yLens watches dialogs, `aria-modal` regions and popovers. It records when focus doesn't move into a dialog that opens, or doesn't return to the trigger when it closes. Open and close dialogs with the keyboard, then run the scan to see what was recorded.

**New panel tools** (`sidepanel-extras.js`):
- **Retest:** save a scan as the baseline for a page, then scan again to see what's fixed, new and still open.
- **Guided manual tests:** the Checklist tab now has 9 tests with steps, Pass/Fail/N/A and notes, saved per page.
- **JSON export:** raw findings, guided test results and the retest diff. The CSV, Excel and HTML exports also include the guided tests and the retest diff.

Automated checks find likely problems; they don't establish WCAG conformance.

---

# A11yLens v15.0 — Live Inspect Copy-for-Documentation (Annotated Indicator Screenshot + Path Edition)

## What's New in v15.0
1. **One-Click `📋 Copy for Doc` Right Inside Live Element Inspection (On-Page Popover & Side Panel):**
   - Clicking any element in **🎯 Live Inspect** mode (both **`🔴 ISSUE FOUND`** and **`🟢 PASSED`**) immediately captures a clean viewport screenshot, draws a high-contrast **Visual Target Indicator** onto the screenshot, assigns a deterministic **`Screenshot File Path`**, and enables one-click **`📋 Copy for Doc`** directly on the **On-Page Floating Card** as well as the **Side Panel Live Banner**.
2. **Canvas-Composited Visual Target Indicator on Captured Screenshots:**
   - **Spotlight Focus Vignette:** Gently dims peripheral areas (`16%`) while keeping the clicked element at `100%` true color and luminance.
   - **Dual-Contrast Target Box & Corner Reticle Brackets (`[ ]`):** White contrast halo + `4px` crimson (`#DC2626`) or emerald (`#16A34A`) border + bold L-shaped corner brackets.
   - **Directional Pointer Arrow & Status Indicator Pill:** Points directly to the inspected element with a badge such as `⚠ ISSUE (CRITICAL • WCAG 4.1.2) — button#saveBtn` or `✓ PASSED (WCAG 2.2 AA • 7.4:1) — a.nav-link`.
   - **Bottom Evidence Metadata Ribbon:** Stamps the Status Indicator, Element Route/CSS Locator Path, UI Region, and Screenshot File Path along the bottom of the PNG.
3. **Complete Paths + Optional Auto-Saved PNG (`💾 PNG` / `💾 Auto-PNG`):**
   - Every copied documentation card and exported Excel/CSV/HTML report includes:
     - **Status / Verdict Indicator** (`🔴 ISSUE FOUND` vs. `🟢 PASSED`)
     - **Element Locator Paths:** `Page URL`, `Route Path`, `UI Region & Coordinates`, `Unique CSS Selector`, `Exact XPath`, and `DOM Breadcrumb Path`
     - **Screenshot File Path:** `Downloads/A11yLens_Shots/a11ylens_<timestamp>_<route>_<selector>_<STATUS>.png`
   - Click **`💾 PNG`** (or check **`💾 Auto-PNG`** in the Side Panel) to save the annotated PNG directly into `Downloads/A11yLens_Shots/` matching the exact path in your documentation!
