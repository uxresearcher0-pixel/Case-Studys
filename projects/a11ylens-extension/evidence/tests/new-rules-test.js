// Loads the extension, injects content.js, exercises dialogs, runs the audit and checks the new rules.
const { chromium } = require('playwright'); const fs=require('fs');
(async () => {
  const [ext, pageUrl, out] = process.argv.slice(2);
  const ctx = await chromium.launchPersistentContext('', { headless:true, channel:'chromium', viewport:{width:1280,height:900}, args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  const site = await ctx.newPage(); const errors=[]; site.on('pageerror',e=>errors.push(e.message));
  await site.goto(pageUrl); await site.waitForTimeout(500);
  const ep = await ctx.newPage(); await ep.goto(`chrome-extension://${id}/sidepanel.html`); await ep.waitForTimeout(800);
  const tabId = await ep.evaluate(async (u)=>{ const t=(await chrome.tabs.query({})).find(x=>x.url&&x.url.startsWith(u.slice(0,20))); await chrome.scripting.executeScript({target:{tabId:t.id},files:['content.js']}); return t.id; }, pageUrl);
  if (await ep.isChecked('#inspectEnableChk')) await ep.click('#inspectEnableChk');
  await ep.waitForTimeout(400);
  await ep.evaluate(async (tid)=> await chrome.tabs.sendMessage(tid,{type:'SET_INSPECT_MODE', enable:false, blockClick:false, autoSavePng:false}), tabId);
  await site.bringToFront(); await site.waitForTimeout(300);
  // bad dialog: open with click, tab into it, close with Enter -> focus drops
  await site.click('#openBad'); await site.waitForTimeout(700);
  await site.focus('#closeBad'); await site.waitForTimeout(200); await site.keyboard.press('Enter'); await site.waitForTimeout(700);
  // good dialog: opens with showModal (focus moves in) and returns focus
  await site.focus('#openGood'); await site.keyboard.press('Enter'); await site.waitForTimeout(700);
  await site.keyboard.press('Enter'); await site.waitForTimeout(700);
  const res = await ep.evaluate(async (tid)=> await chrome.tabs.sendMessage(tid,{type:'RUN_AUDIT'}), tabId);
  const pick = res.issues.filter(i=>['non-text-contrast','focus-outline-removed','link-color-only','dialog-focus-management'].includes(i.ruleId) || i.shadowHost);
  const summary = pick.map(i=>`${i.ruleId} | ${i.verdict} | ${i.summary} | ${i.selector}`);
  fs.writeFileSync(out, JSON.stringify({summary, extraChecks: res.analytics.extraChecks, total: res.issues.length, errors}, null, 1));
  console.log(summary.join('\n')); console.log(JSON.stringify(res.analytics.extraChecks), 'total', res.issues.length, 'errors', errors);
  await ctx.close();
})().catch(e=>{console.error(e);process.exit(1)});
