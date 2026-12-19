export const designs={
  red:[1,.82,.87,'#a41426','#f7c56c','#ffd993'],
  gold:[1.12,.62,.80,'#e7bd78','#94152c','#fff0b4'],
  snow:[.88,.98,.83,'#fff6e3','#146045','#a78b55']
};
// Decode existing rooms only. Newly sent gifts always carry metric coordinates.
// Each entry is [x, z, yaw, outer width]. Keep the public slot IDs stable.
const anchors=[
  [-0.428,-0.65,-0.135,0.315],
  [-0.073,-0.77,0.25,0.308],
  [-0.786,-0.325,0.19,0.316],
  [-0.410,-0.203,-0.295,0.301],
  [-1.124,-0.064,-0.18,0.300],
  [-1.53,-0.240,0.24,0.324],
  [-1.741,-0.553,-0.18,0.293],
  [0.025,-1.125,-0.15,0.295],
  [-1.137,-0.397,0.085,0.271] // Inside the gap behind the two front parcels.
];
const supports=[0,2,1,5,7,4];
const pair=i=>i>=9?supports[i-9]:supports.includes(i)?9+supports.indexOf(i):null;

export function layoutGifts(gifts){
  const occupied=new Map();
  function place(slot,kind){
    const anchor=slot<9?slot:pair(slot);
    const [x,z,angle,width]=anchors[anchor];
    const base=occupied.get(pair(slot));
    const [w,h,d]=designs[kind];
    const sign=anchor%2?-1:1;
    const size=anchor===4?.64:anchor===2?.72:.77;
    const scale=base?Math.min(base.width/(w+.06),base.depth/(d+.06))*size:width/(w+.06);
    const y=base?base.top:.018;
    const pose={slot,kind,scale,base:base?.slot??null,
      x:x+(base?sign*.012:0),z:z+(base ? .008 : 0),angle:angle+(base?sign*.245:0),
      y:y+.008*scale,top:y+(h+.016)*scale,width:(w+.06)*scale,depth:(d+.06)*scale};

    return pose;
  }

  // An edited gift can rest on a newer parcel. Resolve supports before dependents.
  const pending=[];
  for(const gift of gifts){
    const {slot,wrap,placement}=gift;
    if(!placement&&slot>=15)continue; // Older preview servers omit coordinates.
    const pose=placement?makePose(slot,wrap,placement,occupied):place(slot,wrap);
    if(pose)occupied.set(slot,pose);
    else pending.push(gift);
  }
  while(pending.length){
    const index=pending.findIndex(g=>occupied.has(g.placement.base));
    if(index<0)break;
    const [{slot,wrap,placement}]=pending.splice(index,1);
    occupied.set(slot,makePose(slot,wrap,placement,occupied));
  }
  return {poses:occupied};
}

// Floor and lid heights include the raised ribbon on both faces.
export function makePose(slot,kind,{x,z,base},poses){
  const support=base==null?null:poses.get(base);
  if(base!=null&&!support)return null;
  const [w,h,d]=designs[kind];
  const angle=support?support.angle+(slot%2?-.19:.22):.235*Math.sin(x*4.7+z*3.1);
  const scale=support ? .78*Math.min(support.width/(w+.06),support.depth/(d+.06)):.305/(w+.06);
  const floor=support?support.top:.018;
  return {slot,kind,x,z,angle,scale,base:base??null,width:(w+.06)*scale,depth:(d+.06)*scale,
    y:floor+.008*scale,top:floor+(h+.016)*scale};
}

// Separating axes for the two rotated footprints. A small positive gap keeps
// neighbouring lids clear when they are viewed from the side.
export function penetration(a,b){
  let best=null;
  for(const t of [a.angle,b.angle,a.angle+Math.PI/2,b.angle+Math.PI/2]){
    const ux=Math.cos(t),uz=-Math.sin(t);
    const radius=p=>(p.width*Math.abs(Math.cos(t-p.angle))+p.depth*Math.abs(Math.sin(t-p.angle)))/2;
    const delta=(a.x-b.x)*ux+(a.z-b.z)*uz;
    const depth=radius(a)+radius(b)-Math.abs(delta);
    if(depth<=.00001)return null;
    const dir=delta<0?-1:1;
    if(!best||depth<best.depth)best={depth,x:ux*dir,z:uz*dir};
  }
  return best;
}
export function fits(p,poses){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
  if(p.base==null){
    if(p.x< -1.78||p.x>.31||p.z< -1.68||p.z>.46||
      Math.hypot(p.x+.57,p.z+.64)>1.22||Math.hypot(p.x+1.18,p.z+1.18)<.70)return false;
  }else{
    const below=poses.get(p.base);
    if(!below||p.width<.128||Math.hypot(p.x-below.x,p.z-below.z)>.074*Math.min(below.width,below.depth))return false;
  }
  for(const other of poses.values()){
    if(other.slot===p.base)continue;
    if(other.top>p.y&&p.top>other.y&&penetration(p,other))return false;
  }
  return true;
}

export function freePosition(slot,kind,poses,x,z,base=null){
  if(base!=null){
    const below=poses.get(base);
    if(!below||[...poses.values()].some(p=>p.base===base))return null;
    const dx=x-below.x,dz=z-below.z;
    const k=Math.min(1,.07*Math.min(below.width,below.depth)/Math.max(.001,Math.hypot(dx,dz)));
    const placement={x:below.x+dx*k,z:below.z+dz*k,base};
    return fits(makePose(slot,kind,placement,poses),poses)?placement:null;
  }
  // Project only out of occupied space. Unobstructed points are never rounded.
  const placement={x,z,base:null};
  for(let pass=0;pass<8;pass++){
    placement.x=Math.max(-1.78,Math.min(.31,placement.x));
    placement.z=Math.max(-1.68,Math.min(.46,placement.z));
    for(const [cx,cz,r,inside] of [[-.57,-.64,1.219,true],[-1.18,-1.18,.701,false]]){
      const dx=placement.x-cx,dz=placement.z-cz,dist=Math.hypot(dx,dz);
      if(inside?dist>r:dist<r){
        placement.x=cx+(dist?dx/dist:0)*r;
        placement.z=cz+(dist?dz/dist:1)*r;
      }
    }
    const p=makePose(slot,kind,placement,poses);
    if(fits(p,poses))return placement;
    for(const other of poses.values()){
      if(other.base!=null)continue;
      const push=penetration(p,other);
      if(push){
        placement.x+=push.x*(push.depth+.002);
        placement.z+=push.z*(push.depth+.002);
        break;
      }
    }
  }
  return null;
}
