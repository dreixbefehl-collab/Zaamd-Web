// Real public guide, independent of the read-only owner preview and CPU streak.
import {createDeckBattleView} from './deck-battle-view.mjs';
import {battleSe} from './se.mjs';
export async function mountPublicGuide({$,artNode,assetVersion,music,selected,restore}){
 let state=null,offset=0,busy=false,active=false,view=null,queued=null;
 const clock=()=>Date.now()+offset;
 const error=copy=>{$('practiceError').textContent=copy;};
 const dialog=$('practiceFarewell'),next=$('practiceFarewellNext'),text=$('practiceFarewellText');
 const resume=document.createElement('button');resume.id='practiceResume';resume.type='button';resume.textContent='続きから始める';resume.hidden=true;$('practiceStart').after(resume);
 const intro=$('practiceIntro'),game=$('game');
 const makeView=()=>createDeckBattleView({playerId:'me',clock,artNode,assetVersion,playerName:id=>id==='me'?'YOU':String(id).toUpperCase(),onChoose:(windowId,field,value)=>{if(active&&!busy&&state?.phase==='battle'){queued={mode:'choose',id:state.id,windowId,field,value};}},onNext:()=>{}});
 async function send(input){
  if(busy)return false;busy=true;let success=false;
  try{const t=Date.now(),r=await fetch('/battleroyal-api',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'guide',input}),cache:'no-store',signal:AbortSignal.timeout(8000)});const body=await r.json();
   if(!r.ok){if(body.error!=='selection_closed')error('通信を確認して、もう一度試そう。');return false;}
   if(Number.isSafeInteger(body.serverNow))offset=body.serverNow-(t+Date.now())/2;
   state=body;success=true;error('');return true;
  }catch{error('通信を確認して、もう一度試そう。');return false;}
  finally{busy=false;if(success)render();}
 }
 function menu(){
  active=false;queued=null;view?.reset();battleSe.stop();music.setScene('menu');document.body.classList.remove('in-battle','in-practice');game.hidden=true;intro.hidden=false;$('pause').disabled=false;
  resume.hidden=!state||state.phase==='none';$('practiceStart').textContent=resume.hidden?'3人戦を練習する':'最初から始める';
  if(state?.selected)restore(state.selected);
 }
 function enter(){
  active=true;view=makeView();intro.hidden=true;game.hidden=false;document.body.classList.add('in-battle','in-practice');music.setScene('battle');render();
 }
 function render(){
  if(!active||!state)return;
  const phase=state.phase;
  if(phase==='none'){menu();return;}
  if(phase==='farewell'||phase==='reward'){
   active=true;view?.reset();battleSe.stop();music.setScene('menu');game.hidden=true;intro.hidden=false;document.body.classList.remove('in-battle','in-practice');
   if(phase==='reward'){if(!state.chips){void closeReward();return;}dialog.classList.add('reward');text.textContent=state.guest?state.chips+' CHIP（登録後に受取）':state.chips+' CHIP GET！！';next.textContent='↵';next.setAttribute('aria-label','メニューへ戻る');}
   else{dialog.classList.remove('reward');text.textContent=state.page.text;next.textContent=state.page.last?'↵':'▶︎';next.setAttribute('aria-label',state.page.last?'閉じる':'次のセリフ');}
   if(!dialog.open)dialog.showModal();return;
  }
  const isIntro=phase==='intro';
  $('practiceGuideText').textContent=isIntro?state.page.text:'';$('practiceContinue').disabled=!isIntro||busy;$('practiceContinue').textContent=state.page?.last?'↵':'▶︎';
  $('practiceGuide').dataset.paused=String(isIntro);
  $('ring').inert=isIntro;$('duel').inert=isIntro;$('choices').inert=isIntro;
  const defeated=state.match.survivalRules&&state.match.eliminated?.includes('me')&&(state.match.window?.kind!=='result'||state.match.window.before?.eliminated?.includes('me'));
  $('pause').textContent=defeated?'終了':'ガイド終了';
  $('pause').disabled=busy||phase==='victory'||!!state.match.winner;
  view.render(state.match,{size:3,wins:0,label:'ガイド付き練習',guideEnding:true,openingIntro:isIntro});
  if(isIntro)$('clock').textContent='ガイド中';
 }
 async function closeReward(){if(!state||busy)return;if(await send({mode:'ack',id:state.id})){if(dialog.open)dialog.close();location.assign('./online.html');}}
 $('practiceStart').onclick=async()=>{if(busy)return;const d=selected();if(!d.machine||!d.pilot)return;if(await send({mode:'start',...d}))enter();};
 resume.onclick=async()=>{if(busy||!state?.id)return;if(await send({mode:'resume',id:state.id}))enter();};
 $('practiceContinue').onclick=()=>{if(!busy&&state?.phase==='intro')void send({mode:'advance',id:state.id,phase:'intro',page:state.page.index});};
 $('pause').onclick=async()=>{if(busy||!state||!['intro','battle'].includes(state.phase))return;if(state.match.survivalRules&&state.match.eliminated?.includes('me')&&(state.match.window?.kind!=='result'||state.match.window.before?.eliminated?.includes('me'))){if(await send({mode:'end',id:state.id}))location.assign('./online.html');return;}if(await send({mode:'pause',id:state.id}))menu();};
 next.onclick=()=>{if(!busy&&state?.phase==='farewell')void send({mode:'advance',id:state.id,phase:'farewell',page:state.page.index});else if(state?.phase==='reward')void closeReward();};
 dialog.addEventListener('cancel',e=>{e.preventDefault();});
 setInterval(()=>{if(!active||!state||busy||document.hidden)return;if(queued){const q=queued;queued=null;void send(q);return;}if(state.phase==='battle'&&state.match.window&&clock()>=state.match.window.deadline+30||state.phase==='victory'&&clock()>=state.nextAt)void send({mode:'read'});else if(state.phase==='battle')render();},100);
 await send({mode:'read'});menu();
}
