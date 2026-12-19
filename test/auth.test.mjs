import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { authenticate } from '../worker/worker.mjs';

const enc = new TextEncoder();
const b64 = x => Buffer.from(x).toString('base64url');
const env = {AUTH_ENABLED:'true', AUTH_ISSUER:'https://issuer.example/', AUTH_CLIENT_ID:'client', AUTH_OWNER_SUB:'owner', RESOURCE_URL:'https://resource.example/mcp'};
const keys = await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk = {...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'test',alg:'RS256',use:'sig'};
const fetcher = async url => {
  assert.equal(url,'https://issuer.example/.well-known/jwks.json');
  return Response.json({keys:[jwk]});
};
async function request(overrides={},header={},signer=keys.privateKey){
  const now=Math.floor(Date.now()/1000);
  const claims={iss:env.AUTH_ISSUER,sub:'owner',aud:env.RESOURCE_URL,azp:'client',exp:now+300,scope:'skb:read skb:write',...overrides};
  const data=b64(JSON.stringify({alg:'RS256',kid:'test',...header}))+'.'+b64(JSON.stringify(claims));
  const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',signer,enc.encode(data));
  return new Request(env.RESOURCE_URL,{method:'POST',headers:{authorization:'Bearer '+data+'.'+b64(sig)}});
}
test('signed owner token and read-only scope',async()=>{
  assert.deepEqual(await authenticate(await request(),env,fetcher),{owner:'owner',write:true});
  assert.deepEqual(await authenticate(await request({scope:'skb:read'}),env,fetcher),{owner:'owner',write:false});
});
for(const [name,claims] of Object.entries({issuer:{iss:'https://other.example/'},owner:{sub:'other'},audience:{aud:'other'},client:{azp:'other'},expired:{exp:1},future:{nbf:Math.floor(Date.now()/1000)+600},scope:{scope:'skb:write'},longExpiry:{exp:Math.floor(Date.now()/1000)+7200}})){
  test('reject '+name,async()=>assert.equal(await authenticate(await request(claims),env,fetcher),null));
}
test('reject unsupported algorithm, ambiguous keys and unavailable JWKS',async()=>{
  assert.equal(await authenticate(await request({}, {alg:'none'}),env,fetcher),null);
  assert.equal(await authenticate(await request(),env,async()=>Response.json({keys:[jwk,jwk]})),null);
  assert.equal(await authenticate(await request(),env,async()=>new Response(null,{status:503})),null);
});
test('reject invalid signature',async()=>{
  const other=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['sign','verify']);
  assert.equal(await authenticate(await request({}, {},other.privateKey),env,fetcher),null);
});
test('MCP discovery and transport boundaries',async()=>{
  const meta=await worker.fetch(new Request('https://resource.example/.well-known/oauth-protected-resource/mcp'),env);
  assert.equal((await meta.json()).resource,env.RESOURCE_URL);
  assert.equal((await worker.fetch(new Request(env.RESOURCE_URL),env)).status,405);
  assert.equal((await worker.fetch(new Request(env.RESOURCE_URL,{method:'POST',headers:{origin:'https://other.example'}}),env)).status,403);
  assert.equal((await worker.fetch(new Request(env.RESOURCE_URL,{method:'POST'}),env)).status,401);
});

test('multiple trusted clients accept either exact identity, preserve scope and owner',async()=>{
 const multi={...env,AUTH_CLIENT_IDS:'["client","second"]'};
 assert.deepEqual(await authenticate(await request({azp:'second'}),multi,fetcher),{owner:'owner',write:true});
 assert.deepEqual(await authenticate(await request({azp:undefined,client_id:'second',scope:'skb:read'}),{...multi,AUTH_CLIENT_ID:undefined},fetcher),{owner:'owner',write:false});
 for(const claims of [{azp:'unknown'},{azp:'client',client_id:'second'},{azp:undefined},{azp:'second',sub:'other'},{azp:'second',aud:'other'}])assert.equal(await authenticate(await request(claims),multi,fetcher),null);
});
test('malformed allowlists fail closed without JWKS lookup',async()=>{
 for(const raw of ['',null,'[]','["client","client"]','["other"]','["client","*"]','["client",null]','{}','bad']){
 const e={...env,AUTH_CLIENT_IDS:raw};let called=false;
 assert.equal(await authenticate(await request(),e,async()=>{called=true;return fetcher(e.AUTH_ISSUER)}),null);assert.equal(called,false);
 assert.equal((await (await worker.fetch(new Request('https://resource.example/health'),e)).json()).auth_configured,false);
 }
});

test('authenticated read-only diagnostics route returns sanitized report',async()=>{
 const original=globalThis.fetch;globalThis.fetch=fetcher;
 try{
 const req=await request({scope:'skb:read'});
 const r=await worker.fetch(new Request('https://resource.example/diagnostics',{headers:req.headers}),{...env,DB:{prepare(){throw Error('private detail')}}});
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 const report=await r.json();assert.equal(report.oauth,'request_verified');assert.equal(report.database,'unavailable');assert.doesNotMatch(JSON.stringify(report),/private detail|issuer.example|client_id/);
 }finally{globalThis.fetch=original}
});
