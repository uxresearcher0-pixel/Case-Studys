// Captures the v15.3 panel features on the live pu.edu.bd site for the case study.
// Redaction stays at the default (standard). Carousels run for 9 s first so the
// 2.2.2 check can see them move, then are paused. Uses the test copy of the
// extension (debugger permission required instead of optional, so no prompt).
// node pu-v153-shots.js <test extension copy> <out dir> <cdn mirror root> [light|dark]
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

  await site.goto('https://pu.edu.bd/', { waitUntil: 'load', timeout: 90000 });
  await site.waitForTimeout(9000); // let carousels advance on their own so the 2.2.2 check can see them move
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 400, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('https://pu.edu.bd'))); if (cb) { p.then(cb); return; } return p; }; });
  const perr = []; panel.on('pageerror', e => perr.push(e.message));
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.waitForTimeout(1200);
  if (await panel.isChecked('#inspectEnableChk').catch(() => false)) await panel.click('#inspectEnableChk');
  const R = { scheme, errors: perr };
  // 1. privacy group: default level, per-site select, automatic scanning switched on for this site
  await panel.click('label:has(#autoScanChk)'); await panel.waitForTimeout(800);
  R.privacy = await panel.evaluate(() => ({ level: document.getElementById('redactLevelSel').value, site: document.getElementById('siteRedactSel').value, origin: document.getElementById('siteOriginLabel').textContent, note: document.getElementById('redactNote').textContent, auto: document.getElementById('autoScanNote').textContent }));
  await site.bringToFront(); await site.waitForTimeout(7000); await panel.bringToFront();
  R.badge = await sw.evaluate(async () => { const [t] = (await chrome.tabs.query({})).filter(x => x.url && x.url.startsWith('https://pu.edu.bd')); return { text: await chrome.action.getBadgeText({ tabId: t.id }), title: await chrome.action.getTitle({ tabId: t.id }) }; });
  await panel.locator('.privacy-bar').evaluate(el => el.scrollIntoView({ block: 'start' })); await panel.evaluate(() => window.scrollBy(0, -320));
  await panel.screenshot({ path: `${out}/v153-${scheme}-privacy.png` });
  await panel.click('label:has(#autoScanChk)'); await panel.waitForTimeout(400);
  await panel.evaluate(() => window.scrollTo(0, 0));
  // pause carousels so the audit and checks see the same slides
  await site.evaluate(() => { document.querySelectorAll('.swiper').forEach(s => { if (s.swiper) { s.swiper.autoplay && s.swiper.autoplay.stop(); s.swiper.slideTo(0, 0); } }); document.querySelectorAll('.carousel').forEach(c => { try { const inst = window.bootstrap && bootstrap.Carousel.getOrCreateInstance(c); inst && inst.pause(); inst && (inst._config.interval = false); } catch (e) {} c.removeAttribute('data-bs-ride'); }); });
  await site.waitForTimeout(1000);
  await panel.click('#scanBtn'); await panel.waitForFunction(() => /Audited|Restored/.test(document.getElementById('summaryBar').textContent) && lastAudit, null, { timeout: 120000 }); await panel.waitForTimeout(1500);
  R.total = await panel.evaluate(() => lastAudit.issues.length);
  // 2. new checks: carousels seen moving (2.2.2)
  await panel.click('#toggleDeckBtn'); await panel.waitForTimeout(300);
  await panel.fill('#searchInput', '2.2.2'); await panel.waitForTimeout(500);
  R.checks = await panel.$$eval('#issueList .card .title', e => e.map(x => x.textContent.trim().slice(0, 110)));
  await panel.evaluate(() => window.scrollTo(0, 0));
  await panel.screenshot({ path: `${out}/v153-${scheme}-checks.png` });
  await panel.fill('#searchInput', ''); await panel.waitForTimeout(300);
  // 3. accessibility tree check
  await panel.click('#tab-srlog'); await panel.waitForTimeout(300);
  await panel.click('#axVerifyBtn');
  await panel.waitForFunction(() => window.A11yVerify && window.A11yVerify.axResult, null, { timeout: 120000 }); await panel.waitForTimeout(600);
  R.ax = await panel.evaluate(() => { const r = window.A11yVerify.axResult; return { badge: document.getElementById('axVerifyBadge').textContent, checked: r.checked, counts: r.counts, confirmed: r.confirmed, contradicted: r.contradicted }; });
  await panel.evaluate(() => window.scrollTo(0, 0));
  await panel.screenshot({ path: `${out}/v153-${scheme}-axtree.png` });
  // 4. a missing-name finding confirmed by the tree, with Copy ticket
  await panel.click('#tab-issues'); await panel.waitForTimeout(400);
  const ok = panel.locator('#issueList .card:has(.ax-pill.ax-ok)').first();
  R.ticket = null;
  if (await ok.count()) {
    R.ticket = await ok.evaluate(c => ({ pill: c.querySelector('.ax-pill').textContent, title: c.querySelector('.title').textContent.trim().slice(0, 100) }));
    const sel = await ok.evaluate(c => c.querySelector('.sel').textContent.trim());
    await panel.fill('#searchInput', sel); await panel.waitForTimeout(500);
    await panel.evaluate(() => { document.getElementById('agentPanel').open = true; document.querySelectorAll('*').forEach(el => { if (el.scrollTop) el.scrollTop = 0; }); window.scrollTo(0, 0); });
    await panel.waitForTimeout(300);
    R.ticketText = await panel.evaluate(([i]) => A11yTickets.ticket(lastAudit.issues.find(x => /Confirmed/.test(x.axVerdict || '')), lastAudit).slice(0, 600), [0]);
  }
  await panel.screenshot({ path: `${out}/v153-${scheme}-ticket.png` });
  R.cleanup = await site.evaluate(() => document.querySelectorAll('[data-a11ylens-v]').length);
  console.log(JSON.stringify(R, null, 1));
  await ctx.close();
})().catch(e => { console.error(e); process.exit(1); });
