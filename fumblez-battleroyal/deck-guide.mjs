// One short explanation at a time, only when the player needs it.
export const GUIDE_DICE_VIEW_MS=2000;
const lesson=(key,text)=>({key,text});
export function practiceLesson(p,stage,me='me',introAttackDone=false){
 const w=p.window,n=p.ring?.length??2,mine=p.players?.[me];
 if(!w)return null;
 const own=field=>Array.isArray(w.options?.[field])&&w.options[field].length>0;
 const name=id=>id===me?'君':String(id??'相手').toUpperCase();
 switch(w.kind){
 case 'opening':return lesson('opening','「YOU」が君の機体だ。隣のカードはメインパイロットだ。'+(p.turn===me?'君の手番から始めよう。':name(p.turn)+'の手番から始まる。'));
 case 'draw-turn':case 'draw-target':return w.showcase?.id===me?lesson('draw','君は12枚の山札を持つ。手番の始めと、攻撃相手に選ばれた時に1枚引く。引いたカードはサブパイロットになる。'):null;
 case 'attack-target':return own('attack')?(introAttackDone&&w.options.attack.some(x=>x!=='machine')&&!w.options.attack.includes('machine')?lesson('pilot-target','今度は相手のサブパイロットを攻撃しよう。カードを1枚選ぼう。'):!introAttackDone?lesson('machine-target','まずは機体同士の戦闘だ。相手の機体を選ぼう。'):null):null;
 case 'standby-turn':case 'standby-target':return own('subs')?lesson('standby','発動させるサブを2枚、順に選ぼう。選んだ順に能力が発動する。メインも能力を発動する。'):null;
 case 'target':return own('target')?lesson('target','戦う相手のカードをタップしよう。'):null;
 case 'stance-turn':case 'stance-target':
  if(!own('stance'))return null;
  return lesson('stance',(w.kind==='stance-target'?'相手に選ばれた。態勢を選ぼう。\n':'態勢を選ぼう。\n')+'攻撃：通常／防御：DFで軽減・攻撃−50'+(w.options.stance.includes('sp')?'\nSP：攻撃＋'+(mine?mine.sp*50:'SP×50')+'・戦闘後メインは裏向き':''));
 case 'form':case 'form-turn':case 'form-target':return own('form')?lesson('form','攻撃値を見て、騎の形態を選ぼう。'):null;
 case 'duel':return own('dice')?lesson('duel','君と相手はダイスを1〜3個選び、同時に振る。個数と出目で攻撃側が決まる。'):null;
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
  if(faces.includes(1))return lesson('critical','Critical：攻撃側の1につき攻撃値＋50。');
  if(hit.defense>0)return lesson('defense','攻撃値'+hit.attack+'からDF'+hit.defense+'を引くと、ダメージは'+hit.damage+'だ。');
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
