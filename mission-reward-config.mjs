// Approved reward per verified win, including repeat clears. Mission 01 awards nothing.
export const MISSION_WIN_CHIPS=Object.freeze({"mission":0,"mission02":4,"mission03":4,"mission04":4,"mission05":4,"mission06":4,"mission07":5,"mission08":5,"mission08win":5});
export const missionWinChips=id=>typeof id==='string'&&Object.hasOwn(MISSION_WIN_CHIPS,id)?MISSION_WIN_CHIPS[id]:0;

// Each mission starts independently at level one in this release generation.
export const MISSION_GROWTH_GENERATION=1;
export function missionGrowthLevel(player,id){const n=player?.missionGrowth?.generation===MISSION_GROWTH_GENERATION?player.missionGrowth.losses?.[id]:0;return missionWinChips(id)?Math.min(5,1+(Number.isSafeInteger(n)&&n>=0?n:0)):1}
export function advanceMissionGrowth(player,id){if(!missionWinChips(id))return;if(player.missionGrowth?.generation!==MISSION_GROWTH_GENERATION)player.missionGrowth={generation:MISSION_GROWTH_GENERATION,losses:{}};player.missionGrowth.losses[id]=Math.min(4,missionGrowthLevel(player,id));}

// Read-only next-win preview, using exactly the same level and amount as ticket issuance.
export function missionRewardAmounts(player){return Object.fromEntries(Object.keys(MISSION_WIN_CHIPS).filter(id=>missionWinChips(id)>0).map(id=>[id,missionWinChips(id)*missionGrowthLevel(player,id)]))}
