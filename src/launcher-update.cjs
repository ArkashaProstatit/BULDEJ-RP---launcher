'use strict';
// Downloads and installations require an explicit user decision.
const decimal=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
function normalizeProgress(p={}){
 if(!p||typeof p!=='object')p={};
 const nonnegative=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
 const transferred=nonnegative(p.transferred),total=nonnegative(p.total),rate=nonnegative(p.bytesPerSecond);
 const percent=total>0&&transferred!==null?Math.min(100,transferred/total*100):nonnegative(p.percent);
 const size=v=>v===null?'—':decimal.format(v/1000000);
 return {percent:percent===null?null:Math.min(100,percent),speedText:rate===null?'— МБ/с':decimal.format(rate/1000000)+' МБ/с',
  sizeText:size(transferred)+' / '+size(total)+' МБ'};
}
function createUpdateFlow({updater,ask,packaged,platform,onProgress=()=>{}}){
 let active=false;
 updater.autoDownload=false;updater.autoInstallOnAppQuit=false;updater.allowPrerelease=false;
 return async function run(){
  if(!packaged||platform!=='win32')return 'development';
  if(active)return 'busy';active=true;
  try{
   const result=await updater.checkForUpdates();
   if(!result||!result.isUpdateAvailable)return 'current';
   const version=result.updateInfo&&result.updateInfo.version;
   if(typeof version!=='string'||!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version))throw Error('version');
   if(!await ask('download',version))return 'cancelled';
   const progress=p=>onProgress({phase:'progress',...normalizeProgress(p)});
   if(typeof updater.on==='function')updater.on('download-progress',progress);
   onProgress({phase:'start',version});
   try{await updater.downloadUpdate();onProgress({phase:'complete'});}
   catch(e){onProgress({phase:'error'});throw e;}
   finally{if(typeof updater.removeListener==='function')updater.removeListener('download-progress',progress);}
   if(!await ask('install',version))return 'downloaded';
   updater.quitAndInstall(false,true);return 'installing';
  }finally{active=false;}
 };
}
module.exports={createUpdateFlow,normalizeProgress};
