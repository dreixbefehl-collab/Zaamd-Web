// Aggregate only. Reuse authenticated presence transitions; never store a visitor identifier here.
import {sessionPlayer} from './player-account.mjs';
export const ANALYTICS_KEY='rear-line-analytics-v1',DAYS=30,DAILY_LIMIT=1500;
const dayMs=86400000,jst=9*3600000;
const dayOf=now=>Math.floor((now+jst)/dayMs);
export const modes=Object.freeze({waiting:'待機',training:'TRAINING',mission:'MISSION',pvp:'対人戦',cpu:'CPU戦',novel:'読書',community:'COMMUNITY',profile:'PLAYER',fumblez:'FUMBLEZ',fumblez_edit:'FUMBLEZ編成',fumblez_battle:'FUMBLEZ対戦',fumblez_watch:'FUMBLEZ観戦',away:'その他・離席'});
const known=mode=>typeof mode==='string'&&Object.hasOwn(modes,mode);
export const pages=Object.freeze({home:'TOP MENU',rear:'REAR LINE',trainingGame:'CPU・GAMER',mission:'MISSION',online:'ONLINE',friend:'FRIEND',novel:'NOVEL',community:'COMMUNITY',profile:'PLAYER',fumblez:'FUMBLEZ',fumblezWatch:'FUMBLEZ観戦',arena:'ARENA',arenaIntro:'ARENA予告',news:'NEWS',sound:'SOUND'});
export const validPageView=page=>typeof page==='string'&&Object.hasOwn(pages,page);
// Used in the existing presence client. Only categories, never a raw URL, are sent.
export function pageCategory(path,search=''){
 if(path.startsWith('/rear-mission/'))return 'mission';
 if(path==='/test')return new URLSearchParams(search).get('online')==='1'?'online':'friend';
 return ({'/practice':'trainingGame','/rear-info/novel.html':'novel','/rear-info/news.html':'news','/rear-info/sound.html':'sound','/community':'community','/player':'profile','/fumblez':'fumblez','/fumblez-watch':'fumblezWatch','/arena':'arena','/arena-intro':'arenaIntro'})[path]??null;
}
const blank=()=>({starts:0,entries:{},fromWaiting:{},toWaiting:{},pageViews:0,pages:{}});
const add=(map,key)=>{map[key]=(map[key]??0)+1};
// Linear counting: retain a fixed 4096-bit aggregate sketch, never actor IDs or individual hashes.
const BITS=4096,HEX_LEN=BITS/4;
const blankSketch=()=>Array(HEX_LEN).fill(0);
function decodeSketch(value){return typeof value==='string'&&value.length===HEX_LEN&&/^[0-9a-f]+$/.test(value)?Array.from(value,c=>parseInt(c,16)):blankSketch()}
async function markVisitor(group,id){
 if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))return false;
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rear-visitor-count-v1:'+id)));
 const bit=((hash[0]<<8)|hash[1])%BITS,sketch=decodeSketch(group.visitorSketch);
 sketch[bit>>2]|=1<<(bit&3);
 group.visitorSketch=sketch.map(n=>n.toString(16)).join('');
 return true;
}
export function estimateVisitors(rows,kind){
 const union=blankSketch();
 for(const row of rows){const sketch=decodeSketch(row[kind]?.visitorSketch);for(let i=0;i<HEX_LEN;i++)union[i]|=sketch[i]}
 let used=0;for(let n of union){while(n){used+=n&1;n>>=1}}
 return used>=BITS*.9?null:Math.round(-BITS*Math.log1p(-used/BITS));
}
export async function recordActivity(tx,now,kind,{start=false,from=null,to=null,page=null,actorId=null}={}){
 if(!['guest','member'].includes(kind)||(!start&&(!known(to)||from===to)&&!validPageView(page)))return;
 // Analytics is optional; do not interrupt the ordinary presence path.
 try{
  const day=dayOf(now),raw=await tx.get(ANALYTICS_KEY),days=Array.isArray(raw?.days)?raw.days.filter(d=>Number.isInteger(d.day)&&d.day>day-DAYS&&d.day<=day):[];
  let row=days.find(d=>d.day===day);
  if(!row){row={day,events:0,guest:blank(),member:blank()};days.push(row)}
  if(row.events>=DAILY_LIMIT)return;
  const group=row[kind];
  if(start)group.starts++;
  let visitorSince=raw?.visitorSince??null;
  if(validPageView(page)){group.pageViews=(group.pageViews??0)+1;group.pages??={};add(group.pages,page);if(await markVisitor(group,actorId))visitorSince??=day;}
  if(known(to)&&(start||from!==to)){
   add(group.entries,to);
   if(from==='waiting'&&to!=='waiting')add(group.fromWaiting,to);
   if(to==='waiting'&&known(from)&&from!=='waiting')add(group.toWaiting,from);
  }
  row.events++;
  await tx.put(ANALYTICS_KEY,{days,visitorSince});
 }catch{}
}
const ownerKey='rear-line-preview-owner-v1',existingBefore=Date.parse('2026-12-05T00:00:00+09:00');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
export async function readAnalytics(storage,session,now=Date.now()){
 if(!session)return null;
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],actor=sessionPlayer(players,session,now,false);
  if(!actor)return null;
  const pin=await tx.get(ownerKey);
  // Reuse the existing immutable operator pin. If not yet established, use the
  // same unique pre-release owner rule, never a newly registered matching name.
  const candidates=pin===undefined?players.filter(p=>p.name==='Zar1.'&&validId(p.id)&&Number.isSafeInteger(p.createdAt)&&p.createdAt<existingBefore):[];
  const owner=pin===undefined?(candidates.length===1?candidates[0].id:null):pin?.id;
  if(!validId(owner)||actor.id!==owner)return null;
  const raw=await tx.get(ANALYTICS_KEY),day=dayOf(now);
  return {day,visitorSince:raw?.visitorSince??null,days:(raw?.days??[]).filter(d=>Number.isInteger(d.day)&&d.day>day-DAYS&&d.day<=day).sort((a,b)=>b.day-a.day)};
 });
}
const dateLabel=day=>new Date(day*dayMs).toISOString().slice(0,10);
const number=v=>Number.isSafeInteger(v)&&v>=0?v:0;
const sum=(rows,kind,field,mode)=>rows.reduce((n,r)=>n+number(mode?r[kind]?.[field]?.[mode]:r[kind]?.[field]),0);
export function analyticsPage(data){
 const rows=data.days, today=rows.filter(r=>r.day===data.day),week=rows.filter(r=>r.day>=data.day-6);
 const columns=['guest','member'];
 const total=(subset,field,mode)=>columns.reduce((n,k)=>n+sum(subset,k,field,mode),0);
 const estimate=subset=>{const v=columns.map(k=>estimateVisitors(subset,k));return v.includes(null)?'上限付近':'約'+v.reduce((a,b)=>a+b,0)};
 const unique=(subset,start)=>data.visitorSince===null||start<data.visitorSince?'集計途中（'+estimate(subset)+'）':estimate(subset);
 const visitorCards='<div class="card">今日の訪問者（推計）<strong>'+unique(today,data.day)+'</strong>ゲスト '+(estimateVisitors(today,'guest')??'上限付近')+' ／ 登録者 '+(estimateVisitors(today,'member')??'上限付近')+'</div><div class="card">7日間の訪問者（推計）<strong>'+unique(week,data.day-6)+'</strong>ゲスト '+(estimateVisitors(week,'guest')??'上限付近')+' ／ 登録者 '+(estimateVisitors(week,'member')??'上限付近')+'</div>';
 const visitorNote='<p>訪問者数はページ閲覧を記録できた登録ID・ゲストIDの重複を除いた推計。ゲストの期限切れ、別ブラウザ、登録前後で同じ人が別々に数えられる場合がある。個人のIDやハッシュ値を分析データに保存せず固定長の集計ビット列のみを保存する。'+(data.visitorSince===null?'人数はまだ未計測。':'人数計測開始日：'+dateLabel(data.visitorSince)+'。開始日前の人数は不明。')+'</p>';
 const metric=(label,field,mode)=>'<tr><th>'+label+'</th><td>'+total(today,field,mode)+'</td><td>'+sum(week,'guest',field,mode)+'</td><td>'+sum(week,'member',field,mode)+'</td></tr>';
 const pageTable='<h2>ページ別閲覧数（計測範囲）</h2><div class="scroll"><table><thead><tr><th>ページ</th><th>今日 合計</th><th>7日 ゲスト</th><th>7日 登録者</th></tr></thead><tbody>'+Object.entries(pages).map(([k,v])=>metric(v,'pages',k)).join('')+'</tbody></table></div>';
 const table=(title,field)=>'<h2>'+title+'</h2><div class="scroll"><table><thead><tr><th>活動</th><th>今日 合計</th><th>7日 ゲスト</th><th>7日 登録者</th></tr></thead><tbody>'+Object.entries(modes).map(([k,v])=>metric(v,field,k)).join('')+'</tbody></table></div>';
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>運営用アクセス分析</title><style>*{box-sizing:border-box}body{margin:0;background:#10141b;color:#eee;font:15px/1.5 system-ui,sans-serif}main{max-width:760px;margin:auto;padding:16px}a,h1,h2{color:#e6d4a0}h1{font-size:23px}h2{font-size:18px;margin-top:24px}.cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}.card{padding:12px;border:1px solid #62583c;border-radius:8px;background:#1a2230}.card strong{display:block;font-size:28px;color:#e6d4a0}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:8px 5px;border-bottom:1px solid #37404e;text-align:right}th:first-child{text-align:left}p{color:#bec7d2}small{color:#bec7d2}</style></head><body><main><a href="/rear-home">← TOP MENU</a><h1>運営用アクセス分析</h1><p>日本時間 '+dateLabel(data.day)+' ／ 直近30日</p><div class="cards"><div class="card">今日の活動開始<strong>'+total(today,'starts')+'</strong>ゲスト '+sum(today,'guest','starts')+' ／ 登録者 '+sum(today,'member','starts')+'</div><div class="card">7日間の活動開始<strong>'+total(week,'starts')+'</strong>ゲスト '+sum(week,'guest','starts')+' ／ 登録者 '+sum(week,'member','starts')+'</div><div class="card">今日のページ閲覧<strong>'+total(today,'pageViews')+'</strong>ゲスト '+sum(today,'guest','pageViews')+' ／ 登録者 '+sum(today,'member','pageViews')+'</div><div class="card">7日間のページ閲覧<strong>'+total(week,'pageViews')+'</strong>ゲスト '+sum(week,'guest','pageViews')+' ／ 登録者 '+sum(week,'member','pageViews')+'</div>'+visitorCards+'</div>'+visitorNote+'<p>5分以上活動が途切れた後の開始を集計。実人数・対戦回数・正確な離脱位置ではない。運営者自身の操作も含む。公開後の記録のみ。1日'+DAILY_LIMIT+'件で集計を停止。</p>'+pageTable+table('モードへの移動・開始','entries')+table('待機から移動した先','fromWaiting')+table('待機に戻る直前のモード','toWaiting')+'<h2>日別の活動開始</h2><table><thead><tr><th>日付</th><th>ゲスト</th><th>登録者</th><th>閲覧数</th><th>訪問者推計</th><th>上限</th></tr></thead><tbody>'+rows.map(r=>'<tr><th>'+dateLabel(r.day)+'</th><td>'+number(r.guest?.starts)+'</td><td>'+number(r.member?.starts)+'</td><td>'+(number(r.guest?.pageViews)+number(r.member?.pageViews))+'</td><td>'+(data.visitorSince===null||r.day<data.visitorSince?'—':estimate([r]))+'</td><td>'+(number(r.events)>=DAILY_LIMIT?'到達':'—')+'</td></tr>').join('')+'</tbody></table><p>個人名・IP・端末識別子・閲覧履歴はこの集計には保存しない。ページ閲覧は既存通信が受理された交流サイトのページ単位。TOP MENUは埋め込みREAR LINEの読み込み、他は最初の活動通信で計測。更新は別の閲覧として数える。旧静的サイト、通信失敗・制限時、ガイド進行などは対象外。実人数や正確な訪問総数ではない。</p></main></body></html>';
}
