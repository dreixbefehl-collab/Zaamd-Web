/* Synthetic, original sound effects; no assets or network requests. */
window.ZaamdBattleSound=(()=>{
 let context=null,master=null,noise=null,enabled=true,typeBuffer=null,typePromise=null,typeSource=null,typeGeneration=0;
 const pilotSample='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';
 function prepareType(){if(!context)return Promise.resolve(null);if(!typePromise){typePromise=context.decodeAudioData(Uint8Array.from(atob(pilotSample),c=>c.charCodeAt(0)).buffer).then(b=>typeBuffer=b).catch(()=>null)}return typePromise}
 function stopPilotType(){typeGeneration++;if(typeSource){try{typeSource.stop()}catch{}typeSource=null}}
 async function playPilotType(){if(!enabled||!context||context.state!=='running')return;stopPilotType();const generation=typeGeneration;const buffer=typeBuffer||await prepareType();if(!enabled||generation!==typeGeneration||context.state!=='running')return;if(buffer){const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=.85;source.connect(gain);gain.connect(master);typeSource=source;source.onended=()=>{if(typeSource===source)typeSource=null;source.disconnect();gain.disconnect()};source.start()}else{for(let i=0;i<8;i++){tone('triangle',1700,650,.035,.13,i*.05);grit('highpass',1700,850,.03,.10,i*.05)}}}
 try{enabled=localStorage.getItem('zaamd-web.battle-se')!=='off'}catch(e){}
 function setEnabled(value){enabled=Boolean(value);if(!enabled)stopPilotType();try{localStorage.setItem('zaamd-web.battle-se',enabled?'on':'off')}catch(e){}if(master&&context)master.gain.setTargetAtTime(enabled ? 2.8 : 0,context.currentTime,.015)}
 async function unlock(){if(!enabled)return false;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;if(!context){context=new C();master=context.createGain();master.gain.value=2.8;const limiter=context.createDynamicsCompressor();limiter.threshold.value=-10;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.12;master.connect(limiter);limiter.connect(context.destination);noise=context.createBuffer(1,context.sampleRate,context.sampleRate);const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1}const resume=context.resume();prepareType();await resume;return context.state==='running'}catch(e){return false}}
 function tone(type,f0,f1,duration,level,delay=0){const t=context.currentTime+delay,o=context.createOscillator(),g=context.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(master);o.start(t);o.stop(t+duration+.01);o.onended=()=>{o.disconnect();g.disconnect()}}
 function grit(type,f0,f1,duration,level,delay=0){const t=context.currentTime+delay,n=context.createBufferSource(),f=context.createBiquadFilter(),g=context.createGain();n.buffer=noise;f.type=type;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+duration);f.Q.value=type==='bandpass'?2:.6;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);n.connect(f);f.connect(g);g.connect(master);n.start(t);n.stop(t+duration+.01);n.onended=()=>{n.disconnect();f.disconnect();g.disconnect()}}
 function play(name){if(!enabled||!context||context.state!=='running')return;try{switch(name){
 case 'pilot_type':playPilotType().catch(()=>{});break;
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
 return {unlock,play,setEnabled,isEnabled:()=>enabled,stopPilotType};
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
   }else if(kind==='move'&&options.skill==='accelerate'&&img){
    // Emperor acceleration: red departure flash, disappearance and red arrival.
    const rotation=side==='black'?180:0,r=img.getBoundingClientRect(),ghost=img.cloneNode(true);
    ghost.className='zaamd-accelerate-piece';ghost.alt='';ghost.setAttribute('aria-hidden','true');
    Object.assign(ghost.style,{position:'absolute',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',objectFit:'contain',transform:'rotate('+rotation+'deg)'});
    layer.append(ghost);img.style.visibility='hidden';mark.style.borderColor='#ff553e';mark.style.boxShadow='0 0 20px #ff392b';
    const dx=to.x-from.x,dy=to.y-from.y;
    window.ZaamdBattleSound.play('move');
    await Promise.all([fx(mark,[{opacity:1,scale:.65},{opacity:0,scale:1.65}],duration*.36),fx(ghost,[{opacity:1,filter:'drop-shadow(0 0 2px #ff442b)'},{opacity:.85,filter:'brightness(1.7) drop-shadow(0 0 12px #ff392b)'},{opacity:0}],duration*.36)]);
    ghost.style.left=(r.left+dx)+'px';ghost.style.top=(r.top+dy)+'px';ghost.style.opacity='0';
    const landing=ring(to,'#ff553e');
    await Promise.all([fx(landing,[{opacity:0,scale:.5},{opacity:1,scale:1,offset:.3},{opacity:0,scale:1.65}],duration*.64),fx(ghost,[{opacity:0,filter:'brightness(2) drop-shadow(0 0 15px #ff392b)'},{opacity:1,filter:'brightness(1.4) drop-shadow(0 0 9px #ff392b)',offset:.35},{opacity:1,filter:'none'}],duration*.64)]);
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

/* Pilot lines and portrait IDs from Android build 596; type SE transcoded from se_type.wav. */
window.ZaamdPilotDialogue=(()=>{
 const pilots={
 king:['アーキン・バーン','king','おっとっと！','これでどうだい！？','僕をフリーにしたら……。','共に闘おう！','制圧完了！','ごめん！！'],
 servant:['レイ・コール','attendant','やばい！退散～！','そこだ！！','狙い撃ち～！','お茶を濁すわ！','逃げてみなさいよ！','いつまでそこにいるのよ。'],
 guard:['ジェイク・ペイド','guard','逃げろ～！','おー当たった！w','あーそこにいちゃいけない！','ちょっとここで休憩w','制圧しちゃった！','あ、やっちゃった！'],
 fighter:['アーツ・ロイアー','fighter','急かすなよ。','オラオラオラ！！','ここだろう？','俺達の力見せてやろうぜ。','逃がさねえぞ。','あばよ……！'],
 knight:['ブル・キル','knight','時間を稼ぐ。','逃げきれん。','……。','やれやれ。','そう慌てるな。','悪かったな。'],
 scholar:['オース・アイン','scholar','フ、先を急ぐか。','こんなものも避けられないのか。','雨あられ……。','私の後ろにいるといい。','困ったものだな。','気の毒だが……。'],
 general:['ファン・オエル','general','退避する。','退場してもらうわ。','失敗だったわね。','また会ったわね。','あら、こんにちは。','仕方ないわね。'],
 officer:['ギル・ターク','officer','こっちだ。','ぬるいな。','こんなものか？','合流完了。','さあ、どうした。','予定変更だ。'],
 emperor:['皇帝','emperor','……。','……！！','消え去れ。','……。','どうした。','終わりだ。'],
 cannon:['砲','cannon','コッチダ！！','ハハハハハ！！','ワタシノテガラダ！','コレデドウカナ！','ンン……！！イイゾ！！','ンー！キモチイイ！'],
 sword:['剣','sword','この距離だな……。','切り捨てる。','これでいいだろう。','行くぞ……！','逃げてみろ……。','とどめだ。'],
 shield:['盾','shield','ん～とりあえずこうね。','これでいいかしら。','ん……！！','さて、と……。','あらら、、、','可哀想だけど……！']
 };
 const forms={1:'頃合だ。',2:'白兵戦と行こうか……。',3:'弾幕を張る。'},keys={move:2,melee:3,shoot:4,merge:5,suppress:6,destroy:7};

 const wait=ms=>new Promise(r=>setTimeout(r,ms));let active=null,enabled=true;try{enabled=localStorage.getItem('zaamd-web.pilot-dialogue')!=='off'}catch{}
 function stopSound(){window.ZaamdBattleSound?.stopPilotType()}
 function cancel(){active?.cleanup();active=null;stopSound()}
 function setEnabled(value){enabled=Boolean(value);try{localStorage.setItem('zaamd-web.pilot-dialogue',enabled?'on':'off')}catch{}}
 function bind(ids){const buttons=ids.map(id=>document.getElementById(id)).filter(Boolean);const sync=()=>{for(const el of buttons){el.textContent='セリフ '+(enabled?'ON':'OFF');el.setAttribute('aria-pressed',String(enabled))}};for(const el of buttons)el.onclick=()=>{if(document.body.classList.contains('battle-fx-busy')||document.body.classList.contains('mission-animating'))return;setEnabled(!enabled);sync()};sync()}
 function lineFor(piece,kind,options={}){const p=pilots[piece?.k];if(!p||options.silent)return null;const line=kind==='transform'?forms[options.form]:options.skill==='burst'?'そこは危ないよ！':options.skill==='accelerate'?'どこを見ている？':p[keys[kind]];return line?{name:p[0],asset:p[1],line}:null}
 function create(board,info,dual,options={}){
  const panels=[],texts=[];
  for(const side of dual?['black','white']:['white']){
   const panel=document.createElement('div');panel.className='zaamd-pilot-dialogue';panel.dataset.side=side;
   Object.assign(panel.style,{position:'fixed',zIndex:'9890',pointerEvents:'none',boxSizing:'border-box',display:'flex',alignItems:'center',gap:'7px',padding:'3px 7px',background:'linear-gradient(110deg,#10141bf7,#263445f5)',border:'1px solid #b6a16c',borderRadius:'4px',color:'#fff',overflow:'hidden',transform:side==='black'?'rotate(180deg)':'none'});
   const img=document.createElement('img');img.src=(options.assetRoot||'')+'assets/pilots/'+info.asset+'.webp';img.alt='';Object.assign(img.style,{height:'100%',maxWidth:'26%',objectFit:'contain',flexShrink:'0'});
   const copy=document.createElement('div');Object.assign(copy.style,{minWidth:'0',flex:'1',lineHeight:'1.2',overflowWrap:'anywhere'});
   const name=document.createElement('div');name.textContent=info.name;Object.assign(name.style,{fontSize:'11px',color:'#dfc889',marginBottom:'2px'});
   const line=document.createElement('div');line.className='zaamd-pilot-line';Object.assign(line.style,{fontSize:'clamp(12px,3.8vw,16px)',fontWeight:'600'});copy.append(name,line);panel.append(img,copy);document.body.append(panel);panels.push(panel);texts.push(line);
  }
  function position(){const b=board.getBoundingClientRect();if(!board.isConnected)return;if(options.remote){const panel=panels[0],h=66,below=innerHeight-b.bottom-2,above=b.top-2;const bottom=below>=h,top=bottom?b.bottom+2:above>=h?b.top-h-2:Math.max(0,Math.min(innerHeight-h,b.bottom+2));Object.assign(panel.style,{left:b.left+'px',width:b.width+'px',top:top+'px',height:h+'px',visibility:bottom||above>=h?'visible':'hidden'});return}const page=document.getElementById('lcPage');if(!page||page.hidden)return;
   for(const panel of panels){const black=panel.dataset.side==='black',status=document.getElementById(black?'lcBlack':'lcWhite').getBoundingClientRect(),actions=document.getElementById(black?'lcBlackActions':'lcActions').getBoundingClientRect();
    const start=black?Math.max(0,status.top):b.bottom+2,end=black?b.top-2:Math.min(innerHeight,Math.max(status.bottom,actions.bottom));const h=Math.min(82,Math.max(0,end-start));
    Object.assign(panel.style,{left:status.left+'px',width:status.width+'px',top:(black?end-h:start)+'px',height:h+'px',visibility:h<22?'hidden':'visible'});panel.querySelector('img').style.maxHeight=h<38?'28px':'100%';panel.querySelector('.zaamd-pilot-line').style.fontSize=h<38?'11px':'clamp(12px,3.8vw,16px)';
   }
  }
  position();window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
  return {texts,cleanup(){window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);panels.forEach(p=>p.remove())}};
 }
 async function run(board,piece,kind,options,dual,isCurrent,action){
  const info=enabled?lineFor(piece,kind,options):null;if(!info){if(isCurrent())await action();return}
  cancel();let view;try{view=create(board,info,dual,options)}catch{if(isCurrent())await action();return}active=view;
  const started=performance.now(),chars=Array.from(info.line);
  try{
   if(window.ZaamdBattleSound?.isEnabled())window.ZaamdBattleSound.play('pilot_type');
   for(let i=1;i<=chars.length;i++){if(active!==view||!isCurrent())return;for(const el of view.texts)el.textContent=chars.slice(0,i).join('');await wait(Math.max(0,started+430*i/chars.length-performance.now()))}
   await wait(Math.max(0,started+1030-performance.now()));if(active!==view||!isCurrent())return;
   await action();await wait(Math.max(0,started+2050-performance.now()));
  }finally{if(active===view){view.cleanup();active=null}}
 }
 return {run,cancel,lineFor,setEnabled,isEnabled:()=>enabled,bind,stopSound,supportsRemote:true};
})();
