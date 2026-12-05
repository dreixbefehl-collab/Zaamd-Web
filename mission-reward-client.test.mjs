import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withMissionRewardClient,missionRewardClientSource} from './mission-reward-client.mjs';
import {MISSION_WIN_CHIPS} from './mission-reward-config.mjs';
for(const [id,n] of Object.entries(MISSION_WIN_CHIPS)){
 const html=readFileSync(new URL('./'+id+'.html',import.meta.url),'utf8');
 const page=withMissionRewardClient(html,id);
 if(!n){assert.equal(page,html);continue}
 assert.ok(page.includes('createMissionRewardClient('+JSON.stringify(id)+','+n+')'));
 assert.equal(page.split('missionRewardClient.start();').length,2);
 assert.equal(page.split('void missionRewardClient.finish(w,panel);').length,2);
 assert.ok(page.includes('async function post(action,body)'));
 assert.ok(!html.includes('missionRewardClient.start();'));
}
assert.equal(withMissionRewardClient('test','unknown'),'test');
assert.throws(()=>withMissionRewardClient('test','mission02'));
console.log('Mission reward UI injection: registered-only Worker entry, each approved amount, unchanged static/mission01 source, and exact hook boundaries passed');
