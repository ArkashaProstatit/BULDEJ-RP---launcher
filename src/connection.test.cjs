'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {validate,store,ready}=require('./connection.cjs');
test('connection settings validate and survive restart',async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'buldej-conn-'));try{
 const s={nick:'Arkasha_Prostatit',dir:path.resolve(root,'game')};assert.throws(()=>validate({...s,nick:'bad'}));
 await store(root).save(s);assert.deepEqual(await store(root).load(),s);
}finally{await fs.rm(root,{recursive:true,force:true});}});
test('launch requires game, open.mp and online server',async()=>{const s={nick:'Arkasha_Prostatit',dir:path.resolve('.')};
 const deps={inspect:async()=>({gta:true}),launcher:async()=>'/test/omp-launcher.exe',query:async()=>({online:true}),config:{host:'127.0.0.1'}};
 assert((await ready(s,deps)).args.includes(s.nick));
 await assert.rejects(ready(s,{...deps,inspect:async()=>({gta:false})}));
 await assert.rejects(ready(s,{...deps,query:async()=>({online:false})}));
 await assert.rejects(ready(s,{...deps,config:{host:'192.0.2.1'}}));
});
