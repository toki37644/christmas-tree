import * as T from 'three';

const V=(...v)=>new T.Vector3(...v);
const TAU=Math.PI*2;
const paint=(color,roughness=.58,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
export const lift=.65;
export function raiseRoom(root,aperture){
  const pixelB=new URLSearchParams(location.search).get('style')==='b';
  const remove=[];
  const ceiling=5.8,top=2.90+lift;
  aperture.z[1]=top;
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.userData.name||o.name;
    // Leave the camera side open, including the trim in front of the rear wall.
    if(name==='OppositeWall.Solid'||name==='V12 | shallow desk wall return'||
       name.startsWith('V12 | quiet vertical wall moulding')){
      remove.push(o);return;
    }
    if(pixelB&&/^(Tree skirt \||Wrapping station \| folded letter stock|Letter\.Refined ballpoint)/.test(name)){
      remove.push(o);return;
    }
    const b=new T.Box3().setFromObject(o,true);
    const a=b.min.y,h=b.max.y-a;
    // World vertical scale about the sill, keeping horizontal rails level.
    const remap=(origin,k)=>{o.scale.y*=k;o.position.y=origin+(o.position.y-origin)*k;};
    if(name==='Ceiling'){o.position.y+=ceiling-3.33;return;}
    if(/WindowWall.Band/.test(name)&&a>2.6){
      remap(a,(ceiling-top+.04)/h);o.position.y+=lift;return;
    }
    if(h>3.18&&a<.15&&b.max.y<3.43){remap(0,(ceiling+.05)/3.33);return;}
    if(/Inset transom/.test(name)){o.position.y+=lift*((a+h/2)-.5)/2.4;return;}
    if(/Inset mullion|Main stile|Outer jamb|Window.Jamb|sheer |clear panes|Window.Frost|settled lower lips/.test(name)){
      remap(.5,1+lift/2.4);return;
    }
    if(a>2.6&&b.max.z< -2.02&&b.max.y<3.15)o.position.y+=lift;
  });
  for(const o of remove)o.removeFromParent();
  root.updateMatrixWorld(true);
}

// Keep screen, switches and controls. Replace the chipped print on the case
// with satin walnut and reduce contrast in the brushed-metal faceplate.
export function restoreTV(m){
  m.normalScale.setScalar(.16);m.roughnessMap=null;m.metalnessMap=null;
  m.roughness=.69;m.metalness=.07;m.envMapIntensity=.27;
  m.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 cabinet;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncabinet=position;');
    sh.fragmentShader='varying vec3 cabinet;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=cabinet;
      float line=p.y*470.+p.x*36.+sin(22.*p.z+10.*p.y)*2.1+sin(61.*p.y)*1.8;
      float grain=sin(line)*.05+.045*sin(2.8*line)+.065*sin(line*.215);
      vec3 walnut=vec3(.113,.044,.021)*(1.+grain);
      vec3 source=diffuseColor.rgb;
      float lum=dot(source,vec3(.28,.60,.12));
      vec3 face=mix(vec3(.017,.014,.013),vec3(.173,.132,.084),smoothstep(.02,.46,lum));
      float screenMask=(1.-smoothstep(.172,.19,abs(p.x+.066)))*(1.-smoothstep(.132,.152,abs(p.y-.271)));
      face=mix(face,source*.74,screenMask);
      if(p.x>.158&&p.x<.266&&p.y>.088&&p.y<.171){
        vec2 hole=fract(p.xy*180.)-.5;
        float grille=smoothstep(.21,.36,length(hole));
        face=mix(vec3(.006),vec3(.09,.058,.029),mix(grille,.55,smoothstep(.002,.008,fwidth(p.x))));
      }
      diffuseColor.rgb=mix(walnut,face,smoothstep(.143,.17,p.z));`);
  };
  m.customProgramCacheKey=()=> 'noel-walnut-tv';
}

export function lightDots(parent,points,palette,radius,energy=radius<.06?.48:1,clock=null){
  const g=new T.BufferGeometry().setFromPoints(points);
  g.setAttribute('tint',new T.Float32BufferAttribute(points.flatMap((_,i)=>new T.Color(palette[i%palette.length]).toArray()),3));
  const shader=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{px:{value:720},size:{value:radius},energy:{value:energy},seconds:clock??{value:0}},
    vertexShader:`attribute vec3 tint; varying vec3 c; uniform float px,size,seconds;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);c=tint;
      float swell=1.;
      ${clock?`
      // Neighbouring bulbs share a phase, independent of the camera.
      float phase=dot(position,vec3(4.8,5.6,2.9));
      float wave=.5+.5*sin(seconds*.94+phase+.64*sin(seconds*.57-position.y*3.));
      swell=.93+.15*wave;
      c*=.78+.43*wave;
      `:''}
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(px*size*swell*projectionMatrix[1][1]/max(.4,-p.z),4.,112.);}`,
    fragmentShader:`varying vec3 c;uniform float energy;void main(){
      float r=length(gl_PointCoord-.5);
      ${clock?'r/=1.22; if(r>=.078)discard;':''}
      float a=exp(-r*10.)*(1.-smoothstep(.32,.5,r));
      gl_FragColor=vec4(c*(${clock?'0.':'.45'}+4.8*(1.-smoothstep(.025,.078,r)))+vec3(.34)*(1.-smoothstep(.0,.036,r)),a*energy);
    }`
  });
  const lights=new T.Points(g,shader);lights.name='Noel | filament glow';const size=new T.Vector2();
  lights.onBeforeRender=r=>{shader.uniforms.px.value=r.getDrawingBufferSize(size).y;};
  parent.add(lights);
  return lights;
}

export function sweets(model,low){
  const group=new T.Group();group.name='Candy cane and peppermint ornaments';model.add(group);
  const pearl=paint(0xffefd4,.25),brass=paint(0xce9a4d,.29,.62);
  const anchors=model.userData.sculptRuntime.anchors.map(a=>V(...a.anchor));
  const occupied=[];
  const pick=(y,angle)=>{
    let best,score=-Infinity;
    for(const p of anchors){
      if(Math.abs(p.y-y)>.12||occupied.some(q=>p.distanceToSquared(q)<.033))continue;
      const projection=p.x*Math.sin(angle)+p.z*Math.cos(angle);
      const cost=Math.abs(p.x*Math.cos(angle)-p.z*Math.sin(angle));
      const value=projection-1.55*cost-Math.abs(p.y-y)*2;
      if(value>score){best=p;score=value;}
    }
    if(best)occupied.push(best);
    return best;
  };
  const stripe=new T.MeshStandardMaterial({roughness:.28,color:0xfff2d3});
  stripe.onBeforeCompile=s=>{s.vertexShader='varying vec2 candy;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncandy=uv;');
    s.fragmentShader='varying vec2 candy;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float u=fract(candy.x*9.+candy.y);
      diffuseColor.rgb=mix(vec3(.59,.004,.009),diffuseColor.rgb,smoothstep(.41,.46,u)*(1.-smoothstep(.95,1.,u)));`);};
  const path=[V(.03,-.18,0),V(.03,-.090,0),V(.03,-.035,0)];
  for(let j=1;j<=16;j++){let t=j*Math.PI/16;path.push(V(.03*Math.cos(t),-.035+.03*Math.sin(t),0));}
  path.push(V(-.03,-.056,0));
  const cane=new T.TubeGeometry(new T.CatmullRomCurve3(path),50,.0105,12);
  const mint=new T.SphereGeometry(.071,44,24);mint.scale(1,1,.36);
  const swirl=pearl.clone();
  swirl.onBeforeCompile=s=>{s.vertexShader='varying vec3 mint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmint=position;');
    s.fragmentShader='varying vec3 mint;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float v=sin(6.*atan(mint.y,mint.x)+length(mint.xy)*97.);
      diffuseColor.rgb=mix(vec3(.64,.006,.012),diffuseColor.rgb,smoothstep(-.07,.07,v));`);};
  const eye=new T.TorusGeometry(.008,.0014,5,12);
  const arrangement=[[.42,-.5,1],[.57,.59,0],[.8,-.89,0],[.83,.16,1],[1.08,.88,1],[1.21,-.26,0],[1.38,-.92,1],[1.58,.53,0],[1.78,-.2,1],[1.94,.9,0],[.56,1.32,1],[1.05,-1.5,0],[.94,1.66,0],[1.6,-1.7,0],[.71,2.86,1],[1.23,3.29,0]];
  arrangement.forEach(([y,a,round],i)=>{
    const p=pick(y,a);if(!p)return;
    const hook=new T.Group();hook.position.copy(p);
    
    hook.rotation.set(.09,a*.67,(i%2?1:-1)*(.21+.09*(i%3)));group.add(hook);
    const candy=new T.Mesh(round?mint:cane,round?swirl:stripe);
    if(round){
      if(new URLSearchParams(location.search).get('style')==='b')hook.position.add(V(.067*Math.sin(a),0,.067*Math.cos(a)));
      candy.position.y=-.082;const loop=new T.Mesh(eye,brass);loop.position.y=-.006;hook.add(loop);}
    hook.add(candy);
  });
  const colors=[0xffaf45,0xffcc77,0xff1609,0xffe297,0x00ff8a,0xffab32,0xffce74,0x1765ff,0xffa62f,0xff2514,0xffce76];
  if(new URLSearchParams(location.search).get('style')==='b'){
    // Test in tree-local space once, keeping the same spacing from every view.
    const ornaments=[];
    const matrix=new T.Matrix4();
    for(const mesh of model.getObjectByName('Gala ornaments').children){
      if(!mesh.userData.baubles)continue;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        ornaments.push([V().setFromMatrixPosition(matrix),matrix.getMaxScaleOnAxis()+.022]);
      }
    }
    for(const piece of model.getObjectByName('decor').children){
      if(piece.userData.ballMount)ornaments.push([piece.position,.056]);
    }
    for(const hook of group.children){
      const candy=hook.children.find(o=>o.geometry===mint);
      if(candy)ornaments.push([candy.position.clone().applyQuaternion(hook.quaternion).add(hook.position),.083]);
    }
    const points=[];
    anchors.forEach((p,i)=>{
      if(i%14<9||i%3||(p.y>=1.58&&i%2))return;
      // Seat the bulb back along its own twig, behind the needle tips.
      const bulb=p.clone().lerp(V(...model.userData.sculptRuntime.anchors[i].stem),.19);
      // A little more clearance along the branch keeps the glow off the glass.
      const radial=V(p.x,0,p.z).normalize();
      const delta=V();
      if(ornaments.some(([center,r])=>{
        delta.subVectors(bulb,center);
        return delta.lengthSq()-.60*delta.dot(radial)**2<r*r;
      }))return;
      if(points.some(other=>other.distanceToSquared(bulb)<.105**2))return;
      points.push(bulb);
    });
    const clock={value:0};
    lightDots(group,points,[0xffbd76,0xffd18e,0xffb96b],.105,1.72,clock);
    return clock;
  }else lightDots(group,anchors.filter((p,i)=>i%11===0&&p.length()>.27).concat(low.filter((p,i)=>i%4===0)),colors,.053);
}

// Reuse small batches for the rooms' turned ornaments, lights and wall trim.
export function dressRoom(root){
  const group=new T.Group();group.name='Noel | mantel and window';group.userData.nonBlocking=true;
  const boxes=[],balls=[],needles=[],lamps=[],bulbs=[];
  const pixelB=new URLSearchParams(location.search).get('style')==='b';
  const lampColors=[0xffcd72,0xffbb40,0xffce79,0xff4518,0xffc168,0xffda91,0x18ce85,0xffc459];
  function litBead(p,r,color){
    if(pixelB)bulbs.push([p,V(r,r,r),lampColors[lamps.length%lampColors.length]]);
    else ball(p,r,color);
    lamps.push(p);
  }
  const felt=paint(0x9d1124,.9),wool=paint(0xffe2b1,.98);
  const box=(x,y,z,w,h,d,color)=>boxes.push([V(x,y,z),V(w,h,d),color]);
  const ball=(p,r,color)=>balls.push([p,V(r,r,r),color]);
  const cord=(points,r,mat)=>{
    const wire=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(10,points.length*2),r,5),mat);
    group.add(wire);
  };
  function batch(data,geo,mat,name){
    const mesh=new T.InstancedMesh(geo,mat,data.length);
    data.forEach(([p,s,c,q],i)=>{
      mesh.setMatrixAt(i,new T.Matrix4().compose(p,q||new T.Quaternion(),s));
      mesh.setColorAt(i,new T.Color(c));
    });
    mesh.name=name;group.add(mesh);
    return mesh;
  }
  // Painted panelling, fine gold fillets and a dark green return at the hearth.
  for(const side of [-1,1]){
    const x=side===-1?-2.384:1.96;
    box(x,2.90,-.14,.018,5.8,4.54,side<0?0x384e38:pixelB?0x555b3c:0x425e46);
    for(let j=0;j<7;j++){
      const z=-2.33+j*.69;
      box(x-side*.013,1.62,z,.018,3.22,.035,0x26453c);
      box(x-side*.023,1.62,z+.019,.006,3.22,.005,0x97713c);
    }
    for(const y of [.13,1.02,3.23])box(x-side*.022,y,-.14,.044,.043,4.52,0x60432b);
  }
  const pine=paint(0x2b4128,.85),gold=paint(0xc18c43,.44,.53);
  let seed=241225;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  function swag(path,n,weight=1){
    const nodes=[];
    for(let i=0;i<=n;i++){
      const t=i/n,p=path(t);nodes.push(p);
      const axis=path(t+.001).sub(p).normalize();
      for(let j=0;j<17;j++){
        const d=V(rand()-.5,rand()-.58,rand()-.5).normalize().addScaledVector(axis,.92).normalize();
        const len=weight*(.058+.088*rand());
        needles.push([p.clone().addScaledVector(d,len*.37),V(.010*weight,len,.009*weight),[0x183925,0x33532a,0x496637,0x193c30][j%4],new T.Quaternion().setFromUnitVectors(V(0,1,0),d)]);
      }
      if(i%3===0){
        const bulb=p.clone().add(V(.035*(p.x<0?1:-1),-.047*weight,.041));
        litBead(bulb,.009,0xffd491);
      }
      if(i%8===0)ball(p.clone().add(V(0,-.074*weight,.052)),.029*weight,i%16?0xbb1920:0xe3a24a);
    }
    cord(nodes,.009,pine);
  }
  swag(t=>V(-2.2+3.91*t,3.5-.215*Math.abs(Math.sin(t*3*Math.PI)),-2.10),166);
  for(let side of [-1,1]){
    const x=side<0?-2.26:1.85;
    swag(t=>V(x,3.19-.347*Math.abs(Math.sin(t*2*Math.PI)),-2.12+t*3.58),130);
  }
  // Embellish the actual wreath, keeping its centre open.
  const wreathLights=new Set();
  for(let j=0;j<40;j++){
    const a=j*TAU/40,p=V(-2.235,1.885+.325*Math.sin(a),-.87+.325*Math.cos(a));
    if(pixelB){
      // The hoop centre includes the translation of the imported mantel.
      const r=.31+.018*Math.sin(5*a+.4);
      p.set(-2.234+.012*Math.cos(3*a),1.785+r*Math.sin(a),-.87+r*Math.cos(a));
    }
    if(j%2===0){
      lamps.push(p);
      if(pixelB)wreathLights.add(p);
    }
    if(j%4===1)ball(p,pixelB?.029:.025,j%8===1?0xc11621:0xf8bc40);
  }
  if(pixelB){
    // Leave the lower arc clear around the velvet bow.
    const ring=Array.from(wreathLights);
    const pins=[0,3,6,9,12,18].map(i=>ring[i]);
    const glow=lightDots(group,pins,[0xffcd86,0xffe3ad],.051,.65);
    glow.userData.lightChannel='leftWall';
    // Overlap small fans of fir around the existing hoop, behind the berries.
    for(let i=0;i<48;i++){
      const a=i*TAU/48,r=.305+.014*Math.sin(a*7);
      const base=V(-2.285,1.785+r*Math.sin(a),-.87+r*Math.cos(a));
      for(let j=-5;j<=5;j++){
        const angle=a+j*.23+(rand()-.5)*.21;
        const dir=V(.28+.36*rand(),Math.cos(angle),-Math.sin(angle)).normalize();
        const len=.084+.063*rand();
        const tint=[0x245b38,0x32744b,0x508252,0x215538][(i+j+5)%4];
        needles.push([base.clone().addScaledVector(dir,len*.43),V(.015,len,.011),tint,
          new T.Quaternion().setFromUnitVectors(V(0,1,0),dir)]);
      }
    }
  }
  // Velvet stockings in front of the stone lintel, cuffs and embroidered stars.
  for(let j=0;j<3;j++){
    const hanger=new T.Group();
    hanger.position.set(-1.964,1.015,-.455-j*.37);
    hanger.rotation.y=Math.PI/2;hanger.rotateZ(j===1?.07:-.075);
    const outline=new T.Shape();
    outline.moveTo(-.082,0);outline.lineTo(.08,0);outline.lineTo(.08,-.255);
    outline.bezierCurveTo(.08,-.345,-.04,-.346,-.116,-.355);
    outline.bezierCurveTo(-.238,-.369,-.23,-.245,-.133,-.239);
    outline.lineTo(-.082,-.223);outline.closePath();
    const sock=new T.Mesh(new T.ExtrudeGeometry(outline,{depth:.021,bevelSegments:4,bevelThickness:.019,bevelSize:.009,curveSegments:12}),j===1?paint(0x204c38,.88):felt);
    const cuff=new T.Mesh(new T.CapsuleGeometry(.039,.129,6,16),wool);
    cuff.rotation.z=Math.PI/2;cuff.position.set(0,-.027,.015);hanger.add(sock,cuff);
    for(let k=0;k<4;k++){
      const stitch=new T.Mesh(new T.CylinderGeometry(.003,.003,k%2?.07:.097,6),wool);
      stitch.position.set(0,-.137,.042);stitch.rotation.z=k*Math.PI/4;hanger.add(stitch);
    }
    for(const at of [-.075,-.183]){
      const trim=new T.Mesh(new T.BoxGeometry(.165,.009,.002),wool);
      trim.position.set(0,at,.041);hanger.add(trim);
    }
    group.add(hanger);
  }
  // Balance the garland with warm pin lights between the hanging ornaments.
  for(let i=0;i<24;i++){
    const t=i/23;
    lamps.push(V(-2.13+t*3.8,3.43-.215*Math.abs(Math.sin(t*3*Math.PI)),-2.037));
  }
  // Paper stars hang from the raised window head in different sizes.
  const paper=new T.MeshStandardMaterial({color:0xffc461,emissive:0xff731a,emissiveIntensity:.72,roughness:.78,side:T.DoubleSide});
  for(const [x,y,r] of [[-.21,2.87,.136],[.23,3.06,.092],[.90,2.74,.171],[1.30,3.02,.078]]){
    cord([V(x,3.54,-2.055),V(x,y+r*.28,-2.055)],.0017,gold);
    const geo=new T.BufferGeometry(),arr=[];
    for(let i=0;i<16;i++){
      const point=k=>{const a=k*TAU/16,b=k%2?.40:1;return [b*r*Math.sin(a),b*r*Math.cos(a),(k%2?.05:.21)*r];};
      arr.push(0,0,r*.47,...point(i),...point(i+1));
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(arr,3));geo.computeVertexNormals();
    const star=new T.Mesh(geo,paper);star.name='Noel | paper star';star.position.set(x,y,-2.055);group.add(star);
    lamps.push(star.position.clone().add(V(0,0,r*.48)));
  }
  // Tiny warm lights with occasional ruby and green accents at the jambs.
  for(const x of [-2.14,1.64])for(let j=0;j<28;j++){
    const p=V(x+Math.sin(j*.7)*.021,.64+j*.099,-2.12);litBead(p,.011,0xffc67d);
  }
  batch(boxes,new T.BoxGeometry(),paint(0xffffff,.61),'Noel | wall panels');
  batch(balls,new T.SphereGeometry(1,12,8),paint(0xffffff,.29,.36),'Noel | glass beads');
  batch(needles,new T.ConeGeometry(1,1,4),paint(0xffffff,.77),'Noel | spruce garlands');
  if(pixelB){
    // Side swags and the wreath sit outside the two vertical window strings.
    const zone=p=>p.x< -2.21?'leftWall':p.x>1.79?'rightWall':'windowLights';
    const geo=new T.SphereGeometry(1,10,6),mat=new T.MeshBasicMaterial({color:new T.Color(5,3.2,2.85)});
    const colors=new Map(lamps.map((p,i)=>[p,lampColors[i%lampColors.length]]));
    for(const id of ['leftWall','windowLights','rightWall']){
      const points=lamps.filter(p=>!wreathLights.has(p)&&zone(p)===id);
      const cores=batch(bulbs.filter(([p])=>zone(p)===id),geo,mat,'Noel | warm bulb cores');
      const glow=lightDots(group,points,points.map(p=>colors.get(p)),.084,.92);
      cores.userData.lightChannel=glow.userData.lightChannel=id;
    }
  }else lightDots(group,lamps,lampColors,.087,1);
  root.add(group);
}
