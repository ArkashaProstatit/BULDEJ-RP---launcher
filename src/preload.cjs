'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('buldejPlayer',Object.freeze({
 loadSettings:()=>ipcRenderer.invoke('player-settings-load'),
 saveSettings:p=>ipcRenderer.invoke('player-settings-save',p),
 recommended:()=>ipcRenderer.invoke('player-recommended'),
 applyFps:()=>ipcRenderer.invoke('player-fps-apply'),
 verify:()=>ipcRenderer.invoke('player-verify'),update:()=>ipcRenderer.invoke('player-update'),
 onUpdateProgress:fn=>{if(typeof fn!=='function')return ()=>{};const listener=(_,p)=>fn(p);ipcRenderer.on('player-update-progress',listener);return ()=>ipcRenderer.removeListener('player-update-progress',listener);},
 connectionLoad:()=>ipcRenderer.invoke('connection-load'),connectionSave:p=>ipcRenderer.invoke('connection-save',p),
 connectionFolder:()=>ipcRenderer.invoke('connection-folder'),connectionStatus:()=>ipcRenderer.invoke('connection-status'),
 connectionPlay:()=>ipcRenderer.invoke('connection-play'),connectionResources:()=>ipcRenderer.invoke('connection-resources'),
 windowAction:a=>ipcRenderer.invoke('player-window',a)
}));
