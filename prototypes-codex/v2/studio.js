const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const desk=$('#desk'), search=$('[type=search]'), filter=$('#category'), order=$('#order');
const find=k=>catalogue.find(i=>i.key===k);
const art={
  weather:['CloudSun','#5ed2ff','#1760fc','天气 气象 温度'],
  flip:['Clock3','#444c61','#0c0f19','日程 翻页钟'],
  player:['Music2','#ff799f','#913acd','音乐 播放器'],
  monitor:['Activity','#4edecc','#006dbf','内存 CPU GPU RAM'],
  todo:['ListChecks','#67a7ff','#4440f5','任务'],
  stock:['ChartNoAxesCombined','#ff9d64','#f43454','股票 自选股'],
  chat:['Gamepad2','#9175fc','#3d2caa','LOL 英雄联盟 快捷键'],
  timer:['Timer','#ffb747','#eb493a','番茄钟 计时器'],
  git:['Github','#4b5669','#131721','Github'],
  translate:['Languages','#55bdff','#674aec','翻译'],
  speed:['Zap','#5ad5c7','#008f90','网速'],
  calendar:['Calendar','#ff9e62','#e73f39','日历'],
  chill:['Radio','#d25eff','#6e2abe','音乐'],
  repo:['FolderGit2','#8796a8','#213349','Github'],
  inbox:['ListChecks','#e9ca37','#fc9459','待办']
};
const state={tab:'market', selected:'weather', placed:['weather','flip','player'], solo:false, positions:{}, saved:new Set()};
const read=(key)=>{try{return localStorage.getItem('studio:'+key)}catch{return null}};
function save(key,value){
  try{localStorage.setItem('studio:'+key,value)}catch{$('footer span').textContent='浏览器限制存储，偏好仅本次有效'}
}
try{state.saved=new Set(JSON.parse(read('saved')||'[]').filter(find))}catch{}
function setTheme(dark){
  document.documentElement.classList.toggle('dark',dark);
  $('#theme').innerHTML=icon(dark?'Sun':'Moon',20);
  $('#theme').setAttribute('aria-label',dark?'切换浅色模式':'切换深色模式');
}
function logo(k){
  const [glyph,a,b]=art[k]||['LayoutGrid','#859aba','#415e83'];
  const image={
    weather:weatherSymbol('part'),flip:'<span class="timeface">'+icon('Clock3')+'</span>',
    player:'<span class="record"><span class="scene s3"></span></span>',
    calendar:'<span class="mini">'+new Date().getDate()+'</span>'
  }[k]||icon(glyph);
  return `<span class="logo" style="--from:${a};--to:${b}" aria-hidden="true">${image}</span>`;
}
function author(it){return it.official?'Aidle 官方':it.author}
function results(){
  const terms=search.value.toLowerCase().trim().split(/\s+/);
  const list=Object.keys(art).map(find).filter(it=>{
    if(state.tab==='saved'?!state.saved.has(it.key):it.community!==(state.tab==='community'))return false;
    if(filter.value!=='all'&&!it.tags.includes(filter.value))return false;
    const text=[it.name.replaceAll(' ',''),it.id,author(it),it.description,art[it.key][3],...it.tags.map(t=>categories[t][0])].join(' ').toLowerCase();
    return terms.every(t=>text.includes(t));
  });
  const area=it=>it.size.split(' × ').reduce((a,b)=>a*b,1);
  if(order.selectedIndex===1)list.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  if(order.selectedIndex===2)list.sort((a,b)=>Number(b.official)-Number(a.official));
  if(order.selectedIndex===3)list.sort((a,b)=>area(a)-area(b));
  return list;
}
function library(){
  const active=document.activeElement.closest('#catalog button');
  const list=results();
  $$('[data-tab]').forEach(b=>{
    if(b.dataset.tab===state.tab)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
  $('#notice').hidden=state.tab!=='community';
  $('#workspace').hidden=state.tab==='saved'&&!state.saved.size;
  $('#category-name').textContent=filter.selectedOptions[0].textContent;
  $('#order-name').textContent=order.value;
  const empty=state.tab==='saved'&&!state.saved.size;
  $('#catalog').innerHTML=list.map(it=>{
    const checked=state.placed.includes(it.key);
    const label=(checked?'移出试摆':'加入试摆')+it.name;
    return `<div class="row ${state.selected===it.key?'selected':''}">
      <button class="open" data-open="${it.key}" title="${it.name}" aria-pressed="${state.selected===it.key}">
        ${logo(it.key)}<div class="meta"><strong>${it.name}</strong><span>${author(it)}${it.community?'　未审核':''}</span></div>
      </button>
      ${it.community?'':`<button class="toggle" title="${label}" aria-label="${label}" aria-pressed="${checked}" data-toggle="${it.key}">${icon(checked?'Check':'Plus',17)}</button>`}
    </div>`;
  }).join('')||`<div class="empty">${empty?'还没有收藏组件':'没有找到匹配的组件'}<button data-empty>${empty?'逛逛组件市场':'重置筛选'}</button></div>`;
  if(active){
    const action=active.dataset.open?'open':'toggle';
    $(`[data-${action}="${active.dataset[action]}"]`)?.focus({preventScroll:true});
  }
  $('#live').textContent='共 '+list.length+' 个组件';
}
function details(){
  const it=find(state.selected);
  if(!it){
    $('#details').innerHTML='<div class="empty">尚未添加组件<button data-defaults>恢复默认组合</button></div>';
    return;
  }
  const saved=state.saved.has(it.key), onDesk=state.placed.includes(it.key);
  const source=it.community?'社区示例，未经审核，无法安装':it.version?'v'+it.version:'概念组件';
  $('#details').innerHTML=`
    <div class="identity">${logo(it.key)}
      <div><h2>${it.name}</h2><div class="byline">${author(it)} <small>${source}</small></div></div>
      <div class="actions">
        <button data-save class="save" aria-pressed="${saved}" title="${saved?'取消收藏':'收藏'}" aria-label="${saved?'取消收藏':'收藏'}${it.name}">${icon('Bookmark',19)}</button>
        ${!onDesk&&!it.community?`<button class="primary" data-toggle="${it.key}">${icon('Plus',16)}加入试摆</button>`:
          state.solo?'':'<button class="primary" data-solo>单独预览</button>'}
      </div>
    </div>
    <p>${it.description}</p>
    <dl class="facts">
      <div><dt>默认尺寸</dt><dd>${it.size} px</dd></div>
      <div><dt>展示方式</dt><dd>${it.version?'独立窗口、吸附面板':'独立窗口'}</dd></div>
      <div><dt>权限</dt><dd>${it.rights}</dd></div>
    </dl>`;
}

// Positions are fractions of free space, preserving the arrangement across resizes.
const clamp=n=>Math.max(0,Math.min(n,1));
function position(el,x,y){
  el.style.left=(desk.clientWidth-el.offsetWidth)*clamp(x)+'px';
  el.style.top=(desk.clientHeight-el.offsetHeight)*clamp(y)+'px';
}
const posKey=k=>(state.solo?'solo:':'group:')+k;
function arrange(){
  const pieces=$$('.piece'), n=pieces.length, w=desk.clientWidth, h=desk.clientHeight;
  if(!n||!w||!h)return;
  const initial=!state.solo&&n<=3&&state.placed.every(k=>['weather','flip','player'].includes(k));
  const slots={weather:[.93,.11],flip:[.07,.13],player:[.93,.88]};
  const cols=Math.max(1,Math.min(n,Math.round(Math.sqrt(n*w/h/1.55))));
  const rows=Math.ceil(n/cols);
  for(const [i,el] of pieces.entries()){
    const inner=el.firstElementChild;
    const k=el.dataset.piece;
    inner.style.zoom=1;
    const maxW=initial?w*.37:n===1?w*.80:w/cols*.86;
    const maxH=initial?h*.41:n===1?h*.76:h/rows*.83;
    inner.style.zoom=Math.min(n===1&&!initial?1.35:1.1,maxW/inner.offsetWidth,maxH/inner.offsetHeight);
    const x=(i%cols+.5)*w/cols-el.offsetWidth/2;
    const y=(Math.floor(i/cols)+.5)*h/rows-el.offsetHeight/2;
    const fallback=initial?slots[k]:[x/(w-el.offsetWidth),y/(h-el.offsetHeight)];
    position(el,...(state.positions[posKey(k)]||fallback));
  }
}
function focusItem(k){
  state.selected=k;
  $$('.piece').forEach(el=>el.classList.toggle('active',el.dataset.piece===k));
  library();details();
}
function movable(el){
  const key=el.dataset.piece;
  let start;
  function move(left,top){
    const pos=[clamp(left/(desk.clientWidth-el.offsetWidth)),clamp(top/(desk.clientHeight-el.offsetHeight))];
    state.positions[posKey(key)]=pos;
    position(el,...pos);
  }
  el.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    el.setPointerCapture(e.pointerId);
    start=[e.clientX-el.offsetLeft,e.clientY-el.offsetTop];
    focusItem(key);
  };
  el.onpointermove=e=>{
    if(start&&el.hasPointerCapture(e.pointerId))move(e.clientX-start[0],e.clientY-start[1]);
  };
  el.onlostpointercapture=()=>{start=null};
  el.onkeydown=e=>{
    const step=e.shiftKey?24:6;
    const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
    if(delta){
      e.preventDefault();move(el.offsetLeft+delta[0],el.offsetTop+delta[1]);
    }else if(e.key==='Home'){delete state.positions[posKey(key)];arrange()}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();focusItem(key)}
  };
}
function workspace(){
  const keys=state.solo?[state.selected]:state.placed;
  $('#mode').textContent=state.solo?'单独预览':'桌面试摆';
  $('#back').hidden=!state.solo;
  $('#count').hidden=state.solo;
  $('#count').textContent=keys.length;
  desk.innerHTML=keys.map(k=>`<div class="piece ${k===state.selected?'active':''}" tabindex="0" role="button" aria-label="${find(k).name}，方向键移动，Home 复位" data-piece="${k}"><div aria-hidden="true">${widget(k)}</div></div>`).join('');
  $$('.piece').forEach(movable);
  refreshClock();arrange();details();
}
function render(){library();workspace()}
function reveal(){
  if(matchMedia('(max-width:740px)').matches)$('#workspace').scrollIntoView({block:'start'});
}
function preview(key){
  state.selected=key;
  state.solo=!state.placed.includes(key);
  render();reveal();
}
function group(){
  state.solo=false;
  if(!state.placed.includes(state.selected))state.selected=state.placed[0];
  render();
}
function toggle(key){
  if(find(key).community)return;
  if(state.placed.includes(key)){
    state.placed=state.placed.filter(k=>k!==key);
    if(state.selected===key)state.selected=state.placed[0];
    delete state.positions['group:'+key];
  }else{
    state.placed.push(key);
    state.selected=key;
  }
  group();
  $('#live').textContent='正在试摆 '+state.placed.length+' 个组件';
  reveal();
}
function switchTab(tab){
  state.tab=tab;
  search.value='';filter.selectedIndex=order.selectedIndex=0;
  $('#catalog').scrollTop=0;
  if(tab==='market')group();
  else if(results().length){
    state.selected=results()[0].key;
    state.solo=true;
    render();
  }else group();
  window.scrollTo(0,0);
}
function expand(){
  const full=$('#studio').classList.toggle('full');
  $$('aside,header,footer,#details').forEach(el=>el.inert=full);
  const b=$('#expand');
  b.title=full?'退出展开':'展开试摆区';
  b.setAttribute('aria-label',b.title);
  b.innerHTML=icon(full?'X':'Maximize2');
  b.focus();arrange();
}
function popup(open){
  $('#picker').hidden=!open;
  $('#walls').setAttribute('aria-expanded',String(open));
}
let localURL,request=0;
function changeWall(scene,url){
  ++request;
  if(localURL)URL.revokeObjectURL(localURL);
  localURL=url;
  desk.className='scene '+scene;
  desk.style.backgroundImage=url?'url("'+url+'")':'';
  $$('[data-wall]').forEach(b=>b.setAttribute('aria-pressed',String(!url&&b.dataset.wall===scene)));
  $('#problem').hidden=true;
  popup(false);
  $('#walls').focus({preventScroll:true});
}
$('#file').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file)return;
  const url=URL.createObjectURL(file),id=++request;
  try{
    if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error();
    const image=new Image();
    image.src=url;
    await image.decode();
    if(id!==request){URL.revokeObjectURL(url);return}
    changeWall('coast',url);
  }catch{
    URL.revokeObjectURL(url);
    if(id===request)$('#problem').hidden=false;
  }
};
document.addEventListener('click',e=>{
  if(!e.target.closest('#picker,#walls'))popup(false);
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if(d.tab)switchTab(d.tab);
  if(d.open)preview(d.open);
  if(d.toggle)toggle(d.toggle);
  if(d.wall)changeWall(d.wall);
  if('save' in d){
    const key=state.selected;
    if(state.saved.has(key))state.saved.delete(key);else state.saved.add(key);
    save('saved',JSON.stringify([...state.saved]));
    if(state.tab==='saved'&&!state.saved.has(key)){
      const next=results()[0];
      if(next)preview(next.key);else group();
      ($('[data-empty]')||$('[data-save]'))?.focus({preventScroll:true});
    }else{
      library();details();
      $('[data-save]').focus({preventScroll:true});
    }
  }
  if('defaults' in d){
    state.placed=['weather','flip','player'];state.positions={};group();
  }
  if('empty' in d)switchTab(state.tab==='saved'&&!state.saved.size?'market':state.tab);
  if('solo' in d){state.solo=true;workspace();$('#back').focus({preventScroll:true})}
  if(b.id==='back')group();
  if(b.id==='walls')popup($('#picker').hidden);
  if(b.id==='upload')$('#file').click();
  if(b.id==='expand')expand();
  if(b.id==='theme'){
    const dark=!document.documentElement.classList.contains('dark');
    setTheme(dark);save('theme',dark?'dark':'light');
  }
  if(b.id==='reset'){
    for(const el of $$('.piece'))delete state.positions[posKey(el.dataset.piece)];
    arrange();
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('#picker').hidden){popup(false);$('#walls').focus()}
    else if($('.full'))expand();
    else if(e.target===search){search.value='';library()}
    else if(state.solo)group();
  }
  if($('.full')||e.isComposing)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();search.focus();search.select();
  }
  if(e.target===search&&e.key==='Enter'){
    e.preventDefault();if(results().length)preview(results()[0].key);
  }
  if((e.target===search||e.target.matches('.open'))&&['ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault();
    const buttons=$$('.open'),i=buttons.indexOf(e.target)+(e.key==='ArrowUp'?-1:1);
    if(i<0)search.focus();else if(buttons[i]){
      buttons[i].focus();
      if(!matchMedia('(max-width:740px)').matches)preview(buttons[i].dataset.open);
    }
  }
});
function updateList(){library();$('#catalog').scrollTop=0}
search.oninput=filter.onchange=order.onchange=updateList;
filter.innerHTML=Object.entries(categories).map(([key,[name]])=>`<option value="${key}">${name}${key==='all'?'组件':''}</option>`).join('');
$('#swatches').innerHTML=['海岸',...scenes].map((name,i)=>{
  const cls=i?'s'+(i-1):'coast';
  return `<button data-wall="${cls}" aria-label="${name}壁纸" title="${name}" aria-pressed="${i===0}"><span class="scene ${cls}"></span></button>`;
}).join('');
$$('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
setTheme(read('theme')==='dark');
render();
new ResizeObserver(arrange).observe(desk);
setInterval(refreshClock,15000);
