import test from 'node:test';
import assert from 'node:assert/strict';
import {callTool,TOOLS} from '../worker/worker.mjs';
import {fixture} from '../bench/fixture.mjs';
test('ranked search prioritizes title, tags and content with stable ties and isolation',async()=>{
 const f=fixture();try{
 const search=a=>callTool(f.db,{owner:'owner'},'search_knowledge',a);
 const args={query:'needle',project:'p',match:'ranked',view:'metadata',limit:5};
 const r=await search(args);
 assert.deepEqual(r.entries.map(x=>x.id),['exact','prefix','title','tag','content']);
 assert.deepEqual(await search(args),r);assert.equal(r.retrieval.ambiguous,false);
 assert.ok(r.entries.every(x=>!Object.hasOwn(x,'content')));
 assert.equal((await search({query:'ความรู้',match:'ranked'})).entries[0].id,'thai');
 assert.equal((await search({query:"' OR 1=1 --",match:'ranked'})).entries.length,0);
 }finally{f.close()}
});
test('legacy defaults and exact modes retain behavior',async()=>{
 const f=fixture();try{
 const search=a=>callTool(f.db,{owner:'owner'},'search_knowledge',a);
 const args={query:'needle',project:'p'};
 assert.deepEqual(await search(args),await search({...args,match:'legacy'}));
 assert.equal((await search(args)).entries[0].id,'content');
 assert.equal((await search({...args,match:'title'})).entries[0].id,'exact');
 assert.equal((await search({query:'exact',project:'p',match:'id'})).entries[0].id,'exact');
 await assert.rejects(search({query:'needle',match:'title'}),/requires project/);
 assert.equal(TOOLS.length,4);
 }finally{f.close()}
});
