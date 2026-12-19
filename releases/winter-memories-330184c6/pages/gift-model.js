import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

import {designs,layoutGifts} from './gift-layout.js';
export {layoutGifts} from './gift-layout.js';
const prototypes=new Map();
const V=T.Vector3;
function paper(kind,base,ink){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle=base;c.fillRect(0,0,512,512);
  c.fillStyle=c.strokeStyle=ink;c.lineWidth=1.6;
  for(let j=0;j<=8;j++)for(let i=0;i<=8;i++){
    c.save();c.translate(i*64,j*64);
    if((i+j)%2){
      c.globalAlpha=.75;c.beginPath();c.arc(0,0,2.4,0,Math.PI*2);c.fill();
    }else if(kind==='red'){
      for(let k=0;k<8;k++){
        c.rotate(Math.PI/4);c.beginPath();c.moveTo(-2,0);c.lineTo(0,k%2?16:8);c.lineTo(2,0);c.fill();
      }
    }else if(kind==='gold'){
      c.beginPath();c.moveTo(-64,-64);c.lineTo(64,64);c.moveTo(-64,64);c.lineTo(64,-64);c.stroke();
      c.rotate(Math.PI/4);c.strokeRect(-7,-7,14,14);
    }else{
      c.globalAlpha=.8;
      for(let k=0;k<6;k++){
        c.rotate(Math.PI/3);c.beginPath();c.moveTo(0,0);c.lineTo(0,21);
        c.moveTo(-6,15);c.lineTo(0,10);c.lineTo(6,15);c.stroke();
      }
    }
    c.restore();
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
  return texture;
}
// Concentrate vertices on the rolled paper edges, leaving the faces flat.
function rounded(w,h,d,r){
  const g=new T.BoxGeometry(w,h,d,7,7,7),p=g.attributes.position,n=g.attributes.normal;
  const v=new V(),core=new V(),half=new V(w/2,h/2,d/2);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    for(const axis of ['x','y','z']){
      const sign=Math.sign(v[axis]),edge=half[axis]-r;
      core[axis]=sign*edge;
      v[axis]=sign*r*Math.max(0,(Math.abs(v[axis])/half[axis]*7-1)/6);
    }
    // Remap the UVs after moving vertices into the bevels. Preserve the print scale across lid and sides.
    const u=n.getX(i)?'z':'x',t=n.getY(i)?'z':'y';
    v.normalize();
    g.attributes.uv.setXY(i,.5+(core[u]+r*v[u])*.97,.5+(core[t]+r*v[t])*.97);
    n.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(core);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
}
// Sweep a pleated strip along a curled path. The outer rows are woven gold hems.
function strip(path,width,angle,tail=false){
  const dir=new V(Math.cos(angle),0,Math.sin(angle)),across=new V(-dir.z,0,dir.x);
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>dir.clone().multiplyScalar(x).addScaledVector(across,z).setY(y)));
  const vertices=[],indices=[],hem=[],rows=40,cols=12;
  for(let i=0;i<=rows;i++){
    const t=i/rows,tangent=curve.getTangent(t);
    const side=across.clone().applyAxisAngle(tangent,.42*Math.sin(t*Math.PI*2)+.16);
    const normal=new V().crossVectors(side,tangent).normalize();
    for(let j=0;j<=cols;j++){
      const u=j/cols*2-1,s=tail?t*(1-.13*(1-Math.abs(u))*t**5):t;
      const span=width*(tail?.68+.32*t:.48+.52*Math.sin(Math.PI*t));
      const p=curve.getPoint(s).addScaledVector(side,u*span/2)
        .addScaledVector(normal,.008*Math.cos(2*Math.PI*u)+.013*(1-u*u));
      vertices.push(...p.toArray());
      if(i&&j){
        const b=i*(cols+1)+j,a=b-cols-1;
        (j===1||j===cols?hem:indices).push(a-1,a,b,b,b-1,a-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex([...indices,...hem]);g.computeVertexNormals();
  g.addGroup(0,indices.length,0);g.addGroup(indices.length,hem.length,1);
  return g;
}
function build(kind){
  const [w,h,d,base,color,ink]=designs[kind],box=new T.Group();
  const wrap=new T.MeshStandardMaterial({map:paper(kind,base,ink),roughness:.56,metalness:kind==='gold'?.22:.04});
  const satin=new T.MeshStandardMaterial({color,metalness:.18,roughness:.32,side:T.DoubleSide});
  const trim=new T.MeshStandardMaterial({color:0xffdc91,metalness:.32,roughness:.28,side:T.DoubleSide});
  const lid=new T.Group(),bow=new T.Group();
  box.name=kind;lid.name='lid';bow.name='bow';box.add(lid);lid.add(bow);bow.position.y=h+.015;
  function add(group,name,geometry,material,y=0){
    const mesh=new T.Mesh(geometry,material);mesh.name=name;mesh.position.y=y;
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  const cap=.145;
  add(box,'paper',rounded(w,h-cap,d,.021),wrap,(h-cap)/2);
  add(lid,'cover',rounded(w+.044,cap,d+.044,.018),wrap,h-cap/2);
  add(lid,'gilt',rounded(w+.047,.012,d+.047,.005),trim,h-cap+.025);
  add(lid,'seam',rounded(w+.008,.018,d+.008,.008),new T.MeshStandardMaterial({color:base}),h-cap-.007).material.color.multiplyScalar(.42);
  for(const [part,W,H,D,y] of [[box,w,h-cap,d,0],[lid,w+.044,cap,d+.044,h-cap]]){
    const bands=[],edges=[];
    for(const [x,z] of [[.16,D+.012],[W+.012,.16]]){
      bands.push(rounded(x,H+.012,z,.006).translate(0,H/2,0));
      for(const sign of [-1,1]){
        const along=x===.16;
        edges.push(rounded(along?.006:x+.004,H+.016,along?z+.004:.006,.002)
          .translate(along?sign*.069:0,H/2,along?0:sign*.069));
      }
    }
    add(part,'ribbon',mergeGeometries(bands),satin,y);
    add(part,'piping',mergeGeometries(edges),trim,y);
  }
  for(const side of [0,Math.PI]){
    for(const [s,angle] of [[1,-.28],[.73,.61]]){
      const points=[[.02,.052,0],[.20,.21,.04],[.39,.24,.02],[.46,.126,0],[.38,.052,-.03],[.16,.028,-.035],[.02,.045,0]];
      add(bow,'loop',strip(points.map(p=>p.map(v=>v*s)),.20*s,side+angle),[satin,trim]);
    }
    add(bow,'tail',strip([[0,.023,0],[.17,.027,0],[.34,.054,.01],[.49,.021,-.015]],.17,side+1.02,true),[satin,trim]);
  }
  add(bow,'knot',rounded(.18,.162,.205,.065),satin,.106).rotation.y=-.22;
  return box;
}
export function present(kind){
  if(!prototypes.has(kind))prototypes.set(kind,build(kind));
  return prototypes.get(kind).clone();
}
// The workbench prop has its own lid pose and a loose, gold-edged satin tail.
export function deskPresent(){
  const parcel=present('red');
  parcel.scale.setScalar(.155);
  parcel.position.set(.205,.762,-1.865);
  parcel.rotation.y=-.18;
  parcel.userData.pickRole='packing';
  const lid=parcel.getObjectByName('lid');
  lid.rotation.y=.23;
  lid.position.set(-.065,.04,-.045);
  const bow=parcel.getObjectByName('bow');
  bow.rotation.y=.32;
  const tail=new T.Mesh(strip([[0,.88,0],[.36,.89,0],[.53,.83,.01],[.55,.46,.06],
    [.54,.09,.16],[.63,.025,.26],[.78,.04,.41],[.79,.025,.62]],.15,0,true),bow.getObjectByName('tail').material);
  parcel.add(tail);
  return parcel;
}
export function giftWorld(scene){
  const group=new T.Group();scene.add(group);
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');c.filter='blur(8px)';c.fillRect(20,20,88,88);
  const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,opacity:.65,depthWrite:false});
  const slots=new Map(),pool=new Map();
  let layout=layoutGifts([]);
  function sync(gifts,preview){
    layout=layoutGifts(preview?[...gifts,preview]:gifts);
    const flipped=new Set(gifts.filter(g=>g.flipped).map(g=>g.slot));
    const wanted=new Map([...layout.poses].map(([i,p])=>[i,p.kind]));
    const covered=new Set([...wanted.keys()].map(i=>layout.poses.get(i).base));
    for(const [i,node] of slots)if(node.name!==wanted.get(i)){
      group.remove(node);slots.delete(i);pool.set(node.name,node);
    }
    for(const [i,kind] of wanted){
      let holder=slots.get(i);
      if(!holder){
        holder=pool.get(kind);
        if(holder)pool.delete(kind);
        else{
          holder=new T.Group();holder.name=kind;
          holder.add(present(kind),new T.Mesh(plane,shadow));
        }
        group.add(holder);slots.set(i,holder);
      }
      const pose=layout.poses.get(i),[model,contact]=holder.children;
      model.scale.setScalar(pose.scale);
      model.getObjectByName('bow').visible=!covered.has(i);
      contact.position.y=.001-.008*pose.scale;
      contact.scale.set(pose.width*1.45,1,pose.depth*1.45);
      holder.position.set(pose.x,pose.y,pose.z);holder.rotation.y=pose.angle+(flipped.has(i)?Math.PI:0);
    }
  }
  return {sync,pose:i=>layout.poses.get(i)};
}
