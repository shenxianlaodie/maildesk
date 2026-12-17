const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Store}=require('../backend/database.cjs'),{sendReply}=require('../backend/smtp.cjs');
const {installDesk}=require('../backend/desk.cjs');
const {releaseCompletedInTransaction:release}=require('../backend/replied-public-pool.cjs');
const {replyStats}=require('../backend/reply-stats.cjs');
function fixture(t){const store=new Store(':memory:');t.after(()=>store.close());installDesk(store.db);for(const id of ['a','b','local-operator'])store.addStaff({id,name:id});store.addInbox({id:'i',address:'support@example.com'});const input={inboxId:'i',providerId:'first',direction:'inbound',customerEmail:'customer@example.com',fromAddress:'customer@example.com',sentAt:'2026-11-24T01:00:00Z',subject:'Help'};const m=store.upsertMessage(input);store.db.prepare('UPDATE customer_work SET assignee_id=? WHERE customer_id=?').run('a',m.customerId);const owner=()=>store.db.prepare('SELECT assignee_id FROM customer_work WHERE customer_id=?').get(m.customerId).assignee_id;const send=make=>sendReply(store,{testRecipients:['customer@example.com']},{inboxId:'i',address:'support@example.com',actor:'a'},{requestId:randomUUID(),messageId:m.id,text:'Reply',assignment:require('../backend/assignment-state.cjs').assignmentSnapshot(store.db,m.customerId)},make||(()=>({sendMail:async()=>({accepted:['customer@example.com']}),close(){}})));return{store,input,m,owner,send};}
test('full mailbox access does not grant rebuild permission',async t=>{
 const {store}=fixture(t);
 let calls=0;
 const args={store,currentActor:'a',url:new URL('http://localhost/api/desk/order-refresh'),method:'POST',input:{fullIndex:true},remoteOrders:{refresh(){},rebuildLookup(){calls++;}}};
 const {deskRoute}=require('../backend/desk.cjs');
 await assert.rejects(deskRoute({...args,currentRole:'staff',scope:null}),/LOCAL_ADMIN_REQUIRED/);
 assert.equal(calls,0);
 await deskRoute({...args,currentRole:'admin'});
 assert.equal(calls,1);
});
for(const release of [true,false])test('scoped reply keeps another author draft, release='+release,async t=>{
 const {store,m}=fixture(t),id=m.customerId;
 const perms=require('../backend/mailbox-permissions.cjs');
 perms.save(store,{staffId:'b',mode:'selected',inboxIds:['i']});
 const scope=perms.createScope(store,'b',['i']);
 scope.saveDraft(id,'Reply');
 store.db.prepare("UPDATE customer_work SET draft='other draft',assignee_id=? WHERE customer_id=?").run(release?'a':null,id);
 if(release){
  store.saveWork(id,{draft:'other draft',assigneeId:'b'},store.db.prepare('SELECT revision FROM customer_work WHERE customer_id=?').get(id).revision,'a');
 }
 const pilot={actor:'b',inboxId:'i',address:'support@example.com',draftScope:scope};
 const input={requestId:randomUUID(),messageId:m.id,text:'Reply'};
 const send=()=>sendReply(store,{testRecipients:['customer@example.com']},pilot,input,()=>({close(){},sendMail:async()=>({accepted:['customer@example.com']})}));
 assert.equal((await send()).status,'accepted');
 assert.equal(scope.work(id,{}).draft,'');
 const draft=release?require('../backend/assignment-state.cjs').readAssignmentDraft(store.db,id,'a'):store.db.prepare('SELECT draft FROM customer_work WHERE customer_id=?').get(id).draft;
 assert.equal(draft,'other draft');
 scope.saveDraft(id,'new draft');
 await send();
 assert.equal(scope.work(id,{}).draft,'new draft');
});
