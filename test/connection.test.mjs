import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSetup} from '../worker/setup.mjs';
import {buildConnection} from '../worker/connection.mjs';
const c=buildSetup({worker:'https://demo.workers.dev',issuer:'https://auth.example.com/tenant/',client:'fixed-client',owner:'owner'});
test('connection generator preserves resource and fixed client contract',()=>{
 const x=buildConnection(c);
 assert.equal(x.endpoint,c.RESOURCE_URL);assert.equal(x.chatgpt.client_id,c.AUTH_CLIENT_ID);
 assert.equal(x.protected_resource_metadata,'https://demo.workers.dev/.well-known/oauth-protected-resource/mcp');
 assert.equal(x.jwks_uri_required,'https://auth.example.com/tenant/.well-known/jwks.json');
 assert.deepEqual(x.scopes,['skb:read','skb:write']);assert.equal(x.client_mode,'provided');
 assert.equal(x.qualification,'format_only');assert.equal(c.AUTH_ENABLED,'false');
 assert.equal(x.codex.add,"codex mcp add skb-cloud --url 'https://demo.workers.dev/mcp'");
 assert.equal(x.codex.login,'codex mcp login skb-cloud');
 assert.doesNotMatch(JSON.stringify(x),/client_secret|access_token|AUTH_OWNER_SUB/);
});
test('connection generator rejects unsafe or incorrect endpoints',()=>{
 for(const RESOURCE_URL of ['http://demo.workers.dev/mcp','https://demo.workers.dev/other','https://user:pass@demo.workers.dev/mcp','https://demo.workers.dev/mcp?q=1'])assert.throws(()=>buildConnection({...c,RESOURCE_URL}));
 assert.throws(()=>buildConnection({...c,AUTH_ISSUER:'http://auth.example.com/'}));
});
