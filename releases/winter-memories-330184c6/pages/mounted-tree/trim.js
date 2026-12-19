import * as T from 'three';
import {V,geometry,segment,addMesh,ballHook} from './model.js';
const Y=V(0,1,0);
const TAU=Math.PI*2;
function rod(p,a,b,w=.00125,sides=5){segment(p,a,b,w,w,sides);}
function line(p,pts,w=.00125){for(let j=0;j+1<pts.length;j++)rod(p,pts[j],pts[j+1],w);}
function polygon(n,fn){return Array.from({length:n+1},(_,i)=>fn(TAU*i/n,i));}
function wire(which,r=.052){
 const a=[];
 if(which==='star'){
  const pts=polygon(10,(x,i)=>V(Math.cos(x+Math.PI*.5)*r*(i%2?.43:1),Math.sin(x+Math.PI*.5)*r*(i%2?.43:1),0));
  line(a,pts,.00165);
  for(let k=0;k<10;k+=2)line(a,[pts[k],V(0,0,.012),pts[k+2]],.00092);
 }else if(which==='flower'){
  for(let k=0;k<6;k++){
   const z=TAU*k/6,pts=polygon(18,t=>V(Math.cos(z)*(r*.19+Math.sin(t)*r*.095)-Math.sin(z)*r*.40*(1-Math.cos(t)),Math.sin(z)*(r*.19+Math.sin(t)*r*.095)+Math.cos(z)*r*.40*(1-Math.cos(t)),Math.sin(t)*.007));
   line(a,pts,.0012);
  }
 }else if(which==='cube'){
  const h=r*.62, pts=Array.from({length:8},(_,i)=>V(i&1?h:-h,i&2?h:-h,i&4?h:-h));
  for(let j=0;j<8;j++)for(let e=0;e<3;e++)if(!(j&(1<<e)))rod(a,pts[j],pts[j|(1<<e)],.00145);
  for(const z of [-h,h]) for(const x of [-.28*h,.28*h])rod(a,V(x,-h,z),V(x,h,z),.00085);
 }else{
  for(let k=0;k<8;k++){
   const t=TAU*k/8;line(a,polygon(22,a=>V(Math.cos(t)*Math.sin(a)*r*.84,Math.cos(a)*r,Math.sin(t)*Math.sin(a)*r*.84)),.00097);
  }
 }
 return geometry(a);
}
function glintDome(g,r){return new T.IcosahedronGeometry(r,g).toNonIndexed?.()||new T.IcosahedronGeometry(r,g);}
function pointCrown(){
 const a=[], csr=[];
 const face=(p,q,r,i)=>{for(const x of [p,q,r]){a.push(x.x,x.y,x.z);csr.push(i,i,i);}};
 const ring=polygon(16,(a,i)=>{
  const d=i%2?.049:i%4===0?.133:.094;
  return V(-Math.sin(a)*d,Math.cos(a)*d,0);
 });
 for(let j=0;j<16;j++){
  face(ring[j],ring[j+1],V(0,0,.042),j%2?.67:.99);
  face(ring[j+1],ring[j],V(0,0,-.038),j%2?.54:.83);
 }
 return geometry(a,csr);
}
function cutSphere(radius,carats=12){
 const a=[];
 const pos=(row,k)=>{
  const th=Math.PI*row/10,az=TAU*(k+(row%2?.5:0))/carats;
  const facet=1+.035*Math.cos(2*az+row*Math.PI*.6);
  return V(radius*Math.sin(th)*Math.cos(az)*facet,radius*Math.cos(th),radius*Math.sin(th)*Math.sin(az)*facet);
 };
 const f=(p,q,r)=>{for(const v of [p,q,r])a.push(v.x,v.y,v.z);};
 for(let j=0;j<10;j++)for(let i=0;i<carats;i++){
  const a=pos(j,i),b=pos(j,i+1),c=pos(j+1,i),d=pos(j+1,i+1);
  if(j%2===0){if(j>0)f(a,b,c);if(j<9)f(b,d,c);}else{if(j>0)f(a,b,d);if(j<9)f(a,d,c);}
 }return geometry(a);
}
function softBox(w,h,d,r=.006){
 const s=new T.Shape();s.moveTo(-w/2+r,-h/2+r);s.lineTo(w/2-r,-h/2+r);s.lineTo(w/2-r,h/2-r);s.lineTo(-w/2+r,h/2-r);s.closePath();
 const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:2,steps:1,curveSegments:1});
 g.translate(0,0,-d/2+r);return g;
}
function groundSkirt(){
 const pos=[],colors=[];const tables=[];let span=96;
 for(let j=0;j<=19;j++){
  const t=j/19,ring=[];
  for(let i=0;i<=span;i++){
   const a=TAU*i/span,edge=.75+.019*Math.cos(a*9)+.023*Math.sin(a*5+.6);
   const x=Math.sin(a)*edge*t,z=Math.cos(a)*edge*t;
   const y=.012+.039*(1-t*t)+(.013*Math.cos(a*15+t*6)+.006*Math.cos(a*32+t*5))*t*t;
   ring.push([V(x,y,z),.86+.08*Math.cos(a*16+t*8)+.026*Math.cos(a*45+t*27)]);
  }tables.push(ring);
 }
 for(let j=0;j<19;j++)for(let i=0;i<span;i++)for(const [v,k] of [tables[j][i],tables[j+1][i],tables[j+1][i+1],tables[j][i],tables[j+1][i+1],tables[j][i+1]]){pos.push(v.x,v.y,v.z);colors.push(k,k,k);}
 return geometry(pos,colors);
}
function ribbon(parent,w,h,d,mat){
 for(const [ww,hh,dd,y] of [[.021,h+.003,d+.003,0],[w+.003,h+.003,.018,0],[w+.002,.004,.02,h/2+.001]])addMesh(parent,new T.BoxGeometry(ww,hh,dd),mat,'Ribbon',V(0,y,0));
 const wires=[];
 for(const side of [-1,1]){
  const c=new T.CubicBezierCurve3(V(0,h/2+.007,0),V(side*.068,h/2+.065,-.028),V(side*.115,h/2+.035,.026),V(0,h/2+.007,0));
  const pts=c.getPoints(13);
  line(wires,pts,.0067);
  const tail=new T.CubicBezierCurve3(V(0,h/2+.01,0),V(side*.035,h/2+.025,d*.35),V(side*.071,h/2-.035,d*.55),V(side*.091,h/2-.06,d*.51));
  line(wires,tail.getPoints(10),.005);
 }
 addMesh(parent,geometry(wires),mat,'Tied loops');
}
export function addTrim(root,mode='structural'){
 const pixel=new URLSearchParams(globalThis.location?.search).get('style')==='b';
 const decorate=new T.Group();decorate.name='decor';root.add(decorate);
 const P=(color,roughness,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,...extra});
 const silver=P(0xd0c8b8,.85);
 const brass=P(0xe0b66a,.29,.58);
 const pale=P(0xe7be77,.20,.70,{vertexColors:true,emissive:0x7a4514,emissiveIntensity:.24});
 const warmglass=new T.MeshPhysicalMaterial({color:0xdec79f,metalness:.25,roughness:.145,clearcoat:1,clearcoatRoughness:.09,transmission:.24,thickness:.036,ior:1.45,side:T.DoubleSide,envMapIntensity:1.55});
 const ruby=new T.MeshPhysicalMaterial({color:0xaa0d28,metalness:.17,roughness:.30,clearcoat:.87,clearcoatRoughness:.1,envMapIntensity:1.15});
 const copper=P(0x7e5634,.36,.64);
 const parcel=P(0xb78c49,.44,.44);
 const parcel2=P(0x8b1728,.51,.14);
 const ivory=P(0xe5d7bb,.87,0,{vertexColors:true});
 const satin=P(0xf0d39a,.29,.27);
 const star=root.getObjectByName('star');
 star.geometry.dispose();star.geometry=pointCrown();star.material=pale;
 const skirt=root.getObjectByName('skirt');
 skirt.geometry.dispose();skirt.geometry=groundSkirt();skirt.position.y=0;skirt.material=ivory;
 const gifts=root.getObjectByName('base').children.filter(o=>o.name==='gift');
 for(let i=0;i<gifts.length;i++){
  const g=gifts[i];let {width:w,height:h,depth:d}=g.geometry.parameters;
  g.position.y=.043+h/2;g.rotation.y=[.13,-.17,.19][i];g.geometry.dispose();g.geometry=softBox(w,h,d);g.material=i===1?parcel2:parcel;ribbon(g,w,h,d,satin);
 }
 const catalog=['glass','ruby','star','cube','glass','acorn','onion','glass','flower','ruby','glass','star','cube'];
 const selected=[],perTier=[];
 const source=root.userData.sculptRuntime.anchors;
 const sampleCount=53;
 const twigWires=[],glitter=[],lamp=[];let ordinal=0;
 for(let band=0;band<8;band++){
  const y=.49+band*.190;
  let n=0;
  for(let j=0;j<(band<4?8:band<6?6:4);j++){
   const th=TAU*j/(band<4?8:band<6?6:4)+band*.93+.09*Math.sin(j*4.6);
   let best=null,branch,val=-Infinity;
   for(const row of source){
    const a=V(...row.anchor),rad=Math.hypot(a.x,a.z);
    const dot=(a.x*Math.sin(th)+a.z*Math.cos(th))/(rad||1);
    if(dot<.92||Math.abs(y-a.y)>.104||rad<.09||selected.some(c=>a.distanceTo(c)<.106))continue;
    const target=.79*Math.pow(1-(y-.24)/1.86,.80)*(.76+.22*(.5+.5*Math.sin(j*2.9+band)));
    const score=-Math.abs(rad-target)*.95-Math.abs(y-a.y)*1.75+dot*.4+row.k*.04;
    if(score>val){val=score;best=a;branch=row;}
   }
   if(!best)continue;
   const kind=catalog[ordinal%catalog.length];const size=(.038+.008*Math.sin(ordinal*3.73))*(1-.26*band/8);
   const drip=.037+.024*(.5+.5*Math.sin(ordinal*5.73));
   const c=best.clone();
   c.x*=1.025;c.z*=1.025;c.y-=drip+size*.78;
   
   selected.push(best);
   if(pixel&&(kind==='glass'||kind==='ruby')){
     best=ballHook(branch);
     c.copy(best);c.y-=size+.014;
   }
   const g=new T.Group();g.name=kind+'-'+(++ordinal);g.position.copy(c);g.rotation.y=Math.atan2(c.x,c.z)+.07*Math.sin(ordinal*3);decorate.add(g);
   
   if(kind==='glass'||kind==='ruby'){
    // Keep the cap and the group's spacing anchor fixed when resizing.
    const radius=c.y>=1.2 ? size*1.1 : kind==='glass' ? Math.min(size*.78,.029) : size;
    const o=addMesh(g,kind==='glass'?cutSphere(radius):new T.SphereGeometry(radius,16,11),kind==='glass'?warmglass:ruby,kind==='glass'?'cut-glass':'ruby-baubles');
    o.position.y=size-radius;
    o.rotation.set(0,ordinal*.54,0);

   }else if(kind==='acorn'){
    addMesh(g,new T.SphereGeometry(size,12,8),brass,'Acorn body').scale.set(.73,1.08,.75);
    const cap=addMesh(g,new T.SphereGeometry(size,12,6,0,TAU,0,Math.PI*.53),copper,'Acorn cap',V(0,size*.3,0));cap.scale.set(.86,.43,.86);
   }else{
    const wireSize=size*(kind==='cube'?1.24:1.34);const piece=addMesh(g,wire(kind,wireSize),brass,kind);
    piece.rotation.z=.2*Math.sin(ordinal*.79);
   }
   g.updateWorldMatrix(true,true);
   const box=new T.Box3().setFromObject(g,true);
   const capY=box.max.y-c.y-.001;
   addMesh(g,new T.CylinderGeometry(.0054,.006,.006,8),brass,'Ornament cap',V(0,capY,0));
   const hole=c.clone().addScaledVector(Y,capY+.009);
   addMesh(g,new T.TorusGeometry(.0034,.00088,4,10),brass,'Hanging eye',V(0,capY+.006,0));
   const bend=V(hole.x,best.y-.001,hole.z);
   rod(twigWires,best,bend,.00103,4);
   rod(twigWires,bend,hole,.00103,4);
   if(kind==='glass'||kind==='ruby')g.userData.ballMount={branch:best.toArray(),eye:hole.toArray()};
   n++;
  }
  perTier.push(n);
 }
 addMesh(decorate,geometry(twigWires),brass,'hanger');
 {
  const arr=[],phas=[];
  for(let i=0;i<source.length;i++){
   if(i%3!==0&&i%11!==0)continue;
   const {anchor,k}=source[i];if(k<.27)continue;
   const q=Math.hypot(anchor[0],anchor[2]) || 1; const bias=(i%7===0?.014:.039)/q; arr.push(anchor[0]*(1+bias),anchor[1]+.009+((i*7)%5)*.005,anchor[2]*(1+bias));phas.push((i*.371)%6.28);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.setAttribute('phase',new T.Float32BufferAttribute(phas,1));
  const m=new T.ShaderMaterial({depthWrite:false,transparent:true,toneMapped:false,uniforms:{time:{value:0},px:{value:720}},vertexShader:`
  attribute float phase;uniform float time,px; varying float glow;
  void main(){vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp(.0096*px*projectionMatrix[1][1]/max(1.,-q.z),1.5,7.8);float tw=(sin(time*.95+phase)*.5+.5);glow=.69+.30*pow(tw,4.);}`,fragmentShader:`
  varying float glow;void main(){vec2 c=gl_PointCoord-.5;float d=length(c);float a=(1.-smoothstep(.04,.48,d))*.6+(1.-smoothstep(.03,.19,d))*.41;if(a<.01)discard;gl_FragColor=vec4(mix(vec3(1.,.63,.24),vec3(1.,.96,.82),1.-smoothstep(.04,.38,d)),a*glow);}`});
  const points=new T.Points(g,m);points.name='micro-lights';decorate.add(points);
  root.userData.sculptRuntime.microLights=arr.length/3;
  return {update:(t,p)=>{m.uniforms.time.value=t;m.uniforms.px.value=p},ornaments:ordinal,tiers:perTier};
 }
 return {ornaments:ordinal,tiers:perTier,update(){}};
}
