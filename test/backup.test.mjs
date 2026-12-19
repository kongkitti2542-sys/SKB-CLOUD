import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../bench/fixture.mjs';
import {exportPage,verifyBackup,importBackup,makeBackup,backupPage} from '../worker/backup.mjs';
import worker from '../worker/worker.mjs';
const backupFixture=(n=100,size=500)=>{const f=fixture(n,size);f.sqlite.exec("UPDATE knowledge_entries SET created_at=created_at||'T00:00:00.000Z',updated_at=updated_at||'T00:00:00.000Z'");return f};
const adapter=f=>({prepare(sql){return {bind(...args){return {async all(){return {results:f.sqlite.prepare(sql).all(...args)}},async run(){return {meta:{changes:Number(f.sqlite.prepare(sql).run(...args).changes)}}}}}}}});
test('portable pages include archived, exclude foreign and reject tampering',async()=>{
 const f=backupFixture();try{const db=adapter(f);let after='',entries=[];do{const r=await exportPage(db,'owner',after);entries.push(...await verifyBackup(r.backup));after=r.next}while(after!==null);
 assert.ok(entries.some(e=>e.status==='archived'));assert.ok(!entries.some(e=>e.id==='foreign'));assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 const b=await makeBackup(entries.slice(0,1));b.entries[0].title='tampered';await assert.rejects(verifyBackup(b));
 }finally{f.close()}
});
test('import roundtrip, retry, conflict, read-only and freeze',async()=>{
 const f=backupFixture();try{const db=adapter(f),identity={owner:'owner',write:true};const {backup}=await exportPage(db,'owner');const e={...backup.entries[0],id:'portable-new'};
 const b=await makeBackup([e]);assert.equal((await importBackup(db,identity,b)).results[0].status,'candidate');
 await assert.rejects(importBackup(db,{owner:'owner'},b,true));
 assert.equal((await importBackup(db,identity,b,true)).results[0].status,'inserted');
 assert.equal((await importBackup(db,identity,b,true)).results[0].status,'unchanged');
 const conflict=await importBackup(db,identity,await makeBackup([{...e,title:'changed'}]),true);assert.equal(conflict.results[0].status,'conflict');assert.equal(conflict.complete,false);assert.equal(conflict.processed,true);assert.equal(conflict.verified,0);
 f.sqlite.exec('UPDATE write_control SET enabled=0');await assert.rejects(importBackup(db,identity,b,true),/frozen/);
 }finally{f.close()}
});
test('backup UI and API fail closed without authentication',async()=>{
 assert.equal(backupPage().headers.get('cache-control'),'no-store');
 for(const path of ['export','verify','import']){const r=await worker.fetch(new Request('https://example.invalid/backup/'+path,{method:'POST',body:'{}',headers:{'content-type':'application/json'}}),{});assert.equal(r.status,401)}
});

test('foreign collision and invalid duplicate backup do not overwrite',async()=>{
 const f=backupFixture();try{const db=adapter(f),identity={owner:'owner',write:true};const {backup}=await exportPage(db,'owner');const e={...backup.entries[0],id:'foreign'};
 await assert.rejects(makeBackup([e,e]));
 const before=f.sqlite.prepare("SELECT * FROM knowledge_entries WHERE id='foreign'").get();
 assert.equal((await importBackup(db,identity,await makeBackup([e]),true)).results[0].status,'conflict');
 assert.deepEqual(f.sqlite.prepare("SELECT * FROM knowledge_entries WHERE id='foreign'").get(),before);
 }finally{f.close()}
});
test('recovery benchmark: isolated target, exact portable parity and retry',async()=>{
 for(const n of [100,1000,10000]){
 const f=backupFixture(n,500),t=backupFixture(0,500);try{
 t.sqlite.exec("UPDATE knowledge_entries SET id='target-existing-'||id");
 const db=adapter(f),target=adapter(t),identity={owner:'restored',write:true};assert.equal(t.sqlite.prepare('SELECT count(*) AS n FROM knowledge_entries WHERE owner_id=?').get(identity.owner).n,0);let after='',count=0,bytes=0,exportMs=0,importMs=0;
 do{let start=performance.now();const r=await exportPage(db,'owner',after);exportMs+=performance.now()-start;const entries=await verifyBackup(r.backup);
 const portable=r.backup;
 bytes+=Buffer.byteLength(JSON.stringify(portable));start=performance.now();const result=await importBackup(target,identity,portable,true);importMs+=performance.now()-start;
 assert.ok(result.complete);assert.ok(result.results.every(x=>x.status==='inserted'));assert.ok((await importBackup(target,identity,portable,true)).results.every(x=>x.status==='unchanged'));
 for(const e of portable.entries){const row=t.sqlite.prepare('SELECT id,title,content,category,project,tags,source,confidence,status,version,created_at,updated_at FROM knowledge_entries WHERE owner_id=? AND id=?').get(identity.owner,e.id);for(const k of Object.keys(row))assert.equal(row[k],e[k]);}
 count+=entries.length;after=r.next;
 }while(after!==null);
 assert.equal(count,f.sqlite.prepare("SELECT count(*) AS n FROM knowledge_entries WHERE owner_id='owner'").get().n);
 assert.equal(t.sqlite.prepare('SELECT count(*) AS n FROM knowledge_entries WHERE owner_id=?').get(identity.owner).n,count);
 console.log(JSON.stringify({kind:'recovery-benchmark',n,count,bytes,exportMs,importMs}));
 }finally{f.close();t.close()}
 }
});

test('backup form controls are restored after every operation',async()=>{
 const html=await backupPage().text();
 assert.ok(html.includes("finally{for(const b of document.querySelectorAll('button,input'))b.disabled=false}"));
});
