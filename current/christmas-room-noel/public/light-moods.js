import * as T from 'three';

const presets=[
  ['经典圣诞','#ffb255 #ffecb6 #ffbb62 #f36346 #ffdf87'],
  ['星光闪烁','#fff9ed #ffd688 #fff #fff1c1 #fff'],
  ['复古彩灯','#ff523d #52da88 #548fff #ffe362 #ff923f'],
  ['冰雪奇境','#7ebfff #f4ffff #a893ff #87e7ff #c5e2ff'],
  ['烛光平安夜','#ff762c #ffb031 #ff902a #ffd17b #ff8021'],
  ['圣诞舞会','#ff417b #66edff #ffbf47 #ae70ff #60ff93']
];
const defaults={mode:0,brightness:80,speed:50};
const key='noel.b.lights.v1';

// Evaluate the rhythm per bulb in local coordinates so the pattern stays on the branches.
const rhythm=`
uniform float mixMode[6],beat,level;
varying vec3 lampRGB;
varying float keepWarm;
float noise1(float x){return fract(sin(x*12.9898)*43758.5453);}
vec3 rainbow(float i){
  return i<1.?vec3(1.,.022,.012):i<2.?vec3(.035,1.,.15):
         i<3.?vec3(.05,.22,1.):i<4.?vec3(1.,.72,.05):vec3(1.,.18,.012);
}
void main(){
  originalLamp();
  float id=float(gl_VertexID)+1., seed=noise1(id);
  float phase=6.283185*seed, t=beat;
  float glint=pow(.5+.5*sin(t*(1.55+noise1(id+47.)*1.7)+phase),19.);
  float y=position.y, angle=atan(position.z,position.x+.00001);
  float group=mod(id,5.);
  vec3 classic=seed<.075?vec3(1.,.05,.02):vec3(.03,1.,.22);
  keepWarm=level*mixMode[0]*step(.15,seed);
  vec3 light=mixMode[0]*(1.-step(.15,seed))*classic;
  light+=mixMode[1]*mix(vec3(1.,.61,.26),vec3(1.,.98,.86),seed)*(.41+2.9*glint);
  light+=mixMode[2]*rainbow(group)*(.28+1.05*smoothstep(-.3,.45,sin(t*2.25+group*2.51)));
  float ice=.64+.38*sin(5.*y-t*1.4)+.66*glint;
  light+=mixMode[3]*(seed<.13?vec3(.51,.24,1.):mix(vec3(.06,.36,1.),vec3(.83,1.,1.),seed))*ice;
  light+=mixMode[4]*vec3(1.,.23+.13*seed,.025)*(.59+.11*sin(4.7*t+phase)+.07*sin(9.4*t+2.*phase+sin(2.1*t)));
  float spiral=angle+8.8*y-3.1*t;
  vec3 disco=.51+.49*cos(vec3(.0,2.1,4.2)+y*4.-t*1.5+angle);
  light+=mixMode[5]*(disco*disco+.015)*(.3+1.65*pow(.5+.5*cos(spiral),3.));
  lampRGB=level*light;
}`;
function animatePoints(object,uniforms){
  const m=object.material;
  Object.assign(m.uniforms,uniforms);
  const original=source=>source.replace(/void main\s*\(\s*\)/,'void originalLamp()');
  m.vertexShader=original(m.vertexShader)+rhythm;
  m.fragmentShader=original(m.fragmentShader)+`
    varying vec3 lampRGB;
    varying float keepWarm;
    void main(){
      originalLamp();
      vec3 src=gl_FragColor.rgb;
      gl_FragColor.rgb=src*keepWarm+max(src.r,max(src.g,src.b))*lampRGB;
    }`;
  m.needsUpdate=true;
}

export function mount({list,more,treeLights,garland,channels,state,needleFill,stringPower,practical,draw,reduced}){
  const css=document.createElement('link');
  css.rel='stylesheet';css.href=new URL('./light-moods.css',import.meta.url);document.head.append(css);
  const options={...defaults};
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    for(const k of Object.keys(defaults))if(Number.isInteger(saved?.[k])&&saved[k]>=0&&saved[k]<=(k==='mode'?5:100))options[k]=saved[k];
  }catch{}
  const zones=document.createElement('div');
  zones.id='zones';zones.hidden=true;zones.append(...list.children);
  list.classList.add('mood');
  list.innerHTML=`
    <header>小屋灯光<button type="button" aria-label="关闭灯光面板">×</button></header>
    <div class="tabs"><button aria-controls="presets" aria-pressed="true">氛围模式</button><button aria-controls="zones" aria-pressed="false">分区控制</button></div>
    <div id="presets">
      <div class="swatches">${presets.map(([name,colors],i)=>`<button data-mode="${i}"><span aria-hidden="true">${colors.split(' ').map((c,j)=>`<i style="--bulb:${c};--n:${j}"></i>`).join('')}</span>${name}</button>`).join('')}</div>
      <label>亮度<input type="range" id="brightness"><output for="brightness"></output></label>
      <label>速度<input type="range" id="speed"><output for="speed"></output></label>
      <button class="reset">恢复默认</button>
    </div>`;
  list.append(zones);
  list.querySelectorAll('input').forEach(input=>input.setAttribute('aria-label',input.id==='brightness'?'亮度':'速度'));
  const panel=list.querySelector('#presets');
  const tabs=list.querySelectorAll('.tabs button');
  for(const tab of tabs)tab.onclick=()=>{
    panel.hidden=tab===tabs[1];zones.hidden=!panel.hidden;
    for(const b of tabs)b.setAttribute('aria-pressed',String(b===tab));
  };
  list.querySelector('header button').onclick=()=>{more.click();more.focus()};
  const weights=new Float32Array(6);
  weights[options.mode]=1;
  const uniforms={mixMode:{value:weights},beat:{value:0},level:{value:options.brightness/80}};
  const meshes=new Map();
  for(const o of new Set([...treeLights,...garland])){
    if(o.isPoints)animatePoints(o,uniforms);
    else if(o.material.color&&!meshes.has(o.material))meshes.set(o.material,o.material.color.clone());
  }
  const lamps=[];
  for(const id of ['treeLights','leftWall','rightWall','windowLights','main']){
    for(const [light,power] of channels.get(id)??[])lamps.push({light,power,id,base:light.color.clone()});
  }
  let from=weights.slice(),start=-Infinity,last=performance.now();
  const tint=new T.Color(),spill=stringPower.tint.value;
  function update(){
    const now=performance.now(),dt=Math.min(.1,(now-last)/1000);
    last=now;
    if(!reduced.matches)uniforms.beat.value+=dt*(options.speed/50);
    const t=uniforms.beat.value;
    const fade=reduced.matches?1:T.MathUtils.smoothstep(now-start,0,1200);
    for(let i=0;i<6;i++)weights[i]=T.MathUtils.lerp(from[i],Number(i===options.mode),fade);
    const [classic,stars,retro,ice,candle,dance]=weights;
    const level=uniforms.level.value=options.brightness/80;
    const room=1-.56*candle-.16*ice;
    const energy=level*(1-.33*candle-.16*stars+.09*dance*Math.sin(3.1*t));
    tint.setRGB(1-.79*ice-.33*dance, .6+.2*stars-.29*candle-.17*retro+.2*dance*Math.sin(t),.23+.77*ice+.34*stars-.19*candle+.36*dance);
    spill.copy(tint);
    needleFill.value=state.main?room:.22;
    stringPower.value=state.treeLights?energy:0;
    for(const {light,power,id,base} of lamps){
      const main=id==='main';
      light.intensity=state[id]?power*(main?room:energy):0;
      if(!main)light.color.copy(tint).lerp(base,classic);
    }
    for(const [mat,base] of meshes)mat.color.copy(tint).multiplyScalar(base.r).lerp(base,classic).multiplyScalar(energy);
    practical.accent(1+dance*.85*Math.pow(.5+.5*Math.cos(18.5-3.1*t),6));
    return t;
  }
  function sync(redraw=true){
    for(const b of panel.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(+b.dataset.mode===options.mode));
    for(const input of panel.querySelectorAll('input')){
      input.value=options[input.id];
      input.nextElementSibling.value=input.value+'%';
    }
    list.style.setProperty('--rate',String(Math.max(.1,options.speed/50)));
    list.style.setProperty('--running',options.speed?'running':'paused');
    try{localStorage.setItem(key,JSON.stringify(options))}catch{}
    update();if(redraw)draw();
  }
  function select(i){from=weights.slice();start=performance.now();options.mode=i;sync()}
  for(const b of panel.querySelectorAll('[data-mode]'))b.onclick=()=>select(+b.dataset.mode);
  for(const input of panel.querySelectorAll('input'))input.oninput=()=>{options[input.id]=+input.value;sync()};
  panel.querySelector('.reset').onclick=()=>{Object.assign(options,defaults);select(0)};
  sync(false);
  return {update};
}
