import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../bench/fixture.mjs';
import {exportPage,verifyBackup,importBackup,makeBackup,backupPage} from '../worker/backup.mjs';
import worker from '../worker/worker.mjs';
const adapter=f=>({prepare(sql){return {bind(...args){return {async all(){return {results:f.sqlite.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(f.sqlite.prepare(sql).run(...args).changes)}}}}}}}});
test('portable pages include archived, exclude foreign and reject tampering',async()=>{
 const f=fixture();try{const db=adapter(f);let after='',entries=[];do{const r=await exportPage(db,'owner',after);entries.push(...await verifyBackup(r.backup));after=r.next}while(after!==null);
 assert.ok(entries.some(e=>e.status==='archived'));assert.ok(!entries.some(e=>e.id==='foreign'));assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 const b=await makeBackup(entries.slice(0,1));b.entries[0].title='tampered';await assert.rejects(verifyBackup(b));
 }finally{f.close()}
});
test('import roundtrip, retry, conflict, read-only and freeze',async()=>{
 const f=fixture();try{const db=adapter(f),identity={owner:'owner',write:true};const {backup}=await exportPage(db,'owner');const e={...backup.entries[0],id:'portable-new'};
 const b=await makeBackup([e]);assert.equal((await importBackup(db,identity,b)).results[0].status,'candidate');
 await assert.rejects(importBackup(db,{owner:'owner'},b,true));
 assert.equal((await importBackup(db,identity,b,true)).results[0].status,'inserted');
 assert.equal((await importBackup(db,identity,b,true)).results[0].status,'unchanged');
 assert.equal((await importBackup(db,identity,await makeBackup([{...e,title:'changed'}]),true)).results[0].status,'conflict');
 f.sqlite.exec('UPDATE write_control SET enabled=0');await assert.rejects(importBackup(db,identity,b,true),/frozen/);
 }finally{f.close()}
});
test('backup UI and API fail closed without authentication',async()=>{
 assert.equal(backupPage().headers.get('cache-control'),'no-store');
 for(const path of ['export','verify','import']){const r=await worker.fetch(new Request('https://example.invalid/backup/'+path,{method:'POST',body:'{}',headers:{'content-type':'application/json'}}),{});assert.equal(r.status,401)}
});
