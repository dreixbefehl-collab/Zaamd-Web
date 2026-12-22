// Staged battle UI, actual card images, real engine snapshots, mobile touch.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {cards} from './cards-data.mjs';
import {createMatch,choose,advanceMatch,publicMatch} from './deck-play.mjs';
const root=resolve('/tmp/br-staged'),origin='http://br-speed.invalid';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
const failures=[];let checked=0;
try{
 for(const viewport of [{width:320,height:480},{width:320,height:568},{width:360,height:640},{width:384,height:740},{width:430,height:850},{width:568,height:320},{width:740,height:384}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true});
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
   const path=resolve(root,'.'+u.pathname);if(!path.startsWith(root+'/'))return r.abort();
   try{const bytes=await readFile(path);if(u.pathname==='/online.html')return r.fulfill({contentType:'text/html',body:bytes.toString().replace(/<script type="module" src="\.\/online\.mjs"><\/script>/,'')});
   return r.fulfill({contentType:{'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}[extname(path)]||'application/octet-stream',body:bytes});}catch{return r.abort()}
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/online.html');
  await page.evaluate(async()=>{
   const {createDeckBattleView}=await import('/deck-battle-view.mjs'),index=await fetch('/asset-index.json').then(r=>r.json()),names={'将':'general','帝':'emperor','官':'officer','士':'soldier','王':'king','騎':'knight','軍':'army','衛':'guard','博':'scholar'};
   document.querySelector('#setup').hidden=true;document.querySelector('#game').hidden=false;document.body.classList.add('in-battle');
   let at=0;
   const view=createDeckBattleView({playerId:'me',clock:()=>at,playerName:id=>id,artNode:(p,kind)=>{const n=document.createElement('img'),key=kind==='machine'?'machines/'+names[p.machine]+(p.machine==='騎'&&p.form>1?'-'+p.form:'')+'.png':'pilots/'+p.pilot+(['emperor-master','arkin-master','bull-master'].includes(p.pilot)?'.jpg':'.png');n.src='/cards/'+index.paths[key];return n;},onChoose:(...args)=>window.chosen=args});
   window.show=(snap,now)=>{at=now;window.chosen=null;view.reset();view.render(snap,{size:snap.ring.length,wins:0})};
  });
  for(let size=2;size<=6;size++){
   const g=createMatch(Array.from({length:size},(_,i)=>({id:i?'p'+i:'me',machine:i?'博':'将',pilot:'bull'})),cards,0,()=>.34,{speedReroll:true,instantChoices:true});
   const target=g.battle.ring[1];let rerolled=false;
   for(let step=0;step<55&&g.window;step++){
    const w=g.window,p=publicMatch(g,'me'),own=Object.keys(p.window.options??{}).length>0;
    if(own||w.kind==='result'||w.kind==='speed-reroll'){
     await page.evaluate(({p,at})=>window.show(p,at),{p,at:w.openedAt+1});
     const geometry=await page.evaluate(({own})=>{
      const game=document.querySelector('#game'),gr=game.getBoundingClientRect(),ring=document.querySelector('#ring'),rr=ring.getBoundingClientRect();
      const fits=(r,parent)=>r.width>0&&r.height>0&&r.x>=parent.x-1&&r.y>=parent.y-1&&r.right<=parent.right+1&&r.bottom<=parent.bottom+1;
      const screen=document.querySelector('.br-deck-choice-screen'),visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
      const problems=[];
      if(gr.bottom>innerHeight+1||gr.right>innerWidth+1||document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)problems.push('page overflow');
      if(!fits(rr,gr))problems.push('ring outside screen');
      for(const f of ring.querySelectorAll(':scope>.fighter')){
       const fr=f.getBoundingClientRect();if(!fits(fr,rr))problems.push('fighter outside ring '+f.dataset.player);
       if(!screen){for(const e of f.querySelectorAll('.br-hp-value,.br-df-value,.stats,.br-score'))if(!fits(e.getBoundingClientRect(),fr))problems.push('clipped '+e.textContent+' '+f.dataset.player);}
      }
      if(own){const options=screen?[...screen.querySelectorAll('button')]:[...game.querySelectorAll('#choices button,.br-speed-reroll-dice,.br-target-selectable')].filter(visible);
       if(!options.length)problems.push('missing controls');
       for(const e of options)if(!e.disabled){const r=e.getBoundingClientRect();if(!fits(r,screen?screen.getBoundingClientRect():gr))problems.push('control outside screen '+e.textContent);}
      }
      return {problems,ringHeight:rr.height};
     },{own});checked++;
     if(geometry.problems.length)failures.push({viewport,size,phase:w.kind,...geometry});
    }
    for(const [id,fields] of Object.entries(w.options))for(const [field,opts] of Object.entries(fields)){
     const value=field==='target'?target:field==='attack'?'machine':field==='stance'?'attack':field==='subs'?null:field==='dice'?id==='me'?3:2:field==='reroll'?'keep':opts[0];
     choose(g,id,w.id,field,value,w.openedAt);
    }
    const done=w.kind==='result'&&rerolled;
    if(w.kind==='speed-reroll')rerolled=true;
    advanceMatch(g,w.deadline,()=>.34);
    if(done)break;
   }
  }
  if(errors.length)failures.push({viewport,errors});
  await context.close();
 }
}finally{await browser.close();}
console.log(JSON.stringify({checked,failures},null,2));
assert.equal(failures.length,0,'viewport geometry failures');
