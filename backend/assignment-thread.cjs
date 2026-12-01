 'use strict';
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
function snapshotTransaction(db,fn){db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}}
function createAssignmentThread(filename,{intervalMs=30000,onError=()=>console.error('UNREAD_ASSIGNMENT_THREAD_FAILED'),WorkerImpl=Worker}={}){
 let worker=null,timer=null,closed=false,started=false;
 function launch(){if(closed)return;worker=new WorkerImpl(__filename,{workerData:{filename,intervalMs}});worker.on('error',onError);worker.on('exit',code=>{worker=null;if(!closed){if(code!==0)onError(Error('ASSIGNMENT_WORKER_EXIT'));timer=setTimeout(launch,intervalMs);timer.unref?.();}});worker.unref();}
 return{start(){if(started||closed)return;started=true;launch();},async close(){closed=true;clearTimeout(timer);if(!worker)return;const current=worker;await new Promise(resolve=>{const stop=setTimeout(()=>{void current.terminate();},5000);current.once('exit',()=>{clearTimeout(stop);resolve();});current.postMessage('close');});}};
}
if(!isMainThread){
 const {DatabaseSync}=require('node:sqlite'),{Store}=require('./database.cjs');const store=Object.create(Store.prototype);store.db=new DatabaseSync(workerData.filename);store.db.exec('PRAGMA foreign_keys=ON;PRAGMA busy_timeout=100;');
 // Read in a WAL snapshot without reserving the writer lock. A concurrent write
 // causes SQLITE_BUSY_SNAPSHOT on upgrade: rollback and recompute next tick.
 store.transaction=fn=>snapshotTransaction(store.db,fn);
 let timer,closed=false;function tick(){if(closed)return;const start=performance.now();try{const result=require('./unread-assignment.cjs').refillUnreadAssignments(store);console.log(JSON.stringify({type:'maildesk_performance',kind:'assignment_worker',at:new Date().toISOString(),ms:Math.round(performance.now()-start),assigned:result.assigned||0}));}catch(e){console.log(JSON.stringify({type:'maildesk_performance',kind:'assignment_worker',at:new Date().toISOString(),outcome:'retry',code:e.code||'ASSIGNMENT_FAILED',sqliteCode:e.errcode,ms:Math.round(performance.now()-start)}));}if(!closed)timer=setTimeout(tick,workerData.intervalMs);}
 parentPort.on('message',message=>{if(message==='close'){closed=true;clearTimeout(timer);store.close();parentPort.close();}});tick();
}
module.exports={createAssignmentThread,snapshotTransaction};
