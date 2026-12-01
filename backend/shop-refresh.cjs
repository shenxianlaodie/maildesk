 'use strict';
// A persisted attempt timestamp prevents restart loops and repeated failed queries.
function createShopRefresh(store,orders,{intervalMs=6*60*60*1000,initialDelayMs=30000,clock=Date.now,setTimer=setTimeout,clearTimer=clearTimeout,onError=()=>console.error('SHOP_REFRESH_FAILED')}={}){
 const key='shop_refresh_last_attempt';let started=false,closed=false,timer=null,pending=Promise.resolve();
 function remaining(){const value=Number(store.db.prepare('SELECT value FROM app_settings WHERE key=?').get(key)?.value);return value>0&&value<=clock()?Math.max(0,intervalMs-(clock()-value)):0;}
 function schedule(delay){if(closed)return;timer=setTimer(()=>{timer=null;pending=tick().catch(onError).finally(()=>schedule(intervalMs));return pending;},delay);timer?.unref?.();}
 async function tick(){if(closed||remaining()>0)return;const at=clock();store.db.prepare('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)').run(key,String(at));try{await orders.loadShops();store.db.prepare('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)').run('shop_refresh_last_success',String(clock()));store.db.prepare('DELETE FROM app_settings WHERE key=?').run('shop_refresh_last_error');}catch(error){store.db.prepare('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)').run('shop_refresh_last_error','SHOP_REFRESH_FAILED');throw error;}}
 return{start(){if(started||closed)return;started=true;schedule(Math.max(initialDelayMs,remaining()));},async close(){closed=true;if(timer!==null)clearTimer(timer);await pending;}};
}
module.exports={createShopRefresh};
