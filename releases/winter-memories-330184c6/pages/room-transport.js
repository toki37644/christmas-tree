// Only versioned public assets go through this path. No API, cookies or invite URLs.
(() => {
  const mirror=globalThis.noelAssetMirror;
  const spec=globalThis.noelModelSpec;
  let preferred='',cache;
  const started=performance.now();
  const stats={local:0,mirror:0,cached:0};
  const cacheName='noel-v1-'+spec.dir.split('/').slice(-2)[0];
  if(mirror&&globalThis.isSecureContext){
    try{
      cache=caches.open(cacheName).catch(()=>null);
    }catch{}
  }
  async function read(path,size,notify,signal){
    const key=mirror?new URL(path,location.origin).href:path;
    const store=await cache;
    if(store){
      try{
        const hit=await store.match(key);
        if(hit){
          const b=await hit.arrayBuffer();
          if(b.byteLength===size){stats.cached++;return b;}
          await store.delete(key);
        }
      }catch{}
    }
    const abort=new AbortController();
    const cancel=()=>abort.abort();
    signal?.addEventListener('abort',cancel,{once:true});
    async function request(origin){
      const controller=new AbortController();
      const stop=()=>controller.abort();
      abort.signal.addEventListener('abort',stop,{once:true});
      let timer;
      function reset(){clearTimeout(timer);timer=setTimeout(stop,18000);}
      try{
        if(signal?.aborted||abort.signal.aborted)throw Error('Canceled');
        reset();
        const url=origin?new URL(path,origin).href:key;
        const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!res.ok)throw Error('Asset '+res.status);
        const reader=res.body?.getReader?.();
        const block=reader?new Uint8Array(size):new Uint8Array(await res.arrayBuffer());
        let at=reader?0:block.length;
        while(reader){
          reset();
          const {done,value}=await reader.read();
          if(done)break;
          block.set(value,at);at+=value.length;
          notify?.(at);
        }
        if(at!==size)throw Error('Incomplete asset');
        return {block,origin};
      }finally{
        clearTimeout(timer);
        abort.signal.removeEventListener('abort',stop);
      }
    }
    try{
      const route=preferred;
      const main=request(route);
      let winner;
      if(!mirror||!Promise.any)winner=await main;
      else{
        let alarm;
        const delayed=new Promise(resolve=>{
          alarm=setTimeout(resolve,path.endsWith('/00.bin')?350:2600);
          main.catch(resolve);
        }).then(()=>{
          if(abort.signal.aborted)throw Error('Finished');
          return request(route?'':mirror);
        });
        try{winner=await Promise.any([main,delayed]);}
        finally{clearTimeout(alarm);}
      }
      preferred=winner.origin;
      stats[preferred?'mirror':'local']++;
      store?.put(key,new Response(winner.block)).catch(()=>{});
      return winner.block.buffer;
    }finally{
      cancel();signal?.removeEventListener('abort',cancel);
    }
  }
  globalThis.noelPublicAsset=read;
  globalThis.noelMediaURL=path=>new URL(path,preferred||location.origin).href;
  globalThis.noelRouteStats=stats;
  if(spec.gzip&&!globalThis.DecompressionStream)return;
  const {dir,sizes,original,gzip}=spec;
  const total=sizes.reduce((a,b)=>a+b,0);
  const partial=sizes.map(()=>0),parts=[];
  const stop=new AbortController();
  let next=0;
  function update(i,n){
    partial[i]=Math.max(partial[i],n);
    const pct=Math.floor(partial.reduce((a,b)=>a+b,0)*100/total);
    globalThis.noelProgress=pct>=100?'正在解压小屋…':'正在下载小屋 · '+pct+'%';
    globalThis.arrival?.progress(globalThis.noelProgress);
  }
  async function pool(){
    while(next<sizes.length){
      const i=next++,path=dir+String(i).padStart(2,'0')+'.bin';
      for(let attempt=0;attempt<2;attempt++){
        try{
          parts[i]=await read(path,sizes[i],n=>update(i,n),stop.signal);
          update(i,sizes[i]);break;
        }catch(e){if(attempt||stop.signal.aborted)throw e;}
      }
    }
  }
  globalThis.noelRoomModel=Promise.all(Array.from({length:Math.min(6,sizes.length)},pool)).then(async()=>{
    const blob=new Blob(parts);
    const data=gzip?await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():await blob.arrayBuffer();
    if(data.byteLength!==original||new DataView(data).getUint32(0,true)!==0x46546c67)throw Error('Invalid model');
    globalThis.noelModelTiming={bytes:total,files:sizes.length,ms:Math.round(performance.now()-started)};
    return data;
  }).catch(e=>{
    stop.abort();console.warn('Model unavailable',e);
    return {arrivalMessage:'小屋下载中断，点重试继续下载。'};
  });
})();
