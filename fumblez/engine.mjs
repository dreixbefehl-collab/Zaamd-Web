// Fumblez 4v4 rules, isolated from Zaamd state and network.
export const MACHINES = Object.freeze({
  knight:{hp:500,df:150,sp:3,attack:[250,300,350]},
  general:{hp:350,df:50,sp:8,attack:[250,300,350]},
  scholar:{hp:600,df:150,sp:1,attack:[250,300,350]},
  officer:{hp:400,df:100,sp:6,attack:[250,300,350]},
  emperor:{hp:400,df:50,sp:7,attack:[250,300,350]},
  guard:{hp:600,df:100,sp:2,attack:[250,300,350]},
  king:{hp:500,df:100,sp:4,attack:[250,300,350]},
  soldier:{hp:450,df:100,sp:5,attack:[250,300,350]}
});
export const PILOTS = Object.freeze(['bull','fan','oath','gil','emperor','shield','sword','cannon','arkin','ray','arts','jake']);
// Version 1 remains byte-for-byte deterministic for saved streaks and legacy broadcasts.
// Version 2 is opt-in until clients, entitlement checks and replay persistence are migrated.
export const EXPANSION_MACHINES=Object.freeze({
 army:{hp:550,df:150,sp:2,attack:[250,300,350]},
 spear:{hp:450,df:150,sp:4,attack:[250,300,350]},
 swift:{hp:350,df:150,sp:6,attack:[250,300,350]},
 advance:{hp:300,df:150,sp:7,attack:[250,300,350]},
 sub:{hp:400,df:150,sp:5,attack:[250,300,350]},
 fly:{hp:500,df:150,sp:6,attack:[250,250,250]},
 sky:{hp:550,df:150,sp:5,attack:[250,250,250]},
 first:{hp:400,df:150,sp:2,attack:[300,350,400]},
 second:{hp:350,df:100,sp:4,attack:[300,350,400]},
 castle:{hp:600,df:150,sp:4,attack:[250,250,250]},
 phantom:{hp:950,df:150,sp:1,attack:[50,100,400]}
});
export const EXPANSION_PILOTS=Object.freeze(['leader','mite','traam','mike','carly','lala','mirai','aude','anna_leen','codename1','kur']);
export const PILOT_VARIANTS=Object.freeze({bull_alt:'bull',emperor_alt:'emperor',arkin_alt:'arkin'});
export const pilotIdentity=id=>Object.hasOwn(PILOT_VARIANTS,id)?PILOT_VARIANTS[id]:id;
export const LOCKED_PILOTS=Object.freeze([...Object.keys(PILOT_VARIANTS),'kur']);
export const ALL_MACHINES=Object.freeze({...MACHINES,...EXPANSION_MACHINES});
export const ALL_PILOTS=Object.freeze([...PILOTS,...EXPANSION_PILOTS,...Object.keys(PILOT_VARIANTS)]);
export const EXPANSION_RULES_VERSION=2;
export const CUSTOM_RULES_VERSION=4;
export const PATCH_RULES_VERSION=5;
export const ORDERED_ZAR_RULES_VERSION=17;
export const FRONT_TARGET_RULES_VERSION=18;
export const ZAR_TRANSFER_RULES_VERSION=19;
// No ally is sacrificed. The recipient refreshes only its own non-ZAR patch.
export function restoredZarPatches(target){return target.patch&&target.patch!=='zar'?[target.patch]:[];}
// Positions remain fixed after destruction. Equal distances prefer the upper row.
export function frontTarget(slot,enemies){return enemies.filter(u=>u.hp>0).slice().sort((a,b)=>Math.abs(a.slot-slot)-Math.abs(b.slot-slot)||a.slot-b.slot)[0];}
export const PATCHES=Object.freeze({
 booster:{name:'BOOSTER',description:'最初の交戦で実効SP＋3（攻撃・回避共通）'},
 barrier:{name:'BARRIER',description:'最初の敵からのダメージを150軽減'},
 limit_break:{name:'LIMIT BREAK',description:'Criticalが出た攻撃の追加ダメージ＋100'},
 reboot:{name:'REBOOT',description:'Fumble時に1戦1回だけ振り直す'},
 berserker:{name:'BERSERKER',description:'HP100以下で攻撃＋150・SP＋3'},
 last_stand:{name:'LAST STAND',description:'1戦1回、致死ダメージをHP50で耐える'},
 revenge:{name:'REVENGE',description:'被弾後の次の攻撃＋50'},
 hunter:{name:'HUNTER',description:'HP100以下の敵に対し攻撃＋50・実効SP＋3'},
 combo:{name:'COMBO',description:'連続命中ごとに次の攻撃＋50（最大＋100）'},
 avenger:{name:'AVENGER',description:'撃破された味方1機ごとにSP＋1・攻撃＋50'},
 zar:{name:'ZAR',description:'神はただ一人。自軍最初の撃破で同装備の味方を犠牲に完全復活。攻撃＋150・SP＋5・初期HP＋200・DF250、騎の全形態復活'}
});
export const patchIds=(rulesVersion=5)=>Object.keys(PATCHES).filter(id=>id!=='zar'||rulesVersion>=11);
export const PATCH_PRICE=50,PATCH_LIMIT=4,PATCH_FREE=4;
const PATCH_V14=Object.freeze({"combo":"連続有効打ごとに次の攻撃＋100（上限なし）。交戦で有効打を出せなければリセット","hunter":"HP200以下の敵の最低HP・上段優先。対象との交戦で攻撃＋150・実効SP＋10、交戦ごとにFumbleを1回振り直す","berserker":"HP300以下で暴走：攻撃＋250・SP＋5、攻撃対象ランダム。回復しても解除されない","revenge":"敵の通常攻撃で実際に減ったHPを蓄積し、次の有効打に全加算して消費","limit_break":"Criticalの出目1個につき追加攻撃＋150","barrier":"敵の通常攻撃・バーンを累計500まで吸収（自傷除外）","booster":"敵の通常追加ロールを初回9個、2回目6個に強制。双方装備時は実効SP・上段・白優先","last_stand":"1戦1回、致死ダメージで改造済み初期HPの半分（50単位切り上げ）で復活。撃破扱いなし","reboot":"Fumble時に1戦2回まで振り直す","avenger":"味方の撃破ごとに攻撃＋100・SP＋3・機体DF＋50（最大4段階、機体DF250まで）","zar":"自軍初撃破で覚醒。最遠の生存味方1機を犠牲にパイロット継承・隣接共有。初期HP＋500・攻撃＋100・生贄の現在SPを加算（ACCEL・パッチ補正含む。実効SP補正を除く）・機体DF250、失った騎の形態は復活しない"});
export const patchDescription=(id,rulesVersion=5)=>rulesVersion>=25&&id==='avenger'?PATCH_V14.avenger.replace('機体DF250','機体DF300'):rulesVersion>=21&&id==='booster'?'ダイス勝負で負けた時、SP差やFumbleに関係なく敵に追加ロール9個を強制する（1戦2回まで）。勝利・あいこ時は温存。双方装備でも敗者だけ発動':rulesVersion>=21&&id==='zar'?patchDescription('zar',20).replace('と騎の変形使用権','と騎の変形状態'):rulesVersion>=20&&id==='zar'?patchDescription('zar',19).replace('装備機のパイロット能力を継承する。','装備機のパイロット能力を継承する。覚醒先の機体SPに装備機の改造済み初期SPを加算する（ACCEL・パッチ補正・パイロット補正は含まない）。'):rulesVersion>=19&&id==='zar'?'装備機が倒されると、指定した味方が覚醒。指定した味方の残存HPに装備機の改造済み初期HPの100％を加算し、装備機のパイロット能力を継承する。指定した味方が撃破済みなら、その味方がHP0から復活する。覚醒先自身のパッチ（ZAR除外）と騎の変形使用権をリセット。覚醒機はツァー装備機の位置へ移動し、元の位置は空く。他の味方は犠牲にならない。RAGE・ACCEL・コンボ等の蓄積はリセット。装備機が最後の生存機でも、ZARが未発動なら指定した味方が復活して戦闘続行。チーム1戦1回。':rulesVersion>=17&&id==='zar'?'装備機が撃破されると指定した別の味方が覚醒。生存味方の残存HPを集約し、装備機のパイロット能力と他の全10パッチを獲得。騎の変形使用権復活。最後の1機では不発、チーム1戦1回。':rulesVersion>=16&&id==='zar'?PATCH_V14.zar.replace('失った騎の形態は復活しない','騎の全形態復活（元の変形配分に戻る）'):rulesVersion>=15&&id==='booster'?'ダイス勝負で負けた時、SP差やFumbleに関係なく敵に初回9個・2回目6個の追加ロールを強制。勝利・あいこ時は温存。双方装備でも敗者だけ発動':rulesVersion>=14?PATCH_V14[id]:id==='zar'&&rulesVersion>=13?'自軍初撃破で覚醒。最遠の生存味方1機を犠牲にパイロット継承・隣接共有。初期HP＋100・攻撃＋100・SP＋3・機体DF250、騎の全形態復活':id==='avenger'&&rulesVersion>=11?'味方の撃破で攻撃＋50・SP＋1（最大4段階）。ZARの覚醒前・犠牲・再撃破も加算':id==='berserker'&&rulesVersion>=10?'HP200以下で暴走：攻撃＋150・SP＋3、攻撃対象ランダム。回復しても解除されない（戦闘終了まで）':id==='barrier'&&rulesVersion>=9?'敵からのダメージを累計150まで吸収（自傷を除く）':id==='booster'&&rulesVersion>=8?'実効SP＋3で命中・回避判定が有利になる時だけ発動（1戦1回）':id==='last_stand'&&rulesVersion>=6?'1戦1回、致死ダメージ（自傷含む）を受けるとHP150で復活。撃破扱いにはならない':PATCHES[id]?.description;
export function validatePatches(slots,{rulesVersion=1,allowPatches=false,ownedPatches=null}={}){
 const counts=Object.create(null);
 for(const s of slots){if(s.patch==null)continue;
  if(rulesVersion<PATCH_RULES_VERSION||!allowPatches||!s.machine||typeof s.patch!=='string'||!patchIds(rulesVersion).includes(s.patch))throw Error('invalid_patch');
  counts[s.patch]=(counts[s.patch]??0)+1;
  if(counts[s.patch]>PATCH_LIMIT||ownedPatches!==null&&counts[s.patch]>(ownedPatches[s.patch]??0))throw Error('unowned_patch');
 }
 return counts;
}
const royalMachines=['knight','king','emperor'];
const selfDamagePilots=new Set(EXPANSION_PILOTS);
export const KNIGHT_ATTACK = [[250,300,350],[350,300,250],[250,350,300]];
// For Knight, deltas follow the printed base attack (250/300/350), not dice count.
// Signed attack changes are measured in 50-point steps. HP/SP are increases
// only. Each point transferred must be paid for from the original attacks.
export function attackFloors(machine){
 const m=Object.hasOwn(ALL_MACHINES,machine)?ALL_MACHINES[machine]:null;
 if(!m)throw Error('invalid_machine');
 return machine==='knight'?KNIGHT_ATTACK[0].slice():m.attack.slice();
}
export const CUSTOM_ATTACK_CAP=400,CUSTOM_DF_CAP=250;
export const customizationDfCap=(rulesVersion=12)=>rulesVersion>=25?300:CUSTOM_DF_CAP;
export const customizationHpAllowed=(hp,rulesVersion=12)=>rulesVersion>=25||hp<=750;
// Negative attack deltas refund face value; positive deltas cost twice their value.
export function customizationBudget(c,rulesVersion=12){
 if(rulesVersion>=13)return -c.attack.reduce((n,v)=>n+v,0)-c.hp-c.sp*50-c.df;
 return -c.attack.reduce((n,v)=>n+(v>0?2*v:v),0)-c.hp*2-c.sp*100-c.df;
}
export function normalizeCustomization(machine,value,rulesVersion=12){
 if(value==null)return null;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==4||!['attack','hp','sp','df'].every(k=>Object.hasOwn(value,k)))throw Error('invalid_customization');
 const floors=attackFloors(machine),{attack,hp,sp,df}=value;
 if(!Array.isArray(attack)||attack.length!==3||!attack.every((n,i)=>Number.isSafeInteger(n)&&n%50===0&&n>=-floors[i]&&n<=CUSTOM_ATTACK_CAP-floors[i])||!Number.isSafeInteger(hp)||hp<0||!customizationHpAllowed(hp,rulesVersion)||hp%50!==0||!Number.isSafeInteger(sp)||sp<0||sp>15||!Number.isSafeInteger(df)||df<0||df%50!==0||df>customizationDfCap(rulesVersion)-ALL_MACHINES[machine].df)throw Error('invalid_customization');
 if(customizationBudget(value,rulesVersion)!==0)throw Error('invalid_customization_budget');
 return hp||sp||df||attack.some(Boolean)?{attack:attack.slice(),hp,sp,df}:null;
}
// Upgrade stored v4–v12 builds without reducing any configured stat.
 // Restore formerly sacrificed attack points with the new budget surplus.
 // Never use this helper to validate a newly submitted v13 build.
export function migrateCustomization(machine,value,rulesVersion=13){
 if(value==null)return null;
 try{return normalizeCustomization(machine,value,rulesVersion);}catch{}
 const old=normalizeCustomization(machine,value,12);
 if(!old)return null;
 const next={...old,attack:old.attack.slice()};
 let surplus=customizationBudget(next,13);
 const donors=[0,1,2].sort((a,b)=>next.attack[a]-next.attack[b]||a-b);
 for(const i of donors){const restore=Math.min(surplus,Math.max(0,-next.attack[i]));next.attack[i]+=restore;surplus-=restore;}
 return normalizeCustomization(machine,next,rulesVersion);
}
export function migrateStoredTeam(team,rulesVersion=13){
 return team.map(slot=>slot.customization!=null?{...slot,customization:migrateCustomization(slot.machine,slot.customization,rulesVersion)}:{...slot});
}
export function machineStats(unit,form=unit.form??1){
 const m=ALL_MACHINES[unit.machine],c=unit.customization;
 const attack=unit.machine==='knight'?KNIGHT_ATTACK[form-1]:m.attack;
 return {hp:m.hp+(c?.hp??0),df:m.df+(c?.df??0),sp:m.sp+(c?.sp??0)+(unit.inheritedMachineSP??0),attack:c?attack.map((n,i)=>n+c.attack[unit.machine==='knight'?KNIGHT_ATTACK[0].indexOf(n):i]):attack};
}
// Opt-in CPU setup: no changes to any existing rules-version replay.
// Use the exact same budget/caps as a player. Keep a viable primary attack.
export function cpuCustomization(machine,rng,{strong=false,diverse=false,rulesVersion=12}={}){
 const m=ALL_MACHINES[machine],base=attackFloors(machine);
 const roll=rng(),strengths=[['hp',m.hp/650],['df',m.df/150],['sp',m.sp/8]].sort((a,b)=>b[1]-a[1]);
 const type=roll<.5?strengths[0][0]:roll<.7?'attack':roll<.85?(rng()<.6?'df':'hp'):'sp';
 // v12: choose a viable primary before spending points, not always the printed maximum.
 const ranked=shuffle([0,1,2],rng);
 const primary=diverse?(ranked.find(i=>base[i]>=250)??ranked.sort((a,b)=>base[b]-base[a])[0]):ranked.sort((a,b)=>base[b]-base[a])[0];
 const c={attack:[0,0,0],hp:0,sp:0,df:0};
 const order=shuffle(['attack','hp','df','sp'].filter(k=>k!==type),rng);
 const steps=2+Math.floor(rng()*4);
 // A minority of builds may sacrifice all secondary attack power for specialization.
 const extreme=rng()<.25;
 function purchase(kind){
  const cost=rulesVersion>=13||kind==='df'?50:100;
  if(kind==='attack'&&base[primary]+c.attack[primary]+50>CUSTOM_ATTACK_CAP||kind==='df'&&m.df+c.df+50>customizationDfCap(rulesVersion)||kind==='hp'&&!customizationHpAllowed(c.hp+50,rulesVersion)||kind==='sp'&&c.sp>=15)return false;
  const donors=[0,1,2].filter(i=>i!==primary).sort((a,b)=>(base[a]+c.attack[a])-(base[b]+c.attack[b]));
  const available=i=>Math.max(0,base[i]+c.attack[i]-(extreme||machine==='phantom'?0:Math.min(100,base[i])));
  if(donors.reduce((n,i)=>n+available(i),0)<cost)return false;
  let left=cost;
  for(const i of donors){const take=Math.min(left,available(i));c.attack[i]-=take;left-=take;if(!left)break;}
  if(kind==='attack')c.attack[primary]+=50;else c[kind]+=kind==='sp'?1:50;
  return true;
 }
 // v7 flat attack machines always retain a real threat against high DF.
 if(strong&&base[primary]<300)purchase('attack');
 for(let i=0;i<steps;i++){
  const priorities=i===0||rng()<.75?[type,...order]:[...shuffle(order,rng),type];
  if(!priorities.some(purchase))break;
 }
 return normalizeCustomization(machine,c,rulesVersion);
}
// Choose strongest attack most often; equal attack values retain diversity.
export function cpuDiceAllocation(attacks,rng){
 const ranked=shuffle([0,1,2],rng).sort((a,b)=>attacks[b]-attacks[a]);
 // Choose once at setup, never in response to the opposing roll or team.
 // Some opponents are deliberately all-in on a single dice count.
 const weights=pick([[4,3,3],[5,3,2],[6,2,2],[6,3,1],[7,2,1],[8,2,0],[9,1,0],[10,0,0]],rng),out=[0,0,0];
 ranked.forEach((index,i)=>out[index]=weights[i]);return out;
}
// v7: never schedule a sacrificed attack just to fill a three-way allocation.
// The original 250 attack baseline is intentional: low donor attacks are not viable.
export function strongCpuDiceAllocation(attacks,rng){
 const ranked=shuffle([0,1,2],rng).sort((a,b)=>attacks[b]-attacks[a]);
 const floor=Math.min(250,attacks[ranked[0]]);
 const choices=ranked.filter(i=>attacks[i]>=floor);
 const gap=attacks[ranked[0]]-attacks[ranked[1]];
 const weights=choices.length===1?[10]:choices.length===2?pick(gap>=100?[[7,3],[8,2],[9,1],[10,0]]:[[6,4],[7,3],[8,2],[9,1],[10,0]],rng):pick(gap>=100?[[7,2,1],[8,1,1],[8,2,0],[9,1,0],[10,0,0]]:[[4,3,3],[5,3,2],[6,2,2],[6,3,1],[7,2,1],[8,2,0],[9,1,0],[10,0,0]],rng);
 const out=[0,0,0];choices.forEach((i,j)=>out[i]=weights[j]);return out;
}
// Team strategy is drawn once before combat. A shared order focuses fire;
// paired orders attack from two directions. Explicit practice orders win.
export function cpuTargetPlan(rng){
 const mode=Math.floor(rng()*3);
 if(mode===0)return Array(4).fill(null);
 const first=shuffle([0,1,2,3],rng);
 if(mode===1)return Array.from({length:4},()=>first.slice());
 const second=[first[1],first[0],first[3],first[2]];
 const group=shuffle([0,1,2,3],rng);
 return Array.from({length:4},(_,i)=>(group.indexOf(i)<2?first:second).slice());
}
// v23: choose the build and its dice plan before combat, using only our own team.
// DF reduces relative SP one point per 50 against a fixed 150-DF benchmark.
// Temporary ACCEL/HUNTER/AVENGER bonuses are deliberately not assumed.
export function cpuSpeedRating(unit,pilotSP=0,pilotDF=0){
 const m=machineStats(unit);return m.sp+pilotSP-Math.floor((m.df+pilotDF-150)/50);
}
function cpuSupport(team,i){
 const near=team.slice(Math.max(0,i-1),i+2);
 return {sp:near.reduce((n,u)=>n+(u.pilot==='leader'?2:u.pilot==='mite'?1:0),0),df:near.some(u=>u.pilot==='gil')?50:0};
}
export function tacticalCpuBuild(unit,rng,support={sp:0,df:0},rulesVersion=23){
 const base=attackFloors(unit.machine),m=ALL_MACHINES[unit.machine];
 const knight=unit.machine==='knight';
 // A one-die build has to earn its slot by investing in speed.
 const fast=cpuSpeedRating({...unit,customization:null},support.sp,support.df)>=5&&rng()<.45;
 const primary=knight?2:fast?0:(base[2]>=base[1]&&rng()<.7?2:1);
 const c={attack:[0,0,0],hp:0,sp:0,df:0};
 const donors=[0,1,2].filter(i=>i!==primary).sort((a,b)=>base[a]-base[b]);
 const retain=knight?100:0;
 const purchase=(kind)=>{
  if(kind==='attack'&&base[primary]+c.attack[primary]>=400||kind==='sp'&&c.sp>=15||kind==='df'&&m.df+c.df>=customizationDfCap(rulesVersion)||kind==='hp'&&!customizationHpAllowed(c.hp+50,rulesVersion))return false;
  if(donors.reduce((n,i)=>n+Math.max(0,base[i]+c.attack[i]-retain),0)<50)return false;
  const i=donors.find(i=>base[i]+c.attack[i]-retain>=50);
  if(i===undefined)return false;c.attack[i]-=50;
  if(kind==='attack')c.attack[primary]+=50;else c[kind]+=kind==='sp'?1:50;return true;
 };
 while(base[primary]+c.attack[primary]<350&&purchase('attack')){}
 if(fast){
  while(cpuSpeedRating({...unit,customization:c},support.sp,support.df)<12&&purchase('sp')){}
  while(purchase('attack')){}
  while(purchase('sp')){}
 }else{
  while(purchase('attack')){}
  const style=pick(['hp','df','sp'],rng);
  while(purchase(style)||purchase('hp')){}
 }
 return normalizeCustomization(unit.machine,c,rulesVersion);
}
export function tacticalCpuDice(unit,rng,support={sp:0,df:0},form=1){
 const attacks=machineStats(unit,form).attack;
 const speed=cpuSpeedRating(unit,support.sp,support.df);
 // One die is reserved for credible speed specialists; knight I only occurs
 // when not faster and knight III naturally favors two dice.
 const eligible=[0,1,2].filter(i=>i!==0||(speed>=11&&attacks[0]>=250&&(unit.machine!=='knight'||form===2)));
 const ranked=eligible.sort((a,b)=>attacks[b]-attacks[a]||b-a);
 const floor=Math.min(250,attacks[ranked[0]]);
 const choices=ranked.filter(i=>attacks[i]>=floor);
 if(choices.length===1){const out=[0,0,0];out[choices[0]]=10;return out;}
 const out=[0,0,0],top=choices[0],next=choices[1];
 // Prefer the stronger attack; for equal power, avoid unnecessary dice.
 const w=attacks[top]-attacks[next]>=100?pick([9,10],rng):pick([6,7,8,9,10],rng);
 out[top]=w;out[next]=10-w;return out;
}
export function enhanceCpuTeam(configs,slots,rng,{rulesVersion=6,manualSetup=false}={}){
 const allocate=rulesVersion>=7?strongCpuDiceAllocation:cpuDiceAllocation;
 const enhanced=configs.map((unit,i)=>{
  const support=rulesVersion>=23?cpuSupport(configs,i):null;
   const customization=rulesVersion>=23?tacticalCpuBuild(unit,rng,support,rulesVersion):cpuCustomization(unit.machine,rng,{strong:rulesVersion>=7,diverse:rulesVersion>=12,rulesVersion}),out={...unit,patch:pick(patchIds(rulesVersion),rng)};
  if(customization)out.customization=customization;else delete out.customization;
  // Only local CPU training opts into explicit per-slot equipment. Null means fixed stock/no patch.
  if(manualSetup&&slots[i]?.machine){
   if(Object.hasOwn(slots[i],'customization')){if(unit.customization)out.customization=unit.customization;else delete out.customization;}
   if(Object.hasOwn(slots[i],'patch')){if(unit.patch)out.patch=unit.patch;else delete out.patch;}
  }
  if(rulesVersion>=17){if(out.patch==='zar')out.zarTarget=normalizeZarTarget(manualSetup&&slots[i]?.zarTarget!=null?slots[i].zarTarget:null,i);else delete out.zarTarget;}
  // Explicit CPU training settings are kept; RANDOM uses the auto allocation.
  if(unit.machine==='knight'){
   out.formDice=Array.from({length:3},(_,j)=>slots[i]?.formDice?.[j]!=null?unit.formDice[j]:(rulesVersion>=23?tacticalCpuDice(out,rng,support,j+1):allocate(machineStats(out,j+1).attack,rng)));
  }else if(slots[i]?.dice==null)out.dice=rulesVersion>=23?tacticalCpuDice(out,rng,support):allocate(machineStats(out).attack,rng);
  return out;
 });
 if(rulesVersion>=7&&rulesVersion<18){const plan=cpuTargetPlan(rng);for(let i=0;i<enhanced.length;i++)if(slots[i]?.target==null)enhanced[i].target=plan[i];}
 return enhanced;
}
export function seededRandom(seed) {
  let n=seed>>>0;
  return ()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
const pick=(xs,rng)=>xs[Math.floor(rng()*xs.length)];
export function shuffle(xs,rng) {
  const a=xs.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
const compositions=[];
for(let a=0;a<=10;a++)for(let b=0;b<=10-a;b++)compositions.push([a,b,10-a-b]);
export function allocation(value,rng) {
  if(value==null)return pick(compositions,rng).slice();
  if(!Array.isArray(value)||value.length!==3||value.some(x=>!Number.isInteger(x)||x<0||x>10)||value.reduce((a,b)=>a+b,0)!==10)throw Error('invalid allocation');
  return value.slice();
}
export function cycle(counts,rng) {
  const bag=allocation(counts,rng).flatMap((n,i)=>Array(n).fill(i+1));
  let pending=[];
  return ()=>{if(!pending.length)pending=shuffle(bag,rng);return pending.pop();};
}
// A broken alternate form is permanently excluded; start a fresh ten-draw bag.
// Order contains each selected form once; form 1 is mandatory and is the fallback.
export function normalizeFormOrder(value,legacy=null,rng=null){
 if(value==null){
  if(legacy!=null){const a=allocation(legacy,()=>0);return [1,2,3].filter(f=>f===1||a[f-1]>0).sort((x,y)=>a[y-1]-a[x-1]||x-y);}
  return rng?shuffle([1,2,3],rng).filter(f=>f===1||rng()<0.7):[1];
 }
 if(!Array.isArray(value)||value.length<1||value.length>3||!value.includes(1)||new Set(value).size!==value.length||value.some(f=>![1,2,3].includes(f)))throw Error('invalid_form_order');
 return value.slice();
}
// v21: keep the legacy field for saved teams; both advanced forms are mandatory.
export function normalizeKnightPriority(value,legacy=null,rng=null){
 const order=value==null&&legacy==null?null:normalizeFormOrder(value,legacy);
 const preferred=order?.find(f=>f===2||f===3)??(rng&&rng()>=.5?3:2);
 return [preferred,preferred===2?3:2,1];
}
export function additionalHitDice(gap,rulesVersion){
 return gap<=0?0:gap<=3?3:rulesVersion>=21&&gap>=7?9:6;
}
export function knightCombatForm(ownSP,enemySP,previous,preferred){
 if(ownSP<=enemySP)return 1;
 return previous===2?3:previous===3?2:preferred===3?3:2;
}
export function normalizeZarTarget(value,slot){
 const n=value??(slot===0?1:0);
 if(!Number.isInteger(n)||n<0||n>3||n===slot)throw Error('invalid_zar_target');
 return n;
}
export function remainingFormAllocation(lost){
 return lost.length===0?null:[1,2,3].map(f=>lost.includes(f)?0:lost.length===1?5:10);
}
export function forcedAttackWinner(pair,broken){
 const a=broken.has(pair[0].id),b=broken.has(pair[1].id);
 return a&&b?null:a?1:b?0:undefined;
}
export const cardLimit=(key,id,rulesVersion=1)=>key==='machine'?(['soldier','guard'].includes(id)?3:rulesVersion>=2&&royalMachines.includes(id)?(rulesVersion>=24?3:2):1):1;
export function validCardCounts(values,key,rulesVersion=1){
  const counts=new Map();
  for(const id of values){const identity=rulesVersion>=2&&key==='pilot'?pilotIdentity(id):id;const n=(counts.get(identity)??0)+1;if(n>cardLimit(key,id,rulesVersion))return false;counts.set(identity,n);}
  return rulesVersion!==2||key!=='machine'||royalMachines.filter(id=>(counts.get(id)??0)>1).length<=1;
}
function completeField(slots,key,choices,rng,rulesVersion=1) {
  if(rulesVersion>=2){
    const fixed=slots.map(s=>s[key]).filter(v=>v!=null);
    if(fixed.some(v=>!choices.includes(v))||!validCardCounts(fixed,key,rulesVersion))throw Error('invalid or duplicate '+key);
    const bag=shuffle(choices.flatMap(x=>Array(cardLimit(key,x,rulesVersion)).fill(x)),rng),selected=fixed.slice();
    return slots.map(s=>{if(s[key]!=null)return s[key];while(bag.length){const id=bag.pop();if(validCardCounts([...selected,id],key,rulesVersion)){selected.push(id);return id;}}throw Error('insufficient '+key+' choices');});
  }
  const fixed=slots.map(s=>s[key]).filter(v=>v!=null);
  if(fixed.some(v=>!choices.includes(v))||!validCardCounts(fixed,key))throw Error('invalid or duplicate '+key);
  const available=shuffle(choices.flatMap(x=>Array(cardLimit(key,x)-fixed.filter(v=>v===x).length).fill(x)),rng);
  return slots.map(s=>s[key]??available.pop());
}
export function completeTeam(input=[],rng=Math.random,{rulesVersion=1,allowedPilots=null,allowCustomization=false,allowPatches=false,ownedPatches=null}={}) {
  if(![1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26].includes(rulesVersion))throw Error('invalid rules version');
  if(!Array.isArray(input)||input.length>4)throw Error('invalid team');
  const slots=Array.from({length:4},(_,i)=>input[i]??{});
  validatePatches(slots,{rulesVersion,allowPatches,ownedPatches});
  const machines=completeField(slots,'machine',Object.keys(rulesVersion>=2?ALL_MACHINES:MACHINES),rng,rulesVersion);
  const choices=rulesVersion>=2?ALL_PILOTS:PILOTS;
  const pilots=completeField(slots,'pilot',allowedPilots===null?choices:choices.filter(id=>allowedPilots.includes(id)),rng,rulesVersion);
  return slots.map((s,i)=>{
    const machine=machines[i],pilot=pilots[i],target=rulesVersion>=18?null:s.target??null;
    if(target!==null&&(!Array.isArray(target)||target.length!==4||new Set(target).size!==4||target.some(n=>!Number.isInteger(n)||n<0||n>3)))throw Error('invalid target priority');
    if(s.customization!=null&&(rulesVersion<CUSTOM_RULES_VERSION||!allowCustomization||s.machine==null))throw Error('invalid_customization');
    const customization=normalizeCustomization(machine,s.customization,rulesVersion);
    return {machine,pilot,target:target?.slice()??null,...(customization?{customization}:{}),...(s.patch?{patch:s.patch}:{}),...(rulesVersion>=17&&s.patch==='zar'?{zarTarget:normalizeZarTarget(s.zarTarget,i)}:{}),...(rulesVersion>=17&&machine==='knight'?{formOrder:rulesVersion>=21?normalizeKnightPriority(s.formOrder,s.forms,s.machine==null?rng:null):normalizeFormOrder(s.formOrder,s.forms,rng)}:{}),
      ...(machine==='knight'?{forms:allocation(s.forms,rng),formDice:Array.from({length:3},(_,j)=>allocation(s.formDice?.[j],rng))}:{dice:allocation(s.dice,rng)})};
  });
}
export const priority=(a,b)=>machineStats(b).sp-machineStats(a).sp||a.slot-b.slot||(a.side==='white'?0:1)-(b.side==='white'?0:1);
export function sources(team,slot) {return team.filter(u=>u.hp>0&&Math.abs(u.slot-slot)<=1).sort(priority);}
const has=(xs,p)=>xs.some(u=>pilotIdentity(u.pilot)===p);
export function effectiveSP(a,b,aDF,bDF) {
  return [machineStats(a).sp+Math.max(0,Math.floor((bDF-aDF)/50)),machineStats(b).sp+Math.max(0,Math.floor((aDF-bDF)/50))];
}
const duplicate=xs=>new Set(xs).size!==xs.length;
const count=(xs,n)=>xs.filter(x=>x===n).length;
const sum=xs=>xs.reduce((a,b)=>a+b,0);
export function transform(raw,own,enemy) {
  if(!duplicate(raw))return raw.slice();
  return raw.map(n=>n===6&&has(own,'arkin')?1:n===1&&has(enemy,'fan')?6:n);
}
// index 0/1 wins; null means reroll. Sword trigger is wider than a true tie.
export function judge(a,b,rulesVersion=12) {
  const af=a.includes(6),bf=b.includes(6);
  if(af!==bf)return {winner:af?1:0,sword:false,fumble:true};
  if(af&&bf)return {winner:null,sword:true,fumble:false};
  if(a.length===b.length)return {winner:sum(a)===sum(b)?null:sum(a)<sum(b)?0:1,sword:true,fumble:false};
  if(rulesVersion>=13)return {winner:a.length>b.length?0:1,sword:false,fumble:false};
  return {winner:(a.length===3&&b.length===2)||(a.length===2&&b.length===1)||(a.length===1&&b.length===3)?0:1,sword:false,fumble:false};
}
// v8: use the once-per-battle boost only when it changes the required hit-check dice.
export function beneficialBoosters(sp,winner,available,rulesVersion=12){
 if(rulesVersion>=13){const adjusted=sp.slice(),loser=1-winner,activated=[];const tier=gap=>gap<=0?0:gap<=3?3:6;let gap=adjusted[loser]-adjusted[winner];if(available[loser]&&tier(gap+3)>tier(gap)){adjusted[loser]+=3;gap+=3;activated.push(loser);}if(available[winner]&&tier(gap-3)<tier(gap)){adjusted[winner]+=3;activated.push(winner);}return {sp:adjusted,activated};}
 const adjusted=sp.slice(),loser=1-winner,activated=[];
 const extra=()=>Math.max(0,adjusted[loser]-adjusted[winner]);
 if(available[loser]&&adjusted[loser]+3>adjusted[winner]){
  adjusted[loser]+=3;activated.push(loser);
 }
 // The roll winner can counter an opposing boost, but never boosts an already safe hit.
 if(available[winner]&&extra()>0){adjusted[winner]+=3;activated.push(winner);}
 return {sp:adjusted,activated};
}
export function simulate(blackInput=[],whiteInput=[],{seed=1,maxRounds=500,maxRerolls=200,rulesVersion=1,blackAllowedPilots=null,whiteAllowedPilots=null,blackAllowCustomization=false,whiteAllowCustomization=false,blackAllowPatches=false,whiteAllowPatches=false,blackAutoCustomize=false,blackManualSetup=false}={}) {
  const expanded=rulesVersion>=2;
  const rng=seededRandom(seed),events=[];
  // v6: both sides use the same algorithm and independent setup streams.
  // Preserve the original shared sequence for all saved v1–v5 battles.
  const setupRng=side=>rulesVersion>=6?seededRandom(seed^(side==='black'?0x7f4a7c15:0x3c6ef372)):rng;
  const configs={black:completeTeam(blackInput,setupRng('black'),{rulesVersion,allowedPilots:blackAllowedPilots,allowCustomization:blackAllowCustomization,allowPatches:blackAllowPatches}),white:completeTeam(whiteInput,setupRng('white'),{rulesVersion,allowedPilots:whiteAllowedPilots,allowCustomization:whiteAllowCustomization,allowPatches:whiteAllowPatches})};
  if(blackAutoCustomize){if(rulesVersion<6)throw Error('invalid_cpu_upgrade_version');configs.black=enhanceCpuTeam(configs.black,blackInput,seededRandom(seed^0x6a09e667),{rulesVersion,manualSetup:blackManualSetup&&rulesVersion>=9});}
  // Identical independent dice-choice streams on both sides, with distinct seeds.
  // Neither side adapts its counts to the other's rolls; face rolls use the same combat RNG.
  const choiceRng=(side,slot,channel)=>rulesVersion>=6?seededRandom((seed^0x9e3779b9^(side==='black'?0x243f6a88:0x13198a2e)^Math.imul(slot+1,0x85ebca6b)^Math.imul(channel+1,0xc2b2ae35))>>>0):rng;
  const teams={};
  for(const side of ['black','white'])teams[side]=configs[side].map((c,slot)=>({...c,side,slot,id:side+':'+slot,hp:machineStats(c).hp,form:1,lostForms:[],
    draw:c.machine==='knight'?c.formDice.map((x,j)=>cycle(x,choiceRng(side,slot,j))):[cycle(c.dice,choiceRng(side,slot,0))],
    drawForm:c.machine==='knight'?cycle(c.forms,choiceRng(side,slot,3)):null}));
  const all=[...teams.black,...teams.white],order=all.slice().sort(priority);
  const patched=rulesVersion>=5&&all.some(u=>u.patch);
  const patchState=new Map(all.map(u=>[u.id,{used:false,revenge:false,combo:0,barrierRemaining:rulesVersion>=14?500:150,uses:0,hunterUsed:false}]));
  const ps=u=>patchState.get(u.id);
  const v17=rulesVersion>=17;let awakenEpoch=0;
  if(v17)for(const u of all){Object.assign(ps(u),{rebootUses:0,boosterUses:0,lastUsed:false,barrierUsed:false});u.formIndex=0;u.epoch=0;}
  const v15=rulesVersion>=15,v14=rulesVersion>=14,modern=rulesVersion>=13,rageOf=u=>u.rage??0,accel=u=>u.accel??0;
  if(modern)for(const u of all){u.rage=0;u.accel=0;}
  const isPatch=(u,p)=>patched&&(rulesVersion>=19&&ps(u).awakened?ps(u).inheritedPatches.includes(p):u.patch===p||(v17&&ps(u).awakened&&p!=='zar'));
  const rebootUses=u=>v17?ps(u).rebootUses:ps(u).uses;
  const boosterUses=u=>v17?ps(u).boosterUses:ps(u).uses;
  const spendReboot=u=>v17?ps(u).rebootUses++:ps(u).uses++;
  const spendBooster=u=>v17?ps(u).boosterUses++:ps(u).uses++;
  const defeats=new Map(all.map(u=>[u.id,0])),firstDefeat=new Set();
  const lostAllies=u=>rulesVersion>=11?Math.min(4,teams[u.side].filter(x=>x!==u).reduce((n,x)=>n+defeats.get(x.id),0)):teams[u.side].filter(x=>x.hp<=0).length;
  const berserk=u=>isPatch(u,'berserker')&&u.hp>0&&(rulesVersion>=10?ps(u).berserk===true:u.hp<=100);
  const avenger=u=>isPatch(u,'avenger')?lostAllies(u):0;
  const speedDelta=u=>(berserk(u)?(v14?5:3):0)+avenger(u)*(v14?3:1)+(ps(u).zar?(v14?ps(u).zarSp??0:modern?3:5):0);
  const patchPriority=(a,b)=>machineStats(b).sp+speedDelta(b)+accel(b)-machineStats(a).sp-speedDelta(a)-accel(a)||a.slot-b.slot||(a.side==='white'?0:1)-(b.side==='white'?0:1);
  const booster=new Set();
  const emit=(type,data={})=>events.push({type,...data});
  const inherited=new Map();
  const active=u=>{const src=sources(teams[u.side],u.slot);if(!modern)return src;for(const x of src.slice()){const v=inherited.get(x.id);if(v)src.push(v);}return src.sort(priority);};
  const alive=u=>u.hp>0;
  const df=u=>(ps(u).zar?250:v14?Math.min(customizationDfCap(rulesVersion),machineStats(u).df+avenger(u)*50):machineStats(u).df)+(has(active(u),'gil')?50:0);
  const hunter=(u,v)=>isPatch(u,'hunter')&&v.hp<=(v14?200:100);
  const hunterSP=(u,v)=>hunter(u,v)?(v14?10:3):0;
  const traamSource=u=>active(u).find(x=>x.pilot==='traam');
  const traamBonus=new Map();
  if(expanded)for(const u of all)if(has(active(u),'traam')){u.hp+=50;if(modern)traamBonus.set(u.id,traamSource(u));}
  let decidedWinner=null;
  const result=()=>decidedWinner??(!teams.black.some(alive)?'white':!teams.white.some(alive)?'black':null);
  const bonusSP=u=>expanded?active(u).reduce((n,x)=>n+(x.pilot==='leader'?2:x.pilot==='mite'?1:0),0):0;
  const heal=(u,n,source)=>{if(!alive(u)||n<=0)return;const before=u.hp;u.hp+=n;emit('heal',{unit:u.id,source:source.id,amount:u.hp-before,hp:u.hp});};
  const firePatch=(u,extra={},effect=u.patch)=>emit('patch',{unit:u.id,patch:v17?effect:u.patch,...extra});
  if(v14)for(const u of all)if(isPatch(u,'berserker')&&alive(u)&&u.hp<=300){ps(u).berserk=true;firePatch(u,{berserkStarted:true,hp:u.hp,attack:250,sp:5});}
  const brokenInDuel=new Set();
  let syncingTraam=false;
  const syncTraam=()=>{
    if(!modern||syncingTraam)return;
    syncingTraam=true;
    try{
      // ZAR/LAST STAND revivals are atomic: a surviving TRAAM source never
      // removes or grants the same neighbor's HP bonus during awakening.
      // Resolve changes after a complete defeat/awakening, then repeat for chains.
      for(;;){
        let changed=false;
        for(const u of all){
          if(!alive(u)){traamBonus.delete(u.id);continue;}
          const prior=traamBonus.get(u.id),next=traamSource(u);
          if(prior&&next){traamBonus.set(u.id,next);continue;}
          if(!prior&&!next)continue;
          changed=true;
          if(next){traamBonus.set(u.id,next);heal(u,50,next);}
          else{traamBonus.delete(u.id);damage(u,u,50,prior,'traam-loss');}
          break;
        }
        if(!changed)break;
      }
    }finally{syncingTraam=false;}
  };
  const damage=(from,to,n,source,kind)=>{
    if(!alive(from)||!alive(to)||n<=0)return;
    const before=to.hp;
    if(from!==to&&isPatch(to,'barrier')&&!(v17?ps(to).barrierUsed:ps(to).used)&&(!v14||kind==='normal'||kind==='ability')){
      const state=ps(to),reduction=Math.min(rulesVersion>=9?state.barrierRemaining:150,n);n-=reduction;
      if(rulesVersion>=9){state.barrierRemaining-=reduction;state[v17?'barrierUsed':'used']=state.barrierRemaining===0;firePatch(to,{reduction,remaining:state.barrierRemaining},'barrier');}
      else{state.used=true;firePatch(to,{reduction});}
      if(n<=0)return;
    }
    const revive=rulesVersion>=6&&isPatch(to,'last_stand')&&!(v17?ps(to).lastUsed:ps(to).used)&&n>=before;
    if(!revive&&isPatch(to,'last_stand')&&!(v17?ps(to).lastUsed:ps(to).used)&&n>=before){ps(to).used=true;n=Math.max(0,before-50);firePatch(to,{hp:50});if(n<=0)return;}
    to.hp=Math.max(0,to.hp-n);
    if(from!==to&&isPatch(to,'revenge')){if(v14){if(kind==='normal')ps(to).revenge=(ps(to).revenge||0)+before-to.hp;}else ps(to).revenge=true;}
    emit('damage',{from:from.id,to:to.id,source:source?.id??null,kind,amount:before-to.hp,hp:to.hp,...(expanded?{resolvedAmount:n}:{})});
    if(modern&&kind==='ability'&&before>to.hp){const gain=before-to.hp;to.rage+=gain;emit('rage-gain',{unit:to.id,gain,rage:to.rage,self:from===to});}
    if(rulesVersion>=10&&isPatch(to,'berserker')&&to.hp>0&&to.hp<=(v14?300:200)&&!ps(to).berserk){ps(to).berserk=true;firePatch(to,{berserkStarted:true,hp:to.hp,attack:v14?250:150,sp:v14?5:3},'berserker');}
    // Resolve the lethal hit and revival atomically before any destruction or ally count.
    if(revive){ps(to)[v17?'lastUsed':'used']=true;to.hp=v14?Math.ceil(machineStats(to).hp/100)*50:150;firePatch(to,{hp:to.hp,revived:true},'last_stand');}
    if(!v17&&to.machine==='knight'&&to.form!==1&&(!expanded||kind==='normal')){
      const lost=to.form;to.lostForms.push(lost);to.form=1;
      const allocation=remainingFormAllocation(to.lostForms);
      to.drawForm=cycle(allocation,choiceRng(to.side,to.slot,3+to.lostForms.length));
      if(kind==='ability')brokenInDuel.add(to.id);
      emit('form-break',{unit:to.id,lost,form:1,lostForms:to.lostForms.slice(),allocation,kind,source:source?.id??null});
    }
    if(rulesVersion>=11&&!alive(to)){
      defeats.set(to.id,defeats.get(to.id)+1);
      if(v17){
        if(!firstDefeat.has(to.side)&&to.patch==='zar'&&(rulesVersion>=19||teams[to.side].some(alive))){
          firstDefeat.add(to.side);awakenEpoch++;
          const target=teams[to.side][normalizeZarTarget(to.zarTarget,to.slot)];
          const sacrificed=rulesVersion>=19?[]:teams[to.side].filter(x=>x!==target&&alive(x));
          const hpAdded=rulesVersion>=19?machineStats(to).hp:0;
          const spAdded=rulesVersion>=20?machineStats(to).sp:0;
          const fromSlot=target.slot,toSlot=to.slot;
          const hp=target.hp+sacrificed.reduce((n,x)=>n+x.hp,0)+hpAdded;
          const inheritedPatches=rulesVersion>=19?restoredZarPatches(target):null;
          if(hp<=0)throw Error('invalid awakening hp');
          for(const ally of sacrificed){ally.hp=0;defeats.set(ally.id,defeats.get(ally.id)+1);}
          target.hp=hp;if(rulesVersion>=20)target.inheritedMachineSP=spAdded;target.form=1;target.lostForms=[];target.formIndex=0;target.epoch++;target.rage=0;target.accel=0;
          Object.assign(ps(target),{awakened:true,used:false,revenge:0,combo:0,barrierRemaining:500,uses:0,hunterUsed:false,rebootUses:0,boosterUses:0,lastUsed:false,barrierUsed:false,berserk:hp<=300&&(inheritedPatches===null||inheritedPatches.includes('berserker')),...(inheritedPatches===null?{}:{inheritedPatches})});
          // Keep identities and configured indices stable; only swap board positions.
          if(rulesVersion>=19){target.slot=toSlot;to.slot=fromSlot;}
          const virtual={...target,id:to.id,pilot:to.pilot,get hp(){return target.hp;}};
          inherited.set(target.id,virtual);brokenInDuel.delete(target.id);
          // v19 has surviving neighbors: let syncTraam reconcile the real before/after aura.
          if(rulesVersion<19){traamBonus.delete(target.id);const source=traamSource(target);if(source)traamBonus.set(target.id,source);}
          emit('patch',{unit:target.id,patch:'zar',zar:true,awakened:true,revived:true,hp,trigger:to.id,berserkStarted:hp<=300&&(inheritedPatches===null||inheritedPatches.includes('berserker')),...(inheritedPatches===null?{}:{inheritedPatches:inheritedPatches.slice(),hpAdded,fromSlot,toSlot}),...(rulesVersion>=20?{spAdded}:{}),inherited:to.pilot,inheritedSource:to.id,form:1,lostForms:[],sacrificed:sacrificed.map(x=>x.id)});
          for(const ally of sacrificed)emit('destroy',{unit:ally.id,sacrifice:true});
        }
      }else if(!firstDefeat.has(to.side)){
        firstDefeat.add(to.side);
        if(isPatch(to,'zar')){
          ps(to).zar=true;to.hp=machineStats(to).hp+(v14?500:modern?100:200);to.form=1;if(rulesVersion<14||rulesVersion>=16)to.lostForms=[];
          if(to.machine==='knight'&&(rulesVersion<14||rulesVersion>=16))to.drawForm=cycle(configs[to.side][to.slot].forms,choiceRng(to.side,to.slot,99));
          brokenInDuel.delete(to.id);
          const sacrificed=modern?teams[to.side].filter(x=>x!==to&&alive(x)).sort((a,b)=>Math.abs(b.slot-to.slot)-Math.abs(a.slot-to.slot)).slice(0,1):teams[to.side].filter(x=>x!==to&&alive(x)&&isPatch(x,'zar'));
          // Snapshot the donor's action-order SP before sacrifice; the first defeat
          // has already been counted for AVENGER. Pair-only bonuses are excluded.
          if(v14){const donor=sacrificed[0];ps(to).zarSp=donor?machineStats(donor).sp+speedDelta(donor)+accel(donor):0;}
          for(const ally of sacrificed){if(modern){const virtual={...to,id:ally.id,pilot:ally.pilot,get hp(){return to.hp;}};inherited.set(to.id,virtual);}ally.hp=0;defeats.set(ally.id,defeats.get(ally.id)+1);}
          if(modern){const source=traamSource(to);if(source){to.hp+=50;traamBonus.set(to.id,source);}else traamBonus.delete(to.id);}
          firePatch(to,{zar:true,revived:true,hp:to.hp,attack:modern?100:150,sp:v14?ps(to).zarSp:modern?3:5,...(v14?{sacrificeSP:ps(to).zarSp}:{}),df:250,form:1,lostForms:to.lostForms.slice(),sacrificed:sacrificed.map(x=>x.id),...(modern?{inherited:sacrificed[0]?.pilot??null}:{})});
          for(const ally of sacrificed)emit('destroy',{unit:ally.id,sacrifice:true});
        }
      }
    }
    if(!alive(to)){
      emit('destroy',{unit:to.id});
      if(expanded&&!decidedWinner&&!teams[to.side].some(alive))decidedWinner=to.side==='black'?'white':'black';
    }
    if(modern)syncTraam();
    if(expanded){
      if(from.id===to.id||v17&&!alive(from))return true; // Self damage never triggers healing for damage to an opponent.
      for(const e of active(from).filter(u=>['emperor','codename1'].includes(pilotIdentity(u.pilot)))){
        emit('ability',{source:e.id,unit:from.id,pilot:e.pilot,interrupt:true});heal(from,pilotIdentity(e.pilot)==='emperor'?50:100,e);
      }
      if(kind==='normal'&&alive(to)&&alive(from)){
        const mirai=active(to).find(u=>u.pilot==='mirai');
        if(mirai){emit('ability',{source:mirai.id,unit:to.id,pilot:mirai.pilot,interrupt:true});damage(to,from,50,mirai,'ability');}
      }
    }else{
      const e=active(from).find(u=>u.pilot==='emperor');
      if(e){emit('ability',{source:e.id,unit:from.id,pilot:'emperor',interrupt:true});heal(from,50,e);}
    }
    return true;
  };
  const roll=n=>Array.from({length:n},()=>1+Math.floor(rng()*6));
  const combatSP=(u,v)=>{const sp=effectiveSP(u,v,df(u),df(v));return [sp[0]+accel(u)+bonusSP(u)+speedDelta(u)+hunterSP(u,v),sp[1]+accel(v)+bonusSP(v)+speedDelta(v)+hunterSP(v,u)];};
  const form=(u,enemy)=>{if(u.drawForm){const sp=rulesVersion>=22?combatSP(u,enemy):null;const next=rulesVersion>=21?knightCombatForm(sp?sp[0]:machineStats(u).sp+accel(u)+speedDelta(u),sp?sp[1]:machineStats(enemy).sp+accel(enemy)+speedDelta(enemy),u.form,u.formOrder[0]):v17?(u.formOrder[u.formIndex++]??1):u.drawForm();if(next!==u.form){u.form=next;emit('form',{unit:u.id,form:next});}}};
  const draw=u=>u.draw[u.machine==='knight'?u.form-1:0]();
  const rollEffects=(pair,raw,bonus,additional=false,criticals=null)=>{
    const [a,b]=pair, present=raw.map(x=>x!==null);
    let values=raw.map((x,i)=>x===null?null:transform(x,active(pair[i]),active(pair[1-i])));
    const rebootIndices=patched?[0,1].filter(i=>values[i]?.includes(6)&&(isPatch(pair[i],'reboot')&&(v14?rebootUses(pair[i])<2:!ps(pair[i]).used)||v14&&hunter(pair[i],pair[1-i])&&!ps(pair[i]).hunterUsed)):[];
    if(rebootIndices.length){
     emit('roll',{units:pair.map(u=>u.id),raw:raw.map(row=>row?.slice()??null),values:values.map(row=>row?.slice()??null),additional,discarded:true});
     for(const i of rebootIndices){const effect=isPatch(pair[i],'reboot')&&(!v17||rebootUses(pair[i])<2)?'reboot':'hunter';if(v14){if(effect==='reboot')spendReboot(pair[i]);else ps(pair[i]).hunterUsed=true;}else ps(pair[i]).used=true;firePatch(pair[i],{discarded:raw[i].slice(),additional},effect);raw[i]=roll(raw[i].length);values[i]=transform(raw[i],active(pair[i]),active(pair[1-i]));}
    }
    emit('roll',{units:pair.map(u=>u.id),raw,values,additional,...(rebootIndices.length?{rerolled:rebootIndices}:{})});
    // Conversion triggers use the original faces, never an already converted face.
    const conversions=[];
    for(let i=0;i<2;i++){
      if(raw[i]===null||!duplicate(raw[i]))continue;
      for(const [p,owner,from,to] of [['arkin',i,6,1],['fan',1-i,1,6]]){
        const source=active(pair[owner]).find(u=>pilotIdentity(u.pilot)===p);
        const indices=raw[i].flatMap((n,j)=>n===from?[j]:[]);
        if(source&&indices.length)conversions.push({source,owner,i,from,to,indices});
      }
    }
    conversions.sort((x,y)=>priority(x.source,y.source));
    for(const c of conversions)emit('conversion',{source:c.source.id,pilot:c.source.pilot,unit:pair[c.owner].id,target:pair[c.i].id,indices:c.indices,from:c.from,to:c.to});
    if(rulesVersion>=26)for(let i=0;i<2;i++){const gain=50*count(values[i]??[],6);if(gain){const u=pair[i];u.fumble=(u.fumble??0)+gain;emit('fumble-gain',{unit:u.id,gain,fumble:u.fumble,additional});}}
    const j=additional?null:judge(...values,rulesVersion);
    if(j)emit('judge',{units:pair.map(u=>u.id),...j});
    for(let i=0;i<2;i++)if(present[i]){const ones=count(values[i],1);bonus[i]+=ones*50;if(criticals)criticals[i]+=ones;}
    const effectEpoch=awakenEpoch;
    const pending=pair.flatMap((u,i)=>active(u).map(source=>({source,i}))).sort((x,y)=>priority(x.source,y.source));
    for(const {source,i} of pending){
      if(v17&&awakenEpoch!==effectEpoch)break;
      const u=pair[i],v=pair[1-i],own=values[i],other=values[1-i];
      if(!alive(u)||!alive(v)||!alive(source)||!active(u).includes(source))continue;
      const p=pilotIdentity(source.pilot);
      if(expanded&&selfDamagePilots.has(p)){
        const hit=p==='carly'&&other?.includes(6)||p==='anna_leen'&&own?.includes(6)||p==='lala'&&j?.sword;
        const kurHit=p==='kur'&&(own?.includes(1)||other?.includes(1));
        if(hit||kurHit){emit('ability',{source:source.id,unit:u.id,pilot:source.pilot});damage(u,v,hit?100:50,source,'ability');}
        if(v17&&awakenEpoch!==effectEpoch)break;
        // Finish this card's remaining printed effects even if the opponent just died.
        if(own?.includes(6)&&alive(u)){emit('ability',{source:source.id,unit:u.id,pilot:source.pilot});damage(u,u,50,source,'ability');}
        continue;
      }
      let action=null;
      if(p==='arts'&&own&&count(own,1))action=()=>{bonus[i]+=50*count(own,1);};
      if(p==='oath'&&own&&count(own,6))action=()=>heal(u,50*count(own,6),source);
      if(p==='jake'&&own&&count(own,1))action=()=>heal(u,50*count(own,1),source);
      if((p==='shield'&&own?.includes(6))||(p==='cannon'&&other?.includes(6))||(p==='ray'&&other&&duplicate(other))||(p==='sword'&&j?.sword))action=()=>damage(u,v,50,source,'ability');
      if(action){emit('ability',{source:source.id,unit:u.id,pilot:p});action();}
    }
    return {values,j};
  };
  let unresolved=null,round=0;
  outer:for(round=1;round<=maxRounds&&!result();round++){
    const remaining=modern?all.slice():patched?all.slice().sort(patchPriority):order.slice();
    while(remaining.length){
      if(modern)remaining.sort(patchPriority);
      const a=remaining.shift();
      if(!alive(a))continue;
      const enemies=teams[a.side==='black'?'white':'black'].filter(alive);
      if(!enemies.length)break outer;
      const hunted=v14&&isPatch(a,'hunter')?enemies.filter(u=>u.hp<=200).sort((x,y)=>x.hp-y.hp||x.slot-y.slot)[0]:null;
      const b=hunted??(rulesVersion>=18?berserk(a)?pick(enemies,rng):frontTarget(a.slot,enemies):(a.target&&!(rulesVersion>=10&&berserk(a))?a.target.map(s=>enemies.find(u=>u.slot===s)).find(Boolean):pick(enemies,rng)));
      // Lock action count and target at the start of the chain. No recursive bonus.
      let actions=1;
      if(modern){const as=effectiveSP(a,b,df(a),df(b));as[0]+=accel(a)+bonusSP(a)+speedDelta(a)+hunterSP(a,b);as[1]+=accel(b)+bonusSP(b)+speedDelta(b)+hunterSP(b,a);const gap=as[0]-as[1];actions=gap<=0?1:gap<=3?2:3;}
      for(let step=0;step<actions&&(step===0||alive(a)&&alive(b));step++){
      emit('duel',{attacker:a.id,defender:b.id,round,...(modern?{step,actions}:{})});
      brokenInDuel.clear();if(v14)for(const u of [a,b])ps(u).hunterUsed=false;form(a,b);form(b,a);
      const duelEpoch=awakenEpoch,chosen=v17&&rulesVersion<21?[a,b].map(u=>({u,form:u.form,epoch:u.epoch})):[];
      booster.clear();for(const u of [a,b])if(rulesVersion<8&&isPatch(u,'booster')&&!ps(u).used){ps(u).used=true;booster.add(u.id);firePatch(u,{sp:3});}
      let resolved=false,hitBy=null;
      for(let retry=0;retry<maxRerolls;retry++){
        const pair=[a,b],sizes=pair.map(draw),bonus=[0,0],criticals=v14?[0,0]:null;
        const {j}=rollEffects(pair,sizes.map(roll),bonus,false,criticals);
        if(!alive(a)||!alive(b)||v17&&awakenEpoch!==duelEpoch){resolved=true;break;}
        const forced=forcedAttackWinner(pair,brokenInDuel);
        if(forced===null){emit('form-clash',{units:pair.map(u=>u.id)});resolved=true;break;}
        if(forced===undefined&&j.winner===null)continue;
        let w=forced??j.winner;
        if(forced!==undefined)emit('reversal',{winner:pair[w].id,reason:'form-break'});
        if(forced===undefined&&(!j.fumble||v15&&isPatch(pair[1-w],'booster')&&boosterUses(pair[1-w])<2)){
          const sp=effectiveSP(a,b,df(a),df(b));sp[0]+=bonusSP(a)+accel(a);sp[1]+=bonusSP(b)+accel(b);
          if(patched)for(let i=0;i<2;i++){const u=pair[i],v=pair[1-i],extraSpeed=speedDelta(u)+hunterSP(u,v);sp[i]+=extraSpeed+(booster.has(u.id)?3:0);if(extraSpeed&&!ps(u).zar&&!(rulesVersion>=10&&berserk(u)))firePatch(u,{sp:extraSpeed},v17&&rulesVersion<19&&ps(u).awakened?'zar':u.patch);}
          if(rulesVersion>=8&&patched&&!v14){
           const boosted=beneficialBoosters(sp,w,pair.map(u=>isPatch(u,'booster')&&!ps(u).used),rulesVersion);
           for(const i of boosted.activated){const u=pair[i];ps(u).used=true;firePatch(u,{sp:3});}
           sp[0]=boosted.sp[0];sp[1]=boosted.sp[1];
          }
          const gap=Math.max(0,sp[1-w]-sp[w]);let extra=v15&&j.fumble?0:modern?additionalHitDice(gap,rulesVersion):gap;
          if(v15){const i=1-w;if(isPatch(pair[i],'booster')&&boosterUses(pair[i])<2){extra=spendBooster(pair[i])===0||rulesVersion>=21?9:6;firePatch(pair[i],{forcedExtra:extra},'booster');}}
          else if(v14){const candidates=[0,1].filter(i=>isPatch(pair[i],'booster')&&ps(pair[i]).uses<2).sort((i,j)=>sp[j]-sp[i]||pair[i].slot-pair[j].slot||(pair[i].side==='white'?0:1)-(pair[j].side==='white'?0:1));const i=candidates[0];if(i===1-w&&extra>0){extra=ps(pair[i]).uses++===0?9:6;firePatch(pair[i],{forcedExtra:extra});}}
          emit('sp-check',{units:pair.map(u=>u.id),sp,winner:pair[w].id,extra});
          while(extra>0){
            const n=Math.min(3,extra),raw=[null,null];raw[w]=roll(n);
            const {values}=rollEffects(pair,raw,bonus,true,criticals);
            if(!alive(a)||!alive(b)||v17&&awakenEpoch!==duelEpoch)break;
            const forcedExtra=forcedAttackWinner(pair,brokenInDuel);
            if(forcedExtra===null){w=null;emit('form-clash',{units:pair.map(u=>u.id)});break;}
            if(forcedExtra!==undefined){w=forcedExtra;emit('reversal',{winner:pair[w].id,reason:'form-break'});break;}
            if(values[w].includes(6)){w=1-w;emit('reversal',{winner:pair[w].id});break;}
            extra-=n;
          }
        }
        if(w!==null&&alive(a)&&alive(b)&&(!v17||awakenEpoch===duelEpoch)){
          const u=pair[w],v=pair[1-w];
          const ownSources=active(u);
          let base=machineStats(u).attack[sizes[w]-1];
          const bull=ownSources.find(x=>pilotIdentity(x.pilot)==='bull'),gil=active(v).find(x=>x.pilot==='gil');
          const added=expanded?ownSources.reduce((n,x)=>n+(['mite','traam','kur'].includes(x.pilot)?50:x.pilot==='aude'?100:0),0):0;
          if(expanded&&base===300&&has(ownSources,'mike'))base=400;
          let patchAttack=0;
          if(patched){
           patchAttack=(ps(u).zar?(modern?100:150):0)+(berserk(u)?(v14?250:150):0)+avenger(u)*(v14?100:50)+(hunter(u,v)?(v14?150:50):0)+(isPatch(u,'combo')?ps(u).combo*(v14?100:50):0)+(isPatch(u,'revenge')&&ps(u).revenge?(v14?ps(u).revenge:50):0)+(isPatch(u,'limit_break')?(v14?criticals[w]*150:bonus[w]>0?100:0):0);
           if(patchAttack&&!ps(u).zar&&!(rulesVersion>=10&&berserk(u)))firePatch(u,{attack:patchAttack},v17&&rulesVersion<19&&ps(u).awakened?'zar':u.patch);
           if(isPatch(u,'revenge')&&!v14)ps(u).revenge=false;
          }
          const amount=Math.max(0,base+bonus[w]+(bull?50:0)+added+patchAttack+rageOf(u)+(u.fumble??0)-df(v));
          emit('attack',{from:u.id,to:v.id,base,critical:bonus[w],bull:bull?.id??null,gil:gil?.id??null,df:df(v),...(expanded?{added}:{}),...(patchAttack?{patchAttack}:{}),...(modern?{rage:rageOf(u)}:{}),...(rulesVersion>=26?{fumble:u.fumble??0}:{}),amount});
          const before=v.hp,usedRage=rageOf(u),usedRevenge=v14&&isPatch(u,'revenge')?(ps(u).revenge||0):0;if(modern)u.rage=0;if(usedRevenge)ps(u).revenge=0;const landed=damage(u,v,amount,null,'normal');if(usedRevenge&&!landed)ps(u).revenge=(ps(u).revenge||0)+usedRevenge;
          if(modern){if(!landed)u.rage+=usedRage;else{emit('rage-spend',{unit:u.id,amount:usedRage,rage:u.rage});if(alive(u)){u.accel+=2;emit('accel',{unit:u.id,gain:2,accel:u.accel,sp:machineStats(u).sp+accel(u)});}}}
          if(v.hp<before||rulesVersion>=6&&landed){hitBy=u.id;if(isPatch(u,'combo'))ps(u).combo=v14?ps(u).combo+1:Math.min(2,ps(u).combo+1);}
        }
        resolved=true;break;
      }
      for(const {u,form:f,epoch} of chosen)if(f!==1&&u.epoch===epoch){u.lostForms.push(f);u.form=1;emit('form-break',{unit:u.id,lost:f,form:1,lostForms:u.lostForms.slice(),kind:'spent'});}
      if(patched)for(const u of [a,b])if(isPatch(u,'combo')&&u.id!==hitBy)ps(u).combo=0;
      if(!resolved){unresolved='reroll-limit';break outer;}
      if(result())break outer;
      if(v17&&awakenEpoch!==duelEpoch)break;
      }
    }
  }
  const winner=result();
  return {winner,unresolved:winner?null:unresolved??'round-limit',configs,events,teams:Object.fromEntries(Object.entries(teams).map(([side,us])=>[side,us.map(({draw,drawForm,...u})=>u)]))};
}
