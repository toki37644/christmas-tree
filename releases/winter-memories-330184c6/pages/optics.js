import {lift} from './noel.js';
import * as T from 'three';

// Project the nearest surfaces above each receiver once. Height controls how
// strongly objects occlude the soft light, mip levels approximate its spread.
export function contactMaps(renderer,scene) {
  const depth=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`void main(){
      vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
    fragmentShader:`void main(){float h=gl_FragCoord.z;
      gl_FragColor=vec4(exp(-h*40.),exp(-h*7.),exp(-h*2.4),1.);}`
  });
  const hidden=[];
  scene.traverse(o=>{if(o.visible&&(o.isPoints||o.isSprite||o.material?.transparent||o.userData.nonBlocking)){
    hidden.push(o);o.visible=false;
  }});
  const bg=scene.background;
  scene.background=new T.Color(0);
  scene.overrideMaterial=depth;
  function project(x,y,z,size,range){
    const camera=new T.OrthographicCamera(-size/2,size/2,size/2,-size/2,.001,range);
    camera.position.set(x,y,z);camera.up.set(0,0,1);camera.lookAt(x,y+1,z);
    const rt=new T.WebGLRenderTarget(1024,1024,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);
    return rt.texture;
  }
  const maps={ground:project(0,.022,0,5.4,1.6),table:project(.33,.766,-2,1.8,.6)};
  scene.background=bg;scene.overrideMaterial=null;
  hidden.forEach(o=>o.visible=true);depth.dispose();
  return maps;
}

// An indoor reflection probe behind the glazing. Approximate the room at
// two separate depths so the reflection follows movement along the desk.
export async function windowReflection(renderer,scene,aperture){
  const z=-aperture.glassY;
  const camera=new T.PerspectiveCamera(61,1.68,3.16,9);
  camera.position.set(-.24,1.65,z-2.93);camera.lookAt(-.24,1.65,0);
  const rt=new T.WebGLRenderTarget(1024,610,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  renderer.setRenderTarget(rt);
  await renderer.compileAsync(scene,camera);
  renderer.render(scene,camera);renderer.setRenderTarget(null);
  const pane=new T.Mesh(new T.PlaneGeometry(4.01,2.4+lift),new T.ShaderMaterial({
    transparent:true,depthWrite:false,premultipliedAlpha:true,
    uniforms:{visibility:{value:1},roomMap:{value:rt.texture},probe:{value:new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)}},
    vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec3 w;uniform sampler2D roomMap;uniform mat4 probe;uniform float visibility;
      float fleck(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float haze(vec2 p){
        vec2 i=floor(p),t=fract(p);
        t=t*t*(3.-2.*t);
        return mix(mix(fleck(i),fleck(i+vec2(1,0)),t.x),
                   mix(fleck(i+vec2(0,1)),fleck(i+1.),t.x),t.y);
      }
      vec3 reflected(vec3 d,float distance){
        vec4 p=probe*vec4(w+d*distance,1.);
        vec2 uv=p.xy/p.w*.5+.5;
        float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
        vec3 detail=textureLod(roomMap,uv,2.3).rgb;
        vec3 wash=textureLod(roomMap,uv,4.35).rgb;
        float evergreen=(1.-smoothstep(-.82,.18,w.x))*smoothstep(.53,.95,w.y);
        return (detail+wash*vec3(1.34,.86,.36)*evergreen)*smoothstep(0.,.09,edge);
      }
      void main(){
        vec3 ray=normalize(w-cameraPosition);
        vec3 d=reflect(ray,vec3(0.,0.,1.))/max(.12,-ray.z);
        // Mirror the clusters on the back of the tree across the pane.
        vec3 h=w+d*1.24;
        float radius=max(.19,.95-.31*h.y);
        float cone=exp(-pow(abs(h.x+1.18)/radius,2.))*smoothstep(.1,.7,h.y)*(1.-smoothstep(2.22,2.92,h.y));
        float glow=cone*(.73+.27*cos(h.y*11.+h.x*2.));
        vec3 r=mix(reflected(d,1.34),reflected(d,.68),.22);
        // A soft reflection at the tree's depth, and dimmer, more distant
        // room details. The angle drives the reflection, never a timer.
        float grazing=1.-clamp(-ray.z,0.,1.);
        vec3 distant=reflected(d,2.75);
        vec3 reflection=mix(r,distant,.28);
        float fresnel=.028+.07*grazing*grazing;
        // Distances in metres on each of the six by four panes.
        vec2 cell=vec2(4.01/6.,3.05/4.);
        vec2 q=mod(w.xy-vec2(-2.245,.5),cell);
        vec2 margin=min(q,cell-q);
        float edge=min(margin.x,margin.y);
        float fine=1.-smoothstep(.002,.009,length(fwidth(w.xy)));
        float grain=fleck(floor(w.xy*465.));
        float mist=.55*haze(w.xy*31.)+.32*haze(w.xy*94.)+.13*mix(.5,grain,fine);
        float border=1.-smoothstep(.008,.029+.047*mist,edge);
        float base=1.-smoothstep(.01,.048+.074*mist,q.y);
        float seal=1.-smoothstep(.004,.023,edge);
        float frost=(.078*border+.056*base)*(.28+mist)+
                    .09*fine*border*smoothstep(.83,.99,grain);
        float film=.073+.038*mist+.04*grazing;
        vec3 tint=reflection*vec3(1.,.88,.75)+glow*vec3(.23,.10,.035);
        // The desk lamp is close enough to appear at a different depth.
        vec3 lampDelta=vec3(.65,.94,-1.90)-w;
        vec2 offset=lampDelta.xy-d.xy*lampDelta.z;
        tint+=vec3(1.,.61,.29)*(.56*exp(-dot(offset,offset)*35.)+.09*exp(-dot(offset,offset)*4.5));
        // Premultiplied film attenuates the view, reflected light adds to it.
        vec3 glass=vec3(.083,.225,.27)*film+vec3(.35,.55,.62)*frost;
        gl_FragColor=vec4(glass+tint*fresnel*visibility,film+frost+.24*seal);
      }`
  }));
  pane.position.set(-.24,1.70+lift/2,z+.007);pane.renderOrder=2;scene.add(pane);
  return pane.material.uniforms.visibility;
}

// Painted rails retain the imported window grid.
export function finishWindow(root) {
  const clean=new URLSearchParams(location.search).get('style')==='b';
  // Solid wood always writes indoor depth. Only the bevel and reflected
  // light vary with distance, never the coverage of a mullion.
  const detail={value:0};
  const sash=new T.MeshStandardMaterial({color:0x203942,roughness:.59});
  sash.onBeforeCompile=shader=>{
    shader.uniforms.joineryDetail=detail;
    shader.vertexShader='attribute vec2 rail; varying vec2 railPos; varying vec3 railWorld;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nrailPos=rail; railWorld=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='uniform float joineryDetail; varying vec2 railPos; varying vec3 railWorld;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Filter the bevel over its projected width to keep thin rails intact.
      float span=clamp(fwidth(railPos.x),.03,1.);
      float bevel=smoothstep(.55-span,.92+span,railPos.x);
      float front=smoothstep(.58,.99,railPos.y);
      float glancing=1.-abs(dot(normal,normalize(vViewPosition)));
      vec2 desk=railWorld.xy-vec2(.65,.94);
      vec2 fir=railWorld.xy-vec2(-1.18,1.56);
      float bounce=.66*exp(-dot(desk,desk)*2.3)+.34*exp(-dot(fir,fir)*.73);
      float side=smoothstep(.6-span,.95+span,-railPos.x);
      float brush=sin(railPos.x*42.+sin(railWorld.y*18.+railWorld.x*13.));
      vec3 paint=vec3(.005,.013,.019)+vec3(.006,.010,.012)*front;
      paint*=1.+.075*brush*(1.-smoothstep(.035,.13,span));
      outgoingLight=paint+min(outgoingLight,vec3(.09))*.12;
      outgoingLight+=vec3(.023,.011,.004)*bounce;
      outgoingLight+=front*(bevel*vec3(.051,.089,.101)+side*vec3(.016,.026,.03))
                     *(.18+joineryDetail*(.61+.34*glancing));
      outgoingLight*=1.-.46*(1.-front);
      #include <opaque_fragment>`);
  };
  const group=new T.Group();group.name='Window detailing';group.userData.nonBlocking=true;
  const casing=new T.MeshStandardMaterial({color:0x27424c,roughness:.63});
  root.updateMatrixWorld(true);
  root.traverse(m=>{
    const name=m.userData.name||m.name;
    if(/lower.scallop/i.test(name))m.visible=false;
    if(!m.isMesh)return;
    if(/Window\.Frost|settled lower lips|clear panes under real frost/.test(name)){
      m.visible=false;m.userData.nonBlocking=true;return;
    }
    if(/Outer jamb|Window\.Jamb/.test(name)){m.material=casing;return;}
    if(!/Inset mullion|Main stile|Inset transom/.test(name))return;
    // Preserve the baked centre lines and profile both faces of each rail.
    const g=m.geometry=m.geometry.clone();
    g.computeBoundingBox();
    const center=g.boundingBox.getCenter(new T.Vector3()),span=g.boundingBox.getSize(new T.Vector3());
    const horizontal=/transom/.test(name),main=/Main stile/.test(name);
    g.translate(-center.x,-center.y,-center.z);
    const pos=g.attributes.position,profile=new Float32Array(pos.count*2);
    for(let i=0;i<pos.count;i++){
      profile[i*2]=2*(horizontal?pos.getY(i)/span.y:-pos.getX(i)/span.x);
      profile[i*2+1]=2*pos.getZ(i)/span.z;
    }
    g.setAttribute('rail',new T.BufferAttribute(profile,2));
    g.scale(horizontal?1:(main?.028:.022)/span.x,horizontal?.021/span.y:1,(main?.036:.029)/span.z);
    g.translate(center.x,center.y,center.z);
    m.material=sash;
  });
  function batch(geo,mat,transforms){
    if(!transforms.length)return;
    const mesh=new T.InstancedMesh(geo,mat,transforms.length);
    transforms.forEach((v,i)=>mesh.setMatrixAt(i,v));group.add(mesh);
    return mesh;
  }

  const bulbs=[],sockets=[],points=[];
  for(let i=0;i<=120;i++){
    const t=i/120;
    const p=new T.Vector3(-2.12+t*3.76,2.934+lift-.139*Math.sin(t*Math.PI)-.064*Math.abs(Math.sin(4*Math.PI*t)),-2.154+.019*Math.cos(t*28));
    points.push(p);
    if(i%3===0){
      sockets.push(new T.Matrix4().makeTranslation(p.x,p.y-.008,p.z));
      bulbs.push(new T.Matrix4().makeTranslation(p.x,p.y-.023,p.z));
    }
  }
  const wire=new T.MeshStandardMaterial({color:0x283321,roughness:.65});
  group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),120,.0024,5),wire));
  batch(new T.CylinderGeometry(.006,.007,.016,8),wire,sockets);
  const windowBulbs=batch(new T.SphereGeometry(.0105,10,8),new T.MeshBasicMaterial({color:new T.Color(5.6,2.55,.65).multiplyScalar(clean?.94:1)}),bulbs);
  const g=new T.BufferGeometry().setFromPoints(bulbs.map(m=>new T.Vector3().setFromMatrixPosition(m)));
  const halo=new T.Points(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{height:{value:800}},
    vertexShader:`uniform float height;void main(){
      vec4 q=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*q;gl_Position.z-=.00018;
      gl_PointSize=clamp(.115*height*projectionMatrix[1][1]/max(.3,-q.z),3.,96.);
    }`,
    fragmentShader:`void main(){float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.45,.10,${clean?'.5':'.54'}*exp(-10.*d)*(1.-smoothstep(.38,.5,d)));}`
  }));
  const dims=new T.Vector2();
  halo.onBeforeRender=r=>{halo.material.uniforms.height.value=r.getDrawingBufferSize(dims).y;};
  windowBulbs.userData.lightChannel=halo.userData.lightChannel='windowLights';
  group.add(halo);
  root.add(group);

  return (camera,glassZ,reflection)=>{
    // Relative pane size follows both lens zoom and movement toward the desk.
    const portrait=T.MathUtils.smoothstep(1.42-camera.aspect,0,.96);
    const base=T.MathUtils.lerp(65.4,86,portrait);
    const scale=4.25*Math.tan(T.MathUtils.degToRad(base*.5))/
      (Math.max(.1,camera.position.z-glassZ)*Math.tan(T.MathUtils.degToRad(camera.fov*.5)));
    detail.value=T.MathUtils.smoothstep(scale,1.02,2.75);
    reflection.value=.55+.45*detail.value;
  };
}
