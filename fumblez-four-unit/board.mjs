import {attackPresentation,showAttackFx,clearAttackFx,pauseAttackFx} from './attack-fx.mjs';
// Isolated DOM bridge. No live routes, persistence, or account mutations.
import {PIPS} from '../fumblez/playback.mjs';
import {printedStats} from './view-state.mjs';
import {cardAssetPath,machineCatalog,pilotCatalog} from './card-catalog.mjs';
export function boardModel(state,index){
 return ['black','white'].map(side=>Array.from({length:4},(_,slot)=>{
  const id=side+':'+slot,u=state.units[id];if(!u)throw Error('missing_unit');
  return {id,side,slot,...printedStats(u),machineName:machineCatalog[u.machine].name,pilotName:pilotCatalog[u.pilot].name,count:u.count??0,destroyed:!!u.destroyed,active:state.duel?.includes(id)??false,highlight:state.highlight===id,machineImage:cardAssetPath(index,'machine',u.machine,u.form),pilotImage:cardAssetPath(index,'pilot',u.pilot)};
 }));
}
export const FORM_SHOWCASE_MS=1200;
const formNames=['壱式','弐式','参式'];
export function clearFormShowcase(root){root.querySelector('.four-form-showcase')?.remove();}
export function showFormShowcase(root,index,assetBase,change){
 clearFormShowcase(root);
 if(!change||change.from===change.to||![1,2,3].includes(change.from)||![1,2,3].includes(change.to))return;
 const doc=root.ownerDocument,base=new URL(assetBase,doc.baseURI);
 const make=(tag,cls,parent,text)=>{const n=doc.createElement(tag);n.className=cls;if(text)n.textContent=text;parent.append(n);return n;};
 const panel=make('div','four-form-showcase',root);
 panel.dataset.unit=change.unit;panel.dataset.lost=String(change.lost);panel.style.setProperty('--form-time',FORM_SHOWCASE_MS+'ms');
 panel.setAttribute('role','status');
 const [side,slot]=change.unit.split(':');
 make('small','four-form-seat',panel,(side==='white'?'WHITE':'BLACK')+' / POSITION '+(Number(slot)+1));
 make('strong','four-form-title',panel,change.lost?'変形能力喪失':'変形');
 const cards=make('div','four-form-cards',panel);
 for(const [kind,form] of [['prior',change.from],['next',change.to]]){
  const img=make('img','four-form-'+kind,cards);
  img.src=new URL(cardAssetPath(index,'machine','knight',form),base).href;
  img.alt='騎・'+formNames[form-1];
 }
 make('strong','four-form-caption',panel,formNames[change.from-1]+' → '+formNames[change.to-1]+(change.lost?'へ戻る':''));
}
// BR target showcase: move the two real machine cards toward their common
// contact point, flash, and return; do not create a second set of cards.
export function clearTargetClash(root){
 root.querySelector('.br-target-clash')?.remove();
 for(const n of root.querySelectorAll('.four-clash-machine'))n.classList.remove('four-clash-machine');
 for(const n of root.querySelectorAll('.four-clash-unit'))n.classList.remove('four-clash-unit');
}
export function showTargetClash(root,originals){
 clearTargetClash(root);if(originals.length!==2||originals.some(n=>!n)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 // Finish and remove opening animation before switching animation-name; otherwise it restarts when the clash is removed.
 for(const n of root.querySelectorAll('.four-reveal')){for(const a of n.getAnimations())a.finish();n.classList.remove('four-reveal');}
 const rect=root.getBoundingClientRect(),boxes=originals.map(n=>n.getBoundingClientRect());
 const centers=boxes.map(b=>({x:b.left+b.width/2,y:b.top+b.height/2}));
 const cx=(centers[0].x+centers[1].x)/2,cy=(centers[0].y+centers[1].y)/2,dx=centers[1].x-centers[0].x,dy=centers[1].y-centers[0].y,length=Math.hypot(dx,dy)||1;
 for(let i=0;i<2;i++){const n=originals[i],p=centers[i],offset=Math.min(length*.22,Math.min(n.offsetWidth,n.offsetHeight)*.35)*(i===0?-1:1);n.style.setProperty('--clash-x',(cx+dx/length*offset-p.x)+'px');n.style.setProperty('--clash-y',(cy+dy/length*offset-p.y)+'px');n.closest('.four-unit').classList.add('four-clash-unit');n.classList.add('four-clash-machine');}
 const layer=root.ownerDocument.createElement('div'),flash=root.ownerDocument.createElement('span');layer.className='br-target-clash';layer.setAttribute('aria-hidden','true');flash.className='br-clash-contact';flash.style.left=(cx-rect.left-root.clientLeft)+'px';flash.style.top=(cy-rect.top-root.clientTop)+'px';layer.append(flash);root.append(layer);
}
export function mountBoard(root,index,assetBase){
 const doc=root.ownerDocument,base=new URL(assetBase,doc.baseURI),nodes=new Map();
 function element(tag,cls,parent){const n=doc.createElement(tag);n.className=cls;parent.append(n);return n;}
 root.replaceChildren();
 for(const side of ['black','white']){
  const row=element('div','four-team four-'+side,root);
  for(let slot=0;slot<4;slot++){
   const cell=element('div','four-unit',row),machine=element('img','four-machine',cell),pilot=element('img','four-pilot',cell),names=element('div','four-names',cell),machineName=element('span','four-machine-name',names),pilotName=element('span','four-pilot-name',names),stats=element('div','four-stats',cell),counter=element('div','four-counter',cell),change=element('strong','hp-change',cell),ability=element('strong','four-pilot-effect',cell);change.hidden=true;ability.hidden=true;
   machine.alt='機体カード';pilot.alt='パイロットカード';nodes.set(side+':'+slot,{cell,machine,pilot,names,machineName,pilotName,stats,counter,change,ability});
  }
 }
 const status=element('div','four-status',root);status.setAttribute('aria-live','polite');const phaseLabel=element('strong','four-phase-label',status),phaseDetail=element('small','four-phase-detail',status);
 const power=element('div','power-readout',root),powerCells={};
 for(const side of ['black','white']){const box=element('div','power-side '+side,power),label=element('span','power-label',box),value=element('strong','power-number',box);label.textContent='基礎攻撃値';value.textContent='—';powerCells[side]=value;}
 const dice=element('div','four-dice',root),groups={},calls={};
 const callouts=element('div','dice-callouts',root);for(const side of ['black','white']){const call=element('div','dice-callout',callouts);call.dataset.side=side;call.hidden=true;calls[side]=call;}
 const announcement=element('div','battle-announcement',root);announcement.hidden=true;
 const victory=element('div','four-victory',root);victory.hidden=true;const victoryBanner=element('div','victory-banner',victory);element('small','',victoryBanner).textContent='F U M B L E Z';const victoryName=element('strong','',victoryBanner),victoryTitle=element('b','',victoryBanner),survivors=element('span','',victoryBanner);
 for(const side of ['black','white']){const group=element('div','four-dice-group',dice);group.dataset.side=side;const win=element('strong','four-dice-win',group),row=element('div','four-dice-row',group),owner=element('span','four-dice-owner',group);win.textContent='Win';win.hidden=true;owner.textContent=side==='white'?'You':'';owner.hidden=true;groups[side]={group,row,win,owner};}
 function image(node,path){const url=new URL(path,base).href;if((node.dataset.brAbilityOriginal??node.src)!==url)node.src=url;}
 let clashEvent=null;
 const render=state=>{
  if(state.phase!=='duel'){clearTargetClash(root);clashEvent=null;}
  for(const row of boardModel(state,index))for(const u of row){
   const n=nodes.get(u.id);const shown=kind=>!u.destroyed&&(state.revealed==null||state.revealed.includes(u.id+':'+kind));
   const reveal=(img,kind,path)=>{
    const visible=shown(kind),fresh=visible&&img.dataset.revealed==='false',defeat=u.destroyed&&img.dataset.revealed==='true';
    if(defeat&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     const r=img.getBoundingClientRect(),p=n.cell.getBoundingClientRect(),front=img.cloneNode(false);
     // Keep the original face visible while it sinks, then uncover the real back.
     front.className='four-defeat-front';front.removeAttribute('data-br-ability-original');front.removeAttribute('data-br-ability-pilot');front.setAttribute('aria-hidden','true');
     Object.assign(front.style,{left:r.left-p.left-n.cell.clientLeft+'px',top:r.top-p.top-n.cell.clientTop+'px',width:r.width+'px',height:r.height+'px',gridArea:'auto'});
     n.cell.append(front);front.addEventListener('animationend',()=>front.remove(),{once:true});
    }
    image(img,visible?path:'../card-back.webp');img.dataset.revealed=String(visible);img.dataset.defeated=String(u.destroyed);
    if(fresh||defeat){img.classList.remove('four-reveal','four-defeat-turn');void img.offsetWidth;img.classList.add(defeat?'four-defeat-turn':'four-reveal');}
   };
   reveal(n.machine,'machine',u.machineImage);reveal(n.pilot,'pilot',u.pilotImage);
   n.cell.dataset.destroyed=String(u.destroyed);n.cell.dataset.active=String(u.active);n.cell.dataset.highlight=String(u.highlight);
   const focus=new Set((state.phase==='pilot-lead'?[state.effect?.source]:state.effect?.source&&['damage','heal'].includes(state.phase)?[state.effect.source,state.effect.to??state.effect.unit]:[...(state.duel??[]),state.highlight,state.effect?.source,state.effect?.card,state.effect?.unit,state.effect?.to,state.lastAttack?.from,state.lastAttack?.to]).filter(Boolean));
   n.cell.classList.toggle('dimmed',focus.size>0&&!focus.has(u.id)&&!u.destroyed);
   n.cell.classList.toggle('engaged',u.active&&!u.destroyed);
   const roles=state.lastAttack?[state.lastAttack.from,state.lastAttack.to]:state.duelWinner?[state.duelWinner,state.duel?.find(id=>id!==state.duelWinner)]:[];
   n.cell.classList.toggle('attacker',roles[0]===u.id&&!u.destroyed);
   n.cell.classList.toggle('targeted',roles[1]===u.id&&!u.destroyed);
   n.cell.classList.toggle('victorious',state.phase==='finish'&&u.side===state.winner&&!u.destroyed);
   const source=state.effect?.source??state.effect?.card;
   const e=state.effect;
   const activate=!u.destroyed&&source===u.id&&['conversion','counter','heal','damage','ability'].includes(e?.type)&&(e.type!=='counter'||e.before===undefined||e.before!==e.count);
   n.pilot.classList.toggle('pilot-active',activate);
   if(activate&&n.lastPilotEvent!==e){n.pilot.classList.remove('four-pilot-burst');void n.pilot.offsetWidth;n.pilot.classList.add('four-pilot-burst');}else if(!activate)n.pilot.classList.remove('four-pilot-burst');n.lastPilotEvent=activate?e:null;
   n.ability.hidden=!activate||state.phase==='pilot-lead';
   n.ability.textContent=activate?(e.type==='conversion'?e.from+' → '+e.to:e.type==='counter'?'INMA '+e.count:e.type==='heal'?'HP ＋'+e.amount:e.type==='damage'?'ダメージ '+e.amount:e.effect==='attack-bonus'?'攻撃値 ＋'+e.amount:'能力発動'):'';
   n.machineName.textContent=shown('machine')?u.machineName:'';n.pilotName.textContent=shown('pilot')?u.pilotName:'';n.names.hidden=u.destroyed;
   const effectiveDf=u.df+50*Object.values(state.units).filter(c=>c.side===u.side&&c.hp>0&&!c.destroyed&&Math.abs(c.slot-u.slot)<=1&&c.pilot==='gil').length;
   n.stats.textContent=u.destroyed?'撃破':shown('machine')?'HP '+u.hp+'  DF '+effectiveDf+'  SP '+u.sp:'　';
   n.stats.style.setProperty('--hp-ratio',Math.max(0,Math.min(100,100*u.hp/u.maxHp))+'%');
   const hpChange=state.phase!=='pilot-lead'&&((e?.type==='damage'&&e.to===u.id)||(e?.type==='heal'&&e.unit===u.id));
   n.change.hidden=!hpChange;
   n.change.classList.toggle('healing',e?.type==='heal');
   n.change.textContent=hpChange?(e.type==='heal'?'＋':'−')+e.amount:'';
   n.change.style.gridColumn='1 / -1';
   n.counter.textContent=u.count?'INMA '+u.count:'';
  }
  if(state.phase==='form')showFormShowcase(root,index,base,state.formChange);else clearFormShowcase(root);
  if(!['attack','impact','damage'].includes(state.phase))clearAttackFx(root);
  root.dataset.phase=state.phase;
  if(state.phase==='duel'&&clashEvent!==state.effect){clashEvent=state.effect;showTargetClash(root,(state.duel??[]).map(id=>nodes.get(id)?.machine));}
  if(state.phase==='attack'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const a=state.lastAttack,visual=attackPresentation(a,state.units[a?.from]);showAttackFx(root,visual,nodes.get(a?.from)?.cell,nodes.get(a?.to)?.cell);}
  phaseLabel.textContent=state.phase==='finish'?(state.winner?state.winner.toUpperCase()+' WIN':'DRAW'):state.phase==='hit-intro'?'':state.label??'';phaseDetail.textContent=state.phase==='finish'?'':state.detail??'';phaseDetail.hidden=!phaseDetail.textContent;
  const isFinish=state.phase==='finish';victory.hidden=!isFinish;
  if(isFinish){victory.dataset.outcome=state.winner?'victory':'draw';victoryName.textContent=state.winner==='white'?'YOU':state.winner==='black'?'CPU':'DRAW';victoryTitle.textContent=state.winner?'VICTORY':'未決着';survivors.textContent=state.winner?'残存機体 '+Object.values(state.units).filter(u=>u.side===state.winner&&u.hp>0).length+'機':'';if(state.previewReward>0)survivors.textContent+=' ／ 試遊報酬 '+state.previewReward+' CHIP';if(state.rewardChips>0)survivors.textContent+=' ／ '+state.rewardChips+' CHIP 獲得！';if(state.pendingChips>0)survivors.textContent+=' ／ '+state.pendingChips+' CHIPの受け取り権を獲得！';survivors.hidden=!survivors.textContent;}else delete victory.dataset.outcome;
  const title=state.phase==='intro'&&state.label==='BATTLE START'?'BATTLE START':state.phase==='hit-intro'?state.label:'';announcement.dataset.kind=state.phase;
  if(title&&announcement.textContent!==title){announcement.textContent=title;announcement.classList.remove('announce-in');void announcement.offsetWidth;announcement.classList.add('announce-in');}
  announcement.hidden=!title;if(!title)announcement.textContent='';
  const hit=!!state.dice?.hitCheck&&['hit-intro','roll','conversion','counter','ability','heal','damage','hit-result','miss','pilot-lead'].includes(state.phase);
  const rolling=hit&&state.phase==='roll'&&state.dice.active!=null;
  const banner=root.querySelector('.four-hit-banner');
  if(state.phase==='hit-intro'){banner?.remove();}
  if(!hit)banner?.remove();
  for(const side of ['black','white']){
   const id=state.duel?.find(id=>id.startsWith(side+':'));
   const i=state.dice?.units?.findIndex(id=>id.startsWith(side+':'))??-1;
   const count=state.normalCounts?.[id]??(!state.dice?.additional?state.dice?.faces?.[i]?.length:0);
   const unit=state.units[id];
   const value=state.lastAttack&&state.lastAttack.from===id?state.lastAttack.attack:unit&&count?printedStats(unit).attack[count-1]:null;
   powerCells[side].textContent=value??'—';powerCells[side].previousElementSibling.textContent=state.lastAttack?.from===id&&id?'攻撃値':'基礎攻撃値';
  }
  dice.dataset.hit=String(hit);dice.dataset.rolling=String(state.phase==='roll'&&state.dice?.active!=null);
  for(const side of ['black','white']){
   const i=state.dice?.units?.findIndex(id=>id.startsWith(side+':'))??-1,row=state.dice?.faces?.[i];
   const {group:panel,row:group,win,owner}=groups[side];const hasDice=!!row&&state.phase!=='hit-intro';const won=hasDice&&!state.dice?.additional&&state.phase==='judge'&&state.effect?.winner!=null&&state.effect.units?.[state.effect.winner]?.startsWith(side+':');panel.hidden=hit&&(!row||state.phase==='hit-intro');panel.classList.toggle('dice-winner',!!won);win.hidden=!won;owner.hidden=!hasDice||side!=='white';const callout=calls[side];if(state.phase!=='roll'&&state.phase!=='conversion')callout.hidden=true;
   if(!row||state.phase==='hit-intro'){group.replaceChildren();continue;}
  // Keep each DOM die through successive frames so the impact animation
  // runs once on lock instead of restarting every animation tick.
  while(group.children.length>row.length)group.lastChild.remove();
  const specials=[];
  row.forEach((n,j)=>{
   let wrap=group.children[j];
   if(!wrap){wrap=doc.createElement('span');wrap.className='die-wrap';const die=doc.createElement('span'),label=doc.createElement('span');die.className='die four-die';label.className='die-call';wrap.append(die,label);group.append(wrap);}
   const die=wrap.firstChild,label=wrap.lastChild,locked=!!state.dice.locked?.[i]?.[j];
   const fresh=locked&&die.dataset.locked!=='true';
   const converted=locked&&die.dataset.locked==='true'&&die.dataset.face!==String(n);
   const call=locked?(n===1?'Critical！！':n===6?'Fumble！！':''):'';
   die.classList.toggle('critical',locked&&n===1);
   die.classList.toggle('fumble',locked&&n===6);
   die.classList.toggle('waiting',n===null);
   die.classList.toggle('rolling',!locked&&n!==null);
   if(!locked)die.classList.remove('settle-flash');
   if(fresh||converted){die.classList.remove('settle-flash');void die.offsetWidth;die.classList.add('settle-flash');if(n===1||n===6)specials.push(n);}
   die.setAttribute('aria-label',n===null?'順番待ち':String(n)+(locked?' 確定':' 回転中')+(call?' '+call:''));
   if(die.dataset.face!==String(n)){die.replaceChildren();for(const [x,y] of PIPS[n]??[]){const pip=doc.createElement('i');pip.style.left=x+'%';pip.style.top=y+'%';die.append(pip);}}
   die.dataset.face=String(n);die.dataset.locked=String(locked);
   label.className='die-call'+(n===1?' critical-text':n===6?' fumble-text':'');label.textContent=call;
  });
   if(specials.length){const same=specials.every(n=>n===specials[0]);callout.textContent=same?(specials[0]===1?'Critical！':'Fumble！')+(specials.length>1?' ×'+specials.length:''):'Critical！ / Fumble！';callout.dataset.kind=same?(specials[0]===1?'critical':'fumble'):'mixed';callout.hidden=false;callout.classList.remove('dice-callout-pop');void callout.offsetWidth;callout.classList.add('dice-callout-pop');}
  }
  if(hit&&state.phase==='conversion'&&state.highlight){const card=nodes.get(state.highlight)?.pilot;if(card){card.classList.remove('four-hit-pilot');void card.offsetWidth;card.classList.add('four-hit-pilot');}}
  if(!rolling&&banner&&state.phase!=='roll')banner.remove();
 };
 render.setPaused=paused=>pauseAttackFx(root,paused);
 render.clearFx=()=>{clearTargetClash(root);clashEvent=null;clearAttackFx(root);clearFormShowcase(root);root.querySelector('.four-hit-banner')?.remove();};return render;
}
