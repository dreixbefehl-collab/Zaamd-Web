import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {staticLaunchScript} from './rear-line-progress.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const local=JSON.parse(read('./wrangler.jsonc'));
const live=JSON.parse(read('./wrangler-live.jsonc'));
const {vars,assets,...bindings}=live;
assert.deepEqual(assets,{directory:'/tmp/br-live-staged',binding:'BR_ASSETS',run_worker_first:true,html_handling:'none',not_found_handling:'none'});
assert.deepEqual(bindings,local,'Production and local Worker definitions must match except release flags');
assert.equal(live.name,'zaamd-friend');
const {FUMBLEZ_RELEASE_ENABLED:fumblez,FUMBLEZ_RELEASE_DATE:date,FUMBLEZ_EXPANSION_ENABLED:expansion,FUMBLEZ_CUSTOMIZATION_ENABLED:customization,FUMBLEZ_PATCHES_ENABLED:patches,FUMBLEZ_CPU_CUSTOMIZATION_ENABLED:cpuCustomization,FUMBLEZ_LEGACY_CLOSING:closing,BATTLEROYAL_ENABLED:br,BATTLEROYAL_HOME_ENABLED:brHome,BATTLEROYAL_ARENA_ENABLED:brArena,BATTLEROYAL_PREDICTION_ENABLED:brPrediction,BATTLEROYAL_SPEED_FLOW_ENABLED:brSpeedFlow,BATTLEROYAL_THREE_PLAYER_ENABLED:brThree,BATTLEROYAL_PROLOGUE_ENABLED:brPrologue,BATTLEROYAL_CARD_PROGRESSION_ENABLED:brProgress,BATTLEROYAL_GOD_EYES_ENABLED:brGodEyes,BR_SPECIAL_TRIAL_ENABLED:brSpecialTrial,BR_PUBLIC_SPECIALS_ENABLED:brPublicSpecials,CHRISTMAS_EVENT_ENABLED:christmasEvent,...baseVars}=vars;
assert.ok(fumblez===undefined||fumblez==='0'||fumblez==='1');
assert.ok(expansion===undefined||expansion==='0'||expansion==='1');
if(expansion==='1')assert.equal(fumblez,'1');
assert.ok(customization===undefined||customization==='0'||customization==='1');if(customization==='1')assert.equal(expansion,'1');
assert.ok(patches===undefined||patches==='0'||patches==='1');if(patches==='1')assert.equal(customization,'1');
assert.ok(cpuCustomization===undefined||cpuCustomization==='0'||cpuCustomization==='1'||cpuCustomization==='2'||cpuCustomization==='3'||cpuCustomization==='4'||cpuCustomization==='5'||cpuCustomization==='6'||cpuCustomization==='7'||cpuCustomization==='8'||cpuCustomization==='9'||cpuCustomization==='10'||cpuCustomization==='11'||cpuCustomization==='12'||cpuCustomization==='13'||cpuCustomization==='14'||cpuCustomization==='15'||cpuCustomization==='16'||cpuCustomization==='17'||cpuCustomization==='18'||cpuCustomization==='19'||cpuCustomization==='20'||cpuCustomization==='21');if(cpuCustomization==='1'||cpuCustomization==='2'||cpuCustomization==='3'||cpuCustomization==='4'||cpuCustomization==='5'||cpuCustomization==='6'||cpuCustomization==='7'||cpuCustomization==='8'||cpuCustomization==='9'||cpuCustomization==='10'||cpuCustomization==='11'||cpuCustomization==='12'||cpuCustomization==='13'||cpuCustomization==='14'||cpuCustomization==='15'||cpuCustomization==='16'||cpuCustomization==='17'||cpuCustomization==='18'||cpuCustomization==='19'||cpuCustomization==='20'||cpuCustomization==='21')assert.equal(patches,'1');
if(fumblez==='1'){const {releaseDate}=await import('./fumblez-release-content.mjs');assert.equal(releaseDate(date),date);assert.ok(date);}
assert.ok(christmasEvent===undefined||christmasEvent==='0'||christmasEvent==='1');
assert.deepEqual(baseVars,{REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',REAR_HOME_LAUNCH:'1',MISSION_REWARDS_ENABLED:'1',REAR_MISSION_WATCH_ENABLED:'1',MISSION05_LEARNING_ENABLED:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',ARENA_CPU_RELEASE_ENABLED:'1'});
assert.ok(read('./index.html').includes(staticLaunchScript(true)));
assert.ok(read('./.github/workflows/deploy-friend.yml').includes('deploy --config wrangler-live.jsonc'));
assert.ok(read('./.github/workflows/deploy-friend.yml').includes('python3 fumblez-battleroyal/stage.py /tmp/br-live-staged'));
for(const flag of [closing,br,brHome,brArena,brPrediction,brSpeedFlow,brThree,brPrologue,brProgress,brGodEyes,brSpecialTrial,brPublicSpecials])assert.ok(flag===undefined||flag==='0'||flag==='1');
if(brPublicSpecials==='1'){assert.equal(brPrologue,'1');assert.equal(brProgress,'1');}
if(brPrologue==='1'){assert.equal(brThree,'1');assert.equal(brProgress,'1');assert.equal(brGodEyes,'1');}
if(brSpeedFlow==='1')assert.equal(br,'1');
if(brThree==='1'){assert.equal(br,'1');assert.equal(brSpeedFlow,'1');}
if(br==='1'){
 assert.equal(fumblez,'0');assert.equal(closing,'1');
 for(const flag of [expansion,customization,patches,cpuCustomization])assert.ok(flag===undefined||flag==='0');
 assert.equal(brHome,'1');assert.equal(brArena,'1');assert.equal(brPrediction,'1');assert.equal(brSpeedFlow,'1');
}else{
 assert.notEqual(brHome,'1');assert.notEqual(brArena,'1');assert.notEqual(brPrediction,'1');assert.notEqual(brSpeedFlow,'1');
 if(closing==='1')assert.equal(fumblez,'1');
}
assert.ok(read('./.github/workflows/deploy-friend.yml').includes('v.legacyFumblezSettled!==true)process.exit(1)'),'Release workflow must reject unless legacy settlement is exactly true');
console.log('Release configuration, unchanged database bindings and canonical homepage transition verified');
