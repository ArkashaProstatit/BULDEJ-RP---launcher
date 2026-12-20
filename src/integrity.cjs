'use strict';
const path=require('node:path'),crypto=require('node:crypto');const {readBounded}=require('./player-files.cjs');const manifest=require('./ui-hashes.json');
async function verify(root){for(const [file,expected] of Object.entries(manifest)){const data=await readBounded(path.join(root,file),4*1024*1024);if(crypto.createHash('sha256').update(data).digest('hex')!==expected)return false;}return true;}
module.exports={verify};
