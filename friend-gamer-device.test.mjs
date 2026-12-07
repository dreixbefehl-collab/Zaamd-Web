import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {newBattle,legal} from './friend-battle.mjs';
const b=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:384,height:853},isMobile:true,hasTouch:true}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());
 await p.goto(pathToFileURL(resolve('gamer-device/GAMER-device.html')).href);
 await p.locator('#cpuSetup').waitFor();
 await p.locator('[data-cpu-group=difficulty][data-value=GAMER]').click();
 await p.locator('#cpuStart').click();
 await p.waitForFunction(()=>!starting&&!busy&&game?.phase==='placement');
 assert.equal(await p.evaluate(()=>localDifficulty),'GAMER');assert.equal(await p.evaluate(()=>rewardEnabled),false);
 const board=Array(35).fill(null);
 for(const [side,slots] of [['white',[[30,'core_2'],[34,'core_2'],[25,'soldier'],[26,'soldier'],[28,'soldier'],[29,'soldier'],[27,'king'],[31,'servant'],[32,'guard'],[33,'fighter']]],['black',[[0,'core_2'],[4,'core_2'],[5,'soldier'],[6,'soldier'],[8,'soldier'],[9,'soldier'],[7,'emperor'],[1,'cannon'],[2,'sword'],[3,'shield']]]])for(const [i,k] of slots)board[i]={side,k};
 const root=newBattle(board,{white:'KING',black:'EMPEROR'},0);
 const start=performance.now(),r=await p.evaluate(root=>gamerClient.search(root),root);
 assert.ok(legal(root).some(m=>JSON.stringify(m)===JSON.stringify(r.move)));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'local_html_gamer',ms:performance.now()-start,depth:r.completedDepth,move:r.move}));
}finally{await b.close()}
