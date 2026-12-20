'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {settingsStore,suggestProfile,parseSettings}=require('./settings.cjs');
async function temp(fn){const d=await fs.mkdtemp(path.join(os.tmpdir(),'buldej-settings-'));try{await fn(d);}finally{await fs.rm(d,{recursive:true,force:true});}}
test('defaults and both settings survive a new store',()=>temp(async d=>{
 const s=settingsStore(d);assert.deepEqual(await s.load(),{schema:2,profile:'medium',fpsMode:'default',warning:null});
 await s.save({profile:'high'});await s.save({fpsMode:'unlimited'});
 assert.deepEqual(await settingsStore(d).load(),{schema:2,profile:'high',fpsMode:'unlimited',warning:null});
 await settingsStore(d).save({profile:'low'});assert.equal((await s.load()).fpsMode,'unlimited');
}));
test('migrates v1 without changing the original file',()=>temp(async d=>{
 const old=path.join(d,'old'),current=path.join(d,'current');await fs.mkdir(old);
 await fs.writeFile(path.join(old,'settings.json'),JSON.stringify({schema:1,profile:'high'}));
 const s=await settingsStore(current,{legacyRoot:old}).load();
 assert.equal(s.profile,'high');assert.equal(s.fpsMode,'default');assert.equal(s.schema,2);
 assert.equal(JSON.parse(await fs.readFile(path.join(old,'settings.json'))).schema,1);
 assert.equal((await settingsStore(current).load()).profile,'high');
}));
test('corruption warns without overwriting',()=>temp(async d=>{
 for(const raw of ['{bad','null',JSON.stringify({schema:3,profile:'high'}),'x'.repeat(4097)]){
  const f=path.join(d,'settings.json');await fs.writeFile(f,raw);const r=await settingsStore(d).load();
  assert.equal(r.profile,'medium');assert(r.warning);assert.equal(await fs.readFile(f,'utf8'),raw);
 }
}));
test('rejects invalid patches without changing previous settings',()=>temp(async d=>{
 const s=settingsStore(d);await s.save({profile:'high'});
 for(const patch of [null,{},'high',{profile:'constructor'},{fpsMode:'other'},{profile:'low',extra:true}])await assert.rejects(s.save(patch));
 assert.equal((await s.load()).profile,'high');
}));
test('concurrent writes preserve independent fields and clean temporary files',()=>temp(async d=>{
 const s=settingsStore(d);await Promise.all([s.save({profile:'low'}),s.save({fpsMode:'unlimited'}),s.save({profile:'high'})]);
 await s.flush();assert.deepEqual(await s.load(),{schema:2,profile:'high',fpsMode:'unlimited',warning:null});
 assert.deepEqual(await fs.readdir(d),['settings.json']);
}));
test('failed writes do not poison queue',()=>temp(async d=>{
 const s=settingsStore(d);await fs.mkdir(path.join(d,'settings.json'));await assert.rejects(s.save({profile:'low'}));
 assert.deepEqual(await fs.readdir(d),['settings.json']);await fs.rmdir(path.join(d,'settings.json'));
 await s.save({profile:'high'});assert.equal((await s.load()).profile,'high');
}));
test('recommendation boundaries and invalid input',()=>{for(const [ram,cpu,want] of [[4,4,'low'],[16,2,'low'],[8,4,'medium'],[15.9,12,'medium'],[16,8,'high'],[NaN,8,'medium'],[32,0,'medium']])assert.equal(suggestProfile(ram,cpu),want);});
test('parser rejects bad schema and values',()=>{for(const raw of ['null','[]','{"schema":1,"profile":"constructor"}','{"schema":2,"profile":"high","fpsMode":"bad"}'])assert.throws(()=>parseSettings(raw));});
