import * as T from 'three'
import {turn} from '../portrait-cameras.js'

export function inspectCard({desk,host,schedule,listen,pen,shadow}){
 const {paper,cast,home,flat,reverse}=desk
 const pointers=new Map()
 let yaw=-.17,pitch=-.09,zoom=1,writing=false,transition=null
 const clamp=T.MathUtils.clamp
 const ease=v=>T.MathUtils.smootherstep(v,0,1)
 const canvas=host
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let initial=performance.now(),lift=0,progress=0
 let rx=.5,ry=.5,width=1,height=1
 function resize(){
   const r=host.getBoundingClientRect()
   rx=(r.left+r.width/2)/innerWidth;ry=(r.top+r.height/2)/innerHeight
   width=r.width/innerHeight;height=r.height/innerHeight
 }
 function adjustPose(base){
   const {position,quaternion,fov}=base
   const tilt=ease(progress/.55),lower=ease((progress-.26)/.44),near=ease((progress-.45)/.55)
   const span=Math.max(.258/(height*.76),.172/(width*.80))
   const distance=Math.min(.68,span/(2*Math.tan(T.MathUtils.degToRad(fov/2)))/T.MathUtils.lerp(zoom,1,tilt))
   const target=new T.Vector3(0,0,-distance).applyQuaternion(quaternion).add(position)
   const held=quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,-.035)))
   paper.position.lerpVectors(home,target,lift*(1-lower))
   paper.position.y+=.052*Math.sin(Math.PI*lift)+.045*Math.sin(Math.PI*lower)
   paper.quaternion.slerpQuaternions(flat,held,lift).slerp(reverse,tilt)
   cast.material.opacity=.55-.49*lift*(1-lower)
   const lens=36,angle=-78
   const close=turn(0,angle)
   const range=Math.max(.277/height,.191/width)/(2*Math.tan(T.MathUtils.degToRad(lens/2)))
   const eye=new T.Vector3(0,0,range).applyQuaternion(close).add(home)
   const elevation=T.MathUtils.lerp(base.elevation,angle,near)
   return {...base,position:position.clone().lerp(eye,near),quaternion:turn(0,elevation),
     elevation,heading:0,fov:T.MathUtils.lerp(fov,lens,near),
     shift:T.MathUtils.lerp(base.shift,.5-rx,lift),rise:T.MathUtils.lerp(base.rise,.5-ry,lift)}
 }
 desk.adjust=adjustPose
 pen.visible=shadow.visible=false
 const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 // Keep a flip from starting browser scroll inertia that consumes the next tap.
 listen(canvas,'touchmove',e=>{if(!writing&&e.cancelable)e.preventDefault()})
 canvas.tabIndex=0
 canvas.setAttribute('aria-label','检视贺卡，方向键旋转，加减键缩放，Home 回正')
 function adjust(factor){zoom=clamp(zoom*factor,.67,2.3);schedule()}
 listen(canvas,'pointerdown',e=>{
   if(writing||transition||e.button!==0)return
   pointers.set(e.pointerId,e);canvas.setPointerCapture(e.pointerId)
 })
 listen(canvas,'pointermove',e=>{
   const prior=pointers.get(e.pointerId)
   if(!prior)return
   const before=pointers.size===2?span():0
   pointers.set(e.pointerId,e)
   if(before){adjust(span()/before);return}
   yaw+=(e.x-prior.x)*Math.PI/(canvas.clientWidth*.65)
   pitch=clamp(pitch+(e.y-prior.y)*3/canvas.clientHeight,-1.4,1.4)
   schedule()
 })
 for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,type,e=>pointers.delete(e.pointerId))
 listen(canvas,'wheel',e=>{
   if(writing||transition||e.ctrlKey)return
   e.preventDefault();adjust(Math.exp(-e.deltaY*.0012))
 })
 listen(canvas,'keydown',e=>{
   if(writing||transition)return
   if(e.key==='Home'){yaw=pitch=0;zoom=1}
   else if(['+','=','-'].includes(e.key))adjust(e.key==='-'?.85:1.15)
   else if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowLeft'?-.35:.35
   else if(e.key==='ArrowUp'||e.key==='ArrowDown')pitch=clamp(pitch+(e.key==='ArrowUp'?-.2:.2),-1.4,1.4)
   else return
   e.preventDefault();schedule()
 })
 function choose(id){
   desk.choose(id)
   yaw=-.17;pitch=-.09;zoom=1;schedule()
 }
 function move(to){
   pointers.clear()
   return new Promise(resolve=>{
     transition={to,resolve,start:performance.now(),duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:1050}
     schedule()
   })
 }
 function render(t){

   if(!desk.adjust)return true
   lift=reduced.matches||transition?1:ease((t-initial)/720)
   if(lift<1)schedule()
   if(transition){
     const {to,start,duration,resolve}=transition
     const fraction=duration?clamp((t-start)/duration,0,1):1
     progress=to?fraction:1-fraction
     if(fraction===1){
       writing=to;transition=null;resolve()
       canvas.tabIndex=writing?-1:0
     }else schedule()
   }
   pen.visible=shadow.visible=writing&&!transition
   if(pen.visible)return false
   desk.redraw()
   return true
 }
 return {choose,move,render,resize,writing:()=>writing&&!transition,stop:()=>{desk.adjust=null;transition?.resolve()}}
}
