// The existing mission entry gates are the source of truth. Progress is local,
// so this is an ordinary-user spoiler guard, not an account security boundary.
// No database, reward, or heartbeat changes.
import {PROGRESS_KEYS,PROGRESS_PREFIX} from './rear-line-progress.mjs';
const ordered=['training','mission01','mission02','mission03','mission04','mission05','mission06'];
export const MISSION_WATCH_REQUIREMENTS=Object.freeze(Object.fromEntries([
 ...['mission','mission02','mission03','mission04','mission05','mission06','mission07'].map((id,i)=>[id,Object.freeze(ordered.slice(0,i+1))]),
 ['mission08',Object.freeze([...ordered,'mission07loss'])],
 ['mission08win',Object.freeze([...ordered,'mission07win'])]
]));
export function missionWatchUnlocked(id,keys){
 if(typeof id!=='string'||!Object.hasOwn(MISSION_WATCH_REQUIREMENTS,id)||!Array.isArray(keys)||keys.length>PROGRESS_KEYS.length)return false;
 return MISSION_WATCH_REQUIREMENTS[id].every(k=>keys.includes(k));
}
export function localMissionWatchProgress(){
 return PROGRESS_KEYS.filter(k=>['localStorage','sessionStorage'].some(t=>{try{return window[t].getItem(PROGRESS_PREFIX+k)==='1'}catch{return false}}));
}
// Share the same predicate with the roster and the watch page. Browser
// progress stays local until a viewer explicitly requests mission observation.
export const missionWatchUnlockScript='<script>(()=>{const PROGRESS_KEYS='+JSON.stringify(PROGRESS_KEYS)+',PROGRESS_PREFIX='+JSON.stringify(PROGRESS_PREFIX)+',MISSION_WATCH_REQUIREMENTS='+JSON.stringify(MISSION_WATCH_REQUIREMENTS)+';'+"function missionWatchUnlocked(id,keys){\n if(typeof id!=='string'||!Object.hasOwn(MISSION_WATCH_REQUIREMENTS,id)||!Array.isArray(keys)||keys.length>PROGRESS_KEYS.length)return false;\n return MISSION_WATCH_REQUIREMENTS[id].every(k=>keys.includes(k));\n}\nfunction localMissionWatchProgress(){\n return PROGRESS_KEYS.filter(k=>['localStorage','sessionStorage'].some(t=>{try{return window[t].getItem(PROGRESS_PREFIX+k)==='1'}catch{return false}}));\n}"+";window.zaamdMissionWatchUnlocked=id=>missionWatchUnlocked(id,localMissionWatchProgress());window.zaamdMissionWatchProgress=localMissionWatchProgress;})();</script>";
