#!/usr/bin/env node
// A11yLens MCP server
//
// Gives AI coding agents (Claude Code, Cursor, any MCP client) the A11yLens
// engine in two ways:
//   Headless  — launches Chromium with the A11yLens extension loaded, opens a
//               URL (for example the dev server of the app being fixed) and
//               audits it. Tools: audit_url, list_findings, get_finding,
//               markdown_tickets, cross_check_axe, verify_accessibility_tree.
//   Live      — talks to the analyst's own browser through the A11yLens bridge,
//               only while "Allow AI agents" is on in the panel. Tools: live_*.
//
// Findings follow A11yLens redaction (standard by default). Results are kept in
// memory for this process only.

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const here = path.dirname(fileURLToPath(import.meta.url));
// The extension folder: A11YLENS_EXTENSION_DIR, or next to this folder as
// "extension" (repository layout) or "A11yLens" (download layout).
const EXT_DIR = path.resolve(process.env.A11YLENS_EXTENSION_DIR
  || [path.join(here, "..", "extension"), path.join(here, "..", "A11yLens")].find(d => fs.existsSync(path.join(d, "manifest.json")))
  || path.join(here, "..", "extension"));
// The extension's shared modules are classic scripts that attach to `self`.
// Load them in a sandbox so they work whatever the surrounding package type is.
function loadShared(file, name) {
  const sandbox = { self: {} };
  vm.runInNewContext(fs.readFileSync(path.join(EXT_DIR, file), "utf8"), sandbox, { filename: file });
  if (!sandbox.self[name]) throw new Error(`${file} didn't define ${name}`);
  return sandbox.self[name];
}
const Tickets = loadShared("tickets.js", "A11yTickets");
const AxVerify = loadShared("ax-verify.js", "A11yAxVerify");
const AXE_PATH = path.join(EXT_DIR, "vendor", "axe.min.js");
const SEV = ["critical", "serious", "moderate", "minor"];
const NOTE = "Automated findings need manual review and don't establish WCAG conformance on their own.";

// ---------------------------------------------------------------------------
// Headless browser with the extension
// ---------------------------------------------------------------------------
let ctx = null, sw = null, launching = null;
const audits = new Map(); // auditId -> { audit, page, url }
let lastAuditId = null, auditSeq = 0;

async function browser() {
  if (ctx) return ctx;
  if (launching) return launching;
  launching = (async () => {
    const { chromium } = await import("playwright");
    const opts = {
      headless: process.env.A11YLENS_HEADED ? false : true,
      viewport: { width: Number(process.env.A11YLENS_WIDTH) || 1280, height: 900 },
      args: [`--disable-extensions-except=${EXT_DIR}`, `--load-extension=${EXT_DIR}`]
    };
    if (process.env.A11YLENS_CHROMIUM) opts.executablePath = process.env.A11YLENS_CHROMIUM;
    else opts.channel = "chromium";
    ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "a11ylens-mcp-")), opts);
    [sw] = ctx.serviceWorkers();
    if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 15000 });
    return ctx;
  })();
  try { return await launching; } finally { launching = null; }
}
async function setRedaction(level) {
  await sw.evaluate(async lvl => {
    const r = await chrome.storage.local.get(["a11ylens_settings_v1"]);
    const s = Object.assign({ sites: {} }, r.a11ylens_settings_v1 || {}, { redactLevel: lvl });
    await chrome.storage.local.set({ a11ylens_settings_v1: s });
  }, level);
}
async function tabMessage(page, msg) {
  const url = page.url();
  return sw.evaluate(async ({ url, msg }) => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find(t => t.url === url) || tabs.find(t => t.url && t.url.split("#")[0] === url.split("#")[0]);
    if (!tab) throw new Error("Tab not found");
    try { return await chrome.tabs.sendMessage(tab.id, msg); }
    catch (e) {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
      await new Promise(r => setTimeout(r, 200));
      return await chrome.tabs.sendMessage(tab.id, msg);
    }
  }, { url, msg });
}
function getAudit(id) {
  const key = id || lastAuditId;
  const a = key && audits.get(key);
  if (!a) throw new Error(id ? `No audit ${id}` : "No audit yet. Call audit_url first.");
  return a;
}
function slim(i, idx) {
  return { idx, severity: i.severity, wcag: i.wcag, level: i.level, ruleId: i.ruleId, verdict: i.verdict, summary: i.summary, selector: i.uniqueSelector || i.selector, category: i.category };
}
function bySeverity(issues) {
  const s = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  issues.forEach(i => { if (s[i.severity] !== undefined) s[i.severity]++; });
  return s;
}
const json = o => ({ content: [{ type: "text", text: JSON.stringify(o, null, 2) }] });
const text = t => ({ content: [{ type: "text", text: t }] });
const fail = e => ({ isError: true, content: [{ type: "text", text: String(e && e.message || e) }] });
const wrap = fn => async a => { try { return await fn(a || {}); } catch (e) { return fail(e); } };

// ---------------------------------------------------------------------------
// Live bridge client
// ---------------------------------------------------------------------------
function bridgeDir() {
  if (process.env.A11YLENS_BRIDGE_DIR) return process.env.A11YLENS_BRIDGE_DIR;
  if (process.platform === "win32") return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "A11yLens", "bridge");
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Application Support", "A11yLens", "bridge");
  return path.join(process.env.XDG_STATE_HOME || path.join(os.homedir(), ".local", "state"), "a11ylens", "bridge");
}
let liveSeq = 0;
function live(cmd, args) {
  let info;
  try { info = JSON.parse(fs.readFileSync(path.join(bridgeDir(), "agent.json"), "utf8")); }
  catch (e) { return Promise.reject(new Error("The analyst's browser isn't sharing A11yLens. Ask them to turn on \"Allow AI agents\" in the A11yLens panel (needs the A11yLens bridge installed).")); }
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host: "127.0.0.1", port: info.port });
    const id = ++liveSeq;
    let buf = "";
    const timer = setTimeout(() => { sock.destroy(); reject(new Error("The browser didn't answer in 90 s")); }, 90000);
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ token: info.token, id, cmd, args: args || {} }) + "\n"));
    sock.on("data", d => {
      buf += d;
      const nl = buf.indexOf("\n");
      if (nl < 0) return;
      clearTimeout(timer); sock.end();
      let m; try { m = JSON.parse(buf.slice(0, nl)); } catch (e) { reject(new Error("Bad reply from the bridge")); return; }
      m.ok ? resolve(m.result) : reject(new Error(m.error || "Failed"));
    });
    sock.on("error", e => { clearTimeout(timer); reject(new Error(`Can't reach the A11yLens bridge: ${e.message}`)); });
  });
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------
const server = new McpServer({ name: "a11ylens", version: "1.0.0" }, {
  instructions: "A11yLens accessibility audits. Use audit_url for a page you can reach by URL (dev server, staging), then list_findings, get_finding and markdown_tickets. After fixing code, run audit_url again to confirm. Use live_* tools only when the user says their browser is sharing A11yLens. " + NOTE
});
const sevEnum = z.enum(["critical", "serious", "moderate", "minor"]);

server.registerTool("audit_url", {
  title: "Audit a URL",
  description: "Open a URL in headless Chromium with A11yLens loaded and run the full audit (74 rules). Returns a summary and the findings list. " + NOTE,
  inputSchema: {
    url: z.string().url().describe("Page to audit, e.g. http://localhost:3000/login"),
    redact: z.enum(["off", "standard", "strict"]).optional().describe("Privacy redaction. Default standard: masks query strings, long numbers, emails and field values."),
    waitMs: z.number().int().min(0).max(30000).optional().describe("Extra wait after load for client-side rendering (default 800)."),
    width: z.number().int().min(320).max(2560).optional().describe("Viewport width (default 1280).")
  }
}, wrap(async ({ url, redact = "standard", waitMs = 800, width }) => {
  if (!/^https?:/i.test(url)) throw new Error("Only http and https URLs");
  await browser();
  await setRedaction(redact);
  const page = await ctx.newPage();
  if (width) await page.setViewportSize({ width, height: 900 });
  await page.goto(url, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(waitMs);
  const audit = await tabMessage(page, { type: "RUN_AUDIT" });
  if (!audit || !audit.issues) throw new Error("The page didn't return an audit");
  const id = `a${++auditSeq}`;
  // keep the newest 5 pages open for follow-up checks
  audits.set(id, { audit, page, url });
  lastAuditId = id;
  const ids = [...audits.keys()];
  while (ids.length > 5) {
    const oldId = ids.shift(), old = audits.get(oldId);
    audits.delete(oldId);
    if (old) await old.page.close().catch(() => {});
  }
  return json({ auditId: id, url: audit.url, title: audit.title, timestamp: audit.timestamp, redactLevel: audit.redactLevel, count: audit.issues.length, bySeverity: bySeverity(audit.issues), issues: audit.issues.map(slim).slice(0, 150), truncated: audit.issues.length > 150, note: NOTE });
}));

server.registerTool("list_findings", {
  title: "List findings",
  description: "List findings from an audit, optionally filtered by severity, WCAG criterion or rule.",
  inputSchema: { auditId: z.string().optional(), severity: z.array(sevEnum).optional(), wcag: z.string().optional(), ruleId: z.string().optional(), limit: z.number().int().min(1).max(500).optional() }
}, wrap(async ({ auditId, severity, wcag, ruleId, limit = 200 }) => {
  const { audit } = getAudit(auditId);
  let list = audit.issues.map(slim);
  if (severity) list = list.filter(i => severity.includes(i.severity));
  if (wcag) list = list.filter(i => String(i.wcag) === wcag);
  if (ruleId) list = list.filter(i => i.ruleId === ruleId);
  return json({ url: audit.url, count: list.length, issues: list.slice(0, limit) });
}));

server.registerTool("get_finding", {
  title: "Get one finding",
  description: "Full detail for one finding: root cause, user impact, element snippet, selectors, screen reader estimate and suggested fix.",
  inputSchema: { auditId: z.string().optional(), idx: z.number().int().min(0) }
}, wrap(async ({ auditId, idx }) => {
  const { audit } = getAudit(auditId);
  const i = audit.issues[idx];
  if (!i) throw new Error("No finding with that idx");
  const o = Object.assign({ idx }, i);
  delete o.screenshotUrl;
  return json(o);
}));

server.registerTool("markdown_tickets", {
  title: "Findings as Markdown tickets",
  description: "Markdown tickets (problem, root cause, impact, element, fix, done-when) for an issue tracker or for planning fixes.",
  inputSchema: { auditId: z.string().optional(), severity: z.array(sevEnum).optional(), max: z.number().int().min(1).max(200).optional(), validOnly: z.boolean().optional() }
}, wrap(async ({ auditId, severity, max = 50, validOnly }) => {
  const { audit } = getAudit(auditId);
  return text(Tickets.tickets(audit, { severity, max, validOnly, privacyLine: `Privacy: redaction ${audit.redactLevel || "standard"} at scan time.` }));
}));

server.registerTool("cross_check_axe", {
  title: "Cross-check with axe-core",
  description: "Run axe-core (bundled 4.10.2) on the audited page and compare with A11yLens by element: found by both, axe-core only, A11yLens only.",
  inputSchema: { auditId: z.string().optional() }
}, wrap(async ({ auditId }) => {
  const { audit, page } = getAudit(auditId);
  if (page.isClosed()) throw new Error("That page is closed. Run audit_url again.");
  await page.addScriptTag({ path: AXE_PATH });
  const r = await page.evaluate(async (lensSelectors) => {
    const res = await window.axe.run(document, { resultTypes: ["violations"] });
    const lensEls = new Map();
    lensSelectors.forEach((s, idx) => { try { const el = s && document.querySelector(s); if (el) lensEls.set(el, idx); } catch (e) {} });
    const both = [], axeOnly = [], matched = new Set();
    res.violations.forEach(v => v.nodes.forEach(n => {
      let el = null; try { el = document.querySelector(n.target[0]); } catch (e) {}
      const idx = el ? lensEls.get(el) : undefined;
      const row = { rule: v.id, impact: v.impact, help: v.help, target: n.target.join(" "), lensIdx: idx };
      if (idx !== undefined) { both.push(row); matched.add(idx); } else axeOnly.push(row);
    }));
    return { axeVersion: window.axe.version, both, axeOnly, lensOnlyCount: lensSelectors.length - matched.size, unmatchable: lensSelectors.length - lensEls.size };
  }, audit.issues.map(i => i.uniqueSelector || i.selector));
  return json({ url: audit.url, axeVersion: r.axeVersion, foundByBoth: r.both.length, axeOnly: r.axeOnly.length, a11ylensOnly: r.lensOnlyCount, axeOnlyFindings: r.axeOnly.slice(0, 60), bothSample: r.both.slice(0, 30), note: `${r.unmatchable} A11yLens findings have page-level or redacted selectors and can't be matched by element.` });
}));

server.registerTool("verify_accessibility_tree", {
  title: "Verify against Chrome's accessibility tree",
  description: "Compare the A11yLens screen reader estimate (role and name) with Chrome's accessibility tree for the audited page's findings and controls. Confirms or contradicts missing-name findings.",
  inputSchema: { auditId: z.string().optional(), limit: z.number().int().min(10).max(500).optional() }
}, wrap(async ({ auditId, limit = 250 }) => {
  const { audit, page } = getAudit(auditId);
  if (page.isClosed()) throw new Error("That page is closed. Run audit_url again.");
  // the audit must be the content script's latest so finding indexes line up
  const fresh = await tabMessage(page, { type: "RUN_AUDIT" });
  const prep = await tabMessage(page, { type: "AX_PREPARE", limit });
  const cdp = await ctx.newCDPSession(page);
  let res;
  try { res = await AxVerify.run((m, p) => cdp.send(m, p), prep.items); }
  finally { await cdp.detach().catch(() => {}); await tabMessage(page, { type: "AX_CLEANUP" }).catch(() => {}); }
  const level = audit.redactLevel || "standard";
  const mask = t => (level === "strict" ? (t ? "[text]" : "") : level === "off" ? t : String(t || "").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/\d{5,}/g, "NNN"));
  const confirmations = [];
  res.results.forEach(r => (r.issueIdxs || []).forEach(idx => {
    const c = AxVerify.confirmIssue(fresh.issues[idx], r.ax);
    if (c) confirmations.push({ idx, summary: fresh.issues[idx].summary, verdict: c.verdict });
  }));
  return json({
    url: prep.url, checked: res.checked, counts: res.counts, confirmations,
    differences: res.results.filter(r => !/^(Close match|Match)$/.test(r.status)).slice(0, 80).map(r => ({ selector: r.selector, status: r.status, estimate: { role: r.est.role, name: mask(r.est.name) }, chrome: r.ax ? { role: r.ax.role, name: mask(r.ax.name), ignored: r.ax.ignored } : null, issueIdxs: r.issueIdxs })),
    note: "Chrome's accessibility tree is what screen readers read in Chrome; each screen reader still decides what to say. Shadow DOM isn't covered."
  });
}));

// Live tools (analyst's browser, through the bridge)
const liveTool = (name, title, description, inputSchema, cmd) =>
  server.registerTool(name, { title, description: `${description} Needs "Allow AI agents" on in the analyst's A11yLens panel.`, inputSchema }, wrap(async a => {
    const r = await live(cmd, a);
    return cmd === "markdown_tickets" ? text(r.markdown) : json(r);
  }));
liveTool("live_active_page", "Analyst's active page", "URL and title of the tab the analyst is looking at.", {}, "active_page");
liveTool("live_audit_active_tab", "Audit the analyst's active tab", "Run A11yLens on the analyst's active tab, with their redaction setting (works on signed-in pages the headless browser can't reach).", {}, "audit_active_tab");
liveTool("live_get_findings", "Findings from the live audit", "List findings from the last live audit.", { severity: z.array(sevEnum).optional(), wcag: z.string().optional(), ruleId: z.string().optional(), limit: z.number().int().optional() }, "get_findings");
liveTool("live_get_finding", "One finding from the live audit", "Full detail for one finding of the last live audit.", { idx: z.number().int().min(0) }, "get_finding");
liveTool("live_markdown_tickets", "Live findings as Markdown tickets", "Markdown tickets for the last live audit.", { severity: z.array(sevEnum).optional(), max: z.number().int().optional(), validOnly: z.boolean().optional() }, "markdown_tickets");
liveTool("live_highlight", "Highlight a finding", "Scroll to and outline a finding's element in the analyst's tab so they can see it.", { idx: z.number().int().min(0) }, "highlight");
liveTool("live_axe_check", "axe-core on the analyst's tab", "Run the bundled axe-core on the analyst's active tab.", {}, "axe_check");
liveTool("live_verify_ax_tree", "Accessibility tree check on the analyst's tab", "Compare the A11yLens estimate with Chrome's accessibility tree on the analyst's tab (the analyst must have allowed the check once in the panel).", { limit: z.number().int().optional() }, "verify_ax_tree");

async function shutdown() { try { await ctx?.close(); } catch (e) {} process.exit(0); }
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.stdin.on("close", shutdown);

await server.connect(new StdioServerTransport());
