const { chromium } = require('playwright');
(async () => {
  const [ext, out] = process.argv.slice(2);
  const V = {
    sage:  { '--accent':'#4a6648','--accent-hover':'#3d553b','--accent-soft':'#e6ece2','--accent-soft-ink':'#36502f','--focus':'#4a6648' },
    clay:  { '--accent':'#9a5a3c','--accent-hover':'#804a31','--accent-soft':'#f3e6de','--accent-soft-ink':'#6f3a22','--focus':'#9a5a3c' },
    dusty: { '--accent':'#4f6a80','--accent-hover':'#41586b','--accent-soft':'#e3e9ee','--accent-soft-ink':'#34495a','--focus':'#4f6a80' },
    taupe: { '--accent':'#6b6258','--accent-hover':'#58504a','--accent-soft':'#ebe7e1','--accent-soft-ink':'#4a443c','--focus':'#6b6258' },
  };
  const ctx = await chromium.launchPersistentContext('', { headless: true, channel: 'chromium', colorScheme:'light', args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.goto('http://localhost:8765/'); await site.waitForTimeout(600);
  const panel = await ctx.newPage(); await panel.setViewportSize({ width: 400, height: 1000 });
  await panel.addInitScript(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = (i, cb) => { const p = q({}).then(ts => ts.filter(t => t.url && t.url.startsWith('http://localhost:8765'))); if (cb) { p.then(cb); return; } return p; }; });
  await panel.goto(`chrome-extension://${id}/sidepanel.html`); await panel.click('#scanBtn'); await panel.waitForTimeout(2500);
  await panel.click('#navFlowBtn'); await panel.waitForTimeout(1200); await panel.click('.tab[data-tab="issues"]'); await panel.waitForTimeout(300);
  await panel.evaluate(() => { const s=document.createElement('style'); s.id='v'; document.head.appendChild(s); });
  for (const [k,v] of Object.entries(V)) {
    await panel.evaluate(css => document.getElementById('v').textContent = ':root{'+css+'}', Object.entries(v).map(([a,b])=>a+':'+b).join(';'));
    await panel.waitForTimeout(150);
    await panel.screenshot({ path: `${out}/var-${k}.png`, clip:{x:0,y:0,width:400,height:1000} });
  }
  await ctx.close();
})();
