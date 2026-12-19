import test from 'node:test';
import assert from 'node:assert/strict';
import {callTool} from '../worker/worker.mjs';
import {fixture} from '../bench/fixture.mjs';
const bytes=r=>new TextEncoder().encode(JSON.stringify(r)).length;
test('SQL preview preserves Unicode code points, identity and original content',async()=>{
 const f=fixture();try{
 f.sqlite.prepare('UPDATE knowledge_entries SET content=? WHERE id=?').run('ไทย😀é','thai');
 const read=a=>callTool(f.db,{owner:'owner'},'search_knowledge',{query:'thai',project:'p',match:'id',...a});
 const r=await read({view:'preview',preview_chars:4});
 assert.equal(r.entries[0].content_preview,'ไทย😀');
 assert.equal(r.entries[0].preview_truncated,true);
 assert.equal(r.entries[0].content_length,6);
 assert.ok(!Object.hasOwn(r.entries[0],'content'));
 assert.equal((await read({})).entries[0].content,'ไทย😀é');
 assert.equal((await read({view:'preview',preview_chars:20})).entries[0].preview_truncated,false);
 }finally{f.close()}
});
test('budget bounds UTF-8 serialized retrieval and preserves ordered prefix',async()=>{
 const f=fixture();try{
 for(const name of ['search_knowledge','recent_knowledge']){
 const args={...(name==='search_knowledge'?{query:'needle',match:'ranked'}:{}),view:'preview',limit:10};
 const read=a=>callTool(f.db,{owner:'owner'},name,{...args,...a});
 const full=await read({});
 const r=await read({context_budget:1000});
 assert.ok(bytes(r)<=1000);assert.equal(r.retrieval.budget_truncated,true);assert.equal(r.retrieval.has_more,true);
 assert.deepEqual(r.entries,full.entries.slice(0,r.entries.length));
 const empty=await read({context_budget:256});assert.ok(bytes(empty)<=256);
 const large=await read({context_budget:2000000});assert.equal(large.retrieval.budget_truncated,false);assert.deepEqual(large.entries,full.entries);
 }
 }finally{f.close()}
});
test('context options validate and legacy response remains unchanged',async()=>{
 const f=fixture();try{
 const read=a=>callTool(f.db,{owner:'owner'},'recent_knowledge',a);
 assert.deepEqual(await read({}),await read({view:'full'}));
 assert.ok(!Object.hasOwn((await read({})).retrieval,'budget_truncated'));
 for(const a of [{preview_chars:5},{view:'preview',preview_chars:0},{context_budget:255},{context_budget:1.5},{context_budget:2000001}])await assert.rejects(read(a));
 }finally{f.close()}
});
