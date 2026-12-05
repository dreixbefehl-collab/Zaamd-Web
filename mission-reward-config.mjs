// Approved reward per verified win, including repeat clears. Mission 01 awards nothing.
export const MISSION_WIN_CHIPS=Object.freeze({"mission":0,"mission02":3,"mission03":4,"mission04":4,"mission05":4,"mission06":4,"mission07":5,"mission08":5,"mission08win":5});
export const missionWinChips=id=>typeof id==='string'&&Object.hasOwn(MISSION_WIN_CHIPS,id)?MISSION_WIN_CHIPS[id]:0;
