// Shared player-facing descriptions and permanent unlock thresholds.
// These are independent of the current challenge run and its ranking.
export const SPECIAL_INFO=Object.freeze(Object.fromEntries([
 ['GodEyez','ｺﾞｯﾄﾞｱｲｽﾞ','INMA',0,'HPが戦闘相手と同じか、それより低い時、ダイス対決で負けており、自分のすべての出目を⚀にすることで勝利またはあいこにできる場合に発動する。','自分のすべての出目を⚀に変える。'],
 ['Zero&Pain','ｾﾞﾛｱﾝﾄﾞﾍﾟｲﾝ','クル',8,'ファンブルしたターンに撃破されると発動する。','HP50で復活し、戦闘相手に50ダメージを与える。このダメージによるパイロット能力も発動する。'],
 ['ZechsFever','ｾﾞｸｽﾌｨｰﾊﾞｰ','アーキン',9,'HPが戦闘相手と同じか、それより低い時、ダイス対決で負けており、相手のすべての出目を⚅にすることで勝利またはあいこにできる場合に発動する。','相手のすべての出目を⚅に変える。'],
 ['Zhift','ｼﾌﾄ','ブル',10,'HPが戦闘相手と同じか、それより低い時、ダイス対決で負けていると発動する。','相手のダイスの個数に勝てる個数で自分だけ振り直す。振り直し前のクリティカルとアーツによる攻撃値加算は引き継がない。'],
 ['Anastasiz','ｱﾅｽﾀｼｽﾞ','皇帝',11,'撃破されたターン中に、自分のHPが実際に回復していた場合に発動する。','機体の初期HPで復活する。パイロットとSPモードは復活しない。'],
].map(([name,reading,pilot,stage,condition,effect])=>[name,Object.freeze({name,reading,title:name+'('+reading+')',intro:pilot+'による戦闘サポートシステム。',stage,condition,effect,common:'一戦中の発動回数に制限はない。'})])));
export function availableSpecials(clearedStage=0){
 return Object.values(SPECIAL_INFO).filter(info=>info.stage<=Math.max(0,clearedStage)).map(info=>info.name);
}
export function newlyUnlockedSpecials(before,after){
 const existing=new Set(availableSpecials(before));return availableSpecials(Math.max(before,after)).filter(name=>!existing.has(name));
}

// Explicit acquisition records are independent of legacy card and rank records.
export function ownedSpecials(values){
 return Object.keys(SPECIAL_INFO).filter(name=>name==='GodEyez'||Array.isArray(values)&&values.includes(name));
}
export function specialForStage(stage){
 return Object.values(SPECIAL_INFO).find(info=>info.stage>0&&info.stage===stage)?.name??null;
}
export function acquireStageSpecial(actor,stage){
 const name=specialForStage(stage),before=ownedSpecials(actor.brSpecials);
 if(!name||before.includes(name))return [];
 actor.brSpecials=ownedSpecials([...before,name]);
 return [name];
}
