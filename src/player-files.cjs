'use strict';
const fs=require('node:fs/promises');
function validProfile(p){return ['low','medium','high'].includes(p);}
async function readBounded(file,max){
 const s=await fs.lstat(file);if(!s.isFile()||s.isSymbolicLink()||s.size>max)throw Error('Недопустимый файл или размер');
 const h=await fs.open(file,'r');try{const a=await h.stat();if(!a.isFile()||a.size>max||a.dev!==s.dev||a.ino!==s.ino)throw Error('Файл изменился');const b=Buffer.alloc(a.size+1);let n=0;while(n<b.length){const r=await h.read(b,n,b.length-n,n);if(!r.bytesRead)break;n+=r.bytesRead;}if(n!==a.size||(await h.stat()).size!==a.size)throw Error('Файл изменился');return b.subarray(0,n);}finally{await h.close();}
}
module.exports={validProfile,readBounded};
