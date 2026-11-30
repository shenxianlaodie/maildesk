'use strict';
const {AsyncLocalStorage}=require('node:async_hooks');
const {randomUUID}=require('node:crypto');
const traces=new AsyncLocalStorage();
function record(stage,fields={}){
 const id=traces.getStore();
 if(!id)return;
 try{console.log(JSON.stringify({type:'maildesk_performance',kind:'order_search',at:new Date().toISOString(),request_id:id,stage,...fields}));}catch{}
}
function errorCode(e){
 const code=e?.code||e?.message;
 return typeof code==='string'&&/^[A-Z0-9_]{2,64}$/.test(code)?code:'UNKNOWN_ERROR';
}
async function request(req,res,run){
 const incoming=req.headers['x-request-id'];
 const id=typeof incoming==='string'&&/^(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(incoming)?incoming:randomUUID();
 res.setHeader('X-Request-ID',id);
 return traces.run(id,async()=>{
  const start=performance.now();
  let outcome='error';
  try{const result=await run();outcome=result.ordersError?'partial':'ok';return {...result,requestId:id};}
  finally{record('complete',{outcome,ms:Math.round(performance.now()-start)});}
 });
}
async function run(operation,fn){if(traces.getStore())return fn();return traces.run(randomUUID(),async()=>{const t=performance.now();let outcome='error';try{const r=await fn();outcome='ok';return r;}finally{record('complete',{operation,outcome,ms:Math.round(performance.now()-t)});}});}
module.exports={request,record,errorCode,run};
