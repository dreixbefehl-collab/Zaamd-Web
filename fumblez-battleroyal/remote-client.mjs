// Network controller for the shared renderer. No local result, wallet or RNG authority.
// Transport scheduling is intentionally external: do not start uncontrolled polling.
export function createRemoteBattle({fetcher=fetch,endpoint='/battleroyal-api',clock=()=>Date.now(),onState=()=>{},onError=()=>{}}={}){
 let state=null,offset=0,pending=false;
 const now=()=>clock()+offset;
 const snapshot=()=>state;
 async function request(action,input){
  if(pending)return {ok:false,error:'busy'};
  pending=true;
  const started=clock();
  try{
   const res=await fetcher(endpoint,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,input}),cache:'no-store',signal:AbortSignal.timeout(8000)});
   const body=await res.json();
   if(!res.ok){const error=body.error??'unavailable';onError(error,res.status);return {ok:false,error};}
   if(Number.isSafeInteger(body.serverNow))offset=body.serverNow-(started+clock())/2;
   if(action!=='shop'&&action!=='prediction'&&input.mode!=='ranking'){
    state={action,...body};onState(state);
   }
   return {ok:true,body};
  }catch{onError('connection_lost',0);return {ok:false,error:'connection_lost'};}
  finally{pending=false;}
 }
 const read=action=>request(action,{mode:'read'});
 const start=draft=>request('cpu',{mode:'start',draft});
 const join=draft=>request('pvp',{mode:'join',draft});
 const next=()=>state?.action==='cpu'&&state.matchId&&!state.match?.window?request('cpu',{mode:'next',matchId:state.matchId}):Promise.resolve({ok:false,error:'match_active'});
 const ack=()=>state?.action==='pvp'&&state.finished?request('pvp',{mode:'ack',matchId:state.id}):Promise.resolve({ok:false,error:'match_active'});
 const choose=(windowId,field,value)=>{
  const w=state?.match?.window,mid=state?.action==='cpu'?state.matchId:state?.id;
  if(!mid||!w||w.id!==windowId||now()<(w.selectAt??0)||now()>=w.deadline||!validRemoteChoice(w.options?.[field],field,value)||Object.hasOwn(w.submitted??{},field))return Promise.resolve({ok:false,error:'selection_closed'});
  return request(state.action,{mode:'choose',matchId:mid,windowId,field,value});
 };
 return {request,read,start,join,next,ack,choose,now,snapshot,busy:()=>pending};
}

export function validRemoteChoice(options,field,value){if(!Array.isArray(options))return false;if(field==='subs')return value===null||(Array.isArray(value)&&value.length===2&&new Set(value).size===2&&value.every(k=>options.includes(k)));return options.includes(value);}

 // Consume only authoritative receipts, independently of the currently visible board.
 // Keep pending receipts until the existing Golden Time UI confirms display.
export function createGoldenNoticeQueue({storage=null,deliver=()=>false}={}){
 const seen=new Set(),pending=new Set();
 function flush(){for(const key of pending){if(!deliver())break;pending.delete(key);seen.add(key);try{storage?.setItem(key,'1')}catch{}}}
 function accept(s){const matchId=s?.action==='cpu'&&s.last?.goldenReward===5?s.last.id:s?.action==='pvp'&&s.finished&&s.goldenReward===5?s.id:null;
  if(!matchId||!s.self)return;const key='zaamd.golden.notice:'+s.self+':'+matchId;
  if(seen.has(key))return;try{if(storage?.getItem(key)==='1'){seen.add(key);return}}catch{}
  pending.add(key);flush();
 }
 return {accept,flush};
}
