// Experimental browser-compatible persistence. Not loaded by production pages.
// Only the learner's private data is stored, never progress, reward or account state.
export const MAX_LEARNING_BYTES=65536;
export const LEARNING_KEY='zaamd-web.mission05.learning-experiment.v1';
export function createLearningStore(storage,key=LEARNING_KEY){
 const byteLength=s=>new TextEncoder().encode(s).length;
 const plain=v=>v!==null&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype;
 const keyOk=k=>typeof k==='string'&&k.length>0&&k.length<=16000;
 const moveOk=v=>typeof v==='string'&&v.length>0&&v.length<=256;
 const movesOk=v=>Array.isArray(v)&&v.length<=4&&v.every(moveOk)&&new Set(v).size===v.length;
 const pairs=(v,max,valid)=>Array.isArray(v)&&v.length<=max&&v.every(x=>Array.isArray(x)&&x.length===2&&keyOk(x[0])&&valid(x[1]))&&new Set(v.map(x=>x[0])).size===v.length;
 const validState=s=>plain(s)&&plain(s.core)&&
  pairs(s.core.accepted,8,movesOk)&&
  pairs(s.core.pending,8,p=>plain(p)&&movesOk(p.used)&&moveOk(p.choice)&&!p.used.includes(p.choice)&&Number.isInteger(p.wins)&&p.wins>=0&&p.wins<=1)&&
  pairs(s.core.history,32,movesOk)&&
  pairs(s.evidence,48,e=>plain(e)&&[0,1].includes(e.wins)&&Number.isInteger(e.losses)&&e.losses>=0&&e.losses<=2)&&
  !s.core.accepted.some(([k])=>s.core.pending.some(([p])=>p===k));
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
  trace=[];active=true;
  try{learner=createLearner(store.read());return learner.memory()}catch{
   try{learner=createLearner(null);return learner.memory()}catch{learner=null;active=false;return new Map()}
  }
 }
 function record(decision){
  if(active&&trace.length<10)try{trace.push(structuredClone(decision))}catch{active=false;trace=[]}
 }
 function finish(winner){
  if(!active||!['white','black'].includes(winner))return false;
  active=false;
  if(!trace.length)return false;
  try{learner.observe({winner,trace});return store.write(learner.snapshot())}catch{return false}finally{trace=[]}
 }
 function abandon(){active=false;trace=[];}
 return {begin,record,finish,abandon};
}
