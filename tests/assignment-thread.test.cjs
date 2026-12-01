const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');const {Store}=require('../backend/database.cjs'),{installDesk}=require('../backend/desk.cjs'),{createAssignmentThread}=require('../backend/assignment-thread.cjs');
test('real worker assigns through its own connection, records audit, and shuts down cleanly',async t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'assign-thread-')),filename=path.join(dir,'db.sqlite');const s=new Store(filename);installDesk(s.db);s.addStaff({id:'local-operator',name:'Operator'});s.addStaff({id:'a',name:'A'});s.addInbox({id:'i',address:'test@example.com'});const m=s.upsertMessage({inboxId:'i',providerId:'1',direction:'inbound',customerEmail:'customer@example.com',fromAddress:'customer@example.com',sentAt:'2026-12-01T00:00:00Z'});s.db.prepare('INSERT INTO app_settings VALUES(?,?)').run('unread_auto_assignment',JSON.stringify({enabled:true,staffIds:['a'],target:20}));const errors=[],worker=createAssignmentThread(filename,{intervalMs:30,onError:e=>errors.push(e)});t.after(async()=>{await worker.close();s.close();fs.rmSync(dir,{recursive:true,force:true});});let pulses=0;const timer=setInterval(()=>pulses++,5);worker.start();worker.start();try{const until=Date.now()+5000;while(Date.now()<until&&!s.db.prepare('SELECT assignee_id FROM customer_work WHERE customer_id=?').get(m.customerId).assignee_id)await new Promise(r=>setTimeout(r,10));assert.equal(s.db.prepare('SELECT assignee_id FROM customer_work WHERE customer_id=?').get(m.customerId).assignee_id,'a');assert(pulses>0);assert.equal(s.db.prepare("SELECT count(*) n FROM audit_events WHERE action='customer.unread_auto_assignment'").get().n,1);assert.deepEqual(errors,[]);await worker.close();}finally{clearInterval(timer);}});

test('concurrent ownership changes invalidate the worker snapshot and are never overwritten',()=>{
 const {DatabaseSync}=require('node:sqlite'),{snapshotTransaction}=require('../backend/assignment-thread.cjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'assign-conflict-')),file=path.join(dir,'db.sqlite');
 const main=new DatabaseSync(file),worker=new DatabaseSync(file);
 try{main.exec("PRAGMA journal_mode=WAL;CREATE TABLE ownership(id INTEGER PRIMARY KEY,owner TEXT);INSERT INTO ownership VALUES(1,'a')");
 assert.throws(()=>snapshotTransaction(worker,()=>{assert.equal(worker.prepare('SELECT owner FROM ownership').get().owner,'a');main.exec("UPDATE ownership SET owner='b'");worker.exec("UPDATE ownership SET owner='c'");}),e=>e.errcode===517);
 assert.equal(main.prepare('SELECT owner FROM ownership').get().owner,'b');
 snapshotTransaction(worker,()=>{assert.equal(worker.prepare('SELECT owner FROM ownership').get().owner,'b');worker.exec("UPDATE ownership SET owner='d'");});
 assert.equal(main.prepare('SELECT owner FROM ownership').get().owner,'d');
 }finally{worker.close();main.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('planning does not reserve the database writer lock',()=>{
 const {DatabaseSync}=require('node:sqlite'),{snapshotTransaction}=require('../backend/assignment-thread.cjs'),{planUnreadAssignments}=require('../backend/unread-assignment.cjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'assign-readlock-')),file=path.join(dir,'db.sqlite');const main=new Store(file);installDesk(main.db);main.addStaff({id:'a',name:'A'});const config={enabled:true,staffIds:['a'],target:20};planUnreadAssignments(main.db,config);const worker=new DatabaseSync(file);main.db.exec('PRAGMA busy_timeout=50');
 try{snapshotTransaction(worker,()=>{planUnreadAssignments(worker,config);main.db.prepare('INSERT INTO app_settings VALUES(?,?)').run('concurrent-test','ok');});assert.equal(main.db.prepare("SELECT value FROM app_settings WHERE key='concurrent-test'").get().value,'ok');}
 finally{worker.close();main.close();fs.rmSync(dir,{recursive:true,force:true});}
});
