const {test} = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
const crypto = require('node:crypto'), {validate, source, manifest, sync} = require('./client-files.cjs');
const keys = crypto.generateKeyPairSync('ed25519');
const cfg = {clientBaseUrl:'https://example.invalid/releases/',clientPublicKey:keys.publicKey.export({type:'spki',format:'pem'})};
const data = Buffer.from('resource');
const item = {path:'buldej/test.txt',asset:'test.txt',size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')};
const m = {schema:1,version:'test',files:[item]};
test('rejects unsafe paths, duplicates and insecure source',()=>{
  for (const p of ['buldej/../gta_sa.exe','gta_sa.exe','buldej/CON.txt','buldej/a:stream','buldej/.hidden'])
    assert.throws(()=>validate({...m,files:[{...item,path:p}]}));
  assert.throws(()=>validate({...m,files:[item,item]}));
  assert.throws(()=>source('http://example.invalid/',cfg.clientPublicKey));
});
test('verifies signed manifest and rejects tampering',async()=>{
  const bytes=Buffer.from(JSON.stringify(m)), sig=crypto.sign(null,bytes,keys.privateKey);
  const get=async url=>new Response(url.endsWith('.sig')?sig:bytes);
  assert.deepEqual(await manifest(get,cfg),m);
  await assert.rejects(manifest(async url=>new Response(url.endsWith('.sig')?Buffer.alloc(64):bytes),cfg));
});
test('installs, verifies, backs up and rejects corrupt downloads',async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'buldej-resource-'));
  try {
    const get=async()=>new Response(data);
    assert.equal((await sync(root,m,false)).missing,1);
    await sync(root,m,true,()=>{},get,cfg);
    assert.equal((await sync(root,m,false)).missing,0);
    const dest=path.join(root,item.path);
    await fs.writeFile(dest,'old');
    await assert.rejects(sync(root,m,true,()=>{},async()=>new Response('bad'),cfg));
    assert.equal(await fs.readFile(dest,'utf8'),'old');
    await sync(root,m,true,()=>{},get,cfg);
    assert.equal(await fs.readFile(dest,'utf8'),'resource');
    assert.equal((await fs.readdir(path.dirname(dest))).filter(n=>n.endsWith('.bak')).length,1);
  } finally {await fs.rm(root,{recursive:true,force:true});}
});
test('rejects junctions in managed paths',async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'buldej-link-'));
  try {
    await fs.symlink(os.tmpdir(),path.join(root,'buldej'),'junction');
    await assert.rejects(sync(root,m,false));
  } finally {await fs.rm(root,{recursive:true,force:true});}
});
