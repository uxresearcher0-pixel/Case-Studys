const { chromium } = require('playwright'); const fs=require('fs');
(async () => {
  const [ext, scheme, out] = process.argv.slice(2);
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', colorScheme: scheme, viewport:{width:1280,height:900}, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.goto('http://localhost:8765/'); await site.waitForTimeout(600);
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 400, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('http://localhost:8765'))); if (cb) { p.then(cb); return; } return p; }; });
  await panel.goto(`chrome-extension://${id}/sidepanel.html`);
  await panel.screenshot({ path: `${out}/panel-${scheme}-start.png` });
  await panel.click('#scanBtn'); await panel.waitForTimeout(2500);
  // live inspect: click an issue element on the page
  await site.bringToFront(); await site.click('.card', {force:true}).catch(()=>{}); await site.waitForTimeout(1500);
  await panel.bringToFront(); await panel.waitForTimeout(300);
  await panel.screenshot({ path: `${out}/panel-${scheme}-issues.png` });
  const axeSrc = fs.readFileSync(require.resolve('axe-core')).toString();
  for (const t of ['issues','clusters','srlog','traverse','headings','assessment']) {
    await panel.click(`.tab[data-tab="${t}"]`); await panel.waitForTimeout(300);
    if (t==='srlog') { await panel.click('#fullPageSrBtn'); await panel.waitForTimeout(1200); }
    if (t==='traverse') { await panel.click('#navFlowBtn').catch(()=>{}); await panel.waitForTimeout(1200); await panel.click('.tab[data-tab="traverse"]'); }
    await panel.evaluate(axeSrc);
    const r = await panel.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice'] })).violations.map(v => `${v.id} (${v.impact}) x${v.nodes.length} :: ` + v.nodes.slice(0,3).map(n=>n.target.join(' ')+' '+(n.any[0]?.message||'').slice(0,90)).join(' | ')));
    console.log(t, r.length ? '\n  '+r.join('\n  ') : 'none');
    if (['clusters','traverse','assessment'].includes(t)) await panel.screenshot({ path: `${out}/panel-${scheme}-${t}.png` });
  }
  await panel.click('.tab[data-tab="issues"]');
  const fonts = await panel.evaluate(() => { const m={}, ex=[]; document.querySelectorAll('body *').forEach(e=>{ if(!e.getClientRects().length) return; if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())) return; const fs=parseFloat(getComputedStyle(e).fontSize); m[fs]=(m[fs]||0)+1; if(fs<12&&ex.length<6) ex.push(e.className+':'+e.textContent.trim().slice(0,30));}); return [m,ex]; });
  console.log('font sizes', JSON.stringify(fonts));
  const small = await panel.evaluate(() => [...document.querySelectorAll('button, select, input, [role=tab], [role=button], summary, a')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>0 && (r.height<24||r.width<24);}).map(e=>(e.id||e.className||e.outerHTML.slice(0,70))+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)));
  console.log('controls under 24px:', small.length, [...new Set(small.map(s=>s.replace(/ \d+x\d+/,'')))].join(' ; '));
  await ctx.close();
})();
