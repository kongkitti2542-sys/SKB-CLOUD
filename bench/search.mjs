import {performance} from 'node:perf_hooks';
import {callTool} from '../worker/worker.mjs';
import {fixture} from './fixture.mjs';
const bytes=x=>Buffer.byteLength(JSON.stringify({content:[{type:'text',text:JSON.stringify(x)}],structuredContent:x}));
for(const n of [100,1000,10000]){
 const f=fixture(n,4000);try{
 for(const query of ['needle','absent-token','ความรู้'])for(const match of ['legacy','ranked']){
 const run=()=>callTool(f.db,{owner:'owner'},'search_knowledge',{query,match,limit:10,view:'metadata'});
 await run();await run();const times=[];let result;
 for(let i=0;i<10;i++){const t=performance.now();result=await run();times.push(performance.now()-t)}
 times.sort((a,b)=>a-b);
 const expected=['exact','prefix','title','tag','content'];
 const ids=result.entries.map(x=>x.id);
 console.log(JSON.stringify({node:process.version,n,query,match,median_ms:(times[4]+times[5])/2,p95_ms:times[9],bytes:bytes(result),ids,precision_at_5:query==='needle'?ids.slice(0,5).filter(x=>expected.includes(x)).length/5:null,recall_at_10:query==='needle'?ids.filter(x=>expected.includes(x)).length/expected.length:null}));
 }
 }finally{f.close()}
}
