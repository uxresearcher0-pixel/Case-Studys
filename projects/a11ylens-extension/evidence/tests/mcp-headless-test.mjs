// A11yLens MCP server, headless tools: starts the server over stdio like an MCP
// client would, audits a URL, then lists, reads, tickets, cross-checks with
// axe-core and verifies against Chrome's accessibility tree.
// node mcp-headless-test.mjs <redesign dir> <url> <out json>
import fs from "node:fs";
import path from "node:path";
const [redesign, url, out] = process.argv.slice(2);
const sdk = path.join(redesign, "mcp-server", "node_modules", "@modelcontextprotocol", "sdk", "dist", "esm", "client");
const { Client } = await import(path.join(sdk, "index.js"));
const { StdioClientTransport } = await import(path.join(sdk, "stdio.js"));
const client = new Client({ name: "a11ylens-headless-test", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(redesign, "mcp-server", "server.mjs")], env: { ...process.env } }));
const call = async (name, args) => { const t = Date.now(); const r = await client.callTool({ name, arguments: args || {} }); return { ms: Date.now() - t, isError: Boolean(r.isError), text: r.content.map(c => c.text).join("\n") }; };
const R = {};
R.instructions = (client.getInstructions && client.getInstructions()) || "";
const a = await call("audit_url", { url });
const A = JSON.parse(a.text);
R.audit = { ms: a.ms, auditId: A.auditId, count: A.count, bySeverity: A.bySeverity, redactLevel: A.redactLevel, leaks: /9876543|jane@example|123-4567/.test(a.text) };
const l = await call("list_findings", { severity: ["critical"] });
R.criticals = JSON.parse(l.text).issues.map(i => `${i.idx} ${i.ruleId}: ${i.summary}`);
const g = await call("get_finding", { idx: 0 });
R.finding0Keys = Object.keys(JSON.parse(g.text)).slice(0, 14);
const m = await call("markdown_tickets", { max: 2 });
R.ticketsHead = m.text.split("\n").slice(0, 12).join("\n");
const x = await call("cross_check_axe");
R.crossCheck = (() => { const o = JSON.parse(x.text); return { axeVersion: o.axeVersion, both: o.foundByBoth, axeOnly: o.axeOnly, lensOnly: o.a11ylensOnly, axeOnlyRules: [...new Set(o.axeOnlyFindings.map(f => f.rule))], note: o.note }; })();
const v = await call("verify_accessibility_tree", { limit: 120 });
R.axTree = (() => { if (v.isError) return v.text; const o = JSON.parse(v.text); return { checked: o.checked, counts: o.counts, confirmations: o.confirmations.map(c => `${c.idx}: ${c.verdict}`), sampleDiff: o.differences.slice(0, 4) }; })();
const s = await call("audit_url", { url, redact: "strict" });
R.strict = (() => { const o = JSON.parse(s.text); return { redactLevel: o.redactLevel, janeDoe: /Jane Doe/.test(s.text), title: o.title }; })();
const bad = await call("audit_url", { url: "file:///etc/passwd" });
R.rejectsFileUrl = bad.isError;
const live = await call("live_active_page");
R.liveWithoutBridge = { isError: live.isError, text: live.text.slice(0, 140) };
R.pass = !R.audit.leaks && R.audit.count > 20 && R.criticals.length > 0 && /^# Accessibility findings/.test(R.ticketsHead) && R.crossCheck.both > 0 && typeof R.axTree === "object" && R.axTree.checked > 20 && R.strict.redactLevel === "strict" && !R.strict.janeDoe && R.rejectsFileUrl && R.liveWithoutBridge.isError;
fs.writeFileSync(out, JSON.stringify(R, null, 2));
console.log(R.pass ? "PASS mcp-headless" : "FAIL mcp-headless");
await client.close();
