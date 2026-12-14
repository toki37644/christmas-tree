import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dir='.release-netlify';
const src='.release-8842/pages';
const files=readdirSync(src,{recursive:true});
if(!files.includes('room-transport.js'))throw Error('Build accelerated 8842 first.');
if(files.some(f=>/owner_local|\.sqlite|\.blend|\.env|local-only|private|\.jpe?g|\.png/i.test(f)))throw Error('Unexpected private input');
mkdirSync(dir+'/functions',{recursive:true});
cpSync(src,dir+'/public',{recursive:true,filter:path=>!/(?:^|[\\/])_(?:worker\.js|routes\.json)$/.test(path)});
if(readdirSync(dir+'/public').some(f=>/^_(worker\.js|routes\.json)$/.test(f)))throw Error('Never publish Cloudflare server files as assets.');
writeFileSync(dir+'/package.json','{"private":true,"type":"module"}\n');
writeFileSync(dir+'/netlify.toml',`[build]
publish = "public"
[functions]
directory = "functions"
node_bundler = "esbuild"
`);
cpSync('netlify-backup/room.mjs',dir+'/functions/room.mjs');
const html=readFileSync(dir+'/public/index.html','utf8');
if(!html.includes('noelModelSpec'))throw Error('Accelerated HTML missing.');
console.log('Prepared isolated Netlify release.');
