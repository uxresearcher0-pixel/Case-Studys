#!/usr/bin/env node
// Registers the A11yLens bridge host (com.a11ylens.bridge) with Chrome, Chromium,
// Edge or Brave for the current user.
//
//   node install-bridge.mjs --extension-id <id from chrome://extensions>
//   node install-bridge.mjs --extension-id <id> --browser chromium
//   node install-bridge.mjs --uninstall
//   node install-bridge.mjs --extension-id <id> --user-data-dir <dir>   (one profile only, used in tests)
//
// Writes a small launcher next to the host that runs it with this Node binary,
// then the native messaging manifest that allows only the given extension ID.
// On Windows the manifest path is registered under HKCU with reg.exe.

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HOST_NAME = "com.a11ylens.bridge";
const here = path.dirname(fileURLToPath(import.meta.url));
const hostScript = path.join(here, "host", "a11ylens-bridge-host.mjs");

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const extId = opt("--extension-id");
const browser = (opt("--browser") || "chrome").toLowerCase();
const userDataDir = opt("--user-data-dir");
const uninstall = args.includes("--uninstall");

if (!uninstall && !/^[a-p]{32}$/.test(extId || "")) {
  console.error("Give the extension ID from chrome://extensions, e.g. --extension-id abcdefghijklmnopabcdefghijklmnop");
  process.exit(1);
}

function manifestDirs() {
  if (userDataDir) return [path.join(userDataDir, "NativeMessagingHosts")];
  const home = os.homedir();
  if (process.platform === "darwin") {
    const base = path.join(home, "Library", "Application Support");
    return [{ chrome: "Google/Chrome", chromium: "Chromium", edge: "Microsoft Edge", brave: "BraveSoftware/Brave-Browser" }[browser] || "Google/Chrome"].map(p => path.join(base, p, "NativeMessagingHosts"));
  }
  if (process.platform === "linux") {
    const cfg = process.env.XDG_CONFIG_HOME || path.join(home, ".config");
    return [{ chrome: "google-chrome", chromium: "chromium", edge: "microsoft-edge", brave: "BraveSoftware/Brave-Browser" }[browser] || "google-chrome"].map(p => path.join(cfg, p, "NativeMessagingHosts"));
  }
  // Windows: the manifest can live anywhere; the registry points to it.
  return [path.join(process.env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "A11yLens", "native-host")];
}
function regKey() {
  return { chrome: "HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\", chromium: "HKCU\\Software\\Chromium\\NativeMessagingHosts\\", edge: "HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts\\", brave: "HKCU\\Software\\BraveSoftware\\Brave-Browser\\NativeMessagingHosts\\" }[browser] + HOST_NAME;
}

function writeLauncher(dir) {
  fs.mkdirSync(dir, { recursive: true });
  if (process.platform === "win32") {
    const p = path.join(dir, "a11ylens-bridge.cmd");
    fs.writeFileSync(p, `@echo off\r\n"${process.execPath}" "${hostScript}" %*\r\n`);
    return p;
  }
  const p = path.join(dir, "a11ylens-bridge.sh");
  fs.writeFileSync(p, `#!/bin/sh\nexec "${process.execPath}" "${hostScript}" "$@"\n`, { mode: 0o755 });
  fs.chmodSync(p, 0o755);
  return p;
}

for (const dir of manifestDirs()) {
  const manifestPath = path.join(dir, `${HOST_NAME}.json`);
  if (uninstall) {
    for (const f of [manifestPath, path.join(dir, "a11ylens-bridge.sh"), path.join(dir, "a11ylens-bridge.cmd")]) { try { fs.unlinkSync(f); } catch (e) {} }
    if (process.platform === "win32" && !userDataDir) { try { execFileSync("reg", ["delete", regKey(), "/f"], { stdio: "ignore" }); } catch (e) {} }
    console.log(`Removed ${manifestPath}`);
    continue;
  }
  const launcher = writeLauncher(dir);
  const manifest = {
    name: HOST_NAME,
    description: "A11yLens bridge: NVDA speech capture and the local AI agent relay",
    path: launcher,
    type: "stdio",
    allowed_origins: [`chrome-extension://${extId}/`]
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  if (process.platform === "win32" && !userDataDir) {
    execFileSync("reg", ["add", regKey(), "/ve", "/t", "REG_SZ", "/d", manifestPath, "/f"], { stdio: "ignore" });
  }
  console.log(`Installed ${manifestPath}\n  launcher: ${launcher}\n  allowed extension: ${extId}`);
}
if (!uninstall) console.log("Restart the browser, then open A11yLens and use \"Capture NVDA speech\" or \"Allow AI agents\".");
