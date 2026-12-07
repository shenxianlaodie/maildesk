(function(global){
 'use strict';
 function quickRange(kind,now=Date.now()){
  const day=new Date(now+28800000),endDate=day.toISOString().slice(0,10);let start=new Date(day);
  if(kind==='yesterday'){start.setUTCDate(start.getUTCDate()-1);return{startDate:start.toISOString().slice(0,10),endDate:start.toISOString().slice(0,10)};}
  if(kind==='month')start.setUTCDate(1);else if(kind==='7'||kind==='30')start.setUTCDate(start.getUTCDate()-Number(kind)+1);
  return{startDate:start.toISOString().slice(0,10),endDate};
 }
 function createLoader(fetcher,success,failure){let sequence=0,disposed=false;return{async run(query){const own=++sequence;try{const data=await fetcher(query);if(!disposed&&sequence===own)success(data);}catch(e){if(!disposed&&sequence===own)failure(e);}},dispose(){disposed=true;sequence++;}};}
 function pageRows(rows,page,size=50){const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(pages-1,Math.max(0,Math.floor(Number(page)||0)));return{rows:rows.slice(page*size,(page+1)*size),page,pages};}
 function selectDetails(data,shopIndex){return Number.isInteger(shopIndex)&&data.shops?.[shopIndex]?data.shops[shopIndex]:data;}
 function open({api,modal,esc}){
  const dates=quickRange('today'),hourOptions=(start,end,selected)=>Array.from({length:end-start+1},(_,i)=>i+start).map(h=>`<option value="${h}" ${h===selected?'selected':''}>${String(h).padStart(2,'0')}:00</option>`).join('');
  const dialog=modal('客服收发统计',`<div class="md-stats"><form class="md-stats-filters"><label>开始日期<input type="date" name="startDate" value="${dates.startDate}" required></label><label>结束日期<input type="date" name="endDate" value="${dates.endDate}" required></label><label>时间粒度<select name="granularity"><option value="day">按天</option><option value="hour">每小时</option></select></label><label>开始时间<select name="startHour">${hourOptions(0,23,0)}</select></label><label>结束时间<select name="endHour">${hourOptions(1,24,24)}</select></label><button class="primary" type="submit">查询 / 刷新</button></form><div class="md-stats-quick">${[['today','今天'],['yesterday','昨天'],['7','近7天'],['30','近30天'],['month','本月']].map(([key,label])=>`<button type="button" data-quick="${key}">${label}</button>`).join('')}</div><p class="help">北京时间（UTC+8），每天使用相同时段，包含开始时间、不包含结束时间。来信仅统计已同步的入站邮件，按邮件时间归入日期；补同步不算当天新来信。回复仅计服务器已接收的发送记录，不代表最终送达。客服明细按实际发送账号统计。</p><div class="md-stats-results" aria-live="polite"></div></div>`);
  dialog.classList.add('md-stats-dialog');const root=dialog.querySelector('.md-stats'),form=root.querySelector('form'),slot=root.querySelector('.md-stats-results');let data=null,page=0,shopIndex=null;
  const count=n=>Number(n)||0;
  function table(headers,rows){return`<div class="md-stats-table"><table><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${headers.length}">所选期间暂无记录</td></tr>`}</tbody></table></div>`;}
  function render(){if(!data)return;const detail=selectDetails(data,shopIndex),time=pageRows(detail.buckets||[],page);page=time.page;
   slot.innerHTML=`<div class="md-stats-summary"><span>${esc(data.startDate)} 至 ${esc(data.endDate)} · 每天 ${String(data.startHour??0).padStart(2,'0')}:00–${String(data.endHour??24).padStart(2,'0')}:00</span><strong>客服回复 ${count(data.total)} 封</strong><strong>收到来信 ${count(data.incomingTotal)} 封</strong></div><h3>客服回复明细 · ${esc(detail===data?'全部店铺':detail.name)}</h3>${table(['客服','代号','回复封数'],(detail.rows||[]).map(r=>`<tr><td>${esc(r.name)}${r.active?'':'（已停用）'}</td><td>${esc(r.code||'未绑定')}</td><td>${count(r.count)}</td></tr>`))}<h3>店铺汇总</h3>${table(['店铺 / 邮箱','回复封数','收到来信'],(data.shops||[]).map((s,index)=>`<tr><td><details><summary>${esc(s.name)}</summary><ul>${(s.inboxes||[]).map(i=>`<li>${esc(i.address||'未记录邮箱')}：来信 ${count(i.incoming)}，回复 ${count(i.count)}</li>`).join('')}</ul></details><button type="button" data-shop="${index}">查看明细</button></td><td>${count(s.count)}</td><td>${count(s.incoming)}</td></tr>`))}<div class="md-stats-detail-heading"><h3>${esc(detail===data?'全部店铺':detail.name)} · 时间与客服明细</h3><button type="button" data-shop="all" ${detail===data?'disabled':''}>全部店铺</button></div><h3>时间明细</h3>${table(['北京时间','回复封数','收到来信','当前未读'],time.rows.map(t=>`<tr><td>${esc(t.bucket)}</td><td>${count(t.count)}</td><td>${count(t.incoming)}</td><td>${t.unread==null?"—":count(t.unread)}</td></tr>`))}<div class="md-stats-paging"><button type="button" data-page="prev" ${page===0?'disabled':''}>上一页</button><span>第 ${page+1} / ${time.pages} 页 · ${(detail.buckets||[]).length} 个有记录时段</span><button type="button" data-page="next" ${page+1===time.pages?'disabled':''}>下一页</button></div><p class="help">共享或未关联店铺的邮箱单列，不重复计入每家店。历史未记录实际账号的回复保留在历史未归属分组。</p>`;
  }
  const loader=createLoader(query=>api('desk/reply-stats?'+query),result=>{data=result;page=0;shopIndex=null;render();},error=>{slot.innerHTML=`<p role="alert">${esc(error.message==='INVALID_STATS_RANGE'?'请选择有效的日期和时段，结束时间须晚于开始时间。':error.message||'统计读取失败，请重试。')}</p>`;});
  function load(){if(!form.reportValidity())return;const query=new URLSearchParams({startDate:form.elements.startDate.value,endDate:form.elements.endDate.value,granularity:form.elements.granularity.value,startHour:form.elements.startHour.value,endHour:form.elements.endHour.value});slot.innerHTML='<p class="help">正在读取统计…</p>';loader.run(query.toString());}
  form.onsubmit=e=>{e.preventDefault();load();};form.onchange=load;
  root.onclick=e=>{const shop=e.target.closest('[data-shop]');if(shop&&!shop.disabled){shopIndex=shop.dataset.shop==='all'?null:Number(shop.dataset.shop);page=0;render();return;}const quick=e.target.closest('[data-quick]');if(quick){const range=quickRange(quick.dataset.quick);form.elements.startDate.value=range.startDate;form.elements.endDate.value=range.endDate;load();return;}const button=e.target.closest('[data-page]');if(button&&!button.disabled){page+=button.dataset.page==='next'?1:-1;render();}};
  let startedOutside=false;
  function onBackdrop(event){
   if(event.target!==dialog)return false;
   const rect=dialog.getBoundingClientRect();
   return event.clientX<rect.left||event.clientX>=rect.right||
          event.clientY<rect.top||event.clientY>=rect.bottom;
  }
  function rememberPress(event){
   startedOutside=event.isPrimary && event.button===0 && onBackdrop(event);
  }
  function dismiss(event){
   const shouldClose=startedOutside && event.detail>0 && onBackdrop(event);
   startedOutside=false;
   if(shouldClose)dialog.close();
  }
  function dispose(){
   loader.dispose();
   dialog.removeEventListener('pointerdown',rememberPress);
   dialog.removeEventListener('click',dismiss);
   dialog.classList.remove('md-stats-dialog');
  }
  dialog.addEventListener('pointerdown',rememberPress);
  dialog.addEventListener('click',dismiss);
  dialog.addEventListener('close',dispose,{once:true});
  load();
  return{dispose};
 }
 global.MaildeskReplyStatistics={open,quickRange,createLoader,pageRows,selectDetails};
})(window);
