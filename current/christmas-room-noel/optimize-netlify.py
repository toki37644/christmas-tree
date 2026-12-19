"""Build exact geometry subset for the mounted fir. Original files remain untouched."""
from pathlib import Path
import hashlib, struct, json, shutil, gzip, re, os, subprocess, sys
from fontTools import subset

src=Path('.release-netlify/public')
dest=Path('review/perf-mobile')
shutil.copytree(src,dest,dirs_exist_ok=True,ignore=shutil.ignore_patterns('room-*-gz'))
asset='assets/room-v32-lite-tuned.glb'
b=(src/asset).read_bytes()
assert hashlib.sha256(b).hexdigest()=='de64a84296c5a11e97fbb4448dad9fe012451880ec8f89b8b82b0d733f96f8bc'
n=struct.unpack_from('<I',b,12)[0]
j=json.loads(b[20:20+n]);d=b[28+n:]
# Measured after raiseRoom with the pinned asset, before replaceRoomTree.
j['scenes'][0].setdefault('extras',{})['originalFirY']=[0,2.9934680461883545]
def visit(i,role=None):
    o=j['nodes'][i]
    role=o.get('extras',{}).get('pickRole',role)
    if role=='tree':o.pop('mesh',None)
    for c in o.get('children',[]):visit(c,role)
for i in j['scenes'][0]['nodes']:visit(i)

def compact(key,refs):
    refs=list(refs)
    used=sorted(set(obj[k] for obj,k in refs))
    ids={v:i for i,v in enumerate(used)}
    j[key]=[j[key][i] for i in used]
    for obj,k in refs:obj[k]=ids[obj[k]]
compact('meshes',((o,'mesh') for o in j['nodes'] if 'mesh' in o))
ps=[p for m in j['meshes'] for p in m['primitives']]
compact('accessors',[(p,'indices') for p in ps]+[(p['attributes'],k) for p in ps for k in p['attributes']])
compact('materials',((p,'material') for p in ps))
def textures(obj):
    for k,v in obj.items():
        if isinstance(v,dict):
            if k.endswith('Texture') and 'index' in v:yield v,'index'
            else:yield from textures(v)
compact('textures',(ref for m in j['materials'] for ref in textures(m)))
compact('images',((t,'source') for t in j['textures']))
refs=[(p['extensions']['KHR_draco_mesh_compression'],'bufferView') for p in ps]
compact('bufferViews',refs+[(i,'bufferView') for i in j['images']])
out=bytearray()
offsets={}
for v in j['bufferViews']:
    a=v.get('byteOffset',0);data=d[a:a+v['byteLength']]
    if data not in offsets:
        offsets[data]=len(out)
        out.extend(data);out.extend(bytes(-len(out)%4))
    v['byteOffset']=offsets[data]
j['buffers'][0]['byteLength']=len(out)
meta=json.dumps(j,separators=(',',':')).encode()
meta+=b' '*(-len(meta)%4)
raw=struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(out),len(meta),b'JSON')+meta+struct.pack('<I4s',len(out),b'BIN\0')+out
(dest/asset).write_bytes(raw)
blob=gzip.compress(raw,compresslevel=9,mtime=0)
key=hashlib.sha256(raw).hexdigest()[:12]
directory='./assets/room-'+key+'-gz/'
folder=dest/directory
folder.mkdir(exist_ok=True)
sizes=[]
for a in range(0,len(blob),730*1024):
    part=blob[a:a+730*1024]
    (folder/f'{len(sizes):02}.bin').write_bytes(part)
    sizes.append(len(part))
spec=dict(dir=directory,sizes=sizes,original=len(raw),gzip=True)
mobile=json.loads(subprocess.check_output([os.getenv('MIP_PYTHON',sys.executable),'mobile-mips.py',dest]))
print('Mobile first load',sum(mobile['sizes']))
print(len(raw),len(blob),len(j['images']),sizes)
headers=dest/'_headers'
headers.write_text((src/'_headers').read_text().replace('de64a84296c5',key)+'\n'+mobile['dir'][1:]+'*\n  Cache-Control: public, max-age=31536000, immutable\n')
# Keep the complete font available for names and messages outside the UI set.
chars=set(chr(i) for i in range(32,127))
for pattern in ['*.html','*.js','*.css']:
    for f in src.glob(pattern):chars.update(f.read_text(encoding='utf8'))
subset.main([str(src/'assets/zpix.ttf'),'--text='+''.join(sorted(chars)),'--flavor=woff2','--output-file='+str(dest/'assets/ui.woff2')])
css=(src/'room-ascii.css').read_text(encoding='utf8')
css=css.replace('font-family:Zpix;', 'font-family:ZpixFull;').replace('--type:Zpix,','--type:Zpix,ZpixFull,')
(dest/'room-ascii.css').write_text("@font-face{font-family:Zpix;src:url('./assets/ui.woff2') format('woff2');font-display:swap}\n"+css,encoding='utf8')
html=(src/'index.html').read_text(encoding='utf8')
html=re.sub(r'globalThis.noelModelSpec=\{[^<]+\}', 'globalThis.noelModelSpec='+json.dumps(spec,separators=(',',':')),html)
html=html.replace('zpix.ttf','ui.woff2').replace('font/ttf','font/woff2')
layout=(src/'assets/web-contract-v32.json').read_text(encoding='utf8')
rig=(src/'assets/amber-light-rig.json').read_text(encoding='utf8')
transport=(src/'room-transport.js').read_text(encoding='utf8')
html=html.replace('<script src="./room-transport.js"></script>','')
boot='globalThis.noelLayout='+layout+';globalThis.noelRig='+rig+';'
boot+="if(matchMedia('(pointer:coarse), (max-width: 820px)').matches&&globalThis.DecompressionStream)globalThis.noelModelSpec="+json.dumps(mobile)+";"
html=html.replace('<link rel="stylesheet" href="./scene.css">','')
html=html.replace('<link rel="stylesheet" href="./features.css">','')
html=html.replace('<link rel="stylesheet" href="./room-ascii.css">','')
styles='\n'.join((dest/name).read_text(encoding='utf8') for name in ['scene.css','features.css','room-ascii.css'])
html=html.replace('</head>','<script>'+boot+transport+'</script><style>'+styles+'</style></head>')
arrival=(src/'arrival.js').read_text(encoding='utf8')
html=html.replace('<script src="./arrival.js"></script>','<script>'+arrival+'</script>')
html=html.replace('</head>', '''<link rel="modulepreload" href="./scene.js">
<link rel="preconnect" href="https://968cc16b.christmas-room-noel-8842.pages.dev" crossorigin>
</head>''')
(dest/'index.html').write_text(html,encoding='utf8')

p=dest/'room-music.js'
p.write_text(p.read_text(encoding='utf8').replace("i===intro?'./music/snow-on-eaves.wav'", """i===intro?(new Audio().canPlayType('audio/flac')?'./music/snow-on-eaves.flac':'./music/snow-on-eaves.wav')"""),encoding='utf8')
# Build from the same source revision as prepare-netlify.mjs.
def tool(name):
    return os.getenv(name.upper()) or shutil.which(name) or name
subprocess.run([tool('esbuild'),'public/scene.js','--bundle','--legal-comments=inline','--format=esm','--minify','--target=es2020',
    '--external:./room-music.js','--alias:three=./public/vendor/three.module.min.js',
    '--alias:three/addons=./public/vendor/addons','--outfile='+str(dest/'scene.js')],check=True)
version=hashlib.sha256((dest/'scene.js').read_bytes()).hexdigest()[:12]
(dest/'index.html').write_text(html.replace('./scene.js','./scene.js?v='+version),encoding='utf8')
audio=dest/'music/snow-on-eaves.flac'
wav=src/'music/snow-on-eaves.wav'
subprocess.run([tool('ffmpeg'),'-v','error','-y','-i',wav,'-compression_level','12',audio],check=True)
def pcm(path):
    return subprocess.check_output([tool('ffmpeg'),'-v','error','-i',path,'-f','md5','-'])
assert pcm(wav)==pcm(audio)
expected={f.relative_to(src) for f in src.rglob('*') if f.is_file() and 'room-de64a84296c5-gz' not in f.parts}
expected.update([audio.relative_to(dest),Path('assets/ui.woff2')])
expected.update((folder/f'{i:02}.bin').relative_to(dest) for i in range(len(sizes)))
expected.update(Path(mobile['dir'])/f'{i:02}.bin' for i in range(len(mobile['sizes'])))
expected.update(Path(mobile['dir'])/name for name in ['shape.bin','detail.bin'])
assert {f.relative_to(dest) for f in dest.rglob('*') if f.is_file()}==expected,'Unexpected staging files'
assert gzip.decompress(b''.join(f.read_bytes() for f in sorted(folder.glob('*.bin'))))==raw

