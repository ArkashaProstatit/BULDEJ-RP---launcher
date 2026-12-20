'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');const {verify}=require('./integrity.cjs');
test('packaged interface matches hashes',async()=>assert.equal(await verify(path.join(__dirname,'..')),true));
test('a modified file is rejected',async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'buldej-ui-'));try{for(const f of Object.keys(require('./ui-hashes.json'))){await fs.mkdir(path.dirname(path.join(root,f)),{recursive:true});await fs.copyFile(path.join(__dirname,'..',f),path.join(root,f));}await fs.appendFile(path.join(root,'index.html'),'modified');assert.equal(await verify(root),false);}finally{await fs.rm(root,{recursive:true,force:true});}});
