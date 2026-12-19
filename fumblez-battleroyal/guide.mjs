import {normalWinner,normalCritical} from './dice.mjs';
// Short, deterministic teaching exercises. No account state or rewards.
export const lessons=[
 {title:'まずは機体を選ぼう',text:'機体とパイロットを1枚ずつ選んで戦おう！ HP＝耐久力、SP＝速さ、DF＝防御力。',kind:'machine'},
 {title:'ダイスで攻撃を決めよう',text:'お互いにダイスを1〜3個振って、どちらが攻撃するか決めるよ。',kind:'count',options:[1,2,3],answer:2},
 {title:'6が出るとFumble！',text:'片方だけ6を出すと、その人は負け。双方に6があるとき、同じ個数なら合計が小さい方の勝ち。合計も同じなら振り直すよ。',kind:'fumble',options:['自分','相手'],answer:'相手'},
 {title:'1が出るとCritical！',text:'通常ロールで1が出るたびに攻撃値＋50。66なら自傷50、666なら自傷100（オースの能力で無効）。',kind:'critical',options:[0,50,100],answer:100},
 {title:'カードの向きで態勢を選ぼう',text:'縦は攻撃、横は防御（攻撃−50・DF有効）、逆さはSP（SP×50攻撃増加、上限650）。SPは復活まで一度。この戦闘中はパイロット能力を使える。戦闘終了時に自分のパイロットを裏返し、以降は本人も隣もその能力を使えない。相手の防御態勢のDFは攻撃値から引く。',kind:'extra',options:[50,100,150],answer:100},
 {title:'3秒以内にタップ！',text:'手番側が攻撃相手を選び、次に態勢を選ぶ。相手も態勢を選ぶ。騎＋青ブルはその後、手番側から順に形態を選ぶ。最後に双方がダイスを選ぶよ。それぞれ3秒。対象や態勢の確定演出を見てから次の選択を始めるよ。2人戦は相手選択なし。',kind:'manual',options:[1,2,3]},
 {title:'3人以上ならバトルロイヤル！',text:'全員が同じ並びで盤面を見るよ。緑が手番、赤が対戦相手。左隣が自動攻撃対象。最初は自分のパイロット能力だけ使える。右隣のパイロットが横向きなら、その能力も使える。騎は青ブルをHUNTしている間も変形できる。青ブルの能力が使えなくなると壱式に戻る。',kind:'ring'},
 {title:'倒して3点を目指そう',text:'3人以上では撃破した人＋1点、倒された人−1点（最低0）。倒されてもHP全回復。ՏKIᒪᒪ HUNTを選ぶと、撃破した相手を右隣へ移し、相手のパイロットを横向きにする。その能力も使えるよ。反撃で相手を倒した人もHUNTできる。HUNTした人かされた人が倒されると、横向きのパイロットは縦に戻る。1VS1は1点で勝利、復活なし。',kind:'score',options:[0,1,2],answer:1},
 {title:'いよいよ実戦！',text:'CPU連勝は2人→3人→4人→5人→6人→2人。好きな機体とパイロットで挑戦しよう！ 分からないことはガイドやカード説明を見直してね。',kind:'end'}
];
export function exerciseResult(kind,choice){
 if(kind==='count'){const win=normalWinner(Array(choice).fill(2),[2]);return {ok:win==='a',text:win==='a'?'正解！ 2個は1個に勝つ。':win===null?'同じ個数・同じ合計ならあいこ。もう一度！':'3個は1個に負けるよ。もう一度！'};}
 if(kind==='fumble'){const win=normalWinner([2,6],[2]);return {ok:choice===(win==='b'?'相手':'自分'),text:choice==='相手'?'正解！ 自分に6があるので相手の勝ち。':'自分が6を出したので負けだよ。'};}
 if(kind==='critical'){const bonus=normalCritical([1,1,3]);return {ok:choice===bonus,text:choice===bonus?'正解！ 1が2個だから＋100。':'1が2個あるよ。'};}
 if(kind==='extra'){return {ok:choice===100,text:choice===100?'正解！ 250−50（防御態勢）−100（相手DF）＝100。':'攻撃250から防御態勢の50と相手DF100を引こう。'};}
 if(kind==='manual')return {ok:[1,2,3].includes(choice),text:choice+'個を選択！ 実戦ではここからダイスが確定するよ。'};
 if(kind==='score')return {ok:choice===1,text:choice===1?'正解！ 2点から1点になる。':'倒されると1点減るよ。'};
 return {ok:true,text:''};
}
let guideArt=new Map();
export function setGuideArt(art){guideArt=art;for(const img of globalThis.document?.querySelectorAll('#guide img[data-guide-art]')??[]){const src=art.get(img.dataset.guideArt);if(src){img.src=src;img.hidden=false;}}}
export function mountGuide({container,openButton,onClose=()=>{}}){
 let index=0,passed=false;
 const setup=document.getElementById('setup'),game=document.getElementById('game');
 const closeGuide=()=>{container.hidden=true;document.body.classList.remove('in-guide');if(game?.hidden&&setup)setup.hidden=false;onClose();};
 const card=(path,alt)=>{const n=el('img',undefined,'guide-card');n.alt=alt;n.dataset.guideArt=path;const src=guideArt.get(path);if(src)n.src=src;else n.hidden=true;return n;};
 const dice=(faces)=>{const n=el('div',undefined,'guide-dice');for(const face of faces)n.append(el('span',die(face)));return n;};
 const pair=(label,faces,cls='')=>{const n=el('div',undefined,'guide-demo-side '+cls);n.append(el('strong',label),dice(faces));return n;};
 const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
 const die=n=>['⚀','⚁','⚂','⚃','⚄','⚅'][n-1];
 function draw(){
  const l=lessons[index];passed=!l.options;container.replaceChildren();container.dataset.step=String(index+1);
  const top=el('div',undefined,'guide-top');top.append(el('span','初心者ガイド'),el('strong',(index+1)+' / '+lessons.length));container.append(top,el('h2',l.title),el('p',l.text));
  const v=el('div',undefined,'guide-example');
  if(l.kind==='machine'){const row=el('div',undefined,'guide-card-pair');row.append(card('machines/knight.png','機体：騎'),card('pilots/bull.png','パイロット：ブル・キル'));v.append(row,el('strong','騎　HP500 / SP3 / DF150'));const values=el('div',undefined,'guide-attack-values');for(let i=1;i<=3;i++)values.append(pair('攻撃 '+(200+50*i),Array(i).fill(2)));v.append(values);}
  if(l.kind==='count'){const table=el('div',undefined,'guide-matchups');for(const [a,b] of [[2,1],[3,2],[1,3]]){const row=el('div',undefined,'guide-match-row');row.append(pair('勝ち',Array(a).fill(2),'guide-green'),el('strong','＞'),pair('負け',Array(b).fill(2),'guide-red'));table.append(row);}v.append(table,el('strong','相手が1個なら？'));}
  if(l.kind==='fumble'){v.append(pair('自分',[2,6],'guide-green'),pair('相手',[2],'guide-red'),el('strong','どちらが勝つ？'));}
  if(l.kind==='critical'){v.append(dice([1,1,3]),el('strong','攻撃値は何ポイント増える？'));}
  if(l.kind==='extra'){const row=el('div',undefined,'guide-stance-row');for(const [title,cls] of [['攻撃',''],['防御','guide-defense'],['SP','guide-sp']]){const cell=el('div',undefined,'guide-stance');const frame=el('div',undefined,'guide-stance-frame');const img=card('machines/knight.png','騎');if(cls)img.classList.add(cls);frame.append(img);cell.append(frame,el('strong',title));row.append(cell);}v.append(row,el('div','攻撃250 / 相手DF100'),el('div','双方：防御態勢'),el('strong','相手に与えるダメージは？'));}
  if(l.kind==='manual')v.append(el('div','1個・2個・3個からタップ'));
  if(l.kind==='ring'){const ring=el('div',undefined,'guide-ring');for(const [name,cls] of [['自分','guide-green'],['左隣','guide-red'],['CPU',''],['右隣','']])ring.append(el('div',name,cls));v.append(ring);}
  if(l.kind==='score')v.append(el('strong','勝ち点2の相手を撃破！'),el('div','相手の勝ち点はいくつ？'));
  if(v.childNodes.length)container.append(v);
  const feedback=el('p','','guide-feedback');feedback.setAttribute('role','status');
  const controls=el('div',undefined,'guide-controls'),next=el('button',index===lessons.length-1?'編成へ':'次へ');next.disabled=!passed;
  if(l.options){const choices=el('div',undefined,'guide-options');for(const val of l.options){const b=el('button',l.kind==='manual'?Array(val).fill('⚂').join(' '):String(val));b.onclick=()=>{const r=exerciseResult(l.kind,val);feedback.textContent=r.text;passed=r.ok;next.disabled=!passed;};choices.append(b);}container.append(choices);}
  container.append(feedback);
  const back=el('button','戻る');back.disabled=index===0;back.onclick=()=>{index--;draw();};controls.append(back,next);
  next.onclick=()=>{if(!passed)return;if(index===lessons.length-1){closeGuide();}else{index++;draw();}};
  const close=el('button','ガイドを閉じる');close.onclick=closeGuide;controls.append(close);container.append(controls);if(l.kind==='end'&&location.pathname.includes('/battleroyal/')){const link=el('a','ガイド付き練習戦へ！','practice-link');link.href='./practice.html';container.append(link);}window.scrollTo(0,0);
 }
 openButton.onclick=()=>{index=0;if(setup)setup.hidden=true;container.hidden=false;document.body.classList.add('in-guide');draw();window.scrollTo(0,0);};
}
