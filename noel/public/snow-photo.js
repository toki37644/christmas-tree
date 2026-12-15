function withPaper(frame){
  const paper=document.createElement('canvas');
  const edge=Math.round(Math.min(frame.width,frame.height)*.055);
  paper.width=frame.width+2*edge;
  paper.height=frame.height+4*edge;
  const ctx=paper.getContext('2d');
  ctx.fillStyle='#fffefa';
  ctx.fillRect(0,0,paper.width,paper.height);
  ctx.drawImage(frame,edge,edge);
  const logo=document.querySelector('#directions [data-view="overview"]').textContent.trim();
  const size=Math.round(edge*1.08);
  ctx.font=size+'px Zpix, monospace';
  ctx.letterSpacing=Math.round(size*.09)+'px';
  ctx.fillStyle='#191a19';
  const bounds=ctx.measureText(logo);
  const x=(paper.width+bounds.actualBoundingBoxLeft-bounds.actualBoundingBoxRight)/2;
  const y=frame.height+edge*2.5+(bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)/2;
  ctx.fillText(logo,Math.round(x),Math.round(y));
  return paper;
}

export function installCamera(canvas,expose,restore){
  const shutter=document.querySelector('#snow-shot');
  const dialog=document.querySelector('#snow-print');
  const image=dialog.querySelector('img'),save=dialog.querySelector('a');
  const border=dialog.querySelector('input');
  let urls=[];
  function selectPrint(){
    image.src=save.href=urls[border.checked?1:0];
  }
  border.onchange=selectPrint;
  function release(){
    for(const url of urls)URL.revokeObjectURL(url);
    urls=[];
    image.removeAttribute('src');
    save.removeAttribute('href');
  }
  dialog.addEventListener('close',release);
  shutter.onclick=async()=>{
    shutter.disabled=true;
    try{
      // Snapshot before the next animation frame clears the WebGL buffer.
      const frame=document.createElement('canvas');
      frame.width=canvas.width;
      frame.height=canvas.height;
      try{
        expose();
        frame.getContext('2d').drawImage(canvas,0,0);
      }finally{restore();}
      const pending=Promise.all([frame,withPaper(frame)].map(print=>
        new Promise(resolve=>print.toBlob(resolve,'image/png'))));
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated';
        canvas.after(frame);
        try{
          await frame.animate([
            {filter:'brightness(1.32) contrast(1.24)'},
            {filter:'brightness(1) contrast(1)'}
          ],{duration:180,easing:'ease-out',fill:'both'}).finished;
        }finally{frame.remove();}
      }
      const prints=await pending;
      if(prints.some(blob=>!blob))throw Error('PNG encoding failed');
      urls=prints.map(blob=>URL.createObjectURL(blob));
      save.download='Noel-'+Date.now()+'.png';
      selectPrint();
      await image.decode();
      dialog.showModal();
    }catch(error){
      release();
      console.error(error);
      alert('照片未能生成，请再拍一次。');
    }finally{shutter.disabled=false;}
  };
}
