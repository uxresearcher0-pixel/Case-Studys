const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{ const [dir,out]=process.argv.slice(2); fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch(); const axe=fs.readFileSync(require.resolve('axe-core'),'utf8'); const res={};
 for (const [w,h,sc] of [[1440,900,'light'],[1440,900,'dark'],[390,844,'light'],[320,700,'dark']]) {
  const p=await b.newPage({viewport:{width:w,height:h},colorScheme:sc}); await p.goto('file://'+dir+'/index.html'); await p.waitForTimeout(700);
  await p.evaluate(()=>document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')); await p.waitForTimeout(1200);
  await p.evaluate(axe); const r=await p.evaluate(async()=>(await axe.run(document,{resultTypes:['violations']})).violations.map(v=>v.id+' x'+v.nodes.length+' '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')));
  const m=await p.evaluate(()=>{const small=new Set();document.querySelectorAll('body *').forEach(e=>{if(e.closest('[hidden],.vh'))return;const t=[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim());if(!t)return;const fs=parseFloat(getComputedStyle(e).fontSize);if(fs<12)small.add(e.tagName+'.'+e.className+':'+fs)});
   const tiny=[];document.querySelectorAll('a,button,input,[tabindex="0"]').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.width<24||r.height<24)&&!e.closest('p,li,dd,td'))tiny.push(e.tagName+':'+e.textContent.trim().slice(0,20)+' '+Math.round(r.width)+'x'+Math.round(r.height))});
   return {small:[...small].slice(0,10),tiny:tiny.slice(0,10),hscroll:document.documentElement.scrollWidth>innerWidth}});
  res[`${w}-${sc}`]={axe:r,...m};
  await p.screenshot({path:`${out}/cs-${w}-${sc}.png`,fullPage:true}); await p.close(); }
 console.log(JSON.stringify(res,null,1)); await b.close(); })();
