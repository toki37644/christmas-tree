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
 const mobile=process.argv[4]!=='desktop';
 await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile,screenOrientation:{type:mobile?'portraitPrimary':'landscapePrimary',angle:0}});
 await send('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:5});

 const variant=process.argv.includes('classic')?'classic':'moon';
 await send('Log.enable');
 ws.addEventListener('message',({data})=>{const {params,method}=JSON.parse(data);if(method==='Log.entryAdded'&&params.entry.level==='error')errors.push(params.entry.text)});
 await send('Page.navigate',{url:origin+'/?qa=1&localview=1'+(variant==='moon'?'&style=b':'')});
 await until(()=>run('!!window.previewQA').catch(()=>false),'ready',60000);
 assert(await run('previewQA.state().backdrop'));
 const capture=async name=>{
   await delay(420);
   console.log(name,await run('previewQA.state().position'));
   const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:94});
   await writeFile('review/'+variant+'-'+width+'-'+name+'.jpg',Buffer.from(data,'base64'));
 };
 const look=async(x,y)=>{
   await run('(()=>{for(const [key,n] of '+JSON.stringify([['Home',1],[x>0?'ArrowRight':'ArrowLeft',Math.abs(x)],[y>0?'ArrowUp':'ArrowDown',Math.abs(y)]])+')for(let i=0;i<n;i++)window.dispatchEvent(new KeyboardEvent("keydown",{key}))})()');
 };
 await capture('room');
 assert((await run('previewQA.treeBounds()')).every(x=>x>0&&x<1));
 await run('previewQA.move("writing")');
 await until(()=>run('previewQA.state().current==="writing"&&!previewQA.state().transition'),'writing');
 for(const [x,y,id] of [[0,3,'front'],[-5,5,'left'],[5,6,'right'],[0,9,'up'],[-2,1,'snow'],[-11,9,'limit'],[11,9,'right-limit']]){
   await look(x,y);await capture(id);
 }
 assert.equal(await run('previewQA.stats().error'),0);
 assert.deepEqual(errors,[]);
}finally{ws?.close();chrome.kill();}


