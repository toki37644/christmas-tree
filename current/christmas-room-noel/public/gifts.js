import {layoutGifts,freePosition,makePose,fits} from './gift-layout.js';
import {inspectGift} from './gift-inspector.js';
import {api,el,button,placementConfirm,field,upload,imageURL} from './api.js';
export function gifts(ui,panel){
  const owner=ui.data.role==='owner';
  panel.append(el('h2','树下的礼物'));
  if(document.querySelector('#room').dataset.view==='packing')return pack(ui,panel);
  panel.append(button(owner?'准备一份礼物':'送礼物',()=>ui.go('packing')));
  if(ui.data.gifts.some(g=>g.editable))panel.append(button('编辑礼物',()=>ui.edit('gift')));
  if(!ui.data.gifts.length)panel.append(el('p','礼物会出现在这里。'));
  if(!owner){
    if(ui.data.gifts.length)panel.append(el('p','只有屋主能拆开礼物。'));
    return;
  }
  for(const gift of ui.data.gifts){
    panel.append(button(`${gift.name} · ${gift.opened?'再次查看':'拆开礼物'}`,()=>openGift(ui,gift)));
  }
}
export async function openGift(ui,gift){
  if(ui.data.role!=='owner'){ui.notice('这是给屋主的礼物，访客只能看到包装。');return;}
  const content=await api('gift.open',{room:ui.room,id:gift.id});
  const dialog=ui.dialog(`${content.name} 的礼物`);
  if(content.message)dialog.append(el('p',content.message));
  if(content.image)dialog.append(el('img',null,{src:imageURL(ui.room,content.image),alt:'私密礼物图片'}));
  await ui.refresh(false);
  if(!document.querySelector('#feature-panel').hidden&&document.querySelector('#room').dataset.view==='gifts')ui.show('gifts');
}

function pack(ui,panel){
  const d=ui.giftDraft??={wrap:'red',type:'text',name:'',message:'',picture:null,key:crypto.randomUUID()};
  panel.classList.add('gift-workspace');
  const stage=el('div',null,{className:'gift-stage'});
  const controls=el('section',null,{className:'gift-controls'});
  const title=panel.querySelector('h2');
  const select=el('div'),contents=el('div');
  const viewer=inspectGift(stage);
  const reset=button('复位',viewer.reset);
  reset.className='gift-reset';reset.setAttribute('aria-label','恢复礼盒角度和大小');
  stage.append(reset);
  const forward=button('下一步 →',()=>{d.editing=true;viewer.reset();sync();controls.scrollTop=0;});
  forward.className='gift-next';
  const back=button('上一步',()=>{d.editing=false;viewer.reset();sync();controls.scrollTop=0;});
  function choices(property,options){
    const row=el('div',null,{className:'gift-options'});
    for(const [value,label] of options){
      const b=button(label,()=>{d[property]=value;sync();});
      b.value=value;
      if(property==='wrap')b.prepend(viewer.thumbnail(value));
      row.append(b);
    }
    panel.append(row);
    return row;
  }
  const wraps=choices('wrap',[['red','经典圣诞'],['gold','香槟金'],['snow','冬日初雪']]);
  select.append(wraps,el('p',matchMedia('(pointer:coarse)').matches?'拖动旋转 · 双指缩放':'拖动旋转 · 滚轮缩放'));
  const steps=el('div',null,{className:'gift-steps'});
  steps.append(button('返回全景',()=>ui.go('overview')),forward);
  select.append(steps,button('查看树下的礼物',()=>ui.go('gifts')));
  const types=choices('type',[['text','写一段话'],['image','送一张照片']]);
  const message=field(panel,'礼物文字','textarea',d.message);
  message.placeholder='有些话，只想告诉你……';
  message.oninput=()=>d.message=message.value;
  const file=el('input',null,{type:'file',accept:'image/jpeg,image/png,image/webp',hidden:true});
  const photo=el('img',null,{alt:'礼物照片预览',className:'gift-photo'});
  const choose=button('',()=>file.click());
  panel.append(file,photo,choose);
  const name=field(panel,'署名','text',d.name);
  name.placeholder='你的名字';
  name.oninput=()=>d.name=name.value;
  const next=button('系好丝带，选位置 →',()=>{
    const missing=d.type==='text'?!d.message.trim():!d.picture;
    if(missing||!d.name.trim()){
      (missing?(d.type==='text'?message:choose):name).focus();
      return ui.notice('请填好署名和礼物内容。');
    }
    ui.giftSlot=null;ui.giftPlacement=null;
    ui.go('placing');
  });
  next.className='ribbon';
  const finish=el('div',null,{className:'gift-steps'});
  finish.append(back,next);
  contents.append(types,message.parentElement,file,photo,choose,name.parentElement,el('p','只有屋主能看到内容和署名。'),finish);
  controls.append(title,select,contents);
  panel.append(stage,controls);
  function sync(){
    viewer.choose(d.wrap);
    select.hidden=!!d.editing;contents.hidden=!d.editing;
    panel.classList.toggle('packing-content',!!d.editing);
    title.textContent=d.editing?'装入礼物':ui.data.role==='owner'?'给自己的礼物':'送给'+(ui.data.ownerName||'屋主')+'的礼物';
    for(const [row,key] of [[wraps,'wrap'],[types,'type']]){
      for(const b of row.children)b.setAttribute('aria-pressed',b.value===d[key]);
    }
    message.parentElement.hidden=d.type!=='text';
    choose.hidden=d.type!=='image';
    choose.textContent=d.picture?'替换照片':'选择照片 · 12 MB 以内';
    photo.hidden=choose.hidden||!d.picture;
    if(!photo.hidden)photo.src='data:image/png;base64,'+d.picture;
    next.disabled=choose.disabled=!!d.busy;
  }
  file.onchange=async()=>{
    if(!file.files.length)return;
    d.busy=true;sync();
    try{d.picture=await upload(file.files[0]);}
    catch{ui.notice('请选择可读取的 JPG、PNG 或 WebP 图片，最大 12 MB。');}
    finally{file.value='';d.busy=false;sync();ui.syncGift?.();}
  };
  ui.syncGift=sync;
  panel.disposeWriter=()=>{viewer.dispose();ui.syncGift=null;};
  sync();
}


export function giftPositions(ui,scene,room){
  const grid=el('div',null,{id:'gift-grid'});
  const active=()=>scene.current()==='placing'&&!scene.moving()&&!ui.saving&&!!ui.giftDraft;
  const back=button('‹ 返回修改',()=>{if(active())ui.go('packing');});
  back.className='gift-back';
  const chosen=button('',commit);
  chosen.className='chosen';
  chosen.setAttribute('aria-label','确认放好礼物');
  chosen.setAttribute('aria-describedby','hint');
  const confirm=placementConfirm('确认位置并送出礼物',commit);
  confirm.classList.add('gift-confirm');
  grid.append(chosen,back,confirm);
  room.append(grid);
  let poses=new Map(),press=null,serial=15;

  async function commit(){
    const slot=ui.giftSlot,d=ui.giftDraft;
    if(!active()||slot==null||!ui.giftPlacement)return;
    ui.saving=true;ui.updateGifts();
    try{
      await api('gift.send',{room:ui.room,key:d.key,wrap:d.wrap,name:d.name,slot,placement:ui.giftPlacement,
        message:d.type==='text'?d.message:'',picture:d.type==='image'?d.picture:null});
    }catch(e){
      if(e.code!=='occupied')throw e;
      await ui.refresh(false);
      ui.notice('这里刚放了一份礼物，请换个位置。');
      return;
    }finally{ui.saving=false;ui.updateGifts();}
    ui.giftDraft=null;ui.giftSlot=null;ui.giftPlacement=null;ui.sentGift=true;
    ui.go('overview');
    try{await ui.refresh(false);}catch{ui.notice('礼物已送出，稍后刷新查看。');}
  }

  function moveTo(x,z,base){
    const d=ui.giftDraft;
    const next=freePosition(serial,d.wrap,poses,x,z,base);
    if(!next)return false;
    ui.giftPlacement=next;
    ui.updateGifts();
    return true;
  }
  function follow(e){
    const p=makePose(serial,ui.giftDraft.wrap,{x:0,z:0,base:null},poses);
    const target=scene.giftTarget(e.clientX,e.clientY,poses,(p.y+p.top+p.scale*.24)/2);
    if(!target)return;
    if(!moveTo(target.x,target.z,target.base)&&target.base!=null){
      // Dragging across an occupied base should land on the top parcel.
      let top=poses.get(target.base);
      for(const box of poses.values())if(box.base===top.slot)top=box;
      moveTo(top.x,top.z,top.slot);
    }
  }
  grid.onpointerdown=e=>{
    if(!active()||!e.isPrimary||e.button!==0||e.target===back||e.target===confirm)return;
    press={id:e.pointerId,x:e.clientX,y:e.clientY,slot:e.target===chosen?ui.giftSlot:null,drag:false};
    grid.setPointerCapture(e.pointerId);
  };
  grid.onpointermove=e=>{
    if(!active()||!e.isPrimary||e.target===back||e.target===confirm)return;
    if(press){
      if(press.id!==e.pointerId)return;
      if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>7)press.drag=true;
      if(!press.drag)return;
    }else return;
    follow(e);
  };
  grid.onpointerup=e=>{
    if(press?.id!==e.pointerId)return;
    const start=press;press=null;
    if(!active())return;
    if(start.drag||start.slot===null||Math.hypot(e.clientX-start.x,e.clientY-start.y)>7)follow(e);
    else if(start.slot===ui.giftSlot)chosen.click();
  };
  grid.onpointercancel=grid.onlostpointercapture=e=>{
    if(press?.id===e.pointerId)press=null;
  };
  // Only a fresh press on the preview can send. Ignore synthetic touch clicks.
  chosen.addEventListener('click',e=>{if(e.detail)e.stopImmediatePropagation();},true);
  addEventListener('keydown',e=>{
    if(!active()||document.querySelector('dialog[open]')||!ui.giftPlacement)return;
    const delta={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta){
      e.preventDefault();
      const {x,z}=ui.giftPlacement,step=e.shiftKey ? .015 : .055;
      const tx=x+delta[0]*step,tz=z+delta[1]*step;
      const base=[...poses.values()].reverse().find(b=>Math.hypot(b.x-tx,b.z-tz)<b.width*.5);
      moveTo(tx,tz,base?.slot??null);
      chosen.focus({preventScroll:true});
    }else if(e.key==='Enter'&&e.target!==back&&e.target!==confirm&&e.target!==chosen&&!e.repeat){
      e.preventDefault();chosen.click();
    }
  });

  function paint(){
    if(ui.giftSlot==null||chosen.hidden)return;
    const [x,y]=scene.giftPoint(ui.giftSlot);
    const [w,h]=scene.giftSize(ui.giftSlot);
    chosen.style.left=x*100+'%';chosen.style.top=y*100+'%';
    chosen.style.width=Math.max(44,w)+'px';chosen.style.height=Math.max(44,h)+'px';
  }
  function update(){
    if(!ui.giftDraft||scene.current()!=='placing'||!ui.data)return;
    const wrap=ui.giftDraft.wrap;
    const gifts=ui.data.gifts;
    poses=layoutGifts(gifts).poses;
    serial=gifts.reduce((n,g)=>Math.max(n,g.slot+1),15);
    let placement=ui.giftPlacement;
    if(placement&&!fits(makePose(serial,wrap,placement,poses),poses)){
      placement=null;
      if(!ui.saving)ui.notice('这里刚放了一份礼物，请换个位置。');
    }
    if(!placement){
      // Find a free starting point only. Subsequent movement uses the pointer ray.
      for(let i=0;i<150&&!placement;i++){
        const radius=.115*Math.sqrt(i),theta=i*2.39996;
        placement=freePosition(serial,wrap,poses,-.83+Math.cos(theta)*radius,-.20+Math.sin(theta)*radius);
      }
      if(!placement)for(const box of poses.values()){
        placement=freePosition(serial,wrap,poses,box.x,box.z,box.slot);
        if(placement)break;
      }
    }
    ui.giftPlacement=placement;
    ui.giftSlot=placement?serial:null;
    chosen.hidden=!placement;
    chosen.dataset.slot=ui.giftSlot??'';
    back.disabled=ui.saving;
    confirm.disabled=ui.saving||!placement;
    scene.syncGifts(gifts,placement?{slot:serial,wrap,placement}:null);
    paint();
  }
  return {paint,update};
}
