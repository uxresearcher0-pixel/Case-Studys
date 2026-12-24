// A11yLens v15.3 end-to-end checks: privacy defaults and strict mode, per-site
// settings, widget and WCAG rules, target size, passive scanning and badge,
// accessibility tree check, NVDA bridge (with the fake NVDA), live AI agent
// bridge through the MCP server, Markdown tickets, data wipe, and an axe-core
// scan of the panel itself.
//
// node v153-test.js <test copy of extension> <bridge dir> <user data dir> <fixture url> <out json> <download dir> <repo redesign dir> <fake nvda dir>
// The test copy differs from the extension only in manifest.json: "debugger"
// and "nativeMessaging" are moved from optional to required permissions, so the
// headless browser doesn't need to answer permission prompts.
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { spawn, execFileSync } = require('child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const [ext, bridgeDir, udd, fixUrl, out, dlDir, redesign, fakeNvdaDir] = process.argv.slice(2);
  const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const R = { checks: {} };
  const ok = (name, cond, detail) => { R.checks[name] = { pass: Boolean(cond), detail }; };
  fs.mkdirSync(bridgeDir, { recursive: true }); fs.mkdirSync(dlDir, { recursive: true });

  const ctx = await chromium.launchPersistentContext(udd, {
    headless: true, channel: 'chromium', acceptDownloads: true, viewport: { width: 420, height: 900 },
    env: Object.assign({}, process.env, { A11YLENS_BRIDGE_DIR: bridgeDir }),
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`]
  });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  R.extensionId = id;
  const site = await ctx.newPage(); await site.setViewportSize({ width: 1280, height: 900 });
  const siteErr = []; site.on('pageerror', e => siteErr.push(e.message));
  await site.goto(fixUrl); await sleep(2600); // let the carousel advance on its own
  const ep = await ctx.newPage();
  await ep.addInitScript((u) => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = async (o) => { const all = await q({}); return all.filter(t => t.url && t.url.startsWith(u)); }; }, new URL(fixUrl).origin + '/');
  const perr = []; ep.on('pageerror', e => perr.push(e.message)); ep.on('console', m => { if (m.type() === 'error') perr.push('console: ' + m.text()); });
  ep.on('dialog', d => d.accept());
  await ep.goto(`chrome-extension://${id}/sidepanel.html`); await sleep(900);
  if (await ep.isChecked('#inspectEnableChk').catch(() => false)) await ep.click('#inspectEnableChk');
  const scan = async () => { await ep.click('#scanBtn'); await sleep(2000); };
  const dl = async (sel) => { const [d] = await Promise.all([ep.waitForEvent('download'), ep.click(sel)]); const p = path.join(dlDir, d.suggestedFilename()); await d.saveAs(p); return p; };
  R.manifest = await ep.evaluate(() => { const m = chrome.runtime.getManifest(); return { name: m.name, version: m.version }; });

  // 1. Privacy on by default (no settings saved yet)
  R.defaultPrivacy = await ep.evaluate(() => ({ level: document.getElementById('redactLevelSel').value, note: document.getElementById('redactNote').textContent, site: document.getElementById('siteOriginLabel').textContent, badge: !document.getElementById('redactBadge').hidden }));
  await scan();
  const std = await ep.evaluate(() => { const s = JSON.stringify(lastAudit); return { level: lastAudit.redactLevel, count: lastAudit.issues.length, leaks: ['9876543', 'jane@example.com', '123-4567', '(555)'].filter(x => s.includes(x)), title: lastAudit.title, hasJaneDoe: s.includes('Jane Doe') }; });
  R.standard = std;
  ok('privacy-default-standard', R.defaultPrivacy.level === 'standard' && std.level === 'standard' && std.leaks.length === 0, std);
  const csv = fs.readFileSync(await dl('#exportCsvBtn'), 'utf8');
  const html = fs.readFileSync(await dl('#exportHtmlBtn'), 'utf8');
  const jsonOut = JSON.parse(fs.readFileSync(await dl('#exportJsonBtn'), 'utf8'));
  const md = fs.readFileSync(await dl('#exportMdBtn'), 'utf8');
  R.exportsPrivacy = { csv: /Privacy: redaction standard/.test(csv), html: /Privacy: redaction standard/.test(html), json: jsonOut.privacy && jsonOut.privacy.redactLevel, md: /Privacy:\*\* redaction standard/.test(md) };
  ok('privacy-line-in-exports', R.exportsPrivacy.csv && R.exportsPrivacy.html && R.exportsPrivacy.json === 'standard' && R.exportsPrivacy.md, R.exportsPrivacy);
  R.markdown = { head: md.split('\n').slice(0, 8).join(' / '), tickets: (md.match(/^### \d+\. \[/gm) || []).length, firstTicket: md.split('### 2.')[0].split('### 1.')[1] ? ('### 1.' + md.split('### 2.')[0].split('### 1.')[1]).slice(0, 900) : '' };
  ok('markdown-export', R.markdown.tickets === std.count && !/9876543|jane@example/.test(md), { tickets: R.markdown.tickets, findings: std.count });
  R.copyTicketButtons = await ep.locator('.copy-ticket-btn').count();

  // 2. New rules
  // The slider is reported by the older required-state rule under the same criterion (4.1.2), so aria-range-pattern skips it.
  const newRules = ['aria-combobox-pattern', 'aria-listbox-pattern', 'aria-required-parent', 'aria-required-children', 'disclosure-pattern', 'aria-tree-pattern', 'auto-moving-content', 'status-message-live', 'meta-viewport-zoom', 'video-captions', 'error-not-associated', 'error-state-not-exposed', 'change-of-context-on-input', 'auth-paste-blocked', 'focus-obscured-sticky', 'sensory-instructions', 'pointer-down-action'];
  R.newFindings = await ep.evaluate(rules => lastAudit.issues.filter(i => rules.includes(i.ruleId)).map(i => `${i.ruleId} | ${i.wcag} | ${i.severity} | ${i.verdict} | ${i.summary}`), newRules);
  R.newRulesMissing = newRules.filter(r => !R.newFindings.some(f => f.startsWith(r + ' ')));
  R.slider412 = await ep.evaluate(() => lastAudit.issues.filter(i => /slider/.test(i.summary + i.selector) && i.wcag === '4.1.2').map(i => `${i.ruleId} | ${i.summary}`));
  R.extraChecks = await ep.evaluate(() => { const e = lastAudit.analytics.extraChecks; return { widgetPatternIssues: e.widgetPatternIssues, moreCriteriaIssues: e.moreCriteriaIssues, carouselsSeenMoving: e.carouselsSeenMoving }; });
  ok('new-rules', R.newRulesMissing.length === 0, R.newRulesMissing);
  R.targetSize = await ep.evaluate(() => lastAudit.issues.filter(i => i.ruleId === 'target-size-min').map(i => `${i.selector} | ${i.summary}`));
  ok('target-size-dots', R.targetSize.filter(s => /Go to slide|dots|span/.test(s)).length >= 3, R.targetSize.length);
  R.dialogDup = await ep.evaluate(() => lastAudit.issues.filter(i => /dialog-name/.test(i.ruleId)).map(i => i.ruleId));

  // 3. Strict mode for this site only
  await ep.click('#settingsPanel > summary').catch(() => {});
  await ep.selectOption('#siteRedactSel', 'strict'); await sleep(500);
  R.strictUi = await ep.evaluate(() => ({ note: document.getElementById('redactNote').textContent, badge: document.getElementById('redactBadge').textContent, global: document.getElementById('redactLevelSel').value }));
  await scan();
  R.strict = await ep.evaluate(() => {
    const s = JSON.stringify(lastAudit);
    const quoted = lastAudit.issues.map(i => i.summary).filter(x => /"[^"]*[A-Z][^"]*"/.test(x) && !/"\[text\]"/.test(x)).slice(0, 5);
    return { level: lastAudit.redactLevel, title: lastAudit.title, janeDoe: s.includes('Jane Doe'), recordSaved: s.includes('Record saved'), stillQuoted: quoted, snippetSample: (lastAudit.issues.find(i => i.snippet) || {}).snippet };
  });
  ok('strict-masks-page-text', R.strict.level === 'strict' && !R.strict.janeDoe && !R.strict.recordSaved && R.strict.title === '[text]', R.strict);
  const settings = await sw.evaluate(async () => (await chrome.storage.local.get(['a11ylens_settings_v1'])).a11ylens_settings_v1);
  R.settingsStored = settings;
  // strict screenshot blur: classes while capturing, removed afterwards
  R.shotIdx = await ep.evaluate(() => lastAudit.issues.findIndex(i => !/^(html|body)$/i.test(i.selector || '') && i.ruleId === 'aria-combobox-pattern'));
  await ep.evaluate(idx => sendToTab({ type: 'HIGHLIGHT', idx, hideUiForShot: true }), R.shotIdx);
  R.strictShot = await site.evaluate(() => ({ cls: document.documentElement.className, keep: document.querySelectorAll('.__a11ylens_keep__').length, h1Filter: getComputedStyle(document.querySelector('h1')).filter }));
  await site.screenshot({ path: path.join(dlDir, 'strict-shot.png') });
  await ep.evaluate(() => sendToTab({ type: 'RESTORE_UI_AFTER_SHOT' }));
  R.strictShotAfter = await site.evaluate(() => ({ cls: document.documentElement.className, keep: document.querySelectorAll('.__a11ylens_keep__').length }));
  ok('strict-screenshot-blur', /__a11ylens_redact_strict__/.test(R.strictShot.cls) && R.strictShot.keep === 1 && /blur/.test(R.strictShot.h1Filter) && !/redact/.test(R.strictShotAfter.cls) && R.strictShotAfter.keep === 0, { during: R.strictShot, after: R.strictShotAfter });
  await ep.selectOption('#siteRedactSel', ''); await sleep(400);
  R.afterSiteReset = await ep.evaluate(() => document.getElementById('redactNote').textContent.slice(0, 40));

  // 4. Passive scanning for this site
  const tabBadge = () => sw.evaluate(async (origin) => { const [t] = (await chrome.tabs.query({})).filter(x => x.url && x.url.startsWith(origin)); return { text: await chrome.action.getBadgeText({ tabId: t.id }), title: await chrome.action.getTitle({ tabId: t.id }) }; }, new URL(fixUrl).origin);
  await sw.evaluate(async (origin) => { const [t] = (await chrome.tabs.query({})).filter(x => x.url && x.url.startsWith(origin)); await chrome.action.setBadgeText({ tabId: t.id, text: '' }); }, new URL(fixUrl).origin);
  await ep.check('#autoScanChk');
  await site.bringToFront(); // passive scans skip hidden tabs
  await sleep(7000);
  R.autoBadge1 = await tabBadge();
  await site.evaluate(() => { for (let k = 0; k < 3; k++) { const i = document.createElement('img'); i.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; i.width = 40; i.height = 40; document.querySelector('main').appendChild(i); } });
  await sleep(8000);
  R.autoBadge2 = await tabBadge();
  await ep.bringToFront();
  ok('auto-scan-badge', R.autoBadge1.text && /automatic scan/.test(R.autoBadge1.title) && Number(R.autoBadge2.text) > Number(R.autoBadge1.text), { first: R.autoBadge1, afterChange: R.autoBadge2 });
  await ep.uncheck('#autoScanChk'); await sleep(800);
  R.autoBadgeOff = await tabBadge();
  ok('auto-scan-off-clears', R.autoBadgeOff.text === '', R.autoBadgeOff);

  // 5. Accessibility tree check
  await scan();
  // Playwright itself is attached to every page over CDP, so compare before and after
  const attachedCount = () => sw.evaluate(async () => (await chrome.debugger.getTargets()).filter(t => t.attached && t.type === 'page' && t.url.startsWith('http')).length);
  R.attachedBefore = await attachedCount();
  await ep.click('#tab-srlog'); await sleep(200);
  await ep.click('#axVerifyBtn');
  await ep.waitForFunction(() => window.A11yVerify && window.A11yVerify.axResult, null, { timeout: 60000 });
  await sleep(300);
  R.ax = await ep.evaluate(() => {
    const r = window.A11yVerify.axResult;
    return { checked: r.checked, counts: r.counts, confirmed: r.confirmed, contradicted: r.contradicted, ms: r.ms, badge: document.getElementById('axVerifyBadge').textContent,
      cardPills: [...document.querySelectorAll('.ax-pill')].map(p => p.textContent).slice(0, 6),
      sampleDiffs: r.results.filter(x => !/Match/.test(x.status)).slice(0, 8).map(x => `${x.selector} | ${x.status} | ${x.detail}`),
      issuesConfirmed: lastAudit.issues.filter(i => i.axVerdict).map(i => `${i.ruleId}: ${i.axVerdict}`) };
  });
  R.axCleanup = await site.evaluate(() => document.querySelectorAll('[data-a11ylens-v]').length);
  R.attachedAfter = await attachedCount();
  // the extension can attach again, so its earlier session was released
  R.reattach = await sw.evaluate(async (origin) => { const [t] = (await chrome.tabs.query({})).filter(x => x.url && x.url.startsWith(origin)); try { await chrome.debugger.attach({ tabId: t.id }, '1.3'); await chrome.debugger.detach({ tabId: t.id }); return 'ok'; } catch (e) { return e.message; } }, new URL(fixUrl).origin);
  ok('ax-tree-check', R.ax.checked > 20 && R.ax.confirmed >= 1 && R.axCleanup === 0 && R.attachedAfter === R.attachedBefore && R.reattach === 'ok', { checked: R.ax.checked, counts: R.ax.counts, confirmed: R.ax.confirmed, contradicted: R.ax.contradicted });

  // 6. NVDA bridge with the fake NVDA
  execFileSync(process.execPath, [path.join(redesign, 'bridge', 'install-bridge.mjs'), '--extension-id', id, '--user-data-dir', udd]);
  R.hostManifest = JSON.parse(fs.readFileSync(path.join(udd, 'NativeMessagingHosts', 'com.a11ylens.bridge.json'), 'utf8'));
  const nvda = spawn('python3', ['-I', path.join(fakeNvdaDir, 'fake_nvda.py'), path.join(redesign, 'bridge', 'nvda-addon', 'globalPlugins')], { env: Object.assign({}, process.env, { A11YLENS_BRIDGE_DIR: bridgeDir }), stdio: ['pipe', 'pipe', 'inherit'] });
  const nvdaOut = []; nvda.stdout.on('data', d => nvdaOut.push(String(d)));
  await sleep(600);
  await ep.click('#nvdaPanel > summary');
  await ep.click('#nvdaConnectBtn'); await sleep(1200);
  R.nvdaConnect = await ep.evaluate(() => ({ badge: document.getElementById('nvdaBadge').textContent, status: document.getElementById('nvdaStatus').textContent, startEnabled: !document.getElementById('nvdaStartBtn').disabled }));
  await ep.click('#nvdaStartBtn'); await sleep(500);
  R.flagDuringCapture = fs.existsSync(path.join(bridgeDir, 'capture.on'));
  await site.bringToFront(); await site.click('h1');
  const spokenPlan = [];
  for (let k = 0; k < 6; k++) {
    await site.keyboard.press('Tab'); await sleep(250);
    const f = await site.evaluate(() => { const a = document.activeElement; const role = a.getAttribute('role') || ({ A: 'link', BUTTON: 'button', INPUT: a.type === 'password' ? 'edit protected' : 'edit', SELECT: 'combo box' })[a.tagName] || a.tagName.toLowerCase(); const lab = a.labels && a.labels[0] ? a.labels[0].textContent : ''; return { name: a.getAttribute('aria-label') || lab || a.textContent.trim().slice(0, 40), role }; });
    // step 4 is spoken "wrong" on purpose, step 6 not at all
    const said = k === 3 ? 'clickable blank' : k === 5 ? null : `${f.name} ${f.role}`;
    spokenPlan.push({ step: k + 1, focus: f, said });
    if (said) nvda.stdin.write(JSON.stringify({ text: said }) + '\n');
    await sleep(500);
  }
  await sleep(1300);
  await ep.bringToFront();
  await ep.click('#nvdaStopBtn'); await sleep(1500);
  R.nvdaPlan = spokenPlan;
  R.nvdaPairs = await ep.evaluate(() => window.A11yVerify.nvdaPairs);
  R.nvdaFilesAfterStop = fs.readdirSync(bridgeDir);
  ok('nvda-bridge', R.nvdaConnect.startEnabled && R.flagDuringCapture && R.nvdaPairs && R.nvdaPairs.filter(p => p.status === 'Match' || p.status === 'Partial').length >= 3 && R.nvdaPairs.some(p => p.status === 'Differs') && R.nvdaPairs.some(p => p.status === 'Nothing spoken') && !R.nvdaFilesAfterStop.includes('speech.jsonl') && !R.nvdaFilesAfterStop.includes('capture.on'),
    { pairs: (R.nvdaPairs || []).map(p => `${p.step}: ${p.status} ${p.score}% | est "${p.estimate}" | said "${p.spoken}"`), files: R.nvdaFilesAfterStop });
  nvda.stdin.write('QUIT\n'); await sleep(500);

  // 7. Live AI agent bridge through the MCP server
  await ep.click('#tab-issues'); await sleep(200);
  await ep.click('#agentPanel > summary');
  await ep.check('#agentChk'); await sleep(2500);
  const agentFile = path.join(bridgeDir, 'agent.json');
  R.agentFile = fs.existsSync(agentFile) ? { mode: (fs.statSync(agentFile).mode & 0o777).toString(8), keys: Object.keys(JSON.parse(fs.readFileSync(agentFile, 'utf8'))) } : null;
  R.agentUi = await ep.evaluate(() => ({ badge: document.getElementById('agentBadge').textContent, status: document.getElementById('agentStatus').textContent }));
  // bad token is refused
  const info = JSON.parse(fs.readFileSync(agentFile, 'utf8'));
  R.badToken = await new Promise(res => { const s = require('net').connect(info.port, '127.0.0.1', () => s.write(JSON.stringify({ token: 'nope', id: 1, cmd: 'active_page' }) + '\n')); s.setEncoding('utf8'); s.on('data', d => { res(d.trim()); s.destroy(); }); s.on('error', e => res('error ' + e.message)); });
  R.unknownCmd = await new Promise(res => { const s = require('net').connect(info.port, '127.0.0.1', () => s.write(JSON.stringify({ token: info.token, id: 2, cmd: 'eval', args: { code: '1' } }) + '\n')); s.setEncoding('utf8'); s.on('data', d => { res(d.trim()); s.destroy(); }); });
  await site.bringToFront();
  const { Client } = await import(path.join(redesign, 'mcp-server', 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm', 'client', 'index.js'));
  const { StdioClientTransport } = await import(path.join(redesign, 'mcp-server', 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm', 'client', 'stdio.js'));
  const client = new Client({ name: 'a11ylens-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(redesign, 'mcp-server', 'server.mjs')], env: Object.assign({}, process.env, { A11YLENS_BRIDGE_DIR: bridgeDir }) }));
  const tools = await client.listTools();
  R.mcpTools = tools.tools.map(t => t.name);
  const call = async (name, args) => { const r = await client.callTool({ name, arguments: args || {} }); return { isError: Boolean(r.isError), text: r.content.map(c => c.text).join('\n') }; };
  const lp = await call('live_active_page');
  const la = await call('live_audit_active_tab');
  const lf = await call('live_get_findings', { severity: ['critical', 'serious'], limit: 5 });
  const lt = await call('live_markdown_tickets', { max: 3 });
  const lh = await call('live_highlight', { idx: 0 });
  const lx = await call('live_axe_check');
  const lv = await call('live_verify_ax_tree', { limit: 60 });
  R.live = {
    activePage: lp.text.slice(0, 300), auditIsError: la.isError, audit: la.isError ? la.text : (() => { const o = JSON.parse(la.text); return { count: o.count, bySeverity: o.bySeverity, redactLevel: o.redactLevel, leaks: /9876543|jane@example/.test(la.text) }; })(),
    findings: lf.isError ? lf.text : JSON.parse(lf.text).count, ticketsHead: lt.text.slice(0, 400), highlight: lh.text, axe: lx.isError ? lx.text : (() => { const o = JSON.parse(lx.text); return { version: o.version, violations: o.violations.length }; })(),
    ax: lv.isError ? lv.text : (() => { const o = JSON.parse(lv.text); return { checked: o.checked, counts: o.counts }; })()
  };
  await ep.bringToFront(); await sleep(600);
  R.agentLog = await ep.evaluate(() => [...document.querySelectorAll('#agentLog li')].map(l => l.textContent.replace(/\s+/g, ' ').trim()));
  await ep.uncheck('#agentChk'); await sleep(1500);
  R.agentFileAfterOff = fs.existsSync(agentFile);
  const lp2 = await call('live_active_page');
  R.liveAfterOff = lp2.text.slice(0, 160);
  await client.close();
  ok('live-agent-bridge', R.agentFile && R.agentFile.mode === '600' && /Bad token/.test(R.badToken) && /Unknown command/.test(R.unknownCmd) && !la.isError && !R.live.audit.leaks && /^# Accessibility findings/.test(R.live.ticketsHead) && !lx.isError && !lv.isError && !R.agentFileAfterOff && lp2.isError,
    { agentFile: R.agentFile, badToken: R.badToken, unknownCmd: R.unknownCmd, audit: R.live.audit, afterOff: R.liveAfterOff });

  // 8. Panel quality: axe-core on the panel with the new boxes open, sizes
  await ep.click('#tab-issues'); await sleep(200);
  for (const sel of ['#journeyPanel', '#axePanel', '#agentPanel']) await ep.evaluate(s => { const d = document.querySelector(s); if (d) d.open = true; }, sel);
  await ep.addScriptTag({ url: `chrome-extension://${id}/vendor/axe.min.js` });
  const axeIssues = await ep.evaluate(async () => (await axe.run(document)).violations.map(v => `${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`));
  await ep.click('#tab-srlog'); await sleep(200);
  const axeSr = await ep.evaluate(async () => (await axe.run(document)).violations.map(v => `${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`));
  R.panelAxe = { issuesTab: axeIssues, srTab: axeSr };
  R.sizes = await ep.evaluate(() => {
    const small = [], tiny = [];
    document.querySelectorAll('#view-srlog *, .privacy-bar *, #agentPanel *, .export-row *, .card .footer *').forEach(el => {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest('[hidden]')) return;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (el.childNodes.length && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && fs < 12) small.push(`${el.tagName}.${el.className} ${fs}px`);
      const lab = el.matches('input') && el.closest('label'); const lr = lab && lab.getBoundingClientRect();
      if (lab && lr.height >= 24 && lr.width >= 24) return; // the label is the target
      if (el.matches('button, select, input, a[href], summary') && (r.height < 24 || r.width < 24)) tiny.push(`${el.tagName}#${el.id}.${el.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    });
    return { small: [...new Set(small)].slice(0, 10), tiny: [...new Set(tiny)].slice(0, 10), hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth };
  });
  ok('panel-axe-sizes', axeIssues.length === 0 && axeSr.length === 0 && R.sizes.small.length === 0 && R.sizes.tiny.length === 0 && !R.sizes.hScroll, { axe: R.panelAxe, sizes: R.sizes });
  await ep.screenshot({ path: path.join(dlDir, 'panel-srlog.png'), fullPage: true });
  await ep.click('#tab-issues'); await sleep(200);
  await ep.screenshot({ path: path.join(dlDir, 'panel-issues.png'), fullPage: false });

  // 9. Delete saved data
  await ep.evaluate(async () => { await chrome.storage.local.set({ a11ylens_journey_v1: { pages: [{ url: 'x' }] }, a11ylens_baselines_v1: { x: 1 } }); });
  const before = await sw.evaluate(async () => Object.keys(await chrome.storage.local.get(null)));
  await ep.click('#wipeDataBtn'); await sleep(1500);
  const after = await sw.evaluate(async () => Object.keys(await chrome.storage.local.get(null)));
  const guidedAfter = await sw.evaluate(async () => (await chrome.storage.local.get(['a11ylens_guided_v1'])).a11ylens_guided_v1);
  R.wipe = { before, after, guidedAfter };
  // the panel re-creates an empty guided-test record when it reloads
  ok('delete-saved-data', ['a11ylens_journey_v1', 'a11ylens_baselines_v1', 'a11ylens_audit_cache', 'a11ylens_last_count'].every(k => !after.includes(k)) && after.includes('a11ylens_settings_v1'), R.wipe);

  R.errors = perr; R.siteErrors = siteErr; R.fakeNvda = nvdaOut.join('').trim().split('\n').slice(0, 3);
  ok('no-panel-errors', perr.filter(e => !/Native host has exited|Specified native messaging host not found/.test(e)).length === 0, perr);
  R.summary = Object.entries(R.checks).map(([k, v]) => `${v.pass ? 'PASS' : 'FAIL'} ${k}`);
  fs.writeFileSync(out, JSON.stringify(R, null, 2));
  console.log(R.summary.join('\n'));
  await ctx.close();
})().catch(e => { console.error(e); process.exit(1); });
