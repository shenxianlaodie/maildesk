const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {DatabaseSync}=require('node:sqlite');
for(const [file,table,limit] of [['pilot.cjs','ai_jobs',5],['mail-order-refresh.cjs','mail_order_refresh_jobs',1]])test(file+' queue-first lookup preserves priority and skips completed jobs',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../backend',file),'utf8');const sql=source.match(/"(SELECT m\.\*[^"\n]*INDEXED BY[^"\n]*)"/)[1];const index=source.match(/"(CREATE INDEX IF NOT EXISTS idx_[^"\n]+)"/)[1];const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE messages(id TEXT PRIMARY KEY,sent_at TEXT,category TEXT,subcategory TEXT);CREATE INDEX idx_desk_messages_date ON messages(sent_at);CREATE TABLE ${table}(message_id TEXT PRIMARY KEY,status TEXT,attempts INTEGER,next_at TEXT);`);db.exec(index);
 for(let i=0;i<10;i++){db.prepare('INSERT INTO messages VALUES(?,?,?,?)').run(String(i),String(i),'未能正确分类','未能正确分类');db.prepare(`INSERT INTO ${table} VALUES(?,?,?,?)`).run(String(i),i===9?'done':i===8?'failed':i===7?'pending':'retry',0,i===7?'9999':'');}
 const plan=db.prepare('EXPLAIN QUERY PLAN '+sql).all('2026').map(r=>r.detail);assert(!plan.some(x=>x.includes('SCAN m')));assert(plan.some(x=>x.includes('status=? AND next_at<?')));
 assert.deepEqual(db.prepare(sql).all('2026').map(r=>r.id),limit===5?['6','5','4','3','2']:['6']);db.exec(`UPDATE ${table} SET status='done'`);assert.equal(db.prepare(sql).all('2026').length,0);db.close();
});
