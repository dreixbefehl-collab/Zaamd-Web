import test from 'node:test';import assert from 'node:assert/strict';import {seatPositions,diceLayout,attackStyle,attackVisual,hpTone,missileFlight,attackContactMs,MISSILE_DURATION} from './layout.mjs';
test('six-seat examples preserve the actual board positions',()=>{const ring=['top','upper-right','lower-right','bottom','lower-left','upper-left'];
 assert.deepEqual(diceLayout(ring,'top','bottom'),{direction:'vertical',groups:[{id:'top',color:'green'},{id:'bottom',color:'red'}]});
 assert.deepEqual(diceLayout(ring,'bottom','top'),{direction:'vertical',groups:[{id:'top',color:'red'},{id:'bottom',color:'green'}]});
 assert.deepEqual(diceLayout(ring,'upper-left','upper-right'),{direction:'horizontal',groups:[{id:'upper-left',color:'green'},{id:'upper-right',color:'red'}]});
 assert.deepEqual(diceLayout(ring,'upper-right','upper-left'),{direction:'horizontal',groups:[{id:'upper-left',color:'red'},{id:'upper-right',color:'green'}]});
});
test('all 2–6-seat directed pairs follow screen geometry',()=>{for(let n=2;n<=6;n++){const ring=Array.from({length:n},(_,i)=>String(i)),pos=seatPositions(n);for(let i=0;i<n;i++)for(let j=0;j<n;j++){if(i===j)continue;const x=diceLayout(ring,ring[i],ring[j]);const vertical=pos[i][1]===pos[j][1],axis=vertical?0:1;assert.equal(x.direction,vertical?'vertical':'horizontal');assert.equal(x.groups[0].id,pos[i][axis]<pos[j][axis]?ring[i]:ring[j]);assert.equal(x.groups.find(g=>g.id===ring[i]).color,'green');assert.equal(x.groups.find(g=>g.id===ring[j]).color,'red');}}});

test('1VS1 is left versus right in both turn directions',()=>{const ring=['left','right'];assert.deepEqual(seatPositions(2),[[1,1],[1,2]]);assert.deepEqual(diceLayout(ring,'left','right'),{direction:'horizontal',groups:[{id:'left',color:'green'},{id:'right',color:'red'}]});assert.deepEqual(diceLayout(ring,'right','left'),{direction:'horizontal',groups:[{id:'left',color:'red'},{id:'right',color:'green'}]});});

test('four seats keep the diamond clockwise order',()=>{assert.deepEqual(seatPositions(4),[[1,2],[2,3],[4,2],[2,1]]);});

test('all nine machines and all knight forms use the requested three attacks',()=>{
 const table=[['騎',1,'lunge','beam-blue-thin','beam-blue-heavy'],['騎',2,'knight-cross','beam-blue-thin','lunge'],['騎',3,'lunge','knight-gatling','beam-blue-thin'],['官',1,'lunge','missile-arc','ram'],['博',1,'lunge','missile-flank','beam-green-heavy'],['将',1,'lunge','missile-spread','scatter'],['王',1,'lunge','ram','king-double'],['士',1,'lunge','missile-paired','bullet'],['帝',1,'slash','missile-heavy','beam-red-heavy'],['衛',1,'lunge','missile-vertical','beam-black-heavy'],['軍',1,'lunge','slash','bullet']];
 for(const [machine,form,...expected] of table)assert.deepEqual([1,2,3].map(count=>attackStyle(machine,form,count)),expected);
 const events=[{kind:'normal-roll',turn:'a',target:'b',turnFaces:[1],targetFaces:[2,3,4]},{kind:'attack-result',id:'b',defender:'a'}];
 assert.deepEqual(attackVisual(events,{players:{a:{machine:'将'},b:{machine:'騎',form:1}}}),{style:'beam-blue-heavy',source:'b',target:'a',count:3,heavy:true});
 assert.equal(attackVisual(events,{players:{a:{machine:'将'},b:{machine:'騎',form:3}}}).style,'beam-blue-thin');
 assert.equal(attackVisual(events.slice(0,1),{players:{}}),null);
});

test('HP colours follow remaining health, not damage events',()=>{assert.deepEqual([500,450,250,125,0].map(hp=>hpTone(hp,500)),['full','damaged','low','critical','critical']);assert.equal(hpTone(300,600),'low');});

test('five missile paths differ, each ends at target and contact fits fixed duration',()=>{const styles=['衛','博','官','将','帝'].map(m=>attackStyle(m,1,2));assert.equal(new Set(styles).size,5);for(const style of styles){for(let i=0;i<6;i++){const p=missileFlight(style,160,220,160,60,i,320,300);assert.deepEqual(p[0],[160,220]);assert.ok(Math.abs(p.at(-1)[1]-60)<=(style==='missile-spread'?5:0));assert.ok(p.every(([x,y])=>x>=0&&x<=320&&y>=0&&y<=300));}assert.ok(attackContactMs({style})<MISSILE_DURATION);}});

test('soldier launches two straight groups of three, general fans six distinct paths, king has two-shot timing',()=>{const paired=Array.from({length:6},(_,i)=>missileFlight(attackStyle('士',1,2),160,220,160,60,i,320,300));assert.ok(paired.slice(0,3).every(p=>p.length===2&&p[0][0]<160&&p[1][0]<160));assert.ok(paired.slice(3).every(p=>p.length===2&&p[0][0]>160&&p[1][0]>160));const fan=Array.from({length:6},(_,i)=>missileFlight(attackStyle('将',1,2),160,220,160,60,i,320,300));assert.equal(new Set(fan.map(p=>p.at(-1).join(','))).size,6);assert.ok(fan.every(p=>p[0][0]===160));assert.equal(attackContactMs({style:attackStyle('王',1,3)}),480);});

test('Knight new styles remain exclusive to form II one die and form III two dice',()=>{assert.equal(attackStyle('騎',2,1),'knight-cross');assert.equal(attackStyle('騎',3,2),'knight-gatling');assert.equal(attackContactMs({style:'knight-cross'}),410);assert.equal(attackContactMs({style:'knight-gatling'}),645);assert.equal(attackStyle('帝',1,1),'slash');assert.equal(attackStyle('将',1,3),'scatter');});
