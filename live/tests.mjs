import worker from './worker/index.js';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_init.sql','utf8'));
db.exec(readFileSync('drizzle/0001_model_limits.sql','utf8'));
const DB={prepare(sql){return {bind:(...args)=>()=>{const st=db.prepare(sql);return sql.startsWith('SELECT')?{results:st.all(...args)}:{meta:st.run(...args)}}}},batch(st){return st.map(f=>f())}};
const send=async (path,b)=> (await worker.fetch(new Request('https://test/'+path,{headers:{'content-type':'application/json'},method:'POST',body:JSON.stringify(b)}),{DB})).json();
const text='Book a table for 6 on 2028-09-18 at 20:00';
const {proposal}=await send('propose',{text});
assert.equal(proposal.party,6);
assert.equal((await send('propose',{text:"Don't "+text})).proposal,null);
for (let [fault,v] of Object.entries({none:'verified',timeout:'verified',wrong_party:'review',wrong_time:'review',pending:'review',rollback:'blocked'})){
 const key=crypto.randomUUID();
 for(let i=0;i<2;i++)assert.equal((await send('run',{key,fault,...proposal})).verdict,v);
}
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM reservations').get().n,5);
const html=await (await worker.fetch(new Request('https://test/'))).text();
new Function(html.split('<script>')[1].split('</script>')[0]);
console.log('All six scenarios and replays passed');
const settings={DB,DEMO_TOKEN:'mock',GEMINI_API_KEY:'fake',GEMINI_MODEL:'fake'};
const call=async text=>worker.fetch(new Request('https://test/propose',{method:'POST',headers:{'content-type':'application/json','X-Demo-Token':'mock'},body:JSON.stringify({text,mode:'gemini'})}),settings);
const old=globalThis.fetch;
try{
 globalThis.fetch=async()=>{throw Error('unavailable')};
 for(const t of ['Cancel my reservation',"Don't "+text,text+' or 21:00'])assert.equal((await (await call(t)).json()).proposal,null);
 assert.equal((await (await call(text)).json()).method,'Offline fallback');
 const fake=t=>async()=>Response.json({candidates:[{content:{parts:[{text:t}]}}]});
 globalThis.fetch=fake('{bad');
 assert.equal((await (await call(text)).json()).method,'Offline fallback');
 globalThis.fetch=fake(JSON.stringify({...proposal,intent:'book'}));
 assert.equal((await (await call(text)).json()).method,'Gemini');
}finally{globalThis.fetch=old}
console.log('Mock extraction and fallback checks passed');
db.exec('DELETE FROM model_limits');
globalThis.fetch=async()=>Response.json({candidates:[{content:{parts:[{text:JSON.stringify({...proposal,intent:'book'})}]}}]});
const oldNow=Date.now;
Date.now=()=>1700000000000;
try {
 for(let i=0;i<6;i++)assert.equal((await (await call(text)).json()).method,'Gemini');
 assert.equal((await call(text)).status,429);
} finally {globalThis.fetch=old;Date.now=oldNow}
console.log('Durable SQL provider limit check passed');
