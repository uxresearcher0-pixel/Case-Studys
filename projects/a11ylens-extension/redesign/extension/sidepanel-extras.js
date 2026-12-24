// A11yLens — retest baseline, JSON export and guided manual tests.
// Loaded after sidepanel.js (shares its top-level functions and `lastAudit`).
(function () {
  "use strict";

  const BASELINE_KEY = "a11ylens_baselines_v1";
  const GUIDED_KEY = "a11ylens_guided_v1";
  const MAX_BASELINES = 40;

  // ---------------------------------------------------------------------------
  // Shared helpers
  // ---------------------------------------------------------------------------
  function pageKey(url) {
    try {
      const u = new URL(url);
      return u.origin + u.pathname.replace(/\/+$/, "") + (u.hash.startsWith("#/") ? u.hash : "");
    } catch (e) {
      return String(url || "");
    }
  }
  function storageGet(key) {
    return new Promise(res => chrome.storage.local.get([key], r => res(r[key] || {})));
  }
  function storageSet(key, value) {
    return new Promise(res => chrome.storage.local.set({ [key]: value }, res));
  }
  // A finding's identity across scans: the rule, the criterion and where it is.
  // Summaries are left out on purpose because they carry measured values
  // (contrast ratios, sizes) that shift when a fix is only partial.
  function fingerprint(issue) {
    return [issue.ruleId, issue.wcag, issue.uniqueSelector || issue.selector || issue.xpath || ""].join("|");
  }
  function slimIssue(issue) {
    return {
      fp: fingerprint(issue),
      ruleId: issue.ruleId,
      wcag: issue.wcag,
      severity: issue.severity,
      verdict: issue.verdict,
      summary: issue.summary,
      selector: issue.uniqueSelector || issue.selector
    };
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString(); } catch (e) { return String(iso); }
  }

  // ---------------------------------------------------------------------------
  // 1. Baseline and retest diff
  // ---------------------------------------------------------------------------
  let currentDiff = null;   // { baseline, fixed[], added[], open[] }
  let currentBaseline = null;

  function computeDiff(baseline, audit) {
    const now = new Map();
    (audit.issues || []).forEach(i => { const s = slimIssue(i); if (!now.has(s.fp)) now.set(s.fp, s); });
    const before = new Map();
    (baseline.issues || []).forEach(s => { if (!before.has(s.fp)) before.set(s.fp, s); });
    const fixed = [], added = [], open = [];
    before.forEach((s, fp) => (now.has(fp) ? open : fixed).push(now.get(fp) || s));
    now.forEach((s, fp) => { if (!before.has(fp)) added.push(s); });
    return { baseline, fixed, added, open };
  }

  async function loadBaselineFor(audit) {
    if (!audit || !audit.url) return null;
    const all = await storageGet(BASELINE_KEY);
    return all[pageKey(audit.url)] || null;
  }

  async function saveBaseline() {
    if (!lastAudit) return;
    const all = await storageGet(BASELINE_KEY);
    const key = pageKey(lastAudit.url);
    all[key] = {
      url: lastAudit.url,
      title: lastAudit.title || "",
      savedAt: new Date().toISOString(),
      scannedAt: lastAudit.timestamp,
      healthScore: (lastAudit.analytics || {}).healthScore,
      count: (lastAudit.issues || []).length,
      issues: (lastAudit.issues || []).map(slimIssue)
    };
    const keys = Object.keys(all).sort((a, b) => String(all[b].savedAt).localeCompare(String(all[a].savedAt)));
    keys.slice(MAX_BASELINES).forEach(k => delete all[k]);
    await storageSet(BASELINE_KEY, all);
    currentBaseline = all[key];
    currentDiff = computeDiff(currentBaseline, lastAudit);
    renderRetest(`Baseline saved: ${currentBaseline.count} findings on this page. Fix issues, then run the scan again to compare.`);
  }

  async function clearBaseline() {
    if (!lastAudit) return;
    const all = await storageGet(BASELINE_KEY);
    delete all[pageKey(lastAudit.url)];
    await storageSet(BASELINE_KEY, all);
    currentBaseline = null;
    currentDiff = null;
    renderRetest("Baseline cleared for this page.");
  }

  function diffList(title, items, cls) {
    if (!items.length) return "";
    const rows = items.slice(0, 50).map(s =>
      `<li><span class="pill sev-${escapeHtml(s.severity)}">${escapeHtml(s.severity)}</span> ${escapeHtml(s.summary)} <code>${escapeHtml(s.selector || "")}</code></li>`
    ).join("");
    const more = items.length > 50 ? `<li class="retest-more">…and ${items.length - 50} more (all included in exports)</li>` : "";
    return `<details class="retest-list ${cls}"><summary>${escapeHtml(title)} (${items.length})</summary><ul>${rows}${more}</ul></details>`;
  }

  function renderRetest(message) {
    const box = document.getElementById("retestPanel");
    if (!box) return;
    const saveBtn = document.getElementById("saveBaselineBtn");
    const clearBtn = document.getElementById("clearBaselineBtn");
    saveBtn.disabled = !lastAudit;
    clearBtn.disabled = !currentBaseline;
    saveBtn.textContent = currentBaseline ? "Update baseline" : "Save baseline";
    const badge = document.getElementById("retestBadge");
    if (badge) badge.textContent = currentDiff
      ? `${currentDiff.fixed.length} fixed · ${currentDiff.added.length} new · ${currentDiff.open.length} open`
      : (currentBaseline ? "baseline saved" : "no baseline");
    const out = document.getElementById("retestResult");
    if (!lastAudit) {
      out.innerHTML = `<p class="retest-note">Run a scan, then save it as the baseline for this page.</p>`;
      return;
    }
    if (!currentDiff) {
      out.innerHTML = `<p class="retest-note">${escapeHtml(message || "No baseline for this page yet. Save this scan to compare later scans against it.")}</p>`;
      return;
    }
    const d = currentDiff;
    out.innerHTML = `
      ${message ? `<p class="retest-note">${escapeHtml(message)}</p>` : ""}
      <p class="retest-note">Compared with the baseline from ${escapeHtml(fmtDate(d.baseline.savedAt))} (${d.baseline.count} findings).</p>
      <div class="retest-counts">
        <div class="retest-count is-fixed"><span>Fixed</span><strong>${d.fixed.length}</strong></div>
        <div class="retest-count is-new"><span>New</span><strong>${d.added.length}</strong></div>
        <div class="retest-count is-open"><span>Still open</span><strong>${d.open.length}</strong></div>
      </div>
      ${diffList("Fixed since baseline", d.fixed, "is-fixed")}
      ${diffList("New since baseline", d.added, "is-new")}
      ${diffList("Still open", d.open, "is-open")}`;
  }

  async function onAudit(audit) {
    currentBaseline = await loadBaselineFor(audit);
    currentDiff = currentBaseline ? computeDiff(currentBaseline, audit) : null;
    renderRetest();
    const bar = document.getElementById("summaryBar");
    if (bar && currentDiff) {
      bar.insertAdjacentHTML("beforeend", ` Retest: <strong>${currentDiff.fixed.length}</strong> fixed, <strong>${currentDiff.added.length}</strong> new, <strong>${currentDiff.open.length}</strong> still open.`);
    }
    const jsonBtn = document.getElementById("exportJsonBtn");
    if (jsonBtn) jsonBtn.disabled = !audit;
    renderGuided();
  }

  // ---------------------------------------------------------------------------
  // 2. Guided manual tests
  // ---------------------------------------------------------------------------
  const GUIDED_TESTS = [
    {
      id: "kb-trap", wcag: "2.1.2", level: "A", title: "No keyboard traps",
      steps: [
        "Click the address bar, then press Tab until focus enters the page.",
        "Keep pressing Tab through every widget: menus, carousels, embedded video, date pickers, modals.",
        "In each widget, check that Tab or Shift+Tab (or Esc for overlays) lets you leave it.",
        "Press Shift+Tab back to the start to confirm the reverse path also works."
      ],
      pass: "Focus can always move on and come back without using a mouse."
    },
    {
      id: "focus-vis", wcag: "2.4.7", level: "AA", title: "Focus is always visible",
      steps: [
        "Press Tab through the page, using the Keyboard tab's tab-stop list as a guide if needed.",
        "At each stop, check that you can see where focus is without searching for it.",
        "Look closely at custom buttons, links in text and form fields; these often lose the outline.",
        "Check any rules flagged as 'CSS Removes the Focus Outline' in the Issues tab."
      ],
      pass: "Every focusable element shows a visible indicator with at least 3:1 contrast."
    },
    {
      id: "focus-obscured", wcag: "2.4.11", level: "AA", title: "Focus is not hidden by sticky content",
      steps: [
        "Scroll down a long page and tab forwards and backwards.",
        "Watch sticky headers, cookie banners, chat buttons and footers.",
        "Check that the focused element is never fully covered by them."
      ],
      pass: "The focused element is at least partly visible at every stop."
    },
    {
      id: "dialog-focus", wcag: "2.4.3", level: "A", title: "Dialogs move and return focus",
      steps: [
        "Open each dialog, drawer, menu or popover using the keyboard (Enter or Space).",
        "Check that focus moves into it, to the first control or its heading.",
        "Tab through it; for a modal, focus should stay inside until it closes.",
        "Close it with its close button and with Esc; focus should return to the control that opened it.",
        "Re-run the scan afterwards; A11yLens records the focus changes it saw while you tested."
      ],
      pass: "Focus moves in on open and back to the trigger on close."
    },
    {
      id: "use-color", wcag: "1.4.1", level: "A", title: "Colour is not the only cue",
      steps: [
        "Press Grayscale in the Visual tools row.",
        "Check links inside paragraphs, required-field markers, error states, selected tabs and chart legends.",
        "Each should still be clear from text, an icon, an underline or a shape."
      ],
      pass: "Nothing needs colour alone to be understood."
    },
    {
      id: "text-spacing", wcag: "1.4.12", level: "AA", title: "Text spacing does not break content",
      steps: [
        "Press Spacing in the Visual tools row (line height 1.5, paragraph spacing 2×, letter 0.12em, word 0.16em).",
        "Scan buttons, tabs, cards, tooltips and form labels.",
        "Check that no text is clipped, overlapped or cut off."
      ],
      pass: "All text stays readable with the increased spacing."
    },
    {
      id: "reflow", wcag: "1.4.10", level: "AA", title: "Content reflows at 320 px",
      steps: [
        "Set the browser zoom to 400% on a 1280 px wide window (about 320 CSS px).",
        "Scroll vertically through the page.",
        "Check that you never need to scroll sideways to read text, except for tables, maps or diagrams."
      ],
      pass: "No two-direction scrolling is needed for ordinary content."
    },
    {
      id: "live-regions", wcag: "4.1.3", level: "AA", title: "Status messages are announced",
      steps: [
        "Turn on the SR viewer, or a real screen reader such as NVDA.",
        "Trigger dynamic messages: search result counts, 'added to cart', toasts, 'saving…'.",
        "Check that each is announced without focus moving to it."
      ],
      pass: "Status updates are spoken while focus stays where it was."
    },
    {
      id: "error-suggest", wcag: "3.3.3", level: "AA", title: "Errors name the field and suggest a fix",
      steps: [
        "Submit each form empty, then with wrong formats (email, phone, date).",
        "Read each error message.",
        "Check it names the field, says what is wrong and how to fix it, and is announced by a screen reader."
      ],
      pass: "Every error is specific, linked to its field and announced."
    }
  ];
  const STATUS_LABEL = { pass: "Pass", fail: "Fail", na: "N/A" };

  let guidedAll = {};
  let guidedPage = "";

  async function loadGuided() {
    guidedAll = await storageGet(GUIDED_KEY);
    // Carry ticks over from the earlier single-checkbox checklist, once.
    if (!guidedAll.__migrated) {
      try {
        const old = JSON.parse(localStorage.getItem("a11ylens_assessment_v10") || "{}");
        const ticked = Object.keys(old).filter(k => old[k]);
        if (ticked.length) {
          guidedAll.__legacy = {};
          ticked.forEach(id => { guidedAll.__legacy[id] = { status: "", note: "Ticked in the earlier checklist (no pass/fail recorded).", at: new Date().toISOString() }; });
        }
      } catch (e) {}
      guidedAll.__migrated = true;
      await storageSet(GUIDED_KEY, guidedAll);
    }
  }
  async function resolveGuidedPage() {
    if (lastAudit && lastAudit.url) return pageKey(lastAudit.url);
    try { const t = await getActiveTab(); return pageKey(t && t.url); } catch (e) { return "unknown"; }
  }
  function pageResults() {
    if (!guidedAll[guidedPage]) guidedAll[guidedPage] = Object.assign({}, guidedAll.__legacy || {});
    return guidedAll[guidedPage];
  }
  let saveTimer = null;
  function persistGuided() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => storageSet(GUIDED_KEY, guidedAll), 250);
  }

  function guidedSummaryText(results) {
    const vals = GUIDED_TESTS.map(t => (results[t.id] || {}).status).filter(Boolean);
    const fails = vals.filter(v => v === "fail").length;
    return `${vals.length} of ${GUIDED_TESTS.length} tests recorded · ${vals.filter(v => v === "pass").length} pass · ${fails} fail · ${vals.filter(v => v === "na").length} N/A`;
  }

  async function renderGuided() {
    const listEl = document.getElementById("assessmentList");
    if (!listEl) return;
    guidedPage = await resolveGuidedPage();
    const results = pageResults();
    const summary = document.getElementById("guidedSummary");
    if (summary) summary.textContent = guidedSummaryText(results);
    const pageLbl = document.getElementById("guidedPage");
    if (pageLbl) pageLbl.textContent = guidedPage || "this page";
    listEl.innerHTML = "";
    GUIDED_TESTS.forEach(test => {
      const r = results[test.id] || {};
      const li = document.createElement("li");
      li.className = "card guided-card" + (r.status ? ` is-${r.status}` : "");
      const name = `gt-${test.id}`;
      li.innerHTML = `
        <div class="guided-head">
          <span class="title">${escapeHtml(test.title)}</span>
          <span class="pill verdict">${escapeHtml(test.wcag)} (${escapeHtml(test.level)})</span>
        </div>
        <details class="guided-steps">
          <summary>How to test (${test.steps.length} steps)</summary>
          <ol>${test.steps.map(s => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
          <p class="guided-pass"><strong>Passes when:</strong> ${escapeHtml(test.pass)}</p>
        </details>
        <fieldset class="guided-result">
          <legend>Result for ${escapeHtml(test.title)}</legend>
          ${["pass", "fail", "na"].map(v => `
            <label class="guided-opt is-${v}">
              <input type="radio" name="${name}" value="${v}" ${r.status === v ? "checked" : ""} />
              <span>${STATUS_LABEL[v]}</span>
            </label>`).join("")}
          <button type="button" class="btn btn-xs guided-reset" ${r.status ? "" : "disabled"}>Clear</button>
        </fieldset>
        <label class="guided-note-lbl" for="${name}-note">Notes</label>
        <textarea id="${name}-note" class="guided-note" rows="2" placeholder="What you checked, where it failed, which assistive tech you used">${escapeHtml(r.note || "")}</textarea>
        ${r.at ? `<p class="guided-when">Last updated ${escapeHtml(fmtDate(r.at))}</p>` : ""}`;
      const update = patch => {
        const cur = pageResults()[test.id] || {};
        pageResults()[test.id] = Object.assign({}, cur, patch, { at: new Date().toISOString() });
        persistGuided();
      };
      li.querySelectorAll(`input[name="${name}"]`).forEach(inp => inp.addEventListener("change", () => {
        update({ status: inp.value });
        li.className = `card guided-card is-${inp.value}`;
        li.querySelector(".guided-reset").disabled = false;
        if (summary) summary.textContent = guidedSummaryText(pageResults());
      }));
      li.querySelector(".guided-reset").addEventListener("click", e => {
        update({ status: "" });
        li.querySelectorAll(`input[name="${name}"]`).forEach(inp => { inp.checked = false; });
        li.className = "card guided-card";
        e.currentTarget.disabled = true;
        if (summary) summary.textContent = guidedSummaryText(pageResults());
      });
      li.querySelector("textarea").addEventListener("input", e => update({ note: e.target.value }));
      listEl.appendChild(li);
    });
  }

  function guidedRows() {
    const results = guidedAll[guidedPage] || {};
    return GUIDED_TESTS.map(t => {
      const r = results[t.id] || {};
      return {
        id: t.id, wcag: t.wcag, level: t.level, title: t.title,
        result: r.status ? STATUS_LABEL[r.status] : "Not tested",
        note: r.note || "", updatedAt: r.at || ""
      };
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Export helpers (used by the CSV / Excel / HTML exports and JSON)
  // ---------------------------------------------------------------------------
  function diffForExport() {
    if (!currentDiff) return null;
    return {
      baselineSavedAt: currentDiff.baseline.savedAt,
      baselineCount: currentDiff.baseline.count,
      fixed: currentDiff.fixed,
      added: currentDiff.added,
      stillOpen: currentDiff.open
    };
  }

  function csvSection() {
    const out = [];
    out.push(csvCell("MANUAL GUIDED TESTS (recorded by the auditor)"));
    out.push(["WCAG SC", "Level", "Test", "Result", "Notes", "Updated"].map(csvCell).join(","));
    guidedRows().forEach(r => out.push([r.wcag, r.level, r.title, r.result, r.note, r.updatedAt].map(csvCell).join(",")));
    out.push("");
    const d = diffForExport();
    out.push(csvCell("RETEST AGAINST BASELINE"));
    if (!d) {
      out.push(csvCell("No baseline saved for this page."));
    } else {
      out.push([csvCell("Baseline saved"), csvCell(d.baselineSavedAt), csvCell("Fixed"), d.fixed.length, csvCell("New"), d.added.length, csvCell("Still open"), d.stillOpen.length].join(","));
      out.push(["Status", "Rule ID", "WCAG", "Severity", "Summary", "Selector"].map(csvCell).join(","));
      [["Fixed", d.fixed], ["New", d.added], ["Still open", d.stillOpen]].forEach(([lbl, arr]) =>
        arr.forEach(s => out.push([lbl, s.ruleId, s.wcag, s.severity, s.summary, s.selector].map(csvCell).join(","))));
    }
    out.push("");
    return out;
  }

  function htmlSection(forExcel) {
    const th = forExcel ? ' style="background:#1E3A8A;color:#fff;"' : "";
    const rows = guidedRows().map(r =>
      `<tr><td>${escapeHtml(r.wcag)} (${escapeHtml(r.level)})</td><td>${escapeHtml(r.title)}</td><td><strong>${escapeHtml(r.result)}</strong></td><td>${escapeHtml(r.note)}</td><td>${escapeHtml(r.updatedAt ? fmtDate(r.updatedAt) : "")}</td></tr>`
    ).join("");
    const d = diffForExport();
    let diffHtml = "<p>No baseline saved for this page.</p>";
    if (d) {
      const dr = [["Fixed", d.fixed], ["New", d.added], ["Still open", d.stillOpen]].map(([lbl, arr]) =>
        arr.map(s => `<tr><td>${lbl}</td><td>${escapeHtml(s.ruleId)}</td><td>${escapeHtml(s.wcag)}</td><td>${escapeHtml(s.severity)}</td><td>${escapeHtml(s.summary)}</td><td><code>${escapeHtml(s.selector || "")}</code></td></tr>`).join("")
      ).join("");
      diffHtml = `<p>Baseline saved ${escapeHtml(fmtDate(d.baselineSavedAt))} (${d.baselineCount} findings): <strong>${d.fixed.length}</strong> fixed, <strong>${d.added.length}</strong> new, <strong>${d.stillOpen.length}</strong> still open.</p>
        <table><thead><tr><th${th}>Status</th><th${th}>Rule</th><th${th}>WCAG</th><th${th}>Severity</th><th${th}>Summary</th><th${th}>Selector</th></tr></thead><tbody>${dr}</tbody></table>`;
    }
    return `<h2>Manual guided tests</h2>
      <p>Results recorded by the auditor in A11yLens. Automated findings above do not cover these checks.</p>
      <table><thead><tr><th${th}>WCAG</th><th${th}>Test</th><th${th}>Result</th><th${th}>Notes</th><th${th}>Updated</th></tr></thead><tbody>${rows}</tbody></table>
      <h2>Retest against baseline</h2>${diffHtml}`;
  }

  function exportJson() {
    if (!lastAudit) return;
    const issues = (lastAudit.issues || []).map(i => {
      const c = Object.assign({}, i);
      delete c.screenshotUrl;
      c.fingerprint = fingerprint(i);
      return c;
    });
    const payload = {
      schema: "a11ylens-audit/1",
      tool: { name: "A11yLens", version: chrome.runtime.getManifest().version },
      exportedAt: new Date().toISOString(),
      note: "Automated findings need manual review. They do not establish WCAG conformance on their own.",
      page: { url: lastAudit.url, routePath: lastAudit.routePath, title: lastAudit.title, scannedAt: lastAudit.timestamp },
      analytics: lastAudit.analytics,
      issues,
      guidedTests: guidedRows(),
      retest: diffForExport()
    };
    if (window.A11yTools) Object.assign(payload, window.A11yTools.jsonExtras());
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    let host = "page";
    try { host = new URL(lastAudit.url).hostname.replace(/[^a-z0-9.-]/gi, "") || "page"; } catch (e) {}
    a.href = url;
    a.download = `a11ylens_${host}_audit.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------------------------------------------------------------------------
  // Wire up
  // ---------------------------------------------------------------------------
  document.getElementById("saveBaselineBtn").addEventListener("click", saveBaseline);
  document.getElementById("clearBaselineBtn").addEventListener("click", clearBaseline);
  document.getElementById("exportJsonBtn").addEventListener("click", exportJson);

  window.A11yExtras = { onAudit, csvSection, htmlSection, renderGuided, fingerprint };

  loadGuided().then(() => {
    renderGuided();
    if (lastAudit) onAudit(lastAudit); else renderRetest();
  });
})();
