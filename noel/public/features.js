import {record} from './record-interaction.js';
import {api,el,button,initialRoom} from './api.js';
import {tree} from './tree.js';
import {cards,commitCard} from './cards.js';
import {gifts,openGift} from './gifts.js';

export async function mount(scene){
  const room=document.querySelector('#room'),canvas=document.querySelector('#scene');
  const layer=el('div',null,{id:'tree-content'}),panel=el('section',null,{id:'feature-panel',hidden:true});
  const hint=document.querySelector('#hint'),toast=el('p',null,{id:'feature-notice',hidden:true});
  const guide=button('',()=>commitCard(ui));
  // Touch browsers can synthesize a click on the card that appeared under
  // the finger during the branch tap. Require a new press on the card.
  let pressedGuide=false;
  guide.addEventListener('pointerdown',()=>{pressedGuide=true;});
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
  room.append(layer,panel,guide,glint);document.body.append(toast);
  let timer,nodes=[],version=0,blocked=false,folded=null;
  const ui={room:null,data:null,invite:null,draft:null,spot:null,saving:false,
    go(id){
      if(!scene.go(id)&&scene.current()!==id)ui.notice('这个镜头暂时无法进入，请先回到全景。');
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
        if(request!==version||blocked)return;
        const changed=JSON.stringify(data)!==JSON.stringify(ui.data);
        ui.data=data;
        if(changed)draw();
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
        panel.classList.toggle('keyboard-panel',!keyboard&&(id==='tv'||id==='record'));
        paint();instructions();
        return;
      }
      folded=null;
      panel.className='';
      panel.replaceChildren();
      panel.hidden=true;
      paint();instructions();
      if(!ui.data)return;
      if(id==='hang'){
        if(keyboard&&!ui.spot){
          ui.spot=scene.suggestSpot();
          if(ui.spot){paint();instructions();guide.focus();}
        }
        return;
      }
      const handler={desk:cards,tree,gifts,tv:scene.tapeTV.panel,record}[id];
      if(!handler)return;
      if(id==='tree'&&!keyboard)return;
      panel.hidden=false;
      panel.dataset.page=id;
      if(!keyboard&&(id==='tv'||id==='record')){
        panel.className='keyboard-panel';
      }
      const close=button('×',()=>{
        if(id==='tree'){ui.show('tree');return;}
        // Keep unfinished text and file selections when reopening in place.
        folded=id;
        panel.hidden=true;
        paint();instructions();
        room.focus({preventScroll:true});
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
      if(current==='tv'&&id==='tv'){panel.querySelector('input[type=file]')?.click();return;}
      if(current==='record'&&id==='record'){instructions();return;}
      if(id===current&&id==='desk')return;
      if(!id||id===current){
        if(current==='tree'&&!panel.hidden)ui.show('tree');
        else if(current!=='overview')ui.go('overview');
        return;
      }
      ui.go(id);
    },
    dialog(title){
      document.querySelector('#content-dialog')?.remove();
      const d=el('dialog',null,{id:'content-dialog'});
      const close=button('×',()=>d.close());
      close.className='fold';close.setAttribute('aria-label','合上');
      // A modal makes the room controls inert. Keep the shutter in its focus scope.
      const shutter=document.querySelector('#snow-shot');
      const camera=shutter.cloneNode(true);
      camera.removeAttribute('id');
      camera.className='dialog-camera';
      camera.hidden=false;
      camera.onclick=event=>{
        event.stopPropagation();
        shutter.click();
      };
      d.append(close,camera,el('h2',title));document.body.append(d);
      d.addEventListener('close',()=>d.remove(),{once:true});
      d.onclick=e=>{
        const r=d.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
      };
      d.showModal();return d;
    },
    readCard(card){
      const d=ui.dialog(card.name+' 的贺卡');
      d.append(el('p',card.message));
      if(ui.data.role==='owner'){
        const remove=button('移除这张卡',async()=>{
          if(!confirm('确定从树上移除这张贺卡吗？'))return;
          await api('item.remove',{room:ui.room,id:card.id});
          d.close();await ui.refresh();
        });
        d.append(remove);
      }
    }
  };
  window.v1UI=ui;
  function instructions(){
    const current=scene.current();
    const playing=window.v32Record?.state(),tape=scene.tapeTV?.state();
    const tips={
      overview:'拖动环顾 · 点击物件走近',writing:'点击信封写贺卡',
      hearth:'拖动环顾 · 点空白处返回',tree:panel.hidden?'点卡读祝福 · 点树'+(ui.data?.role==='owner'?'邀请朋友':'查看全部')+' · 点空白返回':'',
      hang:ui.saving?'正在挂好贺卡…':ui.spot?'点卡挂好 · 点树枝换位':'点树枝选位置',
      record:playing?.phase!=='idle'?'换片中…':(matchMedia('(hover:hover)').matches?'悬停试听，点击换碟':'轻点唱片换碟')+(playing?.playing>=0?'，点唱盘暂停':'，点唱盘播放'),
      tv:tape?.phase==='held'?'点带仓放入录像带':tape?.phase==='playing'?'点电视选本机照片，点带仓退带':'点电视上方的录像带，再点带仓播放'
    };
    hint.textContent=tips[current]||'';
    hint.hidden=!hint.textContent||blocked||scene.moving()||(!panel.hidden&&!panel.classList.contains('keyboard-panel'));
    
    if(current==='hang')hint.textContent+=' · 点树外修改';
  }
  function deny(error){
    blocked=true;ui.data=null;ui.draft=null;ui.spot=null;
    room.inert=true;panel.hidden=true;hint.hidden=true;guide.hidden=true;
    document.querySelector('#content-dialog')?.remove();

    layer.replaceChildren();scene.syncCards([]);
    const status=document.querySelector('#status');
    status.hidden=false;status.textContent=error.message+' ';
    status.append(el('a','回自己的小屋',{href:'/'}));
  }
  function draw(){
    layer.replaceChildren();nodes=[];scene.syncCards(ui.data.items);
    for(const item of ui.data.items){
      const b=button('',()=>ui.readCard(item));
      b.className='tree-item card attached'+(scene.hasCardMesh?.(item.id)?' world-card':'');
      b.setAttribute('aria-label',item.name+' 的贺卡');layer.append(b);nodes.push({node:b,item});
    }
    ui.data.gifts.forEach((gift,i)=>{
      const b=button('',()=>openGift(ui,gift));b.className='gift-item '+gift.wrap;
      b.setAttribute('aria-label',gift.name+' 的礼物');layer.append(b);
      nodes.push({node:b,item:{x:(i%5)/5,y:Math.floor(i/5)*.3},gift:true});
    });
    paint();
  }
  function paint(){
    const current=scene.current(),moving=scene.moving();
    glint.hidden=moving||current!=='writing'||blocked;
    if(!glint.hidden){
      const [x,y]=scene.envelope();
      glint.style.left=x*100+'%';glint.style.top=y*100+'%';
    }
    layer.hidden=moving||current==='outside';
    guide.hidden=moving||current!=='hang'||!ui.spot;
    if(moving){panel.hidden=true;hint.hidden=true;return;}
    if(!guide.hidden){
      const [x,y]=scene.project(ui.spot.x,ui.spot.y,false,ui.spot.anchor);
      guide.style.left=x*100+'%';guide.style.top=y*100+'%';
    }
    for(const {node,item,gift} of nodes){
      node.hidden=gift?!['overview','gifts','tree'].includes(current):!['overview','tree'].includes(current);
      if(node.hidden)continue;
      const [x,y]=scene.project(item.x,item.y,gift,item.anchor);
      node.style.left=x*100+'%';node.style.top=y*100+'%';
    }
  }
  window.v1Scene={paint};
  addEventListener('hashchange',()=>location.reload());
  addEventListener('roomview',e=>{if(e.detail!=='tree')toast.hidden=true;ui.show(e.detail,scene.keyboard());});
  for(const event of ['record-change','tape-tv-change'])canvas.addEventListener(event,instructions);
  addEventListener('keydown',e=>{
    if(e.key!=='Enter'||scene.current()!=='hang'||scene.moving()||e.target===guide)return;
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
    if(!document.hidden&&!blocked&&!ui.saving)ui.refresh(false).catch(()=>{});
  }
  setInterval(poll,20000);
  addEventListener('focus',poll);
}


