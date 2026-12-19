// Build only: meshoptimizer 0.23.0 (MIT, github.com/zeux/meshoptimizer)
// draco3dgltf 1.5.7 (Apache-2.0, github.com/google/draco)
import fs from 'node:fs';
import draco from './.preview.local/mesh-tools/node_modules/draco3dgltf/draco3dgltf.js';
import {MeshoptSimplifier as S} from './.preview.local/mesh-tools/node_modules/meshoptimizer/meshopt_simplifier.module.js';
const [D,E]=await Promise.all([draco.createDecoderModule({}),draco.createEncoderModule({}),S.ready]);
const bytes=fs.readFileSync(process.argv[2]),size=bytes.readUInt32LE(12);
const gltf=JSON.parse(bytes.subarray(20,20+size)),bin=bytes.subarray(28+size);
const cache=new Map(),result={};
for(const m of gltf.meshes){
 if(m.primitives.length!==1)continue;
 const ext=m.primitives[0].extensions.KHR_draco_mesh_compression;
 const {byteOffset:a,byteLength:n}=gltf.bufferViews[ext.bufferView];
 if(n<12500||JSON.stringify(ext.attributes)!=='{"POSITION":0,"NORMAL":1,"TEXCOORD_0":2}')continue;
 if(!cache.has(a))cache.set(a,reduce(bin.subarray(a,a+n)));
 result[ext.bufferView]=cache.get(a);
}
console.log(JSON.stringify(result));
function reduce(raw){
 const decoder=new D.Decoder(),mesh=new D.Mesh(),buf=new D.DecoderBuffer();
 buf.Init(new Int8Array(raw),raw.length);
 if(!decoder.DecodeBufferToMesh(buf,mesh).ok())throw Error('Bad geometry');
 const ix=new Uint32Array(mesh.num_faces()*3),face=new D.DracoInt32Array();
 for(let i=0;i<mesh.num_faces();i++){
  decoder.GetFaceFromMesh(mesh,i,face);
  for(let k=0;k<3;k++)ix[3*i+k]=face.GetValue(k);
 }
 const attrs=[3,3,2].map((stride,id)=>{
  const f=new D.DracoFloat32Array();
  decoder.GetAttributeFloatForAllPoints(mesh,decoder.GetAttributeByUniqueId(mesh,id),f);
  const data=Float32Array.from({length:f.size()},(_,i)=>f.GetValue(i));
  D.destroy(f);return {stride,data};
 });
 for(const v of [mesh,face,buf,decoder])D.destroy(v);
 let [indices]=S.simplify(ix,attrs[0].data,3,Math.max(36,3*Math.floor(ix.length*.045)),.04,['Prune']);
 if(indices.length<36)indices=ix;
 const [remap,count]=S.compactMesh(indices);
 const builder=new E.MeshBuilder(),dst=new E.Mesh(),enc=new E.Encoder(),out=new E.DracoInt8Array();
 builder.AddFacesToMesh(dst,indices.length/3,indices);
 attrs.forEach(({data,stride},id)=>{
  const array=new Float32Array(count*stride);
  for(let i=0;i<remap.length;i++)if(remap[i]<count)array.set(data.subarray(i*stride,i*stride+stride),remap[i]*stride);
  const type=[E.POSITION,E.NORMAL,E.TEX_COORD][id];
  builder.AddFloatAttributeToMesh(dst,type,count,stride,array);
  enc.SetAttributeQuantization(type,[11,7,10][id]);
 });
 enc.SetSpeedOptions(2,2);
 const len=enc.EncodeMeshToDracoBuffer(dst,out);
 if(len<1)throw Error('Encode failed');
 const data=Buffer.from(Int8Array.from({length:len},(_,i)=>out.GetValue(i))).toString('base64');
 for(const v of [builder,dst,enc,out])E.destroy(v);
 return {data,count,indices:indices.length};
}
