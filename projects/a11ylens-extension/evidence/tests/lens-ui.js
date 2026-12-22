const { chromium } = require('playwright'); const fs=require('fs');
(async () => {
  const [ext, scheme, out] = process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', colorScheme: scheme, viewport:{width:1280,height:800}, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.goto('http://localhost:8765/'); await site.waitForTimeout(600);
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 400, height: 900 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('http://localhost:8765'))); if (cb) { p.then(cb); return; } return p; }; });
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.click('#scanBtn'); await panel.waitForTimeout(2500);
  const axeSrc = fs.readFileSync(require.resolve('axe-core')).toString();
  async function axeOurs(label){ await site.evaluate(axeSrc); const r = await site.evaluate(async()=>{ const res=await axe.run(document,{runOnly:['color-contrast','target-size']}); return res.violations.map(v=>({id:v.id,nodes:v.nodes.filter(n=>JSON.stringify(n.target).includes('a11ylens')||n.target.length>1).map(n=>n.target.join(' >>> ')+' :: '+(n.any[0]?.message||'').slice(0,90))})).filter(v=>v.nodes.length); }); console.log(label, r.length? JSON.stringify(r,null,1).slice(0,1500):'none (extension UI)'); }
  const sizes = async (label)=>{ const r=await site.evaluate(()=>{ const out={small:[],tiny:[]}; const walk=root=>{ root.querySelectorAll('*').forEach(e=>{ if(e.shadowRoot) walk(e.shadowRoot); }); }; const hosts=[...document.querySelectorAll('*')].filter(e=>e.shadowRoot||(e.id||'').startsWith('__a11ylens')); hosts.forEach(h=>{ const root=h.shadowRoot||h; root.querySelectorAll('*').forEach(e=>{ if(!e.getClientRects().length) return; const cs=getComputedStyle(e); if([...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()) && parseFloat(cs.fontSize)<12) out.tiny.push(e.className||e.tagName); if(e.matches('button')){const b=e.getBoundingClientRect(); if(b.width&&(b.width<24||b.height<24)) out.small.push((e.className||e.id)+' '+Math.round(b.width)+'x'+Math.round(b.height));} }); }); return out; }); console.log(label,'text<12:',[...new Set(r.tiny)].join(',')||'none','| buttons<24:',r.small.join(',')||'none'); };
  // inspect card
  await site.bringToFront(); await site.click('.card',{force:true}); await site.waitForTimeout(2200);
  await site.screenshot({ path: `${out}/${scheme}-card-issue.png` }); await sizes('card'); await axeOurs('card');
  await site.click('h1',{force:true}); await site.waitForTimeout(2000);
  await site.screenshot({ path: `${out}/${scheme}-card-pass.png` });
  await site.keyboard.press('Escape');
  // overlays
  await panel.bringToFront(); await panel.click('#navFlowBtn'); await panel.waitForTimeout(800); await site.bringToFront(); await site.screenshot({ path: `${out}/${scheme}-tab-order.png` });
  await panel.bringToFront(); await panel.click('#headingsBtn'); await panel.waitForTimeout(800); await site.bringToFront(); await site.screenshot({ path: `${out}/${scheme}-headings.png` });
  await panel.bringToFront(); await panel.click('#actionsBtn'); await panel.waitForTimeout(800); await site.bringToFront(); await site.screenshot({ path: `${out}/${scheme}-roles.png` });
  await panel.bringToFront(); await panel.click('#clearBtn'); await panel.waitForTimeout(500);
  // SR bar
  await panel.click('#inspectEnableChk'); await panel.click('#srEnableChk'); await panel.waitForTimeout(600);
  await site.bringToFront(); await site.keyboard.press('Tab'); await site.keyboard.press('Tab'); await site.waitForTimeout(600);
  await site.screenshot({ path: `${out}/${scheme}-sr-bar.png` }); await sizes('srbar');
  await panel.bringToFront(); await panel.click('#srEnableChk'); await panel.waitForTimeout(400);
  // drawer
  await panel.click('#dockModeBtn'); await site.waitForTimeout(2500); await site.bringToFront(); await site.waitForTimeout(800);
  await site.screenshot({ path: `${out}/${scheme}-drawer.png` }); await sizes('drawer'); await axeOurs('drawer');
  const coll = await site.evaluate(()=>{ const h=[...document.querySelectorAll('*')].find(e=>e.shadowRoot&&e.shadowRoot.getElementById('collapseDrawerBtn')); h.shadowRoot.getElementById('collapseDrawerBtn').click(); return true; });
  await site.waitForTimeout(800); await site.screenshot({ path: `${out}/${scheme}-edge-pill.png` }); await sizes('pill');
  await ctx.close();
})();
