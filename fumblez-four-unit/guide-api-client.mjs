// Browser-only opt-in integration. No reward is inferred from local battle results.
import {GUIDE_RECEIPT_KEYS,saveGuideToken} from './guide-registration-client.mjs';
const KEY='zaamd.guide.four.active.v1';
export function createFourGuideClient(storage,fetcher=fetch){
 const read=()=>{try{return JSON.parse(storage.getItem(KEY)||'null')}catch{return null}};
 const write=v=>{try{storage.setItem(KEY,JSON.stringify(v));return true}catch{return false}};
 const clear=()=>{try{storage.removeItem(KEY)}catch{}};
 const input=(r,mode)=>r.guest?{mode,token:r.id}:{mode,id:r.id};
 async function call(input){
  const response=await fetcher('/fumblez-guide-api',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:'four',input}),signal:AbortSignal.timeout(8000)});
  const body=await response.json();if(!response.ok)throw Error(body.error??'guide_unavailable');return body;
 }
 async function finish(r){
  if(!r?.completed)throw Error('guide_incomplete');
  let receipt;try{receipt=await call(input(r,'finish'));}catch{receipt=await call(input(r,'finish'));}
  if(r.guest){if(r.replay){if(receipt.pending!==0||!saveGuideToken(storage,GUIDE_RECEIPT_KEYS.guestGuideToken,{pending:15,token:receipt.token}))throw Error('guide_receipt_not_saved');}else if(receipt.token!==r.id||!saveGuideToken(storage,GUIDE_RECEIPT_KEYS.guestGuideToken,receipt))throw Error('guide_receipt_not_saved');}
  else if(!Number.isSafeInteger(receipt.chips)||receipt.chips<0||receipt.chips>15||receipt.id!==r.id)throw Error('invalid_receipt');
  clear();return receipt;
 }
 return {
  async status(){return call({mode:'read'});},
  async registered(){const state=await call({mode:'read'});return state?.guest!==true;},
  async resume(ticket){
   const current=read();if(!ticket||!current||current.id!==ticket.id||current.guest!==ticket.guest||current.completed)throw Error('guide_changed');
   const state=await call({mode:'read'});
   if(current.guest?state.guest!==true||(current.replay?state.replayActive!==true:state.completed===true):state.guest===true||state.run?.id!==current.id||state.run.receipt)throw Error('guide_changed');
   return current;
  },
  async streakRequest(mode,fields={}){return call({mode:'streak-'+mode,...fields});},
  async prepareReplay(){
   const state=await call({mode:'read'});
   if(state?.guest!==true||state.completed!==true)return false;
   if(state.receipt&&!saveGuideToken(storage,GUIDE_RECEIPT_KEYS.guestGuideToken,state.receipt))throw Error('guide_receipt_not_saved');
   return true;
  },
  async recover(){const r=read();if(!r)return null;if(r.completed)return finish(r);await call(input(r,'cancel'));clear();return null;},
  async start(team,{replay=false}={}){if(read())throw Error('guide_recovery_required');const b=await call({mode:replay?'replay-start':'start',team});const guest=typeof b.token==='string',id=guest?b.token:b.id;if(typeof id!=='string'||!(guest?/^[a-f0-9]{64}$/:/^[a-zA-Z0-9_-]{16,100}$/).test(id))throw Error('invalid_ticket');const r={guest,id,completed:false,...(b.replay===true?{replay:true}:{})};if(!write(r)){await call(input(r,'cancel'));throw Error('guide_storage_unavailable');}return r;},
  async acknowledge(r,page){const current=read();if(!current||current.id!==r.id||current.guest!==r.guest||current.completed)throw Error('guide_changed');const response=await call({...input(current,'farewell'),page});if(!Number.isSafeInteger(response.next)||response.next<page+1||response.next>response.total)throw Error('invalid_ack');return response;},
  async complete(r){const current=read();if(!current||current.id!==r.id||current.guest!==r.guest)throw Error('guide_changed');const completed={...current,completed:true};if(!write(completed))throw Error('guide_storage_unavailable');return finish(completed);},
  async cancel(r){const current=read();if(!current||current.id!==r.id||current.completed)return false;await call(input(current,'cancel'));clear();return true;}
 };
}

// Server is authoritative; only playback cursor and lesson display preferences
// live on the device. A lost network response is recovered from the server.
export function createFourRemoteStreak(api,storage,{guest=false}={}){
 let run=null,best=0,local={id:null,cursor:0,reduced:false,seen:[],enabled:false};
 const key=guest?'zaamd.four.guest.playback.v1':'zaamd.four.remote.playback.v1';
 const save=()=>{try{storage?.setItem(key,JSON.stringify(local));}catch{}};
 const adopt=(next,keep=false,reduced=false)=>{
  if(!next){run=null;return;}
  if(next.match.id!==local.id){
   let cached=null;try{cached=JSON.parse(storage?.getItem(key)||'null');}catch{}
   const old=local;
   local=cached?.id===next.match.id?{id:cached.id,cursor:Number.isSafeInteger(cached.cursor)&&cached.cursor>=0?cached.cursor:0,reduced:!!cached.reduced,seen:Array.isArray(cached.seen)?cached.seen.filter(x=>typeof x==='string').slice(0,100):[],enabled:cached.enabled!==false}:{id:next.match.id,cursor:0,reduced:!!reduced,seen:keep?[...old.seen]:[],enabled:next.guided&&(keep?old.enabled:true)};
  }
  run=next;save();
 };
 const refreshRank=async()=>{if(guest)return {top:[],own:null};const rank=await api.streakRequest('ranking');best=rank.own?.streak??0;return rank;};
 const active=()=>!!run&&run.match.receipt?.won!==false;
 const match=()=>active()&&!run.match.receipt?{id:run.match.id,seed:run.match.seed,team:structuredClone(run.team),cursor:local.cursor,reduced:local.reduced}:null;
 return {
  remote:true,guest,
  async load(){adopt((await api.streakRequest('read')).run);if(guest)best=run?.wins??0;else await refreshRank();},
  ranking:refreshRank,
  draft:()=>active()?structuredClone(run.team):null,
  state:()=>({best,current:run?.wins??0,active:active(),pending:!!match()}),
  stage:()=>run?.stage??1,
  guide:()=>({guided:!!run?.guided,enabled:!!run?.guided&&local.enabled,seen:[...local.seen]}),
  rememberGuide(seen,enabled){if(!run?.guided)return;local.seen=[...new Set(seen)];local.enabled=!!enabled;save();},
  async start(team,{fromGuide=false,guideId,seen=[],enabled=true}={}){
   if(active())throw Error('streak_active');
   if(run){await api.streakRequest('end',{id:run.match.id});run=null;}
   if(guest&&!fromGuide||!guest&&fromGuide&&!guideId)throw Error('guide_incomplete');
   const next=(await api.streakRequest('start',guest?{}:fromGuide?{guideId}:{team})).run;
   if(!next||next.match.receipt?.won===false)throw Error('streak_ended');adopt(next);
   local.seen=fromGuide?[...new Set(seen)]:[];local.enabled=fromGuide&&enabled;save();
  },
  resume:match,
  async next(reduced=false){
   if(!active()||run.match.receipt?.won!==true)throw Error('streak_unavailable');
   adopt((await api.streakRequest('next',{id:run.match.id})).run,true,reduced);return match();
  },
  checkpoint(id,cursor){if(run?.match.id!==id||!Number.isSafeInteger(cursor)||cursor<local.cursor)return false;local.cursor=cursor;save();return true;},
  async finish(id,winner){let next;try{next=(await api.streakRequest('finish',{id})).run;}catch(error){const recovered=(await api.streakRequest('read')).run;if(recovered?.match?.id!==id||!recovered.match.receipt)throw error;next=recovered;}if(next.match.id!==id||next.match.receipt?.winner!==winner)throw Error('battle_result_mismatch');adopt(next);best=Math.max(best,next.wins);try{await refreshRank();}catch{}return next.match.receipt;},
  async end(){if(run)await api.streakRequest('end',{id:run.match.id});run=null;local={id:null,cursor:0,reduced:false,seen:[],enabled:false};save();}
 };
}
