'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {validNick,inspect,query,HOST,PORT}=require('./core.cjs');
const resources=require('./client-files.cjs');
const {readBounded}=require('./player-files.cjs');
const config=require('../server-config.json');
function validate(p){
 if(!p||typeof p.nick!=='string'||!validNick(p.nick)||typeof p.dir!=='string'||!path.isAbsolute(p.dir)||p.dir.length>1024)throw Error('invalid settings');
 return {nick:p.nick,dir:p.dir};
}
function store(root,{legacyRoot}={}){
 const file=path.join(root,'connection.json');let tail=Promise.resolve();
 const queue=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};
 async function load(){try{return validate(JSON.parse(await readBounded(file,4096)));}catch(e){if(e.code==='ENOENT'&&legacyRoot){try{const old=JSON.parse(await readBounded(path.join(legacyRoot,'settings.json'),4096));const v=validate(old);await save(v);return v;}catch{}}return {nick:'',dir:''};}}
 async function save(p){const v=validate(p);await fs.mkdir(root,{recursive:true});const temp=file+'.'+crypto.randomUUID()+'.tmp';
 try{await fs.writeFile(temp,JSON.stringify(v),{flag:'wx',mode:0o600});await fs.rename(temp,file);}finally{await fs.rm(temp,{force:true});}return v;}
 return {load:()=>queue(load),save:p=>queue(()=>save(p))};
}
async function launcher(dir,explicit=process.env.BULDEJ_OPENMP_LAUNCHER){
 if(typeof dir!=='string'||!path.isAbsolute(dir))throw Error('game path');
 for(const p of [explicit,path.join(dir,'omp-launcher.exe'),process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'mp.open.launcher','omp-launcher.exe')]){
  if(p&&path.isAbsolute(p)&&path.basename(p).toLowerCase()==='omp-launcher.exe'&&await fs.stat(p).then(s=>s.isFile()).catch(()=>false))return p;
 }
 throw Error('open.mp launcher missing');
}
async function ready(settings,deps={}){
 const s=validate(settings);
 if(!(await (deps.inspect||inspect)(s.dir)).gta)throw Error('game missing');
 const executable=await (deps.launcher||launcher)(s.dir);
 if(!(await (deps.query||query)()).online)throw Error('server offline');
 const c=deps.config||config;
 if(c.clientBaseUrl&&c.clientPublicKey){
  const m=await (deps.resources||resources).manifest();
  if((await (deps.resources||resources).sync(s.dir,m,false)).missing)throw Error('resources missing');
 }else if(c.host!=='127.0.0.1')throw Error('signed resources required');
 return {executable,args:['--host',HOST,'--port',String(PORT),'--name',s.nick,'--gamepath',s.dir]};
}
async function gameClosed(){
 if(process.platform!=='win32')throw Error('Windows required');
 const {execFile}=require('node:child_process'),{promisify}=require('node:util');
 const {stdout}=await promisify(execFile)(path.join(process.env.SystemRoot||'C:\\Windows','System32','tasklist.exe'),
  ['/FO','CSV','/NH'],{windowsHide:true,timeout:10000,maxBuffer:1024*1024});
 if(/^"(?:gta_sa|samp)\.exe",/im.test(stdout))throw Error('game running');
}
module.exports={validate,store,launcher,ready,gameClosed,query,resources,config};
