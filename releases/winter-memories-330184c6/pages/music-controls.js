import {records} from './record-catalog.js'
export function mountMusic(songs){
  const host=document.createElement('div')
  host.id='room-player'
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>
section{position:relative;max-width:calc(100vw - 32px);font:12px var(--type);color:white;text-shadow:0 1px 2px #160900,0 0 4px #160900}
nav,label,button{display:flex;align-items:center}
#title{gap:7px;line-height:16px;width:auto;height:auto;min-height:24px;font:inherit;text-shadow:inherit;text-align:left;background:none}
section{--row:28px;padding-bottom:0;transition:padding-bottom .16s ease-out}
section.open{padding-bottom:var(--row)}
#controls{position:absolute;bottom:0;height:var(--row);animation:reveal .16s ease-out}
@keyframes reveal{from{opacity:0}to{opacity:1}}
@media(prefers-reduced-motion:no-preference){
 .playing #title svg{animation:note-hop 1.6s steps(2,end) infinite;transform-origin:50% 75%}
 @keyframes note-hop{
  0%,40%,80%,100%{transform:none}
  15%,20%{transform:translateY(-3px) rotate(-10deg)}
  55%,60%{transform:translateY(-2px) rotate(8deg)}
 }
}
@media(prefers-reduced-motion:reduce){section{transition:none}#controls{animation:none}}
@media(pointer:coarse){section{--row:36px}}
section.open::before{content:"";position:absolute;bottom:100%;height:7px;width:100%}
svg{width:14px;height:14px;fill:currentColor;shape-rendering:crispEdges;flex:none;filter:drop-shadow(0 1px 2px #180b02)}
nav{margin-left:-7px;width:fit-content}
button{justify-content:center;color:white;background:none;border:0;width:28px;height:28px;cursor:pointer;padding:0}
button:hover,button[aria-expanded=true]{background:#ffffff21}
label{position:absolute;bottom:100%;left:0;margin-bottom:7px;padding:9px 10px;gap:9px;width:170px;background:#18161299;backdrop-filter:blur(10px)}
[hidden]{display:none}
input{appearance:none;flex:1;min-width:0;background:linear-gradient(to right,white var(--v,35%),#fff4 0);height:4px;cursor:pointer}
input::-webkit-slider-thumb{appearance:none;width:10px;height:14px;background:white}
output{width:36px;text-align:right}
@media(pointer:coarse){button{width:36px;height:36px}nav{margin-left:-11px}}

#title{min-height:40px;max-width:100%;color:#fff8e8;line-height:16px}
#song{text-wrap:balance;overflow-wrap:anywhere}
#record{font:inherit;width:42px;text-shadow:inherit}
label{box-sizing:border-box;width:min(190px,90vw)}
@media(max-width:480px){#title{font-size:11px}nav{margin-left:-5px}}
</style>
<section aria-label="音乐播放器">
<button id="title" aria-controls="controls" aria-expanded="false"><svg viewBox="0 0 10 10"><path d="M3 2h3V1h4v7H9v1H7V8H6V7h1V6h2V3H6v1H4v5H3v1H1V9H0V8h1V7h2Z"/></svg><span id="song" aria-live="polite"></span></button>
<nav id="controls" hidden><button id="record">唱片</button>
<button id="toggle" aria-label="播放"><svg viewBox="0 0 10 10"><path id="symbol"/></svg></button>
<button id="next" aria-label="下一首"><svg viewBox="0 0 10 10"><path d="M1 1h2v1h1v1h1v1h2v2H5v1H4v1H3v1H1ZM7 1h2v8H7Z"/></svg></button>
<button id="gear" aria-label="设置" aria-expanded="false" aria-controls="settings"><svg viewBox="0 0 10 10"><path fill-rule="evenodd" d="M4 0h2v2h1V1h2v2H8v1h2v2H8v1h1v2H7V8H6v2H4V8H3v1H1V7h1V6H0V4h2V3H1V1h2v1h1ZM4 3v1H3v2h1v1h2V6h1V4H6V3Z"/></svg></button>
</nav>
<label id="settings" hidden>音量<input id="volume" type="range" value="35"><output id="level">35%</output></label>
</section>
`
  document.body.append(host)
  const player=root.querySelector('section')
  const byId=id=>root.getElementById(id)
  const trigger=byId('title'),controls=byId('controls'),song=byId('song')
  const toggle=byId('toggle'),symbol=byId('symbol'),next=byId('next')
  const gear=byId('gear'),settings=byId('settings'),volume=byId('volume'),level=byId('level')
  function sync(){
    const playing=songs.playing>=0
    song.textContent=records[songs.current].title
    player.classList.toggle('playing',songs.running)
    toggle.setAttribute('aria-label',playing?'暂停':'播放')
 symbol.setAttribute('d',playing?'M2 1h2v8H2ZM6 1h2v8H6Z':'M2 1h2v1h1v1h1v1h2v2H6v1H5v1H4v1H2Z')
}
  window.addEventListener('musicchange',sync)
  sync()
  function play(index){
    songs.play(index).catch(()=>window.v1UI?.notice('播放失败，请重试。'))
  }
  byId('record').onclick=()=>{expand(false);window.v1UI?.go('record',true)}
  toggle.onclick=()=>songs.playing>=0?songs.stop():play(songs.current)
  next.onclick=()=>play((songs.current+1)%records.length)
  gear.onclick=()=>{
   settings.hidden=!settings.hidden
   gear.setAttribute('aria-expanded',!settings.hidden)
  }
  volume.oninput=()=>{
   songs.volume=volume.value/100
   level.value=volume.value+'%'
   volume.style.setProperty('--v',level.value)
  }
  function expand(open){
   host.toggleAttribute('data-open',open)
   player.classList.toggle('open',open)
   controls.hidden=!open
   trigger.setAttribute('aria-expanded',open)
   if(!open && !settings.hidden)gear.click()
  }
  window.addEventListener("roomview",()=>expand(false))
  player.onpointerenter=e=>{
   if(e.pointerType==='mouse')expand(true)
  }
  player.onpointerleave=e=>{
   if(e.pointerType==='mouse' && !player.matches(':has(:focus-visible)'))expand(false)
  }
  trigger.onclick=e=>expand(e.pointerType==='mouse' || controls.hidden)
  document.addEventListener('pointerdown',e=>{
   if(!e.composedPath().includes(player))expand(false)
  })
  player.onfocusout=e=>{
   if(e.relatedTarget && !player.contains(e.relatedTarget))expand(false)
  }
  player.onkeydown=e=>{
   if(e.key==='Escape'){trigger.focus();expand(false)}
  }
}
