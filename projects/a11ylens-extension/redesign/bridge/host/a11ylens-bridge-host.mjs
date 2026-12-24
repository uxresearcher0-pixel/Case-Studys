#!/usr/bin/env node
// A11yLens bridge — Chrome native messaging host (com.a11ylens.bridge)
//
// Two jobs, both opt-in from the A11yLens panel:
//  1. NVDA speech capture. The A11yLens NVDA add-on appends what NVDA speaks to
//     <bridge dir>/speech.jsonl, but only while <bridge dir>/capture.on exists.
//     This host creates and removes that flag and reads the file for the panel.
//     The file is deleted when capture stops.
//  2. Live AI agent relay. When the analyst turns on "Allow AI agents", the
//     host listens on 127.0.0.1 (random port) and writes the port and a random
//     token to <bridge dir>/agent.json (readable by the current user only). The
//     A11yLens MCP server reads that file and sends whitelisted commands, which
//     the host passes to the extension. Turning the switch off closes the port
//     and deletes the file.
//
// No network access beyond 127.0.0.1, no dependencies, no data kept after stop.

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const VERSION = "1.0.0";
export function bridgeDir() {
  if (process.env.A11YLENS_BRIDGE_DIR) return process.env.A11YLENS_BRIDGE_DIR;
  if (process.platform === "win32") return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "A11yLens", "bridge");
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Application Support", "A11yLens", "bridge");
  return path.join(process.env.XDG_STATE_HOME || path.join(os.homedir(), ".local", "state"), "a11ylens", "bridge");
}
const DIR = bridgeDir();
const SPEECH = path.join(DIR, "speech.jsonl");
const FLAG = path.join(DIR, "capture.on");
const ALIVE = path.join(DIR, "alive.json");
const AGENT = path.join(DIR, "agent.json");
const AGENT_COMMANDS = new Set(["active_page", "audit_active_tab", "get_findings", "get_finding", "markdown_tickets", "highlight", "axe_check", "verify_ax_tree"]);

function ensureDir() { fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); }

// ---- native messaging framing ------------------------------------------------
function send(obj) {
  const body = Buffer.from(JSON.stringify(obj), "utf8");
  const head = Buffer.alloc(4); head.writeUInt32LE(body.length, 0);
  process.stdout.write(Buffer.concat([head, body]));
}
let inbuf = Buffer.alloc(0);
process.stdin.on("data", chunk => {
  inbuf = Buffer.concat([inbuf, chunk]);
  while (inbuf.length >= 4) {
    const len = inbuf.readUInt32LE(0);
    if (inbuf.length < 4 + len) break;
    const raw = inbuf.subarray(4, 4 + len).toString("utf8");
    inbuf = inbuf.subarray(4 + len);
    let msg; try { msg = JSON.parse(raw); } catch (e) { continue; }
    Promise.resolve(handle(msg)).catch(err => send({ id: msg && msg.id, ok: false, error: String(err && err.message || err) }));
  }
});
process.stdin.on("end", shutdown);
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

// ---- NVDA ---------------------------------------------------------------------
function pidAlive(pid) {
  pid = Number(pid);
  if (!Number.isInteger(pid) || pid <= 0) return false;
  if (process.platform === "win32") {
    try {
      const out = execFileSync("tasklist", ["/FI", `PID eq ${pid}`, "/NH", "/FO", "CSV"], { encoding: "utf8", windowsHide: true, timeout: 4000 });
      return out.includes(`"${pid}"`);
    } catch (e) { return false; }
  }
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; }
}
function nvdaStatus() {
  let alive = null;
  try { alive = JSON.parse(fs.readFileSync(ALIVE, "utf8")); } catch (e) {}
  const running = Boolean(alive && pidAlive(alive.pid));
  return {
    addonSeen: Boolean(alive), running,
    nvdaVersion: alive && alive.nvda || "", addonVersion: alive && alive.addon || "", hook: alive && alive.hook || "",
    capturing: fs.existsSync(FLAG), dir: DIR
  };
}
function readSpeech(offset) {
  offset = Math.max(0, Number(offset) || 0);
  let size = 0;
  try { size = fs.statSync(SPEECH).size; } catch (e) { return { lines: [], offset: 0 }; }
  if (offset > size) offset = 0;
  const fd = fs.openSync(SPEECH, "r");
  try {
    const len = Math.min(size - offset, 512 * 1024);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, offset);
    const text = buf.toString("utf8");
    const lastNl = text.lastIndexOf("\n");
    if (lastNl < 0) return { lines: [], offset };
    const lines = [];
    for (const l of text.slice(0, lastNl).split("\n")) {
      try { const o = JSON.parse(l); if (o && typeof o.text === "string") lines.push({ t: Number(o.t), text: o.text.slice(0, 2000) }); } catch (e) {}
    }
    return { lines, offset: offset + Buffer.byteLength(text.slice(0, lastNl + 1), "utf8") };
  } finally { fs.closeSync(fd); }
}
function nvdaStart() {
  ensureDir();
  try { fs.unlinkSync(SPEECH); } catch (e) {}
  fs.writeFileSync(FLAG, String(Date.now()), { mode: 0o600 });
  return Object.assign({ started: Date.now() }, nvdaStatus());
}
function nvdaStop(offset) {
  try { fs.unlinkSync(FLAG); } catch (e) {}
  const rest = readSpeech(offset);
  try { fs.unlinkSync(SPEECH); } catch (e) {}
  return Object.assign(rest, nvdaStatus());
}

// ---- live agent relay -----------------------------------------------------------
let server = null, token = "", agentPort = 0;
const sockets = new Set();
const pending = new Map();
let reqSeq = 0;
function agentEnable(on) {
  if (on && !server) {
    ensureDir();
    token = crypto.randomBytes(24).toString("hex");
    server = net.createServer(sock => {
      sockets.add(sock);
      sock.setEncoding("utf8");
      let buf = "";
      sock.on("data", d => {
        buf += d;
        if (buf.length > 1e6) { sock.destroy(); return; }
        let nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
          let m; try { m = JSON.parse(line); } catch (e) { continue; }
          onAgentRequest(sock, m);
        }
      });
      sock.on("close", () => sockets.delete(sock));
      sock.on("error", () => sockets.delete(sock));
    });
    return new Promise(resolve => {
      server.listen(0, "127.0.0.1", () => {
        agentPort = server.address().port;
        fs.writeFileSync(AGENT, JSON.stringify({ port: agentPort, token, pid: process.pid, started: new Date().toISOString(), version: VERSION }), { mode: 0o600 });
        try { fs.chmodSync(AGENT, 0o600); } catch (e) {}
        resolve({ on: true, port: agentPort });
      });
    });
  }
  if (!on && server) {
    server.close(); server = null; token = ""; agentPort = 0;
    sockets.forEach(s => s.destroy()); sockets.clear();
    try { fs.unlinkSync(AGENT); } catch (e) {}
  }
  return { on: Boolean(server), port: agentPort };
}
function safeEqual(a, b) {
  const A = Buffer.from(String(a || "")), B = Buffer.from(String(b || ""));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}
function onAgentRequest(sock, m) {
  const reply = o => { try { sock.write(JSON.stringify(Object.assign({ id: m && m.id }, o)) + "\n"); } catch (e) {} };
  if (!m || !safeEqual(m.token, token)) { reply({ ok: false, error: "Bad token" }); sock.end(); return; }
  if (!AGENT_COMMANDS.has(m.cmd)) { reply({ ok: false, error: `Unknown command ${String(m.cmd).slice(0, 40)}` }); return; }
  const reqId = ++reqSeq;
  const timer = setTimeout(() => { pending.delete(reqId); reply({ ok: false, error: "The extension didn't answer in 60 s" }); }, 60000);
  pending.set(reqId, { reply, timer });
  send({ type: "agent.request", reqId, cmd: m.cmd, args: m.args && typeof m.args === "object" ? m.args : {} });
}

// ---- dispatcher ------------------------------------------------------------------
async function handle(msg) {
  const id = msg.id;
  switch (msg.type) {
    case "hello": return send({ id, ok: true, version: VERSION, platform: process.platform, nvda: nvdaStatus(), agent: { on: Boolean(server), port: agentPort } });
    case "nvda.status": return send({ id, ok: true, ...nvdaStatus() });
    case "nvda.start": return send({ id, ok: true, ...nvdaStart() });
    case "nvda.read": return send({ id, ok: true, ...readSpeech(msg.offset), ...nvdaStatus() });
    case "nvda.stop": return send({ id, ok: true, ...nvdaStop(msg.offset) });
    case "agent.enable": return send({ id, ok: true, ...(await agentEnable(Boolean(msg.on))) });
    case "agent.response": {
      const p = pending.get(msg.reqId);
      if (p) { clearTimeout(p.timer); pending.delete(msg.reqId); p.reply(msg.ok ? { ok: true, result: msg.result } : { ok: false, error: msg.error || "Failed" }); }
      return;
    }
    default: return send({ id, ok: false, error: "Unknown message" });
  }
}
function shutdown() {
  try { fs.unlinkSync(FLAG); } catch (e) {}
  try { fs.unlinkSync(SPEECH); } catch (e) {}
  agentEnable(false);
  process.exit(0);
}
