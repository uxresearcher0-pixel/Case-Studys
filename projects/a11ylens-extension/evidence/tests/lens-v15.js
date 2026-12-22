const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [ext, out, label] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', acceptDownloads: true, permissions: ['clipboard-read','clipboard-write'],
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 1280, height: 900 } });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.goto('http://localhost:8765/'); await site.waitForTimeout(600);
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 420, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('http://localhost:8765'))); if (cb) { p.then(cb); return; } return p; }; });
  const errors = []; panel.on('pageerror', e => errors.push('panel: ' + e.message)); site.on('pageerror', e => errors.push('site: ' + e.message)); sw.on('console', m => { if (m.type()==='error') errors.push('sw: '+m.text()); });
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.click('#scanBtn'); await panel.waitForTimeout(2500);
  const R = {};
  // inspect an element with an issue, then a passing one
  await site.bringToFront(); await site.click('.card'); await site.waitForTimeout(2500);
  R.pageCard = await site.evaluate(() => { const h=[...document.querySelectorAll('*')].find(e=>e.shadowRoot && e.shadowRoot.innerHTML.includes('Copy for Doc')); return h ? [...h.shadowRoot.querySelectorAll('button')].map(b=>b.textContent.trim()) : null; });
  await site.screenshot({ path: path.join(out, label + '-site-issue.png') });
  await panel.bringToFront();
  R.panelLive = await panel.evaluate(() => { const p=document.getElementById('liveInspectPanel'); return { cls: p.className, buttons: [...p.querySelectorAll('button')].map(b=>b.textContent.trim()), shotPath: (p.innerText.match(/Downloads\/[^\s]+/)||[null])[0] }; });
  const copyBtn = panel.locator('#liveInspectPanel button', { hasText: 'Copy for Doc' });
  if (await copyBtn.count()) { await copyBtn.click(); await panel.waitForTimeout(800); R.summaryAfterCopy = await panel.locator('#summaryBar').innerText(); R.clip = (await panel.evaluate(() => navigator.clipboard.readText().catch(e=>'ERR '+e.message))).slice(0, 300); }
  const pngBtn = panel.locator('#liveInspectPanel button', { hasText: 'PNG' });
  if (await pngBtn.count()) { const dl = ctx.waitForEvent('page', { timeout: 100 }).catch(()=>null); await pngBtn.click(); await panel.waitForTimeout(1500); R.summaryAfterPng = await panel.locator('#summaryBar').innerText(); }
  await panel.screenshot({ path: path.join(out, label + '-panel-live.png') });
  // export after inspection
  const d = panel.waitForEvent('download', { timeout: 8000 }).catch(() => null); await panel.click('#exportCsvBtn'); const f = await d;
  if (f) { const p = path.join(out, label + '-after-inspect.csv'); await f.saveAs(p); const c = fs.readFileSync(p, 'utf8'); R.csvHasShotPath = /A11yLens_Shots/.test(c); R.csvBytes = c.length; }
  // passing element
  await site.bringToFront(); await site.click('h1'); await site.waitForTimeout(2000);
  await panel.bringToFront(); R.passPanel = await panel.evaluate(() => { const p=document.getElementById('liveInspectPanel'); return { cls: p.className, text: p.innerText.slice(0,60) }; });
  await site.screenshot({ path: path.join(out, label + '-site-pass.png') });
  R.errors = errors; console.log(JSON.stringify(R, null, 1)); await ctx.close();
})().catch(e => { console.error('ERR', e.stack); process.exit(1); });
