'use strict';
const {app,BrowserWindow,ipcMain,dialog,screen}=require('electron');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {settingsStore,suggestProfile}=require('./settings.cjs');
const {fitWindow}=require('./runtime-config.cjs');
app.setName('BULDEJ ROLE PLAY');
const appData=app.getPath('appData');
const userData=path.join(appData,'BULDEJ ROLE PLAY DEPLOY Preview');
fs.mkdirSync(userData,{recursive:true});
app.setPath('userData',userData);
let w=null,store,closing=false;
const entry=path.join(__dirname,'../index.html');
function trusted(e){return w&&!w.isDestroyed()&&e.sender===w.webContents&&e.senderFrame&&e.senderFrame===w.webContents.mainFrame&&e.senderFrame.url===pathToFileURL(entry).href;}
function handle(channel,fn){ipcMain.handle(channel,async(e,...args)=>{if(!trusted(e))throw Error('Недопустимый источник IPC');try{return await fn(...args);}catch{throw Error('Не удалось выполнить действие');}});}
const single=app.requestSingleInstanceLock();
if(!single)app.quit();else{
 app.on('second-instance',()=>{if(w&&!w.isDestroyed()){if(w.isMinimized())w.restore();w.focus();}});
 app.whenReady().then(async()=>{
  store=settingsStore(userData,{legacyRoot:path.join(appData,'buldej-launcher')});
  w=new BrowserWindow({...fitWindow(screen.getPrimaryDisplay().workAreaSize),frame:false,autoHideMenuBar:false,backgroundColor:'#171121',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webviewTag:false,devTools:false}});
  w.removeMenu();
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  w.webContents.on('will-navigate',e=>e.preventDefault());
  w.webContents.on('will-attach-webview',e=>e.preventDefault());
  w.webContents.session.setPermissionRequestHandler((_,__,cb)=>cb(false));
  w.webContents.session.setPermissionCheckHandler(()=>false);
  w.on('close',e=>{if(closing||!store)return;e.preventDefault();closing=true;store.flush().finally(()=>{if(w&&!w.isDestroyed())w.close();});});
  w.on('closed',()=>{w=null;});
  await w.loadFile(entry);
 }).catch(()=>app.quit());
}
app.on('window-all-closed',()=>app.quit());
handle('player-recommended',()=>suggestProfile(os.totalmem()/1073741824,os.cpus().length));
handle('player-settings-load',()=>store.load());
handle('player-settings-save',p=>store.save(p));
handle('player-window',action=>{if(action==='minimize')w.minimize();else if(action==='close')w.close();else throw Error('Недопустимое действие');return true;});
handle('player-fps-apply',async()=>{
 if(process.platform!=='win32')return {status:'platform'};
 const s=await store.load();
 if(s.warning)return {status:'settings'};
 const answer=await dialog.showMessageBox(w,{type:'question',title:'Настройки GTA',message:'Закрой GTA San Andreas перед применением. Лаунчер сохранит резервную копию файла настроек игры.',buttons:['Применить','Отмена'],defaultId:1,cancelId:1,noLink:true});
 if(answer.response!==0)return {status:'cancelled'};
 const {execFile}=require('node:child_process'),{promisify}=require('node:util');
 try{
  const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','tasklist.exe');
  const {stdout}=await promisify(execFile)(exe,['/FI','IMAGENAME eq gta_sa.exe','/FO','CSV','/NH'],{windowsHide:true,timeout:5000,maxBuffer:128*1024});
  if(/^"gta_sa\.exe",/im.test(stdout))return {status:'running'};
 }catch{return {status:'process-check'};}
 const file=path.join(app.getPath('documents'),'GTA San Andreas User Files','gta_sa.set');
 return require('./gta-settings.cjs').applyFrameLimiter(file,s.fpsMode!=='unlimited');
});
let verifying=false;
handle('player-verify',async()=>{if(verifying)return 'busy';verifying=true;try{if(!await require('./integrity.cjs').verify(path.dirname(entry)))return 'invalid';return await require('./core-install.cjs').install(app.getPath('userData'),require('./core-policy.json'));}catch{return 'invalid';}finally{verifying=false;}});
let updateFlow;
handle('player-update',async()=>{
 if(require('../package.json').version.includes('-'))return 'development';
 if(!app.isPackaged || process.platform!=='win32') return 'development';
 if(!updateFlow){
  const {autoUpdater}=require('electron-updater');autoUpdater.on('error',()=>{});
  updateFlow=require('./launcher-update.cjs').createUpdateFlow({
   updater:autoUpdater,packaged:app.isPackaged,platform:process.platform,
   onProgress:p=>{if(w&&!w.isDestroyed()&&!w.webContents.isDestroyed())w.webContents.send('player-update-progress',p);},
   ask:async(kind,version)=>{
    const r=await dialog.showMessageBox(w,{type:'question',title:'BULDEJ ROLE PLAY',
     message:kind==='download'?'Доступна версия '+version+'. Скачать обновление?':'Установить обновление и перезапустить лаунчер?',
     buttons:kind==='download'?['Скачать','Отмена']:['Установить','Отмена'],defaultId:1,cancelId:1,noLink:true});
    return r.response===0;
   }
  });
 }
 try{return await updateFlow();}catch{return 'error';}
});

const connection=require('./connection.cjs');
const connectionStore=connection.store(userData,{legacyRoot:path.join(appData,'buldej-launcher')});
handle('connection-load',()=>connectionStore.load());
handle('connection-save',p=>connectionStore.save(p));
handle('connection-folder',async()=>{const r=await dialog.showOpenDialog(w,{properties:['openDirectory'],title:'Выберите папку GTA San Andreas'});return r.canceled?'':r.filePaths[0];});
handle('connection-status',()=>connection.query());
handle('connection-play',async()=>{
 if(process.platform!=='win32')return false;
 await connection.gameClosed();
 const s=await connectionStore.load();const {executable,args}=await connection.ready(s);
 const child=require('node:child_process').spawn(executable,args,{cwd:path.dirname(executable),detached:true,stdio:'ignore',windowsHide:false});
 await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject)});child.unref();return true;
});
handle('connection-resources',async()=>{
 if(!await require('./integrity.cjs').verify(path.dirname(entry)))throw Error('UI integrity');
 const s=await connectionStore.load();connection.validate(s);
 if(!connection.config.clientBaseUrl||!connection.config.clientPublicKey)return 'unconfigured';
 const m=await connection.resources.manifest();
 const state=await connection.resources.sync(s.dir,m,false);
 if(!state.missing)return 'verified';
 const r=await dialog.showMessageBox(w,{type:'question',message:'Скачать недостающие файлы BULDEJ?',buttons:['Скачать','Отмена'],defaultId:1,cancelId:1});
 if(r.response!==0)return 'cancelled';
 await connection.gameClosed();
 await connection.resources.sync(s.dir,m,true);return 'installed';
});
