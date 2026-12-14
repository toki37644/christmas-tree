import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,mkdtemp,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const origin=process.env.CHRISTMAS_PREVIEW_URL || 'http://127.0.0.1:8842';
async function until(fn,label,ms=25000){const end=Date.now()+ms;while(Date.now()<end){const r=await fn();if(r)return r;await delay(120);}throw Error(label);}
await mkdir('review',{recursive:true});
const profile=await mkdtemp(join(tmpdir(),'christmas-v12-smoke-'));
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-extensions','--enable-webgl','--ignore-gpu-blocklist','--use-angle=d3d11','--enable-unsafe-swiftshader','--mute-audio','about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
try{
 const port=await until(async()=>{try{return (await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0];}catch{return null;}},'Chrome failed to start');
 const target=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
 let num=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',({data})=>{const k=JSON.parse(data);if(k.id){const p=pending.get(k.id);if(!p)return;pending.delete(k.id);k.error?p.reject(Error(k.error.message)):p.resolve(k.result);}else if(k.method==='Runtime.exceptionThrown')errors.push(k.params.exceptionDetails.exception?.description);});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++num;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value;};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable'); if(process.env.DEPLOY_DIAG)ws.addEventListener('message',({data})=>{const e=JSON.parse(data); if(e.method==='Network.responseReceived')console.log(e.params.response.status,e.params.response.url); if(e.method==='Network.loadingFailed')console.log(e.params.errorText);});
 const width=Number(process.argv[2]||390),height=Number(process.argv[3]||844);
 const mobile=process.argv[4]!=='desktop', alt=process.argv.includes('altOverview'), overviewOnly=process.argv.includes('overviewOnly'),extra=(alt?'&altOverview=1':'')+(process.argv.includes('publicSafe')?'&nobackdrop=1':'');
 await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile,screenOrientation:{type:mobile?'portraitPrimary':'landscapePrimary',angle:0}});
 await send('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:5});
 const vp=async()=>run('({w:innerWidth,h:innerHeight})');
 const show=async id=>{try{await until(()=>run("previewQA.state().current==="+JSON.stringify(id)+"&&!previewQA.state().transition"),'camera '+id,11000);}catch(e){console.error(await run('JSON.stringify(previewQA.state())'));throw e;}};
 const gesture=async(points,held)=>{const dispatch=(type,point)=>send('Input.dispatchTouchEvent',{type,touchPoints:point?[{x:point[0],y:point[1],id:7,radiusX:4,radiusY:4,force:.8}]:[]});await dispatch('touchStart',points[0]);for(const point of points.slice(1))await dispatch('touchMove',point);if(held)await held();await dispatch('touchEnd');};
 const tap=async(x,y)=>mobile?gesture([[x,y]]):(await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1}),await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1}));
 const screen=async name=>{const {data}=await send('Page.captureScreenshot',{format:'png'});if(process.argv.includes('publicSafe'))return;await writeFile('review/'+(mobile?'mobile':'desktop-tight')+'-'+width+(alt?'-alt':'')+'-'+name+'.png',Buffer.from(data,'base64'));};
 const prop=async id=>{
   const targets=await run('previewQA.targets()'); const t=targets[id];
   assert(t.hit===id &&t.uv.every(v=>v>.01&&v<.99),JSON.stringify({id,t}));
   assert(await run("document.elementFromPoint("+t.pixel.join(',')+")?.tagName==='CANVAS'"),'visible '+id);
   await tap(...t.pixel);await show(id);
 };
 const click=async selector=>{
   const point=await run('(()=>{let b=document.querySelector('+JSON.stringify(selector)+');b.scrollIntoView({block:"nearest"});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()');
   await tap(...point);
 };
 if(process.argv.includes('close')){
   await send('Page.navigate',{url:origin+'/?qa=1&close=1'});
   await until(()=>run("!!window.previewQA && previewQA.state().current==='overview' && !document.querySelector('#windowShot')").catch(()=>false),'direct desk',45000);
   await screen('direct');
   if(mobile){
     await gesture([[310,410],[230,410],[145,415],[40,415]]);
   }else{
     await send('Input.dispatchMouseEvent',{type:'mousePressed',x:width*.78,y:height*.5,button:'left',buttons:1,clickCount:1});
     for(let i=1;i<=8;i++)await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:width*(.78-.085*i),y:height*.5,button:'left',buttons:1});
     await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:width*.10,y:height*.5,button:'left',buttons:0,clickCount:1});
   }
   await delay(650);
   console.log('drag',await run('previewQA.state()'));
   assert(await run("previewQA.state().current==='overview' && previewQA.state().yaw>22"));
   await screen('drag');
   for(let i=0;i<18;i++)await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft'});
   await delay(200);
   await screen('left');
   assert(await run("previewQA.state().yaw < -35"));
   if(mobile){
     const touch=(type,points)=>send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))});
     await touch('touchStart',[[120,400],[260,400]]);
     await touch('touchMove',[[70,400],[310,400]]);
     await touch('touchEnd',[]);
   }else{
     await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:460,y:300,deltaX:0,deltaY:-120});
   }
   await until(()=>run('previewQA.state().zoom<.94'),'zoom',3000);
   console.log('zoom',await run('previewQA.state().zoom'));
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Home',code:'Home'});
   await delay(250);
   for(const id of ['tree','writing','record','tv','gifts']){
     await click('#directions [data-view="'+id+'"]');await show(id);
     console.log('direct',id,await run('previewQA.state().position'));
     await click('#overview');await show('overview');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS panorama drag, zoom and round trips');
 }else{
 const pixelB=process.argv.includes('pixelB');
 if(pixelB)ws.addEventListener('message',({data})=>{
   const e=JSON.parse(data);
   if(e.method==='Runtime.consoleAPICalled'&&e.params.type==='error')console.error(e.params.args.map(a=>a.value).join(' ').slice(0,1200));
 });
 const ascii=process.argv.includes('ascii');
 await send('Page.navigate',{url:origin+'/?qa=1&localview=1'+(pixelB?'&style=b':'')});
 if(ascii){
   await until(()=>run("!!window.arrival"),'loading');
   await screen('room-ascii-loading');
 }
 await until(()=>run("!!window.previewQA && !!window.v1UI?.data").catch(()=>false),'room ready',105000);
 if(process.env.DEPLOY_SPEED){
   const timings=await run('({payload:globalThis.noelModelTiming??null,roomMs:Math.round(performance.now()),canvas:!!document.querySelector("canvas")})');
   console.log('ROOM SPEED',JSON.stringify(timings));
   assert(timings.payload&&timings.payload.files>1&&timings.canvas,'Lossless segmented download is active');
 }

 assert(await run("!document.querySelector('#windowShot')"));
 assert.equal(await run("previewQA.mountedFir().exteriorDepth"),!process.argv.includes("publicSafe"),"Correct exterior variant loaded");
 const fit=await run('previewQA.roomFit()');
 console.log('dimensions',fit);
 assert(fit.shelfFit.parts>0 && fit.shelfFit.gap>.01);
 assert(Math.abs(fit.floor-.018)<.0001 && !fit.stand && fit.roof>5.7 && fit.windowHead>3.5);
 if(ascii||pixelB)await until(()=>run("!document.querySelector('#arrival')"),'entered',20000);
 const windowTour=process.argv.includes('windowTour');
 if(pixelB&&(process.argv.includes('ambient')||windowTour)&&!mobile){
   if(windowTour){
     await run(`(()=>{const times=window.tourFrames=[];function sample(t){times.push(t);if(t-times[0]<19000)requestAnimationFrame(sample)}requestAnimationFrame(sample)})()`);
     await delay(5500);
   }
   const clip=await run(`(async()=>{
     const stream=document.querySelector('#view canvas').captureStream(24);
     const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:4500000});
     const chunks=[];
     recorder.ondataavailable=e=>chunks.push(e.data);
     const done=new Promise((ok,fail)=>{recorder.onstop=ok;recorder.onerror=fail});
     recorder.start();
     const hold=ms=>new Promise(ok=>setTimeout(ok,ms));
     if(${windowTour}){
       await hold(2100);
       previewQA.move('writing');
       await hold(6500);
       previewQA.move('overview');
       await hold(3100);
     }else await hold(10000);
     recorder.stop();await done;
     stream.getTracks().forEach(t=>t.stop());
     const blob=new Blob(chunks,{type:'video/webm'});
     const reader=new FileReader();
     return new Promise((ok,fail)=>{reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=fail;reader.readAsDataURL(blob)});
   })()`);
   await writeFile(windowTour?'review/window-B.webm':'review/ambient-B.webm',Buffer.from(clip,'base64'));
   if(windowTour)console.log('Frame gaps',await run('tourFrames.slice(1).map((v,i)=>[Math.round(v-tourFrames[0]),Math.round(v-tourFrames[i])]).filter(p=>p[1]>100)'));
 }
 if(pixelB&&process.argv.includes('palette')){
   await run(`(()=>{const s=document.createElement('style');s.id='palette-preview';s.textContent='body *:not(#room):not(#view):not(#view canvas){visibility:hidden!important}';document.head.append(s)})()`);
   try{await screen('pixelB-palette');}
   finally{await run("document.querySelector('#palette-preview').remove()");}
 }
 const order=ascii?['overview','tree','gifts','record','tv','desk']:pixelB?['overview','tree','gifts','hearth','writing','desk']:['overview','tree','writing','desk','hang','gifts','record','tv','hearth'];
 for(const id of order){
   if(id!=='overview'){
     if(ascii){
       await click('#directions [data-view='+id+']');
     }else if(id==='desk'){
       const info=await run('previewQA.targets().desk');
       assert(info.hit==='desk',JSON.stringify(info));await tap(...info.pixel);
     }else{
       const moved=await run('previewQA.move('+JSON.stringify(id)+')');
       assert(moved||await run('previewQA.state().current==='+JSON.stringify(id)),JSON.stringify(await run('previewQA.state()')));
     }
     await show(id);
   }
   const live=await run('previewQA.live()');assert.equal(live.mode,'geometry');assert(live.depthBuffer[0]>1);
   if(ascii&&id!=='overview')assert(await run("!!document.querySelector('#feature-panel:not([hidden])[data-page="+id+"]')"));
   if(!ascii&&pixelB&&id==='gifts') await run("document.querySelector('#feature-panel').style.visibility='hidden'");
   await screen(ascii?'room-ascii-'+id:pixelB?'pixelB-'+id:id);
   if(pixelB&&id==='gifts') await run("document.querySelector('#feature-panel').style.visibility=''");
   assert.equal(await run('previewQA.stats().error'),0,'WebGL '+id);
   const cam=await run('previewQA.shotInfo('+JSON.stringify(id)+')');
   assert(cam.fov<105);
   if(id==='tree'||id==='overview'){
     const bounds=await run('previewQA.treeBounds()');
     console.log('bounds',id,bounds);
     assert(bounds.every(v=>v>0&&v<1),'whole tree');
     if(ascii)continue;
     if(pixelB&&id==='tree'){
       if(mobile){
         const pinch=(type,gap)=>send('Input.dispatchTouchEvent',{type,touchPoints:gap?[-1,1].map((sign,i)=>({x:width*(.5+sign*gap),y:height*.5,id:i+1})):[]});
         await pinch('touchStart',.14);await pinch('touchMove',.30);await pinch('touchEnd',0);
       }else for(let i=0;i<4;i++)await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:width*.5,y:height*.5,deltaX:0,deltaY:-120});
       await until(()=>run('previewQA.state().zoom<.55'),'zoomed tree',5000);
       await screen('pixelB-zoom');
       assert.equal(await run('previewQA.stats().error'),0,'zoomed tree');
       await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Home',code:'Home'});
       await delay(300);
     }
     if(pixelB&&id==='overview'){
       const drag=async(type,x)=>{
         const y=height*.48;
         if(mobile)await send('Input.dispatchTouchEvent',{type:['touchStart','touchMove','touchEnd'][type],touchPoints:type===2?[]:[{x,y,id:1}]});
         else await send('Input.dispatchMouseEvent',{type:['mousePressed','mouseMoved','mouseReleased'][type],x,y,button:'left',buttons:type===2?0:1,clickCount:1});
       };
       await drag(0,width*.50);
       const angles=[];
       for(const [i,u] of [.45,.39,.32,.26,.31,.39,.48,.56,.64,.72].entries()){
         await drag(1,width*u);await delay(55);
         angles.push(await run('previewQA.state().yaw'));
         if([1,2,3,6,9].includes(i))await screen('pixelB-pan-'+i);
       }
       await drag(2,width*.72);
       assert(Math.max(...angles)>6&&Math.min(...angles)<-6);
       assert.equal(await run('previewQA.stats().error'),0);
       console.log('PASS panorama',angles);
       await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Home',code:'Home'});
       await delay(300);
     }
   }
   if(pixelB&&id!=='desk')continue;
   if(!pixelB){
   const pixels=await run("document.querySelector('#scene').toDataURL().split(',')[1]");
   await writeFile('review/view-'+id+'-'+(mobile?'portrait':'landscape')+'.png',Buffer.from(pixels,'base64'));
   }

   if(id==='desk'&&process.argv.includes('card')){
     await run("document.querySelector('#feature-panel input').value='冬日';document.querySelector('#feature-panel textarea').value='一张真实挂在枝头的测试卡'");
     await click('.wax');await show('hang');
     const branch=await run("(()=>{for(let y=innerHeight*.28;y<innerHeight*.68;y+=14)for(let x=innerWidth*.37;x<innerWidth*.63;x+=11)if(previewQA.pick(x,y)==='tree'&&document.elementFromPoint(x,y)?.tagName==='CANVAS')return [x,y]})()");
     assert(branch,'physical tree branch visible');
     await tap(...branch);await until(()=>run('!!v1UI.spot'),'visible branch attached',3500);
     assert((await run('v1UI.spot.anchor')).startsWith('branch-v1-m33-'));
     await click('.placement-preview');await show('tree');
     assert.equal(await run('previewQA.savedCardCount()'),1);
     if(pixelB){
       assert.equal(await run('previewQA.stats().error'),0);
     }
     await screen(ascii?'room-ascii-saved':pixelB?'pixelB-saved':'saved');
     if(pixelB){
       await click('.world-card');
       if(ascii)await screen('room-ascii-read');
       assert(await run("document.querySelector('#content-dialog')?.textContent.includes('一张真实挂在枝头的测试卡')"));
     }
     console.log('PASS desk wax, new branch, saved 3D card');
   }
   if(id==='record'){
     const t=await run('v32Record.testTargets()');
     console.log('RECORD: sleeve and platter visible');
     const rec=t.records.find(q=>q.hit&&q.pixel[0]>20&&q.pixel[0]<width-20);
     assert(rec&&t.discHit);
     await tap(...rec.pixel);await until(()=>run("v32Record.state().phase==='held'"),'record held',5000);
     await tap(...t.disk);await until(()=>run('v32Record.state().playing>=0'),'record playing',5000);
   }
   if(id==='tv'){
     const t=await run('previewQA.tapeTV.targets()');
     console.log('TV',JSON.stringify(t));
     assert(t.cassette.hit==='tape-cassette'&&t.deck.hit==='tape-deck');
     await tap(...t.cassette.pixel);await until(()=>run("previewQA.tapeTV.state().phase==='held'"),'VHS held',5000);
     await tap(...t.deck.pixel);await until(()=>run("previewQA.tapeTV.state().phase==='playing'"),'TV playing',5000);
     await screen('tv-playing');
   }
   console.log(id,JSON.stringify(await run('previewQA.live()')),JSON.stringify(await run('previewQA.state().position')));
 }
 assert.deepEqual(errors,[]);
 assert(await run("!performance.getEntriesByType('resource').some(r=>/cycles-plate/i.test(r.name))"),'no room plates loaded');

 }
}catch(e){
 console.error(e.message);if(ws)try{let box=await new Promise((resolve,reject)=>{ws.addEventListener('message',({data})=>{let a=JSON.parse(data);if(a.id===900000)resolve(a.result);});ws.send(JSON.stringify({id:900000,method:'Runtime.evaluate',params:{expression:"[window.previewError,document.body.innerText,window.previewQA?.state().current,window.v1UI?.spot]",returnByValue:true}}))});console.log(box.result.value)}catch{}
 throw e;
}finally{ws?.close();chrome.kill();}




