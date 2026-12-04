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
 const p={id,name,salt,passwordHash,algorithm:'scrypt-v1',wins:0,losses:0,createdAt:now,lastActive:now,sessions:[]};
 players.push(p);return {player:{...publicPlayer(p),...profileFields(p)},session:issueSession(p,now)};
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
export function cleanComment(value){
 if(typeof value!=='string'||/[\p{C}\p{Zl}\p{Zp}]/u.test(value))return null;
 const comment=value.normalize('NFKC').trim();
 if([...comment].length>16||!/^[-\p{L}\p{N}\p{M} ・、。！？!?ー～〜.,]+$/u.test(comment)&&comment!=='')return null;
 const key=comment.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 // Initial conservative filter; never treat it as comprehensive moderation.
 if(/殺す|死ね|しね|殺害|脅迫|レイプ|強姦|児童ポルノ|セックス|fuck|rape|kill(?:you)?|https?|www|[0-9]{7,}/u.test(key))return null;
 return comment;
}
export function publicPlayer(p){return {name:p.name,wins:p.wins,losses:p.losses,net:p.wins-p.losses}}
export function profileFields(p){return {icon:PROFILE_ICONS.includes(p.icon)?p.icon:'fighter',comment:cleanComment(p.comment)??''}}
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
 return {registeredCount:live.length,top:top.map((p,i)=>({rank:i+1,...publicPlayer(p),...(p.wins>=10&&p.wins-p.losses>=6?{title:SECHS_TITLE}:{})}))};
}
// Only trusted room state, never a client-supplied result. Room/player changes
// must be persisted in the same storage transaction for exactly-once recording.
export function recordOnlineResult(room,players){
 const g=room?.game, winner=g?.battle?.result?.winner;
 if(!room?.autoMatch||room.statsRecorded||g?.phase!=='battle'||!['white','black'].includes(winner)||!['host','guest'].includes(g.white))return false;
 const ids=room.playerIds??{},other=g.white==='host'?'guest':'host';
 const winSeat=winner==='white'?g.white:other,loseSeat=winSeat==='host'?'guest':'host';
 const winId=ids[winSeat],loseId=ids[loseSeat];
 if(winId&&winId===loseId){room.statsRecorded=true;return false;}
 const winnerPlayer=idPattern.test(winId??'')?players.find(p=>p.id===winId):null;
 const loserPlayer=idPattern.test(loseId??'')?players.find(p=>p.id===loseId):null;
 if(winnerPlayer)winnerPlayer.wins++;
 if(loserPlayer)loserPlayer.losses++;
 room.statsRecorded=true;
 return Boolean(winnerPlayer||loserPlayer);
}
