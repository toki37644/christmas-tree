import * as T from 'three';

// Components use millimetres. Local +Z faces the listener.
function texture(w,h,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'));
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
const material=(color,roughness=.47,metalness=0,map=null)=>
  new T.MeshStandardMaterial({color,roughness,metalness,map});
const brass=material(0xd9b378,.3,.46),steel=material(0xd7d6ce,.28,.52);
const black=material(0x17181b),rubber=material(0x29282a,.8);
function add(group,geometry,mat,x,y,z){
  const mesh=new T.Mesh(geometry,mat);
  mesh.position.set(x,y,z);group.add(mesh);return mesh;
}
function roundBox(group,mat,x,y,z,w,h,d,r){
  const a=w/2-r,b=d/2-r,s=new T.Shape();
  s.absarc(a,b,r,0,Math.PI/2);s.absarc(-a,b,r,Math.PI/2,Math.PI);
  s.absarc(-a,-b,r,Math.PI,Math.PI*1.5);s.absarc(a,-b,r,Math.PI*1.5,2*Math.PI);
  const bevel=Math.min(h*.16,1.4);
  const geometry=new T.ExtrudeGeometry(s,{depth:h-2*bevel,bevelThickness:bevel,
    bevelSize:bevel,bevelSegments:3,curveSegments:5});
  geometry.center();geometry.rotateX(-Math.PI/2);
  const pos=geometry.attributes.position,uv=geometry.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/w+.5,(pos.getY(i)+pos.getZ(i)*.15)/h+.5);
  return add(group,geometry,mat,x,y,z);
}
function cylinder(group,mat,x,y,z,r,h){
  return add(group,new T.CylinderGeometry(r,r,h,r>30||r<1?128:40),mat,x,y,z);
}
function rod(group,mat,points,r){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return add(group,new T.TubeGeometry(path,32,r,12,false),mat,0,0,0);
}
export function turntable(){
  const body=new T.Group();
  body.name='Walnut turntable';body.scale.setScalar(.001);body.rotation.y=-Math.PI/2;
  let seed=73;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const grain=texture(1024,192,c=>{
    c.fillStyle='#74402a';c.fillRect(0,0,1024,192);
    for(let i=0;i<1100;i++){
      const y=rand()*220-14;
      c.strokeStyle=rand()<.52?'#391c1460':'#d492542c';
      c.lineWidth=.25+rand()*1.4;c.beginPath();
      for(let x=0;x<=1024;x+=4)c.lineTo(x,y+6*Math.sin(x*.009+y*.025)+2*Math.sin(x*.022+y*.09)+rand());
      c.stroke();
    }
  });
  grain.wrapT=T.RepeatWrapping;
  const walnut=material(0xffffff,.42,0,grain);
  for(const x of [-183,183])for(const z of [-119,119]){
    cylinder(body,black,x,-29,z,24,12);cylinder(body,brass,x,-26,z,24.3,2);
  }
  roundBox(body,black,0,-22,0,446,6,306,10);
  roundBox(body,walnut,0,4,0,456,47,316,11);
  roundBox(body,brass,0,26,0,457,1.8,317,11);
  roundBox(body,black,0,29,0,447,4,307,8);
  roundBox(body,material(0x464440,.42,.24),0,32,0,443,3,303,8);
  for(const x of [-210,210])for(const z of [-140,140]){
    cylinder(body,steel,x,34,z,3.2,1.2);
    add(body,new T.BoxGeometry(4,.4,.8),black,x,34.7,z);
  }
  for(const [mat,y,r,h] of [[black,36,144,5],[steel,42,141,8],[black,42,141.2,2],
    [brass,46.5,140,1.2],[rubber,49.5,137,5],[steel,57,3,12]]){
    cylinder(body,mat,-55,y,0,r,h);
  }
  // Recessed control strip, speed selector and milled volume dial.
  roundBox(body,black,157,34,111,109,3,54,6);
  for(const [x,r] of [[134,12],[181,19]]){
    cylinder(body,brass,x,37,111,r+3,2);
    cylinder(body,black,x,44,111,r,12);
    cylinder(body,steel,x,50,111,r-.6,2);
    cylinder(body,brass,x,51,111,r-3,1);
    add(body,new T.BoxGeometry(1.6,1,7),black,x,51.6,115-r);
  }
  cylinder(body,new T.MeshBasicMaterial({color:0xffac43}),114,36,96,2.6,2);
  const pivot=new T.Group();body.add(pivot);pivot.position.set(154,0,-82);
  for(const [mat,y,r,h] of [[black,36,33,5],[brass,40,29,3],[steel,50,24,17],
    [black,61,21,6],[brass,69,15,12],[steel,80,11,12],[black,87,7,2]]){
    cylinder(body,mat,154,y,-82,r,h);
  }
  rod(pivot,steel,[[21,76,-44],[0,76,0],[-45,75,93],[-75,73,117],[-110,70,147]],3.7);
  for(const [mat,t,r,h] of [[black,32,15,24],[brass,45,15,3],[steel,20,12,3],[black,-21,6,17]]){
    const weight=cylinder(pivot,mat,t*.44,76,-t*.9,r,h);
    weight.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(.44,0,-.9).normalize());
  }
  const head=new T.Group();pivot.add(head);head.position.set(-110,68,147);head.rotation.y=-.84;
  roundBox(head,black,0,0,0,17,9,32,3);
  roundBox(head,brass,0,5,0,15,1.5,28,2);
  roundBox(head,material(0x9c2e1e),0,-7,6,13,6,16,2);
  rod(head,steel,[[0,-8,5],[0,-12,11]],.8);
  rod(head,brass,[[6,3,1],[14,6,1],[23,11,2]],1.5);
  for(const x of [-4,4])cylinder(head,black,x,6,-6,1.6,1);
  return {body,cue(t){pivot.rotation.y=t*.65;pivot.position.y=t*8;}};
}

export function vinyl(){
  const disc=new T.Group();
  const map=texture(1024,1024,c=>{
    c.translate(512,512);c.fillStyle='#131418';c.fillRect(-512,-512,1024,1024);
    for(let r=171;r<509;r+=2){
      c.strokeStyle=r%76<5?'#09090c':r%6===1?'#39363a':'#27272c';
      c.lineWidth=1;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();
    }
    for(let i=0;i<2;i++){
      c.rotate(Math.PI);
      const g=c.createConicGradient(-.7,0,0);
      for(const [p,a] of [[0,0],[.055,.04],[.09,.22],[.11,.07],[.15,.14],[.21,0],[1,0]])
        g.addColorStop(p,'rgba(210,216,233,'+a+')');
      c.fillStyle=g;c.fillRect(-512,-512,1024,1024);
    }
  });
  cylinder(disc,black,0,0,0,.133,.0036);
  const face=add(disc,new T.CircleGeometry(.1328,128),material(0xffffff,.34,.1,map),0,.0019,0);
  face.rotation.x=-Math.PI/2;
  const label=add(disc,new T.CircleGeometry(.043,96),material(0xffffff,.75),0,.0021,0);
  label.rotation.x=-Math.PI/2;
  for(const r of [.012,.038,.040]){
    const ring=add(disc,new T.RingGeometry(r-.00065,r,96),brass,0,.00225,0);
    ring.rotation.x=-Math.PI/2;
  }
  cylinder(disc,black,0,.0023,0,.0033,.0003);
  return {disc,label};
}
