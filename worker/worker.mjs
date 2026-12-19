import {backupPage,exportPage,importBackup} from './backup.mjs';
import { releaseManifest, updatePage } from './update.mjs';
import { diagnosticReport, doctorPage } from './diagnostics.mjs';
import { trustedClients, trustedClaim } from './clients.mjs';
import { setupPage } from './setup.mjs';
// SKB Cloudflare V2 — independent, fail-closed OAuth resource; no credentials in code.
const RELEASE='2.0.6';
const META='id,title,category,project,tags,source,confidence,status,created_at,updated_at,version';
const f=(type,more={})=>({type,...more});
const s=(maxLength,minLength=1)=>f('string',{minLength,maxLength});
const LIMIT=f('integer',{minimum:1,maximum:50});
const VIEW=f('string',{enum:['full','metadata','preview']});
const CONTEXT={paginate:f('boolean'),cursor:s(4096),preview_chars:f('integer',{minimum:1,maximum:2000}),context_budget:f('integer',{minimum:256,maximum:2000000})};
const COMMON={title:s(180),content:s(20000),category:s(80),project:s(160),tags:f('array',{items:s(50),maxItems:20}),source:s(160),confidence:f('number',{minimum:0,maximum:1})};
const schema=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
export const TOOLS=[
 {name:'search_knowledge',description:'Search active owner-scoped knowledge. Use exact id/title/marker and project for pinned contracts; metadata omits content; ranked is opt-in and prioritizes title matches.',inputSchema:schema({query:s(500),project:s(160),category:s(80),limit:LIMIT,match:f('string',{enum:['legacy','id','title','marker','ranked']}),view:VIEW,...CONTEXT},['query'])},
 {name:'recent_knowledge',description:'List recent active knowledge; optional project/category and metadata view.',inputSchema:schema({project:s(160),category:s(80),limit:LIMIT,view:VIEW,...CONTEXT})},
 {name:'remember_knowledge',description:'Create durable knowledge with a stable idempotency key. Retry the same key only for the same intended payload.',inputSchema:schema({...COMMON,idempotency_key:s(128)},['title','content','idempotency_key'])},
 {name:'update_knowledge',description:'Update a known entry with exact expected_version. On conflict, reread; do not retry blindly.',inputSchema:schema({id:s(128),expected_version:f('integer',{minimum:1,maximum:2147483647}),...COMMON,status:f('string',{enum:['active','archived']})},['id','expected_version'])}
].map(t=>{
 const readOnlyHint=['search_knowledge','recent_knowledge'].includes(t.name);
 const securitySchemes=[{type:'oauth2',scopes:readOnlyHint?['skb:read']:['skb:read','skb:write']}];
 return {...t,annotations:{readOnlyHint,destructiveHint:!readOnlyHint,openWorldHint:false,idempotentHint:readOnlyHint},securitySchemes,_meta:{securitySchemes}};
});
class InputError extends Error {}
const bad=m=>{throw new InputError(m)};
const json=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
function validate(spec,value,key){
 if(spec.type==='string'&&(typeof value!=='string'||!value.trim()||value.includes('\0')||value.length>(spec.maxLength??Infinity)||value.length<(spec.minLength??0)))bad('invalid '+key);
 if(spec.type==='boolean'&&typeof value!=='boolean')bad('invalid '+key);
 if(spec.type==='integer'&&!Number.isSafeInteger(value))bad('invalid '+key);
 if(spec.type==='number'&&(typeof value!=='number'||!Number.isFinite(value)))bad('invalid '+key);
 if(spec.minimum!==undefined&&value<spec.minimum||spec.maximum!==undefined&&value>spec.maximum)bad('invalid '+key);
 if(spec.enum&&!spec.enum.includes(value))bad('invalid '+key);
 if(spec.type==='array'){if(!Array.isArray(value)||value.length>spec.maxItems)bad('invalid '+key);for(const x of value)validate(spec.items,x,key)}
}
function argsFor(name,args){const tool=TOOLS.find(t=>t.name===name);if(!tool)bad('unknown tool');const sc=tool.inputSchema;if(!args||typeof args!=='object'||Array.isArray(args))bad('invalid arguments');for(const k of sc.required)if(!Object.hasOwn(args,k))bad('missing '+k);for(const k of Object.keys(args)){if(!Object.hasOwn(sc.properties,k))bad('unsupported '+k);validate(sc.properties[k],args[k],k)}return args}
const textEncoder=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async x=>hex(await crypto.subtle.digest('SHA-256',textEncoder.encode(x)));
const b64u=x=>{if(typeof x!=='string'||! /^[A-Za-z0-9_-]+$/.test(x))throw Error('bad jwt');return Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(x.length/4)*4,'=')),c=>c.charCodeAt(0))};
const decode=x=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b64u(x)));
function configReady(e){return e.AUTH_ENABLED==='true'&&!!e.AUTH_ISSUER&&!!trustedClients(e)&&!!e.AUTH_OWNER_SUB&&!!e.RESOURCE_URL}
export async function authenticate(req,e,fetcher=(...args)=>globalThis.fetch(...args)){
 const reject=reason=>{console.warn(JSON.stringify({event:'skb_v2_auth_rejected',reason}));return null};
 if(!configReady(e))return reject('config_incomplete');
 let stage='header';
 try{
 const a=req.headers.get('authorization')||'';if(!a)return reject('missing_authorization');if(!a.startsWith('Bearer ')||a.length>16384)return reject('invalid_authorization_format');const parts=a.slice(7).split('.');if(parts.length!==3)return reject('invalid_jwt_shape');
 stage='decode';const h=decode(parts[0]),p=decode(parts[1]),now=Math.floor(Date.now()/1000);
 if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>200||h.crit||h.jku||h.x5u)return reject('jwt_header_rejected');
 if(p.iss!==e.AUTH_ISSUER)return reject('issuer_mismatch');if(p.sub!==e.AUTH_OWNER_SUB)return reject('owner_mismatch');if(!(p.aud===e.RESOURCE_URL||Array.isArray(p.aud)&&p.aud.includes(e.RESOURCE_URL)))return reject('audience_mismatch');
 if(!Number.isSafeInteger(p.exp)||p.exp<=now)return reject('expiry_invalid');if(p.exp>now+3600)return reject('expiry_exceeds_policy');if(p.nbf!==undefined&&(!Number.isSafeInteger(p.nbf)||p.nbf>now))return reject('not_yet_valid');
 if(!trustedClaim(p,trustedClients(e)))return reject('client_mismatch');
 stage='jwks_fetch';const response=await fetcher(new URL('.well-known/jwks.json',e.AUTH_ISSUER).href,{redirect:'manual',signal:AbortSignal.timeout(8000)});if(!response.ok)return reject('jwks_http_error');
 stage='jwks_parse';const jwks=await response.json(),keys=jwks.keys?.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.use||k.use==='sig')&&(!k.alg||k.alg==='RS256'));if(keys?.length!==1)return reject('jwks_key_not_unique');
 stage='key_import';const key=await crypto.subtle.importKey('jwk',keys[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 stage='signature';if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64u(parts[2]),textEncoder.encode(parts[0]+'.'+parts[1])))return reject('signature_invalid');
 stage='scope';const scopes=new Set(typeof p.scope==='string'?p.scope.split(/\s+/):[]);if(!scopes.has('skb:read'))return reject('read_scope_missing');return {owner:p.sub,write:scopes.has('skb:write')};
 }catch{return reject(stage+'_exception')}
}
const all=async(db,sql,bind)=>{const r=await db.prepare(sql).bind(...bind).all();if(!Array.isArray(r.results))throw Error('invalid DB response');return r.results};
async function read(db,owner,a,recent=false){
 const mode=recent?'legacy':a.match??'legacy',view=a.view??'full',limit=a.limit??(mode==='legacy'||mode==='ranked'?10:2),bind=[owner],where=['owner_id=?',"status='active'"];
 if(a.project!==undefined){where.push('project=?');bind.push(a.project)}
 if(a.category!==undefined){where.push('category=?');bind.push(a.category)}
 if(!recent){const q=a.query;if(mode!=='legacy'&&mode!=='ranked'&&a.project===undefined)bad('exact match requires project');
 if(mode==='id'||mode==='title'){where.push((mode==='id'?'id':'title')+'=? COLLATE BINARY');bind.push(q)}
 else if(mode==='marker'){where.push('(title=? COLLATE BINARY OR instr(title,?)=1)');bind.push(q,q+' — ')}
 else{where.push('('+['title','content','category','project','tags'].map(c=>`instr(lower(coalesce(${c},'')),?)>0`).join(' OR ')+')');bind.push(...Array(5).fill(q.trim().toLowerCase()))}}
 if(a.preview_chars!==undefined&&view!=='preview')bad('preview_chars requires preview view');
 const preview=a.preview_chars??500;
 const ranked=mode==='ranked',q=ranked?a.query.trim().toLowerCase():null;
 const order=ranked?`CASE WHEN lower(title)=? THEN 0 WHEN instr(lower(title),?)=1 THEN 1 WHEN instr(lower(title),?)>0 THEN 2 WHEN instr(lower(coalesce(tags,'')),?)>0 THEN 3 WHEN instr(lower(coalesce(project,'')),?)>0 OR instr(lower(coalesce(category,'')),?)>0 THEN 4 ELSE 5 END, `:'';
 const paginate=a.paginate===true;
 if(a.cursor!==undefined&&!paginate)bad('cursor requires paginate');
 const fingerprint=paginate?await hash(JSON.stringify([owner,recent,mode,a.query??null,a.project??null,a.category??null])):null;
 let cursor=null;
 if(a.cursor!==undefined){
 try{cursor=decode(a.cursor)}catch{bad('invalid cursor')}
 if(!Array.isArray(cursor)||cursor.length!==5||cursor[0]!==1||cursor[1]!==fingerprint||!Number.isInteger(cursor[2])||cursor[2]<0||cursor[2]>5||(!ranked&&cursor[2]!==0)||typeof cursor[3]!=='string'||cursor[3].length>128||typeof cursor[4]!=='string'||!cursor[4]||cursor[4].length>128)bad('invalid cursor');
 }
 const projection=`${META}${view==='full'?',content':view==='preview'?',length(content) AS content_length,substr(content,1,?) AS content_preview':',length(content) AS content_length'}`;
 const params=[...(view==='preview'?[preview]:[]),...bind];
 let rows;
 if(paginate&&!ranked){
 const after=cursor?' AND (updated_at<? OR (updated_at=? AND id>?))':'';
 rows=await all(db,`SELECT ${projection},0 AS page_rank FROM knowledge_entries WHERE ${where.join(' AND ')}${after} ORDER BY updated_at DESC,id ASC LIMIT ?`,[...params,...(cursor?[cursor[3],cursor[3],cursor[4]]:[]),limit+1]);
 }else if(paginate){
 const rank=order.slice(0,-2);
 const inner=`SELECT ${projection},${rank} AS page_rank FROM knowledge_entries WHERE ${where.join(' AND ')}`;
 const after=cursor?' WHERE (page_rank>? OR (page_rank=? AND (updated_at<? OR (updated_at=? AND id>?))))':'';
 rows=await all(db,`SELECT * FROM (${inner})${after} ORDER BY page_rank ASC,updated_at DESC,id ASC LIMIT ?`,[...(view==='preview'?[preview]:[]),...(ranked?Array(6).fill(q):[]),...bind,...(cursor?[cursor[2],cursor[2],cursor[3],cursor[3],cursor[4]]:[]),limit+1]);
 }else rows=await all(db,`SELECT ${projection} FROM knowledge_entries WHERE ${where.join(' AND ')} ORDER BY ${order}updated_at DESC,id ASC LIMIT ?`,[...params,...(ranked?Array(6).fill(q):[]),limit+1]);
 const ranks=paginate?rows.map(row=>row.page_rank):null;
 const entries=rows.slice(0,limit).map(row=>{if(!paginate)return row;const {page_rank,...entry}=row;return entry});
 if(view==='preview')for(const row of entries)row.preview_truncated=row.content_length>Array.from(row.content_preview).length;
 const result={entries,retrieval:{match:mode,view,ambiguous:mode!=='legacy'&&mode!=='ranked'&&rows.length>1,has_more:rows.length>limit}};
 const refreshCursor=()=>{
 if(!paginate)return;
 const last=entries.at(-1);
 result.retrieval.next_cursor=result.retrieval.has_more&&last?btoa(String.fromCharCode(...textEncoder.encode(JSON.stringify([1,fingerprint,ranks[entries.length-1],last.updated_at,last.id])))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''):null;
 result.retrieval.page_blocked=result.retrieval.has_more&&!last;
 };
 refreshCursor();
 if(a.context_budget!==undefined){
 const bytes=value=>textEncoder.encode(JSON.stringify(value)).length;
 Object.assign(result.retrieval,{context_budget:a.context_budget,budget_truncated:false});
 // Each entry is serialized once; commas and the empty array envelope account for the rest.
 const sizes=entries.map(bytes);
 let payload=sizes.reduce((sum,n)=>sum+n,0)+Math.max(0,entries.length-1);
 const total=()=>payload+bytes({entries:[],retrieval:result.retrieval});
 let size=total();
 while(size>a.context_budget&&entries.length){
 entries.pop();payload-=sizes.pop()+(entries.length?1:0);
 result.retrieval.budget_truncated=true;result.retrieval.has_more=true;refreshCursor();size=total();
 }
 if(size>a.context_budget)bad('context budget too small');
 }
 return result;
}
function stored(a){return Object.fromEntries(Object.keys(COMMON).map(k=>[k,a[k]===undefined?null:k==='tags'?JSON.stringify(a[k]):a[k]]))}
async function remember(db,owner,a){
 const v=stored(a),digest=await hash(JSON.stringify(v)),key=a.idempotency_key;
 const lookup=()=>all(db,'SELECT id,request_hash FROM knowledge_entries WHERE owner_id=? AND idempotency_key=?',[owner,key]);
 let rows=await lookup();if(rows.length){if(rows[0].request_hash!==digest)bad('idempotency conflict');return {id:rows[0].id,saved:true,replayed:true}}
 const id=crypto.randomUUID(),now=new Date().toISOString();
 const cols=Object.keys(v);await db.prepare(`INSERT INTO knowledge_entries(id,owner_id,${cols.join(',')},status,created_at,updated_at,version,idempotency_key,request_hash) VALUES(${Array(cols.length+8).fill('?').join(',')}) ON CONFLICT(owner_id,idempotency_key) DO NOTHING`).bind(id,owner,...Object.values(v),'active',now,now,1,key,digest).run();
 rows=await lookup();if(rows.length!==1)throw Error('missing receipt');if(rows[0].request_hash!==digest)bad('idempotency conflict');return {id:rows[0].id,saved:true,replayed:rows[0].id!==id};
}
async function update(db,owner,a){
 const cols=[...Object.keys(COMMON),'status'].filter(k=>Object.hasOwn(a,k));if(!cols.length)bad('no changes');
 const r=await db.prepare(`UPDATE knowledge_entries SET ${cols.map(k=>k+'=?').join(',')},updated_at=?,version=version+1 WHERE owner_id=? AND id=? AND version=?`).bind(...cols.map(k=>k==='tags'?JSON.stringify(a[k]):a[k]),new Date().toISOString(),owner,a.id,a.expected_version).run();
 if(r.meta?.changes!==1)bad('version conflict or entry unavailable');return {id:a.id,saved:true,entry_version:a.expected_version+1};
}
export async function callTool(db,identity,name,args){const a=argsFor(name,args);if(!identity?.owner)bad('unauthorized');if(name==='search_knowledge')return read(db,identity.owner,a);if(name==='recent_knowledge')return read(db,identity.owner,a,true);if(!identity.write)bad('write scope required');if(name==='remember_knowledge')return remember(db,identity.owner,a);return update(db,identity.owner,a)}
async function readBody(req){if(!req.body)bad('missing body');let n=0,parts=[];const reader=req.body.getReader();try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>163840){await reader.cancel();throw new InputError('request too large')}parts.push(value)}}finally{reader.releaseLock()}const data=new Uint8Array(n);let off=0;for(const p of parts){data.set(p,off);off+=p.length}try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))}catch{bad('invalid JSON')}}
const rpc=(id,result)=>json({jsonrpc:'2.0',id,result});
const rpcError=(id,code,message)=>json({jsonrpc:'2.0',id,error:{code,message}});
export default {async fetch(req,e){
 const u=new URL(req.url);
 if(u.pathname==='/backup')return req.method==='GET'?backupPage():new Response(null,{status:405});
 if(['/backup/export','/backup/verify','/backup/import'].includes(u.pathname)){
 if(req.method!=='POST')return json({error:'method not allowed'},405);
 const origin=req.headers.get('origin');if(origin&&origin!==u.origin)return json({error:'origin not permitted'},403);
 const identity=await authenticate(req,e);if(!identity||u.pathname==='/backup/import'&&!identity.write)return json({error:'unauthorized'},401);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return json({error:'JSON required'},415);
 try{
 const reader=req.body.getReader();let size=0,parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8000000){await reader.cancel();return json({error:'request too large'},413)}parts.push(value)}}finally{reader.releaseLock()}
 const data=new Uint8Array(size);let offset=0;for(const p of parts){data.set(p,offset);offset+=p.length}
 const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
 if(u.pathname==='/backup/export')return json(await exportPage(e.DB,identity.owner,body.after??''));
 const apply=u.pathname==='/backup/import';if(apply&&body.confirm!==true)return json({error:'confirmation required'},400);
 // Bind review to the exact authenticated bearer and backup digest; no stored session.
 const token=req.headers.get('authorization');
 const review=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([token,identity.owner,body.backup?.sha256])))),x=>x.toString(16).padStart(2,'0')).join('');
 if(apply&&body.review!==review)return json({error:'matching dry run required'},400);
 const result=await importBackup(e.DB,identity,body.backup,apply);
 return json(apply?result:{...result,review});
 }catch{return json({error:'backup operation rejected'},400)}
 }
 if(u.pathname==='/setup')return req.method==='GET'?setupPage():new Response(null,{status:405,headers:{Allow:'GET'}});
 if(u.pathname==='/doctor')return req.method==='GET'?doctorPage():new Response(null,{status:405,headers:{Allow:'GET'}});
 if(u.pathname==='/diagnostics'){
 if(req.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
 const identity=await authenticate(req,e);if(!identity)return json({error:'unauthorized'},401,{'www-authenticate':'Bearer'});
 return json(await diagnosticReport(e.DB));
 }
 if(u.pathname==='/update'||u.pathname==='/release'){
 if(req.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
 return u.pathname==='/update'?updatePage():json(releaseManifest);
 }
 const resource=e.RESOURCE_URL;
 if(u.pathname==='/health'&&req.method==='GET')return json({service:'Shared Knowledge Bridge V2',version:RELEASE,auth_configured:configReady(e)});
 if((u.pathname==='/.well-known/oauth-protected-resource/mcp'||u.pathname==='/.well-known/oauth-protected-resource')&&req.method==='GET')return json({resource,authorization_servers:[e.AUTH_ISSUER],scopes_supported:['skb:read','skb:write'],bearer_methods_supported:['header']});
 if(u.pathname!=='/mcp')return json({error:'not found'},404);
 const origin=req.headers.get('origin');if(origin&&!['https://chatgpt.com','https://chat.openai.com',new URL(resource).origin].includes(origin))return json({error:'origin not permitted'},403);
 if(req.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}});
 const challenge=(scope='skb:read')=>`Bearer resource_metadata="${new URL(resource).origin}/.well-known/oauth-protected-resource/mcp", scope="${scope}"`;
 const deny=(scope='skb:read')=>json({error:'unauthorized'},401,{'www-authenticate':challenge(scope)});
 const identity=await authenticate(req,e);if(!identity)return deny();
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return json({error:'JSON required'},415);
 let msg;try{msg=await readBody(req)}catch(ex){return json({error:ex instanceof InputError?ex.message:'invalid request'},ex.message==='request too large'?413:400)}
 if(!msg||Array.isArray(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string')return rpcError(null,-32600,'Invalid Request');
 if(msg.method==='notifications/initialized'&&!Object.hasOwn(msg,'id'))return new Response(null,{status:202});
 if(!Object.hasOwn(msg,'id'))return rpcError(null,-32600,'Request ID required');
 const id=msg.id;if(typeof id!=='string'&&typeof id!=='number'&&id!==null)return rpcError(null,-32600,'Invalid Request');
 if(msg.method==='initialize'){return rpc(id,{protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'shared-knowledge-bridge-v2-cloudflare',version:RELEASE}})}
 if(msg.method==='ping')return rpc(id,{});
 if(msg.method==='tools/list')return rpc(id,{tools:TOOLS});
 if(msg.method!=='tools/call')return rpcError(id,-32601,'Method not found');
 const tool=TOOLS.find(t=>t.name===msg.params?.name);
 if(tool&&!tool.annotations.readOnlyHint&&!identity.write)return deny('skb:read skb:write');
 try{const result=await callTool(e.DB,identity,msg.params?.name,msg.params?.arguments??{});const identified={...result,backend:'shared-knowledge-bridge-v2-cloudflare',version:RELEASE};return rpc(id,{content:[{type:'text',text:JSON.stringify(identified)}],structuredContent:identified})}catch(ex){const message=ex instanceof InputError?ex.message:String(ex?.message).includes('SKB_WRITE_FROZEN')?'writes frozen':'backend operation failed';return rpc(id,{isError:true,content:[{type:'text',text:message}]})}
}};
