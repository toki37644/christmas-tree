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
const server=spawn(process.execPath,['preview-local.mjs'],{env:{...process.env,PORT:'18946'},windowsHide:true});
let ws;
try{
 const port=await until(async()=>{try{return (await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0];}catch{return null;}},'Chrome failed to start');
 const target=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page');
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(resolve=>ws.addEventListener('open',resolve,{once:true}));
 let num=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',({data})=>{const k=JSON.parse(data);if(k.id){const p=pending.get(k.id);if(!p)return;pending.delete(k.id);k.error?p.reject(Error(k.error.message)):p.resolve(k.result);}else if(k.method==='Runtime.exceptionThrown')errors.push(k.params.exceptionDetails.exception?.description);});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++num;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
 let logged=false;ws.addEventListener('message',({data})=>{const e=JSON.parse(data);if(!logged&&e.method==='Runtime.consoleAPICalled'&&e.params.type==='error'){logged=true;console.log(e.params.args.map(a=>a.value).join('').slice(0,750))}})
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value;};
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable'); if(process.env.DEPLOY_DIAG)ws.addEventListener('message',({data})=>{const e=JSON.parse(data); if(e.method==='Network.responseReceived')console.log(e.params.response.status,e.params.response.url); if(e.method==='Network.loadingFailed')console.log(e.params.errorText);});
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false})
 await send('Page.navigate',{url:'http://127.0.0.1:18946/?qa=1'})
 await until(()=>run('!!window.arrival'),'arrival',5000)
 await until(()=>run('!!window.v1UI&&!document.querySelector("#arrival")'),'ready',100000)
 console.log(await run(`[performance.now(),treeInfo(),globalThis.treeBounds,previewQA.state().backdrop,performance.getEntriesByType('resource').reduce((a,e)=>a+e.encodedBodySize,0),performance.getEntriesByType('resource').filter(e=>e.name.includes('zpix')).map(e=>e.name)] 
 function treeInfo(){return previewQA.mountedFir().scale}`))
 console.log(await run("previewQA.stats()"));console.log(await run("performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)])"),errors)
 }finally{ws?.close();chrome.kill();server.kill()}
