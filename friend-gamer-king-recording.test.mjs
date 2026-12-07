import assert from 'node:assert/strict';
import * as E from './friend-battle.mjs';
import {gamerSafeFocus} from './friend-cpu-safefocus.mjs';
// Opening transcribed from the user's recording 27328.mp4 (0s, 10s,
// 35s). White KNIGHT, black KING. No synthetic advantage or new weights.
const board=Array(35).fill(null);
for(const [side,slots] of [['white',[[30,'core_2'],[34,'core_2'],[25,'soldier'],[26,'soldier'],[28,'soldier'],[29,'soldier'],[27,'knight'],[31,'officer'],[32,'scholar'],[33,'general']]],['black',[[0,'core_2'],[4,'core_2'],[5,'soldier'],[6,'soldier'],[8,'soldier'],[9,'soldier'],[7,'king'],[1,'fighter'],[2,'guard'],[3,'servant']]]])for(const [i,k] of slots)board[i]={side,k};
const start=E.newBattle(board,{white:'KNIGHT',black:'KING'},0);
const opening={kind:'merge',a:31,b:26};
const root=E.applyBattle(start,'white',opening,0,start.revision).state;assert.ok(root);
const t=performance.now(),decision=gamerSafeFocus(E,root,{budget:120000});
assert.ok(E.legal(root).some(m=>JSON.stringify(m)===JSON.stringify(decision.move)));
console.log(JSON.stringify({test:'recorded_king_opening',decision,elapsed:performance.now()-t,recordedMove:{kind:'move',a:7,b:16}}));
const next=E.applyBattle(root,'black',decision.move,root.startedAt,root.revision).state;
assert.ok(next);
console.log(JSON.stringify({kingPosition:next.cells.findIndex(a=>a.some(p=>p.k==='king'&&p.side==='black')),opponentLegal:E.legal(next).length,immediateCrownAttacks:E.legal(next).filter(m=>['shoot','melee','suppress','burst'].includes(m.kind)&&E.top(next,m.b)?.k==='king')}));
