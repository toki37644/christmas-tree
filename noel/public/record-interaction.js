import * as T from 'three';
import {el,button} from './api.js';

import {turntable,vinyl} from './hi-fi.js';
import {songs,defaultTrack} from './room-music.js';
const tracks=[
  0x932839,0xe4b96e,0x21695d,0x6e94ad,0x6b4266,0xd98878,0x317683,
  0xe8d8ad,0x7e3d27,0x65824d,0xc25933,0x343f62,0xcfa14b,0x513747
].map((color,i)=>({color,title:'唱片 '+(i+1)}));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const v=(x,y,z)=>new T.Vector3(x,y,z);
const smooth=t=>t*t*(3-2*t);
const matte=(color)=>new T.MeshStandardMaterial({color,roughness:.72});
function coverTexture(track){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');
 c.fillStyle='#e3d3b5';c.fillRect(0,0,256,256);c.fillStyle='#'+track.color.toString(16);c.fillRect(9,9,238,238);
 c.strokeStyle='#e1c7a3';c.lineWidth=1.5;c.strokeRect(17,17,222,222);
 c.fillStyle='#e1c7a3';c.beginPath();c.arc(128,128,88,0,Math.PI*2);c.fill();
 c.fillStyle='#'+track.color.toString(16);c.beginPath();c.arc(128,128,84,0,Math.PI*2);c.fill();
 c.translate(128,128);
 c.rotate(tracks.indexOf(track)*Math.PI/18);
 c.strokeStyle='#eee2c6';c.lineWidth=4;c.lineCap='round';
 for(let i=0;i<6;i++){
   c.rotate(Math.PI/3);
   c.beginPath();c.moveTo(0,0);c.lineTo(0,64);
   for(const side of [-1,1]){c.moveTo(0,43);c.lineTo(side*13,55);}
   c.stroke();
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function heldMeshes(){
 const g=new T.Group(),sleeve=new T.Group(),{disc,label}=vinyl();
 const shell=new T.Mesh(new T.BoxGeometry(.266,.266,.007),matte(0xc3ac87));sleeve.add(shell);
 const cover=new T.Mesh(new T.PlaneGeometry(.26,.26),new T.MeshBasicMaterial({side:T.DoubleSide}));cover.position.z=.004;sleeve.add(cover);
 const back=new T.Mesh(new T.PlaneGeometry(.26,.26),new T.MeshBasicMaterial({side:T.DoubleSide}));back.position.z=-.004;sleeve.add(back);
 g.add(sleeve,disc);g.visible=false;return {g,sleeve,disc,cover,back,label};
}
export function createRecordInteraction(root,{scene,camera,canvas,current,render,reducedMotion=()=>false}){
 const sleeves=new Map(),deck=[],ray=new T.Raycaster(),uv=new T.Vector2(),m=heldMeshes();
 let phase='idle',held=null,selected=defaultTrack,press=null,draw=null,animToken=0,raf=0,lastSpin=0;
 root.updateMatrixWorld(true);
 root.traverse(o=>{
   if(!o.isMesh || !o.visible)return;
   const name=o.userData?.name || o.name;
   const lp=/^LP (?:Sleeve|spine print) (\d{2})(?:\.|$)/.exec(name);
   if(lp){
      const id=+lp[1];if(id>tracks.length){o.visible=false;return;}if(!sleeves.has(id))sleeves.set(id,{parts:[],track:id-1,id});
      const entry=sleeves.get(id);entry.parts.push(o);if(name.startsWith('LP Sleeve'))entry.main=o;
      o.userData.recordSleeve=id;
   }
   if(/^Record\.(?:Player|Disc|Control|Tonearm)/.test(name))deck.push(o);
 });
 const map=tracks.map(coverTexture),nominal=deck.find(o=>(o.userData?.name||o.name)==='Record.Disc');
 const rim=deck.find(o=>(o.userData?.name||o.name)==='Record.Player');
 if(!nominal||!rim||sleeves.size===0)return null;
 // Space the spines across the original shelf. Keep stationary hit
 // meshes so the moving sleeve cannot trigger its neighbour under the mouse.
 const targets=[];
 const first=sleeves.get(1).main.position.z;
 for(const rec of sleeves.values()){
   const z=first+.0158/2-(rec.track+.5)*.0158*24/tracks.length;
   const main=rec.main;
   main.rotation.x=0;
   main.scale.z=.86*.0158*24/tracks.length/.032;
   main.material=main.material.clone();
   main.material.color.setHex(tracks[rec.track].color);
   const dx=1.205-(main.position.x-.0875*main.scale.x);
   for(const part of rec.parts){
     part.position.z=z;
     part.position.x+=dx;
     part.userData.restX=part.position.x;
     if(part!==main)part.scale.z*=1.9;
     part.updateMatrixWorld(true);
   }
   const target=main.clone();
   target.scale.z=.0158*24/tracks.length/.032;
   target.updateMatrix();
   target.matrixWorld.multiplyMatrices(main.parent.matrixWorld,target.matrix);
   targets.push(target);
 }
 const machine=turntable();
 machine.body.position.copy(new T.Box3().setFromObject(rim).getCenter(v(0,0,0)));
 for(const part of deck)part.visible=false;
 scene.add(machine.body,m.g);
 const platter=machine.body.localToWorld(v(-55,54,0));
 const activeDisc=m.disc.clone(true);
 activeDisc.position.copy(platter);scene.add(activeDisc);
 const activeFace=activeDisc.children[m.disc.children.indexOf(m.label)];
 activeFace.material=activeFace.material.clone();
 activeFace.material.color.setHex(tracks[selected].color);
 let hover=null,previewTimer,slideFrame,paused=false;
 const update=()=>{draw?.();render?.();canvas.dispatchEvent(new Event('record-change'));};
 function state(){return {phase,preview:hover?.track??null,selected,playing:songs.playing};}
 function pulse(){
   if(raf||reducedMotion()||current()!=="record")return;
   lastSpin=performance.now();
   function spin(now){
      raf=0;if(songs.playing<0||current()!=="record")return;
      activeDisc.rotation.y+=(now-lastSpin)*.00349;lastSpin=now;
      if(current()==='record')render?.();
      raf=requestAnimationFrame(spin);
   }raf=requestAnimationFrame(spin);
 }
 function tween(duration,paint){
   const token=++animToken;
   if(reducedMotion()){paint(1);render?.();return Promise.resolve(true);}
   return new Promise(done=>{
    const began=performance.now();
    function frame(now){if(token!==animToken){done(false);return;}
      const t=clamp((now-began)/duration,0,1);paint(smooth(t));render?.();
      if(t<1)requestAnimationFrame(frame);else done(true);
    }requestAnimationFrame(frame);
   });
 }
 const sPos=v(0,0,0),sQuat=new T.Quaternion(),yAxis=v(0,1,0),front=new T.Quaternion().setFromAxisAngle(yAxis,-Math.PI/2);
 const hand=v(platter.x-.18,platter.y+.10,platter.z-.12);
 let handScale=.7;
 function composeHand(){
   // Place the cover in the clear space left and below the platter as a
   // stable world-space pose chosen once, rather than attach it to the screen.
   const rect=canvas.getBoundingClientRect(),portrait=rect.width<rect.height;
   const from=camera.position;
   const aim=v(portrait?-.48:-.34,portrait?.025:-.08,.2).unproject(camera).sub(from);
   const x=clamp(from.x+(platter.x-from.x)*.47,from.x+.12,platter.x-.10);
   if(Math.abs(aim.x)>.02)hand.copy(from).addScaledVector(aim,(x-from.x)/aim.x);
   const local=hand.clone().applyMatrix4(camera.matrixWorldInverse);
   const px=portrait?.36:.19;
   handScale=clamp((2*-local.z*Math.tan(T.MathUtils.degToRad(camera.fov*.5))*rect.width/rect.height*px)/.266,.42,.9);
 }
 async function pull(rec){
   if(phase!=='idle'||!rec?.main)return;
   selected=rec.track;paused=false;
   held=rec;phase='pulling';composeHand();
   setHover(null,false);
   listen(selected);
   rec.main.getWorldPosition(sPos);rec.main.getWorldQuaternion(sQuat);
   for(const o of rec.parts)o.visible=false;
   m.g.visible=true;m.sleeve.visible=true;m.disc.visible=false;
   m.cover.material.map=map[rec.track];m.back.material.map=map[rec.track];m.cover.material.needsUpdate=m.back.material.needsUpdate=true;
   m.sleeve.position.set(0,0,0);m.sleeve.rotation.set(0,0,0);m.sleeve.scale.setScalar(1);m.g.position.copy(sPos);m.g.quaternion.copy(sQuat);update();
   const reached=await tween(480,t=>{
      machine.cue(smooth(clamp(t*2,0,1)));
      const slide=clamp(t*2,0,1),lift=clamp(t*2-1,0,1);
      m.g.position.copy(sPos);m.g.position.x-=.235*smooth(slide);
      m.g.position.lerp(hand,smooth(lift));m.g.quaternion.copy(sQuat).slerp(front,smooth(lift));m.sleeve.scale.setScalar(1+(handScale-1)*smooth(lift));
   });
   if(reached)await place(rec);
 }
 function restore(){
   animToken++;
   if(held)for(const o of held.parts)o.visible=true;
   held=null;m.g.visible=false;m.sleeve.visible=false;m.disc.visible=false;phase='idle';update();
 }
 async function place(rec){
   phase='placing';update();
   const discStart=v(hand.x-.005,hand.y+.05,hand.z+.03);
   const mid=v(platter.x-.025,platter.y+.15,platter.z+.015);
   m.g.quaternion.identity();m.g.position.copy(discStart);
   m.sleeve.position.set(0,-.027,-.030);m.sleeve.rotation.y=-Math.PI/2;
   m.disc.visible=true;m.disc.scale.setScalar(handScale);m.disc.rotation.set(0,0,Math.PI*.43);m.disc.position.set(0,0,0);m.label.material.color.setHex(tracks[rec.track].color);
   const ok=await tween(590,t=>{
     m.g.position.copy(t<.62?discStart.clone().lerp(mid,t/.62):mid.clone().lerp(platter,(t-.62)/.38));
     m.disc.rotation.z=(1-t)*Math.PI*.43;m.disc.scale.setScalar(handScale+(1-handScale)*t);
     m.sleeve.position.y=-.027+.1*t;m.sleeve.position.x=-.18*t;m.sleeve.position.z=-.03-.18*t;
     if(t>.45)m.sleeve.visible=false;
     if(t>.45)activeDisc.visible=false;
   });
   if(!ok)return;

   activeDisc.visible=true;activeDisc.rotation.y=0;activeFace.material.color.setHex(tracks[rec.track].color);
   await tween(220,t=>machine.cue(1-t));
   restore();
 }
 function listen(i){
   songs.play(i).catch(()=>window.v1UI?.notice('请点击唱盘开启音乐。'));
 }
 window.addEventListener('musicchange',()=>{pulse();update();});
 function toggle(){
   paused=songs.playing===selected;
   if(paused)songs.stop();else listen(selected);
 }
 function setHover(rec,preview=true){
   if(rec===hover)return;
   hover=rec;
   clearTimeout(previewTimer);
   if(preview){
     if(rec)previewTimer=setTimeout(()=>listen(rec.track),140);
     else if(paused)songs.stop();
     else listen(selected);
   }
   cancelAnimationFrame(slideFrame);
   const begin=performance.now();
   const parts=[...sleeves.values()].flatMap(item=>item.parts.map(part=>({
     part,start:part.position.x,end:part.userData.restX-(item===rec ? .048 : 0)
   })));
   function slide(now){
     const t=reducedMotion()?1:smooth(clamp((now-begin)/170,0,1));
     for(const {part,start,end} of parts){
       part.position.x=start+(end-start)*t;
       part.updateMatrixWorld(true);
     }
     render();
     if(t<1)slideFrame=requestAnimationFrame(slide);
   }
   slideFrame=requestAnimationFrame(slide);
 }
 function hit(x,y){
   const rect=canvas.getBoundingClientRect();uv.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
   ray.setFromCamera(uv,camera);
   const id=ray.intersectObjects(targets,false)[0]?.object.userData.recordSleeve;
   if(id)return sleeves.get(id);
   return ray.intersectObjects([machine.body,activeDisc],true).length?'deck':null;
 }
 function can(p){return phase==='idle'&&!!p;}
 function action(p){
   if(p==='deck')toggle();
   else void pull(p);
 }
 canvas.addEventListener('pointermove',e=>{
   if(current()!=='record'||phase!=='idle'||e.pointerType!=='mouse')return;
   const picked=e.buttons?null:hit(e.clientX,e.clientY);
   setHover(picked==='deck'?null:picked);
 });
 for(const event of ['pointerleave','pointercancel'])canvas.addEventListener(event,()=>setHover(null));
 window.addEventListener('blur',()=>setHover(null));
 canvas.addEventListener('pointerdown',e=>{
   if(current()!=='record'||!e.isPrimary||e.button!==0)return;
   // Keep the scene orbit handler in charge of drags; actual prop actions
   // are consumed on pointerup only after the matching ray hit.
   const picked=hit(e.clientX,e.clientY);press=can(picked)?{id:e.pointerId,x:e.clientX,y:e.clientY,picked}:null;
 },true);
 canvas.addEventListener('pointerup',e=>{
   const p=press;press=null;
   if(current()!=='record'||!p||p.id!==e.pointerId||Math.hypot(e.clientX-p.x,e.clientY-p.y)>8||p.picked!==hit(e.clientX,e.clientY)||!can(p.picked))return;
   e.stopImmediatePropagation();
   // The scene also observes this gesture to support dragging. Release that
   // gesture through its existing cancel handler so the next tap is accepted.
   action(p.picked);
   canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:e.pointerId,bubbles:false}));
 },true);
 canvas.addEventListener('pointercancel',()=>{press=null;},true);
 addEventListener('roomview',e=>{
    if(e.detail==='record')pulse();
    else{draw=null;press=null;setHover(null);}
 });
 function print(panel){
   const info=el('p',null,{className:'record-instruction'});info.setAttribute('role','status');panel.append(info);
   const actions=el('div',null,{className:'actions record-actions'});panel.append(actions);
   function redraw(){
      info.textContent=phase!=='idle'?'换片中…':songs.playing>=0?'正在播放 '+tracks[songs.playing].title:'点击唱片即可播放';
      actions.replaceChildren();
      if(phase==='idle'){
        actions.append(button(songs.playing>=0?'暂停':'播放',toggle));
        const keys=el('details',null,{className:'record-alt-keys'});keys.append(el('summary','用按钮选唱片'));
        tracks.forEach((t,i)=>keys.append(button(t.title,()=>pull([...sleeves.values()].find(rec=>rec.track===i)))));
        actions.append(keys);
      }
   }
   draw=redraw;redraw();
 }
 const controller={print,state,testTargets(){
   const rect=canvas.getBoundingClientRect();
   const proj=(point)=>{point.project(camera);return [rect.left+(point.x+1)*rect.width/2,rect.top+(1-point.y)*rect.height/2];};
   const records=[...sleeves.values()].map(rec=>{
     const b=new T.Box3().setFromObject(rec.main);const u=b.getCenter(v(0,0,0));u.x=b.min.x+.001;u.y=b.max.y-.033;
     const pixel=proj(u);return {id:rec.id,track:rec.track,pixel,hit:hit(...pixel)?.id??null};
   });
   const disk=proj(platter.clone());return {records,disk,discHit:hit(...disk)==='deck'};
 }};
 window.v32Record=controller;return controller;
}
export function record(ui,panel){
  const style=document.querySelector('link[data-physical-record]');
  if(!style){const css=el('link',null,{rel:'stylesheet',href:'./record-interaction.css'});css.dataset.physicalRecord='';document.head.append(css);}
  panel.classList.add('physical-record');
  panel.append(el('h2','挑张唱片'));
  window.v32Record?.print(panel);
  addEventListener('roomview',function clean(e){if(e.detail!=='record'){panel.classList.remove('physical-record');removeEventListener('roomview',clean);}});
}
