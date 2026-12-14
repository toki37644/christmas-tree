import * as T from 'three';
// Photo-specific depth refinements. Coordinates are normalized from its top left.
// This is a continuous surface, not a segmentation or a full reconstruction.
const eye=new T.Vector3(.46,1.14,-1.30);
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const bell=(x,w)=>Math.exp(-Math.pow(x/w,2));
function trunk(u,v,x0,x1,v0,v1,w){
  const f=Math.max(0,Math.min(1,(v-v0)/(v1-v0)));
  return bell(u-(x0+(x1-x0)*f),w)*smooth(v0-.04,v0+.08,v)*(1-smooth(v1-.035,v1+.025,v));
}
export function refineSnowStreet(root,enabled=true){
  root.updateMatrixWorld(true);
  let surface=null;
  root.traverse(m=>{if(m.isMesh&&m.geometry?.attributes.uv)surface=m;});
  if(!surface)return null;
  const geo=surface.geometry.clone(),p=geo.attributes.position,uv=geo.attributes.uv;
  const world=new T.Vector3(),delta=new T.Vector3(),local=surface.matrixWorld.clone().invert();
  let uvWorldCorrelation=0,avgV=0,avgY=0;
  for(let i=0;i<p.count;i++){
    world.fromBufferAttribute(p,i).applyMatrix4(surface.matrixWorld);
    avgV+=uv.getY(i);avgY+=world.y;uvWorldCorrelation+=uv.getY(i)*world.y;
  }
  const topFirst=uvWorldCorrelation-avgV*avgY/p.count<0;
  const sampleTargets=[[.35,.73],[.38,.62],[.78,.37]];
  const samples=sampleTargets.map(()=>({error:Infinity}));
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=topFirst?uv.getY(i):1-uv.getY(i);
    world.fromBufferAttribute(p,i).applyMatrix4(surface.matrixWorld);
    const old=eye.z-world.z;
    if(old<=2)continue;
    const bank=smooth(.77,.95,v)*(.55+.45*bell(u-.59,.48));
    const trunks=Math.max(trunk(u,v,.12,.025,.08,.89,.027),trunk(u,v,.24,.217,.40,.85,.022),trunk(u,v,.425,.353,.42,.84,.024),trunk(u,v,.46,.477,.54,.82,.012));
    const roof=bell(u-.36,.17)*bell(v-.61,.095);
    const ridge=(1-smooth(.27,.72,v))*smooth(.44,.86,u);
    const desired=old-3.8*bank-5.0*trunks+2.9*roof+4.3*ridge;
    const depth=enabled?Math.max(10,16+(desired-16)*.12):old;
    // Keep straight lines straight from the desk. Use the original photograph's aspect.
    const height=1.02;
    delta.set((u-.49)*height*1420/799,(.588-v)*height,-1).multiplyScalar(depth).add(eye);
    for(let j=0;j<samples.length;j++){
      const [su,sv]=sampleTargets[j],err=(u-su)**2+(v-sv)**2;
      if(err<samples[j].error)samples[j]={error:err,uv:[u,v],originalMeters:old,newMeters:depth,oldXYZ:world.toArray(),newXYZ:delta.toArray()};
    }
    if(enabled){delta.applyMatrix4(local);p.setXYZ(i,delta.x,delta.y,delta.z);}
  }
  if(enabled){p.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();surface.geometry=geo;}
  else geo.dispose();
  return {topFirst,enabled,vertices:p.count,samples};
}
