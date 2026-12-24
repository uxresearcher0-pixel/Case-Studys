# A11yLens bridge

A small helper that connects the A11yLens extension to two things outside the browser. Both are opt-in from the A11yLens panel.

1. **NVDA speech capture** (SR log tab → NVDA speech). A11yLens records what NVDA actually says while you Tab through a page and shows it next to its own estimate.
2. **Live AI agent relay** (Issues tab → AI agents → Allow AI agents). The A11yLens MCP server (`../mcp-server/`) can use the tab you have open.

Folder contents:

| Path | What it is |
|---|---|
| `host/a11ylens-bridge-host.mjs` | Native messaging host `com.a11ylens.bridge` (Node 18 or later, no dependencies) |
| `install-bridge.mjs` | Registers the host with Chrome, Chromium, Edge or Brave for the current user |
| `nvda-addon/` | Source of the A11yLens NVDA add-on (`manifest.ini`, `globalPlugins/a11ylens_bridge.py`) |

## Install

1. Install [Node.js](https://nodejs.org) 18 or later.
2. Copy the extension ID from `chrome://extensions` (Developer mode shows it under A11yLens).
3. Register the host:

```bash
node install-bridge.mjs --extension-id <your extension id>
```

   Add `--browser chromium`, `--browser edge` or `--browser brave` for other browsers. On Windows the installer writes the manifest to `%LOCALAPPDATA%\A11yLens\native-host` and registers it under `HKCU` with `reg add`.

4. Restart the browser.
5. For NVDA: zip the contents of `nvda-addon/` (so that `manifest.ini` is at the root of the zip) and rename it `a11ylens-bridge.nvda-addon`, or use the prebuilt file from the A11yLens download. In NVDA, open Tools → Add-on store → Install from external source, choose the file, then restart NVDA.

To remove it:

```bash
node install-bridge.mjs --uninstall
```

Then remove the add-on in NVDA's Add-on store.

## How the NVDA capture works

- The add-on hooks NVDA's speech: `speech.extensions.filter_speechSequence` where available, otherwise a wrapper around `speech.speech.speak`. It never changes what NVDA says.
- It writes a line to `%LOCALAPPDATA%\A11yLens\bridge\speech.jsonl` only while the file `capture.on` exists in that folder. The host creates `capture.on` when you press **Start capture** and deletes it when you press **Stop and compare**.
- The host deletes `speech.jsonl` when capture stops, and the panel discards the raw speech once it is paired with the focus steps.
- Pairing is by time: everything NVDA says from just before one focus change to just before the next belongs to that step. The match score compares words (Dice coefficient): Match at 60% or more, Partial at 30% or more.
- Both the estimate and NVDA's words follow the A11yLens redaction level in the panel and in the CSV.

## How the agent relay works

- When you turn on **Allow AI agents**, the extension's background worker connects to the host. The host listens on `127.0.0.1` on a random port and writes the port and a random 48-character token to `agent.json` in the bridge folder, readable only by your user account.
- The MCP server reads `agent.json` and sends one command per connection with the token. Unknown commands and wrong tokens are refused.
- Allowed commands: `active_page`, `audit_active_tab`, `get_findings`, `get_finding`, `markdown_tickets`, `highlight`, `axe_check`, `verify_ax_tree`. None of them change the page beyond drawing a highlight. Results follow your redaction setting.
- The panel lists each command as it arrives. Turning the switch off closes the port and deletes `agent.json`.

Bridge folder: `%LOCALAPPDATA%\A11yLens\bridge` (Windows), `~/Library/Application Support/A11yLens/bridge` (macOS), `~/.local/state/a11ylens/bridge` (Linux). Set `A11YLENS_BRIDGE_DIR` to override it, for the browser and the MCP server alike.

## What has been tested

- Tested on Linux with the test suite in `../../evidence/tests/` (`v153-test.js`): host install into a browser profile, connection from the panel, NVDA capture with a stand-in that loads the real add-on file with stub NVDA modules (both hooks), pairing, cleanup of `capture.on` and `speech.jsonl`, the agent relay through the MCP server, refusal of a wrong token and of an unknown command, and removal of `agent.json` when switched off.
- **Not tested:** the add-on inside real NVDA on Windows, and the Windows registry step of the installer.
