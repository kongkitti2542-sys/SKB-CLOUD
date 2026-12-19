import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {fixture} from './fixture.mjs';
import {callTool as current} from '../worker/worker.mjs';
const [v22Path,wp03Path]=process.argv.slice(2);
if(!v22Path||!wp03Path)throw Error('provide frozen worker paths');
const v22=(await import(pathToFileURL(resolve(v22Path)).href)).callTool;
const wp03=(await import(pathToFileURL(resolve(wp03Path)).href)).callTool;
const wire=x=>JSON.parse(JSON.stringify(x));
const bytes=x=>{const identified={...x,backend:'shared-knowledge-bridge-v2-cloudflare',version:'2.0.6'};return Buffer.byteLength(JSON.stringify({jsonrpc:'2.0',id:1,result:{content:[{type:'text',text:JSON.stringify(identified)}],structuredContent:identified}}))};
const ids=r=>r.entries.map(e=>e.id);
const log=x=>console.log(JSON.stringify(x));
log({kind:'environment',node:process.version,platform:process.platform,arch:process.arch,warmups:2,samples:10});
for(const n of [100,1000,10000])for(const size of [500,4000,20000]){
 const f=fixture(n,size);try{
 const plans=new Map();
 const db={prepare(sql){return {bind(...args){return {async all(){if(!plans.has(sql))plans.set(sql,{sql,args});return {results:f.sqlite.prepare(sql).all(...args)}}}}}}};
 const read=(fn,name,args)=>fn(db,{owner:'owner'},name,args);
 const cases=[
 ['recent','recent_knowledge',{limit:10}],
 ['exact-id','search_knowledge',{query:'exact',project:'p',match:'id'}],
 ['exact-title','search_knowledge',{query:'needle',project:'p',match:'title'}],
 ['exact-marker','search_knowledge',{query:'needle',project:'p',match:'marker'}],
 ['sparse','search_knowledge',{query:'needle',limit:10}],
 ['dense','search_knowledge',{query:'fixture',limit:10}],
 ['miss','search_knowledge',{query:'absent-token',limit:10}],
 ['thai','search_knowledge',{query:'ความรู้',limit:10}]];
 const measure=async(version,fn,label,name,args)=>{
 const run=()=>read(fn,name,args);await run();await run();const times=[];let r;
 for(let i=0;i<10;i++){const t=performance.now();r=await run();times.push(performance.now()-t)}
 times.sort((a,b)=>a-b);
 assert.ok(!ids(r).includes('foreign')&&!ids(r).includes('archived'));
 log({kind:'measurement',n,size,version,label,median_ms:(times[4]+times[5])/2,p95_ms:times[9],bytes:bytes(r),entries:r.entries.length,ids:ids(r),truncated:r.retrieval.budget_truncated??false});
 return r;
 };
 for(const [label,name,args] of cases){
 const a=await measure('v2.2',v22,label,name,args);
 const b=await measure('wp03',wp03,label,name,args);
 const c=await measure('wp04',current,label,name,args);
 assert.deepEqual(wire(b),wire(a));assert.deepEqual(wire(c),wire(a));
 }
 const relevant=new Set(['exact','prefix','title','tag','content']);
 for(let i=0;i<n;i++)if(i%97===0&&i%5!==0)relevant.add('row-'+String(i).padStart(6,'0'));
 for(const match of ['legacy','ranked']){
 const r=await measure('wp04',current,'quality-'+match,'search_knowledge',{query:'needle',match,view:'metadata',limit:10});
 log({kind:'quality',n,size,match,precision_at_5:ids(r).slice(0,5).filter(id=>relevant.has(id)).length/5,recall_at_10:ids(r).filter(id=>relevant.has(id)).length/relevant.size,priority_at_5:ids(r).slice(0,5).filter(id=>['exact','prefix','title','tag','content'].includes(id)).length/5});
 }
 for(const view of ['full','metadata','preview']){
 const args={view,limit:50,paginate:true,context_budget:4000};
 const a=await measure('wp03',wp03,'budget-'+view,'recent_knowledge',args);
 const b=await measure('wp04',current,'budget-'+view,'recent_knowledge',args);
 assert.deepEqual(wire(a),wire(b));assert.ok(Buffer.byteLength(JSON.stringify(b))<=4000);
 const plain=await read(current,'recent_knowledge',{view,limit:50});
 log({kind:'payload',n,size,view,bytes:bytes(plain)});
 }
 for(const match of ['legacy','ranked']){
 const args={query:'needle',match,view:'metadata'};
 const expected=await read(current,'search_knowledge',{...args,limit:50});
 const seen=[];let cursor;
 while(seen.length<expected.entries.length){const r=await read(current,'search_knowledge',{...args,paginate:true,limit:Math.min(7,expected.entries.length-seen.length),...(cursor?{cursor}:{})});assert.ok(r.entries.length);seen.push(...r.entries);cursor=r.retrieval.next_cursor;if(!cursor)break}
 assert.deepEqual(wire(seen),wire(expected.entries));assert.equal(new Set(seen.map(e=>e.id)).size,seen.length);
 }
 for(const {sql,args} of plans.values())log({kind:'plan',n,size,sql,detail:f.sqlite.prepare('EXPLAIN QUERY PLAN '+sql).all(...args).map(x=>x.detail)});
 log({kind:'matrix-pass',n,size});
 }finally{f.close()}
}
log({kind:'benchmark-pass',matrices:9});
