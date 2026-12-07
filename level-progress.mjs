// Compact, immutable first-clear records; Lv5's recent record is separate.
// Store board fingerprints rather than thousands of repeated board strings.
export function levelEvidenceKey(s){
 if(/^h:[0-9a-f]{16}$/.test(s))return s;
 let a=2166136261,b=0x9e3779b9;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,0x85ebca6b);b=(b<<13)|(b>>>19)}
 return 'h:'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}
export function createLevelProgress(storage,key,legacy=null){
 let data={version:3,cleared:0,stages:[[],[],[],[]],base:[[],[],[],[],[]],recent:[]};
 const normalize=(entries,limit=60)=>Array.isArray(entries)?entries.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&x[0].length<=12000&&Number.isInteger(x[1])&&x[1]>=1&&x[1]<=4).slice(-limit).map(([k,v])=>[levelEvidenceKey(k),v]):[];
 try{
  const v=JSON.parse(storage?.getItem(key)||'null');
  if(v?.version===3&&Number.isInteger(v.cleared)&&v.cleared>=0&&v.cleared<=5&&v.stages?.length===4&&v.base?.length===5)data={version:3,cleared:v.cleared,stages:v.stages.map(x=>normalize(x)),base:v.base.map(x=>normalize(x,300)),recent:normalize(v.recent)};
  else if(v?.version===2&&Number.isInteger(v.cleared)&&v.cleared>=0&&v.cleared<=5&&v.levels?.length===5){
   data.cleared=v.cleared;
   // Retain all recoverable observations from previous snapshots without
   // multiplying already-inherited counts.
   data.base=v.levels.map(x=>normalize(x));
  }else if(legacy){
   const old=JSON.parse(storage?.getItem(legacy)||'null');
   if(old?.version===1&&Number.isSafeInteger(old.losses)&&old.losses>=0){data.cleared=Math.min(5,old.losses);data.base[Math.min(4,data.cleared)]=normalize(old.entries)}
  }
 }catch{}
 function save(){try{storage?.setItem(key,JSON.stringify(data))}catch{}}
 function status(){return {cleared:data.cleared,unlocked:Math.min(5,data.cleared+1)}}
 function syncCleared(n){if(Number.isInteger(n)&&n>=0&&n<=5&&n>data.cleared){data.cleared=n;save()}return status()}
 function evidence(level){
  const m=new Map();
  for(let i=0;i<level;i++)for(const [k,v] of data.base[i]??[])m.set(k,Math.max(m.get(k)||0,v));
  const add=entries=>{for(const [k,v] of entries)m.set(k,Math.min(4,(m.get(k)||0)+v))};
  for(let i=0;i<level-1;i++)add(data.stages[i]??[]);
  if(level===5)add(data.recent);
  // Allow old mission lookup by raw board key; iteration sends compact keys.
  m.get=k=>Map.prototype.get.call(m,levelEvidenceKey(k));
  return m;
 }
 function win(level,trace=[]){
  if(!Number.isInteger(level)||level<1||level>status().unlocked)return {error:'locked'};
  const first=level>data.cleared;
  if(!first&&level!==5)return {...status(),first:false,learned:false};
  const memory=new Map(level===5?data.recent:[]);
  for(const entry of trace.slice(-60)){const raw=typeof entry==='string'?entry:entry?.key;if(typeof raw!=='string'||raw.length>12000)continue;const k=levelEvidenceKey(raw),count=memory.get(k)||0;memory.delete(k);memory.set(k,Math.min(4,count+1))}
  const next=normalize([...memory]);
  if(first)data.cleared=level;
  if(level===5)data.recent=next;else data.stages[level-1]=next;
  save();return {...status(),first,learned:true};
 }
 return {status,syncCleared,evidence,win};
}
export const unlockedLevel=cleared=>Math.min(5,Math.max(0,Number.isInteger(cleared)?cleared:0)+1);
export const validLevel=(level,cleared)=>Number.isInteger(level)&&level>=1&&level<=unlockedLevel(cleared);
export const firstClear=(cleared,level)=>validLevel(level,cleared)&&level>cleared;
