import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {makeArenaWatchPage,withArenaParticipantNotice} from './arena-live-page.mjs';
import {arenaProfiles,arenaAudience} from './arena-broadcast.mjs';
import {testPage} from './friend-test-page.mjs';
test('arena spectator page uses shared read-only board and black-above-white layout',()=>{
 const p=makeArenaWatchPage();
 assert.ok(p.indexOf('id="blackProfile"')<p.indexOf('id="watchBoard"'));
 assert.ok(p.indexOf('id="watchBoard"')<p.indexOf('id="whiteProfile"'));
 assert.match(p,/overflow-x:auto/);assert.match(p,/new WebSocket\(/);assert.doesNotMatch(p,/setTimeout\(poll|function poll\(/);assert.equal((p.match(/fetch\(/g)||[]).length,1);assert.match(p,/action:'receipt'/);assert.match(p,/観戦を途中で終了しても、確定した勝敗予想は有効だ。/);
 assert.match(p,/id="arenaNice" disabled/);assert.doesNotMatch(p,/test-api\/|battle-actions/);
 // Public action descriptions are permitted; no battle input controls or action requests.
 assert.match(p,/id="watchAction"/);assert.match(p,/格闘/);assert.match(p,/射撃/);
 assert.doesNotMatch(p,/<(?:button|input|select)\b[^>]*(?:格闘|射撃|battle-action)|<button\b[^>]*>\s*(?:格闘|射撃)\s*<\/button>/i);
 assert.doesNotMatch(p,/action:\s*['"](?:move|attack|melee|shoot|deploy|transform|pass)['"]/);
 const scripts=[...p.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(scripts.length,1);new vm.Script(scripts[0][1]);
});
test('selection notice only added to gated participant page',()=>{
 const p=withArenaParticipantNotice(testPage);
 assert.match(p,/v\.watch\?\.arena!==true/);assert.match(p,/アリーナでの戦いに選ばれました！/);
 assert.match(p,/pointer-events:none/);assert.match(p,/showArenaSelection\(v\)/);assert.match(p,/showParticipantNice\(v\)/);
 assert.doesNotMatch(testPage,/arenaSelectedNotice/);
 for(const script of p.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script[1]);
});
test('public profiles use actual side and whitelist, spectator list leaks no actor identity',()=>{
 const room={game:{white:'guest',units:{host:'KING',guest:'KNIGHT'}},playerIds:{host:'private-a',guest:'private-b'}};
 const players=[{id:'private-a',name:'A',wins:99,losses:1,secret:'private',icon:'guest'},{id:'private-b',name:'B',icon:'guest'}];
 const p=arenaProfiles(room,players);
 assert.equal(p.black.name,'A');assert.equal(p.white.unit,'KNIGHT');
 assert.deepEqual(Object.keys(p.black).sort(),['background','comment','icon','name','qa','unit']);
 assert.doesNotMatch(JSON.stringify(p),/private|wins|losses|99/);
 assert.deepEqual(arenaAudience({leases:[{id:'m',actor:'private-a',expiresAt:10},{id:'m',actor:'private-b',expiresAt:1}]},'m',players,5),[{name:'A',icon:'guest'}]);
});
