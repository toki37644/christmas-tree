import * as T from 'three';

const UP=new T.Vector3(0,1,0);
let seed=41719;
const r=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function put(dst,p){dst.push(p.x,p.y,p.z);}
export function geometry(data,colors){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(data,3));
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();return g;
}
export function segment(dst,a,b,ra,rb,ns=5){
 const f=b.clone().sub(a).normalize();
 const s=V().crossVectors(f,Math.abs(f.y)>.95?V(1):UP).normalize();
 const t=V().crossVectors(f,s);
 const pt=(p,rad,k)=>p.clone().addScaledVector(s,Math.cos(k*2*Math.PI/ns)*rad).addScaledVector(t,Math.sin(k*2*Math.PI/ns)*rad);
 for(let j=0;j<ns;j++){
  const a0=pt(a,ra,j),a1=pt(a,ra,j+1),b0=pt(b,rb,j),b1=pt(b,rb,j+1);
  for(const p of [a0,b0,a1,a1,b0,b1])put(dst,p);
 }
}
const pixelFir=new URLSearchParams(globalThis.location?.search).get('style')==='b';
// Loop the hanger around the last full needle pair, inside the bare twig tip.
export function ballHook(row){
 return V(...row.stem).lerp(V(...row.anchor),4.22/6);
}
function needle(dst,cs,a,f,len,w,c){
 const b=a.clone().addScaledVector(f,len);
 const z=f.clone().cross(UP).normalize().multiplyScalar(w);
 const mid=a.clone().lerp(b,.31);
 const l=mid.clone().add(z),h=mid.clone().sub(z),vein=mid.clone().addScaledVector(UP,w*.43);
 for(const [p,k] of [[a,.73],[l,.92],[vein,.99],[vein,.99],[l,.92],[b,1.12],[a,.73],[vein,.89],[h,.86],[vein,.89],[b,1.12],[h,.86]]){
   put(dst,p);cs.push(c.r*k,c.g*k,c.b*k);
 }
}
export function addMesh(parent,g,m,n,p=V()){
 const x=new T.Mesh(g,m);x.name=n;x.position.copy(p);parent.add(x);return x;
}
export function buildFir(){
 seed=99413;
 const root=new T.Group();root.name='Fir';
 const trunk=new T.Group();trunk.name='root';root.add(trunk);
 const canopy=new T.Group();canopy.name='crown';root.add(canopy);
 const base=new T.Group();base.name='base';root.add(base);
 const gray=new T.MeshStandardMaterial({color:0xcbc4b9,roughness:.9,side:T.DoubleSide});
 const pine=new T.MeshStandardMaterial({vertexColors:true,roughness:pixelFir?.93:.71,side:T.DoubleSide});
 const spokes=[], stems=[], needles=Array.from({length:4},()=>[[],[]]);
 segment(stems,V(0,.065,0),V(.005,.9,-.009),.054,.034,12);
 segment(stems,V(.005,.9,-.009),V(-.024,1.65,.007),.034,.019,12);
 segment(stems,V(-.024,1.65,.007),V(-.014,2.162,.006),.019,.003,10);
 const branchCount=178, golden=Math.PI*(3-Math.sqrt(5));
 for(let i=0;i<branchCount;i++){
  const t=i/(branchCount-1),a=i*golden+(r()-.5)*.47;
  const y=.24+t*1.84+(r()-.5)*(.08-.05*t);
  const radius=.795*Math.pow(1-t,.78)+.038;
  const layer=.87+.106*Math.sin(t*43)+.031*Math.sin(t*112);
  const L=radius*layer*(.77+.35*r())*(i%7===0?.79:1);
  const low=t<.64;
  const f=V(Math.cos(a),0,Math.sin(a)),s=V(-f.z,0,f.x);
  const origin=V(-.016*t,y,.008*t);
  const point=k=>origin.clone().addScaledVector(f,L*k).addScaledVector(s,Math.sin(k*2.8)*(r()-.5)*L*.012).addScaledVector(UP,L*(.18*Math.sin(k*2.7)+(low?-.105:.22)*k*k));
  const st=point(0),mid=point(.51),end=point(1);
  segment(stems,st,mid,.0069*(1-.62*t),.0040*(1-.62*t));segment(stems,mid,point(.89),.0031*(1-.62*t),.0007);
  const [verts,cols]=needles[Math.min(3,Math.floor(t*4))];
  const pick=(pixelFir?[0x235339,0x306043,0x3a623b,0x204632]:[0x234326,0x305135,0x36532b,0x1d3824])[Math.floor(r()*4)];
  const c=new T.Color(pick).multiplyScalar(.92+r()*.13);
  for(let j=0;j<7;j++){
   const k=.18+j*.108+r()*.027;
   const from=point(k);
   const len=(.30*L+.046)*(1-k*.58)*(.74+r()*.53);
   for(const side of [-1,1]){
    const d=f.clone().multiplyScalar(.53+r()*.29).addScaledVector(s,side*(.48+r()*.44));d.y=.01+r()*(low?.58:.89);d.normalize();
    const to=from.clone().addScaledVector(d,len);
    segment(stems,from,to,.00165,.00048,4);
    for(let p=0;p<6;p++){
     const cross=V().crossVectors(UP,d).normalize();
     const zz=(p+.22)/6;
     const n=from.clone().lerp(to,zz);
     for(let k=0;k<2;k++){
      const spin=(p*golden+k*Math.PI)+r()*.6;
      const fd=d.clone().multiplyScalar(.42+r()*.29).addScaledVector(cross,Math.cos(spin)*.82).addScaledVector(UP,.28+Math.sin(spin)*.50).normalize();
      const length=(.044+.078*(1-t))*(1-zz*.46)*(.75+r()*.54),width=(.0031+r()*.0033)*(1.45-.35*t);
      if(!pixelFir||p%2===0)needle(verts,cols,n,fd,length,pixelFir?width*3.5:width,c);
     }
    }
    spokes.push({anchor:to.toArray(),stem:from.toArray(),t,k,j,side});
   }
  }
  for(let j=0;j<9;j++){
   const k=.55+.047*j,from=point(k);
   for(let side of [-1,1]){
    const d=f.clone().addScaledVector(s,side*(.28+r()*.75));d.y=(r()-.29)*.73;
    const len=(.038+.039*(1-t))*(.78+r()*.48),width=.0028+r()*.0026;
    if(!pixelFir)needle(verts,cols,from,d.normalize(),len,width,c);
   }
  }
 }
 addMesh(trunk,geometry(stems),new T.MeshStandardMaterial({color:0x322619,roughness:.91,side:T.DoubleSide}),'stems');
 for(let i=0;i<needles.length;i++)addMesh(canopy,geometry(...needles[i]),pine,'needle-tier-'+i);
 addMesh(base,new T.CylinderGeometry(.79,.80,.045,64),gray,'skirt',V(0,.025,0));
 const star=new T.Shape();
 for(let i=0;i<16;i++){const a=Math.PI/2+i*Math.PI/8,s=i%2?.056:(i%4===0?.144:.105);if(!i)star.moveTo(s*Math.cos(a),s*Math.sin(a));else star.lineTo(s*Math.cos(a),s*Math.sin(a));}
 star.closePath();
 const g=new T.ExtrudeGeometry(star,{depth:.023,bevelSize:.003,bevelThickness:.004,bevelSegments:1,steps:1,curveSegments:1});g.translate(0,0,-.012);
 addMesh(root,g,gray,'star',V(-.014,2.25,.006));
 for(const [x,y,z,w,h,d] of [[-.41,.138,.43,.26,.16,.23],[-.1,.104,.56,.26,.09,.20],[.36,.164,.40,.34,.21,.22]])addMesh(base,new T.BoxGeometry(w,h,d),gray,'gift',V(x,y,z));
 root.userData.sculptRuntime={stage:'blockout',branches:branchCount,anchors:spokes,hiddenSide:'inferred',pivots:['root','crown','base','star']};
 return root;
}
// Additional skirts of living branches. Preserve the former twig anchors so
// previously attached cards and baubles keep their original world positions.
export function groundBoughs(root,scale,offset){
  const floor=(.018-offset)/scale;
  if(pixelFir){
    const drop=.166*scale;
    root.position.y-=drop;
    root.scale.y+=drop/2.39;
    const rug=(.018-root.position.y)/root.scale.y;
    const geo=root.getObjectByName('needle-tier-0').geometry;
    const pos=geo.attributes.position;
    geo.computeBoundingBox();
    const low=geo.boundingBox.min.y;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i);
      if(y<.35)pos.setY(i,rug+(y-low)*(.35-rug)/(.35-low));
    }
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    return [];
  }
  const wood=[],pos=[],colors=[];
  const pine=root.getObjectByName('needle-tier-0').material;
  const anchors=[];
  seed=122563;
  for(let layer=0;layer<3;layer++){
    for(let i=0;i<24;i++){
      const angle=(i+.5*layer+r()*.3)*Math.PI/12;
      const dir=V(Math.cos(angle),0,Math.sin(angle)),side=V(-dir.z,0,dir.x);
      let radius=(.73+.103*r()-.035*layer);
      if(dir.x>.25)radius*=1-.52*dir.x;
      if(dir.x<-.65)radius*=.89;
      const reach=radius*(1-.13*Math.max(0,dir.z))/scale;
      const color=new T.Color([0x214730,0x24442a,0x315734,0x153822][i%4]);
      const tip=floor+(.014+layer*.106+r()*.035)/scale;
      const start=floor+(.25+layer*.105)/scale;
      const point=t=>dir.clone().multiplyScalar(reach*t).setY(start+(tip-start)*Math.pow(t,1.35));
      for(let j=0;j<8;j++){
        const from=point(j/8),to=point((j+1)/8);
        segment(wood,from,to,.007-j*.0007,.0064-j*.0007,4);
        for(const sign of [-1,1]){
          const end=to.clone().addScaledVector(side,sign*(.13-.008*j)*(.65+.42*r())/scale);
          end.y=Math.max(floor+.008,end.y+(.055*r()-.03)/scale);
          segment(wood,from,end,.002,.00065,3);
          for(let k=0;k<9;k++){
            const a=from.clone().lerp(end,(k+.38)/9);
            for(const s of [-1,1]){
              const d=dir.clone().addScaledVector(side,sign*.42+s*(.45+.73*r()));
              d.y=r()*.93-.52-(j>5?.32:0);
              needle(pos,colors,a,d.normalize(),(.055+.067*r())/scale,(.005+.005*r())/scale,color);
            }
          }
          if(j>4)anchors.push(end);
        }
      }
    }
  }
  for(let i=1;i<pos.length;i+=3)pos[i]=Math.max(floor,pos[i]);
  addMesh(root,geometry(pos,colors),pine,'needle-tier-ground');
  addMesh(root,geometry(wood),root.getObjectByName('stems').material,'lower-twigs');
  return anchors;
}
