import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {staticLaunchScript} from './rear-line-progress.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const local=JSON.parse(read('./wrangler.jsonc'));
const live=JSON.parse(read('./wrangler-live.jsonc'));
const {vars,...bindings}=live;
assert.deepEqual(bindings,local,'Production and local Worker definitions must match except release flags');
assert.equal(live.name,'zaamd-friend');
const {FUMBLEZ_RELEASE_ENABLED:fumblez,FUMBLEZ_RELEASE_DATE:date,FUMBLEZ_EXPANSION_ENABLED:expansion,FUMBLEZ_CUSTOMIZATION_ENABLED:customization,...baseVars}=vars;
assert.ok(fumblez===undefined||fumblez==='0'||fumblez==='1');
assert.ok(expansion===undefined||expansion==='0'||expansion==='1');
if(expansion==='1')assert.equal(fumblez,'1');
assert.ok(customization===undefined||customization==='0'||customization==='1');if(customization==='1')assert.equal(expansion,'1');
if(fumblez==='1'){const {releaseDate}=await import('./fumblez-release-content.mjs');assert.equal(releaseDate(date),date);assert.ok(date);}
assert.deepEqual(baseVars,{REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',REAR_HOME_LAUNCH:'1',MISSION_REWARDS_ENABLED:'1',REAR_MISSION_WATCH_ENABLED:'1',MISSION05_LEARNING_ENABLED:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',ARENA_CPU_RELEASE_ENABLED:'1'});
assert.ok(read('./index.html').includes(staticLaunchScript(true)));
assert.ok(read('./.github/workflows/deploy-friend.yml').includes('deploy --config wrangler-live.jsonc'));
console.log('Release configuration, unchanged database bindings and canonical homepage transition verified');
