// Candidate-only display state; never consult legacy machineStats.
import {machineCatalog,knightForms} from './card-catalog.mjs';
export function initialView(start){
 const units={};for(const side of ['white','black'])for(const u of start.teams[side])units[side+':'+u.slot]={...u,id:side+':'+u.slot};
 return {units,phase:'ready',dice:null,duel:null};
}
export function applyView(state,frame){
 if(frame.kind==='intro')return {...state,phase:'intro',label:frame.label};
 if(frame.kind==='dice')return {...state,phase:'roll',label:frame.additional?'命中判定ダイス！！':'ダイスロール',dice:frame,highlight:null};
 if(frame.kind==='finish')return {...state,phase:'finish',highlight:null,duel:null,winner:frame.winner,unresolved:frame.unresolved};
 const e=frame.event;if(!e)return state;
 if(frame.kind==='impact')return {...state,phase:'impact',highlight:e.to};
 const labels={duel:'交戦',form:e.reason==='transformation_lost'?'変形能力喪失・壱式へ':'変形',judge:e.winner===null?'あいこ':'ダイス判定',miss:(machineCatalog[state.units[e.unit]?.machine]?.name??'機体')+'、攻撃失敗！',attack:'攻撃 '+(e.attack??'')+' − DF '+(e.df??''),damage:e.amount+' ダメージ',heal:'HP ＋'+e.amount,destroy:'撃破',counter:'INMA '+e.count,conversion:'出目変換',reroll:'振り直し'};
 const next={...state,phase:e.type,label:labels[e.type]??state.label,highlight:e.type==='conversion'?e.card:e.unit??e.to??e.card??null};
 const update=(id,changes)=>{if(state.units[id])next.units={...state.units,[id]:{...state.units[id],...changes}};};
 switch(e.type){
 case 'duel':return {...next,duel:[e.attacker,e.defender],dice:null,lastAttack:null};
 case 'damage':update(e.to,{hp:e.hp});break;
 case 'heal':update(e.unit,{hp:e.hp});break;
 case 'destroy':update(e.unit,{hp:0,destroyed:true,count:0});break;
 case 'form':next.formChange={unit:e.unit,from:state.units[e.unit]?.form,to:e.form,lost:e.reason==='transformation_lost'};update(e.unit,{form:e.form});break;
 case 'counter':update(e.card,{count:e.count});break;
 case 'attack':next.lastAttack=e;break;
 case 'conversion':if(state.dice){const i=state.dice.units.indexOf(e.unit);if(i>=0){const faces=state.dice.faces.map(r=>r?.slice()??null);if(faces[i])faces[i][e.index]=e.to;next.dice={...state.dice,faces,pulse:{unit:e.unit,indices:[e.index]}};}}break;
 }
 return next;
}
export function printedStats(unit){
 const m=machineCatalog[unit.machine];return {hp:unit.hp,maxHp:m.hp,sp:m.sp,df:m.df,attack:unit.machine==='knight'?knightForms[unit.form-1].attack:m.attack};
}
