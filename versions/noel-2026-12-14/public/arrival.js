// Cache the character artwork. Only four transforms change during playback.
const stationery=new WeakMap()
function letterLayers(size){
  const ink='#191a19',paper='#b6b3b1',mid='#8a8079',shade='#4a4a43',red='#762e25'
  let seed=43
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  function layer(paint){
    const sheet=document.createElement('canvas')
    sheet.width=58*size;sheet.height=54*size
    const c=sheet.getContext('2d')
    c.setTransform(size,0,0,size,29*size,27*size)
    c.textAlign='center';c.textBaseline='middle';c.font='1.15px Zpix,Consolas,monospace'
    function mark(x,y,ch,color){c.fillStyle=color;c.fillText(ch,x*.64,y)}
    function fill(pts){
      c.beginPath();c.fillStyle=ink
      for(const [x,y] of pts)c.lineTo(x*.64,y)
      c.closePath();c.fill()
    }
    paint(mark,fill)
    return sheet
  }
  const back=layer((mark,fill)=>{
    fill([[-44,-3],[44,-3],[44,24],[-44,24]])
    for(let y=-3;y<=12;y++)for(let x=-43;x<=43;x++)mark(x,y,rand()>.5?'%':'x',shade)
  })
  const flap=layer((mark,fill)=>{
    fill([[-44,0],[44,0],[0,17]])
    for(let y=0;y<=17;y++)for(let x=-43;x<=43;x++){
      const edge=17-Math.abs(x)*.39
      if(y<=edge)mark(x,y,edge-y<1?'#':rand()>.5?'x':'+',edge-y<1?paper:mid)
    }
  })
  const card=layer((mark,fill)=>{
    fill([[-35.5,-19.5],[35.5,-19.5],[35.5,19.5],[-35.5,19.5]])
    for(let y=-19;y<=19;y++)for(let x=-35;x<=35;x++){
      const a=Math.abs(x),j=y+14
      let color=paper,ch=rand()>.4?'#':'%'
      if(a===35||Math.abs(y)===19)ch='@'
      else if(a===32||Math.abs(y)===17){color=mid;ch='+'}
      else if((j>=0&&j<20&&a<=j*1.08+((j+2)%6)*.51-1)||(j>=20&&a<3)){
        color=(a+j*2)%9===0?red:ink;ch='*'
      }else if(a<3&&j>=-2&&j<1){color=red;ch='@'}
      else if(rand()<.038){color=mid;ch='.'}
      mark(x,y,ch,color)
    }
  })
  const front=layer((mark,fill)=>{
    fill([[-44,-3],[0,12],[44,-3],[44,24],[-44,24]])
    for(let y=-3;y<=24;y++)for(let x=-43;x<=43;x++){
      const a=Math.abs(x),top=12-a*.35
      if(y<top)continue
      const seam=Math.abs(y-8-a*.37)<.65||y-top<.9||a===43||y===24
      const bright=y>8+a*.37
      mark(x,y,seam?'#':(bright?'=+*x%':':-=x+')[Math.floor(rand()*5)],seam?paper:bright?mid:shade)
    }
  })
  const seal=layer(mark=>{
    for(let y=-5;y<=5;y++)for(let x=-8;x<=8;x++)if((x*.64)**2+y*y<30)
      mark(x,y,'@',red)
  })
  return {size,back,flap,card,front,seal}
}
const LETTER_PERIOD=6200
const STILL_FRAME=3050
function letterPose(time){
  const t=((time%LETTER_PERIOD)+LETTER_PERIOD)%LETTER_PERIOD
  const phase=t/LETTER_PERIOD
  function ease(a,b){
    const q=Math.min(1,Math.max(0,(t-a)/(b-a)))
    return q*q*q*(q*(q*6-15)+10)
  }
  return {
    open:ease(100,1030)-ease(5160,6050),
    pull:ease(870,2410)-ease(3710,5310),
    tilt:-.21+.02*Math.sin(phase*2*Math.PI),
    float:1.3*Math.sin(phase*2*Math.PI)
  }
}
function drawLetter(canvas,time=STILL_FRAME){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const d=Math.min(2,devicePixelRatio||1),u=Math.min(w/80,h/78)
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  }
  const size=Math.max(6,Math.ceil(u*d))
  if(stationery.get(canvas)?.size!==size)stationery.set(canvas,letterLayers(size))
  const layers=stationery.get(canvas),c=canvas.getContext('2d')
  const {open,pull,tilt,float}=letterPose(time)
  const hinge=Math.cos(Math.PI*open)
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
  c.translate(w*.51,h*.5);c.scale(u,u)
  c.rotate(tilt)
  c.translate(0,-10+open*10+pull*1.5+float)
  function place(sheet,y,sy=1,angle=0){
    c.save();c.translate(0,y);c.rotate(angle);c.scale(1,sy)
    c.drawImage(sheet,-29,-27,58,54);c.restore()
  }
  if(hinge<0)place(layers.flap,-3,hinge)
  place(layers.back,0)
  // The lower edge stays tucked behind the pocket, including at full lift.
  c.save()
  c.beginPath();c.rect(-29,-30,58,53);c.clip()
  place(layers.card,17-25*pull)
  c.restore()
  place(layers.front,0)
  if(hinge>0)place(layers.flap,-3,hinge)
  place(layers.seal,11)
}
window.arrival=(()=>{
  const cover=document.querySelector('#arrival'),letter=cover.querySelector('.mail')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const retry=cover.querySelector('button'),msg=cover.querySelector('#load-message')
  const labels=['正在读取小屋','正在点亮圣诞树','正在确认访问权限','正在读取贺卡和礼物']
  const start=performance.now()
  let timer,failed=false
  retry.onclick=()=>location.reload()
  function stage(n){
    if(failed)return
    cover.querySelector('#phase').textContent='0'+n+' / 04'
    msg.textContent=labels[n-1]
    cover.querySelectorAll('.steps span').forEach((s,i)=>s.classList.toggle('on',i<n))
  }
  // All redraw paths use one clock; resizing must never jump to the open pose.
  function redraw(now=performance.now()){
    drawLetter(letter,reduced.matches?STILL_FRAME:now-start)
  }
  function resize(){redraw()}
  function tick(now){
    if(!reduced.matches)redraw(now)
    timer=requestAnimationFrame(tick)
  }
  redraw(start);stage(1)
  document.fonts.load('16px Zpix').then(()=>{
    if(!cover.isConnected)return
    stationery.delete(letter)
    redraw()
  }).catch(()=>{})
  addEventListener('resize',resize)
  reduced.addEventListener('change',resize)
  timer=requestAnimationFrame(tick)
  function stop(){
    cancelAnimationFrame(timer);removeEventListener('resize',resize)
    reduced.removeEventListener('change',resize)
  }
  function finish(){
    stop();cover.style.pointerEvents='none'
    if(reduced.matches){cover.remove();return}
    cover.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}).finished.then(()=>cover.remove())
  }
  function fail(){
    stop();failed=true;cover.querySelector('h1').textContent='Offline'
    msg.textContent='小屋加载失败，请检查连接后重试。';retry.hidden=false
  }
  return {stage,finish,fail}
})()
import('./scene.js').catch(error=>{console.error(error);window.arrival.fail()})


