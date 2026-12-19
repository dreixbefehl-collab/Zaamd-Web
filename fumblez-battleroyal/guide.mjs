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
 const basics=lesson('basics','まずは勝利を目指そう！',n===2?'機体のHPが0になると撃破される。2人戦では相手の機体を先に撃破した人が勝ちだよ。':'機体を撃破すると勝ち点を1点獲得。撃破された人は1点失い、HPが回復して復帰するよ。先に3点獲得した人が勝ち！');
 if(w.kind==='target'&&own('target'))return [basics,lesson('target','攻撃する相手を選ぼう！','緑の枠があなたの機体。攻撃したい相手のカードをタップしよう。選んだ相手の枠が赤くなるよ。')];
 if((w.kind==='stance-turn'||w.kind==='stance-target')&&own('stance')){
  const out=[basics];
  if(w.kind==='stance-target')out.push(lesson('stance-target','相手の態勢を見て選ぼう！','今度はあなたが攻撃を受ける側。相手が選んだ態勢を見てから、あなたの機体の態勢を選ぼう。'));
  out.push(lesson('stance-turn','攻撃モードとDFモード','攻撃モードは通常の攻撃値で戦う。DFモードは機体カードを横向きにして、攻撃値を50下げる代わりに、相手の攻撃をDFの数値ぶん減らせるよ。'));
  if(w.options.stance.includes('sp'))out.push(lesson('sp-mode','SPモードで攻撃値アップ！','機体カードを逆さにすると、SP×50が攻撃値に加わる。'+(mine?'あなたのSPは'+mine.sp+'なので、攻撃値＋'+mine.sp*50+'！':'')+' 攻撃値の上限は650。この戦闘が終わると自分のパイロットカードが裏返り、'+(n===2?'以後':'復帰するまで')+'パイロット能力とSPモードは使えなくなるよ。'));
  return out;
 }
 if((w.kind==='form-turn'||w.kind==='form-target'||w.kind==='form')&&own('form'))return [lesson('form-turn','騎の変形を選ぼう！','騎は青いブルの能力が有効なときに変形できる。壱式はダイス3個、弐式は1個、参式は2個の基本攻撃値が一番高い。ボタンの攻撃値を見て形態を選ぼう。')];
 if(w.kind==='duel'&&own('dice'))return [
  lesson('duel','ダイスでどちらが攻撃するか決めよう！','戦う2人がダイスを振り、勝った人が相手に攻撃するよ。攻撃を仕掛けられた側も、ダイスで勝てば反撃できる。'),
  lesson('dice-attack','ダイスの個数と攻撃値','機体カードには、ダイス1個・2個・3個それぞれの基本攻撃値が書いてある。ダイスで勝つと、自分が振った個数に対応する攻撃値で攻撃するよ。'),
  lesson('dice-match','ダイスの個数で勝敗が変わる！','1個は3個に勝ち、3個は2個に勝ち、2個は1個に勝つ。相手が何個振るかを予想して選ぼう。ただし、6が出たときは別の判定になる。')
 ];
 if(w.kind==='relocate'&&own('move')){
  const ko=p.events?.find(e=>e.kind==='ko'),victim=label(ko?.victim);
  return [lesson('relocate','撃破した相手をスキルハント！','あなたが倒した'+victim+'を右隣に移すか選べるよ。「SKILL HUNT」をタップすると'+victim+'があなたの右隣に配置され、'+victim+'のパイロット能力も使える。「そのまま」なら位置は変わらないよ。')];
 }
 if(w.kind==='skill-hunt-showcase'&&w.showcase){
  const {killer,victim}=w.showcase;
  return [lesson('hunt-confirmed','スキルハントの効果','スキルハントされた'+label(victim)+'のパイロットカードが横向きになった。'+label(killer)+'は自分とそのパイロット、両方の能力を使えるよ。どちらかが撃破されるとハントは解除される。')];
 }
 if(w.kind!=='result')return [];
 const events=p.events??[],roll=events.find(e=>e.kind==='normal-roll');if(!roll||![roll.turn,roll.target].includes(me))return [];
 if(stage==='normal'){
  const a=roll.turnFaces,b=roll.targetFaces,sixA=a.includes(6),sixB=b.includes(6),one=a.includes(1)||b.includes(1),out=[];
  const winner=roll.winner??null,win=winner?label(winner):null;
  if(sixA!==sixB)out.push(lesson('fumble','Fumble（ファンブル）！',label(sixA?roll.turn:roll.target)+'のダイスに6が出たので、6を出していない'+label(sixA?roll.target:roll.turn)+'がダイス勝利。片方だけ6が出ると、個数に関係なくその人が負けるよ。'));
  else if(sixA&&sixB)out.push(lesson('both-fumble','2人ともFumble！','2人とも6を出したときは、ダイスの個数と出目の合計で勝敗を決めるよ。'));
  if(sixA===sixB){
   if(a.length!==b.length)out.push(lesson('count-result','ダイスの個数で勝敗が決まった！',label(roll.turn)+'は'+a.length+'個、'+label(roll.target)+'は'+b.length+'個。'+(win?win+'が個数の相性でダイス勝利。':'個数の相性で勝つ側が決まるよ。')));
   else if(sum(a)===sum(b))out.push(lesson('tie','あいこ！','2人ともダイス'+a.length+'個で、出目の合計も'+sum(a)+'。撃破された機体がなければ、同じ相手とダイスの個数を選び直して振り直すよ。'));
   else out.push(lesson('same-count','同じ個数のダイスで勝負！',label(roll.turn)+'の合計は'+sum(a)+'、'+label(roll.target)+'の合計は'+sum(b)+'。同じ個数のときは、出目の合計が小さい'+label(sum(a)<sum(b)?roll.turn:roll.target)+'が勝つよ。'));
  }
  if(one)out.push(lesson('critical','Critical（クリティカル）！','ダイスの出目が1なら、勝って攻撃するときに1の数×50が攻撃値に加わるよ。'));
  return out;
 }
 if(stage==='impact'){
  const hit=events.find(e=>e.kind==='attack-result');if(!hit)return [];
  const defense=w.before?.players?.[hit.defender]?.stance;
  return [lesson('impact','ダメージの計算！',label(hit.id)+'の攻撃値 '+hit.attack+' − '+label(hit.defender)+'のDF '+hit.defense+' ＝ ダメージ '+hit.damage+'。'+(defense&&defense!=='defense'?'相手はDFモードではないのでDFは0。':'')+(hit.damage>0?'受けたダメージぶん、機体のHPが減るよ。':'ダメージが0なので、攻撃を受けた機体のHPは減らないよ。'))];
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
