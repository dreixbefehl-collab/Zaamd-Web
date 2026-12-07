// Preview-only bridge. A dedicated Worker keeps the parent matchmaking
// timers alive. The engine still validates the selected move on application.
export function createGamerSearchClient(workerFactory=()=>new Worker('/gamer-search-worker.js')){
 let worker=null,serial=0,pending=null;
 function cancel(){if(worker)worker.terminate();worker=null;if(pending){const p=pending;p.reject(Error('search_cancelled'))}}
 function search(position,{timeout=85000,level=5,evidence=[],variety=false}={}){
  if(pending)throw Error('search_in_progress');
  worker??=workerFactory();
  const id=++serial;
  return new Promise((resolve,reject)=>{
   const finish=(err,result)=>{if(pending?.id!==id)return;clearTimeout(pending.timer);pending=null;err?reject(err):resolve(result)};
   pending={id,reject:e=>finish(e),timer:setTimeout(()=>{finish(Error('search_timeout'));cancel()},timeout)};
   worker.onmessage=({data})=>{if(data?.id!==id)return;if(data.error||!data.result?.move){finish(Error('search_failed'));cancel();return}finish(null,data.result)};
   worker.onerror=()=>{finish(Error('search_failed'));cancel()};
   try{worker.postMessage({id,position,level,evidence,variety})}catch(e){finish(e);cancel()}
  });
 }
 return {search,cancel};
}
