// Usage: node lens-harness.js <extDir> <outDir> <label>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [ext, out, label] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', acceptDownloads: true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 1280, height: 900 } });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.goto('http://localhost:8765/'); await site.waitForTimeout(800);
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 420, height: 1000 });
  await panel.addInitScript(() => {
    const q = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = (info, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('http://localhost:8765'))); if (cb) { p.then(cb); return; } return p; };
  });
  const errors = []; panel.on('pageerror', e => errors.push('panel: ' + e.message)); site.on('pageerror', e => errors.push('site: ' + e.message));
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.waitForTimeout(800);
  const R = {}; const txt = s => panel.locator(s).first().innerText().catch(() => null);
  const count = s => panel.locator(s).count();
  const shot = async n => panel.screenshot({ path: path.join(out, `${label}-${n}.png`), fullPage: false });
  await shot('01-empty');
  await panel.click('#scanBtn'); await panel.waitForTimeout(2500);
  R.summary = await txt('#summaryBar');
  R.kpi = { health: await txt('#kpiHealth'), critSer: await txt('#kpiCritSer'), modMin: await txt('#kpiModMin'), sr: await txt('#kpiSr'), cats: await txt('#kpiCats') };
  R.cards = await count('#issueList .card'); R.groups = await count('#issueList .cat-group'); R.chips = await count('#categoryChipsBar .cat-chip');
  R.exportEnabled = await panel.evaluate(() => ['exportExcelBtn','exportCsvBtn','exportHtmlBtn'].map(i => !document.getElementById(i).disabled));
  await shot('02-audit');
  R.groupBy = {};
  for (const v of ['category','severity','wcag','pour','uiRegion','verdict','flat']) { await panel.selectOption('#groupBySel', v); await panel.waitForTimeout(250); R.groupBy[v] = [await count('#issueList .cat-group'), await count('#issueList .card')]; }
  await panel.selectOption('#groupBySel', 'category'); await panel.waitForTimeout(250);
  R.sevFilter = {};
  for (const v of ['VALID_ONLY','SR_ONLY','critical','serious','moderate','minor','ALL']) { await panel.selectOption('#sevFilter', v); await panel.waitForTimeout(250); R.sevFilter[v] = await count('#issueList .card'); }
  await panel.fill('#searchInput', 'contrast'); await panel.waitForTimeout(400); R.searchContrast = await count('#issueList .card'); await panel.fill('#searchInput', ''); await panel.waitForTimeout(400);
  if (R.chips > 1) { await panel.locator('#categoryChipsBar .cat-chip').nth(1).click(); await panel.waitForTimeout(250); R.chip1 = await count('#issueList .card'); await panel.locator('#categoryChipsBar .cat-chip').first().click(); await panel.waitForTimeout(250); }
  await panel.click('#toggleGroupsBtn'); await panel.waitForTimeout(200); R.groupsCollapsed = await count('#issueList .cat-group.group-collapsed'); await panel.click('#toggleGroupsBtn'); await panel.waitForTimeout(200);
  await panel.click('#toggleCardsBtn'); await panel.waitForTimeout(200); R.cardsCollapsedAfterToggle = await count('#issueList .card.is-collapsed'); await panel.click('#toggleCardsBtn'); await panel.waitForTimeout(200);
  // card actions
  const firstCard = panel.locator('#issueList .card').first();
  R.cardButtons = await firstCard.locator('button').evaluateAll(bs => bs.map(b => b.className.split(' ').find(c => /btn$|toggle/.test(c)) || b.textContent.trim()));
  await firstCard.locator('.hl-btn').click().catch(e => R.hlErr = e.message); await site.waitForTimeout(400);
  R.siteOverlayAfterHighlight = await site.evaluate(() => document.querySelectorAll('div').length);
  // exports
  R.downloads = {};
  for (const b of ['exportExcelBtn','exportCsvBtn','exportHtmlBtn']) {
    const dl = panel.waitForEvent('download', { timeout: 8000 }).catch(() => null); await panel.click('#' + b); const d = await dl;
    if (d) { const f = path.join(out, `${label}-${d.suggestedFilename()}`); await d.saveAs(f); R.downloads[b] = { name: d.suggestedFilename(), bytes: fs.statSync(f).size }; } else R.downloads[b] = null;
  }
  // tabs
  for (const t of ['clusters','srlog','traverse','headings','assessment']) {
    await panel.click(`.tab[data-tab="${t}"]`); await panel.waitForTimeout(300);
    R['tab_' + t] = await panel.evaluate(t => { const v = document.getElementById('view-' + t); return { visible: !v.hidden, items: v.querySelectorAll('.card, li').length, chars: v.innerText.length }; }, t);
    await shot('03-tab-' + t);
  }
  await panel.click('.tab[data-tab="srlog"]'); await panel.click('#fullPageSrBtn'); await panel.waitForTimeout(1500); R.srLogAfterFull = await count('#srLogList .card, #srLogList li');
  await panel.click('#navFlowBtn'); await panel.waitForTimeout(800); R.traverseAfterNav = await count('#traverseList li'); R.stopStatus = await txt('#stopStatus');
  await panel.click('.tab[data-tab="traverse"]'); await panel.click('#nextStopBtn'); await panel.waitForTimeout(300); R.stopAfterNext = await txt('#stopStatus');
  await panel.click('#headingsBtn'); await panel.waitForTimeout(800); R.headingsAfterBtn = await count('#headingList li');
  await panel.click('#grayBtn'); await panel.waitForTimeout(400); R.grayOn = await site.evaluate(() => getComputedStyle(document.documentElement).filter + '|' + getComputedStyle(document.body).filter);
  await panel.click('#grayBtn'); await panel.click('#spacingBtn'); await panel.waitForTimeout(400); R.spacingOn = await site.evaluate(() => getComputedStyle(document.querySelector('p')).letterSpacing);
  await panel.click('#spacingBtn');
  await panel.click('.tab[data-tab="assessment"]'); const cb = panel.locator('#assessmentList input[type=checkbox]').first(); if (await cb.count()) { await cb.check(); R.checklistSaved = await panel.evaluate(() => new Promise(r => chrome.storage.local.get(null, s => r(Object.keys(s))))); }
  await panel.click('#toggleDeckBtn'); await panel.waitForTimeout(200); R.deckCollapsed = await panel.evaluate(() => document.getElementById('controlDeck').className); await panel.click('#toggleDeckBtn');
  // click to inspect on site
  await panel.click('.tab[data-tab="issues"]');
  await site.bringToFront(); await site.click('.card', { modifiers: [] }).catch(e => R.inspErr = e.message); await site.waitForTimeout(1200);
  R.inspectPanel = await panel.evaluate(() => { const p = document.getElementById('liveInspectPanel'); return { hidden: p.hidden, cls: p.className, text: p.innerText.slice(0, 80) }; });
  await site.screenshot({ path: path.join(out, `${label}-04-site-inspect.png`) });
  await panel.bringToFront(); await shot('05-after-inspect');
  R.errors = errors;
  fs.writeFileSync(path.join(out, `${label}-results.json`), JSON.stringify(R, null, 1));
  console.log(JSON.stringify(R, null, 1));
  await ctx.close();
})().catch(e => { console.error('ERR', e.stack); process.exit(1); });
