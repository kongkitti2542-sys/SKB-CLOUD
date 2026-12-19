import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function fixture(n=100, size=500){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8'));
 sqlite.exec('INSERT INTO write_control VALUES(1,1)');
 const insert=sqlite.prepare('INSERT INTO knowledge_entries(id,owner_id,title,content,project,category,tags,status,created_at,updated_at,idempotency_key,request_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
 const put=(id,title,content,opts={})=>insert.run(id,opts.owner??'owner',title,content,opts.project??'p',opts.category??'general',opts.tags??'[]',opts.status??'active','2026-01-01',opts.date??'2026-01-01',id,'synthetic');
 sqlite.exec('BEGIN');
 for(let i=0;i<n;i++)put('row-'+String(i).padStart(6,'0'),'fixture '+i,'x'.repeat(size)+(i%97===0?' needle':''),{owner:i%5===0?'other':'owner',project:'p'+i%10});
 put('exact','needle','body');put('prefix','needle guide','body');put('title','a needle guide','body');put('tag','tagged','body',{tags:'["needle"]'});put('content','body only','needle',{date:'2026-02-01'});put('thai','ความรู้ไทย','ทดสอบ');put('foreign','needle','body',{owner:'other'});put('archived','needle','body',{status:'archived'});
 sqlite.exec('COMMIT');
 const plans=[];
 const db={prepare(sql){return {bind(...args){return {async all(){return {results:sqlite.prepare(sql).all(...args)}}}}}}};
 return {db,sqlite,plans,close:()=>sqlite.close()};
}
