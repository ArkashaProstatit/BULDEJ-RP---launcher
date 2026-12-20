'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createUpdateFlow}=require('./launcher-update.cjs');
function fixture(answers=[],available=true,extra={}){
 const calls=[],u={checkForUpdates:async()=>{calls.push('check');return {isUpdateAvailable:available,updateInfo:{version:'1.6.9'}};},downloadUpdate:async()=>calls.push('download'),quitAndInstall:()=>calls.push('install'),...extra};
 return {u,calls,run:createUpdateFlow({updater:u,packaged:true,platform:'win32',ask:async(kind,version)=>{calls.push(kind+':'+version);return answers.shift();}})};
}
test('updates require explicit consent at both steps',async()=>{const f=fixture([true,true]);assert.equal(await f.run(),'installing');assert.deepEqual(f.calls,['check','download:1.6.9','download','install:1.6.9','install']);assert.equal(f.u.autoDownload,false);assert.equal(f.u.autoInstallOnAppQuit,false);});
test('declined download and installation',async()=>{const f=fixture([false]);assert.equal(await f.run(),'cancelled');assert.deepEqual(f.calls,['check','download:1.6.9']);const g=fixture([true,false]);assert.equal(await g.run(),'downloaded');assert.ok(!g.calls.includes('install'));});
test('current version does not download',async()=>{const f=fixture([],false);assert.equal(await f.run(),'current');assert.deepEqual(f.calls,['check']);});
test('errors unlock subsequent checks',async()=>{let n=0;const f=fixture([],true,{checkForUpdates:async()=>{if(!n++)throw Error('network');return {isUpdateAvailable:false};}});await assert.rejects(f.run());assert.equal(await f.run(),'current');});
test('development and concurrent requests',async()=>{const f=fixture();assert.equal(await createUpdateFlow({updater:f.u,ask:()=>{},packaged:false,platform:'win32'})(),'development');let resolve;f.u.checkForUpdates=()=>new Promise(r=>resolve=r);const p=f.run();assert.equal(await f.run(),'busy');resolve({isUpdateAvailable:false});assert.equal(await p,'current');});
