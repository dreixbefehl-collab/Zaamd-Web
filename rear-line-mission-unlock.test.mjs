import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {MISSION_WATCH_REQUIREMENTS,missionWatchUnlocked,missionWatchUnlockScript} from './rear-line-mission-unlock.mjs';
import {PROGRESS_KEYS,PROGRESS_PREFIX} from './rear-line-progress.mjs';
for(const [id,required] of Object.entries(MISSION_WATCH_REQUIREMENTS)){
 const html=readFileSync(new URL('./'+id+'.html',import.meta.url),'utf8');
 // Match the actual final mission page entry condition, including either route.
 const gate=html.match(/if\((progressRead\('training'\)[^\n]*?)\)intro\(\);else location\.replace\('index\.html#training'\)/)?.[1];
 assert.ok(gate,id+' entry gate');
 const actual=[...gate.matchAll(/progressRead\('([^']+)'\)/g)].map(m=>m[1]);
 if(gate.includes('progressRead(routeKey)'))actual.push(html.match(/routeKey='([^']+)'/)[1]);
 assert.deepEqual(required,actual,id+' actual entry condition');
 assert.equal(missionWatchUnlocked(id,required),true);
 for(const missing of required)assert.equal(missionWatchUnlocked(id,required.filter(k=>k!==missing)),false,id+' missing '+missing);
}
assert.equal(missionWatchUnlocked('mission08',['training','mission01','mission02','mission03','mission04','mission05','mission06','mission07win']),false);
assert.equal(missionWatchUnlocked('mission08win',['training','mission01','mission02','mission03','mission04','mission05','mission06','mission07loss']),false);
for(const id of ['unknown','__proto__','constructor',null])assert.equal(missionWatchUnlocked(id,PROGRESS_KEYS),false);
const flags=new Set(['training','mission01']);
const window={localStorage:{getItem:k=>flags.has(k.slice(PROGRESS_PREFIX.length))?'1':null},sessionStorage:{getItem:()=>null}};
runInNewContext(missionWatchUnlockScript.replace(/^<script>|<\/script>$/g,''),{window});
assert.equal(window.zaamdMissionWatchUnlocked('mission02'),true);
assert.equal(window.zaamdMissionWatchUnlocked('mission03'),false);
flags.add('mission02');
assert.equal(window.zaamdMissionWatchUnlocked('mission03'),true);
console.log('Mission spectator spoiler guard: all nine exact entry conditions, both final routes and browser-local progress passed');
