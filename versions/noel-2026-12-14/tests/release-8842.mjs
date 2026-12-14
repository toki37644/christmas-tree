import assert from 'node:assert/strict';
const origin=process.argv[2];
async function json(op, args={}, cookie='', spoof=''){
  const response=await fetch(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{}),...(spoof?{'oai-authenticated-user-id':spoof}:{})},body:JSON.stringify({op,...args})});
  return {res:response,data:await response.json()};
}
async function session(){const {res}=await json('session'); assert.equal(res.status,200); const value=res.headers.get('set-cookie'); assert.match(value,/; Secure/i); return value.split(';')[0]}
for(const path of ['/','/noel.js','/assets/room-v32-lite-tuned.glb','/__owner_local/snow.glb']){
  const response=await fetch(origin+path,{method:'HEAD'});
  assert.equal(response.status,path.startsWith('/__')?404:200,path);console.log(response.status,path,response.headers.get('content-length'));
}
const o=await session(),g=await session();
const {data:{room}}=await json('bootstrap',{},o);assert.ok(room);
assert.equal((await json('room.read',{room},g)).res.status,403);
assert.equal((await json('bootstrap',{},'','forged')).res.status,403);
const {data:{token}}=await json('invite.create',{room},o);assert.ok(token);
assert.equal((await json('invite.accept',{token},g)).data.room,room);
const {data:{id}}=await json('item.add',{room,token,key:crypto.randomUUID(),kind:'card',style:'card',name:'部署自测',message:'Public deploy smoke test',anchor:'branch-v1-p32-2p8.3h0.2p8',x:.3,y:.4},g);assert.ok(id);
assert.equal((await json('room.read',{room},o)).data.items[0].id,id);
assert.equal((await json('item.remove',{room,id},o)).res.status,200);
assert.equal((await json('invite.revoke',{room},o)).res.status,200);
assert.equal((await json('invite.accept',{token},g)).res.status,403);
console.log('PASS HTTPS, Cloudflare D1 card sharing, authorization and cleanup.');
