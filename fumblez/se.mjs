// Local Web Audio effects; no downloads and no battle RNG dependency.
export function frameSounds(frame,previous){
 if(frame.kind==='dice'){
  const old=previous?.kind==='dice'?previous:null;
  const cues=[];
  if(!old)cues.push('roll');
  frame.locked.forEach((row,i)=>row?.forEach((locked,j)=>{
   if(locked&&!old?.locked[i]?.[j])cues.push(frame.faces[i][j]===1?'critical':frame.faces[i][j]===6?'fumble':'settle');
  }));
  return cues;
 }
 if(frame.kind==='finish')return frame.winner?['finish']:[];
 const event=frame.event;
 if(!event)return [];
 if(event.type==='reveal')return [event.kind==='pilot'?'reveal-team':'flip'];
 const cues={'form-break':'form-break',form:'transform',conversion:event.to===1?'conversion-good':'conversion-bad',ability:'ability',damage:'damage',heal:'heal',destroy:'destroy',reversal:'reversal'};
 return cues[event.type]?[cues[event.type]]:[];
}
const patterns={
 flip:[[900,240,.055,.10,'triangle']],
 'reveal-team':[[100,45,.20,.19,'triangle'],[440,660,.14,.08,'triangle']],
 roll:[[180,340,.08,.07,'square',0],[260,170,.08,.06,'square',.085],[150,290,.08,.06,'square',.17]],
 settle:[[430,210,.065,.15,'triangle']],
 critical:[[660,880,.11,.13,'sine'],[990,1320,.14,.08,'triangle',.05]],
 fumble:[[150,70,.17,.15,'sawtooth']],
 'conversion-good':[[220,650,.14,.10,'triangle'],[740,1300,.19,.12,'sine',.09]],
 'conversion-bad':[[780,140,.23,.12,'triangle']],
 ability:[[480,820,.16,.10,'triangle']],
 'form-break':[[780,90,.24,.15,'sawtooth'],[110,45,.21,.12,'triangle',.12]],
 transform:[[140,900,.27,.10,'sawtooth']],
 damage:[[135,48,.12,.18,'triangle']],
 heal:[[500,710,.15,.10,'sine'],[710,990,.16,.09,'sine',.10]],
 destroy:[[110,28,.40,.20,'sawtooth']],
 reversal:[[200,1050,.23,.12,'triangle'],[90,45,.20,.15,'triangle',.12]],
 finish:[[440,660,.14,.10,'triangle'],[660,880,.18,.10,'triangle',.12], [880,1100,.25,.09,'triangle',.25]]
};
export function createBattleSe({Context=globalThis.AudioContext??globalThis.webkitAudioContext}={}){
 let ctx=null,master=null,enabled=true;
 const voices=new Set();
 function unlock(){
  if(!enabled||!Context)return;
  try{if(!ctx){ctx=new Context();master=ctx.createGain();master.gain.value=.38;master.connect(ctx.destination);}if(ctx.state==='suspended')ctx.resume().catch(()=>{});}catch{}
 }
 function stop(){for(const o of voices){try{o.stop();}catch{}}voices.clear();}
 function play(name){
  if(!enabled||!ctx||ctx.state!=='running')return;
  for(const [start,end,length,volume,type,delay=0] of patterns[name]??[]){
   if(voices.size>=16)break;
   try{const now=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(start,now);o.frequency.exponentialRampToValueAtTime(end,now+length);g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(volume,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+length);o.connect(g);g.connect(master);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};o.start(now);o.stop(now+length+.01);}catch{}
  }
 }
 return {unlock,play,stop,setEnabled(v){enabled=!!v;if(!enabled)stop();}};
}
