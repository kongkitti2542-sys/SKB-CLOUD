import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/worker.mjs';

test('authenticated MCP JSON-RPC lifecycle', async t => {
  const env={AUTH_ENABLED:'true',AUTH_ISSUER:'https://issuer.example/',AUTH_CLIENT_ID:'client',AUTH_OWNER_SUB:'owner',RESOURCE_URL:'https://resource.example/mcp'};
  const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk={...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'test',alg:'RS256'};
  t.mock.method(globalThis,'fetch',async()=>Response.json({keys:[jwk]}));
  const b64=x=>Buffer.from(x).toString('base64url');
  async function token(scope){
    const data=b64(JSON.stringify({alg:'RS256',kid:'test'}))+'.'+b64(JSON.stringify({iss:env.AUTH_ISSUER,sub:'owner',aud:env.RESOURCE_URL,azp:'client',exp:Math.floor(Date.now()/1000)+300,scope}));
    return data+'.'+b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(data)));
  }
  const read=await token('skb:read'),write=await token('skb:read skb:write');
  async function send(body,auth=read,type='application/json'){
    return worker.fetch(new Request(env.RESOURCE_URL,{method:'POST',headers:{authorization:'Bearer '+auth,'content-type':type},body:typeof body==='string'?body:JSON.stringify(body)}),env);
  }
  const rpc=(method,params={})=>({jsonrpc:'2.0',id:7,method,params});
  const init=await (await send(rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'test',version:'1'}}))).json();
  assert.equal(init.id,7);
  assert.equal(init.result.protocolVersion,'2025-06-18');
  assert.equal(init.result.serverInfo.name,'shared-knowledge-bridge-v2-cloudflare');
  assert.equal((await send({jsonrpc:'2.0',method:'notifications/initialized'})).status,202);
  assert.deepEqual((await (await send(rpc('ping'))).json()).result,{});
  const list=(await (await send(rpc('tools/list'))).json()).result.tools;
  assert.deepEqual(list.map(x=>x.name),['search_knowledge','recent_knowledge','remember_knowledge','update_knowledge']);
  assert.equal(list[0].annotations.readOnlyHint,true);
  assert.equal(list[2].annotations.readOnlyHint,false);
  let queried=false;
  env.DB={prepare(sql){assert.match(sql,/owner_id=\?/);return {bind(...args){assert.equal(args[0],'owner');return {async all(){queried=true;return {results:[]}}}}}}};
  const result=(await (await send(rpc('tools/call',{name:'recent_knowledge',arguments:{limit:1}}))).json()).result;
  assert.equal(queried,true);
  assert.deepEqual(result.structuredContent.entries,[]);
  assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
  const denied=await send(rpc('tools/call',{name:'remember_knowledge',arguments:{title:'x',content:'y',idempotency_key:'z'}}));
  assert.equal(denied.status,401);
  assert.match(denied.headers.get('www-authenticate'),/skb:write/);
  assert.equal((await (await send(rpc('tools/call',{name:'recent_knowledge',arguments:{limit:0}}),write)).json()).result.isError,true);
  assert.equal((await (await send(rpc('unknown'))).json()).error.code,-32601);
  assert.equal((await (await send({jsonrpc:'1.0',id:7,method:'ping'})).json()).error.code,-32600);
  assert.equal((await send('{')).status,400);
  assert.equal((await send(rpc('ping'),read,'text/plain')).status,415);
});
