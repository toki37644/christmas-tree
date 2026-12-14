const UPSTREAM='https://christmas-room-noel-8842.pages.dev';
const common={
  'cache-control':'private, no-store',
  'netlify-cdn-cache-control':'no-store',
  'referrer-policy':'no-referrer',
  'x-content-type-options':'nosniff',
};
const fail=(error,status)=>Response.json({error},{status,headers:common});
function sid(header=''){
  return /(?:^|;\s*)room_sid=([a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12})(?:;|$)/.exec(header)?.[1];
}
export default async function room(req){
  const url=new URL(req.url);
  const isApi=url.pathname==='/api',isImage=url.pathname==='/image';
  if(!isApi&&!isImage)return fail('not_found',404);
  if(isApi&&(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json'))return fail('denied',403);
  if(isImage&&req.method!=='GET')return fail('denied',403);
  const current=sid(req.headers.get('cookie')||'');
  const headers={};
  if(current)headers.cookie='room_sid='+current;
  let body;
  if(isApi){
    if(Number(req.headers.get('content-length'))>1900000)return fail('invalid',400);
    body=await req.arrayBuffer();
    if(body.byteLength>1900000)return fail('invalid',400);
    headers.origin=UPSTREAM;
    headers['content-type']='application/json';
  }else if(!current){return fail('denied',403)}
  const target=new URL(url.pathname,UPSTREAM);
  if(isImage){
    const room=url.searchParams.get('room')||'',id=url.searchParams.get('id')||'';
    if(room.length>80||id.length>80)return fail('invalid',400);
    target.searchParams.set('room',room);
    target.searchParams.set('id',id);
  }
  try{
    const response=await fetch(target,{method:req.method,body,headers,redirect:'manual',signal:AbortSignal.timeout(18000)});
    const type=response.headers.get('content-type')||'';
    if(!/^application\/json(?:;|$)/i.test(type)&&!(isImage&&response.ok&&/^image\/png(?:;|$)/i.test(type)))return fail('storage_busy',503);
    const out=new Headers(common);
    out.set('content-type',type);
    const next=sid(response.headers.get('set-cookie')||'');
    if(isApi&&response.ok&&next)out.set('set-cookie','room_sid='+next+'; Path=/; SameSite=Lax; HttpOnly; Secure; Max-Age=31536000');
    return new Response(response.body,{status:response.status,headers:out});
  }catch{return fail('storage_busy',503)}
}
export const config={path:['/api','/image']};
