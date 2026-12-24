# A11yLens MCP server

Gives AI coding agents (Claude Code, Cursor, or any MCP client) the A11yLens audit engine, so an agent can find accessibility problems, plan fixes and check its own work.

- **Headless tools** launch Chromium with the A11yLens extension loaded and audit any URL the agent can reach, such as the dev server of the app it's changing.
- **Live tools** (`live_*`) use the tab the analyst has open, including signed-in pages. They only work while **Allow AI agents** is on in the A11yLens panel and the A11yLens bridge is installed (see `../bridge/README.md`).

Findings follow A11yLens redaction (Standard by default) and are kept in memory for the life of the server process. Automated findings need manual review and don't establish WCAG conformance on their own.

## Install

Requires Node.js 18 or later. Keep this folder next to the extension folder (`extension` or `A11yLens`), or set `A11YLENS_EXTENSION_DIR`.

```bash
npm install
```

```bash
npx playwright install chromium
```

Add it to Claude Code:

```bash
claude mcp add a11ylens -- node /path/to/mcp-server/server.mjs
```

Or add it to any MCP client's JSON config:

```json
{
  "mcpServers": {
    "a11ylens": { "command": "node", "args": ["/path/to/mcp-server/server.mjs"] }
  }
}
```

Optional environment variables:

| Variable | Purpose |
|---|---|
| `A11YLENS_EXTENSION_DIR` | Path to the unpacked extension |
| `A11YLENS_CHROMIUM` | Path to a Chromium binary, instead of Playwright's |
| `A11YLENS_HEADED=1` | Show the browser window |
| `A11YLENS_BRIDGE_DIR` | Bridge folder for the live tools, if you changed it |

## Tools

| Tool | What it does |
|---|---|
| `audit_url` | Opens a URL and runs all 74 rules. Options: `redact` (off, standard, strict), `waitMs`, `width`. Returns an `auditId`, counts by severity and the findings list. |
| `list_findings` | Filters an audit by severity, WCAG criterion or rule. |
| `get_finding` | Full detail for one finding: root cause, user impact, snippet, selectors, screen reader estimate and suggested fix. |
| `markdown_tickets` | Findings as Markdown tickets for an issue tracker, or for planning fixes. |
| `cross_check_axe` | Runs the bundled axe-core 4.10.2 on the same page and matches results by element. |
| `verify_accessibility_tree` | Compares the A11yLens role and name estimate with Chrome's accessibility tree, and confirms or contradicts missing-name findings. |
| `live_active_page`, `live_audit_active_tab`, `live_get_findings`, `live_get_finding`, `live_markdown_tickets`, `live_highlight`, `live_axe_check`, `live_verify_ax_tree` | The same work on the analyst's open tab, through the bridge. `live_verify_ax_tree` needs the analyst to have allowed the accessibility tree check once in the panel. |

A typical loop for an agent fixing a page:

1. Run `audit_url` on the page.
2. Run `markdown_tickets` for the critical and serious findings.
3. Fix the code.
4. Run `audit_url` again, then `verify_accessibility_tree` for name fixes.

## Tested

`../../evidence/tests/mcp-headless-test.mjs` starts the server over stdio and calls every headless tool against the v15.3 fixture page. `../../evidence/tests/v153-test.js` calls the live tools through the bridge. Both pass on Linux; results are in `../../evidence/tests/results/v153/`.
