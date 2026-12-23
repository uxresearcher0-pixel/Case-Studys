// Captures the v15.1 panel features on the live pu.edu.bd home page.
// A trial CSS fix (darker form-field borders) is applied in the page between
// the baseline scan and the retest, the way an analyst would try a fix in DevTools.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async () => {
  const [ext, out, cdnRoot, scheme='light'] = process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
  const NM = path.join(cdnRoot,'node_modules');
  const map = [[/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.2\/(.*)$/, m=>path.join(NM,'bootstrap',m[1])],[/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/6\.5\.0\/(.*)$/, m=>path.join(NM,'@fortawesome/fontawesome-free',m[1])],[/cdnjs\.cloudflare\.com\/ajax\/libs\/Swiper\/11\.0\.5\/(.*)$/, m=>path.join(NM,'swiper',m[1])]];
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', viewport:{width:1280,height:800}, colorScheme: scheme, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  await ctx.route('**/*', async route => { const u=route.request().url(); for (const [re,f] of map){ const m=u.match(re); if(m){ const p=f(m).split('?')[0]; if(fs.existsSync(p)){ const ct=p.endsWith('.css')?'text/css':p.endsWith('.js')?'application/javascript':p.endsWith('.woff2')?'font/woff2':'application/octet-stream'; return route.fulfill({path:p, contentType:ct}); } } } return route.continue(); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.goto('https://pu.edu.bd/', {waitUntil:'load', timeout:90000}); await site.waitForTimeout(3000);
  await site.evaluate(()=>{ document.querySelectorAll('.swiper').forEach(s=>{ if(s.swiper){ s.swiper.autoplay&&s.swiper.autoplay.stop(); s.swiper.slideTo(0,0);} }); });
  // also hold the Bootstrap carousels still, so both scans see the same slide
  await site.evaluate(()=>{ document.querySelectorAll('.carousel').forEach(c=>{ try { const inst = window.bootstrap && bootstrap.Carousel.getOrCreateInstance(c); inst && inst.pause(); inst && (inst._config.interval = false); } catch(e){} c.removeAttribute('data-bs-ride'); }); });
  await site.waitForTimeout(800);
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 400, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('https://pu.edu.bd'))); if (cb) { p.then(cb); return; } return p; }; });
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.waitForTimeout(1200);
  if (await panel.isChecked('#inspectEnableChk').catch(()=>false)) await panel.click('#inspectEnableChk');
  const scan = async () => { await panel.click('#scanBtn'); await panel.waitForFunction(()=>/Audited/.test(document.getElementById('summaryBar').textContent),null,{timeout:120000}); await panel.waitForTimeout(1200); };
  const R = {};
  await scan(); R.first = await panel.evaluate(()=>lastAudit.issues.length);
  // 1. non-text contrast cards
  await panel.click('#toggleDeckBtn'); await panel.waitForTimeout(300);
  await panel.fill('#searchInput','1.4.11'); await panel.waitForTimeout(500);
  R.ntcCards = await panel.locator('#issueList .card').count();
  await panel.screenshot({path:`${out}/v151-${scheme}-nontext.png`});
  await panel.fill('#searchInput',''); await panel.waitForTimeout(300);
  await panel.click('#toggleDeckBtn'); await panel.waitForTimeout(300);
  // 2. baseline -> trial fix -> retest
  await panel.evaluate(()=>window.scrollTo(0,0));
  await panel.click('#retestPanel > summary'); await panel.click('#saveBaselineBtn'); await panel.waitForTimeout(400);
  await site.evaluate(()=>{ document.querySelectorAll('.form-control, .form-select').forEach(f=>{ f.style.setProperty('transition','none','important'); f.style.setProperty('border-color','#6c757d','important'); }); });
  await scan(); R.second = await panel.evaluate(()=>lastAudit.issues.length);
  if (!(await panel.getAttribute('#retestPanel','open') !== null)) await panel.click('#retestPanel > summary');
  await panel.locator('.retest-list.is-fixed summary').click().catch(()=>{});
  R.counts = await panel.$$eval('.retest-count', els=>els.map(e=>e.textContent.replace(/\s+/g,' ').trim()));
  R.badge = await panel.textContent('#retestBadge');
  await panel.locator('#retestPanel').evaluate(el=>el.scrollIntoView({block:'start'})); await panel.evaluate(()=>window.scrollBy(0,-260));
  await panel.screenshot({path:`${out}/v151-${scheme}-retest.png`});
  // 3. guided tests, steps open, nothing recorded
  await panel.click('#toggleDeckBtn'); await panel.waitForTimeout(300);
  await panel.click('.tab[data-tab="assessment"]'); await panel.waitForTimeout(400);
  await panel.locator('.guided-card').nth(3).locator('details summary').click();
  await panel.evaluate(()=>{ window.scrollTo(0,0); const l=document.getElementById('assessmentList'); const c=l.querySelectorAll('.guided-card')[3]; l.scrollTop = c.offsetTop - l.offsetTop - 4; });
  await panel.waitForTimeout(300);
  await panel.screenshot({path:`${out}/v151-${scheme}-guided.png`});
  R.guided = await panel.textContent('#guidedSummary');
  R.fixedL = await panel.$$eval('.retest-list.is-fixed li', e=>e.map(x=>x.textContent.trim().slice(0,140))); R.newL = await panel.$$eval('.retest-list.is-new li', e=>e.map(x=>x.textContent.trim().slice(0,140)));
  console.log(JSON.stringify(R,null,1));
  await ctx.close();
})().catch(e=>{console.error(e);process.exit(1)});
