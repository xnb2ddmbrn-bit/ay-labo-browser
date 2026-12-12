const keys=['top-picks','domestic','world','business','sports','it','weather','train'];
const labels=['主要ニュース','国内','海外','経済','スポーツ','IT','逗子市の天気','横須賀線'];
const weather='https://tenki.jp/forecast/3/17/4610/14208/', train='https://transit.yahoo.co.jp/diainfo/29/0';
const site=i=>i===6?weather:i===7?train:'https://news.yahoo.co.jp/'+(i?'categories/'+keys[i]:'');
function clean(s=''){return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g,m=>({'&nbsp;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m])).replace(/\s+/g,' ').trim()}
async function get(url,fresh){
 const res=await fetch(url,{signal:AbortSignal.timeout(6000),headers:fresh?{'Cache-Control':'no-cache'}:{}});
 if(!res.ok)throw Error('HTTP '+res.status);return res.text()
}
async function news(i,fallback,fresh){
 const topic=['','NATION','WORLD','BUSINESS','SPORTS','TECHNOLOGY'][i];
 const xml=await get(fallback?'https://news.google.com/rss'+(topic?'/headlines/section/topic/'+topic:'')+'?hl=ja&gl=JP&ceid=JP:ja':'https://news.yahoo.co.jp/rss/topics/'+keys[i]+'.xml',fresh);
 const rows=[];
 for(const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)){
 const tag=n=>clean(m[1].match(new RegExp('<'+n+'\\b[^>]*>([\\s\\S]*?)</'+n+'>','i'))?.[1]);
 let title=tag('title'),url=tag('link'),time=Date.parse(tag('pubDate')),source=tag('source');
 if(!/^https:\/\/news\.(yahoo\.co\.jp|google\.com)\//.test(url)||!title)continue;
 if(source&&title.endsWith(' - '+source))title=title.slice(0,-source.length-3);
 rows.push({title,url,source,time});if(rows.length===12)break;
 }
 if(!rows.length)throw Error();return {rows,source:fallback?'Google ニュース':'Yahoo!ニュース'}
}
async function region(i,fresh){
 let html=await get(i===6?weather:'https://transit.yahoo.co.jp/diainfo/area/4',fresh);
 let rows=[];
 if(i===7){
 for(const m of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
 let cells=[...m[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(v=>clean(v[1]));
 if(cells[0]==='横須賀線'&&cells[1])rows.push({title:cells[1],source:cells[2],url:train});
 }
 }else{
 const plain=clean(html.replace(/<!--[^]*?-->/g,'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')).normalize('NFKC').replace(/\s/g,'');
 for(let n=0;n<2;n++){
 let d=new Date(Date.now()+32400000+n*86400000),day=(n?'明日':'今日')+(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日';
 let p=plain.indexOf(day);if(p<0)continue;
 let m=plain.slice(p,p+340).replace(/最高気温/g,'最高').replace(/最低気温/g,'最低').match(/([晴曇雪雨雷吹風霧時々のちれり一部所強弱みぞ]+)最高(-?[\d.]+)°C.{0,30}?最低(-?[\d.]+)°C.{0,120}?降水確率([0-9%ー–—-]+)/);
 if(m){let rain=m[4].match(/\d+(?=%)/g);rows.push({title:day.replace(/今日|明日/,'')+'　'+m[1],source:'最高 '+m[2]+'℃　最低 '+m[3]+'℃'+(rain?'　降水確率 最大 '+Math.max(...rain)+'%':''),url:weather})}
 }
 }
 if(!rows.length)throw Error();return {rows,source:i===6?'tenki.jp':'Yahoo!路線情報'}
}

const motorSources=[
 {name:'autosport web',host:'www.as-web.jp',feed:'https://www.as-web.jp/feed'},
 {name:'Motorsport.com 日本版',host:'jp.motorsport.com',feed:'https://jp.motorsport.com/rss/all/news/'}
]
async function motorFeed({name,host,feed}){
 for(const address of [feed,'https://news.google.com/rss/search?q=site%3A'+host+'%20when%3A7d&hl=ja&gl=JP&ceid=JP:ja']){
  try{
   const xml=await get(address,true),items=[];
   for(const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)){
    const tag=n=>clean(m[1].match(new RegExp('<'+n+'\\b[^>]*>([\\s\\S]*?)</'+n+'>','i'))?.[1]);
    let title=tag('title'),source=tag('source'),url=tag('link'),time=Date.parse(tag('pubDate'));
    if(!url.startsWith('https://'+(address===feed?host:'news.google.com')+'/')||!title)continue;
    if(source&&title.endsWith(' - '+source))title=title.slice(0,-source.length-3);
    title=title.replace(/&#(\d{1,6});/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([0-9a-f]{1,5});/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
    if(!items.some(x=>x.url===url))items.push({title,url,time,source:name});
   }
   if(items.length){console.log(name,address===feed?'RSS':'Google News',items.length);return items.sort((a,b)=>b.time-a.time).slice(0,8)}
  }catch(e){console.warn(name,e.message)}
 }
 console.warn(name,'no headlines');return []
}
async function sports(){
 const [general,...motors]=await Promise.all([news(4,false,true).catch(()=>news(4,true,true)).catch(()=>({rows:[]})),...motorSources.map(motorFeed)])
 const main=general.rows.map(r=>({...r,source:r.source||general.source}))
 const rows=[...main,...motors.flat()].sort((a,b)=>(b.time||0)-(a.time||0))
 if(!rows.length)throw Error('No sports')
 return {rows,source:'スポーツ総合・モータースポーツ'}
}
const page=`<!doctype html><html lang="ja"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>AY LABO Browser</title><style>
*{box-sizing:border-box}body{--bg:#101116;--box:#191c24;--line:#30333e;--text:#f5f6fc;--sub:#adb2c3;--hover:#242733;--red:#df123b;margin:0;background:var(--bg);color:var(--text);font:15px system-ui,"Meiryo UI",sans-serif}body.light{--bg:#f1f3f7;--box:white;--line:#e1e4eb;--text:#151826;--sub:#596277;--hover:#f5f7fa}
button,a{color:inherit;text-decoration:none;font:inherit;cursor:pointer}button{border:none;background:none}header,.tools,.title,nav button,.row,.foot,.brand{display:flex;align-items:center;gap:14px}header,.title,.foot{justify-content:space-between}header{background:var(--box);border-bottom:1px solid var(--line);height:74px;padding:0 4%}.brand{font:italic 950 24px Arial;letter-spacing:-1px;gap:7px}.brand i{background:var(--red);color:white;transform:skew(-12deg);padding:3px 10px}.brand small{font:500 12px system-ui;letter-spacing:2px;margin-left:6px;color:var(--sub)}.tools button,.foot a{padding:9px 14px;border:1px solid var(--line);border-radius:9px;font-size:13px}.tools{font-size:13px;color:var(--sub)}.tools button{color:var(--text)}
main{display:grid;grid-template-columns:222px minmax(0,1fr);gap:32px;width:min(92%,1300px);margin:32px auto}aside{align-self:start;background:var(--box);border:1px solid var(--line);padding:12px;border-radius:16px;position:sticky;top:18px}nav button{width:100%;border-radius:9px;padding:13px 14px;font-weight:650;margin:3px 0;white-space:nowrap}button:hover,.row:hover,.foot a:hover{background:var(--hover)}nav button.on,#reload{background:var(--red);color:white}nav button.on:after{content:'›';margin-left:auto}svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}h3,.meta,.foot,.source{color:var(--sub);font-size:12px}h3{margin:15px 14px 10px;letter-spacing:1.5px}h3:not(:first-child){border-top:1px solid var(--line);padding-top:20px}h1{font-size:29px;margin:0 0 7px}.title{margin:2px 0 22px}#reload{display:flex;gap:8px;align-items:center;border-radius:9px;padding:11px 16px;font-size:14px;white-space:nowrap}#reload:disabled{opacity:.6}#list{background:var(--box);border:1px solid var(--line);border-radius:15px;overflow:hidden}.row{padding:20px 24px;gap:22px;line-height:1.6;font-weight:650;font-size:16px}.row+.row{border-top:1px solid var(--line)}.row b,.row i{font:500 14px monospace;color:var(--sub)}.row i{margin-left:auto;font-size:18px}.row:hover i,.row:hover b{color:#ff385b}.source{margin-top:4px;font-weight:400}.foot{margin-top:16px}.empty{padding:40px 22px;text-align:center;line-height:2}.empty a{display:block;text-decoration:underline}
@media(max-width:760px){header{height:60px}.brand{font-size:20px}.brand small,#date,h3{display:none}main{display:block;margin:15px auto}aside{position:static;padding:5px;margin-bottom:20px}nav{display:flex;overflow:auto;gap:4px}nav button{width:auto;font-size:14px;padding:10px;gap:6px}nav button.on:after{display:none}svg{width:17px;height:17px}h1{font-size:22px}.row{padding:15px 12px;gap:11px;font-size:15px}.meta{font-size:11px}#reload{padding:10px;font-size:13px}.foot{flex-wrap:wrap}}
.filters{display:flex;gap:7px;flex-wrap:wrap;margin:0 0 15px}.filters button{border:1px solid var(--line);padding:8px 13px;border-radius:20px;font-size:13px}.filters button[aria-pressed=true]{background:var(--text);color:var(--bg)}[hidden]{display:none!important}.outlets{display:flex;gap:15px;flex-wrap:wrap;margin:14px 0;color:var(--sub);font-size:13px}.outlets a:hover{text-decoration:underline}</style><header><div class=brand><i>AY</i> LABO <small>BROWSER</small></div><div class=tools><span id=date></span><button id=theme></button></div></header><main><aside><nav></nav></aside><section><div class=title><div><h1></h1><div class=meta aria-live=polite></div></div><button id=reload><svg viewBox="0 0 24 24"><path d="M21 10a9 9 0 1 0 0 5M21 4v6h-6"/></svg>再読込</button></div><div id=motors hidden><div class=filters aria-label="スポーツの配信元"><button>すべて</button><button>一般スポーツ</button><button>autosport web</button><button>Motorsport.com 日本版</button></div><div class=outlets><a href="https://www.as-web.jp/" target="_blank" rel="noopener">autosport web ↗</a><a href="https://jp.motorsport.com/" target="_blank" rel="noopener">Motorsport.com 日本版 ↗</a></div></div><div id=list></div><div class=foot><span>AY LABO　/　WEB β 0.7</span><a id=direct target=_blank rel=noopener></a></div></section></main><script>
const $=s=>document.querySelector(s),keys=${JSON.stringify(keys)},labels=${JSON.stringify(labels)},links=${JSON.stringify(keys.map((_,i)=>site(i)))};
const paths=['M3 4h18v16H3zM6 8h5v5H6zM14 8h4m-4 4h4M6 16h12','M3 10l9-7 9 7v10H3zM10 20v-7h4v7','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18q8-9 0-18','M3 4v16h18M6 15l5-6 4 3 6-8M16 4h5v5','M7 3h10v6a5 5 0 0 1-10 0zM7 5H3q0 6 5 6m9-6h4q0 6-5 6M12 14v6m-5 1h10','M3 4h18v13H3zM12 17v4m-5 0h10','M17 19H6a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1-1 8','M5 5q0-2 7-2t7 2v12H5zM5 11h14M9 17l-4 4m10-4 4 4M9 14h.1m6 0h.1'];
let active=0,seq=0,timer,light=localStorage.mode==='light',saved={};
function paint(){document.body.classList.toggle('light',light);$('#theme').textContent=light?'☾ ダーク':'☀ ライト'}
paint();$('#theme').onclick=()=>{light=!light;paint();localStorage.mode=light?'light':'dark'};
labels.forEach((name,i)=>{if(i===0||i===6)$('nav').insertAdjacentHTML('beforeend','<h3>'+(i?'地域情報':'ニュース')+'</h3>');let b=document.createElement('button');b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+paths[i]+'"/></svg>'+name;b.onclick=()=>{if(active===i)load(true);else location.hash=keys[i]};$('nav').append(b)});
const fmt=t=>new Date(t).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
let filter=0;
const names=${JSON.stringify(motorSources.map(s=>s.name))};
const filters=[...document.querySelectorAll('.filters button')];
filters.forEach((b,n)=>b.onclick=()=>{filter=n;load()});
async function load(force=false){
$('#motors').hidden=active!==4;
filters.forEach((b,n)=>b.setAttribute('aria-pressed',filter===n));
clearTimeout(timer);let id=++seq,i=active,key=keys[i],list=$('#list'),btn=$('#reload');
$('#date').textContent=new Date().toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo',dateStyle:'full'});
$('h1').textContent=labels[i];document.querySelectorAll('nav button').forEach((b,j)=>{b.classList.toggle('on',j===i);b.setAttribute('aria-pressed',j===i)});
$('#direct').href=links[i];$('#direct').textContent=(i===6?'tenki.jp':i===7?'Yahoo!路線情報':'Yahoo!ニュース')+' で開く ↗';
btn.disabled=true;$('.meta').textContent='更新中…';if(list.dataset.key!==key)list.innerHTML='<div class=empty>読み込み中…</div>';list.dataset.key=key;
let data;try{let r=await fetch('./'+key+'.json'+(force?'?v='+Date.now():''),{signal:AbortSignal.timeout(15000)});data=await r.json()}catch{}
if(id!==seq)return;btn.disabled=false;
if(data?.at&&Date.now()-data.at>2700000)data.stale=true; if(!data?.rows?.length)data={...saved[key],stale:true};else saved[key]=data;
list.replaceChildren();$('.meta').textContent=data.at?(data.stale?'前回取得　':'')+data.source+'　/　'+fmt(data.at)+' JST':'取得できませんでした';
if(!data.at){list.innerHTML='<div class=empty>配信元からデータを取得できませんでした。<a target="_blank" rel="noopener">配信元で確認する ↗</a></div>';list.querySelector('a').href=links[i]}
else {
const visible=data.rows.filter(r=>i!==4||!filter||(filter===1?!names.includes(r.source):r.source===names[filter-2]));
if(!visible.length)list.innerHTML='<div class=empty>見出しを取得できませんでした。上のリンクから配信元をご覧ください。</div>';
visible.forEach((r,n)=>{let a=document.createElement('a');a.href=r.url;a.target='_blank';a.rel='noopener';a.className='row';a.innerHTML='<b>'+String(n+1).padStart(2,'0')+'</b><div><span></span><div class=source></div></div><i>↗</i>';a.querySelector('span').textContent=r.title;a.querySelector('.source').textContent=[r.source,r.time&&fmt(r.time).slice(0,-3)].filter(Boolean).join('　');list.append(a)});}
timer=setTimeout(()=>load(),180000)}
function route(){active=Math.max(0,keys.indexOf(location.hash.slice(1)));load();$('nav .on').scrollIntoView({block:'nearest',inline:'nearest'})}
window.onhashchange=route;$('#reload').onclick=()=>load(true);window.onkeydown=e=>{if(e.key==='F5'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='r')){e.preventDefault();load(true)}};route()
</script></html>`;

import fs from 'node:fs/promises'
await fs.mkdir('public',{recursive:true})
await fs.writeFile('public/index.html',page)
for(const [i,key] of keys.entries()){
 let data
 try{
 const v=i===4?await sports():i<6?await news(i,false,true).catch(()=>news(i,true,true)):await region(i,true)
 data={...v,at:Date.now()}
 }catch(e){console.warn(key,e.message||'No rows');data={rows:[]}}
 console.log(key,data.rows.length)
 await fs.writeFile('public/'+key+'.json',JSON.stringify(data))
}
