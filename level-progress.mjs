// Shared browser-local growth history. Cleared lower levels are immutable.
// No new network calls, no server search. One independent key per mode/mission.
export function createLevelProgress(storage,key,legacy=null){
 let data={version:2,cleared:0,levels:[[],[],[],[],[]]};
 const normalize=entries=>Array.isArray(entries)?entries.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&x[0].length<=12000&&Number.isInteger(x[1])&&x[1]>=1&&x[1]<=4).slice(-60):[];
 try{
  const v=JSON.parse(storage?.getItem(key)||'null');
  if(v?.version===2&&Number.isInteger(v.cleared)&&v.cleared>=0&&v.cleared<=5&&Array.isArray(v.levels)&&v.levels.length===5)data={version:2,cleared:v.cleared,levels:v.levels.map(normalize)};
  else if(legacy){
   const old=JSON.parse(storage?.getItem(legacy)||'null');
   if(old?.version===1&&Number.isSafeInteger(old.losses)&&old.losses>=0){data.cleared=Math.min(5,old.losses);data.levels[Math.min(4,data.cleared)]=normalize(old.entries)}
  }
 }catch{}
 function save(){try{storage?.setItem(key,JSON.stringify(data))}catch{}}
 function status(){return {cleared:data.cleared,unlocked:Math.min(5,data.cleared+1)}}
 function syncCleared(n){if(Number.isInteger(n)&&n>=0&&n<=5&&n>data.cleared){const current=data.levels[Math.min(4,data.cleared)];data.cleared=n;const i=Math.min(4,n);if(!data.levels[i].length)data.levels[i]=current.map(e=>[...e]);save()}return status()}
 function evidence(level){return new Map(data.levels[level-1]??[])}
 function win(level,trace=[]){
  if(!Number.isInteger(level)||level<1||level>status().unlocked)return {error:'locked'};
  const first=level>data.cleared;
  if(!first&&level!==5)return {...status(),first:false,learned:false};
  const memory=evidence(level);
  for(const entry of trace.slice(-60)){const k=typeof entry==='string'?entry:entry?.key;if(typeof k!=='string'||k.length>12000)continue;const count=memory.get(k)||0;memory.delete(k);memory.set(k,Math.min(4,count+1))}
  const next=normalize([...memory]);
  if(first)data.cleared=level;
  // First clear of a lower level trains only the next level, not the frozen one.
  data.levels[level===5?4:level]=next;
  save();return {...status(),first,learned:true};
 }
 return {status,syncCleared,evidence,win};
}
export const unlockedLevel=cleared=>Math.min(5,Math.max(0,Number.isInteger(cleared)?cleared:0)+1);
export const validLevel=(level,cleared)=>Number.isInteger(level)&&level>=1&&level<=unlockedLevel(cleared);
export const firstClear=(cleared,level)=>validLevel(level,cleared)&&level>cleared;
