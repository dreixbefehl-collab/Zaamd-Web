import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {practiceLesson,guideFarewell,createFarewellProgress,claimBattleRoyalGuidePreview} from './deck-guide.mjs';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8');
test('only a three-player guide is exposed',()=>{assert.doesNotMatch(read('./deck-practice.html'),/2人戦|practiceThree/);assert.match(read('./deck-practice.mjs'),/createMatch\(guideCpuEntries\(/);assert.match(read('./deck-practice.mjs'),/speedReroll:true/);assert.match(practiceLesson({window:{kind:'stance-turn',options:{stance:['sp']}}},null).pages.join('\n'),/SPモード/);assert.match(practiceLesson({window:{kind:'speed-reroll',options:{reroll:['me']}},speedReroll:{eligible:'me',faces:{me:[1]}}},null).pages.join('\n'),/振り直/);});
test('unaffected original guide phrases are retained',()=>{const g=read('./deck-guide.mjs');for(const p of ['攻撃を仕掛ける相手を1人選ぼう。相手も反撃できる。','青ブルの能力で騎を変形できる。各形態の攻撃値を見比べて選ぼう。','1個より2個が強い。','このダイスジャンケンで勝った方が攻撃をしかける。','機体を撃破されると1点減る（最低0点）。'])assert.ok(g.includes(p));});
test('farewell completion and isolated one-time reward',()=>{const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};for(const winner of ['me','cpu1']){const f=createFarewellProgress(guideFarewell(winner));assert.equal(f.eligible(),false);while(!f.page().last){assert.equal(f.advance(),false);assert.equal(f.eligible(),false);}assert.equal(f.advance(),true);assert.equal(f.eligible(),true);}const skipped=createFarewellProgress(guideFarewell('me'));skipped.abort();assert.equal(skipped.advance(),false);assert.equal(skipped.eligible(),false);assert.equal(claimBattleRoyalGuidePreview(storage,null),0);assert.equal(claimBattleRoyalGuidePreview(storage,'cpu1'),15);assert.equal(claimBattleRoyalGuidePreview(storage,'me'),0);});

import {createHash} from 'node:crypto';
test('original guide text is byte-for-byte unchanged before the new ending',()=>{const g=read('./deck-guide.mjs');const original=g.slice(0,g.indexOf('export const GUIDE_WIN_FAREWELL=')-1).replace("  return null;\n }\n case 'result':", "  if(speed.eligible!==me)return lesson('speed-reroll-low',\n   '君の機体は相手よりSPが低いので命中判定において不利なんだ。',\n   'この場合相手はどちらかのダイスを振り直させることができるぞ。');\n"+"  return null;\n }\n case 'result':");const hash=createHash('sha1').update('blob '+Buffer.byteLength(original)+'\0').update(original).digest('hex');assert.equal(hash,'4c66f8600a7cb700778ddb0b2fdbcc1b95d78c8e');});

test('author-approved exact farewell pages, lines and blank lines',()=>{for(const [winner,expected] of [['me',["おお、\n勝ったか！","このゲームで\n初戦を勝利で飾るとは、","もしやきみは\nBlez(ブルズ)なのか？","あ、いや、\nなんでもない。","ともかく、\nとても凄いことだ。\n君はセンスがある。","これからは、\n自分好みの\nデッキを構築し、","さらなる強敵に\n挑んでくれたまえ。\n\nさらばだ！"]],['cpu1',["負けたのか。\nふっ、\n落ち込むことはない。","このゲームの\n難易度は「100」だ。\n勝つ奴が\n凄すぎるんだ。","だが君もこれから\nその凄い奴に\nなって行く。","さらなる\nデッキの強化を図り、\nそして戦場を\n支配して行くんだ。","私には見える。\nその姿が。","幸運を祈る！\n\nさらばだ！"]]]){const f=createFarewellProgress(guideFarewell(winner));for(const [i,line] of expected.entries()){assert.deepEqual(f.page(),{text:line,index:i,total:expected.length,last:i===expected.length-1});assert.equal(f.advance(),i===expected.length-1);}}});

import {createMatch,choose,advanceMatch} from './deck-play.mjs';
import {guideCpuEntries} from './three-player-stages.mjs';
const guideCards=JSON.parse(read('./cards.json'));
test('guide CPU uses NORMAL choices and only a faster human gets the reroll option',()=>{
 for(const machine of ['博','将']){
  const rng=()=>.42;
  const g=createMatch(guideCpuEntries({id:'me',machine,pilot:'bull',counts:[3,3,3],formCounts:[3,3,3],defenseCount:5},guideCards,rng),guideCards,0,rng,{practice:true,speedReroll:true,instantChoices:true,cpuDifficulty:'NORMAL'});
  let cpuStances=0,rolls=0,humanRerolls=0;
  for(let i=0;i<600&&rolls<6&&!g.battle.winner;i++){
   const w=g.window;if(!w)break;
   for(const [id,fixed] of Object.entries(w.fixed??{})){if(fixed.stance){cpuStances++;assert.notEqual(fixed.stance,'sp');}assert.equal(fixed.reroll,undefined);}
   if(w.kind==='speed-reroll'){assert.equal(g.battle.pending.eligible,'me');humanRerolls++;}
   const options=w.options?.me??{};
   for(const [field,values] of Object.entries(options)){const value=field==='subs'?null:field==='target'?values[0]:field==='stance'?'attack':field==='attack'?'machine':field==='reroll'?'keep':values[0];choose(g,'me',w.id,field,value,w.openedAt+(w.attentionMs??0));}
   if(w.kind==='duel')rolls++;
   advanceMatch(g,w.deadline,rng);
  }
  assert.ok(cpuStances>0);assert.ok(rolls>0);
  if(machine==='博')assert.equal(humanRerolls,0);else assert.ok(humanRerolls>0);
 }
 const lower={window:{kind:'speed-reroll',options:{}},speedReroll:{eligible:'cpu1',faces:{me:[1],cpu1:[2]}}};
 assert.equal(practiceLesson(lower,null),null);
});
