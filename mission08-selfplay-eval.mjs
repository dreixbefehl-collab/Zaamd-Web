// Offline candidate evaluation. No production import; all movement comes from mission rules.
export const profiles=Object.freeze({
 baseline:{support:0,mobility:0,crown:0,trap:0},
 escort:{support:24,mobility:12,crown:12,trap:12},
 initiative:{support:14,mobility:22,crown:24,trap:10},
 balanced:{support:20,mobility:14,crown:20,trap:20}
});
export function coordinationFeatures({map,cells,score,side,hasPieceCrown}){
 const foe=side==='black'?'white':'black',mine=map[side],enemy=map[foe],danger=map[foe+'Range'];
 const major=p=>p.k!=='soldier'&&p.k!=='core_2',big=mine.filter(x=>major(x.p));
 const advance=(i,j)=>side==='black'?Math.floor(j/5)>Math.floor(i/5):Math.floor(j/5)<Math.floor(i/5);
 const top=i=>cells[i].at(-1);
 let support=0,mobility=0,crown=0,trap=0;
 for(const a of big){
  const safe=!danger.has(a.i);
  if(mine.some(b=>b.i!==a.i&&b.range.has(a.i)))support++;
  if(safe){
   // Safe forward destinations and actual independent supporting coverage.
   const forward=[...a.range].filter(j=>advance(a.i,j)&&!danger.has(j)&&(!top(j)||top(j).side===side&&cells[j].length===1));
   mobility+=Math.min(3,forward.length);
   support+=Math.min(2,forward.filter(j=>mine.some(b=>b.i!==a.i&&b.i!==j&&!danger.has(b.i)&&b.range.has(j))).length);
  }
 }
 for(let i=0;i<cells.length;i++){
  for(const p of cells[i]){
   if(p.side!==side||!hasPieceCrown(p))continue;
   // A crown below friendly cover is not equivalent to an exposed crown.
   if(top(i)?.side===foe){trap+=2;continue}
   if(top(i)===p&&danger.has(i))trap+=1;
   if(top(i)===p&&enemy.some(a=>major(a.p)&&a.p.lv<3&&a.range.has(i)))trap+=0.5;
  }
 }
 for(const e of enemy){
  if(!hasPieceCrown(e.p))continue;
  const attackers=big.filter(a=>!danger.has(a.i)&&a.range.has(e.i));
  crown+=Math.min(2,attackers.length)*(score[side]>=1.5?2:1);
 }
 return {support,mobility,crown,trap};
}
export function coordinationValue(args,profile){
 const a=coordinationFeatures(args),b=coordinationFeatures({...args,side:args.side==='black'?'white':'black'});
 return profile.support*(a.support-b.support)+profile.mobility*(a.mobility-b.mobility)+profile.crown*(a.crown-b.crown)-profile.trap*(a.trap-b.trap);
}
