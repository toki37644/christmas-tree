import {mkdirSync,readFileSync,writeFileSync,copyFileSync,readdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
const src='review/perf-mobile',dest='.release-8842/static-edge/files';
const files=readdirSync(src,{recursive:true}).map(x=>x.replaceAll('\\','/')).filter(x=>
 /^(assets\/(?:start|room)-[a-f0-9]{12}(?:-gz)?\/(?:\d\d|shape|detail)\.bin|assets\/(?:winter-street-9b456ea7\.glb|ui\.woff2|zpix\.ttf|room-v32-lite-tuned\.glb)|music\/(?:christmas\/(?:[1-9]|1[0-4])\.mp3|snow-on-eaves\.(?:flac|wav)))$/.test(x));
if(files.length!==35)throw Error('Unexpected resources '+files.length);
for(const f of files){
 mkdirSync(dirname(join(dest,f)),{recursive:true});
 copyFileSync(join(src,f),join(dest,f));
}
writeFileSync(join(dest,'_headers'),'/*\n  Access-Control-Allow-Origin: *\n  Timing-Allow-Origin: *\n  Cache-Control: public, max-age=86400\n  X-Robots-Tag: noindex\n');
if(readdirSync(dest,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).length!==files.length+1)throw Error('Unexpected mirror content');
console.log('Public asset mirror',files.length);

