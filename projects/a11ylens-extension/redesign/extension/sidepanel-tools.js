// A11yLens v15.2 — privacy redaction, journey sessions, axe-core cross-check,
// contrast checker, observed focus trace and toolbar badge.
// Loaded after sidepanel.js and sidepanel-extras.js (shares their globals).
(function () {
  "use strict";

  const SETTINGS_KEY = "a11ylens_settings_v1";
  const JOURNEY_KEY = "a11ylens_journey_v1";
  const MAX_JOURNEY_PAGES = 30;
  const $ = id => document.getElementById(id);

  function storageGet(key, fallback) {
    return new Promise(res => chrome.storage.local.get([key], r => res(r[key] || fallback)));
  }
  function storageSet(key, value) {
    return new Promise(res => chrome.storage.local.set({ [key]: value }, res));
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString(); } catch (e) { return String(iso || ""); }
  }
  function hostOf(url) {
    try { return new URL(url).hostname.replace(/[^a-z0-9.-]/gi, "") || "page"; } catch (e) { return "page"; }
  }
  const SEV_ORDER = { critical: 0, serious: 1, moderate: 2, minor: 3 };

  // ---------------------------------------------------------------------------
  // 1. Privacy redaction
  // ---------------------------------------------------------------------------
  let settings = { redactLevel: "standard", sites: {} };
  let currentOrigin = "";
  const LEVEL_TEXT = {
    standard: "Standard. Query strings, long numbers, phone numbers, email addresses and field values are masked, and screenshots blur form fields.",
    strict: "Strict. Standard masking, plus page text quoted in findings, the screen reader log and the focus path. Screenshots blur all page text except the element being reported.",
    off: "Off. Findings keep full URLs, element snippets, field values and page text."
  };
  function normaliseSettings(v) {
    const out = Object.assign({ redactLevel: "standard", sites: {} }, v || {});
    if (!v || !v.redactLevel) out.redactLevel = v && v.redact === false ? "off" : "standard";
    delete out.redact;
    out.sites = out.sites || {};
    return out;
  }
  function effectiveLevel() {
    const site = settings.sites[currentOrigin] || {};
    return site.redact || settings.redactLevel;
  }
  function renderRedact() {
    const lvl = effectiveLevel();
    const site = settings.sites[currentOrigin] || {};
    $("redactLevelSel").value = settings.redactLevel;
    $("siteRedactSel").value = site.redact || "";
    $("siteOriginLabel").textContent = currentOrigin ? currentOrigin.replace(/^https?:\/\//, "") : "this site";
    $("siteRedactSel").disabled = !currentOrigin;
    $("autoScanChk").disabled = !currentOrigin;
    $("autoScanChk").checked = Boolean(site.autoScan);
    $("autoScanNote").textContent = site.autoScan
      ? "On for this site. Pages are scanned after they load and after they change, and the count shows on the toolbar button. Other sites are not scanned."
      : "Off. Pages are scanned only when you press Run deep audit.";
    $("redactBadge").hidden = lvl === "off";
    $("redactBadge").textContent = lvl === "strict" ? "Strict redaction" : "Redacted";
    $("redactNote").textContent = (site.redact ? "This site: " : "") + LEVEL_TEXT[lvl];
  }
  async function saveSettings() {
    await storageSet(SETTINGS_KEY, settings);
    renderRedact();
    const lvl = effectiveLevel();
    if (lastAudit && (lastAudit.redactLevel || (lastAudit.issues && lastAudit.issues[0] && lastAudit.issues[0].redacted ? "standard" : "off")) !== lvl) {
      const bar = $("summaryBar");
      if (bar) bar.textContent = `Redaction is now ${lvl}. Run the audit again so the findings and exports match.`;
    }
  }
  function siteEntry() { return (settings.sites[currentOrigin] = settings.sites[currentOrigin] || {}); }
  function pruneSite() { const e = settings.sites[currentOrigin]; if (e && !e.redact && !e.autoScan) delete settings.sites[currentOrigin]; }
  $("redactLevelSel").addEventListener("change", e => { settings.redactLevel = e.target.value; saveSettings(); });
  $("siteRedactSel").addEventListener("change", e => {
    if (!currentOrigin) return;
    const v = e.target.value;
    if (v) siteEntry().redact = v; else if (settings.sites[currentOrigin]) delete settings.sites[currentOrigin].redact;
    pruneSite(); saveSettings();
  });
  $("autoScanChk").addEventListener("change", e => {
    if (!currentOrigin) return;
    if (e.target.checked) siteEntry().autoScan = true; else if (settings.sites[currentOrigin]) delete settings.sites[currentOrigin].autoScan;
    pruneSite(); saveSettings();
  });
  async function refreshOrigin() {
    try {
      const tab = await getActiveTab();
      const u = tab && tab.url ? new URL(tab.url) : null;
      currentOrigin = u && /^https?:$/.test(u.protocol) ? u.origin : "";
    } catch (e) { currentOrigin = ""; }
    renderRedact();
  }
  chrome.tabs.onActivated && chrome.tabs.onActivated.addListener(() => setTimeout(refreshOrigin, 100));
  chrome.tabs.onUpdated && chrome.tabs.onUpdated.addListener((id, info) => { if (info.url || info.status === "complete") refreshOrigin(); });
  $("wipeDataBtn").addEventListener("click", async () => {
    if (!confirm("Delete every saved scan, baseline, journey, guided test result, note and screen reader log from this browser? Privacy and site settings are kept.")) return;
    const all = await new Promise(res => chrome.storage.local.get(null, res));
    const keep = new Set([SETTINGS_KEY, "a11ylens_show_pill_on_close"]);
    await new Promise(res => chrome.storage.local.remove(Object.keys(all).filter(k => !keep.has(k)), res));
    try { chrome.storage.session && await chrome.storage.session.clear(); } catch (e) {}
    try { Object.keys(localStorage).filter(k => /^a11ylens/i.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    location.reload();
  });
  // Mask a value on the panel side too (axe-core targets, journey data).
  function maskText(v) {
    if (effectiveLevel() === "off" || typeof v !== "string") return v;
    return v.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/\d{5,}/g, "NNN");
  }
  function privacyLine() {
    const lvl = (lastAudit && lastAudit.redactLevel) || effectiveLevel();
    return `Privacy: redaction ${lvl} at scan time. ${LEVEL_TEXT[lvl] || ""} A11yLens keeps everything in this browser and sends nothing to a server.`;
  }

  // ---------------------------------------------------------------------------
  // 2. Toolbar badge
  // ---------------------------------------------------------------------------
  async function setBadge(audit) {
    try {
      const tab = await getActiveTab();
      if (!tab || !tab.id || !audit) return;
      const sev = { critical: 0, serious: 0, moderate: 0, minor: 0 };
      (audit.issues || []).forEach(i => { if (sev[i.severity] !== undefined) sev[i.severity]++; });
      await chrome.runtime.sendMessage({ type: "SET_FINDING_BADGE", tabId: tab.id, count: (audit.issues || []).length, sev });
    } catch (e) {}
  }

  // ---------------------------------------------------------------------------
  // 3. Journey sessions (multi-page)
  // ---------------------------------------------------------------------------
  let journey = { startedAt: null, pages: [] };

  function pageKey(url) {
    try { const u = new URL(url); return u.origin + u.pathname.replace(/\/+$/, "") + (u.hash.startsWith("#/") ? u.hash : ""); }
    catch (e) { return String(url || ""); }
  }
  function slim(i) {
    return {
      ruleId: i.ruleId, wcag: i.wcag, level: i.level, severity: i.severity, verdict: i.verdict,
      category: i.category, summary: i.summary, selector: i.uniqueSelector || i.selector || ""
    };
  }
  function journeyRowKey(i) { return [i.ruleId, i.wcag, i.selector].join("|"); }

  function renderJourney() {
    const n = journey.pages.length;
    $("journeyBadge").textContent = `${n} page${n === 1 ? "" : "s"}`;
    $("journeyAddBtn").disabled = !lastAudit;
    const inJourney = lastAudit && journey.pages.some(p => p.key === pageKey(lastAudit.url));
    $("journeyAddBtn").textContent = inJourney ? "Update this page" : "Add this scan";
    ["journeyClearBtn", "journeyXlsBtn", "journeyCsvBtn", "journeyHtmlBtn"].forEach(id => { $(id).disabled = n === 0; });
    const list = $("journeyList");
    list.innerHTML = "";
    journey.pages.forEach((p, idx) => {
      const li = document.createElement("li");
      li.className = "journey-item";
      li.innerHTML = `<div class="journey-text"><strong>${escapeHtml(idx + 1 + ". " + (p.title || p.url))}</strong>
        <span>${escapeHtml(p.routePath || p.url)} · ${p.issues.length} findings · health ${escapeHtml(String(p.health ?? "–"))}</span></div>
        <button type="button" class="btn btn-secondary journey-remove" aria-label="Remove ${escapeHtml(p.title || "page")} from the journey">Remove</button>`;
      li.querySelector("button").addEventListener("click", async () => {
        journey.pages.splice(idx, 1);
        await storageSet(JOURNEY_KEY, journey);
        renderJourney();
      });
      list.appendChild(li);
    });
  }
  async function addToJourney() {
    if (!lastAudit) return;
    const key = pageKey(lastAudit.url);
    const entry = {
      key, url: lastAudit.url, routePath: lastAudit.routePath, title: lastAudit.title || "",
      scannedAt: lastAudit.timestamp, addedAt: new Date().toISOString(),
      health: (lastAudit.analytics || {}).healthScore,
      redacted: Boolean(lastAudit.issues && lastAudit.issues[0] && lastAudit.issues[0].redacted),
      redactLevel: lastAudit.redactLevel || "",
      issues: (lastAudit.issues || []).map(slim)
    };
    const at = journey.pages.findIndex(p => p.key === key);
    if (at >= 0) journey.pages[at] = entry; else journey.pages.push(entry);
    if (!journey.startedAt) journey.startedAt = entry.addedAt;
    journey.pages = journey.pages.slice(-MAX_JOURNEY_PAGES);
    await storageSet(JOURNEY_KEY, journey);
    renderJourney();
    $("journeyAddBtn").textContent = "Added";
    setTimeout(renderJourney, 1200);
  }
  async function clearJourney() {
    if (!confirm("Clear every page from this journey?")) return;
    journey = { startedAt: null, pages: [] };
    await storageSet(JOURNEY_KEY, journey);
    renderJourney();
  }
  // Issues across pages, with repeated ones merged.
  function journeyRows() {
    const map = new Map();
    journey.pages.forEach((p, pi) => p.issues.forEach(i => {
      const k = journeyRowKey(i);
      if (!map.has(k)) map.set(k, Object.assign({}, i, { pages: [] }));
      const row = map.get(k);
      if (!row.pages.includes(pi)) row.pages.push(pi);
    }));
    return [...map.values()].sort((a, b) =>
      (b.pages.length - a.pages.length) || ((SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9)) || String(a.ruleId).localeCompare(b.ruleId));
  }
  function journeyStats() {
    const rows = journeyRows();
    const total = journey.pages.reduce((s, p) => s + p.issues.length, 0);
    const repeated = rows.filter(r => r.pages.length > 1).length;
    return { rows, total, unique: rows.length, repeated };
  }
  function pageLabel(pi) { const p = journey.pages[pi]; return p ? `${pi + 1}. ${p.title || p.routePath || p.url}` : String(pi + 1); }
  function sevCounts(issues) {
    const c = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    issues.forEach(i => { if (c[i.severity] !== undefined) c[i.severity]++; });
    return c;
  }

  function journeyTablesHtml(forExcel) {
    const th = forExcel ? ' style="background:#1E3A8A;color:#fff;font-weight:bold;"' : "";
    const st = journeyStats();
    const pagesRows = journey.pages.map((p, pi) => {
      const c = sevCounts(p.issues);
      return `<tr><td>${pi + 1}</td><td>${escapeHtml(p.title)}</td><td>${escapeHtml(p.routePath || p.url)}</td><td>${p.issues.length}</td><td>${c.critical}</td><td>${c.serious}</td><td>${c.moderate}</td><td>${c.minor}</td><td>${escapeHtml(String(p.health ?? ""))}</td><td>${escapeHtml(fmtDate(p.scannedAt))}</td></tr>`;
    }).join("");
    const issueRows = st.rows.map(r => `<tr><td>${r.pages.length}</td><td>${escapeHtml(r.pages.map(pageLabel).join("; "))}</td><td>${escapeHtml(r.severity)}</td><td>${escapeHtml(r.wcag)} (${escapeHtml(r.level || "")})</td><td>${escapeHtml(r.category)}</td><td>${escapeHtml(r.ruleId)}</td><td>${escapeHtml(r.summary)}</td><td>${escapeHtml(r.verdict)}</td><td><code>${escapeHtml(r.selector)}</code></td></tr>`).join("");
    return `
      <p><strong>${journey.pages.length}</strong> pages · <strong>${st.total}</strong> findings in total · <strong>${st.unique}</strong> unique issues · <strong>${st.repeated}</strong> repeat on more than one page (often shared headers, menus or footers: fix once, fix everywhere).</p>
      <h2>Pages</h2>
      <table border="1" cellspacing="0" cellpadding="4"><thead><tr><th${th}>#</th><th${th}>Title</th><th${th}>Route</th><th${th}>Findings</th><th${th}>Critical</th><th${th}>Serious</th><th${th}>Moderate</th><th${th}>Minor</th><th${th}>Health</th><th${th}>Scanned</th></tr></thead><tbody>${pagesRows}</tbody></table>
      <h2>Issues across the journey</h2>
      <table border="1" cellspacing="0" cellpadding="4"><thead><tr><th${th}>Pages</th><th${th}>Found on</th><th${th}>Severity</th><th${th}>WCAG</th><th${th}>Category</th><th${th}>Rule</th><th${th}>Summary</th><th${th}>Verdict</th><th${th}>Selector</th></tr></thead><tbody>${issueRows}</tbody></table>`;
  }
  const JOURNEY_NOTE_BASE = "Automated findings need manual review. They do not establish WCAG conformance on their own.";
  function journeyNote() {
    const lv = [...new Set(journey.pages.map(p => p.redactLevel || (p.redacted ? "standard" : "off")))];
    return `${JOURNEY_NOTE_BASE} Privacy: redaction ${lv.join(" / ") || "unknown"} at scan time; A11yLens keeps everything in this browser and sends nothing to a server.`;
  }
  function exportJourneyHtml() {
    const host = journey.pages[0] ? hostOf(journey.pages[0].url) : "site";
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>A11yLens journey report — ${escapeHtml(host)}</title>
      <style>body{font-family:system-ui,sans-serif;color:#222;margin:24px;line-height:1.45}table{border-collapse:collapse;width:100%;font-size:13px;margin:8px 0 24px}th,td{border:1px solid #ccd;padding:6px 8px;text-align:left;vertical-align:top}th{background:#2f4a63;color:#fff}code{font-size:12px;overflow-wrap:anywhere}h1{margin-bottom:4px}</style></head>
      <body><h1>A11yLens — Journey report</h1>
      <p>Started ${escapeHtml(fmtDate(journey.startedAt))} · exported ${escapeHtml(fmtDate(new Date().toISOString()))}${journey.pages.some(p => p.redacted) ? " · private data redacted" : ""}</p>
      <p>${escapeHtml(journeyNote())}</p>${journeyTablesHtml(false)}</body></html>`;
    download(`a11ylens_${host}_journey.html`, html, "text/html;charset=utf-8");
  }
  function exportJourneyXls() {
    const host = journey.pages[0] ? hostOf(journey.pages[0].url) : "site";
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body>
      <h1>A11yLens — Journey report (${escapeHtml(host)})</h1><p>${escapeHtml(journeyNote())}</p>${journeyTablesHtml(true)}</body></html>`;
    download(`a11ylens_${host}_journey.xls`, "\uFEFF" + html, "application/vnd.ms-excel;charset=utf-8;");
  }
  function exportJourneyCsv() {
    const host = journey.pages[0] ? hostOf(journey.pages[0].url) : "site";
    const st = journeyStats();
    const out = [];
    out.push(csvCell("A11YLENS — JOURNEY REPORT"));
    out.push(csvCell(journeyNote()));
    out.push([csvCell("Pages"), journey.pages.length, csvCell("Findings"), st.total, csvCell("Unique issues"), st.unique, csvCell("Repeated on 2+ pages"), st.repeated].join(","));
    out.push("");
    out.push(["#", "Title", "Route", "Findings", "Critical", "Serious", "Moderate", "Minor", "Health", "Scanned"].map(csvCell).join(","));
    journey.pages.forEach((p, pi) => { const c = sevCounts(p.issues); out.push([pi + 1, p.title, p.routePath || p.url, p.issues.length, c.critical, c.serious, c.moderate, c.minor, p.health ?? "", p.scannedAt].map(csvCell).join(",")); });
    out.push("");
    out.push(["Pages", "Found on", "Severity", "WCAG", "Level", "Category", "Rule", "Summary", "Verdict", "Selector"].map(csvCell).join(","));
    st.rows.forEach(r => out.push([r.pages.length, r.pages.map(pageLabel).join("; "), r.severity, r.wcag, r.level, r.category, r.ruleId, r.summary, r.verdict, r.selector].map(csvCell).join(",")));
    download(`a11ylens_${host}_journey.csv`, "\uFEFF" + out.join("\r\n"), "text/csv;charset=utf-8;");
  }

  // ---------------------------------------------------------------------------
  // 4. axe-core cross-check
  // ---------------------------------------------------------------------------
  let axeResult = null;

  async function runAxe() {
    if (!lastAudit) return;
    const btn = $("axeRunBtn");
    const out = $("axeResult");
    btn.disabled = true;
    btn.textContent = "Running…";
    out.innerHTML = `<p class="retest-note">Running axe-core on the page…</p>`;
    try {
      const tab = await getActiveTab();
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["vendor/axe.min.js"] });
      const [res] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: async () => {
          const own = n => n.closest && n.closest("[id^='__a11ylens']");
          const r = await window.axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
            resultTypes: ["violations"]
          });
          const els = window.__a11yLensElements || [];
          const near = (a, b) => a && b && (a === b || a.parentElement === b || b.parentElement === a);
          return {
            version: window.axe.version,
            violations: r.violations.map(v => ({
              id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl,
              wcag: v.tags.filter(t => /^wcag\d{3,}$/.test(t)).map(t => t.replace(/^wcag(\d)(\d)(\d+)$/, "$1.$2.$3")),
              nodes: v.nodes.slice(0, 40).map(n => {
                let el = null;
                try { if (n.target.length === 1 && typeof n.target[0] === "string") el = document.querySelector(n.target[0]); } catch (e) {}
                if (el && own(el)) return null;
                const matched = [];
                if (el) els.forEach((x, i) => { if (near(x, el)) matched.push(i); });
                return { target: n.target.join(" >>> "), matched };
              }).filter(Boolean)
            })).filter(v => v.nodes.length)
          };
        }
      });
      const data = res && res.result;
      if (!data) throw new Error("No result from the page");
      const matchedIdx = new Set();
      let axeNodes = 0, axeOnly = [];
      data.violations.forEach(v => v.nodes.forEach(n => {
        axeNodes++;
        n.target = maskText(n.target);
        if (n.matched.length) n.matched.forEach(i => matchedIdx.add(i));
        else axeOnly.push({ id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl, wcag: v.wcag.join(", "), target: n.target });
      }));
      (lastAudit.issues || []).forEach((iss, i) => { iss.crossCheck = matchedIdx.has(i) ? "Also found by axe-core" : "A11yLens only"; });
      const both = matchedIdx.size;
      axeResult = {
        ranAt: new Date().toISOString(), axeVersion: data.version, url: lastAudit.url,
        axeRules: data.violations.length, axeNodes, bothTools: both,
        a11ylensOnly: (lastAudit.issues || []).length - both, axeOnly
      };
      renderAxe();
    } catch (e) {
      out.innerHTML = `<p class="retest-note">axe-core couldn't run on this page (${escapeHtml(String(e.message || e))}). Browser pages and the Chrome Web Store can't be scanned.</p>`;
    }
    btn.disabled = !lastAudit;
    btn.textContent = "Run axe-core again";
  }
  function renderAxe() {
    const out = $("axeResult");
    const badge = $("axeBadge");
    if (!axeResult || !lastAudit || axeResult.url !== lastAudit.url) {
      badge.textContent = "not run";
      out.innerHTML = "";
      return;
    }
    const a = axeResult;
    badge.textContent = `${a.bothTools} agree · ${a.axeOnly.length} axe only`;
    const rows = a.axeOnly.slice(0, 40).map(x =>
      `<li><span class="pill sev-${escapeHtml(x.impact === "critical" ? "critical" : x.impact === "serious" ? "serious" : x.impact === "moderate" ? "moderate" : "minor")}">${escapeHtml(x.impact || "n/a")}</span> <strong>${escapeHtml(x.id)}</strong> ${escapeHtml(x.help)}${x.wcag ? ` (WCAG ${escapeHtml(x.wcag)})` : ""} <code>${escapeHtml(x.target)}</code></li>`).join("");
    out.innerHTML = `
      <p class="retest-note">axe-core ${escapeHtml(a.axeVersion)} found ${a.axeNodes} problem${a.axeNodes === 1 ? "" : "s"} across ${a.axeRules} rule${a.axeRules === 1 ? "" : "s"}.</p>
      <div class="retest-counts">
        <div class="retest-count is-fixed"><span>Both tools</span><strong>${a.bothTools}</strong></div>
        <div class="retest-count is-open"><span>A11yLens only</span><strong>${a.a11ylensOnly}</strong></div>
        <div class="retest-count is-new"><span>axe only</span><strong>${a.axeOnly.length}</strong></div>
      </div>
      <p class="retest-note">"Both tools" counts A11yLens findings on the same element as an axe-core result. A11yLens-only findings are often checks axe doesn't run (screen reader cues, focus watching, component patterns); axe-only items are worth checking by hand. Each finding's cross-check status is included in the exports.</p>
      ${rows ? `<details class="retest-list is-new"><summary>axe-core only (${a.axeOnly.length})</summary><ul>${rows}</ul></details>` : ""}`;
  }

  // ---------------------------------------------------------------------------
  // 5. Contrast checker
  // ---------------------------------------------------------------------------
  function parseHex(v) {
    let h = String(v || "").trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(h)) h = h.split("").map(c => c + c).join("");
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  const toHex = c => "#" + [c.r, c.g, c.b].map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("").toUpperCase();
  function lum(c) {
    const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  // Nearest colour to fg (mixing toward black or white) that reaches target on bg.
  function nearestPassing(fg, bg, target) {
    let best = null;
    [{ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }].forEach(end => {
      if (ratio(end, bg) < target) return;
      let lo = 0, hi = 1;
      for (let k = 0; k < 24; k++) {
        const mid = (lo + hi) / 2;
        const c = { r: fg.r + (end.r - fg.r) * mid, g: fg.g + (end.g - fg.g) * mid, b: fg.b + (end.b - fg.b) * mid };
        if (ratio(c, bg) >= target) hi = mid; else lo = mid;
      }
      const c = { r: fg.r + (end.r - fg.r) * hi, g: fg.g + (end.g - fg.g) * hi, b: fg.b + (end.b - fg.b) * hi };
      const rc = { r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b) };
      if (ratio(rc, bg) < target) { const e2 = end.r ? 1 : -1; rc.r += e2; rc.g += e2; rc.b += e2; }
      if (!best || hi < best.amount) best = { color: toHex(rc), amount: hi };
    });
    return best && best.color;
  }
  function renderContrast() {
    const fgIn = $("ccFg"), bgIn = $("ccBg");
    const fg = parseHex(fgIn.value), bg = parseHex(bgIn.value);
    fgIn.setAttribute("aria-invalid", String(!fg));
    bgIn.setAttribute("aria-invalid", String(!bg));
    if (!fg || !bg) {
      $("ccRatio").textContent = "Enter colours as 3- or 6-digit hex, for example #333 or #1F4E79.";
      $("ccResults").innerHTML = "";
      $("ccFix").textContent = "";
      return;
    }
    $("ccFgWell").value = toHex(fg).toLowerCase();
    $("ccBgWell").value = toHex(bg).toLowerCase();
    const pv = $("ccPreview");
    pv.style.color = toHex(fg);
    pv.style.background = toHex(bg);
    pv.querySelector(".cc-chip").style.borderColor = toHex(fg);
    const r = ratio(fg, bg);
    const shown = Math.floor(r * 100) / 100;
    $("ccRatio").innerHTML = `Contrast ratio <strong>${shown.toFixed(2)}:1</strong>`;
    const checks = [
      ["Normal text", "1.4.3 AA", 4.5], ["Large text (24 px, or 18.66 px bold)", "1.4.3 AA", 3],
      ["Normal text", "1.4.6 AAA", 7], ["Large text", "1.4.6 AAA", 4.5],
      ["Icons, field edges, focus rings", "1.4.11 AA", 3]
    ];
    $("ccResults").innerHTML = checks.map(([what, sc, min]) => {
      const ok = r >= min;
      return `<li class="cc-res ${ok ? "is-pass" : "is-fail"}"><span class="cc-verdict">${ok ? "Pass" : "Fail"}</span><span>${escapeHtml(what)} · ${escapeHtml(sc)} · needs ${min}:1</span></li>`;
    }).join("");
    if (r < 4.5) {
      const fix = nearestPassing(fg, bg, 4.5);
      const fix3 = r < 3 ? nearestPassing(fg, bg, 3) : null;
      $("ccFix").innerHTML = fix ? `Nearest foreground for normal text (4.5:1): <code>${fix}</code>${fix3 ? ` · for large text and UI (3:1): <code>${fix3}</code>` : ""}` : "No foreground colour reaches 4.5:1 on this background; change the background.";
    } else {
      $("ccFix").textContent = "";
    }
  }
  function syncFromWell(wellId, inputId) {
    $(wellId).addEventListener("input", e => { $(inputId).value = e.target.value.toUpperCase(); renderContrast(); });
  }
  async function pickColour(inputId) {
    if (!window.EyeDropper) return;
    try {
      const r = await new window.EyeDropper().open();
      if (r && r.sRGBHex) { $(inputId).value = r.sRGBHex.toUpperCase(); renderContrast(); }
    } catch (e) { /* cancelled */ }
  }
  $("ccFg").addEventListener("input", renderContrast);
  $("ccBg").addEventListener("input", renderContrast);
  syncFromWell("ccFgWell", "ccFg");
  syncFromWell("ccBgWell", "ccBg");
  $("ccSwapBtn").addEventListener("click", () => { const a = $("ccFg").value; $("ccFg").value = $("ccBg").value; $("ccBg").value = a; renderContrast(); });
  if (window.EyeDropper) {
    $("ccFgPick").addEventListener("click", () => pickColour("ccFg"));
    $("ccBgPick").addEventListener("click", () => pickColour("ccBg"));
  } else {
    $("ccFgPick").hidden = true;
    $("ccBgPick").hidden = true;
  }
  // Let a contrast finding open in the checker: any card swatch pair with data.
  window.A11yOpenInContrast = (fgHex, bgHex) => {
    if (fgHex) $("ccFg").value = fgHex;
    if (bgHex) $("ccBg").value = bgHex;
    renderContrast();
    switchTab("contrast");
    const t = $("tab-contrast");
    if (t && t.scrollIntoView) t.scrollIntoView({ block: "nearest", inline: "center" });
  };
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".cc-open");
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    window.A11yOpenInContrast(b.dataset.fg, b.dataset.bg);
    $("ccFg").focus();
  }, true);
  renderContrast();

  // ---------------------------------------------------------------------------
  // 6. Observed focus trace
  // ---------------------------------------------------------------------------
  let traceTimer = null;
  let traceEvents = [];
  const FLAG_TEXT = {
    hidden: ["Hidden", "Focus is on an element you can't see (2.4.7)"],
    offscreen: ["Off screen", "Focus is outside the visible area (2.4.7, 2.4.11)"],
    covered: ["Covered", "Something sits on top of the focused element (2.4.11)"],
    backwards: ["Backwards", "Tab moved focus back up the page (2.4.3)"],
    lost: ["Lost", "Focus dropped to the page body (2.4.3)"]
  };
  function renderTrace(state) {
    traceEvents = (state && state.events) || traceEvents;
    const on = Boolean(state && state.on);
    $("traceStartBtn").disabled = on;
    $("traceStopBtn").disabled = !on;
    const flagged = traceEvents.filter(e => e.flags && e.flags.length).length;
    $("traceSummary").textContent = (on ? "Recording. Click into the page and press Tab. " : (traceEvents.length ? "Stopped. " : "Not recording. ")) +
      (traceEvents.length ? `${traceEvents.length} step${traceEvents.length === 1 ? "" : "s"}, ${flagged} flagged.` : "");
    const list = $("traceList");
    list.innerHTML = "";
    traceEvents.forEach((ev, i) => {
      const li = document.createElement("li");
      li.className = "trace-item" + (ev.flags.length ? " is-flagged" : "");
      const flags = ev.flags.map(f => `<span class="pill trace-flag" title="${escapeHtml((FLAG_TEXT[f] || [f, f])[1])}">${escapeHtml((FLAG_TEXT[f] || [f])[0])}</span>`).join(" ");
      li.innerHTML = `<button type="button" class="trace-btn" aria-label="Show step ${ev.step} on the page">
        <span class="trace-step">${ev.step}</span>
        <span class="trace-main"><strong>${escapeHtml(ev.role || "")}</strong> ${escapeHtml(ev.name || "(no name)")}<code>${escapeHtml(ev.selector || "")}</code></span>
        <span class="trace-via">${escapeHtml(ev.via || "")}</span></button>${flags ? `<div class="trace-flags">${flags}</div>` : ""}`;
      li.querySelector("button").addEventListener("click", () => sendToTab({ type: "FOCUS_TRACE", cmd: "highlight", idx: i }).catch(() => {}));
      list.appendChild(li);
    });
  }
  async function traceCmd(cmd) {
    try { const st = await sendToTab({ type: "FOCUS_TRACE", cmd }); renderTrace(st); return st; }
    catch (e) { $("traceSummary").textContent = "Couldn't reach the page. Reload it and try again."; return null; }
  }
  $("traceStartBtn").addEventListener("click", async () => {
    const st = await traceCmd("start");
    if (st && st.on) {
      clearInterval(traceTimer);
      traceTimer = setInterval(() => traceCmd("get"), 1000);
      $("traceStopBtn").focus();
    }
  });
  $("traceStopBtn").addEventListener("click", async () => {
    clearInterval(traceTimer);
    await traceCmd("stop");
    $("traceStartBtn").focus();
  });
  $("traceClearBtn").addEventListener("click", () => traceCmd("clear"));

  function traceForExport() {
    return traceEvents.map(e => ({ step: e.step, via: e.via, role: e.role, name: e.name, selector: e.selector, flags: e.flags.map(f => (FLAG_TEXT[f] || [f])[0]).join(", ") }));
  }

  // ---------------------------------------------------------------------------
  // 7. Hook into the scan and the existing exports
  // ---------------------------------------------------------------------------
  function htmlSection(forExcel) {
    const th = forExcel ? ' style="background:#1E3A8A;color:#fff;"' : "";
    let out = `<h2>Privacy</h2><p>${escapeHtml(privacyLine())}</p>`;
    if (axeResult && lastAudit && axeResult.url === lastAudit.url) {
      const rows = axeResult.axeOnly.map(x => `<tr><td>${escapeHtml(x.impact || "")}</td><td>${escapeHtml(x.id)}</td><td>${escapeHtml(x.help)}</td><td>${escapeHtml(x.wcag)}</td><td><code>${escapeHtml(x.target)}</code></td></tr>`).join("");
      out += `<h2>Cross-check with axe-core ${escapeHtml(axeResult.axeVersion)}</h2>
        <p>Both tools: <strong>${axeResult.bothTools}</strong> · A11yLens only: <strong>${axeResult.a11ylensOnly}</strong> · axe-core only: <strong>${axeResult.axeOnly.length}</strong></p>
        ${rows ? `<table><thead><tr><th${th}>Impact</th><th${th}>axe rule</th><th${th}>Problem</th><th${th}>WCAG</th><th${th}>Target</th></tr></thead><tbody>${rows}</tbody></table>` : ""}`;
    }
    const tr = traceForExport();
    if (tr.length) {
      out += `<h2>Recorded focus path</h2><p>${tr.length} steps, ${tr.filter(t => t.flags).length} flagged.</p>
        <table><thead><tr><th${th}>Step</th><th${th}>Key</th><th${th}>Role</th><th${th}>Name</th><th${th}>Selector</th><th${th}>Flags</th></tr></thead><tbody>${tr.map(t => `<tr><td>${t.step}</td><td>${escapeHtml(t.via)}</td><td>${escapeHtml(t.role)}</td><td>${escapeHtml(t.name)}</td><td><code>${escapeHtml(t.selector)}</code></td><td>${escapeHtml(t.flags)}</td></tr>`).join("")}</tbody></table>`;
    }
    return out;
  }
  function csvSection() {
    const out = [csvCell(privacyLine()), ""];
    if (axeResult && lastAudit && axeResult.url === lastAudit.url) {
      out.push(csvCell(`CROSS-CHECK WITH AXE-CORE ${axeResult.axeVersion}`));
      out.push([csvCell("Both tools"), axeResult.bothTools, csvCell("A11yLens only"), axeResult.a11ylensOnly, csvCell("axe-core only"), axeResult.axeOnly.length].join(","));
      out.push(["Impact", "axe rule", "Problem", "WCAG", "Target"].map(csvCell).join(","));
      axeResult.axeOnly.forEach(x => out.push([x.impact, x.id, x.help, x.wcag, x.target].map(csvCell).join(",")));
      out.push("");
    }
    const tr = traceForExport();
    if (tr.length) {
      out.push(csvCell("RECORDED FOCUS PATH"));
      out.push(["Step", "Key", "Role", "Name", "Selector", "Flags"].map(csvCell).join(","));
      tr.forEach(t => out.push([t.step, t.via, t.role, t.name, t.selector, t.flags].map(csvCell).join(",")));
      out.push("");
    }
    return out;
  }
  function jsonExtras() {
    return {
      redacted: Boolean(lastAudit && lastAudit.issues && lastAudit.issues[0] && lastAudit.issues[0].redacted),
      privacy: { redactLevel: (lastAudit && lastAudit.redactLevel) || effectiveLevel(), note: privacyLine() },
      crossCheck: axeResult && lastAudit && axeResult.url === lastAudit.url ? axeResult : null,
      focusTrace: traceForExport()
    };
  }

  function onAudit(audit) {
    setBadge(audit);
    $("axeRunBtn").disabled = !audit;
    axeResult = null; // a fresh scan invalidates the old comparison
    renderAxe();
    renderJourney();
  }

  const ex = window.A11yExtras;
  if (ex) {
    const baseOnAudit = ex.onAudit, baseCsv = ex.csvSection, baseHtml = ex.htmlSection;
    ex.onAudit = a => { baseOnAudit(a); onAudit(a); };
    ex.csvSection = () => [...baseCsv(), ...csvSection()];
    ex.htmlSection = forExcel => baseHtml(forExcel) + htmlSection(forExcel);
  }
  window.A11yTools = { jsonExtras, maskText, privacyLine, effectiveLevel, getSettings: () => settings, saveSettings: async patch => { Object.assign(settings, patch); await storageSet(SETTINGS_KEY, settings); } };

  $("journeyAddBtn").addEventListener("click", addToJourney);
  $("journeyClearBtn").addEventListener("click", clearJourney);
  $("journeyXlsBtn").addEventListener("click", exportJourneyXls);
  $("journeyCsvBtn").addEventListener("click", exportJourneyCsv);
  $("journeyHtmlBtn").addEventListener("click", exportJourneyHtml);
  $("axeRunBtn").addEventListener("click", runAxe);

  Promise.all([storageGet(SETTINGS_KEY, null), storageGet(JOURNEY_KEY, { startedAt: null, pages: [] })]).then(([s, j]) => {
    settings = normaliseSettings(s);
    journey = Object.assign({ startedAt: null, pages: [] }, j);
    refreshOrigin();
    renderJourney();
    if (lastAudit) onAudit(lastAudit);
    sendToTab({ type: "FOCUS_TRACE", cmd: "get" }).then(st => {
      renderTrace(st);
      if (st && st.on) traceTimer = setInterval(() => traceCmd("get"), 1000);
    }).catch(() => {});
  });
})();
