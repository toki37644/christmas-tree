import {cpSync, readFileSync, writeFileSync} from 'node:fs';
const root='.release-8842';
const p=root+'/pages';
cpSync(root+'/client',p,{recursive:true});
const worker=readFileSync(root+'/room.js','utf8').replace('export default {','const room = {');
const entry=readFileSync(root+'/index.js','utf8').replace(/^import room from .*\r?\n/,'');
writeFileSync(p+'/_worker.js',worker+'\n'+entry);
writeFileSync(p+'/_routes.json',JSON.stringify({version:1,include:['/api','/image','/__owner_local/*'],exclude:[]}));
const source=JSON.parse(readFileSync(root+'/wrangler.jsonc','utf8').replace(/^\ufeff/,''));
if(source.d1_databases[0].database_id.startsWith('00000000'))throw Error('DB must already exist');
writeFileSync(root+'/wrangler.pages.jsonc',JSON.stringify({
  name:'christmas-room-noel-8842',
  compatibility_date:source.compatibility_date,
  pages_build_output_dir:'./pages',
  d1_databases:source.d1_databases.map(({migrations_dir,...binding})=>binding)
},null,2)+'\n');
