'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {createUpdateFlow,normalizeProgress}=require('./launcher-update.cjs');
test('download progress uses actual bytes and decimal MB/s',()=>{
 const p=normalizeProgress({transferred:2500000,total:10000000,bytesPerSecond:1250000});
 assert.equal(p.percent,25);assert.match(p.speedText,/1[,.]25 МБ\/с/);assert.match(p.sizeText,/2[,.]5 \/ 10 МБ/);
});
test('missing and invalid download measurements do not invent values',()=>{
 assert.equal(normalizeProgress(null).percent,null);assert.equal(normalizeProgress({bytesPerSecond:NaN}).speedText,'— МБ/с');
 assert.equal(normalizeProgress({transferred:20,total:10}).percent,100);assert.equal(normalizeProgress({percent:-1}).percent,null);
});
test('real updater events are forwarded only during download and listener is removed',async()=>{
 const u=new EventEmitter(),events=[],asks=[];u.checkForUpdates=async()=>({isUpdateAvailable:true,updateInfo:{version:'1.6.13'}});
 u.downloadUpdate=async()=>u.emit('download-progress',{transferred:1000000,total:2000000,bytesPerSecond:500000});u.quitAndInstall=()=>{};
 const run=createUpdateFlow({updater:u,packaged:true,platform:'win32',onProgress:p=>events.push(p),ask:async k=>{asks.push(k);return k==='download';}});
 assert.equal(await run(),'downloaded');assert.deepEqual(asks,['download','install']);assert.deepEqual(events.map(x=>x.phase),['start','progress','complete']);
 assert.equal(events[1].percent,50);assert.match(events[1].speedText,/0[,.]5 МБ\/с/);assert.equal(u.listenerCount('download-progress'),0);
});
test('failed download closes progress and releases listener',async()=>{
 const u=new EventEmitter(),events=[];u.checkForUpdates=async()=>({isUpdateAvailable:true,updateInfo:{version:'1.6.13'}});
 u.downloadUpdate=async()=>{throw Error('network')};const run=createUpdateFlow({updater:u,packaged:true,platform:'win32',ask:async()=>true,onProgress:p=>events.push(p.phase)});
 await assert.rejects(run(),/network/);assert.deepEqual(events,['start','error']);assert.equal(u.listenerCount('download-progress'),0);
});
test('stable updater accepts valid version and keeps prereleases disabled',async()=>{
 const u={checkForUpdates:async()=>({isUpdateAvailable:true,updateInfo:{version:'1.6.4'}}),downloadUpdate:async()=>{},quitAndInstall:()=>{}};
 const run=createUpdateFlow({updater:u,packaged:true,platform:'win32',ask:async()=>true});assert.equal(await run(),'installing');assert.equal(u.allowPrerelease,false);
});
