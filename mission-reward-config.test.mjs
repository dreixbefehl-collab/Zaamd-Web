import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MISSION_WIN_CHIPS,missionWinChips} from './mission-reward-config.mjs';
assert.deepEqual(MISSION_WIN_CHIPS,{"mission":0,"mission02":4,"mission03":4,"mission04":4,"mission05":4,"mission06":4,"mission07":5,"mission08":5,"mission08win":5});
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
let seen=0;
for(const [,id,card] of html.matchAll(/<a class="db-btn tr-entry" id="trMission[^"]*" href="(mission\w*)\.html[^"]*" hidden>([\s\S]*?)<\/a>/g)){
 const amount=missionWinChips(id);
 const labels=[...card.matchAll(/<span class="mission-chip-reward" data-mission-reward="([^"]+)">登録者獲得チップ：ログイン後に表示<\/span>/g)].map(m=>m[1]);
 assert.deepEqual(labels,amount?[id]:[]);seen++;
}
assert.equal(seen,9);assert.equal(missionWinChips('unknown'),0);assert.equal(missionWinChips('__proto__'),0);assert.equal(missionWinChips(null),0);
console.log('Approved mission reward table and menu labels passed');
