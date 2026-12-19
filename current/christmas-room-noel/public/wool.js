import * as T from 'three';

// Keep the fabric top at the previous contact height. A rolled edge and
// two runs of matching yarn finish the perimeter without a painted border.
export function fitWoolRug(room){
  const rug=room.getObjectByName('Rug'),floor=room.getObjectByName('Floor');
  const r=1.43;
  const profile=[[0,.0001],[r-.014,.0001],[r-.005,.002],[r,.008],[r-.002,.014],[r-.007,.017],[r-.018,.018],[0,.018]];
  rug.geometry=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),192);
  rug.position.set(-.57,0,-.64);rug.scale.setScalar(1);rug.rotation.set(0,0,0);
  rug.material=rug.material.clone();
  rug.material.color.set(0xd9c8ad);rug.material.roughness=.99;
  floor.material.color.set(0x79523a);
  const trim=new T.MeshStandardMaterial({color:0xb79f7c,roughness:1});
  for(const inset of [.012,.025]){
    const cord=new T.Mesh(new T.TorusGeometry(r-inset,.0045,6,224),trim);
    cord.rotation.x=-Math.PI/2;cord.position.y=.017;cord.userData.nonBlocking=true;
    rug.add(cord);
  }
}

// The shelf faces -X. Keep every vertex of the sprig, wire and berry bunch
// on the room side of the front edge, not inside the case or the book stack.
export function hangShelfSprig(room){
  room.updateMatrixWorld(true);
  const parts=[],shelf=new T.Box3();
  room.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.userData.name||o.name;
    if(/^Shelf\.(Side|Level|Book)/.test(name))shelf.expandByObject(o,true);
    if(!/^(Hidden floral stem|Layered evergreen sprig|Small cluster of cranberry berries|Amber fairy lights tucked)/.test(name))return;
    const center=new T.Box3().setFromObject(o,true).getCenter(new T.Vector3());
    if(center.x>1.4&&center.y>1.32&&center.y<2.15&&center.z< -1.15&&center.z> -1.75)parts.push(o);
  });
  if(!parts.length||shelf.isEmpty())throw Error('Shelf trim not found');
  const swag=new T.Group();swag.name='Shelf | corner spray';room.add(swag);
  parts.forEach(o=>swag.attach(o));
  const b=new T.Box3().setFromObject(swag,true);
  const mid=b.getCenter(new T.Vector3());
  swag.scale.set(.48,1,.60);
  swag.position.set(shelf.min.x-.012-b.max.x*.48,0,shelf.max.z+.098-mid.z*.60);
  swag.updateMatrixWorld(true);
  const end=new T.Box3().setFromObject(swag,true).getCenter(new T.Vector3());
  const wire=new T.CatmullRomCurve3([
    new T.Vector3(shelf.min.x+.06,shelf.max.y+.012,shelf.max.z-.028),
    new T.Vector3(shelf.min.x-.022,shelf.max.y+.011,shelf.max.z+.017),
    new T.Vector3(end.x,shelf.max.y-.016,end.z),new T.Vector3(end.x,shelf.max.y-.095,end.z)
  ]);
  const hook=new T.Mesh(new T.TubeGeometry(wire,16,.005,6),new T.MeshStandardMaterial({color:0xbc934d,metalness:.52,roughness:.4}));
  room.add(hook);
  return {parts:parts.length,gap:shelf.min.x-new T.Box3().setFromObject(swag,true).max.x};
}

export const woolShader=`#include <color_fragment>
  vec2 uvW=m35W.xz+vec2(.57,.64);
  float R=length(uvW);
  vec2 grain=uvW*310.;
  vec2 grid=floor(grain);
  float fluff=fract(sin(dot(grid,vec2(21.43,78.3)))*27125.);
  float fine=1.-smoothstep(.6,1.7,max(length(dFdx(grain)),length(dFdy(grain))));
  float tow=sin(uvW.x*58.+sin(uvW.y*17.))*.012+cos(uvW.y*99.+sin(uvW.x*7.))*.009;
  float tuft=sin(grain.x*2.3+sin(grain.y*1.8)+fluff)*.042;
  float yarn=cos(R*444.+.56*sin(atan(uvW.y,uvW.x)*554.));
  float bound=smoothstep(1.359,1.371,R);
  diffuseColor.rgb*=1.+tow+fine*(tuft+(fluff-.5)*.26)+bound*(.055*yarn-.10);
`;

export const boardsShader=`#include <color_fragment>
  vec2 plank=m35W.xz;
  float lane=floor(plank.x/.185);
  float along=plank.y+.93*sin(lane*33.);
  float grainX=plank.x+.005*sin(along*5.+lane)+.009*sin(along*2.);
  float fiber=sin(grainX*440.+sin(grainX*117.)*2.)*.045+sin(grainX*158.)*.05;
  vec2 f=abs(fract(vec2(plank.x/.185,along/1.22))-.5);
  float join=max(smoothstep(.487,.499,f.x),smoothstep(.498,.5,f.y));
  diffuseColor.rgb*=(.91+.085*cos(lane*57.)+fiber)*(1.-.54*join);
`;

// Bake the light received by needles into a small volume in tree space.
// Only the static wire positions are sampled. The same field follows the
// branches from every camera, including the camera behind the glass.
export function scatterThroughFir(fir){
  const model=fir.model,lights=model.getObjectByName('Dense warm-white twinkling lights');
  const size=[48,64,48],count=size[0]*size[1]*size[2],field=new Float32Array(count);
  model.updateWorldMatrix(true,true);
  const inv=model.matrixWorld.clone().invert();
  const p=new T.Vector3();
  const warmRoom=new URLSearchParams(location.search).get('style')==='b';
  for(const source of [lights,model.getObjectByName('Noel | filament glow')]){
    const {position,look}=source.geometry.attributes;
    const mat=inv.clone().multiply(source.matrixWorld);
    for(let i=0;i<position.count;i++){
      if(look&&look.getZ(i)<.56)continue;
      p.fromBufferAttribute(position,i).applyMatrix4(mat);
      const x=(p.x+1.2)*20-.5,y=(p.y+.4)*20-.5,z=(p.z+1.2)*20-.5;
      const inner=source===lights&&i>=position.count-fir.gala.audit.innerCount;
      // Keep a small pool of warm light close to each inner filament.
      const reach=3;
      const power=inner?.72:warmRoom?(look?T.MathUtils.smoothstep(look.getZ(i),.62,.90):1.55):look?.getZ(i)??.35;
      for(let k=Math.max(0,Math.ceil(z-reach));k<=Math.min(47,z+reach);k++)
      for(let j=Math.max(0,Math.ceil(y-reach));j<=Math.min(63,y+reach);j++)
      for(let h=Math.max(0,Math.ceil(x-reach));h<=Math.min(47,x+reach);h++){
        const d=(h-x)**2+(j-y)**2+(k-z)**2;
        if(d<reach*reach)field[(k*64+j)*48+h]+=power*(Math.exp(-d*.97)+.17*Math.exp(-d*.32));
      }
    }
  }
  const tex=new T.Data3DTexture(Uint8Array.from(field,v=>Math.round(255*(1-Math.exp(-v*.65)))),...size);
  tex.format=T.RedFormat;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  const pine=model.getObjectByName('needle-tier-0').material;
  const needleFill={value:1};
  const stringPower={value:1,tint:{value:new T.Color(1,.60,.23)}};
  pine.onBeforeCompile=sh=>{
    sh.uniforms.needleFill=needleFill;
    sh.uniforms.stringPower=stringPower;
    sh.uniforms.spillTint=stringPower.tint;
    sh.uniforms.lampField={value:tex};
    sh.vertexShader='varying vec3 branchPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbranchPos=position;');
    sh.fragmentShader='uniform vec3 spillTint; uniform float stringPower; uniform highp sampler3D lampField; varying vec3 branchPos;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float localLight=stringPower*texture(lampField,(branchPos+vec3(1.2,.4,1.2))/vec3(2.4,3.2,2.4)).r;
      totalEmissiveRadiance+=vec3(.58,.221,.043)*localLight*localLight*(.44+diffuseColor.g*7.5)*${warmRoom?'.008':'1.'};
    `);
    if(warmRoom)sh.fragmentShader='uniform float needleFill;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      // Follow the tapered branch envelope in tree space, independent of view.
      float t=clamp((branchPos.y-.24)/1.84,0.,1.);
      float radius=.795*pow(1.-t,.78)+.038;
      float outer=smoothstep(.53,.88,length(branchPos.xz-vec2(-.016,.008)*t)/radius);
      vec3 spill=spillTint*localLight*localLight*(.07+diffuseColor.rgb*2.2);
      vec3 base=needleFill*diffuseColor.rgb*vec3(.19,.36,.14);
      outgoingLight=base*mix(.48,1.,outer)+mix(.12,1.,outer)*(.37*min(outgoingLight,vec3(.36))+spill);
      #include <opaque_fragment>`);
  };
  pine.customProgramCacheKey=()=> 'fir-needle-scatter';
  return {needleFill,stringPower};
}
