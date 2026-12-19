import * as T from 'three';
import {V, geometry, segment, addMesh,ballHook} from './model.js';
const tau=2*Math.PI;
const pos=(a,y,r)=>V(Math.sin(a)*r,y,Math.cos(a)*r);
const radius=v=>Math.hypot(v.x,v.z);
export function addGala(root){
 const pixel=new URLSearchParams(globalThis.location?.search).get('style')==='b';
 let seed=716192;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const pick=(xs)=>xs[Math.floor(rand()*xs.length)];
 const anchor=root.userData.sculptRuntime.anchors;
 const shop=new T.Group();shop.name='Gala ornaments';root.add(shop);
 const mat=(color,metalness,roughness,opt={})=>new T.MeshPhysicalMaterial({color,metalness,roughness,clearcoat:.58,clearcoatRoughness:.16,...opt});
 const reds=[0xa90821,0xc0212c,0x80142b,0x9e1b21];
 const gold=[0xc7a169,0xd4ae5d,0xe0bc7e,0xe6ca8b];
 const batches=[[],[],[],[]],wires=[],occupied=[];
 const tierN=14;
 for(const o of root.getObjectByName('decor').children) if(o.isGroup)occupied.push(o.position.clone());
 const fixed=occupied.slice();
 for(let tier=0;tier<tierN;tier++){
  const y=.355+1.72*tier/(tierN-1);
  const n=Math.round((26-16*tier/(tierN-1)));
  const group=anchor.filter(p=>p.k>.38&&Math.abs(p.anchor[1]-y)<.089).map(p=>V(...p.anchor));
  for(let j=0;j<n;j++){
   const x=j*tau/n+tier*2.399963+(rand()-.5)*.15;
   const v=pos(x,0,1); const options=group.filter(p=>p.dot(v)/Math.max(.01,radius(p))>.918);
   if(!options.length)continue;
   const max=Math.max(...options.map(radius));const goal=max*(.81+rand()*.17);
   const kind=rand()<.53?0:rand()<.64?1:rand()<.62?2:3;
   const scale=(.025+rand()*.021)*(1-tier*.017);
   const drop=.027+scale*(kind===3?1.65:1.01);
   let best,score=-99,hang;
   for(const p of options){
    const q=p.clone();const move=(.022+scale*.24)/Math.max(.06,radius(q));q.x*=1+move;q.z*=1+move;q.y-=drop;
    
    if(q.y<.18||occupied.some(s=>s.distanceToSquared(q)<Math.pow(.035+scale*.64,2)))continue;
    const z=-2.8*Math.abs(radius(p)-goal)-2.2*Math.abs(p.y-y)+q.dot(v)/Math.max(.03,radius(q))*.16;
    if(z>score){score=z;best=p;hang=q;}
   }
   if(!best)continue;
   const tall=kind===3?1.65:kind===2?1.22:1.0;
   const tip=hang.clone();tip.y+=scale*(kind===3?tall:1)*.96+.002;

   occupied.push(hang);
   batches[kind].push({p:hang,scale,tall:kind===3?tall:1,attach:best,tip,rot:rand()*tau,color:pick(kind===0?reds:gold)});
  }
 }
 const remove=[];
 // Thin only the crimson and pale cut-glass spheres; keep the gilded ribs,
 // icicles, bows, and lighting positions exactly as before.
 for(const [cat,ratio] of ([[0,.22],[1,.27]])){
  const chosen=batches[cat];
  const areas=Array.from({length:7},()=>[]);
  for(const b of chosen)areas[Math.min(6,Math.max(0,Math.floor((b.p.y-.17)/.29)))].push(b);
  const visible=batches.flat();
  let count=0;
  for(const area of areas){
   const n=Math.round(area.length*ratio);
   for(let i=0;i<n;i++){
    let best=null,score=-1;
    for(const a of area){
     if(a.removed)continue;
     let crowd=0;
     for(const b of visible){
      if(b===a||b.removed)continue;
      const d=a.p.distanceTo(b.p);
      if(d<.23)crowd+=Math.pow(1-d/.23,2);
     }
     if(crowd>score){score=crowd;best=a;}
    }
    if(best){best.removed=true;count++;}
   }
  }
  batches[cat]=chosen.filter(x=>!x.removed);
  remove.push(count);
 }
 const placed=batches.flat();
 const hooks=new Map(anchor.map(row=>[row.anchor.join(':'),ballHook(row)]));
 if(pixel){
  // Stagger colours by height and azimuth without disturbing the seeded lights.
  const palette=[0xb20719,0xffb828,0x12c6af,0xf6e7ca,0x216ccc,0xffb828,0xb20719,0x09ac96,0x216ccc];
  const blueAlternates=[0xffce75,0xb20719,0xffe3bc,0x3069ae,0xdba047];
  let blueIndex=0;
  placed.forEach((b,i)=>{
   const sector=Math.floor((Math.atan2(b.p.x,b.p.z)+Math.PI)*3);
   const slot=(sector+Math.floor(b.p.y*17)+i)%palette.length;
   b.color=palette[slot]===0x216ccc?blueAlternates[blueIndex++%blueAlternates.length]:palette[slot];
  });
  // Settle crowded balls on nearby twigs, keeping the same height band.
  const twigs=anchor.filter(a=>a.k>.48).map(a=>hooks.get(a.anchor.join(':')));
  for(const batch of batches.slice(0,3))for(const b of batch){
    const start=hooks.get(b.attach.toArray().join(':'));
    const center=V();
    const low=start.y-b.scale-.012<.25;
    const reach=low ? .36 : .22;
    let best=-Infinity;
    for(const hook of twigs){
      const move=hook.distanceToSquared(start);
      if(move>reach**2||(!low&&Math.abs(hook.y-start.y)>.115))continue;
      center.copy(hook);center.y-=b.scale+.012;
      if(center.y<.25)continue;
      let gap=.17**2;
      for(const p of fixed)gap=Math.min(gap,center.distanceToSquared(p));
      for(const other of placed){
        if(other===b)continue;
        const d=center.distanceToSquared(other.p);
        if(d<.08)gap=Math.min(gap,(d-.72*(radius(center)-radius(other.p))**2)*(other.color===b.color?.65:1));
      }
      const score=gap-.23*move+.09*(radius(hook)-radius(start));
      if(score>best){best=score;b.attach=hook;}
    }
    if(best===-Infinity)b.attach=start;
    b.p.copy(b.attach);b.p.y-=b.scale+.012;
    b.tip.copy(b.p);b.tip.y+=b.scale*.96+.002;
  }
 }
 // Keep a few large accents and the original cap positions in both views.
 for(const batch of batches.slice(0,3))for(const b of batch){
  let radius=b.scale>=.032&&b.rot>=tau*.25 ? b.scale*.78 : b.scale;
  const paleOrGold=pixel ? [0xffb828,0xf6e7ca,0xffce75,0xffe3bc,0xdba047].includes(b.color) : gold.includes(b.color);
  if(b.p.y>=1.2)radius*=1.1;
  else if(paleOrGold&&radius>.027)radius=Math.min(radius*.8,.029);
  b.p.y+=(b.scale-radius)*.96;
  b.scale=radius;
 }
 for(const b of placed){
  const bend=V(b.tip.x,b.attach.y-.002,b.tip.z);
  if(b.attach.x!==bend.x||b.attach.z!==bend.z)segment(wires,b.attach,bend,.00105,.00105,4);
  else bend.copy(b.attach);
  segment(wires,bend,b.tip,.00105,.00105,4);
 }
 const lens=new T.IcosahedronGeometry(1,1);
 const dropGeo=new T.OctahedronGeometry(1,0);
 const redGeo=new T.SphereGeometry(1,24,16);
 const ribbed=new T.SphereGeometry(1,24,12);
 const a=ribbed.attributes.position;
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i);const th=Math.atan2(z,x);
  const w=1+.067*Math.cos(th*12)*Math.pow(1-Math.abs(y),.6);a.setXYZ(i,x*w,y,z*w);
 }ribbed.computeVertexNormals();
 const om=new T.Object3D();const tint=new T.Color();
 const geos=[redGeo,lens,ribbed,dropGeo];
 const ms=[mat(0xffffff,.24,.24),mat(0xffffff,.39,.16,{clearcoat:1}),mat(0xffffff,.58,.29),mat(0xffffff,.31,.20)];
 const ornamentFill={value:1};
 if(pixel)for(const m of ms){
   m.onBeforeCompile=sh=>{
     sh.uniforms.ornamentFill=ornamentFill;
     sh.fragmentShader='uniform float ornamentFill;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
       // Keep the room lights' diffuse shading and moving specular reflections.
       vec3 reflected=outgoingLight;
       outgoingLight=diffuseColor.rgb*.14*ornamentFill+reflected*.83;
       float edge=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
       outgoingLight*=.84+.16*smoothstep(.18,.43,edge);
       #include <opaque_fragment>`);
   };
 }
 batches.forEach((rows,i)=>{
  const mesh=new T.InstancedMesh(geos[i],ms[i],rows.length);
  rows.forEach((r,k)=>{om.position.copy(r.p);om.rotation.set(0,r.rot,0);om.scale.set(r.scale*(i===3?.49:1),r.scale*r.tall,r.scale*(i===3?.49:1));om.updateMatrix();mesh.setMatrixAt(k,om.matrix);mesh.setColorAt(k,tint.setHex(r.color));});
  mesh.name=['Glazed garnet baubles','Cut champagne crystals','Fluted gold baubles','Tiny gilded icicles'][i];shop.add(mesh);
  mesh.userData.baubles=i<3;
 });
 const capMat=new T.MeshStandardMaterial({color:0xcba96a,metalness:.60,roughness:.29});
 const caps=new T.InstancedMesh(new T.CylinderGeometry(.0039,.0058,.0068,7),capMat,batches.flat().length);
 let idx=0;
 for(const r of batches.flat()){
  om.position.copy(r.p);om.position.y+=r.scale*r.tall*.96;om.rotation.set(0,0,0);om.scale.setScalar(1);om.updateMatrix();caps.setMatrixAt(idx++,om.matrix);
 }
 caps.name='Brass suspension caps';shop.add(caps);
 addMesh(shop,geometry(wires),capMat,'Suspension lines');
 const velvet=mat(0x780a23,.02,.69,{side:T.DoubleSide,sheen:1,sheenColor:new T.Color(0xbc173c),sheenRoughness:.84,clearcoat:.09});
 const ribbonVerts=[];
 const tab=new T.Vector3();
 function rotate(p,theta,o){return V(Math.cos(theta)*p.x+Math.sin(theta)*p.z,p.y,-Math.sin(theta)*p.x+Math.cos(theta)*p.z).add(o);}
 function strip(origin,angle,curve,w,tw){
  let prev=null;
  for(let k=0;k<=14;k++){
   const t=k/14,p=curve.getPoint(t),sp=w*(.72+.29*Math.sin(Math.PI*t))*(k===14?.69:1),q=.45*Math.sin(t*4+tw);
   const m=rotate(p.clone().add(V(sp*Math.cos(q),sp*.17*Math.sin(t*4),sp*Math.sin(q))),angle,origin);
   const n=rotate(p.clone().sub(V(sp*Math.cos(q),sp*.17*Math.sin(t*4),sp*Math.sin(q))),angle,origin);
   if(prev)for(const z of [prev[0],prev[1],m,m,prev[1],n])ribbonVerts.push(z.x,z.y,z.z);
   prev=[m,n];
  }
 }
 const bowCount=14;
 const knots=new T.InstancedMesh(new T.SphereGeometry(.011,12,7),velvet,bowCount);
 for(let v=0;v<bowCount;v++){
  const theta=v*2.399963+.35,y=.47+v/(bowCount-1)*1.62;
  const dir=pos(theta,0,1);
  const rows=anchor.map(x=>V(...x.anchor)).filter(p=>Math.abs(p.y-y)<.15&&p.dot(dir)/Math.max(radius(p),.01)>.935).sort((a,b)=>radius(b)-radius(a));
  if(!rows[0])continue;
  const o=rows[0].clone().addScaledVector(dir,.025);
  
  om.position.copy(o);om.scale.set(1,.78,.55);om.rotation.y=theta;om.updateMatrix();knots.setMatrixAt(v,om.matrix);
  const len=(.139+rand()*.082)*(1-v*.021),w=.012+rand()*.004;
  for(const s of [-1,1]){
   strip(o,theta,new T.CubicBezierCurve3(V(),V(s*.079,.048,.020),V(s*.077,-.007,.029),V(s*.005,-.002,.002)),w*.78,s*.33);
   strip(o,theta,new T.CubicBezierCurve3(V(s*.003,-.004,0),V(s*.036,-len*.34,.026),V(s*.004,-len*.67,.039),V(s*.029,-len,.027+rand()*.02)),w,s*.64);
  }
 }
 knots.name='Velvet bow centers';shop.add(knots);
 addMesh(shop,geometry(ribbonVerts),velvet,'Crimson long velvet streamers');
 const lightP=[],look=[],seats=[],bulbLeads=[];
 const maxSeat=.023;
 function fixLamp(wanted,branch){
   const delta=wanted.clone().sub(branch);
   if(delta.lengthSq()>maxSeat*maxSeat)delta.setLength(maxSeat);
   if(delta.lengthSq()<1e-7)delta.set(0,.001,0);
   const origin=branch.clone().add(delta);
   segment(bulbLeads,branch,origin,.00048,.00048,3);
   seats.push({branch,origin});
   lightP.push(origin.x,origin.y,origin.z);
 }
 let innerCount=0;
 for(let i=0;i<anchor.length;i++){
  const u=anchor[i];if(u.k<(pixel?.45:.25))continue;
  const v=V(...u.anchor),f=radius(v); if(f<.046)continue;
  const tangent=V(-v.z/f,0,v.x/f),normal=V(v.x/f,0,v.z/f);
  for(let j=0;j<(i%4===0?2:1);j++){
   const p=v.clone().addScaledVector(normal,.012+rand()*.040).addScaledVector(tangent,(j-1)*.027+(rand()-.5)*.017);
   p.y+=(rand()-.45)*.038;
   // Follow loose spiral swags, with occasional lights between turns.
   const size=.0037+rand()*.0041,phase=rand()*tau,power=rand();
   if(pixel){
     const angle=Math.atan2(v.x,v.z);
     const wave=Math.cos(tau*v.y/.275-angle+.65*Math.sin(3*angle));
     if(j||power<.42-.22*wave||seats.some(s=>s.branch.distanceToSquared(v)<.085**2))continue;
     p.copy(v).lerp(V(...u.stem),power>.79?.025:.14);
     if(placed.some(b=>p.distanceToSquared(b.p)<(b.scale+.022)**2)||
        fixed.some(q=>p.distanceToSquared(q)<.052**2))continue;
   }
   fixLamp(p,v);
   look.push(size,phase,pixel ? .66+.34*power : power);
  }
 }
 if(pixel){
   // Use the first twig forks near the trunk. The depth buffer hides buried
   // filaments while their light still reaches the surrounding needles.
   for(const u of anchor){
     if(u.j>1||u.side<0||rand()>.57)continue;
     const fork=V(...u.stem);
     if(seats.some(s=>s.branch.distanceToSquared(fork)<.082**2))continue;
     fixLamp(fork.clone().add(V(0,.016,0)),fork);
     look.push(.0056+rand()*.001,rand()*tau,.68+rand()*.16);
     innerCount++;
   }
 }
 // Fold extra strings around outer bough ends with soft height jitter. Each local
 // paint of beads follows an actual nearby twig; no screen-space field or planar plate.
 for(let tier=0;!pixel&&tier<28;tier++){
  const y=.25+1.90*(tier+.42)/28;
  const nodes=anchor.filter(a=>a.k>.48&&Math.abs(y-a.anchor[1])<.083).map(a=>V(...a.anchor));
  if(!nodes.length)continue;
  const n=Math.round(163-tier*3.9);
  for(let j=0;j<n;j++){
   const a=(j+rand()*.68)*tau/n+tier*.73;
   const v=pos(a,0,1);
   let best=null,bestScore=-1000;
   for(const p of nodes){
    const f=radius(p),direct=p.dot(v)/Math.max(.02,f);
    if(direct<.974)continue;
    const score=f*.8-.96*Math.abs(p.y-y)+direct*.19;
    if(score>bestScore){best=p;bestScore=score;}
   }
   if(!best)continue;
   const p=best.clone().lerp(pos(a,best.y,radius(best)),.72);
   p.addScaledVector(v,.025+rand()*.045);p.y=y*.43+best.y*.57+(rand()-.5)*.081;
   fixLamp(p,best);look.push(.0051+rand()*.0066,rand()*tau,rand());
  }
 }
 addMesh(shop,geometry(bulbLeads),new T.MeshStandardMaterial({color:0x35422a,roughness:.82}),'Twig-mounted LED leads');
 const bulbs=new T.InstancedMesh(new T.OctahedronGeometry(.0011),new T.MeshBasicMaterial({color:0xffdc98}),seats.length);
 for(let i=0;i<seats.length;i++){
   om.position.copy(seats[i].origin);om.rotation.set(0,0,0);om.scale.setScalar(1);om.updateMatrix();
   bulbs.setMatrixAt(i,om.matrix);
 }
 bulbs.name='Hard LED cores';shop.add(bulbs);
 const key=p=>p.toArray().join(':');
 const trueEndpoints=new Set(anchor.map(a=>a.anchor.join(':')));
 if(pixel)for(const a of anchor)trueEndpoints.add(a.stem.join(':'));
 const innerHooks=new Set(hooks.values());
 const audit={lightCount:seats.length,innerCount,ballCount:batches[0].length+batches[1].length+batches[2].length,
  looseLights:seats.filter(s=>!trueEndpoints.has(key(s.branch))||s.origin.distanceTo(s.branch)>maxSeat+.00001).length,
  looseOrnaments:placed.filter(b=>!trueEndpoints.has(key(b.attach))&&!innerHooks.has(b.attach)).length,
  maxLightLeadMM:+(1000*Math.max(...seats.map(x=>x.origin.distanceTo(x.branch)))).toFixed(2),
  nonUniformBalls:0,hardLightCores:bulbs.count};
 const m4=new T.Matrix4(), dimensions=new T.Vector3();
 for(const node of shop.children.slice(0,3))for(let i=0;i<node.count;i++){
  node.getMatrixAt(i,m4);dimensions.setFromMatrixScale(m4);
  if(Math.max(dimensions.x,dimensions.y,dimensions.z)-Math.min(dimensions.x,dimensions.y,dimensions.z)>1e-6)audit.nonUniformBalls++;
 }
 if(audit.looseLights||audit.looseOrnaments||audit.nonUniformBalls)throw Error(JSON.stringify(audit));
 const lg=new T.BufferGeometry();
 lg.setAttribute('position',new T.Float32BufferAttribute(lightP,3));
 lg.setAttribute('look',new T.Float32BufferAttribute(look,3));
 const fog=new T.ShaderMaterial({
   depthWrite:false,transparent:true,toneMapped:false,blending:T.AdditiveBlending,
   uniforms:{time:{value:0},h:{value:720}},
   vertexShader:`attribute vec3 look; uniform float time,h; varying vec2 data; void main(){vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=clamp(2.53*look.x*h*projectionMatrix[1][1]/max(.7,-q.z),3.,h*.024); float phase=pow(.5+.5*sin(time*1.08+look.y),4.); data=vec2(.57+look.z*.28+phase*.14,look.z);}`,
   fragmentShader:`varying vec2 data; void main(){vec2 v=gl_PointCoord-.5;float d=length(v);float a=(1.-smoothstep(.025,.115,d))*.94+exp(-d*10.)*.26; if(a<.009)discard; vec3 c=mix(vec3(1.,.74,.37),vec3(1.,.96,.79),1.-smoothstep(.03,.27,d));gl_FragColor=vec4(c*vec3(2.32,1.25,.45),min(1.,a*data.x)*mix(.11,1.,step(.56,data.y)));}`
 });
 if(pixel){
   // Smaller warm-white filaments between the amber bulbs.
   fog.vertexShader=`attribute vec3 look;uniform float time,h;varying vec2 data;
     void main(){
       vec4 q=modelViewMatrix*vec4(position,1.);
       gl_Position=projectionMatrix*q;
       gl_PointSize=clamp(4.2*look.x*h*projectionMatrix[1][1]/max(.7,-q.z),6.,h*.043);
       data=vec2(look.z,.96+.04*sin(.74*time+look.y));
     }`;
   fog.fragmentShader=`varying vec2 data;
     void main(){
       vec2 p=(gl_PointCoord-.5)/1.22;float r2=dot(p,p);
       if(r2>=.0225)discard;
       float core=1.-smoothstep(.0064,.0225,r2);
       float power=smoothstep(.62,.90,data.x)*data.y;
       gl_FragColor=vec4(vec3(1.,.79,.42)*4.1*core,power);
     }`;
 }
 const stars=new T.Points(lg,fog);stars.name='Dense warm-white twinkling lights';shop.add(stars);
 const original=root.getObjectByName('micro-lights');if(original)original.visible=false;
 const topper=root.getObjectByName('star');
 const back=topper.clone();back.name='Topper sideways facets';back.rotation.y=Math.PI/2;back.scale.setScalar(.59);root.add(back);
 topper.material.emissiveIntensity=.55;
 return {count:placed.length,audit,ornamentFill,removed:remove,bows:bowCount,lights:lightP.length/3,update(t,h){fog.uniforms.time.value=t;fog.uniforms.h.value=h;}};
}
