import {api,el,button,field} from './api.js';
import {printCard,styles} from './pixel-postcard.js';
import {printCardPhoto} from './snow-photo.js';

export function cards(ui,panel){
  let style=ui.draft?.style??'card',viewer;
  const picker=el('div',null,{className:'card-picker'});
  picker.setAttribute('role','group');
  picker.setAttribute('aria-label','贺卡款式');
  panel.append(el('h2','写贺卡'),picker);
  for(const [id,label] of Object.entries(styles)){
    const choice=button('',()=>{
      style=id;
      for(const b of picker.children)b.setAttribute('aria-pressed',String(b===choice));
      save();
      viewer?.choose(id);
    });
    choice.dataset.style=id;
    choice.setAttribute('aria-pressed',String(style===id));
    choice.append(printCard(false,id),el('span',label));
    picker.append(choice);
  }
  const message=field(panel,'祝福','textarea',ui.draft?.message??'');
  message.placeholder='愿这个冬天，…';
  panel.append(el('small','挂上树后，进屋的朋友都能读到。'));
  const name=field(panel,'署名','text',ui.draft?.name??'');
  name.placeholder='你的名字';
  const save=()=>{
    ui.draft={style,name:name.value,message:message.value,key:ui.draft?.key??crypto.randomUUID()};
  };
  name.oninput=message.oninput=save;
  const seal=button('封好，去选树枝 →',()=>{
    save();
    if(!message.value.trim()||!name.value.trim()){
      (!message.value.trim()?message:name).focus();
      throw new Error('请写下祝福，再签上名字。');
    }
    ui.spot=null;
    document.activeElement?.blur();
    ui.go('hang');
  });
  seal.className='wax';
  seal.setAttribute('aria-label','写好了，封好贺卡去树边');
  const footer=el('div',null,{className:'seal-line'});
  const length=el('span');
  const count=()=>length.textContent=message.value.length+' / '+message.maxLength;
  message.addEventListener('input',count);count();
  footer.append(length,seal);
  panel.append(footer);
  if(new URLSearchParams(location.search).get('writer')==='classic'){message.focus();return;}
  const host=el('div',null,{className:'writing-paper'});
  const hint=el('span',null,{className:'writing-status'});
  const controls=el('div',null,{className:'writing-controls'});
  const selection=el('div',null,{className:'card-selection'});
  const writing=el('div',null,{className:'card-fields',hidden:true});
  const nav=el('div',null,{className:'step-nav'});
  const prev=button('上一步',()=>ui.go('writing'));
  const next=button('下一步',()=>change(true));
  const back=button('上一步',()=>change(false));
  next.className='card-next';next.disabled=true;
  back.className='card-back';
  seal.textContent='下一步';
  const toggle=button('普通编辑',()=>{
    host.hidden=!host.hidden;
    panel.classList.toggle('writing-open',!host.hidden);
    toggle.textContent=host.hidden?'铅笔书写':'普通编辑';
    message.focus({preventScroll:true});
  });
  toggle.className='writing-toggle';
  const heading=panel.querySelector('h2');
  heading.append(toggle);
  selection.append(el('h2','挑选贺卡'),picker,el('small','拖动翻面 · 滚轮或双指缩放'),nav);
  nav.append(prev,next);
  for(const node of [...panel.children])if(!node.matches('.fold'))writing.append(node);
  footer.prepend(back);
  controls.append(selection,writing);
  host.append(hint);
  panel.append(host,controls);
  panel.classList.add('writing-open','inspecting');
  async function change(write){
    save();
    host.hidden=false;
    toggle.textContent='普通编辑';
    panel.classList.add('writing-open');
    controls.inert=true;
    await viewer.move(write);
    if(!host.isConnected)return;
    controls.inert=false;
    panel.classList.toggle('inspecting',!write);
    selection.hidden=write;
    writing.hidden=!write;
    controls.scrollTop=0;
    (write?message:picker.querySelector('[aria-pressed=true]')).focus({preventScroll:true});
  }
  import('./handwriting/editor.js').then(m=>m.mount(host,message,hint,ui.deskCard)).then(session=>{
    if(!session)return;
    if(!host.isConnected){session.dispose();return;}
    viewer=session;
    panel.disposeWriter=session.dispose;
    viewer.choose(style);
    next.disabled=false;
  }).catch(error=>{
    if(!host.isConnected)return;
    panel.classList.remove('writing-open','inspecting');
    panel.append(heading,picker,...writing.children);
    toggle.remove();back.remove();controls.remove();host.remove();
    seal.textContent='封好，去选树枝 →';
    console.warn('已使用普通贺卡编辑器',error);
  });
}

export async function commitCard(ui){
  if(!ui.spot||!ui.draft||ui.saving)return;
  ui.saving=true;
  const {name,message,key}=ui.draft;
  try{
    await api('item.add',{room:ui.room,key,kind:'card',style:ui.draft.style,name,message,...ui.spot});
    await ui.refresh(false);
    ui.draft=null;
    ui.spot=null;
    ui.go('tree');
    ui.notice('贺卡挂好了，点它就能读。');
  }finally{ui.saving=false;}
}


function postcardPhoto(front,back,note){
  if(!back)return front;
  const stock=back.querySelector('canvas');
  const out=document.createElement('canvas');
  const scale=Math.max(1,Math.ceil(1000/stock.width));
  out.width=stock.width*scale;out.height=stock.height*scale;
  const ctx=out.getContext('2d');
  ctx.drawImage(stock,0,0,out.width,out.height);
  const left=out.width*.10,width=out.width*.80,top=out.height*.21,bottom=out.height*.86;
  const type=getComputedStyle(note).fontFamily;
  const segmenter=new Intl.Segmenter(undefined,{granularity:'word'});
  function wrap(text){
    return text.split(/\r?\n/).flatMap(paragraph=>{
      let line='',lines=[];
      for(const {segment} of segmenter.segment(paragraph)){
        if(ctx.measureText(line+segment).width<=width){line+=segment;continue;}
        if(line.trim())lines.push(line.trimEnd());
        line='';
        for(const char of segment.trimStart()){
          if(line&&ctx.measureText(line+char).width>width){lines.push(line);line='';}
          line+=char;
        }
      }
      return [...lines,line.trimEnd()];
    });
  }
  let size=Math.round(out.width*.046),message,signature,step;
  for(;;){
    ctx.font=size+'px '+type;
    message=wrap(note.querySelector('p').textContent);
    signature=wrap(note.querySelector('footer').textContent);
    step=size*1.65;
    if(top+(message.length+signature.length+1)*step<=bottom||size<=8)break;
    size--;
  }
  ctx.textBaseline='top';
  ctx.fillStyle='#253e33';
  message.forEach((line,i)=>ctx.fillText(line,left,top+i*step));
  ctx.textAlign='right';ctx.fillStyle='#942533';
  signature.forEach((line,i)=>ctx.fillText(line,left+width,top+(message.length+1+i)*step));
  return out;
}

export function showPostcard(dialog,card,source){
  dialog.classList.add('post-reader');
  dialog.setAttribute('aria-label',card.name+' 的贺卡');
  const stage=el('div',null,{className:'post-stage'});
  const paper=el('div',null,{className:'post-paper'});
  const front=printCard(false,card.style),back=el('div',null,{className:'post-back'});
  const note=el('div',null,{className:'post-note',tabIndex:0});
  note.append(el('p',card.message),el('footer','— '+card.name));
  back.append(printCard(true,card.style),note);
  back.inert=true;
  const controls=el('div',null,{className:'post-actions'});
  const camera=dialog.querySelector('.dialog-camera');
  if(camera){
    camera.setAttribute('aria-label','拍贺卡');
    camera.onclick=async event=>{
      event.stopPropagation();
      if(camera.disabled)return;
      camera.disabled=true;
      try{
        const reading=paper.classList.contains('reading');
        if(reading)await document.fonts.ready;
        await printCardPhoto(postcardPhoto(front,reading?back:null,note));
      }catch(error){window.v1UI?.notice(error.message);}
      finally{camera.disabled=false;}
    };
  }
  let yaw=0,pitch=0,zoom=1,x=0,y=0,moved=false,scrollNote=false;
  const pointers=new Map();
  const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n));
  function render(smooth=false){
    const reading=Math.cos(yaw*Math.PI/180)<0;
    paper.classList.toggle('reading',reading);
    paper.classList.toggle('direct',!smooth);
    const tilt=Math.sin(pitch*Math.PI/180),side=Math.sin(yaw*Math.PI/180);
    paper.style.setProperty('--paper-light',1-.10*side*side-.08*tilt*tilt+.045*tilt);
    x=clamp(x,stage.offsetWidth*(zoom-1)/2);
    y=clamp(y,stage.offsetHeight*(zoom-1)/2);
    paper.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+') rotateX('+pitch+'deg) rotateY('+yaw+'deg)';
    back.inert=!reading;
  }
  function align(){
    yaw=180*Math.round(yaw/180);
    pitch=x=y=0;zoom=1;render(true);
  }
  const reset=button('回正',align);
  controls.append(reset);
  const hint=el('div','拖动旋转 · 滚轮或双指缩放',{className:'post-help'});
  paper.append(front,back);stage.append(paper);dialog.append(stage,controls,hint);
  function magnify(factor){
    zoom=Math.min(2.5,Math.max(1,zoom*factor));
    render();
  }
  const gap=()=>{
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  };
  stage.onpointerdown=e=>{
    if(e.button!==0)return;
    if(!pointers.size){
      moved=false;
      scrollNote=note.contains(e.target)&&note.scrollHeight>note.clientHeight;
    }
    pointers.set(e.pointerId,e);
    stage.setPointerCapture(e.pointerId);
    if(pointers.size>1)moved=true;
  };
  stage.onpointermove=e=>{
    const last=pointers.get(e.pointerId);
    if(!last)return;
    const dx=e.clientX-last.clientX,dy=e.clientY-last.clientY;
    if(!moved&&Math.hypot(dx,dy)<4)return;
    moved=true;
    const pinch=pointers.size===2?gap():0;
    pointers.set(e.pointerId,e);
    if(pinch){x+=dx/2;y+=dy/2;magnify(gap()/pinch);return;}
    if(zoom>1&&e.shiftKey){x+=dx;y+=dy;}
    else if(scrollNote&&Math.abs(dy)>Math.abs(dx)){
      note.scrollTop-=dy;
    }else{
      yaw+=dx*180/stage.offsetWidth;
      pitch=clamp(pitch-dy*.45,80);
    }
    render();
  };
  stage.onpointerup=stage.onlostpointercapture=stage.onpointercancel=e=>pointers.delete(e.pointerId);
  stage.onwheel=e=>{
    if(e.target.closest('.post-note')&&note.scrollHeight>note.clientHeight&&!e.ctrlKey)return;
    e.preventDefault();magnify(Math.exp(-e.deltaY*.0015));
  };
  dialog.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','+','-','='].includes(e.key))return;
    if(e.target===note&&['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home')return align();
    if(['+','-','='].includes(e.key))return magnify(e.key==='-'?.85:1.18);
    yaw+=({ArrowLeft:-15,ArrowRight:15}[e.key]||0);
    pitch=clamp(pitch+({ArrowUp:12,ArrowDown:-12}[e.key]||0),80);
    render();
  });
  const from=source?.getBoundingClientRect(), to=stage.getBoundingClientRect();
  if(from?.width&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const x=from.left+from.width/2-to.left-to.width/2;
    const y=from.top+from.height/2-to.top-to.height/2;
    stage.animate([{transform:'translate('+x+'px,'+y+'px) scale('+from.width/to.width+') rotate(-4deg)'},{transform:'none'}],
      {duration:480,easing:'cubic-bezier(.22,.8,.26,1)'});
  }
  reset.focus({preventScroll:true});
  return controls;
}
