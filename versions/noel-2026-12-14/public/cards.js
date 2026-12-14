import {api,el,button,field} from './api.js';

export function cards(ui,panel){
  const art=el('canvas',null,{className:'letter-art'});
  art.setAttribute('aria-hidden','true');
  panel.append(art,el('h2','写贺卡'),el('p','挂上树后，进屋的朋友都能读到。'));
  requestAnimationFrame(()=>window.drawLetter(art));
  const message=field(panel,'祝福','textarea',ui.draft?.message??'');
  message.placeholder='愿这个冬天，…';
  const name=field(panel,'署名','text',ui.draft?.name??'');
  name.placeholder='你的名字';
  const save=()=>{
    ui.draft={name:name.value,message:message.value,key:ui.draft?.key??crypto.randomUUID()};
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
  message.focus({preventScroll:true});
}

export async function commitCard(ui){
  if(!ui.spot||!ui.draft||ui.saving)return;
  ui.saving=true;
  const {name,message,key}=ui.draft;
  try{
    await api('item.add',{room:ui.room,key,kind:'card',style:'card',name,message,...ui.spot});
    await ui.refresh(false);
    ui.draft=null;
    ui.spot=null;
    ui.go('tree');
    ui.notice('贺卡挂好了，点它就能读。');
  }finally{ui.saving=false;}
}
