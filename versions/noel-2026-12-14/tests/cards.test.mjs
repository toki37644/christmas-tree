import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.js';
import {api} from '../public/api.js';
import {cards,commitCard} from '../public/cards.js';

test('屋主和访客封卡、换枝、确认后重新读取同一锚点',async t=>{
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../drizzle/0000_room.sql',import.meta.url),'utf8'));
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
  globalThis.document={createElement(tag){
    return fields[tag]={append(){},setAttribute(){},focus(){},addEventListener(){}};
  }};
  globalThis.location={hash:''};
  globalThis.requestAnimationFrame=()=>1;
  t.after(()=>{delete globalThis.requestAnimationFrame});
  t.after(()=>{delete globalThis.document;delete globalThis.location;db.close()});
  const {room}=await api('bootstrap');
  const {token}=await api('invite.create',{room});
  const expected=[];
  for(const role of ['owner','visitor']){
    actor=role;
    if(role==='visitor'){
      location.hash='#invite='+token;
      assert.equal((await api('invite.accept',{token})).room,room);
    }
    let view='desk';
    const read=()=>api('room.read',{room});
    const ui={room,data:await read(),go:id=>view=id,notice(){},refresh:async()=>ui.data=await read()};
    assert.equal(ui.data.role,role);
    cards(ui,{append(){}});
    fields.input.value=role;
    fields.textarea.value='平安\n<雪花>';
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
  actor='owner';location.hash='';
  assert.deepEqual((await api('room.read',{room})).items.map(i=>[i.name,i.message,i.anchor]),expected);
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
  const position=new T.Vector3(-1.24,1.652,-.97);
  const item={kind:'card',id:'one',anchor:encodeTreePosition(position)};
  for(let i=0;i<2;i++){
    const scene=new T.Scene();
    const cards=createSavedCardMeshes(scene);
    cards.sync([item]);
    assert.equal(cards.count(),1);
    let card;
    scene.traverse(o=>{if(o.userData.cardId===item.id)card=o});
    assert.ok(card.position.distanceTo(position)<.00001);
  }
});
