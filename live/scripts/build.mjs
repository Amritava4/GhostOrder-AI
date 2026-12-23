import {mkdir, cp, copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root=fileURLToPath(new URL('..',import.meta.url));
const dist=resolve(root,'dist');
await mkdir(resolve(dist,'server'),{recursive:true});
await mkdir(resolve(dist,'.openai'),{recursive:true});
await copyFile(resolve(root,'worker/index.js'),resolve(dist,'server/index.js'));
await copyFile(resolve(root,'.openai/hosting.json'),resolve(dist,'.openai/hosting.json'));
await cp(resolve(root,'drizzle'),resolve(dist,'drizzle'),{recursive:true});
console.log('Built Worker artifact at '+dist);
