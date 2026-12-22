const { chromium } = require('playwright'); const fs=require('fs');
(async () => {
  const [ext, pageUrl, out, shotDir] = process.argv.slice(2);
  const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
  const ctx = await chromium.launchPersistentContext('', { headless:true, channel:'chromium', acceptDownloads:true, viewport:{width:420,height:900}, args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); await site.goto(pageUrl);
  const ep = await ctx.newPage();
  await ep.addInitScript((u)=>{ const q=chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query=async (o)=>{ const all=await q({}); return all.filter(t=>t.url&&t.url.startsWith(u)); }; }, pageUrl.slice(0,30));
  const perr=[]; ep.on('pageerror',e=>perr.push(e.message)); ep.on('console',m=>{ if(m.type()==='error') perr.push('console: '+m.text()); });
  await ep.goto(`chrome-extension://${id}/sidepanel.html`); await ep.waitForTimeout(800);
  const R = {};
  if (await ep.isChecked('#inspectEnableChk').catch(()=>false)) await ep.click('#inspectEnableChk');
  await ep.click('#scanBtn'); await ep.waitForTimeout(1500);
  R.firstCount = await ep.evaluate(()=>lastAudit.issues.length);
  R.retestBefore = await ep.textContent('#retestResult');
  await ep.click('#retestPanel > summary'); await ep.click('#saveBaselineBtn'); await ep.waitForTimeout(400);
  R.afterSave = await ep.textContent('#retestResult');
  // fix the flat field, break a new thing
  await site.evaluate(()=>{ document.getElementById('f1').style.border='1px solid #555'; const b=document.createElement('button'); b.id='newBad'; b.innerHTML='<svg width="16" height="16"><rect width="16" height="16"/></svg>'; document.querySelector('main').appendChild(b); });
  await ep.click('#scanBtn'); await ep.waitForTimeout(1500);
  R.secondCount = await ep.evaluate(()=>lastAudit.issues.length);
  R.counts = await ep.$$eval('.retest-count', els=>els.map(e=>e.textContent.replace(/\s+/g,' ').trim()));
  R.fixedList = await ep.$$eval('.retest-list.is-fixed li', els=>els.map(e=>e.textContent.trim().slice(0,90)));
  R.newList = await ep.$$eval('.retest-list.is-new li', els=>els.map(e=>e.textContent.trim().slice(0,90)));
  R.summaryBar = await ep.textContent('#summaryBar');
  await ep.screenshot({path:`${shotDir}/panel-retest.png`, fullPage:false});
  // guided tests
  await ep.click('#tab-assessment'); await ep.waitForTimeout(300);
  R.guidedCards = await ep.$$eval('.guided-card', e=>e.length);
  await ep.locator('.guided-card').nth(0).locator('details summary').click();
  await ep.locator('.guided-card').nth(0).locator('.guided-opt.is-fail').click();
  await ep.locator('.guided-card').nth(0).locator('textarea').fill('Date picker traps focus on the month grid.');
  await ep.locator('.guided-card').nth(1).locator('.guided-opt.is-pass').click();
  // keyboard: focus radio in card 3 and arrow
  await ep.locator('.guided-card').nth(2).locator('input[value="pass"]').focus(); await ep.keyboard.press('ArrowRight');
  R.kbChoice = await ep.locator('.guided-card').nth(2).locator('input:checked').getAttribute('value');
  await ep.waitForTimeout(500);
  R.guidedSummary = await ep.textContent('#guidedSummary');
  await ep.screenshot({path:`${shotDir}/panel-guided.png`});
  // axe on panel (assessment tab and issues tab)
  await ep.evaluate(axeSrc);
  const axeRun = async () => (await ep.evaluate(async()=>{ const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}); return r.violations.map(v=>v.id+':'+v.nodes.length); }));
  R.axeGuided = await axeRun();
  // sizes
  const sizeCheck = () => ep.evaluate(()=>{ const bad=[]; document.querySelectorAll('#view-assessment *:not(svg *), #retestPanel *').forEach(el=>{ const cs=getComputedStyle(el); if(el.offsetParent===null) return; const txt=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()); if(txt && parseFloat(cs.fontSize)<12) bad.push('font '+el.className+' '+cs.fontSize); if(el.matches('button, summary, .guided-opt span, textarea')){ const r=el.getBoundingClientRect(); if(r.height<24||r.width<24) bad.push('target '+el.className+' '+r.width+'x'+r.height);} }); return bad.slice(0,10); });
  R.sizeGuided = await sizeCheck();
  await ep.click('#tab-issues'); await ep.waitForTimeout(300);
  R.axeIssues = await axeRun();
  R.sizeIssues = await sizeCheck();
  // exports
  const dl = async (sel) => { const [d] = await Promise.all([ep.waitForEvent('download'), ep.click(sel)]); const p = await d.path(); return fs.readFileSync(p,'utf8'); };
  const json = JSON.parse(await dl('#exportJsonBtn'));
  R.json = { schema: json.schema, issues: json.issues.length, guided: json.guidedTests.map(g=>g.id+'='+g.result).slice(0,3), note: json.guidedTests[0].note, retest: json.retest && {fixed:json.retest.fixed.length, added:json.retest.added.length, open:json.retest.stillOpen.length}, hasShot: json.issues.some(i=>'screenshotUrl' in i) };
  const csv = await dl('#exportCsvBtn');
  R.csv = { guided: csv.includes('MANUAL GUIDED TESTS'), retest: csv.includes('RETEST AGAINST BASELINE'), note: csv.includes('Date picker traps') };
  const html = await dl('#exportHtmlBtn'); R.html = { guided: html.includes('Manual guided tests'), retest: html.includes('Retest against baseline') };
  const xls = await dl('#exportExcelBtn'); R.xls = { guided: xls.includes('Manual guided tests') };
  // persistence: reload panel
  await ep.reload(); await ep.waitForTimeout(1000); await ep.click('#tab-assessment'); await ep.waitForTimeout(400);
  R.persisted = await ep.textContent('#guidedSummary');
  R.pageErrors = perr;
  fs.writeFileSync(out, JSON.stringify(R,null,1)); console.log(JSON.stringify(R,null,1));
  await ctx.close();
})().catch(e=>{console.error(e);process.exit(1)});
