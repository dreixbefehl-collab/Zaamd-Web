// Candidate 2, pure dice arithmetic. Not yet a complete battle resolver.
// Inputs are final faces after any applicable card effects.
function check(faces,min=1,max=3){if(!Array.isArray(faces)||faces.length<min||faces.length>max||faces.some(x=>!Number.isInteger(x)||x<1||x>6))throw Error('invalid_faces');}
const sum=xs=>xs.reduce((a,b)=>a+b,0);
export function isDouble(faces){check(faces);return faces.length>=2&&faces.every(x=>x===faces[0]);}
export function normalCritical(faces){check(faces);return faces.filter(x=>x===1).length*50;}
export function normalWinner(a,b){
 check(a);check(b);
 const af=a.includes(6),bf=b.includes(6);
 if(af!==bf)return af?'b':'a';
 if(a.length!==b.length)return (a.length%3+1===b.length)?'b':'a';
 const delta=sum(a)-sum(b);return delta===0?null:delta<0?'a':'b';
}
export function fumbleDoubleDamage(faces){return isDouble(faces)&&faces[0]===6?(faces.length-1)*50:0;}
export function effectiveSpeeds(a,b){
 return {a:a.sp+Math.max(0,Math.floor((a.df-b.df)/50)),b:b.sp+Math.max(0,Math.floor((b.df-a.df)/50))};
}
export function extraCount(winnerSp,opponentSp){return Math.max(0,opponentSp-winnerSp);}
export function candidateImpact(attack,defense,extra,required){
 check(extra,0,required);if(extra.length!==required)throw Error('incomplete_extra_roll');
 const reduction=extra.filter(x=>x===6).length*50,net=attack-reduction-defense;
 return {reduction,net,damage:Math.max(0,net),reflection:Math.max(0,-net)};
}
