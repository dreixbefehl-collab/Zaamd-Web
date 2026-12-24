import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,copyFileSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {guardStaticPages} from './guard-static-pages.mjs';
import {refreshGuardStyle,refreshGuardFrameScript} from '../refresh-guard.mjs';
test('every public static HTML page has the same guard, without changing other bytes',()=>{
 const root=mkdtempSync(join(tmpdir(),'zaamd-refresh-'));
 const files=['index.html','news.html','sound.html','novel.html','mission.html',...Array.from({length:7},(_,i)=>'mission0'+(i+2)+'.html'),'mission08win.html'];
 try{for(const file of files)copyFileSync(file,join(root,file));writeFileSync(join(root,'google288830f57ae40557.html'),'verification');
 assert.deepEqual(guardStaticPages(root).sort(),files.sort());
 for(const file of files){const raw=readFileSync(file,'utf8'),guarded=readFileSync(join(root,file),'utf8');assert.ok(guarded.includes(refreshGuardStyle),file);assert.equal(raw.includes(refreshGuardStyle)?guarded:guarded.replace(refreshGuardStyle+refreshGuardFrameScript,''),raw,file);}
 guardStaticPages(root);
 for(const file of files)assert.equal(readFileSync(join(root,file),'utf8').split(refreshGuardStyle).length,2,file);
 assert.equal(readFileSync(join(root,'google288830f57ae40557.html'),'utf8'),'verification');
 }finally{rmSync(root,{recursive:true,force:true});}
});
