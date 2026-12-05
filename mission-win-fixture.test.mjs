import assert from 'node:assert/strict';
import {findMission05Win} from './mission-win-fixture.mjs';
import {verifyMissionReplay} from './mission02-replay.mjs';
const events=await findMission05Win();
assert.equal(verifyMissionReplay('mission05',events).won,true);
assert.equal(verifyMissionReplay('mission05',[...events,['board',0]]).verified,false);
assert.equal(verifyMissionReplay('mission05',[['winner','white']]).verified,false);
