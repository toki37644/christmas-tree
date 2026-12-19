import {api,el,button} from './api.js';
import {layoutGifts,freePosition,makePose} from './gift-layout.js';

export function roomEditor(ui,scene,room,restore){
  const entry=button('',()=>start(scene.current()==='placing'?'gift':'card'));
  entry.className='edit-entry';
  room.append(entry);
  let reposition;
  function paint(){
    if(ui.editing){reposition?.();return;}
    const view=scene.current(),gift=view==='placing';
    entry.hidden=scene.moving()||ui.saving||!['tree','hang','placing'].includes(view);
    if(!entry.hidden)entry.textContent=gift?'编辑礼物':'编辑贺卡';
  }
  function start(kind){
    if(ui.editing||ui.saving||scene.moving()||!ui.data)return;
    const gift=kind==='gift',label=gift?'礼物':'贺卡';
    const source=gift?ui.data.gifts:ui.data.items;
    if(!source.some(i=>i.editable)){
      ui.notice('还没有可编辑的'+label+'。');return;
    }
    ui.editing=true;
    const version=ui.data.version;
    let list=structuredClone(source),selected=null,drag=null,busy=false;
    const dialog=el('dialog',null,{id:'room-editor'});
    dialog.setAttribute('aria-label','编辑'+label);
    const stage=el('div',null,{className:'edit-stage'});
    const bar=el('div',null,{className:'edit-bar'});
    const status=el('span','选中'+label+'后拖动换位');
    status.setAttribute('role','status');
    const cancel=button('取消',()=>exit(false));
    const done=button('完成',save);
    const next=button(gift?'下一件':'下一张',()=>{
      const choices=list.filter(i=>i.editable);
      select(choices[(choices.indexOf(selected)+1)%choices.length]);
    });
    const flip=button('翻面',()=>{selected.flipped=Number(!selected.flipped);render();});
    const remove=button('移除',()=>{
      if(supporting())return;
      if(!window.confirm('确定移除这'+(gift?'份礼物':'张贺卡')+'吗？点击「完成」后生效。'))return;
      list=list.filter(i=>i!==selected);
      selected=null;render();
      status.textContent='已移除 · 取消可恢复';
    });
    bar.append(cancel,next,flip,remove,done);
    dialog.append(stage,status,bar);
    document.body.append(dialog);
    dialog.oncancel=e=>{e.preventDefault();exit(false);};
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    scene.previewCard(null);
    function select(item){
      selected=item;
      flip.disabled=remove.disabled=!selected;
      next.disabled=!list.some(i=>i.editable);
      for(const b of stage.children)b.setAttribute('aria-pressed',String(b.item===selected));
      status.textContent=item?(item.flipped?'背面':'正面')+' · 拖动换位':'选中'+label+'后拖动换位';
    }
    function supporting(){
      if(!gift)return false;
      const covered=[...layoutGifts(list).poses.values()].some(p=>p.base===selected.slot);
      if(covered)status.textContent='请先移开上方的礼物';
      return covered;
    }
    function render(){
      if(gift)scene.syncGifts(list);else scene.syncCards(list);
      stage.replaceChildren();
      for(const item of list){
        if(!item.editable)continue;
        const b=button('',()=>select(item));
        b.item=item;
        b.setAttribute('aria-label',(item.name||'我')+'的'+label);
        b.onpointerdown=e=>{
          if(!e.isPrimary||e.button!==0||busy)return;
          select(item);
          drag={id:e.pointerId,x:e.clientX,y:e.clientY,item};
          b.setPointerCapture(e.pointerId);
        };
        b.onlostpointercapture=b.onpointercancel=()=>{drag=null;};
        b.onpointermove=e=>{
          if(!drag||drag.id!==e.pointerId||busy||selected!==item)return;
          if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
          if(gift){
            if(supporting())return;
            const {poses}=layoutGifts(list);
            poses.delete(item.slot);
            const p=makePose(item.slot,item.wrap,{x:0,z:0,base:null},poses);
            const target=scene.giftTarget(e.clientX,e.clientY,poses,(p.y+p.top+p.scale*.24)/2);
            const at=target&&freePosition(item.slot,item.wrap,poses,target.x,target.z,target.base);
            if(!at){status.textContent='这里放不下，请换个位置';return;}
            item.placement=at;scene.syncGifts(list);
          }else{
            const at=scene.place(e.clientX,e.clientY);
            if(!at){status.textContent='请拖到看得见的树枝上';return;}
            if(list.some(i=>{
              if(i===item)return false;
              const [x,y]=scene.project(i.x,i.y,false,i.anchor);
              return i.anchor===at.anchor||Math.hypot(x*innerWidth-e.clientX,y*innerHeight-e.clientY)<34;
            })){status.textContent='这里已有贺卡，请换根树枝';return;}
            Object.assign(item,at);scene.syncCards(list);
          }
          status.textContent='已调整位置 · 完成后保存';
          reposition();
        };
        stage.append(b);
      }
      select(selected);
      reposition();
    }
    reposition=()=>{
      for(const b of stage.children){
        const i=b.item;
        const [x,y,w,h]=gift?scene.giftPoint(i.slot):scene.cardBounds(i.id)||scene.project(i.x,i.y,false,i.anchor);
        const [width,height]=gift?scene.giftSize(i.slot):[w*innerWidth,h*innerHeight];
        Object.assign(b.style,{left:x*100+'%',top:y*100+'%',width:Math.max(44,width||0)+'px',height:Math.max(44,height||0)+'px'});
      }
    };
    function exit(saved){
      if(busy)return;
      dialog.close();dialog.remove();
      ui.editing=false;reposition=null;
      restore(saved);
    }
    async function save(){
      const changes=[];
      for(const original of source){
        if(!original.editable)continue;
        const id=original.id,item=list.find(i=>i.id===id);
        if(!item){changes.push({id,remove:true});continue;}
        if(JSON.stringify(item)===JSON.stringify(original))continue;
        const {x,y,anchor,placement,flipped}=item;
        changes.push({id,flipped:!!flipped,...(gift?{placement}:{x,y,anchor})});
      }
      if(!changes.length){exit(false);return;}
      busy=ui.saving=true;bar.inert=stage.inert=true;
      status.textContent='保存中…';
      let result;
      try{result=await api('room.edit',{room:ui.room,kind,changes,version});}
      catch(e){
        status.textContent=({changed:'小屋有更新，请取消后重新编辑',occupied:'位置已被占用，请调整',forbidden:'只能编辑自己放置的物品'})[e.code]||e.message;
        return;
      }finally{busy=ui.saving=false;bar.inert=stage.inert=false;}
      ui.data[gift?'gifts':'items']=list;
      ui.data.version=result.version;
      exit(true);ui.notice(label+'已保存');
    }
    dialog.showModal();
    render();
  }
  return {paint,start};
}
