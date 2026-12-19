from pathlib import Path
import argparse, hashlib, os, re, shutil, zipfile
from collections import defaultdict
P=argparse.ArgumentParser()
P.add_argument('source', type=Path)
P.add_argument('target', type=Path)
P.add_argument('--public',action='store_true')
a=P.parse_args()
src=a.source.resolve()
out=a.target.resolve()
out.mkdir(parents=True,exist_ok=True)
packages=out/'archives'
packages.mkdir(exist_ok=True)
denied={'.git','node_modules','.netlify','.wrangler','.openai','.agents','.codex','.codex-attachments','.preview.local','.release-8842','.release-netlify','netlify-backup','__pycache__','private','chrome-profile','.taste-skill','user-uploads','uploads'}
def reason(p):
    n=p.name.lower()
    if n in denied: return '运行状态、工具目录或私人数据'
    if n.startswith('_handoff-') or n in {'thumbs.db','desktop.ini','.ds_store'}: return '生成目录或系统索引'
    if any(x in n for x in ('local-only','credential','api-key','secrets','private-key','auth-token')): return '本地专用资源或凭证'
    if n.startswith(('.env','.dev.vars')) or n.endswith(('.pem','.key','.pfx','.p12','.sqlite','.sqlite3','.db','.sqlite-wal','.sqlite-shm','.log','.err','.out','.jsonl','.zip','.tgz','.tar','.7z','.gz')):
        return '凭证、数据库、运行日志或旧压缩包'
    if a.public:
        if n.startswith(('perf-','netlify-')) and p.is_dir(): return '可重新生成的部署／性能输出'
        if n.endswith(('.mp3','.m4a','.flac')) or 'covers' in [x.lower() for x in p.parts]: return '第三方音频／唱片封面未确认再分发授权'
    if p.is_symlink() or (getattr(os.path,'isjunction',lambda _:False)(p)): return '符号链接／联接'
def possible_secret(p):
    if p.suffix.lower() not in {'.md','.json','.jsonc','.js','.mjs','.cjs','.css','.html','.py','.ts','.tsx','.yaml','.yml','.toml','.txt','.sql','.ini','.cmd','.ps1','.svg'}: return False
    raw=p.read_bytes()
    return bool(re.search(rb'(?:gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[a-zA-Z0-9_]{30,}|sk-(?:proj-|svcacct-)?[a-zA-Z0-9_-]{28,}|AIza[0-9A-Za-z_-]{35}|-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----)',raw))
entries=defaultdict(list)
omitted=[]
variants=[p for p in sorted(src.iterdir()) if not p.name.startswith('.') and not p.name.startswith('_handoff-')]
for variant in variants:
    top=variant.name
    candidates=[variant] if variant.is_file() else []
    if variant.is_dir():
        for parent, dirs, names in os.walk(variant,followlinks=False):
            base=Path(parent)
            for n in list(dirs):
                q=base/n
                why=reason(q)
                if why: dirs.remove(n); omitted.append((q.relative_to(src).as_posix(),why))
            candidates.extend(base/n for n in names)
    for f in candidates:
        rel=f.relative_to(src).as_posix()
        why=reason(f)
        if a.public and top=='christmas-room-noel' and (rel.split('/')[1] in {'public','worker','tests','drizzle'} or len(rel.split('/'))==2): continue
        if why and (rel!='NOEL-Codex-Lighting-Recipe.zip' or a.public) and rel not in {'christmas-room-noel/public/handwriting/medians.json.gz'}: omitted.append((rel,why)); continue
        if possible_secret(f): omitted.append((rel,'匹配密钥格式，未读取到报告')); continue
        group= 'noel-current' if top=='christmas-room-noel' else ('root-docs' if len(f.relative_to(src).parts)==1 else top)
        entries[group].append((f,rel,f.stat().st_size))
with (out/'LOCAL-EXCLUDED.tsv').open('w',encoding='utf-8') as e:
    for p,r in omitted: print(r,p,sep='\t',file=e)
with (out/'PACKAGE-INDEX.tsv').open('w',encoding='utf-8') as i, (out/'FILE-INDEX.tsv').open('w',encoding='utf-8') as manifest:
    print('archive\tfiles\tcompressed_bytes\tsha256',file=i)
    print('archive\tpath\tbytes',file=manifest)
    for group in sorted(entries,key=lambda g:(g!='noel-current',g!='root-docs',g)):
        batches=[[]]; size=0
        for row in sorted(entries[group],key=lambda r:r[1]):
            if batches[-1] and size+row[2]>600_000_000: batches.append([]); size=0
            batches[-1].append(row);size+=row[2]
        for num,batch in enumerate(batches,1):
            name=f'{group}-{num:02d}.zip'
            dest=packages/name
            temp=dest.with_suffix('.zip.partial')
            with zipfile.ZipFile(temp,'w',zipfile.ZIP_DEFLATED,compresslevel=1) as z:
                for f,rel,n in batch:
                    before=f.stat()
                    z.write(f,rel)
                    after=f.stat()
                    if (before.st_size,before.st_mtime_ns)!=(after.st_size,after.st_mtime_ns) or after.st_size!=n:
                        raise RuntimeError('Source changed during archive: '+rel)
                    print(name,rel,n,sep='\t',file=manifest)
            with zipfile.ZipFile(temp) as z:
                bad=z.testzip()
                if bad: raise RuntimeError('Bad entry: '+bad)
            temp.replace(dest)
            with dest.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
            print(name,len(batch),dest.stat().st_size,digest,sep='\t',file=i,flush=True)
            manifest.flush()
            print(name,len(batch),dest.stat().st_size,flush=True)

