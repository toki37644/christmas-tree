import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const hook=registerHooks({resolve(name,ctx,next){
  const path=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  return path?{url:new URL('../public/vendor/'+path,import.meta.url).href,shortCircuit:true}:next(name,ctx);
}});
const {layoutGifts}=await import('../public/gift-model.js');
hook.deregister();

const {freePosition,makePose,fits}=await import('../public/gift-layout.js');
test('连续坐标、旧礼盒叠放、移回空地和重新加载',()=>{
  const gifts=[{slot:2,wrap:'gold'},{slot:4,wrap:'red'}];
  const {poses}=layoutGifts(gifts);
  for(let i=0;i<24;i++){
    const x=-.55+i*.01,z=.1+i*.001;
    assert.deepEqual(freePosition(15,'red',poses,x,z),{x,z,base:null});
  }
  const base=poses.get(2);
  const placement=freePosition(15,'red',poses,base.x,base.z,2);
  const top=makePose(15,'red',placement,poses);
  assert.ok(Math.abs(top.y-top.scale*.008-base.top)<1e-7);
  const saved=layoutGifts([...gifts,{slot:15,wrap:'red',placement}]).poses;
  assert.deepEqual(saved.get(15),top);
  assert.equal(fits(top,saved),false);
  assert.equal(freePosition(16,'red',saved,base.x,base.z,2),null);
  assert.equal(freePosition(16,'red',saved,-.55,.2).base,null);
});
test('旧房间的礼盒恢复原位',()=>{
  const {poses}=layoutGifts(Array.from({length:15},(_,slot)=>({slot,wrap:'red'})));
  assert.equal(poses.size,15);
  assert.equal(poses.get(8).x,-1.137);
  assert.equal(poses.get(10).base,2);
});
test('旧房间先放的礼物保留在下层，补齐配对时不会漂浮',()=>{
  for(let slot=9;slot<15;slot++){
    const first={slot,wrap:'gold'};
    const {poses}=layoutGifts([first]);
    assert.equal(poses.get(slot).base,null);
    const other=[0,2,1,5,7,4][slot-9];
    assert.ok(Number.isInteger(other));
    const next=layoutGifts([first,{slot:other,wrap:'snow'}]);
    assert.deepEqual(next.poses.get(slot),poses.get(slot));
    assert.equal(next.poses.get(other).base,slot);
  }
});
