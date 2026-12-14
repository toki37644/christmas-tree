import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {mkdirSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
const p='.release-8842/pages';
const raw=readFileSync(join(p,'assets/room-v32-lite-tuned.glb'));
const gz=gzipSync(raw,{level:9});
if(!gunzipSync(gz).equals(raw))throw Error('Lossless check failed');
const key=createHash('sha256').update(raw).digest('hex').slice(0,12);
const gzip=gz.length<raw.length*.93;
const payload=gzip?gz:raw;
const dir='./assets/room-'+key+(gzip?'-gz':'')+'/';
mkdirSync(join(p,dir),{recursive:true});
const size=730*1024,parts=[];
for(let at=0;at<payload.length;at+=size){
  const file=payload.subarray(at,at+size);
  writeFileSync(join(p,dir,String(parts.length).padStart(2,'0')+'.bin'),file);
  parts.push(file.length);
}
const spec={dir,sizes:parts,original:raw.length,gzip};
const h=join(p,'index.html'),html=readFileSync(h,'utf8');
if(!html.includes('</head>'))throw Error('No HTML head');
writeFileSync(h,html.replace('</head>', '<script>globalThis.noelModelSpec='+JSON.stringify(spec)+'</script>\n<script src="./room-transport.js"></script>\n</head>'));
const headers=join(p,'_headers');
writeFileSync(headers,readFileSync(headers,'utf8')+'\n/assets/room-'+key+(gzip?'-gz':'')+'/*\n  Cache-Control: public, max-age=31536000, immutable\n');
console.log(JSON.stringify({original:raw.length,transfer:payload.length,parts:parts.length,largest:Math.max(...parts),gzip,sha256:key}));
