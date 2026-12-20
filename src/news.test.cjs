'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const news=require('./news-data.js'),root=path.join(__dirname,'..');
test('news entries have unique IDs, local images and full articles',()=>{
 assert(news.length>=4);assert.equal(new Set(news.map(n=>n.id)).size,news.length);
 for(const n of news){assert(n.title&&n.summary&&n.body&&n.category);assert.match(n.image,/^assets\/[a-z]+\.webp$/);assert(fs.existsSync(path.join(root,n.image)));}
});
test('news filters match categories and are present in the interface',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const n of news)assert(html.includes('data-news-filter="'+n.category+'"'));
 for(const id of ['news-prev','news-next','news-read','news-list','news-detail','fps-unlimited','fps-apply'])assert(html.includes('id="'+id+'"'));
});
