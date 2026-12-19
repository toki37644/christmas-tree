import {records} from './record-catalog.js';
import {mountMusic} from './music-controls.js';
export const defaultTrack=records.findIndex(record=>record.file===6); // Kavin Hoo, We Wish You A Merry Christmas
let volume=.35;
const players=new Map();
let active=null, generation=0, frame=0;
const intro='arrival';
let loading=true,gestures;

function fade(){
  cancelAnimationFrame(frame);
  let last=performance.now();
  function tick(now){
    const step=Math.max(.35,volume)*Math.max(0,now-last)/220;
    last=now;
    let pending=false;
    for(const audio of players.values()){
      const target=audio===active?volume:0;
      audio.volume=Math.abs(target-audio.volume)<=step?target:
        audio.volume+Math.sign(target-audio.volume)*step;
      if(audio.volume!==target)pending=true;
      if(!audio.volume&&audio!==active)audio.pause();
    }
    frame=pending?requestAnimationFrame(tick):0;
  }
  frame=requestAnimationFrame(tick);
}

async function play(i){
  const token=++generation;
  if(!players.has(i)){
    const path=i===intro?'./music/snow-on-eaves.wav':'./music/christmas/'+records[i].file+'.mp3';
    const local=new URL(path,import.meta.url).href;
    const audio=new Audio(globalThis.noelMediaURL?.(path)??local);
    if(audio.src!==local)audio.addEventListener('error',()=>{
      audio.src=local;
      if(active===audio)audio.play().catch(()=>{});
    },{once:true});
    audio.loop=true;
    audio.volume=active?0:volume;
    for(const event of ['playing','waiting','pause','error']){
      audio.addEventListener(event,()=>{
        if(active===audio)window.dispatchEvent(new Event('musicchange'));
      });
    }
    players.set(i,audio);
  }
  const next=players.get(i);
  if(!active)next.volume=volume;
  try{await next.play();}
  catch(error){if(token===generation)throw error;return;}
  if(token!==generation){if(next!==active)next.pause();return;}
  gestures.abort();
  document.getElementById('music-hint')?.remove();
  active=next;
  if(i!==intro)songs.current=i;
  fade();
  window.dispatchEvent(new Event('musicchange'));
}
function stop(){
  generation++;
  gestures.abort();
  active=null;
  fade();
  window.dispatchEvent(new Event('musicchange'));
}
export const songs={play,stop,current:defaultTrack,
  get volume(){return volume;},
  set volume(value){volume=value;fade();},
  get running(){return this.playing>=0 && active.readyState>=3;},
  get playing(){
  for(const [i,audio] of players)if(i!==intro&&audio===active&&!audio.paused)return i;
  return -1;
}};

function start(event){
  if(event?.target?.id==="room-player")return;
  play(loading?intro:defaultTrack).catch(()=>{
    if(!loading&&active===players.get(intro)){
      active=null;
      fade();
    }
    const hint=document.getElementById('music-hint');
    if(hint)hint.hidden=false;
  });
}
function startWithFallback(){
  gestures?.abort();
  gestures=new AbortController();
  for(const event of ['pointerdown','touchend','keydown','click']){
    window.addEventListener(event,start,{capture:true,signal:gestures.signal});
  }
  start();
}
export function enterRoom(){
  if(!loading)return;
  loading=false;
  mountMusic(songs);
  startWithFallback();
}
startWithFallback();
