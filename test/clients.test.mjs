import test from 'node:test';
import assert from 'node:assert/strict';
import {trustedClients,trustedClaim} from '../worker/clients.mjs';
import {buildSetup,setupPage} from '../worker/setup.mjs';
import {buildConnection} from '../worker/connection.mjs';
test('legacy and list-only configurations',()=>{
 assert.deepEqual(trustedClients({AUTH_CLIENT_ID:'a'}),['a']);
 assert.deepEqual(trustedClients({AUTH_CLIENT_IDS:'["a","b"]'}),['a','b']);
 assert.equal(trustedClients({AUTH_CLIENT_IDS:'["a","b"]',AUTH_CLIENT_ID:'c'}),null);
 assert.equal(trustedClaim({azp:'a',client_id:'b'},['a','b']),false);
 assert.equal(trustedClaim({client_id:'b'},['a','b']),true);
 assert.equal(trustedClaim({azp:null},['a','b']),false);
});
test('wizard and generator preserve explicit client choices',async()=>{
 const input={worker:'https://demo.workers.dev',issuer:'https://auth.example.com/',client:'a',owner:'owner',clients:'["a","b"]'};
 const c=buildSetup(input);assert.equal(c.AUTH_CLIENT_IDS,'["a","b"]');assert.equal(c.AUTH_ENABLED,'false');
 assert.equal(buildConnection(c,'b').chatgpt.client_id,'b');assert.equal(buildConnection(c,'b').codex.client_id,'b');
 assert.throws(()=>buildConnection(c,'c'));assert.throws(()=>buildSetup({...input,clients:'["b"]'}));
 const html=await setupPage().text();const script=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
 const run=new Function('document','navigator',script+'\nreturn buildConnection(buildSetup('+JSON.stringify(input)+'),"b");');
 const el={addEventListener(){}};assert.equal(run({querySelector:()=>el},{}).chatgpt.client_id,'b');
});
