import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MISSION_WIN_CHIPS,missionWinChips,missionRewardAmounts} from './mission-reward-config.mjs';
assert.deepEqual(MISSION_WIN_CHIPS,{"mission":0,"mission02":4,"mission03":4,"mission04":4,"mission05":4,"mission06":4,"mission07":5,"mission08":5,"mission08win":5});
import {renderMissionRewards} from './rear-line-home.mjs';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
let seen=0;
for(const [,id,card] of html.matchAll(/<a class="db-btn tr-entry" id="trMission[^"]*" href="(mission\w*)\.html[^"]*" hidden>([\s\S]*?)<\/a>/g)){
 const amount=missionWinChips(id);
 const labels=[...card.matchAll(/<span class="mission-chip-reward" data-mission-reward="(mission\w*)">登録者獲得チップ：ログイン後に表示<\/span>/g)].map(m=>m[1]);
 assert.deepEqual(labels,amount?[id]:[]);seen++;
}
assert.equal(seen,9);assert.equal(missionWinChips('unknown'),0);assert.equal(missionWinChips('__proto__'),0);assert.equal(missionWinChips(null),0);
console.log('Approved mission reward table and menu labels passed');

const p={missionGrowth:{generation:1,losses:{mission02:1,mission05:4,mission07:2,mission08win:3}}};
const before=JSON.stringify(p),amounts=missionRewardAmounts(p);
assert.deepEqual(amounts,{mission02:8,mission03:4,mission04:4,mission05:20,mission06:4,mission07:15,mission08:5,mission08win:20});
assert.equal(JSON.stringify(p),before);
assert.equal(missionRewardAmounts({missionGrowth:{generation:0,losses:{mission05:4}}}).mission05,4);
const rendered=renderMissionRewards(html,amounts);
for(const [id,amount] of Object.entries(amounts))assert.ok(rendered.includes('data-mission-reward="'+id+'">登録者獲得チップ：'+amount+' CHIP</span>'));
assert.equal(renderMissionRewards(html),html);
assert.equal((renderMissionRewards(html,null,true).match(/取得できません（再読み込み）/g)||[]).length,8);
assert.ok(!rendered.includes('4〜20 CHIP')&&!rendered.includes('5〜25 CHIP'));
console.log('Independent next-win amounts and guest/unavailable labels passed');
