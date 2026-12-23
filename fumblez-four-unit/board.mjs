import {attackPresentation,showAttackFx,clearAttackFx,pauseAttackFx} from './attack-fx.mjs';
// Isolated DOM bridge. No live routes, persistence, or account mutations.
import {printedStats} from './view-state.mjs';
import {cardAssetPath} from './card-catalog.mjs';
export function boardModel(state,index){
 return ['black','white'].map(side=>Array.from({length:4},(_,slot)=>{
  const id=side+':'+slot,u=state.units[id];if(!u)throw Error('missing_unit');
  return {id,side,slot,...printedStats(u),count:u.count??0,destroyed:u.hp===0,active:state.duel?.includes(id)??false,highlight:state.highlight===id,machineImage:cardAssetPath(index,'machine',u.machine,u.form),pilotImage:cardAssetPath(index,'pilot',u.pilot)};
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
export function mountBoard(root,index,assetBase){
 const doc=root.ownerDocument,base=new URL(assetBase,doc.baseURI),nodes=new Map();
 function element(tag,cls,parent){const n=doc.createElement(tag);n.className=cls;parent.append(n);return n;}
 root.replaceChildren();
 for(const side of ['black','white']){
  const row=element('div','four-team four-'+side,root);
  for(let slot=0;slot<4;slot++){
   const cell=element('div','four-unit',row),machine=element('img','four-machine',cell),pilot=element('img','four-pilot',cell),stats=element('div','four-stats',cell),counter=element('div','four-counter',cell);
   machine.alt='機体カード';pilot.alt='パイロットカード';nodes.set(side+':'+slot,{cell,machine,pilot,stats,counter});
  }
 }
 const status=element('div','four-status',root);status.setAttribute('aria-live','polite');
 const dice=element('div','four-dice',root);
 function image(node,path){const url=new URL(path,base).href;if((node.dataset.brAbilityOriginal??node.src)!==url)node.src=url;}
 const render=state=>{
  for(const row of boardModel(state,index))for(const u of row){
   const n=nodes.get(u.id);image(n.machine,u.machineImage);image(n.pilot,u.pilotImage);
   n.cell.dataset.destroyed=String(u.destroyed);n.cell.dataset.active=String(u.active);n.cell.dataset.highlight=String(u.highlight);
   n.stats.textContent='HP '+u.hp+'/'+u.maxHp+'  SP '+u.sp+'  DF '+u.df;
   n.counter.textContent=u.count?'INMA '+u.count:'';
  }
  if(state.phase==='form')showFormShowcase(root,index,base,state.formChange);else clearFormShowcase(root);
  if(state.phase!=='attack'&&state.phase!=='damage')clearAttackFx(root);
  if(state.phase==='attack'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const a=state.lastAttack,visual=attackPresentation(a,state.units[a?.from]);showAttackFx(root,visual,nodes.get(a?.from)?.cell,nodes.get(a?.to)?.cell);}
  status.textContent=state.phase==='finish'?(state.winner?state.winner.toUpperCase()+' WIN':'DRAW'):state.label??'';
  const hit=!!state.dice?.hitCheck&&['roll','conversion','counter','ability','heal','damage','miss'].includes(state.phase);
  const rolling=hit&&state.phase==='roll'&&state.dice.active!=null;
  const banner=root.querySelector('.four-hit-banner');
  if(hit&&state.phase==='roll'&&state.dice.hitCheckStart){banner?.remove();element('strong','four-hit-banner',root).textContent='命中判定ダイス！！';}
  if(!hit)banner?.remove();
  dice.dataset.hit=String(hit);dice.replaceChildren();
  for(const side of ['black','white']){
   const i=state.dice?.units?.findIndex(id=>id.startsWith(side+':'))??-1,row=state.dice?.faces?.[i];
   if(hit&&!row)continue;
   const group=element('div','four-dice-group',dice);
   for(const [j,n] of (row??[]).entries()){
    const die=element('span','four-die',group),locked=!!state.dice.locked?.[i]?.[j];
    die.textContent=n==null?'·':'⚀⚁⚂⚃⚄⚅'[n-1];die.dataset.face=String(n??0);die.dataset.locked=String(locked);
    if(hit&&locked&&(state.phase==='roll'&&n===1||state.phase==='conversion'&&state.dice.pulse?.unit===state.dice.units[i]&&state.dice.pulse.indices.includes(j)))die.classList.add('four-hit-pulse');
   }
  }
  if(hit&&state.phase==='conversion'&&state.highlight){const card=nodes.get(state.highlight)?.pilot;if(card){card.classList.remove('four-hit-pilot');void card.offsetWidth;card.classList.add('four-hit-pilot');}}
  if(!rolling&&banner&&state.phase!=='roll')banner.remove();
 };
 render.setPaused=paused=>pauseAttackFx(root,paused);
 render.clearFx=()=>{clearAttackFx(root);clearFormShowcase(root);root.querySelector('.four-hit-banner')?.remove();};return render;
}
