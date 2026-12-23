// Presentation-only adaptation of BattleRoyal deck-battle-view.mjs showAttackFx.
// The shared layout module remains the source of all machine/form/dice attack styles.
import {attackStyle,attackContactMs,appendMissileFx,MISSILE_DURATION,appendKingFx,KING_DURATION_MS,appendKnightFx,KNIGHT_CROSS_DURATION,KNIGHT_GATLING_DURATION} from '../fumblez-battleroyal/layout.mjs';
import {machineNames} from './card-catalog.mjs';
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
export function attackPresentation(event,unit){
 if(event?.type!=='attack'||!unit||![1,2,3].includes(event.diceCount))return null;
 const style=attackStyle(machineNames[unit.machine],unit.form,event.diceCount);
 const visual={source:event.from,target:event.to,style,heavy:style.endsWith('-heavy'),rebound:event.attack<event.df,hit:event.attack!==event.df};
 return {...visual,contact:attackContactMs(visual),duration:style==='knight-cross'?KNIGHT_CROSS_DURATION:style==='knight-gatling'?KNIGHT_GATLING_DURATION:style==='king-double'?KING_DURATION_MS:style.startsWith('missile-')?MISSILE_DURATION:visual.heavy?2300:style==='ram'?950:style==='scatter'?1000:850};
}
// CSS animations already respect the board's paused state. Explicitly pause
// the Web Animations API projectiles as well, without restarting finished shots.
export function pauseAttackFx(ring,paused){
 for(const a of ring.getAnimations({subtree:true}).filter(a=>a.id==='br-knight-fx'||a.effect?.target?.matches?.('.br-missile,.br-missile-exhaust,.br-missile-burst,.br-king-glow,.br-king-shot,.br-king-impact'))){
  if(paused&&a.playState==='running'){a.pause();a._fourPaused=true;}
  else if(!paused&&a._fourPaused){delete a._fourPaused;a.play();}
 }
}
export function clearAttackFx(ring){
 for(const a of ring.getAnimations({subtree:true}))if(a.id==='br-knight-fx')a.cancel();
 ring.querySelectorAll('.br-attack-fx').forEach(n=>n.remove());
 ring.querySelectorAll('.br-attack-lunge,.br-ram-source,.br-attack-impact,.impact-hit').forEach(n=>n.classList.remove('br-attack-lunge','br-ram-source','br-attack-impact','impact-hit'));
 delete ring.dataset.attackStyle;
}
export function showAttackFx(ring,visual,source,target){
 clearAttackFx(ring); if(!visual||!source||!target)return;
 const pilotCard=null, elapsed=0;
 if(!visual)return;
 const machine=source?.querySelector('.four-machine'),other=pilotCard??target?.querySelector('.four-machine');if(!machine||!other)return;
 const r=ring.getBoundingClientRect(),a=machine.getBoundingClientRect(),b=other.getBoundingClientRect();
 const x=a.x+a.width/2-r.x-ring.clientLeft,y=a.y+a.height/2-r.y-ring.clientTop,tx=b.x+b.width/2-r.x-ring.clientLeft,ty=b.y+b.height/2-r.y-ring.clientTop;
 const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)||1,angle=Math.atan2(dy,dx)*180/Math.PI;
 const style=visual.style,heavy=visual.heavy,hitMs=attackContactMs(visual);
 source.style.setProperty('--fx-elapsed',-elapsed+'ms');const victim=visual.rebound?source:target;if(visual.hit&&(visual.rebound||!style.startsWith('knight-')))victim.classList.add('br-attack-impact','impact-hit');victim.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');
 ring.dataset.attackStyle=style;ring.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');
 if(style==='lunge'){source.style.setProperty('--lunge-x',Math.round(dx/len*17)+'px');source.style.setProperty('--lunge-y',Math.round(dy/len*17)+'px');source.classList.add('br-attack-lunge');if(!visual.rebound)return;}
 const fx=node('div',undefined,'br-attack-fx');fx.dataset.effect=style;fx.setAttribute('aria-hidden','true');
 fx.style.setProperty('--fx-elapsed',-elapsed+'ms');fx.style.setProperty('--fx-travel-x',dx+'px');fx.style.setProperty('--fx-travel-y',dy+'px');fx.style.setProperty('--fx-angle',angle+'deg');fx.style.setProperty('--fx-length',len+'px');
 const at=(cls,cx,cy)=>{const n=node('span',undefined,cls);n.style.left=cx+'px';n.style.top=cy+'px';fx.append(n);return n;};
 if(style==='ram'){
  const card=machine.cloneNode(false);card.className='br-ram-card';card.style.left=(x-a.width/2)+'px';card.style.top=(y-a.height/2)+'px';card.style.width=a.width+'px';card.style.height=a.height+'px';fx.append(card);
  source.classList.add('br-ram-source');
 }else if(style.startsWith('beam-')){
  const color=style.split('-')[1];fx.dataset.color=color;fx.classList.toggle('br-heavy-beam',heavy);
  at('br-beam-charge',x,y);
  const ray=at('br-beam-track',x,y);ray.append(node('i',undefined,'br-beam-ray'));
  if(heavy){
   // Adapt Android _ShotBeamPainter FINAL BLOW: white core, colored middle,
   // blurred halo, wavering energy bands, muzzle flash and impact ring.
   const ns='http://www.w3.org/2000/svg',wave=document.createElementNS(ns,'svg');wave.setAttribute('viewBox','0 0 300 64');wave.setAttribute('preserveAspectRatio','none');wave.classList.add('br-beam-waves');
   for(let i=0;i<3;i++){const path=document.createElementNS(ns,'path');const y=19+i*13;path.setAttribute('d','M0 32 Q25 '+(y-12)+' 50 '+y+' T100 '+y+' T150 '+y+' T200 '+y+' T250 '+y+' T300 32');path.setAttribute('fill','none');path.setAttribute('stroke',i===1?'white':'var(--beam-glow)');path.setAttribute('stroke-width',i===1?'2':'3.5');path.setAttribute('stroke-linecap','round');path.style.setProperty('--wave-delay',(-i*130)+'ms');wave.append(path);}ray.firstChild.append(wave);
   at('br-beam-muzzle',x,y);at('br-beam-impact-ring',tx,ty);at('br-beam-screen-flash',r.width/2,r.height/2);
  }
 }else if(style==='slash'){
  const marks=at('br-slash-marks',tx,ty);
  for(let i=0;i<3;i++){const n=node('i');n.style.setProperty('--slash-angle',(-45+i*42)+'deg');n.style.setProperty('--slash-delay',(i*90)+'ms');marks.append(n);}
 }else if(style==='knight-cross'||style==='knight-gatling'){
  appendKnightFx(fx,style,machine,other,{x,y,tx,ty,elapsed});
 }else if(style==='king-double'){
  appendKingFx(fx,machine,{x,y,tx,ty,elapsed});
 }else if(style.startsWith('missile-')){
  appendMissileFx(fx,style,{x,y,tx,ty,width:r.width,height:r.height,elapsed});
 }else if(style==='scatter'||style==='bullet'){
  const count=style==='scatter'?7:1;
  for(let i=0;i<count;i++){
   const spread=style==='scatter'?(i-3)*5:0,px=tx+Math.cos((angle+90)*Math.PI/180)*spread,py=ty+Math.sin((angle+90)*Math.PI/180)*spread;
   const pellet=at('br-projectile',x,y);pellet.style.setProperty('--px',(px-x)+'px');pellet.style.setProperty('--py',(py-y)+'px');pellet.style.setProperty('--pellet-delay',(style==='scatter'?(i%3)*25:0)+'ms');
   if(style==='scatter'){const hole=at('br-card-hole',px,py);hole.style.setProperty('--pellet-delay',(i%3)*25+'ms');}
  }
 }
 if(!style.startsWith('knight-')){const flash=at('br-fx-impact',tx,ty);flash.style.setProperty('--fx-contact',hitMs+'ms');}if(visual.rebound){const shock=at('br-fx-impact br-df-rebound-flash',x,y);shock.style.setProperty('--fx-contact',hitMs+'ms');}
 ring.append(fx);
}
