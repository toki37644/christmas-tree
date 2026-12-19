import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import {createHash} from 'node:crypto';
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
// Only this exact snow scene was approved for Netlify on December 14.
const snow=readFileSync('../task-v21-clean-window/task-v14-integrated-room/site/assets/night-exterior-local-only.glb');
if(createHash('sha256').update(snow).digest('hex')!=='9b456ea706018f66771c727f6d6ed5607ee2f038f6bfd17bcad5f9e7810484c0')throw Error('Snow asset changed');
writeFileSync(dir+'/public/assets/winter-street-9b456ea7.glb',snow);
// Use the reviewed scene on direct visits and invitation links, preserving the hash.
writeFileSync(dir+'/public/index.html',html.replace('</head>',`<script>
{
  const url = new URL(location.href);
  globalThis.noelAssetMirror='https://968cc16b.christmas-room-noel-8842.pages.dev/';
  globalThis.noelSnowURL='./assets/winter-street-9b456ea7.glb';
  globalThis.noelCombinedEntry=location.hostname.endsWith('.netlify.app');
  if (!url.searchParams.has('style')) {
    url.searchParams.set('style', 'b');
    history.replaceState(history.state, '', url);
  }
}
</script>
</head>`));
console.log('Prepared isolated Netlify release.');
