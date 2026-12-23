import {mkdir,copyFile,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=import.meta.dirname, out=resolve(root,'dist');
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
for(const file of ['index.html','app.mjs','engine.mjs','style.css'])await copyFile(resolve(root,file),resolve(out,file));
for(const [src,dst] of [
 ['../live/worker/index.js','worker.mjs'],
 ['../live/drizzle/0000_init.sql','schema.sql'],
 ['../live/drizzle/0001_model_limits.sql','limits.sql'],
 ['node_modules/sql.js/dist/sql-wasm.js','sql-wasm.js'],
 ['node_modules/sql.js/dist/sql-wasm.wasm','sql-wasm.wasm']
])await copyFile(resolve(root,src),resolve(out,dst));
console.log('Static site built in site/dist');
