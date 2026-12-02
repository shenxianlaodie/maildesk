'use strict';
const {Pool:PgPool}=require('pg');
const {parse}=require('node:module').createRequire(require.resolve('pg'))('pg-connection-string');
const {EventEmitter}=require('node:events');
function networkFailure(e){return ['ETIMEDOUT','ECONNREFUSED','ECONNRESET','EHOSTUNREACH','ENETUNREACH','EPIPE'].includes(e?.code)||/^(Connection terminated due to connection timeout|Connection terminated unexpectedly)$/.test(e?.message||'');}
function createPool(options,{PoolImpl=PgPool,enabled=process.env.MAILDESK_PG_SSH_FALLBACK==='1',now=Date.now,log=event=>console.log(JSON.stringify(event))}={}){
 const parsed=options.connectionString?{...options,...parse(options.connectionString)}:{...options};
 if(!enabled||parsed.host!=='104.194.95.40'||Number(parsed.port||5432)!==5432)return new PoolImpl(options);
 const direct=new PoolImpl({...options,connectionTimeoutMillis:Math.min(options.connectionTimeoutMillis||3000,3000)});
 const backupOptions={...parsed,host:'172.18.0.1',port:25432,connectionTimeoutMillis:5000};delete backupOptions.connectionString;
 // Keep PostgreSQL TLS and certificate identity tied to the original server.
 if(parsed.ssl)backupOptions.ssl={...(parsed.ssl===true?{}:parsed.ssl),host:parsed.host,servername:parsed.ssl.servername||undefined};
 const backup=new PoolImpl(backupOptions),events=new EventEmitter();
 let retryAt=0,probing=null,route='direct',closed=false;
 const report=next=>{if(route!==next){route=next;log({event:'pg_connection_route',route:next,application:options.application_name||'maildesk',at:new Date(now()).toISOString()});}};
 for(const p of [direct,backup])p.on('error',e=>{if(events.listenerCount('error'))events.emit('error',e);});
 async function connect(){
  if(closed)throw Error('POOL_CLOSED');
  while(probing)await probing;
  if(closed)throw Error('POOL_CLOSED');
  if(now()>=retryAt){
   let finished;probing=new Promise(resolve=>{finished=resolve;});
   try{const client=await direct.connect();retryAt=0;report('direct');return client;}
   catch(e){if(!networkFailure(e))throw e;retryAt=now()+30000;}
   finally{probing=null;finished();}
  }
  const client=await backup.connect();report('ssh');return client;
 }
 // Only connection establishment may fail over. Never replay a submitted SQL query.
 async function query(...args){const client=await connect();let failed=false;try{return await client.query(...args);}catch(e){failed=true;throw e;}finally{client.release(failed);}}
 for(const key of ['waitingCount','idleCount','totalCount']){
  Object.defineProperty(events,key,{get:()=>direct[key]+backup[key]});
 }
 events.connect=connect;events.query=query;events.end=async()=>{closed=true;await Promise.all([direct.end(),backup.end()]);};return events;
}
class Pool{constructor(options){return createPool(options);}}
module.exports={Pool,createPool,networkFailure};
