import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SURVIVAL_GUIDE_WELCOME,GUIDE_WELCOME,practiceLesson,guideFarewell,createFarewellProgress,claimBattleRoyalGuidePreview} from './deck-guide.mjs';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8');
test('only a three-player guide is exposed',()=>{assert.doesNotMatch(read('./deck-practice.html'),/2人戦|practiceThree/);assert.match(read('./deck-practice.mjs'),/createMatch\(guideCpuEntries\(/);assert.match(read('./deck-practice.mjs'),/speedReroll:true/);assert.match(practiceLesson({window:{kind:'stance-turn',options:{stance:['sp']}}},null).pages.join('\n'),/SPモード/);assert.match(practiceLesson({window:{kind:'speed-reroll',options:{reroll:['me']}},speedReroll:{eligible:'me',faces:{me:[1]}}},null).pages.join('\n'),/振り直/);});
test('unaffected original guide phrases are retained',()=>{const g=read('./deck-guide.mjs');for(const p of ['攻撃を仕掛ける相手を1人選ぼう。相手も反撃できる。','青ブルの能力で騎を変形できる。各形態の攻撃値を見比べて選ぼう。','1個より2個が強い。','このダイスジャンケンで勝った方が攻撃をしかける。','機体を撃破されても勝ち点は減らない。'])assert.ok(g.includes(p));});
test('farewell completion and isolated one-time reward',()=>{const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};for(const winner of ['me','cpu1']){const f=createFarewellProgress(guideFarewell(winner));assert.equal(f.eligible(),false);while(!f.page().last){assert.equal(f.advance(),false);assert.equal(f.eligible(),false);}assert.equal(f.advance(),true);assert.equal(f.eligible(),true);}const skipped=createFarewellProgress(guideFarewell('me'));skipped.abort();assert.equal(skipped.advance(),false);assert.equal(skipped.eligible(),false);assert.equal(claimBattleRoyalGuidePreview(storage,null),0);assert.equal(claimBattleRoyalGuidePreview(storage,'cpu1'),15);assert.equal(claimBattleRoyalGuidePreview(storage,'me'),0);});

test('legacy guide remains resumable while RULE explains survival and retained mechanics',()=>{const r=read('./deck-rules.html');assert.match(GUIDE_WELCOME.at(-1),/先に1機/);assert.doesNotMatch(GUIDE_WELCOME.join(''),/山札は3枚|ATモード|DFモード|SPモード/);for(const text of ['3枚ドロー','最後まで生き残ったプレイヤーが勝利','山札が0枚ならドローを省略','SPによる振り直しは3回まで','機体SPが0','自分または相手のダイスを振り直すたびに、1回分を消費します。','機体を撃破してもHPやSPによる振り直しの使用回数は回復しません','ATモードに戻ります'])assert.ok(r.includes(text),text);assert.doesNotMatch(r,/攻撃値にSP×50|SPモードは1試合に1回|あいこで再び振り直した場合/);});

test('author-approved exact farewell pages, lines and blank lines',()=>{for(const [winner,expected] of [['me',["おお、\n勝ったか！","このゲームで\n初戦を勝利で飾るとは、","もしやきみは\nBlez(ブルズ)なのか？","あ、いや、\nなんでもない。","ともかく、\nとても凄いことだ。\n君はセンスがある。","これからは、\n自分好みの\nデッキを構築し、","さらなる強敵に\n挑んでくれたまえ。\n\nさらばだ！"]],['cpu1',["負けたのか。\nふっ、\n落ち込むことはない。","このゲームの\n難易度は「100」だ。\n勝つ奴が\n凄すぎるんだ。","だが君もこれから\nその凄い奴に\nなって行く。","さらなる\nデッキの強化を図り、\nそして戦場を\n支配して行くんだ。","私には見える。\nその姿が。","幸運を祈る！\n\nさらばだ！"]]]){const f=createFarewellProgress(guideFarewell(winner));for(const [i,line] of expected.entries()){assert.deepEqual(f.page(),{text:line,index:i,total:expected.length,last:i===expected.length-1});assert.equal(f.advance(),i===expected.length-1);}}});

import {createMatch,choose,advanceMatch} from './deck-play.mjs';
import {guideCpuEntries} from './three-player-stages.mjs';
const guideCards=JSON.parse(read('./cards.json'));
test('guide CPU uses NORMAL stances and both faster human and CPU can get reroll options',()=>{
 for(const machine of ['博','将']){
  const rng=()=>.42;
  const g=createMatch(guideCpuEntries({id:'me',machine,pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5},guideCards,rng),guideCards,0,rng,{practice:true,speedReroll:true,instantChoices:true,cpuDifficulty:'NORMAL',fastRules:true,spTurnRules:false});
  let cpuStances=0,rolls=0,humanRerolls=0,cpuRerolls=0;
  for(let i=0;i<600&&rolls<6&&!g.battle.winner;i++){
   const w=g.window;if(!w)break;
   for(const [id,fixed] of Object.entries(w.fixed??{})){if(fixed.stance){cpuStances++;assert.notEqual(fixed.stance,'sp');}if(fixed.reroll!==undefined){assert.ok(['keep',...g.battle.ring].includes(fixed.reroll));assert.ok(Array.isArray(w.updates[id].rerollBag));}}
   if(w.kind==='speed-reroll'){const id=g.battle.pending.eligible;if(id==='me')humanRerolls++;else{cpuRerolls++;assert.ok(Object.hasOwn(w.fixed[id],'reroll'));assert.equal(w.options[id].reroll.length,3);}}
   const options=w.options?.me??{};
   for(const [field,values] of Object.entries(options)){const value=field==='subs'?null:field==='target'?values[0]:field==='stance'?'attack':field==='attack'?'machine':field==='reroll'?'keep':values[0];choose(g,'me',w.id,field,value,w.openedAt+(w.attentionMs??0));}
   if(w.kind==='duel')rolls++;
   advanceMatch(g,w.deadline,rng);
  }
  assert.ok(cpuStances>0);assert.ok(rolls>0);
  if(machine==='博')assert.equal(humanRerolls,0);
  else assert.equal(cpuRerolls,0);
 }
 const lower={window:{kind:'speed-reroll',options:{}},speedReroll:{eligible:'cpu1',faces:{me:[1],cpu1:[2]}}};
 assert.equal(practiceLesson(lower,null),null);
});

// A natural short run can end or repeatedly reroll before a particular matchup.
// Exercise the real duel and result-to-choice transition with a controlled,
// nonlethal single-die matchup in both speed directions.
test('guide opens and resolves a speed-reroll window for the faster CPU or human',()=>{
 for(const machine of ['博','将']){
  const rng=()=>.42;
  const g=createMatch(guideCpuEntries({id:'me',machine,pilot:'bull'},guideCards,rng),guideCards,0,rng,{practice:true,speedReroll:true,instantChoices:true,cpuDifficulty:'NORMAL',fastRules:true,spTurnRules:false,opening:true});
  const b=g.battle;b.turn='cpu1';b.turnDrawn=true;b.deckTarget='me';b.attackTarget={kind:'machine'};g.target='me';
  for(const id of ['cpu1','me']){const p=b.players[id];p.stance='attack';p.stanceDeclared=true;p.deck.subs=[];p.hp=600;}
  g.window={kind:'duel',deadline:1,options:{cpu1:{dice:[1,2,3]},me:{dice:[1,2,3]}},fixed:{cpu1:{dice:1}},updates:{cpu1:{bag:[]}},inputs:{me:{dice:1}}};
  assert.ok(advanceMatch(g,1,rng));assert.equal(g.battle.phase,'speed-reroll');assert.equal(g.window.kind,'result');
  const eligible=machine==='博'?'cpu1':'me';assert.equal(g.battle.pending.eligible,eligible);
  assert.ok(advanceMatch(g,g.window.deadline,rng));assert.equal(g.window.kind,'speed-reroll');
  assert.deepEqual(g.window.options[eligible].reroll,['keep','cpu1','me']);
  if(eligible==='cpu1'){assert.ok(Object.hasOwn(g.window.fixed.cpu1,'reroll'));assert.ok(Array.isArray(g.window.updates.cpu1.rerollBag));}
  else choose(g,'me',g.window.id,'reroll','keep',g.window.openedAt);
  assert.ok(advanceMatch(g,g.window.deadline,rng));assert.notEqual(g.battle.phase,'speed-reroll');assert.equal(g.window.kind,'result');
 }
});

test('short guide has only three approved introduction pages without interrupting battle',()=>{assert.equal(GUIDE_WELCOME.length,3);assert.match(GUIDE_WELCOME[0],/オートバトル！/);assert.equal(GUIDE_WELCOME[1],'ただ、操作したくなったら\nポチポチと画面をタップしてみよう。');assert.match(GUIDE_WELCOME[2],/先に1機/);assert.doesNotMatch(GUIDE_WELCOME.join(''),/山札は3枚|SPモード/);const s=read('./deck-practice.mjs');assert.doesNotMatch(s,/practiceLesson\(|unlimitedChoices|86400000|GUIDE_DICE_VIEW_MS/);assert.match(s,/stopForLesson\(\{key:'opening',pages:GUIDE_WELCOME\}\)/);assert.doesNotMatch(s,/pilotSummary\s*:/);assert.match(read('./deck-rules.html'),/選択時間は全て5秒/);});
test('fast match uses exactly five seconds for every human choice and advances without input',()=>{const rng=()=>.42;const g=createMatch(guideCpuEntries({id:'me',machine:'将',pilot:'bull'},guideCards,rng),guideCards,0,rng,{practice:true,speedReroll:true,instantChoices:true,cpuDifficulty:'NORMAL',fastRules:true,spTurnRules:false});let checked=0;for(let i=0;i<160&&g.window&&!g.battle.winner;i++){const w=g.window;if(Object.keys(w.options.me??{}).length){assert.equal(w.deadline-w.openedAt,5000,w.kind);assert.equal(w.attentionMs,0);checked++;}advanceMatch(g,w.deadline,rng);}assert.ok(checked>5);});

test('survival guide changes only the approved victory sentence',()=>{assert.equal(SURVIVAL_GUIDE_WELCOME.length,3);assert.deepEqual(SURVIVAL_GUIDE_WELCOME.slice(0,2),GUIDE_WELCOME.slice(0,2));assert.equal(SURVIVAL_GUIDE_WELCOME[2],GUIDE_WELCOME[2].replace('先に1機を倒して、\n自分が1点になれば勝利だ！','最後まで生き残れば勝利だ！'));});
