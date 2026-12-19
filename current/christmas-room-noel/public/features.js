import {roomEditor} from './room-editor.js';
import {record} from './record-interaction.js';
import {api,el,button,field,placementConfirm,initialRoom} from './api.js';
import {tree} from './tree.js';
import {cards,commitCard,showPostcard} from './cards.js';
import {gifts,openGift,giftPositions} from './gifts.js';

export async function mount(scene){
  const sample=new URLSearchParams(location.search).has('cardDemo')?{
    id:'sample-postcard',kind:'card',anchor:'branch-v1-m33-2nt.3n2.2op',
    name:'冬日',message:'圣诞快乐！\n\n窗外又下雪了。愿你每次推门回家，都有一盏暖灯，和一杯刚刚好的热可可。'
  }:null;
  const room=document.querySelector('#room'),canvas=document.querySelector('#scene');
  const layer=el('div',null,{id:'tree-content'}),panel=el('section',null,{id:'feature-panel',hidden:true});
  const hint=document.querySelector('#hint'),toast=el('p',null,{id:'feature-notice',hidden:true});
  let introDone=false;
  function dismissIntro(){
    if(!introDone && scene.current()==='overview')hint.classList.add('dismissed');
  }
  canvas.addEventListener('pointerdown',dismissIntro,{once:true});
  hint.addEventListener('animationend',event=>{
    if(event.animationName==='disappear'){
      introDone=true;
      hint.hidden=true;
    }
  });
  async function saveCard(){
    if(scene.current()!=='hang'||scene.moving()||ui.saving||!ui.spot)return;
    const pending=commitCard(ui);
    paint();instructions();
    try{await pending;}finally{paint();instructions();}
  }
  const confirmCard=placementConfirm('确认位置并挂上贺卡',saveCard);
  confirmCard.id='card-confirm';
  confirmCard.hidden=true;
  const guide=button('',saveCard);
  // Touch browsers can synthesize a click on the card that appeared under
  // the finger during the branch tap. Require a new press on the card.
  let pressedGuide=false;
  let press;
  guide.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||ui.saving)return;
    pressedGuide=true;
    press={id:e.pointerId,x:e.clientX,y:e.clientY};
    guide.setPointerCapture(e.pointerId);
  });
  guide.addEventListener('pointermove',e=>{
    if(press?.id!==e.pointerId||scene.current()!=='hang'||scene.moving())return;
    if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>8)pressedGuide=false;
    if(!pressedGuide)ui.placeDraft(e.clientX,e.clientY);
  });
  guide.addEventListener('lostpointercapture',()=>{press=null;});
  guide.addEventListener('pointercancel',()=>{pressedGuide=false;});
  guide.addEventListener('click',event=>{
    if(event.detail!==0&&!pressedGuide)event.stopImmediatePropagation();
    pressedGuide=false;
  },true);
  guide.className='placement-preview';
  guide.setAttribute('aria-label','确认挂上这张贺卡');
  guide.hidden=true;
  toast.setAttribute('role','status');
  const glint=el('span','✦',{className:'envelope-light',hidden:true});
  glint.setAttribute('aria-hidden','true');
  room.append(layer,panel,guide,glint,confirmCard);document.body.append(toast);
  const workbench=el('div',null,{id:'desk-actions',hidden:true});
  const makeGift=button('准备礼物',()=>ui.go('packing'));
  const write=button('写祝福',()=>ui.go('desk'));
  workbench.append(makeGift,write);
  const chooseTrack=button('选曲',()=>{
    if(scene.current()!=='record'||scene.moving())return;
    ui.show('record',true);
    panel.querySelector('.wheel')?.focus({preventScroll:true});
  });
  chooseTrack.id='choose-track';
  chooseTrack.hidden=true;
  chooseTrack.setAttribute('aria-controls','feature-panel');
  room.append(workbench,chooseTrack);
  let timer,nodes=[],version=0,blocked=false,folded=null;
  const ui={room:null,data:null,invite:null,draft:null,spot:null,saving:false,deskCard:scene.deskCard,
    rename(){
      if(ui.data?.role!=='owner')return;
      const d=ui.dialog('为圣诞树署名',{photo:false});
      d.classList.add('tree-name');
      const name=field(d,'屋主名字','text',ui.data.ownerName||'');
      name.placeholder='输入昵称';
      name.maxLength=24;
      const preview=el('p');
      const status=el('p','朋友也会看到这个名字，留空可恢复默认。');
      status.setAttribute('role','status');
      const save=button('保存',async()=>{
        const value=name.value.trim();
        if(Array.from(value).length>12){status.textContent='名字最多 12 个字。';return;}
        try{
          const result=await api('room.rename',{room:ui.room,name:value});
          ++version;
          ui.data.ownerName=result.ownerName;scene.setIdentity(ui.data);
          d.close();
        }catch(e){status.textContent=e.message;}
      });
      name.oninput=()=>preview.textContent=name.value.trim()?name.value.trim()+'的圣诞树':'我的圣诞树';
      name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)save.click();};
      name.oninput();
      d.append(preview,status,save,button('邀请朋友',()=>{d.close();ui.go('tree',true);}));
      name.focus();
    },
    go(id,keyboard=false){
      if(!scene.go(id,keyboard)&&scene.current()!==id)ui.notice('这个镜头暂时无法进入，请先回到全景。');
    },
    placeDraft(x,y){
      if(!ui.draft||ui.saving)return;
      const next=scene.place(x,y);
      if(!next){ui.notice('请点在看得见的树枝上。');return;}
      if(ui.data.items.some(item=>{
        const [u,v]=scene.project(item.x,item.y,false,item.anchor);
        return Math.hypot(u*innerWidth-x,v*innerHeight-y)<34;
      })){ui.notice('这里已有一张卡，换根树枝试试。');return;}
      pressedGuide=false;ui.spot=next;paint();instructions();
    },
    notice(text){
      toast.textContent=text;toast.hidden=false;clearTimeout(timer);
      timer=setTimeout(()=>toast.hidden=true,3200);
    },
    async refresh(redraw=true,initial=null){
      const request=++version;
      try{
        const data=initial??await api('room.read',{room:ui.room});
        if(request!==version||blocked||ui.editing)return;
        const changed=JSON.stringify(data)!==JSON.stringify(ui.data);
        ui.data=data;
        if(changed){scene.setIdentity(data);makeGift.textContent=data.role==='owner'?'准备礼物':'送礼物';draw();if(scene.current()==='placing')ui.updateGifts();}
        if(redraw&&!panel.hidden)ui.show(scene.current());
      }catch(e){
        if(e.code==='denied')deny(e);
        else ui.notice('未能刷新小屋，请稍后重试。');
        throw e;
      }
    },
    show(id,keyboard=false){
      if(blocked)return;
      if(folded===id){
        folded=null;
        panel.hidden=false;
        panel.classList.toggle('keyboard-panel',!keyboard&&id==='tv');
        paint();instructions();
        return;
      }
      folded=null;
      panel.disposeWriter?.();
      panel.disposeWriter=null;
      panel.className='';
      panel.replaceChildren();
      panel.hidden=true;
      paint();instructions();
      if(!ui.data)return;
      if(id==='placing'){ui.updateGifts();return;}
      if(id==='hang'){
        if(keyboard&&!ui.spot){
          ui.spot=scene.suggestSpot();
          if(ui.spot){paint();instructions();guide.focus();}
        }
        return;
      }
      const handler={desk:cards,tree,gifts,packing:gifts,tv:scene.tapeTV.panel,record}[id];
      if(!handler)return;
      if(id==='tree'&&!keyboard)return;
      panel.hidden=false;
      chooseTrack.hidden=true;
      panel.dataset.page=id==='packing'?'gifts':id;
      panel.scrollTop=0;
      if(!keyboard&&id==='tv'){
        panel.className='keyboard-panel';
      }
      const close=button('×',()=>{
        if(id==='packing'){ui.go('writing');return;}
        if(id==='desk'){ui.go('writing');return;}
        if(id==='tree'){ui.show('tree');return;}
        // Keep unfinished text and file selections when reopening in place.
        folded=id;
        panel.hidden=true;
        paint();instructions();
        (id==='record'?chooseTrack:room).focus({preventScroll:true});
      });
      close.className='fold';
      close.setAttribute('aria-label',id==='tree'?'收起祝福':'关闭面板');
      panel.append(close);
      handler(ui,panel);
      instructions();
    },
    activate(id){
      const current=scene.current();
      if(ui.saving)return;
      if(current==='hang')return;
      if(folded===current&&id===current){ui.show(current,true);return;}
      if(current==='writing'&&id==='writing')return;
      if(current==='tree'&&id==='tree'){ui.show('tree',panel.hidden);return;}
      if(current==='tv'&&id==='tv'){scene.tapeTV.openAlbum(ui);return;}
      if(current==='record'&&id==='record'){instructions();return;}
      if(id===current&&id==='desk')return;
      if(!id||id===current){
        if(current==='tree'&&!panel.hidden)ui.show('tree');
        else if(current!=='overview')ui.go('overview');
        return;
      }
      ui.go(id);
    },
    dialog(title,{photo=true}={}){
      document.querySelector('#content-dialog')?.remove();
      const d=el('dialog',null,{id:'content-dialog'});
      const close=button('×',()=>d.close());
      close.className='fold';close.setAttribute('aria-label','合上');
      d.append(close);
      if(photo){
        const shutter=document.querySelector('#snow-shot');
        const camera=shutter.cloneNode(true);
        camera.removeAttribute('id');
        camera.className='dialog-camera';
        camera.hidden=false;
        camera.onclick=event=>{event.stopPropagation();shutter.click();};
        d.append(camera);
      }
      d.append(el('h2',title));document.body.append(d);
      d.addEventListener('close',()=>d.remove(),{once:true});
      d.onclick=e=>{
        if(e.target!==d)return;
        const r=d.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
      };
      d.showModal();return d;
    },
    readCard(card){
      const d=ui.dialog(card.name+' 的贺卡');
      const source=nodes.find(n=>!n.gift&&n.item.id===card.id)?.node;
      showPostcard(d,card,source);
    }
  };
  const editor=roomEditor(ui,scene,room,saved=>{
    draw();
    const current=scene.current();
    if(current==='placing')ui.updateGifts();
    if(saved&&current==='gifts'&&!panel.hidden)ui.show('gifts');
    if(saved&&current==='tree'&&!panel.hidden)ui.show('tree',true);
    instructions();
    ui.refresh(false).catch(()=>{});
  });
  ui.edit=editor.start;
  window.v1UI=ui;
  function instructions(){
    const current=scene.current();
    const playing=window.v32Record?.state(),tape=scene.tapeTV?.state();
    const tips={
      placing:ui.saving?'正在放好礼物…':ui.giftSlot==null?'拖到树下空地或礼盒上':
        scene.giftBase(ui.giftSlot)!=null?'已叠放 · 点右上角确认送出':'拖动礼盒 · 点右上角确认送出',
      window:'拖动环顾窗外雪景',overview:introDone?'':'拖动环顾 · 点击物件走近',writing:'',
      hearth:'拖动环顾 · 点空白处返回',tree:panel.hidden?'点卡读祝福 · 点树'+(ui.data?.role==='owner'?'邀请朋友':'查看全部')+' · 点空白返回':'',
      hang:ui.saving?'正在挂好贺卡…':ui.spot?'点树枝换位 · 右上角确认':'点树枝选位置',
      record:playing?.phase!=='idle'?'换片中…':'',
      tv:tape?.phase==='inserting'?'正在放入录像带…':tape?.phase==='ejecting'?'正在退带…':tape?.phase==='playing'?'点电视管理相册 · 点带仓退带':'点录像带播放 · 点电视管理相册'
    };
    hint.textContent=tips[current]||'';
    hint.hidden=!hint.textContent||blocked||scene.moving()||(!panel.hidden&&!panel.classList.contains('keyboard-panel'));
    
    if(current==='hang'&&!ui.saving)hint.textContent+=' · 点树外修改';
  }
  function deny(error){
    blocked=true;ui.giftDraft=null;ui.data=null;ui.draft=null;ui.spot=null;
    room.inert=true;panel.hidden=true;hint.hidden=true;guide.hidden=true;
    document.querySelector('#content-dialog')?.remove();

    layer.replaceChildren();scene.syncGifts([]);scene.previewCard(null);scene.syncCards([]);
    const status=document.querySelector('#status');
    status.hidden=false;status.textContent=error.message+' ';
    status.append(el('a','回自己的小屋',{href:'/'}));
  }
  function draw(){
    const items=sample?[sample,...ui.data.items]:ui.data.items;
    layer.replaceChildren();nodes=[];scene.syncCards(items);
    for(const item of items){
      const b=button('',()=>ui.readCard(item));
      b.className='tree-item card attached'+(scene.hasCardMesh?.(item.id)?' world-card':'');
      b.setAttribute('aria-label',item.name+' 的贺卡');layer.append(b);nodes.push({node:b,item});
    }
    scene.syncGifts(ui.data.gifts);
    ui.data.gifts.forEach(gift=>{
      if(gift.slot>=15&&!gift.placement)return;
      const b=button('',()=>openGift(ui,gift));b.className='gift-item world-gift';
      b.setAttribute('aria-label',gift.name?gift.name+' 的礼物':'包装好的礼物');layer.append(b);
      nodes.push({node:b,item:gift,gift:true});
    });
    paint();
  }
  function positionCard(node,item,gift,id){
    const rect=!gift&&scene.cardBounds(id);
    const [x,y,w,h]=gift?scene.giftPoint(item.slot):rect||scene.project(item.x,item.y,gift,item.anchor);
    if(node===guide)hint.classList.toggle('above-card',y+(h||0)/2>.87);
    node.style.left=x*100+'%';node.style.top=y*100+'%';
    if(gift){
      const [gw,gh]=scene.giftSize(item.slot);
      node.style.width=Math.max(30,gw*.8)+'px';
      node.style.height=Math.max(30,gh*.74)+'px';
      node.hidden=x<0||x>1||y<0||y>1;
    }
    if(rect){
      node.style.width=Math.max(44,w*innerWidth)+'px';
      node.style.height=Math.max(44,h*innerHeight)+'px';
    }
    node.classList.toggle('on-branch',!!rect);
  }
  function paint(){
    editor.paint();
    if(ui.editing)return;
    const current=scene.current(),moving=scene.moving();
    chooseTrack.hidden=moving||current!=='record'||!panel.hidden||blocked;
    workbench.hidden=moving||current!=='writing'||blocked;
    glint.hidden=moving||current!=='writing'||blocked;
    if(!glint.hidden){
      const [x,y]=scene.deskPoint();
      glint.style.left=x*100+'%';glint.style.top=y*100+'%';
    }
    layer.hidden=moving||current==='outside';
    confirmCard.hidden=moving||current!=='hang'||blocked;
    confirmCard.disabled=!ui.spot||ui.saving;
    guide.hidden=confirmCard.hidden||!ui.spot;
    scene.previewCard(guide.hidden?null:ui.spot.anchor,ui.draft?.style);
    if(moving){panel.hidden=true;hint.hidden=true;return;}
    if(!guide.hidden){
      positionCard(guide,ui.spot,false,null);
    }
    if(current==='placing')positions.paint();
    for(const {node,item,gift} of nodes){
      node.hidden=gift?!['overview','gifts','tree'].includes(current):!['overview','tree'].includes(current);
      if(node.hidden)continue;
      positionCard(node,item,gift,item.id);
    }
  }
  const positions=giftPositions(ui,scene,room);
  ui.updateGifts=()=>{positions.update();instructions();};
  window.v1Scene={paint};
  addEventListener('hashchange',()=>location.reload());
  addEventListener('roomview',e=>{
    if(e.detail!=='overview')introDone=true;
    if(e.detail==='packing')scene.syncGifts(ui.data.gifts);
    if(e.detail!=='tree')toast.hidden=true;
    if(e.detail==='overview'&&ui.sentGift){
      ui.sentGift=false;
      ui.notice(ui.data.role==='owner'?'给自己的礼物已放在树下。':'礼物已放在树下，只有屋主能拆开。');
    }
    ui.show(e.detail,scene.keyboard());
  });
  for(const event of ['record-change','tape-tv-change'])canvas.addEventListener(event,instructions);
  addEventListener('keydown',e=>{
    if(ui.editing||e.key!=='Enter'||scene.current()!=='hang'||scene.moving()||e.target===guide||e.target===confirmCard)return;
    e.preventDefault();
    if(!ui.spot)ui.show('hang',true);else guide.click();
  });
  try{
    let result=await (scene.initialRoom??initialRoom());
    if(result.error)throw result.error;
    if(result.token!==new URLSearchParams(location.hash.slice(1)).get('invite'))result=await initialRoom();
    ui.room=result.room;
    window.arrival.stage(4);
    await ui.refresh(false,result.data);
  }catch(error){
    if(error.code!=='denied')throw error;
    deny(error);return;
  }
  if(scene.current()!=='outside')ui.show(scene.current());
  function poll(){
    if(!document.hidden&&!blocked&&!ui.saving&&!ui.editing)ui.refresh(false).catch(()=>{});
  }
  setInterval(poll,20000);
  addEventListener('focus',poll);
}


