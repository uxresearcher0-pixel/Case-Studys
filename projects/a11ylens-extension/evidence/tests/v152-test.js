// A11yLens v15.2 checks: new engine rules, redaction, journey export, axe-core cross-check,
// contrast checker, focus trace, badge, and an axe-core scan of the panel itself.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [ext, pageUrl, pageUrl2, out, shotDir] = process.argv.slice(2);
  const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', acceptDownloads: true, viewport: { width: 420, height: 900 }, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.setViewportSize({ width: 1280, height: 900 });
  const siteErr = []; site.on('pageerror', e => siteErr.push(e.message));
  await site.goto(pageUrl);
  const ep = await ctx.newPage();
  await ep.addInitScript((u) => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = async () => { const all = await q({}); return all.filter(t => t.url && t.url.startsWith(u)); }; }, 'http://127.0.0.1:8765/');
  const perr = []; ep.on('pageerror', e => perr.push(e.message)); ep.on('console', m => { if (m.type() === 'error') perr.push('console: ' + m.text()); });
  await ep.goto(`chrome-extension://${id}/sidepanel.html`); await ep.waitForTimeout(900);
  const R = { errors: perr, siteErrors: siteErr };
  if (await ep.isChecked('#inspectEnableChk').catch(() => false)) await ep.click('#inspectEnableChk');
  R.name = await ep.evaluate(() => ({ manifestName: chrome.runtime.getManifest().name, headerVersionBadge: !!document.querySelector('.badge-version'), title: document.title }));
  R.srLabel = (await ep.textContent('label:has(#srEnableChk)')).trim();

  // 1. Scan with redaction off
  await ep.click('#scanBtn'); await ep.waitForTimeout(1800);
  const v152Rules = ['table-sort-state', 'table-sort-keyboard', 'table-row-clickable', 'table-row-control-context', 'datepicker-trigger', 'datepicker-format-hint', 'custom-dropdown-state', 'tabs-pattern', 'tooltip-hover-only', 'hover-content-no-focus', 'tooltip-not-linked', 'label-in-name'];
  R.newFindings = await ep.evaluate((rules) => lastAudit.issues.filter(i => rules.includes(i.ruleId)).map(i => `${i.ruleId} | ${i.wcag} | ${i.verdict} | ${i.summary}`), v152Rules);
  R.extraChecks = await ep.evaluate(() => { const e = lastAudit.analytics.extraChecks; return { componentIssues: e.componentIssues, tooltipIssues: e.tooltipIssues, labelInNameIssues: e.labelInNameIssues }; });
  R.totalOff = await ep.evaluate(() => lastAudit.issues.length);
  R.sampleOff = await ep.evaluate(() => { const i = lastAudit.issues.find(x => /pname|Jane Doe/.test(x.snippet || '') || /rec-5551234/.test(x.selector || '')); return i ? { selector: i.selector, snippet: (i.snippet || '').slice(0, 120), url: lastAudit.url } : null; });
  R.badge = await sw.evaluate(async () => { const [t] = (await chrome.tabs.query({})).filter(x => x.url && x.url.startsWith('http://127.0.0.1:8765')); return await chrome.action.getBadgeText({ tabId: t.id }); });

  // 2. Redaction on, rescan
  await ep.click('label:has(#redactChk)'); await ep.waitForTimeout(400);
  R.redactBadgeVisible = await ep.isVisible('#redactBadge');
  await site.evaluate(() => history.replaceState(null, '', location.pathname + '?patient=9876543&email=jane@example.com#/records/5551234'));
  await ep.click('#scanBtn'); await ep.waitForTimeout(1800);
  R.redactLeaks = await ep.evaluate(() => { const s = JSON.stringify(lastAudit); const m = s.match(/.{50}(9876543|5551234|jane@example).{30}/g); return m ? m.slice(0, 4) : []; });
  R.dateTrigger = await ep.evaluate(() => lastAudit.issues.filter(i => i.ruleId === 'datepicker-trigger').map(i => i.summary));
  R.redacted = await ep.evaluate(() => {
    const all = JSON.stringify(lastAudit);
    return {
      url: lastAudit.url, route: lastAudit.routePath,
      leaksName: /Jane Doe 9876543/.test(all), leaksEmail: /jane@example\.com/.test(all), leaksLongNumber: /9876543|5551234/.test(all),
      flagged: lastAudit.issues.every(i => i.redacted === true),
      sample: (lastAudit.issues.find(i => /rec-/.test(i.selector || '')) || {}).selector || null
    };
  });
  // screenshot blur class is applied only while capturing
  R.blurCss = await site.evaluate(() => [...document.querySelectorAll('style')].some(s => /__a11ylens_redact_shot__/.test(s.textContent)));

  // 3. Journey: add page 1, open page 2, scan, add, export
  await ep.click('#journeyPanel > summary'); await ep.click('#journeyAddBtn'); await ep.waitForTimeout(400);
  await site.goto(pageUrl2); await site.waitForTimeout(400);
  await ep.click('#scanBtn'); await ep.waitForTimeout(1800);
  await ep.click('#journeyAddBtn'); await ep.waitForTimeout(400);
  R.journeyBadge = await ep.textContent('#journeyBadge');
  const dl = async (sel) => { const [d] = await Promise.all([ep.waitForEvent('download'), ep.click(sel)]); const p = `${shotDir}/${d.suggestedFilename()}`; await d.saveAs(p); return p; };
  const csvPath = await dl('#journeyCsvBtn'); const htmlPath = await dl('#journeyHtmlBtn'); await dl('#journeyXlsBtn');
  const csv = fs.readFileSync(csvPath, 'utf8');
  R.journeyCsvHead = csv.split('\n').slice(0, 3).join(' / ');
  R.journeyRepeated = csv.split('\n').filter(l => /^"?2"?,/.test(l) && /;/.test(l)).map(l => l.slice(0, 120));
  R.journeyHtmlHasPages = /Issues across the journey/.test(fs.readFileSync(htmlPath, 'utf8'));
  await ep.screenshot({ path: `${shotDir}/v152-journey.png` });

  // 4. axe-core cross-check on page 2
  await ep.click('#axePanel > summary'); await ep.click('#axeRunBtn'); await ep.waitForTimeout(4000);
  R.axeBadge = await ep.textContent('#axeBadge');
  R.axeCounts = await ep.$$eval('#axeResult .retest-count', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  R.crossTagged = await ep.evaluate(() => lastAudit.issues.filter(i => i.crossCheck).length + '/' + lastAudit.issues.length);
  await ep.screenshot({ path: `${shotDir}/v152-crosscheck.png` });
  const jsonPath = await dl('#exportJsonBtn').catch(() => null);
  if (jsonPath) { const j = JSON.parse(fs.readFileSync(jsonPath, 'utf8')); R.jsonKeys = ['redacted', 'crossCheck', 'focusTrace'].map(k => `${k}:${k in j}`); }

  // 5. Contrast tab
  await ep.click('#tab-contrast'); await ep.waitForTimeout(200);
  await ep.fill('#ccFg', '#999999'); await ep.fill('#ccBg', '#FFFFFF');
  R.contrast = { ratio: await ep.textContent('#ccRatio'), results: await ep.$$eval('.cc-res', e => e.map(x => x.textContent.trim())), fix: await ep.textContent('#ccFix') };
  const fixHex = await ep.$eval('#ccFix code', c => c.textContent);
  await ep.fill('#ccFg', fixHex); R.contrastAfterFix = await ep.textContent('#ccRatio');
  await ep.fill('#ccFg', '#zz'); R.contrastInvalid = await ep.getAttribute('#ccFg', 'aria-invalid');
  await ep.fill('#ccFg', '#33373D');
  R.pickHidden = await ep.isHidden('#ccFgPick');
  await ep.screenshot({ path: `${shotDir}/v152-contrast.png` });

  // 6. Focus trace on page 1 (back to fixture, sticky header + off-screen link)
  await site.goto(pageUrl); await site.waitForTimeout(400);
  await ep.click('#tab-traverse'); await ep.waitForTimeout(200);
  await ep.click('#traceStartBtn'); await ep.waitForTimeout(300);
  await site.bringToFront();
  await site.focus('#f1'); for (let k = 0; k < 4; k++) { await site.keyboard.press('Tab'); await site.waitForTimeout(120); }
  await site.waitForTimeout(800);
  await site.evaluate(() => { const b = document.querySelector('#f3'); b.focus(); b.remove(); }); await site.waitForTimeout(300);
  await ep.bringToFront(); await ep.waitForTimeout(1300);
  await ep.click('#traceStopBtn'); await ep.waitForTimeout(300);
  R.trace = { summary: await ep.textContent('#traceSummary'), steps: await ep.$$eval('.trace-item', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim().slice(0, 110))) };
  await ep.screenshot({ path: `${shotDir}/v152-trace.png` });

  // 7. Accessibility of the panel itself (each new view) and sizes
  const axeOn = async (label) => { if (!(await ep.evaluate(() => !!window.axe))) await ep.addScriptTag({ url: `chrome-extension://${id}/vendor/axe.min.js` }); const r = await ep.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(v => `${v.id}:${v.nodes.length}`)); return `${label}: ${r.length ? r.join(', ') : '0 violations'}`; };
  R.axePanel = [];
  R.axePanel.push(await axeOn('traverse + trace'));
  await ep.click('#tab-contrast'); R.axePanel.push(await axeOn('contrast'));
  await ep.click('#tab-inspect').catch(() => {}); await ep.click('#tab-issues').catch(() => {}); R.axePanel.push(await axeOn('issues with journey + cross-check open'));
  R.sizes = await ep.evaluate(() => {
    const bad = [];
    document.querySelectorAll('#redactChk, #journeyPanel button, #journeyPanel summary, #axePanel button, #axePanel summary, #view-contrast button, #view-contrast input, .trace-box button, #tab-contrast').forEach(el => {
      const r = el.getBoundingClientRect(); if (!r.width) return;
      const target = el.matches('input[type=checkbox]') ? el.closest('label').getBoundingClientRect() : r;
      if (target.height < 24 || target.width < 24) bad.push(`${el.id || el.className || el.tagName} ${Math.round(target.width)}x${Math.round(target.height)}`);
    });
    const small = [...document.querySelectorAll('#journeyPanel *, #axePanel *, #view-contrast *, .trace-box *, .privacy-bar *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.tagName + '.' + e.className);
    return { under24: bad, under12px: small };
  });
  fs.writeFileSync(out, JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R, null, 1));
  await ctx.close();
})().catch(e => { console.error(e); process.exit(1); });
