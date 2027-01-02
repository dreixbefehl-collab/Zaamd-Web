import {PILOT_REMOVE_MS,pilotImpactStage,showDraw,batchDrawArrived,showLockOn,showPilotStrike,showPilotRemoval,showPilotAbility,showPilotEffectResult} from './deck-visuals.mjs';
import {battleSe,phaseCue} from './se.mjs';
// Shared battle renderer. Consumes public snapshots only; local/remote controllers own all decisions.
import {resultStage,knockedOutIds,FORM_SHOWCASE_MS,transformationStage,stanceShowcaseMs,SP_CONVERT_AT_MS,ENTRY_STEP_MS,ENTRY_DROP_MS,ENTRY_HOLD_MS,openingDuration,dicePresentation,applyPresentationBoard,markFumbleReady,TARGET_SHOWCASE_MS,DRAW_SHOWCASE_MS,LOCK_ON_MS,godEyesFrame,specialReviveFrame,specialDisplayReady,specialCounterBeat} from './deck-play.mjs';
import {renderPilotStack,deckPileNode,createDeckChoiceView} from './deck-view-parts.mjs';
import {neighbours} from './core.mjs';
import {KNIGHT_FORM_ATTACKS} from './deck-battle.mjs';
import {showInmaDialogue,showInmaWarp} from './inma-dialogue.mjs';
import {seatPositions,diceLayout,attackVisual,attackStyle,attackContactMs,appendMissileFx,appendKingFx,appendKnightFx,hpTone} from './layout.mjs';
export function createDeckBattleView({root=document,playerId=null,clock=()=>Date.now(),artNode,assetVersion=()=>0,playerName=id=>id,playerIcon=()=>null,playerComment=()=>'',onChoose=()=>{},onNext=()=>{},preserveChoiceIds=[],pilotSummary=null,cpuPilotCards=null,perspectiveColors=!!cpuPilotCards}){
 const $=id=>root.querySelector('#'+id);
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const backNode=()=>{const img=node('img');img.src=new URL('./card-back.webp',import.meta.url).href;img.alt='裏向きのパイロットカード';img.addEventListener('error',()=>{img.src=new URL('../fumblez/card-back.webp',import.meta.url).href;},{once:true});return img;};
 const deckChoices=createDeckChoiceView({host:$('game'),playerId,artNode,onChoose,clock,pilotSummary});
 const displayName=id=>id==null?'':profileName(id);
 let lastKey='',lastNotice=0,lastCue='',lastTurn=null,lastUrgent='',lastSpeedBanner=null;
 if(!$('game').querySelector('.br-choice-prompt')){const promptBar=node('div',undefined,'br-choice-prompt');promptBar.hidden=true;promptBar.append(node('strong',''),node('small',''));$('game').insertBefore(promptBar,$('ring'));}
 // This display-only option is used by the CPU trial, never by the prologue or PvP.
 let currentPlayers={};
 const nameTone=id=>perspectiveColors&&playerId!==null?(id===playerId?' br-name-self':' br-name-cpu'):'';
 const profileName=id=>{if(id==null)return '';const deck=currentPlayers[id]?.deck;
  const pilot=cpuPilotCards&&id!==playerId?(deck?.main??deck?.grave?.find(c=>c.key==='main'))?.pilot:null;
  const shortName=pilot?cpuPilotCards.find(c=>c.id===pilot)?.name.split('・')[0]:null;
  const name=String(shortName??playerName(id)??'PLAYER');return !cpuPilotCards&&id===playerId&&name==='名無しの騎士'?'You':Array.from(name).slice(0,8).join('');};
 function profileLabel(id){
  const line=node('span',undefined,'who');
  const icon=playerIcon(id);
  if(typeof icon==='string'&&/^(guest|king|attendant|guard|fighter|knight|scholar|general|officer|emperor|cannon|sword|shield)$/.test(icon)){
   const img=node('img',undefined,'fighter-profile-icon');img.alt='';img.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+icon+'.webp';line.append(img);
  }else{const dot=node('span','●','fighter-profile-placeholder');dot.setAttribute('aria-hidden','true');line.append(dot);}
  line.append(node('span',profileName(id),'fighter-profile-name'+nameTone(id)));return line;
 }
 function notice(e){
  if(!e||!Number.isSafeInteger(e.seq)||e.seq<=lastNotice||!Number.isSafeInteger(e.at)||clock()<e.at)return;
  lastNotice=e.seq;
  if(clock()-e.at>=2200||!['nice','stake'].includes(e.type))return;
  if(e.type==='stake'&&(!Number.isSafeInteger(e.amount)||e.amount<=0||typeof e.targetName!=='string'))return;
  root.querySelector('.br-social-notice')?.remove();
  const n=node('div',undefined,'br-social-notice');n.setAttribute('role','status');
  const t=node('strong',e.type==='nice'?'NICE':String(e.amount)+' CHIP');
  const by=node('span',e.type==='nice'?'By '+String(e.name):String(e.name)+' → '+e.targetName);
  n.append(t,by);
  for(let i=0;i<8;i++){const star=node('i','✧');star.style.setProperty('--star-x',String(i%4*30)+'%');star.style.setProperty('--star-y',i<4?'-12px':'100%');star.style.setProperty('--star-delay',String(i*80)+'ms');n.append(star);}
  $('game').append(n);setTimeout(()=>n.remove(),Math.max(0,2200-(clock()-e.at)));
 }
 const pips={1:[[50,50]],2:[[25,25],[75,75]],3:[[25,25],[50,50],[75,75]],4:[[25,25],[75,25],[25,75],[75,75]],5:[[25,25],[75,25],[50,50],[25,75],[75,75]],6:[[25,22],[75,22],[25,50],[75,50],[25,78],[75,78]]};
 function paintDie(d,face){if(d.dataset.face===String(face))return;d.dataset.face=String(face);d.replaceChildren();for(const [x,y] of pips[face]){const pip=node('i');pip.style.left=x+'%';pip.style.top=y+'%';d.append(pip);}}
 function makeDie(face,rolling=false){const d=node('span',undefined,'die br-pip-die');paintDie(d,face);if(rolling)d.dataset.rolling='1';else{d.setAttribute('aria-label',String(face));d.classList.add('br-settled');if(face===1)d.classList.add('br-critical');if(face===6)d.classList.add('br-fumble');}return d;}
function diceBox(title,faces,color,rolling=false,outcome=null,isMe=false){const x=node('div',undefined,'dice-side '+color);x.append(node('strong',title,'br-dice-name'+(perspectiveColors&&playerId!==null?(isMe?' br-name-self':' br-name-cpu'):'')));const r=node('div',undefined,'dice-row');for(const v of faces)r.append(makeDie(rolling?1+Math.floor(Math.random()*6):v,rolling));const stack=node('div',undefined,'br-dice-stack');stack.append(r);x.append(stack);if(!rolling){if(outcome){x.dataset.outcome=outcome;x.querySelector('.br-dice-name').textContent=title+' '+(outcome==='win'?'WIN':outcome==='lose'?'LOSE':'DRAW');}const label=[faces.includes(1)?'Critical!':'',faces.includes(6)?'Fumble!':''].filter(Boolean).join(' / ');if(label)x.append(node('strong',label,'br-dice-call '+(faces.includes(6)?'fumble-call':'critical-call')));}return x;}
// Keep confirmed damage and recovery compact without discarding their totals.
function diceReason(roll){const a=roll.turnFaces,b=roll.targetFaces,af=a.includes(6),bf=b.includes(6);if(af!==bf)return '片方だけ6 → FUMBLE';if(a.length!==b.length)return a.length+'個 vs '+b.length+'個：個数の相性';const sa=a.reduce((x,y)=>x+y,0),sb=b.reduce((x,y)=>x+y,0);return '合計 '+sa+' vs '+sb+(sa===sb?'：あいこ':'：小さい方が勝利');}
function resultText(p){
 const totals=new Map(),kos=[];
 const label=id=>displayName(id);
 for(const e of p.events){
  if(e.kind==='damage'||e.kind==='heal'){
   const t=totals.get(e.id)??{damage:0,heal:0};t[e.kind]+=e.amount;totals.set(e.id,t);
  }else if(e.kind==='ko')kos.push(e.killer?label(e.killer)+' 撃破！':label(e.victim)+' 自滅！！');
  else if(e.kind==='double-ko')kos.push('双方撃破！');
 }
 const lines=[...totals].map(([id,t])=>label(id)+' '+[t.damage?'被弾 '+t.damage:'',t.heal?'回復 '+t.heal:''].filter(Boolean).join(' / '));
 if(kos.length)lines.push(kos.join(' / '));
 const spent=p.events.filter(e=>e.kind==='sp-spent');if(spent.length)lines.push(spent.map(e=>label(e.id)).join('・')+' SP使用済');
 if(p.events.some(e=>e.kind==='reroll'))lines.push('あいこ！ 振り直し');
 const hit=p.events.find(e=>e.kind==='attack-result');if(hit)lines.push(hit.rebound?'DF '+hit.defense+' − 攻撃 '+hit.attack+' ＝ '+hit.rebound+' 反動ダメージ':'攻撃 '+hit.attack+' − DF '+hit.defense+' ＝ '+hit.damage);
 return lines.join('\n');
}
const pilotLabels={arkin:'アーキン',ray:'レイ',jake:'ジェイク',arts:'アーツ',bull:'ブル',fan:'ファン',gil:'ギル',oath:'オース',emperor:'皇帝',shield:'盾',sword:'剣',cannon:'砲','kul-master':'クル','emperor-master':'皇帝','arkin-master':'アーキン','bull-master':'ブル',inma:'INMA'};
 const pilotEffects={ray:'直接ダメージ',jake:'HP回復',arts:'攻撃値上昇',bull:'攻撃値＋50',gil:'DF＋50',oath:'HP回復',emperor:'HP回復',shield:'直接ダメージ',sword:'直接ダメージ',cannon:'直接ダメージ','kul-master':'能力発動','emperor-master':'能力発動','arkin-master':'能力発動','bull-master':'攻撃値＋50',inma:'カウント・攻撃値'};
 function pilotCaption(e){return (pilotLabels[e.pilot]??'パイロット')+'！\n'+(e.kind==='pilot-conversion'?'出目 '+e.from+' → '+e.to:e.bonusKind?(e.bonusKind==='df'?'DF':'攻撃')+'＋'+e.bonus:e.countAfter!==undefined?'カウント '+e.countBefore+' → '+e.countAfter:e.preventedSelfDamage?'自滅回避！':pilotEffects[e.pilot]??'能力発動');}
 const formNames=['壱式','弐式','参式'];
function showTargetClash(w,board){
 const ring=$('ring'),rect=ring.getBoundingClientRect(),ids=[board.turn,w.target];if(!ids[1]||!rect.width||!rect.height)return;
 const layer=node('div',undefined,'br-target-clash');layer.setAttribute('aria-hidden','true');layer.style.setProperty('--clash-delay',-Math.max(0,TARGET_SHOWCASE_MS-(w.deadline-clock()))+'ms');
 const originals=ids.map(id=>[...ring.querySelectorAll('.fighter')].find(f=>f.dataset.player===id)?.querySelector('.art>img:first-child'));if(originals.some(x=>!x))return;
 const boxes=originals.map(e=>e.getBoundingClientRect()),cx=(boxes[0].left+boxes[0].width/2+boxes[1].left+boxes[1].width/2)/2,cy=(boxes[0].top+boxes[0].height/2+boxes[1].top+boxes[1].height/2)/2;
 const dx=boxes[1].left+boxes[1].width/2-(boxes[0].left+boxes[0].width/2),dy=boxes[1].top+boxes[1].height/2-(boxes[0].top+boxes[0].height/2),length=Math.hypot(dx,dy)||1;
 // Animate the two existing machine images, just as the normal lunge does.
 // Only the contact flash belongs to the overlay; never duplicate a card.
 const baseTranslations=originals.map(e=>{const value=getComputedStyle(e).translate;return value==='none'?['0px','0px']:value.split(' ');});
 for(let i=0;i<2;i++){const b=boxes[i],machine=originals[i],offset=Math.min(length*.22,Math.min(b.width,b.height)*.35)*(i===0?-1:1);machine.style.setProperty('--clash-x',(cx+dx/length*offset-b.left-b.width/2)+'px');machine.style.setProperty('--clash-y',(cy+dy/length*offset-b.top-b.height/2)+'px');machine.style.setProperty('--clash-delay',layer.style.getPropertyValue('--clash-delay'));machine.style.setProperty('--clash-origin-x',baseTranslations[i][0]??'0px');machine.style.setProperty('--clash-origin-y',baseTranslations[i][1]??'0px');machine.closest('.fighter').classList.add('br-deck-clash-fighter');machine.classList.add('br-deck-clash-machine');}
 const flash=node('span',undefined,'br-clash-contact');flash.style.left=(cx-rect.left)+'px';flash.style.top=(cy-rect.top)+'px';layer.append(flash);ring.append(layer);
}
function showTransformation(w,board){
 const change=w.transformation;if(!change)return;
 const fighter=board.players[change.id],panel=node('div',undefined,'form-showcase'),cards=node('div',undefined,'form-showcase-cards');
 panel.setAttribute('aria-label','騎 '+formNames[change.from-1]+'から'+formNames[change.to-1]+'へ変形');
 const old=artNode({...fighter,form:change.from},'machine'),next=artNode({...fighter,form:change.to},'machine');
 old.className='form-prior';next.className='form-next';old.alt=formNames[change.from-1];next.alt=formNames[change.to-1];
 cards.append(old,next);
 const label=node('strong',(change.id===playerId?'':displayName(change.id)+'：')+formNames[change.to-1]+'へ変形！','form-announcement');
 panel.append(cards,label);
 panel.style.setProperty('--form-time',FORM_SHOWCASE_MS+'ms');
 panel.style.setProperty('--form-delay',-Math.max(0,FORM_SHOWCASE_MS-(w.deadline-clock()))+'ms');
 $('ring').append(panel);
}
const stanceNames={attack:'AT',defense:'DF',sp:'SP'};
function updateSpConversion(value,w){
 if(!value||w?.kind!=='stance-showcase'||w.showcase?.stance!=='sp'||value.dataset.window!==String(w.id))return;
 const converted=clock()>=w.deadline-stanceShowcaseMs('sp')+SP_CONVERT_AT_MS;
 const state=converted?'attack':'sp';if(value.dataset.state===state)return;
 value.dataset.state=state;value.textContent=converted?'攻撃値＋'+Number(value.dataset.sp)*50:'SP '+value.dataset.sp;
 if(converted&&clock()<w.deadline-300)battleSe.play('score-up');
}
function showStance(w,board){
 const s=w.showcase;if(!s||!board.players[s.id])return;
 const panel=node('div',undefined,'form-showcase stance-showcase '+(s.side==='turn'?'green':'red')),cards=node('div',undefined,'stance-showcase-cards');
 const img=artNode(board.players[s.id],'machine');img.className='stance-showcase-card';panel.dataset.stance=s.stance;img.alt=stanceNames[s.stance]+'モード';
 img.style.setProperty('--stance-angle',s.stance==='defense'?'90deg':s.stance==='sp'?'180deg':'0deg');
 cards.append(img);
 const label=node('strong',displayName(s.id)+'：'+stanceNames[s.stance]+'モード','form-announcement');
 if(s.stance==='sp'&&board.spTurnRules){label.append(node('small','ダイス振り直し・残り'+(3-(board.players[s.id].spTurns??0))+'回','stance-pilot-note'));}else if(s.stance==='sp'){
  const sp=board.players[s.id].spBase??board.players[s.id].sp,conversion=node('div',undefined,'br-sp-conversion');
  const value=node('strong','SP '+sp,'br-sp-transform-value');value.dataset.sp=String(sp);value.dataset.window=String(w.id);conversion.append(value);label.append(conversion);updateSpConversion(value,w);
  label.append(node('small',board.players[s.id].spPermanent?'使用後はSP0・今回の能力は有効':'攻撃値上限650・パイロット能力は今回有効','stance-pilot-note'));
 }else if(s.stance==='defense'){
  const defense=node('strong','DF '+board.players[s.id].df+'！','br-df-showcase-value');label.append(defense);
 }
 panel.append(cards,label);
 const duration=board.spTurnRules?1500:stanceShowcaseMs(s.stance);
 panel.style.setProperty('--stance-time',Math.min(duration,1500)+'ms');
 panel.style.setProperty('--stance-delay',-Math.max(0,duration-(w.deadline-clock()))+'ms');
 panel.setAttribute('aria-label',displayName(s.id)+' '+stanceNames[s.stance]+'モード確定');
 $('ring').append(panel);
}
// A transient overlay travels across the actual machine centres, without moving a grid seat.
function showAttackFx(visual,fighters,before,w,pilotCard=null){
 if(!visual)return;
 const source=fighters.find(f=>f.dataset.player===visual.source),target=fighters.find(f=>f.dataset.player===visual.target);
 const machine=source?.querySelector('.art>img'),other=pilotCard??target?.querySelector('.art>img');if(!machine||!other)return;
 const ring=$('ring'),r=ring.getBoundingClientRect(),a=machine.getBoundingClientRect(),b=other.getBoundingClientRect();
 const x=a.x+a.width/2-r.x-ring.clientLeft,y=a.y+a.height/2-r.y-ring.clientTop,tx=b.x+b.width/2-r.x-ring.clientLeft,ty=b.y+b.height/2-r.y-ring.clientTop;
 const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)||1,angle=Math.atan2(dy,dx)*180/Math.PI;
 const style=visual.style,heavy=visual.heavy,hitMs=attackContactMs(visual);
 const elapsed=Math.max(0,(w.impactMs??1500)-(w.deadline-clock()));
 source.style.setProperty('--fx-elapsed',-elapsed+'ms');const victim=visual.rebound?source:target;if(!pilotCard&&(visual.rebound||!style.startsWith('knight-')))victim.classList.add('br-attack-impact');const hp=pilotCard?null:victim.querySelector('.br-hp-value');if(hp&&before.players[victim.dataset.player])hp.dataset.beforeHp='HP '+before.players[victim.dataset.player].hp;victim.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');
 ring.dataset.attackStyle=style;ring.style.setProperty('--fx-hit',Math.max(0,hitMs-elapsed)+'ms');
 if(style==='lunge'){source.style.setProperty('--lunge-x',Math.round(dx/len*17)+'px');source.style.setProperty('--lunge-y',Math.round(dy/len*17)+'px');source.classList.add('br-attack-lunge');if(!pilotCard&&!visual.rebound)return;}
 const fx=node('div',undefined,'br-attack-fx');fx.dataset.effect=style;fx.setAttribute('aria-hidden','true');
 fx.style.setProperty('--fx-elapsed',-elapsed+'ms');fx.style.setProperty('--fx-travel-x',dx+'px');fx.style.setProperty('--fx-travel-y',dy+'px');fx.style.setProperty('--fx-angle',angle+'deg');fx.style.setProperty('--fx-length',len+'px');
 const at=(cls,cx,cy)=>{const n=node('span',undefined,cls);n.style.left=cx+'px';n.style.top=cy+'px';fx.append(n);return n;};
 if(style==='ram'){
  const card=artNode(before.players[visual.source],'machine');card.className='br-ram-card';card.style.left=(x-a.width/2)+'px';card.style.top=(y-a.height/2)+'px';card.style.width=a.width+'px';card.style.height=a.height+'px';fx.append(card);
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
function showScoreTransfer(p,w){
 const ring=$('ring'),r=ring.getBoundingClientRect(),elapsed=Math.max(0,(w.koMs??2100)+(w.respawnMs??0)-(w.deadline-clock()));
 for(const id of p.ring){
  const old=w.before.scores[id]??0,now=p.scores[id]??0,delta=now-old,changes=p.events.filter(e=>e.kind==='ko').flatMap(e=>e.changes??[]).filter(e=>e.id===id),earned=changes.some(e=>e.delta>0),lost=changes.some(e=>e.delta<0);if(!delta&&!changes.length)continue;
  const score=[...ring.querySelectorAll('.fighter')].find(f=>f.dataset.player===id)?.querySelector('.br-score');if(!score)continue;
  const target=score.getBoundingClientRect();const unit='点';score.dataset.previousScore=old+unit;score.classList.add('br-score-arrival');score.style.setProperty('--score-elapsed',-elapsed+'ms');
  const fly=node('div',undefined,'br-score-flight');fly.dataset.player=id;fly.dataset.delta=String(delta);fly.append(node('small',displayName(id)),node('strong',earned&&lost?'＋1 / −1点':delta>0?'＋'+delta+unit+'獲得！':delta+unit));
  fly.style.setProperty('--score-x',(target.x+target.width/2-r.x-r.width/2)+'px');fly.style.setProperty('--score-y',(target.y+target.height/2-r.y-r.height/2)+'px');fly.style.setProperty('--score-elapsed',-elapsed+'ms');ring.append(fly);
  if((delta>0||earned)&&elapsed<400)battleSe.play('score-up',.35);
 }
}
// Only one area draws attention in each presentation frame.
function focusNotice(w,stage,alertKind){
 const game=$('game'),ring=$('ring'),status=$('status'),result=$('result');
 const set=focus=>{game.dataset.noticeFocus=focus;};
 if(!w){set(ring.querySelector('.br-victory')?'local':'status');return;}
 if(game.querySelector('.br-deck-choice-screen')){set('modal');return;}
 if(alertKind){set('local');return;}
 if(w.kind==='result'){
  const ability=ring.querySelector('.br-deck-ability-card');
  if(ability){set('local');return;}
  const notices=[...ring.querySelectorAll('.br-deck-effect-result,.br-hp-changes,.br-life-banner')];
  if(notices.length){
   set('local');return;
  }
  if(stage==='rolling'){result.textContent='';set('dice');return;}
  if(stage==='normal'){if(result.textContent==='変換前の出目')result.textContent='';set('dice');return;}
  if(result.textContent&&status.textContent&&status.textContent!=='戦闘結果'&&!result.textContent.includes(status.textContent))result.textContent=status.textContent+'\n'+result.textContent;
  set(result.textContent?'summary':'status');return;
 }
 if(w.kind==='speed-reroll'){set('dice');return;}
 if(w.kind==='target'&&w.submitted?.target){set('local');return;}
 if(['stance-showcase','standby-showcase','opening','inma-ready','inma-dialogue','inma-warp','inma-vanish','god-eyes','special-revive','special-ko','social-notice','transform'].includes(w.kind)){
  set('local');return;
 }
 if(['target-showcase','draw-turn','draw-target','lock-on'].includes(w.kind)){set('local');return;}
 set('prompt');
}
function render(p,run){
 if(!p)return;currentPlayers=p.players;const w=p.window,formStage=transformationStage(w,clock()),batch=['draw-turn','draw-target'].includes(w?.kind)&&w.showcase?.batch?w.showcase:null,batchDuration=batch?.duration??4500,batchArrived=batch?batchDrawArrived(batchDuration-(w.deadline-clock()),batchDuration):false;deckChoices.render(p);if(w?.kind==='social-notice')notice(w.showcase);else root.querySelector('.br-social-notice')?.remove();const resultRoll=p.events.find(e=>e.kind==='normal-roll'),result=w?.kind==='result'&&resultRoll,pendingSpeed=!!(result&&p.speedReroll),rerollEvent=p.events.find(e=>e.kind==='speed-reroll');
 const stage=result?resultStage(p.events,w.deadline,clock(),w.impactMs,w.normalMs,w):null,pilotHit=result?p.events.find(e=>e.kind==='pilot-attack'):null,pilotStyle=pilotHit?attackStyle(w.before.players[pilotHit.id].machine,w.before.players[pilotHit.id].form,pilotHit.diceCount):null,visual=result?(pilotHit?{source:pilotHit.id,target:pilotHit.defender,style:pilotStyle,heavy:pilotStyle.endsWith('-heavy'),count:pilotHit.diceCount}:attackVisual(p.events,w.before??p)):null;
 const koIds=result?knockedOutIds(p.events):[],respawnIds=koIds.filter(id=>p.players[id]?.hp>0);
 let board=result&&['rolling','normal'].includes(stage)&&w.before?w.before:result&&['impact','ko'].includes(stage)&&koIds.length?{...p,players:{...p.players,...Object.fromEntries(koIds.map(id=>[id,{...p.players[id],hp:0}]))},scores:stage==='impact'&&w.before?w.before.scores:p.scores}:p;
 const impactWindow=result?{...w,deadline:w.deadline-(w.koMs??0)-(w.respawnMs??0)-(w.postMs??0)}:null;
 const removeMs=w?.pilotRemoveMs??PILOT_REMOVE_MS;
 const pilotStage=stage==='impact'?pilotImpactStage(p.events,impactWindow.deadline-clock(),removeMs):null;
 const ordered=w?.effectSequence===2, presentation=stage==='normal'||ordered&&['impact','post'].includes(stage)?dicePresentation(p.events,w,clock(),stage):null, shownRoll=presentation?.roll??resultRoll, verdict=presentation?.key==='verdict'&&!w.godEyezPrelude, calls=presentation?.calls??[],changes=presentation?.changes??[],selfNotices=presentation?.selfNotices??[];
 if(ordered&&presentation&&w.before)board=markFumbleReady(applyPresentationBoard(w.before,presentation.frames),presentation.roll,resultRoll);
 if(pilotStage==='remove')board=p;
  // At KO, show the recovery stage before the actual respawn; advance it on the respawn frame.
  if(stage==='ko'){const recover=p.events.filter(e=>e.kind==='sp-recovery'&&e.reason==='respawn');if(recover.length){board={...board,players:{...board.players}};for(const e of recover){const f=board.players[e.id];board.players[e.id]={...f,spUsed:e.before>0,spRecovery:e.before};}}}
 if(formStage==='ability'){const t=w.transformation;board={...board,players:{...board.players,[t.id]:{...board.players[t.id],form:t.from}}};}
 if(batch&&!batchArrived){const f=board.players[batch.id],keys=new Set(batch.cards.map(item=>item.card.key));if(f?.deck)board={...board,players:{...board.players,[batch.id]:{...f,deck:{...f.deck,subs:f.deck.subs.filter(c=>!keys.has(c.key))}}}};}
 const activated=new Set(['normal','post'].includes(stage)?calls.map(e=>e.owner):formStage==='ability'?[w.transformation.owner??w.transformation.id]:[]);
 const a=result?resultRoll.turn:w?.showcase?.duelTurn??board.turn,b=result?resultRoll.target:w?.kind==='target'?null:w?.showcase?.duelTarget??w?.target??null;
 if(w&&!['opening','inma-dialogue','inma-warp','inma-vanish','inma-ready'].includes(w.kind)&&a!==lastTurn){lastTurn=a;battleSe.play('reveal-team');}
 const canChoose=!!w&&w.kind!=='inma-dialogue'&&Object.keys(w.options??{}).some(k=>!Object.hasOwn(w.submitted??{},k));const involved=playerId===a||playerId===b,role=playerId===a?'攻撃側':playerId===b?'攻撃対象':'他のプレイヤーの対戦';
 const godEyes=w?.kind==='god-eyes'?godEyesFrame(w,clock()):null,reviveFrame=w?.kind==='special-revive'?specialReviveFrame(w,clock()):null;
 const counterBeat=reviveFrame?specialCounterBeat(w,clock()):null;
 if(w?.showcase?.effectOnly){if(reviveFrame==='effect-result')board=applyPresentationBoard(board,[{call:w.showcase.call,changes:w.showcase.changes}]);}
 else if(reviveFrame){const e=w.showcase,id=e.id,fallen=['fallen','power'].includes(reviveFrame),counter=e.counter;const ownHp=fallen?0:counterBeat?.hp??e.hp;board={...board,players:{...board.players,[id]:{...board.players[id],hp:ownHp}}};if(counter){const target=counter.target;board.players[target]={...board.players[target],hp:['counter','recovery'].includes(reviveFrame)?counter.after:counter.before};}}
 const counterFrame=['counter','recovery'].includes(reviveFrame)&&w.showcase?.counter?reviveFrame:null;
 const counterData=counterFrame?w.showcase.counter:null;
 const cueKey=String(w?.id??'end')+':'+stage+':'+(pilotStage??'')+':'+(presentation?.key??'')+':'+(formStage??'')+':'+(godEyes??'')+':'+(reviveFrame??'')+':'+(counterBeat?.key??''),attention=canChoose&&clock()<(w.selectAt??0),seconds=attention?5:Math.max(0,Math.ceil(((w?.deadline??clock())-clock())/1000));
 $('result').dataset.rerollTime=w?.kind==='speed-reroll'&&canChoose?(run?.unlimitedChoices?'時間制限なし':attention?'準備':seconds+'秒'):'';
 const instruction=canChoose?({target:'攻撃する相手カードをタップ','attack-target':'攻撃対象を選択','standby-turn':'サブパイロットを2枚選択','standby-target':'サブパイロットを2枚選択','stance-turn':'攻撃側の態勢選択','stance-target':'対象側の態勢選択',duel:'ダイス個数を選択','speed-reroll':'振り直すダイスを選択',form:'形態選択','form-turn':'形態選択','form-target':'形態選択',}[w.kind]??'選択'):'';
 $('game').classList.toggle('br-your-choice',canChoose);$('game').classList.toggle('br-attention',attention);$('game').dataset.phase=w?.kind??'finished';$('game').classList.toggle('br-urgent',canChoose&&!attention&&seconds<=2);
 const prompt=$('game').querySelector('.br-choice-prompt');if(prompt){prompt.hidden=['inma-dialogue','inma-warp','inma-vanish'].includes(w?.kind);prompt.style.visibility=w?.kind==='transform'&&formStage==='form'?'hidden':'';prompt.querySelector('strong').textContent=instruction||({opening:'出撃！','inma-ready':'出撃！','inma-dialogue':'','inma-warp':'',target:'攻撃相手を選択中','attack-target':'攻撃対象を選択中','standby-turn':displayName(a)+'：サブパイロット選択中','standby-target':displayName(b)+'：サブパイロット選択中','standby-showcase':w?.showcase?displayName(w.showcase.id)+' PICK':'','draw-turn':'ドロー！','draw-target':'ドロー！','lock-on':'ロックオン！','target-showcase':'攻撃相手決定！','stance-turn':'攻撃側の態勢選択','stance-target':'防御側の態勢選択','stance-showcase':'態勢決定！',duel:'ダイス選択中','speed-reroll':'SPによる振り直し選択中',form:'形態選択中','form-turn':'形態選択中','form-target':'形態選択中',transform:formStage==='ability'?'ブル 能力発動！':'変形！',result:stage==='rolling'?'ダイスロール！':stage==='normal'?(verdict?(pendingSpeed?'出目確定！':'勝敗確定！'):calls.length?'パイロット能力発動！':'出目確定！'):stage==='post'?'パイロット能力発動！':stage==='ko'?'撃破！':stage==='respawn'?'リスポーン！':'攻撃結果','god-eyes':'ダイス振り直し','special-revive':'','special-ko':'撃破！','social-notice':'観戦通知'}[w?.kind]??'対戦終了');prompt.querySelector('small').textContent=canChoose?(run?.unlimitedChoices?'時間制限なし':attention?'確認':seconds+'秒'):'';}
 const alertKind=attention&&((w.selectAt??0)-clock()>1500)?(playerId===a&&(w.kind==='target'||(board.ring.length===2&&w.kind==='stance-turn'))?'turn':playerId===b&&w.kind==='stance-target'?'target':null):null;
 let alert=$('game').querySelector('.br-personal-alert');
 if(!alertKind){alert?.remove();}else if(!alert||alert.dataset.window!==String(w.id)){
  alert?.remove();alert=node('div',undefined,'br-personal-alert');alert.dataset.window=String(w.id);alert.dataset.kind=alertKind;
  const card=artNode(board.players[playerId],'machine');card.classList.add('br-alert-card');alert.append(node('strong',alertKind==='turn'?'YOUR TURN':'攻撃対象に選択されました！'),card);$('game').append(alert);battleSe.play(alertKind==='turn'?'your-turn':'target-alert');
 }
 if(!run.openingIntro&&cueKey!==lastCue){lastCue=cueKey;const cue=phaseCue(w?.kind);if(cue)battleSe.play(cue);if(w?.kind==='opening'){const elapsed=Math.max(0,openingDuration(board.ring.length)-(w.deadline-clock()));for(let i=0;i<board.ring.length;i++){const at=i*ENTRY_STEP_MS+ENTRY_DROP_MS*.76-elapsed;if(at>=0)battleSe.play('entry-land',at/1000);}const startAt=w.deadline-clock()-ENTRY_HOLD_MS;if(!w.showcase?.inmaIntro&&startAt>=0)battleSe.play('battle-start',startAt/1000);}else if(w?.kind==='inma-ready'){battleSe.play('battle-start');}else if(w?.kind==='special-ko'){battleSe.play('destroy');}else if(w?.kind==='special-revive'){if(reviveFrame==='fallen')battleSe.play('destroy');else if(reviveFrame==='power')battleSe.play(w.showcase.special==='Anastasiz'?'special-anastasiz':'special-zero');else if(reviveFrame==='restored'){battleSe.play('respawn');battleSe.play('heal',.2);}else if(reviveFrame==='effect-ability')battleSe.play('ability');else if(reviveFrame==='effect-result'){if(w.showcase.changes.some(e=>e.kind==='damage'))battleSe.play('damage');if(w.showcase.changes.some(e=>e.kind==='heal'))battleSe.play('heal');}else if(counterBeat?.kind==='hit')battleSe.play('damage');else if(counterBeat?.kind==='ability')battleSe.play('ability');else if(counterBeat?.kind==='heal'&&counterBeat.amount>0)battleSe.play('heal');}else if(w?.kind==='draw-turn'||w?.kind==='draw-target'){battleSe.play('flip');}else if(w?.kind==='lock-on'){const elapsed=Math.max(0,LOCK_ON_MS-(w.deadline-clock()));for(const ms of [0,300,600,900,1200,1500,1800,2100])if(ms>=elapsed)battleSe.play('pilot-lock-pip',(ms-elapsed)/1000);if(elapsed<=2730)battleSe.play('pilot-lock-confirm',(2730-elapsed)/1000);}else if(w?.kind==='target-showcase')battleSe.play('target-lock');else if(w?.kind==='stance-showcase')battleSe.play('flip');else if(w?.kind==='transform')battleSe.play(formStage==='ability'?'ability':'transform');else if(result&&stage==='rolling')battleSe.play('roll');else if(result&&['normal','post'].includes(stage)){if(presentation?.changed)battleSe.play(presentation.changed.to===1?'conversion-good':'conversion-bad');else if(activated.size&&(!w.pilotShowcase||presentation?.showcase))battleSe.play('ability');else if(presentation?.key==='raw'||verdict&&!presentation?.hasEffects){battleSe.play('settle');const faces=[...shownRoll.turnFaces,...shownRoll.targetFaces];if(faces.includes(1))battleSe.play('critical');if(faces.includes(6))battleSe.play('fumble');}if(changes.some(e=>e.kind==='damage'))battleSe.play('damage',.08);if(changes.some(e=>e.kind==='heal'))battleSe.play('heal',.08);}else if(result&&stage==='ko'){battleSe.play('destroy');}else if(result&&stage==='respawn'){battleSe.play('respawn');}else if(result&&stage==='impact'){if(pilotStage==='remove')battleSe.play('pilot-remove');else if(visual)battleSe.play(visual.style.startsWith('missile-')?(visual.style==='missile-heavy'?'missile-heavy':'missile'):visual.style.startsWith('beam-')?(visual.heavy?'beam-heavy':'beam-thin'):visual.style==='lunge'?'attack':visual.style);const hitDelay=Math.max(0,attackContactMs(visual)-Math.max(0,(w.impactMs??1500)-(impactWindow.deadline-clock())))/1000;if((ordered?changes:p.events).some(e=>e.kind==='damage'&&e.amount>0))battleSe.play('damage',hitDelay);if((ordered?changes:p.events).some(e=>e.kind==='heal'&&e.amount>0))battleSe.play('heal',hitDelay);if(koIds.length&&!w.koMs)battleSe.play('destroy',hitDelay);}}
 $('run').textContent=run.size+'人戦 / '+(run.label??run.wins+'連勝')+(p.cpuDifficulty?' / '+p.cpuDifficulty:'');$('clock').textContent=w?result?'対決中':w.kind==='social-notice'?'観戦通知':w.kind==='opening'?'出撃準備':['inma-dialogue','inma-warp','inma-vanish'].includes(w.kind)?'':w.kind==='inma-ready'?'出撃準備':w.kind==='transform'?(formStage==='ability'?'能力発動':''):w.kind==='standby-showcase'?'編成確認':w.kind?.endsWith('-showcase')?'態勢確認':(attention?'準備':seconds+'秒'):'終了';
 // Never replace tappable nodes just to update the clock or animate dice.
 if(canChoose&&!attention&&seconds<=2&&seconds>0&&lastUrgent!==w.id+':'+seconds){lastUrgent=w.id+':'+seconds;battleSe.play('choice-urgent');}
 const key=JSON.stringify([run.openingIntro,w?.id,godEyes,reviveFrame,counterBeat?.key,batchArrived,w?.submitted,stage,pilotStage,formStage,presentation?.key,run.rewardChips,run.rewardGuest,attention,alertKind,board.ring,board.players,board.scores,assetVersion(),run.wins,board.turn,p.winner,board.ring.map(profileName),board.ring.map(playerIcon),!w&&p.winner?playerComment(p.winner):null,w?.transformation]);
 if(key===lastKey){updateSpConversion(root.querySelector('.br-sp-transform-value'),w);for(const d of root.querySelectorAll('[data-rolling]'))paintDie(d,1+Math.floor(Math.random()*6));return;}
 lastKey=key;
 $('ring').replaceChildren();delete $('ring').dataset.attackStyle;$('ring').style.removeProperty('--fx-hit');$('ring').dataset.combat=String(!!b);$('ring').classList.toggle('opening-ring',w?.kind==='opening');$('ring').dataset.guideIntro=String(!!run.openingIntro);$('ring').dataset.size=board.ring.length;board.ring.forEach((id,i)=>{const f=board.players[id],pos=seatPositions(board.ring.length)[i],button=node('button',undefined,'fighter'+(id===playerId?' me':'')+(id===a?' green':id===b?' red':''));button.dataset.player=id;if(canChoose&&w.options.target?.includes(id)){button.classList.add('br-target-choice');if(!attention)button.classList.add('br-target-selectable');}if(w?.kind==='target'&&w.submitted?.target===id){button.classList.add('br-target-selected');button.setAttribute('aria-pressed','true');button.append(node('span','選択済み','br-target-selected-label'));}if(w&&w.kind!=='opening'){if(id===a)button.classList.add('br-engaged','br-active-turn');else if(id===b)button.classList.add('br-engaged','br-active-target');else button.classList.add('br-inactive');}button.style.gridRow=pos[0];button.style.gridColumn=pos[1];if(board.ring.length===2&&i===0)button.classList.add('duel-left');const pair=node('div',undefined,'art');const shownMachine=result&&stage==='impact'&&visual?.source===id?(w.before?.players[id]??f):f;button.dataset.stance=shownMachine.stance??'attack';const eliminated=board.survivalRules&&f.hp===0&&(!result||!koIds.includes(id)||stage==='ko')&&!(counterFrame&&id===counterData.target)&&!(w?.showcase?.effectOnly&&w.showcase.changes?.some(e=>e.id===id&&e.kind==='damage'));const machine=eliminated?backNode():artNode(shownMachine,'machine');if(eliminated){machine.alt='裏向きの機体カード';button.classList.add('br-eliminated');}machine.classList.add('stance-'+(shownMachine.stance??'attack'));if(w&&w.kind!=='opening'&&id===a){button.dataset.role='turn';machine.classList.add('br-turn-machine');}else if(w&&id===b){button.dataset.role='target';machine.classList.add('br-target-machine');}const ownerCalls=calls.filter(e=>e.owner===id),activeKeys=w?.pilotShowcase?[]:ownerCalls.map(e=>e.cardKey).filter(Boolean);const pilot=renderPilotStack(f,{artNode,backNode,activeKeys});pilot.style.setProperty('--pilot-display-ms',(w?.pilotEffectMs??1000)+'ms');if(shownMachine.stance==='defense')pair.classList.add('br-overlap','br-machine-sideways');pair.append(machine,pilot);if(eliminated){for(const image of pilot.querySelectorAll('img')){image.src=backNode().src;image.alt='裏向きのパイロットカード';}}if(f.stance==='sp'&&!f.spUsed&&f.deck.main&&!board.spTurnRules){const bonus=node('strong','攻撃＋'+((f.spBase??f.sp)*50),'br-sp-bonus');pair.append(bonus);}if(ownerCalls.length){button.classList.add('br-pilot-focus');}if(w?.kind==='opening'&&!run.openingIntro){const index=w.showcase.order.indexOf(id),elapsed=Math.max(0,openingDuration(board.ring.length)-(w.deadline-clock()));button.dataset.entryOrder=String(index+1);button.classList.add('opening-fighter');if(id===board.turn){button.classList.add('br-first-turn');button.style.setProperty('--first-turn-delay',(w.deadline-clock()-1100)+'ms');}button.style.setProperty('--entry-delay',(index*ENTRY_STEP_MS-elapsed)+'ms');button.style.setProperty('--entry-drop',ENTRY_DROP_MS+'ms');}const identity=profileLabel(id);if(w&&w.kind!=='opening'&&(id===a||id===b)){const tag=node('b',id===a?'手番':'対象','br-role-tag');identity.prepend(tag);}button.append(pair);if(Object.hasOwn(f,'special')){button.classList.add('br-special-seat');const skill=node('span',f.special??'','br-special-name');skill.dataset.skill=f.special??'';const ready=specialDisplayReady(board,id,a,b);skill.dataset.ready=String(!!ready);button.append(skill);}button.append(identity);const hp=node('strong','HP '+f.hp,'br-hp-value');hp.dataset.hpTone=hpTone(f.hp,f.maxHp);hp.setAttribute('aria-label',profileName(id)+' HP '+f.hp);const vitals=node('div',undefined,'br-vitals');const df=node('strong','DF '+f.df,'br-df-value');df.setAttribute('aria-label',profileName(id)+' DF '+f.df);vitals.append(hp,df);const meta=node('div',undefined,'br-fighter-meta');meta.append(node('span','SP '+f.sp,'stats'));const score=node('strong',String(board.scores[id])+'点','br-score');score.setAttribute('aria-label',profileName(id)+' 勝ち点 '+board.scores[id]);if(board.scores[id]>0)score.classList.add('br-score-earned');if(!board.survivalRules)meta.append(score);else if(eliminated)meta.append(node('strong','撃破','br-score'));button.append(vitals,meta);button.onclick=()=>{if(!attention&&w?.options.target?.includes(id)&&!Object.hasOwn(w.submitted,'target')){onChoose(w.id,'target',id)}};$('ring').append(button);const label=identity.querySelector('.fighter-profile-name');if(label&&Array.from(label.textContent).length>3){let font=parseFloat(getComputedStyle(label).fontSize);while(label.scrollWidth>label.clientWidth+1&&font>8){font-=.5;label.style.fontSize=font+'px';}}});
 $('ring').append(deckPileNode(backNode));
 $('duel').replaceChildren();$('duel').className='';delete $('duel').dataset.stage;for(const child of [...$('choices').children])if(!preserveChoiceIds.includes(child.id))child.remove();$('result').textContent='';
 if(result){
  const rolling=stage==='rolling';
  $('status').textContent=stage==='impact'?'戦闘結果':stage==='normal'?'出目確定'+(activated.size?'・能力発動':''):'ダイスロール！';
  const layout=diceLayout(board.ring,a,b);$('duel').className=layout.direction+' br-result-dice';$('duel').dataset.stage=stage;
  for(const group of layout.groups){const box=diceBox(displayName(group.id),group.id===a?shownRoll.turnFaces:shownRoll.targetFaces,group.color,rolling&&(!rerollEvent||rerollEvent.selection===group.id),stage==='normal'&&verdict&&!pendingSpeed?(resultRoll.winner?(group.id===resultRoll.winner?'win':'lose'):'draw'):null,group.id===playerId);const changed=presentation?.changed;const settled=box.querySelectorAll('.br-pip-die');if(stage==='normal'&&presentation?.key!=='raw'&&(presentation?.key?.startsWith('effect-')||presentation?.hasEffects||changed))for(const d of settled)d.classList.add('br-die-static');if(changed?.id===group.id)for(const i of changed.indices){settled[i]?.classList.remove('br-die-static');settled[i]?.classList.add('br-die-converted');}$('duel').append(box);}
  if(stage==='normal'&&!verdict||stage==='post'){$('status').textContent=calls.length?calls.map(e=>pilotLabels[e.pilot]??'パイロット').join('・')+' 発動！':changes.length?'HP変化':'出目確定';$('result').textContent=[...calls.map(e=>pilotCaption(e).replace('\n','：')),...selfNotices.map(e=>displayName(e.id)+' 自滅！！'),...changes.map(e=>displayName(e.id)+' '+(e.kind==='heal'?'回復＋':e.reason==='normal-self'&&!w.selfDamageSequence?'自滅！！ −':'ダメージ−')+e.amount)].join('\n')||'変換前の出目';if(w.pilotShowcase){const ring=$('ring'),call=calls[0];if(presentation?.showcase&&call){$('result').textContent='';showPilotAbility({ring,event:call,artNode,backNode,elapsed:presentation.frameElapsed,duration:presentation.effectMs-1000});}else{const totals=new Map();for(const e of changes){const key=e.id+':'+e.kind+(e.reason==='normal-self'?':self':''),prior=totals.get(key);totals.set(key,{...e,amount:e.amount+(prior?.amount??0)});}for(const e of selfNotices)showPilotEffectResult(ring,e.id,'自滅！！','damage');for(const e of totals.values()){const label=w.selfDamageSequence?e.amount+(e.kind==='heal'?'回復':'ダメージ'):e.reason==='normal-self'?'自滅！！':e.amount+(e.kind==='heal'?'回復':'ダメージ');showPilotEffectResult(ring,e.id,label,e.kind==='heal'?'heal':'damage',w.selfDamageSequence&&e.reason==='normal-self');}if(call&&!changes.length&&!selfNotices.length){const label=call.bonusKind?(call.bonusKind==='df'?'DF':'攻撃値')+'＋'+call.bonus:call.countAfter!==undefined?'カウント '+call.countAfter+'/6':call.preventedSelfDamage?'自滅回避！':call.kind==='pilot-conversion'?call.from+' → '+call.to:'';if(label)showPilotEffectResult(ring,call.kind==='pilot-conversion'?call.id:call.owner,label,call.bonusKind==='df'?'df':call.bonusKind==='attack'?'attack':'special');}}}else{for(const f of $('ring').querySelectorAll('.fighter')){const list=changes.filter(e=>e.id===f.dataset.player);if(!list.length)continue;const notice=node('div',undefined,'br-hp-changes br-ability-hp');for(const e of list){f.classList.add(e.kind==='heal'?'impact-heal':'impact-hit');notice.append(node('strong',(e.reason==='normal-self'?'自滅！！ ': '')+(e.kind==='heal'?'+':'−')+e.amount,'br-hp-change '+(e.kind==='heal'?'healing':'damaging')));}f.append(notice);}}}
  if(stage==='normal'&&verdict){
   const winner=resultRoll.winner?displayName(resultRoll.winner)+' ダイス勝利':p.events.some(e=>e.kind==='reroll')?'あいこ・振り直し':'あいこ';
   $('status').textContent=pendingSpeed?'SPによる振り直し判定':winner;
   $('result').textContent=pendingSpeed?'SPによる振り直し判定':diceReason(resultRoll);

  }
  if(stage==='impact'){
   $('result').textContent=resultText(ordered?{...p,events:[...changes,...p.events.filter(e=>['attack-result','reroll'].includes(e.kind))]}:p);
   const pilotHit=p.events.find(e=>e.kind==='pilot-attack');if(pilotHit){$('status').textContent='サブパイロット排除！';const removal=p.events.find(e=>e.kind==='pilot-remove');$('result').textContent=(removal?.name??'')+(removal?.removed?.length>1?' ×'+removal.removed.length+'枚排除':'');}
   const hit=p.events.find(e=>e.kind==='attack-result');if(hit){$('status').textContent=hit.rebound?'DF反動！ '+displayName(hit.id)+' に '+hit.rebound+'ダメージ':displayName(hit.id)+' 攻撃値 '+hit.attack+' − DF '+hit.defense;}
   const fighters=[...$('ring').querySelectorAll('.fighter')];
   if(pilotStage==='remove'){showPilotRemoval({ring:$('ring'),event:p.events.find(e=>e.kind==='pilot-remove'),artNode,backNode,elapsed:removeMs-(impactWindow.deadline-clock()),duration:removeMs});}
   else if(pilotHit){const strikeWindow={...impactWindow,deadline:impactWindow.deadline-removeMs,impactMs:w.impactMs-removeMs};const elapsed=strikeWindow.impactMs-(strikeWindow.deadline-clock());const card=showPilotStrike({ring:$('ring'),event:pilotHit,artNode,backNode,elapsed,duration:strikeWindow.impactMs});if(card)showAttackFx(visual,fighters,w.before??p,strikeWindow,card);}
   else showAttackFx(visual&&hit?.rebound?{...visual,rebound:hit.rebound}:visual,fighters,w.before??p,impactWindow);
   board.ring.forEach((id,i)=>{
    const impactEvents=ordered?presentation.changes:p.events;
    const hits=impactEvents.some(e=>e.kind==='damage'&&e.id===id&&e.amount>0);
    const heal=impactEvents.some(e=>e.kind==='heal'&&e.id===id&&e.amount>0);
    const ko=p.events.some(e=>e.kind==='ko'&&e.victim===id||e.kind==='double-ko'&&e.ids?.includes(id));
    if(hits)fighters[i].classList.add('impact-hit');
    if(heal)fighters[i].classList.add('impact-heal');
    const changes=impactEvents.filter(e=>e.id===id&&(e.kind==='damage'||e.kind==='heal')&&e.amount>0);
    if(changes.length){const notice=node('div',undefined,'br-hp-changes');for(const kind of ['damage','heal']){const n=changes.filter(e=>e.kind===kind).reduce((sum,e)=>sum+e.amount,0);if(n)notice.append(node('strong',(kind==='damage'?'−':'+')+n,'br-hp-change '+(kind==='heal'?'healing':'damaging')));}fighters[i].append(notice);}
    if(ko)fighters[i].classList.add('impact-ko');
   });
  }
  if(stage==='ko'||stage==='respawn'){
   const ids=stage==='ko'?koIds:respawnIds;
   $('status').textContent=stage==='ko'?'撃破！':'リスポーン！';
   $('result').textContent=ids.map(id=>displayName(id)+(stage==='ko'?' 撃破！ HP 0':' 復帰！ HP '+p.players[id].hp)).join(' / ');
   for(const fighter of $('ring').querySelectorAll('.fighter'))if(ids.includes(fighter.dataset.player)){fighter.classList.add(stage==='ko'?'br-ko-showcase':'br-respawn-showcase');fighter.append(node('strong',stage==='ko'?'撃破！':'復帰！','br-life-banner'));}
   if(stage==='ko'&&w.before&&!p.survivalRules)showScoreTransfer(p,w);
   if(stage==='ko'&&p.spRerollRules){const heals=p.events.filter(e=>e.kind==='heal'&&e.reason==='ko-reward'),recovers=p.events.filter(e=>e.kind==='sp-reroll-recovery');for(const e of heals){$('result').textContent+=' / '+displayName(e.id)+' HP＋'+e.amount;showPilotEffectResult($('ring'),e.id,e.amount+'回復','heal');}for(const e of recovers)$('result').textContent+=' / '+displayName(e.id)+' メインパイロット1段階回復';}
    const recovery=p.events.filter(e=>e.kind==='sp-recovery'&&e.reason===(stage==='ko'?'ko':'respawn'));if(recovery.length)$('result').textContent+=' / '+recovery.map(e=>displayName(e.id)+(e.remaining?' SP復活まであと'+e.remaining+'回':' SP復活！')).join(' / ');
  }
 }
 else if(w?.kind==='speed-reroll'&&p.speedReroll){
  const speed=p.speedReroll,eligible=canChoose&&w.options.reroll,available=eligible&&clock()<w.deadline&&!attention;
  $('status').textContent=eligible?'振り直すダイスをタップ':'';
  $('result').textContent=(eligible?'振り直すダイスをタップ\n':'')+(p.spRerollRules?'同じ個数で一度だけ振り直せる。残り'+Math.max(0,3-(p.players[speed.eligible].spTurns??0))+'回。':'同じ個数で一度だけ振り直せる。');
  const layout=diceLayout(board.ring,a,b);$('duel').className=layout.direction+' br-result-dice';
  for(const group of layout.groups){const box=diceBox(displayName(group.id),speed.faces[group.id],group.color,false,null,group.id===playerId);if(eligible){const button=node('button',undefined,'br-speed-reroll-dice');button.type='button';button.setAttribute('aria-label',displayName(group.id)+' のダイスを振り直す');button.append(box);button.disabled=!available;button.onclick=()=>{if(clock()<w.deadline)onChoose(w.id,'reroll',group.id)};$('duel').append(button);}else $('duel').append(box);}
  if(eligible){const keep=node('button','そのまま','br-speed-reroll-keep');keep.type='button';keep.disabled=!available;keep.onclick=()=>{if(clock()<w.deadline)onChoose(w.id,'reroll','keep')};$('choices').append(keep);}
 }
 else if(w?.kind==='social-notice'){
  $('status').textContent='観戦通知';
 }
 else if(godEyes){
  const scene=node('div',undefined,'br-god-eyes');
  const effect=w.showcase;
  if(effect.special){scene.dataset.skill=effect.special;scene.dataset.fxPart=godEyes;if(effect.special==='Zhift'&&!effect.swap)scene.dataset.reroll='true';}
  if(godEyes==='line'){
   scene.dataset.part='line';
   scene.append(artNode({pilot:effect.pilot??'inma'},'pilot'));
   const words=node('div',undefined,'br-god-eyes-line');
   if(effect.special&&effect.special!=='GodEyez'){words.append(node('strong',effect.special));scene.dataset.skill=effect.special;}else words.append(node('small','INMA'),node('strong','運命を変えろ！'));
   scene.append(words,diceBox(effect.swap?displayName(effect.id):'',effect.original,effect.reason==='dice-count'||effect.reason==='dice-value'||effect.reason==='reroll'?'neutral':'red'));if(effect.swap)scene.append(diceBox(displayName(effect.swap.other),effect.swap.original,'neutral'));
  }else{
   const title=node('strong',undefined,'br-god-eyes-title');
   title.append(node('span',effect.special??'GodEyez'),node('span','発動！'));if(effect.special)scene.dataset.skill=effect.special;
   scene.append(title);
   if(godEyes==='reveal')battleSe.play(({GodEyez:'special-god',ZechsFever:'special-zechs',Zhift:'special-zhift'})[effect.special]??'critical');
   if(godEyes==='rolling')battleSe.play('roll');
   if(godEyes==='rolling'||godEyes==='result'){const dice=node('div',undefined,'br-special-dice');dice.append(diceBox(effect.swap?displayName(effect.id):'',godEyes==='rolling'&&effect.swap?effect.original:effect.faces,effect.special==='ZechsFever'?'red':'green',godEyes==='rolling'&&!effect.swap));if(effect.swap)dice.append(diceBox(displayName(effect.swap.other),godEyes==='rolling'?effect.swap.original:effect.swap.faces,'red',false));scene.append(dice);}
  }
  $('ring').append(scene);
  $('status').textContent=godEyes==='line'?(effect.reason==='dice-count'?'ダイス個数で不利':effect.reason==='dice-value'?'出目で不利':effect.reason==='reroll'?'':'ファンブル！'):'';
 }
 else if(w?.kind==='special-ko'){
  for(const fighter of $('ring').querySelectorAll('.fighter'))if(w.showcase.ids.includes(fighter.dataset.player)){fighter.classList.add('br-ko-showcase');fighter.append(node('strong','撃破！','br-life-banner'));}
  $('status').textContent='撃破！';$('result').textContent='';
 }
 else if(w?.showcase?.effectOnly){
  const effect=w.showcase,ring=$('ring');
  if(reviveFrame==='effect-ability')showPilotAbility({ring,event:effect.call,artNode,backNode,elapsed:Math.max(0,clock()-w.selectAt),duration:1000});
  else{
   for(const e of effect.selfNotices??[])showPilotEffectResult(ring,e.id,'自滅！！','damage',true);
   for(const e of effect.changes){const fighter=[...ring.querySelectorAll('.fighter')].find(f=>f.dataset.player===e.id);if(!fighter)continue;fighter.classList.add(e.kind==='heal'?'impact-heal':'impact-hit');showPilotEffectResult(ring,e.id,e.amount+(e.kind==='heal'?'回復':'ダメージ'),e.kind==='heal'?'heal':'damage',true);}
   if(effect.call&&!effect.changes.length&&!effect.selfNotices?.length&&effect.call.countAfter!==undefined)showPilotEffectResult(ring,effect.call.owner,'カウント '+effect.call.countAfter+'/6','special',true);
  }
  $('status').textContent='';$('result').textContent='';
 }
 else if(counterFrame){
  // The special name and resurrection art have already been shown once.
  // Return to the actual fighters for damage and ordinary pilot healing.
  const hit=counterBeat?.kind==='hit',id=hit?counterData.target:w.showcase.id;
  const fighter=[...$('ring').querySelectorAll('.fighter')].find(f=>f.dataset.player===id);
  if(counterBeat?.kind==='ability'){showPilotAbility({ring:$('ring'),event:counterBeat.call,artNode,backNode,elapsed:counterBeat.elapsed,duration:1000});}
  else if(counterBeat?.amount>0&&fighter){
   fighter.classList.add(hit?'impact-hit':'impact-heal');
   showPilotEffectResult($('ring'),id,counterBeat.amount+(hit?'ダメージ':'回復'),hit?'damage':'heal',true);
  }
  $('status').textContent='';$('result').textContent='';
 }
 else if(w?.kind==='special-revive'){
  const effect=w.showcase,scene=node('div',undefined,'br-god-eyes br-special-revive'),fighter=p.players[effect.id];
  scene.dataset.skill=effect.special;scene.dataset.fxPart=reviveFrame;
  const art=node('div',undefined,'br-revive-art');
  const machine=reviveFrame==='fallen'?backNode():artNode(fighter,'machine');machine.classList.add('br-revive-machine');machine.alt=reviveFrame==='fallen'?'裏向きの機体カード':fighter.machine;
  art.append(machine);
  if(reviveFrame!=='fallen'){const pilot=artNode({pilot:effect.pilot},'pilot');pilot.classList.add('br-revive-skill-art');art.append(pilot);}
  const hpText=reviveFrame==='restored'?'HP 0 → '+effect.hp:'HP 0';
  scene.append(art,node('strong',effect.special+'!!','br-god-eyes-title'),node('strong',hpText,'br-special-revive-hp'));
  const meter=node('div',undefined,'br-revive-meter'),fill=node('i');fill.style.setProperty('--revive-fill',(100*effect.hp/(fighter.maxHp||650))+'%');meter.append(fill);scene.append(meter);
  $('ring').append(scene);$('status').textContent='';$('result').textContent='';
 }
 else if(w?.kind==='inma-dialogue'){
  $('status').textContent='';$('result').textContent='';showInmaDialogue({ring:$('ring'),showcase:w.showcase,deadline:w.deadline,selectAt:w.selectAt,clock,artNode,playTap:()=>battleSe.play('inma-tap'),onAdvance:w.options?.dialogue&&!w.submitted?.dialogue?()=>onChoose(w.id,'dialogue','next'):null});
 }
 else if(w?.kind==='inma-vanish'){$('status').textContent='';$('result').textContent='';const duration=w.showcase.duration??PILOT_REMOVE_MS;showPilotRemoval({ring:$('ring'),event:{removed:[{pilot:w.showcase.pilot}]},artNode,backNode,elapsed:Math.max(0,duration-(w.deadline-clock())),duration});}
 else if(w?.kind==='inma-warp'){$('status').textContent='';$('result').textContent='';showInmaWarp({ring:$('ring'),id:w.showcase.id,pilot:w.showcase.pilot,artNode,deadline:w.deadline,clock});}
 else if(w?.kind==='opening'&&(run.openingIntro||w.showcase?.inmaIntro)){$('status').textContent='出撃準備';$('result').textContent='';}
 else if(w?.kind==='opening'||w?.kind==='inma-ready'){
  const title=node('div','BATTLE START！','br-deploy-title');title.style.setProperty('--entry-title-delay',(w.deadline-clock()-ENTRY_HOLD_MS)+'ms');$('ring').append(title);
  const first=node('div',undefined,'br-first-turn-banner');first.dataset.player=board.turn;first.style.setProperty('--first-turn-delay',(w.deadline-clock()-1100)+'ms');first.append(node('small','FIRST TURN'),node('strong',displayName(board.turn),nameTone(board.turn).trim()));$('ring').append(first);
  $('status').textContent='出撃準備';$('result').textContent='';
 }
 else if(w?.kind==='transform'){
  const t=w.transformation;if(formStage==='ability'){$('status').textContent=displayName(t.owner??t.id)+'：ブル 能力発動！';showPilotAbility({ring:$('ring'),event:{pilot:'bull-master',owner:t.owner??t.id,cardKey:t.cardKey},artNode,backNode,elapsed:Math.max(0,t.abilityMs+FORM_SHOWCASE_MS-(w.deadline-clock())),duration:t.abilityMs});}else{$('status').textContent='';showTransformation(w,board);}
 }
 else if(w?.kind==='target-showcase'){
  $('status').textContent=displayName(board.turn)+' → '+displayName(w.target)+'　攻撃対象決定！';
  $('result').textContent='';showTargetClash(w,board);
 }
 else if(w?.kind==='draw-turn'||w?.kind==='draw-target'){ $('status').textContent=displayName(w.showcase.id)+' ドロー！';$('result').textContent=w.showcase.batch?'パイロットカードを'+w.showcase.cards.length+'枚引いた':w.showcase.discarded?'同名カードを墓地へ':'サブパイロットを引いた';showDraw({ring:$('ring'),event:w.showcase,artNode,backNode,duration:w.showcase.duration??DRAW_SHOWCASE_MS,elapsed:(w.showcase.duration??DRAW_SHOWCASE_MS)-(w.deadline-clock())}); }
 else if(w?.kind==='lock-on'){ $('status').textContent='LOCK ON！';$('result').textContent=displayName(w.target)+' のサブパイロットを攻撃';showLockOn({ring:$('ring'),event:w.showcase,artNode,backNode,duration:LOCK_ON_MS,elapsed:LOCK_ON_MS-(w.deadline-clock())}); }
 else if(w?.kind==='standby-showcase'){
  const pick=displayName(w.showcase.id)+' PICK';$('status').textContent='';
  const panel=node('div',undefined,'br-standby-reveal');panel.dataset.owner=w.showcase.id;
  panel.style.cssText='position:absolute;z-index:60;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94%,350px);display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px;box-sizing:border-box;border:1px solid #a9bdd3;border-radius:8px;background:rgba(12,20,32,.96);color:#fff;pointer-events:none';
  const title=node('strong',pick);title.style.cssText='font-size:clamp(15px,5vw,22px);font-weight:800;letter-spacing:.06em;text-align:center;line-height:1.2;overflow-wrap:anywhere';panel.append(title);
  const row=node('div',undefined,'br-standby-reveal-cards');row.style.cssText='display:grid;grid-template-columns:minmax(0,.5fr) minmax(0,1fr) minmax(0,1fr);justify-content:center;align-items:center;gap:8px;width:100%;max-width:306px';
  const owner=board.players[w.showcase.id],main=owner?.deck?.main;
  const mainSlot=node('div',undefined,'br-standby-main');mainSlot.style.cssText='width:100%;min-width:0;display:flex;align-items:center;justify-content:center';
  if(main){const img=owner.spUsed?backNode():artNode({pilot:main.pilot},'pilot');img.dataset.cardKey=main.key;img.style.cssText='display:block;width:100%;max-width:58px;height:auto;max-height:13vh;object-fit:contain';mainSlot.append(img);}else mainSlot.setAttribute('aria-label','メインパイロット喪失');
  row.append(mainSlot);
  for(const c of w.showcase.cards??[]){const img=artNode({pilot:c.pilot},'pilot');img.classList.add('br-standby-picked');img.dataset.cardKey=c.key;img.style.cssText='display:block;width:100%;max-width:116px;height:auto;max-height:26vh;object-fit:contain;min-width:0';img.style.transformOrigin='50% 50%';row.append(img);}
  panel.append(row);$('ring').append(panel);
  const elapsed=Math.max(0,3000-(w.deadline-clock()));for(const img of row.querySelectorAll('.br-standby-picked')){img.animate([{transform:'perspective(600px) rotateY(0deg)',offset:0},{transform:'perspective(600px) rotateY(24deg)',offset:.18},{transform:'perspective(600px) rotateY(0deg)',offset:.35},{transform:'perspective(600px) rotateY(-24deg)',offset:.54},{transform:'perspective(600px) rotateY(0deg)',offset:.72},{transform:'perspective(600px) rotateY(0deg)',offset:1}],{duration:3000,delay:-elapsed,fill:'both',easing:'ease-in-out'});}
 }
 else if(w?.kind==='stance-showcase'){
  $('status').textContent='';
  showStance(w,board);
 }
 else if(w){
  $('status').textContent=w.kind==='target'?(playerId===a?(w.submitted?.target?'攻撃相手を選択済み':'攻撃する相手カードをタップ'):displayName(a)+' が攻撃相手を選択中'):w.kind==='stance-turn'?(playerId===a?'攻撃側の態勢選択':displayName(a)+' が態勢を選択中'):w.kind==='stance-target'?(playerId===b?'対象側の態勢選択':displayName(b)+' が態勢を選択中'):w.kind==='duel'?(involved?role+'・ダイス個数を選択':'ダイス選択中'):['form','form-turn','form-target'].includes(w.kind)?displayName(w.kind==='form-target'?w.target:board.turn)+'：騎の形態を選択':w.kind==='attack-target'?'攻撃対象を選択中':w.kind.startsWith('standby-')?displayName(w.kind==='standby-turn'?a:b)+' がサブパイロットを選択中':'選択中';
  for(const [field,options] of Object.entries(w.options)){if(['target','attack','subs'].includes(field))continue;for(const value of options){const label=field==='dice'?'':field==='form'?formNames[value-1]:field==='stance'?{attack:'ATモード',defense:'DFモード',sp:'SPモード'}[value]:value?'ՏKIᒪᒪ HUNT':'そのまま';const btn=node('button',label,Object.hasOwn(w.submitted,field)&&w.submitted[field]===value?'selected':'');if(field==='dice'){btn.style.borderColor=p.turn===playerId?'#50db85':'#f46868';btn.setAttribute('aria-label','ダイス'+value+'個');btn.classList.add('br-dice-choice');const row=node('span',undefined,'br-choice-dice');for(let i=0;i<value;i++)row.append(makeDie(1+Math.floor(Math.random()*6),true));btn.append(row,node('strong',value+'個'));}if(field==='form'){const values=KNIGHT_FORM_ATTACKS[value-1];btn.classList.add('br-form-choice');btn.dataset.form=String(value);btn.replaceChildren(node('strong',label,'br-form-name'),node('small','基本攻撃値','br-form-subtitle'));values.forEach((attack,i)=>{const row=node('span',undefined,'br-form-stat');const number=node('b',String(attack),attack===Math.max(...values)?'br-form-best':'');row.append(node('span',(i+1)+'個','br-form-count'),number);btn.append(row);});btn.setAttribute('aria-label',label+'、'+values.map((attack,i)=>(i+1)+'個 '+attack).join('、'));}if(field==='stance'){const img=artNode(p.players[playerId],'machine');img.className='stance-'+value;btn.classList.add('stance-choice');btn.dataset.stance=value;btn.append(img);if(value==='defense'){const bonus=node('strong','DF＋'+p.players[playerId].df,'br-df-choice-bonus');bonus.append(node('small','攻撃−50'));btn.append(bonus);}else if(value==='sp'){btn.append(node('strong',p.spTurnRules?'振り直し・残り'+(3-(p.players[playerId].spTurns??0))+'回':'攻撃＋'+(p.players[playerId].sp*50),'br-sp-choice-bonus'));}btn.setAttribute('aria-label',label+(value==='defense'?'、DF＋'+p.players[playerId].df+'、攻撃−50':value==='sp'?(p.spTurnRules?'、ダイス振り直し':'、攻撃＋'+p.players[playerId].sp*50):''));}btn.disabled=attention||Object.hasOwn(w.submitted,field);btn.onclick=()=>{onChoose(w.id,field,value)};$('choices').append(btn);}}
 }
 if(!w&&p.winner){
  const won=playerId===null||p.winner===playerId;
  const victor=[...$('ring').querySelectorAll('.fighter')].find(e=>e.dataset.player===p.winner);victor?.classList.add('br-victorious');
  const overlay=node('div',undefined,'br-victory');overlay.dataset.outcome=won?'victory':'defeat';overlay.setAttribute('role','status');
  const banner=node('div',undefined,'br-victory-banner');
  const icon=node('img',undefined,'br-victory-icon'),code=playerIcon(p.winner);icon.alt='';icon.src='https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-icons/'+(/^(guest|king|attendant|guard|fighter|knight|scholar|general|officer|emperor|cannon|sword|shield)$/.test(code??'')?code:'guest')+'.webp';
  banner.append(node('strong',won?'VICTORY':p.inmaId&&p.winner===p.inmaId?'CPU VICTORY':'DEFEAT'));if(playerId!==null&&p.winner===playerId&&Number.isSafeInteger(run.rewardChips)&&run.rewardChips>0){const reward=node('small',run.rewardChips+' CHIP GET！'+(run.rewardGuest?'（登録後に受取）':''),'br-victory-reward');reward.setAttribute('role','status');banner.append(reward);}banner.append(icon,node('b',profileName(p.winner),nameTone(p.winner).trim()));
  const comment=playerComment(p.winner);if(typeof comment==='string'&&comment.trim())banner.append(node('span',comment,'br-victory-comment'));
  banner.append(node('small',p.survivalRules?'WINNER':'WINNER / '+(p.scores[p.winner]??0)+'点'));
  overlay.append(banner);$('ring').append(overlay);
  $('status').textContent=playerId===null?displayName(p.winner)+' WIN！':p.winner===playerId?'WIN！':'LOSE';const next=node('button',p.winner===playerId?'次の対戦へ':run.threePlayerOnly?'1面から再挑戦':'2人戦から再挑戦');next.onclick=()=>{onNext(p.winner===playerId)};if(playerId!==null&&!run.guideEnding)$('choices').append(next);}
 focusNotice(w,stage,alertKind);
}
 return {render,reset(){delete $('game').dataset.noticeFocus;deckChoices.clear();lastKey='';lastCue='';lastTurn=null;lastUrgent='';lastSpeedBanner=null;root.querySelector('.br-speed-reroll-banner')?.remove();root.querySelector('.br-personal-alert')?.remove();root.querySelector('.br-social-notice')?.remove();}};
}
