// Captures the v15.2 panel features on the live pu.edu.bd site.
// Carousels are paused so repeated scans see the same slides. Redaction is switched on.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [ext, out, cdnRoot, scheme = 'light'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const NM = path.join(cdnRoot, 'node_modules');
  const map = [[/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.2\/(.*)$/, m => path.join(NM, 'bootstrap', m[1])], [/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/6\.5\.0\/(.*)$/, m => path.join(NM, '@fortawesome/fontawesome-free', m[1])], [/cdnjs\.cloudflare\.com\/ajax\/libs\/Swiper\/11\.0\.5\/(.*)$/, m => path.join(NM, 'swiper', m[1])]];
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', viewport: { width: 1280, height: 800 }, colorScheme: scheme, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  await ctx.route('**/*', async route => { const u = route.request().url(); for (const [re, f] of map) { const m = u.match(re); if (m) { const p = f(m).split('?')[0]; if (fs.existsSync(p)) { const ct = p.endsWith('.css') ? 'text/css' : p.endsWith('.js') ? 'application/javascript' : p.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream'; return route.fulfill({ path: p, contentType: ct }); } } } return route.continue(); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage();
  const settle = async () => {
    await site.waitForTimeout(3000);
    await site.evaluate(() => { document.querySelectorAll('.swiper').forEach(s => { if (s.swiper) { s.swiper.autoplay && s.swiper.autoplay.stop(); s.swiper.slideTo(0, 0); } }); document.querySelectorAll('.carousel').forEach(c => { try { const inst = window.bootstrap && bootstrap.Carousel.getOrCreateInstance(c); inst && inst.pause(); inst && (inst._config.interval = false); } catch (e) {} c.removeAttribute('data-bs-ride'); }); });
    await site.waitForTimeout(800);
  };
  await site.goto('https://pu.edu.bd/', { waitUntil: 'load', timeout: 90000 }); await settle();
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 400, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('https://pu.edu.bd'))); if (cb) { p.then(cb); return; } return p; }; });
  const perr = []; panel.on('pageerror', e => perr.push(e.message));
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.waitForTimeout(1200);
  if (await panel.isChecked('#inspectEnableChk').catch(() => false)) await panel.click('#inspectEnableChk');
  await panel.click('label:has(#redactChk)'); await panel.waitForTimeout(300);
  const scan = async () => { await panel.click('#scanBtn'); await panel.waitForFunction(() => /Audited/.test(document.getElementById('summaryBar').textContent), null, { timeout: 120000 }); await panel.waitForTimeout(1200); };
  const R = { scheme, errors: perr };
  const NEW = ['table-sort-state', 'table-sort-keyboard', 'table-row-clickable', 'table-row-control-context', 'datepicker-trigger', 'datepicker-format-hint', 'custom-dropdown-state', 'tabs-pattern', 'tooltip-hover-only', 'hover-content-no-focus', 'tooltip-not-linked', 'label-in-name'];
  await scan();
  R.home = await panel.evaluate((NEW) => ({ total: lastAudit.issues.length, url: lastAudit.url, newRules: lastAudit.issues.filter(i => NEW.includes(i.ruleId)).map(i => `${i.ruleId} | ${i.wcag} | ${i.verdict} | ${i.summary.slice(0, 90)}`) }), NEW);
  // 1. new checks: filter to the most common new WCAG criterion found
  const counts = {}; R.home.newRules.forEach(l => { const w = l.split(' | ')[1]; counts[w] = (counts[w] || 0) + 1; });
  R.filterWcag = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  await panel.click('#toggleDeckBtn'); await panel.waitForTimeout(300);
  await panel.fill('#searchInput', '1.4.13'); await panel.waitForTimeout(500);
  R.filterCards = await panel.locator('#issueList .card').count();
  await panel.screenshot({ path: `${out}/v152-${scheme}-checks.png` });
  await panel.fill('#searchInput', ''); await panel.waitForTimeout(300);
  await panel.click('#toggleDeckBtn'); await panel.waitForTimeout(300);
  // 2. axe-core cross-check
  await panel.evaluate(() => window.scrollTo(0, 0));
  await panel.click('#axePanel > summary'); await panel.click('#axeRunBtn');
  await panel.waitForFunction(() => /agree/.test(document.getElementById('axeBadge').textContent), null, { timeout: 120000 }); await panel.waitForTimeout(500);
  R.axe = { badge: await panel.textContent('#axeBadge'), counts: await panel.$$eval('#axeResult .retest-count', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim())), note: (await panel.textContent('#axeResult .retest-note')).trim(), axeOnly: await panel.$$eval('#axeResult li', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim().slice(0, 120))) };
  await panel.locator('#axeResult details').evaluate(d => d.open = true).catch(() => {});
  await panel.locator('#axePanel').evaluate(el => el.scrollIntoView({ block: 'start' })); await panel.evaluate(() => window.scrollBy(0, -200));
  await panel.screenshot({ path: `${out}/v152-${scheme}-crosscheck.png` });
  await panel.click('#axePanel > summary');
  // 3. journey: home + a second page from the main navigation
  await panel.click('#journeyPanel > summary'); await panel.click('#journeyClearBtn').catch(() => {});
  panel.once('dialog', d => d.accept());
  await panel.click('#journeyAddBtn'); await panel.waitForTimeout(500);
  const second = await site.evaluate(() => { const a = [...document.querySelectorAll('nav a[href], header a[href]')].map(a => a.href).find(h => /^https:\/\/pu\.edu\.bd\/.+/.test(h) && !/#|\.pdf$|login|admission\/apply/i.test(h)); return a || null; });
  R.secondPage = second;
  await site.goto(second, { waitUntil: 'load', timeout: 90000 }); await settle();
  await scan();
  R.secondTotal = await panel.evaluate(() => lastAudit.issues.length);
  await panel.click('#journeyAddBtn'); await panel.waitForTimeout(500);
  const [dl] = await Promise.all([panel.waitForEvent('download'), panel.click('#journeyCsvBtn')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  R.journey = { badge: await panel.textContent('#journeyBadge'), stats: csv.split('\n')[2].trim(), repeated: csv.split('\n').filter(l => /^"?2"?,"1\./.test(l)).map(l => { const c = l.split('","'); return `${c[6]} | ${c[7]} | ${(c[9] || '').slice(0, 60)}`; }), redactedUrlSample: await panel.evaluate(() => lastAudit.url) };
  await panel.locator('#journeyPanel').evaluate(el => el.scrollIntoView({ block: 'start' })); await panel.evaluate(() => window.scrollBy(0, -340));
  await panel.screenshot({ path: `${out}/v152-${scheme}-journey.png` });
  await panel.click('#journeyPanel > summary');
  // 4. focus path on the home page, then the contrast checker opened from a finding
  await site.goto('https://pu.edu.bd/', { waitUntil: 'load', timeout: 90000 }); await settle();
  await scan();
  await panel.click('#toggleDeckBtn'); await panel.waitForTimeout(300);
  await panel.click('.tab[data-tab="traverse"]'); await panel.waitForTimeout(300);
  await panel.click('#traceStartBtn'); await panel.waitForTimeout(300);
  await site.bringToFront(); await site.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
  await site.mouse.click(4, 4);
  for (let k = 0; k < 24; k++) { await site.keyboard.press('Tab'); await site.waitForTimeout(150); }
  await panel.bringToFront(); await panel.waitForTimeout(1300);
  await panel.click('#traceStopBtn'); await panel.waitForTimeout(400);
  R.trace = { summary: await panel.textContent('#traceSummary'), flagged: await panel.$$eval('.trace-item.is-flagged', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim().slice(0, 120))) };
  const firstFlag = panel.locator('.trace-item.is-flagged').first();
  if (await firstFlag.count()) await firstFlag.evaluate(el => { const l = el.closest('.trace-list'); l.scrollTop = Math.max(0, el.offsetTop - l.offsetTop - 60); });
  await panel.evaluate(() => window.scrollTo(0, 0));
  await panel.screenshot({ path: `${out}/v152-${scheme}-trace.png` });
  await panel.click('.tab[data-tab="issues"]'); await panel.waitForTimeout(300);
  await panel.fill('#searchInput', '1.4.3'); await panel.waitForTimeout(500);
  const ccBtn = panel.locator('.cc-open').first();
  R.contrastSource = null;
  if (await ccBtn.count()) {
    R.contrastSource = await ccBtn.evaluate(b => ({ fg: b.dataset.fg, bg: b.dataset.bg }));
    R.contrastSource.issue = await panel.evaluate(c => { const i = lastAudit.issues.find(x => x.colorMeta && x.colorMeta.fgHex === c.fg && x.colorMeta.bgHex === c.bg); return i ? `${i.summary} | ${i.selector}` : null; }, R.contrastSource);
    await ccBtn.click(); await panel.waitForTimeout(400);
  }
  R.contrast = { ratio: await panel.textContent('#ccRatio'), fix: await panel.textContent('#ccFix'), results: await panel.$$eval('.cc-res', e => e.map(x => x.textContent.trim())) };
  await panel.evaluate(() => window.scrollTo(0, 0));
  await panel.screenshot({ path: `${out}/v152-${scheme}-contrast.png` });
  console.log(JSON.stringify(R, null, 1));
  await ctx.close();
})().catch(e => { console.error(e); process.exit(1); });
