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
 'inma-tap':[[860,520,.025,.065,'triangle']],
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
 'pilot-remove':[[190,48,.48,.19,'sawtooth'],[75,30,.38,.17,'triangle',.04]],
 'target-lock':[[500,800,.11,.10,'triangle'],[950,1250,.08,.10,'sine',.08]],
 attack:[[170,48,.23,.25,'triangle'],[240,85,.13,.10,'sawtooth',.03],[80,36,.25,.18,'sine',.09]],
 ram:[[70,150,.38,.20,'sawtooth'],[115,32,.34,.30,'triangle',.45],[60,28,.35,.17,'sine',.47]],
 slash:[[240,75,.18,.16,'sawtooth'],[340,105,.15,.12,'sawtooth',.09],[125,40,.25,.21,'triangle',.25]],
 scatter:[[140,45,.12,.20,'triangle'],[155,42,.12,.20,'triangle',.08],[130,36,.20,.23,'triangle',.16]],
 bullet:[[125,42,.10,.26,'triangle'],[90,30,.23,.23,'triangle',.19]],
 'beam-thin':[[190,440,.18,.15,'sawtooth'],[430,95,.38,.21,'sawtooth',.13],[120,42,.28,.17,'triangle',.35]],
 'beam-heavy':[[65,240,.70,.17,'sawtooth'],[110,410,.60,.13,'triangle',.14],[310,65,.90,.22,'sawtooth',.83],[95,29,.48,.27,'triangle',1]],
 'form-break':[[780,90,.24,.15,'sawtooth'],[110,45,.21,.12,'triangle',.12]],
 transform:[[125,880,.30,.14,'sawtooth'],[240,1750,.35,.11,'triangle',.12],[125,60,.26,.25,'triangle',.34],[680,1020,.24,.10,'sine',.38]],
 damage:[[125,36,.24,.29,'triangle'],[220,60,.12,.12,'sawtooth']],
 heal:[[500,710,.15,.10,'sine'],[710,990,.16,.09,'sine',.10]],
 destroy:[[110,28,.40,.20,'sawtooth'],[80,25,.33,.18,'triangle',.12]],
 'score-up':[[500,760,.13,.18,'triangle'],[760,1140,.20,.18,'sine',.13]],
 respawn:[[260,520,.18,.18,'triangle'],[520,880,.20,.17,'sine',.18],[880,1320,.22,.14,'triangle',.38]],
 reversal:[[200,1050,.23,.12,'triangle'],[90,45,.20,.15,'triangle',.12]],
 'special-god':[[280,980,.38,.15,'triangle'],[700,1500,.38,.09,'sine',.18]],
 'special-zechs':[[950,110,.4,.17,'sawtooth'],[140,48,.32,.15,'triangle',.27]],
 'special-zhift':[[260,1100,.29,.12,'triangle'],[1100,260,.29,.12,'sine',.13]],
 'special-zero':[[75,190,.55,.15,'triangle'],[330,800,.33,.12,'sine',.35]],
 'special-anastasiz':[[155,105,.36,.16,'triangle'],[105,440,.55,.15,'triangle',.26],[440,880,.3,.1,'sine',.55]]

};
// Filtered impact texture, layered with the original oscillator-based cues.
// [duration, gain, filter frequency, delay, filter type].
patterns['knight-gatling']=[[115,220,.48,.065,'triangle',0],[165,45,.15,.10,'sine',.645]];
patterns['knight-cross']=[[165,65,.09,.12,'triangle',.18],[210,48,.13,.17,'triangle',.41]];
patterns['king-double']=[[420,720,.20,.08,'sine'],[950,150,.12,.13,'triangle',.23],[950,150,.12,.13,'triangle',.31]];
patterns.missile=[[85,110,.12,.045,'triangle',0],[105,165,.19,.085,'triangle',.26],[135,45,.22,.15,'sine',.90]];
patterns['missile-heavy']=[[65,85,.14,.055,'triangle',0],[70,130,.23,.10,'triangle',.26],[95,30,.28,.20,'sine',.90]];
const attackNoise={attack:[[.16,.16,900,.025,'lowpass']],ram:[[.24,.12,480,0,'lowpass'],[.32,.22,800,.45,'lowpass']],slash:[[.19,.16,1750,0,'bandpass'],[.15,.13,2200,.1,'bandpass'],[.18,.17,1000,.27,'lowpass']],scatter:[[.095,.18,1800,0,'lowpass'],[.095,.18,1800,.08,'lowpass'],[.15,.20,1300,.16,'lowpass']],bullet:[[.075,.23,2100,0,'lowpass'],[.15,.13,800,.21,'lowpass']],'beam-thin':[[.40,.12,1800,.13,'bandpass']],'beam-heavy':[[.65,.09,650,.10,'bandpass'],[.95,.20,1350,.83,'lowpass']],damage:[[.16,.12,1000,0,'lowpass']],'pilot-remove':[[.35,.10,700,0,'lowpass']]};
attackNoise['knight-gatling']=Array.from({length:12},(_,i)=>[.042,.18,1150+(i%3)*180,i*.045,'lowpass']);
attackNoise['knight-cross']=[[.085,.21,3100,.125,'bandpass'],[.10,.17,850,.18,'lowpass'],[.095,.27,3400,.355,'bandpass'],[.18,.24,700,.41,'lowpass']];
attackNoise['king-double']=[[.20,.13,1300,.40,'lowpass'],[.23,.15,1100,.48,'lowpass']];
attackNoise.missile=[[.10,.035,650,0,'lowpass'],[.23,.13,1250,.26,'bandpass'],...Array.from({length:6},(_,i)=>[.16,.15,850,.90+i*.075,'lowpass'])];
attackNoise['missile-heavy']=[[.12,.045,500,0,'lowpass'],[.29,.16,900,.26,'bandpass'],...Array.from({length:6},(_,i)=>[.20,.19,520,.90+i*.075,'lowpass'])];
export function createBattleSe({Context=globalThis.AudioContext??globalThis.webkitAudioContext}={}){
 let ctx=null,master=null,noiseBuffer=null,enabled=true,foreground=true;
 const voices=new Set();
 function unlock(cue){
  if(!enabled||!foreground||!Context)return;
  try{if(!ctx){ctx=new Context();master=ctx.createGain();master.gain.value=.95;master.connect(ctx.destination);}if(ctx.state!=='running')ctx.resume().then(()=>{if(cue)play(cue);}).catch(()=>{});else if(cue)play(cue);}catch{}
 }
 function stop(){for(const o of voices){try{o.stop();}catch{}}voices.clear();}
 function noise(length,volume,hz,offset,type){
  if(voices.size>=16||!ctx.createBuffer||!ctx.createBufferSource||!ctx.createBiquadFilter)return;
  try{if(!noiseBuffer){noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const samples=noiseBuffer.getChannelData(0);let seed=9173;for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=seed/2147483648-1;}}
   const now=ctx.currentTime+Math.max(0,offset),source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();source.buffer=noiseBuffer;filter.type=type;filter.frequency.setValueAtTime(hz,now);filter.Q.value=.7;g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(volume,now+.005);g.gain.exponentialRampToValueAtTime(.0001,now+length);source.connect(filter);filter.connect(g);g.connect(master);voices.add(source);source.onended=()=>{voices.delete(source);source.disconnect();filter.disconnect();g.disconnect();};source.start(now);source.stop(now+length+.01);
  }catch{}
 }
 function play(name,offset=0){
  if(!enabled||!foreground||!ctx||ctx.state!=='running')return;
  for(const [start,end,length,volume,type,delay=0] of patterns[name]??[]){
   if(voices.size>=16)break;
   try{const now=ctx.currentTime+Math.max(0,offset)+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(start,now);o.frequency.exponentialRampToValueAtTime(end,now+length);g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(volume,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+length);o.connect(g);g.connect(master);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};o.start(now);o.stop(now+length+.01);}catch{}
  }
  for(const [length,volume,hz,delay,type] of attackNoise[name]??[])noise(length,volume,hz,offset+delay,type);
 }
 return {unlock,play,stop,setForeground(v){foreground=!!v;if(!foreground)stop();},setEnabled(v){enabled=!!v;if(!enabled)stop();}};
}

export const battleSe=createBattleSe();
export function mountBattleSe(){let hidden=false;const sync=()=>battleSe.setForeground(!document.hidden&&!hidden);document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',()=>{hidden=true;sync();});window.addEventListener('pageshow',()=>{hidden=false;sync();});document.addEventListener('click',e=>battleSe.unlock(e.target?.closest?.('button,a,select')?'ui-click':undefined),true);sync();}
