// Approved reward per verified win, including repeat clears. Mission 01 awards nothing.
export const MISSION_WIN_CHIPS=Object.freeze({"mission":0,"mission02":4,"mission03":4,"mission04":4,"mission05":4,"mission06":4,"mission07":5,"mission08":5,"mission08win":5});
export const missionWinChips=id=>typeof id==='string'&&Object.hasOwn(MISSION_WIN_CHIPS,id)?MISSION_WIN_CHIPS[id]:0;

// Each mission starts independently at level one in this release generation.
export const MISSION_GROWTH_GENERATION=1;
export function missionGrowthLevel(player,id){const n=player?.missionGrowth?.generation===MISSION_GROWTH_GENERATION?player.missionGrowth.losses?.[id]:0;return missionWinChips(id)?Math.min(5,1+(Number.isSafeInteger(n)&&n>=0?n:0)):1}
export function advanceMissionGrowth(player,id){if(!missionWinChips(id))return;if(player.missionGrowth?.generation!==MISSION_GROWTH_GENERATION)player.missionGrowth={generation:MISSION_GROWTH_GENERATION,losses:{}};player.missionGrowth.losses[id]=Math.min(4,missionGrowthLevel(player,id));}

// Legacy growth counters recorded at most four wins. Treat those as already
// rewarded; the old data cannot distinguish whether Lv5 was ever cleared.
export function missionClearedLevels(p,id){
 if(!missionWinChips(id))return 0;
 const n=p?.missionClears?.[id];
 return Math.max(missionGrowthLevel(p,id)-1,Number.isInteger(n)?Math.min(5,Math.max(0,n)):0);
}
export function recordMissionLevel(p,id,level){
 p.missionClears??={};p.missionClears[id]=Math.max(missionClearedLevels(p,id),level);
}
export function gamerClearedLevels(p){return Number.isInteger(p?.gamerClears)?Math.min(5,Math.max(0,p.gamerClears)):0}
export const GAMER_UNITS=Object.freeze(['KING','KNIGHT','EMPEROR']);
export const validGamerUnit=unit=>GAMER_UNITS.includes(unit);
export function gamerUnitCleared(p,unit){const n=validGamerUnit(unit)?p?.gamerUnitClears?.[unit]:0;return Number.isInteger(n)?Math.min(5,Math.max(0,n)):0}
export function recordGamerUnit(p,unit,level){if(!validGamerUnit(unit))return;p.gamerUnitClears??={};p.gamerUnitClears[unit]=Math.max(gamerUnitCleared(p,unit),level)}
export function playerLevelProgress(p){return {gamer:gamerClearedLevels(p),gamerUnits:Object.fromEntries(GAMER_UNITS.map(unit=>[unit,gamerUnitCleared(p,unit)])),missions:Object.fromEntries(Object.keys(MISSION_WIN_CHIPS).filter(missionWinChips).map(id=>[id,missionClearedLevels(p,id)]))}}
