import {layoutGifts,makePose,fits} from '../public/gift-layout.js';
function unpackGift({placement,...gift}){
  return placement?{...gift,placement:JSON.parse(placement)}:gift;
}
// Serve the existing Three.js client. Data belongs to a signed-in account or an
// anonymous browser. An invitation grants read/add access to one room only.
const page=/*INDEX_HTML*/null;
const headers={'cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
const reply=(data,status=200,extra={})=>Response.json(data,{status,headers:{...headers,...extra}});
function fail(reason='invalid'){throw new RoomError(reason);}
class RoomError extends Error {}
const id=()=>crypto.randomUUID();
async function digest(s){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function required(value,max=80){
  if(typeof value!=='string'||!value.trim()||value.length>max)fail();
  return value.trim();
}
function checkCard(a){
  if(a.kind!=='card'||!['card','deer','cabin','joy','snowman'].includes(a.style)||![a.x,a.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))fail();
  const match=/^branch-v1-(?:p32|m33)-([0-9a-z]{1,4})\.([0-9a-z]{1,4})\.([0-9a-z]{1,4})$/.exec(required(a.anchor));
  if(!match)fail();
  const [x,y,z]=match.slice(1).map(n=>parseInt(n,36)/500-8);
  if(x< -2.4||x>0||y<.03||y>3.2||z< -2.45||z>.1)fail();
}
// Only accept bounded, canvas-reencoded PNGs. Drop metadata chunks.
function giftPicture(data){
  if(!data)return null;
  const str=atob(required(data,1850000));
  const bytes=Uint8Array.from(str,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer);
  if(str.slice(0,8)!=='\x89PNG\r\n\x1a\n')fail();
  const clean=bytes.slice();let end=8,body=false;
  for(let i=8;i+12<=bytes.length;){
    const length=view.getUint32(i),tag=str.slice(i+4,i+8),next=i+12+length;
    if(next>bytes.length)fail();
    if(i===8){
      const w=view.getUint32(16),h=view.getUint32(20);
      if(tag!=='IHDR'||length!==13||!w||!h||w>1200||h>1200||bytes[24]!==8||![2,6].includes(bytes[25]))fail();
    }else if(tag==='IHDR')fail();
    if(tag==='IDAT')body=true;
    if(['IHDR','IDAT','IEND'].includes(tag)){
      clean.set(bytes.subarray(i,next),end);end+=next-i;
    }
    if(tag==='IEND'&&length===0&&body&&next===bytes.length)return clean.buffer.slice(0,end);
    i=next;
  }
  fail();
}
async function handle(request,{DB,ASSETS}){
  const url=new URL(request.url);
  if(!['/api','/image'].includes(url.pathname)){
    if(url.pathname==='/'&&page)return new Response(page,{headers:{'content-type':'text/html; charset=utf-8','referrer-policy':'no-referrer'}});
    return ASSETS?ASSETS.fetch(request):new Response('Not found',{status:404});
  }
  const sql=(query,...args)=>DB.prepare(query).bind(...args);
  const cookie=request.headers.get('cookie')?.match(/(?:^|;\s*)room_sid=([a-f\d-]{36})(?:;|$)/)?.[1];
  const user=request.headers.get('oai-authenticated-user-id');
  const actor=user?await digest('account:'+user):cookie?await digest('browser:'+cookie):null;
  if(url.pathname==='/image'){
    if(!actor||request.method!=='GET')fail('denied');
    const row=await sql('SELECT image FROM gifts JOIN rooms ON rooms.id=gifts.room WHERE rooms.owner=? AND gifts.room=? AND gifts.id=? AND opened=1',
      actor,url.searchParams.get('room')||'',url.searchParams.get('id')||'').first();
    if(!row?.image)fail('forbidden');
    return new Response(new Uint8Array(row.image),{headers:{...headers,'content-type':'image/png'}});
  }
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json')fail('denied');
  if(Number(request.headers.get('content-length'))>1900000)fail();
  const raw=await request.text();
  if(raw.length>1900000)fail();
  const a=JSON.parse(raw);
  if(!a||typeof a!=='object')fail();
  const op=required(a.op);
  if(op==='session'){
    const secure=url.protocol==='https:'?'; Secure':'';
    return reply({},200,actor?{}:{'set-cookie':'room_sid='+id()+'; Path=/; SameSite=Lax; HttpOnly; Max-Age=31536000'+secure});
  }
  if(!actor)fail('denied');
  if(op==='bootstrap'){
    const r=await sql('SELECT id FROM rooms WHERE owner=?',actor).first();
    if(r)return reply({room:r.id});
    await sql('INSERT INTO rooms(id,owner) VALUES(?,?) ON CONFLICT(owner) DO NOTHING',id(),actor).run();
    return reply({room:(await sql('SELECT id FROM rooms WHERE owner=?',actor).first()).id});
  }
  const invite=a.token?await digest(required(a.token)):null;
  if(op==='invite.accept'){
    const row=invite&&await sql('SELECT id FROM rooms WHERE invite=?',invite).first();
    if(!row)fail('denied');
    return reply({room:row.id});
  }
  const room=required(a.room),r=await sql('SELECT owner,invite,edit_version,owner_name FROM rooms WHERE id=?',room).first();
  const owner=r?.owner===actor;
  if(!owner&&(!invite||invite!==r?.invite))fail('denied');
  if(op==='room.read'){
    const [items,gifts]=await DB.batch([
      sql("SELECT id,'card' AS kind,name,message,x,y,anchor,style,flipped,(author=? OR ?=1) AS editable FROM cards WHERE room=? ORDER BY rowid",actor,Number(owner),room),
      sql('SELECT id,wrap,slot,placement,flipped,(author=? OR ?=1) AS editable'+(owner?',name,opened':'')+' FROM gifts WHERE room=? ORDER BY rowid',actor,Number(owner),room)
    ]);
    return reply({id:room,ownerName:r.owner_name,version:r.edit_version,role:owner?'owner':'visitor',items:items.results,gifts:gifts.results.map(unpackGift),invites:owner&&r.invite?[{active:true}]:[]});
  }
  if(op==='room.edit'){
    const card=a.kind==='card';
    if(!card&&a.kind!=='gift')fail();
    if(!Array.isArray(a.changes)||!a.changes.length||a.changes.length>500)fail();
    if(a.version!==r.edit_version)fail('changed');
    const table=card?'cards':'gifts';
    const fields=card?'style,x,y,anchor':'wrap,slot,placement';
    const rows=(await sql('SELECT id,author,flipped,'+fields+' FROM '+table+' WHERE room=? ORDER BY rowid',room).all()).results;
    const items=new Map(rows.map(row=>[row.id,card?{...row}:unpackGift(row)]));
    const updates=[],removed=[],seen=new Set();
    for(const change of a.changes){
      const key=required(change?.id);
      if(seen.has(key))fail();
      seen.add(key);
      const item=items.get(key);
      if(!item)fail('changed');
      if(!owner&&item.author!==actor)fail('forbidden');
      if(change.remove===true){
        items.delete(key);removed.push(key);continue;
      }
      if(typeof change.flipped!=='boolean')fail();
      item.flipped=Number(change.flipped);
      if(card){
        const {x,y,anchor}=change;
        checkCard({kind:'card',style:item.style,x,y,anchor});
        Object.assign(item,{x,y,anchor});
        updates.push({id:key,x,y,anchor,flipped:item.flipped});
      }else{
        if(change.placement!=null){
          const {x,z,base}=change.placement;
          if(!Number.isFinite(x)||!Number.isFinite(z)||(base!==null&&!Number.isSafeInteger(base)))fail();
          item.placement={x,z,base};
        }
        updates.push({id:key,placement:item.placement??null,flipped:item.flipped});
      }
    }
    const remaining=[...items.values()];
    if(card){
      for(const u of updates){
        if(rows.find(row=>row.id===u.id).anchor!==u.anchor&&remaining.some(i=>i.id!==u.id&&i.anchor===u.anchor))fail('occupied');
      }
    }else{
      const {poses}=layoutGifts(remaining);
      if(poses.size!==remaining.length)fail('occupied');
      for(const g of remaining){
        if(!g.placement)continue;
        const others=new Map(poses);
        others.delete(g.slot);
        if(!fits(poses.get(g.slot),others))fail('occupied');
      }
    }
    // A fresh transaction key gates both writes. Recheck additions and invitation revocation.
    const next=id();
    const queries=[sql('UPDATE rooms SET edit_version=? WHERE id=? AND edit_version=? AND (owner=? OR invite=?) AND (SELECT count(*) FROM '+table+' WHERE room=?)=? RETURNING id',
      next,room,a.version,actor,invite,room,rows.length)];
    const guard=' WHERE room=? AND (SELECT edit_version FROM rooms WHERE id=?)=? AND (?=1 OR author=?)';
    const args=[room,room,next,Number(owner),actor];
    if(removed.length)queries.push(sql('DELETE FROM '+table+guard+' AND id IN (SELECT value FROM json_each(?))',...args,JSON.stringify(removed)));
    if(updates.length){
      const columns=card?['flipped','x','y','anchor']:['flipped','placement'];
      const values=columns.map(k=>"json_extract(j.value,'$."+k+"')");
      queries.push(sql('UPDATE '+table+' SET ('+columns+')=('+values+') FROM json_each(?) AS j'+guard+
        " AND "+table+".id=json_extract(j.value,'$.id')",JSON.stringify(updates),...args));
    }
    const [result]=await DB.batch(queries);
    if(!result.results.length)fail('changed');
    return reply({version:next});
  }

  if(op==='item.add'||op==='gift.send'){
    const card=op==='item.add',table=card?'cards':'gifts';
    const name=required(a.name,60),key=required(a.key);
    const prior=()=>sql('SELECT id FROM '+table+' WHERE room=? AND author=? AND request_key=?',room,actor,key).first();
    const existing=await prior();
    if(existing)return reply(existing);
    const base=[id(),room,actor,key,name];
    let data,columns,giftCount;
    if(card){
      checkCard(a);
      columns='message,x,y,anchor,style';data=[required(a.message,2000),a.x,a.y,a.anchor,a.style];
    }else{
      if(!['red','gold','snow'].includes(a.wrap)||!!a.picture===!!a.message)fail();
      const rows=(await sql('SELECT slot,wrap,placement FROM gifts WHERE room=? ORDER BY rowid',room).all()).results.map(unpackGift);
      giftCount=rows.length;
      const {poses}=layoutGifts(rows);
      let placement=null;
      if(a.placement){
        const {x,z,base}=a.placement;
        if(!Number.isFinite(x)||!Number.isFinite(z)||(base!==null&&!Number.isSafeInteger(base)))fail();
        placement={x,z,base};
        // New IDs are sequence numbers, independent of where the box is placed.
        a.slot=rows.reduce((next,g)=>Math.max(next,g.slot+1),15);
        if(!fits(makePose(a.slot,a.wrap,placement,poses),poses))fail('occupied');
      }else{
        if(!Number.isSafeInteger(a.slot)||a.slot<0||a.slot>=15)fail();
        if(rows.some(g=>g.placement))fail('occupied');
      }
      columns='slot,wrap,message,image,placement';data=[a.slot,a.wrap,a.picture?'':required(a.message,2000),giftPicture(a.picture),placement?JSON.stringify(placement):null];
    }
    // Recheck the invitation inside the write in case it was revoked mid-request.
    const values=[...base,...data];
    await sql('INSERT OR IGNORE INTO '+table+'(id,room,author,request_key,name,'+columns+') SELECT '+values.map(()=>'?').join(',')+
      ' FROM rooms WHERE id=? AND (owner=? OR invite=?) AND edit_version=?'+(card?'':' AND (SELECT count(*) FROM gifts WHERE room=?)=?'),
      ...values,room,actor,invite,r.edit_version,...(card?[]:[room,giftCount])).run();
    const saved=await prior();
    if(!saved&&!card)fail('occupied');
    if(!saved)fail('denied');
    return reply(saved);
  }
  if(!owner)fail('forbidden');
  if(op==='room.rename'){
    if(typeof a.name!=='string'||a.name.length>24||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(a.name))fail();
    const name=a.name.trim();
    if(Array.from(name).length>12)fail();
    await sql('UPDATE rooms SET owner_name=? WHERE id=? AND owner=?',name,room,actor).run();
    return reply({ownerName:name});
  }
  if(op==='invite.create'||op==='invite.revoke'){
    const token=op==='invite.create'?id():null;
    await sql('UPDATE rooms SET invite=? WHERE id=? AND owner=?',token?await digest(token):null,room,actor).run();
    return reply({token});
  }
  if(op==='item.remove'){
    await sql('DELETE FROM cards WHERE room=? AND id=?',room,required(a.id)).run();
    return reply({});
  }
  if(op==='gift.open'){
    const gift=await sql('UPDATE gifts SET opened=1 WHERE room=? AND id=? RETURNING id,name,message,image IS NOT NULL AS has_image',room,required(a.id)).first();
    if(!gift)fail('forbidden');
    return reply({...gift,image:gift.has_image?gift.id:null});
  }
  fail();
}
export default {
  async fetch(request,env){
    try{return await handle(request,env);}
    catch(error){
      if(error instanceof RoomError)return reply({error:error.message},error.message==='invalid'?400:403);
      if(error instanceof SyntaxError||error instanceof RangeError||error.name==='InvalidCharacterError')return reply({error:'invalid'},400);
      console.error('Room database request failed',error.name);
      return reply({error:'storage_busy'},503);
    }
  }
};
