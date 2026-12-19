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
 const roles=process.argv.includes('roles');
 const dir=roles?'review/roles/'+(mobile?'portrait':'landscape'):writer?'review/handwriting/'+(mobile?'touch':'click'):variant?'review/card-collection/'+variant:'review/pixel-card/'+(mobile?'touch':'click');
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
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error('local test only');
 if(roles){
   const enter=async(hash='')=>{
     await send('Page.navigate',{url:origin+'/?style=b&qa=1&localview=1'+hash});
     await until(()=>run('!!window.previewQA&&!!window.v1UI?.data&&!document.querySelector("#arrival")').catch(()=>false),'load',60000);
     await delay(450);
   };
   const nav=id=>click('#directions [data-view='+id+']');
   const capture=async(id,name)=>{await show(id);await delay(380);await shot(name)};
   await enter();
   assert.equal(await run('v1UI.data.role'),'owner');
   await nav('overview');
   await run("const input=document.querySelector('.tree-name input');input.value='小雪';input.dispatchEvent(new Event('input'))");
   await shot('name');
   await click('.tree-name p + button');
   await until(()=>run("v1UI.data.ownerName==='小雪'"),'rename',4000);
   await capture('overview','owner');
   await nav('writing');await capture('writing','workbench');
   const [card,box]=await run('previewQA.deskTargets()');
   await tap(...card);await capture('desk','write');
   await click('#feature-panel .fold');await show('writing');
   await tap(...box);await capture('packing','owner-pack');
   await click('.gift-next');
   await run('for(const n of document.querySelectorAll("#feature-panel textarea,#feature-panel input[type=text]")){n.value=n.tagName==="INPUT"?"小雪":"给明年的自己，圣诞快乐！";n.dispatchEvent(new Event("input"))}');
   await click('.ribbon');await capture('placing','placing');
   await click('#gift-grid .gift-confirm');await show('overview');
   await until(()=>run('v1UI.data.gifts.length===1'),'saved');
   await nav('gifts');await capture('gifts','received');
   await nav('tree');await capture('tree','blessings');
   const invitation=await run("import('./api.js').then(m=>m.api('invite.create',{room:v1UI.room})).then(r=>r.token)");
   await send('Page.navigate',{url:'about:blank'});await delay(220);
   await send('Network.clearBrowserCookies');
   await enter('#invite='+invitation);
   assert(await run("v1UI.data.role==='visitor'&&v1UI.data.ownerName==='小雪'&&!('name' in v1UI.data.gifts[0])"));
   await capture('overview','visitor');
   await nav('tree');await capture('desk','visitor-write');
   await click('#feature-panel .fold');await capture('writing','visitor-desk');
   await nav('gifts');await capture('packing','visitor-pack');
   await click('.gift-next');
   await run('for(const n of document.querySelectorAll("#feature-panel textarea,#feature-panel input[type=text]")){n.value=n.tagName==="INPUT"?"小冬":"圣诞快乐！";n.dispatchEvent(new Event("input"))}');
   await click('.ribbon');await show('placing');
   await click('#gift-grid .gift-confirm');await show('overview');
   await until(()=>run("v1UI.data.gifts.length===2&&v1UI.data.gifts.every(g=>!('message' in g)&&!('name' in g))"),'visitor saved');
   assert.deepEqual(errors,[]);
   console.log('PASS roles',width);
 }else{
 const session=await fetch(origin+'/api',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({op:'session'})});
 const cookie=session.headers.get('set-cookie').split(';')[0];
 const owner=async(op,args={})=>(await fetch(origin+'/api',{method:'POST',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify({op,...args})})).json();
 const {room}=await owner('bootstrap');
 const {token}=await owner('invite.create',{room});
 await send('Page.navigate',{url:origin+'/?style=b&qa=1#invite='+token});
 await until(()=>run('!!window.previewQA&&!!window.v1UI?.data&&!document.querySelector("#arrival")').catch(()=>false),'load',60000);
 await click('#directions [data-view=gifts]');await show('packing');
 for(const kind of ['red','snow','gold']){
   await click('.gift-options button[value='+kind+']');
   await shot('model-'+kind);
 }
 if(mobile){
   for(const [type,points] of [['touchStart',[[120,220],[230,220]]],['touchMove',[[100,210],[250,210]]],['touchEnd',[]]]){
     await send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
   }
 }else{
   await send('Input.dispatchMouseEvent',{type:'mousePressed',x:260,y:310,button:'left',clickCount:1});
   await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:365,y:335,buttons:1});
   await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:365,y:335,button:'left'});
   await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:365,y:335,deltaX:0,deltaY:-90});
 }
 await delay(250);await shot('gift-inspect');
 assert.equal(await run('document.querySelectorAll(".gift-icon").length'),3);
 assert.ok(await run('document.querySelector(".gift-stage canvas").width < document.querySelector(".gift-stage").clientWidth*.6'));
 await click('.gift-reset');
 await click('.gift-next');
 await click('.gift-controls > div:not([hidden]) > .gift-steps button:first-child');
 await click('.gift-next');
 await run('for(const n of document.querySelectorAll("#feature-panel textarea,#feature-panel input[type=text]")){n.value=n.tagName==="INPUT"?"冬日":"圣诞快乐，愿你的冬天温暖如春。";n.dispatchEvent(new Event("input"))}');
 if(mobile){
   await click('.gift-options button[value=image]');
   await run(`(()=>{
    const c=document.createElement('canvas');c.width=c.height=80;
    const ctx=c.getContext('2d');ctx.fillStyle='#226644';ctx.fillRect(0,0,80,80);
    const input=document.querySelector('input[type=file]');
    return new Promise(resolve=>c.toBlob(async blob=>{
      const dt=new DataTransfer();dt.items.add(new File([blob],'pine.png',{type:'image/png'}));
      input.files=dt.files;await input.onchange();resolve(true);
    }));
   })()`);
 }
 await shot('gift-pack');
 await click('.ribbon');await show('placing');
 const pos=()=>run('v1UI.giftPlacement');
 const center=selector=>run(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
 const drag=async (x,y)=>{
   const [sx,sy]=await center('#gift-grid .chosen');
   if(mobile){
     for(const [type,points] of [['touchStart',[{x:sx,y:sy,id:1}]],['touchMove',[{x,y,id:1}]],['touchEnd',[]]]){
       await send('Input.dispatchTouchEvent',{type,touchPoints:points});
     }
   }else{
     await send('Input.dispatchMouseEvent',{type:'mousePressed',x:sx,y:sy,button:'left',clickCount:1});
     await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,buttons:1});
     await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left'});
   }
   await delay(200);
   return pos();
 };
 const ax=width*.68,ay=height*(mobile?.565:.635);
 const a=await drag(ax,ay);
 const b=await drag(ax+12,ay);
 console.log('free',a,b);
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.003);
 assert.equal(b.base,null);
 await shot('gift-place');
 await click('#gift-grid .gift-back');await show('packing');
 assert.equal(await run('v1UI.giftDraft.wrap+document.querySelector("#feature-panel input[type=text]").value'),'gold冬日');
 assert.equal((await owner('room.read',{room})).gifts.length,0);
 await click('.ribbon');await show('placing');
 const placed=await drag(ax,ay);
 const parcel=await center('#gift-grid .chosen');
 assert.equal(await run('document.querySelector("#snow-shot").hidden'),true);
 await click('#gift-grid .gift-confirm');await show('overview');
 assert.equal(await run('document.querySelector("#snow-shot").hidden'),false);
 await until(()=>run('v1UI.data.gifts.length===1'),'saved');
 const [g]=await run('v1UI.data.gifts');
 assert.deepEqual(Object.keys(g).sort(),['editable','flipped','id','placement','slot','wrap']);assert.deepEqual(g.placement,placed);
 const content=await owner('gift.open',{room,id:g.id});
 if(mobile)assert.equal(content.image,g.id);
 else assert.equal(content.message,'圣诞快乐，愿你的冬天温暖如春。');
 await shot('gift-done');
 await click('#directions [data-view=gifts]');await show('packing');
 await click('.gift-next');
 await run('for(const n of document.querySelectorAll("#feature-panel textarea,#feature-panel input[type=text]")){n.value="小雪";n.dispatchEvent(new Event("input"))}');
 await click('.ribbon');await show('placing');
 assert.equal((await drag(...parcel)).base,g.slot);
 await shot('gift-neighbors');
 assert.equal((await drag(width*.36,height*.56)).base,null);
 const stacked=await drag(...parcel);
 assert.equal(stacked.base,g.slot);
 assert.equal((await owner('room.read',{room})).gifts.length,1);
 await click('#gift-grid .chosen');await show('overview');
 await send('Page.reload',{ignoreCache:true});
 await until(()=>run('window.v1UI?.data?.gifts.length===2&&!!window.previewQA&&!document.querySelector("#arrival")').catch(()=>false),'reload',60000);
 assert.deepEqual(await run('v1UI.data.gifts.map(g=>g.placement)'),[placed,stacked]);
 await shot('gift-reload');
 assert.deepEqual(errors,[]);
 console.log('passed',width,height);
 }
}catch(e){if(ws)console.log(await new Promise(resolve=>{ws.addEventListener('message',({data})=>{let m=JSON.parse(data);if(m.id===99888)resolve(m.result.result.value)});ws.send(JSON.stringify({id:99888,method:'Runtime.evaluate',params:{expression:'document.body.innerText'}}))}));throw e}
finally{ws?.close();chrome.kill();}
