const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');const {Store}=require('../backend/database.cjs'),{installDesk,listConversations,deskRoute}=require('../backend/desk.cjs');
const {createListSnapshotReader,createConversationReader}=require('../backend/conversation-reader.cjs');
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'list-reader-')),file=path.join(dir,'db.sqlite'),s=new Store(file);installDesk(s.db);s.addStaff({id:'a',name:'A'});s.addStaff({id:'b',name:'B'});for(const id of ['i','j'])s.addInbox({id,address:id+'@example.com'});
 const add=(inboxId,providerId,customerEmail,subject)=>s.upsertMessage({inboxId,providerId,customerEmail,fromAddress:customerEmail,direction:'inbound',subject,bodyText:subject,sentAt:'2026-12-01T00:00:00Z'});
 const m=add('i','1','a@example.com','VISIBLE');add('j','2','b@example.com','SECRET');s.db.prepare('UPDATE customer_work SET assignee_id=? WHERE customer_id=?').run('a',m.customerId);
 t.after(()=>{s.close();fs.rmSync(dir,{recursive:true,force:true});});return{s,file,m,add};}
const input=(params={},scope=null,actor='a')=>({params:Object.entries(params),remoteMatches:null,statusMatches:null,currentActor:actor,scope:scope?{cte:scope.cte}:null});
test('cache reuses counts across pages and invalidates for writes from other connections',t=>{const {s,file,m,add}=fixture(t),db=new DatabaseSync(file,{readOnly:true});let counts=0;const prepare=db.prepare.bind(db);db.prepare=sql=>{if(sql.startsWith('SELECT count(*) AS'))counts++;return prepare(sql);};let now=0;const read=createListSnapshotReader(db,{clock:()=>now});try{
 assert.equal(read(input()).counts.pending,2);read(input({page:'1'}));assert.equal(counts,1);
 s.db.prepare('INSERT INTO message_reads VALUES(?,?)').run(m.id,new Date().toISOString());assert.equal(read(input()).counts.pending,1);assert.equal(counts,2);
 s.db.prepare("UPDATE customer_work SET assignee_id='b' WHERE customer_id=?").run(m.customerId);assert.equal(read(input()).counts.unreplied,0);assert.equal(read(input({},null,'b')).counts.unreplied,1);
 add('i','new','new@example.com','NEW');assert.equal(read(input()).counts.all,3);
 const before=counts;now=11000;read(input());assert.equal(counts,before+1);
 }finally{db.close();}});
test('worker preserves scope, filters, ordering and counts without writes',async t=>{const {s,file}=fixture(t),scope=require('../backend/mailbox-permissions.cjs').createScope(s,'a',['i']),reader=createConversationReader(file);try{
 for(const params of [{},{filter:'pending'},{filter:'unreplied'},{filter:'read'},{q:'SECRET'},{sort:'name_desc'}]){const actual=await reader.list(input(params,scope));const expected=listConversations(s,new URLSearchParams(params),null,null,'a',scope);assert.deepEqual(actual,JSON.parse(JSON.stringify(expected)));}
 assert.equal((await reader.list(input())).counts.all,2);assert.equal((await reader.list(input({},scope))).counts.all,1);
 await assert.rejects(reader.list(input({sort:'invalid'})),/INVALID_SORT/);assert.equal((await reader.list(input())).total,2);
 }finally{await reader.close();}await assert.rejects(reader.list(input()),/CLOSED/);});
test('HTTP list route delegates to reader and keeps order error metadata',async t=>{const {s}=fixture(t);let called=0;const r=await deskRoute({url:new URL('http://localhost/api/desk/conversations?page=2'),method:'GET',store:s,currentActor:'a',listReader:{async list(i){called++;assert.equal(i.currentActor,'a');assert.deepEqual(i.params,[['page','2']]);return{rows:[],total:123};}}});assert.equal(called,1);assert.equal(r.total,123);});
test('reader bounds backlog, times out, restarts and rejects work on close',async()=>{const {EventEmitter}=require('node:events');let spawned=0;class Hung extends EventEmitter{constructor(){super();spawned++;}ref(){}unref(){}postMessage(){}terminate(){return Promise.resolve();}}
 const reader=createConversationReader('unused',{WorkerImpl:Hung,maxPending:1,timeoutMs:30});const pending=reader.list(input());await assert.rejects(reader.list(input()),/BUSY/);await assert.rejects(pending,/TIMEOUT/);const next=reader.list(input());const rejection=assert.rejects(next,/CLOSED/);await reader.close();await rejection;assert.equal(spawned,2);
});
test('expensive SQLite work leaves the main event loop responsive',async t=>{const {file}=fixture(t),reader=createConversationReader(file);try{
 await reader.list(input());let pulses=0;const timer=setInterval(()=>pulses++,10);
 try{const scope={cte:'WITH RECURSIVE delay(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM delay WHERE x<2000000), messages AS (SELECT * FROM main.messages WHERE (SELECT max(x) FROM delay)=2000000) '};
 const result=await reader.list(input({},scope));assert.equal(result.counts.all,2);assert(pulses>=10,'HTTP thread timers must keep running during the expensive query');
 }finally{clearInterval(timer);}
 }finally{await reader.close();}});
