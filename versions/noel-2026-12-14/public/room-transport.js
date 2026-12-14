/* Starts the lossless public model download before the Three.js graph resolves. */
(() => {
  const {dir,sizes,original,gzip}=globalThis.noelModelSpec;
  if(!AbortSignal.any||!AbortSignal.timeout||(gzip&&!globalThis.DecompressionStream))return;
  const mark=performance.now();
  const bytes=new Uint8Array(sizes.reduce((a,b)=>a+b,0));
  const offsets=sizes.map((_,i)=>sizes.slice(0,i).reduce((a,b)=>a+b,0));
  let next=0,received=0;
  const update=(pct)=>{
    const status=document.getElementById('status');
    if(status&&!status.hidden&&!status.dataset.failure)status.textContent=pct==null?'正在重试房间模型…':pct===100?'正在打开 3D 小屋…':'正在加载 3D 小屋 · '+pct+'%';
  };
  const stop=new AbortController();
  const load=async(i)=>{
    for(let attempt=0;attempt<3;attempt++){
      if(stop.signal.aborted)throw Error('Canceled');
      try{
        const timed=AbortSignal.timeout(18000);
        const signal=AbortSignal.any([timed,stop.signal]);
        const url=dir+String(i).padStart(2,'0')+'.bin';
        const res=await fetch(url,{signal,cache:attempt?'reload':'default'});
        if(!res.ok)throw Error('Part '+i+': '+res.status);
        const block=new Uint8Array(await res.arrayBuffer());
        if(block.byteLength!==sizes[i])throw Error('Incomplete model part '+i);
        bytes.set(block,offsets[i]);
        received+=block.byteLength;
        update(Math.min(100,Math.floor(100*received/bytes.length)));
        return;
      }catch(error){
        if(attempt===2||stop.signal.aborted)throw error;
        await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));
      }
    }
  };
  const pool=async()=>{while(next<sizes.length)await load(next++);};
  globalThis.noelRoomModel=Promise.all(Array.from({length:Math.min(6,sizes.length)},pool)).then(async()=>{
    const data=gzip?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes.buffer;
    if(data.byteLength!==original||new DataView(data).getUint32(0,true)!==0x46546c67)throw Error('Invalid reconstructed model');
    globalThis.noelModelTiming={bytes:bytes.length,files:sizes.length,ms:Math.round(performance.now()-mark)};
    return data;
  }).catch((error)=>{
    stop.abort(); update(null); console.warn('Model segment fallback',error); return null;
  });
})();
