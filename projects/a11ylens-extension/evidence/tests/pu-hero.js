const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async () => {
  const [ext, out, cdnRoot, vw='1280', vh='800', label='desktop'] = process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
  const NM = path.join(cdnRoot,'node_modules');
  const map = [
    [/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.2\/(.*)$/, m=>path.join(NM,'bootstrap',m[1])],
    [/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/6\.5\.0\/(.*)$/, m=>path.join(NM,'@fortawesome/fontawesome-free',m[1])],
    [/cdnjs\.cloudflare\.com\/ajax\/libs\/Swiper\/11\.0\.5\/(.*)$/, m=>path.join(NM,'swiper',m[1])],
  ];
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', acceptDownloads: true, viewport:{width:+vw,height:+vh}, colorScheme: process.argv[8]||'light', args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  const blocked = new Set(); const served=[];
  await ctx.route('**/*', async route => { const u=route.request().url(); for (const [re,f] of map){ const m=u.match(re); if(m){ const p=f(m).split('?')[0]; if(fs.existsSync(p)){ served.push(u); const ct=p.endsWith('.css')?'text/css':p.endsWith('.js')?'application/javascript':p.endsWith('.woff2')?'font/woff2':p.endsWith('.ttf')?'font/ttf':'application/octet-stream'; return route.fulfill({path:p, contentType:ct}); } } } const h=new URL(u).hostname; if(!/(^|\.)pu\.edu\.bd$|googleapis\.com$|gstatic\.com$|^localhost$/.test(h) && !u.startsWith('chrome-extension')&&!u.startsWith('data:')) { blocked.add(h); } return route.continue(); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.goto('https://pu.edu.bd/', {waitUntil:'load', timeout:90000}); await site.waitForTimeout(4000);
  await site.screenshot({path:`${out}/${label}-site-top.png`});
  await site.screenshot({path:`${out}/${label}-site-full.png`, fullPage:true});
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 420, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('https://pu.edu.bd'))); if (cb) { p.then(cb); return; } return p; }; });
  await panel.goto(`chrome-extension://${id}/sidepanel.html`);
  await panel.click('#scanBtn'); await panel.waitForFunction(()=>/Audited/.test(document.getElementById('summaryBar').textContent),null,{timeout:120000}).catch(()=>{}); await panel.waitForTimeout(1500);
  await panel.waitForTimeout(800);
  const out2=out; const sch=process.argv[8]||'light';
  await site.bringToFront(); await site.screenshot({path:`${out2}/hero-${sch}-plain.png`});
  // inspect a contrast issue: the language button
  await site.click('a.lang-btn.active',{force:true}).catch(()=>{}); await site.waitForTimeout(2500);
  await site.screenshot({path:`${out2}/hero-${sch}-inspect.png`});
  await panel.bringToFront(); await panel.click('#inspectEnableChk'); await panel.waitForTimeout(500);
  await panel.click('#dockModeBtn'); await site.waitForTimeout(3000); await site.bringToFront(); await site.waitForTimeout(800);
  await site.screenshot({path:`${out2}/hero-${sch}-drawer.png`});
  await ctx.close();
})();
