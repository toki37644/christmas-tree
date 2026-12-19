import {cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const paths = readdirSync('public', {recursive:true});
for (const file of paths) {
  if (/^music[\\/]covers[\\/][a-zA-Z0-9]{14}\.jpg$/.test(file)) continue;
  if (/local-only|private|\.sqlite|\.blend|\.env|\.jpe?g|\.png/i.test(file)) throw Error('Unexpected file: '+file);
  if (/\.js$/.test(file) && !file.startsWith('vendor')) execFileSync(process.execPath,['--check','public/'+file]);
}
mkdirSync('dist/server',{recursive:true});
cpSync('public','dist/client',{recursive:true});
cpSync('.openai/hosting.json','dist/.openai/hosting.json');
cpSync('drizzle','dist/.openai/drizzle',{recursive:true});
const html=readFileSync('public/index.html','utf8');
const layout=readFileSync('public/gift-layout.js','utf8').replace(/^export /gm,'');
const code=readFileSync('worker/index.js','utf8').replace(/^import .*gift-layout.js';/m,()=>layout).replace('/*INDEX_HTML*/null',()=>JSON.stringify(html));
writeFileSync('dist/server/index.js',code);
execFileSync(process.execPath,['--check','dist/server/index.js']);
console.log('Room built with '+paths.length+' public entries.');
