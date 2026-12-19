import {records} from './record-catalog.js';
import {el} from './api.js';

export function mountWheel(panel,state,choose,reducedMotion){
  const n=records.length, wrap=i=>(i%n+n)%n;
  const stage=el('div',null,{className:'wheel',tabIndex:0});
  stage.setAttribute('role','listbox');
  stage.setAttribute('aria-label','左右滑动或按方向键选曲，回车播放或暂停');
  const cards=records.map(({cover,title,artist},i)=>{
    const img=el('img',null,{src:cover,alt:title+' · '+artist,draggable:false,id:'lp-'+i});
    img.setAttribute('role','option');
    stage.append(img);
    return img;
  });
  const title=el('strong'), artist=el('small');
  const caption=el('div',null,{className:'lp-caption'});
  caption.append(title,artist);
  const controls=el('div',null,{className:'lp-controls'});
  function control(text,label,action){
    const b=el('button',text,{type:'button'});
    // Handle touch releases directly, even while the 3D scene is animating.
    let touch, lastTouch=-Infinity;
    b.onpointerdown=e=>{
      if(e.pointerType==='touch')touch={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    b.onpointercancel=()=>{touch=null;};
    b.onpointerup=e=>{
      if(e.pointerId!==touch?.id)return;
      const tap=Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<10;
      touch=null;
      lastTouch=e.timeStamp;
      if(tap)action();
    };
    b.onclick=e=>{
      if(e.detail===0||e.timeStamp-lastTouch>600)action();
    };
    b.setAttribute('aria-label',label);
    controls.append(b);
    return b;
  }
  let selected=state().selected, pos=selected, target=pos, frame, drag, lastWheel=0;
  const index=()=>wrap(Math.round(pos));
  control('‹','上一张',()=>snap(target-1));
  const play=control('▶','播放',()=>choose(index(),true));
  control('›','下一张',()=>snap(target+1));
  panel.append(stage,caption,controls);
  function step(){
    return Math.min(stage.clientWidth*.35,stage.clientHeight*.81);
  }
  function paint(){
    const i=index(),song=records[i],s=state();
    const spacing=step();
    cards.forEach((card,k)=>{
      const d=wrap(k-pos+n/2)-n/2, distance=Math.abs(d);
      card.hidden=distance>=3;
      card.setAttribute('aria-selected',String(k===i));
      if(card.hidden)return;
      const angle=d*.22, radius=spacing/Math.sin(.22);
      const x=Math.sin(angle)*radius, y=(1-Math.cos(angle))*radius;
      const scale=1-.19*Math.min(distance,1)-.13*Math.max(0,distance-1);
      card.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+angle+'rad) scale('+scale+')';
      card.style.opacity=Math.min(1-distance*.14,3-distance);
      card.style.zIndex=String(100-Math.round(distance*20));
    });
    stage.setAttribute('aria-activedescendant',cards[i].id);
    title.textContent=song.title;
    artist.textContent=song.artist;
    play.textContent=s.playing===i?'Ⅱ':'▶';
    play.setAttribute('aria-label',(s.playing===i?'暂停':'播放')+song.title);
  }
  function snap(to,autoplay=true){
    cancelAnimationFrame(frame);
    target=Math.round(to);
    const start=pos, time=performance.now();
    function tick(now){
      if(!stage.isConnected)return;
      const t=reducedMotion()?1:Math.min(1,Math.max(0,(now-time)/320));
      pos=target+(start-target)*(1-t)**3;
      paint();
      if(t<1)frame=requestAnimationFrame(tick);
      else if(autoplay&&!panel.hidden&&index()!==state().selected)choose(index());
    }
    frame=requestAnimationFrame(tick);
  }
  stage.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    cancelAnimationFrame(frame);
    stage.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,start:pos,time:e.timeStamp,v:0,card:cards.indexOf(e.target)};
  };
  stage.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=drag.x-e.clientX;
    if(Math.abs(dx)<5&&!drag.moved)return;
    drag.moved=true;
    const next=drag.start+dx/step();
    drag.v=.45*drag.v+.55*(next-pos)/Math.max(8,e.timeStamp-drag.time);
    drag.time=e.timeStamp;
    pos=next;
    paint();
  };
  stage.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const {card,moved,v,time}=drag;
    drag=null;
    if(!moved&&card>=0){
      snap(pos+wrap(card-index()+n/2)-n/2);
    }else snap(pos+(reducedMotion()||e.timeStamp-time>90?0:Math.max(-2,Math.min(2,v*130))));
  };
  stage.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId){drag=null;snap(pos);}
  };
  stage.onwheel=e=>{
    e.preventDefault();
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(drag||!delta||e.timeStamp-lastWheel<150)return;
    lastWheel=e.timeStamp;
    snap(target+Math.sign(delta));
  };
  stage.onkeydown=e=>{
    if(e.key==='ArrowLeft')snap(target-1);
    else if(e.key==='ArrowRight')snap(target+1);
    else if(e.key==='Enter'||e.key===' ')choose(index(),true);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const observer=new ResizeObserver(paint);
  observer.observe(stage);
  panel.disposeWriter=()=>{observer.disconnect();cancelAnimationFrame(frame);};
  return ()=>{
    const next=state().selected;
    if(next!==selected&&!drag&&next!==index())snap(pos+wrap(next-index()+n/2)-n/2,false);
    selected=next;
    paint();
  };
}

