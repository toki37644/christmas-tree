import {cpSync, mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir = '.release-8842';
const publicFiles = readdirSync('public', {recursive:true});
const buildFiles = readdirSync('dist/client', {recursive:true});
if (JSON.stringify(publicFiles.sort()) !== JSON.stringify(buildFiles.sort())) throw Error('Unexpected release assets: compare public and dist/client.');
if (publicFiles.some(p=>/\.(env|blend|sqlite|jpe?g|png)$|private|local-only|__owner_local/i.test(p))) throw Error('Private input detected');
mkdirSync(dir,{recursive:true});
writeFileSync(join(dir,'package.json'), '{"type":"module"}\n');
cpSync('dist/client',join(dir,'client'),{recursive:true});
cpSync('dist/server/index.js',join(dir,'room.js'));
cpSync('drizzle/0001_card_style.sql',join(dir,'0001_card_style.sql'));
cpSync('drizzle/0000_room.sql',join(dir,'0000_room.sql'));
writeFileSync(join(dir,'index.js'), `import room from './room.js';
export default {
  fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname.startsWith('/__owner_local/'))return new Response('Not found',{status:404});
    // This deployment does not sit behind the trusted ChatGPT identity proxy.
    if(request.headers.has('oai-authenticated-user-id')){
      const headers=new Headers(request.headers);
      headers.delete('oai-authenticated-user-id');
      request=new Request(request,{headers});
    }
    return room.fetch(request,env);
  }
};\n`);
writeFileSync(join(dir,'client/_headers'), `/*
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex, nofollow
`);
console.log('Staged',publicFiles.length,'public entries and isolated Worker.');
