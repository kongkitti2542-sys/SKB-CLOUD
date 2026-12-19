import test from 'node:test';
import assert from 'node:assert/strict';
import {callTool} from '../worker/worker.mjs';
import {fixture} from '../bench/fixture.mjs';
test('keyset pages match unpaged ordering including rank and timestamp ties',async()=>{
 const f=fixture();try{
 for(const [name,args] of [['search_knowledge',{query:'needle',match:'ranked'}],['search_knowledge',{query:'needle'}],['recent_knowledge',{project:'p'}]]){
 const read=a=>callTool(f.db,{owner:'owner'},name,{...args,view:'metadata',...a});
 const expected=await read({limit:50});const entries=[];let cursor;
 for(let i=0;i<50;i++){const r=await read({paginate:true,limit:2,...(cursor?{cursor}:{})});entries.push(...r.entries);cursor=r.retrieval.next_cursor;if(!cursor)break}
 assert.deepEqual(JSON.parse(JSON.stringify(entries)),JSON.parse(JSON.stringify(expected.entries)));assert.equal(new Set(entries.map(x=>x.id)).size,entries.length);
 }
 }finally{f.close()}
});
test('cursor binds owner, tool and filters; malformed cursors rejected',async()=>{
 const f=fixture();try{
 const args={query:'needle',match:'ranked',paginate:true,limit:1};
 const read=(a,owner='owner')=>callTool(f.db,{owner},'search_knowledge',{...args,...a});
 const cursor=(await read({})).retrieval.next_cursor;assert.ok(cursor);
 for(const a of [{cursor:'bad'},{cursor,query:'other'},{cursor,project:'p'},{cursor,paginate:false},{paginate:'true'}])await assert.rejects(read(a));
 await assert.rejects(read({cursor},'other'));
 await assert.rejects(callTool(f.db,{owner:'owner'},'recent_knowledge',{paginate:true,cursor}));
 }finally{f.close()}
});
test('budget includes cursor and resumes after last delivered entry',async()=>{
 const f=fixture();try{
 const args={query:'needle',match:'ranked',view:'preview',paginate:true,limit:10};
 const read=a=>callTool(f.db,{owner:'owner'},'search_knowledge',{...args,...a});
 const expected=(await read({})).entries;
 const first=await read({context_budget:1200});
 assert.ok(new TextEncoder().encode(JSON.stringify(first)).length<=1200);
 assert.ok(first.entries.length>0&&first.entries.length<expected.length);
 assert.ok(first.retrieval.budget_truncated);
 const next=await read({cursor:first.retrieval.next_cursor});
 assert.equal(next.entries[0].id,expected[first.entries.length].id);
 const blocked=await read({context_budget:256});
 assert.equal(blocked.entries.length,0);assert.equal(blocked.retrieval.next_cursor,null);assert.equal(blocked.retrieval.page_blocked,true);
 }finally{f.close()}
});
