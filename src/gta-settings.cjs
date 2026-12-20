'use strict';
// GTA SA PC settings v6. Only the known serialized tail is modified.
// Layout reference: gta-reversed MenuManager::SaveSettings and MenuManager.h.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {readBounded}=require('./player-files.cjs');
const MAX_SIZE=1024*1024;
const bool=b=>b===0||b===1;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function setFrameLimiter(raw,enabled){
 if(!Buffer.isBuffer(raw)||typeof enabled!=='boolean'||raw.length<128||raw.length>MAX_SIZE||raw.readUInt32LE(0)!==6)throw Error('unsupported');
 const n=raw.length,flag=n-31;
 // Check the v6 markers and serialized boolean fields before touching the file.
 if(raw[n-38]!==0x54||raw[n-17]!==0x1d||raw[n-1]!==0x5f
  ||!bool(raw[flag-2])||!bool(raw[flag-1])||!bool(raw[flag])
  ||raw[flag+5]>1||raw[flag+6]>6||!bool(raw[flag+7])
  ||raw.readInt32LE(flag+8)<0||raw.readInt32LE(flag+8)>2
  ||raw[flag+12]>2||!bool(raw[flag+13])
  ||Array.from(raw.subarray(n-16,n-9)).some(b=>!bool(b)))throw Error('unsupported');
 const result=Buffer.from(raw);result[flag]=enabled?1:0;return result;
}
async function applyFrameLimiter(file,enabled){
 let raw;
 try{raw=await readBounded(file,MAX_SIZE);}catch(e){return {status:e.code==='ENOENT'?'missing':'unreadable'};}
 let out;try{out=setFrameLimiter(raw,enabled);}catch{return {status:'unsupported'};}
 if(raw.equals(out))return {status:'unchanged'};
 const backup=file+'.buldej-'+hash(raw).slice(0,16)+'.bak';
 const tmp=path.join(path.dirname(file),'.buldej-'+crypto.randomUUID()+'.tmp');
 let h;
 try{
  try{h=await fs.open(backup,'wx',0o600);await h.writeFile(raw);await h.sync();await h.close();h=null;}
  catch(e){if(h){await h.close();h=null;}if(e.code!=='EEXIST'||!(await readBounded(backup,MAX_SIZE)).equals(raw))throw e;}
  h=await fs.open(tmp,'wx',0o600);await h.writeFile(out);await h.sync();await h.close();h=null;
  if(!(await readBounded(file,MAX_SIZE)).equals(raw))return {status:'changed'};
  await fs.rename(tmp,file);return {status:'applied'};
 }catch{return {status:'unreadable'};}
 finally{if(h)await h.close();await fs.rm(tmp,{force:true}).catch(()=>{});}
}
module.exports={setFrameLimiter,applyFrameLimiter};
