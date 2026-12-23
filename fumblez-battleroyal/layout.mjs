// Board seats and dice presentation share the same geometry.
// Coordinates are [row,column]: two seats left-to-right; 3–6 clockwise from the top.
const seats={2:[[1,1],[1,2]],3:[[1,2],[3,3],[3,1]],4:[[1,2],[2,3],[4,2],[2,1]],5:[[1,2],[2,3],[3,3],[3,1],[2,1]],6:[[1,2],[2,3],[3,3],[4,2],[3,1],[2,1]]};
export function seatPositions(size){const p=seats[size];if(!p)throw Error('invalid_size');return p.map(x=>[...x]);}
export function diceLayout(ring,turn,target){
 const positions=seatPositions(ring.length),a=ring.indexOf(turn),b=ring.indexOf(target);
 if(a<0||b<0||a===b)throw Error('invalid_duel');
 const [ar,ac]=positions[a],[br,bc]=positions[b],vertical=ac===bc;
 const turnFirst=vertical?ar<br:ac<bc;
 const groups=[{id:turn,color:'green'},{id:target,color:'red'}];
 return {direction:vertical?'vertical':'horizontal',groups:turnFirst?groups:groups.reverse()};
}

// Attack presentation is chosen by the actual attacker's machine/form and number of dice, never the turn owner or a die face.
const attackStyles={
 '騎:1':['lunge','beam-blue-thin','beam-blue-heavy'],
 '騎:2':['knight-cross','beam-blue-thin','lunge'],
 '騎:3':['lunge','knight-gatling','beam-blue-thin'],
 '官':['lunge','missile-arc','ram'],
 '博':['lunge','missile-flank','beam-green-heavy'],
 '将':['lunge','missile-spread','scatter'],
 '王':['lunge','ram','king-double'],
 '士':['lunge','missile-paired','bullet'],
 '帝':['slash','missile-heavy','beam-red-heavy'],
 '衛':['lunge','missile-vertical','beam-black-heavy'],
 '軍':['lunge','slash','bullet']
};
export function attackStyle(machine,form,count){
 const key=machine==='騎'?'騎:'+([1,2,3].includes(form)?form:1):machine;
 return (attackStyles[key]??attackStyles['軍'])[Math.min(3,Math.max(1,count||1))-1];
}
export function attackVisual(events,before){
 const hit=events.find(e=>e.kind==='attack-result'),roll=events.find(e=>e.kind==='normal-roll');
 if(!hit||!roll)return null;
 const fighter=before?.players?.[hit.id],faces=hit.id===roll.turn?roll.turnFaces:roll.targetFaces;
 if(!fighter||!faces?.length)return null;
 const style=attackStyle(fighter.machine,fighter.form,faces.length);
 return {style,source:hit.id,target:hit.defender,count:faces.length,heavy:style.endsWith('-heavy')};
}

export function attackContactMs(visual){if(!visual)return 0;const style=visual.style;return style==='knight-cross'?KNIGHT_CROSS_CONTACT:style==='knight-gatling'?KNIGHT_GATLING_CONTACT:style==='king-double'?KING_CONTACT_MS:style.startsWith('missile-')?MISSILE_FLIGHT+5*MISSILE_INTERVAL:visual.heavy?1000:style==='ram'?470:style==='lunge'?320:style==='slash'?380:style==='scatter'?360:style==='bullet'?230:350;}

// Remaining HP ratio determines the persistent health colour.
export function hpTone(hp,maxHp){const ratio=hp/Math.max(1,maxHp);return ratio<=.25?'critical':ratio<=.5?'low':ratio<1?'damaged':'full';}

export const MISSILE_COUNT=6,MISSILE_INTERVAL=75,MISSILE_FLIGHT=650,MISSILE_DURATION=1250;
export function missileFlight(style,x,y,tx,ty,i,width,height){
 const clamp=(v,max)=>Math.max(8,Math.min(max-8,v)),dx=tx-x,dy=ty-y,spread=(i-2.5)*3,side=i%2===0?-1:1;
 const P=(a,b)=>[clamp(a,width),clamp(b,height)];
 const start=[x,y],end=P(tx+spread,ty);
 if(style==='missile-paired'){const offset=(i<3?-1:1)*Math.min(22,width*.07),lane=(i%3-1)*3;return [P(x+offset+lane,y),P(tx+(i<3?-1:1)*5+lane,ty)];}
 if(style==='missile-spread'){const fan=[-14,-9,-3,3,9,14][i],rise=[-5,4,-2,5,-4,2][i];return [start,P(tx+fan,ty+rise)];}
 const top=Math.max(10,Math.min(y,ty)-Math.min(70,height*.19));
 if(style==='missile-vertical')return [start,P(x+spread,y-18),P(x+spread,top),P(tx+spread,top),end];
 if(style==='missile-flank')return [start,P(x+side*width*.2,y+dy*.12),P((x+tx)/2+side*width*.26,(y+ty)/2),P(tx+side*width*.13,ty+dy*.12),end];
 if(style==='missile-arc')return [start,P(x+dx*.25,y-30),P(x+dx*.62,top),P(tx+spread,ty-20),end];
 if(style==='missile-heavy')return [start,P(x+dx*.12,y+dy*.12),P(x+dx*.46,y+dy*.35-40),P(tx+spread,top),end];
 return [start,end];
}
// The existing six paths remain unchanged. First drift out, then ignite and
// cover the remaining distance quickly; offsets are based on path length.
export const MISSILE_IGNITION_MS=180;
export function missileMotion(points){
 const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
 const total=lengths.reduce((a,b)=>a+b,0)||1;
 const launch=Math.min(7,total*.14),ignite=MISSILE_IGNITION_MS/MISSILE_FLIGHT;
 let distance=0;
 const frames=[{point:points[0],offset:0}];
 for(let i=0;i<lengths.length;i++){
  const len=lengths[i];if(!len)continue;
  if(distance<launch&&distance+len>=launch){
   const t=(launch-distance)/len;
   frames.push({point:[points[i][0]+(points[i+1][0]-points[i][0])*t,points[i][1]+(points[i+1][1]-points[i][1])*t],offset:ignite});
  }
  distance+=len;
  if(Math.abs(distance-launch)<1e-6)continue;
  const offset=distance<launch?ignite*distance/launch:ignite+(1-ignite)*(distance-launch)/(total-launch);
  frames.push({point:points[i+1],offset:Math.min(1,offset)});
 }
 return frames.length>1?frames:[{point:points[0],offset:0},{point:points.at(-1),offset:1}];
}
// Stylized game-only projectiles; six visual impacts, one authoritative attack.
export function appendMissileFx(fx,style,{x,y,tx,ty,width,height,elapsed=0}){
 const doc=fx.ownerDocument,heavy=style==='missile-heavy';
 for(let i=0;i<MISSILE_COUNT;i++){
  const delay=i*MISSILE_INTERVAL,points=missileFlight(style,x,y,tx,ty,i,width,height),last=points.at(-1);
  const shell=doc.createElement('span');shell.className='br-missile';shell.dataset.missile=String(i+1);
  Object.assign(shell.style,{position:'absolute',left:'0',top:'0',width:heavy?'13px':'10px',height:heavy?'5px':'4px',pointerEvents:'none',opacity:'0',transformOrigin:'center'});
  const body=doc.createElement('span');Object.assign(body.style,{position:'absolute',inset:'0',background:'linear-gradient(180deg,#48515d 0%,#a5b6c7 23%,#eef4fa 38%,#788695 58%,#2b3543 100%)',clipPath:'polygon(0 5%,23% 5%,42% 31%,76% 31%,100% 50%,76% 69%,42% 69%,23% 95%,0 95%,13% 69%,0 69%,0 31%,13% 31%)'});shell.append(body);
  const exhaust=doc.createElement('span');Object.assign(exhaust.style,{position:'absolute',right:'94%',top:'31%',width:heavy?'12px':'9px',height:'44%',opacity:'0',transformOrigin:'right center',background:'linear-gradient(90deg,transparent,#eb652d 38%,#ffb44d 70%,#fffad6)',clipPath:'polygon(0 50%,100% 0,100% 100%)',filter:'drop-shadow(0 0 2px #ff913e)'});shell.append(exhaust);
  const motion=missileMotion(points),keyframes=motion.map(({point:[px,py],offset},j)=>{const prev=motion[Math.max(0,j-1)].point,next=motion[Math.min(motion.length-1,j+1)].point,angle=Math.atan2(next[1]-prev[1],next[0]-prev[0])*180/Math.PI;return {transform:'translate('+px+'px,'+py+'px) translate(-50%,-50%) rotate('+angle+'deg)',offset,opacity:1};});
  fx.append(shell);const anim=shell.animate(keyframes,{duration:MISSILE_FLIGHT,delay,fill:'none',easing:'linear'});anim.currentTime=Math.max(0,elapsed);
  exhaust.className='br-missile-exhaust';
  const ignition=exhaust.animate([{opacity:0,transform:'scaleX(.15)',offset:0},{opacity:0,transform:'scaleX(.15)',offset:MISSILE_IGNITION_MS/MISSILE_FLIGHT-.001},{opacity:1,transform:'scaleX(1.35)',offset:MISSILE_IGNITION_MS/MISSILE_FLIGHT},{opacity:.9,transform:'scaleX(.75)',offset:.40},{opacity:1,transform:'scaleX(1)',offset:1}],{duration:MISSILE_FLIGHT,delay,fill:'none'});ignition.currentTime=Math.max(0,elapsed);
  const burst=doc.createElement('span');burst.className='br-missile-burst';Object.assign(burst.style,{position:'absolute',left:last[0]+'px',top:last[1]+'px',width:heavy?'24px':'18px',height:heavy?'24px':'18px',borderRadius:'50%',background:'radial-gradient(circle,#fff 0%,#ffe5a0 24%,#ff893b 44%,transparent 72%)',pointerEvents:'none',opacity:'0'});fx.append(burst);
  const boom=burst.animate([{transform:'translate(-50%,-50%) scale(.35)',opacity:1},{transform:'translate(-50%,-50%) scale(1.3)',opacity:0}],{duration:200,delay:delay+MISSILE_FLIGHT,fill:'none'});boom.currentTime=Math.max(0,elapsed);
 }
}

export const KING_CONTACT_MS=480,KING_DURATION_MS=850;
export function appendKingFx(fx,machine,{x,y,tx,ty,elapsed=0}){
 const doc=fx.ownerDocument,angle=Math.atan2(ty-y,tx-x)*180/Math.PI;
 const glow=doc.createElement('span');glow.className='br-king-glow';
 const w=machine.getBoundingClientRect().width,h=machine.getBoundingClientRect().height;
 Object.assign(glow.style,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',borderRadius:'5px',background:'#fff8cb55',boxShadow:'0 0 14px 5px #fff1a8, inset 0 0 18px #fff',pointerEvents:'none',opacity:'0'});fx.append(glow);
 const g=glow.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:0},{transform:'translate(-50%,-50%) scale(1.06)',opacity:1,offset:.28},{transform:'translate(-50%,-50%) scale(1)',opacity:0}],{duration:310,fill:'none'});g.currentTime=elapsed;
 for(let i=0;i<2;i++){
  const delay=230+i*80,off=i?5:-5,px=tx+off,py=ty;
  const shot=doc.createElement('span');shot.className='br-king-shot';Object.assign(shot.style,{position:'absolute',left:'0',top:'0',width:'27px',height:'6px',borderRadius:'50%',background:'linear-gradient(90deg,#eab449,#fff)',boxShadow:'-9px 0 8px #ffce59,0 0 5px #fff',opacity:'0'});fx.append(shot);
  const k=shot.animate([{transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+angle+'deg)',opacity:1},{transform:'translate('+px+'px,'+py+'px) translate(-50%,-50%) rotate('+angle+'deg)',opacity:1}],{duration:170,delay,fill:'none'});k.currentTime=elapsed;
  const burst=doc.createElement('span');burst.className='br-king-impact';Object.assign(burst.style,{position:'absolute',left:px+'px',top:py+'px',width:'40px',height:'40px',borderRadius:'50%',background:'radial-gradient(circle,#fff 0%,#fff1b5 20%,#ffb64a 38%,transparent 68%)',boxShadow:'inset 0 0 4px #ffdc80',opacity:'0'});fx.append(burst);
  const b=burst.animate([{transform:'translate(-50%,-50%) scale(.4)',opacity:1},{transform:'translate(-50%,-50%) scale(1.25)',opacity:0}],{duration:270,delay:delay+170,fill:'none'});b.currentTime=elapsed;
 }
}

export const KNIGHT_GATLING_COUNT=12,KNIGHT_GATLING_INTERVAL=45,KNIGHT_GATLING_FLIGHT=150,KNIGHT_GATLING_CONTACT=645,KNIGHT_GATLING_DURATION=1050;
export const KNIGHT_CROSS_CONTACT=410,KNIGHT_CROSS_DURATION=900;
function knightAnim(el,frames,timing,elapsed){
 const a=el.animate(frames,timing);a.id='br-knight-fx';a.currentTime=Math.max(0,elapsed);return a;
}
export function appendKnightFx(fx,style,machine,target,{x,y,tx,ty,elapsed=0}){
 const doc=fx.ownerDocument,rect=target.getBoundingClientRect(),ratio=target.naturalWidth&&target.naturalHeight?target.naturalWidth/target.naturalHeight:rect.width/Math.max(1,rect.height);
 const w=Math.min(rect.width,rect.height*ratio),h=Math.min(rect.height,rect.width/ratio),size=Math.min(w,h);
 const make=(cls,styles,parent=fx)=>{const n=doc.createElement('span');n.className=cls;Object.assign(n.style,{position:'absolute',pointerEvents:'none',...styles});parent.append(n);return n;};
 const show=(el,delay,duration,frames,fill='none')=>knightAnim(el,frames,{delay,duration,fill,easing:'linear'},elapsed);
 const shake=(el,delay,amount,duration)=>show(el,delay,duration,[{transform:'translateX(0)'},{transform:'translateX('+amount+'px)'},{transform:'translateX('+(-amount)+'px)'},{transform:'translateX('+amount*.5+'px)'},{transform:'translateX(0)'}]);
 const marks=make('br-knight-marks',{left:(tx-w/2)+'px',top:(ty-h/2)+'px',width:w+'px',height:h+'px',overflow:'hidden',borderRadius:'3px'});
 if(style==='knight-gatling'){
  // One brief recoil per actual light shot. Only the firing machine card
  // moves; the card returns to its original position between shots.
  const length=Math.hypot(tx-x,ty-y)||1,dx=(tx-x)/length,dy=(ty-y)/length;
  const recoilDuration=KNIGHT_GATLING_COUNT*KNIGHT_GATLING_INTERVAL;
  const recoil=[{offset:0,transform:'translate(0px,0px) rotate(0deg)'}];
  for(let i=0;i<KNIGHT_GATLING_COUNT;i++){
   const start=i*KNIGHT_GATLING_INTERVAL,sign=i%2?1:-1;
   for(const [ms,back,side,rotation] of [[8,1.8,.35,.45],[20,.65,-.22,-.18],[44,0,0,0]]){
    const px=-dx*back-dy*side*sign,py=-dy*back+dx*side*sign;
    recoil.push({offset:(start+ms)/recoilDuration,transform:'translate('+px.toFixed(2)+'px,'+py.toFixed(2)+'px) rotate('+(rotation*sign)+'deg)'});
   }
  }
  recoil.push({offset:1,transform:'translate(0px,0px) rotate(0deg)'});
  show(machine,0,recoilDuration,recoil);
  const offsets=[[-.07,-.05],[.04,.02],[-.02,.08],[.09,-.04],[-.09,.04],[.01,-.03],[.06,.07],[-.04,-.09],[.08,.01],[-.06,.02],[.02,.10],[.04,-.08]];
  for(let i=0;i<KNIGHT_GATLING_COUNT;i++){
   const delay=i*KNIGHT_GATLING_INTERVAL,[ox,oy]=offsets[i],px=tx+ox*w,py=ty+oy*h,angle=Math.atan2(py-y,px-x)*180/Math.PI;
   const shot=make('br-knight-lightshot',{left:'0',top:'0',width:'28px',height:'3px',borderRadius:'1px',background:'linear-gradient(90deg,transparent,#65dfff 26%,#fff 72%)',boxShadow:'0 0 5px #65dfff',opacity:'0'});
   show(shot,delay,KNIGHT_GATLING_FLIGHT,[{transform:'translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+angle+'deg)',opacity:1},{transform:'translate('+px+'px,'+py+'px) translate(-50%,-50%) rotate('+angle+'deg)',opacity:1}]);
   const d=Math.max(2,Math.min(4,size*.065));
   const hole=make('br-knight-hole',{left:(50+ox*100)+'%',top:(50+oy*100)+'%',width:d+'px',height:d+'px',transform:'translate(-50%,-50%)',borderRadius:'50%',background:'radial-gradient(circle,#05060a 0 45%,#30333a 53%,#c3a27b 68%,transparent 78%)',boxShadow:'0 0 1px #000',opacity:'0'},marks);
   show(hole,delay+KNIGHT_GATLING_FLIGHT,90,[{opacity:0},{opacity:1}], 'forwards');
   const spark=make('br-knight-spark',{left:px+'px',top:py+'px',width:'14px',height:'14px',background:'radial-gradient(circle,#fff 0%,#a1f1ff 28%,transparent 68%)',opacity:'0'});
   show(spark,delay+KNIGHT_GATLING_FLIGHT,85,[{transform:'translate(-50%,-50%) scale(.5)',opacity:1},{transform:'translate(-50%,-50%) scale(1.4)',opacity:0}]);
  }
 }else{
  const length=Math.hypot(w*.82,h*.82),angle=Math.atan2(h,w)*180/Math.PI;
  for(let i=0;i<2;i++){
   const delay=i?300:70,contact=i?410:180,theta=i?angle:180-angle;
   const scar=make('br-knight-scar',{left:'50%',top:'50%',width:length+'px',height:Math.max(3,size*.075)+'px',transform:'translate(-50%,-50%) rotate('+theta+'deg)',clipPath:'polygon(0 51%,14% 21%,38% 35%,57% 10%,80% 30%,100% 48%,82% 64%,52% 91%,31% 65%,12% 80%)',background:'linear-gradient(180deg,#a9a0a0,#15151a 24%,#05070b 55%,#483a32 80%,transparent)',opacity:'0'},marks);
   show(scar,contact,70,[{opacity:0},{opacity:1}], 'forwards');
   const rad=theta*Math.PI/180,L=length*1.15;
   const streak=make('br-knight-cut',{left:(tx-Math.cos(rad)*L/2)+'px',top:(ty-Math.sin(rad)*L/2)+'px',width:L+'px',height:Math.max(5,size*.12)+'px',clipPath:'polygon(0 65%,30% 27%,78% 9%,100% 50%,78% 58%,25% 79%)',background:'linear-gradient(180deg,#8bb2e0,#fff 45%,#d4edff 60%,transparent)',filter:'drop-shadow(0 0 5px #dcecff)',opacity:'0',transformOrigin:'0 50%'});
   show(streak,contact-55,110,[{transform:'translateY(-50%) rotate('+theta+'deg) scaleX(.10)',opacity:.6},{transform:'translateY(-50%) rotate('+theta+'deg) scaleX(1)',opacity:1,offset:.5},{transform:'translateY(-50%) rotate('+theta+'deg) scaleX(1.04)',opacity:0}]);
   const flash=make('br-knight-slash-flash',{left:(tx-w/2)+'px',top:(ty-h/2)+'px',width:w+'px',height:h+'px',background:'white',opacity:'0'});show(flash,contact,70,[{opacity:i?.48:.30},{opacity:0}]);
   shake(target,contact,i?5:2,i?230:100);shake(marks,contact,i?5:2,i?230:100);
  }
 }
}
