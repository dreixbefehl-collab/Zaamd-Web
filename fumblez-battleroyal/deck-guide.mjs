// One short explanation at a time, only when the player needs it.
export const GUIDE_DICE_VIEW_MS=2000;
const lesson=(key,...pages)=>({key,text:pages[0],pages});
export function practiceLesson(p,stage,me='me',introAttackDone=false){
 const w=p.window,n=p.ring?.length??2,mine=p.players?.[me];
 if(!w)return null;
 const own=field=>Array.isArray(w.options?.[field])&&w.options[field].length>0;
 const name=id=>id===me?'君':String(id??'相手').toUpperCase();
 switch(w.kind){
 case 'opening':return lesson('opening','「YOU」が君の機体だ。隣のカードはメインパイロットだ。','相手のHPを0にすれば撃破だ。'+(n===2?'相手を撃破すれば勝利だ。':'先に3点を取ろう。'),(p.turn===me?'君の手番から始めよう。':name(p.turn)+'の手番から始まる。'));
 case 'draw-turn':case 'draw-target':return w.showcase?.id===me?lesson('draw','山札から1枚引いた。メインの隣に重なるカードがサブパイロットだ。','メインとサブの能力は君の機体を助ける。君の手番と、相手に狙われた時に1枚ずつ引く。'):null;
 case 'attack-target':return own('attack')?(introAttackDone&&w.options.attack.some(x=>x!=='machine')&&!w.options.attack.includes('machine')?lesson('pilot-target','今度は相手のサブパイロットを攻撃しよう。カードを1枚選ぼう。'):!introAttackDone?lesson('machine-target','まずは機体同士の戦闘だ。相手の機体を選ぼう。'):null):null;
 case 'standby-turn':case 'standby-target':return own('subs')?lesson('standby','サブが3枚以上になった。能力を使う2枚を選ぼう。','メインの次に、選んだ順にサブの能力が発動する。残りのサブは控えだ。'):null;
 case 'target':return own('target')?lesson('target','攻撃を仕掛ける相手を1人選ぼう。相手も反撃できる。'):null;
 case 'stance-turn':case 'stance-target':
  if(!own('stance'))return null;
  const df=mine?.df??0,sp=mine?.sp??0;
  return lesson('stance',
   (w.kind==='stance-target'?'相手に狙われた。':'戦う相手が決まった。')+'この後、相手とダイスを振って、どちらが攻撃するか決める。',
   'その前に、君の機体の態勢を選ぼう。攻撃モードなら、カードに書かれた攻撃値を使う。',
   '防御モードでは受ける通常攻撃をDF（防御値）'+df+'だけ減らす。君の攻撃値は50下がる。',
   ...(w.options.stance.includes('sp')?['SPモードなら君の攻撃値が'+(sp*50)+'上がる。SP'+sp+'×50の効果だ。','SPモードを使うと、戦闘後にメインが裏向きになり、能力を失う。機体が復帰するまでSPモードも使えない。']:[]),
   '今回は好きな態勢を選んでみよう。');
 case 'form':case 'form-turn':case 'form-target':return own('form')?lesson('form','青ブルの能力で騎を変形できる。各形態の攻撃値を見比べて選ぼう。'):null;
 case 'duel':return own('dice')?lesson('duel','君と相手はダイスを1〜3個選び、同時に振る。勝った側が攻撃する。','機体カードを見よう。振る個数によって攻撃値が変わる。','片方だけ6が出たら、その側は攻撃できない。ダイスの個数を選んでみよう。'):null;
 case 'result':break;
 default:return null;
 }
 const events=p.events??[],roll=events.find(e=>e.kind==='normal-roll');
 if(!roll||![roll.turn,roll.target].includes(me))return null;
 if(stage==='normal'){
  const a=roll.turnFaces,b=roll.targetFaces,sixA=a.includes(6),sixB=b.includes(6),win=roll.winner;
  if(events.some(e=>e.kind==='damage'&&e.lethal)&&!events.some(e=>e.kind==='attack-result'||e.kind==='pilot-attack'))return lesson('ability-ko','機体が撃破された。その機体の残りのパイロット能力は発動しない。生存した相手の能力だけ処理し、通常攻撃は行わない。');
  if(sixA!==sixB)return lesson('fumble','片方だけ6が出るとFumble。6を出さなかった側が攻撃する。');
  if(a.length!==b.length){
   const pair=[a.length,b.length].sort().join('');
   return lesson('count-'+pair,(sixA?'両者6でも個数で判定。':'')+({13:'1個は3個に勝つ。',12:'2個は1個に勝つ。',23:'3個は2個に勝つ。'}[pair]??'')+name(win)+'が攻撃する。');
  }
  if(!win)return lesson('tie','出目の合計も同じだ。撃破がなければ振り直す。');
  return lesson('sum','同じ個数なら、出目の合計が小さい側が攻撃する。');
 }
 if(stage==='impact'){
  const removed=events.find(e=>e.kind==='pilot-remove');
  if(removed)return lesson('pilot-remove','サブへの攻撃に成功した。同じ名前の相手のカードは、色違いも含め全て墓地へ送られる。'+(removed.mainLost?'メインも失ったため、復帰してもSPモードは使えない。':''));
  const hit=events.find(e=>e.kind==='attack-result');if(!hit)return null;
  const faces=hit.id===roll.turn?roll.turnFaces:roll.targetFaces;
  if(faces.includes(1))return lesson('critical','攻撃側のダイスに1が出るとクリティカル。1個につき攻撃値が50上がる。');
  if(hit.defense>0)return lesson('defense','相手が防御モードなら、攻撃値からDFを引く。今回の攻撃値'+hit.attack+' − DF'+hit.defense+' ＝ '+hit.damage+'ダメージだ。');
 }
 if(stage==='post'&&events.some(e=>e.kind==='pilot-remove'&&e.mainLost))return lesson('main-lost','メインを失った機体は、復帰してもSPモードを使えない。');
 if(stage==='ko'&&n>2)return lesson('ko','撃破で＋1点。倒されると−1点（最低0点）。');
 if(stage==='respawn')return lesson('respawn','撃破された機体が全回復して復帰する。');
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

// Only practice choices are restricted: first learn machine combat, then try a sub attack.
export function lessonAttackOptions(options,progress){if(!Array.isArray(options)||!options.includes('machine'))return options;if(!progress.machineDone)return ['machine'];if(!progress.pilotAttempted&&options.some(x=>x!=='machine'))return options.filter(x=>x!=='machine');return options;}
export function nextLessonProgress(progress,events){const p={...progress};if(events.some(e=>e.kind==='attack-result'))p.machineDone=true;if(events.some(e=>e.kind==='pilot-attack'))p.pilotAttempted=true;return p;}
