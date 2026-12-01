const {test}=require('node:test'),assert=require('node:assert/strict');
const {Store}=require('../backend/database.cjs'),{createReadSync}=require('../backend/imap-read-sync.cjs');
test('same read target preserves pending, retry backoff and done state; opposite target still queues',async()=>{
 const store=new Store(':memory:');store.addInbox({id:'i',address:'support@example.com'});const m=store.upsertMessage({inboxId:'i',providerId:JSON.stringify(['imap','INBOX','7','12']),direction:'inbound',customerEmail:'a@example.com',fromAddress:'a@example.com',sentAt:new Date()});let now=1000,fail=true,calls=0;
 const worker=createReadSync(store,{source:()=>({id:'i',address:'support@example.com'}),config:()=>({})},{clock:()=>now,send:async()=>{calls++;if(fail)throw Error('IMAP_READ_SYNC_FAILED');return[{uid:'12',status:'done'}];}}),row=()=>({...store.db.prepare('SELECT * FROM imap_read_jobs').get()});
 try{assert.equal(worker.enqueue([m.id]),1);let saved=row();assert.equal(worker.enqueue([m.id,m.id]),0);assert.deepEqual(row(),saved);
 await worker.run();saved=row();assert.equal(saved.status,'retry');now++;assert.equal(worker.enqueue([m.id]),0);assert.deepEqual(row(),saved);await worker.run();assert.equal(calls,1);
 now=saved.next_at;fail=false;await worker.run();saved=row();assert.equal(saved.status,'done');assert.equal(worker.enqueue([m.id]),0);assert.deepEqual(row(),saved);await worker.run();assert.equal(calls,2);
 assert.equal(worker.enqueue([m.id],false),1);assert.equal(row().desired_read,0);assert.equal(row().version,saved.version+1);
 store.db.exec("UPDATE imap_read_jobs SET status='failed'");assert.equal(worker.enqueue([m.id],false),1);assert.equal(row().status,'pending');
 }finally{await worker.close();store.close();}
});
test('opening an already read conversation sends no read request; mixed mail submits only unread inbound',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync(require.resolve('../backend/public/desk/app.js'),'utf8');let messages=[{id:'read',direction:'inbound',read:true}],calls=[];
 const ctx=vm.createContext({state:{meta:{demo:false},loadSeq:0,draftVersion:0,list:{rows:[]}},assignmentWatch:{watch(){}},document:{getElementById(){return null;}},stopAddressWatch(){},stopTrackingObservers(){},customerController:null,AbortController,saveDraftBeforeSwitch:async()=>{},retryReplies:new Map(),markingDone:new Map(),customerDraftSaves:new Map(),drafts:new Map(),failedDraftSaves:new Set(),prioritizeOrders:()=>null,renderWorkspace(){},renderDetails(){},setMobile(){},leavePendingRead(){},holdOpeningPending(){},finishOpenedRead(){},lastInbound:()=>null,$:()=>({}),$$:()=>[],api:async(route,payload)=>{if(route==='read'){calls.push(payload);return{saved:true};}return{customer:{id:'a'},work:{draft:''},messages};}});
 const start=source.indexOf('async function selectCustomer(');vm.runInContext(source.slice(start,source.indexOf('\n',start)),ctx);await ctx.selectCustomer('a');assert.equal(calls.length,0);
 messages=[...messages,{id:'unread',direction:'inbound',read:false},{id:'out',direction:'outbound',read:false}];await ctx.selectCustomer('a');assert.deepEqual(Array.from(calls[0].messageIds),['unread']);await ctx.selectCustomer('a');assert.equal(calls.length,1);
});
