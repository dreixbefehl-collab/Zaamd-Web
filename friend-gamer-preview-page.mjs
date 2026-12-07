// Isolated, reward-free preview of the actual practice screen.
// Production makeCpuPage and server routes are deliberately unchanged.
import {makeCpuPage} from './friend-cpu-page.mjs';
import {createGamerSearchClient} from './friend-gamer-search-client.mjs';
export function makeGamerPreviewPage({rewards=false}={}){
 let html=makeCpuPage();
 const one=(a,b)=>{if(html.split(a).length!==2)throw Error('preview anchor '+a.slice(0,100));html=html.replace(a,()=>b)};
 one('const createLocalCpu=', 'const gamerClient=('+createGamerSearchClient.toString()+')();let gamerChoice=null,previewStopped=false;const createLocalCpu=');
 one('const rewardEnabled=window.parent!==window&&new URLSearchParams(location.search).get("reward")==="1";',rewards?'const rewardEnabled=window.parent!==window&&new URLSearchParams(location.search).get("reward")==="1";':'const rewardEnabled=false;');
 if(!rewards){
  one('let localCpu=null,localDifficulty="HARD"','let localCpu=null,localDifficulty="GAMER"');
  one('<option value="HARD" selected>HARD</option><option value="GAMER">GAMER</option>','<option value="HARD">HARD</option><option value="GAMER" selected>GAMER</option>');
 }
 if(rewards){
  one('v.ticket?.difficulty===localDifficulty&&Number.isInteger(v.ticket.seed)','v.ticket?.difficulty===localDifficulty&&v.ticket.version===3&&Number.isInteger(v.ticket.seed)');
  one('rewardTicket=v.ticket;rewardStatus="勝利でチップ獲得"','rewardTicket=v.ticket;rewardStatus=localDifficulty==="GAMER"?"勝利でチップ獲得":"練習戦：勝利CHIPなし"');
  one('rewardPayload={id:rewardTicket.id,events:events.slice()};rewardTicket=null;void submitReward()','if(localDifficulty!=="GAMER"){rewardTicket=null;$("cpuRewardResult").textContent="練習戦：勝利CHIPなし";return}rewardPayload={id:rewardTicket.id,clear:true};rewardTicket=null;void submitReward()');
  one('await rewardApi("cpuClaim",rewardPayload,40000)','await rewardApi("cpuClear",{id:rewardPayload.id},4000)');
  one('function record(entry){if(!rewardTicket)return;if(entry[0]>durationLimit||events.length>=eventLimit){invalidateReward();return}events.push(entry)}','function record(entry){if(rewardTicket&&entry[1]==="request"&&entry[2]!=="status")events=[entry]}');
 }

 one('const current=++generation;clearTimeout(resultTimer);','const current=++generation;gamerClient.cancel();gamerChoice=null;previewStopped=false;clearTimeout(resultTimer);');
 one('localDifficulty,!!rewardTicket,invalidateReward);','localDifficulty,!!rewardTicket,invalidateReward,{gamerPolicy:localDifficulty==="GAMER"?b=>{if(!gamerChoice||gamerChoice.revision!==b.revision||gamerChoice.turn!==b.turn)throw Error("missing_search");return gamerChoice.move}:null});');
 one('async function cpuTick(){if(busy||!localCpu||document.hidden||game?.battle?.result)return;busy=true;let changed=false;try{const at=cpuAt(),dialogue=localDialogue(),v=localCpu.step(at,dialogue);record([at,"step",dialogue]);if(v){changed=true;controls();await cpuRender(v)}}finally{busy=false;if(changed){controls();syncMusic();showResult();finishReward()}}}', `async function cpuTick(){
 if(busy||!localCpu||document.hidden||game?.battle?.result||previewStopped)return;
 busy=true;let changed=false;const current=generation,active=localCpu;
 try{
  const at=cpuAt(),dialogue=localDialogue(),position=active.gamerPending(at);let v;
  if(position){
   const label=$("cpuLabel");label.textContent="GAMER 思考中…";label.hidden=false;controls();
   const remaining=position.deadline-at;let finishedAt=at;
   try{
    const result=await gamerClient.search(position,{timeout:Math.max(1,Math.min(85000,remaining))});
    if(current!==generation||localCpu!==active||previewStopped)return;
    const end=finishedAt=cpuAt();
    if(end<position.deadline){gamerChoice={revision:position.revision,turn:position.turn,move:result.move};v=active.step(end,dialogue)}
    else v=active.step(end,dialogue);
   }catch(e){
    if(current!==generation||previewStopped)return;
    if((finishedAt=cpuAt())>=position.deadline)v=active.step(finishedAt,dialogue);
    else{previewStopped=true;invalidateReward();rewardStatus="CPUの思考を中止しました。再戦してください。";return}
   }finally{gamerChoice=null;rewardLabel()}

  }else v=active.step(at,dialogue);
  if(v){changed=true;controls();await cpuRender(v)}
 }finally{if(current===generation){busy=false;controls();if(changed){syncMusic();showResult();finishReward()}}}
}`);
 one('setInterval(cpuTick,700);','setInterval(cpuTick,700);window.addEventListener("pagehide",()=>{previewStopped=true;generation++;gamerClient.cancel()});');
 return html;
}
