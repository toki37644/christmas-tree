import * as T from 'three'
import {printCard} from '../pixel-postcard.js'

// The room's detail pass already preserves negative alpha for fine CRT pixels.
export function preservePrint(material){
 if(new URLSearchParams(location.search).get('style')!=='b')return
 material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
     '#include <opaque_fragment>\n gl_FragColor.a=-4.;')
 }
}

// Coordinates are relative to the top of Desk.Top in room-v32-lite-tuned.
export function createDeskCard(scene,root){
 const envelope=[]
 root.traverse(node=>{
   const name=node.userData.name||node.name
   if(/^Letter.Refined (?!ballpoint)/.test(name))envelope.push(node)
 })
 envelope.forEach(node=>node.removeFromParent())
 const home=new T.Vector3(.44,.7615,-1.923)
 const flat=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0))
 const reverse=flat.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI))
 const paper=new T.Group()
 paper.userData.pickRole='desk'
 paper.scale.setScalar(.000215)
 paper.position.copy(home);paper.quaternion.copy(flat)
 scene.add(paper)
 const edge=new T.Mesh(new T.BoxGeometry(800,1200,5),new T.MeshStandardMaterial({color:0xe8ce9c}))
 paper.add(edge)
 const faces=[1,-1].map(side=>{
   const face=new T.Mesh(new T.PlaneGeometry(800,1200),new T.MeshBasicMaterial({toneMapped:false}))
   preservePrint(face.material)
   face.position.z=3.4*side
   if(side<0)face.rotation.y=Math.PI
   paper.add(face)
   return face
 })
 const pad=document.createElement('canvas')
 pad.width=960;pad.height=1360
 const ctx=pad.getContext('2d')
 ctx.filter='blur(20px)';ctx.fillStyle='#230900';ctx.fillRect(80,80,800,1200)
 const cast=new T.Mesh(new T.PlaneGeometry(960,1360),new T.MeshBasicMaterial({
   map:new T.CanvasTexture(pad),transparent:true,depthWrite:false,opacity:.55
 }))
 cast.userData.nonBlocking=true
 cast.position.copy(home).add(new T.Vector3(.002,-.001,.002))
 cast.scale.copy(paper.scale);cast.quaternion.copy(flat);scene.add(cast)
 let current
 function choose(id){
   if(id===current)return
   current=id
   faces.forEach((face,i)=>{
     const stock=printCard(i===1,id)
     if(i){
       const c=stock.getContext('2d')
       c.scale(stock.width/800,stock.height/1200)
       c.fillStyle='rgba(130,81,43,.65)'
       for(let y=310;y<=998;y+=86)c.fillRect(67,y,666,3.6)
     }
     const map=new T.CanvasTexture(stock)
     map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
     face.material.map?.dispose();face.material.map=map;face.material.needsUpdate=true
   })
 }
 choose('card')
 const desk={home,flat,reverse,paper,cast,choose,adjust:null,
   leave(){
     desk.adjust=null
     const position=paper.position.clone(),rotation=paper.quaternion.clone(),opacity=cast.material.opacity
     return t=>{
       paper.position.lerpVectors(position,home,t)
       paper.quaternion.slerpQuaternions(rotation,flat,t)
       cast.material.opacity=T.MathUtils.lerp(opacity,.55,t)
       if(t===1)choose('card')
     }
   }}
 return desk
}
