const icon = (name, size=18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const categories = {
  all:['全部','LayoutGrid'], productivity:['效率','ListChecks'], time:['时间','Clock3'],
  system:['系统','Cpu'], finance:['金融','ChartNoAxesCombined'], info:['资讯','Globe'],
  fun:['娱乐','Gamepad2'], dev:['开发','CodeXml'], ai:['AI','Sparkles']
};
const scenes = ['雪山','晚霞','松林','海滩','流光','草地','极光'];
const catalogue = [
  ['flip','时间与轻清单','Aidle','time productivity',1,'翻页时钟、倒计时和待办清单，随时切换。','时间数据、本地存储、桌面通知','356 × 472','com.aidle.time-countdown','0.4.0'],
  ['monitor','系统脉搏','North Lab','system',4,'并排查看处理器、内存和显卡占用。','系统性能数据','288 × 128'],
  ['player','黑胶唱片机','Yuki','fun',3,'把正在播放的封面和曲目信息放在桌面。','系统媒体信息与播放控制','280 × 132'],
  ['stock','A 股轻量自选','Aidle','finance',2,'常用指数、自选行情和分时走势一眼可见。','行情、交易日历、本地存储','244 × 170','com.aidle.ashare','0.3.2'],
  ['todo','今日待办','Maple','productivity',5,'记下今天最重要的三件事。','本地存储','240 × 168'],
  ['chat','峡谷快捷喊话','Aidle','fun',6,'选人时发送预设消息，对局中用快捷键复制常用语。','读取你选择的 LOL 目录中的 lockfile，通过本机回环连接游戏客户端并允许自签名证书，注册全局快捷键，写入剪贴板。','284 × 212','com.aidle.rift-quickchat','0.1.0'],
  ['weather','晴空天气','Mori Studio','info',0,'把实时天气和未来五天的预报，放在桌面一角。','访问天气服务、在本地保存城市','320 × 184'],
  ['timer','专注一刻','Mint','productivity time',1,'用一段 25 分钟的倒计时，专心做一件事。','桌面通知、本地存储','232 × 116'],
  ['git','提交日历','North Lab','dev',2,'用一张热力图回顾最近的代码提交。','网络读取公开贡献记录','264 × 136'],
  ['translate','随手译','Echo','ai productivity',4,'在桌面上查看中英双语译文。','网络发送输入文本到翻译服务','292 × 144'],
  ['speed','实时网速','Aria','system',6,'用一枚小胶囊显示上行和下行速率。','网络接口统计','224 × 36'],
  ['calendar','日历一页','Maple','time',5,'整周日期与今日安排，随手可查。','本地存储','268 × 132'],
  ['chill','海岸电台','Wave Lab','fun',3,'桌面上的迷你播放面板。','尚未审核','280 × 132'],
  ['repo','开源足迹','Niko','dev',6,'展示开源项目最近的活动。','尚未审核','264 × 136'],
  ['inbox','清单便签','Lemon','productivity',5,'为每个工作区留一份便签。','尚未审核','240 × 168']
].map(([key,name,author,tags,scene,description,rights,size,id,version])=>({
  key,name,author,tags:tags.split(' '),scene,description,rights,size,id,version,
  community:['chill','repo','inbox'].includes(key), official:author==='Aidle'
}));

// All graphics are local illustrations. No third-party component code runs here.
function weatherSymbol(type) {
  const sun = '<span class="sunball"></span>';
  const cloud = '<span class="puff"></span>';
  return `<span class="sky-symbol ${type}">${type==='clear'||type==='part'?sun:''}${type!=='clear'?cloud:''}${type==='rain'?'<i></i>':''}</span>`;
}
function weather() {
  const days = ['part','clear','cloud','rain','part'];
  const weekday = new Date().getDay();
  const dayLabel = i => i===0?'今天':i===1?'明天':'周'+'日一二三四五六'[(weekday+i)%7];
  return `<div class="widget weather">
    <div class="current">
      <div><div class="city">${icon('MapPin',15)} 杭州</div><span class="degree">24°</span></div>
      <div class="conditions">多云<br><span>18° / 26°</span></div>
      ${weatherSymbol('part')}
    </div>
    <div class="forecast">${days.map((type,i)=>`<div>${dayLabel(i)}${weatherSymbol(type)}<b>${[26,28,25,22,24][i]}°</b></div>`).join('')}</div>
  </div>`;
}
function widget(key) {
  switch (key) {
    case 'weather': return weather();
    case 'flip': return `<div class="flip"><div><b data-hour></b><i></i><b data-minute></b></div><span data-date></span></div>`;
    case 'monitor': return `<div class="widget monitor">${['CPU','RAM','GPU'].map((label,i)=>{
      const value=[32,68,45][i];
      return `<div><div class="dial" style="--value:${value}%"><b>${value}<small>%</small></b></div>${label}</div>`;
    }).join('')}</div>`;
    case 'chill':
    case 'player': return `<div class="widget player"><div class="record"><div class="scene s1"></div></div><div><strong>Sunset Drive</strong><small>Ocean Avenue</small><div class="track"></div><div class="controls">${icon('SkipBack',13)}${icon('Play',16)}${icon('SkipForward',13)}</div></div></div>`;
    case 'stock': return `<div class="widget stock"><div>上证指数 <small>000001</small></div><div><strong>3,428.39</strong> <b>▲ 1.26%</b></div>
      <svg width="100%" height="42" viewBox="0 0 200 42" preserveAspectRatio="none">
        <path d="M0 34L7 32 9 34 14 27 18 30 21 26 26 28 32 21 35 24 42 18 46 22 53 20 58 26 64 25 68 29 73 25 78 27 83 21 87 22 93 12 96 15 99 11 105 14 109 12 116 20 123 18 126 21 133 15 137 16 143 9 149 11 153 7 159 12 163 11 169 17 175 14 179 16 185 8 189 10 196 3 200 6V45H0" fill="currentColor" fill-opacity=".13" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      </svg></div>`;
    case 'inbox':
    case 'todo': return `<div class="widget todo"><strong>今日待办</strong><span>${icon('CheckCircle2',15)}整理工作笔记</span><span>${icon('Circle',15)}完成首页设计</span><span>${icon('Circle',15)}傍晚去跑步</span></div>`;
    case 'chat': return `<div class="widget chat"><strong>${icon('Gamepad2',19)} 峡谷快捷喊话</strong><span>准备接团 <b>Ctrl Alt 1</b></span><span>小心埋伏 <b>Ctrl Alt 2</b></span></div>`;
    case 'timer': return `<div class="widget timer">${icon('Timer',28)}25:00${icon('Play',20)}</div>`;
    case 'repo':
    case 'git': return `<div class="widget git"><strong>${icon('Github',16)} 今年 682 次贡献</strong><div>${Array.from({length:126},(_,i)=>`<i style="opacity:${0.12+0.88*Math.pow(Math.sin(i*i+2),4)}"></i>`).join('')}</div></div>`;
    case 'translate': return `<div class="widget translate"><strong>${icon('Languages')} 随手译</strong><span>Every cloud has a silver lining.</span>黑暗中总有一线光明。</div>`;
    case 'speed': return `<div class="widget speed">${icon('ArrowDown',16)}32.4 MB/s ${icon('ArrowUp',16)}2.6 MB/s</div>`;
    case 'calendar': return `<div class="widget week"><strong>12 月</strong><div>${[21,22,23,24,25,26,27].map((d,i)=>`<span>${'一二三四五六日'[i]}<b>${d}</b></span>`).join('')}</div></div>`;
  }
}
function refreshClock() {
  const now = new Date();
  function put(selector,value) {
    document.querySelectorAll(selector).forEach(el=>{ if(el.textContent!==value) el.textContent=value });
  }
  put('[data-hour]',String(now.getHours()).padStart(2,'0'));
  put('[data-minute]',String(now.getMinutes()).padStart(2,'0'));
  put('[data-date]',now.toLocaleDateString('zh-CN',{month:'long', day:'numeric', weekday:'long'}));
}
