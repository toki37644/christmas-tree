import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {api} from '../public/api.js';
import {registerHooks} from 'node:module';
const threeURL=new URL('../public/vendor/three.module.min.js',import.meta.url).href;
const loader=registerHooks({resolve(name,ctx,next){
  return name==='three'?{url:threeURL,shortCircuit:true}:next(name,ctx);
}});
const {cards,commitCard}=await import('../public/cards.js');
loader.deregister();
function mockDocument(fields={}){
  const image=()=>({data:new Uint8ClampedArray(480*720*4)});
  const ctx={fillRect(){},drawImage(){},putImageData(){},getImageData:image,createImageData:image};
  return {createElement(tag){
    return fields[tag]=Object.assign(new EventTarget(),{children:[],dataset:{},append(...nodes){this.children.push(...nodes)},setAttribute(){},focus(){},getContext:()=>ctx,cloneNode:()=>this.createElement(tag)});
  }};
}

test('屋主和访客封卡、换枝、确认后重新读取同一锚点',async t=>{
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../drizzle/0000_room.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../drizzle/0002_gift_slot.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../drizzle/0003_gift_placement.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../drizzle/0001_card_style.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../drizzle/0004_room_edit.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../drizzle/0005_owner_name.sql',import.meta.url),'utf8'));
  const DB={
    prepare(query){
      const s=db.prepare(query);
      return {bind:(...args)=>({first:()=>s.get(...args),run:()=>s.run(...args),all:()=>({results:s.all(...args)})})};
    },
    batch:queries=>queries.map(q=>q.all())
  };
  let actor='owner';
  const origin='https://room.test';
  t.mock.method(globalThis,'fetch',(url,opts)=>worker.fetch(new Request(origin+url,{
    ...opts,headers:{...opts.headers,origin,'oai-authenticated-user-id':actor}
  }),{DB}));
  const fields={};
  globalThis.document=mockDocument(fields);
  globalThis.location={hash:'',search:'?writer=classic'};
  t.after(()=>{delete globalThis.document;delete globalThis.location;db.close()});
  const {room}=await api('bootstrap');
  const {token}=await api('invite.create',{room});
  await api('room.rename',{room,name:' 小雪 '});
  assert.equal((await api('room.read',{room})).ownerName,'小雪');
  await assert.rejects(api('room.rename',{room,name:'x'.repeat(13)}));
  const expected=[];
  for(const role of ['owner','visitor']){
    actor=role;
    if(role==='visitor'){
      location.hash='#invite='+token;
      assert.equal((await api('invite.accept',{token})).room,room);
      await assert.rejects(api('room.rename',{room,name:'别人'}),{code:'forbidden'});
      assert.equal((await api('room.read',{room})).ownerName,'小雪');
    }
    let view='desk';
    const read=()=>api('room.read',{room});
    const ui={room,data:await read(),go:id=>view=id,notice(){},refresh:async()=>ui.data=await read()};
    assert.equal(ui.data.role,role);
    cards(ui,{append(){}});
    fields.input.value=role;
    fields.textarea.value='平安\n<雪花>';
    fields.textarea.dispatchEvent(new Event('input'));
    assert.equal(fields.span.textContent,fields.textarea.value.length+' / 2000');
    await fields.button.onclick();
    assert.equal(view,'hang');
    ui.spot={x:.3,y:.4,anchor:'branch-v1-p32-2p8.3h0.2p8'};
    assert.equal((await read()).items.length,expected.length);
    const anchor='branch-v1-p32-2p8.'+(role==='owner'?'3h0':'3j0')+'.2r0';
    ui.spot={x:.6,y:.5,anchor};
    await Promise.all([commitCard(ui),commitCard(ui)]);
    assert.equal(view,'tree');
    expected.push([role,'平安\n<雪花>',anchor]);
    assert.deepEqual((await read()).items.map(i=>[i.name,i.message,i.anchor]),expected);
  }
  const gift={room,key:crypto.randomUUID(),name:'访客',slot:4,wrap:'snow',message:'只给屋主'};
  const saved=await api('gift.send',gift);
  assert.deepEqual(await api('gift.send',gift),saved);
  await assert.rejects(api('gift.send',{...gift,key:crypto.randomUUID()}),{code:'occupied'});
  await assert.rejects(api('gift.open',{room,id:saved.id}),{code:'forbidden'});
  assert.deepEqual((await api('room.read',{room})).gifts,[{id:saved.id,slot:4,wrap:'snow',editable:1,flipped:0}]);
  const readRoom=()=>api('room.read',{room});
  const {items,version}=await readRoom();
  assert.deepEqual(items.map(i=>i.editable),[0,1]);
  const edit=(kind,changes,v=version)=>api('room.edit',{room,version:v,kind,changes});
  await assert.rejects(edit('card',items.map(i=>({id:i.id,remove:true}))),{code:'forbidden'});
  assert.equal((await readRoom()).items.length,2);
  const moved={...items[1],anchor:'branch-v1-p32-2p8.3h0.2p8',flipped:true};
  const cardEdit=await edit('card',[moved]);
  assert.equal((await readRoom()).items[1].anchor,moved.anchor);
  assert.equal((await readRoom()).items[1].flipped,1);
  await assert.rejects(edit('gift',[{id:saved.id,remove:true}]),{code:'changed'});
  actor='other';
  await assert.rejects(edit('gift',[{id:saved.id,remove:true}],cardEdit.version),{code:'forbidden'});
  actor='visitor';
  const placement={x:-.45,z:-.22,base:null};
  const giftEdit=await edit('gift',[{id:saved.id,placement,flipped:true}],cardEdit.version);
  assert.deepEqual((await readRoom()).gifts[0].placement,placement);
  assert.equal((await readRoom()).gifts[0].flipped,1);
  actor='owner';location.hash='';
  await edit('card',[{...items[1],flipped:false}],giftEdit.version);

  actor='owner';location.hash='';
  assert.equal((await api('gift.open',{room,id:saved.id})).message,gift.message);
  assert.deepEqual((await api('room.read',{room})).items.map(i=>[i.name,i.message,i.anchor]),expected);
  const current=await readRoom();
  await edit('gift',[{id:saved.id,remove:true}],current.version);
  assert.deepEqual((await readRoom()).gifts,[]);
  actor='visitor';location.hash='#invite='+token;
  await edit('card',[{id:items[1].id,remove:true}],(await readRoom()).version);
  assert.deepEqual((await readRoom()).items.map(i=>i.id),[items[0].id]);
  actor='owner';location.hash='';
  for(const style of ['card','deer','cabin','joy','snowman']){
    await api('item.add',{kind:'card',style,room,key:crypto.randomUUID(),name:'test',message:'test',x:.6,y:.5,anchor:expected[0][2]});
    assert.equal((await api('room.read',{room})).items.at(-1).style,style);
  }
});

test('像素树保留原树全部枝头挂点，底枝接触地毯',async t=>{
  const {registerHooks}=await import('node:module');
  const url=new URL('../public/vendor/three.module.min.js',import.meta.url).href;
  const hooks=registerHooks({resolve(name,context,next){
    return name==='three'?{url,shortCircuit:true}:next(name,context);
  }});
  const saved=globalThis.location;
  t.after(()=>{hooks.deregister();globalThis.location=saved;});
  globalThis.location={search:''};
  const original=(await import('../public/mounted-tree/model.js?original')).buildFir();
  globalThis.location={search:'?style=b'};
  const {buildFir,groundBoughs}=await import('../public/mounted-tree/model.js?pixel');
  const fir=buildFir();
  fir.scale.setScalar(1.2);fir.position.y=.045;
  groundBoughs(fir,1.2,.045);
  const expected=original.userData.sculptRuntime.anchors,actual=fir.userData.sculptRuntime.anchors;
  assert.equal(actual.length,expected.length);
  actual.forEach((a,i)=>assert.deepEqual(a,expected[i],'twig '+i));
  const lowest=fir.getObjectByName('needle-tier-0').geometry.boundingBox.min.y;
  assert.ok(Math.abs(lowest*fir.scale.y+fir.position.y-.018)<.0001);
});

test('重新创建 Three.js 场景时卡片仍挂在同一三维坐标',async t=>{
  const {registerHooks}=await import('node:module');
  const url=new URL('../public/vendor/three.module.min.js',import.meta.url).href;
  const hooks=registerHooks({resolve(name,context,next){
    return name==='three'?{url,shortCircuit:true}:next(name,context);
  }});
  t.after(()=>hooks.deregister());
  const T=await import(url);
  const {createSavedCardMeshes}=await import('../public/saved-card-meshes-v32.js');
  const {encodeTreePosition}=await import('../public/card-anchors-v32.js');
  globalThis.document=mockDocument();t.after(()=>{delete globalThis.document});
  const position=new T.Vector3(-1.24,1.652,-.97);
  const item={kind:'card',id:'one',anchor:encodeTreePosition(position)};
  for(let i=0;i<2;i++){
    const scene=new T.Scene();
    const cards=createSavedCardMeshes(scene,{eye:position.clone().add(new T.Vector3(0,0,.48)),treePoints:[]});
    cards.sync([item]);
    assert.equal(cards.count(),1);
    let card;
    scene.traverse(o=>{if(o.userData.cardId===item.id)card=o});
    assert.ok(card.position.distanceTo(position)<.00001);
  }
});
