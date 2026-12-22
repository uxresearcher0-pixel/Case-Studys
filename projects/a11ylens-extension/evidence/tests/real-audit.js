// Audit-only run on a real page; summarises the new rules and the overall rule counts.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async () => {
  const [ext, pageUrl, out, cdnRoot] = process.argv.slice(2);
  const ctx = await chromium.launchPersistentContext('', { headless:true, channel:'chromium', viewport:{width:1280,height:800}, args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`] });
  if (cdnRoot) { const NM=path.join(cdnRoot,'node_modules'); const map=[[/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.2\/(.*)$/, m=>path.join(NM,'bootstrap',m[1])],[/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/6\.5\.0\/(.*)$/, m=>path.join(NM,'@fortawesome/fontawesome-free',m[1])],[/cdnjs\.cloudflare\.com\/ajax\/libs\/Swiper\/11\.0\.5\/(.*)$/, m=>path.join(NM,'swiper',m[1])]];
    await ctx.route('**/*', async route => { const u=route.request().url(); for (const [re,f] of map){ const m=u.match(re); if(m){ const p=f(m).split('?')[0]; if(fs.existsSync(p)){ const ct=p.endsWith('.css')?'text/css':p.endsWith('.js')?'application/javascript':p.endsWith('.woff2')?'font/woff2':'application/octet-stream'; return route.fulfill({path:p, contentType:ct}); } } } return route.continue(); }); }
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); const errs=[]; site.on('pageerror',e=>errs.push(e.message));
  await site.goto(pageUrl, {waitUntil:'load', timeout:60000}); await site.waitForTimeout(2500);
  const ep = await ctx.newPage(); await ep.goto(`chrome-extension://${id}/sidepanel.html`);
  const res = await ep.evaluate(async (u)=>{ const t=(await chrome.tabs.query({})).find(x=>x.url&&x.url.startsWith(u.slice(0,18))); await chrome.scripting.executeScript({target:{tabId:t.id},files:['content.js']}); const t0=performance.now(); const r=await chrome.tabs.sendMessage(t.id,{type:'RUN_AUDIT'}); r._ms=Math.round(performance.now()-t0); return r; }, pageUrl);
  const byRule={}; res.issues.forEach(i=>byRule[i.ruleId]=(byRule[i.ruleId]||0)+1);
  const fresh=res.issues.filter(i=>['non-text-contrast','focus-outline-removed','link-color-only','dialog-focus-management'].includes(i.ruleId)||i.shadowHost).map(i=>`${i.ruleId} | ${i.verdict} | ${i.summary} | ${i.selector}`);
  const o={url:pageUrl,total:res.issues.length,ms:res._ms,byRule,extra:res.analytics.extraChecks,fresh,errs:errs.slice(0,3)};
  fs.writeFileSync(out, JSON.stringify(o,null,1)); console.log(JSON.stringify(o,null,1));
  await ctx.close();
})().catch(e=>{console.error(e);process.exit(1)});
