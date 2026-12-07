// Isolated server-only proof job. Do not expose these methods directly to a client.
// One serialized instance per issued ticket. Persist only a trusted checkpoint.
// A retried start cannot replace the original event list; advance never accepts events.
import {verifyGamerReplaySlice} from './friend-gamer-replay-slice.mjs';
import {MAX_EVENTS} from './friend-cpu-replay.mjs';
const META='gamer-proof-meta-v2',EVENTS='gamer-proof-events-v2',STATE='gamer-proof-state-v2';
const reject=error=>({error});
const allowedTicket=t=>t?.version===2&&t.difficulty==='GAMER'&&typeof t.id==='string'&&/^[a-f0-9]{32}$/.test(t.id)&&Number.isInteger(t.seed)&&t.seed>=0&&t.seed<=0xffffffff&&Number.isSafeInteger(t.expiresAt);
const identity=t=>JSON.stringify([t.id,t.version,t.difficulty,t.seed,t.expiresAt]);
export function createGamerProofJob(storage,engine,gamerPolicy,clock=Date.now){
 let queue=Promise.resolve();
 function serial(task){const p=queue.then(task);queue=p.catch(()=>{});return p}
 async function load(ticket){
  if(!allowedTicket(ticket)||ticket.expiresAt<=clock())return reject('invalid_ticket');
  const meta=await storage.get(META);
  if(!meta||meta.identity!==identity(ticket))return reject('invalid_ticket');
  return {meta,state:await storage.get(STATE)};
 }
 function status(state){
  if(state.verdict)return {done:true,verdict:state.verdict};
  return {pending:true,processed:state.checkpoint?.next??0,slices:state.slices};
 }
 return {
  start(ticket,events){return serial(async()=>{
   if(!allowedTicket(ticket)||ticket.expiresAt<=clock())return reject('invalid_ticket');
   if(!Array.isArray(events)||!events.length||events.length>MAX_EVENTS)return reject('invalid_events');
   const encoded=JSON.stringify(events);
   if(new TextEncoder().encode(encoded).length>240000)return reject('invalid_events');
   const meta=await storage.get(META);
   if(meta){
    if(meta.identity!==identity(ticket))return reject('invalid_ticket');
    if(await storage.get(EVENTS)!==encoded)return reject('proof_conflict');
    return status(await storage.get(STATE));
   }
   const state={slices:0,checkpoint:null};
   // The transaction keeps proof metadata, immutable input and state atomic.
   await storage.transaction(async tx=>{
    await tx.put(META,{identity:identity(ticket),expiresAt:ticket.expiresAt});
    await tx.put(EVENTS,encoded);await tx.put(STATE,state);
   });
   return status(state);
  })},
  advance(ticket){return serial(async()=>{
   const loaded=await load(ticket);if(loaded.error)return loaded;
   const state=loaded.state;
   if(state.verdict)return status(state);
   // At most 30 searches in a normal 30-round game; event-only slices also
   // need a bound (5000 events / 500). Extra margin for timeout/setup slices.
   if(state.slices>=45)return reject('proof_limit');
   const events=JSON.parse(await storage.get(EVENTS));
   const result=verifyGamerReplaySlice(engine,ticket,events,state.checkpoint,{gamerPolicy});
   const next=result.pending?{slices:state.slices+1,checkpoint:result.checkpoint}:{slices:state.slices+1,verdict:result};
   await storage.put(STATE,next);
   return status(next);
  })},
  inspect(ticket){return serial(async()=>{const r=await load(ticket);return r.error?r:status(r.state)})}
 };
}
