// Local Web Audio effects; no downloads and no battle RNG dependency.
export function frameSounds(frame,previous){
 if(frame.kind==='dice'){
  const old=previous?.kind==='dice'?previous:null;
  const cues=[];
  if(!old||frame.active!=null&&frame.active!==old.active)cues.push('roll');
  else if(!frame.locked.some((row,i)=>row?.some((v,j)=>v&&!old.locked[i]?.[j]))&&frame.faces.some((row,i)=>row?.some((v,j)=>v!==old.faces[i]?.[j]&&!frame.locked[i][j])))cues.push('rattle');
  frame.locked.forEach((row,i)=>row?.forEach((locked,j)=>{
   if(locked&&!old?.locked[i]?.[j])cues.push(frame.faces[i][j]===1?'critical':frame.faces[i][j]===6?'fumble':'settle');
  }));
  return cues;
 }
 if(frame.kind==='impact')return ['damage'];
 if(frame.impactPlayed)return [];
 if(frame.kind==='finish')return [];
 const event=frame.event;
 if(!event)return [];
 if(event.type==='reveal')return [event.kind==='pilot'?'reveal-team':'flip'];
 const cues={'form-break':'form-break',form:'transform',conversion:event.to===1?'conversion-good':'conversion-bad',ability:'ability',attack:'attack',damage:'damage',heal:'heal',destroy:'destroy',reversal:'reversal'};
 return cues[event.type]?[cues[event.type]]:[];
}
export function phaseCue(kind){return ({target:'select-target','stance-turn':'select-stance','stance-target':'select-defense',duel:'select-dice',form:'select-form','form-turn':'select-form','form-target':'select-form',relocate:'select-hunt'})[kind]??null;}
const patterns={
 'your-turn':[[260,660,.18,.28,'triangle'],[660,1040,.22,.24,'triangle',.18]],
 'target-alert':[[920,440,.19,.26,'sawtooth'],[720,320,.23,.22,'triangle',.20]],
 'ui-click':[[680,440,.07,.15,'triangle']],
 'select-target':[[660,880,.09,.16,'triangle'],[880,1120,.10,.12,'triangle',.10]],
 'select-stance':[[440,680,.13,.15,'triangle'],[680,880,.10,.12,'sine',.13]],
 'select-defense':[[780,420,.14,.16,'triangle'],[520,800,.10,.12,'triangle',.15]],
 'select-dice':[[420,650,.07,.14,'square'],[650,920,.09,.12,'triangle',.08]],
 'select-form':[[280,880,.18,.13,'sawtooth']],
 'select-hunt':[[420,840,.14,.14,'triangle'],[840,1240,.12,.12,'sine',.14]],
 'choice-urgent':[[880,880,.075,.11,'sine']],
 flip:[[900,240,.055,.10,'triangle']],
 'reveal-team':[[100,45,.20,.19,'triangle'],[440,660,.14,.08,'triangle']],
 'entry-land':[[135,38,.24,.28,'triangle'],[280,65,.12,.12,'sawtooth']],
 'battle-start':[[220,440,.18,.18,'triangle'],[440,880,.24,.2,'triangle',.12]],
 roll:[[180,340,.075,.12,'triangle',0],[260,170,.075,.13,'square',.12],[150,290,.075,.12,'triangle',.24],[280,120,.085,.13,'square',.36],[160,320,.075,.12,'triangle',.48]],
 rattle:[[290,180,.035,.045,'triangle']],
 settle:[[165,56,.24,.34,'triangle'],[480,120,.085,.18,'square'],[95,55,.19,.14,'sine']],
 critical:[[180,65,.22,.30,'triangle'],[520,780,.13,.18,'triangle'],[780,1040,.20,.13,'triangle',.055]],
 fumble:[[175,45,.28,.32,'triangle'],[270,73,.18,.16,'sawtooth'],[82,38,.20,.13,'sine',.06]],
 'conversion-good':[[160,55,.24,.30,'triangle'],[420,960,.18,.18,'triangle',.025],[740,1300,.22,.12,'sine',.09]],
 'conversion-bad':[[165,50,.25,.30,'triangle'],[570,115,.23,.17,'triangle',.025]],
 ability:[[175,58,.25,.32,'triangle'],[380,720,.18,.18,'triangle',.025],[720,980,.20,.13,'sine',.10]],
 'pilot-lock-pip':[[1120,1120,.09,.11,'sine']],
 'pilot-lock-confirm':[[1560,1560,.70,.14,'sine']],
 'pilot-remove':[[540,95,.50,.12,'triangle']],
 'target-lock':[[500,800,.11,.10,'triangle'],[950,1250,.08,.10,'sine',.08]],
 attack:[[300,90,.20,.22,'sawtooth'],[95,50,.19,.18,'triangle',.06]],
 ram:[[95,380,.32,.17,'sawtooth'],[110,38,.25,.3,'triangle',.45]],
 slash:[[900,260,.12,.14,'sawtooth'],[1300,350,.14,.13,'sawtooth',.09],[750,170,.15,.15,'sawtooth',.18]],
 scatter:[[110,45,.18,.28,'square'],[280,65,.13,.16,'sawtooth',.08],[170,48,.18,.20,'triangle',.15]],
 bullet:[[220,55,.09,.28,'square'],[95,35,.18,.28,'triangle',.16]],
 'beam-thin':[[780,170,.30,.15,'sawtooth'],[1200,410,.20,.10,'triangle',.10]],
 'beam-heavy':[[90,490,.48,.14,'sawtooth'],[220,890,.38,.11,'triangle',.14],[520,100,.68,.20,'sawtooth',.49],[110,38,.28,.27,'triangle',1]],
 'form-break':[[780,90,.24,.15,'sawtooth'],[110,45,.21,.12,'triangle',.12]],
 transform:[[125,880,.30,.14,'sawtooth'],[240,1750,.35,.11,'triangle',.12],[125,60,.26,.25,'triangle',.34],[680,1020,.24,.10,'sine',.38]],
 damage:[[150,48,.23,.32,'triangle'],[440,90,.09,.12,'square']],
 heal:[[500,710,.15,.10,'sine'],[710,990,.16,.09,'sine',.10]],
 destroy:[[110,28,.40,.20,'sawtooth'],[80,25,.33,.18,'triangle',.12]],
 'score-up':[[500,760,.13,.18,'triangle'],[760,1140,.20,.18,'sine',.13]],
 respawn:[[260,520,.18,.18,'triangle'],[520,880,.20,.17,'sine',.18],[880,1320,.22,.14,'triangle',.38]],
 reversal:[[200,1050,.23,.12,'triangle'],[90,45,.20,.15,'triangle',.12]]

};
export function createBattleSe({Context=globalThis.AudioContext??globalThis.webkitAudioContext}={}){
 let ctx=null,master=null,enabled=true,foreground=true;
 const voices=new Set();
 function unlock(cue){
  if(!enabled||!foreground||!Context)return;
  try{if(!ctx){ctx=new Context();master=ctx.createGain();master.gain.value=.95;master.connect(ctx.destination);}if(ctx.state!=='running')ctx.resume().then(()=>{if(cue)play(cue);}).catch(()=>{});else if(cue)play(cue);}catch{}
 }
 function stop(){for(const o of voices){try{o.stop();}catch{}}voices.clear();}
 function play(name,offset=0){
  if(!enabled||!foreground||!ctx||ctx.state!=='running')return;
  for(const [start,end,length,volume,type,delay=0] of patterns[name]??[]){
   if(voices.size>=16)break;
   try{const now=ctx.currentTime+Math.max(0,offset)+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(start,now);o.frequency.exponentialRampToValueAtTime(end,now+length);g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(volume,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+length);o.connect(g);g.connect(master);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};o.start(now);o.stop(now+length+.01);}catch{}
  }
 }
 return {unlock,play,stop,setForeground(v){foreground=!!v;if(!foreground)stop();},setEnabled(v){enabled=!!v;if(!enabled)stop();}};
}

export const battleSe=createBattleSe();
export function mountBattleSe(){let hidden=false;const sync=()=>battleSe.setForeground(!document.hidden&&!hidden);document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',()=>{hidden=true;sync();});window.addEventListener('pageshow',()=>{hidden=false;sync();});document.addEventListener('click',e=>battleSe.unlock(e.target?.closest?.('button,a,select')?'ui-click':undefined),true);sync();}
