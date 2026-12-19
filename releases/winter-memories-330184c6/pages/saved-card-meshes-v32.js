import * as T from 'three';
import {decodeTreePosition} from './card-anchors-v32.js';
import {createPostcardModel} from './pixel-postcard.js';

export function createSavedCardMeshes(scene,options={}){
  const root=new T.Group();root.name='User greeting cards';scene.add(root);
  const meshes=new Map(), resolve=options.resolve??decodeTreePosition;
  // Share the stock, ink and cord across the whole room. Messages stay in the reader.
  const templates=new Map();
  const hookGeometry=new T.CylinderGeometry(.0014,.0014,1,6);
  const hookMaterial=new T.MeshStandardMaterial({color:0xc58f3c,metalness:.45});
  function make(p,id,style){
    if(!templates.has(style))templates.set(style,createPostcardModel(style));
    const template=templates.get(style);
    const g=template.clone();
    // Stay on the original picking ray even when the branch is deep inside the tree.
    const ray=options.eye.clone().sub(p),distance=ray.length();
    ray.normalize();
    let clearance=.045;
    for(const v of options.treePoints){
      const dx=v.x-p.x,dz=v.z-p.z;
      if(Math.abs(dx*ray.z-dz*ray.x)<.079&&v.y<p.y+.03&&v.y>p.y-.21)
        clearance=Math.max(clearance,dx*ray.x+dz*ray.z+.055);
    }
    g.position.copy(p).addScaledVector(ray,Math.max(0,Math.min(clearance,distance-.48)));
    g.rotation.set(-.12,Math.atan2(ray.x,ray.z)*.72,-.05,'YXZ');
    g.userData.cardId=id;
    const hook=new T.Mesh(hookGeometry,hookMaterial);
    hook.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),ray);
    hook.scale.y=g.position.distanceTo(p);
    hook.position.lerpVectors(g.position,p,.5);
    root.add(hook);
    g.addEventListener('removed',()=>hook.removeFromParent());
    root.add(g);
    return g;
  }
  let draft,anchor,draftStyle;
  return {
    sync(items){
      const keys=new Set();
      for(const item of items){
        if(item.kind!=='card')continue;
        const p=resolve(item.anchor);if(!p)continue;
        keys.add(item.id);
        let mesh=meshes.get(item.id);
        if(!mesh||mesh.userData.anchor!==item.anchor){
          mesh?.removeFromParent();
          mesh=make(p,item.id,item.style);
          mesh.userData.anchor=item.anchor;
          meshes.set(item.id,mesh);
        }
        mesh.children[0].rotation.y=item.flipped?Math.PI:0;
      }
      for(const [key,o] of meshes)if(!keys.has(key)){o.removeFromParent();meshes.delete(key);}
      return meshes.size;
    },
    preview(next,style){
      if(next===anchor&&style===draftStyle)return false;
      draft?.removeFromParent();
      anchor=next;draftStyle=style;
      const p=next&&resolve(next);
      draft=p?make(p,null,style):null;
      return true;
    },
    bounds(id,screen){
      const g=id==null?draft:meshes.get(id);
      if(!g)return;
      const project=(x,y)=>screen(g.localToWorld(new T.Vector3(x,y,.018)));
      const [x,y]=project(0,-.115);
      const corners=[-.05,.05].flatMap(u=>[-.04,-.19].map(v=>project(u,v)));
      const span=i=>2*Math.max(...corners.map(c=>Math.abs(c[i]-(i?y:x))));
      return [x,y,span(0),span(1)];
    },
    has:id=>meshes.has(id),
    count:()=>meshes.size,
  };
}
