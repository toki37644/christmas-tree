import {installCamera} from './snow-photo.js';
import {restoreDetails} from './mobile-detail.js';
import {fitWoolRug,hangShelfSprig,scatterThroughFir} from './wool.js';
import {raiseRoom,dressRoom} from './noel.js';
import {contactMaps,windowReflection,finishWindow} from './optics.js';
import {lightRoom,createDepthRender} from './live-render.js';
import {buildOutdoorNight} from './outdoor-night.js';
import {replaceRoomTree,lightTree} from './mounted-tree/room-tree.js';
import {createTapeTV} from './tape-tv.js';
import {createRecordInteraction} from './record-interaction.js';
import * as T from "three";
import {createV32PracticalEffects,firePulse} from "./v32-practical-effects.js";
import {createSavedCardMeshes} from './saved-card-meshes-v32.js';
import {encodeTreePosition,decodeTreePosition,locateVisibleBranch} from './card-anchors-v32.js';
import {composeIntegratedView,turn} from './portrait-cameras.js';
import {loadIntegrated,integratedBoxes,tagged,exteriorSnow,patchIntegratedFrost} from './integrated-room.js';
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import {corners,labels,vector,subjects,vertexPoints} from "./room-views.js";

const view = document.querySelector("#view");
const room = document.querySelector("#room");
const status = document.querySelector("#status");
const announcement = document.querySelector("#announcement");
const keyboardViews = document.querySelector("#keyboard-views");
const returnButton = document.querySelector("#overview");
const query = new URLSearchParams(location.search);
if(query.get('style')==='b')document.documentElement.classList.add('pixel-b');
const qa = query.has("qa");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = T.MathUtils.clamp;
const lerp = T.MathUtils.lerp;
const nameOf = (object) => {
  for (let node = object; node; node = node.parent) {
    if (node.userData.name) return node.userData.name;
  }
  return object.name;
};

function installLightControls(scene,channels,practical,{needleFill,stringPower},fir,draw){
  const names={main:'主灯',treeLights:'树上灯串',windowLights:'窗边灯串',leftWall:'左墙灯串',rightWall:'右墙灯串',desk:'台灯',fire:'壁炉',left:'左烛',right:'右烛',pine:'桌上烛',star:'树顶星',record:'唱片灯',window:'窗光'};
  const tree=fir.model;
  const reflections=new Map();
  tree.traverse(o=>{
    if(o.material?.envMap)reflections.set(o.material,o.material.envMapIntensity);
  });
  const trim=scene.getObjectByName('Noel | mantel and window');
  const treeLights=['Dense warm-white twinkling lights','Hard LED cores','Noel | filament glow'].map(name=>tree.getObjectByName(name));
  const garland=[];
  const paper=trim.getObjectByName('Noel | paper star').material;
  const paperGlow=paper.emissiveIntensity;
  const state=Object.fromEntries(Object.keys(names).map(id=>[id,true]));
  const targets=new Map(),flames=[],centers=[];
  const environment=scene.environmentIntensity;
  let lamp,emission,previous;
  scene.traverse(o=>{
    if(o.userData.lightChannel)garland.push(o);
    if(!o.isMesh)return;
    const name=nameOf(o);
    for(const mat of Array.isArray(o.material)?o.material:[o.material]){
      if(/honey fairy lights|honey yellow glass|tiny amber bulbs|Holiday .*bulbs/i.test(mat.name)){
        const {x}=new T.Box3().setFromObject(o).getCenter(new T.Vector3());
        o.userData.lightChannel=x< -2.21?'leftWall':x>1.3?'rightWall':'windowLights';
        garland.push(o);
      }
    }
    let id;
    if(/Mint pleated table lamp/i.test(name)){
      id='desk';lamp=o.material;emission=lamp.emissiveIntensity;
    }else if(/mantel flame|Mantel \| pillar candle|Mantel \| candle dish/i.test(name)){
      id=/1$/.test(name)?'right':'left';
    }else if(/Pinecones and candles.*(Flames|Red pillar)/i.test(name))id='pine';
    else if(o.userData.runtimeFx==='fire'||/Fire\.CharredLog|Soot backing/.test(name))id='fire';
    else if(o.userData.runtimeFx==='topper'||o.name==='Topper sideways facets')id='star';
    if(!id)return;
    targets.set(o,'light-'+id);
    if(id==='star'||id==='desk'||/pillar candle|mantel flame|Flames - Candle/.test(name)){
      centers.push([new T.Box3().setFromObject(o,true).getCenter(new T.Vector3()),'light-'+id]);
    }
    if(/flame/i.test(name)||o.userData.runtimeFx==='fire')flames.push([id,o]);
  });
  const box=document.createElement('section');
  box.id='light-controls';box.setAttribute('aria-label','小屋灯光');
  box.innerHTML=`<div class="light-bar"><button type="button" data-light="main">主灯</button>
    <button type="button" aria-label="更多灯光" aria-expanded="false" aria-controls="light-list">⌄</button></div>
    <div id="light-list" hidden><button type="button" id="solo-lights">只看灯串</button></div>`;
  room.append(box);
  const list=box.querySelector('#light-list'),solo=list.firstElementChild,more=box.querySelector('[aria-expanded]');
  for(const [id,name] of Object.entries(names)){
    if(id==='main')continue;
    const b=document.createElement('button');b.type='button';b.dataset.light=id;b.textContent=name;list.append(b);
  }
  function sync(){
    for(const b of box.querySelectorAll('[data-light]')){
      const id=b.dataset.light;
      b.setAttribute('aria-pressed',String(state[id]));
      b.title=(state[id]?'关闭':'打开')+names[id];
    }
    solo.textContent=previous?'恢复灯光':'只看树上灯串';
  }
  function apply(){
    for(const [id,lights] of channels)for(const [light,power] of lights)light.intensity=state[id]?power:0;
    scene.environmentIntensity=state.main?environment:.025;
    needleFill.value=state.main?1:.22;
    stringPower.value=state.treeLights?1:0;
    for(const light of treeLights)light.visible=state.treeLights;
    for(const light of garland)light.visible=state[light.userData.lightChannel];
    paper.emissiveIntensity=state.windowLights?paperGlow:0;
    const fill=state.treeLights?1:state.main?.61:state.window?.16:.045;
    fir.gala.ornamentFill.value=fill;
    for(const [mat,level] of reflections)mat.envMapIntensity=level*fill;
    if(lamp)lamp.emissiveIntensity=state.desk?emission:0;
    for(const [id,mesh] of flames)mesh.visible=state[id];
    practical.setStar(state.star);
    sync();draw();
  }
  function toggle(id){
    if(id!=='treeLights')previous=null;
    state[id]=!state[id];apply();
    announcement.textContent=names[id]+(state[id]?'已打开':'已关闭');
  }
  function expand(open){list.hidden=!open;more.setAttribute('aria-expanded',String(open));}
  more.onclick=()=>expand(list.hidden);
  solo.onclick=()=>{
    if(previous){Object.assign(state,previous);previous=null;}
    else{previous={...state};for(const id in state)state[id]=id==='treeLights';}
    apply();expand(false);more.focus({preventScroll:true});
  };
  for(const b of box.querySelectorAll('[data-light]'))b.onclick=()=>toggle(b.dataset.light);
  document.addEventListener('pointerdown',e=>{if(!box.contains(e.target))expand(false);});
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!list.hidden){expand(false);more.focus();e.stopImmediatePropagation();}
  },true);
  sync();
  return {state,targets,centers,toggle,label:id=>(state[id]?'关闭':'打开')+names[id]};
}

async function start() {
  const rigRequest=globalThis.noelRig?null:fetch('./assets/amber-light-rig.json').catch(()=>null);
  const initialRoom=globalThis.noelEntry;
  delete globalThis.noelEntry;
  const draco = new DRACOLoader().setDecoderPath("./vendor/draco/").setDecoderConfig({ type: "wasm" });
  if(matchMedia('(pointer:coarse)').matches)draco.setWorkerLimit(query.has('directModel')?1:2);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  draco.preload();
  const integrated = await loadIntegrated(loader).catch(error=>{draco.dispose();throw error;});
  window.arrival.stage(2);
  let contract = integrated?.contract;
  if (!contract) {
    const response = await fetch("./assets/anchors.json");
    if (!response.ok) throw new Error("无法读取房间场景");
    contract = await response.json();
  }
  const anchors = contract.anchorsAndCameras;
  const aperture = contract.windowApertureBlender;
  raiseRoom(integrated.scene,aperture);
  if(integrated)patchIntegratedFrost(integrated.scene,aperture);
  const fadeWindow=finishWindow(integrated.scene);
  const fir=replaceRoomTree(integrated.scene,contract.treeCenterThree);
  fitWoolRug(integrated.scene);
  const shelfFit=hangShelfSprig(integrated.scene);
  dressRoom(integrated.scene);
  const groups = [integrated.scene];
  if(!globalThis.noelModelSpec?.shape)draco.dispose();
  const scene = new T.Scene();
  scene.background = new T.Color(0x202531);
  scene.fog=new T.FogExp2(0x101b2e,.036);
  scene.add(...groups);
  const outdoor=integrated.backdrop ? new T.Group() : buildOutdoorNight();scene.add(outdoor);
  const data=await rigRequest;
  if(!globalThis.noelRig&&!data?.ok)throw Error('无法读取 Blender 灯组');
  const phone=view.clientWidth/view.clientHeight<.85;
  const rig=globalThis.noelRig??await data.json();

  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((object) => {
    if (object.isMesh&&!tagged(object,'nonBlocking')) {
      object.geometry.computeBoundingBox();
      meshes.push(object);
    }
  });
  const blocking = mesh => nameOf(mesh) !== 'Window.OuterGlass' && !tagged(mesh,'nonBlocking');

  const boxes = integrated ? integratedBoxes(meshes,anchors) : subjects(groups);
  const snow=integrated&&exteriorSnow(aperture,()=>renderer.getContext().drawingBufferHeight);
  if(snow){snow.points.visible=!query.has('nosnow');scene.add(snow.points);}
  const quietNight=query.get('style')==='b';
  const practical=integrated&&createV32PracticalEffects(integrated.scene,{quietNight,reducedMotion:()=>reduced.matches});practical?.update?.(0);
  const treeMeshes = meshes.filter(mesh=>integrated?tagged(mesh,'pickRole')==='tree'&&!tagged(mesh,'nonBlocking')&&/^(needle-tier-|stems$)/.test(mesh.name):nameOf(mesh).startsWith('Tree.'));
  const treeCenter = integrated ? vector(contract.treeCenterThree ?? boxes.tree.getCenter(new T.Vector3()).toArray()) : vector([.59,0,-1.18]);
  const treeFace = integrated ? boxes.tree.max.z - .07 : -.77;
  const treeBase = integrated ? boxes.tree.min.y + (boxes.tree.max.y - boxes.tree.min.y)*.15 : .65;
  const treeSpan = integrated ? (boxes.tree.max.y - boxes.tree.min.y)*.72 : 1.5;
  const treeWidth = integrated ? (boxes.tree.max.x - boxes.tree.min.x)*.72 : .95;
  const branchWidth = y => treeWidth * (1-y*.68);
  const treePoints = integrated ? treeMeshes.flatMap(m=>{
    const v=m.geometry.getAttribute('position'),step=Math.max(1,Math.ceil(v.count/Math.max(64,10000/treeMeshes.length))),out=[];
    for(let i=0;i<v.count;i+=step)out.push(new T.Vector3().fromBufferAttribute(v,i).applyMatrix4(m.matrixWorld));return out;
  }).concat(corners(new T.Box3().setFromObject(fir.star,true))) : vertexPoints(treeMeshes);
  const camera = new T.PerspectiveCamera(48, 1, .045, 45);
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance",
    preserveDrawingBuffer: qa });
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  scene.traverse(o=>{
    for(const m of [o.material].flat())if(m?.map)m.map.anisotropy=anisotropy;
  });
  const live=createDepthRender(renderer,phone);
  renderer.domElement.id = "scene";
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  view.append(renderer.domElement);
  const lighting=lightRoom(scene,integrated.scene,rig,phone,contactMaps(renderer,scene));
  lighting.apply('overview');
  const treeFill=lightTree(renderer,scene,fir);
  if(quietNight)lighting.channels.get('treeLights').push([treeFill,treeFill.intensity]);
  const firUniforms=scatterThroughFir(fir);
  const reflection=await windowReflection(renderer,scene,aperture);
  const hearth=quietNight&&scene.getObjectByName('Live hearth | moving reflected warmth');
  const fireBase=hearth?.intensity;
  const switches=quietNight?installLightControls(scene,lighting.channels,practical,firUniforms,fir,draw):null;
  const drawTree=(t)=>{
    if(fir.lampClock)fir.lampClock.value=t;
    fir.gala.update(t,renderer.getContext().drawingBufferHeight);
    if(hearth&&switches.state.fire)hearth.intensity=fireBase*(1+.085*firePulse(t));
  };
  renderer.domElement.addEventListener("webglcontextlost", () => {
    status.hidden = false;
    status.textContent = "3D 场景已暂停，刷新页面可重新打开。";
  });

  const ray = new T.Raycaster();
  const shots = new Map();
  let current = "overview";
  let transition = null, byKeyboard=false;

  let activePointer = null;
  let yaw=0, pitch=0;
  function looked(pose){
    if(pose.heading!==undefined){
      let heading=pose.heading+yaw,elevation=pose.elevation+pitch;
      const position=pose.position.clone().addScaledVector(new T.Vector3(1,0,0).applyQuaternion(pose.quaternion),lean.x);
      position.y+=lean.y;
      // Lean toward the pane as the gaze moves across it. Keep the
      // neutral composition and the card placement camera unchanged.
      if(current==='writing'){
        const lateral=Math.tanh(yaw/33);
        position.x+=.53*lateral;
        position.y+=.21*Math.tanh(pitch/19);
        position.z-=.19*lateral*lateral;
      }
      // Follow the open aisle when looking along either wall.
      if(current==='overview'||current==='tree'){
        const side=T.MathUtils.smootherstep(Math.abs(yaw),8,pose.pan);
        const right=yaw>0;
        position.x=lerp(position.x,right?-.15:-.67,side);
        position.x+=.34*Math.sin(yaw*Math.PI/48)*(1-side);
        position.y+=.12*Math.tanh(pitch/16)*(1-side);
        position.z=lerp(position.z,.70,side);
        position.y-=side*.23;
        elevation-=side*5;
        heading=lerp(heading,right?52:-44,side*.84);
      }
      return {...pose,position,heading,elevation,fov:pose.fov*zoom,quaternion:turn(heading,elevation)};
    }
    return {...pose,quaternion:pose.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ')))};}
  let wantedZoom=1,zoom=1, vx=0,vy=0, lastDrag=0;
  function shot(id) {
    if(!shots.has(id))shots.set(id,composeIntegratedView(id,view.clientWidth/view.clientHeight,treePoints));
    return shots.get(id);
  }

  function draw(){
    fadeWindow?.(camera,-aperture.glassY,reflection);
    lighting.apply(transition?.type==='close'?transition.id:current);
    live.draw(scene,camera,current);
  }

  function apply(pose) {
    camera.position.copy(pose.position);
    camera.quaternion.copy(pose.quaternion);
    camera.fov = pose.fov;
    camera.near=.035;
    const w = view.clientWidth, h = view.clientHeight;
    camera.setViewOffset(w, h, pose.shift * w, pose.rise * h, w, h);
    camera.updateMatrixWorld(true);
    draw();
    window.v1Scene?.paint();
  }

  function screen(point) {
    const p = point.clone().project(camera);
    if(p.z>1 || p.z< -1)return [-2,-2];
    return [(p.x + 1) / 2, (1 - p.y) / 2];
  }

  function renderResting(){ apply(looked(shot(current))); }

  const directions=document.createElement('nav');
  directions.id='directions';directions.setAttribute('aria-label','走近物件');room.append(directions);
  const stops={overview:'NOËL',tree:'祝福',desk:'写贺卡',gifts:'礼物',record:'唱片',tv:'电视'};
  for(const [role,title] of Object.entries(stops)){
    const b=document.createElement('button');
    b.type='button';b.textContent=title;b.dataset.view=role;
    if(role==='overview')b.setAttribute('aria-label','回到小屋全景');
    b.onclick=()=>move(role,role!=='overview');
    directions.append(b);
  }
  function syncMenu(ready){
    directions.hidden=current==='hang';
    directions.inert=!ready;
    for(const b of directions.children){
      if(b.dataset.view===current)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    }
  }
  function syncControls() {
    const ready = !transition;
    document.querySelector('#snow-shot').hidden=!ready;
    keyboardViews.inert = !ready;
    syncMenu(ready);
    room.dataset.view=current;
    room.classList.toggle('moving',!!transition);
    window.v1Scene?.paint();
    returnButton.hidden = ['overview','desk','hang'].includes(current);
    returnButton.disabled = !ready;
    for (const button of keyboardViews.children) {
      button.setAttribute("aria-pressed", String(button.dataset.view === current));
    }
  }

  function settle(id) {
    transition = null;
    current = id; yaw=0; pitch=0; wantedZoom=zoom=1; vx=vy=0;
    room.inert = false;
    syncControls();
    renderResting();
    announcement.textContent = labels[id] ?? (id === "overview" ? "全景" : "");
    dispatchEvent(new CustomEvent('roomview', { detail: id }));
  }

  function hitsAt(x, y) {
    const bounds = renderer.domElement.getBoundingClientRect();
    ray.near = camera.near;
    ray.far = camera.far;
    ray.setFromCamera(new T.Vector2(2 * (x - bounds.left) / bounds.width - 1,
      1 - 2 * (y - bounds.top) / bounds.height), camera);
    return ray.intersectObjects(meshes, false);
  }

  function worldBounds(points) {
    const bounds = [Infinity, Infinity, -Infinity, -Infinity];
    const point = new T.Vector3();
    for (const vertex of points) {
      point.copy(vertex).project(camera);
      const u = (point.x + 1) / 2, v = (1 - point.y) / 2;
      bounds[0] = Math.min(bounds[0], u); bounds[1] = Math.min(bounds[1], v);
      bounds[2] = Math.max(bounds[2], u); bounds[3] = Math.max(bounds[3], v);
    }
    return bounds;
  }

  // Ease from the actual line of sight, including a user's last drag and zoom.
  function move(id,keyboard=false){
    if(transition||(!Object.hasOwn(labels,id)&&!['hang','overview'].includes(id)))return false;
    byKeyboard=keyboard;
    if(current===id){dispatchEvent(new CustomEvent('roomview',{detail:id}));return false;}
    const source=looked(shot(current)),target=shot(id);
    const delta=((target.heading-source.heading+540)%360)-180;
    const distance=source.position.distanceTo(target.position);
    const span=clamp(400+distance*167+Math.abs(delta)*2.8,450,1160);
    const start=performance.now();
    activePointer=null;vx=vy=0;cursorLabel.hidden=true;
    lean.set(0,0);desiredLean.set(0,0);pinch=null;touches.clear();
    transition={id,type:'close'};
    syncControls();
    function frame(now){
      const t=reduced.matches?1:clamp((now-start)/span,0,1);
      const k=T.MathUtils.smootherstep(t,0,1),finish=shot(id);
      if(t===1){
        settle(id);
        if(keyboard&&!returnButton.hidden&&!document.querySelector('#feature-panel:not([hidden])'))returnButton.focus({preventScroll:true});
        else if(id==='overview')room.focus({preventScroll:true});
        return;
      }
      const position=source.position.clone().lerp(finish.position,k);
      const arc=4*k*(1-k)*Math.min(distance/2,1);
      position.y+=arc*.095;
      if(Math.max(source.position.z,finish.position.z)<.2)position.z+=arc*.28;
      apply({position,quaternion:turn(source.heading+delta*k,lerp(source.elevation,finish.elevation,k)),
        fov:lerp(source.fov,finish.fov,k),shift:lerp(source.shift,finish.shift,k),rise:lerp(source.rise,finish.rise,k)});
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return true;
  }

  function pick(x, y) {
    if(current==='tv'){const role=tapeTV?.pick(x,y);if(role)return role;}
    const hits=hitsAt(x,y);
    const hit=hits.find(h=>blocking(h.object));
    if(switches&&current!=='hang'){
      if(hit&&switches.targets.has(hit.object))return switches.targets.get(hit.object);
      // Keep tiny wicks and the non-blocking topper tappable even when unlit.
      const rect=view.getBoundingClientRect();
      let near=null,dist=phone?20:14;
      for(const [center,id] of switches.centers){
        if(hit&&camera.position.distanceTo(center)>hit.distance+.19)continue;
        const [u,v]=screen(center);
        const d=Math.hypot(u*rect.width+rect.left-x,v*rect.height+rect.top-y);
        if(d<dist){near=id;dist=d;}
      }
      if(near)return near;
    }
    if(current==='overview'||current==='writing'){
      // Pad small targets to a finger-sized area on phones.
      const rect=view.getBoundingClientRect();
      let near=null,dist=23;
      for(const [role,name] of Object.entries({desk:'Desk',record:'Turntable',tv:'CRT',gifts:'Gifts'})){
        const [u,v]=screen(vector(anchors['Anchor.'+name].threeXYZ_m));
        const d=Math.hypot(u*rect.width+rect.left-x,v*rect.height+rect.top-y);
        if(d<dist){dist=d;near=role;}
      }
      if(near)return near==='desk'&&current==='overview'?'writing':near;
    }
    if(!hit)return null;
    const role=tagged(hit.object,'pickRole');
    if(/hearth|mantel|fireplace|firebox|wreath/i.test(nameOf(hit.object))||role==='hearth')return 'hearth';
    if(role==='desk'&&current!=='writing'&&current!=='desk')return 'writing';
    if(!role&&/desk|letter|envelope|pleated table|tea cup|notebook/i.test(nameOf(hit.object)))return 'writing';
    return Object.hasOwn(labels,role)?role:null;
  }

  for (const [id, label] of Object.entries(labels)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "keyboard";
    button.dataset.view = id;
    button.textContent = label;
    button.addEventListener("click", () => move(id, true));
    keyboardViews.append(button);
  }
  returnButton.addEventListener("click", (event) => move("overview", event.detail === 0));
  addEventListener("keydown", (event) => {
    if (document.querySelector('dialog[open]')||window.v1UI?.saving)return;
    if(!transition&&!/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)){
      const step={ArrowLeft:[-7,0],ArrowRight:[7,0],ArrowUp:[0,5],ArrowDown:[0,-5]}[event.key];
      if(step){
        const b=shot(current);yaw=clamp(yaw+step[0],-b.pan,b.pan);pitch=clamp(pitch+step[1],-b.tilt,b.tilt);
        event.preventDefault();renderResting();return;
      }
      if(event.key==='Home'||(current==='overview'&&event.key==='Escape')){
        yaw=pitch=vx=vy=0;wantedZoom=zoom=1;renderResting();return;
      }
    }
    if (event.key === "Escape" && move(current==='hang'?'desk':'overview', true)) event.preventDefault();
  });

  const canvas = renderer.domElement;
  const lean=new T.Vector2(),desiredLean=new T.Vector2();
  const touches=new Map();
  let pinch=null,nextHover=0;
  const separation=()=>{const [a,b]=touches.values();return Math.max(2,a.distanceTo(b));};
  const cursorLabel=document.createElement('span');
  cursorLabel.id='cursor-label';cursorLabel.hidden=true;cursorLabel.setAttribute('aria-hidden','true');room.append(cursorLabel);
  function hover(e){
    if(transition||current==='hang'||current==='desk')return;
    const r=canvas.getBoundingClientRect();
    if(!reduced.matches&&['overview','tree','writing'].includes(current)){
      const travel=current==='writing'?.28:.14;
      desiredLean.set((e.clientX/r.width-.5)*travel,(.5-e.clientY/r.height)*travel*.56);
    }
    cursorLabel.style.left=Math.min(e.clientX+14,r.width-85)+'px';
    cursorLabel.style.top=Math.max(e.clientY-39,6)+'px';
    if(performance.now()<nextHover)return;
    nextHover=performance.now()+70;
    const role=pick(e.clientX,e.clientY);
    canvas.classList.toggle('point',!!role);
    if(role?.startsWith('light-')){
      cursorLabel.hidden=false;cursorLabel.textContent=switches.label(role.slice(6));return;
    }
    cursorLabel.hidden=!role||role===current||!labels[role];
    if(!cursorLabel.hidden)cursorLabel.textContent=role==='desk'?'写贺卡':labels[role];
  }
  const tapeTV=integrated?createTapeTV({root:integrated.scene,scene,camera,canvas,frame:()=>renderResting(),reducedMotion:()=>reduced.matches}):null;
  if(integrated) createRecordInteraction(integrated.scene,{scene,camera,canvas,current:()=>current,render:draw,reducedMotion:()=>reduced.matches});
  canvas.addEventListener("pointerdown", (event) => {
    if (transition || event.button !== 0 ||window.v1UI?.saving) return;
    event.preventDefault();
    cursorLabel.hidden=true;
    if(event.pointerType==='touch'){
      touches.set(event.pointerId,new T.Vector2(event.clientX,event.clientY));
      canvas.setPointerCapture(event.pointerId);
      if(touches.size===2){
        pinch={distance:separation(),zoom};activePointer=null;vx=vy=0;return;
      }
    }
    if (activePointer && activePointer.id !== event.pointerId) activePointer.moved = true;
    if (!event.isPrimary || activePointer) return;
    const { pointerId: id, clientX: x, clientY: y } = event;
    vx=vy=0;lastDrag=performance.now();
    activePointer = { id, x, y, target: pick(x, y), moved: false, yaw, pitch };
    canvas.setPointerCapture(id);
  });
  canvas.addEventListener("pointermove", (event) => {
    if(touches.has(event.pointerId))touches.get(event.pointerId).set(event.clientX,event.clientY);
    if(pinch&&touches.size===2){
      wantedZoom=clamp(pinch.zoom*pinch.distance/separation(),.50,1.12);
      if(reduced.matches){zoom=wantedZoom;renderResting();}
      return;
    }
    if (activePointer?.id === event.pointerId) {
      if (Math.hypot(event.clientX - activePointer.x, event.clientY - activePointer.y) > 8) activePointer.moved = true;
      if(activePointer.moved){
        const base=shot(current),gain=base.fov*zoom/view.clientHeight*(event.pointerType==="touch"?1.16:.82);
        const now=performance.now(),dt=Math.max(8,now-lastDrag);
        const nx=clamp(activePointer.yaw-(event.clientX-activePointer.x)*gain,-base.pan,base.pan);
        const ny=clamp(activePointer.pitch+(event.clientY-activePointer.y)*gain,-base.tilt,base.tilt);
        vx=clamp((nx-yaw)/dt,-.14,.14);vy=clamp((ny-pitch)/dt,-.09,.09);
        yaw=nx;pitch=ny;lastDrag=now;
        if(reduced.matches)renderResting();
      }
    } else if (event.pointerType === "mouse") {
      hover(event);
    }
  });
  canvas.addEventListener('wheel',e=>{
    if(transition||e.ctrlKey||current==='desk')return;
    e.preventDefault();
    wantedZoom=clamp(wantedZoom*Math.exp(clamp(e.deltaY,-120,120)*.0015),.54,1.12);
    if(reduced.matches){zoom=wantedZoom;renderResting();}
  },{passive:false});
  function endPointer(event) {
    touches.delete(event.pointerId);if(touches.size<2)pinch=null;
    if (activePointer?.id !== event.pointerId) return;
    if(performance.now()-lastDrag>75||reduced.matches||event.type==='pointercancel')vx=vy=0;
    const pointer = activePointer;
    activePointer = null;
    if (event.type !== "pointerup" || pointer.moved ||
        Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 8) return;
    if (pick(event.clientX, event.clientY) !== pointer.target) return;
    if(current==='hang'){
      const [left,top,right,bottom]=worldBounds(treePoints);
      const u=event.clientX/view.clientWidth,v=event.clientY/view.clientHeight;
      if(pointer.target==='tree'||(u>=left&&u<=right&&v>=top&&v<=bottom))window.v1UI?.placeDraft(event.clientX,event.clientY);
      else if(!window.v1UI?.saving)move('desk');
      return;
    }
    if(pointer.target?.startsWith('light-')){
      switches.toggle(pointer.target.slice(6));cursorLabel.hidden=true;return;
    }
    if(tapeTV?.activate(pointer.target))return;
    if (window.v1UI) window.v1UI.activate(pointer.target);
    else if(pointer.target)move(pointer.target);
  }
  canvas.addEventListener('pointercancel',endPointer);
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,endPointer);
  canvas.addEventListener("pointerleave", () => {canvas.classList.remove("point");cursorLabel.hidden=true;desiredLean.set(0,0);});
  addEventListener("blur", () => { activePointer=null;touches.clear();pinch=null;vx=vy=0; });

  function resize() {
    const w = view.clientWidth, h = view.clientHeight;
    shots.clear();
    const ratio=query.get('style')==='b'
      ?Math.min(w/h<.85?1.5:1,Math.sqrt(3200000/(w*h)))
      :Math.min(Math.max(devicePixelRatio || 1,phone?2:1.45),phone?2.75:2.5,Math.sqrt((phone?3200000:8300000)/(w*h)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    if (!transition) renderResting();
  }
  addEventListener("resize", resize);
  document.body.classList.add('inside');
  syncControls();
  resize();
  window.arrival.stage(3);

  const { mount } = await import('./features.js');
  function restoreFirAnchor(anchor){
    const point=decodeTreePosition(anchor);
    if(!point||anchor?.startsWith('branch-v1-m33-'))return point;
    let nearest=point,best=.42**2;
    for(const twig of fir.twigs){
      const dist=twig.distanceToSquared(point);
      if(dist<best){nearest=twig;best=dist;}
    }
    return nearest;
  }
  const savedCards=integrated?createSavedCardMeshes(scene,{resolve:restoreFirAnchor}):null;
  if (!query.has('explore')) await mount({
    initialRoom, supports3DCards:!!savedCards,
    hasCardMesh:id=>savedCards?.has(id),
    syncCards(items){if(savedCards){savedCards.sync(items);draw();}},
    go: move, tapeTV,
    moving:()=>!!transition,
    envelope:()=>screen(vector(anchors['Anchor.Desk'].threeXYZ_m)),
    keyboard:()=>byKeyboard,
    project(x, y, gift = false, anchor = null) {
      const attached=integrated&&!gift&&restoreFirAnchor(anchor);
      if(attached)return screen(attached);
      const giftBox=boxes.gifts, giftCenter=giftBox.getCenter(new T.Vector3());
      return screen(gift ? (integrated ? new T.Vector3(giftCenter.x+(x-.5)*.60,giftCenter.y+y*.10,giftBox.max.z) :
        new T.Vector3(.25 + x * .65, .22 + y * .12, -.55)) :
        new T.Vector3(treeCenter.x+(x-.5)*branchWidth(y), treeBase+y*treeSpan, treeFace));
    },
    suggestSpot(){
      if(!integrated)return {x:.47,y:.53};
      const r=canvas.getBoundingClientRect();
      for(const [u,v] of [[.50,.39],[.47,.46],[.41,.36],[.55,.34],[.50,.51],[.43,.50]]){
        const s=this.place(r.left+r.width*u,r.top+r.height*v);
        if(s)return s;
      }
      return null;
    },
    place(clientX, clientY) {
      if(integrated){
        const at=locateVisibleBranch({x:clientX,y:clientY,hitsAt,blocking,nameOf,roleOf:m=>tagged(m,'pickRole'),camera});
        if(!at)return null;
        const y=clamp((at.y-treeBase)/treeSpan,0,1);
        return {x:clamp((at.x-treeCenter.x)/branchWidth(y)+.5,0,1),y,anchor:encodeTreePosition(at)};
      }
      const b = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2(2 * (clientX-b.left)/b.width-1, 1-2*(clientY-b.top)/b.height), camera);
      const p = new T.Vector3();
      if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1), -treeFace), p)) return null;
      const y=clamp((p.y-treeBase)/treeSpan,0,1);
      return {x:clamp((p.x-treeCenter.x)/branchWidth(y)+.5,0,1),y};
    },
    current: () => current,
  });
  room.inert=!status.hidden;
  installCamera(canvas,()=>live.draw(scene,camera,current,true),draw);
  document.documentElement.dataset.ready = "true";
  window.arrival.finish();
  if(globalThis.noelModelSpec?.shape)setTimeout(()=>restoreDetails(integrated.scene,draco,draw),500);

  if(snow){
    let previous=performance.now();
    let elapsed=0;
    function fall(now){
      const dt=Math.min((now-previous)/1000,.06);previous=now;
      if(!document.hidden&&dt>0){
        tapeTV?.update(now/1000,current);
        if(!reduced.matches){
          if(!transition){
            zoom=lerp(zoom,wantedZoom,1-Math.exp(-dt*15));
            if(!activePointer)lean.lerp(desiredLean,1-Math.exp(-dt*6));
          }
          elapsed+=dt;
          const time=quietNight?elapsed:now/1000;
          snow.step(dt);practical.update(time);drawTree(time);
          if(!transition&&!activePointer&&Math.hypot(vx,vy)>.00015){
            const base=shot(current),decay=Math.exp(-dt*9);
            yaw=clamp(yaw+vx*(1-decay)*111,-base.pan,base.pan);
            pitch=clamp(pitch+vy*(1-decay)*111,-base.tilt,base.tilt);
            vx*=decay;vy*=decay;
          }
        }
        if(!transition&&(!reduced.matches||current==='tv'))renderResting();
      }
      requestAnimationFrame(fall);
    }
    requestAnimationFrame(fall);
  }
  if (qa) installQA();
  function installQA() {
    const gl = renderer.getContext();
    const gpu = gl.getExtension("WEBGL_debug_renderer_info");
    const pickNames = { tree: "Tree", gifts: "Gifts", desk: "Desk", tv: "CRT", record: "Turntable" };
    window.previewQA = {
      tapeTV,
      savedCardCount:()=>savedCards?.count()??0,
      live:()=>({mode:'geometry',...live.state(),...lighting.state(),outdoor:outdoor.userData.partCount,streetBatches:outdoor.children.filter(x=>x.isMesh).length}),
      move,
      shotInfo:id=>{const q=shot(id);return {position:q.position.toArray(),heading:q.heading,elevation:q.elevation,fov:q.fov};},
      roomFit:()=>{
        const bound=o=>new T.Box3().setFromObject(o,true);
        const floor=bound(fir.model.getObjectByName('needle-tier-ground')??fir.model.getObjectByName('needle-tier-0')).min.y;
        const roof=bound(integrated.scene.getObjectByName('Ceiling')).min.y;
        return {floor,roof,shelfFit,windowHead:aperture.z[1],stand:!!fir.model.getObjectByName('Weighted linen tree stand')};
      },
      mountedFir:()=>({scale:fir.scale,oldTreeRemoved:fir.oldCount,lights:fir.gala.lights,galaAudit:fir.gala.audit,twigs:fir.twigs.length,bounds:[boxes.tree.min.toArray(),boxes.tree.max.toArray()],exteriorDepth:!!integrated.exteriorDepth}),
      state: () => ({ assetMode:integrated ? "v32" : "baseline", assetVariant:integrated?.variant??null, backdrop:!!integrated?.backdrop, sceneMeshCount:meshes.length, practical:practical?.count??null, current,transition,position:camera.position.toArray(),yaw,pitch,zoom,fov: camera.fov,
        forward: camera.getWorldDirection(new T.Vector3()).toArray() }),
      stats: () => ({ framebuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], draws: renderer.info.render.calls,
        triangles: renderer.info.render.triangles, webgl: gl.getParameter(gl.VERSION),
        renderer: gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL), error: gl.getError() }),
      pick,
      targets: () => Object.fromEntries(Object.entries(pickNames).map(([id, name]) => {
        const uv = screen(vector(anchors[`Anchor.${name}`].threeXYZ_m));
        const pixel = [uv[0] * view.clientWidth, uv[1] * view.clientHeight];
        return [id, { uv, pixel, hit: pick(...pixel) }];
      })),
      subjectBounds: (id) => worldBounds(current === id ? shot(id).framingPoints : corners(boxes[id])),
      treeBounds: () => worldBounds(treePoints),
    };
  }
}

start().catch((error) => {
  console.error(error);
  window.arrival.fail(error.arrivalMessage);
  window.previewError = String(error);
});



