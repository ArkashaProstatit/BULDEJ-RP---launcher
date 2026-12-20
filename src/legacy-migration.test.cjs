'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const root=path.join(__dirname,'..');
const {settingsStore}=require(path.join(root,'src/settings.cjs'));
const {store}=require(path.join(root,'src/connection.cjs'));
async function fixture(fn){const d=await fs.mkdtemp(path.join(os.tmpdir(),'buldej-migrate-'));try{
 const old=path.join(d,'old'),current=path.join(d,'new');await fs.mkdir(old);
 const data={nick:'Test_Player',dir:path.join(d,'game'),preset:'high',fps:90,closeOnLaunch:false,graphics:{},voice:{}};
 await fs.writeFile(path.join(old,'settings.json'),JSON.stringify(data));await fn({d,old,current,data});
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(old,'settings.json'),'utf8')),data);
}finally{await fs.rm(d,{recursive:true,force:true});}}
test('legacy launcher preferences and connection migrate without changing original',()=>fixture(async({old,current,data})=>{
 assert.equal((await settingsStore(current,{legacyRoot:old}).load()).profile,'high');
 assert.deepEqual(await store(current,{legacyRoot:old}).load(),{nick:data.nick,dir:data.dir});
 assert.deepEqual(await store(current,{legacyRoot:old}).load(),{nick:data.nick,dir:data.dir});
}));
test('existing new settings take precedence over legacy',()=>fixture(async({old,current,d})=>{
 await settingsStore(current).save({profile:'low'});await store(current).save({nick:'Other_Player',dir:path.join(d,'other')});
 assert.equal((await settingsStore(current,{legacyRoot:old}).load()).profile,'low');
 assert.equal((await store(current,{legacyRoot:old}).load()).nick,'Other_Player');
}));
test('invalid legacy connection is never written',()=>fixture(async({old,current})=>{
 await fs.writeFile(path.join(old,'settings.json'),'{"nick":"bad","dir":"relative","preset":"high"}');
 assert.deepEqual(await store(current,{legacyRoot:old}).load(),{nick:'',dir:''});
 await assert.rejects(fs.access(path.join(current,'connection.json')));
 // Restore the fixture before its preservation check.
 await fs.writeFile(path.join(old,'settings.json'),JSON.stringify({nick:'Test_Player',dir:path.join(path.dirname(old),'game'),preset:'high',fps:90,closeOnLaunch:false,graphics:{},voice:{}}));
}));