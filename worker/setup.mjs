import { trustedClients } from './clients.mjs';
import { buildConnection } from './connection.mjs';
// Browser-only configuration generator. No network, storage or mutation.
export function buildSetup(input) {
 const clean=(v,label)=>{if(typeof v!=='string'||!v.trim()||v.length>2048||/[\s\x00-\x1f\x7f]/u.test(v))throw Error('Invalid '+label);return v};
 const url=(v,label)=>{v=clean(v,label);let u;try{u=new URL(v)}catch{throw Error('Invalid '+label)}
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||v.includes('?')||v.includes('#')||v.includes('\\')||u.hostname==='localhost'||!u.hostname.includes('.')||u.hostname.endsWith('.invalid')||u.hostname.endsWith('.localhost'))throw Error('Invalid '+label);
 return u};
 const worker=url(input.worker,'Worker URL');
 if(worker.pathname!=='/')throw Error('Worker URL must be an HTTPS origin');
 const issuer=url(input.issuer,'OAuth issuer');
 if(!input.issuer.endsWith('/')||!issuer.pathname.endsWith('/'))throw Error('OAuth issuer must end with /');
 const config={AUTH_ENABLED:'false',AUTH_ISSUER:input.issuer,AUTH_CLIENT_ID:clean(input.client,'Client ID'),AUTH_OWNER_SUB:clean(input.owner,'Owner subject'),RESOURCE_URL:worker.origin+'/mcp'};
 if(input.clients!==undefined&&input.clients!=='')config.AUTH_CLIENT_IDS=input.clients;
 const ids=trustedClients(config);if(!ids)throw Error('Invalid trusted client allowlist');
 if(config.AUTH_CLIENT_IDS!==undefined)config.AUTH_CLIENT_IDS=JSON.stringify(ids);
 return config;
}
export function setupPage(){
 const nonce=crypto.randomUUID();
 const script=trustedClients.toString()+'\n'+buildSetup.toString()+'\n'+buildConnection.toString()+'\n'+String.raw`
 const form=document.querySelector('form'),out=document.querySelector('#output'),status=document.querySelector('#status'),copy=document.querySelector('#copy');
 form.addEventListener('input',()=>{out.value='';status.textContent='';copy.disabled=true});
 form.addEventListener('submit',e=>{e.preventDefault();out.value='';copy.disabled=true;try{
 const config=buildSetup(Object.fromEntries(new FormData(form)));
 out.value=JSON.stringify({worker_variables:config,connection:buildConnection(config),connections_by_client:trustedClients(config).map(id=>buildConnection(config,id))},null,2);copy.disabled=false;status.textContent='Format valid. OAuth and live connectivity are not verified.';
 }catch(err){status.textContent=err.message}});
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(out.value);status.textContent='Copied configuration.'}catch{out.focus();out.select();status.textContent='Select and copy manually.'}});
 `;
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SKB-CLOUD Setup</title><style nonce="'+nonce+'">body{font:16px system-ui,sans-serif;max-width:680px;margin:auto;padding:24px;color:#18212b;background:#fafafa}label{display:block;margin:16px 0 4px}input,textarea,button{font:inherit;box-sizing:border-box;width:100%;padding:12px;border:1px solid #777;border-radius:8px}button{margin-top:12px;background:#9a3412;color:white;cursor:pointer}button:disabled{opacity:.5}textarea{min-height:180px}h1{margin-bottom:4px}p,li{line-height:1.6}a{color:#9a3412}</style><main><h1>SKB-CLOUD Setup</h1><p>Configure your own knowledge server. Nothing is sent or saved by this wizard.</p><form autocomplete="off"><label for="worker">Worker HTTPS origin</label><input id="worker" name="worker" type="url" required placeholder="https://your-worker.workers.dev"><label for="issuer">OAuth issuer (including trailing /)</label><input id="issuer" name="issuer" type="url" required><label for="client">OAuth Client ID (not client secret)</label><input id="client" name="client" required><label for="clients">Trusted client IDs (optional JSON array including primary client)</label><input id="clients" name="clients" placeholder="[&quot;client-a&quot;,&quot;client-b&quot;]"><label for="owner">Owner subject</label><input id="owner" name="owner" required><button type="submit">Validate and generate</button></form><p id="status" role="status" aria-live="polite"></p><label for="output">Configuration and MCP connection instructions</label><textarea id="output" readonly></textarea><button id="copy" type="button" disabled>Copy configuration</button><h2>Next steps</h2><ol><li>Set only worker_variables in your own Cloudflare Worker settings and keep AUTH_ENABLED=false.</li><li>Configure your OAuth provider for RS256, the exact resource audience, client, owner and skb:read / skb:write scopes.</li><li>After verifying OAuth, explicitly enable authentication in Cloudflare. Database writes remain frozen until separately enabled.</li><li>Register the RESOURCE_URL in your MCP client.</li></ol><p>Format validation only. No API key or client secret is needed here.</p></main><script nonce="'+nonce+'">'+script+'</script></html>';
 return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",'referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
}
