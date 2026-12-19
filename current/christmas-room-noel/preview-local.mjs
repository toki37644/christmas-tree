import http from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import {extname,resolve,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker/index.js';

const dir=dirname(fileURLToPath(import.meta.url));
const root=resolve(dir,process.env.NOEL_BENCH==='mobile'?'review/perf-mobile':process.env.NOEL_BENCH==='base'?'review/perf-base':process.env.NOEL_BENCH==='fast'?'review/perf-fast':'public');
const photo=resolve(dir,'../task-v21-clean-window/task-v14-integrated-room/site/assets/night-exterior-local-only.glb');
const port=Number(process.env.PORT||8842), origin='http://127.0.0.1:'+port;
const types={'.jpg':'image/jpeg','.wav':'audio/wav','.mp3':'audio/mpeg','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary'};
const state=resolve(dir,'.preview.local');
await mkdir(state,{recursive:true});
const db=new DatabaseSync(resolve(state,'room.sqlite'));
if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='rooms'").get()) db.exec(await readFile(resolve(dir,'drizzle/0000_room.sql'),'utf8'));
if(!db.prepare("SELECT 1 FROM pragma_table_info('cards') WHERE name='style'").get()) db.exec(await readFile(resolve(dir,'drizzle/0001_card_style.sql'),'utf8'));
if(!db.prepare("SELECT 1 FROM pragma_table_info('gifts') WHERE name='slot'").get()) db.exec(await readFile(resolve(dir,'drizzle/0002_gift_slot.sql'),'utf8'));
if(!db.prepare("SELECT 1 FROM pragma_table_info('gifts') WHERE name='placement'").get()) db.exec(await readFile(resolve(dir,'drizzle/0003_gift_placement.sql'),'utf8'));
if(!db.prepare("SELECT 1 FROM pragma_table_info('rooms') WHERE name='edit_version'").get()) db.exec(await readFile(resolve(dir,'drizzle/0004_room_edit.sql'),'utf8'));
if(!db.prepare("SELECT 1 FROM pragma_table_info('rooms') WHERE name='owner_name'").get()) db.exec(await readFile(resolve(dir,'drizzle/0005_owner_name.sql'),'utf8'));
const DB={batch: async queries=>{
  db.exec('BEGIN');
  try{
    const results=queries.map(q=>q.all());
    db.exec('COMMIT');
    return results;
  }catch(error){db.exec('ROLLBACK');throw error;}
},prepare(query){const s=db.prepare(query);const m=(args)=>({first:()=>s.get(...args),run:()=>s.run(...args),all:()=>({results:s.all(...args)})});return {...m([]),bind:(...a)=>m(a.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v))};}};
const ASSETS={async fetch(request){
  const u=new URL(request.url);const route=decodeURIComponent(u.pathname);
  const local=route==='/__owner_local/snow.glb';
  const path=local?photo:resolve(root,'.'+(route==='/'?'/index.html':route));
  if(!local&&!path.startsWith(root+sep))return new Response(null,{status:404});
  try{
    const info=await stat(path);if(!info.isFile())return new Response(null,{status:404});
    return new Response(await readFile(path),{headers:{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store'}});
  }catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return new Response(null,{status:404});throw e;}
}};
const server=http.createServer(async(req,res)=>{
 try{
   if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(421);res.end();return;}
   const url=new URL(req.url,origin);if(url.origin!==origin){res.writeHead(400);res.end();return;}
   const h=new Headers();
   for(const [k,v] of Object.entries(req.headers)){if(v&&!k.startsWith('oai-'))h.set(k,Array.isArray(v)?v.join(', '):v);}
   const chunks=[];let size=0;
   for await(const c of req){size+=c.length;if(size>3*1024*1024){res.writeHead(413);res.end();return;}chunks.push(c);}
   const method=req.method;
   const request=new Request(url,{method,headers:h,body:['GET','HEAD'].includes(method)?undefined:Buffer.concat(chunks)});
   const response=await worker.fetch(request,{DB,ASSETS});
   res.writeHead(response.status,Object.fromEntries(response.headers));
   res.end(method==='HEAD'?undefined:Buffer.from(await response.arrayBuffer()));
 }catch(e){console.error(e.message);if(!res.headersSent)res.writeHead(500);res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log(origin+'/'));







