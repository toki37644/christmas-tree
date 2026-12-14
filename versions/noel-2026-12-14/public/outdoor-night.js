import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function buildOutdoorNight(){
 const g=new T.Group();g.name='Snow street, live 3D';g.userData.nonBlocking=true;
 let s=803423;const rand=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const snow=new T.MeshStandardMaterial({color:0x7489a2,roughness:.96});
 const road=new T.MeshStandardMaterial({color:0x2b374c,roughness:.96});
 const rock=new T.MeshStandardMaterial({color:0x252c3a,roughness:.9});
 const roofs=new T.MeshStandardMaterial({color:0x414d64,roughness:.83});
 const bark=new T.MeshStandardMaterial({color:0x2c272b,roughness:.9});
 const foliage=[0x182f3f,0x203748,0x172835].map(color=>new T.MeshStandardMaterial({color,roughness:1}));
 const panes=[0x684135,0x8c572b,0xcb9356,0x263548].map((color,i)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:i===3?.11:.88,roughness:.8}));
 const unit=new T.BoxGeometry(1,1,1),ball=new T.IcosahedronGeometry(1,2),cone=new T.ConeGeometry(1,1,9);
 const put=(geo,mat,x,y,z,w,h,d)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);g.add(o);return o;};
 const box=(mat,...a)=>put(unit,mat,...a);
 box(snow,0,-.14,-19,49,.22,36);box(road,0,-.018,-7.1,30,.06,2.7);
 for(let i=0;i<89;i++){
  const z=i<30?-3.35-rand()*2.14:i<56?-8.56-rand()*2.6:-14-rand()*13;
  put(ball,snow,(rand()-.5)*30,-.07,z,.32+rand()*1.8,.10+rand()*.32,.24+rand()*.80);
 }
 const chimney=new T.MeshStandardMaterial({color:0x553c37,roughness:.94});
 function house(x,z,w,h,d,wall){
  const y=h*.5-.015;
  box(wall,x,y,z,w,h,d);
  const a=.44, b=w*.57/Math.cos(a);
  for(const side of [-1,1]){
    const sl=box(roofs,x+side*w*.27,h+.25,z,b,.15,d+.23);sl.rotation.z=-side*a;
    const white=box(snow,sl.position.x,h+.355,z,b*.99,.11,d+.20);white.rotation.z=sl.rotation.z;
  }
  const cap=box(chimney,x+w*.30,h+.58,z-.2,.32,.87,.38);
  box(snow,cap.position.x,h+1.03,cap.position.z,.37,.07,.42);
  for(let row=0;row<(h>2.5?2:1);row++)for(let i=-1;i<=1;i++){
    const xx=x+i*w*.28,yy=.81+row*1.07,zz=z+d*.5;
    box(rock,xx,yy,zz+.015,.56,.68,.10);
    box(panes[(rand()*4)|0],xx,yy,zz+.071,.43,.53,.025);
    box(rock,xx,yy,zz+.091,.026,.53,.03);
    box(rock,xx,yy+.06,zz+.092,.44,.027,.026);
    box(snow,xx,yy-.32,zz+.10,.54,.033,.17);
  }
 }
 const side=new T.MeshStandardMaterial({color:0x6e717d,roughness:.96});
 house(-4.8,-12.0,3.8,2.2,2.2,side);
 house(-.55,-14.7,4.4,2.8,2.45,rock);
 house(4.2,-11.65,3.45,1.88,2.32,side);
 house(9.45,-15.55,4.35,2.72,2.5,rock);
 house(-9.8,-16.3,4.15,2.6,2.1,rock);
 function fir(x,z,h){
   const sway=(rand()-.5)*.21;
   put(cone,bark,x,h*.30,z,.12,h*.69,.12);
   for(let j=0;j<5;j++){
    const t=1-j/6, w=h*.225*t;
    const yy=h*(.26+j*.127), high=h*(.46-j*.034);
    const o=put(cone,foliage[j%3],x+sway*j*.4,yy,z,w,high,w*.96);
    o.rotation.y=rand()*6.28;
    const sp=put(cone,snow,o.position.x,yy+high*.11,z,w*.76,high*.77,w*.73);
    sp.rotation.y=o.rotation.y;
   }
 }
 for(const [x,z,h] of [[-3.45,-6.45,3.65],[3.25,-6.9,3.8],[-5.15,-9.35,4.7],[5.85,-9.85,4.25],[.86,-11.31,2.48],[-2.35,-11.85,2.09]])fir(x,z,h);
 for(let i=0;i<32;i++)fir((rand()-.5)*45,-18-rand()*15,2.75+rand()*5.2);
 const line=new T.CylinderGeometry(.035,.055,2.55,9);
 const lamp=new T.MeshStandardMaterial({color:0xffd49a,emissive:0xffb66a,emissiveIntensity:2.4,roughness:.9});
 for(const x of [-4.0,2.65,8.4]){
   const z=-8.72-(x===8.4?1.43:0);put(line,rock,x,1.27,z,1,1,1);
   box(rock,x+.14,2.50,z,.31,.06,.11);put(ball,lamp,x+.27,2.40,z,.093,.086,.082);
   const l=new T.PointLight(0xffbc78,13,3.4,2);l.position.set(x+.27,2.35,z);g.add(l);
 }
 const cold=new T.SpotLight(0x749adf,175,36,1.06,.95,2);
 cold.position.set(-2,10,-9);cold.target.position.set(0,0,-19);g.add(cold,cold.target);
 const night=new T.SpotLight(0x728dbd,75,33,1.13,.97,2);
 night.position.set(10,6,-17);night.target.position.set(0,2,-25);g.add(night,night.target);
 const buckets=new Map();
 for(const mesh of [...g.children]){
   if(!mesh.isMesh)continue;
   mesh.updateMatrix();
   const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
   geo.applyMatrix4(mesh.matrix);
   if(!buckets.has(mesh.material))buckets.set(mesh.material,[]);
   buckets.get(mesh.material).push(geo);
   g.remove(mesh);
 }
 let total=0;
 for(const [material,parts] of buckets){
   const packed=mergeGeometries(parts,false);
   if(!packed)throw Error('Outdoor geometry attributes do not match');
   const mesh=new T.Mesh(packed,material);g.add(mesh);total+=parts.length;
   for(const geo of parts)geo.dispose();
 }
 g.userData.partCount=total;
 return g;
}
