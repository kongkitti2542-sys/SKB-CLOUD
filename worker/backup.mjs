const fields=['id','title','content','category','project','tags','source','confidence','status','created_at','updated_at','version'];
const enc=new TextEncoder();
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const fail=()=>{throw new Error('invalid backup')};
const str=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n&&!v.includes('\0');
const normalize=e=>{
 if(!e||Object.keys(e).length!==fields.length||fields.some(k=>!Object.hasOwn(e,k)))fail();
 if(!str(e.id,128)||!str(e.title,180)||!str(e.content,20000)||!['active','archived'].includes(e.status)||!Number.isSafeInteger(e.version)||e.version<1||e.version>2147483647)fail();
 for(const [k,n] of [['category',80],['project',160],['source',160]])if(e[k]!==null&&!str(e[k],n))fail();
 if(e.confidence!==null&&(!Number.isFinite(e.confidence)||e.confidence<0||e.confidence>1))fail();
 if(e.tags!==null){let t;try{t=JSON.parse(e.tags)}catch{fail()}if(!Array.isArray(t)||t.length>20||t.some(x=>!str(x,50)))fail()}
 for(const k of ['created_at','updated_at'])if(!str(e[k],24)||!Number.isFinite(Date.parse(e[k]))||new Date(e[k]).toISOString()!==e[k])fail();
 return Object.fromEntries(fields.map(k=>[k,e[k]]));
};
const all=async(db,sql,args)=>{const r=await db.prepare(sql).bind(...args).all();if(!Array.isArray(r.results))throw Error('database unavailable');return r.results};
export async function makeBackup(entries){
 if(!Array.isArray(entries)||entries.length>15)fail();
 const rows=entries.map(normalize);if(new Set(rows.map(e=>e.id)).size!==rows.length)fail();
 const body={format:'skb-knowledge-backup',format_version:1,entries:rows};
 return {...body,sha256:await digest(body)};
}
export async function verifyBackup(b){
 if(!b||Object.keys(b).length!==4||b.format!=='skb-knowledge-backup'||b.format_version!==1)fail();
 const expected=await makeBackup(b.entries);if(b.sha256!==expected.sha256)fail();return expected.entries;
}
export async function exportPage(db,owner,after=''){
 if(!owner||typeof after!=='string'||after.length>128)fail();
 const rows=await all(db,'SELECT '+fields.join(',')+' FROM knowledge_entries WHERE owner_id=? AND id>? ORDER BY id LIMIT 16',[owner,after]);
 const entries=rows.slice(0,15);return {backup:await makeBackup(entries),next:rows.length>15?entries.at(-1).id:null};
}
export async function importBackup(db,identity,b,apply=false){
 if(!identity?.owner||apply&&!identity.write)throw Error('unauthorized');
 const entries=await verifyBackup(b),owner=identity.owner;
 if(apply){const gate=await all(db,'SELECT enabled FROM write_control WHERE id=1',[]);if(gate[0]?.enabled!==1)throw Error('writes frozen')}
 const results=[];
 for(const e of entries){
 const lookup=()=>all(db,'SELECT '+fields.join(',')+' FROM knowledge_entries WHERE owner_id=? AND id=?',[owner,e.id]);
 let existing=await lookup();
 if(existing.length){results.push({id:e.id,status:JSON.stringify(normalize(existing[0]))===JSON.stringify(e)?'unchanged':'conflict'});continue}
 if(!apply){results.push({id:e.id,status:'candidate'});continue}
 const key='skb-import-v1:'+await digest(e.id),requestHash=await digest(e);
 try{
 const r=await db.prepare('INSERT INTO knowledge_entries('+fields.join(',')+',owner_id,idempotency_key,request_hash) VALUES('+Array(fields.length+3).fill('?').join(',')+') ON CONFLICT DO NOTHING').bind(...fields.map(k=>e[k]),owner,key,requestHash).run();
 existing=await lookup();
 results.push({id:e.id,status:existing.length&&JSON.stringify(normalize(existing[0]))===JSON.stringify(e)?(r.meta?.changes===1?'inserted':'unchanged'):'conflict'});
 }catch{results.push({id:e.id,status:'not_applied'});break}
 }
 const processed=results.length===entries.length&&!results.some(x=>x.status==='not_applied');
 return {results,processed,complete:apply&&processed&&results.every(x=>['inserted','unchanged'].includes(x.status)),expected:entries.length,verified:results.filter(x=>['inserted','unchanged'].includes(x.status)).length};
}
export function backupPage(){
 const nonce=crypto.randomUUID();
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SKB Backup Center</title><h1>Backup & Recovery</h1><p>Use a short-lived access token from your trusted OAuth provider. Never enter a client secret or API key. Files contain private knowledge in plaintext. Export pages separately; pause writes for a consistent backup.</p><label>Access token <input id="token" type="password" autocomplete="off"></label><p><button id="export">Download next backup page</button></p><label>Backup file <input id="file" type="file" accept=".json,application/json"></label><p><button id="verify">Dry run</button> <button id="apply">Import without overwriting</button></p><pre id="out" aria-live="polite"></pre><script nonce="${nonce}">let next='',finished=false,reviewed=null;const el=id=>document.getElementById(id);async function api(path,body){const r=await fetch(path,{method:'POST',headers:{authorization:'Bearer '+el('token').value,'content-type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error('Request failed: '+r.status);return r.json()}function action(id,fn){el(id).onclick=async()=>{for(const b of document.querySelectorAll('button,input'))b.disabled=true;try{await fn()}catch(e){el('out').textContent=e.message}finally{for(const b of document.querySelectorAll('button,input'))b.disabled=false}}}action('export',async()=>{if(finished)throw Error('Export complete; reload to restart');const r=await api('/backup/export',{after:next});const url=URL.createObjectURL(new Blob([JSON.stringify(r.backup)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='skb-backup-'+crypto.randomUUID()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);next=r.next;finished=next===null;el('out').textContent=finished?'Export complete':'Download next page'});el('file').onchange=()=>reviewed=null;el('token').oninput=()=>{reviewed=null;next='';finished=false};action('verify',async()=>{const f=el('file').files[0];if(!f||f.size>8000000)throw Error('Select a backup below 8 MB');reviewed=null;const b=JSON.parse(await f.text());const r=await api('/backup/verify',{backup:b});reviewed={backup:b,review:r.review};el('out').textContent=JSON.stringify(r,null,2)});action('apply',async()=>{if(!reviewed||!confirm('Import reviewed file without overwriting existing entries?'))return;const r=await api('/backup/import',{backup:reviewed.backup,review:reviewed.review,confirm:true});el('out').textContent=JSON.stringify(r,null,2);reviewed=null});</script></html>`,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",'referrer-policy':'no-referrer'}});
}
