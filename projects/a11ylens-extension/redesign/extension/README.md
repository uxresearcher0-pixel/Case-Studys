# A11yLens — UI refresh (redesign build)

This build keeps every v15 feature and changes only the interface:
- A soft neutral palette with a dusty-blue accent, plus light and dark themes.
- Text 12 px or larger, controls 24 px or larger, and visible focus.
- Arrow-key tabs and keyboard-operable collapse controls (`sidepanel-a11y.js`).
- The in-page drawer, on-page inspect card, overlays and screen reader bar are restyled to match.
- Fonts: Atkinson Hyperlegible Next and JetBrains Mono (SIL OFL, see `fonts/`).

Load it from `chrome://extensions`: turn on Developer mode, choose Load unpacked, and select this folder.

## Added in v15.3 (2026-12-24)
v15.3 adds screen reader verification, stronger privacy, more component checks, passive scanning and AI agent automation. Everything is written from scratch for A11yLens.

**Privacy on by default** (Privacy group under Click to inspect):
- Redaction is now **Standard** unless you change it. Standard masks query strings, runs of 5 or more digits, phone numbers, email addresses and field values, keeps only opening tags in snippets, and blurs form fields in screenshots.
- **Strict** also replaces page text quoted in findings, the screen reader log and the focus path with `[text]`, sets the page title to `[text]`, and blurs all page text and images in screenshots except the element being reported.
- **Per site:** choose a different level for the current site (for example Off on a public site, Strict on a records system). Settings are stored as `a11ylens_settings_v1.sites[origin]`.
- Every export (Excel, CSV, HTML, JSON, Markdown, journey and NVDA reports) states the redaction level used at scan time and that nothing leaves the browser.
- **Delete saved data** removes stored scans, baselines, journeys, guided-test notes and the screen reader log; privacy and site settings are kept.

**Screen reader verification**, two tiers (SR log tab):
- **Accessibility tree check.** Compares the A11yLens estimate (role and name) for up to 300 elements, starting with every finding, against Chrome's own accessibility tree through `chrome.debugger`. Results: Match, Close match, Name differs, Role differs, Hidden from AT, Not exposed as a control. Missing-name findings are marked *Confirmed* or *Contradicted by accessibility tree* on the issue card and in exports. Icon-font characters (private-use glyphs) count as no name. Uses the `debugger` permission. Chrome doesn't allow it as an optional permission, so it is listed as required and Chrome mentions it when the extension is installed or updated. A11yLens only attaches when you press Check against Chrome. Chrome shows its "is debugging this browser" bar while the check runs, and A11yLens detaches straight after. Shadow DOM isn't covered.
- **NVDA speech** (Windows). With the A11yLens NVDA add-on and the A11yLens bridge installed (see `../bridge/README.md`), press Start capture, Tab through the page, then Stop and compare. Each focus step shows the A11yLens estimate next to what NVDA actually said, with a match score. Speech is only recorded while capture is on, the speech file is deleted when capture stops, and the raw speech isn't kept once compared. Needs the optional `nativeMessaging` permission.
- The screen reader bar and log remain an estimate; these two tiers are how to check it.

**New automated checks** (`content.js`, rules 25–26; 74 rules across 32 WCAG criteria, up from 53 rules and 20 criteria):
- **Widget patterns (WAI-ARIA APG):** comboboxes without a name, `aria-expanded` or a popup reference; listboxes without a name or options; options and menu items outside their parent role; menus with no menu items; accordion and disclosure toggles without `aria-expanded`, keyboard focus or a button role, or with a broken `aria-controls`; sliders and spinbuttons without a value, name or focus; tree items with children but no `aria-expanded`.
- **More WCAG 2.2 criteria:** carousels seen changing slides with no user input and no pause control (2.2.2, Needs Review); message boxes that aren't live regions (4.1.3); meta refresh (2.2.1); viewports that block zoom (1.4.4); autoplaying sound (1.4.2); videos without a caption track (1.2.2); invalid fields without a linked error, or styled as invalid without `aria-invalid` (3.3.1); selects that navigate on change (3.2.2); sign-in fields that block paste (3.3.8); sticky headers that may cover focus (2.4.11); instructions that rely on colour, shape or position (1.3.3); actions on pointer down (2.5.2); stylesheets that lock orientation (1.3.4).
- A new finding is skipped only when the same element already has a finding for the same criterion.
- **Target size fix (2.5.8):** the spacing test now also checks the 24 px circles of neighbouring small targets, so rows of carousel dots are reported. On pu.edu.bd this closed the 8 axe-core-only findings from v15.2.

**Passive scanning** (Privacy group, "Scan this site automatically"):
- Off by default and set per site. On an allowed site A11yLens scans after the page loads and after content or state changes (at most once every 5 seconds, only while the tab is visible) and shows the finding count on the toolbar button. The badge colour shows the most severe finding, and its tooltip gives the breakdown.

**AI agents** (Issues tab, "AI agents"):
- **Markdown tickets:** "Copy ticket" on every issue card, and a Markdown export of all findings, for GitHub, GitLab, Jira or a coding agent.
- **MCP server** (`../mcp-server/`): lets Claude Code, Cursor or any MCP client run A11yLens headlessly on a URL (`audit_url`, `list_findings`, `get_finding`, `markdown_tickets`, `cross_check_axe`, `verify_accessibility_tree`).
- **Live bridge:** turn on "Allow AI agents" and the same MCP server can use the analyst's open tab (`live_*` tools), including signed-in pages. The bridge listens on 127.0.0.1 only, needs a per-session token stored for the current user, accepts eight read-only commands and logs each one in the panel. Turning the switch off closes the port.

**Untested here:** the NVDA add-on was tested with stub NVDA modules on Linux, not in NVDA on Windows. The Windows registry step of the bridge installer hasn't been run.

## Added in v15.2 (2026-12-24)
These close gaps found when comparing A11yLens with another accessibility extension. Everything is written from scratch for A11yLens.

**Privacy redaction** (switch under Click to inspect, off by default):
- Findings and exports drop query strings from URLs (hash routes such as `#/records` stay). Runs of 5 or more digits become `NNN` and email addresses become `[email]`. This applies to summaries, selectors, root causes, fix examples, page titles and screen reader scripts.
- Element snippets keep only the opening tag, without `value`, `title`, `placeholder` or `aria-valuetext`. Field values in screen reader scripts read `[redacted]`.
- Screenshots blur text fields, selects, text areas, `contenteditable` regions and anything marked `data-private` or `data-phi`.
- **Limits:** other text on screen (names in tables, headings) still shows in screenshots. Short numbers and names inside summaries are not masked. Run the scan again after switching it on.

**New automated checks** (`content.js`, rules 22–24):
- **Data tables:** sortable headers without `aria-sort` (1.3.1, Needs Review); sort headers that only work with a mouse (2.1.1); rows that open on click with no link or button inside (2.1.1); row checkboxes that all share one name (2.4.6).
- **Date pickers:** calendar icons that can't be reached with the keyboard (2.1.1, Needs Review: typing a date may be a full alternative); calendar buttons without `aria-haspopup` or `aria-expanded` (4.1.2); date fields that don't state the format (3.3.2).
- **Custom dropdowns and tabs:** Bootstrap, Select2, Chosen, Tom Select and Choices toggles missing `aria-expanded`, focus or a role (4.1.2, 2.1.1); tablists with no selected tab or more than one, broken `aria-controls`, or every tab as a Tab stop; Bootstrap tab toggles without tab roles.
- **Content on hover or focus (1.4.13):** tooltip triggers that can't take focus; `:hover` rules that reveal content with no matching `:focus` or `:focus-within` rule (Needs Review); visible tooltips not linked with `aria-describedby`.
- **Label in Name (2.5.3):** controls whose `aria-label` or `aria-labelledby` name doesn't contain the visible label.
- To avoid duplicates, an element already reported by an earlier rule (for example rule 10, clickable elements without a role) isn't reported again here.

**New panel tools** (`sidepanel-tools.js`):
- **Journey:** add each page's scan to build one report for a whole flow. It exports as Excel, CSV or HTML, and an issue found on several pages is listed once with the pages it appears on. It's saved in `chrome.storage.local`, up to 30 pages.
- **Cross-check with axe-core:** runs the bundled axe-core 4.10.2 (`vendor/axe.min.js`, MPL-2.0, see `vendor/LICENSE-axe-core.txt`) on the same page. It shows findings both tools report, A11yLens only, and axe only. Each finding's status is added to the exports.
- **Contrast tab:** checks any two colours against 1.4.3, 1.4.6 and 1.4.11, and suggests the nearest passing foreground. The Pick buttons use the browser's EyeDropper where it's available. Contrast findings have an "Open in contrast checker" button.
- **Focus path recording** (Keyboard tab): press Tab through the page while recording. Each step shows the role, name and key, and is flagged when focus lands on a hidden, off-screen or covered element, jumps backwards, or drops to the page body. Click a step to highlight it. The recording is included in the exports.
- **Toolbar badge:** shows the number of findings from the last scan on that tab.
- The screen reader bar is now labelled "Screen reader preview (estimated)". It is A11yLens's estimate of what a screen reader might say, not output from NVDA, JAWS or VoiceOver.

**Name:** the extension is now called just "A11yLens". Version numbers are gone from the panel header, report headings and export file names (for example `a11ylens_categorized_audit.csv`). The version is kept in `manifest.json` only.

**Not included:** a bridge to a real screen reader, an MCP server, and Markdown ticket export.

## Added in v15.1 (2026-12-22)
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
