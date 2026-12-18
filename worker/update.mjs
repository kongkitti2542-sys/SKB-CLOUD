// Advisory only: no deployment, migration, credential access or network calls.
export const releaseManifest=Object.freeze({format:1,source_version:'2.2.0-beta.1',runtime_version:'2.0.6',channel:'development',schema_revision:'0001_initial',schema_changes:0,automatic_update:false});
export function updatePreflight(input){
 const checks=['same_worker','same_endpoint','same_database','same_auth_configuration','same_write_control','backup_confirmed','rollback_confirmed','migration_plan_empty','release_verified'];
 const missing=checks.filter(k=>input?.[k]!==true);
 return {status:missing.length?'hold':'checklist_complete',missing,qualification:'operator_attestation_only',deploy_authorized:false};
}
export function updatePage(){
 const nonce=crypto.randomUUID();
 const fields=[['same_worker','Existing Worker identity unchanged'],['same_endpoint','MCP endpoint unchanged'],['same_database','Existing D1 database ID and binding unchanged'],['same_auth_configuration','OAuth configuration and trusted clients preserved'],['same_write_control','Write-control state preserved'],['backup_confirmed','Recoverable backup confirmed'],['rollback_confirmed','Previous Worker version available'],['migration_plan_empty','No pending migrations or schema changes'],['release_verified','Exact published release and source revision verified']];
 const script=updatePreflight.toString()+String.raw`
 document.querySelector('#check').addEventListener('click',()=>{
 const input=Object.fromEntries(Array.from(document.querySelectorAll('input[type=checkbox]'),e=>[e.name,e.checked]));
 const result=updatePreflight(input);
 document.querySelector('#result').textContent=result.status==='hold'?'HOLD: '+result.missing.join(', '):'Checklist complete (operator attestation only). Review the release guide before any manual update. No deployment authorized.';
 });
 `;
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SKB-CLOUD Update Assistant</title><style nonce="'+nonce+'">body{font:16px system-ui,sans-serif;max-width:680px;margin:auto;padding:24px;color:#18212b;background:#fafafa}label{display:block;padding:10px 0}button{font:inherit;padding:12px}pre{white-space:pre-wrap;background:#eee;padding:16px}</style><main><h1>SKB-CLOUD Update Assistant</h1><p>Development preview. Confirm these checks in your own Cloudflare dashboard. This page does not inspect your account, verify backups or perform updates.</p>'+fields.map(([k,v])=>'<label><input type="checkbox" name="'+k+'"> '+v+'</label>').join('')+'<button id="check" type="button">Check readiness</button><pre id="result" role="status" aria-live="polite">Not checked</pre><p>Do not use the fresh-install deploy command on an existing instance. Run /doctor before and after an approved update.</p></main><script nonce="'+nonce+'">'+script+'</script></html>';
 return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",'referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
}
