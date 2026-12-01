import fs from 'node:fs';
import path from 'node:path';

const base=path.resolve('projects');
const issues=[];
const dirs=fs.readdirSync(base,{withFileTypes:true}).filter(x=>x.isDirectory()&&x.name!=='_template');
for(const d of dirs){
 const dir=path.join(base,d.name);
 const json=path.join(dir,'project.json');
 if(!fs.existsSync(json)){issues.push(d.name+': missing project.json');continue;}
 let p;
 try{p=JSON.parse(fs.readFileSync(json,'utf8'));}catch(e){issues.push(d.name+': invalid JSON');continue;}
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.name)||p.slug!==d.name)issues.push(d.name+': invalid slug');
 if(typeof p.title!=='string'||!p.title.trim())issues.push(d.name+': title required');
 if(!['UX','ACCESSIBILITY','HYBRID'].includes(p.track))issues.push(d.name+': invalid track');
 if(!['discovery','planning','approved','in-progress','review','ready','published','blocked'].includes(p.status))issues.push(d.name+': invalid status');
 if(!['none','proposed','approved'].includes(p.redesign))issues.push(d.name+': invalid redesign');
 if(typeof p.publishable!=='boolean')issues.push(d.name+': publishable must be boolean');
 if(typeof p.portfolioPath!=='string'||!p.portfolioPath.startsWith('/case-studies/'))issues.push(d.name+': invalid portfolio route');
 for(const f of ['README.md','discovery.md','plan.md','evidence/evidence-register.md'])if(!fs.existsSync(path.join(dir,f)))issues.push(d.name+': missing '+f);
 if(p.publishable){
  if(!['ready','published'].includes(p.status))issues.push(d.name+': publishable requires ready or published status');
  for(const f of ['index.html','css/style.css','js/main.js'])if(!fs.existsSync(path.join(dir,'showcase',f)))issues.push(d.name+': missing showcase/'+f);
 }
}
console.log('Checked '+dirs.length+' case-study project(s).');
if(issues.length){issues.forEach(s=>console.error('ERROR: '+s));process.exitCode=1;}
else console.log('Validation passed.');
