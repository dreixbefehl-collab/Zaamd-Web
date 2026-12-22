// Confirmed small pilot rules, independent of event ordering and combat integration.
function count(faces,face){if(!Array.isArray(faces)||faces.length<1||faces.length>3||faces.some(n=>!Number.isInteger(n)||n<1||n>6))throw Error('invalid_normal_roll');return faces.filter(n=>n===face).length;}
// Own or legitimately hunted active Master Bull unlocks Knight forms.
export function canChooseKnightForm(machine,...activePilots){return machine==='騎'&&activePilots.includes('bull-master');}
export function inmaNormalCount(previous,ownFaces,multiplicity=1){if(!Number.isInteger(previous)||previous<0||previous>6)throw Error('invalid_count');if(!Number.isInteger(multiplicity)||multiplicity<1||multiplicity>3)throw Error('invalid_multiplicity');return Math.min(6,previous+count(ownFaces,6)*multiplicity);}
export function inmaAfterAttack(value,hit){return hit?0:value;}
export function artsAttackBonus(ownFaces){return count(ownFaces,1)*50;}
export function kulSelfDamage(ownFaces){return count(ownFaces,6)*50;}
export function respawnBasics(maxHp){if(!Number.isSafeInteger(maxHp)||maxHp<=0)throw Error('invalid_hp');return {hp:maxHp,form:1,inmaCount:0};}
