/* Presentation only: the caller commits board changes after this animation. */
window.ZaamdBattleEffects=(()=>{
 function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function center(el){const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}}
 async function play(board,a,b,kind,side){
  const source=board.children[a],target=board.children[b],img=source?.querySelector('img');
  if(!source||!target)return;
  const from=center(source),to=center(target),layer=document.createElement('div');
  layer.className='zaamd-effect-layer';layer.setAttribute('aria-hidden','true');document.body.append(layer);
  const duration=reduced()?100:kind==='shoot'?580:kind==='destroy'?400:520;
  const fx=(el,frames,ms)=>{const animation=el.animate(frames,{duration:ms,easing:'ease-in-out',fill:'forwards'});return animation.finished.catch(()=>{})};
  const ring=(p,color)=>{const el=document.createElement('div');Object.assign(el.style,{position:'absolute',left:p.x+'px',top:p.y+'px',width:p.w*.68+'px',height:p.h*.68+'px',border:'3px solid '+color,borderRadius:'50%',boxShadow:'0 0 16px '+color,transform:'translate(-50%,-50%)'});layer.append(el);return el};
  const color=side==='black'?'#ff784d':'#7cddff';
  try{
   const mark=ring(from,color);
   if(kind==='shoot'){
    await fx(mark,[{opacity:.3,scale:.75},{opacity:1,scale:1.1}],duration*.32);
    const beam=document.createElement('div'),dx=to.x-from.x,dy=to.y-from.y;
    Object.assign(beam.style,{position:'absolute',left:from.x+'px',top:from.y+'px',width:Math.hypot(dx,dy)+'px',height:'4px',transformOrigin:'0 50%',transform:'rotate('+Math.atan2(dy,dx)+'rad)',background:'linear-gradient(90deg,transparent,'+color+',white)',boxShadow:'0 0 12px '+color});layer.append(beam);
    const impact=ring(to,'#fff0ab');
    await Promise.all([fx(beam,[{opacity:0,scale:'0 1'},{opacity:1,scale:'1 1',offset:.25},{opacity:0}],duration*.68),fx(impact,[{opacity:0,scale:.35},{opacity:1,scale:1,offset:.4},{opacity:0,scale:1.5}],duration*.68)]);
   }else if(kind==='destroy'||!img){
    await fx(mark,[{opacity:0,scale:.7},{opacity:1,scale:1.2},{opacity:0,scale:1.6}],duration);
   }else{
    const ghost=img.cloneNode(true),r=img.getBoundingClientRect(),rotation=side==='black'?180:0;
    Object.assign(ghost.style,{position:'absolute',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',objectFit:'contain',filter:'drop-shadow(0 6px 4px #000a)',transform:'rotate('+rotation+'deg)'});
    layer.append(ghost);img.style.visibility='hidden';
    const dx=to.x-from.x,dy=to.y-from.y;
    await fx(ghost,[{transform:'translate(0,0) rotate('+rotation+'deg) scale(1)'},{transform:'translate('+dx*.12+'px,'+(dy*.12-8)+'px) rotate('+rotation+'deg) scale(1.16)',offset:.25},{transform:'translate('+dx+'px,'+dy+'px) rotate('+rotation+'deg) scale(1)'}],duration*.83);
    if(kind==='melee'||kind==='suppress'){const hit=ring(to,kind==='melee'?'#fff0ab':color);await fx(hit,[{opacity:1,scale:.55},{opacity:0,scale:1.5}],duration*.4)}
   }
   if(kind==='shoot'||kind==='melee'||kind==='destroy')await wait(reduced()?30:180);
  }finally{if(img)img.style.visibility='';layer.remove()}
 }
 return {play};
})();
