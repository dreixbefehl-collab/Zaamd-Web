// One short explanation at a time, only when the player needs it.
export const GUIDE_DICE_VIEW_MS=2000;
export const GUIDE_WELCOME=Object.freeze(['このゲームは全て自動で進むぞ！\n見ているだけで、自分で決めた編成が戦ってくれる！','でも慣れてきたら、見ながら操作することもできるんだ。\n今回はその操作の仕方を少しだけ教えよう！']);
export const GUIDE_FAREWELL='まずはお気に入りの編成とデッキを組み、\n自動バトルでCPUと戦ってみよう！\nさらばだ！';
const lesson=(key,...pages)=>({key,text:pages[0],pages});
// Current guide: explain only the action or resolved result on screen.
function unifiedLesson(p,stage,me,introAttackDone){
 const w=p.window;if(!w)return null;
 const own=field=>Array.isArray(w.options?.[field])&&w.options[field].length>0;
 const name=id=>id===me?'君':id==='guide-cpu-0'||id==='cpu1'?'CPU1':id==='guide-cpu-1'||id==='cpu2'?'CPU2':String(id??'相手').toUpperCase();
 const events=p.events??[],roll=events.find(e=>e.kind==='normal-roll');
 switch(w.kind){
 case 'opening':return lesson('opening',...GUIDE_WELCOME,p.players?.[p.turn]?.cpu?'まずはCPU同士の戦闘を見てみよう。君の機体は「YOU」だ。':'君の機体は「YOU」だ。戦闘を始めよう。');
 case 'draw-turn':case 'draw-target':{
  const id=w.showcase?.id;if(!id)return null;
  return id===me?lesson('draw','君も山札から1枚引いた。機体を助けるサブパイロットだ。'):lesson('cpu-draw',name(id)+'が山札から1枚引いた。メインパイロットの後ろに置くカードがサブパイロットだ。');
 }
 case 'target':return own('target')?lesson('target','君の番だ。戦う相手を1人選ぼう。'):null;
 case 'attack-target':return own('attack')?(introAttackDone&&w.options.attack.some(x=>x!=='machine')?lesson('pilot-target','相手のサブパイロットも攻撃できるぞ。'):!introAttackDone?lesson('machine-target','まずは相手の機体を選ぼう。'):null):null;
 case 'standby-turn':case 'standby-target':return own('subs')?lesson('standby','能力を使うサブパイロットを2枚選ぼう。残りは控えだ。'):null;
 case 'form':case 'form-turn':case 'form-target':return own('form')?lesson('form','騎の形態を選ぼう。攻撃値が変わるぞ。'):null;
 case 'duel':return own('dice')?lesson('duel','ダイスを1〜3個選ぼう。相手と同時に振るぞ。'):null;
 case 'result':break;
 default:return null;
 }
 if(!roll)return null;
 const scope=[roll.turn,roll.target].includes(me)?'own':'cpu';
 const explain=(key,copy)=>lesson(scope+'-'+key,copy);
 if(stage==='normal'){
  const a=roll.turnFaces,b=roll.targetFaces,sixA=a.includes(6),sixB=b.includes(6),win=roll.winner;
  if(events.some(e=>e.kind==='extra-roll')){
   const miss=events.some(e=>e.kind==='extra-miss'),lethal=events.some(e=>e.kind==='damage'&&e.lethal);
   return explain('additional-roll-'+(miss?'miss':'clear'),'攻撃する機体のSPが低いと、SPの差だけ命中判定ダイスを振る。1回に最大3個だ。'+(miss&&!lethal?' 今回は6が残ったので攻撃失敗。反撃もない。':!miss&&!lethal?' 今回は命中判定を通過したぞ。':''));
  }
  if(events.some(e=>e.kind==='damage'&&e.lethal)&&!events.some(e=>e.kind==='attack-result'||e.kind==='pilot-attack'))return explain('ability-ko','パイロットの能力で機体が撃破された。通常攻撃は行わないぞ。');
  if(sixA!==sixB)return explain('fumble',name(sixA?roll.turn:roll.target)+'に6が出た。ファンブルだ！ 6が出なかった'+name(win)+'がダイス対決に勝った。');
  const prefix=sixA&&sixB?'お互いに6が出たので、通常通り勝敗を決めるぞ。 ':'';
  if(a.length!==b.length){const pair=[a.length,b.length].sort().join('');return explain((prefix?'double-fumble-':'count-')+pair,prefix+({13:'1個は3個に勝つ。',12:'2個は1個に勝つ。',23:'3個は2個に勝つ。'}[pair]??'')+name(win)+'の勝ちだ。');}
  if(!win)return explain('tie',prefix+'ダイスの個数も出目の合計も同じだ。撃破がなければ振り直すぞ。');
  return explain(prefix?'double-fumble-sum':'sum',prefix+'ダイスの個数が同じなら、出目の合計が小さい方の勝ちだ。今回は'+name(win)+'だ。');
 }
 if(stage==='impact'){
  if(events.some(e=>e.kind==='pilot-remove'))return explain('pilot-remove','サブパイロットへの攻撃が成功した。同じ名前のカードは色違いも含め墓地に送られるぞ。');
  const hit=events.find(e=>e.kind==='attack-result');if(!hit)return null;
  const faces=hit.id===roll.turn?roll.turnFaces:roll.targetFaces;
  if(faces.includes(1)||hit.carriedCritical)return explain('critical','攻撃側に1が出るとクリティカル。1個につき攻撃値が50上がるぞ。');
  if(hit.rebound)return explain('defense-rebound','相手のDFが攻撃値を上回った。差の'+hit.rebound+'ダメージを攻撃した機体が受けたぞ。');
  if(hit.defense>0)return explain('defense','相手のDFを攻撃値から引く。今回は'+hit.attack+' − '+hit.defense+' ＝ '+hit.damage+'ダメージだ。');
 }
 if(stage==='ko'&&events.some(e=>e.kind==='ko'&&e.changes?.some(c=>c.delta>0)))return lesson('first-score','機体を撃破すると1点。先に3点を取ったプレイヤーの勝ちだ。撃破されると1点減る（最低0点）。');
 if(stage==='respawn')return lesson('respawn','撃破された機体が初期HPに戻って復帰したぞ。');
 return null;
}
export function practiceLesson(p,stage,me='me',introAttackDone=false){
 if(p.unifiedCombat)return unifiedLesson(p,stage,me,introAttackDone);
 const w=p.window,n=p.ring?.length??2,mine=p.players?.[me];
 if(!w)return null;
 const own=field=>Array.isArray(w.options?.[field])&&w.options[field].length>0;
 const name=id=>id===me?'君':id==='guide-cpu-0'?'CPU 1':id==='guide-cpu-1'?'CPU 2':String(id??'相手').toUpperCase();
 switch(w.kind){
 case 'opening':return lesson('opening',...GUIDE_WELCOME,'「YOU」が君の機体だ。隣のカードはメインパイロット。','相手のHPを0にすれば撃破。'+('先に3点を取ろう。'),(p.turn===me?'君の手番から始めよう。':name(p.turn)+'の手番から始まる。'));
 case 'draw-turn':case 'draw-target':return w.showcase?.id===me?lesson('draw','12枚の山札から1枚引いた。メインパイロットの後ろに重なるカードがサブパイロットだ。','メインパイロットとサブパイロットの能力は君の機体を助ける。君の手番と、相手に狙われた時に1枚ずつ引く。'):null;
 case 'attack-target':return own('attack')?(introAttackDone&&w.options.attack.some(x=>x!=='machine')?lesson('pilot-target','相手のサブパイロットも攻撃できるぞ。試しに攻撃してみよう。'):!introAttackDone?lesson('machine-target','相手の機体と表に出ているサブパイロットを攻撃できる。まずは機体同士の戦闘を試してみよう。'):null):null;
 case 'standby-turn':case 'standby-target':return own('subs')?lesson('standby','サブパイロットが3枚以上になった。能力を使う2枚を選ぼう。','メインパイロットの次に、選んだ順にサブパイロットの能力が発動する。残りのサブパイロットは控えだ。控えは直接攻撃されない。'):null;
 case 'target':return own('target')?lesson('target','攻撃を仕掛ける相手を1人選ぼう。相手も反撃できる。'):null;
 case 'stance-turn':case 'stance-target':
  if(!own('stance'))return null;
  const hasSP=w.options.stance.includes('sp');
  return lesson('stance',
   '通常の攻撃モードは縦。\n防御態勢のDFモードは横。'+(hasSP?'\n速攻決着のSPモードは逆さ。':''),
   'DFモードは守りを固める態勢。攻撃は弱くなるが、受けるダメージを減らせる。DFが相手の攻撃値を上回れば、差分を相手に与える。'+(hasSP?'\nSPモードは攻撃を強くし、一気に決着を狙う態勢だ。':''),
   ...(hasSP?['SPモードを使うとしばらくの間メインパイロットとSPモードが使えなくなる。いざという時に使うんだ。']:[]));
 case 'form':case 'form-turn':case 'form-target':return own('form')?lesson('form','青ブルの能力で騎を変形できる。各形態の攻撃値を見比べて選ぼう。'):null;
 case 'duel':return own('dice')?lesson('duel',
  '君と相手はダイスを1〜3個選び、同時に振る。\n振るダイスの個数でジャンケンをするぞ。',
  '1個より2個が強い。\n2個より3個が強い。\n3個より1個が強い。',
  p.unifiedCombat?'このダイスジャンケンで勝った方が攻撃をしかける。相手のSPが高ければ、さらに命中判定が必要だ。':'このダイスジャンケンで勝った方が攻撃をしかける。',
  mine?.machine==='騎'&&mine.form>1?'騎は形態によって攻撃力が変わるぞ。':'振るダイスが多いほど攻撃力は高くなるぞ。',
  'ダイスロールで6の目が出たらダイスロール失敗。\nファンブルだ。'):null;
 case 'speed-reroll':{
  const speed=p.speedReroll;
  if(!speed||!Object.hasOwn(speed.faces??{},me))return null;
  if(speed.eligible===me&&own('reroll'))return lesson('speed-reroll',
   '君の機体は相手よりSPが高いので相手より有利に立ち回れる。\nどちらかのダイスを振り直させることができるぞ。',
   '金色に光るダイスをタップしよう。\n振り直す必要がなければ「そのまま」を選ぼう。');
  if(speed.eligible!==me)return lesson('speed-reroll-low',
   '君の機体は相手よりSPが低いので命中判定において不利なんだ。',
   'この場合相手はどちらかのダイスを振り直させることができるぞ。');
  return null;
 }
 case 'result':if(p.speedReroll)return null;break;
 default:return null;
 }
 const events=p.events??[],roll=events.find(e=>e.kind==='normal-roll');
 if(stage==='ko'&&events.some(e=>e.kind==='ko'&&e.changes?.some(c=>c.delta>0)))return lesson('first-score','機体を撃破すると1点。\n先に3点を取ったプレイヤーの勝ちだ。\n機体を撃破されると1点減る（最低0点）。');
 if(!roll||![roll.turn,roll.target].includes(me))return null;
 if(stage==='normal'){
  const a=roll.turnFaces,b=roll.targetFaces,sixA=a.includes(6),sixB=b.includes(6),win=roll.winner;
  if(events.some(e=>e.kind==='damage'&&e.lethal)&&!events.some(e=>e.kind==='attack-result'||e.kind==='pilot-attack'))return lesson('ability-ko','機体が撃破された。その機体の残りのパイロット能力は発動しない。生存した相手の能力だけ処理し、通常攻撃は行わない。');
  if(p.unifiedCombat&&events.some(e=>e.kind==='extra-roll')){
   const miss=events.some(e=>e.kind==='extra-miss'),lethal=events.some(e=>e.kind==='damage'&&e.lethal);
   return lesson('additional-roll','攻撃する機体のSPが相手より低いと、SPの差と同じ数の命中判定ダイスを振る。1回に振るのは最大3個だ。','命中判定ダイスに6が残ると攻撃は失敗。相手からの反撃もない。'+(miss&&!lethal?'今回は攻撃が失敗した。':''));
  }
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
  if(removed)return lesson('pilot-remove','サブパイロットへの攻撃に成功した。同じ名前の相手のカードは、色違いも含め全て墓地へ送られる。'+(removed.mainLost&&!p.unifiedCombat?'メインパイロットも失ったため、復帰してもSPモードは使えない。':''));
  const hit=events.find(e=>e.kind==='attack-result');if(!hit)return null;
  const faces=hit.id===roll.turn?roll.turnFaces:roll.targetFaces;
  if(faces.includes(1)||hit.carriedCritical)return lesson('critical','攻撃側のダイスに1が出るとクリティカル。1個につき攻撃値が50上がる。');
  if(hit.rebound)return lesson('defense','DFが攻撃値を上回ると、攻撃した機体が差分のダメージを受ける。今回はDF'+hit.defense+' − 攻撃値'+hit.attack+' ＝ '+hit.rebound+'ダメージだ。');
  if(hit.defense>0)return lesson('defense',(p.unifiedCombat?'相手のDFを攻撃値から引く。':'相手が防御モードなら、攻撃値からDFを引く。')+'今回の攻撃値'+hit.attack+' − DF'+hit.defense+' ＝ '+hit.damage+'ダメージだ。');
 }
 if(!p.unifiedCombat&&stage==='post'&&events.some(e=>e.kind==='pilot-remove'&&e.mainLost))return lesson('main-lost','メインパイロットを失った機体は、復帰してもSPモードを使えない。');
 if(stage==='ko')return lesson('ko','機体を撃破されると1点減る（最低0点）。');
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
export function nextLessonProgress(progress,events,me='me'){const p={...progress};if(events.some(e=>e.kind==='attack-result'&&e.id===me))p.machineDone=true;if(events.some(e=>e.kind==='pilot-attack'&&e.id===me))p.pilotAttempted=true;return p;}

export const GUIDE_WIN_FAREWELL="おお、勝ったか！\nこのゲームで初戦を勝利で飾るとは、もしやきみはBlez(ブルズ)なのか？あ、いや、なんでもない。\nともかく、とても凄いことだ。君はセンスがある。これからは、自分好みのデッキを構築し、さらなる強敵に挑んでくれたまえ。\nさらばだ！";
export const GUIDE_LOSS_FAREWELL="負けたのか。ふっ、落ち込むことはない。このゲームの難易度は「100」だ。勝つ奴が凄すぎるんだ。\nだが君もこれからその凄い奴になって行く。\nさらなるデッキの強化を図り、そして戦場を支配して行くんだ。\n私には見える。その姿が。\n幸運を祈る！さらばだ！";
export function guideFarewell(winner,me='me'){return winner==null?null:winner===me?GUIDE_WIN_FAREWELL:GUIDE_LOSS_FAREWELL;}
export const BR_GUIDE_PREVIEW_KEY='zaamd-web.br.candidate.guide-completion.v1';
export function claimBattleRoyalGuidePreview(storage,winner){if(winner==null||!storage)return 0;try{if(storage.getItem(BR_GUIDE_PREVIEW_KEY)==='1')return 0;storage.setItem(BR_GUIDE_PREVIEW_KEY,'1');return 15;}catch{return 0;}}

export function createBattleRoyalGuideClient(fetcher=fetch,storage=null){
 const receiptKey='zaamd.guest.guide.br.v1';
 async function request(input){
  const response=await fetcher('/fumblez-guide-api',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({game:'br',input}),signal:AbortSignal.timeout(8000)});
  const body=await response.json();if(!response.ok)throw Error(body.error??'guide_unavailable');return body;
 }
 async function finish(matchId){
  let r;try{r=await request({mode:'finish',matchId});}catch{r=await request({mode:'finish',matchId});}
  if(r.pending===15||r.pending===0&&r.token){if(r.pending===15&&r.token!==matchId||!storage||!(/^[a-f0-9]{64}$/).test(r.token))throw Error('invalid_receipt');
   const old=storage.getItem(receiptKey);if(old&&old!==r.token)throw Error('guide_receipt_exists');storage.setItem(receiptKey,r.token);
  }else if(!Number.isSafeInteger(r.chips)||r.chips<0||r.chips>15)throw Error('invalid_receipt');
  return r;
 }
 return {request,finish};
}

export function createFarewellProgress(copy){
 const pages=String(copy).split('\n').filter(Boolean);let index=0,completed=false,aborted=false;
 return {page:()=>({text:pages[index]??'',index,total:pages.length,last:index===pages.length-1}),advance(){if(aborted||completed)return false;if(index<pages.length-1){index++;return false;}completed=pages.length>0;return completed;},abort(){aborted=true;},eligible:()=>completed&&!aborted};
}
