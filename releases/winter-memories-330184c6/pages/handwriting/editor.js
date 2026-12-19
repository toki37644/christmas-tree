import * as T from 'three'
import {inspectCard} from './inspect.js'
import {preservePrint} from './desk-card.js'
// Centerlines extracted from hanzi-writer-data 2.0.1, Arphic Public License.
// https://github.com/chanind/hanzi-writer-data — see ARPHICPL.TXT and card-study/medians.py
let data
async function load(){
 const response=await fetch(new URL('./medians.json.gz',import.meta.url))
 if(!response.ok)throw Error('笔顺数据不可用')
 return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
}
export async function mount(host,input,hint,desk){
 data??=load().catch(e=>{data=null;throw e})
 const [medians]=await Promise.all([data,document.fonts.load('12px Zpix')])
 if(!host.isConnected)return
const card=new T.Group()
card.rotation.y=Math.PI
card.position.z=-4.2
desk.paper.add(card)
function surface(w,h){
 const c=document.createElement('canvas'); c.width=w;c.height=h
 return c.getContext('2d',{willReadFrequently:true})
}
function texture(ctx){
 const t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function plane(w,h,z,map,parent=card,transparent=false){
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent,toneMapped:false,depthWrite:false}))
 m.position.z=z;parent.add(m);return m
}
const ink=surface(800,1200),map=texture(ink)
map.generateMipmaps=false;map.minFilter=T.LinearFilter
const lettering=plane(800,1200,1,map,card)
lettering.material.alphaTest=.38
preservePrint(lettering.material)
const pen=new T.Group();card.add(pen);pen.scale.setScalar(1.42)
function section(y,h,r,b,color,n=32){
 const part=new T.Mesh(new T.CylinderGeometry(r,b,h,n,1,y!==0),new T.MeshStandardMaterial({color,roughness:.48,flatShading:n===6}))
 part.position.y=y+h/2;pen.add(part)
 return part
}
section(0,15,4.5,.85,0x30292a)
const woodTip=section(15,65,19,4.5,0xd8995d,6)
function fadeAlong(part,stops,order){
 const mask=surface(2,256),alpha=mask.createLinearGradient(0,256,0,0)
 for(const [t,v] of stops)alpha.addColorStop(t,`rgb(${v},${v},${v})`)
 mask.fillStyle=alpha;mask.fillRect(0,0,2,256)
 Object.assign(part.material,{transparent:true,depthWrite:false,alphaMap:new T.CanvasTexture(mask.canvas)})
 part.renderOrder=order
}
fadeAlong(woodTip,[[0,255],[.35,247],[1,158]],3)
// Concentric translucent layers soften the edges progressively toward the hand.
for(let i=-2;i<=2;i++){
 const shaft=section(80,1000,19+i*9,19,0xa11224,6)
 fadeAlong(shaft,[[0,45],[.045,30],[.11,16],[.22,8],[.5,4],[1,3]],6-i)
}
const s=surface(640,180)
for(let i=0;i<640;i++){
 const radius=Math.min(84,2+i*.24),fade=s.createLinearGradient(0,90-radius,0,90+radius)
 fade.addColorStop(0,'#421c0700');fade.addColorStop(.5,'#421c07');fade.addColorStop(1,'#421c0700')
 s.fillStyle=fade;s.globalAlpha=.75*Math.exp(-i/60);s.fillRect(i,0,1,180)
}
const shadow=plane(640,180,2,texture(s),card,true)
shadow.rotation.z=-1.14

// Zpix uses a 12 x 12 em. One font cell occupies four paper units.
const glyph=surface(32,16),cache=new Map()
glyph.font='12px Zpix, sans-serif'
ink.fillStyle='#30292a'
const clamp=v=>Math.max(0,Math.min(1,v))
const mix=(a,b,t)=>a+(b-a)*t
const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const ease=t=>t*t*(3-2*t)

function project(p,line){
 let best={error:Infinity},length=0
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
  if(!len)continue
  const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(len*len))
  const q=blend(a,b,t),error=distance(p,q)
  if(error<best.error)best={error,q,at:length+len*t}
  length+=len
 }
 return best
}
// Remove tiny calligraphic hooks, then round corners without reversing a stroke.
function smooth(line){
 const pts=[line[0]]
 for(const p of line.slice(1,-1))if(distance(pts.at(-1),p)>.66)pts.push(p)
 pts.push(line.at(-1))
 for(let n=0;n<2;n++){
  const result=[pts[0]]
  for(let i=1;i<pts.length;i++){
   result.push(blend(pts[i-1],pts[i],.22),blend(pts[i-1],pts[i],.78))
  }
  result.push(pts.at(-1));pts.splice(0,pts.length,...result)
 }
 return pts
}
function assign(pixels,paths,reserve=false){
 const groups=paths.map(()=>[])
 for(const p of pixels){
  let best={error:Infinity},owner=0
  paths.forEach((line,i)=>{
   const match=project(p,line)
   if(match.error<best.error){best=match;owner=i}
  })
  groups[owner].push({...best,p})
 }
 if(reserve){
  for(const [i,line] of paths.entries()){
   if(groups[i].length)continue
   let best
   for(const group of groups){
    if(group.length<2)continue
    group.forEach(({p,error},j)=>{
     const match=project(p,line),cost=match.error-error*.75
     if(!best||cost<best.cost)best={group,j,match,p,cost}
    })
   }
   if(best){
    best.group.splice(best.j,1)
    const offset=best.p.map((v,k)=>v-best.match.q[k])
    paths[i]=line.map(p=>p.map((v,k)=>v+offset[k]))
    groups[i].push({p:best.p,at:best.match.at})
   }
  }
 }
 return groups
}
function align(line,pixels){
 const a=line[0],b=line.at(-1)
 const axis=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1])?0:1,other=1-axis
 const lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis])
 const mid=(a[other]+b[other])/2
 // Fit straight horizontals and verticals to uninterrupted bitmap runs.
 if(hi-lo>1.25&&line.every(p=>Math.abs(p[other]-mid)<Math.max(.51,(hi-lo)*.16))){
  const points=new Set(pixels.map(p=>p.join(',')))
  const xy=(v,k)=>axis?[k,v]:[v,k]
  let best=Infinity,fit
  for(const p of pixels){
   const k=p[other],start=p[axis]
   if(Math.abs(k-mid)>1.65||points.has(xy(start-1,k).join(',')))continue
   let end=start
   while(points.has(xy(end+1,k).join(',')))end++
   if(end===start||end<lo||start>hi)continue
   const cost=Math.abs(k-mid)+.3*(Math.abs(start-lo)+Math.abs(end-hi))
   if(cost<best){
    best=cost;fit=[xy(start,k),xy(end,k)]
    if(a[axis]>b[axis])fit.reverse()
   }
  }
  if(fit&&best<2.35)return fit
 }
 // Short diagonals in the pixel font can sit several cells off the brush median.
 let best=Infinity,offset=[0,0]
 for(let x=-2;x<=2;x+=.5)for(let y=-2;y<=2;y+=.5){
  let cost=.14*(x*x+y*y)
  for(let j=0;j<5;j++){
   const q=line[Math.round(j*(line.length-1)/4)]
   let d=Infinity
   for(const p of pixels)d=Math.min(d,(p[0]-q[0]-x)**2+(p[1]-q[1]-y)**2)
   cost+=d
  }
  if(cost<best){best=cost;offset=[x,y]}
 }
 return line.map(([x,y])=>[x+offset[0],y+offset[1]])
}
// Fit a low-detail centerline through each stroke's own ink. Discard sub-cell
// steps so the nib never has to zigzag along the edges of the bitmap.
function fitInk(line,dots){
 if(!dots.length)return line
 if(dots.length===1){
  const p=dots[0].p
  return [blend(p,line[0],.12),blend(p,line.at(-1),.12)]
 }
 const len=line.slice(1).reduce((s,p,i)=>s+distance(line[i],p),0)
 function order({at,p}){
  if(at>.001&&at<len-.001)return at
  const q=along(line,at),r=along(line,at<.001?Math.min(len,1):Math.max(0,len-1))
  return at+((p[0]-q[0])*(r[0]-q[0])+(p[1]-q[1])*(r[1]-q[1]))*(at<.001?1:-1)
 }
 const points=dots.slice().sort((a,b)=>order(a)-order(b)).map(d=>d.p)
 const anchors=[]
 for(let i=0;i<points.length;){
  const p=points[i],q=points[i+1]
  if(q&&distance(p,q)<1.5&&Math.abs(order({at:project(p,line).at,p})-order({at:project(q,line).at,p:q}))<.45){
   anchors.push(blend(p,q,.5));i+=2
  }else{anchors.push(p);i++}
 }
 if(anchors.length<2)return line
 function simplify(pts){
  const ends=[pts[0],pts.at(-1)]
  let error=.86,split=0
  for(let i=1;i<pts.length-1;i++){
   const d=project(pts[i],ends).error
   if(d>error){error=d;split=i}
  }
  if(!split)return ends
  return [...simplify(pts.slice(0,split+1)).slice(0,-1),...simplify(pts.slice(split))]
 }
 const fit=smooth(simplify(anchors))
 const travel=fit.slice(1).reduce((s,p,i)=>s+distance(fit[i],p),0)
 return travel>len*1.6+2?line:fit
}
// Hand-aligned Zpix centerlines for common demo glyphs. Coordinates are
// bitmap cell indices in the same stroke order as the source medians.
const guides={
 平:[[[0,2],[10,2]],[[1,4],[2,6]],[[9,4],[9,5],[8,6]],[[0,8],[10,8]],[[5,2],[5,12]]],
 安:[[[5,2],[5,2.25]],[[0,3],[0,4]],[[1,3],[10,3],[10,4]],[[4,5],[1,9],[4,9],[10,12]],[[8,6],[8,8],[6,10],[0,12]],[[0,6],[10,6]]],
 夜:[[[5,2],[5,2.25]],[[0,3],[10,3]],[[2,4],[2,5],[0,8]],[[1,6],[1,12]],[[5,4],[5,6],[3,8]],[[5,5],[9,5],[9,7],[7,10],[4,12]],[[7,7],[6.9,7.2]],[[5,8],[8,11],[10,12]]],
 圣:[[[1,2],[9,2],[9,3],[7,5],[3,7],[0,7]],[[1,3],[3,5],[7,7],[10,7]],[[1,9],[9,9]],[[5,8],[5,12]],[[0,12],[10,12]]],
 诞:[[[0,2],[1,3]],[[0,6],[1,6],[1,11],[3,8]],[[10,2],[7,3]],[[9,3],[9,10]],[[9,6],[10,6]],[[7,5],[7,10],[10,10]],[[3,2],[5,2],[4,6],[5,6],[5,8],[4,10],[2,12],[0,12]],[[3,8],[5,10],[6,12],[10,12]]],
 快:[[[0,4],[0,8]],[[2.8,4.7],[3,5]],[[2,2],[2,12]],[[4,3],[9,3],[9,8]],[[4,8],[10,8]],[[6,2],[6,9],[3,12]],[[6,9],[9,12],[10,12]]],
 乐:[[[9,2],[7,2],[6,3],[1,3]],[[1,3],[0,7],[10,7]],[[5,5],[5,12],[4,12]],[[2,10],[0,12]],[[8,10],[10,12]]],
 永:[[[3,2],[5,2]],[[2,4],[5,4],[5,12],[3,12]],[[0,6],[3,6],[3,8],[0,12]],[[9,4],[6,7]],[[6,7],[10,11]]]
}
function makeGlyph(ch){
 if(cache.has(ch))return cache.get(ch)
 glyph.clearRect(0,0,32,16);glyph.fillText(ch,0,11)
 const data=glyph.getImageData(0,0,32,16).data,pixels=[]
 for(let i=0;i<512;i++)if(data[4*i+3]>=92)pixels.push([i%32+.5,Math.floor(i/32)+.5])
 const result={pixels,w:Math.round(glyph.measureText(ch).width)*4+6,strokes:[]}
 cache.set(ch,result)
 if(!pixels.length)return result
 const raw=medians[ch]
 if(!raw){
  result.strokes=[{line:[pixels[0],pixels[0]],length:0,dots:pixels.map(p=>({p,at:0}))}]
  return result
 }
 // Align the two fonts by ink bounds, then fit a small offset per stroke.
 const centers=raw.flat()
 const axes=[0,1].map(axis=>{
  const src=centers.map(p=>p[axis]),dst=pixels.map(p=>p[axis])
  const min=Math.min(...src),span=Math.max(...src)-min
  const low=Math.min(...dst),high=Math.max(...dst)
  return v=>mix(low,high,span?(axis?1-(v-min)/span:(v-min)/span):.5)
 })
 let paths=raw.map(line=>align(smooth(line.map(([x,y])=>[axes[0](x),axes[1](y)])),pixels))
 const initial=assign(pixels,paths)
 paths=paths.map((line,i)=>{
  const near=initial[i].filter(d=>d.error<1.35)
  return line.map(point=>point.map((v,axis)=>{
   let sum=0,weight=.3
   for(const {p,q} of near){
    const w=1/(1+distance(point,q)**2*.3)
    sum+=w*(p[axis]-q[axis]);weight+=w
   }
   return v+sum/weight
  }))
 })
 const draft=assign(pixels,paths,true)
 paths=paths.map((line,i)=>fitInk(line,draft[i]))
 if(guides[ch]?.length===raw.length){
  paths=guides[ch].map(line=>line.map(([x,y])=>[x+.5,y+.5]))
 }
 const groups=assign(pixels,paths,true)
 result.strokes=paths.map((line,i)=>{
  const length=line.slice(1).reduce((sum,p,j)=>sum+distance(line[j],p),0)
  return {line,length,dots:groups[i].sort((a,b)=>a.at-b.at)}
 })
 return result
}
function along(line,d){
 for(let i=1;i<line.length;i++){
  const l=distance(line[i-1],line[i])
  if(d<=l&&l)return blend(line[i-1],line[i],d/l)
  d-=l
 }
 return line.at(-1)
}
const segmenter=new Intl.Segmenter('zh',{granularity:'grapheme'})
let chars=[],done=0,step=0,motion=null,composing=false,dirty=true
let end=[78,295],tip=[78,295],lift=6,last=0
const limit=726
function resize(){
 if(!host.clientWidth)return
 inspector.resize()
 if(!composing)update(page<0)
}
function paint(a,p){
 ink.fillRect(a.x+4*p[0]-2,a.y+4*p[1]-2,4,4);dirty=true
}
function reset(count){
 motion=null;done=count;step=0;dirty=true;ink.clearRect(0,0,800,1200)
 for(const a of chars.slice(0,count))for(const p of a.pixels)paint(a,p)
}

let page=-1,previous='',raf=0
function schedule(){
 if(!raf&&host.clientWidth)raf=requestAnimationFrame(frame)
}
function update(reflow=false){
 if(!limit||composing)return
 const pages=[[]],caret=input.selectionEnd
 let x=78,y=251,current=0,cursor=[81,290]
 for(const {segment:ch,index} of segmenter.segment(input.value)){
  const w=Math.round(glyph.measureText(ch).width)*4+6
  const hanging=/^[，。！？、；：]$/.test(ch)?16:0
  if(ch==='\n'||x+w>limit+hanging){
   y+=86;x=78
   if(y>939){pages.push([]);y=251}
  }
  if(ch!=='\n'){pages.at(-1).push({ch,x,y,index});x+=w}
  if(index<caret){current=pages.length-1;cursor=[x+3,y+39]}
 }
 const next=pages[current].map(a=>({...a,...makeGlyph(a.ch)}))
 let same=0
 while(same<next.length&&same<chars.length&&['ch','x','y'].every(k=>next[same][k]===chars[same][k]))same++
 const changed=input.value!==previous
 const restore=reflow||page!==current&&!changed||matchMedia('(prefers-reduced-motion: reduce)').matches
 const edit=changed&&!input.value.startsWith(previous)
 chars=next;end=cursor
 if(restore||edit)reset(chars.length)
 else if(page!==current||same<done||motion&&same===done)reset(same)
 previous=input.value;page=current
 hint.textContent=pages.length>1?'第 '+(page+1)+' / '+pages.length+' 页':input.value?'':'轻点纸面，写下祝福'
 schedule()
}
function place(a,p){return [a.x+4*p[0],a.y+4*p[1]]}
function start(){
 while(done<chars.length&&!chars[done].strokes.length)done++
 if(done===chars.length){
  if(distance(tip,end)<.01&&lift===6)return
  motion={from:tip,to:end,z:lift,time:0,travel:Math.min(200,55+distance(tip,end)*.24)}
  return
 }
 const a=chars[done],stroke=a.strokes[step],to=place(a,stroke.line[0])
 const jump=distance(tip,to),rate=chars.length-done>3?.28:.37
 motion={a,stroke,from:tip,to,z:lift,time:0,cursor:0,
  travel:jump>100?Math.min(210,85+jump*.17):(40+jump*1.35)*rate,
  duration:(94+stroke.length*23)*rate}
}
function animate(dt){
 if(!motion)start()
 const m=motion
 if(!m)return
 m.time+=dt
 const f=clamp(m.time/m.travel)
 if(f<1||!m.stroke){
  tip=blend(m.from,m.to,ease(f))
  lift=mix(m.z,m.stroke?0:6,ease(f))+(m.travel>200?12:3)*Math.sin(Math.PI*f)**2
  if(f===1)motion=null
  return
 }
 const {stroke,a}=m
 const t=clamp((m.time-m.travel)/m.duration)
 const d=stroke.length*(.5*t+.5*ease(t))
 tip=place(a,along(stroke.line,d));lift=0
 // The same arc length drives both the nib and every pixel revealed this frame.
 while(m.cursor<stroke.dots.length&&stroke.dots[m.cursor].at<=d+.001){
  paint(a,stroke.dots[m.cursor++].p)
 }
 if(t===1){
  if(++step===a.strokes.length){done++;step=0}
  motion=null
 }
}
pen.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(.49,-.92,.58).normalize())
function frame(t){
 raf=0;if(!host.clientWidth)return
 if(inspector.render(t)){last=t;return}
 animate(Math.min(40,t-last));last=t
 const [x,y]=tip
 pen.position.set(x-400,600-y,1.12+lift)
 shadow.position.set(x-400+320*Math.cos(1.14)+lift*.4,600-y-320*Math.sin(1.14)-lift*.65,1.04)
 shadow.material.opacity=.62-lift*.018
  if(dirty){map.needsUpdate=true;dirty=false}
 desk.redraw()
 if(motion||done<chars.length||distance(tip,end)>.01||lift!==6)schedule()
}
const events=new AbortController()
const listen=(target,type,cb)=>target.addEventListener(type,cb,{signal:events.signal})
listen(input,'compositionstart',()=>composing=true)
listen(input,'compositionend',()=>{composing=false;update()})
listen(input,'input',e=>{if(!e.isComposing)update()})
listen(input,'selectionchange',()=>{if(input.value===previous)update()})
const inspector=inspectCard({desk,host,schedule,listen,pen,shadow})
listen(host,'click',()=>{if(inspector.writing())input.focus({preventScroll:true})})
const observer=new ResizeObserver(resize)
observer.observe(host)
return {...inspector,dispose(){
 inspector.stop()
 observer.disconnect();events.abort();cancelAnimationFrame(raf)
 card.traverse(o=>{
  o.geometry?.dispose()
  o.material?.map?.dispose()
  o.material?.alphaMap?.dispose()
  o.material?.dispose()
 })
 card.removeFromParent()
}}
}

