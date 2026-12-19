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
 await send('Page.navigate',{url:origin+'/?qa=1&localview=1&style=b'});
 await until(()=>run("document.documentElement.dataset.ready==='true'&&!document.querySelector('#arrival')").catch(()=>false),'ready',105000);
 await run("v1UI.go('tv')");
 await show('tv');
 await run("v1UI.show('tv',false)");
 const state=()=>run('previewQA.tapeTV.state()');
 const shot=async name=>{
   console.log(name,await state(),errors);
   await writeFile('review/tv-album-'+name+'.png',Buffer.from((await send('Page.captureScreenshot')).data,'base64'));
 };
 const open=async()=>{
   await tap(...await run('previewQA.tapeTV.targets().screen.pixel'));
   await until(()=>run("!!document.querySelector('.tv-add:enabled')"),'open album',4500);
 };
 const close=async()=>{await run("document.querySelector('.tv-album').close()");await delay(250);};
 const count=async n=>until(()=>run("document.querySelectorAll('.tv-grid button').length==="+n+"&&!!document.querySelector('.tv-add:enabled')"),'count '+n,7000);
 const click=label=>run("Array.from(document.querySelectorAll('.tv-tools button')).find(b=>b.textContent==="+JSON.stringify(label)+").click()");
 const upload=async(files,replace=false)=>{
   await send('Page.setInterceptFileChooserDialog',{enabled:true});
   await click(replace?'替换':'＋ 添加照片');
   const {root}=await send('DOM.getDocument');
   const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'.tv-album input[type=file]'});
   await send('DOM.setFileInputFiles',{nodeId,files:files.map(f=>resolve('review',f))});
   await send('Page.setInterceptFileChooserDialog',{enabled:false});
 };
 const order=()=>run("new Promise(resolve=>{const r=indexedDB.open('noel-tv');r.onsuccess=()=>{const q=r.result.transaction('playlist').objectStore('playlist').get('order');q.onsuccess=()=>{resolve(q.result);r.result.close()}}})");
 const a='desktop-tight-1280-overview.png',b='mobile-390-tree.png',c='desktop-tight-1280-pixelB-tree.png';
 const playOnce=async()=>{
   await tap(...await run('previewQA.tapeTV.targets().cassette.pixel'));
   await until(async()=>{const s=await state();return s.phase==='playing'&&s.screen},'one click playback',4500);
 };
 const eject=async()=>{
   await tap(...await run('previewQA.tapeTV.targets().deck.pixel'));
   await until(async()=>(await state()).phase==='idle','eject',4000);
 };
 await playOnce();await eject();await playOnce();
 await shot('one-click');
 await eject();
 await open();await upload([a,b]);await count(2);
 const original=await order();
 await upload([c]);await count(3);
 const added=await order();
 assert.deepEqual(added.slice(0,2),original);
 await delay(450);await shot('manager');
 await click('前移');await count(3);
 assert.deepEqual(await order(),[original[0],added[2],original[1]]);
 await upload([a],true);await count(3);
 const replaced=await order();
 assert.notEqual(replaced[1],added[2]);
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
 await delay(750);await shot('manager-mobile');
 assert(await run(`(()=>{
   const d=document.querySelector('.tv-album'),range=document.createRange();
   range.selectNodeContents(d.querySelector('h2'));
   return !d.querySelector('.dialog-camera')&&!!document.querySelector('#snow-shot')&&
     d.scrollWidth<=d.clientWidth&&range.getBoundingClientRect().right<d.querySelector('.fold').getBoundingClientRect().left;
 })()`),'mobile header');
 const remove=async n=>{await click('删除');await click('确认删除');await count(n);};
 await remove(2);assert.deepEqual(await order(),original);
 await close();
 for(const action of ['Page.reload','Page.navigate']){
   if(action==='Page.navigate'){
     await send('Page.navigate',{url:'about:blank'});await delay(400);
   }
   await send(action,action==='Page.navigate'?{url:origin+'/?qa=1&localview=1&style=b'}:{});
   await delay(850);
   await until(()=>run("document.documentElement.dataset.ready==='true'&&!document.querySelector('#arrival')&&previewQA.tapeTV.state().screen").catch(()=>false),'restore',85000);
   console.log(action,await state());assert.equal((await state()).saved,2);
   assert.deepEqual(await order(),original);
 }
 await run("v1UI.go('tv')");await show('tv');
 for(const i of [1,0]){
   await until(async()=>(await state()).slide===i,'loop',8500);
   await delay(480);await shot(i?'restored-portrait':'restored-mobile');
 }
 await eject();await playOnce();assert.equal((await state()).saved,2);
 await open();await remove(1);await remove(0);
 await until(async()=>(await state()).phase==='idle','empty',5000);
 assert(!(await state()).screen);
 assert.deepEqual(await order(),[]);
 assert.deepEqual(errors,[]);
}finally{ws?.close();chrome.kill();}
