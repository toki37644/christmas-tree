import {createAlbum} from './tv-album.js';
import * as T from 'three';

const clamp=(x)=>Math.max(0,Math.min(1,x));
const smooth=(x)=>{x=clamp(x);return x*x*(3-2*x);};
const vec=(x,y,z)=>new T.Vector3(x,y,z);
function material(color,roughness=.55,metalness=.12){return new T.MeshStandardMaterial({color,roughness,metalness});}
function block(parent,w,h,d,x,y,z,mat,r=0){
  let g;
  if(r){const X=w/2-r,Y=h/2-r,q=new T.Shape();
    q.moveTo(-X,-Y-r);q.lineTo(X,-Y-r);q.quadraticCurveTo(X+r,-Y-r,X+r,-Y);
    q.lineTo(X+r,Y);q.quadraticCurveTo(X+r,Y+r,X,Y+r);q.lineTo(-X,Y+r);
    q.quadraticCurveTo(-X-r,Y+r,-X-r,Y);q.lineTo(-X-r,-Y);q.quadraticCurveTo(-X-r,-Y-r,-X,-Y-r);
    g=new T.ExtrudeGeometry(q,{depth:d,bevelEnabled:false,curveSegments:5});g.translate(0,0,-d/2);
  }else g=new T.BoxGeometry(w,h,d);
  const m=new T.Mesh(g,mat);m.position.set(x,y,z);parent.add(m);return m;
}
function wheel(parent,x,y,z,r,mat,segments=24){
  const m=new T.Mesh(new T.CylinderGeometry(r,r,.0018,segments),mat);
  m.rotation.x=Math.PI/2;m.position.set(x,y,z);parent.add(m);return m;
}
function canvasTexture(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
  paint?.(ctx,c);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return {c,ctx,map};
}
function label(parent,w,h,x,y,z,text,bright=false){
  const {map}=canvasTexture(384,62,(g)=>{g.font='600 30px sans-serif';g.textBaseline='middle';
    g.fillStyle=bright?'#f3dfb4':'#b5a996';g.fillText(text,8,33);});
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  m.position.set(x,y,z);parent.add(m);
}
function pine(g,x,y,w,h,c){
  g.fillStyle=c;
  for(let i=0;i<5;i++){g.beginPath();g.moveTo(x,y-h+i*h*.16);g.lineTo(x-w*(.48+i*.13),y-h*.54+i*h*.135);g.quadraticCurveTo(x,y-h*.44+i*h*.14,x+w*(.48+i*.13),y-h*.54+i*h*.135);g.closePath();g.fill();}
}
function sample(g,w,h,i){
  const names=['Snowfall','Tree lights','Warm window'];
  const series=[['#13283f','#4b7182','#d7d8cf'],['#241929','#4f302a','#927049'],['#162f4b','#566c84','#d9d4bf']];
  const [a,b,c]=series[i], random=(n)=>.5+.5*Math.sin(n*72.022+i*9); 
  const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,a);sky.addColorStop(.63,b);sky.addColorStop(1,c);
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  if(i!==1){
    g.fillStyle=i===0?'#bdcad0':'#c4bfab';g.beginPath();g.moveTo(0,h*.77);g.bezierCurveTo(w*.25,h*.59,w*.75,h*.92,w,h*.69);g.lineTo(w,h);g.lineTo(0,h);g.fill();
    for(let n=0;n<12;n++)pine(g,n*w*.087,h*(.80+random(n)*.08),w*(.043+random(n)*.04),h*(.20+random(n)*.29),n%2?'#1d3440':'#29414c');
    g.fillStyle='#49322b';g.fillRect(w*.40,h*.46,w*.32,h*.30);g.fillStyle='#27252f';g.beginPath();g.moveTo(w*.365,h*.49);g.lineTo(w*.56,h*.306);g.lineTo(w*.76,h*.48);g.closePath();g.fill();
    g.fillStyle='#ddd6c8';g.beginPath();g.moveTo(w*.364,h*.478);g.lineTo(w*.558,h*.296);g.lineTo(w*.759,h*.466);g.lineTo(w*.733,h*.484);g.lineTo(w*.555,h*.336);g.lineTo(w*.389,h*.494);g.fill();
    for(const x of [w*.435,w*.60]){g.fillStyle='#886240';g.fillRect(x-3,h*.515,w*.081+6,h*.12+6);g.fillStyle='#fac787';g.fillRect(x,h*.522,w*.081,h*.12);g.fillStyle='#81522d';g.fillRect(x+w*.038,h*.521,3,h*.124);g.fillRect(x,h*.579,w*.081,3);}
  }else{
    pine(g,w*.50,h*.90,w*.27,h*.76,'#1e382d');
    for(let n=0;n<60;n++){const y=h*(.24+random(n)*.59),x=w*.50+(random(n+39)-.5)*w*.59*((y-h*.18)/(h*.72));
      g.fillStyle=['#ffd880','#ec9974','#f8e5b2'][n%3];g.shadowColor=g.fillStyle;g.shadowBlur=10;g.beginPath();g.arc(x,y,.7+random(n+2)*3,0,Math.PI*2);g.fill();}
    g.shadowBlur=0;g.fillStyle='#fff3b3';g.beginPath();for(let k=0;k<10;k++){const t=k*Math.PI/5-Math.PI/2,r=k%2?6:18;const x=w*.5+Math.cos(t)*r,y=h*.14+Math.sin(t)*r;k?g.lineTo(x,y):g.moveTo(x,y);}g.fill();
  }
  if(i!==1)for(let n=0;n<126;n++){g.fillStyle='rgba(240,237,218,'+(.15+random(n)*.65)+')';g.beginPath();g.arc(random(n+3)*w,random(n+1)*h,.6+random(n+4)*2,0,Math.PI*2);g.fill();}
  g.fillStyle='rgba(250,232,197,.55)';g.font='13px monospace';g.fillText(names[i].toUpperCase(),26,h-25);
}
function fitted(g,im,w,h){
  const r=Math.min(w/im.width,h/im.height),x=(w-im.width*r)/2,y=(h-im.height*r)/2;
  g.fillStyle='#100d12';g.fillRect(0,0,w,h);g.drawImage(im,x,y,im.width*r,im.height*r);
}
function viewRay(canvas,camera,ray,x,y){
  const r=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1),camera);
}
export function createTapeTV({root,scene,camera,canvas,frame,reducedMotion=()=>false}){
  let tv=null;root.traverse(o=>{if(o.isMesh&&(o.userData.name==='CRT.Asset.Wooden'||o.name==='CRTAssetWooden'||o.name==='CRT.Asset.Wooden'))tv=o;});if(!tv)return null;
  const body=material(0x25231f,.43,.42), trim=material(0x51483e,.38,.61), shadow=material(0x0c0a09,.72,.02), keys=material(0x9f9180,.46,.36), shell=material(0x292124,.57,.24), paper=material(0xbca478,.89,.02);
  const deck=new T.Group();deck.name='VHS | deck above CRT';tv.add(deck);deck.position.set(-.037,.480,.002);
  block(deck,.390,.059,.267,0,0,-.009,body,.008);
  block(deck,.385,.015,.263,0,.026,-.009,trim,.006);
  const face=block(deck,.387,.056,.008,0,.001,.128,body,.006);
  block(deck,.225,.022,.002,-.049,.008,.133,trim,.004);
  const flap=block(deck,.210,.015,.003,-.049,.008,.134,shadow,.003);
  block(deck,.079,.016,.002,.132,.008,.133,shadow,.003);
  const {map:statusMap,ctx:ledCtx,c:ledCanvas}=canvasTexture(180,42);
  const led=new T.Mesh(new T.PlaneGeometry(.063,.0118),new T.MeshBasicMaterial({map:statusMap,toneMapped:false}));
  led.position.set(.131,.009,.1345);deck.add(led);
  for(let i=0;i<5;i++)block(deck,.009,.006,.004,.100+i*.014,-.009,.134,keys,.002);
  block(deck,.019,.011,.004,-.154,-.011,.134,keys,.002);
  label(deck,.110,.012,-.100,-.012,.136,'VHS   /   MEMORY');
  for(let i=0;i<8;i++)block(deck,.0023,.001,.083,.070+i*.008,.034,-.038,shadow);
  const tape=new T.Group();tape.name='VHS | year cassette';tv.add(tape);
  const grip=block(tape,.182,.014,.098,0,0,0,shell,.006);
  block(tape,.177,.010,.022,0,.0005,.041,shadow,.003);
  block(tape,.101,.0013,.045,0,.008,-.007,paper,.003);
  const glass=material(0x57463d,.32,.31);
  for(const x of [-.049,.049]){
    const m=wheel(tape,x,.008,.001,.018,glass);m.rotateX(-Math.PI/2);
    const c=wheel(tape,x,.0097,.001,.010,keys);c.rotateX(-Math.PI/2);
    const hub=wheel(tape,x,.011,.001,.0035,shadow);hub.rotateX(-Math.PI/2);
  }
  block(tape,.069,.005,.001,0,.002,.0523,paper,.0015);
  const sticker=new T.Group();sticker.rotation.x=-Math.PI/2;sticker.position.y=.009;sticker.position.z=-.006;tape.add(sticker);
  label(sticker,.095,.018,0,0,0,'WINTER   /   01',true);
  const resting=vec(.111,.521,.106), near=vec(-.086,.488,.212), loaded=vec(-.086,.488,.077);
  // Match the tangents and speed where the free arc meets the straight feed.
  const arcTime=.82,feedTime=.45,join=arcTime/(arcTime+feedTime);
  const approach=new T.CubicBezierCurve3(resting,vec(.111,.655,.126),vec(near.x,near.y,.29),near);
  const feed=new T.CubicBezierCurve3(near,vec(near.x,near.y,near.z-(.29-near.z)*feedTime/arcTime),loaded,loaded);
  function poseTape(t){
    const u=clamp(t/join);
    if(t<join)approach.getPoint(u*u*(2-u),tape.position);
    else feed.getPoint((t-join)/(1-join),tape.position);
    tape.rotation.y=-.19*(1-smooth(u));
  }
  poseTape(0);
  // Keep two frames resident. Crossfade in linear light without uploading a canvas every frame.
  const slots=[canvasTexture(1280,1024),canvasTexture(1280,1024)];
  const uniforms={first:{value:null},second:{value:null},fade:{value:0}};
  // Map the original UVs onto a shallow, convex face. Perspective supplies
  // part of the bow at close range, so only taper the perimeter slightly.
  const halfW=.179,halfH=.143,crown=.017;
  function tubeSurface(pad=0){
    const geo=new T.PlaneGeometry(2*(halfW+pad),2*(halfH+pad),64,48);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      const u2=(x/halfW)**2,v2=(y/halfH)**2;
      pos.setXYZ(i,x*(1-.014*v2),y*(1-.016*u2),
        Math.max(0,crown-.0095*u2-.0065*v2));
    }
    geo.computeVertexNormals();
    return geo;
  }
  const screenMat=new T.ShaderMaterial({
    uniforms,toneMapped:false,blending:T.NoBlending,
    vertexShader:`
      varying vec2 st;
      varying vec3 toEye,glassNormal;
      void main(){
        st=uv;
        vec4 eyePos=modelViewMatrix*vec4(position,1.);
        toEye=(-eyePos.xyz)*mat3(modelViewMatrix);
        glassNormal=normal;
        gl_Position=projectionMatrix*eyePos;
      }`,
    fragmentShader:`
      uniform sampler2D first,second;
      uniform float fade;
      varying vec2 st;
      varying vec3 toEye,glassNormal;
      vec3 photo(float bias){
        return mix(texture2D(first,st,bias).rgb,texture2D(second,st,bias).rgb,fade);
      }
      void main(){
        vec2 p=st*2.-1.;
        vec2 q=abs(p)*vec2(1.25,1.)-vec2(1.08,.83);
        float edge=length(max(q,0.))+min(max(q.x,q.y),0.)-.17;

        vec3 col=photo(-.28);
        vec3 glow=photo(2.4);
        col+=.085*glow*glow*(1.-col);
        // Fade the phosphor pattern before the projected spacing aliases.
        vec2 lattice=st*vec2(174.,124.);
        vec2 detail=1.-smoothstep(vec2(.26),vec2(.49),fwidth(lattice));
        col*=1.+.075*detail.y*cos(lattice.y*6.283185);
        col*=1.+.034*detail.x*cos(lattice.x*6.283185+vec3(0.,2.094,4.189));
        col*=1.-.095*dot(p,p)-.24*smoothstep(-.12,0.,edge);
        vec3 reflected=reflect(-normalize(toEye),normalize(glassNormal));
        vec2 glint=(reflected.xy-vec2(-.31,.35))*vec2(3.4,12.);
        float sheen=.022*exp(-dot(glint,glint));
        float lip=.009*exp(-abs(edge+.034)*72.)*smoothstep(.2,1.,p.y);
        col+=vec3(.72,.86,1.)*(.002+sheen+lip);
        if(edge>0.)discard;
        // Negative alpha tags the CRT in the linear half-float room buffer.
        gl_FragColor=vec4(col,-2.);
        #include <colorspace_fragment>
      }`
  });
  const glassScreen=new T.Mesh(tubeSurface(),screenMat);
  glassScreen.position.set(-.066,.271,.191);glassScreen.name='CRT | VHS slideshow in glass';tv.add(glassScreen);glassScreen.visible=false;
  // Soft spill on the bezel, without changing room exposure or lighting.
  const spill=new T.Mesh(tubeSurface(.052),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      void main(){
        vec2 d=abs(st-.5)*vec2(.462,.39)-vec2(.1547,.1187);
        float rim=length(max(d,0.))+min(max(d.x,d.y),0.)-.0243;
        float strength=smoothstep(-.012,.002,rim)*exp(-max(0.,rim)*90.);
        gl_FragColor=vec4(.032,.026,.021,strength);
        #include <colorspace_fragment>
      }`
  }));
  spill.position.z=.0005;glassScreen.add(spill);
  const ray=new T.Raycaster();
  const period=4.5;
  let photos=[],phase='idle',anim=null,clock=0,index=0,timeOrigin=0,autoplay=false;
  function leds(str){
    ledCtx.fillStyle='#191611';ledCtx.fillRect(0,0,ledCanvas.width,ledCanvas.height);
    ledCtx.fillStyle=str==='PLAY'?'#f2b669':'#ab7345';ledCtx.font='bold 28px monospace';ledCtx.textBaseline='middle';ledCtx.fillText(str,8,22);statusMap.needsUpdate=true;
  }
  leds('00:00');
  // Only the current and following frame need decoded pixels, even for long albums.
  function slide(n){
    const slot=slots.find(s=>s.slide===n);
    if(slot)return slot.ready?slot.map:null;
    const target=slots.find(s=>s.slide!==index);
    const {ctx,c,map}=target;
    target.slide=n;target.ready=false;
    ctx.imageSmoothingQuality='high';
    if(photos.length){
      const photo=photos[n];
      createImageBitmap(photo.blob).then(image=>{
        try{
          if(target.slide!==n||photos[n]!==photo)return;
          fitted(ctx,image,c.width,c.height);
          target.ready=true;map.needsUpdate=true;
          if(n===index){
            uniforms.first.value=map;
            glassScreen.visible=phase==='playing';
            if(reducedMotion())frame?.();
          }else uniforms.second.value=map;
        }finally{image.close();}
      }).catch(()=>{if(photos[n]===photo)window.v1UI?.notice('照片无法读取，可在电视相册中替换。');});
      return null;
    }
    ctx.save();ctx.scale(c.width/512,c.height/384);
    sample(ctx,512,384,n);ctx.restore();
    target.ready=true;map.needsUpdate=true;
    return map;
  }
  function draw(n){
    index=n;
    const first=slide(n);
    uniforms.first.value=first;
    uniforms.second.value=slide((n+1)%(photos.length||3));
    uniforms.fade.value=0;
    glassScreen.visible=!!first;
  }
  const changed=()=>canvas.dispatchEvent(new CustomEvent('tape-tv-change',{bubbles:true,detail:{phase,photos:photos.length}}));
  function activate(role){
    if(role!=='tape-cassette'&&role!=='tape-deck')return false;
    if(anim)return true;
    const loading=role==='tape-cassette'&&phase==='idle';
    if(!loading&&!(role==='tape-deck'&&phase==='playing'))return true;
    phase=loading?'inserting':'ejecting';
    anim={start:clock,duration:reducedMotion()?.01:loading?arcTime+feedTime:.82};
    tape.visible=true;glassScreen.visible=false;
    leds(loading?'LOAD':'EJECT');changed();frame?.();
    return true;
  }
  function pick(x,y){
    if(anim)return null;
    viewRay(canvas,camera,ray,x,y);
    // Props are layered above the bezel; only tested in TV station by scene.
    const list=[face,flap,glassScreen]; if(tape.visible)list.push(grip);
    const hit=ray.intersectObjects(list,false)[0]?.object;
    return hit===glassScreen?'tv':hit===grip?'tape-cassette':hit?'tape-deck':null;
  }
  function update(seconds,current){
    clock=seconds;
    if(anim){
      const t=clamp((clock-anim.start)/anim.duration);
      const loading=phase==='inserting';
      poseTape(loading?t:1-t);
      if(t>=1){
        anim=null;
        if(loading){
          tape.visible=false;phase='playing';autoplay=false;timeOrigin=clock;draw(0);leds('PLAY');
        }else{phase='idle';leds('00:00');}
        changed();
      }
    }
    if(autoplay&&!anim&&phase==='idle')activate('tape-cassette');
    if(phase!=='playing')return;
    const elapsed=Math.max(0,clock-timeOrigin);
    const next=Math.floor(elapsed/period)%(photos.length||3);
    if(next!==index){
      draw(next);
      if(reducedMotion()&&current!=='tv')frame?.();
    }
    uniforms.fade.value=reducedMotion()||!uniforms.second.value?0:smooth(1-(period-elapsed%period)/.65);
  }
  const album=createAlbum(rows=>{
    if(rows.length===photos.length&&rows.every((r,i)=>r.id===photos[i].id))return;
    const current=photos[index]?.id;
    photos=rows;
    for(const slot of slots)slot.slide=null;
    autoplay=!!rows.length;
    if(!rows.length){
      index=0;
      if(phase==='playing')activate('tape-deck');
      else if(anim){
        anim=null;phase='idle';tape.visible=true;tape.position.copy(resting);
        tape.rotation.y=-.19;glassScreen.visible=false;leds('00:00');
      }
    }else if(phase==='playing'){
      const found=rows.findIndex(r=>r.id===current);
      const n=found<0?Math.min(index,rows.length-1):found;
      autoplay=false;timeOrigin=clock-n*period;draw(n);
    }else activate('tape-cassette');
    changed();
  });
  function panel(ui,p){
    if(!document.getElementById('vhs-panel-layout')){
      const style=document.createElement('style');style.id='vhs-panel-layout';
      style.textContent='@media(min-width:651px){#feature-panel:has([data-vhs-title]){width:clamp(156px,calc((100vw - 700px)/2),255px);padding:13px}#feature-panel:has([data-vhs-title]) h2{font-size:17px}#feature-panel:has([data-vhs-title]) button{font-size:13px;min-height:35px}}';
      document.head.append(style);
    }
    const h=document.createElement('h2');h.textContent='这一年的回忆';h.dataset.vhsTitle='';
    const d=document.createElement('p');d.setAttribute('role','status');
    const act=document.createElement('button');act.type='button';
    const b=document.createElement('button');b.type='button';b.textContent='管理电视相册';
    const status=()=>{
      act.disabled=!!anim;
      act.textContent=phase==='playing'?'退出录像带':phase==='inserting'?'正在放入…':phase==='ejecting'?'正在退带…':'播放录像带';
      d.textContent=phase==='idle'?'点录像带播放，或打开相册添加照片。':phase==='playing'?(photos.length||3)+' 张照片循环播放中。':'正在移动录像带…';
    };
    const observer=new MutationObserver(()=>{if(!p.contains(d)){canvas.removeEventListener('tape-tv-change',status);observer.disconnect();}});
    status();canvas.addEventListener('tape-tv-change',status);observer.observe(p,{childList:true});
    act.onclick=()=>activate(phase==='idle'?'tape-cassette':'tape-deck');
    b.onclick=()=>album.open(ui);
    p.append(h,d,act,b);
  }
  function targets(){
    const r=canvas.getBoundingClientRect();
    const project=(model,v)=>{
      const q=model.localToWorld(v).project(camera),x=r.left+(q.x+1)*.5*r.width,y=r.top+(1-q.y)*.5*r.height;
      return {pixel:[x,y],hit:pick(x,y)};
    };
    return {cassette:project(tape,vec(0,.009,.032)),deck:project(deck,vec(-.050,.011,.136)),screen:project(glassScreen,vec(0,0,crown))};
  }
  return {pick,activate,update,panel,openAlbum:album.open,targets,state:()=>({phase,slide:index,saved:photos.length,images:photos.length||3,screen:glassScreen.visible})};
}
