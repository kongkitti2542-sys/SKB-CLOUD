// On-demand, authenticated, read-only checks. Never return raw errors or configuration values.
export async function diagnosticReport(db){
 const report={database:'unavailable',schema:'not_checked',write_control:'unknown',oauth:'request_verified',qualification:'limited_read_only'};
 if(!db||typeof db.prepare!=='function')return report;
 const query=async sql=>{const r=await db.prepare(sql).bind().all();if(!Array.isArray(r.results))throw Error('invalid response');return r.results};
 try{const rows=await query('SELECT 1 AS ok');if(rows.length!==1||rows[0].ok!==1)return report;report.database='connected'}catch{return report}
 try{
 const expected={table:['write_control','knowledge_entries'],index:['skb_owner_recent','skb_project_recent','skb_project_title'],trigger:['skb_freeze_insert','skb_freeze_update','skb_no_delete']};
 const rows=await query("SELECT type,name FROM sqlite_master WHERE type IN ('table','index','trigger')");
 if(!Object.entries(expected).every(([type,names])=>names.every(name=>rows.some(r=>r.type===type&&r.name===name)))){report.schema='incomplete';return report}
 await query('SELECT id,owner_id,title,content,category,project,tags,source,confidence,status,created_at,updated_at,version,idempotency_key,request_hash FROM knowledge_entries LIMIT 0');
 report.schema='expected_objects_present';
 const control=await query('SELECT enabled FROM write_control WHERE id=1 LIMIT 2');
 if(control.length===0||control.length===1&&control[0].enabled===0)report.write_control='frozen';
 else if(control.length===1&&control[0].enabled===1)report.write_control='enabled';
 }catch{if(report.schema!=='expected_objects_present')report.schema='check_failed'}
 return report;
}
export function doctorPage(){
 const nonce=crypto.randomUUID();
 const script=String.raw`
 const out=document.querySelector('#result'),button=document.querySelector('#check');
 button.addEventListener('click',async()=>{button.disabled=true;out.textContent='Checking...';try{
 const r=await fetch('/health',{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!r.ok)throw Error('health unavailable');const h=await r.json();
 if(typeof h.auth_configured!=='boolean')throw Error('invalid health response');
 out.textContent='Worker: reachable\nAuthentication configuration: '+(h.auth_configured?'configured (not verified)':'not configured')+'\nDatabase and OAuth enrollment: not checked';
 }catch{out.textContent='Health check failed. Check Worker URL and deployment status.'}finally{button.disabled=false}});
 `;
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SKB-CLOUD Doctor</title><style nonce="'+nonce+'">body{font:16px system-ui,sans-serif;max-width:680px;margin:auto;padding:24px;background:#fafafa;color:#18212b}button{font:inherit;padding:12px;border:0;border-radius:8px;background:#9a3412;color:white}pre{white-space:pre-wrap;background:#eee;padding:16px;border-radius:8px}p{line-height:1.6}</style><main><h1>SKB-CLOUD Doctor</h1><p>Run a public health check on demand. No login, polling or data changes.</p><button id="check" type="button">Check system</button><pre id="result" role="status" aria-live="polite">Not checked</pre><h2>Detailed diagnostics</h2><p>Use your existing authorized OAuth client to request GET /diagnostics with its read-scoped bearer token. Do not paste tokens into this page. The report checks database connectivity, expected schema objects and write-control state. It does not certify trigger behavior or live MCP enrollment.</p><p>If authentication is not configured, complete /setup first. If the database is unavailable, review the DB binding and initial migration in your own Cloudflare dashboard.</p></main><script nonce="'+nonce+'">'+script+'</script></html>';
 return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",'referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
}
