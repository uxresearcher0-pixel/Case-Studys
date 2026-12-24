// A11yLens — Background Service Worker (side panel, screenshots, toolbar badge,
// passive scan results and the optional native bridge for NVDA and AI agents)

function configureSidePanelBehavior() {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }
}

chrome.runtime.onInstalled.addListener(configureSidePanelBehavior);
chrome.runtime.onStartup.addListener(configureSidePanelBehavior);
configureSidePanelBehavior();

let activePanelPorts = new Set();

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "a11ylens-sidepanel") return;
  activePanelPorts.add(port);

  chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
    if (tabs && tabs[0] && tabs[0].id) {
      chrome.tabs.sendMessage(tabs[0].id, { type: "NATIVE_PANEL_OPENED" }, () => {
        void chrome.runtime.lastError;
      });
    }
  });

  port.onDisconnect.addListener(() => {
    activePanelPorts.delete(port);
    if (activePanelPorts.size === 0) {
      chrome.storage.local.get(["a11ylens_show_pill_on_close", "a11ylens_last_count"], (st) => {
        chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
          if (tabs && tabs[0] && tabs[0].id) {
            chrome.tabs.sendMessage(tabs[0].id, {
              type: "NATIVE_PANEL_CLOSED",
              showPill: st.a11ylens_show_pill_on_close !== false,
              count: typeof st.a11ylens_last_count === "number" ? st.a11ylens_last_count : null
            }, () => {
              void chrome.runtime.lastError;
            });
          }
        });
      });
    }
  });
});

// Toolbar badge: finding count, coloured by the most severe finding.
const BADGE_COLORS = { critical: "#8A3324", serious: "#7A4419", other: "#4F6476" };
function setFindingBadge(tabId, count, sev, source) {
  if (!tabId || !chrome.action) return;
  const worst = sev && sev.critical ? "critical" : sev && sev.serious ? "serious" : "other";
  const text = count > 999 ? "999+" : String(count);
  chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_COLORS[worst] }).catch(() => {});
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ tabId, color: "#FFFFFF" }).catch(() => {});
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  const parts = sev ? `${sev.critical || 0} critical, ${sev.serious || 0} serious, ${sev.moderate || 0} moderate, ${sev.minor || 0} minor` : "";
  chrome.action.setTitle({ tabId, title: `A11yLens: ${count} findings${parts ? ` (${parts})` : ""} · ${source}` }).catch(() => {});
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === "AUTO_SCAN_RESULT") {
    const tabId = sender && sender.tab && sender.tab.id;
    if (!tabId) return false;
    if (msg.off) {
      chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {});
      chrome.action.setTitle({ tabId, title: "Open A11yLens & Enable Click-to-Inspect (Alt+Shift+L)" }).catch(() => {});
    } else {
      setFindingBadge(tabId, msg.count, msg.sev, "automatic scan");
      chrome.storage.session && chrome.storage.session.set({ ["a11ylens_auto_" + tabId]: { count: msg.count, sev: msg.sev, url: msg.url, at: msg.at } }).catch(() => {});
    }
    return false;
  }

  if (msg.type === "SET_FINDING_BADGE") {
    setFindingBadge(msg.tabId, msg.count, msg.sev, "last scan");
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === "OPEN_NATIVE_SIDEPANEL") {
    if (sender && sender.tab && chrome.sidePanel && chrome.sidePanel.open) {
      const openOpts = sender.tab.windowId
        ? { windowId: sender.tab.windowId }
        : { tabId: sender.tab.id };
      chrome.sidePanel.open(openOpts)
        .then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: String(err) }));
      return true;
    }
    sendResponse({ ok: false, error: "sidePanel.open unavailable" });
    return false;
  }

  if (msg.type === "CAPTURE_TAB_SCREENSHOT") {
    const winId = msg.windowId || (sender && sender.tab ? sender.tab.windowId : null);
    chrome.tabs.captureVisibleTab(winId, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError || !dataUrl) {
        sendResponse({
          ok: false,
          error: chrome.runtime.lastError ? chrome.runtime.lastError.message : "Screenshot failed"
        });
      } else {
        sendResponse({ ok: true, dataUrl });
      }
    });
    return true;
  }

  if (msg.type === "DOWNLOAD_SCREENSHOT") {
    if (!msg.dataUrl || !chrome.downloads || !chrome.downloads.download) {
      sendResponse({ ok: false, error: "Downloads API unavailable" });
      return false;
    }
    const cleanSubPath = String(msg.subPath || "A11yLens_Shots/a11ylens_capture.png")
      .replace(/^Downloads[\\/]+/i, "")
      .replace(/[^a-zA-Z0-9._/-]/g, "_");

    chrome.downloads.download(
      {
        url: msg.dataUrl,
        filename: cleanSubPath,
        conflictAction: "overwrite",
        saveAs: Boolean(msg.saveAs)
      },
      (downloadId) => {
        if (chrome.runtime.lastError || !downloadId) {
          sendResponse({
            ok: false,
            error: chrome.runtime.lastError ? chrome.runtime.lastError.message : "Download failed"
          });
        } else {
          sendResponse({
            ok: true,
            downloadId,
            savedPath: "Downloads/" + cleanSubPath
          });
        }
      }
    );
    return true;
  }

  return false;
});

// ---------------------------------------------------------------------------
// v15.3 live AI agent bridge (opt-in)
// When the analyst turns on "Allow AI agents" in the panel, the worker connects
// to the A11yLens bridge host (native messaging). The host listens on 127.0.0.1
// with a per-session token and relays whitelisted, read-only commands from the
// A11yLens MCP server. Turning the switch off disconnects and the host closes
// the port. Every command is logged for the panel.
// ---------------------------------------------------------------------------
try { importScripts("tickets.js", "ax-verify.js"); } catch (e) {}

const AGENT_STATE_KEY = "a11ylens_agent_state";
const AGENT_LOG_KEY = "a11ylens_agent_log";
let agentPort = null;
let agentAudit = null;
let agentWanted = false;

function agentSetState(patch) {
  if (!chrome.storage.session) return Promise.resolve();
  return chrome.storage.session.get([AGENT_STATE_KEY]).then(r => chrome.storage.session.set({ [AGENT_STATE_KEY]: Object.assign({}, r[AGENT_STATE_KEY] || {}, patch, { updated: Date.now() }) })).catch(() => {});
}
function agentLog(cmd, ok, note) {
  if (!chrome.storage.session) return;
  chrome.storage.session.get([AGENT_LOG_KEY]).then(r => {
    const log = (r[AGENT_LOG_KEY] || []).slice(0, 29);
    log.unshift({ at: new Date().toISOString(), cmd, ok, note: String(note || "").slice(0, 120) });
    return chrome.storage.session.set({ [AGENT_LOG_KEY]: log });
  }).catch(() => {});
}

async function readSettings() {
  const r = await chrome.storage.local.get(["a11ylens_settings_v1"]);
  return r.a11ylens_settings_v1 || {};
}
function levelFor(settings, url) {
  let origin = "";
  try { origin = new URL(url).origin; } catch (e) {}
  const site = (settings.sites || {})[origin] || {};
  return site.redact || settings.redactLevel || (settings.redact === false ? "off" : "standard");
}
function maskBg(v, level) {
  if (level === "off" || typeof v !== "string") return v;
  return v.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/\d{5,}/g, "NNN");
}

async function agentActiveTab() {
  let [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) [tab] = await chrome.tabs.query({ active: true });
  if (!tab || !/^https?:/.test(tab.url || "")) throw new Error("The active tab isn't a web page");
  return tab;
}
async function agentSendToTab(tabId, msg) {
  try { return await chrome.tabs.sendMessage(tabId, msg); }
  catch (e) {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
    return await chrome.tabs.sendMessage(tabId, msg);
  }
}
function slimIssue(i, idx) {
  return { idx, severity: i.severity, wcag: i.wcag, level: i.level, ruleId: i.ruleId, verdict: i.verdict, summary: i.summary, selector: i.uniqueSelector || i.selector, category: i.category, axVerdict: i.axVerdict || undefined };
}
function fullIssue(i, idx) {
  const o = Object.assign({ idx }, i);
  delete o.screenshotUrl; delete o.screenshotPath; delete o.screenshotSubPath;
  return o;
}
function needAudit() { if (!agentAudit) throw new Error("No audit yet. Call audit_active_tab first."); return agentAudit; }

const AGENT_HANDLERS = {
  async active_page() {
    const tab = await agentActiveTab();
    const s = await readSettings();
    const level = levelFor(s, tab.url);
    let url = tab.url;
    if (level !== "off") { try { const u = new URL(tab.url); url = maskBg(u.origin + u.pathname, level); } catch (e) {} }
    return { url, title: level === "strict" ? "[text]" : maskBg(tab.title || "", level), redactLevel: level };
  },
  async audit_active_tab() {
    const tab = await agentActiveTab();
    const res = await agentSendToTab(tab.id, { type: "RUN_AUDIT" });
    if (!res || !res.issues) throw new Error("The page didn't return an audit");
    agentAudit = res;
    const sev = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    res.issues.forEach(i => { if (sev[i.severity] !== undefined) sev[i.severity]++; });
    setFindingBadge(tab.id, res.issues.length, sev, "AI agent scan");
    return { url: res.url, title: res.title, timestamp: res.timestamp, redactLevel: res.redactLevel, count: res.issues.length, bySeverity: sev, issues: res.issues.map(slimIssue), note: "Automated findings need manual review and don't establish WCAG conformance." };
  },
  async get_findings(a) {
    const audit = needAudit();
    let list = audit.issues.map(slimIssue);
    if (a.severity) list = list.filter(i => [].concat(a.severity).includes(i.severity));
    if (a.wcag) list = list.filter(i => String(i.wcag) === String(a.wcag));
    if (a.ruleId) list = list.filter(i => i.ruleId === a.ruleId);
    return { url: audit.url, count: list.length, issues: list.slice(0, Math.min(Number(a.limit) || 200, 500)) };
  },
  async get_finding(a) {
    const audit = needAudit();
    const i = audit.issues[Number(a.idx)];
    if (!i) throw new Error("No finding with that idx");
    return fullIssue(i, Number(a.idx));
  },
  async markdown_tickets(a) {
    const audit = needAudit();
    const s = await readSettings();
    const level = audit.redactLevel || levelFor(s, audit.url);
    return { markdown: self.A11yTickets.tickets(audit, { severity: a.severity ? [].concat(a.severity) : null, max: Number(a.max) || 50, validOnly: Boolean(a.validOnly), privacyLine: `Privacy: redaction ${level} at scan time.` }) };
  },
  async highlight(a) {
    const tab = await agentActiveTab();
    await agentSendToTab(tab.id, { type: "HIGHLIGHT", idx: Number(a.idx) });
    return { ok: true };
  },
  async axe_check() {
    const tab = await agentActiveTab();
    const s = await readSettings();
    const level = levelFor(s, tab.url);
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["vendor/axe.min.js"] });
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: async () => {
        const r = await window.axe.run(document, { resultTypes: ["violations"] });
        return { version: window.axe.version, violations: r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, tags: v.tags.filter(t => /^wcag\d/.test(t)), nodes: v.nodes.length, targets: v.nodes.slice(0, 10).map(n => n.target.join(" ")) })) };
      }
    });
    result.violations.forEach(v => { v.targets = v.targets.map(t => maskBg(t, level)); });
    return Object.assign({ redactLevel: level }, result);
  },
  async verify_ax_tree(a) {
    if (!(await chrome.permissions.contains({ permissions: ["debugger"] }))) throw new Error("Accessibility tree checks are off. Turn them on in the A11yLens panel (SR log tab) first; Chrome asks for the debugger permission once.");
    const tab = await agentActiveTab();
    const s = await readSettings();
    const level = levelFor(s, tab.url);
    const prep = await agentSendToTab(tab.id, { type: "AX_PREPARE", limit: Math.min(Number(a.limit) || 200, 400) });
    const target = { tabId: tab.id };
    let res;
    await chrome.debugger.attach(target, "1.3");
    try { res = await self.A11yAxVerify.run((m, p) => chrome.debugger.sendCommand(target, m, p), prep.items); }
    finally { await chrome.debugger.detach(target).catch(() => {}); await agentSendToTab(tab.id, { type: "AX_CLEANUP" }).catch(() => {}); }
    const mask = t => (level === "strict" ? (t ? "[text]" : "") : maskBg(t, level));
    const rows = res.results.filter(r => r.status !== "Match" && r.status !== "Close match").slice(0, 100).map(r => ({ selector: r.selector, status: r.status, estimated: { role: r.est.role, name: mask(r.est.name) }, chrome: r.ax ? { role: r.ax.role, name: mask(r.ax.name), ignored: r.ax.ignored } : null, issueIdxs: r.issueIdxs }));
    return { url: prep.url, checked: res.checked, counts: res.counts, differences: rows, redactLevel: level };
  }
};

async function onAgentRequest(m) {
  const reply = o => { try { agentPort && agentPort.postMessage(Object.assign({ type: "agent.response", reqId: m.reqId }, o)); } catch (e) {} };
  const h = AGENT_HANDLERS[m.cmd];
  if (!h) { reply({ ok: false, error: "Not allowed" }); agentLog(m.cmd, false, "not allowed"); return; }
  try {
    const result = await h(m.args || {});
    reply({ ok: true, result });
    agentLog(m.cmd, true, m.cmd === "audit_active_tab" ? `${result.count} findings` : "");
  } catch (e) {
    reply({ ok: false, error: String(e && e.message || e) });
    agentLog(m.cmd, false, String(e && e.message || e));
  }
}

async function agentConnect() {
  if (agentPort) return;
  if (!(await chrome.permissions.contains({ permissions: ["nativeMessaging"] }))) { agentSetState({ on: false, connected: false, error: "The native messaging permission isn't granted" }); return; }
  try { agentPort = chrome.runtime.connectNative("com.a11ylens.bridge"); }
  catch (e) { agentPort = null; agentSetState({ on: false, connected: false, error: String(e.message || e) }); return; }
  agentPort.onMessage.addListener(m => {
    if (m && m.type === "agent.request") onAgentRequest(m);
    else if (m && m.id === "agent-enable") agentSetState({ on: Boolean(m.on), connected: true, port: m.port || 0, error: m.ok ? "" : (m.error || "") });
  });
  agentPort.onDisconnect.addListener(() => {
    const err = chrome.runtime.lastError ? chrome.runtime.lastError.message : "";
    agentPort = null;
    agentSetState({ on: false, connected: false, error: agentWanted ? (err || "The bridge host stopped") : "" });
  });
  agentPort.postMessage({ id: "agent-enable", type: "agent.enable", on: true });
}
function agentDisconnect() {
  if (agentPort) { try { agentPort.postMessage({ id: "agent-enable", type: "agent.enable", on: false }); } catch (e) {} try { agentPort.disconnect(); } catch (e) {} agentPort = null; }
  agentSetState({ on: false, connected: false, error: "" });
}
async function agentSync() {
  const s = await readSettings();
  agentWanted = Boolean(s.agentBridge);
  if (agentWanted) agentConnect(); else agentDisconnect();
}
chrome.storage.onChanged.addListener((changes, area) => { if (area === "local" && changes.a11ylens_settings_v1) agentSync(); });
chrome.runtime.onStartup && chrome.runtime.onStartup.addListener(agentSync);
agentSync();
