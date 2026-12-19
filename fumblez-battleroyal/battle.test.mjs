import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {newBattle,beginDuel,finishDuel,relocate,setForm,stats,transformFaces,pilotOrder,resolveFaces,pilotIds,declareStance,beginStanceDuel} from './battle.mjs';
const cards=JSON.parse(readFileSync(new URL('./cards.json',import.meta.url),'utf8'));
const entry=(id,machine,pilot)=>({id,machine,pilot});
test('one duel knockout wins without respawn',()=>{let s=newBattle([entry('a','将','bull'),entry('b','博','gil')],cards);s.players.b.hp=50;s=beginDuel(s,'b',[1,1],[2]);assert.equal(s.phase,'extra');assert.equal(s.pending.required,0);s=finishDuel(s,[]);assert.equal(s.winner,'a');assert.equal(s.players.b.hp,0);});
test('borrowed DF and own-only transformation',()=>{let s=newBattle([entry('a','騎','bull-master'),entry('b','博','gil'),entry('c','軍','fan')],cards);assert.equal(stats(s,'a').df,150);s.players.b.hunted=true;assert.equal(stats(s,'a').df,200);s=setForm(s,2);assert.equal(s.players.a.form,2);assert.throws(()=>setForm({...s,turn:'c'},2));});
test('transform once',()=>{assert.deepEqual(transformFaces([6,6],['arkin'],['fan']),[1,1]);assert.deepEqual(transformFaces([1,1],['arkin'],['fan']),[6,6]);assert.deepEqual(transformFaces([6],['arkin'],['fan']),[6]);});
test('simultaneous normal self KO in 3+ battle',()=>{let s=newBattle([entry('a','将','bull'),entry('b','博','gil'),entry('c','軍','fan')],cards);s.players.a.hp=s.players.b.hp=50;s.scores.a=2;s.scores.b=1;s=beginDuel(s,'b',[6,6],[6,6]);assert.equal(s.scores.a,1);assert.equal(s.scores.b,0);assert.equal(s.players.a.hp,350);assert.equal(s.players.b.hp,600);assert.equal(s.winner,null);});
test('normal roll knockout and relocation right',()=>{let s=newBattle([entry('a','将','bull'),entry('b','博','gil'),entry('c','軍','fan')],cards);s.players.b.hp=50;s=beginDuel(s,'b',[2],[6,6]);assert.equal(s.scores.a,1);assert.equal(s.phase,'relocate');s=relocate(s,true);assert.equal(s.ring[(s.ring.indexOf('a')+2)%3],'b');assert.equal(s.players.b.hp,600);});
test('extra six only reduces attack',()=>{let s=newBattle([entry('a','将','gil'),entry('b','博','oath')],cards);s=beginDuel(s,'b',[2],[2,3]);assert.equal(s.pending.attacker,'b');s=finishDuel(s,Array(s.pending.required).fill(6));assert.equal(s.events.filter(e=>e.kind==='heal').length,0);assert.equal(s.events.filter(e=>e.reason==='normal-self').length,0);});

test('converted dice cannot change again, regardless of priority',()=>{const arkin={user:'a',other:'b',owner:'a',pilot:'arkin'},fan={user:'b',other:'a',owner:'b',pilot:'fan'};for(const order of [[arkin,fan],[fan,arkin]]){for(const [raw,expected] of [[[6,6],[1,1]],[[1,1],[6,6]],[[6,6,6],[1,1,1]],[[1,1,1],[6,6,6]]]){const r=resolveFaces(raw,[2],order,'a','b');assert.deepEqual(r.faces.a,expected);assert.equal(r.changes.length,1);}}});
test('turn own, turn right, opponent own, opponent right',()=>{const s=newBattle([entry('a','将','arkin'),entry('b','帝','fan'),entry('c','軍','ray')],cards);s.players.a.hunted=true;s.players.c.hunted=true;assert.deepEqual(pilotOrder(s,'a','b').map(x=>[x.user,x.owner]),[['a','a'],['a','c'],['b','b'],['b','a']]);});

test('Gil grants DF but gives the lighter enemy effective SP, including borrowed Gil',()=>{
 let s=newBattle([entry('a','将','gil'),entry('b','将','bull')],cards);
 assert.equal(stats(s,'a').df,100);assert.equal(stats(s,'b').df,50);
 let win=beginDuel({...s,turn:'a'},'b',[2,3],[2]);
 assert.equal(win.pending.attacker,'a');assert.equal(win.pending.required,1);
 win=beginDuel({...s,turn:'a'},'b',[2],[2,3]);
 assert.equal(win.pending.attacker,'b');assert.equal(win.pending.required,0);
 s=newBattle([entry('a','将','bull'),entry('b','帝','bull'),entry('c','軍','gil')],cards);
 s.players.c.hunted=true;
 assert.equal(stats(s,'a').df,100);assert.equal(stats(s,'b').df,50);
 win=beginDuel({...s,turn:'a'},'b',[2,3],[2]);
 assert.equal(win.pending.required,0); // SP8 vs SP7+1
 s.players.b.sp=8;
 win=beginDuel({...s,turn:'a'},'b',[2,3],[2]);
 assert.equal(win.pending.required,1);
});

test('partial triples trigger legacy pilot abilities but never all-six self damage',()=>{
 assert.deepEqual(transformFaces([2,2,6],['arkin'],[]),[2,2,1]);
 assert.deepEqual(transformFaces([1,2,2],[],['fan']),[6,2,2]);
 assert.deepEqual(transformFaces([1,2,6],['arkin'],['fan']),[1,2,6]);
 const arkin={user:'a',other:'b',owner:'a',pilot:'arkin'},fan={user:'b',other:'a',owner:'b',pilot:'fan'};
 for(const order of [[arkin,fan],[fan,arkin]]){
  const r=resolveFaces([1,1,6],[2],order,'a','b');
  assert.deepEqual(r.faces.a,[6,6,1]);
  assert.equal(r.changes.flatMap(c=>c.indices).length,3);
 }
 let s=newBattle([entry('a','将','ray'),entry('b','博','bull')],cards);
 s=beginDuel(s,'b',[3],[2,2,6]);
 assert.equal(s.events.filter(e=>e.kind==='damage'&&e.reason==='normal-pilot'&&e.id==='b').length,1);
 assert.equal(s.events.filter(e=>e.reason==='normal-self').length,0);
});

test('damage-triggered recovery occurs for every opponent damage, including borrowed abilities',()=>{
 // a borrows cannon; own Kul and borrowed cannon both deal 50.
 let s=newBattle([entry('a','将','kul-master'),entry('b','博','bull'),entry('c','軍','bull'),entry('d','衛','cannon')],cards);
 // Opponent is opposite, not borrowing a's Kul and dealing a counter-hit.
 s.ring=['a','c','b','d'];s.players.d.hunted=true;s.turn='a';s.players.a.hp=150;
 s=beginDuel(s,'b',[1],[6]);
 assert.equal(s.players.a.hp,250);
 assert.deepEqual(s.events.filter(e=>e.reason==='damage-pilot').map(e=>e.amount),[50,50]);
 assert.equal(s.events.filter(e=>e.reason==='normal-pilot').length,2);
 assert.equal(s.phase,'extra');
 s=finishDuel(s,Array(s.pending.required).fill(2));
 assert.equal(s.players.a.hp,300);
});
test('Emperor recovery is capped and excludes self damage',()=>{
 let s=newBattle([entry('a','将','emperor'),entry('b','博','bull')],cards);
 s.players.a.hp=200;
 s=beginDuel(s,'b',[6,6],[2]);
 assert.equal(s.players.a.hp,150);
 assert.equal(s.events.filter(e=>e.kind==='heal'&&e.id==='a').length,0);
 let x=newBattle([entry('a','将','emperor'),entry('b','博','bull')],cards);
 x.players.a.hp=330;
 x=beginDuel(x,'b',[2,3],[2]);x=finishDuel(x,Array(x.pending.required).fill(2));
 assert.equal(x.players.a.hp,350);
});

test('Oath prevents common 66/666 self damage and heals 50 per six, including borrowed Oath',()=>{
 for(const n of [2,3]){
  let s=newBattle([entry('a','将','oath'),entry('b','博','bull')],cards);
  s.players.a.hp=50;
  s=beginDuel(s,'b',Array(n).fill(6),[6]);
  assert.equal(s.players.a.hp,50+50*n);
  assert.equal(s.events.some(e=>e.id==='a'&&e.reason==='normal-self'),false);
  assert.equal(s.events.filter(e=>e.id==='a'&&e.kind==='heal').reduce((a,e)=>a+e.amount,0),50*n);
  s=newBattle([entry('a','将','bull'),entry('b','帝','bull'),entry('c','軍','oath')],cards);
  s.players.c.hunted=true;s.players.a.hp=50;s=beginDuel(s,'b',Array(n).fill(6),[6]);
  assert.equal(s.players.a.hp,50+50*n);
  assert.equal(s.events.some(e=>e.id==='a'&&e.reason==='normal-self'),false);
 }
});
test('Oath only cancels common fumble damage, not separate Kul self damage',()=>{
 let s=newBattle([entry('a','将','kul-master'),entry('b','帝','bull'),entry('c','軍','oath')],cards);
 s.players.c.hunted=true;s.players.a.hp=200;s=beginDuel(s,'b',[6,6,6],[6]);
 assert.equal(s.events.filter(e=>e.id==='a'&&e.reason==='normal-self').reduce((a,e)=>a+e.amount,0),150);
 assert.equal(s.events.filter(e=>e.id==='a'&&e.kind==='heal').reduce((a,e)=>a+e.amount,0),150);
 assert.equal(s.players.a.hp,200);
});

const stanceDuel=(s,target,a,b,af,bf)=>beginStanceDuel(declareStance(declareStance(s,s.turn,a),target,b),target,af,bf);
test('SP8 caps all attack bonuses before defense, no extra dice',()=>{
 let s=newBattle([entry('a','将','bull'),entry('b','博','gil')],cards);
 s=stanceDuel(s,'b','sp','defense',[1],[3,4,5]);
 const hit=s.events.find(e=>e.kind==='attack-result');
 assert.deepEqual(hit,{kind:'attack-result',id:'a',defender:'b',attack:650,defense:200,damage:450});
 assert.equal(s.players.b.hp,150);assert.equal(s.players.a.spUsed,true);assert.equal(s.players.a.stance,'attack');assert.equal(s.players.b.stance,'attack');
 assert.equal(s.events.some(e=>e.kind==='extra-roll'),false);assert.deepEqual(pilotIds(s,'a'),[]);
 assert.throws(()=>declareStance(s,'a','sp'));
});
test('DF only applies in defense mode, whose winning attack is reduced by 50',()=>{
 const make=()=>newBattle([entry('a','将','ray'),entry('b','博','gil')],cards);
 let s=stanceDuel(make(),'b','attack','attack',[2],[3,4,5]);
 assert.equal(s.events.find(e=>e.kind==='attack-result').damage,250);
 s=stanceDuel(make(),'b','defense','attack',[2],[3,4,5]);
 assert.equal(s.events.find(e=>e.kind==='attack-result').damage,200);
 s=stanceDuel(make(),'b','attack','defense',[2],[3,4,5]);
 assert.equal(s.events.find(e=>e.kind==='attack-result').damage,50);
});
test('SP pilot remains active for own and borrowed effects until settlement',()=>{
 let s=newBattle([entry('a','将','arkin'),entry('b','帝','gil'),entry('c','軍','oath')],cards);
 s.players.a.hunted=true;s.players.c.hunted=true;
 assert.deepEqual(pilotIds(s,'b'),['gil','arkin']);
 s=declareStance(s,'a','sp');
 assert.equal(s.players.a.spUsed,false);
 assert.deepEqual(pilotIds(s,'b'),['gil','arkin']);assert.deepEqual(pilotIds(s,'a'),['arkin','oath']);
 assert.equal(pilotOrder(s,'a','b').filter(x=>x.owner==='a').length,2);
 assert.throws(()=>declareStance(s,'a','attack'));
 s=declareStance(s,'b','attack');s=beginStanceDuel(s,'b',[6,6,2],[6,6]);
 assert.deepEqual(s.events[0].turnFaces,[1,1,2]);assert.deepEqual(s.events[0].targetFaces,[1,1]);
 assert.ok(s.events.some(e=>e.kind==='sp-spent'&&e.id==='a'));
 assert.equal(s.players.a.spUsed,true);assert.deepEqual(pilotIds(s,'b'),['gil']);assert.deepEqual(pilotIds(s,'a'),['oath']);
});
test('SP retained on tie, consumed on resolution, restored on multiplayer respawn',()=>{
 let s=newBattle([entry('a','将','bull'),entry('b','帝','gil'),entry('c','軍','ray')],cards);
 s=stanceDuel(s,'b','sp','attack',[5],[5]);
 assert.equal(s.turn,'a');assert.equal(s.players.a.spUsed,false);assert.equal(s.events.at(-1).kind,'reroll');
 s=beginStanceDuel(s,'b',[5],[4]);
 assert.equal(s.players.a.spUsed,true);assert.equal(s.players.a.stance,'attack');
 s.players.a.hp=50;s=stanceDuel(s,'a','attack','attack',[2,3],[2]);
 assert.equal(s.players.a.hp,350);assert.equal(s.players.a.spUsed,false);assert.equal(s.phase,'relocate');
 assert.ok(pilotIds(s,'a').includes('bull'));assert.ok(!pilotIds(s,'b').includes('bull'));assert.equal(s.players.a.hunted,false);
});

test('sword triggers on equal count regardless of faces, without replacing normal winner',()=>{for(const [a,b] of [[[1],[4]],[[4],[1]],[[6],[2]],[[2],[6]],[[3],[3]],[[6],[6]]]){let s=newBattle([entry('a','将','sword'),entry('b','博','bull')],cards);s=stanceDuel(s,'b','attack','attack',a,b);assert.equal(s.events.filter(e=>e.kind==='damage'&&e.reason==='normal-pilot'&&e.id==='b').length,1);}let s=newBattle([entry('a','将','sword'),entry('b','博','bull')],cards);s=stanceDuel(s,'b','attack','attack',[2],[3,4]);assert.equal(s.events.filter(e=>e.reason==='normal-pilot').length,0);});
test('equal-count equal-sum mutual fumble preserves declared stances until reroll, unless KO',()=>{let s=newBattle([entry('a','将','bull'),entry('b','博','bull')],cards);s=stanceDuel(s,'b','sp','defense',[6,1],[1,6]);assert.equal(s.turn,'a');assert.equal(s.players.a.stance,'sp');assert.equal(s.players.a.spUsed,false);assert.equal(s.players.b.stance,'defense');assert.equal(s.events.at(-1).kind,'reroll');s=beginStanceDuel(s,'b',[2,3],[6,5]);assert.equal(s.players.a.stance,'attack');assert.equal(s.events.some(e=>e.kind==='reroll'),false);let k=newBattle([entry('a','将','bull'),entry('b','博','bull')],cards);k.players.a.hp=50;k=stanceDuel(k,'b','attack','attack',[6,6],[6,1]);assert.equal(k.winner,'b');assert.equal(k.events.some(e=>e.kind==='reroll'),false);});

test('mutual fumble with unequal sums resolves normal attack rather than reroll',()=>{let s=newBattle([entry('a','将','bull'),entry('b','博','bull')],cards);s=stanceDuel(s,'b','attack','attack',[6,1],[6,4]);assert.equal(s.events[0].winner,'a');assert.equal(s.events.some(e=>e.kind==='reroll'),false);assert.equal(s.events.find(e=>e.kind==='attack-result').id,'a');});

test('SP uses own pilot attack bonus before the pilot is flipped',()=>{let s=newBattle([entry('a','官','bull'),entry('b','博','gil')],cards);s=stanceDuel(s,'b','sp','attack',[2],[3,4,5]);assert.equal(s.events.find(e=>e.kind==='attack-result').attack,600);assert.equal(s.players.a.spUsed,true);});
test('both SP pilots remain usable on a reroll and are consumed only after final result',()=>{let s=newBattle([entry('a','将','sword'),entry('b','博','sword')],cards);s=stanceDuel(s,'b','sp','sp',[6],[6]);assert.equal(s.events.filter(e=>e.reason==='normal-pilot').length,2);assert.ok(s.events.some(e=>e.kind==='reroll'));assert.ok(!s.players.a.spUsed&&!s.players.b.spUsed);s=beginStanceDuel(s,'b',[2],[3]);assert.equal(s.events.filter(e=>e.reason==='normal-pilot').length,2);assert.equal(s.events.filter(e=>e.kind==='sp-spent').length,2);assert.ok(s.players.a.spUsed&&s.players.b.spUsed);});

test('initial pilots upright; only hunted right pilot grants extra ability and respawn clears it',()=>{
 let s=newBattle([entry('a','将','bull'),entry('b','博','gil'),entry('c','軍','fan')],cards);
 assert.ok(Object.values(s.players).every(p=>p.hunted===false));
 for(const id of s.ring)assert.deepEqual(pilotIds(s,id),[s.players[id].pilot]);
 s.players.b.hp=50;s=beginDuel(s,'b',[2],[6,6]);assert.equal(s.phase,'relocate');assert.equal(s.players.b.hunted,false);
 const no=relocate(s,false);assert.equal(no.players.b.hunted,false);assert.deepEqual(pilotIds(no,'a'),['bull']);
 s=relocate(s,true);assert.equal(s.players.b.hunted,true);assert.deepEqual(pilotIds(s,'a'),['bull','gil']);assert.deepEqual(pilotIds(s,'b'),['gil']);
 s.turn='a';s.players.b.hp=50;s=beginDuel(s,'b',[2],[6,6]);assert.equal(s.players.b.hunted,false);assert.deepEqual(pilotIds(s,'a'),['bull']);
 s=relocate(s,true);assert.equal(s.players.b.hunted,true);s.players.b.spUsed=true;assert.deepEqual(pilotIds(s,'a'),['bull']);assert.deepEqual(pilotIds(s,'b'),[]);
});

test('Hunt ends when either participant is defeated, even if the winner declines a new Hunt',()=>{
 const make=()=>{
  let s=newBattle([entry('a','将','bull'),entry('b','将','gil'),entry('c','将','ray'),entry('d','将','inma')],cards);
  s.turn='a';s.players.b.hp=50;s=beginDuel(s,'b',[2],[6,6]);s=relocate(s,true);
  assert.equal(s.players.b.hunted,true);assert.deepEqual(pilotIds(s,'a'),['bull','gil']);return s;
 };
 for(const defeated of ['a','b']){
  let s=make();s.turn=defeated;s.players[defeated].hp=50;s=beginDuel(s,'c',[6,6],[2]);
  assert.equal(s.phase,'relocate');assert.equal(s.players.b.hunted,false);assert.deepEqual(pilotIds(s,'a'),['bull']);assert.deepEqual(pilotIds(s,'b'),['gil']);
  s=relocate(s,false);assert.equal(s.players.b.hunted,false);
 }
 let s=make();s.turn='c';s.players.d.hp=50;s=beginDuel(s,'d',[2],[6,6]);s=relocate(s,false);
 assert.equal(s.players.b.hunted,true);assert.deepEqual(pilotIds(s,'a'),['bull','gil']);
 s=make();s.turn='a';s.players.a.hp=s.players.b.hp=50;s=beginDuel(s,'b',[6,6],[6,6]);assert.equal(s.players.b.hunted,false);assert.deepEqual(pilotIds(s,'a'),['bull']);
});
test('new Hunt replaces previous right-side Hunt instead of passing it to another player',()=>{
 let s=newBattle([entry('a','将','bull'),entry('b','将','gil'),entry('c','将','ray'),entry('d','将','inma')],cards);
 s.turn='a';s.players.b.hp=50;s=relocate(beginDuel(s,'b',[2],[6,6]),true);
 s.turn='a';s.players.c.hp=50;s=relocate(beginDuel(s,'c',[2],[6,6]),true);
 assert.equal(s.players.b.hunted,false);assert.equal(s.players.c.hunted,true);
 assert.deepEqual(pilotIds(s,'a'),['bull','ray']);assert.deepEqual(pilotIds(s,'c'),['ray']);
});

test('INMA count is reset on respawn, even when the finishing roll added counters',()=>{
 let s=newBattle([entry('a','将','inma'),entry('b','将','bull'),entry('c','将','inma')],cards);
 s.turn='a';s.players.a.inmaCount=4;s.players.c.inmaCount=3;s.players.a.hp=50;
 s=stanceDuel(s,'b','attack','attack',[6,6],[2]);
 assert.equal(s.phase,'relocate');assert.equal(s.players.a.hp,s.players.a.maxHp);assert.equal(s.players.a.inmaCount,0);assert.equal(s.players.c.inmaCount,3);
 s=relocate(s,true);assert.equal(s.players.a.inmaCount,0);assert.equal(s.players.b.inmaCount,0);
});
test('simultaneous INMA knockouts reset both respawn counters but not an uninvolved player',()=>{
 let s=newBattle([entry('a','将','inma'),entry('b','将','inma'),entry('c','将','inma')],cards);
 s.turn='a';s.players.a.hp=s.players.b.hp=50;
 s.players.a.inmaCount=2;s.players.b.inmaCount=5;s.players.c.inmaCount=3;
 s=stanceDuel(s,'b','attack','attack',[6,6],[6,6]);
 assert.equal(s.phase,'ready');assert.ok(s.events.some(e=>e.kind==='double-ko'));
 for(const id of ['a','b']){assert.equal(s.players[id].hp,s.players[id].maxHp);assert.equal(s.players[id].inmaCount,0);}
 assert.equal(s.players.c.inmaCount,3);
});
test('shared INMA remains on the living card when the hunter dies, resets when the owner respawns',()=>{
 for(const defeated of ['a','c']){
  let s=newBattle([entry('a','将','bull'),entry('b','将','bull'),entry('c','将','inma')],cards);
  s.ring=['a','b','c'];s.players.c.hunted=true;s.players.c.inmaCount=2;
  s.turn=defeated;s.players[defeated].hp=50;
  s=stanceDuel(s,'b','attack','attack',[6,6],[2]);
  assert.equal(s.phase,'relocate');assert.equal(s.players.a.inmaCount,0);
  assert.equal(s.players.c.inmaCount,defeated==='c'?0:4);
  assert.equal(s.players.c.hunted,false);
 }
});

test('both Hunt endpoints charge the same INMA card and either can spend it',()=>{
 for(const attacker of ['a','c']){
  let s=newBattle([entry('a','将','bull'),entry('b','博','gil'),entry('c','将','inma')],cards);
  s.ring=['a','b','c'];s.players.c.hunted=true;s.turn='a';
  s=stanceDuel(s,'c','attack','attack',[6],[6]);
  assert.equal(s.players.c.inmaCount,2);assert.equal(s.players.a.inmaCount,0);
  s=beginStanceDuel(s,'c',[2],[2]);assert.equal(s.players.c.inmaCount,2);assert.equal(s.events.at(-1).kind,'reroll');s.players.c.df=650;s.players.c.stance='defense';s=beginStanceDuel(s,'c',[2],[3]);s.players.c.df=cards.machines.find(x=>x.name==='将')?.df??0;assert.equal(s.players.c.inmaCount,2);
  s.turn='c';s=stanceDuel(s,'b','attack','attack',[6,6],[2]);
  assert.equal(s.players.c.inmaCount,4);
  s.turn=attacker;s=stanceDuel(s,'b','attack','attack',[2],[2,3,4]);
  const hit=s.events.find(e=>e.kind==='attack-result');
  assert.equal(hit.attack,attacker==='a'?500:450);
  assert.equal(s.players.c.inmaCount,0);assert.equal(s.players.a.inmaCount,0);
 }
});
test('INMA shared counter caps at six and an attack blocked by DF does not spend it',()=>{
 let s=newBattle([entry('a','将','bull'),entry('b','博','gil'),entry('c','将','inma')],cards);
 s.ring=['a','b','c'];s.players.c.hunted=true;s.players.c.inmaCount=5;s.turn='a';
 s=stanceDuel(s,'c','attack','attack',[6],[6]);assert.equal(s.players.c.inmaCount,6);
 s=beginStanceDuel(s,'c',[2],[2]);assert.equal(s.events.at(-1).kind,'reroll');s.players.c.df=650;s.players.c.stance='defense';s=beginStanceDuel(s,'c',[2],[3]);s.turn='a';s.players.b.df=650;
 s=stanceDuel(s,'b','attack','defense',[2],[2,3,4]);
 assert.equal(s.events.find(e=>e.kind==='attack-result').damage,0);assert.equal(s.players.c.inmaCount,6);
});
test('two distinct INMA cards count independently and sum their bonuses when both usable',()=>{
 let s=newBattle([entry('a','将','inma'),entry('b','博','gil'),entry('c','将','inma')],cards);
 s.ring=['a','b','c'];s.players.c.hunted=true;s.players.a.inmaCount=1;s.players.c.inmaCount=2;s.turn='a';
 s=stanceDuel(s,'b','attack','attack',[6],[2]);assert.equal(s.players.a.inmaCount,2);assert.equal(s.players.c.inmaCount,3);
 s.turn='a';s=stanceDuel(s,'b','attack','attack',[2],[2,3,4]);
 assert.equal(s.events.find(e=>e.kind==='attack-result').attack,500);assert.equal(s.players.a.inmaCount,0);assert.equal(s.players.c.inmaCount,0);
});

test('borrowed pilot activation names the actual card owner rather than the beneficiary',()=>{
 let s=newBattle([entry('a','将','gil'),entry('b','博','jake'),entry('c','将','sword')],cards);
 s.ring=['a','b','c'];s.turn='a';s.players.c.hunted=true;
 s=stanceDuel(s,'b','attack','attack',[2],[2]);
 assert.deepEqual(s.events.filter(e=>e.kind==='pilot-activation'),[{kind:'pilot-activation',owner:'c',user:'a',pilot:'sword'}]);
 let t=newBattle([entry('a','将','gil'),entry('b','博','jake'),entry('c','将','bull')],cards);
 t.ring=['a','b','c'];t.turn='a';t.players.c.hunted=true;
 t=stanceDuel(t,'b','attack','attack',[2],[2,3,6]);
 assert.ok(t.events.some(e=>e.kind==='pilot-activation'&&e.owner==='c'&&e.user==='a'&&e.pilot==='bull'));
});

test('Hunted Master Bull enables Knight form; losing it resets immediately, even outside the duel',()=>{
 const make=()=>{const s=newBattle([entry('a','騎','fan'),entry('b','将','gil'),entry('c','将','bull-master'),entry('d','将','ray')],cards);s.ring=['a','b','d','c'];s.turn='a';return s;};
 let s=make();assert.throws(()=>setForm(s,2));s.players.c.hunted=true;s=setForm(s,2);assert.equal(s.players.a.form,2);
 s.turn='b';s.players.c.hp=50;s=stanceDuel(s,'c','attack','attack',[2],[6]);assert.equal(s.players.c.hunted,false);assert.equal(s.players.a.form,1);assert.ok(s.events.some(e=>e.kind==='form-return'&&e.id==='a'));
 s=make();s.players.c.hunted=true;s=setForm(s,3);s.turn='c';s=stanceDuel(s,'b','sp','attack',[2],[3]);assert.equal(s.players.c.spUsed,true);assert.equal(s.players.a.form,1);
 s=make();s.players.c.hunted=true;s=setForm(s,2);s.players.b.hp=50;s=stanceDuel(s,'b','attack','attack',[2],[6]);assert.equal(s.players.a.form,2);s=relocate(s,true);assert.equal(s.players.a.form,1);assert.equal(s.players.c.hunted,false);
 s=make();s.players.c.hunted=true;s.players.a.spUsed=true;s=setForm(s,2);assert.equal(s.players.a.form,2);
 s.players.a.pilot='bull-master';s.players.a.spUsed=false;s.players.b.hp=50;s=stanceDuel(s,'b','attack','attack',[2],[6]);s=relocate(s,true);assert.equal(s.players.a.form,2);
});

test('Turn-start left neighbour is next unless the turn player Hunts that neighbour away',()=>{for(let size=3;size<=6;size++){const ids=Array.from({length:size},(_,i)=>'p'+i);for(const current of ids){for(const victim of ids){for(const killer of ids.filter(id=>id!==victim)){if(current!==victim&&current!==killer)continue;const s=newBattle(ids.map(id=>entry(id,'将','bull')),cards);s.ring=[...ids];s.turn=current;s.phase='relocate';s.pending={killer,victim};const moved=relocate(s,true);const i=ids.indexOf(current),left=ids[(i+1)%size];assert.equal(moved.turn,killer===current&&victim===left?ids[(i+2)%size]:left);const stayed=relocate(s,false);assert.equal(stayed.turn,ids[(ids.indexOf(current)+1)%size]);assert.equal(moved.ring[(moved.ring.indexOf(killer)+size-1)%size],victim);}}}}});

test('three players: A Hunts left neighbour B to the right, C takes next turn',()=>{const s=newBattle(['a','b','c'].map(id=>entry(id,'将','bull')),cards);s.ring=['a','b','c'];s.turn='a';s.phase='relocate';s.pending={killer:'a',victim:'b'};const moved=relocate(s,true);assert.equal(moved.turn,'c');assert.equal(moved.ring[(moved.ring.indexOf('a')+2)%3],'b');});

test('three players: C defeats A during the turn of A; B takes the next turn even if A moves',()=>{const s=newBattle(['a','b','c'].map(id=>entry(id,'将','bull')),cards);s.ring=['a','b','c'];s.turn='a';s.phase='relocate';s.pending={killer:'c',victim:'a'};const moved=relocate(s,true);assert.deepEqual(moved.ring,['b','a','c']);assert.equal(moved.turn,'b');});


test('all seventeen printed pilot effects: current stance combat reference cases',()=>{
 const duel=(pilot,a,b,{machine='将',enemy='bull',stance='attack',def='attack',hp,form,count}={})=>{let s=newBattle([entry('a',machine,pilot),entry('b','博',enemy)],cards);s.turn='a';if(hp!==undefined)s.players.a.hp=hp;if(count!==undefined)s.players.a.inmaCount=count;if(form)s=setForm(s,form);return stanceDuel(s,'b',stance,def,a,b);};
 const hit=s=>s.events.find(e=>e.kind==='attack-result');const direct=(s,id)=>s.events.filter(e=>e.kind==='damage'&&e.reason==='normal-pilot'&&e.id===id).reduce((n,e)=>n+e.amount,0);const healed=(s,id)=>s.events.filter(e=>e.kind==='heal'&&e.id===id).reduce((n,e)=>n+e.amount,0);
 let s=duel('arkin',[2,2,6],[2,3]);assert.deepEqual(s.events[0].turnFaces,[2,2,1]);
 s=duel('ray',[2],[2,2,3]);assert.equal(direct(s,'b'),50);
 s=duel('jake',[1],[2,3,4],{hp:200});assert.equal(healed(s,'a'),50);
 s=duel('arts',[1],[2,3,4]);assert.equal(hit(s).attack,350);
 s=duel('bull',[2],[2,3,4]);assert.equal(hit(s).attack,300);
 s=duel('fan',[2],[1,2,2]);assert.deepEqual(s.events[0].targetFaces,[6,2,2]);
 s=duel('gil',[2],[2,3],{stance:'defense',enemy:'jake'});assert.equal(hit(s).defense,100);
 s=duel('oath',[6,6],[6],{hp:150});assert.equal(healed(s,'a'),100);assert.ok(!s.events.some(e=>e.kind==='damage'&&e.id==='a'&&e.reason==='normal-self'));
 s=duel('emperor',[2],[2,3,4],{hp:200});assert.equal(healed(s,'a'),50);
 s=duel('shield',[6],[2]);assert.equal(direct(s,'b'),50);
 s=duel('sword',[2],[3]);assert.equal(direct(s,'b'),50);assert.equal(hit(s).id,'a');
 s=duel('cannon',[2],[6]);assert.equal(direct(s,'b'),50);
 s=duel('kul-master',[1],[2,3,4],{hp:150});assert.equal(direct(s,'b'),50);assert.equal(healed(s,'a'),100);assert.equal(hit(s).attack,350);
 s=duel('kul-master',[6,6],[6],{hp:300});assert.equal(s.events.filter(e=>e.kind==='damage'&&e.id==='a'&&e.reason==='normal-self').reduce((n,e)=>n+e.amount,0),150);
 s=duel('emperor-master',[2],[2,3,4],{machine:'帝',hp:200});assert.equal(hit(s).attack,350);assert.equal(healed(s,'a'),50);
 s=duel('arkin-master',[6,6,2],[2,3],{machine:'王'});assert.deepEqual(s.events[0].turnFaces,[1,1,2]);assert.equal(hit(s).attack,550);
 s=duel('bull-master',[2],[2,3,4],{machine:'騎',form:2});assert.equal(hit(s).attack,400);
 s=duel('inma',[2],[2,3,4],{count:2});assert.equal(hit(s).attack,350);assert.equal(s.players.a.inmaCount,0);
});
