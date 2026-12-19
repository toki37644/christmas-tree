import {sweets} from '../noel.js';
import * as T from 'three';
import {buildFir,groundBoughs} from './model.js';
import {addTrim} from './trim.js';
import {addGala} from './gala.js';
import {tagged} from '../integrated-room.js';

export function replaceRoomTree(room, center) {
  room.updateMatrixWorld(true);
  const old=[], bounds=new T.Box3();
  room.traverse(o=>{
    if(o.isMesh&&tagged(o,'pickRole')==='tree'){old.push(o);bounds.expandByObject(o,true);}
  });
  if(!old.length&&room.userData.originalFirY){
    [bounds.min.y,bounds.max.y]=room.userData.originalFirY;
  }else if(!old.length||bounds.isEmpty())throw Error('Missing original tree mounts');
  const model=buildFir();
  const mounts=model.userData.sculptRuntime;
  const trim=addTrim(model);
  const gala=addGala(model);
  // Keep the room's interactive gift pile instead of the study's display parcels.
  model.getObjectByName('base').removeFromParent();
  
  const points=new T.Box3().setFromObject(model.getObjectByName('star'),true);
  const top=points.max.y;
  const scale=(bounds.max.y-Math.max(.045,bounds.min.y))/top;
  model.scale.setScalar(scale);
  model.position.fromArray(center);
  model.position.y=Math.max(.045,bounds.min.y);
  const low=groundBoughs(model,scale,model.position.y);
  const lampClock=sweets(model,low);

  model.name='Mounted Gala fir';
  model.userData.pickRole='tree';
  model.traverse(o=>{
    if(o.isMesh&&o.material?.transmission>0)o.material.transmission=0;
    if(o.isMesh&&!/^(needle-tier-|stems$)/.test(o.name)){
      o.userData.nonBlocking=true;

    }
  });
  // Don't reparent unrelated furniture or remove the independently tagged gifts.
  for(const mesh of old) mesh.removeFromParent();
  room.add(model);
  room.updateMatrixWorld(true);
  const twigs=model.userData.sculptRuntime.anchors.map(a=>model.localToWorld(new T.Vector3().fromArray(a.anchor)));
  const star=model.getObjectByName('star');
  star.userData.runtimeFx='topper';
  return {model,star,oldCount:old.length,scale,trim,gala,twigs,lampClock};
}

export function lightTree(renderer, scene, fir) {
  // Soft warm room reflections for metal ornaments, without lighting the whole room.
  const panel=new T.Scene();
  panel.background=new T.Color(.12,.083,.054);
  const glow=(color,x,y,z,sx,sy)=>{
    const o=new T.Mesh(new T.PlaneGeometry(sx,sy),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
    o.position.set(x,y,z);o.lookAt(0,0,0);panel.add(o);
  };
  glow(new T.Color(2.6,1.87,1.27),0,2,4,3.2,2.1);
  glow(new T.Color(1.25,1.45,1.8),-4,1,-1,2,2.8);
  const gen=new T.PMREMGenerator(renderer), target=gen.fromScene(panel,.13);
  scene.environment=target.texture;scene.environmentIntensity=.29;
  const ms=new Set();
  fir.model.traverse(o=>{if(o.isMesh&&o.material?.isMeshStandardMaterial){ms.add(o.material);if(o.name.startsWith('needle-tier-'))o.material.userData.firFoliage=true;}});
  for(const m of ms){m.envMap=target.texture;m.envMapIntensity=m.userData.firFoliage?.29:.68;if(m.userData.firFoliage)m.color.multiply(new T.Color('#b1e0bf'));m.needsUpdate=true;}
  if(new URLSearchParams(location.search).get('style')==='b'){
    // Broad single highlights read more clearly than tiny doubled reflections.
    for(const m of ms)if(m.isMeshPhysicalMaterial){
      m.clearcoat=.36;
      m.roughness=Math.max(.29,m.roughness);
      m.clearcoatRoughness=.23;
    }
  }
  panel.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  gen.dispose();
  const b=new T.Box3().setFromObject(fir.model);
  const a=new T.PointLight(0xffdca8,.35,1.62,2);
  a.position.set(fir.model.position.x+.25,1.64,b.max.z+.35);
  scene.add(a);
  return a;
}
