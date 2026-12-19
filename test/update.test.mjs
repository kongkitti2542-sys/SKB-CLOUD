import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/worker.mjs';
import {releaseManifest,updatePreflight} from '../worker/update.mjs';
test('update checklist holds on missing or nonboolean attestations',()=>{
 const keys=updatePreflight({}).missing;
 assert.equal(keys.length,9);
 const all=Object.fromEntries(keys.map(k=>[k,true]));
 assert.equal(updatePreflight(all).status,'checklist_complete');
 assert.equal(updatePreflight(all).deploy_authorized,false);
 for(const k of keys){assert.equal(updatePreflight({...all,[k]:'true'}).status,'hold');assert.deepEqual(updatePreflight({...all,[k]:false}).missing,[k])}
});
test('release manifest is advisory and has no schema changes',()=>{
 assert.equal(releaseManifest.channel,'development');assert.equal(releaseManifest.schema_changes,0);assert.equal(releaseManifest.automatic_update,false);
});
test('update and release routes are isolated and reject mutation',async()=>{
 const env=new Proxy({},{get(){throw Error('environment access')}});
 const base='https://demo.example';
 const r=await worker.fetch(new Request(base+'/release'),env);assert.deepEqual(await r.json(),releaseManifest);
 const p=await worker.fetch(new Request(base+'/update'),env);assert.equal(p.status,200);assert.match(p.headers.get('content-security-policy'),/connect-src 'none'/);
 const html=await p.text();assert.doesNotMatch(html,/fetch\(|localStorage|sessionStorage/);
 const script=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];assert.doesNotThrow(()=>new Function(script));
 for(const path of ['/update','/release'])assert.equal((await worker.fetch(new Request(base+path,{method:'POST'}),env)).status,405);
});
