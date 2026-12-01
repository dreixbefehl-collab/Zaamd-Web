/* Synthetic, original sound effects; no assets or network requests. */
window.ZaamdBattleSound=(()=>{
 let context=null,master=null,noise=null,enabled=true;
 try{enabled=localStorage.getItem('zaamd-web.battle-se')!=='off'}catch(e){}
 function setEnabled(value){enabled=Boolean(value);try{localStorage.setItem('zaamd-web.battle-se',enabled?'on':'off')}catch(e){}if(master&&context)master.gain.setTargetAtTime(enabled ? 2.8 : 0,context.currentTime,.015)}
 async function unlock(){if(!enabled)return false;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;if(!context){context=new C();master=context.createGain();master.gain.value=2.8;const limiter=context.createDynamicsCompressor();limiter.threshold.value=-10;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.12;master.connect(limiter);limiter.connect(context.destination);noise=context.createBuffer(1,context.sampleRate,context.sampleRate);const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1}await context.resume();return context.state==='running'}catch(e){return false}}
 function tone(type,f0,f1,duration,level,delay=0){const t=context.currentTime+delay,o=context.createOscillator(),g=context.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(master);o.start(t);o.stop(t+duration+.01);o.onended=()=>{o.disconnect();g.disconnect()}}
 function grit(type,f0,f1,duration,level,delay=0){const t=context.currentTime+delay,n=context.createBufferSource(),f=context.createBiquadFilter(),g=context.createGain();n.buffer=noise;f.type=type;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+duration);f.Q.value=type==='bandpass'?2:.6;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);n.connect(f);f.connect(g);g.connect(master);n.start(t);n.stop(t+duration+.01);n.onended=()=>{n.disconnect();f.disconnect();g.disconnect()}}
 function play(name){if(!enabled||!context||context.state!=='running')return;try{switch(name){
 case 'select':tone('sine',920,650,.055,.065);break;
 case 'move':tone('triangle',105,260,.18,.09);grit('bandpass',380,1050,.22,.13);break;
 case 'shoot':tone('sawtooth',690,125,.17,.105);grit('bandpass',2800,500,.19,.20);tone('sine',230,95,.19,.16);tone('triangle',1150,380,.14,.13);break;
 case 'impact':grit('lowpass',2200,240,.32,.29);tone('sine',150,65,.31,.26);tone('triangle',620,190,.23,.18);break;
 case 'melee':grit('bandpass',2200,550,.22,.27);tone('triangle',1190,450,.14,.10);tone('sine',220,95,.24,.22);grit('lowpass',850,140,.23,.18);break;
 case 'merge':tone('triangle',240,420,.16,.09);tone('sine',620,410,.085,.12,.13);grit('bandpass',1700,850,.09,.12,.15);break;
 case 'suppress':grit('bandpass',1350,480,.19,.18);tone('triangle',190,80,.20,.15);break;
 case 'transform':tone('triangle',240,760,.52,.13);tone('sawtooth',110,380,.48,.065);grit('bandpass',480,1800,.52,.13);tone('sine',720,980,.23,.075,.22);break;
 case 'transform_land':grit('bandpass',3100,620,.16,.25);tone('triangle',1150,320,.15,.17);tone('sine',180,75,.25,.23);grit('lowpass',1400,200,.24,.18);break;
 case 'deploy':tone('triangle',180,480,.18,.11);grit('bandpass',850,1300,.16,.10);break;
 }}catch(e){}}
 return {unlock,play,setEnabled,isEnabled:()=>enabled};
})();

/* Presentation only: the caller commits board changes after this animation. */
window.ZaamdBattleEffects=(()=>{
 function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function center(el){const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}}
 async function play(board,a,b,kind,side,options={}){
  const source=board.children[a],target=board.children[b],img=source?.querySelector('img');
  if(!source||!target)return;
  const from=center(source),to=center(target),layer=document.createElement('div');
  layer.className='zaamd-effect-layer';layer.setAttribute('aria-hidden','true');document.body.append(layer);
  const duration=reduced()?100:kind==='transform'?800:kind==='shoot'?580:kind==='destroy'?400:520;
  const fx=(el,frames,ms)=>{const animation=el.animate(frames,{duration:ms,easing:'ease-in-out',fill:'forwards'});return animation.finished.catch(()=>{})};
  const ring=(p,color)=>{const el=document.createElement('div');Object.assign(el.style,{position:'absolute',left:p.x+'px',top:p.y+'px',width:p.w*.68+'px',height:p.h*.68+'px',border:'3px solid '+color,borderRadius:'50%',boxShadow:'0 0 16px '+color,transform:'translate(-50%,-50%)'});layer.append(el);return el};
  const color=side==='black'?'#ff784d':'#7cddff';
  try{
   const mark=ring(from,color);
   if(kind==='transform'&&img&&options.image){
    const ghost=img.cloneNode(true),rotation=side==='black'?180:0,r=img.getBoundingClientRect();
    ghost.src=options.image;ghost.className='zaamd-transform-piece';ghost.alt='';ghost.setAttribute('aria-hidden','true');
    Object.assign(ghost.style,{position:'absolute',left:(from.x-r.width/2)+'px',top:(from.y-r.height/2)+'px',width:r.width+'px',height:r.height+'px',objectFit:'contain',transformOrigin:'center',transform:'rotate('+rotation+'deg) scale(1.6)',filter:'drop-shadow(0 0 9px #7cddffaa)'});
    // Load the target image before displaying it; never leave play blocked by a failed asset.
    window.ZaamdBattleSound.play('transform');
    await Promise.race([ghost.decode().catch(()=>{}),wait(160)]);
    layer.append(ghost);img.style.visibility='hidden';
    await fx(ghost,[{transform:'rotate('+rotation+'deg) scale(1.6)',opacity:1},{transform:'rotate('+rotation+'deg) scale(1)',opacity:1}],duration*.72);
    window.ZaamdBattleSound.play('transform_land');
    const landing=ring(from,'#bdefff');
    await Promise.all([fx(landing,[{opacity:.9,scale:.7},{opacity:0,scale:1.65}],duration*.28),fx(ghost,[{filter:'drop-shadow(0 0 9px #7cddffaa)'},{filter:'drop-shadow(0 0 0 transparent)'}],duration*.28)]);
   }else if(kind==='shoot'){
    await fx(mark,[{opacity:.3,scale:.75},{opacity:1,scale:1.1}],duration*.32);
    window.ZaamdBattleSound.play('shoot');
    const beam=document.createElement('div'),dx=to.x-from.x,dy=to.y-from.y;
    Object.assign(beam.style,{position:'absolute',left:from.x+'px',top:from.y+'px',width:Math.hypot(dx,dy)+'px',height:'4px',transformOrigin:'0 50%',transform:'rotate('+Math.atan2(dy,dx)+'rad)',background:'linear-gradient(90deg,transparent,'+color+',white)',boxShadow:'0 0 12px '+color});layer.append(beam);
    const impact=ring(to,'#fff0ab');
    const flight=fx(beam,[{opacity:0,scale:'0 1'},{opacity:1,scale:'1 1',offset:.25},{opacity:0}],duration*.68);await wait(duration*.68*.25);window.ZaamdBattleSound.play('impact');await Promise.all([flight,fx(impact,[{opacity:0,scale:.35},{opacity:1,scale:1,offset:.4},{opacity:0,scale:1.5}],duration*.68*.75)]);
   }else if(kind==='destroy'||!img){
    window.ZaamdBattleSound.play(kind==='destroy'?'impact':'deploy');
    await fx(mark,[{opacity:0,scale:.7},{opacity:1,scale:1.2},{opacity:0,scale:1.6}],duration);
   }else{
    const ghost=img.cloneNode(true),r=img.getBoundingClientRect(),rotation=side==='black'?180:0;
    Object.assign(ghost.style,{position:'absolute',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',objectFit:'contain',filter:'drop-shadow(0 6px 4px #000a)',transform:'rotate('+rotation+'deg)'});
    layer.append(ghost);img.style.visibility='hidden';window.ZaamdBattleSound.play('move');
    const dx=to.x-from.x,dy=to.y-from.y;
    await fx(ghost,[{transform:'translate(0,0) rotate('+rotation+'deg) scale(1)'},{transform:'translate('+dx*.12+'px,'+(dy*.12-8)+'px) rotate('+rotation+'deg) scale(1.16)',offset:.25},{transform:'translate('+dx+'px,'+dy+'px) rotate('+rotation+'deg) scale(1)'}],duration*.83);
    if(kind==='merge')window.ZaamdBattleSound.play('merge');
    if(kind==='melee'||kind==='suppress'){window.ZaamdBattleSound.play(kind);const hit=ring(to,kind==='melee'?'#fff0ab':color);await fx(hit,[{opacity:1,scale:.55},{opacity:0,scale:1.5}],duration*.4)}
   }
   if(kind==='shoot'||kind==='melee'||kind==='destroy')await wait(reduced()?30:180);
  }finally{if(img)img.style.visibility='';layer.remove()}
 }
 return {play};
})();
