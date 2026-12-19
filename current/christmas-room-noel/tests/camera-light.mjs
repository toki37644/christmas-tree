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
 const musicClick=async id=>{
   const point=await run("(()=>{const r=document.querySelector('#room-player').shadowRoot.getElementById('"+id+"').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
   await tap(...point);
 };
 const navigateRoom=async id=>{
   if(id==='record'){await musicClick('title');await musicClick('record');}
   else if(id==='desk'){
     await click('#directions [data-view=tree]');await show('tree');
     await click('#feature-panel[data-page=tree] button:not(.fold)');
   }else await click('#directions [data-view='+id+']');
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
   assert(await run("previewQA.state().yaw <= -21"));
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
     if(id==='writing')await run("previewQA.move('writing')");else await navigateRoom(id);
     await show(id);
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

 if(process.argv.includes('zones')){
   const lights=()=>run("Object.fromEntries([...document.querySelectorAll('[data-light]')].map(b=>[b.dataset.light,b.getAttribute('aria-pressed')==='true']))");
   await click('#light-controls .light-bar button');
   await click('#light-list [aria-controls=zones]');
   await delay(200);await screen('zones');
   await click('[data-light=main]');
   assert.equal((await lights()).main,false);
   await click('[data-light=leftWall]');
   const saved=await lights();
   assert.equal(await run("document.querySelector('#outside-lights').getAttribute('aria-pressed')"),'mixed');
   await screen('zones-mixed');
   await click('#outside-lights');
   assert.deepEqual(await lights(),{...saved,rightWall:false,windowLights:false});
   await click('#outside-lights');assert.deepEqual(await lights(),saved);
   await click('#solo-lights');
   assert.deepEqual(Object.entries(await lights()).filter(([,v])=>v).map(([k])=>k),['treeLights']);
   await click('#solo-lights');assert.deepEqual(await lights(),saved);
   await click('#zones details:last-child summary');
   await click('[data-light=desk]');assert.equal((await lights()).desk,false);
   await click('#light-list header button');
   await click('#directions [data-view=overview]');
   assert(await run("!!document.querySelector('.tree-name[open]')&&!document.querySelector('.tree-name .dialog-camera')&&!!document.querySelector('#snow-shot')"));
   await delay(240);await screen('name-clean');
   assert.deepEqual(errors,[]);
   console.log('PASS zones and naming',width);
 }else if(process.argv.includes('framing')){
   const key=key=>send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key});
   const views=['overview','tree','hearth','window','record','tv','gifts','writing','desk','hang'];
   const selected=views.filter(id=>process.argv.includes('view='+id));
   for(const id of selected.length?selected:views){
     if(id!=='overview')await run("previewQA.move('"+id+"')");
     await show(id);await delay(250);
     await screen('framing-'+id);
     if(['overview','tree'].includes(id)){
       const bounds=await run('previewQA.treeBounds()');
       assert(bounds.every(v=>v>0&&v<1),JSON.stringify(bounds));
     }
     if(id==='hang')continue;
     for(const dir of ['Left','Right','Up','Down']){
       await key('Home');
       await run("for(let i=0;i<6;i++)document.body.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Arrow"+dir+"'}))");
       await delay(80);
       const {yaw,pitch}=await run('previewQA.state()');
       assert(({Left:-yaw,Right:yaw,Up:pitch,Down:-pitch})[dir]>0,id+' '+dir);
       await screen('framing-'+id+'-'+dir);
     }
     await key('Home');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS framing',width);
 }else {
 if(process.argv.includes('fullscreen')){
   const hidden=()=>run("['directions','view-tools','room-player','hint'].every(id=>!document.getElementById(id).getClientRects().length)&&!document.fullscreenElement");
   const hide=()=>click('#view-tools [aria-label=隐藏界面]');
   const visible=()=>run("document.querySelector('#view-tools').getClientRects().length>0");
   await delay(400);
   await hide();assert(await hidden(),'immediate hide');
   await screen('fullscreen-idle');
   await gesture([[width*.48,height*.45],[width*.56,height*.46]]);
   await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:width*.48,y:30});
   await delay(380);
   assert(await hidden(),'drag and mouse movement keep UI hidden');
   await tap(width*.5,25);assert(await visible(),'tap restores');
   await hide();assert(await hidden());
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});
   assert(await visible(),'Escape restores');
   assert.deepEqual(errors,[]);console.log('fullscreen passed');ws.close();chrome.kill();process.exit(0);
 }
 if(process.argv.includes('mood')){
   await click('.light-bar button');
   await until(()=>run("!!document.querySelector('.mood:not([hidden])')"),'light menu');
   assert.equal(await run("document.querySelector('[data-mode][aria-pressed=true]').textContent.trim()"),'经典圣诞');
   for(const i of mobile?[3,5]:[0,1,2,3,4,5]){
     await click('[data-mode="'+i+'"]');
     await delay(1500);
     assert.equal(await run("document.querySelector('[data-mode][aria-pressed=true]').dataset.mode"),String(i));
     assert.equal(await run('previewQA.stats().error'),0);
     await screen('mood-'+i);
   }
   await click('.tabs button:last-child');
   await click('[data-light=treeLights]');
   await click('[data-light=treeLights]');
   await click('.tabs button:first-child');
   for(const id of ['brightness','speed']){
     await run("document.getElementById('"+id+"').focus()");
     await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Home',code:'Home',windowsVirtualKeyCode:36});
     assert.equal(await run("document.getElementById('"+id+"').value"),'0');
   }
   await click('.reset');
   assert.deepEqual(await run("JSON.parse(localStorage.getItem('noel.b.lights.v1'))"),{mode:0,brightness:80,speed:50});
   await click('.mood header button');
   assert.deepEqual(errors,[]);
   console.log('mood passed');ws.close();chrome.kill();process.exit(0);
 }
 if(process.argv.includes('corners')){
   await until(()=>run("!document.querySelector('#arrival')"),'entered',20000);
   await delay(550);
   assert(await run("!document.querySelector('#hint').hidden"));
   if(mobile)await gesture([[width/2,120],[width/2+12,120]]);
   await delay(mobile?700:4200);
   assert(await run("document.querySelector('#hint').hidden && getComputedStyle(document.querySelector('#view-tools')).backgroundColor==='rgba(0, 0, 0, 0)'"));
   await screen('corners');
   await click('.light-bar button');
   assert(await run("!document.querySelector('#light-list').hidden"));
   await screen('corners-lights');
   await click('.tabs button:last-child');
   await click('[data-light=main]');await click('[data-light=main]');
   await musicClick('title');await delay(200);await screen('corners-music');
   await musicClick('record');await show('record');
   for(const id of ['tv','gifts','desk']){await navigateRoom(id);await show(id)}
   assert.deepEqual(errors,[]);
   console.log('corners passed');ws.close();chrome.kill();process.exit(0);
 }
 if(process.argv.includes('wheel')){
   await run("previewQA.move('record')");
   await show('record');
   await delay(450);
   assert(await run("['snow-shot','light-controls'].every(id=>!document.getElementById(id).getClientRects().length)"));
   await screen('wheel');
   assert.equal(await run("Array.from(document.querySelectorAll('.wheel img')).filter(i=>i.naturalWidth>0).length"),11);
   assert.equal(await run("new Set(Array.from(document.querySelectorAll('.wheel img'),i=>i.src)).size"),11);
   assert.equal(await run("v32Record.testTargets().records.length"),11);
   const before=await run("v32Record.state().selected");
   if(mobile){
     const [x,y,h]=await run("(()=>{const r=document.querySelector('.wheel').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.height]})()");
     await gesture([[x,y],[x-h*.23,y],[x-h*.54,y]]);
   }else await click('.lp-controls button:last-child');
   await delay(500);
   const next=await run("Number(document.querySelector('.wheel [aria-selected=true]').id.slice(3))");
   assert.notEqual(next,before);
   const toggle='.lp-controls button:nth-child(2)';
   await until(()=>run("v32Record.state().playing==="+next),'wheel autoplay',5000);
   await click(toggle);
   await until(()=>run('v32Record.state().playing===-1'),'pause',2000);
   await click('#lp-'+next);
   await delay(400);
   assert.equal(await run('v32Record.state().playing'),-1);
   await click('.lp-controls button:last-child');
   await until(()=>run("v32Record.state().playing==="+((next+1)%11)+"&&v32Record.state().phase==='idle'"),'autoplay after pause',7000);
   await click(toggle);
   await click(toggle);
   await until(()=>run('v32Record.state().playing>=0'),'resume',2000);
   assert.deepEqual(errors,[]);
   await click('.physical-record .fold');
   assert(await run("document.querySelector('#feature-panel').hidden"));
   await screen('record-choose');
   const disc=await run('v32Record.testTargets().disk');
   await tap(...disc);
   await until(()=>run('v32Record.state().playing===-1'),'disc pause',3500);
   await click('#choose-track');
   assert(await run("!!document.querySelector('.physical-record:not([hidden]) .wheel') && v32Record.state().playing===-1"));
   await click('.physical-record .fold');
   await navigateRoom('record');
   assert(await run("!!document.querySelector('.physical-record:not([hidden]) .wheel')"));
   console.log('wheel passed',before,next);
   ws.close();chrome.kill();
   process.exit(0);
 }
 const windowTour=process.argv.includes('windowTour');
 if(pixelB&&(process.argv.includes('ambient')||windowTour)&&!mobile){
   if(windowTour){
     await run(`(()=>{const times=window.tourFrames=[];function sample(t){times.push(t);if(t-times[0]<19000)requestAnimationFrame(sample)}requestAnimationFrame(sample)})()`);
     await delay(5500);
   }
   const clip=await run(`(async()=>{
     const stream=document.querySelector('#view canvas').captureStream(24);
     const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=${windowTour?'vp8':'vp9'}',videoBitsPerSecond:4500000});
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
 const snowView=process.argv.includes('snowView');
 if(snowView){
   await until(()=>run("!document.querySelector('#arrival')"),'entered',20000);
   const key=key=>send('Input.dispatchKeyEvent',{type:'keyDown',key});
   await key('ArrowRight');
   const state=()=>run('previewQA.state()');
   const before=await state();
   const point=await run(`(()=>{
     for(let y=innerHeight*.33;y<innerHeight*.63;y+=24)
       for(let x=innerWidth*.52;x<innerWidth*.99;x+=20)
         if(document.elementFromPoint(x,y)?.tagName==='CANVAS'&&previewQA.pick(x,y)==='window')return [x,y];
   })()`);
   assert(point,'visible pane');await tap(...point);await show('window');await screen('window');
   if(mobile)await gesture([[width*.85,height*.4],[width*.55,height*.5],[width*.1,height*.7]]);
   else await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:width/2,y:height/2,deltaX:0,deltaY:120});
   if(mobile)assert((await state()).yaw>0);
   for(let i=0;i<6;i++){await key('ArrowRight');await key('ArrowUp');}
   await delay(250);
   const edge=await state();
   assert.deepEqual([edge.yaw,edge.pitch,edge.zoom],[18,12,1]);
   await screen('window-up');
   for(let i=0;i<11;i++){await key('ArrowLeft');await key('ArrowDown');}
   const low=await state();
   assert.deepEqual([low.yaw,low.pitch],[-18,-12]);await screen('window-down');
   await click('#overview');await show('overview');
   assert.deepEqual((await state()).position,before.position);
   console.log('window OK',point);
 }
 const order=process.argv.includes('hangCheck')?['desk']:snowView?[]:ascii?['overview','tree','gifts','record','tv','desk']:pixelB?['overview','tree','gifts','hearth','writing','desk']:['overview','tree','writing','desk','hang','gifts','record','tv','hearth'];
 for(const id of order){
   if(id!=='overview'){
     if(ascii){
       await navigateRoom(id);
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
       if(process.argv.includes('wideWindow')){
         if(mobile){
           const pinch=(type,gap)=>send('Input.dispatchTouchEvent',{type,touchPoints:gap?[-1,1].map((sign,i)=>({x:width*(.5+sign*gap),y:height*.5,id:i+1})):[]});
           await pinch('touchStart',.32);await pinch('touchMove',.10);await pinch('touchEnd',0);
         }else for(let i=0;i<6;i++)await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:width*.5,y:height*.5,deltaX:0,deltaY:120});
         await until(()=>run('previewQA.state().zoom>1.03'),'wide window',5000);
         await screen('pixelB-wide-window');
       }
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
     await until(()=>run("!!document.querySelector('.card-next:enabled')"),'card assets');
     await click('.card-next');
     await until(()=>run("!!document.querySelector('.card-fields:not([hidden])')"),'card landed');
     await run("document.querySelector('#feature-panel input').value='冬日';document.querySelector('#feature-panel textarea').value='一张真实挂在枝头的测试卡'");
     await click('.wax');await show('hang');
     const branch=await run("(()=>{for(let y=innerHeight*.28;y<innerHeight*.68;y+=14)for(let x=innerWidth*.37;x<innerWidth*.63;x+=11)if(previewQA.pick(x,y)==='tree'&&document.elementFromPoint(x,y)?.tagName==='CANVAS')return [x,y]})()");
     assert(branch,'physical tree branch visible');
     await tap(...branch);await until(()=>run('!!v1UI.spot'),'visible branch attached',3500);
     assert((await run('v1UI.spot.anchor')).startsWith('branch-v1-m33-'));
     await screen('framing-branch');
     if(process.argv.includes('hangCheck')){
       const camera=()=>run("(({yaw,pitch,zoom,position})=>[yaw,pitch,zoom,...position])(previewQA.state())");
       const before=await camera();
       const anchor=await run('v1UI.spot.anchor');
       const center=await run("(()=>{const r=document.querySelector('.placement-preview').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
       await gesture([center,[width*.5,height*.46],[width*.5,height*.55]]);
       await until(()=>run('v1UI.spot?.anchor').then(value=>value&&value!==anchor),'drag changed branch',2000);
       await gesture([[width*.12,height*.45],[width*.32,height*.5]]);
       await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight'});
       await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:branch[0],y:branch[1],deltaX:0,deltaY:110});
       await delay(300);assert.deepEqual(await camera(),before);
       await screen('hang-confirm');
       await click('#card-confirm');
     }else await click('.placement-preview');
     await show('tree');
     assert.equal(await run('previewQA.savedCardCount()'),1);
     if(pixelB){
       assert.equal(await run('previewQA.stats().error'),0);
     }
     await screen(ascii?'room-ascii-saved':pixelB?'pixelB-saved':'saved');
     if(pixelB){
       await click('.world-card');
       if(ascii)await screen('room-ascii-read');
       if(!ascii){await delay(450);await screen('framing-read');}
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
 }
}catch(e){
 console.error(e.message);if(ws)try{let box=await new Promise((resolve,reject)=>{ws.addEventListener('message',({data})=>{let a=JSON.parse(data);if(a.id===900000)resolve(a.result);});ws.send(JSON.stringify({id:900000,method:'Runtime.evaluate',params:{expression:"[window.previewError,document.body.innerText,window.previewQA?.state().current,window.v1UI?.spot]",returnByValue:true}}))});console.log(box.result.value)}catch{}
 throw e;
}finally{ws?.close();chrome.kill();}




