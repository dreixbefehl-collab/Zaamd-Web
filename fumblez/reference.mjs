import {MACHINES,PILOTS,KNIGHT_ATTACK,cardLimit} from './engine.mjs';
import {PILOT_PAGES,MACHINE_PAGES} from './playback.mjs';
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
export const cardImage=page=>'./cards/card-'+String(page).padStart(2,'0')+'.webp';
export function catalog(){
 const pilots=PILOTS.map(id=>({page:PILOT_PAGES[id],kind:'pilot',id,name:PILOT_NAMES[id],effect:PILOT_EFFECTS[id],limit:cardLimit('pilot',id)}));
 const machines=Object.entries(MACHINES).flatMap(([id,m])=>MACHINE_PAGES[id].map((page,i)=>({page,kind:'machine',id,name:MACHINE_NAMES[id]+(id==='knight'?'・'+['壱式','弐式','参式'][i]:''),hp:m.hp,df:m.df,sp:m.sp,attack:(id==='knight'?KNIGHT_ATTACK[i]:m.attack).slice(),limit:cardLimit('machine',id)})));
 return [...pilots,...machines].sort((a,b)=>a.page-b.page);
}
export const RULE_SECTIONS=[
 ['まずは基本を覚えよう！',['黒と白の2人対戦。各陣営は4機の機体と4枚のパイロットカードを組み合わせ、上下4段に配置する。士と衛は各3機まで、その他の機体と各パイロットは1枚まで。騎の3形態は1機として扱う。','CPU BATTLEでは白（自分）・黒（CPU）双方の編成を編集できる。指定しない箇所はランダム。BATTLE START後は自動戦闘となる。相手の全4機を撃破すれば勝利。']],
 ['編成のコツ・能力の共有',['各機体は自分と上下に隣接する生存機体のパイロット能力を使える。端は最大2人分、中央は最大3人分。撃破されるとその位置は空いたままになり、能力共有も失われる。復活はしない。','基本SPが高い機体から行動。SPが同じなら上段、同じ段なら白が先。攻撃対象はランダム、または事前指定した優先順位のうち生存している相手から選ぶ。']],
 ['自動戦闘のダイス設定',['通常ダイス1・2・3個の配分を合計10回で指定する。10回分をシャッフルして1回ずつ消費し、使い切ったら再シャッフル。あいこの振り直しでも次の配分を消費する。','騎は形態選択の10回配分と、壱式・弐式・参式それぞれのダイス配分を独立して設定できる。']],
 ['サイコロジャンケンのルール',['1はCritical（攻撃＋50／個）、6はFumble。ファンとアーキンは元の出目に基づいて先に変換し、変換後の出目で判定する。変換は連鎖しない。','片方だけ6を含めば、その側は敗北（命中判定なし）。両方6ありならあいこ。どちらも6がなければ3個＞2個＞1個＞3個。個数が同じなら合計が小さい側の勝利、合計も同じなら振り直す。']],
 ['SP・DFと命中判定',['戦闘する2機のDF差が50あるごとに、DFが低い側の実効SPを1加算する。この補正は命中判定だけに使い、行動順や能力順を変えない。','通常判定の勝者の実効SPが相手より低い場合、その差の数だけ命中判定用のダイスを振る（最大3個ずつ）。変換後の6が出ると勝敗逆転。命中判定でも条件に応じた能力とCriticalが発動する。']],
 ['ダメージ・回復',['通常攻撃は選んだ通常ダイス個数の攻撃値＋Critical等の加算－相手DF（最低0）。直接ダメージはDFを無視。回復は初期HPを超えても有効。','条件付き能力は発動元の基本SP順（同SPは上段、同段は白）。皇帝の回復はダメージ直後に割り込む。撃破された機体の未発動能力は失われる。']],
 ['騎の変形とFORM BREAK',['騎は攻撃側・防御側とも戦闘参加時に形態を抽選し、あいこの振り直しでは維持する。変形してもHPは変わらない。','弐式・参式でダメージを受けると、その形態は試合終了まで使用不能。即座に壱式へ戻り、残り2形態は5回ずつ、壱式のみなら10回に抽選を組み直す。回復しても復元しない。','能力ダメージによるFORM BREAKでは騎はその戦闘の通常攻撃を失い、相手が攻撃する。両者が同時にこの条件を満たせば通常攻撃なし。能力で撃破された場合も通常攻撃は行わない。']],
 ['ARENA',['PLAYER登録者はTEAM EDITで編成する（自動保存）。出撃準備をONにするとオンライン時に抽選対象になる。放送決定後に編成を編集したり離席したりしても、その試合は続く。','編成公開後の30秒間に勝敗予想が可能。CHIP・EXPECTはツァームドと共通。CHIPは1日50まで。的中すると使用分が戻り、使用数と同数のEXPECTを獲得。不的中なら使用分を失う。自分の出場試合には予想できない。','観戦だけすることも可能。予想の再受付はできない。NICEは1人2回、全員共通5秒間隔。CPU BATTLEには報酬がない。']]
];
