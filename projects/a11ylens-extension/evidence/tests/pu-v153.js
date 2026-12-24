// A11yLens v15.3 on the live pu.edu.bd home page: new widget and WCAG rules,
// target size on carousel dots, the axe-core cross-check and the accessibility
// tree check. Carousels are left running for 6 s first so the 2.2.2 check can
// see them move, then paused so the rest is repeatable. Redaction stays at the
// default (standard). Uses the test copy of the extension (debugger permission
// required instead of optional, so no prompt).
// node pu-v153.js <test extension copy> <out dir> <cdn mirror root>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [ext, out, cdnRoot] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const NM = path.join(cdnRoot, 'node_modules');
  const map = [[/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.2\/(.*)$/, m => path.join(NM, 'bootstrap', m[1])], [/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/6\.5\.0\/(.*)$/, m => path.join(NM, '@fortawesome/fontawesome-free', m[1])], [/cdnjs\.cloudflare\.com\/ajax\/libs\/Swiper\/11\.0\.5\/(.*)$/, m => path.join(NM, 'swiper', m[1])]];
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', viewport: { width: 1280, height: 800 }, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  await ctx.route('**/*', async route => { const u = route.request().url(); for (const [re, f] of map) { const m = u.match(re); if (m) { const p = f(m).split('?')[0]; if (fs.existsSync(p)) { const ct = p.endsWith('.css') ? 'text/css' : p.endsWith('.js') ? 'application/javascript' : p.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream'; return route.fulfill({ path: p, contentType: ct }); } } } return route.continue(); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage();
  await site.goto('https://pu.edu.bd/', { waitUntil: 'load', timeout: 90000 });
  await site.waitForTimeout(9000); // let carousels advance on their own
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 400, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('https://pu.edu.bd'))); if (cb) { p.then(cb); return; } return p; }; });
  const perr = []; panel.on('pageerror', e => perr.push(e.message));
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.waitForTimeout(1200);
  if (await panel.isChecked('#inspectEnableChk').catch(() => false)) await panel.click('#inspectEnableChk');
  // pause carousels so the audit and checks see the same slides
  await site.evaluate(() => { document.querySelectorAll('.swiper').forEach(s => { if (s.swiper) { s.swiper.autoplay && s.swiper.autoplay.stop(); s.swiper.slideTo(0, 0); } }); document.querySelectorAll('.carousel').forEach(c => { try { const inst = window.bootstrap && bootstrap.Carousel.getOrCreateInstance(c); inst && inst.pause(); inst && (inst._config.interval = false); } catch (e) {} c.removeAttribute('data-bs-ride'); }); });
  await site.waitForTimeout(1000);
  await panel.click('#scanBtn'); await panel.waitForFunction(() => /Audited|Restored/.test(document.getElementById('summaryBar').textContent) && lastAudit, null, { timeout: 120000 }); await panel.waitForTimeout(1500);
  const V153 = ['aria-combobox-pattern', 'aria-listbox-pattern', 'aria-required-parent', 'aria-required-children', 'disclosure-pattern', 'aria-range-pattern', 'aria-tree-pattern', 'auto-moving-content', 'status-message-live', 'meta-refresh', 'meta-viewport-zoom', 'media-autoplay-audio', 'video-captions', 'error-not-associated', 'error-state-not-exposed', 'change-of-context-on-input', 'auth-paste-blocked', 'focus-obscured-sticky', 'sensory-instructions', 'pointer-down-action', 'orientation-lock'];
  const R = { errors: perr };
  R.home = await panel.evaluate((V) => ({
    total: lastAudit.issues.length, redactLevel: lastAudit.redactLevel, url: lastAudit.url,
    v153: lastAudit.issues.filter(i => V.includes(i.ruleId)).map(i => `${i.ruleId} | ${i.wcag} | ${i.severity} | ${i.verdict} | ${i.summary.slice(0, 100)}`),
    targetSize: lastAudit.issues.filter(i => i.ruleId === 'target-size-min').map(i => `${i.selector} | ${i.summary}`),
    extra: (({ widgetPatternIssues, moreCriteriaIssues, carouselsSeenMoving }) => ({ widgetPatternIssues, moreCriteriaIssues, carouselsSeenMoving }))(lastAudit.analytics.extraChecks),
    wcagSet: [...new Set(lastAudit.issues.map(i => i.wcag))].sort()
  }), V153);
  // axe-core cross-check
  await panel.click('#axePanel > summary'); await panel.click('#axeRunBtn');
  await panel.waitForFunction(() => /both/i.test(document.getElementById('axeResult').textContent), null, { timeout: 90000 }); await panel.waitForTimeout(600);
  R.crossCheck = await panel.evaluate(() => document.getElementById('axeBadge').textContent + ' | ' + document.getElementById('axeResult').innerText.slice(0, 600));
  // accessibility tree check
  await panel.click('#tab-srlog'); await panel.waitForTimeout(300);
  await panel.click('#axVerifyBtn');
  await panel.waitForFunction(() => window.A11yVerify && window.A11yVerify.axResult, null, { timeout: 120000 }); await panel.waitForTimeout(600);
  R.ax = await panel.evaluate(() => { const r = window.A11yVerify.axResult; return { checked: r.checked, counts: r.counts, confirmed: r.confirmed, contradicted: r.contradicted, ms: r.ms,
    contradictions: lastAudit.issues.filter(i => /Contradicted|Hidden/.test(i.axVerdict || '')).map(i => `${i.ruleId} | ${i.axVerdict} | ${i.summary.slice(0, 70)} | ${(i.axNote || '').slice(0, 90)}`),
    diffs: r.results.filter(x => !/Match/.test(x.status)).slice(0, 25).map(x => `${x.selector} | ${x.status} | ${x.detail.slice(0, 120)}`) }; });
  await panel.evaluate(() => document.getElementById('nvdaPanel').open = false);
  await panel.locator('#axVerifyPanel').screenshot({ path: path.join(out, 'pu-v153-axtree.png') });
  R.cleanup = await site.evaluate(() => document.querySelectorAll('[data-a11ylens-v]').length);
  fs.writeFileSync(path.join(out, 'pu-v153.json'), JSON.stringify(R, null, 2));
  console.log(JSON.stringify({ total: R.home.total, v153: R.home.v153.length, targetSize: R.home.targetSize.length, extra: R.home.extra, ax: { checked: R.ax.checked, counts: R.ax.counts, confirmed: R.ax.confirmed, contradicted: R.ax.contradicted }, errors: perr.length }));
  await ctx.close();
})().catch(e => { console.error(e); process.exit(1); });
