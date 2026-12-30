import {mountBattleRoyalMusic} from './bgm.mjs';
import {mountBattleSe} from './se.mjs';
import {mountPublicGuide} from './lesson-client.mjs';
const $=id=>document.getElementById(id);
const music=mountBattleRoyalMusic();
mountBattleSe();
async function read(file){
 const response=await fetch('./'+file);
 if(!response.ok)throw Error('asset');
 return response.json();
}
try{
 const [cards,{paths}]=await Promise.all([read('cards.json'),read('asset-index.json')]);
 const machines={'士':'soldier','騎':'knight','将':'general'};
 function artNode(p,type){
  const img=document.createElement('img');
  const file=type==='pilot'?'pilots/'+p.pilot+'.png':'machines/'+machines[p.machine]+'.png';
  img.alt=type==='pilot'?cards.pilots.find(x=>x.id===p.pilot)?.name??p.pilot:p.machine;
  if(paths[file])img.src='./cards/'+paths[file];return img;
 }
 // Start downloading and decoding the first scene before the lesson API returns.
 const opening=[artNode({machine:'士'},'machine'),artNode({pilot:'arts'},'pilot'),artNode({pilot:'inma'},'pilot')];
 const extras=[artNode({machine:'騎'},'machine'),artNode({machine:'将'},'machine'),...['bull','fan','oath'].map(pilot=>artNode({pilot},'pilot'))];
 const openingReady=Promise.all(opening.map(img=>img.decode().then(()=>true,()=>false))).then(results=>results.every(Boolean));
 for(const img of extras)img.decode().catch(()=>{});
 await mountPublicGuide({$,cards,artNode,music,openingReady});
}catch{
 $('practiceIntro').hidden=false;$('practiceStart').hidden=true;
 $('practiceError').textContent='カードの読み込みに失敗した。再読み込みしよう。';
}
