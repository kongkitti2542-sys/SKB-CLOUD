import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../worker/worker.mjs';
import {diagnosticReport} from '../worker/diagnostics.mjs';
test('read-only report checks schema and write control without reading entries',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 try{
 sqlite.exec(readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8'));
 const db={prepare(sql){assert.match(sql,/^SELECT /);return {bind(){return {async all(){return {results:sqlite.prepare(sql).all()}}}}}}};
 const r=await diagnosticReport(db);assert.equal(r.database,'connected');assert.equal(r.schema,'expected_objects_present');assert.equal(r.write_control,'frozen');
 sqlite.exec('INSERT INTO write_control VALUES(1,1)');assert.equal((await diagnosticReport(db)).write_control,'enabled');
 sqlite.exec('DROP TRIGGER skb_no_delete');assert.equal((await diagnosticReport(db)).schema,'incomplete');
 }finally{sqlite.close()}
});
test('diagnostic failures are sanitized',async()=>{
 const r=await diagnosticReport({prepare(){throw Error('private database details')}});
 assert.equal(r.database,'unavailable');assert.equal(r.write_control,'unknown');assert.doesNotMatch(JSON.stringify(r),/private database details/);
});
test('public doctor is isolated and diagnostics reject unauthorized access',async()=>{
 const base='https://demo.example',env={AUTH_ENABLED:'false',RESOURCE_URL:base+'/mcp',get DB(){throw Error('must not access DB')}};
 const page=await worker.fetch(new Request(base+'/doctor'),new Proxy({},{get(){throw Error('must not access env')}}));
 assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/connect-src 'self'/);
 const html=await page.text();assert.doesNotMatch(html,/setInterval|localStorage|sessionStorage/);
 const script=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];assert.doesNotThrow(()=>new Function(script));
 assert.equal((await worker.fetch(new Request(base+'/diagnostics'),env)).status,401);
 for(const path of ['/doctor','/diagnostics'])assert.equal((await worker.fetch(new Request(base+path,{method:'POST'}),env)).status,405);
});
