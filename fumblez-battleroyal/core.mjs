// Isolated provisional mechanics. No integration with old Fumblez.
export function makeBag(counts,random=Math.random){
 if(!Array.isArray(counts)||counts.length!==3||counts.some(n=>!Number.isInteger(n)||n<0)||counts.reduce((a,b)=>a+b,0)!==9)throw Error('allocation_must_total_nine');
 const bag=counts.flatMap((n,i)=>Array(n).fill(i+1));
 for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
 return bag;
}
export function selectRoll(counts,bag=[],manual=null,random=Math.random){
 if(manual!==null){if(![1,2,3].includes(manual))throw Error('invalid_selection');return {value:manual,bag:[...bag]};}
 const next=bag.length?[...bag]:makeBag(counts,random);return {value:next.shift(),bag:next};
}
// Ring order is clockwise. Right neighbour is previous (viewed facing centre).
// All clients share the same absolute seat order; SP order determines the opening top seat.
export function initialRing(players){
 if(players.length<2||players.length>6||new Set(players.map(p=>p.id)).size!==players.length)throw Error('invalid_players');
 return [...players].sort((a,b)=>b.sp-a.sp).map(p=>p.id);
}
export function neighbours(ring,id){
 const i=ring.indexOf(id);if(i<0)throw Error('unknown_player');const n=ring.length;
 return {left:ring[(i+1)%n],right:ring[(i+n-1)%n]};
}
export function borrowedPilotOwner(ring,id){return ring.length===2?null:neighbours(ring,id).right;}
export function recordKnockout(ring,scores,killer,victim,moveRight=false){
 if(killer===victim||!ring.includes(killer)||!ring.includes(victim))throw Error('invalid_knockout');
 const nextScores={...scores,[killer]:(scores[killer]??0)+1,[victim]:Math.max(0,(scores[victim]??0)-1)};
 let nextRing=[...ring];if(moveRight&&ring.length>2){nextRing=nextRing.filter(id=>id!==victim);nextRing.splice(nextRing.indexOf(killer),0,victim);}
 return {ring:nextRing,scores:nextScores,winner:nextScores[killer]>=(ring.length===2?1:3)?killer:null};
}
