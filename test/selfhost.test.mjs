import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../worker/worker.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const c=JSON.parse(read('wrangler.jsonc'));
test('self-host defaults are isolated and fail closed',async()=>{
 assert.deepEqual(c.vars,{AUTH_ENABLED:'false',AUTH_ISSUER:'',AUTH_CLIENT_ID:'',AUTH_OWNER_SUB:'',RESOURCE_URL:'https://example.invalid/mcp'});
 assert.equal(c.d1_databases.length,1);
 assert.equal(c.d1_databases[0].binding,'DB');
 assert.equal(c.d1_databases[0].database_id,'00000000-0000-0000-0000-000000000000');
 const res=await worker.fetch(new Request('https://example.invalid/mcp',{method:'POST'}),c.vars);
 assert.equal(res.status,401);
});
test('initial migration preserves baseline and frozen writes',()=>{
 const sql=read('db/migrations/0001_initial.sql');
 assert.equal(sql,read('db/schema.sql'));
 const db=new DatabaseSync(':memory:');
 try {db.exec(sql);assert.equal(db.prepare('SELECT count(*) AS n FROM write_control').get().n,0);
 assert.throws(()=>db.exec("INSERT INTO knowledge_entries(id,owner_id,title,content,created_at,updated_at,idempotency_key,request_hash) VALUES ('1','owner','title','content','now','now','key','hash')"),/SKB_WRITE_FROZEN/);
 } finally {db.close();}
});
test('migration runs by binding before deployment',()=>{
 assert.equal(JSON.parse(read('package.json')).scripts.deploy,'npx wrangler d1 migrations apply DB --remote && npx wrangler deploy');
});
