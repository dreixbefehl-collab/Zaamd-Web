import {newBattle,drawTurn,chooseOpponent,chooseAttackTarget,declareStance,chooseSubPilots,beginStanceDuel,resolveSpeedReroll} from './deck-battle.mjs';


// Only the draw order, instructions and rolls are scripted. All HP changes
// (including the SP carry and damage ceiling) come from the live rules.
export function lessonBattle(cards){
 const oath=Array(12).fill('oath');
 let b=newBattle([
  {id:'fan',machine:'将',pilot:'fan',deck:oath,cpu:true},
  {id:'me',machine:'士',pilot:'arts',deck:Array(12).fill('arts')},
  {id:'bull',machine:'騎',pilot:'bull',deck:oath,cpu:true}
 ],cards,()=>0.999,{fastRules:true,survivalRules:true});
 const frames={opening:b};
 function save(key,state){frames[key]=b=state;}
 function stance(id,mode){b=declareStance(b,id,mode);}
 function pick(id,pilot){
  const keys=b.players[id].deck.subs.filter(c=>c.pilot===pilot).slice(0,2).map(c=>c.key);
  b=chooseSubPilots(b,id,keys);
 }
 function roll(a,d){return beginStanceDuel(b,b.deckTarget,a,d,cards,{speedReroll:true});}
 save('fanDraw',drawTurn(b,cards));
 save('artsDraw',chooseOpponent(b,cards,'me'));
 b=chooseAttackTarget(b);stance('fan','sp');save('fanSp',b);
 stance('me','defense');save('playerFirstDefense',b);pick('fan','oath');pick('me','arts');save('first',b);
 save('miss',roll([2],[2,5,6]));
 save('hurt',resolveSpeedReroll(b,'fan','keep',null,cards));
 save('counterDraw',drawTurn(b,cards));
 save('fanDraw2',chooseOpponent(b,cards,'fan'));
 b=chooseAttackTarget(b);stance('me','defense');save('playerCounterDefense',b);stance('fan','sp');save('fanSp2',b);
 pick('fan','oath');pick('me','arts');save('second',b);
 save('crit',roll([1,2,3],[5,4,5]));
 save('forced',resolveSpeedReroll(b,'fan','me',[1,4,5],cards));
 save('bullDraw',drawTurn(b,cards));
 save('artsDraw2',chooseOpponent(b,cards,'me'));
 b=chooseAttackTarget(b);stance('bull','defense');save('bullDefense',b);
 stance('me','sp');save('playerSpecial',b);pick('bull','oath');pick('me','arts');save('third',b);
 save('triple',roll([4,5],[6,6,6]));
 save('super',resolveSpeedReroll(b,'me','me',[1,1,1],cards));
 return frames;
}
