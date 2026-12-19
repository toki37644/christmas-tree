export async function api(op, args = {}) {
  const r = await fetch('/api', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({op,token:new URLSearchParams(location.hash.slice(1)).get('invite'),...args})});
  const data = await r.json();
  if (!r.ok) throw Object.assign(new Error(data.error === 'denied' ? '邀请已撤销或无权进入，请向屋主索取新邀请。' : data.error === 'forbidden' ? '只有屋主可以进行此操作。' : r.status>=500?'暂时无法连接小屋，请稍后重试。':'没有保存成功，请检查内容后重试。'),{code:data.error});
  return data;
}
export function el(tag, text, attrs = {}) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  Object.assign(node, attrs);
  return node;
}
export function button(text, action) {
  const b = el('button', text, {type:'button'});
  b.onclick = async () => { b.disabled = true; try { await action(); } catch(e) { window.v1UI.notice(e.message); } finally { b.disabled = false; } };
  return b;
}
export function field(parent, label, type='text', value='') {
  const wrap=el('label', label), input=el(type==='textarea'?'textarea':'input', null, {value});
  if(type!=='textarea') input.type=type;
  input.maxLength=type==='textarea'?2000:60;
  wrap.append(input); parent.append(wrap); return input;
}
export async function upload(file) {
  if(!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>12*1024*1024) throw new Error('请选择 12 MB 内的 JPG、PNG 或 WebP 图片。');
  const bitmap = await createImageBitmap(file);
  try {
    const c=document.createElement('canvas');
    for(const limit of [1200,900,660,520]){
      const scale=Math.min(1,limit/Math.max(bitmap.width,bitmap.height));
      c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));
      c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);
      const encoded=c.toDataURL('image/png').split(',')[1];
      if(encoded.length<1850000)return encoded;
    }
    throw new Error('这张图片太大了，请换一张试试。');
  }finally{bitmap.close();}
}
export const imageURL=(room,id)=>`/image?room=${encodeURIComponent(room)}&id=${encodeURIComponent(id)}`;


// Resolve the session in parallel with 3D decoding. Keep the invite fixed
// across all three requests even if the URL changes during startup.
export async function initialRoom(){
  const token=new URLSearchParams(location.hash.slice(1)).get('invite');
  if(globalThis.noelCombinedEntry){
    const data=await api('room.enter',{token});
    return {room:data.id,data,token};
  }
  await api('session',{token});
  const {room}=await api(token?'invite.accept':'bootstrap',{token});
  const data=await api('room.read',{room,token});
  return {room,data,token};
}

export function placementConfirm(label,commit){
  const confirm=button('确认位置',commit);
  confirm.className='placement-confirm';
  confirm.setAttribute('aria-label',label);
  // A touch immediately after dragging can lose its compatibility click.
  // Confirm only a fresh tap released inside the button.
  let tap=null;
  confirm.onpointerdown=e=>{
    if(e.pointerType!=='touch'||!e.isPrimary)return;
    e.preventDefault();
    tap={id:e.pointerId,x:e.clientX,y:e.clientY};
    confirm.setPointerCapture(e.pointerId);
  };
  confirm.onpointercancel=confirm.onlostpointercapture=()=>{tap=null;};
  confirm.onpointerup=e=>{
    if(tap?.id!==e.pointerId)return;
    const start=tap;tap=null;
    if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<=10&&
       document.elementFromPoint(e.clientX,e.clientY)===confirm)confirm.click();
  };
  confirm.addEventListener('click',e=>{
    if(e.pointerType==='touch'&&e.detail)e.stopImmediatePropagation();
  },true);
  return confirm;
}
