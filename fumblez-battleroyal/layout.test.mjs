import test from 'node:test';import assert from 'node:assert/strict';import {seatPositions,diceLayout} from './layout.mjs';
test('six-seat examples preserve the actual board positions',()=>{const ring=['top','upper-right','lower-right','bottom','lower-left','upper-left'];
 assert.deepEqual(diceLayout(ring,'top','bottom'),{direction:'vertical',groups:[{id:'top',color:'green'},{id:'bottom',color:'red'}]});
 assert.deepEqual(diceLayout(ring,'bottom','top'),{direction:'vertical',groups:[{id:'top',color:'red'},{id:'bottom',color:'green'}]});
 assert.deepEqual(diceLayout(ring,'upper-left','upper-right'),{direction:'horizontal',groups:[{id:'upper-left',color:'green'},{id:'upper-right',color:'red'}]});
 assert.deepEqual(diceLayout(ring,'upper-right','upper-left'),{direction:'horizontal',groups:[{id:'upper-left',color:'red'},{id:'upper-right',color:'green'}]});
});
test('all 2–6-seat directed pairs follow screen geometry',()=>{for(let n=2;n<=6;n++){const ring=Array.from({length:n},(_,i)=>String(i)),pos=seatPositions(n);for(let i=0;i<n;i++)for(let j=0;j<n;j++){if(i===j)continue;const x=diceLayout(ring,ring[i],ring[j]);const vertical=pos[i][1]===pos[j][1],axis=vertical?0:1;assert.equal(x.direction,vertical?'vertical':'horizontal');assert.equal(x.groups[0].id,pos[i][axis]<pos[j][axis]?ring[i]:ring[j]);assert.equal(x.groups.find(g=>g.id===ring[i]).color,'green');assert.equal(x.groups.find(g=>g.id===ring[j]).color,'red');}}});

test('1VS1 is left versus right in both turn directions',()=>{const ring=['left','right'];assert.deepEqual(seatPositions(2),[[1,1],[1,2]]);assert.deepEqual(diceLayout(ring,'left','right'),{direction:'horizontal',groups:[{id:'left',color:'green'},{id:'right',color:'red'}]});assert.deepEqual(diceLayout(ring,'right','left'),{direction:'horizontal',groups:[{id:'left',color:'red'},{id:'right',color:'green'}]});});

test('four seats keep the diamond clockwise order',()=>{assert.deepEqual(seatPositions(4),[[1,2],[2,3],[4,2],[2,1]]);});
