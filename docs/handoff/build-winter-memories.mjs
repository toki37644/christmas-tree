import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const [output,config,snow]=process.argv.slice(2);
if(!output||!config) throw Error('Use: node docs/handoff/build-winter-memories.mjs <new-output-dir> <local-D1-config.json> [approved-snow.glb]');
const stage=resolve(output);
const source=fileURLToPath(new URL('../../current/christmas-room-noel/',import.meta.url));
const media=fileURLToPath(new URL('./winter-memories-assets/',import.meta.url));
if(existsSync(stage)||stage.startsWith(source)||source.startsWith(stage+sep)) throw Error('Use a new output directory outside main source.');
const binding=JSON.parse(readFileSync(config,'utf8').replace(/^\uFEFF/,'')).d1_databases?.find(x=>x.binding==='DB');
if(!binding||!(/^[a-f0-9-]{36}$/i).test(binding.database_id)||!(/^[a-z0-9_-]+$/i).test(binding.database_name)) throw Error('Pass a local Wrangler config with a valid DB binding.');
const snowHash='9b456ea706018f66771c727f6d6ed5607ee2f038f6bfd17bcad5f9e7810484c0';
const snowData=snow&&readFileSync(snow);
if(snowData&&createHash('sha256').update(snowData).digest('hex')!==snowHash) throw Error('Not the approved snow asset.');
mkdirSync(stage,{recursive:true});
for(const file of ['public','worker','drizzle','build.mjs','prepare-cloudflare.mjs','prepare-pages.mjs','accelerate-pages.mjs','package.json']){
  cpSync(join(source,file),join(stage,file),{recursive:true});
}
const pub=join(stage,'public');
for(const f of ['record-catalog.js','room-music.js'])cpSync(join(media,f),join(pub,f));
for(const f of ['snow-on-eaves.svg','window-glow.svg','window-glow.wav'])cpSync(join(media,f),join(pub,'music',f));
if(snowData)writeFileSync(join(pub,'assets','winter-street-9b456ea7.glb'),snowData);
const p=join(pub,'index.html');
const startup=[
  '<script>',
  ...(snowData?["globalThis.noelSnowURL='./assets/winter-street-9b456ea7.glb';"]:[]),
  "const entryURL=new URL(location.href);",
  "if(!entryURL.searchParams.has('style')){entryURL.searchParams.set('style','b');history.replaceState(history.state,'',entryURL);}",
  '</script>',
].join('\n');
writeFileSync(p,readFileSync(p,'utf8').replace('</head>',startup+'\n</head>'));
mkdirSync(join(stage,'.openai'));
writeFileSync(join(stage,'.openai','hosting.json'),'{"d1":"DB","r2":null}');
const release=join(stage,'.release-8842');
mkdirSync(release);
const settings={name:'noel-winter-memories',compatibility_date:'2026-12-13',d1_databases:[{binding:'DB',database_name:binding.database_name,database_id:binding.database_id}]};
writeFileSync(join(release,'wrangler.jsonc'),JSON.stringify(settings));
for(const file of ['build.mjs','prepare-cloudflare.mjs','prepare-pages.mjs','accelerate-pages.mjs']){
  execFileSync(process.execPath,[file],{cwd:stage,stdio:'inherit'});
}
const pages=join(release,'pages');
for(const f of readdirSync(pages,{recursive:true})){
  if(/(^|[/\\])\.(?:env|git)|private|local-only|\.(?:sqlite|env|db|mp3|jpg)$/i.test(f))throw Error('Unexpected public file: '+f);
  if(statSync(join(pages,f)).isFile()&&statSync(join(pages,f)).size>25*1024*1024)throw Error('Cloudflare asset too large: '+f);
}
writeFileSync(join(release,'wrangler.jsonc'),JSON.stringify({...settings,pages_build_output_dir:'./pages'},null,2));
console.log('Built only, no deployment:',pages);
