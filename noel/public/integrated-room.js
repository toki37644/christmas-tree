import {refineSnowStreet} from './snow-street-depth.js';
import * as T from 'three';
import {framedShot,vector,corners} from './room-views.js';
const aliases={overview:['room','overview'],desk:['write','desk'],hang:['hang'],tree:['read','share','read-share','tree'],record:['music','record'],tv:['memories','tv'],gifts:['gifts'],outside:['outside','exterior']};
const anchorNames={tree:'Tree',gifts:'Gifts',desk:'Desk',tv:'CRT',record:'Turntable'};
export function tagged(object,key){
  for(let n=object;n;n=n.parent)if(n.userData?.[key]!==undefined)return n.userData[key];
}
async function bounded(task,ms,arrivalMessage){
  let timer;
  try{
    return await Promise.race([task,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Object.assign(new Error(arrivalMessage),{arrivalMessage})),ms);
    })]);
  }finally{clearTimeout(timer);}
}
export async function loadIntegrated(loader){
  const q=new URLSearchParams(location.search);
  const snowURL=globalThis.noelSnowURL??(location.hostname==='127.0.0.1'?'/__owner_local/snow.glb':null);
  const loadSnow=()=>globalThis.noelPublicAsset&&snowURL==='./assets/winter-street-9b456ea7.glb'
    ?globalThis.noelPublicAsset(snowURL,593412).then(data=>loader.parseAsync(data,'./assets/'))
    :loader.loadAsync(snowURL);
  const snowRequest=!q.has('nobackdrop')&&snowURL?loadSnow().catch(error=>({error})):null;
  const contract=globalThis.noelLayout??await bounded(fetch('./assets/web-contract-v32.json').then(r=>r.json()),20000,'房间布局读取超时，请重试。');
  const variant='room-v32-lite-tuned.glb';
  let payload=await globalThis.noelRoomModel;
  delete globalThis.noelRoomModel;
  if(payload?.arrivalMessage)throw payload;
  if(!payload){
    window.arrival.progress('正在直接下载小屋…');
    payload=await bounded(fetch('./assets/'+variant).then(r=>{
      if(!r.ok)throw Error('Room download failed');
      return r.arrayBuffer();
    }),90000,'小屋下载超时，请重试。');
  }
  window.arrival.progress('正在解码小屋…');
  const {scene}=await bounded(loader.parseAsync(payload,new URL('./assets/',location.href).href),35000,'模型解码超时，请重试。');
  payload=null;
  scene.name=variant;
  let exteriorDepth=null;
  if(!q.has('nobackdrop')&&snowURL){
    try {
      window.arrival.progress('正在准备窗外雪景…');
      const {scene:backdrop,error}=await bounded(snowRequest,8000,'雪景读取超时');
      if(error)throw error;
      backdrop.traverse(o=>{o.userData.nonBlocking=true;if(o.material){o.material.fog=false;o.material.emissiveIntensity=1.77;o.material.emissive.setRGB(1.12,1.025,.91);}});
      exteriorDepth=refineSnowStreet(backdrop,!q.has('flatdepth'));
      scene.add(backdrop);
    } catch(e) { console.warn('Snow backdrop unavailable', e.message); }
  }
  return {contract,scene,variant,backdrop:!!exteriorDepth,exteriorDepth};
}
export function integratedBoxes(meshes,anchors){
  const out={};
  for(const [id,name] of Object.entries(anchorNames)){
    const b=new T.Box3();for(const m of meshes)if(tagged(m,'pickRole')===id)b.expandByObject(m,true);
    if(b.isEmpty()){
      const p=anchors['Anchor.'+name]?.threeXYZ_m;
      if(!p)throw Error('missing pick anchor: '+ id);
      const point=vector(p);b.set(point.clone().addScalar(-.18),point.clone().addScalar(.18));
    }
    out[id]=b;
  }
  return out;
}
export function stationShot(id,contract,aspect,boxes,treePoints){
  const keys=aliases[id]||[];
  const cfg=contract.stations.find(s=>keys.some(k=>s.id.toLowerCase()===k));
  const x=cfg?.threeYUpMeters;
  if(!x)return null;
  const eye=vector(x.position),aim=vector(x.lookAtUnitDistance);
  const points=id==='overview'?Object.values(boxes).flatMap(corners):id==='tree'?treePoints:
    id==='hang'?treePoints.filter(p=>p.y>.9&&p.y<1.95):boxes[id]?corners(boxes[id]):treePoints;
  const pose=framedShot(eye,aim,aspect,points.length?points:treePoints,[.88,.9]);
  return pose;
}

export function exteriorSnow(aperture, fitPixels){
  const quiet=new URLSearchParams(location.search).get('style')==='b';
  // Snow lives between the pane and the original owner-local photo.
  const g=new T.BufferGeometry(), count=585, xyz=new Float32Array(count*3);
  const look=new Float32Array(count*3), motion=new Float32Array(count*3);
  const near=-aperture.glassY;
  let seed=9043;
  const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const between=(a,b)=>a+(b-a)*rand();
  const bands=[
    [51, .15,.63, .020,.046, .21,.41, .21,.46, .79],
    [174,.63,1.53,.013,.030, .18,.34, .20,.40, .46],
    [360,1.53,2.90,.009,.022,.11,.26, .14,.32, .22]
  ];
  let i=0;
  for(const [n,z0,z1,r0,r1,v0,v1,o0,o1,warm] of bands)for(let j=0;j<n;j++,i++){
    const k=i*3;
    xyz[k]=between(-4,3.8);xyz[k+1]=between(.03,3.85);xyz[k+2]=near-between(z0,z1);
    look[k]=between(r0,r1);look[k+1]=between(o0,o1);look[k+2]=warm;
    motion[k]=between(v0,v1);motion[k+1]=between(0,6.28);motion[k+2]=between(.6,1.5);
    if(quiet){
      motion[k]*=warm>.6?.84:warm>.3?.74:.64;
      look[k+1]*=warm>.6?1.28:warm>.3?.94:.59;
      look[k]*=warm>.6?1.27:1.12;
    }
  }
  const p=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',p);g.setAttribute('look',new T.BufferAttribute(look,3));
  if(quiet)g.setAttribute('drift',new T.BufferAttribute(motion,3));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
    defines:quiet?{LAYERED_SNOW:1}:{},
    uniforms:{pane:{value:new T.Vector4(aperture.x[0],aperture.x[1],aperture.z[0],aperture.z[1])}, glass:{value:near},px:{value:720}},
    vertexShader:`
      attribute vec3 look;uniform vec4 pane;uniform float glass;uniform float px;
      #ifdef LAYERED_SNOW
        attribute vec3 drift;
        uniform float snowTime;
      #endif
      varying float opacity;varying float warmth;
      void main(){
        vec3 w=(modelMatrix*vec4(position,1.)).xyz;
        #ifdef LAYERED_SNOW
          // Continuous trajectories in world space. The wrap points are
          // outside the lit area, even from the desk.
          float wave=snowTime*drift.z+drift.y;
          float gust=.12*sin(.43*snowTime+.34*w.z)+.037*sin(.79*snowTime+.61*w.z);
          w.x+=gust+(.024+.038*look.z)*sin(wave);
          w.y=mod(w.y-snowTime*drift.x+.012*cos(wave),4.65)-.22;
          w.z+=.038*sin(.65*wave);
        #endif
        float t=(glass-cameraPosition.z)/(w.z-cameraPosition.z);
        vec2 crossAt=mix(cameraPosition.xy,w.xy,t);
        vec2 inside=min(crossAt-pane.xz,pane.yw-crossAt);
        float gate=(cameraPosition.z>glass && t>0. && t<1.)?smoothstep(.0,.05,min(inside.x,inside.y)):0.;
        vec4 q=viewMatrix*vec4(w,1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp(px*.5*projectionMatrix[1][1]*look.x/max(.5,-q.z),.75,8.);
        // Catch moonlight on the flakes crossing the upper panes.
        float moonlit=max(0.,dot(normalize(w-cameraPosition),normalize(vec3(.195,.35,-1.))));
        opacity=gate*look.y*smoothstep(.06,.48,w.y)*(1.+.64*pow(moonlit,22.));
        #ifdef LAYERED_SNOW
          float diameter=px*.5*projectionMatrix[1][1]*look.x/max(.5,-q.z);
          gl_PointSize=clamp(diameter+1.8,3.6,12.);
          opacity*=smoothstep(.25,2.35,diameter)*(1.-smoothstep(3.84,4.4,w.y));
        #endif
        warmth=look.z*(.32+.68*exp(-pow((w.x-.3)/1.65,2.)));
        #ifdef LAYERED_SNOW
          warmth*=.21;
        #endif
      }`,
    fragmentShader:`
      varying float opacity;varying float warmth;
      void main(){
        vec2 p=(gl_PointCoord-.5)*vec2(1.16,.93);float d=length(p);
        float a=(1.-smoothstep(.06,.49,d))*opacity;
        #ifdef LAYERED_SNOW
          a=(1.-smoothstep(.095,.49,d))*opacity;
        #endif
        if(a<.003)discard;
        gl_FragColor=vec4(mix(vec3(.52,.61,.71),vec3(.89,.74,.55),warmth),a);
        #include <colorspace_fragment>
      }`
  });
  const points=new T.Points(g,material);
  material.uniforms.snowTime={value:0};
  points.name='Window: near, middle and far snow';points.frustumCulled=false;
  points.onBeforeRender=()=>{material.uniforms.px.value=fitPixels();};
  let elapsed=0;
  return {points,step(dt){
    elapsed+=dt;
    if(quiet){material.uniforms.snowTime.value=elapsed;return;}
    const breeze=.06;
    for(let i=0;i<count;i++){
      const k=i*3;
      xyz[k+1]-=dt*motion[k];xyz[k]+=dt*(breeze+.038*Math.sin(elapsed*motion[k+2]+motion[k+1]));
      if(xyz[k]<-4.)xyz[k]+=7.8;
      if(xyz[k+1]<.03)xyz[k+1]+=3.82;
      if(xyz[k]>3.8)xyz[k]=-4.;
    }
    p.needsUpdate=true;
  }};
}
export function patchIntegratedFrost(root,aperture){
  const pane=new T.Vector4(aperture.x[0],aperture.z[0],aperture.x[1]-aperture.x[0],aperture.z[1]-aperture.z[0]);
  root.traverse(o=>{
    if(!o.isMesh||!String(tagged(o,'name')??o.name).startsWith('Window.Frost'))return;
    o.material=new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,depthWrite:false,
      uniforms:{pane:{value:pane}},
      vertexShader:'varying vec2 w;void main(){vec4 world=modelMatrix*vec4(position,1.);w=world.xy;gl_Position=projectionMatrix*viewMatrix*world;}',
      fragmentShader:`varying vec2 w;uniform vec4 pane;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float frostNoise(vec2 w){
          vec2 i=floor(w),f=fract(w);vec2 b=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),b.x),mix(hash(i+vec2(0,1)),hash(i+1.),b.x),b.y);
        }
        void main(){
          vec2 q=fract((w-pane.xy)/pane.zw*vec2(6.,4.));
          float edge=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
          float jit=frostNoise(w*39.)*.043+frostNoise(w*95.)*.020;
          float rim = min(q.x,1.-q.x);
          float frost=(1.-smoothstep(.005,.105,edge+jit))*.17;
          frost+=.23*(1.-smoothstep(.025,.17,q.y+jit+frostNoise(w*18.)*.035))*(.3+.7*frostNoise(w*280.));
          frost+=.07*(1.-smoothstep(.01,.09,rim+jit));
          float crystal=smoothstep(.62,.95,frostNoise(w*327.))*frost*.25;
          vec3 rgb=mix(vec3(.56,.68,.83),vec3(.84,.9,.99),crystal*4.);
          gl_FragColor=vec4(rgb,frost+crystal);
        }`
    });
  });
}

