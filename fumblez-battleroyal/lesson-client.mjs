import {activeSubCards} from './pilot-deck.mjs';
import {steps} from './inma-lesson.mjs';
import {lessonBattle} from './lesson-battle.mjs';
import {createDeckBattleView} from './deck-battle-view.mjs';
import {publicMatch,resultTail,normalPresentationMs,postPresentationMs,STANCE_SHOWCASE_MS,TARGET_SHOWCASE_MS,STANDBY_SHOWCASE_MS,RAW_DICE_MS,RESULT_NORMAL_MS} from './deck-play.mjs';
import {canUseSp,attackOptions} from './deck-battle.mjs';
import {showPilotRemoval} from './deck-visuals.mjs';
import {battleSe} from './se.mjs';

const portraits={'アーツ':'arts','ファン':'fan','ブル':'bull',INMA:'inma'};
const labels={battle:'BattleStart！',targetMe:'将 → 士',fanSp:'将　SPモード',fanSp2:'将　SPモード',bullDefense:'騎　DFモード',
 fanRight:'将の振り直し権',right:'振り直し',super:'Super Critical!',miss:'アーツ ファンブル！',crit:'Critical!',forced:'振り直し',triple:'ファンブル！'};
const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n;};
function button(text,fn){const n=node('button','',text);n.type='button';n.onclick=fn;return n;}
const backNode=()=>{const img=node('img','');img.src='./card-back.webp';img.alt='裏向き';return img;};
const index=key=>steps.findIndex(s=>s.fx===key);
const boardChanges={fanDraw:'fanDraw',artsDraw:'artsDraw',fanSp:'fanSp',miss:'first',hurt:'hurt',counterDraw:'counterDraw',fanDraw2:'fanDraw2',fanSp2:'fanSp2',crit:'crit',fanKO:'forced',bullDraw:'bullDraw',artsDraw2:'artsDraw2',bullDefense:'bullDefense',triple:'third',self:'triple',bullKO:'super'};
const rolls=['miss','crit','forced','triple','super'];
export async function mountPublicGuide({$,cards,artNode,music,openingReady=Promise.resolve(true)}){
 const released=location.pathname.endsWith('/prologue.html');
 const frames=lessonBattle(cards),game=$('game'),intro=$('practiceIntro'),pause=$('pause');
 const ring=$('ring'),panel=node('section','lesson-panel');
 $('practiceGuide').replaceWith(panel);
 let playerName='名無しの騎士';
 const view=createDeckBattleView({playerId:'me',playerName:id=>id==='me'?playerName:({fan:'ファン',bull:'ブル'})[id],cpuPilotCards:cards.pilots,artNode,onChoose:answer});
 const start=$('practiceStart'),resume=button('続きから始める',()=>enter(save.cursor));
 resume.id='practiceResume';intro.replaceChildren(start,resume,$('practiceError'),intro.querySelector('a'));
 start.disabled=false;start.textContent='最初から始める';
 let save,i=0,timer,tick,busy=false,version=0;
 // Only the latest displayed scene is reported. Keep analytics out of the game request lock.
 let reportTimer=null,reportIndex=-1,lastReport=-1,lastReportAt=0;
 function flushScene(){
  clearTimeout(reportTimer);reportTimer=null;
  if(!released||!save?.id||reportIndex<=lastReport)return;
  const index=reportIndex,id=save.id;lastReport=index;lastReportAt=Date.now();
  try{fetch('/battleroyal-api',{method:'POST',credentials:'same-origin',cache:'no-store',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'guide',input:{mode:'lesson-progress',id,index}})}).then(r=>{if(!r.ok&&lastReport===index)lastReport=index-1;}).catch(()=>{if(lastReport===index)lastReport=index-1;});}catch{}
 }
 function reportScene(index){if(!released)return;reportIndex=Math.max(reportIndex,index);if(reportIndex<=lastReport)return;if(!lastReportAt||Date.now()-lastReportAt>=15000){flushScene();return;}if(reportTimer===null)reportTimer=setTimeout(flushScene,15000-(Date.now()-lastReportAt));}
 if(released){document.addEventListener('visibilitychange',()=>{if(document.hidden)flushScene();});window.addEventListener('pagehide',flushScene);}
 function stop(){clearTimeout(timer);clearInterval(tick);version++;}
 function after(ms,fn){const v=version;timer=setTimeout(()=>{if(v===version)fn();},ms);}
 async function request(mode,extra={},done){
  if(busy)return;
  busy=true;pause.disabled=true;ring.inert=true;panel.inert=true;intro.inert=true;
  let body;
  try{
   const r=await fetch('/battleroyal-api',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'guide',input:{mode,...extra}}),signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error();
   body=await r.json();
  }catch{
   stop();game.hidden=true;intro.hidden=false;start.hidden=resume.hidden=true;
   $('practiceError').replaceChildren('通信を確認して、もう一度試そう。',button('再読み込み',()=>location.reload()));return;
  }finally{busy=false;pause.disabled=false;panel.inert=false;intro.inert=false;}
  save=body;done(body);
 }
 const home=()=>released?location.replace('./online.html'):location.assign('./online.html');
 function reward(){
  clearTimeout(reportTimer);reportTimer=null;reportIndex=lastReport;
  stop();game.hidden=true;music.setScene('menu');const dialog=$('practiceFarewell');
  const close=()=>request('lesson-ack',{id:save.id},home);
  if(!save.chips){close();return;}
  dialog.classList.add('reward');$('practiceFarewellText').textContent=save.chips+' CHIP GET！！'+(save.guest?'（登録後に受取）':'');
  const next=$('practiceFarewellNext');next.textContent='↵';next.disabled=true;next.onclick=close;
  dialog.oncancel=e=>e.preventDefault();dialog.showModal();after(2000,()=>next.disabled=false);
 }
 async function enter(cursor){
  start.disabled=resume.disabled=true;
  if(!await openingReady){
   game.hidden=true;intro.hidden=false;start.hidden=resume.hidden=true;
   $('practiceError').replaceChildren('カードの読み込みに失敗した。再読み込みしよう。',button('再読み込み',()=>location.reload()));return;
  }
  document.body.classList.add("in-battle");intro.hidden=true;game.hidden=false;music.setScene('battle');render(cursor);
 }
 const begin=()=>request('lesson-start',{},()=>enter(0));
 start.onclick=begin;
 pause.onclick=()=>{if(busy)return;stop();if(released){clearTimeout(reportTimer);reportTimer=null;request('lesson-skip',{id:save.id,index:i},home);}else request('lesson-step',{id:save.id,index:i,pause:true},home);};
 function commit(answer,pickedKeys){
  if(busy)return;stop();
  const selected=i;
  request('lesson-step',{id:save.id,index:selected,answer},r=>r.phase==='reward'?reward():showSelection(selected,r.cursor,pickedKeys));
 }
 function talk(speaker,text,fn){
  const box=node('div','lesson-talk'),content=node('div','lesson-copy');
  const p=portraits[speaker];
  if(p){const img=artNode({pilot:p},'pilot');img.className='lesson-portrait';box.append(img);}
  content.append(node('strong','',speaker),node('p','',text));
  const next=button('▶',fn);next.id='practiceContinue';next.ariaLabel='次へ';
  box.append(content,next);panel.replaceChildren(box);
 }

 function answer(id,field,value){
  const s=steps[i];if(busy||id!==i||!s.kind)return;
  if(field==='subs')return commit(s.answer,value);
  if(String(value)===s.answer)return commit(s.answer);
  stop();view.reset();game.querySelector('.battle-controls').inert=ring.inert=true;
  battleSe.play('fumble');talk('INMA',s.hint,()=>render(i));
 }
 const snapshot=(battle,target,kind,options={},extra={})=>publicMatch({battle,target,
  window:{id:i,kind,openedAt:Date.now(),deadline:Date.now()+5000,inputs:{},options:{me:options},...extra}},'me');
 const before=b=>publicMatch({battle:b},'me');
 function showSelection(selected,cursor,pickedKeys){
  const step=steps[selected],special=selected>index('bullDefense'),counter=selected>index('counterDraw');
  let battle,plays;
  if(step.kind==='mode'){
   battle=frames[special?'playerSpecial':counter?'playerCounterDefense':'playerFirstDefense'];
   plays=[{kind:'stance-showcase',duration:STANCE_SHOWCASE_MS,showcase:{id:'me',stance:step.answer,side:battle.turn==='me'?'turn':'target'}}];
  }else if(step.kind==='attack'){
   battle=frames.playerCounterDefense;
   plays=[{kind:'target-showcase',duration:TARGET_SHOWCASE_MS}];
  }else if(step.kind==='subs'){
   battle=frames[special?'third':counter?'second':'first'];
   plays=[battle.turn,battle.deckTarget].map((id,index)=>{
    const deck=battle.players[id].deck;
    const cards=id==='me'&&Array.isArray(pickedKeys)
     ?pickedKeys.map(key=>deck.subs.find(card=>card.key===key)).filter(Boolean)
     :activeSubCards(deck);
    return {kind:'standby-showcase',duration:STANDBY_SHOWCASE_MS,showcase:{id,side:index===0?'turn':'target',cards}};
   });
  }else return render(cursor);
  i=cursor;ring.inert=false;panel.replaceChildren();
  function playNext(){
   const cue=plays.shift();
   if(!cue)return render(cursor);
   const match=snapshot(battle,battle.deckTarget,cue.kind,{}, {deadline:Date.now()+cue.duration,showcase:cue.showcase});
   if(plays.length)match.window.id='lesson-selection-'+cursor;
   view.render(match,{size:3,label:'初心者ガイド',threePlayerOnly:true});
   after(cue.duration,playNext);
  }
  playNext();
 }

 function render(cursor){
  stop();i=cursor;const s=steps[i],fx=s.fx;panel.replaceChildren();
  game.dataset.step=i;game.querySelector('.battle-controls').inert=ring.inert=false;
  view.reset();
  let key='opening',roll=null,last='';
  for(const prev of steps.slice(0,i+1)){
   const fx=prev.fx;
   if(fx){last=fx;if(boardChanges[fx])key=boardChanges[fx];}
   if(rolls.includes(fx)||fx==='spin')roll=fx;
   if(['hurt','fanKO','bullKO','fade'].includes(fx))roll=null;
   if(prev.kind==='subs'&&prev!==s)key=({fanSp:'first',fanSp2:'second',bullDefense:'third'})[last];
  }
  let b=frames[key];
  if(last==='bullDefense'&&i>steps.findIndex(x=>x.answer==='sp')&&key==='bullDefense'){
   b={...b,players:{...b.players,me:{...b.players.me,stanceDeclared:true,stance:'sp'}}};
  }
  const side=b.turn==='me'?'turn':'target';
  const enemy=i>=index('bullDraw')?'bull':'fan';
  let target=b.turn==='me'?enemy:'me',kind='duel',options={},extra={},ms=1200;
  if(s.kind==='target'){kind='target';target=null;options.target=['fan','bull'];}
  if(s.kind==='attack'){kind='attack-target';options.attack=attackOptions(b).map(c=>c.key??'machine');}
  if(s.kind==='mode'){kind='stance-'+side;options.stance=canUseSp(b,'me',enemy)?['attack','defense','sp']:['attack','defense'];}
  if(s.kind==='subs'){kind='standby-'+side;options.subs=b.players.me.deck.subs.map(c=>c.key);}
  if(s.kind==='dice')options.dice=[1,2,3];
  if(s.kind==='reroll'){kind='speed-reroll';options.reroll=['keep','bull','me'];}
  if(fx==='drop'||fx==='battle'){kind='opening';extra.showcase={order:b.ring};ms=fx==='drop'?1650:1800;target=null;}
  if(fx==='targetMe'){kind='target-showcase';ms=1000;}
  if(fx?.includes('Draw')){
   const draw=b.events.filter(e=>e.kind==='pilot-draw').at(-1);
   ms=draw.batch?4500:2000;kind=draw.id===b.turn?'draw-turn':'draw-target';
   if(kind==='draw-turn')target=null;extra.showcase={...draw,duration:ms};
  }
  if(['fanSp','fanSp2','bullDefense'].includes(fx)){
   kind='stance-showcase';ms=1500;extra.showcase={id:enemy,stance:b.players[enemy].stance,side:b.turn===enemy?'turn':'target'};
  }
  const rerollShowcase=fx==='fanRight'||fx==='right';
  if(rerollShowcase){kind='speed-reroll';b=frames[fx==='right'?'triple':'crit'];target=b.deckTarget;ms=1500;}
  const hit=['hurt','fanKO','bullKO'].includes(fx);
  const outcome={miss:'miss',crit:'crit',forced:'forced',triple:'triple',super:'super'}[roll];
  if(hit||outcome&&s.kind!=='reroll'&&!rerollShowcase){
   const prior=frames[i<index('counterDraw')?'first':i<index('bullDraw')?'second':'third'];
   if(!hit)b=frames[outcome];
   if(outcome==='triple'&&i<index('self')){
    // Hold the scripted self-damage for INMA's explanation.
    b={...b,events:b.events.filter(event=>event.reason!=='normal-self'),
     players:{...b.players,me:{...b.players.me,hp:prior.players.me.hp}}};
   }
   target=prior.deckTarget;kind='result';
   const selfDamageSequence=fx==='self';
   const tail=resultTail(b.events,b.players),impactMs=hit?(fx==='hurt'?1500:1800):0;
   const normalMs=normalPresentationMs(b.events,undefined,selfDamageSequence);
   const postMs=postPresentationMs(b.events,undefined,selfDamageSequence);
   extra={before:before(prior),impactMs,normalMs,postMs,effectSequence:2,pilotEffectMs:2000,pilotShowcase:true,selfDamageSequence,...tail};
   if(selfDamageSequence){
    // The dice are already shown. Play the shared notice and HP frames, then go straight to the dialogue.
    ms=normalMs-RAW_DICE_MS-RESULT_NORMAL_MS;
    extra.deadline=Date.now()+normalMs-RAW_DICE_MS;
   }else{
    ms=hit?impactMs+tail.koMs+postMs:600+normalMs;
    if(!hit)extra.deadline=Date.now()+tail.koMs+postMs+(fx&&rolls.includes(fx)?ms:100);
   }
  }
  if(fx==='spin')ms=600;
  const p=snapshot(b,target,kind,options,{deadline:Date.now()+(fx?ms:s.kind==='subs'?5000:86400000),...extra});
  if(s.kind!=='subs')p.window.unlimitedChoices=true;
  const run={size:3,label:'初心者ガイド',openingIntro:fx==='drop',threePlayerOnly:true,unlimitedChoices:s.kind!=='subs'};
  function paint(){
   view.render(p,run);
   if(!fx&&s.kind!=='subs')$('clock').textContent='';
   if(!fx&&!s.kind&&!hit&&!outcome){
    $('status').textContent='';
    game.querySelector('.br-choice-prompt strong').textContent=(last==='miss'?playerName+' ファンブル！':labels[last])??'';
   }
  }
  paint();
  reportScene(i);
  if(i<index('drop')){
   ring.replaceChildren();const pair=node('div','lesson-opening');
   const player=p.players.me;
   pair.append(artNode(player,'machine'),artNode(player,'pilot'));ring.append(pair);
   game.querySelector('.br-choice-prompt').style.visibility='hidden';
  }
  if(fx==='drop'){
   const entry=version;
   const arrivals=['bull','fan'].map(id=>ring.querySelector('.fighter[data-player="'+id+'"]'));
   for(const fighter of arrivals)fighter.style.visibility='hidden';
   ring.dataset.guideIntro='false';
   // Keep the cards hidden while loading, so the descent is visible on the first visit.
   const loading=arrivals.flatMap(fighter=>[...fighter.querySelectorAll('.art img')]);
   const ready=Promise.all(loading.map(img=>img.decode().catch(()=>{})));
   Promise.race([ready,new Promise(resolve=>setTimeout(resolve,800))]).then(()=>{
    if(entry!==version)return;
    arrivals.forEach((fighter,index)=>{
     fighter.style.visibility='';
     fighter.classList.add('opening-fighter');
     fighter.style.setProperty('--entry-drop','540ms');
     fighter.style.setProperty('--entry-delay',index*320+'ms');
     fighter.querySelector('.art').addEventListener('animationend',event=>{
      if(event.animationName==='br-entry-drop'&&entry===version)battleSe.play('entry-land');
     });
    });
    after(ms,()=>render(i+1));
   });
   return;
  }
  if(fx==='fade'){ms=2400;showPilotRemoval({ring,event:{removed:[{pilot:'bull'},{pilot:'fan'}]},artNode,backNode,duration:ms});}
  if(s.kind==='subs')after(5000,()=>commit('keep'));
  if(fx||s.kind==='subs'||s.kind==='dice')tick=setInterval(paint,80);
  if(fx)after(ms,()=>render(i+1));
  else if(!s.kind)talk(s.speaker,s.text,()=>i===steps.length-1?commit('next'):render(i+1));
 }
 await request('lesson-read',{},r=>{
  playerName=typeof r.playerName==='string'&&r.playerName.trim()?r.playerName:'名無しの騎士';
  if(released||r.phase==='none')return begin();
  else if(r.phase==='reward')reward();
  else{intro.hidden=false;start.hidden=resume.hidden=false;}
 });
}
