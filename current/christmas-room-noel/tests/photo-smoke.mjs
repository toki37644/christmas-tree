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
 await delay(1300);
 for(const [w,h] of [[1280,700],[390,844]]){
   await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<500});
   await delay(700);
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   for(const view of process.argv.includes('flashOnly')?['overview']:['overview','hearth','writing','desk','hang','tree','gifts','tv','record','dialog']){
     if(view==='dialog')await run("void v1UI.dialog('Photo test')");
     else{
       await run('v1UI.go('+JSON.stringify(view)+')');
       await show(view);
       await run('v1UI.show('+JSON.stringify(view)+',true)');
     }
     if(view==='desk')await run("document.querySelector('#feature-panel textarea').value='Unsaved'");
     const pt=await run("(()=>{const b=document.querySelector('#content-dialog[open] .dialog-camera')||document.querySelector('#snow-shot'),r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return [x,y,b.contains(document.elementFromPoint(x,y))]})()");
     console.log(w,view,pt,errors);
     if(!pt[2])console.log(await run("document.elementFromPoint("+pt[0]+","+pt[1]+").outerHTML.slice(0,200)"));
     assert(pt[2]);
     await tap(pt[0],pt[1]);
     await until(()=>run("document.querySelector('#snow-print[open] img')?.naturalWidth"),'photo',6000);
     if(view==='overview'){
      assert(await run("document.querySelector('#snow-print [name=flash]').checked"));
      for(const [on,flash] of [[true,true],[true,false],[false,false],[false,true],[true,true]]){
        const ok=await run(`(async()=>{
          const d=document.querySelector('#snow-print'),i=d.querySelector('img'),c=d.querySelector('[name=border]');
          const f=d.querySelector('[name=flash]');
          if(${flash}!==f.checked){
            const before=i.src;
            f.click();
            if(i.src===before)return false;
          }
          const src=document.querySelector('#scene');
          if(${on}!==c.checked)c.click();
          await i.decode();
          const edge=c.checked?Math.round(Math.min(src.width,src.height)*.055):0;
          return i.src===d.querySelector('a').href&&i.naturalWidth===src.width+edge*2&&
            i.naturalHeight===src.height+edge*4&&d.scrollWidth<=d.clientWidth&&d.scrollHeight<=d.clientHeight;
        })()`);
        assert(ok,'print layout '+w+' '+on);
      }
      const data=await run("document.querySelector('#snow-print img').src && (async()=>{const i=document.querySelector('#snow-print img'),c=document.createElement('canvas');c.width=650;c.height=650*i.naturalHeight/i.naturalWidth;c.getContext('2d').imageSmoothingEnabled=false;c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c.toDataURL()})()");
   await writeFile('review/photo-'+w+'.png',Buffer.from(data.split(',')[1],'base64'));
   console.log(await run("fetch(document.querySelector('#snow-print a').href).then(r=>r.blob()).then(b=>[b.type,b.size])"));
     }
     await run("document.querySelector('#snow-print button').click()");
     assert.equal(await run("document.querySelector('#snow-print').open"),false);
     if(view==='desk')assert.equal(await run("document.querySelector('#feature-panel textarea').value"),'Unsaved');
     if(view==='dialog'){
       assert(await run("document.querySelector('#content-dialog').open"));
       await run("document.querySelector('#content-dialog').close()");
     }else await show(view);
   }
 }
 assert.deepEqual(errors,[]);
}finally{ws?.close();chrome.kill();}

