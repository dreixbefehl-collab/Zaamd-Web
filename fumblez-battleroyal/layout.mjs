// Board seats and dice presentation share the same geometry.
// Coordinates are [row,column]: two seats left-to-right; 3–6 clockwise from the top.
const seats={2:[[1,1],[1,2]],3:[[1,2],[3,3],[3,1]],4:[[1,2],[2,3],[4,2],[2,1]],5:[[1,2],[2,3],[3,3],[3,1],[2,1]],6:[[1,2],[2,3],[3,3],[4,2],[3,1],[2,1]]};
export function seatPositions(size){const p=seats[size];if(!p)throw Error('invalid_size');return p.map(x=>[...x]);}
export function diceLayout(ring,turn,target){
 const positions=seatPositions(ring.length),a=ring.indexOf(turn),b=ring.indexOf(target);
 if(a<0||b<0||a===b)throw Error('invalid_duel');
 const [ar,ac]=positions[a],[br,bc]=positions[b],vertical=ac===bc;
 const turnFirst=vertical?ar<br:ac<bc;
 const groups=[{id:turn,color:'green'},{id:target,color:'red'}];
 return {direction:vertical?'vertical':'horizontal',groups:turnFirst?groups:groups.reverse()};
}
