const arrivalMusic=import('./room-music.js');
if(!new URLSearchParams(location.search).has('explore')){
  globalThis.noelEntry=import('./api.js').then(m=>m.initialRoom()).catch(error=>({error}));
}
// Cache the character artwork. Only four transforms change during playback.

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

function letterPose(time){
  const t=((time%LETTER_PERIOD)+LETTER_PERIOD)%LETTER_PERIOD
  const phase=t/LETTER_PERIOD
  function ease(a,b){
    const q=Math.min(1,Math.max(0,(t-a)/(b-a)))
    return q*q*q*(q*(q*6-15)+10)
  }
  return {
    open:ease(60,1260)-ease(4920,6120),
    pull:ease(840,2630)-ease(3430,5320),
    tilt:-.21+.02*Math.sin(phase*2*Math.PI),
    float:1.3*Math.sin(phase*2*Math.PI)
  }
}
// Animate cached artwork on the compositor while Three.js decodes the room.
function animateLetter(host,reduced){
  const stack=document.createElement('div')
  stack.className='mail-stack'
  const {back,flap,card,front,seal}=letterLayers(host.classList.contains('letter-art')?6:matchMedia('(pointer:coarse)').matches?9:18)
  const inner=document.createElement('canvas')
  inner.width=flap.width;inner.height=flap.height
  inner.getContext('2d').drawImage(flap,0,0)
  front.getContext('2d').drawImage(seal,0,0)
  const pocket=document.createElement('div')
  pocket.style.cssText='position:absolute;inset:0;clip-path:inset(0 0 7.4074% 0)'
  pocket.append(card)
  stack.append(inner,back,pocket,front,flap)
  host.replaceChildren(stack)
  const frames=[],lift=[],inside=[],outside=[]
  for(let i=0;i<=124;i++){
    const {open,pull,tilt,float}=letterPose(i*LETTER_PERIOD/124)
    const hinge=Math.cos(Math.PI*open)
    const y=-10+open*10+pull*1.5+float
    frames.push({transform:'rotate('+tilt+'rad) translateY('+y/54*100+'%)'})
    lift.push({transform:'translateY('+((17-25*pull)/54*100)+'%)'})
    inside.push({transform:'translateY(-5.55556%) scaleY('+Math.min(0,hinge)+')'})
    outside.push({transform:'translateY(-5.55556%) scaleY('+Math.max(0,hinge)+')'})
  }
  for(const [node,keys] of [[stack,frames],[card,lift],[inner,inside],[flap,outside]]){
    if(reduced)node.style.transform=keys[62].transform
    else node.animate(keys,{duration:LETTER_PERIOD,iterations:Infinity})
  }
}
window.arrival=(()=>{
  const cover=document.querySelector('#arrival'),letter=cover.querySelector('.mail')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const retry=cover.querySelector('button'),msg=cover.querySelector('#load-message')
  const labels=['正在读取小屋','正在点亮圣诞树','正在确认访问权限','正在读取贺卡和礼物']
  const heading=cover.querySelector('h1'),typed=heading.querySelector('span')
  const text=typed.textContent
  let failed=false
  function play(){
    animateLetter(letter,reduced.matches)
    typed.textContent=text
    if(reduced.matches)return
    const chars=Array.from(text,ch=>{
      const span=document.createElement('span')
      span.textContent=ch
      return span
    })
    const cursor=document.createElement('i')
    typed.replaceChildren(...chars,cursor)
    const timing={duration:LETTER_PERIOD/2,iterations:Infinity}
    const positions=[{offset:0,transform:'translateX(0em)'}]
    chars.forEach((ch,i)=>{
      const at=(i+1)*.038,end=.74+(chars.length-i)*.022
      ch.animate([{opacity:0},{offset:at-.012,opacity:0},{offset:at,opacity:1},
        {offset:end-.012,opacity:1},{offset:end,opacity:0},{opacity:0}],timing)
      const transform='translateX('+((i+1)*.5)+'em)'
      positions.push({offset:at,transform},{offset:end-.012,transform})
    })
    positions.push({offset:.96,transform:'translateX(0em)'},{offset:1,transform:'translateX(0em)'})
    cursor.animate(positions.sort((a,b)=>a.offset-b.offset),timing)
  }
  let phase=1
  retry.onclick=()=>location.reload()
  function progress(label){
    if(!failed&&phase===1&&label)msg.textContent=label
  }
  function stage(n){
    if(failed)return
    phase=n
    cover.querySelector('#phase').textContent='0'+n+' / 04'
    msg.textContent=labels[n-1]
    cover.querySelectorAll('.steps span').forEach((s,i)=>s.classList.toggle('on',i<n))
  }
  stage(1);progress(globalThis.noelProgress)
  function safePlay(){
    try{play()}catch(e){typed.textContent=text;console.warn('Letter animation unavailable',e)}
  }
  safePlay()
  reduced.addEventListener?.('change',safePlay)
  function stop(){
    reduced.removeEventListener?.('change',safePlay)
  }
  function finish(){
    arrivalMusic.then(({enterRoom})=>enterRoom());
    stop();cover.style.pointerEvents='none'
    if(reduced.matches||!cover.animate){cover.remove();return}
    cover.animate([{opacity:1},{opacity:0}],{duration:480,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'}).finished.then(()=>cover.remove())
  }
  function fail(reason){
    stop();failed=true;heading.removeAttribute('aria-label');heading.textContent='Offline'
    msg.textContent=reason||'小屋加载失败，请检查连接后重试。';retry.textContent='重试';retry.hidden=false
  }
  return {stage,finish,fail,progress}
})()
import('./scene.js').catch(error=>{console.error(error);window.arrival.fail()})


