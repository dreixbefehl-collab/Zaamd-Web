import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {withMissionGrowth} from './mission-growth-client.mjs';
import {withMission05LearningV2} from './mission05-learning-v2-client.mjs';
import {withMissionRewardClient} from './mission-reward-client.mjs';
import {withMissionLevelSelect} from './mission-level-select-client.mjs';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
function parse(html,label){let n=0;for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(m[1].trim())try{new Script(m[1])}catch(e){throw Error(label+' script '+n+': '+e.message)}n++}assert.ok(n>0)}
for(const id of ['mission02','mission03','mission04','mission05','mission06','mission07','mission08','mission08win']){
 const template=readFileSync(id+'.html','utf8'),growth=id==='mission05'?withMission05LearningV2(template):withMissionGrowth(template,id);
 for(const rewards of [false,true]){const page=withMissionLevelSelect(rewards?withMissionRewardClient(growth,id):growth,id,{rewards});assert.match(page,/id="missionLevelSelect"/);parse(page,id+' '+rewards)}
 console.log(id+' guest + registered template compiled');
}
for(const rewards of [true,false]){const page=makeGamerPreviewPage({rewards});assert.match(page,/id="gamerLevelSelect"/);parse(page,'gamer '+rewards)}
console.log('GAMER and all eight mission pages compile');
