import assert from 'node:assert/strict';
import room from '../netlify-backup/room.mjs';
const origin=process.env.TEST_MIRROR||'https://local-test-mirror.netlify.app';
const call=async(op,data={},cookie='',other=origin,extra={})=>{const req=new Request(origin+'/api',{method:'POST',headers:{origin:other,'content-type':'application/json',...(cookie?{cookie}:{}),...extra},body:JSON.stringify({op,...data})});const r=await room(req);return [r,await r.json()]};
async function session(){const [r]=await call('session'); assert.equal(r.status,200); const h=r.headers.get('set-cookie'); assert.match(h,/; SameSite=Lax; HttpOnly; Secure;/); assert.match(r.headers.get('cache-control'),/no-store/); return h.split(';')[0]}
assert.equal((await call('session',{},'','https://example.org'))[0].status,403);
assert.equal((await call('session',{},'',origin,{'content-length':'1900001'}))[0].status,400);
const [initial,first]=await call('room.enter');
assert.equal(first.role,'owner');
const owner=initial.headers.get('set-cookie').split(';')[0],guest=await session();
assert.equal((await call('room.enter',{},owner))[1].id,first.id);
const [,created]=await call('bootstrap',{},owner);const {room:id}=created; assert.ok(id);
const [,invite]=await call('invite.create',{room:id},owner);assert.ok(invite.token);
try{
 assert.equal((await call('room.enter',{token:invite.token},guest))[1].role,'visitor');
 assert.equal((await call('room.read',{room:id},guest))[0].status,403);
 assert.equal((await call('invite.accept',{token:invite.token},guest))[1].room,id);
 const [r,card]=await call('item.add',{room:id,token:invite.token,key:crypto.randomUUID(),kind:'card',style:'card',name:'Mirror smoke',message:'temporary',anchor:'branch-v1-p32-2p8.3h0.2p8',x:.3,y:.4},guest);
 assert.equal(r.status,200);assert.ok(card.id);
 assert.equal((await call('room.read',{room:id},owner))[1].items[0].id,card.id);
 assert.equal((await call('item.remove',{room:id,id:card.id},owner))[0].status,200);
}finally{await call('invite.revoke',{room:id},owner)}
console.log('PASS proxy origin validation, isolated visit, shared cloud DB, persistence and cleanup.');
