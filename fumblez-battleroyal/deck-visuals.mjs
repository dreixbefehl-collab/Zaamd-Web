// Presentation-only helpers: timings mirror authoritative deck-play windows.
// Fallback only for results persisted before the new removal timing.
export const PILOT_REMOVE_MS=1600;
export function pilotImpactStage(events,remaining,removeMs=PILOT_REMOVE_MS){return events.some(e=>e.kind==='pilot-attack')?(remaining<=removeMs?'remove':'strike'):null;}
const node=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;};
function fighter(ring,id){return [...ring.querySelectorAll('.fighter')].find(f=>f.dataset.player===id);}
function targetCard(ring,id,key){const f=fighter(ring,id);return [...(f?.querySelectorAll('[data-card-key]')??[])].find(x=>x.dataset.cardKey===key)??f?.querySelector('.br-deck-stack');}
function center(el,ring){const r=ring.getBoundingClientRect(),q=el?.getBoundingClientRect();return q?{x:q.left+q.width/2-r.left-ring.clientLeft,y:q.top+q.height/2-r.top-ring.clientTop}:{x:r.width/2,y:r.height/2};}
function pos(n,x,y){n.style.left=x+'px';n.style.top=y+'px';}
function delta(n,name,point,origin){n.style.setProperty('--'+name+'-x',point.x-origin.x+'px');n.style.setProperty('--'+name+'-y',point.y-origin.y+'px');}
function time(n,ms,elapsed){n.style.setProperty('--deck-fx-ms',ms+'ms');n.style.setProperty('--deck-fx-delay',-Math.max(0,elapsed)+'ms');}
function faceCard(c,artNode,backNode){const wrap=node('div','br-deck-fx-card'),flip=node('div','br-deck-fx-flip'),front=artNode({pilot:c.pilot},'pilot'),back=backNode();front.classList.add('br-deck-fx-front');back.classList.add('br-deck-fx-back');flip.append(front,back);wrap.append(flip);return wrap;}
export function showDraw({ring,event,artNode,backNode,elapsed=0,duration=2000}){
 if(event?.batch){showBatchDraw({ring,event,artNode,backNode,elapsed,duration});return;}
 if(!event?.card)return;const dest=targetCard(ring,event.id,event.card.key),start=center(ring.querySelector(':scope > .br-deck-count [data-layer="0"]')??ring.querySelector(':scope > .br-deck-count'),ring),end=center(dest,ring),c=center(null,ring),card=faceCard(event.card,artNode,backNode);
 card.classList.add('br-deck-draw');if(event.discarded)card.classList.add('br-deck-draw-discard');else if(dest?.dataset.cardKey===event.card.key)dest.style.visibility='hidden';
 pos(card,c.x,c.y);delta(card,'from',start,c);delta(card,'to',end,c);time(card,duration,elapsed);ring.append(card);
}
export function showLockOn({ring,event,artNode,backNode,elapsed=0,duration=3500}){
 if(!event?.key)return;const source=center(fighter(ring,event.id)?.querySelector('.art>img'),ring),dest=center(targetCard(ring,event.target,event.key),ring),c=center(null,ring);
 const card=faceCard(event,artNode,backNode);card.classList.add('br-deck-lock-card');pos(card,c.x,c.y);delta(card,'from',dest,c);time(card,duration,elapsed);ring.append(card);
 const aim=node('div','br-deck-lock-aim');for(let i=0;i<4;i++)aim.append(node('i'));pos(aim,c.x,c.y);delta(aim,'from',source,c);delta(aim,'to',dest,c);time(aim,duration,elapsed);ring.append(aim);
}
// Use the defender's existing pilot area, not the middle of the battlefield.
function localPilotCard(ring,id,event,artNode,backNode){
 const stack=fighter(ring,id)?.querySelector('.br-deck-stack');
 if(!stack||!event?.pilot)return null;
 const box=stack.getBoundingClientRect(),at=center(stack,ring);
 if(!box.width||!box.height)return null;
 const card=faceCard(event,artNode,backNode);
 card.classList.add('br-deck-local-target');card.dataset.target=id;
 card.style.width=Math.min(box.width,box.height*.7)+'px';pos(card,at.x,at.y);
 // Temporarily replace the fan with a single upright target; preserve layout.
 stack.style.visibility='hidden';ring.append(card);return card;
}
export function showPilotStrike({ring,event,artNode,backNode,elapsed=0,duration}){
 const card=localPilotCard(ring,event.defender,event,artNode,backNode);
 if(!card)return null;
 card.classList.add('br-deck-strike-card');time(card,duration,elapsed);return card;
}
export function showPilotRemoval({ring,event,artNode,backNode,elapsed=0,duration=PILOT_REMOVE_MS}){
 if(!event?.removed?.length)return;const wrap=node('div','br-deck-remove-row');time(wrap,duration,elapsed);for(const c of event.removed){const card=faceCard(c,artNode,backNode);card.classList.add('br-deck-remove-card');wrap.append(card);}ring.append(wrap);
}

// Show the actual triggering card, then return it to its slot before the effect result.
export function showPilotAbility({ring,event,artNode,backNode,elapsed=0,duration=1000}){
 if(!event?.pilot)return;const source=targetCard(ring,event.owner,event.cardKey),c=center(null,ring),from=center(source,ring),card=faceCard(event,artNode,backNode);
 card.classList.add('br-deck-ability-card');pos(card,c.x,c.y);delta(card,'from',from,c);time(card,duration,elapsed);if(source?.dataset.cardKey===event.cardKey)source.style.visibility='hidden';ring.append(card);
}
export function showPilotEffectResult(ring,id,label,tone,fit=false){const f=fighter(ring,id),machine=f?.querySelector('.art>img:first-child');if(!machine)return;const at=center(machine,ring),n=node('strong','br-deck-effect-result');n.dataset.tone=tone;n.dataset.noticeOwner=id;n.textContent=label;pos(n,at.x,at.y);ring.append(n);if(fit){const half=n.getBoundingClientRect().width/2;pos(n,Math.max(half+2,Math.min(at.x,ring.clientWidth-half-2)),at.y);}}

export function batchDrawArrived(elapsed,duration){return elapsed>=duration*14/15;}
function showBatchDraw({ring,event,artNode,backNode,elapsed,duration}){
 if(batchDrawArrived(elapsed,duration))return;
 const start=center(ring.querySelector(':scope > .br-deck-count [data-layer="0"]'),ring),c=center(null,ring),machine=fighter(ring,event.id)?.querySelector('.art>img:first-child'),end=center(machine,ring);
 for(const [i,item] of event.cards.entries()){
  const card=faceCard(item.card,artNode,backNode);
  card.classList.add('br-deck-batch-card');if(item.discarded||item.slot==='grave')card.classList.add('br-deck-batch-discard');card.dataset.drawSlot=item.slot;card.dataset.drawOwner=event.id;card.dataset.drawKey=item.card.key;card.dataset.drawIndex=String(i);card.style.zIndex=String(44-i);card.style.setProperty('--fan-x',((i-(event.cards.length-1)/2)*93)+'%');card.style.setProperty('--fan-angle',((i-(event.cards.length-1)/2)*9)+'deg');
  pos(card,c.x,c.y);delta(card,'from',start,c);delta(card,'to',end,c);time(card,duration,elapsed);ring.append(card);
 }
}
