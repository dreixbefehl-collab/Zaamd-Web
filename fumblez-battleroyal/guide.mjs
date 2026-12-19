// Local guide only: keep settled dice on screen before opening the explanation.
export const GUIDE_DICE_VIEW_MS=2000;
export function guideDiceLessonReady(window,now){return window.deadline-now<=(window.impactMs??1500)+(window.koMs??0)+(window.respawnMs??0)+900;}
// Explanations are shown during real practice, not as quizzes.
export function practiceLesson(p,stage){
 const w=p.window;if(!w)return {key:'finish',title:'おつかれさま！',text:'ここからは好きな機体とパイロットで対戦してみよう。分からないことはカード説明を確認しよう。'};
 const lessons={
 target:['攻撃相手を選ぼう！','緑に光っている機体がターンプレイヤー。攻撃する相手をタップしよう。'],
 'stance-turn':['カードの向きで態勢を選ぼう','縦は攻撃、横は防御。横向きにすると攻撃値が50下がる代わりにDFでダメージを減らせる。逆さのSPは一度だけ使える。'],
 'stance-target':['攻撃を受ける側も態勢を選ぶ','相手の態勢を見てから自分の態勢を選ぼう。'],
 'form-turn':['騎の形態を選ぼう','青ブルの能力があれば騎は壱式・弐式・参式に変形できる。形態によってダイス個数ごとの攻撃値が変わるよ。'],
 'form-target':['相手の形態を確認しよう','相手が形態を決めた後、自分の形態を選ぼう。'],
 duel:['ダイスを振ろう！','ダイスの個数で攻撃値が変わる。1個は3個に、2個は1個に、3個は2個に勝つ。6が出ると不利になるよ。'],
 relocate:['スキルハント！','倒した相手を右隣へ移すと、そのパイロットの能力も借りられる。移動しないこともできるよ。']
 };
 if(w.kind==='result'){
  const roll=p.events.find(e=>e.kind==='normal-roll');if(!roll)return null;
  if(stage==='normal'){
   const six=[...roll.turnFaces,...roll.targetFaces].includes(6);
   const one=[...roll.turnFaces,...roll.targetFaces].includes(1);
   if(six)return {key:'fumble',title:'Fumble（失敗）！',text:'片方だけ6を出したら、その人の負け。両方に6が出たときも通常の個数と合計で勝敗を決めるよ。'};
   if(one)return {key:'critical',title:'Critical（クリティカル）！',text:'1が出るたび、攻撃値が50増えるよ。'};
   return {key:'normal',title:'攻撃する側が決まった！',text:'同じ個数なら、出目の合計が小さい方が勝ち。合計も同じなら振り直すよ。'};
  }
  if(stage==='impact'){
   const hit=p.events.find(e=>e.kind==='attack-result');
   if(hit)return {key:'impact',title:'攻撃が当たる！',text:'攻撃値 '+hit.attack+' − 相手のDF '+hit.defense+' ＝ ダメージ '+hit.damage+'。HPが0になると撃破されるよ。'};
  }
  return null;
 }
 const l=lessons[w.kind];return l?{key:w.kind,title:l[0],text:l[1]}:null;
}
