// Short live hints: no modal, no next button, no interruption of play.
export const GUIDE_DICE_VIEW_MS=1200;
export function practiceHint(p,stage,me='me'){
 const w=p.window,n=p.ring?.length??2,mine=p.players?.[me];
 if(!w)return '練習終了。次の対戦に挑戦しよう。';
 const own=field=>Array.isArray(w.options?.[field])&&w.options[field].length>0;
 const name=id=>id===me?'君':String(id??'相手').toUpperCase();
 switch(w.kind){
 case 'opening':return n===2?'君の機体はYOU。相手のHPを0にしよう。':'君の機体はYOU。先に3点を獲得しよう。';
 case 'target':return own('target')?'戦う相手のカードをタップしよう。':'';
 case 'stance-turn':case 'stance-target':
  if(!own('stance'))return '';
  return '攻撃：通常　防御：DFで軽減・攻撃−50'+(w.options.stance.includes('sp')?'\nSP：攻撃＋'+(mine?mine.sp*50:'SP×50')+'・戦闘後パイロット無効':'')+'。';
 case 'form':case 'form-turn':case 'form-target':return own('form')?'攻撃値を見て、騎の形態を選ぼう。':'';
 case 'duel':return own('dice')?'君と相手が同時にダイスを振る。個数と出目で攻撃側が決まる。':'';
 case 'relocate':return own('move')?'倒した相手の能力を借りるならSKILL HUNT。':'';
 case 'skill-hunt-showcase':return w.showcase?.killer===me?'右隣のパイロット能力も使える。':'';
 case 'stance-showcase':return w.showcase?.id===me&&w.showcase.stance==='sp'?'SPを使うと、戦闘後はパイロットが裏返る。':'';
 case 'result':break;
 default:return '';
 }
 const events=p.events??[],roll=events.find(e=>e.kind==='normal-roll');if(!roll||![roll.turn,roll.target].includes(me))return '';
 if(stage==='normal'){
  const a=roll.turnFaces,b=roll.targetFaces,sixA=a.includes(6),sixB=b.includes(6),win=roll.winner;
  if(sixA!==sixB)return '片方だけ6が出るとFumble。6を出さなかった側が攻撃する。';
  if(a.length!==b.length)return (sixA?'両者6：':'')+name(win)+'が攻撃する。1個＞3個、2個＞1個、3個＞2個。';
  if(!win)return '出目の合計も同じだ。撃破がなければ振り直す。';
  return '同じ個数なら、出目の合計が小さい側が攻撃する。';
 }
 if(stage==='impact'){
  const hit=events.find(e=>e.kind==='attack-result');if(!hit)return '';
  const faces=hit.id===roll.turn?roll.turnFaces:roll.targetFaces;
  if(faces.includes(1))return 'Critical：攻撃側の1につき攻撃値＋50。';
  return name(hit.defender)+'のHPが'+hit.damage+'減る。';
 }
 if(stage==='ko')return n===2?'撃破で勝負が決まる。':'撃破で＋1点。倒されると−1点（最低0点）。';
 if(stage==='respawn')return '撃破された機体が全回復して復帰する。';
 return '';
}
