const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async () => {
  const [ext, out, cdnRoot, vw='1280', vh='800', label='desktop'] = process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
  const NM = path.join(cdnRoot,'node_modules');
  const map = [
    [/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.2\/(.*)$/, m=>path.join(NM,'bootstrap',m[1])],
    [/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/6\.5\.0\/(.*)$/, m=>path.join(NM,'@fortawesome/fontawesome-free',m[1])],
    [/cdnjs\.cloudflare\.com\/ajax\/libs\/Swiper\/11\.0\.5\/(.*)$/, m=>path.join(NM,'swiper',m[1])],
  ];
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', acceptDownloads: true, viewport:{width:+vw,height:+vh}, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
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
  const R = { label, url:'https://pu.edu.bd/', when:new Date().toISOString(), viewport:[+vw,+vh] };
  R.summary = (await panel.textContent('#summaryBar')).trim();
  R.kpi = await panel.evaluate(()=>({health:kpiHealth.textContent,critSer:kpiCritSer.textContent,modMin:kpiModMin.textContent,sr:kpiSr.textContent,cats:kpiCats.textContent}));
  R.cache = await panel.evaluate(()=>new Promise(r=>chrome.storage.local.get(null,v=>r(v))));
  await panel.screenshot({path:`${out}/${label}-panel-issues.png`});
  for (const b of ['exportCsvBtn','exportHtmlBtn','exportExcelBtn']) { const dl = panel.waitForEvent('download',{timeout:15000}).catch(()=>null); await panel.click('#'+b); const d=await dl; if(d) await d.saveAs(path.join(out,`${label}-${d.suggestedFilename()}`)); }
  await panel.click('.tab[data-tab="clusters"]'); await panel.waitForTimeout(500); await panel.screenshot({path:`${out}/${label}-panel-matrix.png`, fullPage:true});
  R.matrixText = (await panel.textContent('#clustersContainer')).replace(/\s+/g,' ').slice(0,6000);
  // overlays
  for (const [btn,name] of [['#navFlowBtn','tab-order'],['#headingsBtn','headings'],['#actionsBtn','roles']]) { await panel.click(btn); await panel.waitForTimeout(1500); await site.bringToFront(); await site.screenshot({path:`${out}/${label}-overlay-${name}.png`}); await panel.bringToFront(); }
  await panel.click('.tab[data-tab="traverse"]'); await panel.waitForTimeout(400); R.tabStops = await panel.textContent('#stopStatus'); R.traverseText=(await panel.textContent('#traverseList')).replace(/\s+/g,' ').slice(0,5000);
  await panel.screenshot({path:`${out}/${label}-panel-keyboard.png`});
  await panel.click('.tab[data-tab="headings"]'); await panel.waitForTimeout(400); R.headingsText=(await panel.textContent('#headingList')).replace(/\s+/g,' ').slice(0,4000);
  await panel.screenshot({path:`${out}/${label}-panel-headings.png`});
  await panel.click('#clearBtn'); await panel.waitForTimeout(400);
  await panel.click('.tab[data-tab="srlog"]'); await panel.click('#fullPageSrBtn'); await panel.waitForTimeout(3000); R.srText=(await panel.textContent('#srLogList')).replace(/\s+/g,' ').slice(0,6000);
  await panel.screenshot({path:`${out}/${label}-panel-srlog.png`});
  // independent cross-check with axe-core on the page
  const axeSrc = fs.readFileSync(require.resolve('axe-core')).toString(); await site.evaluate(axeSrc);
  R.axe = await site.evaluate(async()=>{ const r=await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}); return r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,tags:v.tags.filter(t=>/^wcag\d/.test(t)),count:v.nodes.length,examples:v.nodes.slice(0,4).map(n=>({target:n.target.join(' '),html:n.html.slice(0,160),msg:(n.any[0]||n.all[0]||n.none[0]||{}).message}))})); });
  R.served = served.length; R.blockedHosts=[...blocked];
  fs.writeFileSync(`${out}/${label}-results.json`, JSON.stringify(R,null,1));
  console.log(JSON.stringify({summary:R.summary,kpi:R.kpi,tabStops:R.tabStops,axe:R.axe.map(v=>`${v.id} ${v.impact} x${v.count}`),served:R.served,blocked:R.blockedHosts},null,1));
  await ctx.close();
})();
