'use strict';
const {randomUUID}=require('node:crypto');
const {outgoingFiles}=require('./files.cjs');
const {taxonomy}=require('./ai.cjs');
const assignmentState=require('./assignment-state.cjs');
function installDesk(db){
 db.exec(`CREATE INDEX IF NOT EXISTS idx_work_draft_history ON audit_events(entity_id,id DESC)
          WHERE action='customer_work.update'`);
 assignmentState.install(db);require('./compose-mail.cjs').installCompose(db);require('./reply-suggestions.cjs').installReplies(db);require('./order-association.cjs').installAssociation(db);db.exec(`
CREATE TABLE IF NOT EXISTS desk_customers(customer_id TEXT PRIMARY KEY REFERENCES customers(id),country TEXT NOT NULL DEFAULT '',vip INTEGER NOT NULL DEFAULT 0,phone TEXT NOT NULL DEFAULT '',address TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS desk_orders(order_id TEXT PRIMARY KEY REFERENCES orders(id),product TEXT NOT NULL DEFAULT '',variant TEXT NOT NULL DEFAULT '',quantity INTEGER NOT NULL DEFAULT 1,subtotal TEXT,shipping TEXT,recipient TEXT NOT NULL DEFAULT '',phone TEXT NOT NULL DEFAULT '',address TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS desk_tracking(order_id TEXT NOT NULL REFERENCES orders(id),at TEXT NOT NULL,status TEXT NOT NULL,location TEXT NOT NULL DEFAULT '',PRIMARY KEY(order_id,at,status));
CREATE TABLE IF NOT EXISTS desk_translations(message_id TEXT PRIMARY KEY REFERENCES messages(id),text TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_assignment_messages_cover ON messages(customer_id,direction,sent_at,id,inbox_id,category,subcategory);
CREATE INDEX IF NOT EXISTS idx_assignment_outgoing_cover ON outgoing(customer_id,status,parent_id,created_at,id);
CREATE INDEX IF NOT EXISTS idx_assignment_work_owner ON customer_work(assignee_id,customer_id);
CREATE INDEX IF NOT EXISTS idx_messages_stats ON messages(direction,sent_at);
CREATE INDEX IF NOT EXISTS idx_outgoing_stats ON outgoing(status,created_at);
CREATE INDEX IF NOT EXISTS idx_desk_outgoing_customer ON outgoing(customer_id);
CREATE INDEX IF NOT EXISTS idx_desk_messages_date ON messages(sent_at);
CREATE INDEX IF NOT EXISTS idx_sync_runs_source_started ON sync_runs(provider,source_id,started_at DESC);
CREATE INDEX IF NOT EXISTS idx_list_messages_customer_direction_sent ON messages(customer_id,direction,sent_at,id);
CREATE INDEX IF NOT EXISTS idx_list_messages_customer_inbox_direction_sent ON messages(customer_id,inbox_id,direction,sent_at,id);
CREATE INDEX IF NOT EXISTS idx_list_outgoing_parent_status ON outgoing(parent_id,status);
CREATE INDEX IF NOT EXISTS idx_list_outgoing_customer_created ON outgoing(customer_id,created_at);
`);}
function listConversations(store,params,remoteMatches=null,statusMatches=null,currentActor=null,scope=null){
 const db=store.db,where=[],args=[];const query=sql=>db.prepare((scope?.cte||'')+sql);if(scope)where.push('(EXISTS(SELECT 1 FROM messages m WHERE m.customer_id=c.id) OR EXISTS(SELECT 1 FROM outgoing o WHERE o.customer_id=c.id))');const q=String(params.get('q')||'').trim().slice(0,200);const filter=params.get('filter')||'all';
 if(!['all','unreplied','pending','done','unread','read'].includes(filter))throw Error('INVALID_FILTER');
 if(q){const needle='%'+q.replace(/[\\%_]/g,'\\$&')+'%';where.push(`(c.email LIKE ? ESCAPE '\\' OR c.display_name LIKE ? ESCAPE '\\' OR EXISTS(SELECT 1 FROM messages m WHERE m.customer_id=c.id AND (m.subject LIKE ? ESCAPE '\\' OR m.body_text LIKE ? ESCAPE '\\')) OR EXISTS(SELECT 1 FROM outgoing o WHERE o.customer_id=c.id AND (o.subject LIKE ? ESCAPE '\\' OR o.body LIKE ? ESCAPE '\\')) ${remoteMatches===null?`OR EXISTS(SELECT 1 FROM orders o LEFT JOIN shipments s ON s.order_id=o.id WHERE (o.customer_id=c.id OR o.id IN(SELECT order_id FROM order_links WHERE customer_id=c.id)) AND (o.order_number LIKE ? ESCAPE '\\' OR s.tracking_number LIKE ? ESCAPE '\\'))`:'OR c.id IN(SELECT value FROM json_each(?))'})`);args.push(...Array(remoteMatches===null?8:6).fill(needle));if(remoteMatches!==null)args.push(JSON.stringify(remoteMatches));}
 const unanswered=`EXISTS(SELECT 1 FROM messages m WHERE m.customer_id=c.id AND m.direction='inbound' AND NOT EXISTS(SELECT 1 FROM outgoing o WHERE o.parent_id=m.id AND o.status IN('accepted','demo')) AND NOT EXISTS(SELECT 1 FROM messages r WHERE r.customer_id=c.id AND r.direction='outbound' AND r.sent_at>=m.sent_at))`;
 const mine='w.assignee_id=? AND '+unanswered;const unreadPending="EXISTS(SELECT 1 FROM messages m WHERE m.customer_id=c.id AND m.direction='inbound' AND NOT EXISTS(SELECT 1 FROM message_reads r WHERE r.message_id=m.id))";
 if(filter==='done'){where.push('w.status=?');args.push(filter);}
 if(filter==='unread')where.push("EXISTS(SELECT 1 FROM messages m WHERE m.customer_id=c.id AND m.direction='inbound' AND NOT EXISTS(SELECT 1 FROM message_reads r WHERE r.message_id=m.id))");
 if(filter==='read')where.push("NOT EXISTS(SELECT 1 FROM messages m WHERE m.customer_id=c.id AND m.direction='inbound' AND NOT EXISTS(SELECT 1 FROM message_reads r WHERE r.message_id=m.id))");
 for(const [key,sql] of [['label','EXISTS(SELECT 1 FROM customer_labels l WHERE l.customer_id=c.id AND l.label_id=?)'],['agent','w.assignee_id=?']]){if(params.get(key)){if(key==='agent'&&params.get(key)==='__unassigned__'){where.push('w.assignee_id IS NULL');}else{where.push(sql);args.push(params.get(key));}}}
 if(params.get('inbox')){where.push('(EXISTS(SELECT 1 FROM messages m WHERE m.customer_id=c.id AND m.inbox_id=?) OR EXISTS(SELECT 1 FROM outgoing o JOIN outgoing_routes r ON r.outgoing_id=o.id WHERE o.customer_id=c.id AND r.inbox_id=?))');args.push(params.get('inbox'),params.get('inbox'));}
 if(params.get('category')){where.push('EXISTS(SELECT 1 FROM messages m WHERE m.customer_id=c.id AND m.category=?)');args.push(params.get('category'));}
 const orderStatus=params.get('orderStatus');if(orderStatus){const conditions={shipped:"o.fulfillment_status IN ('shipped','partially_shipped','fulfilled','partially_fulfilled')",waiting:"o.financial_status='paid' AND o.fulfillment_status IN ('waiting','initialled','unfulfilled')",unpaid:"o.financial_status IN ('waiting','pending','unpaid')"};if(!Object.hasOwn(conditions,orderStatus))throw Error('INVALID_ORDER_STATUS');if(statusMatches!==null){where.push('c.id IN(SELECT value FROM json_each(?))');args.push(JSON.stringify(statusMatches));}else where.push(`EXISTS(SELECT 1 FROM orders o WHERE (o.customer_id=c.id OR o.id IN(SELECT order_id FROM order_links WHERE customer_id=c.id)) AND ${conditions[orderStatus]})`);}
 const base='FROM customers c JOIN customer_work w ON w.customer_id=c.id';
 // Match the text once. Counts and pagination can then use customer primary keys.
 if(q){
  const matched=query('SELECT c.id '+base+' WHERE '+where.join(' AND ')).all(...args);
  where.splice(0,where.length,'c.id IN (SELECT value FROM json_each(?))');
  args.splice(0,args.length,JSON.stringify(matched.map(row=>row.id)));
 }
 const metadataCte=(scope?.cte||'').replace('SELECT * FROM main.messages','SELECT id,customer_id,inbox_id,direction,sent_at,category,subcategory FROM main.messages INDEXED BY idx_assignment_messages_cover').replace('SELECT o.* FROM main.outgoing o','SELECT o.id,o.customer_id,o.parent_id,o.status,o.created_at FROM main.outgoing o INDEXED BY idx_assignment_outgoing_cover');
 const metadataQuery=sql=>db.prepare(metadataCte+sql);
 const countSql='SELECT count(*) AS "all",COALESCE(sum(CASE WHEN '+mine+' THEN 1 ELSE 0 END),0) AS unreplied,COALESCE(sum(CASE WHEN '+unreadPending+' THEN 1 ELSE 0 END),0) AS pending '+base+(where.length?' WHERE '+where.join(' AND '):'');
 const counts={...(store.readListCounts?store.readListCounts(metadataCte+countSql,[currentActor,...args]):metadataQuery(countSql).get(currentActor,...args))};
 if(filter==='unreplied'){where.push(mine);args.push(currentActor);}if(filter==='pending')where.push(unreadPending);
 const clause=where.length?' WHERE '+where.join(' AND '):'';
 const sorting={time_desc:'last_at DESC,c.email',time_asc:'last_at ASC NULLS LAST,c.email',name_asc:"COALESCE(NULLIF(c.display_name,''),c.email) COLLATE NOCASE ASC,c.email",name_desc:"COALESCE(NULLIF(c.display_name,''),c.email) COLLATE NOCASE DESC,c.email"};const sort=params.get('sort')||'time_asc';if(!Object.hasOwn(sorting,sort))throw Error('INVALID_SORT');
 const requestedLimit=Number(params.get('limit')||40),limit=[20,40,80,100].includes(requestedLimit)?requestedLimit:40;const total=filter==='pending'?counts.pending:filter==='unreplied'?counts.unreplied:counts.all;const requestedPage=Number(params.get('page')||0),page=Math.max(0,Math.min(Math.max(0,Math.ceil(total/limit)-1),Number.isSafeInteger(requestedPage)?requestedPage:0));
 const pageIds=metadataQuery(`SELECT c.id,COALESCE((SELECT max(sent_at) FROM messages WHERE customer_id=c.id AND direction='inbound'),(SELECT max(created_at) FROM outgoing WHERE customer_id=c.id)) last_at ${base} ${clause} ORDER BY ${sorting[sort]} LIMIT ? OFFSET ?`).all(...args,limit,page*limit).map(r=>r.id);
 const detailQuery=sql=>db.prepare((scope?.cte||'').replaceAll(' AS (',' AS NOT MATERIALIZED (')+sql);
 const rows=detailQuery(`SELECT c.*,w.status,w.assignee_id,w.revision,p.country,p.vip,
 COALESCE((SELECT subject FROM messages WHERE customer_id=c.id ORDER BY sent_at DESC LIMIT 1),(SELECT subject FROM outgoing WHERE customer_id=c.id ORDER BY created_at DESC LIMIT 1)) subject,
 COALESCE((SELECT substr(body_text,1,240) FROM messages WHERE customer_id=c.id ORDER BY sent_at DESC LIMIT 1),(SELECT substr(body,1,240) FROM outgoing WHERE customer_id=c.id ORDER BY created_at DESC LIMIT 1)) preview,
 COALESCE((SELECT max(sent_at) FROM messages WHERE customer_id=c.id AND direction='inbound'),(SELECT max(created_at) FROM outgoing WHERE customer_id=c.id)) last_at,
 (SELECT count(*) FROM messages m WHERE m.customer_id=c.id AND direction='inbound' AND NOT EXISTS(SELECT 1 FROM message_reads r WHERE r.message_id=m.id)) unread,
 (SELECT subcategory FROM messages WHERE customer_id=c.id AND direction='inbound' ORDER BY sent_at DESC LIMIT 1) subcategory,
 CASE WHEN ${unanswered} THEN 1 ELSE 0 END unreplied
 ${base} LEFT JOIN desk_customers p ON p.customer_id=c.id WHERE c.id IN(SELECT value FROM json_each(?)) ORDER BY ${sorting[sort]}`).all(JSON.stringify(pageIds));
 for(const r of rows)r.labels=query('SELECT l.* FROM labels l JOIN customer_labels cl ON cl.label_id=l.id WHERE cl.customer_id=?').all(r.id);
 return{rows,page,limit,total,counts};
}
function deskDetail(store,id){const d=store.detail(id);if(!d)throw Error('CUSTOMER_NOT_FOUND');const db=store.db;d.assignment=assignmentState.assignmentSnapshot(db,id);const chosen=db.prepare("SELECT order_id FROM message_order_matches WHERE message_id=(SELECT id FROM messages WHERE customer_id=? AND direction='inbound' ORDER BY sent_at DESC,id DESC LIMIT 1)").all(id);d.preferredOrderId=chosen.length===1?chosen[0].order_id:null;d.orderCandidates=db.prepare("SELECT message_id,summary FROM order_match_candidates WHERE message_id=(SELECT id FROM messages WHERE customer_id=? AND direction='inbound' ORDER BY sent_at DESC,id DESC LIMIT 1)").all(id).map(r=>({...JSON.parse(r.summary),messageId:r.message_id})).filter(c=>c.reason!=='订单邮箱或已有手动关联');d.profile=db.prepare('SELECT * FROM desk_customers WHERE customer_id=?').get(id)||{};
 d.messages.forEach(m=>{m.attachments=db.prepare('SELECT id,filename,content_type,size_bytes FROM attachments WHERE message_id=?').all(m.id);m.read=!!db.prepare('SELECT 1 FROM message_reads WHERE message_id=?').get(m.id);});
 d.outgoing=db.prepare("SELECT o.*,s.display_name actor_name,(SELECT from_address FROM outgoing_routes WHERE outgoing_id=o.id) from_address FROM outgoing o JOIN staff s ON s.id=o.actor_id WHERE customer_id=? ORDER BY created_at").all(id);
 d.outgoing.forEach(o=>{o.failure=require('./send-failure.cjs').read(db,o.id);o.attachments=db.prepare('SELECT file_index,filename,length(content) size_bytes FROM outgoing_files WHERE outgoing_id=? ORDER BY file_index').all(o.id).map(f=>({...f,id:o.id+'/'+f.file_index,outgoing:true}));});
 d.orders.forEach(o=>{o.local=db.prepare('SELECT * FROM desk_orders WHERE order_id=?').get(o.id)||{};o.shipments=db.prepare('SELECT * FROM shipments WHERE order_id=?').all(o.id);o.tracking=db.prepare('SELECT * FROM desk_tracking WHERE order_id=? ORDER BY at DESC').all(o.id);});return d;}
function shortText(v,max=200){if(typeof v!=='string'||v.length>max)throw Error('INVALID_FIELD');return v.trim();}
function suggestion(d){const m=[...d.messages].reverse().find(m=>m.direction==='inbound');if(!m)throw Error('MESSAGE_REQUIRED');
 const o=d.orders.find(o=>o.id===d.preferredOrderId)||(d.orders.length===1&&!d.orderCandidates?.length?d.orders[0]:null),evidence=require('./ai.cjs').shippingEvidence(o?[o]:[]),local=require('./classify.cjs').classifyRules(m,o?[o]:[]);
 const classified=taxonomy[m.category]?.includes(m.subcategory)&&m.category!=='未能正确分类'?m:local;
 const issue=classified?(classified.category==='物流异常'?'物流异常 · '+classified.subcategory:classified.category):'未能正确分类';
 const advice={'售前咨询':'核对商品资料、尺码表与配送政策后回复。','修改订单信息':'先核对修改内容及订单是否已发货，再确认能否修改或取消。','催发货':'核实实际发货时间与仓库进度，不承诺未经确认的发货日期。','物流异常':'核对真实物流轨迹和客户反馈；缺少轨迹时先核实承运商。','收到货不满意':'了解商品问题，必要时请客户提供照片，再按店铺售后政策处理。','各种通知以及垃圾邮件':'核对通知来源及是否需要处理，通常无需回复客户。'};
 const text='';
 return{mode:'rules',issue,logistics:evidence?'已核实物流状态：'+evidence:'暂无可核实的承运商状态，需核实',recommendation:advice[classified?.category]||'当前诉求尚未明确，等待 AI 分类或由客服核实。',text};}
async function aiText(config,instructions,input,fetchImpl=fetch){return require('./ai-client.cjs').generate(config,instructions,input,{fetchImpl});}
async function deskRoute({url,method,input,store,vault,pilot,demo,accountManager,remoteOrders=null,addressQueue=null,fetchImpl=fetch,currentActor=null,currentRole='admin',scope=null,listReader=null}){const db=store.db,path=url.pathname;
 function assistant(d){if(scope)return{...suggestion(d),replyStatus:!demo&&!!vault.get('ai').apiKey&&vault.get('ai').reply!==false?'manual':'disabled'};const m=[...d.messages].reverse().find(m=>m.direction==='inbound');return {...suggestion(d),...require('./reply-suggestions.cjs').cachedReply(db,m,d.orders,{enabled:!demo&&!!vault.get('ai').apiKey&&vault.get('ai').reply!==false})};}
 function visibleDetail(d){if(scope)d=scope.detail(d);if(assignmentState.usesAssignmentDraft(db,d.customer.id))d.work={...d.work,draft:assignmentState.readAssignmentDraft(db,d.customer.id,currentActor||pilot.actor)};return d;}
 async function detail(id){const d=deskDetail(store,id);if(remoteOrders){try{d.orders=await remoteOrders.forCustomer(id);}catch(err){if(err.message!=='ORDER_DATABASE_UNAVAILABLE')throw err;d.orders=[];d.ordersError=err.message;}}d.orders.forEach(o=>require('./tracking-capture.cjs').attach(db,o));return visibleDetail(d);}
 if(path==='/api/desk/order-refresh'&&['GET','POST'].includes(method)){
  if(demo)throw Error('DEMO_EXTERNAL_DISABLED');if(!remoteOrders?.refresh)throw Error('ORDER_REFRESH_UNAVAILABLE');
  if(method==='POST'&&input.fullIndex===true){if(currentRole!=='admin'||scope)throw Error('LOCAL_ADMIN_REQUIRED');if(!remoteOrders.rebuildLookup)throw Error('ORDER_REFRESH_UNAVAILABLE');await remoteOrders.rebuildLookup();remoteOrders.invalidate?.();store.audit(currentActor||pilot.actor,'order.lookup_rebuild','orders',{});return{refreshed:true};}
  const id=method==='POST'?input.customerId:url.searchParams.get('customerId');if(!db.prepare('SELECT id FROM customers WHERE id=?').get(id||''))throw Error('CUSTOMER_NOT_FOUND');
  const {refreshStatus}=require('./order-refresh-schedule.cjs');
  if(method==='POST'){
   if(typeof input.orderId!=='string'||!input.orderId)throw Error('ORDER_REQUIRED');
   const allRows=await remoteOrders.forCustomer(id),rows=scope?scope.filterOrders(allRows):allRows,order=rows.find(o=>o.id===input.orderId||o.aliases?.includes(input.orderId));
   if(!order)throw Error('ORDER_CUSTOMER_MISMATCH');
   await remoteOrders.refresh(order,{force:true});store.audit(pilot.actor,'order.refresh',order.id,{manual:true,customerId:id});
   return{status:'done',refreshed:1,failed:0,orderId:order.id};
  }
  return scope?{status:refreshStatus(db,id).status}:refreshStatus(db,id);
 }
 if(path==='/api/desk/tracking-capture'&&method==='POST'){if(demo)throw Error('DEMO_EXTERNAL_DISABLED');const d=await detail(input.customerId);if(d.ordersError)throw Error(d.ordersError);const order=d.orders.find(o=>o.id===input.orderId);if(!order)throw Error('ORDER_CUSTOMER_MISMATCH');const tracking=require('./tracking-capture.cjs');const result=await tracking.capture(store,order,input,vault.get('ai'),fetchImpl);return{...result,classificationUpdates:tracking.updateClassifications(store,input.customerId,d.orders)};}
 if(path==='/api/desk/assignment'&&method==='GET'){const id=url.searchParams.get('customerId');if(!/^[a-f0-9]{64}$/.test(id||''))throw Error('CUSTOMER_NOT_FOUND');scope?.customer(id);return{assignment:assignmentState.assignmentSnapshot(db,id),revision:db.prepare('SELECT revision FROM customer_work WHERE customer_id=?').get(id).revision};}
 if(path==='/api/desk/reply-stats'&&method==='GET')return require('./reply-stats.cjs').replyStats(db,url.searchParams,{actorId:currentActor||pilot?.actor,admin:currentRole!=='staff',inboxIds:scope?.ids??null});
 if(path==='/api/desk/template-order'&&['GET','POST'].includes(method))return{templateOrder:require('./template-order.cjs').templateOrder(db,currentActor||pilot?.actor,method==='POST'?(input?.ids??null):undefined)};
 if(path==='/api/desk/meta'&&method==='GET'){let ordersError;return{templateOrder:require('./template-order.cjs').templateOrder(db,currentActor||pilot?.actor),signatures:require('./signatures.cjs').readSignatures(db),ordersError,orderSource:remoteOrders?'postgresql':'local',demo,taxonomy,accounts:scope?scope.accounts(accountManager.list()):accountManager.list(),staff:db.prepare('SELECT id,display_name FROM staff WHERE active=1').all(),labels:db.prepare('SELECT * FROM labels ORDER BY name').all(),templates:db.prepare('SELECT * FROM templates ORDER BY updated_at DESC').all(),aiConfigured:!!vault.get('ai').apiKey&&vault.get('ai').reply!==false};}
 if(path==='/api/desk/conversations'&&method==='GET'){let matches=remoteOrders?[]:null,ordersError;if(remoteOrders&&url.searchParams.get('q')&&!url.searchParams.get('q').includes('@')&&url.searchParams.get('scope')!=='mail')try{matches=await remoteOrders.matchingCustomers(url.searchParams.get('q'),scope?[...scope.shops]:null);}catch(err){ordersError=err.message;}const statusMatches=remoteOrders&&url.searchParams.get('orderStatus')?await remoteOrders.customersByOrderStatus(url.searchParams.get('orderStatus'),scope?[...scope.shops]:null):null;return{...(listReader?await listReader.list({params:[...url.searchParams],remoteMatches:matches,statusMatches,currentActor:currentActor||pilot?.actor||null,scope:scope?{cte:scope.cte}:null}):listConversations(store,url.searchParams,matches,statusMatches,currentActor||pilot?.actor||null,scope)),ordersError};}
 const match=/^\/api\/desk\/customers\/([a-f0-9]{64})$/.exec(path);if(match&&method==='GET'){
  if(url.searchParams.get('view')==='opening'){
   const id=match[1],visible=scope?.cte||'';
   const message=db.prepare(visible+'SELECT direction,subject,body_text,from_address,sent_at FROM messages WHERE customer_id=? ORDER BY sent_at DESC,id DESC LIMIT 1').get(id);
   if(!message)return {};
   const work=db.prepare('SELECT * FROM customer_work WHERE customer_id=?').get(id);
   const canReply=message.direction==='inbound'||!!db.prepare(visible+"SELECT 1 FROM messages WHERE customer_id=? AND direction='inbound' LIMIT 1").get(id);
   const visibleWork=scope?scope.work(id,work):work;
   const draft=assignmentState.usesAssignmentDraft(db,id)?assignmentState.readAssignmentDraft(db,id,currentActor||pilot.actor):visibleWork.draft;
   return {message,canReply,work:{revision:visibleWork.revision,draft}};
  }
  if(url.searchParams.get('view')==='body'){
   const sql=(scope?.cte||'')+'SELECT subject,body_text FROM messages WHERE customer_id=? ORDER BY sent_at DESC,id DESC LIMIT 1';
   return db.prepare(sql).get(match[1])||{};
  }
  if(remoteOrders&&url.searchParams.get('orders')==='defer'){const d=deskDetail(store,match[1]);d.orders=[];d.ordersLoading=true;return visibleDetail(d);}if(remoteOrders&&url.searchParams.get('orders')==='only'){const d=await detail(match[1]);return{orders:d.orders,preferredOrderId:d.preferredOrderId,orderCandidates:d.orderCandidates,ordersError:d.ordersError,assistant:!d.ordersError&&d.messages.some(m=>m.direction==='inbound')?assistant(d):null};}return detail(match[1]);}
 if(method!=='POST')throw Error('METHOD_NOT_ALLOWED');
 if(path==='/api/desk/profile'){deskDetail(store,input.customerId);const country=shortText(input.country,80),phone=shortText(input.phone,80),address=shortText(input.address,2000);if(typeof input.vip!=='boolean')throw Error('INVALID_FIELD');store.transaction(()=>{db.prepare('INSERT INTO desk_customers VALUES(?,?,?,?,?) ON CONFLICT(customer_id) DO UPDATE SET country=excluded.country,vip=excluded.vip,phone=excluded.phone,address=excluded.address').run(input.customerId,country,+input.vip,phone,address);store.audit(pilot.actor,'customer.local_profile',input.customerId,{localOnly:true});});return{saved:true,localOnly:true};}
 if(path==='/api/desk/order'&&['read-address','update-address','address-status'].includes(input?.action)){
  if(demo)throw Error('DEMO_EXTERNAL_DISABLED');if(!addressQueue)throw Error('ADDRESS_QUEUE_CONFIG_REQUIRED');
  const rows=await remoteOrders.forCustomer(input.customerId),allowed=scope?scope.filterOrders(rows):rows;
  const target=allowed.find(o=>o.id===input.orderId);if(!target)throw Error('MAILBOX_FORBIDDEN');
  const actor=currentActor||pilot.actor;
  if(input.action==='read-address')return {...await addressQueue.read(target),actor};
  if(input.action==='address-status')return addressQueue.status(target,input.requestId);
  return addressQueue.submit(target,input,actor);
 }
 if(path==='/api/desk/order'){if(!demo&&['recipient','phone','address'].some(k=>Object.hasOwn(input,k)))throw Error('ADDRESS_QUEUE_REQUIRED');if(scope&&remoteOrders){const target=await remoteOrders.get(input.orderId);if(!scope.filterOrders([target]).length)throw Error('MAILBOX_FORBIDDEN');}if(remoteOrders)return remoteOrders.saveNotes(input,pilot.actor);if(!db.prepare('SELECT id FROM orders WHERE id=?').get(input.orderId))throw Error('ORDER_NOT_FOUND');const current=db.prepare('SELECT * FROM desk_orders WHERE order_id=?').get(input.orderId)||{};const values={...current};for(const k of ['product','variant','recipient','phone','address'])if(input[k]!==undefined)values[k]=shortText(input[k],k==='address'?2000:300);store.transaction(()=>{db.prepare('INSERT INTO desk_orders(order_id,product,variant,recipient,phone,address) VALUES(?,?,?,?,?,?) ON CONFLICT(order_id) DO UPDATE SET product=excluded.product,variant=excluded.variant,recipient=excluded.recipient,phone=excluded.phone,address=excluded.address').run(input.orderId,...['product','variant','recipient','phone','address'].map(k=>values[k]||''));store.audit(pilot.actor,'order.local_note',input.orderId,{fields:Object.keys(input),localOnly:true});});return{saved:true,localOnly:true};}
 if(path==='/api/desk/assistant'&&scope){const d=await detail(input.customerId);if(!input.useAI)return assistant(d);if(demo)throw Error('DEMO_EXTERNAL_DISABLED');if(vault.get('ai').reply===false)throw Error('AI_REPLY_DISABLED');const text=await aiText(vault.get('ai'),require('./reply-suggestions.cjs').instructions,{customer:d.customer.display_name,messages:d.messages.slice(-5).map(m=>({subject:m.subject,body:m.body_text.slice(0,12000),direction:m.direction})),orders:d.orders},fetchImpl);return{...suggestion(d),mode:'ai',replyStatus:'done',text};}
 if(path==='/api/desk/assistant'){if(input.poll){const m=db.prepare("SELECT id FROM messages WHERE id=? AND customer_id=? AND direction='inbound'").get(input.messageId,input.customerId);if(!m)throw Error('MESSAGE_REQUIRED');const r=db.prepare('SELECT status,text,generated_at FROM reply_suggestions WHERE message_id=?').get(m.id);return{mode:r?.status==='done'?'ai':'pending',replyStatus:r?.status||'pending',text:r?.status==='done'?r.text:'',messageId:m.id,generatedAt:r?.generated_at};}const d=await detail(input.customerId);if(d.ordersError)throw Error(d.ordersError);const m=[...d.messages].reverse().find(m=>m.direction==='inbound');if(!m)throw Error('MESSAGE_REQUIRED');if(input.useAI){if(demo)throw Error('DEMO_EXTERNAL_DISABLED');if(vault.get('ai').reply===false)throw Error('AI_REPLY_DISABLED');if(!vault.get('ai').apiKey)throw Error('AI_CONFIG_REQUIRED');require('./reply-suggestions.cjs').enqueue(db,m.id,{force:true});}return assistant(d);}
 if(path==='/api/desk/translate'){const m=db.prepare('SELECT * FROM messages WHERE id=?').get(input.messageId);if(!m)throw Error('MESSAGE_REQUIRED');const cached=db.prepare('SELECT text FROM desk_translations WHERE message_id=?').get(m.id);if(cached)return{text:cached.text,mode:'sample'};if(demo)throw Error('TRANSLATION_NOT_AVAILABLE');if(vault.get('ai').translation===false)throw Error('AI_TRANSLATION_DISABLED');return{text:await require('./translation.cjs').translate(vault.get('ai'),m.body_text,fetchImpl),mode:'ai'};}
 if(path==='/api/desk/send-demo'){if(!demo)throw Error('DEMO_ONLY');if(!/^[a-f0-9-]{36}$/.test(input.requestId||''))throw Error('INVALID_REQUEST_ID');const previous=db.prepare('SELECT * FROM outgoing WHERE id=?').get(input.requestId);if(previous){if(previous.parent_id!==input.messageId)throw Error('INVALID_REQUEST_ID');return{status:previous.status};}const route=accountManager.reply(input.messageId,input.orderId,input.inboxId,undefined,scope);const m=db.prepare('SELECT * FROM messages WHERE id=?').get(input.messageId);const text=shortText(input.text,50000),files=outgoingFiles(input.attachments);if(!text&&!files.length)throw Error('INVALID_REPLY_TEXT');store.transaction(()=>{db.prepare('INSERT INTO outgoing VALUES(?,?,?,?,?,?,?,?,?)').run(input.requestId,m.customer_id,m.id,m.from_address,'Re: '+m.subject,text,'demo',pilot.actor,new Date().toISOString());db.prepare('INSERT INTO outgoing_routes VALUES(?,?,?,?,?)').run(input.requestId,route.pilot.inboxId,route.pilot.address,route.pilot.replyShopId,route.pilot.replyOrderId);files.forEach((f,i)=>db.prepare('INSERT INTO outgoing_files VALUES(?,?,?,?)').run(input.requestId,i,f.filename,f.content));store.assignFirstReply(m.customer_id,pilot.actor,input.requestId);db.prepare("UPDATE customer_work SET draft='',status='done',revision=revision+1,updated_at=? WHERE customer_id=?").run(new Date().toISOString(),m.customer_id);store.audit(pilot.actor,'mail.demo_saved',input.requestId,{external:false});});return{status:'demo'};}
 throw Error('API_NOT_FOUND');
}
module.exports={installDesk,listConversations,deskDetail,deskRoute,suggestion};
