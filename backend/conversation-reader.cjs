'use strict';
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
// One reader bounds disk concurrency. Never fall back to blocking the HTTP thread.
function createConversationReader(filename,{timeoutMs=20000,maxPending=32,WorkerImpl=Worker}={}){
 let worker=null,closed=false,sequence=0;const pending=new Map();
 function fail(current,error){if(worker!==current)return;worker=null;for(const job of pending.values()){clearTimeout(job.timer);job.reject(error);}pending.clear();void current.terminate();}
 function start(){const current=new WorkerImpl(__filename,{workerData:{filename}});worker=current;current.unref();
  current.on('message',({id,result,error})=>{if(worker!==current)return;const job=pending.get(id);if(!job)return;pending.delete(id);clearTimeout(job.timer);if(!pending.size)current.unref();if(error)job.reject(Error(error));else job.resolve(result);});
  current.on('error',()=>fail(current,Error('LIST_READER_FAILED')));current.on('exit',()=>fail(current,Error('LIST_READER_EXITED')));return current;
 }
 return{list(input){if(closed)return Promise.reject(Error('LIST_READER_CLOSED'));if(pending.size>=maxPending)return Promise.reject(Error('LIST_READER_BUSY'));
  return new Promise((resolve,reject)=>{const current=worker||start(),id=++sequence;current.ref();const timer=setTimeout(()=>fail(current,Error('LIST_READER_TIMEOUT')),timeoutMs);pending.set(id,{resolve,reject,timer});try{current.postMessage({id,input});}catch{fail(current,Error('LIST_READER_FAILED'));}});
 },async close(){closed=true;const current=worker;if(!current)return;worker=null;for(const job of pending.values()){clearTimeout(job.timer);job.reject(Error('LIST_READER_CLOSED'));}pending.clear();await current.terminate();}};
}
function createListSnapshotReader(db,{maxEntries=64,ttlMs=10000,clock=Date.now}={}){
 const cache=new Map();let version=null;
 return input=>{db.exec('BEGIN');try{
  // SQLite reports commits from other connections, including IMAP and assignment.
  const next=db.prepare('PRAGMA data_version').get().data_version;if(next!==version){cache.clear();version=next;}
  const store={db,readListCounts(sql,args){const key=JSON.stringify([sql,args]),old=cache.get(key),at=clock();if(old&&at-old.at<ttlMs)return old.value;
   const value=db.prepare(sql).get(...args);if(cache.size>=maxEntries)cache.delete(cache.keys().next().value);cache.set(key,{at,value});return value;
  }};
  const result=require('./desk.cjs').listConversations(store,new URLSearchParams(input.params),input.remoteMatches,input.statusMatches,input.currentActor,input.scope);
  db.exec('COMMIT');return result;
 }catch(error){db.exec('ROLLBACK');cache.clear();throw error;}};
}
if(!isMainThread){
 const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(workerData.filename,{readOnly:true});db.exec('PRAGMA busy_timeout=1000;PRAGMA cache_size=-16384');
 const perf=require('./performance.cjs').createPerformance();perf.observeDatabase(db);const read=createListSnapshotReader(db);
 parentPort.on('message',({id,input})=>{try{parentPort.postMessage({id,result:read(input)});}catch(e){parentPort.postMessage({id,error:/^INVALID_[A-Z_]+$/.test(e.message)?e.message:'LIST_READ_FAILED'});}});
}
module.exports={createConversationReader,createListSnapshotReader};
