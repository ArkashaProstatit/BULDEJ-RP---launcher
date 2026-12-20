'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {validProfile,readBounded}=require('./player-files.cjs');
const defaults=()=>({schema:2,profile:'medium',fpsMode:'default'});
const validFpsMode=v=>v==='default'||v==='unlimited';
function parseSettings(raw){
 const s=JSON.parse(raw);
 if(!s||!validProfile(s.profile))throw Error('Неверные настройки');
 if(s.schema===1)return {...defaults(),profile:s.profile};
 if(s.schema!==2||!validFpsMode(s.fpsMode))throw Error('Неверные настройки');
 return {schema:2,profile:s.profile,fpsMode:s.fpsMode};
}
function parseLegacySettings(raw){const s=JSON.parse(raw);if(s&&s.schema===undefined&&validProfile(s.preset))return {...defaults(),profile:s.preset};return parseSettings(raw);}
function suggestProfile(ramGiB,threads){if(!Number.isFinite(ramGiB)||!Number.isSafeInteger(threads)||ramGiB<=0||threads<=0)return 'medium';if(ramGiB<8||threads<4)return 'low';if(ramGiB>=16&&threads>=8)return 'high';return 'medium';}
function settingsStore(root,{legacyRoot}={}){
 let tail=Promise.resolve();const file=path.join(root,'settings.json');
 function queue(fn){const p=tail.then(fn);tail=p.catch(()=>{});return p;}
 async function write(s){
  await fs.mkdir(root,{recursive:true});
  const tmp=path.join(root,'.settings-'+crypto.randomUUID()+'.tmp');let h;
  try{h=await fs.open(tmp,'wx',0o600);await h.writeFile(JSON.stringify(s));await h.sync();await h.close();h=null;await fs.rename(tmp,file);}
  finally{if(h)await h.close();await fs.rm(tmp,{force:true});}
 }
 async function read(){
  try{return {...parseSettings(await readBounded(file,4096)),warning:null};}
  catch(e){
   if(e.code!=='ENOENT')return {...defaults(),warning:'Настройки не читаются. Выбран стандартный профиль.'};
  }
  if(legacyRoot){
   try{const s=parseLegacySettings(await readBounded(path.join(legacyRoot,'settings.json'),4096));await write(s);return {...s,warning:null};}
   catch(e){if(e.code!=='ENOENT')return {...defaults(),warning:'Не удалось перенести прежние настройки.'};}
  }
  return {...defaults(),warning:null};
 }
 return {
  load:()=>queue(read),
  save:patch=>queue(async()=>{
   if(!patch||typeof patch!=='object'||Array.isArray(patch)||!Object.keys(patch).length
    ||Object.keys(patch).some(k=>!['profile','fpsMode'].includes(k))
    ||('profile'in patch&&!validProfile(patch.profile))||('fpsMode'in patch&&!validFpsMode(patch.fpsMode)))throw Error('Недопустимые настройки');
   const prev=await read();
   const next={schema:2,profile:prev.profile,fpsMode:prev.fpsMode,...patch};
   await write(next);return next;
  }),
  flush:()=>tail
 };
}
module.exports={settingsStore,suggestProfile,parseSettings,validFpsMode};
