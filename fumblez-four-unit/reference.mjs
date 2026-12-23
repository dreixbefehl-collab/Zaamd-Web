// Adapted from the legacy four-unit RULE and battle-guide structure.
// Text follows the isolated candidate engine, not historical expansion rules.
import {machineCatalog,pilotCatalog,knightForms} from './card-catalog.mjs';
import {normalWinner} from '../fumblez-battleroyal/dice.mjs';
import {PIPS} from '../fumblez/playback.mjs';
export const sections=[
 ['編成と勝利条件','機体4機とパイロット4枚を組み合わせ、上下4段に配置します。戦闘は全自動。相手の4機をすべて撃破すれば勝利です。'],
 ['パイロット能力の共有','自分のパイロットと、上下に隣接する生存機体のパイロット能力を使えます。中央は最大3人分、端は最大2人分。撃破された機体の能力は共有できなくなります。'],
 ['行動順と攻撃対象','SPが高い機体から行動します。同じSPなら上段、同じ段なら白が先です。正面の敵を優先し、正面が空いていれば最も近い生存機体を狙います。距離が同じなら上段を優先します。'],
 ['ダイスの配分','1個・2個・3個振りの回数を合計9回に設定します。9回分をランダムな順序で使い、使い切ると再びシャッフルします。通常の攻撃値は振った個数で決まります。'],
 ['どちらが攻撃するか','両機が同時に通常ダイスを振ります。片方だけ6を出した場合、その機体は負けます。両方とも6を出した場合、または両方とも6を出していない場合は個数で判定します。1個は3個に、2個は1個に、3個は2個に勝ちます。同じ個数なら合計が小さい方が勝ち、合計も同じなら同じ個数で振り直します。'],
 ['CriticalとFumble','1の目1つにつき攻撃値＋50。通常ダイスで6を2つ出すと自分に50、3つ出すと100のFumbleダメージを受けます。オースはFumbleダメージを無効にします。出目変換を先に処理してから判定します。'],
 ['SPと追加ダイス','通常ダイスに勝った機体のSPが相手より低い場合、SP差と同じ数の追加ダイスを振ります。相手がファンブルして負けた場合も追加ダイスを振ります。一度に最大3個です。例えばSP3対SP8なら3個、次に2個。追加でも1とパイロット能力が有効です。変換後に6が残ると双方の通常攻撃はありません。追加ダイスではFumbleダメージを受けません。'],
 ['DFとダメージ','攻撃値から相手のDFを引いた数だけ相手にダメージ。攻撃値がDFを下回ると差の分だけ攻撃した機体がダメージを受けます。同値なら双方ダメージなし。DFは常時有効で、ギルの能力も加算します。'],
 ['騎の変形','青ブル本人または隣接する生存機体に青ブルがいる騎は、事前の合計9回の変形配分に従って変形します。壱式・弐式・参式ごとにダイス配分を設定できます。青ブルの機体が撃破されて変形能力を失うと、直ちに壱式に戻ります。その後は編成で設定した壱式のダイス配分だけを使います。変形不能時の別設定はありません。'],
 ['編成上限','騎・帝・王・衛・士は各3機まで、その他の機体は各1機まで。パイロットは同名・色違いを合わせて各1枚まで（試遊時の暫定上限）。'],
 ['共通SHOP','チップで購入したパイロットカードはファンブルズとBattleRoyalで共通です。購入は一度だけ。編成とデッキはそれぞれ保存されます。CPU戦・連勝モード・対人戦では購入済みカードを編成できます。通常カードは最初から使用できます。'],
 ['連勝モード','同じ編成で連戦します。1〜7面は固定編成、8面はボス候補5機から4機を選びランダム配置、9〜20面はランダム編成です。21面以降は1面相当からこの20面周期を繰り返します。各面のクリア報酬は5 CHIP、7面相当は10 CHIP、8面相当は15 CHIPです（試遊中は実残高に反映しません）。7・8面相当では最初の1曲だけSTREET FLOWERが流れ、その後は通常のシャッフル再生に戻ります。負け、引き分け、または終了で連勝を終えます。試遊版では最高連勝数と編成を端末に保存します。']
];
export const pilotText={
 arkin:'自分の元の出目に同じ目が2つ以上あると、自分の6をすべて1に変える。',
 ray:'相手の変換後の出目に同じ目が2つ以上あると、相手に50ダメージ。',
 jake:'自分の1の数×50 HP回復。',arts:'自分の1の数×50を通常のCriticalに追加。',
 bull:'攻撃値＋50。',fan:'相手の元の出目に同じ目が2つ以上あると、相手の1をすべて6に変える。',
 gil:'DF＋50。',oath:'自分の6の数×50 HP回復。Fumbleダメージを無効化。',
 emperor:'相手にダメージを与えるたびにHP50回復。',
 shield:'自分が6を出すと相手に50ダメージ。',sword:'双方が同じ個数の通常ダイスを振ると相手に50ダメージ。',
 cannon:'相手が6を出すと相手に50ダメージ。',
 'kul-master':'攻撃値＋50。自分が1を出すと相手に50ダメージ。相手にダメージを与えるたびHP50回復。自分の6の数×50ダメージを受ける。',
 'emperor-master':'相手にダメージを与えるたびHP50回復。帝の基礎攻撃値250を350にする。',
 'arkin-master':'自分の元の出目に同じ目が2つ以上あると、自分の6をすべて1に変える。王の基礎攻撃値350を450にする。',
 'bull-master':'攻撃値＋50。騎は変形配分に従って変形できる。',
 inma:'このカードの能力を使う機体が6を出すたびに蓄積（上限6）。攻撃値＋50×蓄積数。攻撃成功で使った蓄積を消費。カードの機体が撃破されると消失。'
};
// The original six visual lessons precede the actual battle; rules follow current Fumblez.
export const guideIntroPages=[
 ['パイロットと機体を組み合わせよう！','機体1枚とパイロット1枚で1組だ。','pair'],
 ['パイロットの能力','例えばブルは機体の攻撃値を50増やす。上下に隣接する味方の能力も使えるぞ。','pilot'],
 ['攻撃する側を決めるダイスロール！','お互いに同時に1〜3個振る。多く振るほど攻撃値は高くなるぞ。','dice'],
 ['6には気をつけよう！','片方だけ6を出せば、その機体は負けだ。','fumble'],
 ['ダイスで勝負だ！','片方だけ6を出した場合を除き、振った個数で勝敗を決める。同じ個数なら出目の合計が小さい方が勝ちだ。','judge'],
 ['4機部隊で戦おう！','相手の4機を撃破すれば勝利だ。まずは用意した部隊で戦いを見てみよう。','four']
];
export const guideIntro=guideIntroPages[0];
// Basic opponents only: no paid or alternate-color pilots in beginner practice.
export const guideOpponent=Object.freeze([{machine:'king',pilot:'arkin'},{machine:'soldier',pilot:'ray'},{machine:'soldier',pilot:'jake'},{machine:'soldier',pilot:'arts'}].map(Object.freeze));
// Draft guide copy: explain the actual scene, once, at its completed boundary.
export function guideLesson(frame,seen,state){
 const e=frame.event;
 if(frame.kind==='finish'){
  if(frame.winner==='white')return ['finish',"君の見立ては正しかったようだな！","君の選んだ編成は見事勝利した。\nだがこの世界のどこかにまだ見ぬ強敵が待ち構えている。\nこれからも頑張ってくれたまえ。\nさらばだ！"];
  if(frame.winner==='black')return ['finish',"惜しかったな。","だがこれからはその気に入った機体やパイロットでどうやったら勝てるのか、君自身の手で見つけていくんだ。\nこれからが君の戦いの始まりなんだ。\n幸運を祈る！"];
  return ['finish','編成を強くしよう！','君の部隊をもっと強くしていこう。分からないことはRULEやREAR LINEで確認しよう！'];
 }
 if(e?.type==='duel'&&!seen.has('duel'))return ['duel','交戦','光っている2機が、同時にダイスを振る。勝った機体が攻撃するぞ。'];
 if(e?.type==='judge'&&e.winner!=null&&!seen.has('judge')&&state?.dice){
  const id=e.units[e.winner],other=e.units[1-e.winner],a=state.dice.faces[state.dice.units.indexOf(id)],b=state.dice.faces[state.dice.units.indexOf(other)];
  if(!a?.length||!b?.length)return null;
  const side=id.startsWith('white:')?'右':'左',loser=side==='右'?'左':'右',sum=r=>r.reduce((x,y)=>x+y,0);
  const why=a.includes(6)!==b.includes(6)?loser+'だけ6が出たので、'+side+'が勝ちだ。':a.length!==b.length?side+'の'+a.length+'個は、'+loser+'の'+b.length+'個に勝つぞ。':side+'の合計'+sum(a)+'は、'+loser+'の'+sum(b)+'より小さい。';
  return ['judge','ダイス判定',why];
 }
 if(frame.kind==='hit-intro'&&!seen.has('extra')){
  const i=frame.faces.findIndex(r=>r?.length),id=frame.units[i],other=frame.units[1-i],a=state?.units[id]?.sp,b=state?.units[other]?.sp;
  if(i<0||!Number.isFinite(a)||!Number.isFinite(b))return null;
  return ['extra','命中判定ダイス！！','SP '+b+' − '+a+' ＝ '+(b-a)+'。その差だけ振る。6が残ると攻撃できないぞ。'];
 }
 if(frame.kind==='attack-review'&&!seen.has('attack')&&e){
  const side=e.attack>=e.df?e.to:e.from,who=side.startsWith('white:')?'右':'左';
  return ['attack','攻撃とDF','攻撃値 '+e.attack+' − 防御力（DF） '+e.df+' ＝ '+(e.attack-e.df)+'。'+(e.attack===e.df?'双方ともダメージなし。':who+'のHPが'+e.amount+'減ったぞ。')];
 }
 return null;
}
export function mountReference(host,art){
 const n=(tag,t)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;return e;};
 const section=(title,body)=>{const s=n('section');s.append(n('h2',title),n('p',body));return s;};
 const drawText=(host,value)=>{for(const token of String(value).split(/([⚀⚁⚂⚃⚄⚅])/u)){if(!token)continue;const face='⚀⚁⚂⚃⚄⚅'.indexOf(token)+1;if(!face){host.append(document.createTextNode(token));continue;}const die=n('span');die.className='rule-dice-face';die.dataset.face=String(face);die.setAttribute('aria-label',String(face));for(const [x,y] of PIPS[face]){const pip=n('i');pip.style.left=x+'%';pip.style.top=y+'%';die.append(pip);}host.append(die);}};
 const figure=(s,items,result)=>{const row=n('div');row.className='rule-figure';for(const item of items){if(Array.isArray(item))row.append(art(...item));else{const label=n('span');drawText(label,item);row.append(label);}}const caption=n('strong',result);caption.className='rule-result';row.append(caption);s.append(row);};
 const rules=n('div');for(const [title,body] of sections){const s=section(title,body);
 if(title==='編成と勝利条件'){figure(s,[['machine','knight'],['pilot','bull'],'×4組'],'機体＋パイロットを4組編成');}
 if(title==='パイロット能力の共有'){figure(s,[['pilot','bull'],'＋',['pilot','gil'],'＋',['pilot','oath']],'中央の機体は上下の味方を含む3人分の能力を使える');}
 if(title==='行動順と攻撃対象'){figure(s,[['machine','knight'],'SP3 →',['machine','scholar'],'SP1'],'SPが高い騎が先に行動');figure(s,['敵1　←　味方1','敵2　←　味方2','敵3　←　味方3','敵4　←　味方4'],'正面の敵を優先');}
 if(title==='ダイスの配分'){figure(s,['⚀ ×3回','⚁⚂ ×3回','⚃⚄⚅ ×3回'],'合計9回（配分例）');}
 if(title==='CriticalとFumble'){figure(s,['⚀ ⚀','→','攻撃値＋100'],'Critical');figure(s,['⚅ ⚅','→','自分のHP −50'],'Fumbleダメージ');figure(s,['⚅ ⚅ ⚅','→','自分のHP −100'],'Fumbleダメージ');}
 if(title==='SPと追加ダイス'){figure(s,['勝った機体 SP3','相手 SP8','差5 → ⚁⚂⚃ ＋ ⚃⚄'],'3個、次に2個を振る');figure(s,['⚁ ⚅ ⚃','→','双方攻撃なし'],'変換後も6が残った場合');}
 if(title==='DFとダメージ'){figure(s,['攻撃値300','−','相手DF100','＝200'],'相手のHP −200');figure(s,['攻撃値150','−','相手DF200'],'攻撃した機体のHP −50');}
 if(title==='騎の変形'){figure(s,[['machine','knight',1],['machine','knight',2],['machine','knight',3]],'壱式・弐式・参式');}
 if(title==='編成上限'){figure(s,[['machine','knight'],['machine','knight'],['machine','knight']],'騎などは3機まで');}
 if(title==='共通SHOP'){figure(s,[['pilot','bull-master'],'→ Formation / BattleRoyal'],'購入したパイロットは両モードで使用可能');}
 if(title==='連勝モード'){figure(s,['1〜7面 →','8面 →','9〜20面 →','1面相当'],'20面周期');}

 if(title==='どちらが攻撃するか'){for(const [a,b] of [[[2],[2,3,4]],[[2,3],[4]],[[2,3,4],[2,3]],[[2,2],[3,4]]]){const row=n('p');drawText(row,a.map(x=>'⚀⚁⚂⚃⚄⚅'[x-1]).join(' ')+'  対  '+b.map(x=>'⚀⚁⚂⚃⚄⚅'[x-1]).join(' ')+'  ／ '+(normalWinner(a,b)==='a'?'左が勝利':'右が勝利'));row.className='rule-dice';s.append(row);}}
 rules.append(s);}
 const catalog=n('div');catalog.append(n('h2','機体カード'));for(const [id,c] of Object.entries(machineCatalog)){for(const [i,f] of (id==='knight'?knightForms:[c]).entries()){const s=n('section');s.append(art('machine',id,i+1),n('h3',id==='knight'?c.name+'・'+f.name:c.name),n('p','HP '+c.hp+' ／ SP '+c.sp+' ／ DF '+c.df),n('p','攻撃値（1・2・3個） '+f.attack.join(' ／ ')));catalog.append(s);}}
 catalog.append(n('h2','パイロットカード'));for(const [id,c] of Object.entries(pilotCatalog)){const s=n('section');s.append(art('pilot',id),n('h3',c.name+(c.grade==='normal'?'':' ／ '+c.grade)),n('p',pilotText[id]));catalog.append(s);}
 return mode=>host.replaceChildren(mode==='cards'?catalog:rules);
}
