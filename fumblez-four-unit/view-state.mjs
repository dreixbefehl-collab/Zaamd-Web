// Candidate-only display state; never consult legacy machineStats.
import {machineCatalog,knightForms,pilotCatalog} from './card-catalog.mjs';
export function initialView(start){
 const units={};for(const side of ['white','black'])for(const u of start.teams[side])units[side+':'+u.slot]={...u,id:side+':'+u.slot};
 return {units,phase:'ready',dice:null,duel:null,revealed:[]};
}
export function applyView(state,frame){
 if(frame.kind==='intro')return {...state,phase:'intro',label:frame.label,effect:null,revealed:frame.label==='BATTLE START'?null:[...new Set([...(state.revealed??[]),...(frame.keys??[])])]};
 if(frame.kind==='hit-intro')return {...state,phase:'hit-intro',label:'命中判定ダイス！！',detail:'',effect:null,highlight:null,dice:{...frame,additional:true,hitCheck:true}};
 if(frame.kind==='dice')return {...state,phase:'roll',label:'',detail:'',dice:frame,highlight:null,effect:null,normalCounts:frame.additional?state.normalCounts:Object.fromEntries(frame.units.map((id,i)=>[id,frame.faces[i]?.length??0]))};
 if(frame.kind==='finish')return {...state,phase:'finish',highlight:null,duel:null,effect:null,lastAttack:null,dice:null,revealed:null,winner:frame.winner,unresolved:frame.unresolved};
 const e=frame.event;if(!e)return state;
 if(frame.kind==='pilot-lead')return {...state,phase:'pilot-lead',effect:e,highlight:e.source,label:'',detail:''};
 if(frame.kind==='impact')return {...state,phase:'impact',label:'',detail:'',highlight:e.to};
 const name=id=>{const u=state.units[id];return u?(id.startsWith('white:')?'YOU':'CPU')+'・'+machineCatalog[u.machine].name:'';};
 const source=e.source??e.card,pilot=pilotCatalog[state.units[source]?.pilot]?.name??'パイロット';
 const labels={duel:name(e.attacker)+' VS '+name(e.defender),form:e.reason==='transformation_lost'?'変形能力喪失・壱式へ':'変形',judge:e.winner===null?'あいこ！ 振り直し':'',miss:'',attack:e.attack+' − DF '+e.df+' ＝ '+(e.attack-e.df),damage:'',heal:'',destroy:'',counter:'',conversion:'',ability:'','hit-result':'',reroll:''};
 const next={...state,revealed:null,phase:e.type,effect:e,detail:'',label:labels[e.type]??state.label,highlight:source??e.unit??e.to??null};
 const update=(id,changes)=>{if(state.units[id])next.units={...state.units,[id]:{...state.units[id],...changes}};};
 switch(e.type){
 case 'duel':return {...next,duel:[e.attacker,e.defender],duelWinner:null,dice:null,lastAttack:null,normalCounts:{}};
 case 'judge':return {...next,duelWinner:e.winner==null?null:e.units[e.winner]};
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
