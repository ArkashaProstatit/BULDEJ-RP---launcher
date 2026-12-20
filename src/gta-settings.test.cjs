'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {setFrameLimiter,applyFrameLimiter}=require('./gta-settings.cjs');
// Synthetic v6 fixture with the documented serialized tail.
function fixture(){
 const b=Buffer.alloc(512);b.writeUInt32LE(6,0);const n=b.length;
 b[n-38]=0x54;b[n-31]=1;b[n-17]=0x1d;b[n-1]=0x5f;return b;
}
test('only the frame limiter byte changes and can be restored',()=>{
 const b=fixture(),out=setFrameLimiter(b,false);
 assert.equal(out.length,b.length);assert.equal(out[b.length-31],0);
 assert.equal(b[b.length-31],1);
 assert.equal([...out].filter((v,i)=>v!==b[i]).length,1);assert.deepEqual(setFrameLimiter(out,true),b);
});
test('unknown or corrupt files are rejected',()=>{
 for(const offset of [0,512-38,512-31,512-17,511]){
  const b=fixture();b[offset]=255;assert.throws(()=>setFrameLimiter(b,false));
 }
 assert.throws(()=>setFrameLimiter(Buffer.alloc(4),true));assert.throws(()=>setFrameLimiter(fixture(),'false'));
});
test('application backs up original, restores and handles unsupported files',async()=>{
 const d=await fs.mkdtemp(path.join(os.tmpdir(),'buldej-gta-')),file=path.join(d,'gta_sa.set'),b=fixture();
 try{
  assert.equal((await applyFrameLimiter(file,false)).status,'missing');
  await fs.writeFile(file,b);assert.equal((await applyFrameLimiter(file,false)).status,'applied');
  const bak=(await fs.readdir(d)).find(n=>n.endsWith('.bak'));assert(bak);
  assert.deepEqual(await fs.readFile(path.join(d,bak)),b);
  assert.equal((await applyFrameLimiter(file,false)).status,'unchanged');
  assert.equal((await applyFrameLimiter(file,true)).status,'applied');assert.deepEqual(await fs.readFile(file),b);
  await fs.writeFile(file,'unknown');assert.equal((await applyFrameLimiter(file,false)).status,'unsupported');
  assert.equal(await fs.readFile(file,'utf8'),'unknown');
 }finally{await fs.rm(d,{recursive:true,force:true});}
});
test('symbolic links are not modified',async()=>{
 if(process.platform==='win32')return;
 const d=await fs.mkdtemp(path.join(os.tmpdir(),'buldej-gta-link-'));
 try{const target=path.join(d,'target'),link=path.join(d,'gta_sa.set');await fs.writeFile(target,fixture());await fs.symlink(target,link);
 assert.equal((await applyFrameLimiter(link,false)).status,'unreadable');assert.deepEqual(await fs.readFile(target),fixture());}
 finally{await fs.rm(d,{recursive:true,force:true});}
});
