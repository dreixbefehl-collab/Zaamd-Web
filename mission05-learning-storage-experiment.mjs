// Experimental browser-compatible persistence. Not loaded by production pages.
// Only the learner's private data is stored, never progress, reward or account state.
export const MAX_LEARNING_BYTES=65536;
export const LEARNING_KEY='zaamd-web.mission05.learning-experiment.v1';
export function createLearningStore(storage,key=LEARNING_KEY){
 const byteLength=s=>new TextEncoder().encode(s).length;
 const validState=s=>s&&Object.getPrototypeOf(s)===Object.prototype&&s.core&&Array.isArray(s.core.accepted)&&Array.isArray(s.core.pending)&&Array.isArray(s.core.history)&&Array.isArray(s.evidence)&&s.core.accepted.length<=8&&s.core.pending.length<=8&&s.core.history.length<=32&&s.evidence.length<=48;
 function read(){
  try{
   const raw=storage.getItem(key);if(!raw||byteLength(raw)>MAX_LEARNING_BYTES)return null;
   const data=JSON.parse(raw);
   return data?.version===1&&validState(data.state)?data.state:null;
  }catch{return null}
 }
 function write(state){
  try{
   if(!validState(state))return false;
   const raw=JSON.stringify({version:1,state});
   if(byteLength(raw)>MAX_LEARNING_BYTES)return false;
   storage.setItem(key,raw);return true;
  }catch{return false}
 }
 return {read,write};
}
// The actual battle logic owns the outcome. Incomplete or duplicate outcomes
// never update memory; a new match reads the last completed saved state.
export function createLearningLifecycle({store,createLearner}){
 let learner=null,trace=[],active=false;
 function begin(){
  try{learner=createLearner(store.read())}catch{learner=createLearner(null)}
  trace=[];active=true;
  return learner.memory();
 }
 function record(decision){
  if(active&&trace.length<10)trace.push(structuredClone(decision));
 }
 function finish(winner){
  if(!active||!['white','black'].includes(winner))return false;
  active=false;
  if(!trace.length)return false;
  learner.observe({winner,trace});return store.write(learner.snapshot());
 }
 function abandon(){active=false;trace=[];}
 return {begin,record,finish,abandon};
}
