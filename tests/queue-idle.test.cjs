const {test}=require('node:test'),assert=require('node:assert/strict');
const {Store}=require('../backend/database.cjs');
function timer(){let jobs=[];return{setTimer(fn,delay){const job={fn,delay,unref(){}};jobs.push(job);return job;},clearTimer(job){jobs=jobs.filter(x=>x!==job);},get jobs(){return jobs;},async fire(){assert.equal(jobs.length,1);jobs.shift().fn();await new Promise(r=>setImmediate(r));}};}
function fixture(){const store=new Store(':memory:');store.addStaff({id:'local-operator',name:'Operator'});store.addInbox({id:'i',address:'support@example.com'});const add=()=>store.upsertMessage({inboxId:'i',providerId:JSON.stringify(['imap','INBOX','7','12']),direction:'inbound',customerEmail:'buyer@example.com',fromAddress:'buyer@example.com',sentAt:'2026-12-01T00:00:00Z'});return{store,add};}
test('read queue sleeps completely when empty, wakes on enqueue and retries only when due',async()=>{
 const {store,add}=fixture(),m=add(),timers=timer();let now=1000,calls=0,fail=true;
 const worker=require('../backend/imap-read-sync.cjs').createReadSync(store,{source:()=>({id:'i',address:'support@example.com'}),config:()=>({})},{...timers,clock:()=>now,send:async()=>{calls++;if(fail)throw Error('IMAP_READ_SYNC_FAILED');return[{uid:'12',status:'done'}];}});
 try{worker.start();await timers.fire();assert.equal(timers.jobs.length,0);worker.enqueue([m.id]);assert.equal(timers.jobs[0].delay,0);await timers.fire();assert.equal(calls,1);assert.equal(timers.jobs[0].delay,15000);now+=15000;fail=false;await timers.fire();assert.equal(calls,2);assert.equal(timers.jobs.length,0);
 const plan=store.db.prepare("EXPLAIN QUERY PLAN SELECT j.*,m.inbox_id,m.provider_id FROM imap_read_jobs j JOIN messages m ON m.id=j.message_id WHERE j.status IN('pending','retry') AND j.next_at<=? ORDER BY j.updated_at LIMIT 50").all(now);assert(plan.some(x=>x.detail.includes('idx_imap_read_due')));assert(!plan.some(x=>/^SCAN j/.test(x.detail)));
 }finally{await worker.close();store.close();}
});
test('order queue sleeps until Beijing 09:00, manual enqueue and new mail wake it',async()=>{
 const {store,add}=fixture(),timers=timer();let now=Date.parse('2026-12-01T04:00:00Z'),calls=0;
 const orders={forCustomer:async()=>{calls++;return[];},matchIdentifiers:async()=>[]};
 const worker=require('../backend/mail-order-refresh.cjs').mailOrderRefresh(store,orders,{...timers,clock:()=>now});
 try{await worker.start();assert.equal(timers.jobs.length,1);assert.equal(timers.jobs[0].delay,21*3600000);
 const m=add();require('../backend/order-refresh-schedule.cjs').enqueueRefresh(store.db,m.customerId,{manual:true,now});assert.equal(timers.jobs[0].delay,0);await timers.fire();assert.equal(calls,1);assert.equal(timers.jobs[0].delay,21*3600000);
 worker.enqueue(m.id);assert.equal(timers.jobs[0].delay,0);await timers.fire();assert.equal(store.db.prepare('SELECT status FROM mail_order_refresh_jobs').get().status,'done');assert.equal(timers.jobs[0].delay,21*3600000);
 const before=calls;now+=21*3600000;await timers.fire();assert(calls>before);assert.equal(store.db.prepare('SELECT status FROM customer_order_refresh_jobs').get().status,'done');
 const plan=store.db.prepare("EXPLAIN QUERY PLAN SELECT * FROM customer_order_refresh_jobs WHERE status='pending' ORDER BY manual DESC,requested_at,customer_id LIMIT 1").all();assert(plan.some(x=>x.detail.includes('idx_customer_refresh_pending')));assert(!plan.some(x=>x.detail.includes('TEMP B-TREE')));
 }finally{await worker.close();assert.equal(timers.jobs.length,0);store.close();}
});
