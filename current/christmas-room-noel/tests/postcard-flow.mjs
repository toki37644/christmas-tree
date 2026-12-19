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
 const variant=process.argv.find(v=>v.startsWith('pick='))?.slice(5);
 const writer=process.argv.includes('writer');
 const dir=writer?'review/handwriting/'+(mobile?'touch':'click'):variant?'review/card-collection/'+variant:'review/pixel-card/'+(mobile?'touch':'click');
 await mkdir(dir,{recursive:true});
 const shot=async name=>{
   const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:93});
   await writeFile(dir+'/'+name+'.jpg',Buffer.from(data,'base64'));
 };
 const show=id=>until(()=>run("previewQA.state().current==='"+id+"'&&!previewQA.state().transition"),id);
 const tap=async(x,y)=>{
   if(mobile){
     await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
     await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
   await delay(150);
 };
 const click=async s=>{
   const xy=await run("(()=>{const b=document.querySelector('"+s+"');b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
   await tap(...xy);
 };
 const demo=process.argv.includes('demo');
 await send('Page.navigate',{url:origin+'/?style=b&qa=1'+(demo?'&cardDemo=1':'')});
 await until(()=>run('window.previewError||!!window.previewQA&&!!window.v1UI?.data').catch(()=>false),'load',60000).catch(async e=>{console.log(errors,await run('document.body.innerText.slice(0,350)'));throw e});
 assert.equal(await run('window.previewError||null'),null);await delay(1300);
 if(!demo){if(writer){await run("previewQA.move('writing')");await show('writing');await delay(350);await shot('desk');await tap(...await run('previewQA.targets().desk.pixel'));}else await run("previewQA.move('desk')");await show('desk');
 await until(()=>run("!!document.querySelector('.card-next:enabled')"),'card preview');
 const advance=async()=>{
   await click('.card-next');await delay(360);await shot('landing');
   await until(()=>run("!!document.querySelector('.card-fields:not([hidden])')"),'card landed');
 };
 if(variant){
   for(const id of ['card','deer','cabin','joy','snowman',variant]){
     await click('.card-picker [data-style='+id+']');
     assert.equal(await run("v1UI.draft.style"),id);
     await shot(id);
   }
 }
 if(writer){
   assert(await run("!document.querySelector('#feature-panel textarea').offsetWidth"));
   await click('.card-picker [data-style=cabin]');
   await delay(850);await shot('choose');
   const [x,y,w]=await run("(()=>{const r=document.querySelector('.writing-paper').getBoundingClientRect();return [r.left+r.width*.16,r.top+r.height/2,r.width]})()");
   if(mobile){
     for(const [type,tx] of [['touchStart',x],['touchMove',x+w*.65],['touchEnd',0]])
       await send('Input.dispatchTouchEvent',{type,touchPoints:tx?[{x:tx,y,id:1}]:[]});
   }else{
     for(const [type,tx] of [['mousePressed',x],['mouseMoved',x+w*.65],['mouseReleased',x+w*.65]])
       await send('Input.dispatchMouseEvent',{type,x:tx,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
   }
   await delay(450);await shot('flip');
 }
 await advance();
 if(writer){
   await until(()=>run('!!document.querySelector(".writing-open .writing-paper")?.clientWidth'),'writing paper');
   await send('Input.insertText',{text:'平安夜\n圣诞快乐！'});
   await delay(6200);
   assert.equal(await run('v1UI.draft?.message'),'平安夜\n圣诞快乐！');
   await shot('pencil');
   await run(`const note=document.querySelector('#feature-panel textarea');note.setSelectionRange(0,3)`);
   await send('Input.insertText',{text:'冬日'});
   assert.equal(await run('v1UI.draft.message'),'冬日\n圣诞快乐！');
   await click('.card-back');
   await until(()=>run("!!document.querySelector('.card-selection:not([hidden])')"),'back to selection');
   await click('.card-picker [data-style=deer]');
   await advance();
   assert.equal(await run('v1UI.draft.style'),'deer');
   await click('.writing-toggle');await click('.writing-toggle');
   assert.equal(await run('v1UI.draft.message'),'冬日\n圣诞快乐！');
 }
 await run("document.querySelector('#feature-panel input').value='冬日';document.querySelector('#feature-panel textarea').value='圣诞快乐！\\n\\n窗外又下雪了。愿你每次推门回家，都有一盏暖灯，和一杯刚刚好的热可可。'");
 await run("document.querySelector('#feature-panel textarea').dispatchEvent(new Event('input'))");
 await shot('write');await click('.wax');await show('hang');
 const branch=await run("(()=>{for(let y=innerHeight*.43;y<innerHeight*.6;y+=12)for(let x=innerWidth*.49;x<innerWidth*.65;x+=10)if(previewQA.pick(x,y)==='tree'&&document.elementFromPoint(x,y)?.tagName==='CANVAS')return [x,y]})()");
 assert(branch);await tap(...branch);await shot('place');assert(await run('!!v1UI.spot'));
 await click('.placement-preview');await show('tree');await delay(550);
 assert.equal(await run('previewQA.savedCardCount()'),1);
 if(writer)assert.equal(await run('v1UI.data.items[0].style'),'deer');
 await shot('tree');
 if(variant){
   await send('Page.reload',{ignoreCache:true});await delay(900);
   await until(()=>run('window.v1UI?.data?.items?.length===1&&!!window.previewQA').catch(()=>false),'restore',60000);
   assert.equal(await run('v1UI.data.items[0].style'),variant);await delay(1400);
   await shot('restored');
 }}else await shot('demo');
 const record=async(name,selector)=>{
   if(!mobile&&!variant)await send('Animation.setPlaybackRate',{playbackRate:0});
   await click(selector);
   if(!mobile&&!variant){
     const duration=await run("window.motion=document.querySelector('.post-stage').getAnimations({subtree:true})[0];motion?.effect.getTiming().duration");
     if(duration)for(let i=0;i<14;i++){
       await run('motion.currentTime='+duration*i/14);await delay(45);await shot(name+i);
     }
     await send('Animation.setPlaybackRate',{playbackRate:1});
   }
   await delay(800);await shot(name);
 };
 await send('Animation.enable');
 await record('front','.world-card');
 assert(await run("!!document.querySelector('.post-reader[open]')"));
 const [cx,cy]=[width/2,height/2];
 if(mobile){
   const touch=(type,coords)=>send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([x,y],id)=>({x,y,id}))});
   await touch('touchStart',[[cx,cy]]);
   await touch('touchMove',[[cx+88,cy-42]]);
   await touch('touchEnd',[]);
   await shot('angle');
   await touch('touchStart',[[cx-60,cy],[cx+60,cy]]);
   await touch('touchMove',[[cx-90,cy],[cx+90,cy]]);
   await touch('touchEnd',[]);
 }else{
   const mouse=(type,x,y)=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1});
   await mouse('mousePressed',cx,cy);
   for(let i=1;i<=12;i++){
     await mouse('mouseMoved',cx+i*10,cy-i*5);await delay(50);await shot('drag'+i);
   }
   await mouse('mouseReleased',cx+120,cy-60);
   await shot('angle');
   await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:cx,y:cy,deltaX:0,deltaY:-195});
 }
 await delay(220);await shot('zoom');
 assert(await run("document.querySelector('.post-paper').style.transform.includes('scale(1.')"));
 await record('reset','.post-actions button');
 await tap(cx,cy);
 assert(await run("!document.querySelector('.reading') && document.querySelector('.post-actions button').textContent==='回正'"));
 async function rotate(){
   const w=await run("document.querySelector('.post-stage').offsetWidth");
   const start=cx-w*.45,end=cx+w*.45;
   if(mobile){
     await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start,y:cy,id:1}]});
     await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:end,y:cy,id:1}]});
     await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else{
     for(const [type,x] of [['mousePressed',start],['mouseMoved',end],['mouseReleased',end]])
       await send('Input.dispatchMouseEvent',{type,x,y:cy,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});
   }
   await delay(180);await click('.post-actions button');await delay(750);
 }
 await rotate();await shot('back');
 assert(await run("getComputedStyle(document.querySelector('.post-note p')).fontFamily===getComputedStyle(document.querySelector('.post-actions button')).fontFamily"));
 assert(await run("!!document.querySelector('.reading .post-note')?.textContent.includes('热可可')"));
 if(!demo){
   const remove='.post-actions button:last-child',prompt='.remove-card-dialog';
   await click(remove);await shot('confirm');
   assert(await run("document.activeElement.textContent==='取消' && previewQA.savedCardCount()===1"));
   await click(prompt+' button');
   assert(await run("!document.querySelector('.remove-card-dialog').open && previewQA.savedCardCount()===1"));
   await click(remove);await click(prompt+' button:last-child');
   await until(()=>run('previewQA.savedCardCount()===0'),'remove test card');
 }else await click('.post-reader .fold');
 assert(await run("!document.querySelector('dialog[open]')"));
 await run("v1UI.readCard({name:'长留言',message:'冬日来信'.repeat(500)})");
 await rotate();
 assert(await run("(()=>{const n=document.querySelector('.post-note');n.scrollTop=n.scrollHeight;return n.scrollTop>0&&n.querySelector('footer').getBoundingClientRect().bottom<=n.getBoundingClientRect().bottom+2})()"));
 assert.deepEqual(errors,[]);console.log('PASS',dir);
}finally{ws?.close();chrome.kill();}










