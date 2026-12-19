// Live practice: one topic per page, only explain the player's actual choices.
export const GUIDE_DICE_VIEW_MS=2000;
export function guideDiceLessonReady(window,now){return window.deadline-now<=(window.impactMs??1500)+(window.koMs??0)+(window.respawnMs??0)+900;}
export function guideImpactLessonReady(window,now){return window.deadline-now<=(window.koMs??0)+(window.respawnMs??0)+300;}
const lesson=(key,title,text)=>({key,title,text});
const name=(id,me)=>id===me?'あなた':String(id??'相手').toUpperCase();
const sum=faces=>faces.reduce((a,b)=>a+b,0);
export function practiceLessons(p,stage,me='me'){
 const w=p.window,players=p.players??{},mine=players[me],n=p.ring?.length??2;
 const label=id=>name(id,me);
 if(!w)return [lesson('finish','練習おつかれさま！','次は好きな機体とパイロットで対戦してみよう。分からないことはカードやルールを確認したり、リアラインで質問したりしてね。')];
 const own=field=>Array.isArray(w.options?.[field])&&w.options[field].length>0;
 const basics=lesson('basics','まずは勝利を目指そう！',n===2?'画面の「YOU」があなたの機体だよ。HPは機体の残りの耐久力。相手のHPを0にして、先に相手の機体を倒せば勝ちだよ。':'画面の「YOU」があなたの機体だよ。相手のHPを0にして倒すと勝ち点が1点増える。自分が倒されると1点減るよ。先に勝ち点が3点になった人が勝ち！');
 if(w.kind==='target'&&own('target'))return [basics,lesson('target','攻撃する相手を選ぼう！','あなたの順番（手番）が来たよ。まずは戦う相手を選ぼう。相手のカードをタップすると、選んだ相手の枠が赤くなるよ。')];
 if((w.kind==='stance-turn'||w.kind==='stance-target')&&own('stance')){
  const out=[basics];
  if(w.kind==='stance-target')out.push(lesson('stance-target','相手の態勢を見て選ぼう！','相手があなたを戦う相手に選んだよ。相手の順番でも、あなたが攻撃できるチャンスがある。相手が選んだモードを見て、自分のモードを選ぼう。'));
  out.push(lesson('stance-turn','攻撃モードとDFモード','「攻撃」は通常の攻撃値で戦うよ。「防御」を選ぶと機体カードが横向きになる。受ける攻撃を自分のDF（防御値）ぶん減らせる代わりに、自分の攻撃値が50減るよ。'));
  if(w.options.stance.includes('sp'))out.push(lesson('sp-mode','SPモードで攻撃値アップ！','「SP」を選ぶと機体カードが逆さになり、自分のSPの数値×50が攻撃値に加わるよ。'+(mine?'あなたのSPは'+mine.sp+'なので、攻撃値＋'+mine.sp*50+'！':'')+' 攻撃値の上限は650。この戦闘が終わると自分のパイロットカードが裏返り、'+(n===2?'以後':'復帰するまで')+'パイロット能力とSPモードは使えなくなるよ。'));
  return out;
 }
 if((w.kind==='form-turn'||w.kind==='form-target'||w.kind==='form')&&own('form'))return [lesson('form-turn','騎の変形を選ぼう！','騎は青いブルの能力が有効なときに変形できるよ。変形すると、振るダイス（サイコロ）の個数ごとの基本攻撃値が変わる。壱式・弐式・参式のボタンに書かれた攻撃値を見て、形態を選ぼう。')];
 if(w.kind==='duel'&&own('dice'))return [
  lesson('duel','ダイスでどちらが攻撃するか決めよう！','ダイスとはサイコロのこと。あなたと相手は、それぞれダイスを1〜3個の中から選ぶよ。相手が何個選んだかは分からない。2人が同時にダイスを振り、個数と出目を比べて、どちらが攻撃するかを決めるよ。'),
  lesson('dice-attack','ダイスの個数と攻撃値','攻撃することになった人が、いくつのダイスを振ったかで基本攻撃値が変わるよ。例えば、あなたがダイスを2個振って攻撃する側に決まったら、機体カードの「ダイス×2」が300なら基本攻撃値は300だよ。'),
  lesson('dice-match','何個振ると攻撃できる？','2人とも6が出なかった場合、1個と3個なら1個を振った人が攻撃するよ。2個と1個なら2個を振った人、3個と2個なら3個を振った人が攻撃する。相手が何個振るか予想してみよう！'),
  lesson('dice-faces','ダイスの出目も確認しよう！','片方だけ6が出た場合は、個数に関係なく6を出さなかった人が攻撃するよ。2人とも6が出た場合も、先ほどの個数の組み合わせで決める。同じ個数で6の有無も同じなら、出目の合計が小さい人が攻撃するよ。合計も同じなら振り直し。好きな個数のボタンをタップしよう！')
 ];
 if(w.kind==='relocate'&&own('move')){
  const ko=p.events?.find(e=>e.kind==='ko'),victim=label(ko?.victim);
  return [lesson('relocate','スキルハントとは？','倒した相手のパイロット能力を借りられるのがスキルハントだよ。「SKILL HUNT」を選ぶと、あなたが倒した'+victim+'が自動であなたの右隣に移動するよ。能力を借りない場合は「そのまま」を選ぼう。')];
 }
 if(w.kind==='skill-hunt-showcase'&&w.showcase){
  const {killer,victim}=w.showcase;
  return [lesson('hunt-confirmed','スキルハントの効果',label(killer)+'は自分のパイロット能力に加えて、'+label(victim)+'のパイロット能力も使えるようになったよ。右隣の横向きのパイロットカードが、借りている能力だよ。どちらかが撃破されるとハントは解除されるよ。')];
 }
 if(w.kind!=='result')return [];
 const events=p.events??[],roll=events.find(e=>e.kind==='normal-roll');if(!roll||![roll.turn,roll.target].includes(me))return [];
 if(stage==='normal'){
  const a=roll.turnFaces,b=roll.targetFaces,sixA=a.includes(6),sixB=b.includes(6),out=[];
  const winner=roll.winner??null,win=winner?label(winner):null,hit=events.find(e=>e.kind==='attack-result');
  if(sixA!==sixB)out.push(lesson('fumble','Fumble（ファンブル）！',label(sixA?roll.turn:roll.target)+'のダイスに6が出たので、6を出していない'+label(sixA?roll.target:roll.turn)+'が通常攻撃をする側に決まった。片方だけ6が出たら、個数に関係なく6を出していない側が攻撃するよ。'));
  else if(sixA&&sixB)out.push(lesson('both-fumble','2人ともFumble！','2人とも6を出したので、6だけでは攻撃する側が決まらない。6が出なかったときと同じように、まずダイスの個数を比べるよ。'));
  if(sixA===sixB){
   if(a.length!==b.length)out.push(lesson('count-result','ダイスの個数で攻撃する側が決まった！',label(roll.turn)+'は'+a.length+'個、'+label(roll.target)+'は'+b.length+'個。'+(win?win+'が攻撃する側に決まった。':'個数の組み合わせで攻撃する側が決まるよ。')));
   else if(sum(a)===sum(b))out.push(lesson('tie','あいこ！','2人ともダイス'+a.length+'個で、出目の合計も'+sum(a)+'。撃破された機体がなければ、同じ相手とダイスの個数を選び直して振り直すよ。'));
   else out.push(lesson('same-count','同じ個数のダイスで勝負！',label(roll.turn)+'の合計は'+sum(a)+'、'+label(roll.target)+'の合計は'+sum(b)+'。同じ個数のときは、出目の合計が小さい'+label(sum(a)<sum(b)?roll.turn:roll.target)+'が攻撃する側に決まるよ。'));
  }
  if(hit){const faces=hit.id===roll.turn?a:b,ones=faces.filter(x=>x===1).length;if(ones)out.push(lesson('critical','Critical（クリティカル）！',label(hit.id)+'は攻撃する側で、ダイスに1が'+ones+'個出ているね。攻撃する人のダイスは、1が1個につき攻撃値が50増えるよ。'));}
  return out;
 }
 if(stage==='impact'){
  const hit=events.find(e=>e.kind==='attack-result');if(!hit)return [];
  const defense=w.before?.players?.[hit.defender]?.stance;
  return [lesson('impact','ダメージの計算！',label(hit.id)+'の攻撃値 '+hit.attack+' から、'+label(hit.defender)+'の有効なDF '+hit.defense+' を引くと、ダメージは'+hit.damage+'だよ。'+(defense&&defense!=='defense'?label(hit.defender)+'は防御モードではないので、攻撃から差し引くDFは0だよ。':'')+(hit.damage>0?'受けたダメージぶん、機体のHPが減るよ。':'ダメージが0なので、攻撃を受けた機体のHPは減らないよ。'))];
 }
 if(stage==='ko'){
  const ko=events.find(e=>e.kind==='ko');if(!ko)return [];
  return [lesson('ko','HPが0になると撃破！',label(ko.killer)+'が'+label(ko.victim)+'を撃破した。'+(n===2?'2人戦では撃破した人が勝利！':'撃破した人は勝ち点＋1、撃破された人は勝ち点−1（最低0点）。勝ち点はカード右下に表示されるよ。'))];
 }
 if(stage==='respawn')return [lesson('respawn','機体が復帰する！','3人以上の対戦では、勝負が決まっていなければ撃破された機体はHPが全回復して復帰するよ。裏向きだったパイロットカードも元に戻る。')];
 return [];
}
// First page retained for callers that only need one lesson.
export function practiceLesson(p,stage,me){return practiceLessons(p,stage,me)[0]??null;}
