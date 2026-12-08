import {testPage} from './friend-test-page.mjs';
import {cpuEngineSource} from './friend-cpu-engine.mjs';
import {cpuSessionSource,cpuRandomSource} from './friend-cpu-browser-source.mjs';
import {MAX_EVENTS,MAX_DURATION} from './friend-cpu-replay.mjs';
// Derive the local practice UI from the existing battle UI, without its network transport.
export function makeCpuPage(){
 let html=testPage;
 const one=(a,b)=>{if(html.split(a).length!==2)throw Error("Practice UI marker missing: "+a.slice(0,60));html=html.replace(a,()=>b)};
 one("challengeMode=new URLSearchParams(location.search).get('challenge')==='1',onlineMode=!challengeMode&&new URLSearchParams(location.search).get('online')==='1'","challengeMode=false,onlineMode=false");
 one("try{session=JSON.parse(sessionStorage.getItem(sessionKey)||'null')}catch{}","session=null;");
 one('</style></head>','\nhtml,body{overflow-x:hidden}main{padding:4px 2px}main>h1,main>p:first-of-type,main>.intro,main>.footer-note,main>.home-top,main>.home-bottom,main>p:last-child,#room>h2,#code,#seat,#ready,#refresh,#leave,#status,#lobby{display:none!important}#room{margin:0;padding:3px;border:0}#cpuLabel{color:#bfc6d1;text-align:center;font-size:12px;margin:4px 0}#cpuRestart{font-size:13px;padding:7px;width:auto}#cpuDifficultyBar{display:flex;align-items:center;justify-content:center;gap:8px;margin:6px 0;font-size:13px}#cpuDifficulty{font:inherit;color:inherit;background:#252b35;border:1px solid #9c8858;border-radius:4px;padding:6px 10px}#matchFound{display:none!important}</style></head>');
 one('<section id="room" hidden>','<div id="cpuLabel" role="status" hidden></div><div id="cpuDifficultyBar"><label for="cpuDifficulty">CPU難易度</label><select id="cpuDifficulty"><option value="NORMAL">NORMAL</option><option value="HARD" selected>HARD</option><option value="GAMER">GAMER</option></select></div><section id="room" hidden>');
 one('<button id="leave">ルームから退出</button>','<button id="leave" hidden>ルームから退出</button><button id="cpuRestart" type="button">CPU戦をやり直す</button>');
 one('<p id="resultReason"></p>','<p id="resultReason"></p><p id="cpuRewardResult" role="status"></p>');
 const pollStart=html.indexOf('setInterval(()=>{\n if(!session||busy||autoStopped||document.hidden)return;');
 const pollEnd=html.indexOf('const music=$("music")',pollStart);
 if(pollStart<0||pollEnd<0)throw Error("Practice polling marker");
 html=html.slice(0,pollStart)+html.slice(pollEnd);
 const start=html.indexOf('async function run(action,extra={},automatic=false)'),end=html.indexOf('</script></body></html>',start);
 if(start<0||end<0)throw Error("Practice transport marker");
 const script=[
  'const cpuEngine='+cpuEngineSource+';',
  'const createLocalCpu='+cpuSessionSource+';',
  'const makeRandom='+cpuRandomSource+';',
  'const eventLimit='+MAX_EVENTS+',durationLimit='+MAX_DURATION+';',
  'let localCpu=null,localDifficulty="HARD",rewardTicket=null,events=[],epoch=0,generation=0,rewardStatus="",rewardSent=false,rewardPayload=null,starting=false,rewardRetryTimer=0,rewardRetryAttempts=0;',
  'const rewardEnabled=window.parent!==window&&new URLSearchParams(location.search).get("reward")==="1";',
  'const localDialogue=()=>window.ZaamdPilotDialogue?.supportsRemote?window.ZaamdPilotDialogue.isEnabled():false;',
  'function cpuFailureCode(v){return [v?.error,v?.reason].filter(x=>typeof x==="string"&&/^[a-z_]{1,40}$/.test(x)).join(" / ")||"unknown"}',
  'function rewardLabel(){ const el=$("cpuLabel");el.dataset.rewardState=rewardStatus;el.textContent=rewardStatus;el.hidden=!rewardStatus||rewardStatus==="勝利でチップ獲得"||rewardStatus==="ゲスト：報酬対象外" }',
  'function invalidateReward(){rewardTicket=null;events=[];rewardStatus="報酬対象外";rewardLabel()}',
  'function record(entry){if(!rewardTicket)return;if(entry[0]>durationLimit||events.length>=eventLimit){invalidateReward();return}events.push(entry)}',
  'function cpuAt(){return Math.max(0,Date.now()-epoch)}',
  'async function rewardApi(action,data,timeout=3500){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{const res=await fetch("/account-api/"+action,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(data),signal:controller.signal});const v=await res.json();return {...v,ok:res.ok,status:res.status}}finally{clearTimeout(timer)}}',
  'function scheduleRewardRetry(current){if(rewardRetryTimer||rewardRetryAttempts>=3||!rewardPayload)return;const delay=[3500,11000,31000][rewardRetryAttempts++];rewardRetryTimer=setTimeout(()=>{rewardRetryTimer=0;if(current===generation&&!$("resultOverlay").hidden)void submitReward()},delay)}',
  'async function submitReward(){if(!rewardPayload||rewardSent)return;rewardSent=true;$("cpuRewardResult").className="";$("cpuRewardResult").textContent="チップ獲得を確認中…";const current=generation;try{const v=rewardEnabled&&typeof window.parent.claimCpuReward==="function"?await window.parent.claimCpuReward(rewardPayload):await rewardApi("cpuClaim",rewardPayload,40000);if(current!==generation)return;if(v.ok&&Number.isInteger(v.receipt?.awarded)){$("cpuRewardResult").textContent="+"+v.receipt.awarded+" CHIP 獲得！　所持 "+v.receipt.chips+" CHIP";$("cpuRewardResult").className=v.receipt.awarded>0?"chip-earned":"";if(v.receipt.awarded>0)$("cpuRewardResult").textContent="+"+v.receipt.awarded+" CHIP";rewardPayload=null}else if(v.status===429||v.status>=500||v.status===401||v.error==="invalid_lease"){$("cpuRewardResult").textContent="報酬は通信回復後に自動確認します。";scheduleRewardRetry(current)}else{$("cpuRewardResult").textContent="報酬を確認できませんでした。［"+cpuFailureCode(v)+"］";rewardPayload=null}}catch{if(current===generation){$("cpuRewardResult").textContent="報酬は通信回復後に自動確認します。";scheduleRewardRetry(current)}}finally{if(current===generation)rewardSent=false}}',
  'function finishReward(finalGame=game){const b=finalGame?.battle;if(!b?.result||rewardSent||rewardPayload||$("cpuRewardResult").textContent)return;if(b.result.winner!==(finalGame.white==="host"?"white":"black"))return;if(!rewardTicket){$("cpuRewardResult").textContent="チップ報酬対象外";return}rewardPayload={id:rewardTicket.id,events:events.slice()};rewardTicket=null;void submitReward()}',
  'window.addEventListener("online",()=>{if(rewardPayload&&!$("resultOverlay").hidden){clearTimeout(rewardRetryTimer);rewardRetryTimer=0;rewardRetryAttempts=0;void submitReward()}});',
  'async function cpuRender(v){if(!v)return;if(v.status!==200){$("cpuLabel").hidden=false;$("cpuLabel").textContent="CPU戦：操作を再試行してください。";return}if(v.body.game?.battle?.result)finishReward(v.body.game);const liveBattle=v.body.game?.phase==="battle"&&!v.body.game?.battle?.result;await display(v.body);$("cpuDifficultyBar").hidden=!!liveBattle;$("cpuDifficulty").disabled=!!liveBattle;sendPractice("zaamd-practice-phase",{battle:!!liveBattle});rewardLabel()}',
  'async function run(action,extra={}){if(busy||!localCpu)return;busy=true;controls();try{const data={...extra,dialogue:localDialogue()},at=cpuAt(),v=localCpu.request(action,data,at);if(v.status===200)record([at,"request",action,data]);else invalidateReward();await cpuRender(v)}finally{busy=false;controls();syncMusic();showResult();finishReward()}}',
  'async function cpuTick(){if(busy||!localCpu||document.hidden||game?.battle?.result)return;busy=true;let changed=false;try{const at=cpuAt(),dialogue=localDialogue(),v=localCpu.step(at,dialogue);record([at,"step",dialogue]);if(v){changed=true;controls();await cpuRender(v)}}finally{busy=false;if(changed){controls();syncMusic();showResult();finishReward()}}}',
  'async function startCpu(){if(starting||rewardSent)return;starting=true;const current=++generation;clearTimeout(resultTimer);$("resultOverlay").hidden=true;$("cpuRewardResult").textContent="";$("cpuRewardResult").className="";clearTimeout(rewardRetryTimer);rewardRetryTimer=0;rewardRetryAttempts=0;resultKey=null;lastRevision=null;rpsSeen=null;rpsLock=0;game=null;localCpu=null;rewardTicket=null;events=[];rewardPayload=null;rewardStatus="";busy=true;$("cpuDifficultyBar").hidden=false;$("cpuDifficulty").disabled=true;$("cpuRestart").disabled=true;sendPractice("zaamd-practice-phase",{battle:false});if(rewardEnabled&&window.parent.hasPendingCpuReward?.()){rewardStatus="前の報酬を自動確認中";rewardLabel();try{await window.parent.recoverCpuReward?.()}catch{}}if(rewardEnabled&&window.parent.hasPendingCpuReward?.()){rewardStatus="通信回復待ち：今回は練習戦"}else if(rewardEnabled){rewardStatus="報酬確認中";rewardLabel();try{const v=await rewardApi("cpuTicket",{difficulty:localDifficulty});if(v.ok&&v.ticket?.difficulty===localDifficulty&&Number.isInteger(v.ticket.seed)){rewardTicket=v.ticket;rewardStatus="勝利でチップ獲得"}else rewardStatus=v.status===401?"ゲスト：報酬対象外":"報酬対象外"}catch{rewardStatus="通信なし：報酬対象外"}}if(current!==generation)return;epoch=Date.now();localCpu=createLocalCpu(cpuEngine,rewardTicket?makeRandom(rewardTicket.seed):Math.random,0,localDifficulty,!!rewardTicket,invalidateReward);session=localCpu.session;autoStopped=false;starting=false;busy=false;$("cpuDifficulty").disabled=false;$("cpuRestart").disabled=false;rewardLabel();void run("status")}',
  '$("cpuRestart").onclick=()=>{if(busy||starting||rewardSent)return;if(game?.phase==="battle"&&!game.battle.result&&!confirm("CPU戦をやり直しますか？"))return;startCpu()};',
  '$("cpuDifficulty").onchange=()=>{const next=$("cpuDifficulty").value;if(busy||starting||rewardSent||(game?.phase==="battle"&&!game.battle.result)){$("cpuDifficulty").value=localDifficulty;return}localDifficulty=next;startCpu()};',
  'setInterval(cpuTick,700);',
  'window.getInterruptedCpuTicket=()=>rewardTicket&&game&&!game.battle?.result&&!presentationBattle?.result&&events.some(e=>e[1]==="request"&&e[2]!=="status")?rewardTicket.id:null;',
  'const sendPractice=(type,data)=>{if(window.parent!==window)window.parent.postMessage({type,...data},location.origin)};',
  'const reportHeight=()=>sendPractice("zaamd-practice-height",{height:Math.ceil(document.querySelector("main").getBoundingClientRect().height)+12});',
  'new ResizeObserver(reportHeight).observe(document.querySelector("main"));',
  'musicToggle.addEventListener("click",()=>sendPractice("zaamd-practice-bgm",{on:musicOn}));music.addEventListener("playing",()=>sendPractice("zaamd-practice-bgm",{on:musicOn}));',
  'startCpu();'
 ].join('\n');
 return html.slice(0,start)+script+html.slice(end)
}
