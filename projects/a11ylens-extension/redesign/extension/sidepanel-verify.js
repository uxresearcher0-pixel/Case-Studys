// A11yLens v15.3 — verification and automation in the side panel
//   1. Accessibility tree check (chrome.debugger; Chrome only allows it as a required permission)
//   2. NVDA speech capture through the A11yLens bridge (native messaging, optional permission)
//   3. "Allow AI agents" switch for the live MCP bridge (connection runs in the background worker)
//   4. Markdown ticket export
// Uses globals from sidepanel.js (lastAudit, sendToTab, getActiveTab, escapeHtml)
// and helpers from sidepanel-tools.js (window.A11yTools).
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const T = () => window.A11yTools || {};
  const esc = s => (typeof escapeHtml === "function" ? escapeHtml(s) : String(s == null ? "" : s));
  const level = () => (T().effectiveLevel ? T().effectiveLevel() : "standard");
  const maskName = v => (level() === "strict" ? (v ? "[text]" : "") : (T().maskText ? T().maskText(v) : v));

  function download(name, text, type) {
    const blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // ---------------------------------------------------------------------------
  // 1. Accessibility tree check
  // ---------------------------------------------------------------------------
  let axResult = null;
  async function ensurePermission(name) {
    if (!chrome.permissions) return false;
    if (await chrome.permissions.contains({ permissions: [name] })) return true;
    try { return await chrome.permissions.request({ permissions: [name] }); } catch (e) { return false; }
  }
  async function runAxVerify() {
    const btn = $("axVerifyBtn"), out = $("axVerifyResult");
    if (!(await ensurePermission("debugger"))) {
      out.innerHTML = `<p class="retest-note">The debugger permission isn't available, so the check can't run. A11yLens only attaches while the check runs and detaches straight after.</p>`;
      return;
    }
    btn.disabled = true; btn.textContent = "Checking…";
    $("axVerifyBadge").textContent = "running";
    let tab, prep;
    try {
      tab = await getActiveTab();
      if (!tab || !/^https?:/.test(tab.url || "")) throw new Error("Open a web page first.");
      prep = await sendToTab({ type: "AX_PREPARE", limit: 300 });
      const target = { tabId: tab.id };
      await chrome.debugger.attach(target, "1.3");
      try {
        axResult = await A11yAxVerify.run((m, p) => chrome.debugger.sendCommand(target, m, p), prep.items, {
          onProgress: (n, total) => { if (n % 25 === 0) btn.textContent = `Checking ${n}/${total}…`; }
        });
      } finally {
        await chrome.debugger.detach(target).catch(() => {});
        await sendToTab({ type: "AX_CLEANUP" }).catch(() => {});
      }
      axResult.url = prep.url;
      axResult.at = new Date().toISOString();
      annotateIssues();
      renderAx();
    } catch (e) {
      out.innerHTML = `<p class="retest-note">The check didn't finish: ${esc(e.message || e)}</p>`;
      $("axVerifyBadge").textContent = "failed";
    } finally {
      btn.disabled = false; btn.textContent = "Check against Chrome";
    }
  }
  function annotateIssues() {
    if (!axResult || !lastAudit || !lastAudit.issues) return;
    lastAudit.issues.forEach(i => { delete i.axVerdict; delete i.axNote; });
    let confirmed = 0, contradicted = 0;
    axResult.results.forEach(r => {
      (r.issueIdxs || []).forEach(idx => {
        const issue = lastAudit.issues[idx];
        const c = A11yAxVerify.confirmIssue(issue, r.ax);
        if (!c) return;
        issue.axVerdict = c.verdict;
        issue.axNote = level() === "off" ? c.note : c.note.replace(/"[^"]*"/g, m => `"${maskName(m.slice(1, -1))}"`);
        if (/Confirmed/.test(c.verdict)) confirmed++; else if (/Contradicted/.test(c.verdict)) contradicted++;
      });
    });
    axResult.confirmed = confirmed; axResult.contradicted = contradicted;
    if (typeof renderIssues === "function") renderIssues();
  }
  function renderAx() {
    const out = $("axVerifyResult");
    if (!axResult) { out.innerHTML = ""; $("axVerifyBadge").textContent = "not run"; return; }
    const c = axResult.counts;
    const ok = (c["Match"] || 0) + (c["Close match"] || 0);
    $("axVerifyBadge").textContent = `${ok}/${axResult.checked} match`;
    const diffs = axResult.results.filter(r => !/^(Close match|Match)$/.test(r.status));
    const chips = Object.entries(c).map(([k, v]) => `<span class="ax-chip">${esc(k)}: <strong>${v}</strong></span>`).join(" ");
    const rows = diffs.slice(0, 60).map(r => `<tr>
      <td><code>${esc(r.selector)}</code></td>
      <td>${esc(r.status)}</td>
      <td>${esc(r.est.role)} “${esc(maskName(r.est.name))}”</td>
      <td>${r.ax ? `${esc(r.ax.role)} “${esc(maskName(r.ax.name))}”${r.ax.ignored ? " (hidden)" : ""}` : "—"}</td></tr>`).join("");
    out.innerHTML = `
      <p class="retest-note">${axResult.checked} elements checked in ${(axResult.ms / 1000).toFixed(1)} s. ${chips}</p>
      ${axResult.confirmed || axResult.contradicted ? `<p class="retest-note">Missing-name findings: <strong>${axResult.confirmed}</strong> confirmed by Chrome, <strong>${axResult.contradicted}</strong> contradicted (Chrome finds a name; review them). The issue cards show the result.</p>` : ""}
      ${diffs.length ? `<div class="table-scroll"><table class="ax-table"><caption>Where the estimate and Chrome differ${diffs.length > 60 ? ` (first 60 of ${diffs.length})` : ""}</caption>
        <thead><tr><th scope="col">Element</th><th scope="col">Result</th><th scope="col">A11yLens estimate</th><th scope="col">Chrome</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="retest-note">Every checked element matches.</p>`}
      <p class="retest-note">Chrome's accessibility tree is what screen readers read in Chrome, but each screen reader still decides what to say. Shadow DOM content isn't checked.</p>`;
  }

  // ---------------------------------------------------------------------------
  // 2. NVDA bridge
  // ---------------------------------------------------------------------------
  let port = null, seq = 0, nvdaOffset = 0, nvdaPoll = null, utterances = [], lastPairs = null;
  const waiting = new Map();
  function hostCall(type, extra) {
    return new Promise((resolve, reject) => {
      if (!port) { reject(new Error("Not connected")); return; }
      const id = `p${++seq}`;
      const timer = setTimeout(() => { waiting.delete(id); reject(new Error("The bridge didn't answer")); }, 8000);
      waiting.set(id, { resolve, reject, timer });
      port.postMessage(Object.assign({ id, type }, extra || {}));
    });
  }
  function nvdaStatusText(st) {
    if (!st) return "";
    if (!st.addonSeen) return "Bridge connected. The NVDA add-on hasn't started yet: install it in NVDA (Tools, Add-on store, Install from external source) and restart NVDA.";
    if (!st.running) return "Bridge connected. NVDA isn't running.";
    return `Bridge connected. NVDA ${st.nvdaVersion || ""} is running with the A11yLens add-on (${st.hook || "hook unknown"}).${st.capturing ? " Capturing speech." : ""}`;
  }
  async function nvdaConnect() {
    const status = $("nvdaStatus");
    if (!(await ensurePermission("nativeMessaging"))) { status.textContent = "Chrome didn't grant the native messaging permission."; return; }
    try {
      port = chrome.runtime.connectNative("com.a11ylens.bridge");
      port.onMessage.addListener(m => { const w = waiting.get(m && m.id); if (w) { clearTimeout(w.timer); waiting.delete(m.id); m.ok ? w.resolve(m) : w.reject(new Error(m.error || "Failed")); } });
      port.onDisconnect.addListener(() => {
        const err = chrome.runtime.lastError ? chrome.runtime.lastError.message : "";
        port = null; clearInterval(nvdaPoll);
        $("nvdaBadge").textContent = "not connected";
        $("nvdaStartBtn").disabled = true; $("nvdaStopBtn").disabled = true;
        status.textContent = /not found/i.test(err) ? "The A11yLens bridge isn't installed. Run install-bridge.mjs from the bridge folder, then restart Chrome." : `Disconnected${err ? `: ${err}` : ""}.`;
      });
      const hello = await hostCall("hello");
      $("nvdaBadge").textContent = hello.nvda.running ? "NVDA ready" : "bridge only";
      status.textContent = nvdaStatusText(hello.nvda);
      $("nvdaStartBtn").disabled = !hello.nvda.running;
    } catch (e) {
      if (port) status.textContent = `The bridge didn't answer: ${e.message}`;
    }
  }
  async function nvdaStart() {
    try {
      const st = await hostCall("nvda.start");
      nvdaOffset = 0; utterances = []; lastPairs = null;
      await sendToTab({ type: "FOCUS_TRACE", cmd: "clear" });
      await sendToTab({ type: "FOCUS_TRACE", cmd: "start" });
      $("nvdaStartBtn").disabled = true; $("nvdaStopBtn").disabled = false;
      $("nvdaBadge").textContent = "capturing";
      $("nvdaStatus").textContent = nvdaStatusText(st) + " Click the page, then press Tab through it. Press Stop and compare when done.";
      $("nvdaResult").innerHTML = "";
      clearInterval(nvdaPoll);
      nvdaPoll = setInterval(async () => {
        try {
          const r = await hostCall("nvda.read", { offset: nvdaOffset });
          nvdaOffset = r.offset; utterances.push(...r.lines);
          $("nvdaBadge").textContent = `capturing · ${utterances.length}`;
        } catch (e) {}
      }, 1000);
    } catch (e) { $("nvdaStatus").textContent = `Couldn't start: ${e.message}`; }
  }
  async function nvdaStop() {
    clearInterval(nvdaPoll);
    try {
      const r = await hostCall("nvda.stop", { offset: nvdaOffset });
      utterances.push(...r.lines);
    } catch (e) {}
    await sendToTab({ type: "FOCUS_TRACE", cmd: "stop" }).catch(() => {});
    const cmp = await sendToTab({ type: "NVDA_COMPARE", utterances }).catch(() => null);
    utterances = []; // raw speech isn't kept once compared
    $("nvdaStartBtn").disabled = !port; $("nvdaStopBtn").disabled = true;
    lastPairs = cmp && cmp.pairs || [];
    renderPairs(cmp ? cmp.utterances : 0);
  }
  function renderPairs(nUtt) {
    const out = $("nvdaResult");
    if (!lastPairs) { out.innerHTML = ""; return; }
    const counts = {}; lastPairs.forEach(p => { counts[p.status] = (counts[p.status] || 0) + 1; });
    $("nvdaBadge").textContent = `${counts.Match || 0}/${lastPairs.length} match`;
    const rows = lastPairs.map(p => `<tr><td>${p.step}</td><td>${esc(p.estimate)}</td><td>${esc(p.spoken || "—")}</td><td>${esc(p.status)}${p.spoken ? ` (${p.score}%)` : ""}</td></tr>`).join("");
    out.innerHTML = `<p class="retest-note">${lastPairs.length} focus steps, ${nUtt} NVDA utterances. ${Object.entries(counts).map(([k, v]) => `${esc(k)}: <strong>${v}</strong>`).join(" · ")}</p>
      ${lastPairs.length ? `<div class="table-scroll"><table class="ax-table"><caption>A11yLens estimate and what NVDA said, per focus step</caption>
      <thead><tr><th scope="col">Step</th><th scope="col">Estimate</th><th scope="col">NVDA said</th><th scope="col">Result</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="btn-row"><button id="nvdaCsvBtn" class="btn btn-secondary" type="button">Save CSV</button></div>` : `<p class="retest-note">No focus steps were recorded. Click the page and press Tab while capturing.</p>`}`;
    const b = $("nvdaCsvBtn");
    if (b) b.addEventListener("click", () => {
      const cell = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
      const lines = [cell(T().privacyLine ? T().privacyLine() : ""), "", ["Step", "Role", "Selector", "A11yLens estimate", "NVDA said", "Result", "Score"].map(cell).join(",")];
      lastPairs.forEach(p => lines.push([p.step, p.role, p.selector, p.estimate, p.spoken, p.status, p.score].map(cell).join(",")));
      download("a11ylens_nvda_comparison.csv", "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8");
    });
  }

  // ---------------------------------------------------------------------------
  // 3. AI agents switch (connection itself lives in background.js)
  // ---------------------------------------------------------------------------
  async function renderAgent() {
    const s = T().getSettings ? T().getSettings() : {};
    $("agentChk").checked = Boolean(s.agentBridge);
    let st = {}, log = [];
    try { const r = await chrome.storage.session.get(["a11ylens_agent_state", "a11ylens_agent_log"]); st = r.a11ylens_agent_state || {}; log = r.a11ylens_agent_log || []; } catch (e) {}
    const on = Boolean(s.agentBridge);
    $("agentBadge").textContent = !on ? "off" : st.on ? "listening" : "starting";
    $("agentBadge").classList.toggle("is-live", on && Boolean(st.on));
    $("agentStatus").textContent = !on ? "Off. No agent can reach A11yLens."
      : st.on ? `On. The bridge is listening on this computer only (127.0.0.1). Agents need the token the bridge stores for your user account.`
      : st.error ? `Not connected: ${st.error}. Check that the A11yLens bridge is installed.` : "Connecting to the A11yLens bridge…";
    $("agentLog").innerHTML = on ? log.slice(0, 10).map(l => `<li><span>${esc(l.cmd)}</span> <span class="journey-meta">${esc(new Date(l.at).toLocaleTimeString())} · ${l.ok ? "ok" : "failed"}${l.note ? ` · ${esc(l.note)}` : ""}</span></li>`).join("") : "";
  }
  $("agentChk").addEventListener("change", async e => {
    if (e.target.checked && !(await ensurePermission("nativeMessaging"))) { e.target.checked = false; $("agentStatus").textContent = "Chrome didn't grant the native messaging permission."; return; }
    if (T().saveSettings) await T().saveSettings({ agentBridge: e.target.checked });
    setTimeout(renderAgent, 300);
  });
  chrome.storage.onChanged.addListener((changes, area) => { if (area === "session" && (changes.a11ylens_agent_state || changes.a11ylens_agent_log)) renderAgent(); });

  // ---------------------------------------------------------------------------
  // 4. Markdown tickets
  // ---------------------------------------------------------------------------
  function exportMarkdown() {
    if (!lastAudit || !window.A11yTickets) return;
    const md = A11yTickets.tickets(lastAudit, { privacyLine: T().privacyLine ? T().privacyLine() : "" });
    download("a11ylens_findings_tickets.md", md, "text/markdown;charset=utf-8");
  }

  // ---------------------------------------------------------------------------
  // Hooks into the audit lifecycle and exports
  // ---------------------------------------------------------------------------
  function onAudit(a) {
    $("exportMdBtn").disabled = !a;
    if (axResult && a && axResult.url !== a.url) { axResult = null; renderAx(); }
    else if (axResult) annotateIssues();
  }
  function jsonExtras() {
    return {
      accessibilityTree: axResult ? { at: axResult.at, url: axResult.url, checked: axResult.checked, counts: axResult.counts, confirmed: axResult.confirmed, contradicted: axResult.contradicted,
        differences: axResult.results.filter(r => !/^(Close match|Match)$/.test(r.status)).map(r => ({ selector: r.selector, status: r.status, estimate: { role: r.est.role, name: maskName(r.est.name) }, chrome: r.ax ? { role: r.ax.role, name: maskName(r.ax.name), ignored: r.ax.ignored } : null })) } : null,
      nvdaComparison: lastPairs
    };
  }
  function csvSection() {
    if (!axResult) return [];
    const cell = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const out = [cell("ACCESSIBILITY TREE CHECK (CHROME)"), [cell("Checked"), axResult.checked, cell("Confirmed missing names"), axResult.confirmed || 0, cell("Contradicted"), axResult.contradicted || 0].join(","), ["Selector", "Result", "Estimate", "Chrome"].map(cell).join(",")];
    axResult.results.filter(r => !/^(Close match|Match)$/.test(r.status)).forEach(r => out.push([r.selector, r.status, `${r.est.role} ${maskName(r.est.name)}`, r.ax ? `${r.ax.role} ${maskName(r.ax.name)}${r.ax.ignored ? " (hidden)" : ""}` : ""].map(cell).join(",")));
    out.push("");
    return out;
  }
  function htmlSection() {
    if (!axResult) return "";
    const diffs = axResult.results.filter(r => !/^(Close match|Match)$/.test(r.status));
    return `<h2>Accessibility tree check (Chrome)</h2><p>${axResult.checked} elements checked. Missing-name findings confirmed: ${axResult.confirmed || 0}; contradicted: ${axResult.contradicted || 0}.</p>
      <table><thead><tr><th>Element</th><th>Result</th><th>A11yLens estimate</th><th>Chrome</th></tr></thead><tbody>${diffs.slice(0, 200).map(r => `<tr><td><code>${esc(r.selector)}</code></td><td>${esc(r.status)}</td><td>${esc(r.est.role)} “${esc(maskName(r.est.name))}”</td><td>${r.ax ? `${esc(r.ax.role)} “${esc(maskName(r.ax.name))}”` : ""}</td></tr>`).join("")}</tbody></table>`;
  }

  const ex = window.A11yExtras;
  if (ex) {
    const baseOnAudit = ex.onAudit, baseCsv = ex.csvSection, baseHtml = ex.htmlSection;
    ex.onAudit = a => { baseOnAudit(a); onAudit(a); };
    ex.csvSection = () => [...baseCsv(), ...csvSection()];
    ex.htmlSection = forExcel => baseHtml(forExcel) + htmlSection();
  }
  if (window.A11yTools) {
    const baseJson = window.A11yTools.jsonExtras;
    window.A11yTools.jsonExtras = () => Object.assign(baseJson(), jsonExtras());
  }
  window.A11yVerify = { runAxVerify, get axResult() { return axResult; }, get nvdaPairs() { return lastPairs; } };

  $("axVerifyBtn").addEventListener("click", runAxVerify);
  $("nvdaConnectBtn").addEventListener("click", nvdaConnect);
  $("nvdaStartBtn").addEventListener("click", nvdaStart);
  $("nvdaStopBtn").addEventListener("click", nvdaStop);
  $("exportMdBtn").addEventListener("click", exportMarkdown);
  setTimeout(renderAgent, 200);
  if (typeof lastAudit !== "undefined" && lastAudit) onAudit(lastAudit);
})();
