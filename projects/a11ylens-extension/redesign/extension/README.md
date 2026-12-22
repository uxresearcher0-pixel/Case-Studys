# A11yLens v15.0 — UI refresh (redesign build)

This build keeps every v15 feature and changes only the interface:
- A soft neutral palette with a dusty-blue accent, plus light and dark themes.
- Text 12 px or larger, controls 24 px or larger, and visible focus.
- Arrow-key tabs and keyboard-operable collapse controls (`sidepanel-a11y.js`).
- The in-page drawer, on-page inspect card, overlays and screen reader bar are restyled to match.
- Fonts: Atkinson Hyperlegible Next and JetBrains Mono (SIL OFL, see `fonts/`).

Load it from `chrome://extensions`: turn on Developer mode, choose Load unpacked, and select this folder.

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
