import test from 'node:test';
import assert from 'node:assert/strict';
import {arenaEnabled,expectEnabled,cpuArenaEnabled,arenaAcceptsNew,cpuArenaAcceptsNew} from './arena-release.mjs';
import {advanceArenaSlot} from './arena-broadcast.mjs';
const base={REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1'};
test('release is explicit, disabled by default, independent of isolated test flags',()=>{
 assert.equal(arenaEnabled(base),false);assert.equal(expectEnabled(base),false);
 assert.equal(expectEnabled({...base,ARENA_EXPECT_TEST_ENABLED:'1'}),false);
 const release={...base,ARENA_RELEASE_ENABLED:'1'};
 assert.equal(arenaEnabled(release),true);assert.equal(expectEnabled(release),true);assert.equal(cpuArenaEnabled(release),false);
 assert.equal(cpuArenaEnabled({...release,ARENA_CPU_TEST_ENABLED:'1'}),false);
 assert.equal(cpuArenaEnabled({...release,ARENA_CPU_RELEASE_ENABLED:'1'}),true);
 assert.equal(arenaEnabled({...release,REAR_SOCIAL_ENABLED:'0'}),false);
 const preview={...base,ARENA_PREVIEW_ENABLED:'1',ARENA_EXPECT_TEST_ENABLED:'1',ARENA_CPU_TEST_ENABLED:'1'};
 assert.equal(cpuArenaEnabled(preview),true);
});
test('admission pause does not disable access, accounting or running CPU work',()=>{
 const env={...base,ARENA_RELEASE_ENABLED:'1',ARENA_CPU_RELEASE_ENABLED:'1',ARENA_PAUSE_NEW:'1'};
 assert.equal(arenaAcceptsNew(env),false);assert.equal(cpuArenaAcceptsNew(env),false);
 assert.equal(arenaEnabled(env),true);assert.equal(expectEnabled(env),true);assert.equal(cpuArenaEnabled(env),true);
 const cpuOnly={...env,ARENA_PAUSE_NEW:'0',ARENA_CPU_PAUSE_NEW:'1'};
 assert.equal(arenaAcceptsNew(cpuOnly),true);assert.equal(cpuArenaAcceptsNew(cpuOnly),false);
 const slot={id:'running-match',kind:'CPU',startedAt:10};
 assert.deepEqual(advanceArenaSlot({},20,null,slot),slot);
});

test('v24 royal triples release switch preserves v23',async()=>{
 const {fumblezRulesVersion}=await import('./arena-release.mjs');
 const env={REAR_SOCIAL_ENABLED:'1',REAR_HOME_PREVIEW:'1',GAMER_SAFEFOCUS_ENABLED:'1',LEVEL_SELECT_ENABLED:'1',ARENA_RELEASE_ENABLED:'1',FUMBLEZ_RELEASE_ENABLED:'1',FUMBLEZ_EXPANSION_ENABLED:'1',FUMBLEZ_CUSTOMIZATION_ENABLED:'1',FUMBLEZ_PATCHES_ENABLED:'1'};
 assert.equal(fumblezRulesVersion({...env,FUMBLEZ_CPU_CUSTOMIZATION_ENABLED:'18'}),23);
 assert.equal(fumblezRulesVersion({...env,FUMBLEZ_CPU_CUSTOMIZATION_ENABLED:'19'}),24);
 assert.equal(fumblezRulesVersion({...env,FUMBLEZ_CPU_CUSTOMIZATION_ENABLED:'20'}),25);
 assert.equal(fumblezRulesVersion({...env,FUMBLEZ_CPU_CUSTOMIZATION_ENABLED:'21'}),26);
});
