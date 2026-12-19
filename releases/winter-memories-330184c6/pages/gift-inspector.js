import * as T from 'three';
import {present} from './gift-model.js';

export function inspectGift(host){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
  const canvas=renderer.domElement;host.append(canvas);
  canvas.tabIndex=0;canvas.setAttribute('aria-label','旋转礼盒，方向键旋转，加减键缩放');
  canvas.style.imageRendering='pixelated';
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,20);
  camera.position.z=5;
  const pivot=new T.Group();scene.add(pivot,new T.HemisphereLight(0xfff6ef,0xffd3ad,1.54));
  for(const [x,y,z,color,power] of [[3,5,4,0xfff1d3,2.35],[-4,3,-2,0xffeac5,3.25],[-2,1,4,0xddeaff,.87]]){
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
    if(x===3){
      light.castShadow=true;light.shadow.mapSize.setScalar(1024);
      Object.assign(light.shadow.camera,{left:-1,right:1,top:1,bottom:-1});light.shadow.normalBias=.003;
    }
  }
  let yaw=-.55,pitch=.47,zoom=1,model;
  const models=new Map();
  function mount(kind){
    if(!models.has(kind)){
      const gift=present(kind);
      gift.position.y=-new T.Box3().setFromObject(gift).getCenter(new T.Vector3()).y;
      models.set(kind,gift);
    }
    pivot.clear();model=models.get(kind);pivot.add(model);
  }
  const draw=()=>{
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h||!model)return;
    // Match the room's pixel grid while keeping pointer coordinates in CSS pixels.
    const cell=innerWidth/innerHeight<.85?2:3;
    const cols=Math.max(1,Math.round(w/cell)),rows=Math.max(1,Math.round(h/cell));
    if(canvas.width!==cols||canvas.height!==rows)renderer.setSize(cols,rows,false);
    const unit=Math.min(w,h)*zoom/1.8;
    Object.assign(camera,{left:-w/unit/2,right:w/unit/2,top:h/unit/2,bottom:-h/unit/2});
    camera.updateProjectionMatrix();pivot.rotation.set(pitch,yaw,0,'XYZ');
    renderer.render(scene,camera);
  };
  const reset=()=>{yaw=-.55;pitch=.47;zoom=1;draw();};
  const scale=f=>{zoom=T.MathUtils.clamp(zoom*f,.65,1.65);};
  const pointers=new Map();
  const distance=()=>{const [a,b]=pointers.values();return Math.max(1,a.distanceTo(b));};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    if(pointers.size===2){
      const old=distance();p.set(e.clientX,e.clientY);scale(distance()/old);
    }else{
      yaw+=(e.clientX-p.x)*.012;pitch+=(e.clientY-p.y)*.012;p.set(e.clientX,e.clientY);
    }
    draw();
  };
  canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001));draw();};
  canvas.onkeydown=e=>{
    if(e.key==='Home'){e.preventDefault();e.stopPropagation();reset();return;}
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    if(e.key.startsWith('Arrow')){
      yaw+=.2*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));
      pitch+=.2*((e.key==='ArrowDown')-(e.key==='ArrowUp'));
    }else scale(e.key==='-'?.9:1.1);
    draw();
  };
  const observer=new ResizeObserver(draw);observer.observe(host);
  return {
    reset,
    thumbnail(kind){
      // Build the picker from the same lit geometry using the existing context.
      mount(kind);
      renderer.setSize(40,40,false);
      Object.assign(camera,{left:-.86,right:.86,top:.86,bottom:-.86});
      camera.updateProjectionMatrix();pivot.rotation.set(pitch,yaw,0);
      renderer.render(scene,camera);
      const icon=document.createElement('canvas');
      icon.width=icon.height=40;icon.className='gift-icon';icon.setAttribute('aria-hidden','true');
      icon.getContext('2d').drawImage(canvas,0,0);
      pivot.clear();model=null;
      return icon;
    },
    choose(kind){
      if(model?.name===kind)return;
      mount(kind);reset();
    },
    dispose(){observer.disconnect();renderer.dispose();renderer.forceContextLoss();}
  };
}
