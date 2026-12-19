import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const root='review/perf-mobile';
const html=readFileSync(root+'/index.html','utf8');
const spec=JSON.parse(html.match(/globalThis.noelModelSpec=(\{[^;]+?"shape":\s*\d+\});/)[1]);
const store=new Map();
const scripts=readFileSync(root+'/room-transport.js','utf8');
assert.ok(html.replaceAll('\r','').includes(scripts.trim().replaceAll('\r','')));
const origin='https://netlify.test';
for(const pass of [1,2]){
  let calls=0;
  const env={performance,AbortController,Blob,Response,DecompressionStream,URL,setTimeout,clearTimeout,console,
    location:{origin},noelModelSpec:spec,noelAssetMirror:'https://mirror.test/',isSecureContext:true,
    caches:{open:async()=>({match:k=>store.get(k),put:async(k,r)=>store.set(k,r)})},
    fetch:async url=>{
      calls++;
      if(url.startsWith(origin))throw Error('Simulate first route offline');
      return new Response(readFileSync(root+new URL(url).pathname))
    }};
  runInNewContext(scripts,env);
  const data=await env.noelRoomModel;
  assert.equal(data.byteLength,spec.original);
  assert.equal(env.noelRouteStats[pass===1?'mirror':'cached'],spec.sizes.length);
  if(pass===2)assert.equal(calls,0);
  console.log(pass,env.noelRouteStats)
}

