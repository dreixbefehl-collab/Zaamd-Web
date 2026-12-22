import {attackPresentation,showAttackFx,clearAttackFx} from './attack-fx.mjs';
// Isolated DOM bridge. No live routes, persistence, or account mutations.
import {printedStats} from './view-state.mjs';
import {cardAssetPath} from './card-catalog.mjs';
export function boardModel(state,index){
 return ['black','white'].map(side=>Array.from({length:4},(_,slot)=>{
  const id=side+':'+slot,u=state.units[id];if(!u)throw Error('missing_unit');
  return {id,side,slot,...printedStats(u),count:u.count??0,destroyed:u.hp===0,active:state.duel?.includes(id)??false,highlight:state.highlight===id,machineImage:cardAssetPath(index,'machine',u.machine,u.form),pilotImage:cardAssetPath(index,'pilot',u.pilot)};
 }));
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
  if(state.phase!=='attack'&&state.phase!=='damage')clearAttackFx(root);
  if(state.phase==='attack'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const a=state.lastAttack,visual=attackPresentation(a,state.units[a?.from]);showAttackFx(root,visual,nodes.get(a?.from)?.cell,nodes.get(a?.to)?.cell);}
  status.textContent=state.phase==='finish'?(state.winner?state.winner.toUpperCase()+' WIN':'DRAW'):state.label??'';
  dice.replaceChildren();for(const side of ['black','white']){const group=element('div','four-dice-group',dice);const i=state.dice?.units?.findIndex(id=>id.startsWith(side+':'))??-1;for(const n of state.dice?.faces?.[i]??[]){const die=element('span','four-die',group);die.textContent=n==null?'·':'⚀⚁⚂⚃⚄⚅'[n-1];die.dataset.face=String(n??0);}}
 };
 render.clearFx=()=>clearAttackFx(root);return render;
}
