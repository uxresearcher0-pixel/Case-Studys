// Captures every case-study screenshot on the live pu.edu.bd home page.
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async () => {
  const [ext, out, cdnRoot, scheme='light', label='after'] = process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
  const NM = path.join(cdnRoot,'node_modules');
  const map = [[/cdn\.jsdelivr\.net\/npm\/bootstrap@5\.3\.2\/(.*)$/, m=>path.join(NM,'bootstrap',m[1])],[/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/6\.5\.0\/(.*)$/, m=>path.join(NM,'@fortawesome/fontawesome-free',m[1])],[/cdnjs\.cloudflare\.com\/ajax\/libs\/Swiper\/11\.0\.5\/(.*)$/, m=>path.join(NM,'swiper',m[1])]];
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', viewport:{width:1280,height:800}, colorScheme: scheme, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--window-size=1280,880'] });
  await ctx.route('**/*', async route => { const u=route.request().url(); for (const [re,f] of map){ const m=u.match(re); if(m){ const p=f(m).split('?')[0]; if(fs.existsSync(p)){ const ct=p.endsWith('.css')?'text/css':p.endsWith('.js')?'application/javascript':p.endsWith('.woff2')?'font/woff2':p.endsWith('.ttf')?'font/ttf':'application/octet-stream'; return route.fulfill({path:p, contentType:ct}); } } } return route.continue(); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  await sw.evaluate(() => { self.__dl=[]; chrome.downloads.download=(o,cb)=>{ self.__dl.push(o.url); cb&&cb(1); }; });
  const site = await ctx.newPage(); await site.goto('https://pu.edu.bd/', {waitUntil:'load', timeout:90000}); await site.waitForTimeout(3000);
  // freeze the hero slider so every capture shows the same slide
  await site.evaluate(()=>{ document.querySelectorAll('.swiper').forEach(s=>{ if(s.swiper){ s.swiper.autoplay&&s.swiper.autoplay.stop(); s.swiper.slideTo(0,0);} }); });
  await site.waitForTimeout(800);
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 400, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('https://pu.edu.bd'))); if (cb) { p.then(cb); return; } return p; }; });
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.waitForTimeout(1200);
  const shot = async (n)=>{ await panel.bringToFront(); await panel.evaluate(()=>window.scrollTo(0,0)); await panel.screenshot({path:`${out}/${label}-${scheme}-panel-${n}.png`}); };
  await shot('start');
  await panel.click('#scanBtn'); await panel.waitForFunction(()=>/Audited/.test(document.getElementById('summaryBar').textContent),null,{timeout:120000}).catch(()=>{}); await panel.waitForTimeout(1500);
  await shot('issues');
  for (const t of ['clusters','assessment']) { await panel.click(`.tab[data-tab="${t}"]`); await panel.waitForTimeout(500); await shot(t); }
  await panel.click('#navFlowBtn'); await panel.waitForTimeout(1500); await panel.click(`.tab[data-tab="traverse"]`); await panel.waitForTimeout(500); await shot('traverse');
  await site.bringToFront(); await site.screenshot({path:`${out}/${label}-${scheme}-site-taborder.png`});
  await panel.bringToFront(); await panel.click('#clearBtn'); await panel.waitForTimeout(600); await panel.click('.tab[data-tab="issues"]');
  // inspect the EN language button (contrast issue)
  await site.bringToFront(); await site.click('a.lang-btn.active',{force:true}).catch(()=>{}); await site.waitForTimeout(2500);
  await site.screenshot({path:`${out}/${label}-${scheme}-site-inspect.png`});
  await shot('issues-live');
  // annotated PNG from the on-page card, with the site in front
  await panel.setViewportSize({width:1280,height:800}); await site.bringToFront(); await site.waitForTimeout(600);
  const clicked = await site.evaluate(()=>{ const h=[...document.querySelectorAll('*')].find(e=>e.shadowRoot && [...e.shadowRoot.querySelectorAll('button')].some(b=>/PNG/.test(b.textContent))); if(!h) return false; const b=[...h.shadowRoot.querySelectorAll('button')].find(b=>/PNG/.test(b.textContent)&&!/Auto/.test(b.textContent)); b.click(); return b.textContent.trim(); });
  await site.waitForTimeout(3500);
  const u = await sw.evaluate(()=>self.__dl[self.__dl.length-1]||null);
  if (u && u.startsWith('data:')) fs.writeFileSync(`${out}/${label}-${scheme}-annotated.png`, Buffer.from(u.split(',')[1],'base64'));
  console.log('png button', clicked, 'captured', !!u);
  // close card, turn off inspect, turn on SR bar and tab through the page
  await site.keyboard.press('Escape'); await panel.bringToFront(); await panel.click('#inspectEnableChk'); await panel.click('#srEnableChk'); await panel.waitForTimeout(600);
  await site.bringToFront(); await site.evaluate(()=>document.activeElement&&document.activeElement.blur()); await site.mouse.click(5,400);
  for (let i=0;i<9;i++){ await site.keyboard.press('Tab'); await site.waitForTimeout(150); }
  await site.waitForTimeout(900); await site.screenshot({path:`${out}/${label}-${scheme}-site-srbar.png`});
  await panel.setViewportSize({width:400,height:1000}); await panel.bringToFront(); await panel.click('#srEnableChk'); await panel.waitForTimeout(400);
  // in-page drawer
  await panel.click('#dockModeBtn'); await site.waitForTimeout(3000); await site.bringToFront(); await site.waitForTimeout(800);
  await site.screenshot({path:`${out}/${label}-${scheme}-site-drawer.png`});
  await ctx.close();
})();
