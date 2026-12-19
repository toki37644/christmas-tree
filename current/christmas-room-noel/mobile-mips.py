"""Generate a mobile GLB with small first mip levels and exact deferred originals."""
from pathlib import Path
import subprocess,base64
import gzip,hashlib,json,struct,io,sys
from PIL import Image
root=Path(sys.argv[1])
raw=(root/'assets/room-v32-lite-tuned.glb').read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
j=json.loads(raw[20:20+n])
data=raw[28+n:]
views=j['bufferViews']
imgs={im['bufferView']:im for im in j['images']}
lod=json.loads(subprocess.check_output(['node','mobile-lod.mjs',root/'assets/room-v32-lite-tuned.glb']))
high=bytearray()
full={}
for node in j['nodes']:
    if 'mesh' not in node:continue
    p=j['meshes'][node['mesh']]['primitives'][0]
    idx=p['extensions']['KHR_draco_mesh_compression']['bufferView']
    info=lod.get(str(idx))
    if not info:continue
    v=views[idx]
    a=v['byteOffset']
    if a not in full:
        full[a]=[len(high),v['byteLength']]
        high.extend(data[a:a+v['byteLength']])
    node.setdefault('extras',{})['fullShape']=full[a]
    for k in p['attributes'].values():j['accessors'][k]['count']=info['count']
    j['accessors'][p['indices']]['count']=info['indices']
binary=bytearray()
detail=bytearray()
offsets={}
for i,v in enumerate(views):
    a=v['byteOffset']
    block=data[a:a+v['byteLength']]
    if str(i) in lod:block=base64.b64decode(lod[str(i)]['data'])
    if i in imgs and len(block)>4096:
        im=imgs[i]
        image=Image.open(io.BytesIO(block))
        image.thumbnail((96,96),Image.Resampling.LANCZOS)
        encoded=io.BytesIO()
        image.save(encoded,format=image.format,quality=83,optimize=True)
        if len(encoded.getvalue())<len(block):
            im.setdefault('extras',{})['fullMip']=[len(detail),len(block)]
            detail.extend(block)
            block=encoded.getvalue()
    if block not in offsets:
        offsets[block]=len(binary)
        binary.extend(block)
        binary.extend(bytes(-len(binary)%4))
    v['byteOffset']=offsets[block]
    v['byteLength']=len(block)
j['buffers'][0]['byteLength']=len(binary)
meta=json.dumps(j,separators=(',',':')).encode()
meta+=b' '*(-len(meta)%4)
model=struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(binary),len(meta),b'JSON')+meta+struct.pack('<I4s',len(binary),b'BIN\0')+binary
blob=gzip.compress(model,compresslevel=6,mtime=0)
key=hashlib.sha256(blob+detail+high).hexdigest()[:12]
directory='./assets/start-'+key+'/'
folder=root/directory
folder.mkdir(exist_ok=True)
(folder/'detail.bin').write_bytes(detail)
(folder/'shape.bin').write_bytes(high)
size=192*1024
sizes=[]
for a in range(0,len(blob),size):
    part=blob[a:a+size]
    (folder/f'{len(sizes):02}.bin').write_bytes(part)
    sizes.append(len(part))
assert gzip.decompress(b''.join((folder/f'{i:02}.bin').read_bytes() for i in range(len(sizes))))==model
print(json.dumps(dict(dir=directory,sizes=sizes,original=len(model),gzip=True,detail=len(detail),shape=len(high))))
