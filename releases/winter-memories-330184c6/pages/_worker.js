const designs={
  red:[1,.82,.87,'#a41426','#f7c56c','#ffd993'],
  gold:[1.12,.62,.80,'#e7bd78','#94152c','#fff0b4'],
  snow:[.88,.98,.83,'#fff6e3','#146045','#a78b55']
};
// Decode existing rooms only. Newly sent gifts always carry metric coordinates.
// Each entry is [x, z, yaw, outer width]. Keep the public slot IDs stable.
const anchors=[
  [-0.428,-0.65,-0.135,0.315],
  [-0.073,-0.77,0.25,0.308],
  [-0.786,-0.325,0.19,0.316],
  [-0.410,-0.203,-0.295,0.301],
  [-1.124,-0.064,-0.18,0.300],
  [-1.53,-0.240,0.24,0.324],
  [-1.741,-0.553,-0.18,0.293],
  [0.025,-1.125,-0.15,0.295],
  [-1.137,-0.397,0.085,0.271] // Inside the gap behind the two front parcels.
];
const supports=[0,2,1,5,7,4];
const pair=i=>i>=9?supports[i-9]:supports.includes(i)?9+supports.indexOf(i):null;

function layoutGifts(gifts){
  const occupied=new Map();
  function place(slot,kind){
    const anchor=slot<9?slot:pair(slot);
    const [x,z,angle,width]=anchors[anchor];
    const base=occupied.get(pair(slot));
    const [w,h,d]=designs[kind];
    const sign=anchor%2?-1:1;
    const size=anchor===4?.64:anchor===2?.72:.77;
    const scale=base?Math.min(base.width/(w+.06),base.depth/(d+.06))*size:width/(w+.06);
    const y=base?base.top:.018;
    const pose={slot,kind,scale,base:base?.slot??null,
      x:x+(base?sign*.012:0),z:z+(base ? .008 : 0),angle:angle+(base?sign*.245:0),
      y:y+.008*scale,top:y+(h+.016)*scale,width:(w+.06)*scale,depth:(d+.06)*scale};

    return pose;
  }

  // An edited gift can rest on a newer parcel. Resolve supports before dependents.
  const pending=[];
  for(const gift of gifts){
    const {slot,wrap,placement}=gift;
    if(!placement&&slot>=15)continue; // Older preview servers omit coordinates.
    const pose=placement?makePose(slot,wrap,placement,occupied):place(slot,wrap);
    if(pose)occupied.set(slot,pose);
    else pending.push(gift);
  }
  while(pending.length){
    const index=pending.findIndex(g=>occupied.has(g.placement.base));
    if(index<0)break;
    const [{slot,wrap,placement}]=pending.splice(index,1);
    occupied.set(slot,makePose(slot,wrap,placement,occupied));
  }
  return {poses:occupied};
}

// Floor and lid heights include the raised ribbon on both faces.
function makePose(slot,kind,{x,z,base},poses){
  const support=base==null?null:poses.get(base);
  if(base!=null&&!support)return null;
  const [w,h,d]=designs[kind];
  const angle=support?support.angle+(slot%2?-.19:.22):.235*Math.sin(x*4.7+z*3.1);
  const scale=support ? .78*Math.min(support.width/(w+.06),support.depth/(d+.06)):.305/(w+.06);
  const floor=support?support.top:.018;
  return {slot,kind,x,z,angle,scale,base:base??null,width:(w+.06)*scale,depth:(d+.06)*scale,
    y:floor+.008*scale,top:floor+(h+.016)*scale};
}

// Separating axes for the two rotated footprints. A small positive gap keeps
// neighbouring lids clear when they are viewed from the side.
function penetration(a,b){
  let best=null;
  for(const t of [a.angle,b.angle,a.angle+Math.PI/2,b.angle+Math.PI/2]){
    const ux=Math.cos(t),uz=-Math.sin(t);
    const radius=p=>(p.width*Math.abs(Math.cos(t-p.angle))+p.depth*Math.abs(Math.sin(t-p.angle)))/2;
    const delta=(a.x-b.x)*ux+(a.z-b.z)*uz;
    const depth=radius(a)+radius(b)-Math.abs(delta);
    if(depth<=.00001)return null;
    const dir=delta<0?-1:1;
    if(!best||depth<best.depth)best={depth,x:ux*dir,z:uz*dir};
  }
  return best;
}
function fits(p,poses){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
  if(p.base==null){
    if(p.x< -1.78||p.x>.31||p.z< -1.68||p.z>.46||
      Math.hypot(p.x+.57,p.z+.64)>1.22||Math.hypot(p.x+1.18,p.z+1.18)<.70)return false;
  }else{
    const below=poses.get(p.base);
    if(!below||p.width<.128||Math.hypot(p.x-below.x,p.z-below.z)>.074*Math.min(below.width,below.depth))return false;
  }
  for(const other of poses.values()){
    if(other.slot===p.base)continue;
    if(other.top>p.y&&p.top>other.y&&penetration(p,other))return false;
  }
  return true;
}

function freePosition(slot,kind,poses,x,z,base=null){
  if(base!=null){
    const below=poses.get(base);
    if(!below||[...poses.values()].some(p=>p.base===base))return null;
    const dx=x-below.x,dz=z-below.z;
    const k=Math.min(1,.07*Math.min(below.width,below.depth)/Math.max(.001,Math.hypot(dx,dz)));
    const placement={x:below.x+dx*k,z:below.z+dz*k,base};
    return fits(makePose(slot,kind,placement,poses),poses)?placement:null;
  }
  // Project only out of occupied space. Unobstructed points are never rounded.
  const placement={x,z,base:null};
  for(let pass=0;pass<8;pass++){
    placement.x=Math.max(-1.78,Math.min(.31,placement.x));
    placement.z=Math.max(-1.68,Math.min(.46,placement.z));
    for(const [cx,cz,r,inside] of [[-.57,-.64,1.219,true],[-1.18,-1.18,.701,false]]){
      const dx=placement.x-cx,dz=placement.z-cz,dist=Math.hypot(dx,dz);
      if(inside?dist>r:dist<r){
        placement.x=cx+(dist?dx/dist:0)*r;
        placement.z=cz+(dist?dz/dist:1)*r;
      }
    }
    const p=makePose(slot,kind,placement,poses);
    if(fits(p,poses))return placement;
    for(const other of poses.values()){
      if(other.base!=null)continue;
      const push=penetration(p,other);
      if(push){
        placement.x+=push.x*(push.depth+.002);
        placement.z+=push.z*(push.depth+.002);
        break;
      }
    }
  }
  return null;
}

function unpackGift({placement,...gift}){
  return placement?{...gift,placement:JSON.parse(placement)}:gift;
}
// Serve the existing Three.js client. Data belongs to a signed-in account or an
// anonymous browser. An invitation grants read/add access to one room only.
const page="<!doctype html>\r\n<html lang=\"zh-CN\">\r\n<head>\r\n  <meta charset=\"utf-8\">\r\n  <meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\r\n  <meta name=\"color-scheme\" content=\"dark\">\r\n  <title>NOËL 冬日回忆</title>\r\n  <meta name=\"referrer\" content=\"no-referrer\">\r\n  <meta name=\"description\" content=\"在雪夜小屋里看树、听唱片。写张贺卡挂上枝头，邀请朋友一起过圣诞。\">\r\n  <link rel=\"icon\" href=\"data:,\">\r\n  <link rel=\"preload\" href=\"./assets/zpix.ttf\" as=\"font\" type=\"font/ttf\" crossorigin>\r\n  <link rel=\"stylesheet\" href=\"./scene.css\">\r\n  <link rel=\"stylesheet\" href=\"./features.css\">\r\n  <link rel=\"stylesheet\" href=\"./room-ascii.css\">\r\n  <link rel=\"stylesheet\" href=\"./handwriting/editor.css\">\r\n  <script type=\"importmap\">\r\n    {\"imports\":{\"three\":\"./vendor/three.module.min.js\",\"three/addons/\":\"./vendor/addons/\"}}\r\n  </script>\n  <link rel=\"modulepreload\" href=\"./scene.js\" fetchpriority=\"high\">\r\n<script>\nglobalThis.noelSnowURL='./assets/winter-street-9b456ea7.glb';\nconst entryURL=new URL(location.href);\nif(!entryURL.searchParams.has('style')){\n  entryURL.searchParams.set('style','b');\n  history.replaceState(history.state,'',entryURL);\n}\n</script>\n</head>\r\n<body>\r\n  <main id=\"room\" aria-label=\"圣诞房间\" tabindex=\"-1\" inert>\r\n    <div id=\"view\"></div>\r\n    <button id=\"snow-shot\" type=\"button\" hidden title=\"拍照\" aria-label=\"拍照\">\r\n      <svg width=\"22\" height=\"20\" viewBox=\"0 0 22 20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" aria-hidden=\"true\"><path d=\"M2 5h5l2-3h5l2 3h4v13H2Z\"/><circle cx=\"11\" cy=\"11\" r=\"4\"/><path d=\"M16 8h2\"/></svg>拍照\r\n    </button>\r\n    <nav id=\"keyboard-views\" aria-label=\"用键盘查看房间物件\"></nav>\r\n    <button id=\"overview\" type=\"button\" hidden>‹　回到全景</button>\r\n  </main>\r\n  <dialog id=\"snow-print\" aria-label=\"照片预览\">\r\n    <img alt=\"小屋照片\">\r\n    <form method=\"dialog\">\r\n      <button>返回取景</button>\r\n      <label><input name=\"border\" type=\"checkbox\" checked autocomplete=\"off\">边框</label>\r\n      <label><input name=\"flash\" type=\"checkbox\" checked autocomplete=\"off\">闪光灯</label>\r\n      <a download>保存照片</a>\r\n    </form>\r\n  </dialog>\r\n  <p id=\"hint\" role=\"status\" hidden></p>\r\n  <section id=\"arrival\" aria-label=\"正在进入小屋\">\r\n    <div class=\"mast\">NOËL <span>冬日回忆</span></div>\r\n    <div class='mail' aria-hidden='true'></div>\r\n    <div class=\"load-copy\"><span id=\"phase\">01 / 04</span><h1 aria-label=\"Loading...\"><span aria-hidden=\"true\">Loading...</span></h1>\r\n      <p id=\"load-message\" role=\"status\">正在读取小屋</p>\r\n      <button hidden type=\"button\">重新加载</button>\r\n      <p id=\"music-hint\" hidden>轻点页面开启背景音乐</p>\r\n    </div>\r\n    <div class=\"steps\" aria-hidden=\"true\"><span>ROOM</span><span>LIGHTS</span><span>ACCESS</span><span>CARDS</span></div>\r\n  </section>\r\n  <p id=\"status\" role=\"status\" hidden></p>\r\n  <p id=\"announcement\" class=\"sr-only\" aria-live=\"polite\"></p>\r\n  <script src=\"./arrival.js\"></script>\r\n</body>\r\n</html>\r\n\r\n\r\n\r\n";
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
const room = {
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

export default {
  fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname.startsWith('/__owner_local/'))return new Response('Not found',{status:404});
    // This deployment does not sit behind the trusted ChatGPT identity proxy.
    if(request.headers.has('oai-authenticated-user-id')){
      const headers=new Headers(request.headers);
      headers.delete('oai-authenticated-user-id');
      request=new Request(request,{headers});
    }
    return room.fetch(request,env);
  }
};
