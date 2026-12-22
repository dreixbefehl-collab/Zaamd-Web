// Isolated four-unit rules candidate. Normal-roll winner must clear the SP gap.
// The caller resolves ordinary dice and pilot effects; this helper only resolves the hit check.
export function additionalDiceGroups(winnerSp,opponentSp){
 if(![winnerSp,opponentSp].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('invalid_sp');
 const groups=[];for(let gap=Math.max(0,opponentSp-winnerSp);gap>0;gap-=3)groups.push(Math.min(3,gap));
 return groups;
}
export function resolveAdditionalRolls(winnerSp,opponentSp,roll){
 const groups=additionalDiceGroups(winnerSp,opponentSp),rolls=[];
 for(const size of groups){
  const faces=roll(size);
  if(!Array.isArray(faces)||faces.length!==size||faces.some(n=>!Number.isInteger(n)||n<1||n>6))throw Error('invalid_roll');
  rolls.push([...faces]);
  if(faces.includes(6))return {attackAllowed:false,counterattack:false,rolls};
 }
 return {attackAllowed:true,counterattack:false,rolls};
}
