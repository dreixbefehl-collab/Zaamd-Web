import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {testPage} from './friend-test-page.mjs';
const match=testPage.match(/const tracks=(\[[^\n]+?\]);/);
assert.ok(match,'Track list missing');
const tracks=JSON.parse(match[1]);
assert.equal(tracks.length,8);
const durations=tracks.map(track=>{
 const seconds=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',track],{encoding:'utf8'}).trim());
 assert.ok(Number.isFinite(seconds)&&seconds>0,track+' duration missing');
 return seconds;
});
const path='friend-test-page.mjs',source=readFileSync(path,'utf8'),marker='/*BGM_DURATIONS*/[]';
assert.equal(source.split(marker).length,2,'Expected one duration marker');
writeFileSync(path,source.replace(marker,JSON.stringify(durations)));
console.log('Embedded verified durations for all eight BGM tracks');
