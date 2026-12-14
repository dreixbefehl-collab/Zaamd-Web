import {scrypt,pbkdf2,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
// scrypt parameters follow OWASP's minimum recommended configuration.
export const DAY=86400000, DORMANT_MS=90*DAY, DELETE_MS=180*DAY, SESSION_MS=30*DAY, KDF_ITERATIONS=600000;
const SCRYPT_OPTIONS={N:16384,r:8,p:5,maxmem:32*1024*1024};
const idPattern=/^[a-f0-9]{32}$/;
const sessionPattern=/^[a-f0-9]{64}$/;
const nameKey=name=>name.normalize('NFKC').trim().toLowerCase();
export const guestNameKey=name=>name.normalize('NFKC').replace(/\p{Default_Ignorable_Code_Point}/gu,'').replace(/\s+/gu,'').toLowerCase();
export function reservedGuestName(players,name,now){
 if(typeof name!=='string'||!name.trim())return false;
 const k=guestNameKey(name);
 return ['管理者','運営','公式'].includes(k)||players.some(p=>now-p.lastActive<DELETE_MS&&guestNameKey(p.name)===k);
}
const hashToken=token=>createHash('sha256').update(token).digest('hex');
const derive=(password,salt,algorithm='scrypt-v1')=>new Promise((resolve,reject)=>{const done=(e,key)=>e?reject(e):resolve(key);if(algorithm==='scrypt-v1')scrypt(password,Buffer.from(salt,'hex'),32,SCRYPT_OPTIONS,done);else if(algorithm==='pbkdf2-v1')pbkdf2(password,Buffer.from(salt,'hex'),KDF_ITERATIONS,32,'sha256',done);else reject(Error('unsupported password algorithm'))});
export function cleanName(value){
 if(typeof value!=='string')return null;
 const name=value.trim().normalize('NFKC');
 if(!name||!/[\p{L}\p{N}]/u.test(name)||[...name].length>8||!/^[\p{L}\p{N}\p{M}_・ .-]+$/u.test(name)||['guest','ゲスト','名無しの騎士','管理者','運営','公式'].includes(guestNameKey(name)))return null;
 return name;
}
export const validPassword=p=>typeof p==='string'&&[...p].length>=8&&[...p].length<=128&&!/[\u0000-\u001f\u007f]/.test(p);
export function prunePlayers(players,now){
 const live=players.filter(p=>now-p.lastActive<DELETE_MS);
 for(const p of live)p.sessions=(p.sessions??[]).filter(s=>s.expiresAt>now);
 return live;
}
export async function registerPlayer(players,value,password,now=Date.now()){
 const name=cleanName(value);
 if(!name)return {error:'invalid_name'};
 if(!validPassword(password))return {error:'invalid_password'};
 if(players.some(p=>guestNameKey(p.name)===guestNameKey(name)))return {error:'name_taken'};
 const id=randomBytes(16).toString('hex'),salt=randomBytes(16).toString('hex');
 const passwordHash=(await derive(password,salt)).toString('hex');
 const p={id,name,salt,passwordHash,algorithm:'scrypt-v1',wins:0,losses:0,chips:0,ownedIcons:[],createdAt:now,lastActive:now,sessions:[]};
 players.push(p);return {player:{...publicPlayer(p),...profileFields(p),...chipFields(p)},session:issueSession(p,now)};
}
export async function authenticate(players,name,password,now=Date.now()){
 const cleaned=cleanName(name);
 if(!cleaned||!validPassword(password))return null;
 const p=players.find(p=>nameKey(p.name)===nameKey(cleaned)&&now-p.lastActive<DELETE_MS);
 const actual=await derive(password,p?.salt??'0'.repeat(32),p?(p.algorithm??'pbkdf2-v1'):'scrypt-v1');
 const expected=Buffer.from(p?.passwordHash??'0'.repeat(64),'hex');
 return timingSafeEqual(actual,expected)&&p?p:null;
}
export function issueSession(p,now){
 const token=randomBytes(32).toString('hex');
 p.sessions=(p.sessions??[]).filter(s=>s.expiresAt>now).slice(-4);
 p.sessions.push({hash:hashToken(token),expiresAt:now+SESSION_MS});p.lastActive=now;
 return token;
}
export function sessionPlayer(players,token,now,touch=true){
 if(typeof token!=='string'||!sessionPattern.test(token))return null;
 const hash=hashToken(token);
 for(const p of players){
  if(now-p.lastActive>=DELETE_MS)continue;
  const s=p.sessions?.find(s=>s.hash===hash&&s.expiresAt>now);
  if(s){if(touch){p.lastActive=now;s.expiresAt=now+SESSION_MS}return p}
 }
 return null;
}
export function revokeSession(p,token){p.sessions=p.sessions.filter(s=>s.hash!==hashToken(token))}
export const PROFILE_ICONS=Object.freeze(['king','attendant','guard','fighter','knight','scholar','general','officer','emperor','cannon','sword','shield']);
export const ICON_PRICE=15, ONLINE_WIN_CHIPS=10, CPU_INTERRUPTION_CHIPS=2;
export const CPU_WIN_CHIPS=Object.freeze({NORMAL:1,HARD:3,GAMER:5});
export function chipFields(p){
 return {chips:Number.isSafeInteger(p.chips)&&p.chips>=0?p.chips:0,ownedIcons:PROFILE_ICONS.filter(icon=>Array.isArray(p.ownedIcons)&&p.ownedIcons.includes(icon))};
}
export function canEquipIcon(p,icon){return icon==='guest'||chipFields(p).ownedIcons.includes(icon)}
// Shop prices are always derived server-side from the canonical CHIP price.
// EXPECT is an alternative purchase currency, never convertible to CHIP.
export const EXPECT_SHOP_RATIO=5;
export const expectPrice=chipPrice=>Math.ceil(chipPrice/EXPECT_SHOP_RATIO);
export const expectBalance=p=>Number.isSafeInteger(p?.expect)&&p.expect>=0?p.expect:0;
export const validShopCurrency=currency=>currency==='CHIP'||currency==='EXPECT';
export function spendShopPrice(p,chipPrice,currency='CHIP'){
 if(!validShopCurrency(currency)||!Number.isSafeInteger(chipPrice)||chipPrice<0)return 'invalid_currency';
 if(chipPrice===0)return null;
 const key=currency==='EXPECT'?'expect':'chips',cost=currency==='EXPECT'?expectPrice(chipPrice):chipPrice;
 const balance=key==='expect'?expectBalance(p):chipFields(p).chips;
 if(balance<cost)return key==='expect'?'insufficient_expect':'insufficient_chips';
 p[key]=balance-cost;return null;
}
export function exchangeIcon(p,icon,currency='CHIP'){
 if(!validShopCurrency(currency))return 'invalid_currency';
 if(!PROFILE_ICONS.includes(icon))return 'invalid_profile';
 const {ownedIcons}=chipFields(p);
 if(ownedIcons.includes(icon))return null;
 const error=spendShopPrice(p,ICON_PRICE,currency);if(error)return error;
 p.ownedIcons=[...ownedIcons,icon];return null;
}
export const chipMonth=now=>new Date(now+9*3600000).toISOString().slice(0,7);
export function monthlyChipCount(p,now){return p.monthlyChip?.month===chipMonth(now)&&Number.isSafeInteger(p.monthlyChip.earned)&&p.monthlyChip.earned>=0?p.monthlyChip.earned:0}
export function addChips(p,amount,now=Date.now()){
 if(!Number.isSafeInteger(amount)||amount<=0)throw new RangeError('invalid chip reward');
 const balance=chipFields(p).chips,earned=monthlyChipCount(p,now),month=chipMonth(now);
 p.chips=Math.min(Number.MAX_SAFE_INTEGER,balance+amount);
 p.monthlyChip={month,earned:Math.min(Number.MAX_SAFE_INTEGER,earned+(p.chips-balance))};
}
// Exact KING / KNIGHT / EMPEROR profile quote choices from Zaamd2 main.dart.
export const PROFILE_QUOTES=Object.freeze([{"id":"王:database","pilot":"アーキン・バーン","line":"後悔してもいいんだ。"},{"id":"王:melee","pilot":"アーキン・バーン","line":"これでどうだい！？"},{"id":"王:ranged","pilot":"アーキン・バーン","line":"僕をフリーにしたら……。"},{"id":"王:suppress","pilot":"アーキン・バーン","line":"制圧完了！"},{"id":"王:move","pilot":"アーキン・バーン","line":"おっとっと！"},{"id":"王:merge","pilot":"アーキン・バーン","line":"共に闘おう！"},{"id":"王:suppressDestroy","pilot":"アーキン・バーン","line":"ごめん！！"},{"id":"仕:database","pilot":"レイ・コール","line":"あなたそればっかりね！"},{"id":"仕:melee","pilot":"レイ・コール","line":"そこだ！！"},{"id":"仕:ranged","pilot":"レイ・コール","line":"狙い撃ち～！"},{"id":"仕:suppress","pilot":"レイ・コール","line":"逃げてみなさいよ！"},{"id":"仕:move","pilot":"レイ・コール","line":"やばい！退散～！"},{"id":"仕:merge","pilot":"レイ・コール","line":"お茶を濁すわ！"},{"id":"仕:suppressDestroy","pilot":"レイ・コール","line":"いつまでそこにいるのよ。"},{"id":"護:database","pilot":"ジェイク・ペイド","line":"もうヘトヘトだ。"},{"id":"護:melee","pilot":"ジェイク・ペイド","line":"おー当たった！w"},{"id":"護:ranged","pilot":"ジェイク・ペイド","line":"あーそこにいちゃいけない！"},{"id":"護:suppress","pilot":"ジェイク・ペイド","line":"制圧しちゃった！"},{"id":"護:move","pilot":"ジェイク・ペイド","line":"逃げろ～！"},{"id":"護:merge","pilot":"ジェイク・ペイド","line":"ちょっとここで休憩w"},{"id":"護:suppressDestroy","pilot":"ジェイク・ペイド","line":"あ、やっちゃった！"},{"id":"闘:database","pilot":"アーツ・ロイアー","line":"あいつには借りがある。"},{"id":"闘:melee","pilot":"アーツ・ロイアー","line":"オラオラオラ！！"},{"id":"闘:ranged","pilot":"アーツ・ロイアー","line":"ここだろう？"},{"id":"闘:suppress","pilot":"アーツ・ロイアー","line":"逃がさねえぞ。"},{"id":"闘:move","pilot":"アーツ・ロイアー","line":"急かすなよ。"},{"id":"闘:merge","pilot":"アーツ・ロイアー","line":"俺達の力見せてやろうぜ。"},{"id":"闘:suppressDestroy","pilot":"アーツ・ロイアー","line":"あばよ……！"},{"id":"騎:database","pilot":"ブル・キル","line":"時間を稼いでやる。"},{"id":"騎:melee","pilot":"ブル・キル","line":"逃げきれん。"},{"id":"騎:ranged","pilot":"ブル・キル","line":"……。"},{"id":"騎:suppress","pilot":"ブル・キル","line":"そう慌てるな。"},{"id":"騎:move","pilot":"ブル・キル","line":"時間を稼ぐ。"},{"id":"騎:merge","pilot":"ブル・キル","line":"やれやれ。"},{"id":"騎:suppressDestroy","pilot":"ブル・キル","line":"悪かったな。"},{"id":"博:database","pilot":"オース・アイン","line":"撤退しろと言うのか？"},{"id":"博:melee","pilot":"オース・アイン","line":"こんなものも避けられないのか。"},{"id":"博:ranged","pilot":"オース・アイン","line":"雨あられ……。"},{"id":"博:suppress","pilot":"オース・アイン","line":"困ったものだな。"},{"id":"博:move","pilot":"オース・アイン","line":"フ、先を急ぐか。"},{"id":"博:merge","pilot":"オース・アイン","line":"私の後ろにいるといい。"},{"id":"博:suppressDestroy","pilot":"オース・アイン","line":"気の毒だが……。"},{"id":"将:database","pilot":"ファン・オエル","line":"何を遊んでいるのかしら。"},{"id":"将:melee","pilot":"ファン・オエル","line":"退場してもらうわ。"},{"id":"将:ranged","pilot":"ファン・オエル","line":"失敗だったわね。"},{"id":"将:suppress","pilot":"ファン・オエル","line":"あら、こんにちは。"},{"id":"将:move","pilot":"ファン・オエル","line":"退避する。"},{"id":"将:merge","pilot":"ファン・オエル","line":"また会ったわね。"},{"id":"将:suppressDestroy","pilot":"ファン・オエル","line":"仕方ないわね。"},{"id":"官:database","pilot":"ギル・ターク","line":"その程度か？"},{"id":"官:melee","pilot":"ギル・ターク","line":"ぬるいな。"},{"id":"官:ranged","pilot":"ギル・ターク","line":"こんなものか？"},{"id":"官:suppress","pilot":"ギル・ターク","line":"さあ、どうした。"},{"id":"官:move","pilot":"ギル・ターク","line":"こっちだ。"},{"id":"官:merge","pilot":"ギル・ターク","line":"合流完了。"},{"id":"官:suppressDestroy","pilot":"ギル・ターク","line":"予定変更だ。"},{"id":"帝:database","pilot":"皇帝","line":"謀反を企てる者は消せ。"},{"id":"帝:melee","pilot":"皇帝","line":"……！！"},{"id":"帝:ranged","pilot":"皇帝","line":"消え去れ。"},{"id":"帝:suppress","pilot":"皇帝","line":"どうした。"},{"id":"帝:move","pilot":"皇帝","line":"……。"},{"id":"帝:suppressDestroy","pilot":"皇帝","line":"終わりだ。"},{"id":"砲:database","pilot":"砲","line":"ニガシハシナイ！"},{"id":"砲:melee","pilot":"砲","line":"ハハハハハ！！"},{"id":"砲:ranged","pilot":"砲","line":"ワタシノテガラダ！"},{"id":"砲:suppress","pilot":"砲","line":"ンン……！！イイゾ！！"},{"id":"砲:move","pilot":"砲","line":"コッチダ！！"},{"id":"砲:merge","pilot":"砲","line":"コレデドウカナ！"},{"id":"砲:suppressDestroy","pilot":"砲","line":"ンー！キモチイイ！"},{"id":"剣:database","pilot":"剣","line":"話す義理はないな。"},{"id":"剣:melee","pilot":"剣","line":"切り捨てる。"},{"id":"剣:ranged","pilot":"剣","line":"これでいいだろう。"},{"id":"剣:suppress","pilot":"剣","line":"逃げてみろ……。"},{"id":"剣:move","pilot":"剣","line":"この距離だな……。"},{"id":"剣:merge","pilot":"剣","line":"行くぞ……！"},{"id":"剣:suppressDestroy","pilot":"剣","line":"とどめだ。"},{"id":"盾:database","pilot":"盾","line":"これは、私の独断。"},{"id":"盾:melee","pilot":"盾","line":"これでいいかしら。"},{"id":"盾:ranged","pilot":"盾","line":"ん……！！"},{"id":"盾:suppress","pilot":"盾","line":"あらら、、、"},{"id":"盾:move","pilot":"盾","line":"ん～とりあえずこうね。"},{"id":"盾:merge","pilot":"盾","line":"さて、と……。"},{"id":"盾:suppressDestroy","pilot":"盾","line":"可哀想だけど……！"}].map(Object.freeze));
export const validQuote=id=>PROFILE_QUOTES.some(q=>q.id===id);
export function publicPlayer(p){return {name:p.name,wins:p.wins,losses:p.losses,net:p.wins-p.losses}}
export function profileFields(p){return {icon:canEquipIcon(p,p.icon)?p.icon:'guest',quoteId:validQuote(p.quoteId)?p.quoteId:'闘:database',comment:PROFILE_QUOTES.find(q=>q.id===p.quoteId)?.line??PROFILE_QUOTES.find(q=>q.id==='闘:database').line}}
export const SECHS_TITLE='Sechs Lichtsäulen';
function rankedTop(players,now){
 return players.filter(p=>now-p.lastActive<DORMANT_MS&&p.wins+p.losses>0).sort((a,b)=>(b.wins-b.losses)-(a.wins-a.losses)||b.wins-a.wins||a.createdAt-b.createdAt||a.id.localeCompare(b.id)).slice(0,6);
}
export function titleHolders(players,now=Date.now()){
 return new Set(rankedTop(players,now).filter(p=>p.wins>=10&&p.wins-p.losses>=6).map(p=>p.id));
}
export function titledPlayer(p,players,now=Date.now()){
 return {...publicPlayer(p),...profileFields(p),...(titleHolders(players,now).has(p.id)?{title:SECHS_TITLE}:{})};
}
export function leaderboard(players,now=Date.now()){
 const live=players.filter(p=>now-p.lastActive<DELETE_MS),top=rankedTop(live,now);
 const holders=titleHolders(live,now),monthlyTop=live.map(p=>({p,earned:monthlyChipCount(p,now)})).filter(x=>x.earned>0).sort((a,b)=>b.earned-a.earned||a.p.createdAt-b.p.createdAt||a.p.id.localeCompare(b.p.id)).slice(0,6).map(({p,earned},i)=>({rank:i+1,name:p.name,earned,...(holders.has(p.id)?{title:SECHS_TITLE}:{})}));
 return {registeredCount:live.length,month:chipMonth(now),monthlyTop,top:top.map((p,i)=>({rank:i+1,...publicPlayer(p),...(p.wins>=10&&p.wins-p.losses>=6?{title:SECHS_TITLE}:{})}))};
}
// Only trusted room state, never a client-supplied result. Room/player changes
// must be persisted in the same storage transaction for exactly-once recording.
export function recordOnlineResult(room,players,now=Date.now()){
 const g=room?.game, winner=g?.battle?.result?.winner;
 if((!room?.autoMatch&&room?.rearChallenge!==true)||room.statsRecorded||g?.phase!=='battle'||!['white','black'].includes(winner)||!['host','guest'].includes(g.white))return false;
 const ids=room.playerIds??{},other=g.white==='host'?'guest':'host';
 const winSeat=winner==='white'?g.white:other,loseSeat=winSeat==='host'?'guest':'host';
 const winId=ids[winSeat],loseId=ids[loseSeat];
 if(winId&&winId===loseId){room.statsRecorded=true;return false;}
 const winnerPlayer=idPattern.test(winId??'')?players.find(p=>p.id===winId):null;
 const loserPlayer=idPattern.test(loseId??'')?players.find(p=>p.id===loseId):null;
 if(winnerPlayer){winnerPlayer.wins++;addChips(winnerPlayer,ONLINE_WIN_CHIPS,now);room.winRewardSeat=winSeat;}
 if(loserPlayer)loserPlayer.losses++;
 room.statsRecorded=true;
 return Boolean(winnerPlayer||loserPlayer);
}
