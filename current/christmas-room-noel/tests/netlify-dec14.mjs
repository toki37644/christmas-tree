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
let ws,runDiag;
try{
 const port=await until(async()=>{try{return (await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0];}catch{return null;}},'Chrome failed to start');
 const target=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
 let num=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',({data})=>{const k=JSON.parse(data);if(k.id){const p=pending.get(k.id);if(!p)return;pending.delete(k.id);k.error?p.reject(Error(k.error.message)):p.resolve(k.result);}else if(k.method==='Runtime.exceptionThrown')errors.push(k.params.exceptionDetails.exception?.description);});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++num;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value;};
 runDiag=()=>run('[window.previewError,document.body.innerText]');
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable'); ws.addEventListener('message',({data})=>{const e=JSON.parse(data); if(e.method==='Network.responseReceived'&&e.params.response.status>=400)console.log(e.params.response.status,e.params.response.url.split('/').at(-1)); if(e.method==='Network.loadingFailed')console.log(e.params.errorText);});
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false})
 await send('Page.navigate',{url:'https://christmas-room-noel-8842-backup.netlify.app/?qa=1'})
 await until(()=>run('!!window.arrival'),'arrival',35000)
 await until(()=>run('!!window.v1UI&&!document.querySelector("#arrival")'),'ready',230000)
 console.log(await run('[performance.now(),globalThis.noelModelTiming,performance.getEntriesByType("resource").reduce((a,e)=>a+e.encodedBodySize,0)]'))
 console.log(await run(`performance.getEntriesByType('resource').filter(e=>e.name.startsWith("https:")&&!e.name.includes('/music/')).map(e=>[e.name.split('/').at(-1),Math.round(e.startTime),Math.round(e.responseEnd)])`))
 console.log(await run('[v1UI.data.role,v1UI.data.items.length,previewQA.savedCardCount()]'))
 console.log(await run('performance.getEntriesByType("resource").filter(e=>e.name.includes("/music/")).map(e=>e.name)'))
 const state=await run('[location.search,previewQA.state().backdrop,previewQA.mountedFir().exteriorDepth,document.documentElement.classList.contains("pixel-b")]')
 console.log(state)
 assert.ok(state.slice(1).every(Boolean))
 for(const [width,height] of [[1280,720],[390,844]]){
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390})
   await delay(1500)
   await writeFile('review/netlify-'+width+'.jpg',Buffer.from((await send('Page.captureScreenshot',{format:'jpeg',quality:85})).data,'base64'))
 }
 await run('document.body.click()')
 console.log(await run('Promise.all(["/music/christmas/2.mp3","/music/christmas/14.mp3","/assets/winter-street-9b456ea7.glb"].map(async u=>(await fetch(u,{method:"HEAD"})).status))'))
 for(const id of ['desk','gifts','tree','record','tv']){
 const click=`document.querySelector("#directions [data-view=${id}]").click()`
 await run(click)
 await until(()=>run('document.querySelector("#room").dataset.view==="'+id+'"&&!document.querySelector("#feature-panel").hidden'),id,4000)
 await run('document.querySelector("#feature-panel .fold").click()')
 await delay(1300)
 assert.deepEqual(await run('[document.querySelector("#room").dataset.view,document.querySelector("#feature-panel").hidden]'),[id,true])
 await run(click)
 assert.ok(await run('!document.querySelector("#feature-panel").hidden'))
 }
 assert.deepEqual(errors,[])
 console.log('All five panels passed')
 }catch(e){console.log(await runDiag());throw e}finally{ws?.close();chrome.kill();}