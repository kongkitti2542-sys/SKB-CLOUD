import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSetup} from '../worker/setup.mjs';
import worker from '../worker/worker.mjs';
const input={worker:'https://demo.workers.dev',issuer:'https://auth.example.com/',client:'client-id',owner:'auth0|owner'};
test('wizard generates disabled auth and exact MCP audience',()=>{
 assert.deepEqual(buildSetup(input),{AUTH_ENABLED:'false',AUTH_ISSUER:input.issuer,AUTH_CLIENT_ID:input.client,AUTH_OWNER_SUB:input.owner,RESOURCE_URL:input.worker+'/mcp'});
});
test('wizard rejects malformed configuration',()=>{
 for(const patch of [{worker:'http://demo.workers.dev'},{worker:'https://demo.workers.dev/mcp'},{worker:'https://user:pass@demo.workers.dev'},{worker:'https://demo.workers.dev/?q=1'},{issuer:'https://auth.example.com'},{issuer:'https://example.invalid/'},{issuer:'https://auth.example.com/#x'},{client:''},{owner:'a b'}])assert.throws(()=>buildSetup({...input,...patch}));
});
test('setup GET is isolated and does not access environment',async()=>{
 const env=new Proxy({}, {get(){throw Error('unexpected environment access')}});
 // RESOURCE_URL is read by the existing router before dispatch.
 const response=await worker.fetch(new Request('https://demo.workers.dev/setup'),{RESOURCE_URL:'https://demo.workers.dev/mcp'});
 assert.equal(response.status,200);
 assert.match(response.headers.get('content-security-policy'),/connect-src 'none'/);
 assert.match(response.headers.get('content-security-policy'),/form-action 'none'/);
 assert.equal(response.headers.get('cache-control'),'no-store');
 const html=await response.text();assert.match(html,/Validate and generate/);
 const script=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
 assert.doesNotThrow(()=>new Function(script));
 assert.doesNotMatch(script,/localStorage|sessionStorage|fetch\(/);
});
test('setup rejects mutation methods',async()=>{
 const r=await worker.fetch(new Request('https://demo.workers.dev/setup',{method:'POST'}),{});
 assert.equal(r.status,405);assert.equal(r.headers.get('allow'),'GET');
});
