import test from 'node:test';
import assert from 'node:assert/strict';
import {callTool} from '../worker/worker.mjs';
import {fixture} from '../bench/fixture.mjs';
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
const wire=x=>JSON.parse(JSON.stringify(x));
test('optimized budget matches full serialization oracle at exact byte boundaries',async()=>{
 const f=fixture();try{
 f.sqlite.prepare('UPDATE knowledge_entries SET content=? WHERE id=?').run('ไทย😀"\\\n'.repeat(100),'exact');
 for(const [name,args] of [['search_knowledge',{query:'needle',match:'ranked'}],['search_knowledge',{query:'needle'}],['recent_knowledge',{project:'p'}]]){
 for(const view of ['full','metadata','preview'])for(const paginate of [false,true]){
 const read=a=>callTool(f.db,{owner:'owner'},name,{...args,view,paginate,limit:5,...a});
 const original=wire(await read({}));
 const oracle=async budget=>{
 const r=wire(original);Object.assign(r.retrieval,{context_budget:budget,budget_truncated:false});
 while(bytes(r)>budget&&r.entries.length){
 r.entries.pop();r.retrieval.budget_truncated=true;r.retrieval.has_more=true;
 if(paginate){r.retrieval.next_cursor=r.entries.length?(await read({limit:r.entries.length})).retrieval.next_cursor:null;r.retrieval.page_blocked=!r.entries.length}
 }
 return bytes(r)<=budget?r:null;
 };
 const large=await oracle(2000000);const boundary=bytes(large)-String(2000000).length;
 for(const budget of [256,512,1000,boundary+String(boundary).length-1,boundary+String(boundary).length,2000000].filter(n=>n>=256)){
 const expected=await oracle(budget);
 if(expected===null)await assert.rejects(read({context_budget:budget}),/context budget too small/);
 else assert.deepEqual(wire(await read({context_budget:budget})),expected);
 }
 }
 }
 }finally{f.close()}
});
test('direct nonranked keyset preserves preview and full page contents',async()=>{
 const f=fixture();try{
 for(const view of ['full','preview','metadata'])for(const [name,args] of [['search_knowledge',{query:'needle'}],['recent_knowledge',{project:'p'}]]){
 const read=a=>callTool(f.db,{owner:'owner'},name,{...args,view,...a});
 const expected=wire((await read({limit:50})).entries),entries=[];let cursor;
 for(let i=0;i<50;i++){const r=await read({paginate:true,limit:2,...(cursor?{cursor}:{})});entries.push(...r.entries);cursor=r.retrieval.next_cursor;if(!cursor)break}
 assert.equal(cursor,null);assert.deepEqual(wire(entries),expected);assert.equal(new Set(entries.map(x=>x.id)).size,entries.length);
 }
 }finally{f.close()}
});
