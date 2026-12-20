'use strict';
// All downloads and installations require an explicit user decision.
function createUpdateFlow({updater, ask, packaged, platform}) {
 let active=false;
 updater.autoDownload=false;
 updater.autoInstallOnAppQuit=false;
 updater.allowPrerelease=false;
 return async function run(){
  if(!packaged || platform!=='win32') return 'development';
  if(active) return 'busy';
  active=true;
  try {
   const result=await updater.checkForUpdates();
   if(!result || !result.isUpdateAvailable) return 'current';
   const version=result.updateInfo && result.updateInfo.version;
   if(typeof version!=='string' || !/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)) throw Error('version');
   if(!await ask('download',version)) return 'cancelled';
   await updater.downloadUpdate();
   if(!await ask('install',version)) return 'downloaded';
   updater.quitAndInstall(false,true);
   return 'installing';
  } finally {active=false;}
 };
}
module.exports={createUpdateFlow};
