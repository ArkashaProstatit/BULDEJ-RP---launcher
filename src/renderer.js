'use strict';
const api=window.buldejPlayer,$=id=>document.getElementById(id);
const buttons=[...document.querySelectorAll('[data-profile]')],auto=$('auto'),status=$('settings-status');
const fps=$('fps-unlimited'),apply=$('fps-apply'),fpsStatus=$('fps-status');
let busy=false,settings={profile:'medium',fpsMode:'default'},newsIndex=0,filter='Все',detailOrigin='news-page';
const pages=['home','settings','servers','news-page','news-detail'];
const navs={'home':'nav-home','servers':'nav-servers','news-page':'nav-news','news-detail':'nav-news'};
function show(page){
 for(const p of pages)$(p).hidden=p!==page;
 for(const n of ['nav-home','nav-servers','nav-news'])$(n).setAttribute('aria-pressed','false');
 if(navs[page])$(navs[page]).setAttribute('aria-pressed','true');
}
for(const [p,n] of Object.entries(navs))if(p!=='news-detail')$(n).onclick=()=>show(p);
$('settings-button').onclick=()=>show('settings');$('news-open').onclick=()=>show('news-page');
$('server-details').onclick=()=>show('servers');document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>show('home'));
function message(title,body){$('message-title').textContent=title;$('message-text').textContent=body;$('message').showModal();}
$('verify').onclick=async()=>{
 if(!api){message('Проверить файлы','Проверка доступна в приложении.');return;}
 const b=$('verify');if(b.disabled)return;b.disabled=true;
 try{const result=await api.verify();const messages={unconfigured:'Файлы интерфейса проверены. Игровой пакет ещё не подключён.',missing:'Файлы интерфейса проверены. Игровой пакет недоступен.',installed:'Подписанный тестовый пакет сохранён. Запуск игры пока недоступен.',verified:'Подписанный тестовый пакет проверен. Запуск игры пока недоступен.',invalid:'Не удалось подтвердить целостность файлов.',busy:'Проверка уже выполняется.'};message('Проверить файлы',messages[result]||messages.invalid);}
 catch{message('Проверить файлы','Не удалось проверить файлы лаунчера.');}finally{b.disabled=false;}
};
if(api&&api.onUpdateProgress)api.onUpdateProgress(p=>{
 const box=$('update-download');
 if(p.phase==='start'){
  $('download-progress').value=0;$('download-size').textContent='— / — МБ';$('download-speed').textContent='— МБ/с';
  $('download-version').textContent='Версия '+p.version;$('update-status').textContent='Загрузка…';
  if(!box.open)box.showModal();
 }else if(p.phase==='progress'){
  if(p.percent===null)$('download-progress').removeAttribute('value');else $('download-progress').value=p.percent;
  $('download-size').textContent=p.sizeText;$('download-speed').textContent=p.speedText;
  $('update-status').textContent='Загрузка · '+p.speedText;
 }else if(p.phase==='complete'||p.phase==='error'){if(box.open)box.close();}
});
$('download-hide').onclick=()=>{if($('update-download').open)$('update-download').close();};
$('launcher-update').onclick=async()=>{
 const b=$('launcher-update');if(b.disabled)return;
 if(!api){message('Обновление лаунчера','Проверка доступна в приложении.');return;}
 b.disabled=true;$('update-status').textContent='Проверка…';
 try{const r=await api.update();const labels={development:'Проверка доступна в установленной версии.',busy:'Проверка уже выполняется.',current:'Установлена актуальная версия.',cancelled:'Загрузка отменена.',downloaded:'Обновление загружено. Для установки повторите проверку.',installing:'Установка началась.',error:'Не удалось проверить или загрузить обновление.'};
 const text=labels[r]||labels.error;$('update-status').textContent=text;message('Обновление лаунчера',text);}
 catch{$('update-status').textContent='Ошибка проверки';message('Обновление лаунчера','Не удалось проверить обновление.');}finally{b.disabled=false;}
};
$('minimize').onclick=()=>api?api.windowAction('minimize').catch(()=>{}):message('Предпросмотр','Сворачивание доступно в приложении.');
$('close').onclick=()=>api?api.windowAction('close').catch(()=>{}):message('Предпросмотр','Закройте вкладку браузера.');
function renderSettings(){
 for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.profile===settings.profile));
 fps.checked=settings.fpsMode==='unlimited';
}
function lock(v){busy=v;auto.disabled=v||!api;fps.disabled=v||!api;apply.disabled=v||!api;buttons.forEach(b=>b.disabled=v||!api);}
async function save(patch){
 if(busy||!api)return;lock(true);
 try{settings=await api.saveSettings(patch);status.textContent='Настройки сохранены.';}
 catch{status.textContent='Не удалось сохранить настройки.';fpsStatus.textContent='Изменения не сохранены.';}
 finally{renderSettings();lock(false);}
}
for(const b of buttons)b.onclick=()=>save({profile:b.dataset.profile});
auto.onclick=async()=>{
 if(busy||!api)return;lock(true);
 try{const p=await api.recommended();settings=await api.saveSettings({profile:p});status.textContent='Рекомендуемые настройки сохранены.';}
 catch{status.textContent='Не удалось подобрать настройки.';}finally{renderSettings();lock(false);}
};
fps.onchange=()=>save({fpsMode:fps.checked?'unlimited':'default'});
apply.onclick=async()=>{
 if(busy||!api)return;lock(true);fpsStatus.textContent='Проверка файла GTA…';
 const labels={applied:'Настройка применена. Резервная копия сохранена.',unchanged:'В GTA уже установлено выбранное значение.',cancelled:'Изменение отменено.',running:'Закрой GTA и повтори попытку.',missing:'Файл GTA не найден. Сначала запусти и закрой игру.',unsupported:'Формат файла GTA не поддерживается. Файл не изменён.',unreadable:'Не удалось безопасно изменить файл. Проверь доступ к папке.',changed:'Файл изменился во время проверки. Повтори попытку.',platform:'Доступно на Windows.',settings:'Сначала проверь сохранённые настройки.','process-check':'Не удалось проверить, закрыта ли GTA.'};
 try{const r=await api.applyFps();fpsStatus.textContent=labels[r.status]||labels.unreadable;}
 catch{fpsStatus.textContent=labels.unreadable;}finally{lock(false);}
};
renderSettings();lock(true);
if(api){api.loadSettings().then(s=>{settings=s;renderSettings();if(s.warning)status.textContent=s.warning;}).catch(()=>{status.textContent='Не удалось загрузить настройки.';}).finally(()=>lock(false));}
else lock(false);

// The news feed is bundled locally and remains available offline.
const news=window.BuldejNews;
function openDetail(item,origin){
 detailOrigin=origin;$('detail-category').textContent=item.category;$('detail-title').textContent=item.title;
 $('detail-image').src=item.image;$('detail-body').textContent=item.body;show('news-detail');
}
function homeNews(){
 const n=news[newsIndex];$('news-image').src=n.image;$('news-category').textContent=n.category;
 $('news-title').textContent=n.title;$('news-summary').textContent=n.summary;
 $('news-position').textContent=(newsIndex+1)+' / '+news.length;
 $('news-read').onclick=()=>openDetail(n,'home');
}
$('news-prev').onclick=()=>{newsIndex=(newsIndex+news.length-1)%news.length;homeNews();};
$('news-next').onclick=()=>{newsIndex=(newsIndex+1)%news.length;homeNews();};
function listNews(){
 const list=$('news-list');list.replaceChildren();
 for(const item of news.filter(n=>filter==='Все'||n.category===filter)){
  const card=document.createElement('article');card.className='glass';
  const tag=document.createElement('span');tag.className='tag';tag.textContent=item.category;
  const title=document.createElement('h3');title.textContent=item.title;
  const summary=document.createElement('p');summary.textContent=item.summary;
  const read=document.createElement('button');read.textContent='Читать';read.onclick=()=>openDetail(item,'news-page');
  card.append(tag,title,summary,read);list.append(card);
 }
}
document.querySelectorAll('[data-news-filter]').forEach(b=>b.onclick=()=>{
 filter=b.dataset.newsFilter;document.querySelectorAll('[data-news-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));listNews();
});
$('detail-back').onclick=()=>show(detailOrigin);
homeNews();listNews();

if(api?.connectionLoad){
 const nick=$('connection-nick'),dir=$('connection-dir'),play=$('play'),note=$('connection-status');
 let online=false,configured=false,working=false;
 const updateButton=()=>{play.disabled=!online||!configured||working;};
 const load=async()=>{try{const v=await api.connectionLoad();nick.value=v.nick;dir.value=v.dir;configured=!!(v.nick&&v.dir);}catch{}updateButton();};
 const ping=async()=>{try{const r=await api.connectionStatus();online=!!r.online;
  document.querySelector('.server-state').textContent=online?'В сети':'Не в сети';
  document.querySelector('.server-ping').textContent=online?r.ping+' мс':'— мс';
 }catch{online=false;}updateButton();};
 $('connection-folder').onclick=async()=>{try{const p=await api.connectionFolder();if(p)dir.value=p;}catch{note.textContent='Не удалось выбрать папку.';}};
 $('connection-save').onclick=async()=>{try{await api.connectionSave({nick:nick.value,dir:dir.value});configured=true;note.textContent='Настройки сохранены.';}catch{configured=false;note.textContent='Проверьте имя и папку игры.';}updateButton();};
 play.onclick=async()=>{working=true;updateButton();try{await api.connectionPlay();}catch{message('Запуск','Проверьте имя, папку GTA, open.mp Launcher и доступность сервера.');}finally{working=false;updateButton();}};
 $('verify').onclick=async()=>{try{const r=await api.connectionResources();message('Проверка ресурсов',({unconfigured:'Каталог подписанных ресурсов ещё не настроен.',verified:'Ресурсы проверены.',installed:'Ресурсы обновлены.',cancelled:'Загрузка отменена.'})[r]||'Проверка не завершена.');}catch{message('Проверка ресурсов','Не удалось проверить ресурсы.');}};
 load();ping();setInterval(ping,30000);
}
