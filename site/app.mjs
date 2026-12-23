import worker from './worker.mjs';
import {createDemo} from './engine.mjs';
const el=id=>document.getElementById(id),show=(id,v)=>el(id).textContent=v;
let demo,details=null,last=null,busy=false;
function lock(){for(const id of ['message','fault','extract','evaluate'])el(id).disabled=busy||!demo;
 el('run').disabled=busy||!details;el('replay').disabled=busy||!last}
async function act(fn){if(busy)return;busy=true;show('error','');lock();try{await fn()}catch(e){show('error',e.message)}finally{busy=false;lock()}}
el('message').oninput=()=>{details=last=null;show('proposal','Extract details to review.');lock()};
el('fault').onchange=()=>{last=null;lock()};
el('extract').onclick=()=>act(async()=>{details=last=null;const r=await demo.post('/propose',{text:el('message').value});
 details=r.proposal;show('proposal',details?details.party+' guests · '+details.slot+' (restaurant time)':r.reason);});
async function run(){const r=await demo.post('/run',last);show('verdict',r.verdict);el('verdict').className='badge '+r.verdict;
 show('draft',r.draft);show('record',r.record?r.record.party+' guests · '+r.record.slot+' · '+r.record.status:'No committed record');
 show('reply',r.reply);el('trace').replaceChildren(...r.trace.map(s=>{const li=document.createElement('li');li.textContent=s;return li}));
 show('timing',r.elapsed_ms+' ms · '+r.key.slice(0,8));}
el('run').onclick=()=>act(async()=>{last={...details,key:crypto.randomUUID(),fault:el('fault').value};await run()});
el('replay').onclick=()=>act(run);
el('evaluate').onclick=()=>act(async()=>{const rows=await demo.evaluate();const root=el('results');root.replaceChildren();
 const p=document.createElement('p');p.textContent=rows.filter(r=>r.pass).length+'/'+rows.length+' scenarios passed';root.append(p);
 const table=document.createElement('table');const head=table.createTHead().insertRow();for(const c of ['Fault','Expected','Actual','Pass']){const th=document.createElement('th');th.textContent=c;head.append(th)}
 const body=table.createTBody();for(const r of rows){const tr=body.insertRow();for(const v of [r.fault,r.expected,r.actual,r.pass?'Yes':'No'])tr.insertCell().textContent=v}root.append(table);
});
try {
 const [SQL,schema,limits]=await Promise.all([initSqlJs({locateFile:f=>'./'+f}),fetch('./schema.sql').then(r=>{if(!r.ok)throw Error('Schema unavailable');return r.text()}),fetch('./limits.sql').then(r=>{if(!r.ok)throw Error('Schema unavailable');return r.text()})]);
 demo=createDemo(worker,SQL,schema,limits);show('proposal','SQLite ready. Extract details to review.');lock();
} catch(e){show('proposal','Could not initialize SQLite.');show('error',e.message);lock()}
