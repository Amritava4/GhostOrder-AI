import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import initSqlJs from 'sql.js';
import worker from '../live/worker/index.js';
import {createDemo} from './engine.mjs';
const SQL=await initSqlJs();
const schema=await readFile(new URL('../live/drizzle/0000_init.sql',import.meta.url),'utf8');
const limits=await readFile(new URL('../live/drizzle/0001_model_limits.sql',import.meta.url),'utf8');
test('offline extraction, verification, replay and evaluation',async()=>{
 const demo=createDemo(worker,SQL,schema,limits);
 try{
 const {proposal}=await demo.post('/propose',{text:'Book a table for 6 on 2028-09-18 at 20:00'});
 assert.equal(proposal.party,6);
 assert.equal((await demo.post('/propose',{text:"Don't book a table for 6 on 2028-09-18 at 20:00"})).proposal,null);
 const req={...proposal,key:crypto.randomUUID(),fault:'timeout'};
 assert.equal((await demo.post('/run',req)).verdict,'verified');
 assert.equal((await demo.post('/run',req)).verdict,'verified');
 const rows=await demo.evaluate();assert.equal(rows.length,6);assert.ok(rows.every(r=>r.pass));
 }finally{demo.close()}
});
