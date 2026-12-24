// A11yLens — Markdown tickets (v15.3)
// Turns findings into Markdown issues for GitHub, GitLab, Jira (Markdown mode)
// or an AI coding agent. Shared by the side panel, the background worker (live
// agent bridge) and the MCP server.
(function (root) {
  "use strict";
  const SEV_ORDER = { critical: 0, serious: 1, moderate: 2, minor: 3 };
  const fence = s => "```" + (/^\s*</.test(String(s || "")) ? "html" : "") + "\n" + String(s || "").replace(/```/g, "ˋˋˋ") + "\n```";
  const one = s => String(s || "").replace(/\s+/g, " ").trim();

  function ticket(i, audit, opts) {
    opts = opts || {};
    const n = opts.number ? `${opts.number}. ` : "";
    const lines = [
      `### ${n}[${(i.severity || "").toUpperCase()}] ${one(i.summary)}`,
      "",
      `- **WCAG:** ${i.wcag || "?"} (Level ${i.level || "?"}) · ${one(i.standard)}`,
      `- **Verdict:** ${i.verdict || ""}${i.axVerdict ? ` · ${i.axVerdict}` : ""}`,
      `- **Page:** ${i.pageUrl || (audit && audit.url) || ""}`,
      `- **Where:** ${one(i.uiLocation) || one(i.uiRegion) || "—"}`,
      `- **Selector:** \`${one(i.uniqueSelector || i.selector).replace(/`/g, "'")}\``,
      `- **Rule:** \`${i.ruleId || ""}\` · ${i.category || ""}`,
      "",
      `**Problem.** ${one(i.description)}`,
      "",
      `**Root cause.** ${one(i.rootCause)}`,
      "",
      `**Who is affected.** ${one(i.explanation)}`
    ];
    if (i.srScript) lines.push("", `**Screen reader estimate.** "${one(i.srScript)}"`);
    if (i.axNote) lines.push("", `**Accessibility tree.** ${one(i.axNote)}`);
    if (i.snippet && opts.snippet !== false) lines.push("", "**Element**", fence(i.snippet));
    if (i.ariaFix) lines.push("", "**Suggested fix**", fence(i.ariaFix));
    lines.push("", "**Done when:** the fix is in place and the check passes when the page is scanned again; then confirm with a keyboard and a screen reader.");
    return lines.join("\n");
  }

  function tickets(audit, opts) {
    opts = opts || {};
    const issues = (audit && audit.issues || []).slice()
      .map((i, idx) => Object.assign({ _idx: idx }, i))
      .filter(i => !opts.severity || opts.severity.includes(i.severity))
      .filter(i => !opts.validOnly || /Valid/.test(i.verdict || ""))
      .sort((a, b) => (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9));
    const max = opts.max || issues.length;
    const out = [
      `# Accessibility findings: ${one(audit && audit.title) || "page"}`,
      "",
      `- **URL:** ${audit && audit.url || ""}`,
      `- **Scanned:** ${audit && audit.timestamp || ""}`,
      `- **Findings:** ${issues.length}${issues.length > max ? ` (first ${max} listed)` : ""}`,
      opts.privacyLine ? `- **${opts.privacyLine.replace(/^Privacy:\s*/, "Privacy:** ")}` : "",
      "",
      "> Automated findings from A11yLens. They need manual review and do not establish WCAG conformance on their own.",
      ""
    ].filter((l, k) => l !== "" || k > 0);
    issues.slice(0, max).forEach((i, k) => { out.push(ticket(i, audit, { number: k + 1, snippet: opts.snippet }), "", "---", ""); });
    return out.join("\n");
  }

  root.A11yTickets = { ticket, tickets };
  if (typeof module !== "undefined" && module.exports) module.exports = root.A11yTickets;
})(typeof self !== "undefined" ? self : globalThis);
