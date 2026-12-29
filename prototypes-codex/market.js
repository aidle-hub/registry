const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const byKey = key => catalogue.find(item=>item.key===key);
const search = $('.search input'), sort = $('select'), dialog = $('dialog');
let localWallpaper;
window.addEventListener('pagehide', event=>{
  if (!event.persisted && localWallpaper) URL.revokeObjectURL(localWallpaper);
});
const featured = ['weather','flip','monitor'];
const keywords = {
  chat:'英雄联盟 LOL 快捷键', monitor:'CPU RAM GPU 内存 显卡',
  flip:'翻页钟 日程', player:'音乐 播放器', stock:'股票 自选股',
  timer:'番茄钟 计时器', weather:'气温 气象', git:'GitHub'
};
const state = {tab:'market', filter:'all', slide:0, saved:new Set(), light:false};
try {
  state.saved = new Set(JSON.parse(localStorage.getItem('aidle:saved')||'[]').filter(byKey));
  state.light = localStorage.getItem('aidle:theme')==='light';
} catch {}
function storePreference(key,value) {
  try { localStorage.setItem('aidle:'+key,value) }
  catch { $('footer span').textContent='浏览器限制了本地存储，偏好仅本次有效。' }
}
function theme() {
  document.documentElement.classList.toggle('light',state.light);
  const label = state.light?'切换至深色':'切换至浅色';
  $('#theme').setAttribute('aria-label',label);
  $('#theme').title=label;
  $('#theme').innerHTML=icon(state.light?'Moon':'Sun',20);
}
function bookmark(item) {
  const saved=state.saved.has(item.key);
  const label=(saved?'取消收藏':'收藏')+item.name;
  return `<button class="save icon" data-save="${item.key}" aria-pressed="${saved}" aria-label="${label}" title="${label}">${icon('Bookmark',19)}</button>`;
}
function author(item) {
  return `<span class="author">${item.official?'Aidle 官方':item.author}${item.official?'<span class="verified" title="官方作者">'+icon('Check',10)+'</span>':''}</span>`;
}
function slide() {
  const item=byKey(featured[state.slide]);
  $('#feature').className='scene s'+item.scene;
  $('#feature').innerHTML=`<div class="intro">
    <h2>${item.name}</h2><p>${item.description}</p>
    <div><button class="primary" data-open="${item.key}">查看组件 ${icon('ArrowRight',17)}</button>${bookmark(item)}</div>
    </div>
    <button aria-label="预览${item.name}" class="showcase" data-open="${item.key}"><span aria-hidden="true">${widget(item.key)}</span></button>`;
  $$('.dots button').forEach((button,i)=>button.setAttribute('aria-pressed',String(state.slide===i)));
  refreshClock();
}
function card(item) {
  return `<article>
    <button class="open" aria-label="查看${item.name}" data-open="${item.key}">
      <div class="cover scene s${item.scene}" aria-hidden="true"><div class="sample">${widget(item.key)}</div></div>
      <div class="meta"><h3>${item.name}</h3>${author(item)}</div>
    </button>
    ${bookmark(item)}
  </article>`;
}
function results(){
  const words=search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const list=catalogue.filter(item=>{
    if (state.tab==='saved' ? !state.saved.has(item.key) : item.community!==(state.tab==='community')) return false;
    if (state.filter!=='all'&&!item.tags.includes(state.filter)) return false;
    const text=[item.name.replaceAll(' ',''),item.author,item.official?'官方':'',item.id,item.description,keywords[item.key],...item.tags.map(tag=>categories[tag][0])].join(' ').toLowerCase();
    return words.every(w=>text.includes(w));
  });
  const area = item => item.size.split(' × ').reduce((a,b)=>a*Number(b),1);
  if (sort.selectedIndex===1) list.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  if (sort.selectedIndex===2) list.sort((a,b)=>Number(b.official)-Number(a.official));
  if (sort.selectedIndex===3) list.sort((a,b)=>area(a)-area(b));
  return list;
}
function render(){
  const {tab,filter,saved}=state;
  const isMarket=tab==='market', community=tab==='community', query=search.value.trim();
  $('#hero').hidden=!(isMarket&&!query);
  $$('[data-tab]').forEach(b=>{
    if (b.dataset.tab===tab) b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
  const list=results();
  const context=$('#context');
  context.hidden=isMarket&&!query;
  context.innerHTML=community?
    `<h2>社区发现</h2><p>以下是未审核的社区项目示例，仅供浏览，无法直接安装。</p><a href="https://github.com/topics/aidle-widget" target="_blank" rel="noopener">浏览 GitHub 话题 ${icon('ArrowUpRight',16)}</a>`
    :`<h2>${isMarket?'搜索结果':'我的收藏'}<small>${list.length}</small></h2>`;
  $('#categories').innerHTML=Object.entries(categories).filter(([tag])=>tag==='all'||catalogue.some(item=>
    (tab==='saved'?saved.has(item.key):item.community===community)&&item.tags.includes(tag)
  )).map(([tag,[label,symbol]])=>`<button data-filter="${tag}" aria-pressed="${tag===filter}">${icon(symbol,16)}${label}</button>`).join('');
  $('#sorttext').textContent=sort.value;
  $('.toolbar').hidden=tab==='saved'&&!saved.size;
  $('#status').textContent='共 '+list.length+' 个组件';
  const empty=tab==='saved'&&!saved.size;
  $('#grid').innerHTML=list.length?list.map(card).join(''):`
    <div class="empty">${icon(empty?'Bookmark':'Search',36)}
      <h2>${empty?'还没有收藏组件':'没有找到匹配的组件'}</h2>
      <button class="primary" data-reset>${empty?'逛逛组件市场':'清空搜索和筛选'}</button>
    </div>`;
  refreshClock();
}
function reset(tab) {
  state.tab=tab;
  state.filter='all';
  sort.selectedIndex=0;
  search.value='';
  render();
  $('#categories').scrollLeft=0;
  window.scrollTo(0,0);
}
function toggleSave(btn){
  const key=btn.dataset.save, item=byKey(key);
  if(state.saved.has(key)) state.saved.delete(key);
  else state.saved.add(key);
  storePreference('saved',JSON.stringify([...state.saved]));
  $$('[data-save="'+key+'"]').forEach(b=>{
    const saved=state.saved.has(key);
    b.setAttribute('aria-pressed',String(saved));
    b.title=(saved?'取消收藏':'收藏')+item.name;
    b.setAttribute('aria-label',b.title);
  });
  if(state.tab==='saved'){
    if(!catalogue.some(it=>state.saved.has(it.key)&&it.tags.includes(state.filter))) state.filter='all';
    render();
    if(!dialog.open) ($('#grid button')||search).focus({preventScroll:true});
  }
}

function detail(item) {
  const {name,key,scene,size,description,rights,community,version}=item;
  dialog.innerHTML=`
    <div class="stage scene s${scene}">
      <button class="icon close glass-button" aria-label="关闭详情" autofocus data-close>${icon('X',20)}</button>
      <div class="movable" role="group" aria-label="拖动或使用方向键移动预览，Home 键复位" tabindex="0">
        <div aria-hidden="true">${widget(key)}</div>
      </div>
    </div>
    <div class="sheet">
      <div class="wallpapers" role="group" aria-label="切换桌面壁纸">
        ${scenes.map((s,i)=>`<button data-scene="${i}" aria-pressed="${i===scene}" title="${s}" aria-label="${s}壁纸"><span class="scene s${i}"></span></button>`).join('')}
        <button id="choose-file" title="选择本地壁纸，图片不会上传">${icon('Plus',16)}我的壁纸</button>
        <input hidden id="file" type="file" accept="image/png,image/jpeg,image/webp">
        <button class="icon" data-center aria-label="预览复位" title="预览复位">${icon('RotateCcw')}</button>
      </div>
      <p class="file-status" role="status" hidden></p>
      <div class="detail-head"><div><h2 id="detail-name">${name}</h2>${author(item)}</div>${bookmark(item)}</div>
      <p>${description}</p>
      <dl>
        <dt>默认尺寸</dt><dd>${size} px</dd>
        <dt>展示方式</dt><dd>${version?'独立窗口、吸附面板':'独立窗口'}</dd>
        <dt>权限</dt><dd>${rights}</dd>
        <dt>来源</dt><dd>${community?'社区示例，未经审核，无法安装':version?(key==='chat'?'本仓库':'Aidle 客户端')+' v'+version+'，预览示意':'概念组件，示例数据'}</dd>
      </dl>
      <div class="hint">${icon('Move',16)} 可拖动组件试摆，预览仅在本页生效</div>
    </div>`;
  dialog.showModal();
  dialog.scrollTop=0;
  refreshClock();
  const stage=$('.stage'), box=$('.movable');
  const choose=$('#choose-file'), file=$('#file'), message=$('.file-status');
  function useWallpaper(url) {
    stage.style.backgroundImage='url("'+url+'")';
    stage.className='stage scene s0';
    $$('[data-scene]').forEach(b=>b.setAttribute('aria-pressed','false'));
    choose.setAttribute('aria-pressed','true');
    message.hidden=true;
  }
  if(localWallpaper) useWallpaper(localWallpaper);
  choose.onclick=()=>file.click();
  file.onchange=async()=>{
    const image=file.files[0];
    if(!image) return;
    file.value='';
    const url=URL.createObjectURL(image);
    const check=new Image();
    try {
      if(!['image/png','image/jpeg','image/webp'].includes(image.type)) throw Error();
      check.src=url;
      await check.decode();
      if(!file.isConnected) {URL.revokeObjectURL(url);return}
      if(localWallpaper) URL.revokeObjectURL(localWallpaper);
      localWallpaper=url;
      useWallpaper(url);
    } catch {
      URL.revokeObjectURL(url);
      message.hidden=false;
      message.textContent='无法显示图片，请换一张 PNG、JPG 或 WebP 壁纸。';
    }
  };
  let start;
  function move(x=0,y=0){
    const maxX=(stage.clientWidth-box.offsetWidth)/2;
    const maxY=(stage.clientHeight-box.offsetHeight)/2;
    box.style.transform='translate('+Math.min(maxX,Math.max(-maxX,x))+'px,'+Math.min(maxY,Math.max(-maxY,y))+'px)';
  }
  function offset(){
    const {e:x,f:y}=new DOMMatrix(getComputedStyle(box).transform);
    return {x,y};
  }
  $('[data-center]').onclick=()=>move();
  box.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    box.setPointerCapture(e.pointerId);
    start={...offset(),clientX:e.clientX,clientY:e.clientY};
  };
  box.onpointermove=e=>{
    if(start&&box.hasPointerCapture(e.pointerId))move(start.x+e.clientX-start.clientX,start.y+e.clientY-start.clientY);
  };
  box.onlostpointercapture=()=>{start=null};
  box.onkeydown=e=>{
    const {x,y}=offset();
    if(e.key==='Home')move();
    else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) move(x+16*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),y+16*((e.key==='ArrowDown')-(e.key==='ArrowUp')));
    else return;
    e.preventDefault();
  };
  const resize = new ResizeObserver(()=>{const pos=offset();move(pos.x,pos.y)});
  resize.observe(stage);
  dialog.onclose=()=>{
    resize.disconnect();
    dialog.replaceChildren();
    if(document.activeElement===document.body) ($('#grid button')||search).focus({preventScroll:true});
  };
}

document.addEventListener('click',event=>{
  if(event.target===dialog) {
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) dialog.close();
  }
  const button=event.target.closest('button');
  if(!button)return;
  const data=button.dataset;
  if(data.tab) reset(data.tab);
  if('reset' in data) reset(state.tab==='saved'&&!state.saved.size?'market':state.tab);
  if(data.save) toggleSave(button);
  if(data.open) detail(byKey(data.open));
  if('close' in data) dialog.close();
  if(data.filter){
    state.filter=data.filter;
    render();
    const active=$('[data-filter="'+state.filter+'"]');
    active.focus({preventScroll:true});
    active.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  if(data.step||data.slide){
    state.slide=data.step?(state.slide+Number(data.step)+featured.length)%featured.length:Number(data.slide);
    slide();
  }
  if(data.scene){
    if(localWallpaper) URL.revokeObjectURL(localWallpaper);
    localWallpaper=null;
    $('.stage').style.removeProperty('background-image');
    $('#choose-file').setAttribute('aria-pressed','false');
    $('.file-status').hidden=true;
    $('.stage').className='stage scene s'+data.scene;
    $$('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(button===b)));
  }
  if(button.id==='theme'){
    state.light=!state.light;
    storePreference('theme',state.light?'light':'dark');
    theme();
  }
});
search.oninput=render;
sort.onchange=render;
document.addEventListener('keydown',e=>{
  if(dialog.open)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();
    search.focus();
    search.select();
  }
  if(e.key==='Escape'&&document.activeElement===search){ search.value=''; render(); search.blur() }
  if(e.key==='Enter'&&!e.isComposing&&document.activeElement===search) {
    e.preventDefault();
    $('#grid .open')?.click();
  }
});
$$('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
$('.dots').innerHTML=featured.map((key,i)=>`<button data-slide="${i}" aria-label="切换到${byKey(key).name}"></button>`).join('');
theme();
slide();
render();
setInterval(refreshClock,15000);
