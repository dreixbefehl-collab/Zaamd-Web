import {normalWinner,normalCritical,fumbleDoubleDamage,effectiveSpeeds,extraCount,candidateImpact} from './dice.mjs';
// Short, deterministic teaching exercises. No account state or rewards.
export const lessons=[
 {title:'まずは機体を選ぼう',text:'機体1枚とパイロット1枚で戦うよ。HPは耐久力、SPは速さ、DFは防御力。ダイスの個数で攻撃値が変わる。',kind:'machine'},
 {title:'ダイスで攻撃を決めよう',text:'1個は2個に負け、2個は3個に負け、3個は1個に負ける。相手が1個なら、何個振れば勝てる？',kind:'count',options:[1,2,3],answer:2},
 {title:'6が出るとFumble！',text:'通常ロールで片方だけ6を出すと、その人は負け。ダイスの個数に関係ないよ。',kind:'fumble',options:['自分','相手'],answer:'相手'},
 {title:'1が出るとCritical！',text:'通常ロールで1が出るたびに攻撃値＋50。66なら自傷50、666なら自傷100（オースの能力で無効）。',kind:'critical',options:[0,50,100],answer:100},
 {title:'速さと防御力も大事',text:'DF差50ごとにDFが低い側の実効SP＋1。DFが高いと、相対的に動きが遅くなるよ。ダイス勝者の実効SPが低いと、差の数だけ追加ダイスを振る。追加の6は1個につき攻撃値−50。',kind:'extra',options:[50,100,150],answer:100},
 {title:'3秒以内にタップ！',text:'自分のダイスを選ぼう。手番なら攻撃相手も選べる。無操作でも自動で進む。自動ダイスは9回分の配分を設定するよ。',kind:'manual',options:[1,2,3]},
 {title:'3人以上ならバトルロイヤル！',text:'緑が手番、赤が対戦相手。左隣が自動攻撃対象。自分と右隣のパイロット能力が使える（青ブルの変形は本人のみ）。',kind:'ring'},
 {title:'倒して3点を目指そう',text:'3人以上では撃破した人＋1点、倒された人−1点（最低0）。倒されてもHP全回復。撃破した相手を右隣へ移すこともできるよ。1VS1は1点で勝利、復活なし。',kind:'score',options:[0,1,2],answer:1},
 {title:'いよいよ実戦！',text:'CPU連勝は2人→3人→4人→5人→6人→2人。好きな機体とパイロットで挑戦しよう！ 分からないことはガイドやカード説明を見直してね。',kind:'end'}
];
export function exerciseResult(kind,choice){
 if(kind==='count'){const win=normalWinner(Array(choice).fill(2),[2]);return {ok:win==='a',text:win==='a'?'正解！ 2個は1個に勝つ。':win===null?'同じ個数・同じ合計ならあいこ。もう一度！':'3個は1個に負けるよ。もう一度！'};}
 if(kind==='fumble'){const win=normalWinner([2,6],[2]);return {ok:choice===(win==='b'?'相手':'自分'),text:choice==='相手'?'正解！ 自分に6があるので相手の勝ち。':'自分が6を出したので負けだよ。'};}
 if(kind==='critical'){const bonus=normalCritical([1,1,3]);return {ok:choice===bonus,text:choice===bonus?'正解！ 1が2個だから＋100。':'1が2個あるよ。'};}
 if(kind==='extra'){const sp=effectiveSpeeds({sp:3,df:100},{sp:6,df:100}),n=extraCount(sp.a,sp.b),hit=candidateImpact(300,100,[6,2,6],n);return {ok:choice===hit.damage,text:choice===hit.damage?'正解！ 300−100（6が2個）−100（DF）＝100。':'攻撃300から6の減少とDFを引いてみよう。'};}
 if(kind==='manual')return {ok:[1,2,3].includes(choice),text:choice+'個を選択！ 実戦ではここからダイスが確定するよ。'};
 if(kind==='score')return {ok:choice===1,text:choice===1?'正解！ 2点から1点になる。':'倒されると1点減るよ。'};
 return {ok:true,text:''};
}
export function mountGuide({container,openButton,onClose=()=>{}}){
 let index=0,passed=false;
 const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
 const die=n=>['⚀','⚁','⚂','⚃','⚄','⚅'][n-1];
 function draw(){
  const l=lessons[index];passed=!l.options;container.replaceChildren();
  container.append(el('small',(index+1)+' / '+lessons.length),el('h2',l.title),el('p',l.text));
  const v=el('div',undefined,'guide-example');
  if(l.kind==='machine'){v.append(el('strong','騎　HP500 / SP3 / DF150'),el('div','⚀ 250　 ⚀⚁ 300　 ⚀⚁⚂ 350'));}
  if(l.kind==='count'){v.append(el('div','相手：⚁'),el('div','1個 ＜ 2個 ＜ 3個 ＜ 1個'));}
  if(l.kind==='fumble'){v.append(el('div','自分：⚁ ⚅','guide-green'),el('div','相手：⚁','guide-red'),el('strong','どちらが勝つ？'));}
  if(l.kind==='critical'){v.append(el('div',[1,1,3].map(die).join(' ')),el('strong','攻撃値は何ポイント増える？'));}
  if(l.kind==='extra'){v.append(el('div','攻撃300 / 相手DF100'),el('div','追加：⚅ ⚁ ⚅'),el('strong','相手に与えるダメージは？'));}
  if(l.kind==='manual')v.append(el('div','1個・2個・3個からタップ'));
  if(l.kind==='ring'){const ring=el('div',undefined,'guide-ring');for(const [name,cls] of [['自分','guide-green'],['左隣','guide-red'],['CPU',''],['右隣','']])ring.append(el('div',name,cls));v.append(ring);}
  if(l.kind==='score')v.append(el('strong','勝ち点2の相手を撃破！'),el('div','相手の勝ち点はいくつ？'));
  if(v.childNodes.length)container.append(v);
  const feedback=el('p','','guide-feedback');feedback.setAttribute('role','status');
  const controls=el('div',undefined,'guide-controls'),next=el('button',index===lessons.length-1?'編成へ':'次へ');next.disabled=!passed;
  if(l.options){const choices=el('div',undefined,'guide-options');for(const val of l.options){const b=el('button',l.kind==='manual'?Array(val).fill('⚂').join(' '):String(val));b.onclick=()=>{const r=exerciseResult(l.kind,val);feedback.textContent=r.text;passed=r.ok;next.disabled=!passed;};choices.append(b);}container.append(choices);}
  container.append(feedback);
  const back=el('button','戻る');back.disabled=index===0;back.onclick=()=>{index--;draw();};controls.append(back,next);
  next.onclick=()=>{if(!passed)return;if(index===lessons.length-1){container.hidden=true;onClose();}else{index++;draw();}};
  const close=el('button','ガイドを閉じる');close.onclick=()=>{container.hidden=true;onClose();};controls.append(close);container.append(controls);
 }
 openButton.onclick=()=>{index=0;container.hidden=false;draw();container.scrollIntoView({block:'start'});};
}
