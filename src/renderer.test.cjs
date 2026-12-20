'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const read=name=>fs.readFileSync(path.join(root,'src',name),'utf8');
class Element{
 constructor(){this.dataset={};this.attrs={};this.children=[];this.hidden=false;this.disabled=false;this.checked=false;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 append(...items){this.children.push(...items);}
 replaceChildren(...items){this.children=items;}
 showModal(){this.open=true;}
 close(){this.open=false;}
 removeAttribute(k){delete this.attrs[k];}
}
function mount(saved){
 const ids=new Map(),groups={'[data-profile]':[],'[data-back]':[],'[data-news-filter]':[]};
 for(const m of html.matchAll(/<([a-z][\w-]*)\b([^>]*)>/gi)){
  const attrs={};
  for(const a of m[2].matchAll(/(?:^|\s)([\w-]+)(?:="([^"]*)")?/g))attrs[a[1]]=a[2]??'';
  if(!attrs.id&&!('data-back'in attrs)&&!('data-profile'in attrs)&&!('data-news-filter'in attrs))continue;
  const el=new Element();el.hidden='hidden'in attrs;el.disabled='disabled'in attrs;
  if(attrs.id){assert(!ids.has(attrs.id),'duplicate id '+attrs.id);ids.set(attrs.id,el);}
  if('data-profile'in attrs){el.dataset.profile=attrs['data-profile'];groups['[data-profile]'].push(el);}
  if('data-back'in attrs)groups['[data-back]'].push(el);
  if('data-news-filter'in attrs){el.dataset.newsFilter=attrs['data-news-filter'];groups['[data-news-filter]'].push(el);}
 }
 const document={getElementById(id){assert(ids.has(id),'missing id '+id);return ids.get(id);},
  querySelectorAll(selector){assert(selector in groups);return groups[selector];},createElement(){return new Element();}};
 let progress;const api={onUpdateProgress:fn=>{progress=fn;},loadSettings:async()=>({...saved}),saveSettings:async patch=>Object.assign(saved,patch),
  recommended:async()=>'low',applyFps:async()=>({status:'applied'})};
 const context={document,buldejPlayer:api};context.window=context;
 vm.createContext(context);vm.runInContext(read('news-data.js'),context);vm.runInContext(read('renderer.js'),context);
 return {get:id=>document.getElementById(id),groups,progress:p=>progress(p)};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('renderer restores saved preferences on reopening',async()=>{
 const saved={profile:'medium',fpsMode:'default'};
 let ui=mount(saved);await settle();
 await ui.groups['[data-profile]'][2].onclick();
 ui.get('fps-unlimited').checked=true;await ui.get('fps-unlimited').onchange();
 assert.deepEqual(saved,{profile:'high',fpsMode:'unlimited'});
 ui=mount(saved);await settle();
 assert.equal(ui.get('fps-unlimited').checked,true);
 assert.equal(ui.groups['[data-profile]'][2].attrs['aria-pressed'],'true');
 await ui.get('fps-apply').onclick();assert.match(ui.get('fps-status').textContent,/применена/);
});
test('news carousel, filters and article navigation',async()=>{
 const ui=mount({profile:'medium',fpsMode:'default'});await settle();
 const first=ui.get('news-title').textContent;ui.get('news-next').onclick();
 assert.notEqual(ui.get('news-title').textContent,first);ui.get('news-prev').onclick();
 assert.equal(ui.get('news-title').textContent,first);
 ui.groups['[data-news-filter]'][3].onclick();assert.equal(ui.get('news-list').children.length,1);
 ui.get('news-list').children[0].children[3].onclick();
 assert.equal(ui.get('news-detail').hidden,false);ui.get('detail-back').onclick();
 assert.equal(ui.get('news-page').hidden,false);
});

test('download dialog shows real progress and may be hidden without stopping',async()=>{const ui=mount({profile:'medium',fpsMode:'default'});await settle();ui.progress({phase:'start',version:'1.6.13'});assert.equal(ui.get('update-download').open,true);ui.progress({phase:'progress',percent:25,speedText:'1,25 МБ/с',sizeText:'2,5 / 10 МБ'});assert.equal(ui.get('download-progress').value,25);assert.equal(ui.get('download-speed').textContent,'1,25 МБ/с');ui.get('download-hide').onclick();assert.equal(ui.get('update-download').open,false);ui.progress({phase:'complete'});assert.equal(ui.get('update-download').open,false);});
