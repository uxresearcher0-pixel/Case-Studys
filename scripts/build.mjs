import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const check=spawnSync(process.execPath,['scripts/validate.mjs'],{stdio:'inherit'});
if(check.status!==0)process.exit(check.status??1);
const src=path.resolve('projects'),dest=path.resolve('dist');
fs.rmSync(dest,{recursive:true,force:true});fs.mkdirSync(dest,{recursive:true});
let count=0;
for(const d of fs.readdirSync(src,{withFileTypes:true}).filter(x=>x.isDirectory()&&x.name!=='_template')){
 const dir=path.join(src,d.name),p=JSON.parse(fs.readFileSync(path.join(dir,'project.json'),'utf8'));
 if(!p.publishable){console.log('Skipping '+d.name+' (not publishable)');continue;}
 const from=path.join(dir,'showcase'),to=path.join(dest,d.name);
 fs.cpSync(from,to,{recursive:true});
 const zip=path.join(dest,d.name+'.zip');
 const py=spawnSync('python3',['-c',`import os,sys,zipfile
folder,dest=sys.argv[1],sys.argv[2]
with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as archive:
 for current,dirs,files in os.walk(folder):
  for name in files:
   file=os.path.join(current,name)
   archive.write(file,os.path.relpath(file,folder))
`,to,zip],{encoding:'utf8'});
 if(py.status!==0){console.error('ZIP error: requires Python 3: '+py.stderr);process.exit(1);}
 console.log('Built dist/'+d.name+'/ and dist/'+d.name+'.zip');count++;
}
console.log('Completed '+count+' approved package(s).');
