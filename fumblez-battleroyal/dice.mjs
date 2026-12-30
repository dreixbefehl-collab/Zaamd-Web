// Candidate 2, pure dice arithmetic. Not yet a complete battle resolver.
// Inputs are final faces after any applicable card effects.
function check(faces,min=1,max=3){if(!Array.isArray(faces)||faces.length<min||faces.length>max||faces.some(x=>!Number.isInteger(x)||x<1||x>6))throw Error('invalid_faces');}
const sum=xs=>xs.reduce((a,b)=>a+b,0);
// Inherited pilot trigger: any repeated face, including a pair within three dice.
export function hasRepeatedFace(faces){check(faces);return new Set(faces).size<faces.length;}
// Legacy v1 all-identical check remains available for old saved games.
export function isDouble(faces){check(faces);return faces.length>=2&&faces.every(x=>x===faces[0]);}
export function normalCritical(faces){check(faces);return faces.filter(x=>x===1).length*50;}
// In the dice-count matchup, 2 beats 1, 3 beats 2, and 1 beats 3.
export function diceCountWinner(a,b){
 return a===b?null:a%3+1===b?'b':'a';
}
export function normalWinner(a,b){
 check(a);check(b);
 const af=a.includes(6),bf=b.includes(6);
 if(af!==bf)return af?'b':'a';
 if(a.length!==b.length)return diceCountWinner(a.length,b.length);
 const delta=sum(a)-sum(b);return delta===0?null:delta<0?'a':'b';
}
export function fumbleDoubleDamage(faces){return isDouble(faces)&&faces[0]===6?(faces.length-1)*50:0;}
// Deck rules: count sixes, even if the other die is not a six.
export function deckFumbleDamage(faces){check(faces);return Math.max(0,faces.filter(x=>x===6).length-1)*50;}
export function effectiveSpeeds(a,b){
 // Match the legacy rule: lower DF gains effective SP, never the heavier side.
 return {a:a.sp+Math.max(0,Math.floor((b.df-a.df)/50)),b:b.sp+Math.max(0,Math.floor((a.df-b.df)/50))};
}
export function extraCount(winnerSp,opponentSp){return Math.max(0,opponentSp-winnerSp);}
export function candidateImpact(attack,defense,extra,required){
 check(extra,0,required);if(extra.length!==required)throw Error('incomplete_extra_roll');
 const reduction=extra.filter(x=>x===6).length*50,net=attack-reduction-defense;
 return {reduction,net,damage:Math.max(0,net),reflection:Math.max(0,-net)};
}

// Normal roll only. Additional dice never cause this direct self-damage.
export function normalFumbleOutcome({ring,scores,turn,opponent,turnHp,opponentHp,turnFaces,opponentFaces}){
 if(turn===opponent||!ring.includes(turn)||!ring.includes(opponent)||ring.length<2||ring.length>6||turnHp<=0||opponentHp<=0)throw Error('invalid_duel');
 const damage={[turn]:fumbleDoubleDamage(turnFaces),[opponent]:fumbleDoubleDamage(opponentFaces)};
 const hp={[turn]:Math.max(0,turnHp-damage[turn]),[opponent]:Math.max(0,opponentHp-damage[opponent])};
 const defeated=[turn,opponent].filter(id=>hp[id]===0),nextScores={...scores};
 let winner=null,credit=null;
 if(defeated.length===2&&ring.length>2){for(const id of defeated)nextScores[id]=Math.max(0,(scores[id]??0)-1);}
 else if(defeated.length){const victim=defeated[0];credit=victim===turn?opponent:turn;nextScores[victim]=Math.max(0,(scores[victim]??0)-1);nextScores[credit]=(scores[credit]??0)+1;if(nextScores[credit]>=(ring.length===2?1:3))winner=credit;}
 return {damage,hp,defeated,scores:nextScores,winner,credit,endsDuel:defeated.length>0,respawn:ring.length>2&&!winner?defeated:[]};
}
