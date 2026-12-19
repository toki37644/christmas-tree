import {el} from './api.js';

// Read the current order inside each write transaction so two tabs can append safely.
function openAlbum(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('noel-tv',1);
    request.onupgradeneeded=()=>{
      request.result.createObjectStore('photos',{keyPath:'id'});
      request.result.createObjectStore('playlist');
    };
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}
async function transact(edit){
  const db=await openAlbum();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(['photos','playlist'],edit?'readwrite':'readonly');
      const store=tx.objectStore('photos'),list=tx.objectStore('playlist');
      const request=list.get('order');
      let rows;
      tx.onabort=()=>reject(tx.error||new Error('相册已更改，请重新打开。'));
      tx.oncomplete=()=>resolve(rows);
      request.onsuccess=()=>{
        const ids=request.result||[];
        if(edit){
          if(!edit(ids,store)){tx.abort();return;}
          list.put(ids,'order');
        }
        rows=new Array(ids.length);
        ids.forEach((id,i)=>{
          const read=store.get(id);
          read.onsuccess=()=>{rows[i]=read.result;};
        });
      };
    });
  }finally{db.close();}
}

function raster(image,w,h,type='image/png'){
  const c=document.createElement('canvas');
  const scale=Math.min(1,w/image.width,h/image.height);
  c.width=Math.max(1,Math.round(scale*image.width));
  c.height=Math.max(1,Math.round(scale*image.height));
  const g=c.getContext('2d');
  g.imageSmoothingQuality='high';
  g.drawImage(image,0,0,c.width,c.height);
  return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(new Error()),type,.91));
}
async function prepare(file){
  if(file.size>=25*1024*1024||!file.type.startsWith('image/'))throw new Error();
  const image=await createImageBitmap(file);
  try{
    const blob=await raster(image,1280,1024);
    const thumb=await raster(image,320,256,'image/jpeg');
    return {id:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),blob,thumb};
  }finally{image.close();}
}

export function createAlbum(onChange){
  let rows=[],selected=null,busy=false,message='',refresh=()=>{};
  async function save(work){
    if(busy)return;
    busy=true;message='正在读取…';refresh();
    try{
      const result=await work();
      if(result){
        rows=result.rows;
        selected=result.selected||rows[0]?.id;
        message=result.message||'已保存到本机';
        onChange(rows);
      }
    }catch(error){
      message=error.name==='QuotaExceededError'?'本机空间不足，未保存。':
        error.message==='相册已更改，请重新打开。'?error.message:'无法读写本机相册，请检查浏览器存储权限。';
    }finally{busy=false;refresh();}
  }
  const load=()=>save(async()=>{
    const saved=await transact();
    return {rows:saved,selected:saved.some(r=>r.id===selected)?selected:null,message:'仅保存在此浏览器'};
  });
  load();
  function open(ui){
    const d=ui.dialog('电视相册');
    d.querySelector('.dialog-camera')?.remove();
    d.classList.add('tv-album');
    d.setAttribute('aria-label','电视相册');
    const grid=el('div',null,{className:'tv-grid'});
    const summary=el('div',null,{className:'tv-summary'});
    const count=el('span'),status=el('span');
    status.setAttribute('role','status');
    summary.append(count,status);
    const tools=el('div',null,{className:'tv-tools'});
    const file=el('input',null,{type:'file',accept:'image/*',hidden:true});
    let replaceId=null,confirming=false,rendered,urls=[];
    function choose(id){
      replaceId=id;file.multiple=!id;file.value='';file.click();
    }
    file.onchange=()=>{
      const files=Array.from(file.files),target=replaceId;
      if(!files.length)return;
      save(async()=>{
        const added=[];
        for(const [i,f] of files.entries()){
          message='正在处理 '+(i+1)+' / '+files.length;refresh();
          try{added.push(await prepare(f));}catch{/* Report invalid files together. */}
        }
        file.value='';
        if(!added.length){message='请选择小于 25 MB 的有效图片。';return;}
        const next=await transact((ids,store)=>{
          if(target){
            const i=ids.indexOf(target);
            if(i<0)return false;
            store.delete(target);ids[i]=added[0].id;
          }else ids.push(...added.map(item=>item.id));
          for(const item of added)store.add(item);
          return true;
        });
        const skipped=files.length-added.length;
        return {rows:next,selected:added[0].id,message:skipped?'已保存 '+added.length+' 张，跳过 '+skipped+' 张':undefined};
      });
    };
    function edit(delta){
      const id=selected;
      save(async()=>{
        const pos=rows.findIndex(r=>r.id===id);
        const next=await transact((ids,store)=>{
          const i=ids.indexOf(id);
          if(i<0)return false;
          if(!delta){ids.splice(i,1);store.delete(id);}
          else{
            if(!ids[i+delta])return false;
            [ids[i],ids[i+delta]]=[ids[i+delta],id];
          }
          return true;
        });
        return {rows:next,selected:delta?id:next[Math.min(pos,next.length-1)]?.id};
      });
    }
    function control(label,click,cls=''){
      const b=el('button',label,{type:'button',onclick:click,className:cls});
      tools.append(b);return b;
    }
    const add=control('＋ 添加照片',()=>choose(null),'tv-add');
    const prev=control('前移',()=>edit(-1));
    const next=control('后移',()=>edit(1));
    const replace=control('替换',()=>choose(selected));
    const remove=control('删除',()=>{confirming=true;refresh();});
    const cancel=control('取消',()=>{confirming=false;refresh();remove.focus();});
    const confirm=control('确认删除',()=>{confirming=false;edit(0);},'tv-remove');
    const release=()=>{urls.forEach(url=>URL.revokeObjectURL(url));urls=[];};
    d.append(summary,grid,tools,file);
    refresh=()=>{
      const i=rows.findIndex(r=>r.id===selected);
      count.textContent=rows.length?'第 '+(i+1)+' / '+rows.length+' 张':'0 张照片';
      status.textContent=confirming?'删除第 '+(i+1)+' 张照片？':message;
      const rebuild=rendered!==rows;
      if(rebuild){
        rendered=rows;release();grid.replaceChildren();
        if(!rows.length)grid.append(el('p','添加照片后，电视会自动循环播放。'));
        rows.forEach(({id,thumb},n)=>{
          const url=URL.createObjectURL(thumb);urls.push(url);
          const b=el('button',null,{type:'button'});
          b.setAttribute('aria-label','第 '+(n+1)+' 张照片');
          b.append(el('img',null,{src:url,alt:'',loading:'lazy'}),el('span',String(n+1).padStart(2,'0')));
          b.onclick=()=>{selected=id;confirming=false;refresh();};
          grid.append(b);
        });
      }
      grid.inert=busy;
      Array.from(grid.children).forEach((b,n)=>{if(rows.length)b.setAttribute('aria-pressed',String(n===i));});
      if(rebuild&&i>=0)grid.children[i].scrollIntoView({block:'nearest'});
      for(const b of tools.children)b.disabled=busy;
      add.hidden=confirming;
      prev.disabled=busy||i<=0;next.disabled=busy||i===rows.length-1;
      for(const b of [prev,next,replace,remove])b.hidden=confirming||i<0;
      confirm.hidden=cancel.hidden=!confirming;
    };
    d.addEventListener('close',()=>{release();refresh=()=>{};},{once:true});
    refresh();
    if(!busy)load();
  }
  return {open};
}
