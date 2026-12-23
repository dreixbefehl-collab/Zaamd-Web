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
  if(r.guest){if(receipt.token!==r.id||!saveGuideToken(storage,GUIDE_RECEIPT_KEYS.guestGuideToken,receipt))throw Error('guide_receipt_not_saved');}
  else if(!Number.isSafeInteger(receipt.chips)||receipt.chips<0||receipt.chips>15||receipt.id!==r.id)throw Error('invalid_receipt');
  clear();return receipt;
 }
 return {
  async registered(){const state=await call({mode:'read'});return state?.guest!==true;},
  async streakRequest(mode,fields={}){return call({mode:'streak-'+mode,...fields});},
  async prepareReplay(){
   const state=await call({mode:'read'});
   if(state?.guest!==true||state.completed!==true)return false;
   if(state.receipt&&!saveGuideToken(storage,GUIDE_RECEIPT_KEYS.guestGuideToken,state.receipt))throw Error('guide_receipt_not_saved');
   return true;
  },
  async recover(){const r=read();if(!r)return null;if(r.completed)return finish(r);await call(input(r,'cancel'));clear();return null;},
  async start(team){if(read())throw Error('guide_recovery_required');const b=await call({mode:'start',team});const guest=typeof b.token==='string',id=guest?b.token:b.id;if(typeof id!=='string'||!(guest?/^[a-f0-9]{64}$/:/^[a-zA-Z0-9_-]{16,100}$/).test(id))throw Error('invalid_ticket');const r={guest,id,completed:false};if(!write(r)){await call(input(r,'cancel'));throw Error('guide_storage_unavailable');}return r;},
  async acknowledge(r,page){const current=read();if(!current||current.id!==r.id||current.guest!==r.guest||current.completed)throw Error('guide_changed');const response=await call({...input(current,'farewell'),page});if(!Number.isSafeInteger(response.next)||response.next<page+1||response.next>response.total)throw Error('invalid_ack');return response;},
  async complete(r){const current=read();if(!current||current.id!==r.id||current.guest!==r.guest)throw Error('guide_changed');const completed={...current,completed:true};if(!write(completed))throw Error('guide_storage_unavailable');return finish(completed);},
  async cancel(r){const current=read();if(!current||current.id!==r.id||current.completed)return false;await call(input(current,'cancel'));clear();return true;}
 };
}
