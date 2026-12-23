// Isolated restoration candidate: current cards, legacy four-unit identifiers.
// This adapter does not modify a live engine, entitlements or saved teams.
import {cards} from '../fumblez-battleroyal/cards-data.mjs';
export const machineNames=Object.freeze({"general":"将","emperor":"帝","officer":"官","soldier":"士","king":"王","knight":"騎","army":"軍","guard":"衛","scholar":"博"});
export const legacyPilotAliases=Object.freeze({"kur":"kul-master","emperor_alt":"emperor-master","arkin_alt":"arkin-master","bull_alt":"bull-master"});
export const pilotId=id=>legacyPilotAliases[id]??id;
export const machineCatalog=Object.freeze(Object.fromEntries(Object.entries(machineNames).map(([id,name])=>{
 const m=cards.machines.find(c=>c.name===name);
 if(!m)throw Error('missing_machine:'+id);
 return [id,Object.freeze({...m,attack:Object.freeze([...m.attack])})];
})));
export const pilotCatalog=Object.freeze(Object.fromEntries(cards.pilots.map(({id,name,grade,chipPrice})=>[id,Object.freeze({id,name,grade,chipPrice})])));
export const knightForms=Object.freeze(cards.knightForms.map(f=>Object.freeze({...f,attack:Object.freeze([...f.attack])})));
const jpg=new Set(['emperor-master','arkin-master','bull-master']);
export function cardAssetKey(kind,id,form=1){
 if(kind==='pilot'){id=pilotId(id);if(!Object.hasOwn(pilotCatalog,id))throw Error('invalid_pilot');return 'pilots/'+id+(jpg.has(id)?'.jpg':'.png');}
 if(kind!=='machine'||!Object.hasOwn(machineCatalog,id)||![1,2,3].includes(form)||(id!=='knight'&&form!==1))throw Error('invalid_machine');
 return 'machines/'+id+(form===1?'':'-'+form)+'.png';
}
export function cardAssetPath(assetIndex,kind,id,form=1){
 const key=cardAssetKey(kind,id,form),path=assetIndex?.paths?.[key];
 if(typeof path!=='string'||!/^((machines|pilots)\/[a-z0-9-]+\.(png|jpg|webp))$/.test(path))throw Error('missing_card_asset:'+key);
 return path;
}
