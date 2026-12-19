// The first frame is fully interactive. Restore the exact original buffers
// on the existing objects, keeping transforms, picking and animation state.
export async function restoreDetails(root,draco,redraw){
  const spec=globalThis.noelModelSpec;
  if(!spec?.shape)return;
  const shapes=new Map(),images=new Map();
  function add(map,range,value){
    if(!range)return;
    const [start,length]=range;
    if(!map.has(start))map.set(start,{length,targets:new Set()});
    map.get(start).targets.add(value);
  }
  root.traverse(o=>{
    if(!o.isMesh)return;
    add(shapes,o.userData.fullShape,o);
    for(const material of [o.material].flat()){
      for(const t of Object.values(material||{})){
        if(t?.isTexture)add(images,t.userData.fullMip,t);
      }
    }
  });
  const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  async function read(name){
    if(globalThis.noelPublicAsset)return globalThis.noelPublicAsset(spec.dir+name+'.bin',spec[name]);
    const response=await fetch(spec.dir+name+'.bin',{priority:'low'});
    const bytes=await response.arrayBuffer();
    if(!response.ok||bytes.byteLength!==spec[name])throw Error('Incomplete '+name);
    return bytes;
  }
  async function geometry(){
    const bytes=await read('shape');
    for(const [a,{length,targets}] of shapes){
      const geo=await draco.decodeGeometry(bytes.slice(a,a+length),{
        attributeIDs:{position:0,normal:1,uv:2},
        attributeTypes:{position:'Float32Array',normal:'Float32Array',uv:'Float32Array'},
        useUniqueIDs:true
      });
      geo.computeBoundingBox();
      for(const mesh of targets){
        const old=mesh.geometry;
        mesh.geometry=geo;
        old.dispose();
      }
      await tick();
    }
    redraw();
  }
  async function textures(){
    const bytes=await read('detail');
    for(const [a,{length,targets}] of images){
      const first=targets.values().next().value;
      const url=URL.createObjectURL(new Blob([bytes.slice(a,a+length)],{type:first.userData.mimeType}));
      try{
        const img=new Image();
        await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
        for(const t of targets){t.image=img;t.needsUpdate=true;}
      }finally{URL.revokeObjectURL(url);}
      await tick();
    }
    redraw();
  }
  try{await geometry();}catch(e){console.warn('Fine geometry unavailable',e);}
  finally{draco.dispose();}
  try{await textures();}catch(e){console.warn('Fine textures unavailable',e);}
  globalThis.noelDetailCounts=[shapes.size,images.size];
}
