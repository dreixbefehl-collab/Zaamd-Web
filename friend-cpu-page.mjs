import {testPage} from './friend-test-page.mjs';
import {cpuEngineSource} from './friend-cpu-engine.mjs';
import {createCpuSession} from './friend-cpu.mjs';
// Derive the local practice UI from the existing battle UI, without its network transport.
export function makeCpuPage(){
 let html=testPage;
 const one=(a,b)=>{if(html.split(a).length!==2)throw Error("Practice UI marker missing: "+a.slice(0,60));html=html.replace(a,()=>b)};
 one("onlineMode=new URLSearchParams(location.search).get('online')==='1'","onlineMode=false");
 one("try{session=JSON.parse(sessionStorage.getItem(sessionKey)||'null')}catch{}","session=null;");
 one('</style></head>','\nhtml,body{overflow-x:hidden}main{padding:4px 2px}main>h1,main>p:first-of-type,main>.intro,main>.footer-note,main>p:last-child,#room>h2,#code,#seat,#ready,#refresh,#leave,#status,#lobby{display:none!important}#room{margin:0;padding:3px;border:0}#cpuLabel{color:#f5dc97;text-align:center;font-weight:bold;margin:6px 0}#cpuRestart{font-size:13px;padding:7px;width:auto}#cpuDifficultyBar{display:flex;align-items:center;justify-content:center;gap:8px;margin:6px 0;font-size:13px}#cpuDifficulty{font:inherit;color:inherit;background:#252b35;border:1px solid #9c8858;border-radius:4px;padding:6px 10px}#matchFound{display:none!important}</style></head>');
 one('<section id="room" hidden>','<div id="cpuLabel">CPU戦（戦績対象外）</div><div id="cpuDifficultyBar"><label for="cpuDifficulty">CPU難易度</label><select id="cpuDifficulty"><option value="NORMAL">NORMAL</option><option value="HARD" selected>HARD</option><option value="GAMER">GAMER</option></select></div><section id="room" hidden>');
 one('<button id="leave">ルームから退出</button>','<button id="leave" hidden>ルームから退出</button><button id="cpuRestart" type="button">CPU戦をやり直す</button>');
 const pollStart=html.indexOf('setInterval(()=>{\n if(!session||busy||autoStopped||document.hidden)return;');
 const pollEnd=html.indexOf('const music=$("music")',pollStart);
 if(pollStart<0||pollEnd<0)throw Error("Practice polling marker");
 html=html.slice(0,pollStart)+html.slice(pollEnd);
 const start=html.indexOf('async function run(action,extra={},automatic=false)'),end=html.indexOf('</script></body></html>',start);
 if(start<0||end<0)throw Error("Practice transport marker");
 const script=[
  'const cpuEngine='+cpuEngineSource+';',
  'const createLocalCpu='+createCpuSession.toString()+';',
  'let localCpu=null,localDifficulty="HARD";',
  'const localDialogue=()=>window.ZaamdPilotDialogue?.supportsRemote?window.ZaamdPilotDialogue.isEnabled():false;',
  'async function cpuRender(v){if(!v)return;if(v.status!==200){$("cpuLabel").textContent="CPU戦：操作を再試行してください。";return}await display(v.body);$("cpuLabel").textContent="CPU戦（戦績対象外）"}',
  'async function run(action,extra={}){if(busy||!localCpu)return;busy=true;controls();try{await cpuRender(localCpu.request(action,{...extra,dialogue:localDialogue()},Date.now()))}finally{busy=false;controls();syncMusic();showResult()}}',
  'async function cpuTick(){if(busy||!localCpu||document.hidden||game?.battle?.result)return;busy=true;let changed=false;try{const v=localCpu.step(Date.now(),localDialogue());if(v){changed=true;controls();await cpuRender(v)}}finally{busy=false;if(changed){controls();syncMusic();showResult()}}}',
  'function startCpu(){clearTimeout(resultTimer);$("resultOverlay").hidden=true;resultKey=null;lastRevision=null;rpsSeen=null;rpsLock=0;game=null;localCpu=createLocalCpu(cpuEngine,Math.random,Date.now(),localDifficulty);session=localCpu.session;autoStopped=false;busy=false;void run("status")}',
  '$("cpuRestart").onclick=()=>{if(busy)return;if(game?.phase==="battle"&&!game.battle.result&&!confirm("CPU戦をやり直しますか？"))return;startCpu()};',
  '$("cpuDifficulty").onchange=()=>{const next=$("cpuDifficulty").value;if(busy||(game?.phase==="battle"&&!game.battle.result&&!confirm("難易度を変更してCPU戦をやり直しますか？"))){$("cpuDifficulty").value=localDifficulty;return}localDifficulty=next;startCpu()};',
  'setInterval(cpuTick,700);',
  'const sendPractice=(type,data)=>{if(window.parent!==window)window.parent.postMessage({type,...data},location.origin)};',
  'const reportHeight=()=>sendPractice("zaamd-practice-height",{height:Math.ceil(document.querySelector("main").getBoundingClientRect().height)+12});',
  'new ResizeObserver(reportHeight).observe(document.querySelector("main"));',
  'musicToggle.addEventListener("click",()=>sendPractice("zaamd-practice-bgm",{on:musicOn}));music.addEventListener("playing",()=>sendPractice("zaamd-practice-bgm",{on:musicOn}));',
  'startCpu();'
 ].join('\n');
 return html.slice(0,start)+script+html.slice(end)
}
