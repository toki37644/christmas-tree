import {woolShader,boardsShader} from './wool.js';
import {restoreTV} from './noel.js';
import * as T from 'three';

const warmth=[[2200,0xff9b54],[2700,0xffbb80],[3250,0xffcca3],[3650,0xffd6b4],[4350,0xffe4ca],[5500,0xe6eaff]];
function cct(k){
 if(!k)return new T.Color(0xffffff);
 const ix=warmth.findIndex(e=>e[0]>=k);
 if(ix<=0)return new T.Color(ix===0?warmth[0][1]:warmth.at(-1)[1]);
 const [a,ca]=warmth[ix-1],[b,cb]=warmth[ix];
 return new T.Color(ca).lerp(new T.Color(cb),(k-a)/(b-a));
}

export function lightRoom(scene,root,rig,phone,maps){
 const warmRoom=new URLSearchParams(location.search).get('style')==='b';
 const lights=[];
 const channels=new Map();
 function connect(id,light){
   if(!warmRoom)return;
   if(!channels.has(id))channels.set(id,[]);
   channels.get(id).push([light,light.intensity]);
 }
 // The rig reuses Blender's placement, direction with one consistent exposure.
 // Emitter irradiance is tuned in Three rather than treating Blender watts as candelas.
 const cfg={
  'Soft amber room key':[.31,6.2,1.03,true],
  'Quiet plaster bounce':[.125,3.3,1.18,false],
  'Clay studio | soft front':[.27,3.6,1.05,false],
  'Clay studio | side':[.21,2.65,.62,false],
  'Clay studio | key':[.36,2.65,.71,false],
  'V12 | soft window bounce left':[.45,4.2,1.26,false],
  'V12 | soft window bounce right':[.44,4.2,1.26,false],
  'Next | desk downward warm':[.145,1.45,.60,true],
  'Next | record narrow soft':[.16,2.1,.63,false],
  'Tree | ribbon and rug bounce':[.44,2.65,1.1,true],
  'Live hearth | moving reflected warmth':[.080,2.2,.9,false],
 };
 if(warmRoom){
   // Keep the ceiling as diffuse fill. Reuse the window spot for raking snow light.
   cfg['Soft amber room key']=[.12,6.2,1.25,false];
   cfg['Clay studio | soft front']=[.12,3.6,1.05,false];
   cfg['V12 | soft window bounce left']=[.84,5.6,1.05,true];
   cfg['V12 | soft window bounce right']=[.14,3.5,1.35,false];
   cfg['Tree | ribbon and rug bounce']=[.16,2.25,1.15,true];
   cfg['Next | desk downward warm']=[.32,1.45,.60,true];
 }
 for(const spec of rig){
   const [factor,reach,angle,shadow]=cfg[spec.name]??[.2,2.8,.8,false];
   const color=spec.temperature?cct(spec.temperature):new T.Color(...spec.color);
   const l=spec.kind==='POINT' ? new T.PointLight(color,spec.powers[0]*factor,reach,2) :
     new T.SpotLight(color,spec.powers[0]*factor,reach,spec.angle?spec.angle*.5:angle,spec.blend??.86,2);
   l.name=spec.name;l.position.fromArray(spec.position);
   if(spec.name==='Soft amber room key')l.position.y=Math.min(l.position.y,2.59);
   if(l.target){l.target.position.fromArray(spec.position).add(new T.Vector3(...spec.direction));scene.add(l.target);}
   if(spec.name==='Next | desk downward warm'){l.position.set(.649,1.14,-1.90);l.angle=1.24;l.penumbra=1;}
   if(spec.name.includes('window bounce'))l.color.setHex(0xabc9f7);
   if(spec.name.includes('record narrow')){l.angle=1.05;l.penumbra=1;}
   if(spec.name.startsWith('Tree |')){
     l.position.set(-.77,.82,-.83);l.target.position.set(-.29,.06,-.46);
     l.penumbra=.92;
   }
   if(shadow&&l.isSpotLight){
     l.castShadow=true;l.shadow.mapSize.setScalar(phone?1024:2048);
     l.shadow.camera.near=spec.name.startsWith('Next')?.035:.20;
     l.shadow.camera.far=reach;l.shadow.bias=-.0018;l.shadow.normalBias=.010;l.shadow.radius=5.0;
     l.shadow.intensity=spec.name.startsWith('Tree')?.28:spec.name.startsWith('Next')?.52:.56;
     l.shadow.autoUpdate=false;l.shadow.needsUpdate=true;
   }
   if(warmRoom&&l.isSpotLight){
     l.penumbra=1;
     if(spec.name.endsWith('window bounce left')){
       l.position.set(.88,2.03,-2.24);
       l.target.position.set(-.44,.23,.28);
       l.color.setHex(0x9acbff);
       l.shadow.intensity=.88;l.shadow.bias=-.0003;l.shadow.normalBias=.004;
     }
   }
   scene.add(l);lights.push({l,powers:spec.powers,factor});
   connect(spec.name.startsWith('Tree |')?'treeLights':
     spec.name.includes('window bounce')?'window':spec.name.includes('desk downward')?'desk':
     spec.name.includes('record narrow')?'record':spec.name.startsWith('Live hearth')?'fire':'main',l);
 }
 const ambient=new T.HemisphereLight(warmRoom?0xffe1c0:0xffedd9,0xdeb290,.49);
 if(warmRoom){
   ambient.color.set(0xc8d6ed);ambient.intensity=.38;
   // Broad low emitter just outside the firebox, shadowed by the gifts and fir.
   const fire=new T.SpotLight(0xff933e,4.1,4.3,1.18,1,2);
   fire.position.set(-2.05,.36,-.79);fire.target.position.set(-.38,.17,.16);
   fire.castShadow=true;fire.shadow.mapSize.setScalar(phone?512:1024);
   fire.shadow.camera.near=.06;fire.shadow.camera.far=fire.distance;
   fire.shadow.bias=-.00022;fire.shadow.normalBias=.003;fire.shadow.radius=4;
   fire.shadow.autoUpdate=false;fire.shadow.needsUpdate=true;
   scene.add(fire,fire.target);
   connect('fire',fire);
   lights.push({l:fire,powers:[fire.intensity],factor:1});
   const desk=new T.PointLight(0xffb55e,.39,1.67,1.65);
   desk.position.set(.65,1.01,-1.9);scene.add(desk);
   connect('desk',desk);
 }
 scene.add(ambient);
 const windowFill=new T.PointLight(0x97baff,.65,3.9,2);
 windowFill.position.set(.13,2.36,-2.23);scene.add(windowFill);
 connect('main',ambient);connect('window',windowFill);
 // Clusters of bulbs, with a softer falloff than single bare point emitters.
 const clusters=[
   [-1.24,.39,-.48,1.19,2.15],[-.78,.54,-1.15,.78,1.96],
   [-1.33,1.04,-1.38,1.52,2.38],[-1.12,1.82,-1.24,1.21,2.12],
   [-1.23,2.40,-1.13,.38,1.41]
 ];
 if(warmRoom){
   // Warm light escaping the front and right boughs grazes the parcels and desk.
   clusters.push([-.46,.73,-.78,.96,2.85],[-1.08,1.35,-.55,.68,2.8]);
   clusters.push([1.48,1.74,-.36,.92,1.95,'rightWall']);
   // Soft room light across the wreath, independent of its tiny bulbs.
   const wreath=new T.SpotLight(0xffe2bd,1.48,2.15,.74,1,2);
   wreath.position.set(-1.35,2.21,-.36);
   wreath.target.position.set(-2.25,1.78,-.87);
   scene.add(wreath,wreath.target);connect('main',wreath);
   for(const [id,x,y,z,power] of [['left',-2.12,1.19,-.55,.23],['right',-2.12,1.25,-1.18,.23],['pine',-.23,.96,-2.05,.075]]){
     const candle=new T.PointLight(0xffab50,power,1.22,1.24);
     candle.position.set(x,y,z);scene.add(candle);connect(id,candle);
   }
 }
 for(const [x,y,z,power,reach,id='treeLights'] of clusters){
   const bulb=new T.PointLight(0xffab50,power,reach,1.24);
   if(warmRoom){bulb.intensity*=.72;bulb.distance*=id==='treeLights'?.82:.84;}
   connect(id,bulb);
   bulb.position.set(x,y,z);scene.add(bulb);
 }
 const affected=new Set();
 root.traverse(o=>{
   if(!o.isMesh)return;
   const name=o.userData.name??o.name;
   if(warmRoom&&/^Wreath \| (needles|bound evergreen|berry|tied velvet)/.test(name)){
     o.material=o.material.clone();
     if(/needles/.test(name))o.material.color.setHex(0x46854d);
     else if(/bound evergreen/.test(name))o.material.color.setHex(0x1b472c);
     else o.material.color.setHex(/berry/.test(name)?0xe42425:0xb51b22);
   }
   const mats=(Array.isArray(o.material)?o.material:[o.material]).filter(Boolean);
   const wall=/wall|ceiling|baseboard|floor|rug/i.test(name);
   const removable=/Window.OuterGlass|Window.Frost|sheer|glass|pleated table lamp|snow|needle-tier|micro|LED|star|light bulb|flame|bulb/i.test(name);
   o.receiveShadow=!removable||wall;
   if(/WindowWall.Band/.test(name)&&o.position.y>2.6){
     o.material=o.material.clone();o.material.color.set(0x384b39);
   }
   if(/Shallow uneven snow|Snow.Sill/.test(name)){
     for(const m of mats)if(m.emissive)m.emissive.setRGB(.055,.096,.165);
   }
   o.castShadow=!removable&&!wall&&!o.isInstancedMesh&&mats.some(m=>!m.transparent&&!m.isShaderMaterial);
   if(warmRoom&&/^(needle-tier-|stems$)|wreath|garland|sprig/i.test(name)){
     o.castShadow=true;o.receiveShadow=true;
   }
   for(const m of mats){
     if(/clear window sheet/.test(m.name)){m.roughness=1;m.metalness=0;m.opacity=.012;m.transparent=true;m.depthWrite=false;}
     if(m.name==='Television_01')restoreTV(m);
     if(/carved fire/.test(m.name)){
       m.emissiveIntensity=1.65;m.emissive.setRGB(1,.22,.016);m.roughness=.99;m.color.setRGB(.29,.04,.012);
     }
     if(/Holiday .*bulbs/.test(m.name)&&m.emissive){m.emissive.setRGB(2.6,1.2,.34);m.emissiveIntensity=1;}
     if(/satin-black painted joinery/i.test(m.name)){
       m.color.set(0x49352e);m.roughness=.39;m.metalness=.06;
     }
     const board=/Staggered walnut boards/i.test(m.name),rug=board||/warm oatmeal rug/i.test(m.name),wood=/Walnut oiled/i.test(m.name);
     const lamp=/Mint pleated table lamp/i.test(name)&&m.emissive;
     if(m.name==='03 Walnut oiled')m.roughness=.59;

     if(affected.has(m)||!m.isMeshStandardMaterial||!(rug||wood||lamp))continue;
     affected.add(m);
     m.onBeforeCompile=sh=>{
       sh.vertexShader='varying vec3 m35W;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nm35W=(modelMatrix*vec4(transformed,1.)).xyz;');
       sh.fragmentShader='varying vec3 m35W;\n'+sh.fragmentShader;
       if(rug||wood){
         sh.uniforms.contact={value:rug?maps.ground:maps.table};
         sh.fragmentShader='uniform sampler2D contact;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',` 
           vec2 cc=(m35W.xz-${rug?'vec2(0.)':'vec2(.33,-2.)'})/${rug?'5.4':'1.8'}+.5;
           float heightMask=1.-smoothstep(.002,.009,abs(m35W.y-${board?'0.':rug?'.018':'.765'}));
           float occ=textureLod(contact,cc,2.2).r*.55+textureLod(contact,cc,4.0).g*.50+textureLod(contact,cc,5.8).b*.48;
           outgoingLight*=exp(-1.55*heightMask*occ);
           ${warmRoom&&rug?`vec2 offsetTree=m35W.xz-vec2(-1.18,-1.18);
           float canopy=exp(-dot(offsetTree,offsetTree)*2.65);
           outgoingLight*=exp(-heightMask*(1.85*canopy+1.12*occ));`:''}
           #include <opaque_fragment>`);
       }
       if(lamp)sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
         totalEmissiveRadiance*=mix(.028,1.0,smoothstep(.936,1.013,m35W.y));`);
       if(wood)sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
         float curl=sin(m35W.x*3.5+m35W.z*1.6)+.34*sin(m35W.x*11.2+m35W.y*8.1);
         float line=m35W.z*111.+m35W.y*157.+12.*curl;
         float grain=fract(sin(dot(floor(m35W.xz*vec2(530.,3200.)),vec2(19.71,72.37)))*29179.);
         float fine=.34*sin(line+sin(line*.37))+.18*sin(line*2.49)+.4*cos(line*9.32+m35W.x*17.+3.*sin(line*.6));
         float ant=1.-smoothstep(.33,2.1,fwidth(line));
         diffuseColor.rgb*=1.+(.095*fine*ant+.036*sin(line*.219)+.11*(grain-.5)*ant);`);
       if(rug)sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',board?boardsShader:woolShader);
     };
     m.customProgramCacheKey=()=> 'm35-'+(board?'planks':rug?'wool':wood?'walnut':'lamp');

   }
 });
 let active='';
 return {channels,apply(id){
   if(id===active)return;active=id;
   // B uses a fixed rig. View changes must preserve manual light levels.
   if(!warmRoom)for(const {l,powers,factor} of lights)l.intensity=powers[0]*factor;
 },state:()=>({active,sources:lights.length,shadowLights:lights.filter(x=>x.l.castShadow).length})};
}

export function createDepthRender(renderer,phone){
 const pixelB=new URLSearchParams(location.search).get('style')==='b';
 const fallback=!renderer.extensions.has('EXT_color_buffer_float');
 const target=new T.WebGLRenderTarget(1,1,{type:fallback?T.UnsignedByteType:T.HalfFloatType,depthBuffer:true,stencilBuffer:false,
   samples:phone?2:4});
 target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 target.texture.colorSpace=T.LinearSRGBColorSpace;

 const quadScene=new T.Scene(),camera=new T.Camera(), inv=new T.Matrix4();
 // A separate low-resolution light buffer keeps the original surface detail.
 const lightBuffer=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const bright=new T.Scene();
 const extract=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{frame:{value:target.texture},texel:{value:new T.Vector2()}},
   vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`uniform sampler2D frame;varying vec2 v;uniform vec2 texel;
     void main(){
       vec3 sum=vec3(0.);
       for(int i=0;i<4;i++){
         vec2 offset=vec2(float(i%2),float(i/2))*2.-1.;
         vec4 sampleColor=texture2D(frame,v+offset*texel);
         vec3 c=sampleColor.rgb;
         ${pixelB?'if(sampleColor.a<.5)continue;':''}
         sum+=min(c,vec3(5.))*smoothstep(.65,1.55,max(c.r,max(c.g,c.b)));
       }
       gl_FragColor=vec4(sum*.25,1.);
     }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),extract);
 quad.frustumCulled=false;bright.add(quad);
 const uni={flash:{value:false},halo:{value:lightBuffer.texture},source:{value:target.texture},depth:{value:target.depthTexture},inv:{value:inv},
    size:{value:new T.Vector2(1,1)},gain:{value:.39},focal:{value:1}};
 // Apply the same neutral exposure to all channels after the room's colour pass.
 const flashShader=`
   uniform bool flash;
   vec3 directFlash(vec3 rgb,vec2 uv){
     vec4 eye=inv*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
     vec3 p=eye.xyz/eye.w;
     float cone=1.-smoothstep(.15,.72,length(uv-.5));
     float power=cone*min(1.38,19./(4.+dot(p,p)));
     vec3 lit=max(rgb,vec3(0.))*(.42+power*.98);
     // Roll off bright highlights so the bulbs keep their shape.
     vec3 extra=max(lit-.75,vec3(0.));
     return min(lit,vec3(.75))+.25*(1.-exp(-4.*extra));
   }`;
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:uni,depthWrite:false,depthTest:false,toneMapped:true,
   vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:pixelB?`uniform sampler2D source,halo,depth;
   uniform vec2 size;uniform float cell,detailMix;uniform mat4 inv;
   ${flashShader}
   varying vec2 v;
   // Relative depth changes distinguish object silhouettes from painted detail.
   float front(vec2 p){return 1.-texture2D(depth,p).r;}
   float contour(vec2 p,vec2 stepUV){
     vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
     float z=max(.0001,front(p));
     vec4 jumps=vec4(front(p+x),front(p-x),front(p+y),front(p-y))/z-1.;
     vec4 marks=smoothstep(vec4(.027),vec4(.112),jumps);
     float total=dot(marks,vec4(1.));
     return min(1.,total)*(1.-smoothstep(1.8,3.6,total));
   }
   void main(){
     // The CRT carries its own fine phosphor mask, bypass the room pixel grid.
     vec4 screen=texture2D(source,v);
     if(screen.a<0.){
       gl_FragColor=vec4(screen.rgb,1.);
       #include <colorspace_fragment>
       if(flash)gl_FragColor.rgb=directFlash(gl_FragColor.rgb,v);
       return;
     }
     // Average the footprint of each fixed pixel before tone mapping.
     // Continuous radiance keeps narrow details from jumping between palettes.
     vec2 stepUV=vec2(cell)/size;
     vec2 q=(floor(v/stepUV)+.5)*stepUV;
     // A tent filter keeps fine rails readable as they cross a cell. Compress
     // isolated HDR samples so a bulb cannot recolour an entire adjacent cell.
     vec3 c=vec3(0.);
     float weight=0.,streetCoverage=0.;
     for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
       vec2 offset=vec2(float(i),float(j));
       vec3 tap=texture2D(source,q+offset*stepUV/3.).rgb;
       float w=exp2(-dot(offset,offset)*mix(1.31,1.92,detailMix));
       w/=1.+.42*max(tap.r,max(tap.g,tap.b));
       c+=tap*w;
       streetCoverage+=w*(1.-smoothstep(.0028,.0047,front(q+offset*stepUV/3.)));
       weight+=w;
     }
     c/=weight;
     vec3 nearGlow=textureLod(halo,q,.55).rgb;
     vec3 farGlow=textureLod(halo,q,2.85).rgb;
     vec3 light=(nearGlow*.11+farGlow*.12)*vec3(1.,.51,.37);
     float falloff=1.-.06*smoothstep(.05,.51,dot(v-.5,v-.5));
     gl_FragColor=vec4((c*vec3(1.12,1.,.94)+light)*falloff,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     vec3 rgb=gl_FragColor.rgb;
     float l=dot(rgb,vec3(.25,.65,.10));
     // Rounded steps in luminance only. Avoid hard hue thresholds during pans.
     float band=l*9.;
     // The snow street sits beyond the glass. Soften only its tonal steps
     // to keep fine distant branches from switching bands during a pan.
     float outside=streetCoverage/weight;
     float halfBand=mix(.027,.30,outside);
     float tone=(floor(band)+smoothstep(.5-halfBand,.5+halfBand,fract(band)))/9.;
     vec3 paint=mix(vec3(l),rgb,.91)+.16*(tone-l);
     float chroma=max(rgb.r,max(rgb.g,rgb.b))-min(rgb.r,min(rgb.g,rgb.b));
     float accent=smoothstep(.19,.52,chroma);
     paint=mix(paint*.84+vec3(.127,.122,.106),paint*vec3(.97,.96,.98),accent);
     float neutral=1.-smoothstep(.06,.28,chroma);
     paint=mix(paint,vec3(dot(paint,vec3(.25,.65,.10)))+vec3(.012,.003,-.007),neutral*.56);
     // Warm paper highlights, with cooler desaturated greens in shadow.
     float sky=smoothstep(.015,.13,rgb.b-rgb.r);
     float wood=smoothstep(.05,.24,rgb.r-rgb.b)*(1.-smoothstep(.30,.61,chroma));
     paint+=vec3(.004,.008,.010)*(1.-accent);
     paint+=vec3(.012,.046,.076)*sky;
     paint+=vec3(.026,.025,.032)*wood;
     paint+=vec3(.059,.033,.007)*smoothstep(.25,.78,l);
     // Match the display-space swatches after ACES. Read the pine mask
     // before bloom so adjacent warm bulbs leave the foliage green.
     float pine=smoothstep(.32,.60,(c.g-max(c.r,c.b))/max(.008,c.g));
     float shade=dot(paint,vec3(.25,.65,.10));
     vec3 darkPine=vec3(31.,48.,26.)/255.;
     vec3 midPine=vec3(45.,65.,37.)/255.;
     vec3 green=mix(darkPine,midPine,smoothstep(.135,.265,shade));
     green=mix(green,vec3(64.,88.,51.)/255.,smoothstep(.265,.37,shade));
     green+=max(0.,shade-.365)*vec3(.94,.82,.78);
     green+=vec3(.014,.018,.027)*smoothstep(.17,.29,shade);
     float ruby=smoothstep(.19,.43,rgb.r-max(rgb.g,rgb.b))*(1.-smoothstep(.10,.29,rgb.g));
     paint=mix(paint,vec3(paint.r*.83,.074*paint.r,.060*paint.r),ruby*.86);
     paint+=vec3(-.016,-.014,-.017)*(1.-accent)*(1.-smoothstep(.22,.43,shade));
     paint+=vec3(-.031,.002,-.003)*wood*(1.-smoothstep(.34,.55,shade));
     paint+=vec3(.064,.042,.007)*wood*smoothstep(.50,.78,shade);
     float slate=(1.-smoothstep(.025,.115,chroma))*(1.-smoothstep(.38,.60,shade));
     paint=mix(paint,vec3(shade)+vec3(.004,.002,-.022),slate*.77);
     // Separate lit needles from the copper, peach and cream values of the lamps.
     float warm=smoothstep(.045,.17,paint.r-paint.b)*(1.-smoothstep(.24,.43,paint.r-paint.g));
     float value=dot(paint,vec3(.25,.65,.10));
     vec3 copper=mix(vec3(69.,52.,40.),vec3(172.,124.,100.),smoothstep(.18,.57,value));
     vec3 peach=mix(copper,vec3(242.,199.,153.),smoothstep(.51,.81,value))/255.;
     float brass=smoothstep(.13,.28,paint.g-paint.b)*(1.-smoothstep(.78,.92,value));
     paint=mix(paint,peach,warm*(.58-.28*brass));
     float glowEnergy=max(nearGlow.r,farGlow.r);
     float lamp=smoothstep(.045,.34,glowEnergy)*(1.-ruby);
     paint+=lamp*vec3(.065,.038,.059)*(1.-smoothstep(.72,.92,value));
     paint=mix(paint,green,pine);
     vec3 stone=vec3(value)+vec3(.012,.001,-.024);
     float blueGrey=smoothstep(-.01,.03,paint.g-paint.r)*(1.-smoothstep(.0,.06,paint.b-paint.g));
     paint=mix(paint,stone,blueGrey*(1.-pine)*(1.-smoothstep(.07,.19,chroma))*.88);
     float filament=smoothstep(.67,.89,l);
     vec3 amber=mix(vec3(.961,.796,.632),vec3(1.,.891,.675),smoothstep(.86,1.,l));
     paint=mix(paint,amber,filament);
     // Preserve the continuous light gradient under the pixel palette.
     paint=mix(paint,rgb,.59*(1.-filament)*(1.-.68*pine));
     // Grade only samples beyond the room. Keep the street's original detail
     // and separate the lit windows from the blue light on the snow.
     if(outside>0.){
       float snowValue=mix(l,tone,.36);
       vec3 night=mix(vec3(9.,17.,35.),vec3(35.,59.,90.),smoothstep(.015,.235,snowValue));
       night=mix(night,vec3(103.,145.,186.),smoothstep(.205,.52,snowValue));
       night=mix(night,vec3(207.,230.,245.),smoothstep(.47,.88,snowValue));
       float litWindow=smoothstep(-.035,.11,rgb.r-rgb.b)*smoothstep(.45,.72,l);
       vec3 warmPane=mix(vec3(.69,.46,.26),vec3(1.,.855,.63),smoothstep(.43,.92,l));
       float reflected=smoothstep(.008,.11,rgb.r-rgb.b)*smoothstep(.09,.35,l);
       vec3 street=mix(night/255.,warmPane,max(litWindow,.15*reflected));
       paint=mix(paint,street,outside);
     }
     float ink=contour(q,stepUV)*(1.-smoothstep(.4,.92,l));
     gl_FragColor.rgb=mix(paint,mix(vec3(.115,.092,.077),vec3(.054,.088,.15),outside),.42*ink);
     if(flash)gl_FragColor.rgb=directFlash(gl_FragColor.rgb,q);
   }`:`uniform sampler2D source,depth,halo;uniform vec2 size;uniform mat4 inv;uniform float gain,focal;varying vec2 v;
   ${flashShader}
   vec3 pos(vec2 q,float d){vec4 p=inv*vec4(q*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
   vec3 surf(vec2 q){return pos(q,texture2D(depth,q).r);}
   void main(){
     vec4 color=texture2D(source,v);
     if(color.a<0.){
       gl_FragColor=vec4(color.rgb,1.);
       #include <colorspace_fragment>
       if(flash)gl_FragColor.rgb=directFlash(gl_FragColor.rgb,v);
       return;
     }
     float d=texture2D(depth,v).r;
     float ao=0.;
     if(d<.9999&&gain>0.){
       vec2 t=1./size;
       vec3 p=pos(v,d),r=surf(v+vec2(t.x,0.))-p,l=p-surf(v-vec2(t.x,0.));
       vec3 u=surf(v+vec2(0.,t.y))-p,b=p-surf(v-vec2(0.,t.y));
       vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));
       float radius=.065;
       float px=clamp(radius*focal*size.y*.5/max(.28,-p.z),3.,48.);
       for(int i=0;i<12;i++){
          float fi=float(i),a=fi*2.39996323;
          vec2 uv=v+vec2(cos(a),sin(a))*px*(.055+.945*(fi+.5)/12.)*t;
          if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)continue;
          vec3 h=surf(uv)-p;
          float dist=length(h);
          if(dist>.0015&&dist<radius*1.4){
            float dotN=dot(n,h)/dist;
            ao+=smoothstep(.08,.66,dotN)*(1.-smoothstep(.07,radius*1.35,dist));
          }
       }
       ao=clamp(ao/7.,0.,1.);
     }
     vec2 dx=vec2(1./size.x,0.),dy=vec2(0.,1./size.y);
     vec3 avg=.25*(texture2D(source,v+dx).rgb+texture2D(source,v-dx).rgb+
                   texture2D(source,v+dy).rgb+texture2D(source,v-dy).rgb);
     vec3 detail=clamp((color.rgb-avg)*.32,-.09*color.rgb,.09*color.rgb);
     vec3 haze=textureLod(halo,v,1.55).rgb*.095+textureLod(halo,v,3.2).rgb*.17;
     float edge=1.-.15*smoothstep(.19,.73,length(v-.5));
     vec3 exposed=(color.rgb+detail)*(1.-gain*ao)+haze*vec3(1.,.79,.55);
     gl_FragColor=vec4(exposed*edge,color.a);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     if(flash)gl_FragColor.rgb=directFlash(gl_FragColor.rgb,v);
   }`}));
 if(pixelB){uni.cell={value:1};uni.detailMix={value:0};}
 screen.frustumCulled=false;quadScene.add(screen);
 const noAO=new URLSearchParams(location.search).has('noao');
 const dims=new T.Vector2();
 return {draw(scene,view,id,flash=false){
   if(fallback&&!flash){renderer.render(scene,view);return;}
   uni.flash.value=flash;
   renderer.getDrawingBufferSize(dims);
   if(pixelB){
     uni.cell.value=Math.max(2,Math.round(renderer.getPixelRatio()*(dims.x/dims.y<.85?2:3)));
     const wide=T.MathUtils.smoothstep(dims.x/dims.y,.46,1.42);
     const magnification=T.MathUtils.lerp(85,66,wide)/view.fov;
     uni.detailMix.value=T.MathUtils.smoothstep(magnification,1.05,1.84);
   }
   if(target.width!==dims.x||target.height!==dims.y){target.setSize(dims.x,dims.y);uni.size.value.copy(dims);lightBuffer.setSize(Math.ceil(dims.x/4),Math.ceil(dims.y/4));extract.uniforms.texel.value.set(1/dims.x,1/dims.y);}
   inv.copy(view.projectionMatrixInverse);uni.focal.value=view.projectionMatrix.elements[5];
   uni.gain.value=noAO?0:id==='outside'?.17:phone?.60:.65;
   renderer.setRenderTarget(target);renderer.render(scene,view);
   renderer.setRenderTarget(lightBuffer);renderer.render(bright,camera);
   renderer.setRenderTarget(null);

   renderer.render(quadScene,camera);
 },state:()=>({ambientOcclusion:!pixelB&&!fallback&&!noAO,depthBuffer:[target.width,target.height]})};
}


