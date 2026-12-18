import {MACHINES,PILOTS,ALL_MACHINES,ALL_PILOTS,LOCKED_PILOTS,KNIGHT_ATTACK,cardLimit,patchDescription,patchIds,PATCHES} from './engine.mjs?v=20261218-r67';
import {PILOT_PAGES,MACHINE_PAGES,ALL_PILOT_PAGES,ALL_MACHINE_PAGES} from './playback.mjs?v=20261218-r67';
export const MACHINE_NAMES=Object.freeze({knight:'騎',general:'将',scholar:'博',officer:'官',emperor:'帝',guard:'衛',king:'王',soldier:'士'});
export const PILOT_NAMES=Object.freeze({bull:'ブル・キル',fan:'ファン・オエル',oath:'オース・アイン',gil:'ギル・ターク',emperor:'皇帝',shield:'盾',sword:'剣',cannon:'砲',arkin:'アーキン・バーン',ray:'レイ・コール',arts:'アーツ・ロイアー',jake:'ジェイク・ペイド'});
export const PILOT_EFFECTS=Object.freeze({
 bull:'攻撃値＋50（常時）',
 fan:'相手の元の出目に重複があると、相手の1をすべて6に変換',
 oath:'自分の6の数×50 HP回復',
 gil:'DF＋50（常時）',
 emperor:'ダメージを与えるたび、直後にHP50回復',
 shield:'自分が6を出すと相手に50直接ダメージ',
 sword:'双方6あり、または双方6なしで同じダイス個数なら相手に50直接ダメージ（合計値で勝敗がつく場合も含む）',
 cannon:'相手が6を出すと相手に50直接ダメージ',
 arkin:'自分の元の出目に重複があると、自分の6をすべて1に変換',
 ray:'相手の変換後の出目に重複があると相手に50直接ダメージ',
 arts:'自分の1の数×50を通常のCritical加算に追加',
 jake:'自分の1の数×50 HP回復'
});
export const ALL_MACHINE_NAMES=Object.freeze({...MACHINE_NAMES,army:'軍',spear:'槍',swift:'迅',advance:'進',sub:'亜',fly:'飛',sky:'空',first:'壱',second:'弐',castle:'城',phantom:'幻'});
export const ALL_PILOT_NAMES=Object.freeze({...PILOT_NAMES,bull_alt:'ブル・キル（色違い）',emperor_alt:'皇帝（色違い）',arkin_alt:'アーキン・バーン（色違い）',kur:'クル',leader:'リーダ',mite:'ミテ',traam:'トラーム',mike:'マイク',carly:'カーリー',lala:'ララ',mirai:'ミライ',aude:'アウデ',anna_leen:'アンナとリーン',codename1:'コードネーム1'});
const self='／自分が6を出した時、自分に50ダメージ（1ロール1回）';
export const ALL_PILOT_EFFECTS=Object.freeze({...PILOT_EFFECTS,bull_alt:PILOT_EFFECTS.bull,emperor_alt:PILOT_EFFECTS.emperor,arkin_alt:PILOT_EFFECTS.arkin,
 kur:'どちらかが1を出した時、相手に50ダメージ（1ロール1回）／攻撃値＋50'+self,
 leader:'SP＋2'+self,mite:'攻撃値＋50、SP＋1'+self,traam:'攻撃値＋50、HP＋50'+self,mike:'基礎攻撃値300を400に変更'+self,
 carly:'相手が6を出した時、相手に100ダメージ（1ロール1回）'+self,lala:'自分とあいこになった相手に100ダメージ'+self,
 mirai:'通常攻撃を受けた時、相手に50ダメージ'+self,aude:'攻撃値＋100'+self,anna_leen:'自分が6を出した時、相手に100ダメージ（1ロール1回）'+self,codename1:'相手にダメージを与えた時、HP100回復'+self});
// Short player-facing equipment copy. Exact conditions remain in the detailed RULE.
const PATCH_SUMMARY_V14=Object.freeze({
 booster:'敵に追加のダイスを振らせ、攻撃を失敗させるチャンスを作る！',
 barrier:'敵からのダメージを合計500まで防ぐ！',
 limit_break:'Critical（1）が出るたびに、さらに攻撃＋150！',
 reboot:'6が出たら振り直せる！ 1戦2回まで。',
 berserker:'HP300以下で暴走！ 攻撃＋250・SP＋5。狙う敵はおまかせになる。',
 last_stand:'倒されても1度だけ、戦闘開始時のHPの半分で復活！',
 revenge:'敵の通常攻撃で受けたダメージを次の攻撃に上乗せ！',
 hunter:'HP200以下の敵を狙う！ 攻撃＋150・SP＋10。6が出たら1回振り直せる。',
 combo:'攻撃を当て続けるたびに攻撃＋100！ 上限なし。外すとリセット。',
 avenger:'味方が倒されるたびに攻撃＋100・SP＋3・DF＋50！',
 zar:'味方の中で最初に倒されると、味方1機を犠牲にその力を受け継いで復活！ 初期HP＋500。'
});
export const patchSummary=(id,rulesVersion=5)=>rulesVersion>=21&&id==='booster'?'ダイス勝負で負けた時、敵に追加ダイスを9個振らせる。1戦2回まで。':rulesVersion>=20&&id==='zar'?'装備機が倒されると、指定した味方に装備機の初期HP・初期SPを加算。指定した味方は装備機のパイロット能力を継承し、撃破済みなら復活する。チームで1戦1回。':rulesVersion>=19&&id==='zar'?'装備機が倒されると、指定した味方のHPに装備機の初期HPを加算。指定した味方は装備機のパイロット能力を継承し、撃破済みなら復活する。チームで1戦1回。':rulesVersion>=17&&id==='zar'?'倒された時、指定した味方1機に残存HP・自分のパイロット能力・全10パッチを集約！ 最後の1機では不発。':rulesVersion>=16&&id==='zar'?'味方の中で最初に倒されると、味方1機を犠牲にその力を受け継いで復活！ 初期HP＋500。騎の壊れた形態も復活。':rulesVersion>=15&&id==='booster'?'ダイス勝負に負けても逆転のチャンス！ 敵に追加ダイスを初回9個、2回目6個振らせる。':rulesVersion>=14?(PATCH_SUMMARY_V14[id]??patchDescription(id,rulesVersion)):patchDescription(id,rulesVersion);
export const cardImage=page=>'./cards/card-'+String(page).padStart(2,'0')+'.webp';
export function catalog({rulesVersion=1}={}){
 if(rulesVersion>=2){
  const pilots=ALL_PILOTS.map(id=>({page:ALL_PILOT_PAGES[id],kind:'pilot',id,name:ALL_PILOT_NAMES[id],effect:ALL_PILOT_EFFECTS[id],limit:1,locked:LOCKED_PILOTS.includes(id)}));
  const machines=Object.entries(ALL_MACHINES).flatMap(([id,m])=>ALL_MACHINE_PAGES[id].map((page,i)=>({page,kind:'machine',id,name:ALL_MACHINE_NAMES[id]+(id==='knight'?'・'+['壱式','弐式','参式'][i]:''),hp:m.hp,df:m.df,sp:m.sp,attack:(id==='knight'?KNIGHT_ATTACK[i]:m.attack).slice(),limit:cardLimit('machine',id,rulesVersion)})));
  return [...pilots,...machines].sort((a,b)=>a.page-b.page);
 }
 const pilots=PILOTS.map(id=>({page:PILOT_PAGES[id],kind:'pilot',id,name:PILOT_NAMES[id],effect:PILOT_EFFECTS[id],limit:cardLimit('pilot',id)}));
 const machines=Object.entries(MACHINES).flatMap(([id,m])=>MACHINE_PAGES[id].map((page,i)=>({page,kind:'machine',id,name:MACHINE_NAMES[id]+(id==='knight'?'・'+['壱式','弐式','参式'][i]:''),hp:m.hp,df:m.df,sp:m.sp,attack:(id==='knight'?KNIGHT_ATTACK[i]:m.attack).slice(),limit:cardLimit('machine',id)})));
 return [...pilots,...machines].sort((a,b)=>a.page-b.page);
}
export const RULE_SECTIONS=[
 ['まずは基本を覚えよう！',['黒と白の2人対戦。各陣営は4機の機体と4枚のパイロットカードを組み合わせ、上下4段に配置する。士と衛は各3機まで、その他の機体と各パイロットは1枚まで。騎の3形態は1機として扱う。','CPU BATTLEでは白（自分）・黒（CPU）双方の編成を編集できる。指定しない箇所はランダム。BATTLE START後は自動戦闘となる。相手の全4機を撃破すれば勝利。']],
 ['編成のコツ・能力の共有',['各機体は自分と上下に隣接する生存機体のパイロット能力を使える。端は最大2人分、中央は最大3人分。撃破されるとその位置は空いたままになり、能力共有も失われる。復活はしない。','基本SPが高い機体から行動。SPが同じなら上段、同じ段なら白が先。攻撃対象はランダム、または事前指定した優先順位のうち生存している相手から選ぶ。']],
 ['自動戦闘のダイス設定',['通常ダイス1・2・3個の配分を合計10回で指定する。10回分をシャッフルして1回ずつ消費し、使い切ったら再シャッフル。あいこの振り直しでも次の配分を消費する。','騎は形態選択の10回配分と、壱式・弐式・参式それぞれのダイス配分を独立して設定できる。']],
 ['ダイス勝負のルール',['1はCritical（攻撃＋50／個）、6はFumble。ファンとアーキンは元の出目に基づいて先に変換し、変換後の出目で判定する。変換は連鎖しない。','片方だけ6を含めば、その側は敗北（命中判定なし）。両方6ありならあいこ。どちらも6がなければ3個＞2個＞1個＞3個。個数が同じなら合計が小さい側の勝利、合計も同じなら振り直す。']],
 ['SP・DFと命中判定',['戦闘する2機のDF差が50あるごとに、DFが低い側の実効SPを1加算する。この補正は命中判定だけに使い、行動順や能力順を変えない。','通常判定の勝者の実効SPが相手より低い場合、その差の数だけ命中判定用のダイスを振る（最大3個ずつ）。変換後の6が出ると勝敗逆転。命中判定でも条件に応じた能力とCriticalが発動する。']],
 ['ダメージ・回復',['通常攻撃は選んだ通常ダイス個数の攻撃値＋Critical等の加算－相手DF（最低0）。直接ダメージはDFを無視。回復は初期HPを超えても有効。','条件付き能力は発動元の基本SP順（同SPは上段、同段は白）。皇帝の回復はダメージ直後に割り込む。撃破された機体の未発動能力は失われる。']],
 ['騎の変形とFORM BREAK',['騎は攻撃側・防御側とも戦闘参加時に形態を抽選し、あいこの振り直しでは維持する。変形してもHPは変わらない。','弐式・参式でダメージを受けると、その形態は試合終了まで使用不能。即座に壱式へ戻り、残り2形態は5回ずつ、壱式のみなら10回に抽選を組み直す。回復しても復元しない。','能力ダメージによるFORM BREAKでは騎はその戦闘の通常攻撃を失い、相手が攻撃する。両者が同時にこの条件を満たせば通常攻撃なし。能力で撃破された場合も通常攻撃は行わない。']],
 ['ARENA',['PLAYER登録者はTEAM EDITで編成する（自動保存）。出撃準備をONにするとオンライン時に抽選対象になる。放送決定後に編成を編集したり離席したりしても、その試合は続く。','編成公開後の30秒間に勝敗予想が可能。CHIP・EXPECTはツァームドと共通。CHIPは1日50まで。的中すると使用分が戻り、使用数と同数のEXPECTを獲得。不的中なら使用分を失う。自分の出場試合には予想できない。','観戦だけすることも可能。予想の再受付はできない。NICEは1人2回、全員共通5秒間隔。CPU BATTLEには報酬がない。']]
];

export function ruleSections(rulesVersion=1){
 if(rulesVersion<2)return RULE_SECTIONS;
 const sections=RULE_SECTIONS.map(([title,paragraphs])=>[title,paragraphs.slice()]);
 sections[0][1][0]='黒と白の2人対戦。各陣営は4機の機体と4枚のパイロットカードを組み合わせる。士と衛は各3機まで。騎・王・帝のうち1種類だけ2機まで選べる（例：騎2・王1・帝1はOK、騎2・王2はNG）。その他の機体と各パイロットは1枚まで。色違いも同じ名前なら1枚まで。騎の形態は1機として扱う。';
 if(rulesVersion>=3)sections[0][1][0]='黒と白の2人対戦。各陣営は4機の機体と4枚のパイロットカードを組み合わせる。士と衛は各3機まで。騎・王・帝はそれぞれ2機まで（例：騎2・王2、王2・帝2もOK）。その他の機体と各パイロットは1枚まで。色違いも同じ名前なら1枚まで。騎の形態は1機として扱う。';
 if(rulesVersion>=24)sections[0][1][0]=sections[0][1][0].replace('それぞれ2機まで（例：騎2・王2、王2・帝2もOK）','それぞれ3機まで（例：騎3・王1、王3・帝1もOK）');
 sections[0][1].push('交換限定カードはCARD SHOPで入手すると自分の編成で使用可能。CPUは色違いカードを使わない。クルは自分が交換済みの場合に限りCPUも使用可能。');
 sections[5][1].push('新パイロットの自傷は、6が複数出ても1回のロールにつき50ダメージ。カードに複数の効果がある場合は上から順に処理する。先に相手の最後の機体を撃破した側が勝利し、同じカードの残りの効果も最後まで演出する。','ミライは通常攻撃のダメージに反応する。コードネーム1は通常攻撃と能力による相手へのダメージに反応し、HP100を回復する。');
 sections[6][1][1]='弐式・参式で通常攻撃のダメージを受けると、その形態は試合終了まで使用不能。即座に壱式へ戻り、残り2形態は5回ずつ、壱式のみなら10回に抽選を組み直す。回復しても復元しない。';
 sections[6][1][2]='パイロット能力による直接ダメージや自傷では変形は解除されない。HPが0になれば撃破される。';
 if(rulesVersion>=5)sections[1][1].push('PATCHは機体装備。1機1枚、所持数の範囲で使用。CARD SHOPで好きな4枚を受け取れる。その後はゲーム内の50 CHIPで1枚交換・各種類4枚まで。装備は消費されず、1戦ごとに効果がリセットされる。');
 if(rulesVersion>=9)sections[1][1].push('CPU BATTLEの黒側は改造とパッチを自由に指定できる。AUTOは自動設定、初期性能・装着なしも固定可能。連勝モードのCPUは自動編成。');
 if(rulesVersion>=11)sections[1][1].push('ZAR（ツァー）― 神はただ一人。自軍最初の撃破時に、同じZAR装備の生存味方を全機犠牲にして復活。改造済み初期HP＋200、攻撃＋150・SP＋5、機体DF250、騎の全形態復活。単独装備でも発動。AVENGERはZARの覚醒前撃破・犠牲・再撃破も各1段階として加算し、最大攻撃＋200・SP＋4。LAST STANDは撃破扱いなし。');
 if(rulesVersion>=10)sections[1][1].push('BERSERKERは生存HP200以下になった瞬間に暴走。攻撃＋150・SP＋3、自分から攻撃する対象がランダムになり、回復しても解除されない。効果はその戦闘だけ。');
 if(rulesVersion>=9)sections[1][1].push('BARRIERは敵からのダメージを累計150まで吸収する。複数回の被弾に使え、自傷には発動しない。残量は対戦ごとに150に戻る。');
 if(rulesVersion>=8)sections[1][1].push('BOOSTERは実効SP＋3で必要な命中判定のダイス数が有利に変わる時だけ発動（1戦1回）。');
 if(rulesVersion>=7)sections[1][1].push('CPUは高い攻撃値を優先してダイス配分を対戦前に決める。'+(rulesVersion>=18?'攻撃対象はプレイヤーと同じ規則。':'攻撃対象もランダム・全機共通・2機ずつの優先順位を使い分ける。'));
 if(rulesVersion>=6)sections[1][1].push('CPUも機体ごとに自動改造とパッチ装備を行う。対戦中に相手の出目を読んでダイス配分を変更することはない。騎の形態喪失による形態配分の変更は例外。');
 if(rulesVersion>=4)sections[1][1].push('CUSTOMIZEは機体改造。攻撃値を50ずつ減らして振り分ける。攻撃値100で別の攻撃値+50・HP+50・SP+1のいずれか、50でDF+50。改造後の機体攻撃値は0～400、機体DFは250まで（パイロット能力やCriticalの加算は別）。騎は元の攻撃値250・300・350ごとに全形態で連動（ダイス個数ではなく元の攻撃値を基準にする）。連勝中は編成を固定する。');
 if(rulesVersion>=13){
  sections[0][1][2]='CPU BATTLEとWIN STREAKでは全カード・パッチを所持数に関係なく使用できる。CPUも全パイロット（色違いを含む）を使用する。TEAM EDIT（ARENA出撃編成）の限定カードは1枚50 CHIPまたは10 EXPECTで交換し、パッチも所持数の範囲で装着する。';
  sections[1][1][0]='自分と上下に隣接する生存機体のパイロット能力を共有。端は通常2人分、中央は通常3人分。撃破された機体の位置は詰めず、能力も失う（ZARの継承は例外）。';
  sections[1][1][1]='機体SPとパッチ・ACCELの補正が高い機体から行動する。同SPなら上段、同段なら白。未行動の機体の順番は戦闘中のSP変化に応じて更新。'+(rulesVersion>=18?'正面・近い敵・上段の順で攻撃対象を決める。':'攻撃対象はランダムか事前指定の優先順位で決める。');
  sections[1][1]=sections[1][1].map(p=>p.startsWith('PATCHは')?'PATCHは1機1枚。CPU戦・連勝では所持数に関係なく使える。TEAM EDITは所持数の範囲で装着。最初の4枚は受け取れる。以後はゲーム内の50 CHIPまたは10 EXPECTで1枚交換、各種類4枚まで。装備は消費されず戦闘ごとに効果が戻る。':p.startsWith('CPU BATTLEの黒側')?'CPU BATTLEでは両陣営のカード・パッチを自由に試せる。黒側のAUTOは自動設定。連勝モードのCPUは自動編成。':p.startsWith('ZAR（')?'ZAR（ツァー）― 自軍最初の撃破がZAR装備機なら覚醒。改造済み初期HP＋100で復活、攻撃＋100・SP＋3、機体DF250、騎の全形態復活。最も遠い生存味方1機を犠牲にし、そのパイロットの能力も継承する。覚醒機が生存中は隣接機にも継承能力が届く。トラームの効果範囲に入るとHP＋50、効果が消えるとHP－50（重複加算なし）。HPが0なら撃破扱い。HP減少は攻撃・自傷ではなく、バリア・RAGEの対象外。致死時はLAST STAND等の撃破処理を適用。ZAR継承時も同じ。トラーム自身がZARで覚醒する時は効果を維持するため、生存隣接機のHPは変化しない。覚醒後に撃破されればHP－50。味方がいない場合は単独覚醒。AVENGERは覚醒前撃破・犠牲・再撃破も各1段階、最大4段階。LAST STANDは撃破扱いなし。':p.startsWith('CUSTOMIZEは')?'CUSTOMIZEは機体改造。攻撃値50を減らすごとに、別の攻撃値＋50・HP＋50・DF＋50・SP＋1のいずれかに交換。機体攻撃値0～400、DF250まで（能力・Criticalなどの補正は別）。騎は元の攻撃値250・300・350ごとに全形態で連動。連勝中の編成は固定。':p);
  sections[3][1][1]='片方だけ6を含めば、その側が敗北（追加命中判定なし）。双方に6があれば振り直し。双方6なしなら多く振った側が勝ち（3個＞2個＞1個）。振った個数が同じなら、出目の合計が小さい側が勝ち（例：2＋3＝5は4＋5＝9に勝つ）。合計も同じなら振り直し。';
  sections[4][1]=['DF差50ごとに低DF側の実効SP＋1。実効SPは追加命中判定・連続行動の判定に使う。DF補正は全体の行動順には反映しない。','通常ダイスの勝者の実効SPが相手より低いと、追加ダイスを振る。差1～3なら3個、差4以上なら6個（3個ずつ）。変換後の6が出ると勝敗逆転。追加ロールでも能力・Criticalが発動する。','攻撃を仕掛ける機体の実効SPが高ければ連続行動。差1～3なら合計2回、差4以上なら合計3回。同じ相手との交戦を繰り返し、どちらかが撃破されれば終了。回数は最初に決まり、途中の加速で追加しない。','ACCEL（アクセル）：通常攻撃・反撃で実際にダメージを与えるたびにSP＋2。ダメージ0やバリアで完全吸収された時、能力ダメージでは増えない。上がったSPはその戦闘中維持される。'];
  sections[5][1][0]='通常攻撃は選んだダイス個数の攻撃値＋Critical・能力・RAGEなどの加算－相手DF（最低0）。直接ダメージはDFを無視。回復は初期HPを超えても有効。';
  sections[5][1].push('RAGE（レイジ）：敵の能力による直接ダメージ（バーン）や自傷で実際に減ったHPを、次の通常攻撃に加算する。通常攻撃の被弾では増えない。命中してダメージを与えると全消費。回避・ダメージ0・完全吸収では維持。回復してもRAGEは減らない。');
  sections[7][1].push('WIN STREAKは全カード・パッチを自由に試せる。連勝中は編成とルールを固定する。最高記録の編成は保存・呼び出しできるが、TEAM EDITに登録する時は所持制限が適用される。');
 }
 if(rulesVersion>=14){
  sections[1][1]=sections[1][1].filter(p=>!['ZAR（','BERSERKERは','BARRIERは','BOOSTERは'].some(prefix=>p.startsWith(prefix)));
  sections[1][1].push('トラームのHP＋50は能力共有中のみ有効（重複加算なし）。共有範囲に入るとHP＋50、外れるとHP－50。HPが0になれば撃破処理を行う。この減少は攻撃や自傷ではなく、BARRIER・RAGEの対象外。ZARによる継承でも同様。復活を伴う処理では最終的な共有範囲で判定する。');
  for(const id of patchIds(rulesVersion))sections[1][1].push(id.replaceAll('_',' ').toUpperCase()+'：'+patchDescription(id,rulesVersion));
  sections[1][1].push('ZARの覚醒前の撃破・犠牲になった味方・覚醒後の再撃破も、AVENGERの撃破数にそれぞれ加算する（最大4段階）。LAST STANDの復活は撃破数に含めない。');
  sections[1][1].push('REBOOTは通常ダイスだけでなく追加ロールでも発動する。変換後の出目に6が含まれる時、そのロール全体を1回振り直す（1戦2回まで）。');
 }
 if(rulesVersion>=15){
  sections[3][1][1]='片方だけ6を含めば、その側が敗北。双方に6があれば振り直し。双方6なしなら多く振った側が勝ち（3個＞2個＞1個）。振った個数が同じなら、出目の合計が小さい側が勝ち（例：2＋3＝5は4＋5＝9に勝つ）。合計も同じなら振り直し。Fumble負けでは通常の追加命中判定は行わないが、敗者のBOOSTERが残っていれば発動する。';
  sections[4][1].splice(2,0,'BOOSTERは通常ダイス勝負の敗者のみ発動。Fumble負けも対象で、SP差に関係なく勝者に初回9個（3個×3回）、2回目6個（3個×2回）の追加ロールを強制する。勝利・あいこ・追加ロール中は発動せず、途中で逆転したら追加ロールは終了する。');
 }
 if(rulesVersion>=13)sections[7][1].push('WIN STREAKは毎回ランダムCPUと戦う専用モード。5連勝ごとに5 CHIPを連勝終了時にまとめて獲得。編成変更で連勝終了。通常CPU BATTLEは練習専用で報酬なし。');
 if(rulesVersion>=15){
  const old=sections;
  let patchText=old[1][1].filter(p=>/^[A-Z ]+：/.test(p)||p.startsWith('ZARの覚醒前')||p.startsWith('REBOOTは通常'));
  if(rulesVersion>=17)patchText=patchText.filter(p=>!p.startsWith('ZAR：')).concat('ZAR：'+patchDescription('zar',rulesVersion)+' 覚醒先は自機以外の1〜4番。デフォルトは1番（自機が1番なら2番）。指定機が撃破済みでも復活。'+(rulesVersion>=19?'再覚醒なし。':'生贄では連鎖しない。'));
  if(rulesVersion>=19)patchText=patchText.map(p=>p.startsWith('ZARの覚醒前')?'AVENGERは自分以外の味方の実際の撃破を各1段階、最大4段階として加算。自身の撃破・LAST STANDは数えない。':p);
  if(rulesVersion>=21)patchText=patchText.map(p=>p.startsWith('BOOSTER：')?'BOOSTER：'+patchDescription('booster',rulesVersion):p);
  const customization=old[1][1].find(p=>p.startsWith('CUSTOMIZEは')).replace('DF250まで',rulesVersion>=25?'DF300まで。HPは振り分け可能な攻撃値の範囲内で上限なし':'DF250まで');
  return [
   ['ゲームの目的・カードの見方',[
    'FUMBLEZは4機対4機の自動カードバトル。1機につきパイロット1人を選び、4組で部隊を作る。'+(rulesVersion>=19?'復活処理も終えて相手の生存機がいなくなれば勝利。':'相手の4機をすべて撃破すれば勝利。'),
    '機体のHPは耐久力。0になると撃破される。DFは防御力で、通常攻撃のダメージを減らす。SPは速さで、行動順や攻撃の当たりやすさに関係する。',
    '攻撃値は攻撃の威力。ダイス（サイコロ）を1個・2個・3個振った時の攻撃値が機体カードに書かれている。パイロットには機体を助ける固有能力がある。']],
   ['部隊の編成・パイロット能力',[
    '士・衛はそれぞれ3機まで。'+(rulesVersion>=24?'騎・王・帝はそれぞれ3機まで（騎3・王1も可）。':'騎・王・帝はそれぞれ2機まで（騎2・王2も可）。')+'その他の機体と各パイロットは1枚まで。同名の色違いも1枚まで。騎の3形態は同じ1機として数える。',
    '各機体は自分と上下に隣接する生存機体のパイロット能力を使える。端は通常2人分、中央は3人分。撃破された位置は詰めないので、隣から得ていた能力も失う。',
    old[5][1][1],rulesVersion>=19?old[5][1][2].replace('先に相手の最後の機体を撃破した側が勝利し','復活処理後に生存機がいなくなった側が敗北し'):old[5][1][2],old[5][1][3],old[1][1].find(p=>p.startsWith('トラームのHP＋50')).replace('、BARRIER・RAGEの対象外。ZARによる継承でも同様。','。')]],
   ['自動戦闘の設定',[
    '編成画面でRANDOM（おまかせ）を選んだ項目は、戦闘開始時に自動で決まる。自分で指定した項目はそのまま使用する。',
    rulesVersion>=18?'正面（同じ段）の生存敵を攻撃する。いなければ最も近い敵、同じ距離なら上段を優先。撃破済みの位置は空いたまま。ハンター・バーサーカーの特殊効果は例外。':'攻撃対象はランダムか、事前に設定した優先順位から生存中の相手を選ぶ。',
    ...old[2][1].filter(p=>rulesVersion<17||!p.includes('形態配分')),
    'CPUも対戦前にダイス配分を決め、対戦中に相手の出目を読んで変更しない。'+(rulesVersion>=17?'':'騎の形態喪失による再配分は例外。')+'']],
   ['ダイス勝負のルール',[
    '交戦する2機がそれぞれ1〜3個のダイスを振り、どちらが攻撃するチャンスを得るかを決める。多く振れば高い攻撃値を使える機体が多いが、6が出る危険も増える。',
    '6はFumble（失敗）。片方だけ6が出たらその側が負け。両方に6が出たら振り直す。'+(rulesVersion>=26?' 6が1個確定するたび、その機体の攻撃値が戦闘終了まで50上がる。':''),
    '双方に6がなければ多く振った側が勝ち（3個＞2個＞1個）。振った個数が同じなら、出目の合計が小さい側が勝ち（例：2＋3＝5は4＋5＝9に勝つ）。合計も同じなら振り直す。',
    '1はCritical（クリティカル）。1が出た数だけ攻撃値に50ずつ加算する。ファンとアーキンは元の出目を先に変換し、変換後の出目で判定する。変換は連鎖しない。']],
   ['SP・DFと命中判定',[
    '機体SPが高い機体から行動する。SPが同じなら上段、同じ段なら白が先。戦闘中にSPが変わると、まだ行動していない機体の順番も変わる。',
    old[4][1][0],(rulesVersion>=21?old[4][1][1].replace('差4以上なら6個（3個ずつ）','差4～6なら6個、差7以上なら9個（3個ずつ）'):old[4][1][1])+' 片方だけFumbleで負けた時は通常の命中判定を省略する。',
    old[4][1].find(p=>p.startsWith('攻撃を仕掛ける'))]],
   ['ダメージ・回復',[
    '通常攻撃が命中すると、通常ダイスの個数に対応する攻撃値にCriticalや能力などの補正を足し、相手のDFを引いた分だけHPを減らす（最低0）。',
    'パイロット能力による直接ダメージはDFを無視する。HPは初期値を超えて回復できる。']],
   [rulesVersion>=21?'騎の変形':'騎の変形とFORM BREAK',rulesVersion>=21?[rulesVersion>=22?'騎は攻撃・防御を問わず、交戦開始時に命中判定と同じ実効SPを比較する。DF差・能力によるSP補正を含め、自分が上なら弐式・参式、同じか下なら壱式。':'騎は攻撃・防御を問わず、交戦開始時に相手の表示SPと自分の表示SPを比較する。自分が上なら弐式・参式、同じか下なら壱式。DF差による命中補正や一時的な命中補正は含めない。','編成では弐式優先か参式優先を選ぶ。弐式・参式はどちらも必ず使用候補になり、同じ形態を連続使用できない。直前が壱式なら優先形態、弐式なら参式、参式なら弐式を選ぶ。','形態は壊れない。あいこや追加ロールの間は同じ形態を維持し、次の交戦で再判定する。ZARで覚醒した騎は壱式に戻る。']:rulesVersion>=17?['騎は壱式・弐式・参式の使用順を編成で設定できる。弐式・参式は0（不使用）にもできる。','弐式・参式は各1回の交戦で使い切る。攻撃・被弾のどちらでも消費し、あいこや追加ロールでは同じ形態を維持する。指定順の終了後は壱式で戦う。','ツァーで覚醒すると変形順と使用権が復活する。']:rulesVersion>=16?[...old[6][1].map(p=>p.replace('試合終了まで使用不能','通常は試合終了まで使用不能')),'ZARで覚醒した騎は弐式・参式が復活し、編成時の変形配分に戻る。']:old[6][1]],
   ['ゲームモード',[
    'CPU BATTLEは練習用。自分とCPUの両方の編成を自由に設定できる。報酬はない。',
    'WIN STREAKは連勝に挑むモード。毎回ランダムなCPUと戦い、連勝中は編成とルールを固定する。編成を変えると連勝終了。5連勝ごとに5 CHIPを終了時にまとめて獲得する。',
    'TEAM EDITはARENA出場用の編成を作る場所。登録や観戦の方法はメニューのGUIDEでも確認できる。',...old[7][1].slice(0,3)]],
   ['PATCH（パッチ）とは？',[
    'パッチは機体に装備する追加アイテム。パイロットの能力とは別に、攻撃の強化、ダメージの吸収、復活などの特殊効果を得られる。',
    '機体1機につき1枚まで。装備は使い捨てではなく、対戦が終わると使用回数や効果がリセットされる。',
    '例えばBARRIERは敵からのダメージを吸収する。機体の特徴や戦術に合ったパッチを選ぼう。',
    ...patchText,
    'トラームの能力が失われた時のHP減少はBARRIER・RAGEの対象外。ZARによる継承でも同じ扱い。',
    'BOOSTER：通常ダイス勝負の敗者のみ発動。Fumble負けも対象。SP差に関係なく勝者に'+(rulesVersion>=21?'9個（3個×3回、1戦2回まで）':'初回9個（3個×3回）、2回目6個（3個×2回）')+'の追加ロールを強制する。勝利・あいこ・追加ロール中は発動せず、途中で逆転したら終了する。通常の命中判定を省略する場合も、敗者のBOOSTERが残っていれば追加ロールが発生する。']],
   ['戦闘中の特殊効果：ACCEL・RAGE'+(rulesVersion>=26?'・FUMBLE':''),[
    old[4][1].find(p=>p.startsWith('ACCEL（')).replace('バリアで完全吸収','完全に吸収'),
    old[5][1].find(p=>p.startsWith('RAGE（')),...(rulesVersion>=26?['FUMBLE：変換・振り直し後の確定した6の数だけ、その機体の通常攻撃値が50ずつ上がる。通常・追加ロール・あいこも対象。戦闘終了まで上限なく累積し、攻撃しても消費しない。ツァーで覚醒しても覚醒先自身の蓄積を維持する。']:[])]],
   ['CUSTOMIZE（機体改造）',[customization]],
   ['カード・パッチの入手と登録',[
    'CPU BATTLEとWIN STREAKでは所持数に関係なく全カード・パッチを使える。CPUも全パイロット（色違いを含む）を使用する。',
    'TEAM EDITでは限定カード・パッチを所持数の範囲で登録する。限定カードは1枚50 CHIPまたは10 EXPECTで交換できる。',
    'パッチは最初の4枚を受け取れる。以後はゲーム内の50 CHIPまたは10 EXPECTで1枚交換する。各種類4枚まで所持できる。CHIP・EXPECTはゲーム内で獲得するポイント。',
    'CPU BATTLEや最高連勝時の編成は保存・呼び出しできる。TEAM EDITに登録する時は所持制限が適用される。']]
  ];
 }
 return sections;
}

// Beginner explanations use the actual participating machines, not left/right or an implicit subject.
export function diceGuideResult(rows,units,winner,fumble,name){
 const sum=row=>row.reduce((n,v)=>n+v,0);
 const sides=units.map((id,i)=>({id,row:rows[i],label:name(id)})).sort((a,b)=>Number(a.id.startsWith('white:'))-Number(b.id.startsWith('white:')));
 const [black,white]=sides;
 if(winner===null)return ['振り直し！',rows.every(row=>row.includes(6))?'黒と白の両方が6を出したので、両機がサイコロを振り直すよ。':'黒と白のサイコロの個数も出目の合計も同じなので、両機が振り直すよ。'];
 const win=name(units[winner]),lose=name(units[1-winner]);
 if(fumble)return ['6が出た！',lose+'が6を出したので、'+win+'がダイス勝負に勝ったよ。'];
 if(rows[0].length!==rows[1].length)return ['サイコロの個数で勝負！',black.label+'は'+black.row.length+'個、'+white.label+'は'+white.row.length+'個。どちらも6がないので、サイコロの個数が多い'+win+'が勝ったよ。'];
 const expr=x=>x.row.join('＋')+'＝'+sum(x.row);
 return ['同じ個数で勝負！',black.label+'は'+expr(black)+'、'+white.label+'は'+expr(white)+'。出目の合計が小さい'+win+'が勝ったよ。'];
}

// Teach effects only on the frame where they actually happen. Never replay stale notices.
export function specialGuideLesson(e,seen,name,rulesVersion){
 const id=e?.type==='patch'?'patch-'+e.patch:e?.type==='ability'||e?.type==='conversion'?'ability':null;
 if(!id||seen.has(id)||!seen.has('attack-basics'))return null;
 if(e.type==='patch'){
  const first=![...seen].some(k=>k.startsWith('patch-'));
  const label=PATCHES[e.patch]?.name??'パッチ';
  const intro=first?'パッチは機体の持ち物。パイロットとは別の効果を追加できるよ。':'';
  const effect=e.patch==='reboot'&&rulesVersion>=14?'6が出るとサイコロを振り直せる！ 1戦2回まで。':patchSummary(e.patch,rulesVersion);
  if(rulesVersion>=19&&e.patch==='zar'&&e.awakened)return [id,'ツァー発動！',intro+name(e.trigger)+'が倒され、'+name(e.unit)+'が覚醒！ HPが'+e.hpAdded+'増え'+(Number.isInteger(e.spAdded)?'、機体SPが'+e.spAdded+'増え':'')+'、ツァー装備機の位置へ移動するよ。装備機が最後の1機でも、ZARが未発動なら指定した味方が復活するよ。'];
  return [id,'パッチ発動！',intro+'今は'+name(e.unit)+'の'+label+'が発動。'+effect];
 }
 const pilot=ALL_PILOT_NAMES[e.pilot]??'パイロット';
 const intro='パイロットは機体に特殊な力を与えるよ。機体は自分と上下の仲間のパイロットの能力も使える。';
 const example='今は'+pilot+'の能力が'+name(e.unit)+'に発動したよ。';
 return [id,'パイロットの力！',intro+example];
}
