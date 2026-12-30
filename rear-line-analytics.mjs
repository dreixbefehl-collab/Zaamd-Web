// Aggregate only. Reuse authenticated presence transitions; never store a visitor identifier here.
import {sessionPlayer,chipFields} from './player-account.mjs';
import {steps as prologueSteps} from './fumblez-battleroyal/inma-lesson.mjs';
export const ANALYTICS_KEY='rear-line-analytics-v1',DAYS=30,DAILY_LIMIT=1500;
const dayMs=86400000,jst=9*3600000;
const dayOf=now=>Math.floor((now+jst)/dayMs);
export const modes=Object.freeze({waiting:'待機',training:'TRAINING',mission:'MISSION',pvp:'対人戦',cpu:'CPU戦',novel:'読書',community:'COMMUNITY',profile:'PLAYER',fumblez:'FUMBLEZ',fumblez_edit:'FUMBLEZ編成',fumblez_battle:'FUMBLEZ対戦',fumblez_watch:'FUMBLEZ観戦',away:'その他・離席'});
const known=mode=>typeof mode==='string'&&Object.hasOwn(modes,mode);
export const pages=Object.freeze({home:'TOP MENU',rear:'REAR LINE',trainingGame:'CPU・GAMER',mission:'MISSION',online:'ONLINE',friend:'FRIEND',novel:'NOVEL',community:'COMMUNITY',profile:'PLAYER',fumblez:'FUMBLEZ',brGuide:'FUMBLEZ プロローグ／旧ガイド',brRules:'FUMBLEZ RULE',brWatch:'FUMBLEZ BattleRoyal観戦',fumblezWatch:'FUMBLEZ観戦',arena:'ARENA',arenaIntro:'ARENA予告',news:'NEWS',sound:'SOUND'});
export const brPlayLabels=Object.freeze({guide:'プロローグ／旧ガイド',cpu:'CPU戦',pvp:'オンライン対戦'});
export const journeyLabels=Object.freeze({characterOpen:'キャラクター案内 表示',characterSkip:'キャラクター案内 スキップ',characterDone:'キャラクター案内 完了操作',christmasNotice:'クリスマス通知 表示',christmasOpen:'クリスマス通知 開く',christmasLater:'クリスマス通知 あとで見る',homePlay:'トップ Fumblez PLAY',menuReady:'メニュー 編成操作可能',menuGuide:'メニュー プロローグ／旧ガイド',menuRules:'メニュー RULE',menuDeck:'メニュー デッキ構築',menuOnline:'メニュー ONLINE',menuCpu:'メニュー CPU連勝',menuBack:'メニュー ホームへ戻る'});
// Separate aggregate of last observed locations; no account IDs or URLs stored.
export const PROGRESS_KEY='rear-line-last-stage-v1',PROGRESS_IDLE=30*60*1000,PROGRESS_LIMIT=1500;
export const progressLabels=Object.freeze({home:'トップ',character:'キャラクター案内',christmasNotice:'クリスマス通知',christmasSkit:'クリスマス寸劇',homePlay:'FUMBLEZへ移動中',other:'その他へ移動',menuLoading:'メニュー 読み込み中',menuError:'メニュー エラー表示',menuReady:'メニュー 操作可能',cardPicker:'機体・パイロット選択',deck:'デッキ構築',guide:'プロローグ／旧ガイド 戦闘前',guideBattle:'プロローグ／旧ガイド 戦闘中',rules:'RULE',start:'戦闘開始処理中',battle:'戦闘画面'});
export function validProgress(q){return !!q&&typeof q==='object'&&Object.keys(q).sort().join(',')==='seq,stage,token'&&typeof q.stage==='string'&&Object.hasOwn(progressLabels,q.stage)&&typeof q.token==='string'&&/^[a-f0-9]{32}$/.test(q.token)&&Number.isSafeInteger(q.seq)&&q.seq>0&&q.seq<=1000000}
export async function recordJourneyProgress(tx,now,kind,q,actorId,players=null){
 if(!validProgress(q))return;
 return recordLastStage(tx,now,kind,q,actorId,players,PROGRESS_KEY);
}
export const PROLOGUE_PROGRESS_KEY='rear-line-prologue-scenes-v1';
const sceneNames={drop:'ブル・ファン登場',battle:'BattleStart',fanDraw:'ファンのドロー',targetMe:'攻撃対象表示',artsDraw:'アーツのドロー',fanSp:'ファン SPモード',spin:'ダイス準備',miss:'ファンブル',hurt:'被弾',counterDraw:'反撃ターン',fanDraw2:'ファンのドロー',fanSp2:'ファン SPモード',crit:'クリティカル',fanRight:'ファンの振り直し権',forced:'振り直し結果',fanKO:'ファン撃破',bullDraw:'ブルのドロー',artsDraw2:'アーツのドロー',bullDefense:'ブル DFモード',triple:'特大ファンブル',self:'自滅ダメージ',right:'振り直し権',super:'スーパークリティカル',bullKO:'ブル撃破',fade:'パイロット退場'};
const choiceNames={mode:'モード選択',subs:'サブパイロット選択',dice:'ダイス個数選択',target:'対戦相手選択',attack:'攻撃対象選択',reroll:'振り直し選択'};
const prologuePhases=Object.freeze([
 {name:'導入・ブルとファン登場',start:0},
 {name:'最初の戦闘・ファンからの攻撃',start:prologueSteps.findIndex(s=>s.fx==='battle')},
 {name:'反撃・ファン撃破',start:prologueSteps.findIndex(s=>s.fx==='counterDraw')},
 {name:'ブル戦・SPモードと振り直し',start:prologueSteps.findIndex(s=>s.speaker==='ブル'&&s.text==='やるな。')},
 {name:'戦闘後・INMAとの最後の会話',start:prologueSteps.findIndex(s=>s.speaker==='アーツ'&&s.text==='やらせでも少しテンション上がったわ。')}
]);
const scenePosition=i=>String(i+1).padStart(2,'0')+'/'+prologueSteps.length+'（'+Math.round((i+1)/prologueSteps.length*100)+'%地点）';
export const prologueSceneLabels=Object.freeze(prologueSteps.map((s,i)=>scenePosition(i)+' ｜ '+(s.fx?(sceneNames[s.fx]??s.fx):s.kind?(choiceNames[s.kind]??s.kind)+(s.answer?'（'+s.answer+'）':''):s.speaker+'：'+s.text)));
export async function recordPrologueProgress(tx,now,actor,id,stage,index=-1){
 // This is an opaque random lesson-run identifier, never an account ID.
 const token=typeof id==='string'?id.replaceAll('-','').toLowerCase():'';
 if(!/^[a-f0-9]{32}$/.test(token)||!['loading','scene','complete','skip'].includes(stage))return;
 const valid=Number.isSafeInteger(index)&&index>=0&&index<prologueSteps.length;
 if(stage==='scene'&&!valid)return;
 const key=stage==='scene'?'p'+index:stage==='skip'?(valid?'s'+index:'skipUnknown'):stage;
 const seq=stage==='loading'?1:stage==='scene'?index+2:prologueSteps.length+3;
 return recordLastStage(tx,now,actor.guest?'guest':'member',{token,seq,stage:key},actor.id,null,PROLOGUE_PROGRESS_KEY);
}
async function recordLastStage(tx,now,kind,q,actorId,players,key){
 if(!['guest','member'].includes(kind))return;
 try{
  if(kind==='member'&&validId(actorId)&&actorId===await analyticsOwnerId(tx,players))return;
  const day=dayOf(now),raw=await tx.get(key),days=Array.isArray(raw?.days)?raw.days.filter(d=>Number.isInteger(d.day)&&d.day>day-DAYS&&d.day<=day):[];
  const active=Object.fromEntries(Object.entries(raw?.active??{}).filter(([,v])=>v&&now-v.at<PROGRESS_IDLE&&v.at<=now));
  const previous=active[q.token];
  if(previous&&q.seq<=previous.seq)return;
  let row=days.find(d=>d.day===day);
  if(!row){row={day,events:0,guest:{},member:{}};days.push(row)}
  if(row.events>=PROGRESS_LIMIT||(!previous&&Object.keys(active).length>=256)){
   if(!row.limited){row.limited=true;await tx.put(key,{since:raw?.since??now,days,active});}return;
  }
  if(previous&&previous.day===day){
   const old=row[previous.kind];if(old?.[previous.stage]>0)old[previous.stage]--;
  }
  add(row[kind],q.stage);row.events++;
  active[q.token]={day,kind,stage:q.stage,seq:q.seq,at:now};
  await tx.put(key,{since:raw?.since??now,days,active});
 }catch{}
}
export const validJourney=event=>typeof event==='string'&&Object.hasOwn(journeyLabels,event);
export const validPageView=page=>typeof page==='string'&&Object.hasOwn(pages,page);
// Used in the existing presence client. Only categories, never a raw URL, are sent.
export function pageCategory(path,search=''){
 if(path==='/rear-line')return new URLSearchParams(search).get('embedded')==='1'?'home':'rear';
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
export async function recordActivity(tx,now,kind,{start=false,from=null,to=null,page=null,play=null,journey=null,actorId=null,players=null}={}){
 if(!['guest','member'].includes(kind)||(!start&&(!known(to)||from===to)&&!validPageView(page)&&!Object.hasOwn(brPlayLabels,play)&&!validJourney(journey)))return;
 // Analytics is optional; do not interrupt the ordinary presence path.
 try{
  if(kind==='member'&&validId(actorId)&&actorId===await analyticsOwnerId(tx,players))return;
  const day=dayOf(now),raw=await tx.get(ANALYTICS_KEY),current=Number.isSafeInteger(raw?.ownerExcludedSince);
  const recent=rows=>Array.isArray(rows)?rows.filter(d=>Number.isInteger(d.day)&&d.day>day-DAYS&&d.day<=day):[];
  // Do not merge historical owner-inclusive aggregates into the new series.
  const verified=current&&Number.isSafeInteger(raw.presenceVerifiedSince);
  const days=verified?recent(raw.days):[],legacyDays=recent(current?raw.legacyDays:raw?.days);
  const prePresenceDays=recent(verified?raw.prePresenceDays:current?raw.days:[]);
  const presenceVerifiedSince=verified?raw.presenceVerifiedSince:now;
  const ownerExcludedSince=current?raw.ownerExcludedSince:now;
  let row=days.find(d=>d.day===day);
  if(!row){row={day,events:0,guest:blank(),member:blank()};days.push(row)}
  if(validJourney(journey)?(row.journeyEvents??0)>=DAILY_LIMIT:row.events>=DAILY_LIMIT)return;
  const group=row[kind];
  if(start)group.starts++;
  if(Object.hasOwn(brPlayLabels,play)){group.brStarts??={};add(group.brStarts,play);}
  let visitorSince=verified?(raw.visitorSince??null):null;
  if(validPageView(page)){group.pageViews=(group.pageViews??0)+1;group.pages??={};add(group.pages,page);if(await markVisitor(group,actorId))visitorSince??=day;}
  if(known(to)&&(start||from!==to)){
   add(group.entries,to);
   if(from==='waiting'&&to!=='waiting')add(group.fromWaiting,to);
   if(to==='waiting'&&known(from)&&from!=='waiting')add(group.toWaiting,from);
  }
  if(validJourney(journey)){group.journey??={};add(group.journey,journey);row.journeyEvents=(row.journeyEvents??0)+1;}else row.events++;
  await tx.put(ANALYTICS_KEY,{days,visitorSince,ownerExcludedSince,legacyDays,prePresenceDays,presenceVerifiedSince});
 }catch{}
}
const ownerKey='rear-line-preview-owner-v1',existingBefore=Date.parse('2026-12-05T00:00:00+09:00');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
export async function analyticsOwnerId(tx,players=null){
  const pin=await tx.get(ownerKey);
  if(pin===undefined)players??=await tx.get('players-v2')??[];
  // Reuse the existing immutable operator pin. If not yet established, use the
  // same unique pre-release owner rule, never a newly registered matching name.
  const candidates=pin===undefined?players.filter(p=>p.name==='Zar1.'&&validId(p.id)&&Number.isSafeInteger(p.createdAt)&&p.createdAt<existingBefore):[];
  const owner=pin===undefined?(candidates.length===1?candidates[0].id:null):pin?.id;
  return validId(owner)?owner:null;
}
async function analyticsOwner(tx,session,now){
 if(!session)return false;
 const players=await tx.get('players-v2')??[],actor=sessionPlayer(players,session,now,false);
 return !!actor&&actor.id===await analyticsOwnerId(tx,players);
}

const ownerGoldenDay='2026-12-21',ownerGoldenAfter=Date.parse('2026-12-21T23:00:00+09:00');
// Owner-requested one-day compensation for the reported completed Fumblez match.
// A receipt already recorded by ordinary settlement always wins; never replay a credit.
export async function ownerGoldenDec21(storage,session,claim=false,now=Date.now()){
 if(!session||now<ownerGoldenAfter||now>=Date.parse('2027-01-01T00:00:00+09:00'))return null;
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v2')??[],p=sessionPlayer(players,session,now,false);
  if(!p||p.id!==await analyticsOwnerId(tx,players))return null;
  const days=Array.isArray(p.christmasPlayDays2026)?p.christmasPlayDays2026:[];
  if(days.includes(ownerGoldenDay))return {paid:true,credited:false};
  if(!claim)return {paid:false,credited:false};
  const chips=chipFields(p).chips;
  if(!Number.isSafeInteger(chips+5))return {paid:false,credited:false};
  p.chips=chips+5;p.christmasPlayDays2026=[...days,ownerGoldenDay];
  await tx.put('players-v2',players);
  return {paid:true,credited:true};
 });
}
export function ownerGoldenPage(paid){
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>12月21日 GOLDEN TIME</title><style>body{box-sizing:border-box;margin:0;padding:24px 16px;background:#161a24;color:#fff3ce;font:16px/1.6 system-ui,sans-serif}main{max-width:420px;margin:auto}button,a{display:block;box-sizing:border-box;width:100%;min-height:44px;padding:10px;margin:12px 0;border:1px solid #e6c675;border-radius:8px;background:#322b1d;color:#ffe5a0;text-align:center;font:inherit}button:disabled{opacity:.6}</style></head><body><main><h1>12月21日 GOLDEN TIME</h1><p>ファンブルズのプレイ報酬（5 CHIP）</p><p id="status">'+(paid?'受領済み：残高は変わらない。':'未受領：12月21日の報酬を受け取ろう。')+'</p><button id="check" type="button">'+(paid?'獲得演出を再表示':'5 CHIPを受け取る')+'</button><a href="/rear-home">トップへ戻る</a></main><script>(()=>{const b=document.getElementById("check"),s=document.getElementById("status");let paid='+JSON.stringify(!!paid)+';b.onclick=async()=>{if(b.disabled||document.querySelector(".rear-golden-notice"))return;b.disabled=true;try{if(!paid){const r=await fetch(location.origin+"/rear-golden-dec21",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",cache:"no-store"});if(!r.ok||!(await r.json()).paid)throw Error();paid=true;}s.textContent="受領済み：再表示で残高は変わらない。";b.textContent="獲得演出を再表示";window.dispatchEvent(new CustomEvent("zaamd-golden-reward",{detail:5}));}catch{s.textContent="確認できなかった。もう一度試そう。";}finally{b.disabled=false;}};})();</script></body></html>';
}

export async function canReadAnalytics(storage,session,now=Date.now()){
 if(!session)return false;
 return storage.transaction(tx=>analyticsOwner(tx,session,now));
}
export async function readAnalytics(storage,session,now=Date.now()){
 if(!session)return null;
 return storage.transaction(async tx=>{
  if(!await analyticsOwner(tx,session,now))return null;
  const raw=await tx.get(ANALYTICS_KEY),day=dayOf(now);
  const current=Number.isSafeInteger(raw?.ownerExcludedSince);
  const recent=rows=>(Array.isArray(rows)?rows:[]).filter(d=>Number.isInteger(d.day)&&d.day>day-DAYS&&d.day<=day).sort((a,b)=>b.day-a.day);
  const verified=current&&Number.isSafeInteger(raw.presenceVerifiedSince);
  const progress=await tx.get(PROGRESS_KEY),prologue=await tx.get(PROLOGUE_PROGRESS_KEY);
  return {day,prologueSince:prologue?.since??null,prologueDays:recent(prologue?.days),progressSince:progress?.since??null,progressDays:recent(progress?.days),visitorSince:verified?(raw.visitorSince??null):null,ownerExcludedSince:current?raw.ownerExcludedSince:null,days:verified?recent(raw.days):[],legacyDays:recent(current?raw.legacyDays:raw?.days),prePresenceDays:recent(verified?raw.prePresenceDays:current?raw.days:[]),presenceVerifiedSince:verified?raw.presenceVerifiedSince:null};
 });
}
const dateLabel=day=>new Date(day*dayMs).toISOString().slice(0,10);
const number=v=>Number.isSafeInteger(v)&&v>=0?v:0;
const sum=(rows,kind,field,mode)=>rows.reduce((n,r)=>n+number(mode?r[kind]?.[field]?.[mode]:r[kind]?.[field]),0);
export function analyticsPage(data){
 const rows=data.days,today=rows.filter(r=>r.day===data.day),week=rows.filter(r=>r.day>=data.day-6),columns=['guest','member'];
 const total=(subset,field,mode)=>columns.reduce((n,k)=>n+sum(subset,k,field,mode),0);
 const fmt=n=>n.toLocaleString('ja-JP');
 const estimates=subset=>columns.map(k=>estimateVisitors(subset,k));
 const estimate=subset=>{const v=estimates(subset);return v.includes(null)?'上限付近':'約'+fmt(v.reduce((a,b)=>a+b,0))+'人'};
 const unique=subset=>data.visitorSince===null?'未計測':estimate(subset);
 const breakdown=(subset,field,mode)=>'ゲスト '+fmt(sum(subset,'guest',field,mode))+' ／ 登録者 '+fmt(sum(subset,'member',field,mode));
 const uniqueBreakdown=subset=>{const v=estimates(subset);return data.visitorSince===null?'集計開始後に表示':'ゲスト '+(v[0]===null?'上限付近':fmt(v[0]))+' ／ 登録者 '+(v[1]===null?'上限付近':fmt(v[1]))};
 const period=(label,subset,start)=>'<section class="period"><h2>'+label+'</h2><div class="cards"><div class="card"><div class="caption">'+label+'のページ閲覧</div><strong>'+fmt(total(subset,'pageViews'))+'<span>回</span></strong><small>'+breakdown(subset,'pageViews')+'</small></div><div class="card"><div class="caption">'+label+'の訪問者（推計）</div><strong>'+unique(subset)+'</strong><small>'+uniqueBreakdown(subset)+'</small></div></div><p class="activity">活動開始 <b>'+fmt(total(subset,'starts'))+'回</b>　'+breakdown(subset,'starts')+'</p>'+(data.visitorSince!==null&&start<data.visitorSince?'<small>人数は計測開始日以降の部分集計。</small>':'')+'</section>';
 const ranked=Object.entries(pages).filter(([k])=>!['home','rear'].includes(k)).map(([k,v])=>({label:v,n:total(week,'pages',k)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n).slice(0,6);
 const max=ranked[0]?.n??1;
 const ranking='<section class="panel"><h2>人気ページ <small>過去7日間</small></h2><p class="hint">TOP MENU・REAR LINEを除く閲覧回数</p>'+(ranked.length?'<ol class="rank">'+ranked.map(x=>'<li><div class="rankline"><span>'+x.label+'</span><b>'+fmt(x.n)+'回</b></div><div class="track"><div class="fill" style="width:'+Math.round(x.n/max*100)+'%"></div></div></li>').join('')+'</ol>':'<p class="empty">まだ閲覧データがありません。</p>')+'</section>';
 const dayTable='<details class="daily"><summary>日別アクセス（直近30日）</summary><div class="scroll"><table><thead><tr><th>日付</th><th>閲覧回数</th><th>訪問者推計</th></tr></thead><tbody>'+rows.map(r=>'<tr><th>'+dateLabel(r.day).slice(5).replace('-','/')+'</th><td>'+fmt(number(r.guest?.pageViews)+number(r.member?.pageViews))+'</td><td>'+(data.visitorSince===null||r.day<data.visitorSince?'—':estimate([r]))+'</td></tr>').join('')+'</tbody></table></div>'+(!rows.length?'<p class="empty">記録なし</p>':'')+'</details>';
 const metric=(label,field,mode)=>'<tr><th>'+label+'</th><td>'+fmt(total(today,field,mode))+'</td><td>'+fmt(sum(week,'guest',field,mode))+'</td><td>'+fmt(sum(week,'member',field,mode))+'</td></tr>';
 const details=(title,field,labels)=>'<details><summary>'+title+'</summary><div class="scroll"><table><thead><tr><th>項目</th><th>今日<br>合計</th><th>7日<br>ゲスト</th><th>7日<br>登録者</th></tr></thead><tbody>'+Object.entries(labels).map(([k,v])=>metric(v,field,k)).join('')+'</tbody></table></div></details>';
 const brStarts='<section class="panel"><h2>FUMBLEZ BattleRoyal <small>プレイ開始</small></h2><div class="scroll"><table><thead><tr><th>モード</th><th>今日<br>合計</th><th>7日<br>ゲスト</th><th>7日<br>登録者</th></tr></thead><tbody>'+Object.entries(brPlayLabels).map(([k,v])=>metric(v,'brStarts',k)).join('')+'</tbody></table></div><p class="hint">新集計の対象は開始後のプレイ。オンライン対戦は参加者ごとに1回、CPU戦は各ステージ開始時に1回。</p></section>';
 const journeyPanel='<section class="panel"><h2>初回案内・FUMBLEZ導線 <small>操作回数</small></h2><p class="hint">新計測のみ。同一ページで同じ項目は1回まで。人数・離脱確定数ではない。通信失敗時は未計測。通常の閲覧集計とは別に1日1500イベントまで。</p><div class="scroll"><table><thead><tr><th>項目</th><th>今日<br>合計</th><th>7日<br>ゲスト</th><th>7日<br>登録者</th></tr></thead><tbody>'+Object.entries(journeyLabels).map(([k,v])=>metric(v,'journey',k)).join('')+'</tbody></table></div>'+ (rows.some(r=>r.day>=data.day-6&&(r.journeyEvents??0)>=DAILY_LIMIT)?'<p class="hint">導線集計上限に到達した日があります。</p>':'')+'</section>';
 const progressRows=data.progressDays??[],progressWeek=progressRows.filter(r=>r.day>=data.day-6);
 const pn=(subset,kind,stage)=>subset.reduce((n,r)=>n+number(r[kind]?.[stage]),0);
 const progressTable=(todayRows,weekRows)=>'<div class="scroll"><table><thead><tr><th>最後の到達場所</th><th>今日<br>合計</th><th>7日<br>ゲスト</th><th>7日<br>登録者</th></tr></thead><tbody>'+Object.entries(progressLabels).map(([key,label])=>'<tr><th>'+label+'</th><td>'+fmt(pn(todayRows,'guest',key)+pn(todayRows,'member',key))+'</td><td>'+fmt(pn(weekRows,'guest',key))+'</td><td>'+fmt(pn(weekRows,'member',key))+'</td></tr>').join('')+'</tbody></table></div>';
 const progressPanel='<section class="panel"><h2>最後に到達した場所</h2><p class="hint">新計測のみ。日ごと・同じタブの30分以内の次の到達で前の場所から移動。まだ利用中の人も含む。通信失敗や計測対象外の移動は追えないため、離脱確定数ではない。</p>'+(data.progressSince==null?'<p class="empty">計測開始待ち</p>':progressTable(progressRows.filter(r=>r.day===data.day),progressWeek))+(progressWeek.some(r=>r.limited)?'<p class="notice">到達場所の集計上限に達した日があります。</p>':'')+'</section>';
 const prologueRows=data.prologueDays??[];
 const prologueTable=(subset)=>{
  const counts=keys=>({guest:keys.reduce((n,k)=>n+pn(subset,'guest',k),0),member:keys.reduce((n,k)=>n+pn(subset,'member',k),0)});
  const esc=v=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const table=(title,entries)=>'<div class="scroll"><table><thead><tr><th>'+title+'</th><th>ゲスト</th><th>登録者</th></tr></thead><tbody>'+entries.map(x=>'<tr><th>'+esc(x.label)+'</th><td>'+fmt(x.guest)+'</td><td>'+fmt(x.member)+'</td></tr>').join('')+'</tbody></table></div>';
  const summary=[{label:'開始直後・読み込み（0%）',...counts(['loading'])}];
  for(let j=0;j<prologuePhases.length;j++){const p=prologuePhases[j],end=prologuePhases[j+1]?.start??prologueSteps.length;const indexes=Array.from({length:end-p.start},(_,i)=>p.start+i);summary.push({label:p.name+' ｜ '+(p.start+1)+'〜'+end+'/'+prologueSteps.length+'（'+Math.round((p.start+1)/prologueSteps.length*100)+'〜'+Math.round(end/prologueSteps.length*100)+'%地点）',...counts(indexes.flatMap(i=>['p'+i,'s'+i]))});}
  summary.push({label:'プロローグ完了（100%）',...counts(['complete'])},{label:'途中終了（場面未計測）',...counts(['skipUnknown'])});
  const skipped=counts(['skipUnknown',...prologueSceneLabels.map((_,i)=>'s'+i)]);
  const details=[['loading','カード読み込み・開始直後'],...prologueSceneLabels.flatMap((label,i)=>[['p'+i,label],['s'+i,'途中終了 ｜ '+label]]),['skipUnknown','途中終了（場面未計測）'],['complete','プロローグ完了（100%）']].map(([k,label])=>({label,...counts([k])})).filter(x=>x.guest+x.member>0);
  return details.length?table('最終到達区間',summary)+'<p class="hint">途中終了ボタンで終了：ゲスト '+fmt(skipped.guest)+' ／ 登録者 '+fmt(skipped.member)+'（上の区間に含む）。%は場面番号の割合で、経過時間や完了率ではない。</p><details><summary>場面ごとの内訳（全'+prologueSteps.length+'場面）</summary>'+table('最後に記録した場面',details)+'</details>':'<p class="empty">新計測の記録なし</p>';
 };
 const prologuePanel='<section class="panel" id="prologueAnalytics"><h2>プロローグ詳細 <small>最後の到達場面</small></h2><p class="hint">新計測のみ。同じ開始記録の30分以内の更新は、最後の場面に集約。途中終了と完了を区別。まだプレイ中の人も含む。通信断・急な終了では直前の記録になる場合がある。過去の離脱位置は復元できない。</p>'+prologueTable(prologueRows.filter(r=>r.day===data.day))+(prologueRows.some(r=>r.day===data.day&&r.limited)?'<p class="notice">本日の詳細集計上限に到達</p>':'')+prologueRows.filter(r=>r.day!==data.day).map(r=>'<details><summary>'+dateLabel(r.day)+'</summary>'+prologueTable([r])+(r.limited?'<p class="notice">詳細集計上限に到達</p>':'')+'</details>').join('')+'</section>';
 const dailyMetric=(subset,field,labels)=>'<div class="scroll"><table><thead><tr><th>項目</th><th>ゲスト</th><th>登録者</th></tr></thead><tbody>'+Object.entries(labels).map(([k,v])=>'<tr><th>'+v+'</th><td>'+fmt(sum(subset,'guest',field,k))+'</td><td>'+fmt(sum(subset,'member',field,k))+'</td></tr>').join('')+'</tbody></table></div>';
 const dailyDates=[...new Set([...rows,...progressRows].map(r=>r.day))].sort((a,b)=>b-a);
 const dailyJourney='<details class="daily"><summary>日別の導線・プレイ開始</summary><p class="hint">直近30日</p>'+dailyDates.map(d=>{
  const p=progressRows.find(r=>r.day===d),subset=rows.filter(r=>r.day===d);
  return '<details class="daily-date"><summary>'+dateLabel(d)+'</summary><h2>最後に到達した場所</h2>'+(p?dailyMetric([{guest:{progress:p.guest},member:{progress:p.member}}],'progress',progressLabels)+(p.limited?'<p class="notice">集計上限に到達</p>':''):'<p class="empty">未計測</p>')+'<h2>導線の操作回数</h2>'+dailyMetric(subset,'journey',journeyLabels)+'<h2>プレイ開始</h2>'+dailyMetric(subset,'brStarts',brPlayLabels)+'</details>';
 }).join('')+(!dailyDates.length?'<p class="empty">記録なし</p>':'')+'</details>';
 const starts='<details class="daily"><summary>日別の活動開始・集計上限</summary><div class="scroll"><table><thead><tr><th>日付</th><th>ゲスト</th><th>登録者</th><th>上限</th></tr></thead><tbody>'+rows.map(r=>'<tr><th>'+dateLabel(r.day).slice(5).replace('-','/')+'</th><td>'+fmt(number(r.guest?.starts))+'</td><td>'+fmt(number(r.member?.starts))+'</td><td>'+(number(r.events)>=DAILY_LIMIT?'到達':'—')+'</td></tr>').join('')+'</tbody></table></div></details>';
 const limited=rows.some(r=>r.day>=data.day-6&&number(r.events)>=DAILY_LIMIT);
 const legacy=data.legacyDays??[];
 const oldSummary=legacy.length?'<details><summary>運営者除外前の参考値</summary><p>旧集計には運営者自身の操作が含まれます。新しい集計には合算しません。</p><p>閲覧 '+fmt(total(legacy,'pageViews'))+'回 ／ 活動開始 '+fmt(total(legacy,'starts'))+'回（直近30日）</p></details>':'';
 const beforeFix=data.prePresenceDays??[];
 const fixSummary=beforeFix.length?'<details><summary>活動確認修正前の参考値</summary><p>自動公開確認等のアクセスが含まれる可能性があるため、新集計に合算しない。</p><p>閲覧 '+fmt(total(beforeFix,'pageViews'))+'回 ／ 活動開始 '+fmt(total(beforeFix,'starts'))+'回（直近30日）</p></details>':'';
 const exclusionNote='<p class="hint">運営者本人のログイン中のアクセスは集計対象外'+(Number.isSafeInteger(data.presenceVerifiedSince)?' ／ 新集計開始 '+dateLabel(dayOf(data.presenceVerifiedSince)):' ／ 新集計開始待ち')+'</p>';
 const note='<details><summary>集計方法と注意点</summary><p>訪問者はページ閲覧を記録できた登録ID・ゲストIDの重複を除いた推計。ゲストの期限切れ、別ブラウザ、登録前後は別人扱いになる場合があります。7日間の人数は日別の合算ではありません。</p><p>'+(data.visitorSince===null?'人数はまだ未計測。':'人数計測開始日：'+dateLabel(data.visitorSince)+'。開始日前の人数は不明。')+'</p><p>活動開始は5分以上活動が途切れた後の開始。実人数・対戦完了数・正確な離脱位置ではありません。運営者の登録アカウントでログイン中の操作は除外します。ログアウト中のゲスト操作は識別できません。1日'+DAILY_LIMIT+'イベントで集計停止。</p><p>閲覧数は既存通信が受理された交流サイト内のページ単位。TOP MENUは埋め込みREAR LINEの最初の活動通信、他も最初の活動通信。ページ取得だけでは集計しない。更新は別の閲覧として数えます。BattleRoyalは表示されたページの認証済み閲覧と、サーバーで成立した試合・ガイド開始を集計。旧静的サイト、通信失敗・制限時は対象外。</p><p>個人名・IP・端末識別子・アカウントID・個別閲覧履歴はこの集計に保存しません。到達場所の重複防止には無作為のタブ用符号と最新の分類のみを一時保持し、30分経過後の次回計測時に破棄します。</p></details>';
 return '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>運営用アクセス分析</title><style>*{box-sizing:border-box}body{margin:0;background:#10141b;color:#eef1f5;font:15px/1.5 system-ui,sans-serif}main{max-width:760px;margin:auto;padding:12px}a,h1,h2{color:#e6d4a0}header{display:flex;align-items:center;justify-content:space-between;gap:8px}a{font-size:13px;padding:8px 0}h1{font-size:22px;margin:8px 0 2px}h2{font-size:17px;margin:0 0 8px}h2 small{font-size:12px;color:#b6c2d2;font-weight:normal;margin-left:6px}.hint,small,.caption{color:#b6c2d2;font-size:12px}.hint{margin:2px 0 8px}.period,.panel,details{margin:12px 0;padding:12px;border:1px solid #374353;border-radius:10px;background:#171e29}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.card{min-width:0;padding:10px;border:1px solid #514a37;border-radius:8px;background:#202939}.card strong{display:block;font-size:clamp(20px,6vw,30px);line-height:1.2;margin:7px 0;color:#f0d38e;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.card strong span{font-size:13px;margin-left:2px}.card small{display:block;overflow-wrap:anywhere;font-size:11px}.activity{font-size:12px;color:#b6c2d2;margin:10px 0 0}.activity b{color:#eee}.rank{list-style:none;margin:0;padding:0}.rank li{margin:10px 0}.rankline{display:flex;justify-content:space-between;gap:8px;font-size:13px}.track{height:7px;border-radius:8px;background:#303c4e;margin-top:4px;overflow:hidden}.fill{height:100%;background:#b99a58;border-radius:8px}.scroll{overflow-x:auto;max-width:100%}table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}th,td{padding:7px 3px;border-bottom:1px solid #354052;text-align:right;overflow-wrap:anywhere}th:first-child{text-align:left;width:39%}th{font-weight:500;color:#cbd5e1}summary{font-weight:600;color:#e6d4a0;cursor:pointer;padding:3px 0;overflow-wrap:anywhere}details.daily>summary,details.daily-date>summary{position:sticky;top:0;z-index:3;background:#171e29;min-height:44px;display:list-item;padding:10px 3px;border-bottom:1px solid #374353}details.daily-date>summary{top:44px;z-index:2}details.daily[open]{padding-top:0}details p,.empty{font-size:13px;color:#b6c2d2}.notice{padding:8px;background:#342b1e;border-radius:6px;color:#efcf87;font-size:12px}@media(max-width:340px){main{padding:8px}.period,.panel,details{padding:9px}.card{padding:8px}.card strong{font-size:20px}table{font-size:11px}}</style></head><body><main><header><a href="/rear-home">← TOP MENU</a><a href="/rear-analytics">更新 ↻</a></header><h1>運営用アクセス分析</h1><p class="hint">日本時間 '+dateLabel(data.day)+' ／ 集計範囲内の数値</p>'+exclusionNote+(limited?'<p class="notice">集計上限に達した日があります。実際の利用数より少なく表示される場合があります。</p>':'')+period('今日',today,data.day)+period('過去7日間',week,data.day-6) +ranking +brStarts+prologuePanel+progressPanel+journeyPanel+dailyJourney+dayTable+'<h2>詳細データ</h2>'+details('ページ別閲覧数','pages',pages)+details('モードへの移動・開始','entries',modes)+details('待機から移動した先','fromWaiting',modes)+details('待機に戻る直前のモード','toWaiting',modes) +starts+fixSummary+oldSummary+note+'</main></body></html>';
}

// A single authenticated browser page-view signal. No extra background polling.
export function withBattleRoyalAnalytics(html,file){
 const page=({"online.html":"fumblez","deck-practice.html":"brGuide","practice.html":"brGuide","prologue.html":"brGuide","deck-rules.html":"brRules"})[file];
 if(!page||!html.includes('</body>'))return html;
 const script='<script>(()=>{if(window.top!==window)return;let sent=false;function view(){if(sent||document.hidden)return;sent=true;const page='+JSON.stringify(page)+';const category=page==="fumblez"&&new URLSearchParams(location.search).has("broadcast")?"brWatch":page;fetch("/battleroyal-api",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"view",input:{page:category}})}).catch(()=>{});}document.addEventListener("visibilitychange",view);if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",view,{once:true});else view();})();</script>';
 const result=html.replace('</body>',script+'</body>');
 return page==='brGuide'?withProgressAnalytics(result,'guide'):page==='brRules'?withProgressAnalytics(result,'rules'):result;
}

 // Observe only existing UI, never delay navigation or alter a dialog.
export function withJourneyAnalytics(html,mode){
 if(!['home','menu'].includes(mode)||!html.includes('</body>'))return html;
 const script='<script>(()=>{const mode='+JSON.stringify(mode)+';'+String.raw`
 if(window.top!==window)return;
 const sent=new Set(),$=id=>document.getElementById(id);
 function emit(event){if(sent.has(event)||document.hidden)return;sent.add(event);fetch(location.origin+'/battleroyal-api',{method:'POST',credentials:'same-origin',cache:'no-store',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'journey',input:{event}})}).catch(()=>{});}
 function scan(){if(mode==='home'){if($('characterGuide')?.open)emit('characterOpen');if($('christmasNotice')?.open)emit('christmasNotice');}else{const deck=$('deckEdit'),setup=$('setup');if(deck&&!deck.disabled&&setup&&!setup.hidden&&setup.getClientRects().length)emit('menuReady');}}
 function init(){const ids=mode==='home'?['characterGuide','christmasNotice']:['deckEdit','setup'];for(const id of ids){const el=$(id);if(el)new MutationObserver(scan).observe(el,{attributes:true,attributeFilter:['open','disabled','hidden','style','class']});}scan();}
 document.addEventListener('visibilitychange',scan);
 document.addEventListener('click',e=>{const el=e.target?.closest?.('a,button');if(!el||el.disabled)return;
 if(mode==='home'){if(el.id==='characterGuideClose')emit('characterSkip');else if(el.id==='characterGuideNext'&&el.textContent.trim()==='完了')emit('characterDone');else if(el.id==='christmasNoticeOpen')emit('christmasOpen');else if(el.id==='christmasNoticeLater')emit('christmasLater');else if(el.id==='battleRoyalEntrance')emit('homePlay');}
 else{if(!$('setup')||$('setup').hidden||!$('setup').contains(el))return;const event=({openGuide:'menuGuide',deckEdit:'menuDeck',join:'menuOnline',start:'menuCpu',backHome:'menuBack'})[el.id]||(el.getAttribute('href')==='./deck-rules.html'?'menuRules':null);if(event)emit(event);}
 },true);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
 })();`+'</script>';
 return withProgressAnalytics(html.replace('</body>',script+'</body>'),mode);
}

 // Passive instrumentation only: no new UI, no polling, no navigation delay.
 export function withProgressAnalytics(html,mode){
  if(!['home','menu','guide','rules'].includes(mode)||!html.includes('</body>'))return html;
  const script='<script>(()=>{const mode='+JSON.stringify(mode)+';'+String.raw`
  if(window.top!==window)return;
  const $=id=>document.getElementById(id),key='zaamd.last-stage.v1';
  let last='',lastAt=0,starting=false,leaving=false,menuReady=false,queued=false;
  function send(stage){
   if(document.hidden||stage===last&&Date.now()-lastAt<1800000)return;
   let q;try{
    let s=JSON.parse(sessionStorage.getItem(key)||'null');
    if(!s||!(/^[a-f0-9]{32}$/.test(s.token))||!Number.isSafeInteger(s.seq)||s.seq>=1000000)s={token:Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''),seq:0};
    q={token:s.token,seq:++s.seq,stage};sessionStorage.setItem(key,JSON.stringify(s));
   }catch{return;}
   last=stage;lastAt=Date.now();
   fetch(location.origin+'/battleroyal-api',{method:'POST',credentials:'same-origin',cache:'no-store',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'journey',input:q})}).catch(()=>{});
  }
  function visible(el){return !!el&&!el.hidden&&!!el.getClientRects().length}
  function scan(){
   if(document.hidden||leaving)return;
   if(mode==='home'){send($('christmasSkit')?.open?'christmasSkit':$('christmasNotice')?.open?'christmasNotice':$('characterGuide')?.open?'character':'home');return;}
   if(mode==='rules'){send('rules');return;}
   if(mode==='guide'){send(visible($('game'))?'guideBattle':'guide');return;}
   if(document.querySelector('.br-deck-editor[open]')){send('deck');return;}
   if(document.querySelector('.br-card-picker[open]')){send('cardPicker');return;}
   if(visible($('game'))){starting=false;menuReady=true;send('battle');return;}
   if($('setupError')?.textContent.trim()){starting=false;send('menuError');return;}
   if(starting&&$('start')?.disabled){send('start');return;}
   starting=false;
   const button=$('start'),resume=$('resume');
   if(visible($('setup'))&&((visible(button)&&!button.disabled)||(visible(resume)&&!resume.disabled)))menuReady=true;
   send(menuReady?'menuReady':'menuLoading');
  }
  document.addEventListener('click',e=>{
   const el=e.target?.closest?.('a,button');if(!el||el.disabled)return;
   if(mode==='home'&&el.id==='battleRoyalEntrance'){leaving=true;send('homePlay');}
   else if(mode==='home'&&el.tagName==='A'&&el.getAttribute('href')&&!el.getAttribute('href').startsWith('#')&&el.target!=='_blank'){leaving=true;send('other');}
   else if(mode==='menu'&&el.id==='start'){starting=true;send('start');}
   else if(mode==='menu'&&el.id==='openGuide'){leaving=true;send('guide');}
   else if(mode==='menu'&&el.getAttribute('href')==='./deck-rules.html'){leaving=true;send('rules');}
   else if(mode==='menu'&&el.id==='backHome'){leaving=true;send('home');}
  },true);
  function scheduleScan(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;scan();});}
  function init(){scan();new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'||r.target.id==='setupError'||r.target.parentElement?.id==='setupError'||r.type==='childList'&&[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('dialog')||n.querySelector?.('dialog')))))scheduleScan();}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','disabled'],characterData:true});}
  // Scan after actual click handlers have updated the UI, including modal opens.
  document.addEventListener('click',scheduleScan);
  document.addEventListener('visibilitychange',scan);
  window.addEventListener('pageshow',e=>{if(e.persisted){leaving=false;last='';scan();}});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
  })();`+'</script>';
  return html.replace('</body>',script+'</body>');
 }
