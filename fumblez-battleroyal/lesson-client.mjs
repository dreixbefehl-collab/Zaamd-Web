import {steps} from './inma-lesson.mjs';
import {lessonBattle} from './lesson-battle.mjs';
import {renderPilotStack,deckPileNode} from './deck-view-parts.mjs';
import {showDraw,showPilotRemoval} from './deck-visuals.mjs';
import {battleSe} from './se.mjs';

const names={me:'アーツ',fan:'ファン',bull:'ブル'};
const portraits={'アーツ':'arts','ファン':'fan','ブル':'bull',INMA:'inma'};
const labels={battle:'BattleStart！',targetMe:'将 → 士',fanSp:'将　SPモード',fanSp2:'将　SPモード',bullDefense:'騎　DFモード',
 fanRight:'将の振り直し権',right:'振り直し',self:'自滅！　100ダメージ',super:'Super Critical!',miss:'アーツ ファンブル！',crit:'Critical!',forced:'振り直し',triple:'ファンブル！'};
const prompt={mode:'モード選択',subs:'サブパイロット選択',dice:'ダイス個数を選択',target:'攻撃対象を選択',attack:'攻撃対象を選択',reroll:'振り直し'};
const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n;};
function button(text,fn){const n=node('button','',text);n.type='button';n.onclick=fn;return n;}
const backNode=()=>{const img=node('img','');img.src='./card-back.webp';img.alt='裏向き';return img;};
const index=key=>steps.findIndex(s=>s.fx===key);
const boardChanges={fanDraw:'fanDraw',artsDraw:'artsDraw',fanSp:'fanSp',miss:'first',hurt:'hurt',jakeDraw:'jakeDraw',fanDraw2:'fanDraw2',fanSp2:'fanSp2',crit:'second',heal:'crit',fanKO:'forced',bullDraw:'bullDraw',artsDraw2:'artsDraw2',bullDefense:'bullDefense',triple:'third',self:'triple',bullKO:'super'};
const rolls=['miss','crit','forced','triple','super'];
export async function mountPublicGuide({$,cards,artNode,music}){
 const frames=lessonBattle(cards),game=$('game'),intro=$('practiceIntro'),pause=$('pause');
 const ring=node('section','lesson-ring'),panel=node('section','lesson-panel'),dice=node('div','lesson-dice'),bar=node('div','lesson-bar');
 const top=game.querySelector('.topline');game.replaceChildren(top,bar,ring,dice,panel);
 game.classList.add('lesson');panel.setAttribute('aria-live','polite');
 const start=$('practiceStart'),resume=button('続きから始める',()=>enter(save.cursor));
 resume.id='practiceResume';intro.replaceChildren(start,resume,$('practiceError'),intro.querySelector('a'));
 start.disabled=false;start.textContent='最初から始める';
 let save,i=0,timer,tick,busy=false,chosen=[],version=0;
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
 const home=()=>location.assign('./online.html');
 function reward(){
  stop();game.hidden=true;music.setScene('menu');const dialog=$('practiceFarewell');
  const close=()=>request('lesson-ack',{id:save.id},home);
  if(!save.chips){close();return;}
  dialog.classList.add('reward');$('practiceFarewellText').textContent=save.chips+' CHIP GET！！'+(save.guest?'（登録後に受取）':'');
  const next=$('practiceFarewellNext');next.textContent='↵';next.disabled=true;next.onclick=close;
  dialog.oncancel=e=>e.preventDefault();dialog.showModal();after(2000,()=>next.disabled=false);
 }
 function enter(cursor){intro.hidden=true;game.hidden=false;music.setScene('battle');render(cursor);}
 const begin=()=>request('lesson-start',{},()=>enter(0));
 start.onclick=begin;
 pause.onclick=()=>{if(busy)return;stop();request('lesson-step',{id:save.id,index:i,pause:true},home);};
 function commit(answer){
  if(busy)return;stop();
  request('lesson-step',{id:save.id,index:i,answer},r=>r.phase==='reward'?reward():render(r.cursor));
 }
 function talk(speaker,text,fn){
  const box=node('div','lesson-talk'),content=node('div','lesson-copy');
  const p=portraits[speaker];
  if(p){const img=artNode({pilot:p},'pilot');img.className='lesson-portrait';box.append(img);}
  content.append(node('strong','',speaker),node('p','',text));
  const next=button('▶',fn);next.id='practiceContinue';next.ariaLabel='次へ';
  box.append(content,next);panel.replaceChildren(box);
 }
 function choices(s,b){
  const row=node('div','lesson-options');panel.replaceChildren(row);
  function wrong(){ring.inert=true;battleSe.play('fumble');talk('INMA',s.hint,()=>{ring.inert=false;panel.replaceChildren(row);});}
  function option(key,label){
   const n=button(label,()=>key===s.answer?commit(key):wrong());
   n.dataset.choice=key;row.append(n);return n;
  }
  if(s.kind==='subs'){
   row.classList.add('lesson-hand');
   for(const c of b.players.me.deck.subs.slice().sort((a,b)=>a.deckIndex-b.deckIndex)){
    const n=button('',()=>{
     if(s.answer==='keep'){commit('keep');return;}
     if(c.pilot!==s.answer){wrong();return;}
     n.classList.toggle('picked');
     chosen=chosen.includes(c.key)?chosen.filter(k=>k!==c.key):[...chosen,c.key];
     if(chosen.length===2)commit(s.answer);
    });
    n.dataset.pilot=c.pilot;n.append(artNode(c,'pilot'),node('small','',c.pilot==='arts'?'アーツ':'ジェイク'));row.append(n);
   }
   if(s.answer==='keep'){
    option('keep','そのまま');let left=5;$('clock').textContent='5秒';
    tick=setInterval(()=>{$('clock').textContent=--left+'秒';},1000);after(5000,()=>commit('keep'));
   }
  }
  if(s.kind==='dice')for(let j=1;j<=3;j++)option(String(j),j+'個').prepend(node('span','lesson-count','⚄'.repeat(j)));
  if(s.kind==='mode')for(const [key,title] of [['attack','AT'],['defense','DF'],['sp','SP']])option(key,title+'モード');
  if(s.kind==='target'){option('fan','将');option('bull','騎');for(const f of ring.querySelectorAll('[data-player]'))if(f.dataset.player!=='me'){f.classList.add('aim');f.onclick=()=>f.dataset.player==='fan'?commit('fan'):wrong();}}
  if(s.kind==='attack'){option('machine','機体');option('pilot','サブパイロット');}
  if(s.kind==='reroll'){option('me','自分');option('bull','相手');option('keep','そのまま');}
 }
 function board(b,fx){
  ring.inert=false;ring.replaceChildren();ring.classList.toggle('opening',i<index('drop'));
  for(const id of ['fan','bull','me']){
   if(i<index('drop')&&id!=='me')continue;
   const p=b.players[id],f=node('div','lesson-seat');f.dataset.player=id;
   const art=node('div','lesson-art'),machine=artNode(p,'machine');
   art.append(machine,renderPilotStack(p,{artNode,backNode}));
   f.append(art);
   if(i>=index('battle')){
    const mode=p.stanceDeclared?({defense:'DF',attack:'AT',sp:'SP'})[p.stance]:'';
    f.prepend(node('strong','',names[id]+'　'+mode));
    f.append(node('div','lesson-stats','HP '+p.hp+'　DF '+p.df+'　SP '+p.sp));
   }
   if(p.hp===0)f.classList.add('out');
   if(fx==='drop'&&id!=='me')f.classList.add('landing');
   ring.append(f);
  }
  if(i>=index('battle')&&i<index('fade'))ring.append(deckPileNode(backNode));
 }
 function drawDice(roll){
  dice.replaceChildren();
  if(roll==='spin'){
   const n=node('span','spinning','⚁ ⚄ ⚂');dice.append(n);
   tick=setInterval(()=>n.textContent=Array.from({length:3},()=>String.fromCharCode(9856+Math.floor(Math.random()*6))).join(' '),110);return;
  }
  if(!roll)return;
  const e=frames[roll].events.find(e=>e.kind==='normal-roll');
  for(const id of ['me',e.turn==='me'?e.target:e.turn]){
   const group=node('div','lesson-result');group.append(node('small','',names[id]));
   for(const face of id===e.turn?e.turnFaces:e.targetFaces)group.append(node('b','face f'+face,String.fromCharCode(9855+face)));
   dice.append(group);
  }
 }
 function impact(from,to,label,heal=false){
  const dest=ring.querySelector('[data-player="'+to+'"]'),a=dest.getBoundingClientRect();
  if(from){
   const source=ring.querySelector('[data-player="'+from+'"]'),b=source.getBoundingClientRect(),r=ring.getBoundingClientRect();
   const x=b.x+b.width/2,y=b.y+b.height/2,dx=a.x+a.width/2-x,dy=a.y+a.height/2-y;
   const beam=node('i','lesson-beam');
   Object.assign(beam.style,{left:x-r.x+'px',top:y-r.y+'px',width:Math.hypot(dx,dy)+'px',rotate:Math.atan2(dy,dx)+'rad'});ring.append(beam);
  }
  dest.classList.remove('out');dest.classList.add(heal?'healing':'hit');
  dest.append(node('b','lesson-hit',label));battleSe.play(heal?'heal':'damage');
 }
 function effect(fx,b){
  let ms=1350;
  if(fx==='drop')battleSe.play('entry-land');
  if(fx==='battle')battleSe.play('battle-start');
  if(fx.includes('Draw')){
   const event=b.events.filter(e=>e.kind==='pilot-draw').at(-1);
   ms=1900;showDraw({ring,event,artNode,backNode,duration:ms});battleSe.play('flip');
  }else if(fx==='fade'){
   ms=2200;showPilotRemoval({ring,event:{removed:[{pilot:'bull'},{pilot:'fan'}]},artNode,backNode,duration:ms});
  }else if(fx==='heal'||fx==='heal2'){
   const delta=fx==='heal'?frames.crit.players.me.hp-frames.first.players.me.hp:frames.forced.players.me.hp-frames.crit.players.me.hp;
   impact(null,'me',delta+'回復',true);ms=1550;
  }else if(fx==='self')impact(null,'me','自滅！ −100');
  else if(['hurt','fanKO','bullKO'].includes(fx)){
   const hit=b.events.find(e=>e.kind==='attack-result');ms=2000;
   bar.textContent='攻撃値 '+hit.attack+' − DF '+hit.defense+' ＝ '+hit.damage;
   impact(hit.id,hit.defender,'−'+hit.damage);
  }else if(rolls.includes(fx)){
   battleSe.play(['triple','miss'].includes(fx)?'fumble':'critical');ms=1600;
  }else if(fx==='spin'){battleSe.play('roll');ms=550;}
  else if(fx==='battle')ring.append(node('strong','lesson-title',labels.battle));
  after(ms,()=>render(i+1));
 }
 function render(cursor){
  stop();i=cursor;chosen=[];const s=steps[i];panel.replaceChildren();
  game.dataset.step=i;$('clock').textContent='';$('run').textContent='初心者ガイド';
  let key='opening',roll=null,last='';
  for(const prev of steps.slice(0,i+1)){
   const fx=prev.fx;
   if(fx){last=fx;if(boardChanges[fx])key=boardChanges[fx];}
   if(rolls.includes(fx)||fx==='spin')roll=fx;
   if(['hurt','fanKO','bullKO','fade'].includes(fx))roll=null;
   if(prev.kind==='subs'&&prev!==s)key=({keep:'first',jake:'second',arts:'third'})[prev.answer];
  }
  let b=frames[key];
  if(last==='heal2')b={...b,players:{...b.players,me:frames.forced.players.me}};
  if(last==='bullDefense'&&i>steps.findIndex(x=>x.answer==='sp')&&key==='bullDefense'){
   b={...b,players:{...b.players,me:{...b.players.me,stanceDeclared:true,stance:'sp'}}};
  }
  board(b,s.fx);drawDice(roll);
  dice.classList.toggle('rolling',rolls.includes(s.fx));
  if(['heal','heal2','super'].includes(s.fx)){
   const selector=s.fx==='super'?'[data-slot]':'[data-slot]:not([data-slot=main])';
   for(const c of ring.querySelectorAll('[data-player=me] '+selector))c.classList.add('lesson-glow');
  }
  bar.hidden=i<index('battle')||i>=index('fade');
  bar.textContent=prompt[s.kind]||labels[last]||({fan:'将のターン',me:'アーツのターン',bull:'騎のターン'})[b.turn];
  if(s.fx)effect(s.fx,b);
  else if(s.kind)choices(s,b);
  else talk(s.speaker,s.text,()=>i===steps.length-1?commit('next'):render(i+1));
 }
 await request('lesson-read',{},r=>{
  if(r.phase==='none')return begin();
  else if(r.phase==='reward')reward();
  else{intro.hidden=false;start.hidden=resume.hidden=false;}
 });
}
