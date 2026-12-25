// One short explanation at a time, only when the player needs it.
export const GUIDE_DICE_VIEW_MS=2000;
const LEGACY_GUIDE_WELCOME=Object.freeze(['このゲームは全て設定された\n行動を自動で行う\nオートバトル！','ただ、操作したくなったら\nポチポチと画面をタップしてみよう。','さあ君の選んだ編成が\nバトルを始めるようだ！\n見てみよう！\n\n先に2機を倒して、\n自分が2点になれば勝利だ！']);
export const GUIDE_WELCOME=Object.freeze(["このゲームは全て設定された\n行動を自動で行う\nオートバトル！","ただ、操作したくなったら\nポチポチと画面をタップしてみよう。","さあ君の選んだ編成が\nバトルを始めるようだ！\n見てみよう！\n\n先に1機を倒して、\n自分が1点になれば勝利だ！"]);
export const SURVIVAL_GUIDE_WELCOME=Object.freeze([...GUIDE_WELCOME.slice(0,2),GUIDE_WELCOME[2].replace('先に1機を倒して、\n自分が1点になれば勝利だ！','最後まで生き残れば勝利だ！')]);
export function guideWelcomeFor(b){return b?.survivalRules?SURVIVAL_GUIDE_WELCOME:b?.spTurnRules?GUIDE_WELCOME:LEGACY_GUIDE_WELCOME;}
export const GUIDE_FAREWELL='まずはお気に入りの編成とデッキを組み、\n自動バトルでCPUと戦ってみよう！\nさらばだ！';
const lesson=(key,...pages)=>({key,text:pages[0],pages});
export function practiceLesson(p,stage,me='me',introAttackDone=false){
 const w=p.window,n=p.ring?.length??2,mine=p.players?.[me];
 if(!w)return null;
 const own=field=>Array.isArray(w.options?.[field])&&w.options[field].length>0;
 const name=id=>id===me?'君':String(id??'相手').toUpperCase();
 switch(w.kind){
 case 'opening':return lesson('opening',...guideWelcomeFor(p),'「YOU」が君の機体だ。隣のカードはメインパイロット。','相手のHPを0にすれば撃破。'+('先に'+(p.victoryTarget??(p.spTurnRules?1:p.spTurnRules?1:p.fastRules?2:3))+'点を取ろう。'),(p.turn===me?'君の手番から始めよう。':name(p.turn)+'の手番から始まる。'));
 case 'draw-turn':case 'draw-target':return w.showcase?.id===me?lesson('draw','君の手番と、相手に狙われた時に、山札から'+(p.spTurnRules?'3':'1')+'枚ずつ引くぞ。','最初の2枚はサブパイロットだ。','3枚目からは控えに加わる。山札がなくなったらドローは終了だ。'):null;
 case 'attack-target':return own('attack')?(introAttackDone&&w.options.attack.some(x=>x!=='machine')?lesson('pilot-target','今度は試しに相手のサブパイロットを攻撃してみよう。'):!introAttackDone?lesson('machine-target','相手の機体と表に出ているサブパイロットを攻撃できる。まずは機体同士の戦闘を試してみよう。'):null):null;
 case 'standby-turn':case 'standby-target':return own('subs')?lesson('standby','サブパイロットが3枚以上になった。能力を使う2枚を選ぼう。','メインパイロットの次に、選んだ順にサブパイロットの能力が発動する。残りのサブパイロットは控えだ。控えは直接攻撃されない。'):null;
 case 'target':return own('target')?lesson('target','攻撃を仕掛ける相手を1人選ぼう。相手も反撃できる。'):null;
 case 'stance-turn':case 'stance-target':
  if(!own('stance'))return null;
  if(p.spTurnRules)return lesson('stance','ATモードは通常攻撃。DFモードは攻撃値が50下がるが、DFで守れる。','SPモードは自分よりSPが低い相手にだけ使える。攻撃値は変わらず、振り直しができるぞ。','SPモードを使ったターンの終了時にメインパイロットを横、逆さ、裏の順にする。3回目でSPは0だ。');
  const hasSP=w.options.stance.includes('sp');
  return lesson('stance',
   '通常のATモードは縦。\n防御態勢のDFモードは横。'+(hasSP?'\nSPモードは逆さ。':''),
   'DFモードは守りを固める態勢。攻撃は弱くなるが、受けるダメージを減らせる。DFが相手の攻撃値を上回れば、差分を相手に与える。'+(hasSP?'\nSPモードは攻撃を強くし、一気に決着を狙う態勢だ。':''),
   ...(hasSP?['SPモードは1試合に1回だけ。元のSP×50が攻撃値に加わる。','その戦闘中は元のSPで振り直しができる。戦闘が終わるとSPは0になる。','その戦闘が終わるとメインパイロットは裏向きになり、以後は能力が発動しない。復帰しても元には戻らないぞ。']:[]));
 case 'form':case 'form-turn':case 'form-target':return own('form')?lesson('form','青ブルの能力で騎を変形できる。各形態の攻撃値を見比べて選ぼう。'):null;
 case 'duel':return own('dice')?lesson('duel',
  '君と相手はダイスを1〜3個選び、同時に振る。\n振るダイスの個数でジャンケンをするぞ。',
  '1個より2個が強い。\n2個より3個が強い。\n3個より1個が強い。',
  'このダイスジャンケンで勝った方が攻撃をしかける。',
  mine?.machine==='騎'&&mine.form>1?'騎は形態によって攻撃力が変わるぞ。':'振るダイスが多いほど攻撃力は高くなるぞ。',
  'ダイスロールで6の目が出たらダイスロール失敗。\nファンブルだ。'):null;
 case 'speed-reroll':{
  const speed=p.speedReroll;
  if(!speed||!Object.hasOwn(speed.faces??{},me))return null;
  if(speed.eligible===me&&own('reroll'))return lesson('speed-reroll',
   '君の機体は振り直し権を得ている。\nどちらかのダイスを振り直させることができるぞ。',
   '金色に光るダイスをタップしよう。\n振り直す必要がなければ「そのまま」を選ぼう。');
  return null;
 }
 case 'result':if(p.speedReroll)return null;break;
 default:return null;
 }
 const events=p.events??[],roll=events.find(e=>e.kind==='normal-roll');
 if(stage==='ko'&&events.some(e=>e.kind==='ko'&&e.changes?.some(c=>c.delta>0)))return lesson('first-score','機体を撃破すると1点。\n先に'+(p.victoryTarget??(p.spTurnRules?1:p.fastRules?2:3))+'点を取ったプレイヤーの勝ちだ。\n機体を撃破されても勝ち点は減らない。');
 if(!roll||![roll.turn,roll.target].includes(me))return null;
 if(stage==='normal'){
  const a=roll.turnFaces,b=roll.targetFaces,sixA=a.includes(6),sixB=b.includes(6),win=roll.winner;
  if(events.some(e=>e.kind==='damage'&&e.lethal)&&!events.some(e=>e.kind==='attack-result'||e.kind==='pilot-attack'))return lesson('ability-ko','機体が撃破された。その機体の残りのパイロット能力は発動しない。生存した相手の能力だけ処理し、通常攻撃は行わない。');
  if(sixA!==sixB)return lesson('fumble','6が出なかったプレイヤーが攻撃をしかける。');
  if(sixA&&sixB){const pages=['お互いファンブルなら、通常通りジャンケンで勝敗が決まるぞ。'];if(a.length===b.length)pages.push(win?'同じ個数なら、出目の合計が小さいプレイヤーが攻撃する。':'出目の合計も同じだ。撃破がなければ振り直す。');else pages.push(name(win)+'が攻撃をしかける。');return lesson('double-fumble',...pages);}
  if(a.length!==b.length){
   const pair=[a.length,b.length].sort().join('');
   return lesson('count-'+pair,({13:'1個は3個に勝つ。',12:'2個は1個に勝つ。',23:'3個は2個に勝つ。'}[pair]??'')+name(win)+'が攻撃する。');
  }
  if(!win)return lesson('tie','出目の合計も同じだ。撃破がなければ振り直す。');
  return lesson('sum','同じ個数なら、出目の合計が小さいプレイヤーが攻撃する。');
 }
 if(stage==='impact'){
  const removed=events.find(e=>e.kind==='pilot-remove');
  if(removed)return lesson('pilot-remove','サブパイロットへの攻撃に成功した。同じ名前の相手のカードは、色違いも含め全て墓地へ送られる。'+(removed.mainLost?'メインパイロットも失ったため、復帰してもSPモードは使えない。':''));
  const hit=events.find(e=>e.kind==='attack-result');if(!hit)return null;
  const faces=hit.id===roll.turn?roll.turnFaces:roll.targetFaces;
  if(faces.includes(1)||hit.carriedCritical)return lesson('critical','攻撃側のダイスに1が出るとクリティカル。1個につき攻撃値が50上がる。');
  if(hit.rebound)return lesson('defense','DFが攻撃値を上回ると、攻撃した機体が差分のダメージを受ける。今回はDF'+hit.defense+' − 攻撃値'+hit.attack+' ＝ '+hit.rebound+'ダメージだ。');
  if(hit.defense>0)return lesson('defense','相手がDFモードなら、攻撃値からDFを引く。今回の攻撃値'+hit.attack+' − DF'+hit.defense+' ＝ '+hit.damage+'ダメージだ。');
 }
 if(stage==='post'&&events.some(e=>e.kind==='pilot-remove'&&e.mainLost))return lesson('main-lost','メインパイロットを失った機体は、復帰してもSPモードを使えない。');
 if(stage==='ko')return lesson('ko','機体を撃破されても勝ち点は減らない。');
 if(stage==='respawn')return lesson('respawn','撃破された機体が初期HPに戻って復帰する。');
 return null;
}
export function guideReady(w,stage,now){
 const remaining=w.deadline-now;
 if(w.kind==='opening'||w.kind==='draw-turn'||w.kind==='draw-target')return remaining<=350;
 if(w.kind==='result'){
  if(stage==='normal')return remaining<=(w.impactMs??1500)+(w.koMs??0)+(w.respawnMs??0)+(w.postMs??0)+900;
  if(stage==='impact')return remaining<=(w.koMs??0)+(w.respawnMs??0)+(w.postMs??0)+300;
  if(stage==='ko')return remaining<=(w.respawnMs??0)+300;
  if(stage==='respawn')return remaining<=300;
  return false;
 }
 return true;
}

// Practice uses exactly the same legal attack choices as normal matches.
export function lessonAttackOptions(options){return options;}
export function nextLessonProgress(progress,events){const p={...progress};if(events.some(e=>e.kind==='attack-result'))p.machineDone=true;if(events.some(e=>e.kind==='pilot-attack'))p.pilotAttempted=true;return p;}

export const GUIDE_WIN_FAREWELL=Object.freeze(["おお、\n勝ったか！","このゲームで\n初戦を勝利で飾るとは、","もしやきみは\nBlez(ブルズ)なのか？","あ、いや、\nなんでもない。","ともかく、\nとても凄いことだ。\n君はセンスがある。","これからは、\n自分好みの\nデッキを構築し、","さらなる強敵に\n挑んでくれたまえ。\n\nさらばだ！"]);
export const GUIDE_LOSS_FAREWELL=Object.freeze(["負けたのか。\nふっ、\n落ち込むことはない。","このゲームの\n難易度は「100」だ。\n勝つ奴が\n凄すぎるんだ。","だが君もこれから\nその凄い奴に\nなって行く。","さらなる\nデッキの強化を図り、\nそして戦場を\n支配して行くんだ。","私には見える。\nその姿が。","幸運を祈る！\n\nさらばだ！"]);
export function guideFarewell(winner,me='me'){return winner==null?null:winner===me?GUIDE_WIN_FAREWELL:GUIDE_LOSS_FAREWELL;}
export const BR_GUIDE_PREVIEW_KEY='zaamd-web.br.original-three-player.preview.guide-completion.v1';
export function claimBattleRoyalGuidePreview(storage,winner){if(winner==null||!storage)return 0;try{if(storage.getItem(BR_GUIDE_PREVIEW_KEY)==='1')return 0;storage.setItem(BR_GUIDE_PREVIEW_KEY,'1');return 15;}catch{return 0;}}


export function createFarewellProgress(copy){
 const pages=Array.isArray(copy)?[...copy]:String(copy).split('\n').filter(Boolean);let index=0,completed=false,aborted=false;
 return {page:()=>({text:pages[index]??'',index,total:pages.length,last:index===pages.length-1}),advance(){if(aborted||completed)return false;if(index<pages.length-1){index++;return false;}completed=pages.length>0;return completed;},abort(){aborted=true;},eligible:()=>completed&&!aborted};
}
