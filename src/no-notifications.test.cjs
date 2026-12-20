'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
test('notifications panel is absent; update check remains available',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const js=fs.readFileSync(path.join(root,'src/renderer.js'),'utf8');
 assert(!/id="(?:notifications|notice-panel)"/.test(html));
 assert(!/\$\('(notifications|notice-panel)'\)/.test(js));
 assert.match(html,/id="launcher-update"/);
});
