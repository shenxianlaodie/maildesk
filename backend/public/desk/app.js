'use strict';
// Adapted Feather SVG geometry: see THIRD_PARTY_NOTICES.md and docs/third-party/feather-LICENSE.txt.
const appBase=document.querySelector('meta[name="maildesk-base"]')?.content||'';
const paths={stats:'M4 3v18h17 M8 17v-5 M13 17V7 M18 17V4',signature:'m14 3 7 7-10 9-7 1 1-7z M14 3l-3 10-7 7 M11 13h5 M3 23h18',message:'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z',mail:'M3 5h18v14H3z M3 5l9 8 9-8',box:'m3 7 9-4 9 4v11l-9 4-9-4z M3 7l9 5 9-5 M12 12v10',truck:'M1 5h13v12H1z M14 9h4l4 4v4h-8 M5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M18 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4',settings:'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8 M5 5l2-2 3 2h4l3-2 2 2-1 4 3 2v3l-3 2 1 3-2 2-3-2h-4l-3 2-2-2 1-3-3-2v-3l3-2z',search:'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',filter:'M3 4h18l-7 8v7l-4 2v-9z',copy:'M9 9h12v12H9z M15 9V3H3v12h6',chevron:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',close:'m6 6 12 12 M18 6 6 18',plus:'M12 5v14 M5 12h14',check:'m4 12 5 5L20 6',checks:'m2 12 5 5L18 6 M13 17l9-11',send:'m22 2-7 20-4-9-9-4z M22 2 11 13',paperclip:'m21 11-9 9a6 6 0 0 1-8-8L15 1a4 4 0 0 1 6 6L10 18a2 2 0 0 1-3-3l9-9',image:'M3 3h18v18H3z M3 16l5-5 5 5 3-3 5 5 M9 7h.01',smile:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 14s1 3 4 3 4-3 4-3 M8 9h.01 M16 9h.01',translate:'M3 4h12 M9 2v2 M5 4s0 7 8 10 M13 4s0 7-10 12 M13 21l5-12 5 12 M15 17h6',spark:'m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',tag:'m3 3 8 0 10 10-8 8L3 11z M7 7h.01',book:'M4 3h6a3 3 0 0 1 3 3v15a4 4 0 0 0-4-2H4z M13 6a3 3 0 0 1 3-3h5v16h-4a4 4 0 0 0-4 2',user:'M19 21v-2a7 7 0 0 0-14 0v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',edit:'m16 3 5 5-12 12-6 1 1-6z M13 6l5 5',refresh:'M21 4v6h-6 M3 20v-6h6 M5 7a8 8 0 0 1 13-2l3 5 M3 14l3 5a8 8 0 0 0 13-2',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c-5 5-5 13 0 18 5-5 5-13 0-18',external:'M14 3h7v7 M21 3 10 14 M10 3H3v18h18v-7',save:'M3 3h15l3 3v15H3z M7 3v6h10V3 M7 21v-8h10v8'};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]||paths.message}"/></svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);const $$=s=>[...document.querySelectorAll(s)];
const state={token:'',meta:null,list:null,id:null,detail:null,orderId:'',filter:'all',q:'',page:0,pageSize:40,filters:{label:'',agent:'',inbox:'',category:''},mobile:'list',showFilters:false,detailTab:'order',assistant:null,assistantOpen:false,translations:new Map(),files:[],draft:'',draftVersion:0,saving:false,dirty:false,saveQueue:Promise.resolve(),loadSeq:0,listSeq:0,sending:false,requestId:null,more:false};
let searchTimer,saveTimer,toastTimer,customerController;const drafts=new Map();
const assignmentWatch=window.MaildeskAssignmentWatch.createWatcher({
 read:id=>api('desk/assignment?customerId='+encodeURIComponent(id)),isVisible:()=>!document.hidden,
 onChange:id=>showAssignmentChanged(id)
});
function assignmentBlocked(){return assignmentWatch.blocked(state.id);}
async function refreshAssignmentView(id){
 const d=state.detail;if(!d||state.id!==id)return;
 await customerDraftSaves.get(id)?.catch(()=>{});
 const result=await api('desk/customers/'+encodeURIComponent(id)+'?orders=defer');
 if(state.id!==id||state.detail!==d)return;
 // Keep the loaded order panel and its in-flight loader; refresh the conversation itself.
 const orders={orders:d.orders,ordersLoading:d.ordersLoading,ordersError:d.ordersError};
 Object.assign(d,result,orders);
 assignmentWatch.watch(id,result.assignment);renderWorkspace();renderDetails();
 await updateRoute();void loadList({background:true});
}
function showAssignmentChanged(id){
 if(state.id!==id||!state.detail)return;
 if($('#send'))$('#send').disabled=true;
 document.getElementById('assignment-change-dialog')?.remove();
 const dialog=document.createElement('dialog');dialog.id='assignment-change-dialog';
 dialog.innerHTML='<div class="dialog-head"><h2>会话归属已变化</h2></div><div class="dialog-body"><p>这封邮件所在的会话已重新分配，请刷新会话后核对负责人。当前草稿和附件会保留。</p><p class="help" role="status"></p><button class="primary" type="button">刷新会话</button></div>';
 document.body.appendChild(dialog);dialog.showModal();
 dialog.querySelector('button').onclick=async e=>{e.currentTarget.disabled=true;try{await refreshAssignmentView(id);dialog.close();dialog.remove();}catch(error){dialog.querySelector('[role=status]').textContent=errorText(error);dialog.querySelector('button').disabled=false;}};
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void assignmentWatch.check();});


const errors={ASSIGNMENT_CHANGED:'会话归属已变化，请刷新会话后再发送；草稿已保留。',ORDER_ADDRESS_WINDOW_EXPIRED:'下单已超过 48 小时，不能修改收货地址。',ORDER_ADDRESS_TIME_UNKNOWN:'无法确认有效的下单时间，暂不能修改收货地址。',INVALID_MAIL_SUBJECT:'请填写有效邮件标题，最多 500 字。',REQUEST_ID_REUSED:'请求编号已用于其他邮件，请重新打开写信窗口。',ADDRESS_QUEUE_CONFIG_REQUIRED:'改址队列未配置，请联系管理员。',ADDRESS_QUEUE_REQUIRED:'地址修改必须通过改址申请窗口提交。',ADDRESS_QUEUE_UNAVAILABLE:'改址队列暂时无法连接，请保留本次请求重试。',invalid_address_field:'地址字段无效或超过 1000 字符，不允许修改邮箱。',invalid_address_payload:'地址内容无效或没有变化，请重新核对。',invalid_request_identity:'改址请求编号或身份无效。',idempotency_key_reused:'同一请求编号的内容已改变，请核对原请求。',active_address_request_exists:'该订单已有改址申请，请等待处理结果。',store_unavailable:'店铺暂不可用，请联系管理员。',order_not_found:'PG 中没有找到该店铺订单，暂不能提交改址。',ORDER_ADDRESS_INVALID:'请检查姓氏、街道、城市和两位国家代码，字段不能超过 300 字。',ORDER_ADDRESS_PERMISSION:'店铺 token 无订单读取或写入权限，请管理员检查店匠授权。',ORDER_ADDRESS_REJECTED:'店匠拒绝修改，请核对地址内容和订单状态。',ORDER_ADDRESS_UNKNOWN:'未能确认店匠修改结果，请先到店匠后台核实，重新打开地址后再操作。',ORDER_ADDRESS_CONFLICT:'店匠地址已被其他人修改，请关闭窗口后重新打开。',ORDER_REFRESH_NO_TOKEN:'未找到该店铺的访问 token，请联系管理员。',MAILBOX_FORBIDDEN:'你没有这个邮箱的访问权限，或权限已变更，请刷新页面。',ORDER_REFRESH_UNAVAILABLE:'订单更新服务暂时不可用，请稍后重试。',ORDER_DATABASE_UNAVAILABLE:'订单数据库暂时无法连接，请稍后重试；邮件仍保存在本机。',ORDER_RESULT_LIMIT:'该邮箱订单过多，请按订单号搜索关联。',EXTERNAL_ORDERS_READ_ONLY:'订单直接查询外部数据库，无需同步。',LAN_LOGIN_REQUIRED:'局域网登录已过期，请刷新页面重新输入访问码。',LOCAL_ADMIN_REQUIRED:'此设置由本机管理员管理。',LOCAL_SERVICE_UNAVAILABLE:'本机客服服务暂未启动，请联系邀请人。',AI_REPLY_DISABLED:'AI 回复功能已在配置页关闭。',AI_TRANSLATION_DISABLED:'邮件翻译已在配置页关闭。',AI_MODEL_REQUIRED:'请先在配置页填写模型名称。',AI_CONFIG_REQUIRED:'尚未配置 AI。请先在配置页面保存 API 密钥和模型。',AI_NETWORK_FAILED:'AI 服务连接失败，请稍后重试。',TRANSLATION_NOT_AVAILABLE:'这条演示消息没有预置译文。业务模式配置 AI 后可翻译。',DEMO_EXTERNAL_DISABLED:'演示模式不连接外部服务，请切换业务副本并配置账号。',DEMO_ONLY:'此操作只适用于演示数据。',SMTP_CONFIG_REQUIRED:'尚未配置发件邮箱 SMTP，请在账号管理中设置。',TEST_RECIPIENT_REQUIRED:'该收件人不在内部测试名单中，未发送邮件。',REPLY_ORDER_REQUIRED:'该顾客有多个店铺订单，请先选择本次回复订单。',REPLY_INBOX_REQUIRED:'请选择订单所属店铺的发件邮箱。',REVISION_CONFLICT:'草稿已在其他页面发生变化，请复制当前草稿后刷新重试。',REPLY_SHOP_INBOX_MISMATCH:'请选择该客户联系过的客服邮箱。',AI_INCOMPLETE:'AI 未返回完整结果，请重试。',FILE_TOO_LARGE:'附件最多 10 个，单个 10MB，合计 15MB。',NETWORK:'无法连接本地服务，请检查启动窗口是否仍在运行。'};
function errorText(e){return errors[e.message]||(/^AI_HTTP_/.test(e.message)?'AI 服务拒绝请求（'+e.message.slice(8)+'），请检查配置。':e.message);}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),4200);}
async function api(path,data,signal){let response;try{response=await fetch(appBase+'/api/'+path,{signal,method:data===undefined?'GET':'POST',headers:{Authorization:'Bearer '+state.token,...(data===undefined?{}:{'Content-Type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})});}catch{throw Error('NETWORK');}let value;try{value=await response.json();}catch{throw Error('服务返回异常，请刷新重试。');}if(!response.ok)throw Error(value.error||'请求失败');return value;}
function run(fn){return async(...args)=>{try{await fn(...args);}catch(e){toast(errorText(e));}};}
function requestUUID(){if(typeof crypto.randomUUID==='function')return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=[...b].map(v=>v.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
function initials(name){return String(name||'?').split(/[\s@]+/).slice(0,2).map(n=>[...n][0]).join('').toUpperCase();}
function avatar(name,extra='',index=0){return `<span class="avatar ${extra} color-${index%6}">${esc(initials(name))}</span>`;}
function timeText(at){if(!at)return '暂无邮件';const d=new Date(at);return d.toLocaleDateString()===new Date().toLocaleDateString()?d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString('zh-CN',{month:'2-digit',day:'2-digit'});}
function fullTime(at){return at?new Date(at).toLocaleString('zh-CN',{hour12:false}):'暂无记录';}
function money(o,value){if(arguments.length<2)value=o.total_amount;if(value==null||value==='')return '待核实';try{return new Intl.NumberFormat('en-US',{style:'currency',currency:o.currency}).format(Number(value));}catch{return esc(o.currency)+' '+esc(value);}}
function statusTag(o){const map={fulfilled:['已发货','green'],unfulfilled:['待发货','orange'],partial:['部分发货','blue'],cancelled:['已取消','gray']};const [text,color]=map[o.fulfillment_status]||['状态待核实','gray'];return `<span class="tag ${color}">${esc(text)}</span>`;}
function orderProgress(o){
 const status=String(o.fulfillment_status||'').toLowerCase(),payment=String(o.financial_status||'').toLowerCase();
 const latest=[...(o.tracking||[])].sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0))[0];
 const numbers=(o.shipments||[]).map(s=>String(s.tracking_number||'').trim().toUpperCase()).filter(Boolean);
 const captures=numbers.map(n=>(o.trackingCaptures||[]).find(c=>String(c.number||'').toUpperCase()===n));
 if(['delivered','已签收','已妥投'].includes(status)||/^(delivered|已签收|已妥投)(?:$|[ ·:：-])/i.test(latest?.status||'')||(numbers.length&&captures.every(c=>c?.status==='delivered')))return 6;
 if(latest||captures.some(c=>c?.text||c?.status))return 5;
 if(numbers.length)return 4;
 if(o.shipped_at||['shipped','fulfilled','finished','partially_shipped','partially_fulfilled'].includes(status))return 3;
 if(['cancelled','canceled','closed'].includes(String(o.order_status||'').toLowerCase()))return 0;
 if(['paid','partially_paid','partially_refunded','refunded'].includes(payment)||Number(o.paid_amount)>0)return 2;
 return 1;
}
function prioritizeOrders(detail){
 detail.orders.sort((a,b)=>orderProgress(b)-orderProgress(a)||(Date.parse(b.placed_at)||0)-(Date.parse(a.placed_at)||0));
 return detail.orderCandidates?.length?(detail.orders.some(o=>o.id===detail.preferredOrderId)?detail.preferredOrderId:''):detail.orders[0]?.id||'';
}
function order(){return state.detail?.orders.find(o=>o.id===state.orderId)||(state.detail?.orderCandidates?.length?undefined:state.detail?.orders[0]);}
function lastInbound(){return [...(state.detail?.messages||[])].reverse().find(m=>m.direction==='inbound');}
function skeleton(){const demo=state.meta.demo;$('#app').innerHTML=`<div class="app-shell" data-mobile="${state.mobile}"><header class="topbar"><a class="brand" href="${appBase}/"><span class="brand-mark">${icon('message')}</span><strong>跨境客服工作台</strong><span class="pro">Pro</span></a><nav class="topnav" aria-label="工作区"><button class="active" data-action="messages">${icon('message')}客户沟通</button><button data-action="details">${icon('box')}订单信息</button><button class="secondary-nav" data-action="tracking">${icon('truck')}物流追踪</button><button class="secondary-nav" data-action="templates">${icon('book')}话术库</button><button data-action="mabang-address" data-mabang-count>待同步马帮</button><button data-action="compose" class="compose-entry">${icon('mail')}新建邮件</button><button data-action="bulk-read" aria-pressed="false">${icon('checks')}批量已读</button></nav><div class="global-search">${icon('search')}<input id="global-search" aria-label="搜索客户、订单号、物流单号、邮箱" placeholder="搜索客户 / 订单号 / 物流单号 / 邮箱…" value="${esc(state.q)}"></div><a class="config-link" href="${appBase}/config" aria-label="配置邮箱和 AI">${icon('settings')}<span>配置</span></a><span class="source-pill">${demo?'演示数据 · 不对外发送':'业务数据副本'}</span><button type="button" id="account-menu" class="user-menu" aria-label="账号与退出登录" title="账号与退出登录" style="border:0;background:transparent;cursor:pointer">${avatar(state.meta.currentUser?.name||'本机客服','agent')}<span>${esc(state.meta.currentUser?.name||'本机客服')}</span></button></header><nav class="rail" aria-label="主导航"><button class="active" data-action="messages">${icon('message')}消息</button><button data-action="details">${icon('box')}订单</button><button data-action="tracking">${icon('truck')}物流</button><button data-action="templates">${icon('book')}话术</button><button data-action="labels">${icon('tag')}标签</button><button data-action="mabang-address" data-mabang-count data-mabang-compact>马帮待办</button><button data-action="reply-stats" title="客服回复统计" aria-label="客服回复统计">${icon('stats')}统计</button><a class="bottom" href="${appBase}/config" aria-label="账号设置">${icon('settings')}设置</a></nav><nav class="mobile-nav" aria-label="移动工作区"><button data-mobile="list">会话</button><button data-mobile="thread">沟通</button><button data-mobile="details">订单 / 物流</button></nav><aside class="conversations" aria-label="客户会话"><div class="mobile-search"><input id="mobile-search" aria-label="搜索客户邮件或订单" placeholder="搜索客户、邮箱或订单号…" value="${esc(state.q)}"></div><div id="list-tabs"></div><div id="filters"></div><div id="bulk-read-controls"></div><div id="list-body" class="list-body"></div><div id="list-footer" class="list-footer"></div></aside><main class="workspace" aria-label="顾客沟通"><div class="no-data">${icon('message')}<h2>选择一位顾客开始处理</h2><p>邮件、订单和物流，在一个工作台中查看。</p></div></main><aside class="details-panel" aria-label="订单和物流详情"><div class="no-data">${icon('box')}选择顾客后查看关联订单</div></aside></div>`;
$('#account-menu').onclick=openAccountMenu;$$('[data-action]').forEach(b=>b.onclick=run(()=>action(b.dataset.action)));$$('[data-mobile]').forEach(b=>b.onclick=()=>setMobile(b.dataset.mobile));bindSearchInputs();if(state.meta.lanGuest&&!state.meta.configUrl){$('.rail .bottom')?.remove();$('.config-link')?.remove();}renderFilters();}
function bindSearchInputs(){
 function submit(){
  clearTimeout(searchTimer);searchTimer=null;
  void loadList();
 }
 function update(input,other,immediate){
  if(input.value===state.q)return;
  state.q=input.value;other.value=input.value;state.page=0;
  state.listSeq++;
  clearTimeout(searchTimer);
  if(immediate)submit();
  else searchTimer=setTimeout(submit,220);
 }
 for(const [id,otherId] of [['global-search','mobile-search'],['mobile-search','global-search']]){
  const input=$('#'+id),other=$('#'+otherId);
  let composing=false;
  input.oncompositionstart=()=>{composing=true;clearTimeout(searchTimer);searchTimer=null;};
  input.oncompositionend=()=>{
   composing=false;
   if(input.value!==state.q)update(input,other,true);
   else submit();
  };
  input.oninput=e=>{
   if(!composing&&!e.isComposing)update(input,other,e.inputType==='insertFromPaste'||!input.value);
  };
  input.onkeydown=e=>{
   if(e.key==='Enter'&&!composing&&!e.isComposing&&e.keyCode!==229){
    e.preventDefault();
    if(input.value!==state.q)update(input,other,true);
    else if(searchTimer)submit();
   }
  };
 }
}
function openAccountMenu(){
 modal('当前账号',`<p>${esc(state.meta.currentUser?.name||'本机客服')}</p><form id="logout-form" method="post" action="${appBase}/auth/logout"><button type="submit" class="primary">退出登录</button></form>`);
 $('#logout-form').onsubmit=async e=>{
  e.preventDefault();if(sendingReplies.size)return toast('正在发送回复，请发送完成后再退出。');
  if((state.dirty||state.files.length)&&!confirm('退出前会保存文字草稿，未发送附件不会保留。确定退出登录？'))return;
  const form=e.currentTarget,button=form.querySelector('button');button.disabled=true;
  try{clearTimeout(saveTimer);if(state.dirty)await saveDraft();state.dirty=false;form.submit();}catch(error){button.disabled=false;toast(errorText(error));}
 };
}
function setMobile(view){state.mobile=view;$('.app-shell').dataset.mobile=view;$$('[data-mobile]').forEach(b=>b.classList.toggle('active',b.dataset.mobile===view));}
async function action(name){if(name==='mabang-address')return openMabangAddresses();if(name==='bulk-read')return state.bulkRead?.active?cancelBulkRead():startBulkRead();if(name==='compose')return openCompose();if(name==='reply-stats')return openReplyStats();if(name==='messages'){$('.app-shell').classList.remove('show-details');setMobile('list');return;}if(name==='templates')return templateLibrary();if(name==='labels')return labelLibrary();if(!state.detail)return toast('请先选择顾客。');if(name==='details'||name==='tracking'){state.detailTab=name==='tracking'?'tracking':'order';$('.app-shell').classList.add('show-details');setMobile('details');renderDetails();}}
function renderFilters(){const m=state.meta;$('#filters').innerHTML=state.showFilters?`<div class="filter-panel">${[['inbox','邮箱',m.accounts.inboxes.map(i=>[i.id,i.address])],['agent','客服',[['__unassigned__','未分配客服'],...m.staff.map(i=>[i.id,i.display_name])]],['category','分类',Object.keys(m.taxonomy).map(i=>[i,i])],['label','标签',m.labels.map(i=>[i.id,i.name])],['orderStatus','订单状态',[['shipped','已发货'],['waiting','待发货'],['unpaid','待付款']]]].map(([key,label,options])=>`<label>${label}<select data-filter="${key}" aria-label="筛选${label}"><option value="">全部${label}</option>${options.map(([id,name])=>`<option value="${esc(id)}" ${state.filters[key]===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`).join('')}<label>排序<select data-filter="sort" aria-label="客户排序">${[['time_desc','来信时间：最新优先'],['time_asc','来信时间：最早优先'],['name_asc','客户姓名：A → Z'],['name_desc','客户姓名：Z → A']].map(([value,label])=>`<option value="${value}" ${(state.filters.sort||'time_asc')===value?'selected':''}>${label}</option>`).join('')}</select></label><button class="soft" id="clear-filters">清空筛选</button><label>会话状态<select id="extra-filter" aria-label="会话状态"><option value="all">全部</option><option value="unread" ${state.filter==='unread'?'selected':''}>未读</option><option value="read" ${state.filter==='read'?'selected':''}>已读</option><option value="done" ${state.filter==='done'?'selected':''}>已处理</option></select></label></div>`:'';
$$('[data-filter]').forEach(s=>s.onchange=run(async()=>{state.filters[s.dataset.filter]=s.value;state.page=0;await loadList();}));if($('#clear-filters'))$('#clear-filters').onclick=run(async()=>{state.filters={label:'',agent:'',inbox:'',category:''};state.filter='all';state.q='';state.page=0;$('#global-search').value='';$('#mobile-search').value='';renderFilters();await loadList();});if($('#extra-filter'))$('#extra-filter').onchange=run(async e=>{state.filter=e.target.value;state.page=0;await loadList();});}
function pendingListKey(){return JSON.stringify([state.filter,state.q,state.page,state.filters]);}
function holdOpeningPending(id){if(state.filter!=='pending'||state.id!==id)return;const row=state.list?.rows.find(r=>r.id===id);if(row)state.pendingReadHold={id,row,index:state.list.rows.indexOf(row),key:pendingListKey(),reading:true,counted:!!row.unread};}
function retainPendingRead(data){const h=state.pendingReadHold;if(!h||state.filter!=='pending'||h.id!==state.id||h.key!==pendingListKey())return data;const existing=data.rows.find(r=>r.id===h.id);if(existing){if(existing.unread&&(!h.reading||existing.last_at!==h.row.last_at))state.pendingReadHold=null;else{h.row=existing;h.counted=!!existing.unread;}return data;}h.counted=false;data.rows.splice(Math.min(h.index,data.rows.length),0,h.row);if(data.limit)data.rows=data.rows.slice(0,data.limit);data.total++;return data;}
function leavePendingRead(nextId){const h=state.pendingReadHold;if(!h||h.id===nextId)return;state.pendingReadHold=null;if(state.filter!=='pending')return;const before=state.list.rows.length;state.list.rows=state.list.rows.filter(r=>r.id!==h.id||r.unread);if(state.list.rows.length!==before){state.list.total=Math.max(0,state.list.total-1);renderList();void loadList({background:true});}}
function finishOpenedRead(id,version){state.listMutationVersion=(state.listMutationVersion||0)+1;const row=state.list?.rows.find(r=>r.id===id);if(!row||row.last_at!==version||!row.unread)return;row.unread=0;const hold=state.pendingReadHold;if(state.list.counts&&!(hold?.id===id&&hold.counted===false))state.list.counts.pending=Math.max(0,state.list.counts.pending-1);const button=$$('[data-customer]').find(b=>b.dataset.customer===id);button?.querySelectorAll('.unread-dot,.badge-count').forEach(el=>el.remove());if(button){button.classList.remove('is-unread');button.classList.add('is-read');const envelope=button.querySelector('.read-envelope');if(envelope)envelope.outerHTML=readEnvelope(false);}const count=$('[data-tab="pending"] .list-tab-count');if(count)count.textContent=state.list.counts.pending;if(state.filter==='pending'){if(state.id===id&&hold?.id===id&&hold.key===pendingListKey()){hold.row=row;hold.reading=false;hold.counted=false;}else{state.list.rows=state.list.rows.filter(r=>r!==row);state.list.total=Math.max(0,state.list.total-1);renderList();void loadList({background:true});}}}
async function loadList({background=false}={}){if(!background)state.pendingReadHold=null;if(!background&&state.bulkRead?.active){state.bulkRead.selected.clear();state.bulkRead.anchor=null;renderBulkRead();}const seq=++state.listSeq,mutationVersion=state.listMutationVersion||0;$$('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===state.filter));if(!background)$('#list-body').setAttribute('aria-busy','true');else $('#list-body').removeAttribute('aria-busy');const p=new URLSearchParams({filter:state.filter,q:state.q,page:state.page,limit:state.pageSize,...state.filters});try{const data=await api('desk/conversations?'+p+'&scope=mail');if(seq!==state.listSeq||(background&&state.bulkRead?.active))return;if(mutationVersion!==(state.listMutationVersion||0))return loadList({background:true});state.list=background?retainPendingRead(data):data;renderList();if(state.q.trim()&&!state.q.includes('@')){const expanded=await api('desk/conversations?'+p);if(seq!==state.listSeq||(background&&state.bulkRead?.active))return;if(mutationVersion!==(state.listMutationVersion||0))return loadList({background:true});state.list=background?retainPendingRead(expanded):expanded;renderList();}}catch(e){if(background){if(seq===state.listSeq)toast('列表更新失败，当前列表仍可操作，请稍后重试。');return;}if(seq===state.listSeq){$('#list-body').innerHTML=`<div class="list-error">${esc(errorText(e))}<br><button id="retry-list">重新加载</button></div>`;$('#retry-list').onclick=loadList;}}finally{if(!background&&seq===state.listSeq)$('#list-body').removeAttribute('aria-busy');}}
function startBulkRead(){if(state.bulkRead?.busy)return;state.bulkRead={active:true,selected:new Set(),anchor:null,busy:false};setMobile('list');renderList();}
function cancelBulkRead(){if(state.bulkRead?.busy)return;state.bulkRead={active:false,selected:new Set(),anchor:null,busy:false};renderList();}

function selectBulkRead(id,shift=false){
 const b=state.bulkRead;if(!b?.active||b.busy)return;
 const ids=state.list.rows.map(r=>r.id),end=ids.indexOf(id),start=ids.indexOf(b.anchor);if(end<0)return;
 if(shift&&start>=0){for(let i=Math.min(start,end);i<=Math.max(start,end);i++)b.selected.add(ids[i]);}
 else if(b.selected.has(id))b.selected.delete(id);else b.selected.add(id);
 b.anchor=id;renderBulkRead();
}
function selectAllBulkRead(){const b=state.bulkRead;if(!b?.active||b.busy)return;const ids=state.list.rows.map(r=>r.id),all=ids.every(id=>b.selected.has(id));for(const id of ids){if(all)b.selected.delete(id);else b.selected.add(id);}b.anchor=null;renderBulkRead();}
function renderBulkRead(){
 const b=state.bulkRead,active=!!b?.active,slot=$('#bulk-read-controls');
 const entry=$('[data-action="bulk-read"]');if(entry){entry.classList.toggle('active',active);entry.setAttribute('aria-pressed',String(active));entry.disabled=!!b?.busy;}
 if(!slot)return;
 slot.innerHTML=active?`<div class="bulk-read-controls"><div class="bulk-read-actions"><button id="bulk-read-all" class="outline" ${b.busy||!state.list.rows.length?'disabled':''}>${state.list.rows.length&&state.list.rows.every(r=>b.selected.has(r.id))?'取消全选':'全选本页'}</button><span role="status">已选 ${b.selected.size} 项</span><button id="bulk-read-confirm" class="primary" ${b.busy||!b.selected.size?'disabled':''}>${b.busy?'正在标记…':'确认'}</button><button id="bulk-read-cancel" class="outline" ${b.busy?'disabled':''}>取消</button></div><small>按住 Shift 点击可连续选择；切换页面或筛选后重新选择。</small></div>`:'';
 if(b?.busy)slot.innerHTML='<div class="bulk-read-controls" role="status">正在后台标记 '+b.selected.size+' 个会话，可继续处理其他邮件。</div>';
 else if(b?.error){slot.innerHTML=`<div class="bulk-read-controls"><p role="status">批量已读未完成：${esc(b.error)}</p><div class="bulk-read-actions"><button id="bulk-read-retry" class="primary">重试</button><button id="bulk-read-dismiss" class="outline">关闭</button></div></div>`;$('#bulk-read-retry').onclick=run(confirmBulkRead);$('#bulk-read-dismiss').onclick=cancelBulkRead;}
 if(active){$('#bulk-read-all').onclick=selectAllBulkRead;$('#bulk-read-confirm').onclick=run(confirmBulkRead);$('#bulk-read-cancel').onclick=cancelBulkRead;}
 $$('[data-customer]').forEach(row=>{const selected=active?b.selected.has(row.dataset.customer):row.dataset.customer===state.id;row.classList.toggle('bulk-selecting',active);row.classList.toggle('bulk-selected',active&&selected);row.setAttribute('role',active?'checkbox':'button');row.setAttribute(active?'aria-checked':'aria-pressed',String(selected));row.removeAttribute(active?'aria-pressed':'aria-checked');const check=row.querySelector('.bulk-read-check');if(check){check.hidden=!active;check.innerHTML=selected?icon('check'):'';}row.querySelectorAll('button.read-envelope').forEach(el=>{el.tabIndex=active?-1:0;});});
}
async function confirmBulkRead(){
 const b=state.bulkRead;if(!b||b.busy||!b.selected.size)return;
 const customerIds=[...b.selected],versions=new Map((state.list?.rows||[]).map(r=>[r.id,r.last_at]));b.busy=true;b.active=false;b.error='';b.anchor=null;renderBulkRead();
 try{
  await api('read',{customerIds,read:true});state.listMutationVersion=(state.listMutationVersion||0)+1;
  b.selected.clear();applyBulkReadResult(customerIds,versions);toast(`已将 ${customerIds.length} 个会话标为已读`);
 }catch(e){b.error=errorText(e);toast('批量已读未完成，可重试：'+b.error);}
 finally{b.busy=false;renderBulkRead();}

}
function applyBulkReadResult(customerIds,versions){
 const list=state.list;if(!list)return;
 const ids=new Set(customerIds),changed=list.rows.filter(r=>ids.has(r.id)&&versions.has(r.id)&&versions.get(r.id)===r.last_at&&r.unread);
 changed.forEach(r=>{r.unread=0;});if(list.counts)list.counts.pending=Math.max(0,list.counts.pending-changed.length);const pendingCount=$('[data-tab="pending"] .list-tab-count');if(pendingCount)pendingCount.textContent=list.counts.pending;
 const changedIds=new Set(changed.map(r=>r.id));
 const removedIds=new Set(changedIds);if(state.filter==='pending'&&state.pendingReadHold&&ids.has(state.pendingReadHold.id)){removedIds.add(state.pendingReadHold.id);state.pendingReadHold=null;}
 if(['unread','pending'].includes(state.filter)&&removedIds.size){
  const before=list.rows.length;list.rows=list.rows.filter(r=>!removedIds.has(r.id));list.total=Math.max(0,list.total-(before-list.rows.length));
  const body=$('#list-body'),scroll=body?.scrollTop||0;renderList();if(body)body.scrollTop=scroll;
  if(!list.rows.length&&list.total&&body)body.innerHTML='<div class="loading-row">正在补充下一批会话，可切换分类或搜索。</div>';
  void loadList({background:true}).catch(()=>{});
 }else{
  $$('[data-customer]').filter(row=>changedIds.has(row.dataset.customer)).forEach(row=>{row.classList.remove('is-unread');row.classList.add('is-read');row.querySelectorAll('.unread-dot,.badge-count').forEach(el=>el.remove());const envelope=row.querySelector('.read-envelope');if(envelope)envelope.outerHTML=readEnvelope(false);});
 }
}
function readEnvelope(unread){return `<${unread?'span':'button type="button"'} class="read-envelope" aria-label="${unread?'未读':'标记为未读'}" title="${unread?'未读':'标记为未读'}"><svg viewBox="0 0 24 24" aria-hidden="true">${unread?'<path d="M3 5h18v14H3z"/><path class="envelope-line" d="m3 5 9 7 9-7"/>':'<path d="M3 10 12 3l9 7v11H3z"/><path d="m3 10 9 6 9-6M3 21l6-7m12 7-6-7"/>'}</svg></${unread?'span':'button'}>`;}
function assigneeName(id){return id?'客服：'+(state.meta.staff.find(s=>s.id===id)?.display_name||'已停用客服'):'未分配客服';}
function renderList(){const l=state.list;$('#list-tabs').innerHTML=`<div class="list-tabs">${[['all','全部',l.counts.all],['unreplied','待当前账号回复',l.counts.unreplied],['pending','待处理',l.counts.pending]].map(([key,label,n])=>`<button data-tab="${key}" aria-pressed="${state.filter===key}" title="${key==='pending'?'有未读来信的会话；当前阅读项在切换邮件或刷新后移除':key==='unreplied'?'分配给当前登录客服且尚未回复':'全部会话'}" class="${state.filter===key?'active':''}"><span class="list-tab-label">${label}</span><span class="list-tab-count">${n}</span></button>`).join('')}<button class="icon-btn ${state.showFilters?'soft':''}" id="toggle-filters" aria-label="展开筛选" aria-expanded="${state.showFilters}">${icon('filter')}</button></div>`;
$$('[data-tab]').forEach(b=>b.onclick=run(async()=>{state.filter=b.dataset.tab;state.page=0;await loadList();}));$('#toggle-filters').onclick=()=>{state.showFilters=!state.showFilters;renderFilters();renderList();};
$('#list-body').innerHTML=l.rows.length?l.rows.map((c,i)=>`<div role="button" tabindex="0" class="conversation ${c.unread?'is-unread':'is-read'} ${c.id===state.id?'selected':''}" data-customer="${c.id}" aria-pressed="${c.id===state.id}"><span class="bulk-read-check" aria-hidden="true" hidden></span><span class="avatar-wrap">${avatar(c.display_name||c.email,'',i)}${c.unread?'<span class="unread-dot"></span>':''}</span><span class="conversation-content"><span class="conversation-name"><strong>${esc(c.display_name||c.email.split('@')[0])}</strong>${c.vip?'<span class="vip">VIP</span>':''}<time>${esc(timeText(c.last_at))}</time></span><span class="email">${esc(c.email)}</span><span class="conversation-assignee">${esc(assigneeName(c.assignee_id))}</span><span class="subject"><span class="truncate">${esc(c.subject?.trim()||c.preview?.replace(/\s+/g,' ').trim()||'')}</span>${readEnvelope(c.unread)}</span><span class="tags"><span class="tag ${c.status==='done'?'green':c.unreplied?'red':'orange'}">${c.status==='done'?'已处理':c.unreplied?'未回复':'待处理'}</span>${c.subcategory?`<span class="tag">${esc(c.subcategory)}</span>`:''}${c.labels.slice(0,1).map(t=>`<span class="tag ${esc(t.color)}" ${labelStyle(t.color)}>${esc(t.name)}</span>`).join('')}</span></span></div>`).join(''):`<div class="no-data">${icon('search')}<h2>没有匹配的会话</h2><p>试试其他关键词，或清空筛选条件。</p><button id="empty-reset" class="soft">清空搜索和筛选</button></div>`;
$$('[data-customer]').forEach(b=>{b.onclick=run(async e=>{if(state.bulkRead?.active){e.preventDefault();selectBulkRead(b.dataset.customer,e.shiftKey);return;}if(e.target.closest('button.read-envelope')){e.stopPropagation();const icon=e.target.closest('button.read-envelope');if(icon.disabled)return;icon.disabled=true;try{await markUnread(b.dataset.customer);}finally{if(icon.isConnected)icon.disabled=false;}return;}await selectCustomer(b.dataset.customer,true);});b.onkeydown=e=>{if(e.target===b&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(state.bulkRead?.active)selectBulkRead(b.dataset.customer,e.shiftKey);else b.click();}};});if($('#empty-reset'))$('#empty-reset').onclick=run(async()=>{state.q='';state.filters={label:'',agent:'',inbox:'',category:''};state.filter='all';state.page=0;$('#global-search').value='';$('#mobile-search').value='';renderFilters();await loadList();});
const pages=Math.max(1,Math.ceil(l.total/l.limit));state.page=l.page;state.pageSize=l.limit;
$('#list-footer').innerHTML=`<div class="pagination-summary"><span><span class="online-dot"></span>本机在线</span><span>共 ${l.total} 会话</span></div><div class="pagination-controls"><select id="page-size" aria-label="每页显示条数">${[20,40,80,100].map(n=>`<option value="${n}" ${l.limit===n?'selected':''}>${n} 条/页</option>`).join('')}</select><span class="pager"><button id="prev" aria-label="上一页" ${l.page===0?'disabled':''}>${icon('chevron').replace('<svg','<svg style="transform:rotate(180deg)"')}</button><small>${l.page+1} / ${pages}</small><button id="next" aria-label="下一页" ${l.page+1>=pages?'disabled':''}>${icon('chevron')}</button></span><form id="page-jump"><input id="page-number" type="number" min="1" max="${pages}" step="1" value="${l.page+1}" aria-label="跳转页码"><button type="submit">跳转</button></form></div>`;
$('#prev').onclick=run(async()=>{state.page=Math.max(0,l.page-1);await loadList();});$('#next').onclick=run(async()=>{state.page=Math.min(pages-1,l.page+1);await loadList();});
$('#page-size').onchange=run(async e=>{state.pageSize=Number(e.target.value);state.page=0;await loadList();});
$('#page-jump').onsubmit=run(async e=>{e.preventDefault();const page=Number($('#page-number').value);if(!Number.isInteger(page)||page<1||page>pages){toast('请输入 1 到 '+pages+' 之间的页码');return;}state.page=page-1;await loadList();});renderBulkRead();}

async function showLatestBody(id,signal){
 let opening;
 try{opening=await api('desk/customers/'+id+'?view=opening',undefined,signal);}catch{return;}
 if(signal.aborted||state.id!==id||!opening?.message)return;
 const {message,work,canReply}=opening,out=message.direction==='outbound';
 const name=message.from_address||(out?'客服':'客户');
 const composer=canReply?'<section class="composer"><textarea id="opening-reply" aria-label="回复内容" placeholder="请输入回复内容…"></textarea><div class="composer-bottom"><button class="primary" disabled>发送回复</button></div></section>':'';
 $('.workspace').innerHTML='<div class="conversation-main"><section class="thread" aria-label="往来邮件"><article class="message-row '+(out?'outbound':'inbound')+'">'+avatar(name,out?'agent':'')+'<div class="message-content"><div class="message-meta">'+esc(name)+' · '+esc(timeText(message.sent_at))+'</div><div class="message-bubble"><div class="message-subject">'+esc(message.subject||'无主题')+'</div>'+emailBody(message.body_text)+'</div></div></article></section>'+composer+'</div>';
 const area=$('#opening-reply');
 if(!area)return;
 state.detail={work,opening:true};
 state.draft=drafts.has(id)?drafts.get(id):work.draft||'';
 state.dirty=failedDraftSaves.has(id);
 area.value=state.draft;
 area.disabled=sendingReplies.has(id);
 area.oninput=()=>{state.draft=area.value;state.dirty=true;state.draftVersion++;drafts.set(id,area.value);};
 let composing;
 area.oncompositionstart=()=>{composing=new Promise(resolve=>{area.oncompositionend=()=>{composing=null;resolve();};signal.addEventListener('abort',resolve,{once:true});});};
 return {area,composition:()=>composing};
}
async function selectCustomer(id,mobile=false,preserveList=false){assignmentWatch.watch(null);document.getElementById('assignment-change-dialog')?.remove();stopAddressWatch();const seq=++state.loadSeq;customerController?.abort();customerController=new AbortController();const signal=customerController.signal;$$('[data-customer]').forEach(b=>{b.classList.toggle('selected',b.dataset.customer===id);b.setAttribute('aria-pressed',String(b.dataset.customer===id));});await saveDraftBeforeSwitch();if(seq!==state.loadSeq)return;stopTrackingObservers();state.id=id;leavePendingRead(id);state.detail=null;state.more=false;state.files=[...(retryReplies.get(id)?.files||[])];state.assistant=null;state.assistantOpen=false;state.requestId=retryReplies.get(id)?.requestId||null;$('.workspace').innerHTML='<div class="loading-row">正在读取顾客会话…</div>';$('.details-panel').innerHTML='<div class="loading-row">正在加载顾客资料…</div>';let detail,opening;try{if(mobile){setMobile('thread');opening=await showLatestBody(id,signal);if(seq!==state.loadSeq)return;}await Promise.all([markingDone.get(id)?.catch(()=>{}),customerDraftSaves.get(id)?.catch(()=>{})]);if(seq!==state.loadSeq)return;detail=await api('desk/customers/'+id+'?orders=defer',undefined,signal);}catch(e){if(seq!==state.loadSeq)return;if(seq===state.loadSeq){if(!opening)state.detail=null;$(opening?'.details-panel':'.workspace').innerHTML='<div class="no-data"><h2>会话读取失败</h2><p>'+esc(errorText(e))+'</p><button id="retry-detail" class="soft">重新读取</button></div>';$('#retry-detail').onclick=run(()=>selectCustomer(id,mobile));}throw e;}if(opening?.composition())await opening.composition();if(seq!==state.loadSeq)return;const openingDirty=!!opening&&state.dirty,selection=opening&&document.activeElement===opening.area?[opening.area.selectionStart,opening.area.selectionEnd]:null;state.detail=detail;state.orderId=prioritizeOrders(detail);state.draft=drafts.has(id)?drafts.get(id):detail.work.draft;state.dirty=openingDirty||failedDraftSaves.has(id);state.draftVersion++;renderWorkspace();if(selection&&$('#reply')){$('#reply').focus();$('#reply').setSelectionRange(...selection);}if(openingDirty){clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveDraft().catch(e=>toast(errorText(e))),900);}renderDetails();if(!state.meta.demo)assignmentWatch.watch(id,detail.assignment);if(preserveList)updateRepliedRow(id,detail.work.status);if(mobile)setMobile('thread');const deferredOrders=detail.ordersLoading;const orderTask=deferredOrders?loadCustomerOrders(id,seq,detail,signal):Promise.resolve();const unread=detail.messages.filter(m=>m.direction==='inbound'&&!m.read).map(m=>m.id),readVersion=state.list?.rows.find(r=>r.id===id)?.last_at;detail.readPromise=(async()=>{if(unread.length){holdOpeningPending(id);await api('read',{messageIds:unread});detail.messages.filter(m=>m.direction==='inbound').forEach(m=>m.read=true);finishOpenedRead(id,readVersion);}})();await detail.readPromise;await orderTask;if(!deferredOrders&&seq===state.loadSeq&&lastInbound()&&!state.detail.ordersError)await loadAssistant(false);}
async function loadCustomerOrders(id,seq,detail,signal){try{const result=await api('desk/customers/'+id+'?orders=only',undefined,signal);if(seq!==state.loadSeq||state.detail!==detail)return;Object.assign(detail,result,{ordersLoading:false});state.assistant=result.assistant;renderAssistant();state.orderId=prioritizeOrders(detail);renderDetails();const select=$('#reply-order');if(select){select.innerHTML='<option value="">选择关联订单</option>'+detail.orders.map(o=>`<option value="${esc(o.id)}">${esc(o.order_number)} · ${esc(o.shop_name)}</option>`).join('');select.value=state.orderId;}await updateRoute();}catch(e){if(seq!==state.loadSeq||state.detail!==detail)return;detail.ordersLoading=false;detail.ordersError='ORDER_DATABASE_UNAVAILABLE';renderDetails();if($('#route-hint'))$('#route-hint').textContent='请关联订单后再发送';}}
function renderWorkspace(){const d=state.detail;if(!d)return;const o=order(),m=lastInbound(),p=d.profile;$('.workspace').innerHTML=`<header class="customer-head">${avatar(d.customer.display_name||d.customer.email,'large')}<div class="customer-title"><h1>${esc(d.customer.display_name||d.customer.email.split('@')[0])}${p.vip?'<span class="vip">VIP</span>':''}<span id="customer-assignee" class="assignee-badge">${esc(assigneeName(d.work.assignee_id))}</span></h1><div class="customer-sub"><button type="button" class="customer-email-copy" id="customer-email-copy" title="点击复制邮箱">${esc(d.customer.email)}</button>${p.country?`<span class="country">${icon('globe')} ${esc(p.country)}</span>`:''}</div></div><div id="customer-top-labels" class="customer-top-labels"></div><div class="customer-actions"><button class="outline" id="mark-unread" aria-label="标记为未读">${icon('mail')}<span>标记为未读</span></button><button class="outline" id="copy-email" aria-label="复制邮箱">${icon('copy')}<span>复制邮箱</span></button><button class="primary" id="mark-done" aria-label="${d.work.status==='done'?'重新待办':'标记已处理'}">${icon('check')}<span>${d.work.status==='done'?'重新待办':'标记处理'}</span></button><button class="outline" id="classify" aria-label="修改邮件分类">${icon('tag')}<span>修改邮件分类</span></button><button class="outline" id="tag-customer" aria-label="添加/移除标签">${icon('tag')}<span>添加/移除标签</span></button><button class="outline" id="more" aria-label="更多操作">更多${icon('down')}</button></div></header><div id="more-slot"></div><div class="conversation-main">${o?`<div class="summary-grid"><div class="summary-card"><div class="product-placeholder" aria-label="暂无商品图片">${icon('box')}</div><div class="grow"><h3>订单 #${esc(o.order_number)} ${statusTag(o)}</h3><p class="truncate">${esc(o.local.product||o.shop_name)}</p><p class="muted">${esc(o.local.variant||'商品规格暂未同步')} ${o.local.product?'/ '+o.local.quantity:''}</p></div><div><p class="amount">${money(o)}</p><p class="muted">${esc((!o.payment_method||['none','unknown','null'].includes(o.payment_method.toLowerCase()))?'支付待核实':o.payment_method)}</p></div></div><div class="summary-card"><div class="grow"><small>物流单号</small><div class="tracking-number">${esc(o.shipments[0]?.tracking_number||'暂无物流单号')}${o.shipments.length>1?`<small> · 共 ${o.shipments.length} 个单号（含历史）</small>`:''}</div><div class="carrier-row"><span>${esc(o.shipments[0]?.carrier||'等待发货')}</span><button id="summary-tracking">查看物流</button></div></div></div></div>`:''}<section class="thread" id="thread" aria-label="往来邮件"></section><section id="assistant-slot"></section>${m?`<section class="composer" aria-label="回复编辑器"><div class="quick-phrases" id="quick-phrases"></div><div class="route-line"><span>${state.meta.demo?'演示保存':'发件邮箱'}</span><select id="reply-order" aria-label="本次回复订单"><option value="">${d.orders.length?'自动按店铺路由':'未关联订单'}</option>${d.orders.map(x=>`<option value="${x.id}" ${x.id===state.orderId?'selected':''}>${esc(x.order_number)}</option>`).join('')}</select><select id="reply-inbox" aria-label="本次发件邮箱"></select><small id="route-hint"></small></div><textarea id="reply" aria-label="回复内容" placeholder="请输入回复内容…"></textarea><div class="file-chips" id="files"></div><div class="composer-bottom"><button class="icon-btn" id="insert-smile" title="插入表情" aria-label="插入表情">${icon('smile')}</button><button class="icon-btn" id="attach" title="添加附件" aria-label="添加附件">${icon('paperclip')}</button><button class="icon-btn" id="attach-image" title="添加图片" aria-label="添加图片">${icon('image')}</button><button class="icon-btn" id="save-draft" title="保存草稿" aria-label="保存草稿">${icon('save')}</button><button class="icon-btn" id="signature" title="启用签名" aria-label="启用签名" aria-pressed="false">${icon('signature')}</button><span class="draft-state" id="draft-status" role="status" hidden></span><button class="primary" id="send" disabled>${state.meta.demo?'保存演示回复':'发送回复'} <small style="color:inherit">Ctrl + ↵</small></button></div><input type="file" id="file-input" multiple hidden></section>`:`<div class="no-data">${icon('mail')}<h2>该顾客还没有来信</h2><p>可以新建邮件主动联系，客户来信后即可在这里回复。<button class="soft" id="compose-customer">新建邮件</button></p></div>`}</div>`;
renderCustomerLabels();$('#classify').onclick=classifyMessage;$('#tag-customer').onclick=()=>customerTags();$('#copy-email').onclick=run(()=>copy(d.customer.email));$('#customer-email-copy').onclick=run(()=>copy(d.customer.email));$('#mark-unread').disabled=!!d.markingUnread||!d.messages.some(m=>m.direction==='inbound');$('#mark-unread').onclick=run(()=>markUnread());$('#mark-done').onclick=run(()=>markDone());renderMarkDone();$('#more').onclick=()=>{state.more=!state.more;renderMore();};if($('#summary-tracking'))$('#summary-tracking').onclick=()=>action('tracking');renderThread();renderAssistant();if(!m){if($('#compose-customer'))$('#compose-customer').onclick=()=>openCompose(d.customer.email);return;}
$('#reply').value=state.draft;$('#reply').oninput=e=>{resizeReply();updateTemplateRanges(state.draft,e.target.value);const range=signatureRangeAfterEdit(state.draft,e.target.value,replySignatures.get(state.id));if(range)replySignatures.set(state.id,range);else replySignatures.delete(state.id);signatureButton();state.draft=e.target.value;templateButtons();if(!sendingReplies.has(state.id))retryReplies.delete(state.id);state.draftVersion++;state.dirty=true;state.requestId=null;drafts.set(state.id,state.draft);$('#draft-status').hidden=true;$('#draft-status').textContent='正在编辑…';clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveDraft().catch(e=>toast(errorText(e))),900);};$('#reply').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();if(!$('#send').disabled)sendReply().catch(e=>toast(errorText(e)));}};
restoreSignature();$('#signature').onclick=run(toggleSignature);$('#save-draft').onclick=run(async()=>{await saveDraft(true);toast('草稿已保存');});$('#insert-smile').onclick=()=>insertText('🙂');$('#attach').onclick=()=>{$('#file-input').accept='';$('#file-input').click();};$('#attach-image').onclick=()=>{$('#file-input').accept='image/*';$('#file-input').click();};$('#file-input').onchange=run(e=>addFiles([...e.target.files]));$('#reply').onpaste=run(pasteReplyImages);$('#send').onclick=run(sendReply);renderQuickPhrases();$('#reply-order').onchange=run(async e=>{await saveDraft();state.orderId=e.target.value;state.requestId=null;renderDetails();await updateRoute();});$('#reply-inbox').onchange=run(()=>updateRoute($('#reply-inbox').value));updateRoute().catch(e=>toast(errorText(e)));renderFiles();lockSendingComposer();observeReplySize();}
let replySizeObserver;
function resizeReply(){
 const area=$('#reply');if(!area)return;
 const composer=area.closest('.composer'),main=area.closest('.conversation-main');
 const outerHeight=el=>{const css=getComputedStyle(el);return el.offsetHeight+(parseFloat(css.marginTop)||0)+(parseFloat(css.marginBottom)||0);};
 const overhead=outerHeight(composer)-area.offsetHeight;
 const others=[...main.children].filter(el=>el!==composer&&el.id!=='thread').reduce((n,el)=>n+outerHeight(el),0);
 const threadMin=parseFloat(getComputedStyle($('#thread')).minHeight)||100;
 const limit=Math.max(48,Math.min(window.innerHeight*2/3-overhead,main.clientHeight-others-overhead-threadMin-4));
 area.style.height='0px';
 const height=Math.min(Math.max(65,area.scrollHeight),limit);
 area.style.height=height+'px';area.style.overflowY=area.scrollHeight>height?'auto':'hidden';
}
function observeReplySize(){
 replySizeObserver?.disconnect();let width=0;
 replySizeObserver=new ResizeObserver(entries=>{const box=entries.find(e=>e.target.matches('.composer'));const next=box?.contentRect.width;if(entries.some(e=>!e.target.matches('.composer'))||next!==undefined&&next!==width){if(next!==undefined)width=next;resizeReply();}});
 for(const el of [$('.composer'),$('.conversation-main'),$('#assistant-slot'),$('.summary-grid')])if(el)replySizeObserver.observe(el);requestAnimationFrame(resizeReply);
}
window.addEventListener('resize',resizeReply);
document.addEventListener('click',e=>{if(state.more&&!e.target.closest('#more,.more-menu')){state.more=false;if($('#more-slot'))renderMore();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.more){state.more=false;if($('#more-slot'))renderMore();}});
const markingDone=new Map(),customerDraftSaves=new Map(),failedDraftSaves=new Set();
async function saveDraftBeforeSwitch(){const id=state.id,pending=saveDraft();if(markingDone.has(id)){void pending.catch(e=>toast(errorText(e)));return;}await pending;}
function renderMarkDone(){const d=state.detail,button=$('#mark-done');if(!d||!button)return;const pending=markingDone.has(d.customer.id),label=pending?'正在保存…':d.work.status==='done'?'重新待办':'标记处理';button.disabled=pending;button.setAttribute('aria-label',label);button.querySelector('span').textContent=label;}
function markDone(){const d=state.detail;if(!d)return Promise.resolve();const id=d.customer.id;if(markingDone.has(id))return markingDone.get(id);const status=d.work.status==='done'?'pending':'done',draftSave=saveDraft();const job=(async()=>{try{await draftSave;const result=await api('customers/'+id,{revision:d.work.revision,patch:{status}});state.listMutationVersion=(state.listMutationVersion||0)+1;d.work=result;if(state.detail?.customer.id===id)state.detail.work=result;const row=state.list?.rows.find(r=>r.id===id);if(row){row.status=result.status;row.revision=result.revision;if(state.filter==='done'&&result.status==='pending'){state.list.rows=state.list.rows.filter(r=>r.id!==id);state.list.total=Math.max(0,state.list.total-1);}renderList();}if(!row||state.filter==='done')void loadList({background:true});toast(result.status==='done'?'已标记处理完成':'已重新加入待办');}finally{markingDone.delete(id);if(state.detail?.customer.id===id)renderMarkDone();}})();markingDone.set(id,job);renderMarkDone();return job;}
async function markUnread(customerId=state.id){const d=customerId===state.id?state.detail:await api('desk/customers/'+customerId+'?orders=defer');if(!d||d.markingUnread)return;d.markingUnread=true;const button=state.detail===d?$('#mark-unread'):null;if(button)button.disabled=true;try{await d.readPromise?.catch(()=>{});const messageIds=d.messages.filter(m=>m.direction==='inbound').map(m=>m.id);if(!messageIds.length)return;await api('read',{messageIds,read:false});d.messages.filter(m=>m.direction==='inbound').forEach(m=>m.read=false);if(state.detail===d){state.more=false;renderMore();}await loadList();toast('已标记为未读');}finally{d.markingUnread=false;if(button?.isConnected)button.disabled=false;if(state.detail===d&&state.more)renderMore();}}
const orderRefreshPending=new Set();
async function refreshCustomerOrders(){
 const id=state.id,selected=order();if(!id||orderRefreshPending.has(id))return;if(!selected){toast('请先选择要更新的订单');return;}
 orderRefreshPending.add(id);renderMore();toast('正在更新订单 '+selected.order_number);
 try{await api('desk/order-refresh',{customerId:id,orderId:selected.id});
  if(state.id===id&&state.detail)await loadCustomerOrders(id,state.loadSeq,state.detail,customerController?.signal);
  if(state.id===id)toast('订单 '+selected.order_number+' 已更新');
 }finally{orderRefreshPending.delete(id);if(state.id===id&&state.more)renderMore();}
}
function renderMore(){const d=state.detail;$('#more-slot').innerHTML=state.more?`<div class="more-menu"><button id="refresh-orders" title="仅更新当前选中的这一笔订单">${icon('refresh')}更新订单信息</button><button id="edit-profile">${icon('user')}编辑顾客资料</button><button id="assign-agent">${icon('user')}分配客服</button>${state.meta.lanGuest?'':'<a href="'+appBase+'/accounts">'+icon('settings')+'邮箱账号管理</a>'}${state.meta.lanGuest&&!state.meta.switchUrl?'':'<a href="'+esc(state.meta.switchUrl||(state.meta.demo?'http://127.0.0.1:4175/':'http://127.0.0.1:4174/'))+'">'+icon('external')+(state.meta.demo?'查看业务数据副本':'返回演示工作台')+'</a>'}</div>`:'';if(!state.more)return;$('#refresh-orders').disabled=orderRefreshPending.has(state.id);$('#refresh-orders').innerHTML=icon('refresh')+(orderRefreshPending.has(state.id)?'正在更新订单…':'更新订单信息');$('#refresh-orders').onclick=run(refreshCustomerOrders);$('#edit-profile').onclick=editProfile;$('#assign-agent').onclick=assignAgent;}

function splitEmailQuote(value){const text=String(value||'').replace(/\r\n?/g,'\n'),lines=text.split('\n');let at=-1;
 for(let i=1;i<lines.length;i++){const sample=lines.slice(i,i+4).join(' ');if(/^(?:On\s.+\bwrote\s*:|Le\s.+\ba écrit\s*:|Am\s.+\bschrieb\b|El\s.+\bescribió\s*:|在.+写道\s*[:：])/i.test(sample.trim())&&lines.slice(i,i+7).some(l=>/^\s*>/.test(l))){at=i;break;}
 if(/^\s*-{2,}\s*(?:Original Message|原始邮件)\s*-{2,}/i.test(lines[i])){at=i;break;}
 if(/^\s*(?:From|发件人)\s*[:：]/i.test(lines[i])&&/(?:Sent|发送时间|Date)\s*[:：]/i.test(sample)&&/(?:To|收件人|Subject|主题)\s*[:：]/i.test(lines.slice(i,i+8).join(' '))){at=i;break;}}
 if(at<0){const first=lines.findIndex(l=>/^\s*>/.test(l));if(first>0&&lines.slice(first).every(l=>!l.trim()||/^\s*>/.test(l)))at=first;}
 if(at<0||!lines.slice(0,at).join('').trim())return{body:text,quote:''};return{body:lines.slice(0,at).join('\n'),quote:lines.slice(at).join('\n')};}
function emailParagraphs(value){let text=String(value||'').replace(/\r\n?/g,'\n').replace(/[\t ]+$/gm,'').replace(/\n[\t ]*\n(?:[\t ]*\n)+/g,'\n\n').trim();
 text=text.replace(/^[\t ]*([-•])[\t ]*\n(?:[\t ]*\n)*[\t ]*(?=\S)/gm,'$1 ');
 return text.split(/\n\s*\n/).filter(Boolean).map(block=>{const lines=block.split('\n'),flow=[];for(const line of lines){const prev=flow.at(-1)||'';if(prev.length>=45&&/[A-Za-z]/.test(prev)&&/^[A-Za-z*]/.test(line)&&!/^\s*(?:[-•]|\d+[.)])\s/.test(prev)&&!/^https?:\/\//i.test(prev))flow[flow.length-1]+=' '+line;else flow.push(line);}
 if(flow.every(l=>/^\s*[-•]\s+/.test(l)))return '<ul>'+flow.map(l=>'<li>'+esc(l.replace(/^\s*[-•]\s+/,''))+'</li>').join('')+'</ul>';
 return '<p>'+flow.map(esc).join('<br>')+'</p>';}).join('');}
function emailBody(value){const parts=splitEmailQuote(value);return '<div class="email-body" dir="auto">'+(emailParagraphs(parts.body)||'<p class="email-empty">此邮件无文字正文，请查看附件。</p>')+'</div>'+(parts.quote?'<details class="email-quote"><summary>查看引用的历史邮件</summary><div class="email-quote-body" dir="auto">'+esc(parts.quote.trim().replace(/\n[\t ]*\n(?:[\t ]*\n)+/g,'\n\n'))+'</div></details>':'');}
function threadEntries(d){const sent=new Set(d.outgoing.filter(m=>m.status==='accepted'&&m.from_address).map(m=>'<'+m.id+'@'+m.from_address.split('@')[1]+'>'));const seen=new Set();return [...d.messages.filter(m=>!(m.direction==='outbound'&&sent.has(m.rfc_message_id))).map(m=>({...m,entry:'message',at:m.sent_at})),...d.outgoing.map(m=>({...m,entry:'outgoing',at:m.created_at,direction:'outbound',body_text:m.body}))].sort((a,b)=>a.at.localeCompare(b.at)).filter(m=>{const key=m.rfc_message_id?m.direction+'|'+m.rfc_message_id:m.id;if(seen.has(key))return false;seen.add(key);return true;});}

function renderThread(preserve=false){const d=state.detail,thread=$('#thread'),scroll=thread.scrollTop;const expanded=new Set(Array.from(thread.querySelectorAll('details[open]')).map(n=>n.closest('[data-message-id]')?.dataset.messageId));const unique=threadEntries(d);let day='',subject='';thread.innerHTML=unique.map(m=>{
 const date=new Date(m.at).toLocaleDateString('zh-CN'),dateHtml=date!==day?'<div class="date-separator"><span>'+esc(date)+'</span></div>':'';day=date;
 const out=m.direction==='outbound',name=out?(m.actor_name||'客服'):(d.customer.display_name||d.customer.email),translation=state.translations.get(m.id);
 const topic=String(m.subject||'（无标题）').replace(/^(?:(?:re|fw|fwd|回复|答复)\s*[:：]\s*)+/i,'').trim(),showSubject=topic!==subject;subject=topic;
 return dateHtml+'<article class="message-row '+(out?'outbound':'inbound')+'" data-message-id="'+esc(m.id)+'">'+avatar(name,out?'agent':'')+'<div class="message-content"><div class="message-meta"><span class="message-role">'+(out?'客服回复':'客户来信')+'</span><span class="message-author" title="'+esc(m.from_address||name)+'">'+esc(name)+'</span><time datetime="'+esc(m.at)+'" title="'+esc(new Date(m.at).toLocaleString('zh-CN'))+'">'+esc(timeText(m.at))+'</time></div><div class="message-bubble">'+(showSubject?'<div class="message-subject">'+esc(topic)+'</div>':'')+emailBody(m.body_text)+((m.attachments||[]).length?'<div class="message-attachments" aria-label="邮件附件">'+m.attachments.map(a=>'<button class="message-attachment" data-attachment="'+esc(a.id)+'" data-outgoing="'+(a.outgoing?'true':'false')+'" data-filename="'+esc(a.filename)+'">'+icon('paperclip')+'<span>'+esc(a.filename)+'</span><small>'+Math.ceil(a.size_bytes/1024)+' KB</small></button>').join('')+'</div>':'')+'</div><div class="message-actions"><button data-copy-message="'+esc(m.id)+'">'+icon('copy')+'复制原文</button>'+(m.entry==='message'?'<button data-translate="'+esc(m.id)+'">'+icon('translate')+(translation?'收起译文':'翻译')+'</button>':'')+(out?'<span class="delivery-state">'+(m.failure?esc(m.failure.stageLabel+'：'+m.failure.reason+' '+(m.failure.response||''))+' · ':'')+(m.status==='demo'?'仅本机 · 演示回复':m.status==='accepted'?'邮件服务器已接收':m.status==='failed'?'发送失败':m.status==='unknown'?'结果未知，请核对':m.status==='sending'?'发送中…':'历史记录')+'</span>':'')+'</div>'+(translation?'<div class="translation"><strong>中文译文</strong>'+emailBody(translation)+'</div>':'')+'</div></article>';
 }).join('');if(preserve){thread.querySelectorAll('details').forEach(n=>{if(expanded.has(n.closest('[data-message-id]')?.dataset.messageId))n.open=true});thread.scrollTop=scroll;}else thread.scrollTop=thread.scrollHeight;
$$('[data-copy-message]').forEach(b=>b.onclick=run(()=>copy(unique.find(m=>m.id===b.dataset.copyMessage).body_text)));$$('[data-translate]').forEach(b=>b.onclick=run(async()=>{const id=b.dataset.translate;if(state.translations.has(id)){state.translations.delete(id);renderThread(true);return;}b.disabled=true;b.textContent='翻译中…';try{const result=await api('desk/translate',{messageId:id});state.translations.set(id,result.text);renderThread();}finally{b.disabled=false;if(b.isConnected)b.textContent='翻译';}}));$$('[data-attachment]').forEach(b=>b.onclick=run(()=>previewAttachment(b)));}
let assistantPoll;
async function loadAssistant(useAI,poll=false){const id=state.id;const node=$('#assistant-slot');if(!node)return;node.setAttribute('aria-busy','true');try{const result=await api('desk/assistant',{customerId:id,useAI,poll,messageId:state.assistant?.messageId});if(state.id===id){state.assistant=poll?{...state.assistant,...result}:result;renderAssistant();}}finally{node.removeAttribute('aria-busy');}}
function renderAssistant(){clearTimeout(assistantPoll);const slot=$('#assistant-slot');if(!slot)return;const a=state.assistant;if(!lastInbound()){slot.innerHTML='';return;}slot.innerHTML=`<div class="assistant"><div class="section-head"><h2>${icon('spark')}${a?.mode==='ai'?'AI 智能助手':'客服回复助手'} <small>${a?.mode==='ai'?'AI 草稿 · 人工确认':'AI 回复预生成'}</small></h2><div class="assistant-controls"><button id="refresh-assistant" title="重新分析" aria-label="重新分析">${icon('refresh')}</button>${state.meta.aiConfigured&&!state.meta.demo?'<button id="ai-generate">重新生成</button>':''}<button id="toggle-assistant" aria-label="${state.assistantOpen?'收起':'展开'}回复助手">${icon(state.assistantOpen?'close':'plus')}</button></div></div>${state.assistantOpen?`<div class="assistant-body"><div class="assistant-cell"><h3>${icon('paperclip')}问题分析</h3><div class="analysis-lines"><p>${icon('spark')}<span>客户问题：<strong>${esc(a?.issue||'正在分析…')}</strong></span></p><p>${icon('spark')}<span>物流状态：<strong>${esc(a?.logistics||'正在读取…')}</strong></span></p><p>${icon('spark')}<span>处理建议：<strong>${esc(a?.recommendation||'请核实订单信息')}</strong></span></p></div></div><div class="assistant-cell"><h3>${icon('book')}推荐回复</h3><div class="suggested-text">${esc(a?.text||(a?.replyStatus==='failed'?'生成失败，请点击重新生成重试。':a?.replyStatus==='manual'?'点击重新生成，AI 仅使用你有权限查看的邮件。':a?.replyStatus==='disabled'?'请在设置中启用 AI 回复。':'AI 正在后台生成回复，完成后会自动显示。'))}</div><div class="insert-row"><button class="primary" id="insert-suggestion" ${a?.text?'':'disabled'}>一键插入</button></div></div></div>`:''}</div>`;$('#toggle-assistant').onclick=()=>{state.assistantOpen=!state.assistantOpen;renderAssistant();};$('#refresh-assistant').onclick=run(()=>loadAssistant(false));if($('#ai-generate'))$('#ai-generate').onclick=run(()=>loadAssistant(true));if($('#insert-suggestion'))$('#insert-suggestion').onclick=()=>{if(state.assistant?.text)insertText(state.assistant.text);};if(a&&['pending','running','retry'].includes(a.replyStatus)){const id=state.id;assistantPoll=setTimeout(()=>{if(state.id===id)loadAssistant(false,true).catch(()=>{});},5000);}}
async function updateRoute(selected){const d=state.detail,m=lastInbound();if(!m||!$('#reply-inbox'))return;if(d.ordersLoading||d.ordersError){$('#send').disabled=true;$('#route-hint').textContent=d.ordersLoading?'正在核实订单…':'请关联订单后再发送';return;}const o=order(),shops=new Set(d.orders.map(x=>x.shop_id));const shop=o?.shop_id||(shops.size===1?[...shops][0]:null);const contacted=new Map();for(const x of d.messages.filter(x=>x.direction==='inbound')){if(!contacted.has(x.inbox_id)||x.sent_at>contacted.get(x.inbox_id))contacted.set(x.inbox_id,x.sent_at);}const choices=state.meta.accounts.inboxes.filter(i=>contacted.has(i.id)).sort((a,b)=>contacted.get(b.id).localeCompare(contacted.get(a.id))||a.id.localeCompare(b.id));const matched=shop?choices.filter(i=>i.shopIds.includes(shop)):[];const preferred=choices.length===1?choices:matched.length?matched:choices;const el=$('#reply-inbox');const previous=selected;el.innerHTML='<option value="">选择发件邮箱</option>'+choices.map(i=>`<option value="${i.id}">${esc(i.address)}</option>`).join('');el.value=choices.some(i=>i.id===previous)?previous:(preferred[0]?.id||'');const id=state.id;$('#send').disabled=true;try{const route=await api('reply-route',{messageId:m.id,orderId:state.orderId||undefined,inboxId:el.value||undefined});if(state.id!==id||!el.isConnected)return;$('#route-hint').textContent=state.meta.demo?'仅本机演示':route.smtpConfigured?'人工确认后发送':'尚未配置 SMTP';$('#send').disabled=assignmentBlocked()||sendingReplies.has(state.id)||(!state.meta.demo&&!route.smtpConfigured);}catch(e){if(state.id===id&&el.isConnected)$('#route-hint').textContent=errorText(e);}}
function insertText(text){if(sendingReplies.has(state.id))return toast('正在保存回复，请稍候。');const area=$('#reply');if(!area){toast('请先选择一封来信。');return;}const start=area.selectionStart,end=area.selectionEnd;const prefix=area.value?area.value.slice(0,start):'';const suffix=area.value.slice(end);area.value=prefix+text+suffix;area.dispatchEvent(new Event('input'));area.focus();area.selectionStart=area.selectionEnd=start+text.length;}
async function saveDraft(manualSave=false){clearTimeout(saveTimer);if(!state.detail||!state.dirty)return customerDraftSaves.get(state.id)||Promise.resolve();const id=state.id,d=state.detail,text=state.draft,version=state.draftVersion,statusSave=markingDone.get(id);drafts.set(id,text);state.dirty=false;const task=async()=>{try{await statusSave?.catch(()=>{});d.work=await api('customers/'+id,{revision:d.work.revision,patch:{draft:text},manualSave:manualSave===true});failedDraftSaves.delete(id);if(state.id===id&&state.draftVersion===version&&$('#draft-status'))$('#draft-status').textContent='草稿已保存';}catch(e){failedDraftSaves.add(id);if(state.id===id){state.dirty=true;if($('#draft-status')){$('#draft-status').hidden=false;$('#draft-status').textContent='保存失败 · 请重试';}}throw e;}};const pending=(customerDraftSaves.get(id)||Promise.resolve()).catch(()=>{}).then(task);customerDraftSaves.set(id,pending);return pending;}
async function addFiles(files){const total=[...state.files,...files];if(total.length>10||total.some(f=>f.size>10*1024*1024)||total.reduce((n,f)=>n+f.size,0)>15*1024*1024)throw Error('FILE_TOO_LARGE');state.files=total;retryReplies.delete(state.id);state.requestId=null;renderFiles();$('#file-input').value='';}
async function pasteReplyImages(e){
 if(sendingReplies.has(state.id)||!e.clipboardData)return;
 const clipboard=e.clipboardData;
 let files=Array.from(clipboard.items||[]).filter(item=>item.kind==='file'&&item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean);
 if(!files.length)files=Array.from(clipboard.files||[]).filter(file=>file.type.startsWith('image/'));
 if(!files.length)return;
 if(!clipboard.getData('text/plain'))e.preventDefault();
 await addFiles(files);
}
function renderFiles(){if(!$('#files'))return;$('#files').innerHTML=state.files.map((f,i)=>`<span class="file-chip">${icon('paperclip')}${esc(f.name)} · ${Math.ceil(f.size/1024)} KB<button data-remove-file="${i}" aria-label="移除 ${esc(f.name)}">${icon('close')}</button></span>`).join('');$$('[data-remove-file]').forEach(b=>b.onclick=()=>{state.files.splice(Number(b.dataset.removeFile),1);retryReplies.delete(state.id);state.requestId=null;renderFiles();});requestAnimationFrame(resizeReply);}
function updateRepliedRow(id,status){const row=state.list?.rows.find(r=>r.id===id);if(!row)return;row.status=status;if(status==='done')row.unreplied=0;const button=$$('[data-customer]').find(b=>b.dataset.customer===id);const tag=button?.querySelector('.tags .tag');if(tag){tag.className='tag '+(row.status==='done'?'green':row.unreplied?'red':'orange');tag.textContent=row.status==='done'?'已处理':row.unreplied?'未回复':'待处理';}}
const sendingReplies=new Map(), retryReplies=new Map();
function lockSendingComposer(){
 if(!sendingReplies.has(state.id))return;
 $$('.composer button,.composer select,.composer textarea,.composer input').forEach(el=>el.disabled=true);
 if($('#send'))$('#send').textContent='正在发送…';
}
function startSendTiming(kind,requestId){
 const started=performance.now();
 let submitted,received,status='error';
 return {
  submit(){submitted=performance.now();},
  receive(result){received=performance.now();status=result.status;},
  finish(){
   const ended=performance.now(),elapsedMs=ended-started;
   if(elapsedMs<=5000)return;
   const prepareMs=(submitted??ended)-started;
   const requestMs=submitted===undefined?0:(received??ended)-submitted;
   void api('desk/slow-send',{kind,requestId,status,elapsedMs,prepareMs,requestMs}).catch(()=>{});
  }
 };
}
async function sendReply(){
 const id=state.id;
 if(assignmentBlocked()||sendingReplies.has(id)||$('#send')?.disabled)return;
 if(!replyBody().trim()&&!state.files.length)return toast('请先输入回复内容或添加附件。');
 const job={requestId:state.requestId||requestUUID(),messageId:lastInbound().id,text:state.draft,orderId:state.orderId||undefined,inboxId:$('#reply-inbox').value||undefined,files:[...state.files],demo:state.meta.demo,assignment:state.detail?.assignment?{...state.detail.assignment}:undefined};
 const sendSelection=state.loadSeq;
 const timing=job.demo?null:startSendTiming('reply',job.requestId);
 state.requestId=job.requestId;sendingReplies.set(id,job);retryReplies.set(id,job);lockSendingComposer();
 try{
  await saveDraft();
  const attachments=await Promise.all(job.files.map(f=>new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(Error('附件读取失败'));r.onload=()=>resolve({name:f.name,data:String(r.result).split(',')[1]});r.readAsDataURL(f);}))); 
  const {requestId,messageId,text,orderId,inboxId,assignment}=job;
  timing?.submit();
  const result=await api(job.demo?'desk/send-demo':'send',{requestId,messageId,text,orderId,inboxId,attachments,assignment});
  timing?.receive(result);
  if(['demo','accepted'].includes(result.status)){
   retryReplies.delete(id);drafts.set(id,'');replySignatures.delete(id);replyTemplates.delete(id);
   if(state.id===id){state.dirty=false;state.draft='';state.files=[];state.requestId=null;}
   sendingReplies.delete(id);
   toast(result.status==='demo'?'演示回复已保存到本机，没有对外发送。':'邮件服务器已接收回复，实际送达需核对邮箱。');
   if(state.id===id&&state.loadSeq===sendSelection){
    void selectCustomer(id,false,true).catch(()=>{if(state.id===id&&state.loadSeq===sendSelection+1)toast('回复已保存，会话刷新失败，请重新打开查看。');});
   }
  }else toast((result.failure?result.failure.stageLabel+'：'+result.failure.reason+' '+(result.failure.response||'')+' ':'')+(result.status==='unknown'?'发送结果未知，请先核对已发送邮件；重复点击不会重新发信。':'发送失败，草稿已保留。'));
 }catch(error){if(error.message==='ASSIGNMENT_CHANGED'&&state.id===id)assignmentWatch.invalidate(id);throw error;}finally{
  timing?.finish();
  const pending=sendingReplies.get(id)===job;
  if(pending)sendingReplies.delete(id);
  if(pending&&state.id===id&&$('#send'))renderWorkspace();
 }
}
function refundEstimate(total,percent){if(!/^\d+(?:\.\d{1,2})?$/.test(String(total??''))||!/^\d+(?:\.\d{1,2})?$/.test(String(percent)))return null;const p=Number(percent);if(p<0||p>100)return null;const units=v=>{const [a,b='']=String(v).split('.');return BigInt(a)*100n+BigInt(b.padEnd(2,'0'));};const cents=(units(total)*units(percent)+5000n)/10000n;return String(cents/100n)+'.'+String(cents%100n).padStart(2,'0');}
function orderCandidateCard(d){const candidates=d.orderCandidates||[];if(!candidates.length)return '';return '<section class="detail-card"><h2>待确认订单</h2><p class="help">未自动关联，请核对订单和店铺后选择。</p><div style="display:grid;gap:8px;max-height:220px;overflow:auto">'+candidates.map(c=>'<div><strong>'+esc(c.order_number)+'</strong><p class="help">'+esc(c.shop_name)+' · '+esc(c.reason)+(c.shopMismatch?' · 与收件邮箱店铺不一致':'')+'</p><button class="soft" data-confirm-order="'+esc(c.id)+'" aria-label="确认关联订单 '+esc(c.order_number)+'">确认关联</button></div>').join('')+'</div></section>';}
function renderDetails(){stopAddressWatch();stopTrackingObservers();const d=state.detail;if(!d)return;const o=order();$('.details-panel').innerHTML=`<div class="detail-tabs"><button class="${state.detailTab==='order'?'active':''}" id="tab-order">${icon('box')}订单信息</button><button class="${state.detailTab==='tracking'?'active':''}" id="tab-tracking">物流信息</button><button class="icon-btn" id="close-details" style="margin-left:auto" aria-label="关闭详情">${icon('close')}</button></div>${orderCandidateCard(d)}${d.orders.length>1?`<select class="wide-order-select" id="detail-order" aria-label="查看关联订单">${!o?'<option value="">请选择订单</option>':''}${d.orders.map(x=>`<option value="${x.id}" ${x.id===o?.id?'selected':''}>${esc(x.order_number)} · ${esc(x.shop_name)}</option>`).join('')}</select>`:''}${!o?`<div class="no-data">${icon('box')}<h2>${d.ordersLoading?'正在查询订单…':d.ordersError?'请关联订单':d.orderCandidates?.length?'请确认本次来信的订单':'请关联订单'}</h2><p>${d.ordersLoading?'邮件已加载，可先阅读和编辑草稿。':d.ordersError?'可按订单号搜索并手动关联。':'可按订单号搜索并手动关联。'}</p><button class="soft" id="link-order">关联订单</button></div>`:state.detailTab==='tracking'?trackingCard(o,true):`<section class="detail-card"><dl class="order-fields"><dt>订单号</dt><dd><strong>${esc(o.order_number)}</strong><button id="copy-order" aria-label="复制订单号">${icon('copy')}</button></dd><dt>订单 ID</dt><dd><span>${esc(o.provider_id||'待核实')}</span>${o.provider_id?`<button id="copy-order-id" aria-label="复制订单 ID">${icon('copy')}</button>`:''}</dd><dt>订单状态</dt><dd>${statusTag(o)}</dd><dt>下单时间</dt><dd>${esc(fullTime(o.placed_at))}</dd><dt>发货时间</dt><dd title="已发货记录创建时间；分批发货显示首次时间">${o.shipped_at?esc(fullTime(o.shipped_at)):'暂无记录'}</dd><dt>支付方式</dt><dd>${esc((!o.payment_method||['none','unknown','null'].includes(o.payment_method.toLowerCase()))?'支付待核实':o.payment_method)}</dd><dt>运费</dt><dd class="amount">${money(o,o.local.shipping)}</dd><dt>总金额</dt><dd class="amount total">${money(o)}</dd><dt>退款金额</dt><dd class="amount">${money(o,o.refunded_amount)}</dd><dt>测算退款</dt><dd class="refund-estimate"><label><input id="refund-percent" type="number" min="0" max="100" step="0.01" placeholder="退款比例" aria-label="退款百分比">%</label><output id="refund-estimate" for="refund-percent" aria-live="polite">输入比例</output><small>原始总金额 × 退款比例，显示应退款金额，仅供参考</small></dd></dl></section>${trackingCard(o,false)}<section class="detail-card"><h2>收货地址 <small>· ${state.meta.demo?'演示资料':'修改后同步店匠'}</small></h2><button id="mabang-order-warning" class="soft" hidden></button><p id="address-request-summary" class="help" role="status"></p><div class="address-row">${avatar(o.local.recipient||d.customer.display_name,'agent')}<div><strong>${esc(o.local.recipient||d.customer.display_name)}</strong><br>${esc(o.local.phone||d.profile.phone||'电话暂无')}<br>${esc(o.local.address||d.profile.address||'收货地址尚未同步')}</div></div><div class="address-actions"><button class="soft" id="copy-address">复制</button><button class="soft" id="edit-address">修改收货地址</button></div></section>`}`;
$('#tab-order').onclick=()=>{state.detailTab='order';renderDetails();};$('#tab-tracking').onclick=()=>{state.detailTab='tracking';renderDetails();};if(o&&!state.meta.demo)watchAddress(o);$('#close-details').onclick=()=>{$('.app-shell').classList.remove('show-details');setMobile('thread');};if($('#detail-order'))$('#detail-order').onchange=run(async e=>{await saveDraft();state.orderId=e.target.value;renderDetails();if($('#reply-order'))$('#reply-order').value=state.orderId;await updateRoute();});if($('#link-order'))$('#link-order').onclick=linkOrder;document.querySelectorAll('[data-confirm-order]').forEach(b=>b.onclick=run(async()=>{const customerId=state.id,id=b.dataset.confirmOrder,candidate=d.orderCandidates.find(c=>c.id===id);b.disabled=true;try{await api('order-links',{customerId,orderId:id,messageId:candidate.messageId});if(state.id!==customerId)return;await selectCustomer(customerId,true);if(state.detail.orders.some(o=>o.id===id)){state.orderId=id;renderDetails();if($('#reply-order'))$('#reply-order').value=id;await updateRoute();}}finally{if(b.isConnected)b.disabled=false;}}));if(!o)return;
window.refreshMabangOrderBadge?.(o);if($('#copy-order-id'))$('#copy-order-id').onclick=run(()=>copy(o.provider_id));if($('#refund-percent'))$('#refund-percent').oninput=e=>{const value=refundEstimate(o.total_amount,e.target.value);$('#refund-estimate').textContent=value===null?(e.target.value?'请输入 0–100，最多两位小数':'输入比例'):money(o,value);};observeTracking();if($('#copy-virtual-progress'))$('#copy-virtual-progress').onclick=run(()=>copy(virtualProgressText(o.virtualProgress)));if($('#copy-order'))$('#copy-order').onclick=run(()=>copy(o.order_number));if($('#edit-product'))$('#edit-product').onclick=()=>editOrder('product');if($('#edit-address'))$('#edit-address').onclick=()=>editOrder('address');if($('#copy-address'))$('#copy-address').onclick=run(()=>copy([o.local.recipient||d.customer.display_name,o.local.phone||d.profile.phone,o.local.address||d.profile.address].filter(Boolean).join('\n')));if($('#view-all-tracking'))$('#view-all-tracking').onclick=()=>{state.detailTab='tracking';renderDetails();};if($('#copy-tracking'))$('#copy-tracking').onclick=run(()=>copy(o.shipments[0].tracking_number));}
let trackingScript;
function loadTrackingPlugin(){if(window.YQV5)return Promise.resolve();if(trackingScript)return trackingScript;trackingScript=new Promise((resolve,reject)=>{const script=document.createElement('script');const timer=setTimeout(()=>{script.remove();trackingScript=null;reject(Error('17TRACK 加载超时，请重试或在官网查询。'));},15000);script.src='https://www.17track.net/externalcall.js';script.async=true;script.onload=()=>{clearTimeout(timer);if(window.YQV5)resolve();else{trackingScript=null;reject(Error('17TRACK 插件暂时不可用。'));}};script.onerror=()=>{clearTimeout(timer);script.remove();trackingScript=null;reject(Error('17TRACK 加载失败，请重试或在官网查询。'));};document.head.appendChild(script);});return trackingScript;}
let trackingObserver=null;const trackingTimers=new Map();
function stopTrackingObservers(){trackingObserver?.disconnect();trackingObserver=null;for(const timer of trackingTimers.values())clearTimeout(timer);trackingTimers.clear();}
function observeTracking(){const nodes=$$('[data-inline-tracking]');if(!nodes.length)return;trackingObserver=new IntersectionObserver(entries=>{for(const entry of entries){const node=entry.target;if(!entry.isIntersecting){clearTimeout(trackingTimers.get(node));trackingTimers.delete(node);continue;}if(node.dataset.started||trackingTimers.has(node))continue;trackingTimers.set(node,setTimeout(()=>{trackingTimers.delete(node);if(!node.isConnected)return;node.dataset.started='true';loadInlineTracking(node);},350));}},{threshold:0.05});nodes.forEach(node=>trackingObserver.observe(node));}
async function loadInlineTracking(node){node.textContent='正在查询物流…';node.setAttribute('aria-busy','true');try{await loadTrackingPlugin();if(!node.isConnected)return;window.YQV5.trackSingle({YQ_ContainerId:node.id,YQ_Height:560,YQ_Fc:'0',YQ_Lang:'en',YQ_Num:node.dataset.inlineTracking});const frame=node.querySelector('iframe');if(frame){frame.title='17TRACK 物流查询结果';frame.addEventListener('load',()=>node.removeAttribute('aria-busy'),{once:true});}}catch(e){if(!node.isConnected)return;node.textContent=e.message+' ';node.removeAttribute('aria-busy');const button=document.createElement('button');button.type='button';button.className='soft';button.textContent='重试';button.onclick=()=>loadInlineTracking(node);node.appendChild(button);}}
function virtualProgressTime(at){if(!at)return 'Just now';const parts=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,timeZoneName:'short'}).formatToParts(new Date(at));const m=Object.fromEntries(parts.map(p=>[p.type,p.value]));return m.year+'-'+m.month+'-'+m.day+' '+m.hour+':'+m.minute+':'+m.second+' '+m.timeZoneName;}
function virtualProgressText(progress){return ['Order Progress',progress.events.length?progress.events.map(event=>[event.label,event.desc,'Completed '+virtualProgressTime(event.at)].join('\n')).join('\n\n'):'Order processing will begin shortly.','📦 Your order is being expedited.'].join('\n\n');}
function virtualProgressCard(o,full){const progress=o.virtualProgress;if(!progress?.simulated||(o.shipments||[]).some(s=>String(s.tracking_number||'').trim()))return '';return `<section class="detail-card virtual-progress"><h2>Order Progress</h2>${progress.events.length?`<ol class="timeline">${progress.events.map(event=>`<li><span lang="en">${esc(event.label)}</span><p lang="en">${esc(event.desc)}</p><time><span class="tag green">Completed</span> ${esc(virtualProgressTime(event.at))}</time></li>`).join('')}</ol>`:'<p class="muted" lang="en">Order processing will begin shortly.</p>'}<p class="muted" lang="en">📦 Your order is being expedited.</p><div class="address-actions"><button type="button" class="soft" id="copy-virtual-progress">复制全部进度</button></div></section>`;}
function trackingCard(o,full){return `<section class="detail-card"><div class="detail-head"><h2>物流信息</h2>${full?'':`<button id="view-all-tracking">查看全部</button>`}</div>${full?`<p class="muted" style="font-size:11px">${esc(o.shipments[0]?.carrier||'暂无承运商')}</p><div class="tracking-number">${esc(o.shipments[0]?.tracking_number||'暂无运单号')}${o.shipments.length?`<button id="copy-tracking" aria-label="复制物流单号">${icon('copy')}</button>`:''}</div>`:''}${!state.meta.demo?o.shipments.filter(x=>x.tracking_number).map(x=>`<div class="inline-tracking"><p class="tracking-number">${esc(x.tracking_number)} <small>${x.historical?'历史运单':'当前运单'}</small></p><div id="tracking-${requestUUID()}" data-inline-tracking="${esc(x.tracking_number)}" style="min-height:90px"><p class="muted">进入此区域后自动查询物流…</p></div><a href="https://t.17track.net/en#nums=${encodeURIComponent(x.tracking_number)}" target="_blank" rel="noopener noreferrer">在 17TRACK 官网打开</a>${trackingCaptureView(o,x.tracking_number)}</div>`).join(''):''}${o.tracking.length?`<ol class="timeline">${o.tracking.slice(0,full?100:4).map(t=>`<li><span>${esc(t.status)}</span><time>${esc(new Date(t.at).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}))}</time><p>${esc(t.location)}</p></li>`).join('')}</ol>`:`<div class="no-data" style="padding:17px 0">${icon('truck')}${o.shipments.length?'物流由 17TRACK 自动查询。':'订单暂无物流单号。'}</div>`}<p class="local-hint">${state.meta.demo?'示例物流轨迹，用于演示页面流程。':(o.source==='postgresql'?'订单来自外部数据库快照；运单号不代表实时物流轨迹。':'实时物流请通过 17TRACK 查询。')}</p></section>${virtualProgressCard(o,full)}`;}
async function copy(text){if(!text)return toast('暂无可复制内容');try{await navigator.clipboard.writeText(text);toast('已复制');}catch{modal('复制内容',`<p class="help">浏览器未允许自动复制，请选中下方内容手动复制。</p><textarea readonly aria-label="待复制内容">${esc(text)}</textarea>`);}}
function emptyCompose(to=''){return{to,inboxId:'',subject:'',text:'',files:[],payload:null,pending:false,result:null,error:'',signature:null};}
let composeDraft=emptyCompose(),composeDialog;const composeHeld=[];
function holdCompose(){composeHeld.push(composeDraft);composeDraft=emptyCompose();renderCompose();updateComposeButton();}
function composeFile(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({name:file.name,data:String(reader.result).split(',')[1]});reader.onerror=()=>reject(Error('附件读取失败，请重新添加。'));reader.readAsDataURL(file);});}
async function submitCompose(){
 const d=composeDraft;if(d.pending||d.result?.status==='accepted')return;const wasUncertain=!!d.payload;
 const requestId=d.payload?.requestId||requestUUID();
 const timing=startSendTiming(wasUncertain?'compose-status':'compose',requestId);
 d.pending=true;d.error='';renderCompose();updateComposeButton();
 try{
  if(!d.payload)d.payload={requestId,inboxId:d.inboxId,to:d.to,subject:d.subject,text:d.text,attachments:await Promise.all(d.files.map(composeFile))};
  timing.submit();
  const result=await api('compose',d.payload);timing.receive(result);d.result=result;
  if(result.status==='accepted'){toast('新邮件已由邮件服务器接收');}
  else if(result.status==='failed'){d.error=(result.failure?result.failure.stageLabel+'：'+result.failure.reason+' '+(result.failure.response||'')+' ':'')+'发送失败，内容已保留。';d.payload=null;}
  else if(result.status==='unknown'){d.error=(result.failure?result.failure.stageLabel+'：'+result.failure.reason+' ':'')+'发送结果尚未确认，请先核对发件箱。查询状态不会重复发送。';}
  else d.error='邮件仍在发送，可稍后查询状态。';
 }catch(e){d.error=errorText(e);if(!d.payload||(!wasUncertain&&['INVALID_EMAIL','INVALID_MAIL_SUBJECT','INVALID_REPLY_TEXT','INVALID_ATTACHMENT','ATTACHMENT_LIMIT','SMTP_CONFIG_REQUIRED','TEST_RECIPIENT_REQUIRED','MAILBOX_FORBIDDEN','REPLY_INBOX_REQUIRED','ACCOUNT_NOT_FOUND','INVALID_ACTOR','DEMO_EXTERNAL_DISABLED','INVALID_REQUEST_ID','BODY_TOO_LARGE'].includes(e.message))){d.payload=null;d.result=null;}else d.result={status:'unknown'};}
 finally{d.pending=false;renderCompose();updateComposeButton();timing.finish();}
}
function openCompose(to=''){
 if(state.meta.demo)return toast('演示模式不对外发送邮件。');
 if(!composeDraft.pending&&!composeDraft.payload&&!composeDraft.to)composeDraft.to=to;
 if(!composeDialog){composeDialog=document.createElement('dialog');composeDialog.className='compose-dialog';composeDialog.setAttribute('aria-label','新建邮件');document.body.append(composeDialog);}
 renderCompose();if(!composeDialog.open)composeDialog.showModal();
}
async function toggleComposeSignature(){
 const d=composeDraft;if(d.pending||d.payload)return;
 if(d.signature){const r=d.signature;if(d.text.slice(r.start,r.start+r.text.length)===r.text)d.text=d.text.slice(0,r.start)+d.text.slice(r.start+r.text.length);d.signature=null;renderCompose();return;}
 await refreshMeta();if(d!==composeDraft||d.pending||d.payload||d.signature)return;
 const signature=state.meta.signature?.text;if(!signature)return toast('尚未绑定客服代号，请联系管理员在设置 → 客服签名中绑定。');
 const start=d.text.length,text=(start?'\n\n':'')+signature;d.text+=text;d.signature={start,text};renderCompose();
}
function updateComposeButton(){const b=document.querySelector('[data-action="compose"]');if(b)b.innerHTML=icon('mail')+(composeDraft.pending?'新邮件发送中…':'新建邮件');}
function renderCompose(){
 if(!composeDialog)return;const d=composeDraft,accepted=d.result?.status==='accepted',locked=d.pending||!!d.payload;
 const choices=state.meta.accounts.inboxes;
 if(!d.inboxId&&choices.length)d.inboxId=choices[0].id;
 composeDialog.innerHTML=`<div class="dialog-head"><h2>新建邮件</h2><button type="button" class="icon-btn" id="compose-close" aria-label="关闭写信窗口">${icon('close')}</button></div><div class="dialog-body">${composeHeld.length?`<details class="compose-held"><summary>暂存待确认邮件（${composeHeld.length}）</summary>${composeHeld.map((x,i)=>`<button type="button" class="outline" data-compose-resume="${i}" ${d.pending?'disabled':''}>${esc(x.to)} · ${esc(x.subject)}</button>`).join('')}</details>`:''}${accepted?`<div class="compose-success" role="status"><span class="compose-success-icon">${icon('check')}</span><h3>邮件服务器已接收</h3><p>已发送至 ${esc(d.to)}，邮件已归入客户会话。</p></div><div class="form-actions"><button type="button" id="compose-another" class="outline">再写一封</button><button type="button" id="compose-view" class="primary">查看客户会话</button></div>`:`<form id="compose-form"><div class="compose-addresses"><label>发件邮箱<select name="inboxId" required ${locked?'disabled':''}>${choices.length?choices.map(i=>`<option value="${esc(i.id)}" ${i.id===d.inboxId?'selected':''}>${esc(i.address)}</option>`).join(''):'<option value="">没有可用的发件邮箱</option>'}</select></label><label>收件人<input name="to" type="email" placeholder="customer@example.com" maxlength="254" required value="${esc(d.to)}" ${locked?'disabled':''}></label></div><label>邮件标题<input name="subject" maxlength="500" placeholder="填写邮件标题" required value="${esc(d.subject)}" ${locked?'disabled':''}></label><label>邮件正文<textarea name="text" maxlength="50000" placeholder="填写要发送给客户的内容…" ${locked?'disabled':''}>${esc(d.text)}</textarea></label><div class="compose-files">${d.files.map((f,i)=>`<span class="compose-file">${icon('paperclip')}<span>${esc(f.name)}</span><button type="button" data-compose-remove="${i}" aria-label="移除附件 ${esc(f.name)}" ${locked?'disabled':''}>${icon('close')}</button></span>`).join('')}</div><div class="compose-attachment-row"><button type="button" class="outline" id="compose-attach" ${locked?'disabled':''}>${icon('paperclip')}添加附件</button><button type="button" class="outline" id="compose-signature" aria-pressed="${!!d.signature}" ${locked?'disabled':''}>${icon('signature')}${d.signature?'移除签名':'添加签名'}</button><small>最多 10 个附件，每个 10 MB，总计 15 MB</small><input type="file" id="compose-files" multiple hidden></div><p class="compose-status ${d.error?'compose-error':''}" role="status">${esc(d.pending?'正在发送，可关闭窗口继续处理其他客户。':d.error||(!choices.length?'请联系管理员配置发件邮箱或分配邮箱权限。':'关闭窗口保留本次内容；刷新页面前请先完成发送。'))}</p><div class="form-actions">${d.payload&&!d.pending?'<button type="button" class="outline" id="compose-hold">暂存并另写一封</button>':''}<button type="button" class="outline" id="compose-later">${d.pending?'后台继续发送':'暂时关闭'}</button><button class="primary" type="submit" ${d.pending||!choices.length?'disabled':''}>${d.pending?'正在发送…':d.payload?'查询发送状态':d.result?.status==='failed'?'重试发送':'发送邮件'}</button></div></form>`}</div>`;
 composeDialog.querySelectorAll('[data-compose-resume]').forEach(b=>b.onclick=()=>{const chosen=composeHeld.splice(Number(b.dataset.composeResume),1)[0];if(d.to||d.subject||d.text||d.files.length||d.payload)composeHeld.push(d);composeDraft=chosen;renderCompose();updateComposeButton();});
 composeDialog.querySelector('#compose-close').onclick=()=>composeDialog.close();
 if(accepted){composeDialog.querySelector('#compose-another').onclick=()=>{composeDraft=emptyCompose();renderCompose();};composeDialog.querySelector('#compose-view').onclick=async()=>{const id=d.result.customerId;composeDialog.close();composeDraft=emptyCompose();state.q='';state.filter='all';state.filters={label:'',agent:'',inbox:'',category:''};state.page=0;renderFilters();for(const key of ['global-search','mobile-search'])if($('#'+key))$('#'+key).value='';await loadList();await selectCustomer(id,true);};return;}
 const form=composeDialog.querySelector('#compose-form');
 form.oninput=form.onchange=()=>{if(locked)return;d.signature=signatureRangeAfterEdit(d.text,form.elements.text.value,d.signature);for(const key of ['to','subject','text','inboxId'])d[key]=form.elements[key].value;d.error='';d.result=null;const b=composeDialog.querySelector('#compose-signature');b.setAttribute('aria-pressed',String(!!d.signature));b.innerHTML=icon('signature')+(d.signature?'移除签名':'添加签名');};
 form.onsubmit=e=>{e.preventDefault();if(!locked){for(const key of ['to','subject','text','inboxId'])d[key]=form.elements[key].value;if(!d.text.trim()&&!d.files.length){d.error='请填写正文或添加附件。';renderCompose();return;}if(/[,;\r\n]/.test(d.to)){d.error='一次只能发送给一个客户邮箱。';renderCompose();return;}}submitCompose();};
 if(composeDialog.querySelector('#compose-hold'))composeDialog.querySelector('#compose-hold').onclick=holdCompose;
 composeDialog.querySelector('#compose-signature').onclick=()=>toggleComposeSignature().catch(e=>toast(errorText(e)));
 composeDialog.querySelector('#compose-later').onclick=()=>composeDialog.close();
 composeDialog.querySelector('#compose-attach').onclick=()=>composeDialog.querySelector('#compose-files').click();
 composeDialog.querySelector('#compose-files').onchange=e=>{const all=[...d.files,...e.target.files];if(all.length>10||all.some(f=>f.size>10*1024*1024)||all.reduce((n,f)=>n+f.size,0)>15*1024*1024){d.error='附件超过限制，请减少数量或大小。';}else{d.files=all;d.error='';}renderCompose();};
 composeDialog.querySelectorAll('[data-compose-remove]').forEach(b=>b.onclick=()=>{d.files.splice(Number(b.dataset.composeRemove),1);renderCompose();});
}

function modal(title,body){const dialog=$('#dialog');dialog.innerHTML=`<div class="dialog-head"><h2>${esc(title)}</h2><button class="icon-btn" id="close-dialog" aria-label="关闭对话框">${icon('close')}</button></div><div class="dialog-body">${body}</div>`;if(!dialog.open)dialog.showModal();$('#close-dialog').onclick=()=>dialog.close();return dialog;}
function formModal(title,body,onSubmit){modal(title,`<form id="edit-form" style="padding:0">${body}<p class="error-copy" id="form-error" role="alert"></p><div class="form-actions"><button type="button" id="cancel-form">取消</button><button class="primary" type="submit">保存</button></div></form>`);$('#cancel-form').onclick=()=>$('#dialog').close();$('#edit-form').onsubmit=async e=>{e.preventDefault();const form=e.target,button=form.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;try{const close=await onSubmit(new FormData(form));if(close!==false&&$('#edit-form')===form)$('#dialog').close();toast(close?.message||'已保存到本机');}catch(err){if($('#edit-form')===form&&$('#dialog').open)$('#form-error').textContent=errorText(err);else toast(errorText(err));}finally{button.disabled=false;}};}
function editProfile(){const d=state.detail,p=d.profile;formModal('顾客资料',`<p class="help">补充本机顾客资料，不会向顾客发送消息。</p><label>国家 / 地区<input name="country" maxlength="80" value="${esc(p.country||'')}"></label><label>联系电话<input name="phone" maxlength="80" value="${esc(p.phone||'')}"></label><label>地址备注<textarea name="address" maxlength="2000">${esc(p.address||'')}</textarea></label><label class="check-row"><input type="checkbox" name="vip" ${p.vip?'checked':''}>VIP 顾客</label>`,async f=>{await saveDraft();await api('desk/profile',{customerId:d.customer.id,country:f.get('country'),phone:f.get('phone'),address:f.get('address'),vip:f.has('vip')});state.detail=await api('desk/customers/'+d.customer.id);renderWorkspace();renderDetails();await loadList();});}
const addressStatusLabels={pending:'已入队，等待处理',processing:'正在向店匠保存并核对',succeeded:'已同步到店匠',failed:'修改未完成',conflict:'地址已变化，请重新核对',uncertain:'结果待确认，请勿重复提交'};
const addressActive=r=>['pending','processing','uncertain'].includes(r?.status);
let addressWatchTimer,addressWatchSeq=0;
function stopAddressWatch(){clearTimeout(addressWatchTimer);addressWatchSeq++;}
function watchAddress(o){
 stopAddressWatch();const seq=addressWatchSeq,customerId=state.id,slot=$('#address-request-summary');if(!slot||state.meta.demo||document.hidden)return;
 const current=()=>seq===addressWatchSeq&&slot.isConnected&&state.id===customerId&&order()?.id===o.id&&!document.hidden;
 async function poll(){try{const data=await api('desk/order',{action:'read-address',customerId,orderId:o.id});if(!current())return;const r=data.request;slot.textContent=r?'改址 #'+r.id+'：'+(addressStatusLabels[r.status]||r.status):'';if(r?.status==='succeeded'&&r.local){const changed=Object.keys(r.local).some(k=>o.local[k]!==r.local[k]);Object.assign(o.local,r.local);if(changed){renderDetails();return;}}if(addressActive(r))addressWatchTimer=setTimeout(poll,3000);}catch(e){if(current())slot.textContent='改址状态暂不可用，可点击修改收货地址重试。';}}
 poll();
}
window.addEventListener('pagehide',stopAddressWatch);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAddressWatch();else if($('#address-status-refresh'))$('#address-status-refresh').click();else if(order())watchAddress(order());});
function addressPatch(original,edited){const patch={};for(const [key,value]of Object.entries(edited))if(String(original[key]??'')!==value)patch[key]=value;return patch;}
async function editShopAddress(editAgain=false,conflictAddress=null){
 const customerId=state.id,o=order();if(!o)return;
 toast('正在读取订单地址与改址进度…');const data=await api('desk/order',{action:'read-address',customerId,orderId:o.id});
 if(state.id!==customerId||order()?.id!==o.id)return;
 stopAddressWatch();
 const storageKey='maildesk.address:'+data.actor+':'+o.shop_domain+':'+o.provider_id;
 let saved=null;try{saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');}catch{}
 const dialog=modal('修改收货地址 · 同步店匠','<div id="address-queue-view"></div>'),view=$('#address-queue-view');let timer,stopped=false;
 const alive=()=>!stopped&&view.isConnected&&dialog.open&&state.id===customerId&&order()?.id===o.id;
 dialog.addEventListener('close',()=>{stopped=true;clearTimeout(timer);if(state.id===customerId&&order()?.id===o.id)renderDetails();},{once:true});
 function forget(){sessionStorage.removeItem(storageKey);saved=null;}
 function remember(payload){sessionStorage.setItem(storageKey,JSON.stringify(payload));saved=payload;}
 function showStatus(r){
  if(!alive())return;clearTimeout(timer);
  if(!addressActive(r))forget();
  view.innerHTML=`<p role="status"><strong>${esc(addressStatusLabels[r.status]||r.status)}</strong></p><p class="help">请求 #${esc(r.id)} · ${esc(r.source||'maildesk')}</p>${r.error_message?`<p class="error-copy">${esc(r.error_message)}</p>`:''}${r.after_address_json?`<p>店匠返回地址：</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(['first_name','last_name','phone_area_code','phone','country','country_code','province','province_code','area','city','address','address1','company','zip'].filter(k=>r.after_address_json[k]).map(k=>k+': '+r.after_address_json[k]).join('\n'))}</pre>`:''}${r.status==='uncertain'?'<p class="help">后台会只读核验；不会自动再次修改。持续未确认请联系管理员。</p>':''}<div class="form-actions"><button id="address-status-refresh" class="soft">查询进度</button>${!addressActive(r)?'<button id="address-edit-again" class="primary">重新核对并编辑</button>':''}</div>`;
  if(r.status==='succeeded'&&r.local){Object.assign(o.local,r.local);renderDetails();stopAddressWatch();}
  async function poll(){if(!alive()||document.hidden)return;try{const result=await api('desk/order',{action:'address-status',customerId,orderId:o.id,requestId:r.id});if(alive())showStatus(result);}catch(e){if(alive()){toast(errorText(e));timer=setTimeout(poll,3000);}}}
  $('#address-status-refresh').onclick=poll;
  if($('#address-edit-again'))$('#address-edit-again').onclick=()=>{clearTimeout(timer);stopped=true;editShopAddress(true,r.status==='conflict'?r.after_address_json:null).catch(e=>toast(errorText(e)));};
  if(addressActive(r))timer=setTimeout(poll,3000);
 }
 async function submit(payload){
  if(!alive())return;view.querySelectorAll('button,input').forEach(el=>el.disabled=true);
  try{const r=await api('desk/order',payload);if(alive())showStatus(r);}
  catch(e){if(!alive())return;
   if(e.message==='active_address_request_exists'){try{const latest=await api('desk/order',{action:'read-address',customerId,orderId:o.id});if(alive()&&latest.request)return showStatus(latest.request);}catch{}}
   const uncertain=!['ORDER_ADDRESS_WINDOW_EXPIRED','ORDER_ADDRESS_TIME_UNKNOWN','invalid_address_field','invalid_address_payload','invalid_request_identity','idempotency_key_reused','store_unavailable','order_not_found','MAILBOX_FORBIDDEN','ADDRESS_QUEUE_CONFIG_REQUIRED'].includes(e.message);
   if(!uncertain)forget();
   view.innerHTML=`<p class="error-copy" role="alert">${esc(errorText(e))}</p><p class="help">${uncertain?'提交结果未确认。重试会使用同一请求编号和原始内容，不会创建第二次改址。':'未能提交，请重新核对地址。'}</p><button class="primary" id="address-retry">${uncertain?'重试同一请求':'重新读取并编辑'}</button>`;
   $('#address-retry').onclick=()=>{if(uncertain)submit(payload);else{stopped=true;editShopAddress(true).catch(e=>toast(errorText(e)));}};
  }
 }
 if(addressActive(data.request)){showStatus(data.request);return;}
 if(saved){view.innerHTML='<p>上次提交结果尚未确认，请使用原请求继续查询或重试。</p><button class="primary" id="address-resume">继续原请求</button>';$('#address-resume').onclick=()=>submit(saved);return;}
 if(data.request&&!editAgain){showStatus(data.request);return;}
 if(data.eligibility?.allowed===false){view.innerHTML=`<p class="error-copy" role="alert">${esc(errors[data.eligibility.error])}</p>`;return;}
 const expected=conflictAddress||data.address;
 const fields=[['first_name','名字'],['last_name','姓氏'],['phone_area_code','电话区号'],['phone','联系电话'],['country','国家名称'],['country_code','国家代码（如 US）',true],['province','省 / 州'],['province_code','省 / 州代码（如 CA）'],['city','城市',true],['zip','邮编'],['address','街道地址',true],['address1','公寓 / 楼层等补充地址'],['company','公司'],['area','地区']];
 view.innerHTML=`<p class="help">订单 ${esc(o.order_number)} · ${esc(o.shop_name)}。仅下单后 48 小时内且未发货、未取消、未完成的订单可申请；部分发货也不可修改。姓名至少填写一项，国家和省州名称需与代码一致。</p><form id="address-queue-form"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0 12px">${fields.map(([key,label,required])=>`<label>${label}${required?' *':''}<input name="${key}" maxlength="1000" ${required?'required':''} ${key==='country_code'?'pattern="[A-Za-z]{2}"':''} value="${esc(expected[key]||'')}"></label>`).join('')}</div><p class="error-copy" id="address-form-error" role="alert"></p><div class="form-actions"><button class="primary" type="submit">提交改址申请</button></div></form>`;
 $('#address-queue-form').onsubmit=async e=>{e.preventDefault();const edited=Object.fromEntries(new FormData(e.currentTarget));edited.country_code=edited.country_code.trim().toUpperCase();
  if(!edited.first_name.trim()&&!edited.last_name.trim()){$('#address-form-error').textContent='名字和姓氏至少填写一项。';return;}
  const patch=addressPatch(expected,edited);if(!Object.keys(patch).length){$('#address-form-error').textContent='地址没有变化。';return;}
  const payload={action:'update-address',customerId,orderId:o.id,expected,patch,idempotencyKey:requestUUID()};
  try{remember(payload);}catch{$('#address-form-error').textContent='浏览器无法保存请求编号，请启用会话存储后重试。';return;}
  await submit(payload);
 };
}
function editOrder(kind){if(kind==='address'&&!state.meta.demo)return editShopAddress().catch(e=>toast(errorText(e)));const o=order(),l=o.local;formModal(kind==='product'?'修改商品规格备注':'修改收货地址备注',`<p class="help">仅保存本机备注，不会修改店铺订单或通知仓库。实际变更需到店铺核实处理。</p>${kind==='product'?`<label>商品名称<input name="product" maxlength="300" value="${esc(l.product||'')}"></label><label>规格 / 颜色 / 尺码<input name="variant" maxlength="300" value="${esc(l.variant||'')}"></label>`:`<label>收货人<input name="recipient" maxlength="300" value="${esc(l.recipient||state.detail.customer.display_name)}"></label><label>联系电话<input name="phone" maxlength="300" value="${esc(l.phone||'')}"></label><label>完整地址<textarea name="address" maxlength="2000">${esc(l.address||'')}</textarea></label>`}`,async f=>{await api('desk/order',{orderId:o.id,...Object.fromEntries(f)});Object.assign(l,Object.fromEntries(f));renderDetails();});}
function assignAgent(){const d=state.detail;formModal('分配客服',`<label>负责人<select name="staff"><option value="">未分配</option>${state.meta.staff.map(s=>`<option value="${s.id}" ${s.id===d.work.assignee_id?'selected':''}>${esc(s.display_name)}</option>`).join('')}</select></label>`,async f=>{await saveDraft();d.work=await api('customers/'+d.customer.id,{revision:d.work.revision,patch:{assigneeId:f.get('staff')||null}});if(state.detail===d&&$('#customer-assignee'))$('#customer-assignee').textContent=assigneeName(d.work.assignee_id);await loadList();});}
function classifyMessage(){const m=lastInbound();if(!m)return toast('该顾客没有可分类的来信。');formModal('修改最新来信分类',`<label>业务分类<select name="category" id="class-category">${Object.keys(state.meta.taxonomy).map(c=>`<option ${m.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>细分分类<select name="subcategory" id="class-subcategory"></select></label>`,async f=>{await api('classify',{messageId:m.id,category:f.get('category'),subcategory:f.get('subcategory')});m.category=f.get('category');m.subcategory=f.get('subcategory');await loadList();await loadAssistant(false);});const update=()=>{$('#class-subcategory').innerHTML=state.meta.taxonomy[$('#class-category').value].map(c=>`<option ${c===m.subcategory?'selected':''}>${esc(c)}</option>`).join('');};$('#class-category').onchange=update;update();}
function customerTags(selected){if(!state.detail)return toast('请先选择顾客。');const d=state.detail;const selectedIds=Array.isArray(selected)?selected:d.labels.map(l=>l.id);formModal('顾客标签',`<div class="tag-options">${state.meta.labels.map(t=>`<label><input type="checkbox" name="labels" value="${t.id}" ${selectedIds.includes(t.id)?'checked':''}><span class="tag ${esc(t.color)}" ${labelStyle(t.color)}>${esc(t.name)}</span></label>`).join('')}</div><button type="button" class="soft" id="create-customer-label" style="margin-top:16px">${icon('plus')}创建标签</button><p class="help" style="margin-top:10px">勾选需要添加的标签，取消勾选可移除。</p>`,async f=>{const ids=f.getAll('labels');await api('customer-labels',{customerId:d.customer.id,labelIds:ids});d.labels=state.meta.labels.filter(l=>ids.includes(l.id));if(state.detail?.customer.id===d.customer.id){state.detail.labels=d.labels;renderCustomerLabels();}const row=state.list?.rows.find(c=>c.id===d.customer.id);if(row){row.labels=d.labels;renderList();}if(state.filters.label)void loadList();});$('#create-customer-label').onclick=()=>{const selected=Array.from(new FormData($('#edit-form')).getAll('labels'));labelManager(id=>customerTags(id?[...selected,id]:selected));};}
function labelStyle(color){if(!/^#[0-9a-f]{6}$/i.test(color||''))return'';const channels=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);const luminance=channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;return`style="background:${color};color:${luminance>.179?'#111111':'#ffffff'}"`;}
function labelLibrary(){
 modal('标签管理',`<button type="button" class="soft" id="new-library-label">${icon('plus')}创建标签</button><h3 class="label-library-title">已创建标签（${state.meta.labels.length}）</h3><div class="label-library">${state.meta.labels.map(t=>`<span class="tag ${esc(t.color)}" ${labelStyle(t.color)}>${esc(t.name)}</span>`).join('')||'<p class="help">暂无标签，点击上方按钮创建。</p>'}</div>`);
 $('#new-library-label').onclick=()=>labelManager(()=>labelLibrary());
}
function labelManager(onCreated){const colors=['#e5e5e5','#f8b6a6','#f8d2a0','#fff575','#d7efaf','#c5e4f9','#decdef','#f4d0e5','#bfbfbf','#e97962','#efb366','#f6e35b','#b8dd7b','#91c9ed','#bc9bda','#e399c4','#858585','#cf202a','#dc8e29','#d3c244','#8cbe44','#60a7d9','#9971c1','#c2649d','#151515','#a50000','#aa5800','#a4932d','#538c24','#3579b1','#77469d','#9c2d74'];formModal('创建标签',`<label>标签名称<input name="name" maxlength="80" required placeholder="标签名称" autocomplete="off"></label><fieldset class="label-palette"><legend>标签颜色</legend><div class="label-swatches">${colors.map((color,i)=>`<label class="label-swatch" title="${color}"><input type="radio" name="color" value="${color}" aria-label="颜色 ${color}" ${i===13?'checked':''}><span ${labelStyle(color)}>${icon('check')}</span></label>`).join('')}</div></fieldset>`,async f=>{const result=await api('labels',{name:f.get('name'),color:f.get('color'),tone:'light'});await refreshMeta();renderFilters();if(typeof onCreated==='function'){$('#dialog').classList.remove('label-create-dialog');onCreated(result.id);return false;}});const dialog=$('#dialog');dialog.classList.add('label-create-dialog');dialog.addEventListener('close',()=>dialog.classList.remove('label-create-dialog'),{once:true});if(typeof onCreated==='function')$('#cancel-form').onclick=()=>{dialog.classList.remove('label-create-dialog');onCreated();};}

async function refreshMeta({deferShops=false}={}){state.meta=await api('desk/meta'+(deferShops?'?shops=cached':''));}
const templateVariables=[['name','顾客姓名'],['email','顾客邮箱'],['order','订单号'],['tracking_number','物流单号'],['carrier','承运商'],['tracking_url','17TRACK 查询链接'],['tracking_info','物流详情（Copy Details）'],['shop','店铺名称']];
function templateTrackingDetails(selectedOrder){
 const numbers=[...new Set((selectedOrder?.shipments||[]).map(s=>String(s.tracking_number||'').toUpperCase()).filter(Boolean))];
 const captures=numbers.map(number=>(selectedOrder?.trackingCaptures||[]).find(c=>c.number===number&&c.copy_details&&Date.now()-Date.parse(c.captured_at)<86400000));
 if(numbers.length&&captures.every(Boolean))return captures.map(c=>c.copy_details).join('\n\n');
 if(captures.some(Boolean))return '';
 return (selectedOrder?.tracking||[]).map(x=>[x.at,x.status,x.location].filter(Boolean).join(' · ')).join('\n');
}
function templateValues(detail,selectedOrder){const shipments=(selectedOrder?.shipments||[]).filter(x=>!x.historical);return{name:detail?.customer.display_name||'customer',email:detail?.customer.email||'',order:selectedOrder?.order_number||'',order_number:selectedOrder?.order_number||'',tracking_number:[...new Set(shipments.map(x=>x.tracking_number).filter(Boolean))].join(', '),carrier:[...new Set(shipments.map(x=>x.carrier).filter(Boolean))].join(', '),tracking_url:shipments.filter(x=>x.tracking_number).map(x=>'https://t.17track.net/en#nums='+encodeURIComponent(x.tracking_number)).join('\n'),tracking_info:templateTrackingDetails(selectedOrder),shop:selectedOrder?.shop_name||''};}
function fillTemplate(body,values){const missing=[];const text=body.replace(/\{([^{}]+)\}/g,(match,key)=>{if(!Object.hasOwn(values,key)||!values[key]){missing.push(key);return match;}return String(values[key]);});return{text,missing:[...new Set(missing)]};}
const replyTemplates=new Map();
function updateTemplateRanges(previous,next){
 const ranges=replyTemplates.get(state.id);if(!ranges)return;
 for(const [id,range] of ranges){const updated=signatureRangeAfterEdit(previous,next,range);if(updated&&next.slice(updated.start,updated.start+updated.text.length)===updated.text)ranges.set(id,updated);else ranges.delete(id);}
}
function templateButtons(){
 const ranges=replyTemplates.get(state.id);
 for(const el of document.querySelectorAll('#quick-phrases [data-phrase]')){const range=ranges?.get(el.dataset.phrase),active=!!range&&state.draft.slice(range.start,range.start+range.text.length)===range.text;el.classList.toggle('phrase-active',active);(el.matches('button')?el:el.querySelector('button'))?.setAttribute('aria-pressed',String(active));}
}
function insertTemplate(id){
 if(sendingReplies.has(state.id)){toast('正在保存回复，请稍候。');return false;}
 const area=$('#reply');if(!area||!lastInbound()){toast('请先选择有来信的顾客。');return false;}
 const ranges=replyTemplates.get(state.id)||new Map(),range=ranges.get(id);
 if(range&&area.value.slice(range.start,range.start+range.text.length)===range.text){
  ranges.delete(id);area.value=area.value.slice(0,range.start)+area.value.slice(range.start+range.text.length);area.dispatchEvent(new Event('input'));area.focus();area.setSelectionRange(range.start,range.start);templateButtons();return true;
 }
 const t=state.meta.templates.find(t=>t.id===id);if(!t)return false;
 const result=fillTemplate(t.body,templateValues(state.detail,order()));if(result.missing.length){toast('缺少模板数据：'+result.missing.map(k=>templateVariables.find(v=>v[0]===k)?.[1]||k).join('、')+'。请核实资料或修改模板后再插入。');return false;}
 const start=area.selectionStart;insertText(result.text);ranges.set(id,{start,text:result.text});replyTemplates.set(state.id,ranges);templateButtons();return true;
}

let phraseObserver,phraseEvents,phraseScroll,phraseOrderPending=null,phraseOrderSaving=false,phraseOrderTimer;
async function savePhraseOrder(ids){
 phraseOrderPending=[...ids];if(phraseOrderSaving)return;phraseOrderSaving=true;
 try{while(phraseOrderPending){const next=phraseOrderPending;phraseOrderPending=null;try{await api('desk/template-order',{ids:next});if(!phraseOrderPending&&!phraseOrderTimer)toast('话术排序已保存');}catch(e){if(!phraseOrderPending)toast('排序暂未保存，可继续调整后重试：'+errorText(e));}}}finally{phraseOrderSaving=false;}
}
function createPhraseAutoScroll(element){
 let frame=null,speed=0,last=0;
 const stop=()=>{if(frame!==null)cancelAnimationFrame(frame);frame=null;speed=0;last=0;};
 const tick=at=>{frame=null;if(!element.isConnected||!speed)return stop();const elapsed=last?Math.min(32,at-last):16;last=at;element.scrollTop+=speed*elapsed/16;frame=requestAnimationFrame(tick);};
 const update=(x,y)=>{const r=element.getBoundingClientRect(),edge=Math.min(48,r.height/3);if(x<r.left||x>r.right||y<r.top||y>r.bottom)return stop();speed=y<r.top+edge?-12*(1-(y-r.top)/edge):y>r.bottom-edge?12*(1-(r.bottom-y)/edge):0;if(!speed)return stop();if(frame===null)frame=requestAnimationFrame(tick);};
 return{update,stop};
}
function orderedTemplates(){const rank=new Map((state.meta.templateOrder||[]).map((id,i)=>[id,i]));return [...state.meta.templates].sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));}
function renderQuickPhrases(){
 phraseObserver?.disconnect();phraseScroll?.stop();phraseEvents?.abort();phraseEvents=new AbortController();
 const bar=$('#quick-phrases');if(!bar)return;
 let dragging=null,suppressClick=false,closeTimer;
 const templates=()=>orderedTemplates();
 const button=t=>`<button type="button" class="phrase-choice" draggable="true" data-phrase="${esc(t.id)}" title="${esc(t.title)} · 拖动排序，Alt + 左右方向键调整">${esc(t.title)}</button>`;
 bar.innerHTML=`<div class="phrase-inline">${templates().map(button).join('')}</div><button type="button" class="phrase-more" aria-expanded="false" aria-controls="phrase-drawer">更多模板</button><div id="phrase-drawer" class="phrase-drawer" popover="manual" role="region" aria-label="选择话术"><div class="phrase-drawer-head"><strong>全部话术</strong><span>拖动排序 · 仅对自己生效</span><button type="button" class="phrase-close" aria-label="关闭话术抽屉">关闭</button></div><div class="phrase-drawer-list">${templates().map(t=>`<div class="phrase-entry" draggable="true" data-phrase="${esc(t.id)}"><button type="button" class="phrase-use"><strong>${esc(t.title)}</strong><span>${esc(t.body)}</span></button></div>`).join('')||'<p>暂无话术，可在话术库新建。</p>'}</div><button type="button" class="phrase-manage">管理话术库</button></div>`;
 const inline=bar.querySelector('.phrase-inline'),more=bar.querySelector('.phrase-more'),drawer=bar.querySelector('.phrase-drawer');
 phraseScroll=createPhraseAutoScroll(drawer.querySelector('.phrase-drawer-list'));
 const isOpen=()=>drawer.matches(':popover-open');
 const close=()=>{phraseScroll.stop();clearTimeout(closeTimer);if(isOpen())drawer.hidePopover();more.setAttribute('aria-expanded','false');};
 const position=()=>{const r=bar.getBoundingClientRect();drawer.style.width=Math.min(560,window.innerWidth-24)+'px';drawer.style.maxHeight=Math.max(120,Math.min(380,r.top-16))+'px';drawer.style.left=Math.max(12,Math.min(r.right-drawer.offsetWidth,window.innerWidth-drawer.offsetWidth-12))+'px';drawer.style.top=Math.max(8,r.top-drawer.offsetHeight-4)+'px';};
 const open=()=>{clearTimeout(closeTimer);if(!isOpen())drawer.showPopover();more.setAttribute('aria-expanded','true');position();};
 const layout=()=>{const buttons=[...inline.children];buttons.forEach(b=>b.hidden=false);more.hidden=false;const widths=buttons.map(b=>b.getBoundingClientRect().width);const total=widths.reduce((a,b)=>a+b,0)+Math.max(0,widths.length-1)*4;const available=bar.clientWidth;const overflow=total>available;more.hidden=!overflow&&buttons.length>0;let used=0;const limit=available-(more.hidden?0:more.getBoundingClientRect().width+4);let full=false;buttons.forEach((b,i)=>{const next=used+(i?4:0)+widths[i];if(full||next>limit){b.hidden=true;full=true;}else used=next;});if(isOpen())position();};
 const reorder=(from,to)=>{if(from===to)return;const ids=templates().map(t=>t.id);if(!ids.includes(from)||!ids.includes(to))return;const fromIndex=ids.indexOf(from),toIndex=ids.indexOf(to);[ids[fromIndex],ids[toIndex]]=[ids[toIndex],ids[fromIndex]];state.meta.templateOrder=ids;arrange();clearTimeout(phraseOrderTimer);phraseOrderTimer=setTimeout(()=>{phraseOrderTimer=null;void savePhraseOrder(ids);},180);};
 const arrange=()=>{const list=templates();for(const container of [inline,drawer.querySelector('.phrase-drawer-list')]){const nodes=new Map([...container.children].map(el=>[el.dataset.phrase,el]));let cursor=container.firstElementChild;for(const t of list){const item=nodes.get(t.id);if(!item)continue;if(item!==cursor)container.insertBefore(item,cursor);cursor=item.nextElementSibling;}}layout();};
 more.onpointerenter=e=>{if(e.pointerType!=='touch')open();};more.onclick=open;more.onfocus=open;
 for(const el of [more,drawer]){el.onpointerenter=()=>clearTimeout(closeTimer);el.onpointerleave=()=>{closeTimer=setTimeout(()=>{if(!drawer.contains(document.activeElement)&&!dragging)close();},250);};}
 // Opening on hover must survive the pointer crossing the small gap to the drawer.
 more.onpointerenter=e=>{clearTimeout(closeTimer);if(e.pointerType!=='touch')open();};
 drawer.querySelector('.phrase-close').onclick=()=>{close();};drawer.querySelector('.phrase-manage').onclick=()=>{close();templateLibrary();};
 bar.onclick=e=>{if(suppressClick)return;const item=e.target.closest('[data-phrase]');if(item&&insertTemplate(item.dataset.phrase))close();};
 bar.ondragstart=e=>{const item=e.target.closest('[data-phrase]');if(!item){e.preventDefault();return;}dragging=item.dataset.phrase;suppressClick=true;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragging);};
 bar.ondragover=e=>{if(!dragging)return;const item=e.target.closest('[data-phrase]');if(item){e.preventDefault();e.dataTransfer.dropEffect='move';bar.querySelectorAll('.phrase-drop').forEach(n=>n.classList.remove('phrase-drop'));item.classList.add('phrase-drop');}if(e.target===more)open();};
 bar.ondrop=e=>{const target=e.target.closest('[data-phrase]');if(!dragging||!target)return;e.preventDefault();reorder(dragging,target.dataset.phrase);finishDrag();};
 const finishDrag=()=>{phraseScroll.stop();dragging=null;bar.querySelectorAll('.phrase-drop').forEach(n=>n.classList.remove('phrase-drop'));setTimeout(()=>suppressClick=false,0);};
 bar.ondragend=finishDrag;
 document.addEventListener('dragover',e=>{if(dragging&&isOpen()){phraseScroll.update(e.clientX,e.clientY);if(drawer.contains(e.target))e.preventDefault();}},{signal:phraseEvents.signal});
 document.addEventListener('dragend',finishDrag,{signal:phraseEvents.signal});
 document.addEventListener('drop',()=>phraseScroll.stop(),{signal:phraseEvents.signal});
 bar.onkeydown=e=>{if(e.key==='Escape'){close();more.focus();close();return;}const item=e.target.closest('[data-phrase]');if(item&&e.altKey&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const ids=templates().map(t=>t.id),delta=['ArrowRight','ArrowDown'].includes(e.key)?1:-1,target=ids[ids.indexOf(item.dataset.phrase)+delta];if(target)reorder(item.dataset.phrase,target);}};
 document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))close();},{signal:phraseEvents.signal});
 window.addEventListener('resize',layout,{signal:phraseEvents.signal});phraseObserver=new ResizeObserver(layout);phraseObserver.observe(bar);layout();templateButtons();
}

function templateLibrary(){modal('回复话术库',`<p class="help">支持顾客、订单、物流单号、承运商、查询链接及已有轨迹变量，可在编辑时点击插入。内容取自当前选中的订单，发送前请确认。</p><button class="soft" id="new-template" style="margin-bottom:14px">${icon('plus')}新建话术</button><div class="template-list">${state.meta.templates.map(t=>`<div class="template-entry"><h3>${esc(t.title)}</h3><p>${esc(t.body)}</p><div class="actions"><button data-delete-template="${esc(t.id)}" class="delete-template">删除</button><button data-edit-template="${t.id}">编辑</button><button class="soft" data-use-template="${t.id}">插入回复</button></div></div>`).join('')||'<p class="help">还没有话术，先创建一条。</p>'}</div>`);$('#new-template').onclick=()=>editTemplate();$$('[data-delete-template]').forEach(b=>b.onclick=()=>deleteTemplate(b.dataset.deleteTemplate));$$('[data-edit-template]').forEach(b=>b.onclick=()=>editTemplate(b.dataset.editTemplate));$$('[data-use-template]').forEach(b=>b.onclick=()=>{if(!lastInbound())return toast('请先选择有来信的顾客。');if(insertTemplate(b.dataset.useTemplate))$('#dialog').close();});}
function deleteTemplate(id){
 const t=state.meta.templates.find(t=>t.id===id);if(!t)return;
 modal('删除话术',`<p>确定删除“${esc(t.title)}”吗？</p><p class="help">此话术将从共享话术库移除，已插入回复框的内容会保留。</p><p class="error-copy" id="delete-template-error" role="alert"></p><div class="form-actions"><button type="button" id="cancel-template-delete">取消</button><button type="button" class="primary" id="confirm-template-delete">确认删除</button></div>`);
 $('#cancel-template-delete').onclick=templateLibrary;
 $('#confirm-template-delete').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{await api('templates',{action:'delete',id});state.meta.templates=state.meta.templates.filter(t=>t.id!==id);state.meta.templateOrder=(state.meta.templateOrder||[]).filter(x=>x!==id);if(phraseOrderPending)phraseOrderPending=phraseOrderPending.filter(x=>x!==id);if(phraseOrderTimer){clearTimeout(phraseOrderTimer);phraseOrderTimer=null;}for(const ranges of replyTemplates.values())ranges.delete(id);if($('#quick-phrases'))renderQuickPhrases();templateLibrary();toast('话术已删除');}catch(err){$('#delete-template-error').textContent=errorText(err);button.disabled=false;}};
}
function editTemplate(id){const t=state.meta.templates.find(t=>t.id===id)||{};formModal(id?'编辑话术':'新建话术',`<label>标题<input name="title" required maxlength="100" value="${esc(t.title||'')}"></label><label>关键词<input name="keywords" required maxlength="300" value="${esc(t.keywords||'')}"></label><label>回复内容<textarea name="body" required maxlength="20000">${esc(t.body||'')}</textarea></label><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">${templateVariables.map(([key,label])=>`<button type="button" class="soft" data-template-variable="${key}" title="{${key}}">${label}</button>`).join('')}</div><p class="help">点击变量插入到光标位置。{tracking_info} 使用系统已保存的物流详情；右侧 17TRACK 显示不等于已保存。尚未保存时，可点击 17TRACK 的 Copy Details，将原文粘贴到回复框。</p>`,async f=>{await api('templates',{...Object.fromEntries(f),...(id?{id}:{})});await refreshMeta();if(state.detail){await saveDraft();renderWorkspace();}});$$('[data-template-variable]').forEach(b=>b.onclick=()=>{const input=$('#dialog textarea[name=body]');input.setRangeText('{'+b.dataset.templateVariable+'}',input.selectionStart,input.selectionEnd,'end');input.focus();});}
function linkOrder(){
 const d=state.detail,current=order(),messageId=lastInbound()?.id;
 modal('关联店铺订单','<label>添加方式<select id="order-search-mode"><option value="order">订单号 / 顾客邮箱</option><option value="tracking">物流单号</option></select></label><label><span id="order-search-label">搜索订单号或顾客邮箱</span><input id="order-search" placeholder="输入订单号或顾客邮箱…"></label><div id="order-results"></div>');
 const input=$('#order-search'),mode=$('#order-search-mode'),slot=$('#order-results');let timer,seq=0;
 function schedule(){clearTimeout(timer);const request=++seq,term=input.value.trim(),tracking=mode.value==='tracking';slot.innerHTML='';if(!term)return;timer=setTimeout(run(async()=>{
  const rows=await api('orders?q='+encodeURIComponent(term));if(request!==seq||!slot.isConnected)return;
  slot.innerHTML=rows.slice(0,15).map(o=>'<button class="outline" style="width:100%;margin-top:6px;justify-content:space-between" data-link="'+esc(o.id)+'"><span>'+esc(o.order_number)+' · '+esc(o.shop_name)+(tracking?'<br><small>'+esc((o.shipments||[]).map(s=>s.tracking_number).join(' / '))+'</small>':'')+'</span><span>'+money(o)+'</span></button>').join('')||'<p class="help">没有匹配订单。'+(tracking?'订单快照中未记录的物流单号无法反查订单。':'')+'</p>';
  slot.querySelectorAll('[data-link]').forEach(b=>b.onclick=run(async()=>{await api('order-links',{customerId:d.customer.id,orderId:b.dataset.link,messageId});$('#dialog').close();await selectCustomer(d.customer.id,true);}));
  if(tracking&&!rows.length&&['postgresql','chatwoot'].includes(current?.source)){
   slot.insertAdjacentHTML('beforeend','<p class="help">确认这个物流单号属于当前订单后，可补充到本系统。不会修改店铺订单或自动填写发货时间。</p><button class="outline" id="supplement-tracking">补充到当前订单 '+esc(current.order_number)+'</button>');
   slot.querySelector('#supplement-tracking').onclick=run(async()=>{if(!/^[A-Za-z0-9][A-Za-z0-9-]{4,99}$/.test(term)){toast('请输入有效的物流单号（5–100 位字母、数字或连字符）');return;}await api('desk/order',{orderId:current.id,trackingNumber:term});$('#dialog').close();await selectCustomer(d.customer.id,true);});
  }
 }),250);}
 input.oninput=schedule;mode.onchange=()=>{$('#order-search-label').textContent=mode.value==='tracking'?'搜索物流单号':'搜索订单号或顾客邮箱';input.placeholder=mode.value==='tracking'?'输入物流单号…':'输入订单号或顾客邮箱…';schedule();};
}
window.addEventListener('beforeunload',e=>{if(state.dirty||sendingReplies.size||composeHeld.length||composeDraft.pending||(composeDraft.result?.status!=='accepted'&&(composeDraft.to||composeDraft.subject||composeDraft.text||composeDraft.files.length))){e.preventDefault();e.returnValue='';}});
async function init(){try{const b=await fetch(appBase+'/api/bootstrap').then(r=>r.json());state.token=b.token;const seq=++state.listSeq;const initial=api('desk/conversations?filter=all').then(value=>({value}),error=>({error}));await refreshMeta({deferShops:true});state.list={rows:[],counts:{all:0,unreplied:0,pending:0},total:0,page:0,limit:40};skeleton();setMobile('list');$('#list-body').innerHTML='<div class="no-data" role="status">正在加载邮件…</div>';const result=await initial;if(seq!==state.listSeq)return;if(result.error){$('#list-body').innerHTML='<div class="no-data">邮件加载失败，请重试。<button id="retry-list" class="soft">重新加载</button></div>';$('#retry-list').onclick=run(()=>loadList());return;}state.list=result.value;renderList();}catch(e){$('#app').innerHTML=`<div class="no-data"><h2>工作台暂时无法打开</h2><p>${esc(errorText(e))}</p><button id="retry-init" class="soft">重新连接</button></div>`;$('#retry-init').onclick=init;}}
const replySignatures=new Map();
function signatureRangeAfterEdit(previous,next,range){
 if(!range)return null;
 let start=0;while(start<previous.length&&start<next.length&&previous[start]===next[start])start++;
 let oldEnd=previous.length,newEnd=next.length;while(oldEnd>start&&newEnd>start&&previous[oldEnd-1]===next[newEnd-1]){oldEnd--;newEnd--;}
 if(oldEnd<=range.start)return {...range,start:range.start+newEnd-oldEnd};
 if(start>=range.start+range.text.length)return range;
 return null;
}
function signatureButton(){const button=$('#signature');if(!button)return;const active=replySignatures.has(state.id);button.setAttribute('aria-pressed',String(active));button.title=active?'禁用签名':'启用签名';button.setAttribute('aria-label',button.title);}
function restoreSignature(){
 const text=state.meta.signature?.text,range=replySignatures.get(state.id);
 if(range&&state.draft.slice(range.start,range.start+range.text.length)!==range.text)replySignatures.delete(state.id);
 if(!replySignatures.has(state.id)&&text&&state.draft.endsWith(text)){
  const start=state.draft.length-text.length;
  if(start===0||state.draft.slice(start-2,start)==='\n\n')replySignatures.set(state.id,{start:start?start-2:0,text:(start?'\n\n':'')+text});
 }
 signatureButton();
}
function replyBody(){
 const range=replySignatures.get(state.id);
 return range&&state.draft.slice(range.start,range.start+range.text.length)===range.text?state.draft.slice(0,range.start)+state.draft.slice(range.start+range.text.length):state.draft;
}
async function toggleSignature(){
 if(sendingReplies.has(state.id))return;
 const id=state.id,area=$('#reply'),range=replySignatures.get(id);
 if(range){
  if(area.value.slice(range.start,range.start+range.text.length)===range.text)area.value=area.value.slice(0,range.start)+area.value.slice(range.start+range.text.length);
  replySignatures.delete(id);area.dispatchEvent(new Event('input'));signatureButton();area.focus();return;
 }
 await refreshMeta();if(state.id!==id||area!==$('#reply')||sendingReplies.has(state.id))return;
 const template=state.meta.signature?.text;
 if(!template)return toast('尚未绑定客服代号，请联系管理员在设置 → 客服签名中绑定。');
 restoreSignature();if(replySignatures.has(id))return;
 const start=area.value.length,text=(start?'\n\n':'')+template;
 area.value+=text;area.dispatchEvent(new Event('input'));replySignatures.set(id,{start,text});signatureButton();area.focus();area.setSelectionRange(start,start);
}

function openReplyStats(){return window.MaildeskReplyStatistics.open({api,modal,esc});}


init();

function attachmentPreviewType(bytes){const hex=Array.from(bytes.slice(0,12),b=>b.toString(16).padStart(2,'0')).join('');if(hex.startsWith('89504e470d0a1a0a'))return'image/png';if(hex.startsWith('ffd8ff'))return'image/jpeg';if(hex.startsWith('474946383761')||hex.startsWith('474946383961'))return'image/gif';if(hex.startsWith('52494646')&&hex.slice(16,24)==='57454250')return'image/webp';if(hex.startsWith('255044462d'))return'application/pdf';return'';}
async function previewAttachment(button){
 const dialog=modal(button.dataset.filename,'<p id="attachment-preview-loading">正在加载附件…</p>');
 const marker=$('#attachment-preview-loading');
 const response=await fetch(appBase+(button.dataset.outgoing==='true'?'/api/desk/files/':'/api/attachments/')+button.dataset.attachment,{headers:{Authorization:'Bearer '+state.token}});
 if(!response.ok){if(marker.isConnected)marker.textContent='附件读取失败，请关闭后重试。';return;}
 const buffer=await response.arrayBuffer();if(!dialog.open||!marker.isConnected)return;
 const type=attachmentPreviewType(new Uint8Array(buffer)),url=URL.createObjectURL(new Blob([buffer],{type:type||'application/octet-stream'}));
 dialog.classList.add('attachment-preview-dialog');
 dialog.addEventListener('close',()=>{URL.revokeObjectURL(url);dialog.classList.remove('attachment-preview-dialog');},{once:true});
 const container=marker.parentElement;container.replaceChildren();
 if(type.startsWith('image/')){const image=document.createElement('img');image.src=url;image.alt=button.dataset.filename;image.className='attachment-preview-image';container.append(image);}
 else if(type==='application/pdf'){const frame=document.createElement('iframe');frame.src=url;frame.title=button.dataset.filename;frame.className='attachment-preview-pdf';container.append(frame);}
 else{const text=document.createElement('p');text.textContent='此文件格式暂不支持浏览器预览，可以下载后查看。';container.append(text);}
 const link=document.createElement('a');link.href=url;link.download=button.dataset.filename;link.textContent='下载附件';link.className='attachment-preview-download';container.append(link);
}

function renderCustomerLabels(){const target=$('#customer-top-labels');if(!target||!state.detail)return;target.innerHTML=state.detail.labels.map(t=>`<span class="tag ${esc(t.color)}" ${labelStyle(t.color)}>${esc(t.name)}</span>`).join('');target.hidden=!state.detail.labels.length;}

function trackingCaptureView(order,number){const c=(order.trackingCaptures||[]).find(c=>c.number===number.toUpperCase());if(!c)return'';return`<div class="tracking-capture-result"><strong>AI 读取：${esc({delivered:'已签收',undelivered:'未签收',unknown:'状态未知'}[c.status]||'状态未知')}</strong><p>${esc(c.evidence)}</p><small>读取于 ${esc(fullTime(c.captured_at))} · 页面识别结果，非实时接口</small></div>`;}

