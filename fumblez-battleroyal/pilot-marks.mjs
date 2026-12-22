// Client-only memory aids. Original card files are never modified.
export const PILOT_MARKS=Object.freeze({
 arkin:['convert'],ray:['damage'],jake:['heal'],arts:['attack'],bull:['attack'],
 fan:['convert'],gil:['defense'],oath:['heal'],emperor:['drain'],shield:['damage'],
 sword:['damage'],cannon:['damage'],'kul-master':['attack','drain'],
 'emperor-master':['drain'],'arkin-master':['convert'],'bull-master':['attack'],inma:['stack']
});
export const MARK_SETTING='zaamd-web.br.ability-marks.v1';
export function marksEnabled(storage){try{return storage?.getItem(MARK_SETTING)!=='off';}catch{return true;}}
export function saveMarks(storage,enabled){try{storage?.setItem(MARK_SETTING,enabled?'on':'off');}catch{}}
const colors={attack:'#ff6060',damage:'#ffab49',defense:'#69b4ff',heal:'#65e58e',convert:'#d3a0ff',stack:'#ff6060',drain:'#ff4545'};
const shapes={
 drain:'M12 1 C10 6 3 13 3 16 A9 9 0 0 0 21 16 C21 13 14 6 12 1 Z',
 attack:'M3 2 L8 4 L15 11 L13 13 L6 6 Z M21 2 L16 4 L9 11 L11 13 L18 6 Z M6 12 L12 18 L10 20 L4 14 Z M18 12 L12 18 L14 20 L20 14 Z M4 18 L7 21 L5 23 L2 20 Z M20 18 L17 21 L19 23 L22 20 Z',
 damage:'M12 1 C14 8 21 10 21 16 C21 21 17 23 12 23 C6 23 3 19 3 15 C3 10 7 7 9 5 C8 10 11 11 12 12 C14 8 13 5 12 1 Z M12 15 C8 19 10 21 12 21 C15 21 16 19 12 15 Z',
 defense:'M12 1 L21 5 L20 13 Q19 19 12 23 Q5 19 4 13 L3 5 Z',
 heal:'M12 22 L3 13 C-3 5 7 -1 12 6 C17 -1 27 5 21 13 Z',
 convert:'M3 8 L3 4 L17 4 L17 1 L23 7 L17 13 L17 10 L5 10 Z M21 16 L21 20 L7 20 L7 23 L1 17 L7 11 L7 14 L19 14 Z',
 stack:'M12 1 L23 7 L12 13 L1 7 Z M1 11 L12 17 L23 11 L23 14 L12 20 L1 14 Z M1 17 L12 23 L23 17 L23 20 L12 26 L1 20 Z'
};
// Normalize each silhouette to the same visual height and center it in its tile.
const glyphBounds={
 drain:[3,1,21,25],attack:[2,2,22,23],damage:[3,1,21,23],
 defense:[3,1,21,23],heal:[1,2,23,22],convert:[1,1,23,23],stack:[1,1,23,26]
};
export function glyphPlacement(kind){
 const [l,t,r,b]=glyphBounds[kind],scale=22/(b-t);
 return {scale,x:16-(l+r)*scale/2,y:16-(t+b)*scale/2};
}
// All 17 released card faces share the portrait rectangle (x≈.19–.80, y≈.28–.70).
// Use the portrait's lower right, not the card's description area.
export function markPlacement(w,h,count){
 const size=w*.29,gap=w*.012,right=w*.79,bottom=h*.69;
 return {size,gap,right,bottom,left:right-count*size-(count-1)*gap,top:bottom-size};
}
const cache=new Map();
function pilotId(url,origin){try{const u=new URL(url);if(u.origin!==origin)return null;const id=u.pathname.match(/\/cards\/pilots\/([a-z0-9-]+)\.(?:png|jpg|webp)$/)?.[1];return Object.hasOwn(PILOT_MARKS,id)?id:null;}catch{return null;}}
function composite(img,id){
 const w=img.naturalWidth,h=img.naturalHeight,marks=PILOT_MARKS[id];
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,w,h);
 const {size,gap,left,top}=markPlacement(w,h,marks.length);
 marks.forEach((kind,i)=>{
  ctx.save();ctx.translate(left+i*(size+gap),top);ctx.scale(size/32,size/32);
  ctx.fillStyle='rgba(12,15,22,0.87)';ctx.beginPath();ctx.roundRect(0,0,32,32,6);ctx.fill();
  ctx.strokeStyle=colors[kind];ctx.lineWidth=1.3;ctx.stroke();
  const glyph=glyphPlacement(kind);ctx.translate(glyph.x,glyph.y);ctx.scale(glyph.scale,glyph.scale);
  ctx.fillStyle=colors[kind];ctx.fill(new Path2D(shapes[kind]),'evenodd');ctx.restore();
 });
 return canvas.toDataURL('image/png');
}
// Composite only the displayed bitmap. Keeping the original URL allows OFF to
// restore the identical source, including dynamic card replacement and clones.
export function mountPilotMarks(){
 let storage=null;try{storage=window.localStorage;}catch{}
 let enabled=marksEnabled(storage);
 const root=document.documentElement;
 function sync(){root.dataset.brAbilityMarks=enabled?'on':'off';for(const b of document.querySelectorAll('[data-br-marks-choice]'))b.setAttribute('aria-pressed',String(b.dataset.brMarksChoice===(enabled?'on':'off')));}
 function refresh(img){
  if(!(img instanceof HTMLImageElement))return;
  const src=img.src,original=img.dataset.brAbilityOriginal;
  if(original&&src.startsWith('data:image/')){
   if(!enabled){delete img.dataset.brAbilityOriginal;delete img.dataset.brAbilityPilot;img.src=original;}
   return;
  }
  if(original){delete img.dataset.brAbilityOriginal;delete img.dataset.brAbilityPilot;}
  if(!enabled)return;
  const id=pilotId(src,location.origin);if(!id)return;
  let marked=cache.get(src);
  if(!marked){
   if(!img.complete||!img.naturalWidth||img.currentSrc!==src)return;
   try{marked=composite(img,id);cache.set(src,marked);}catch{return;}
  }
  img.dataset.brAbilityOriginal=src;img.dataset.brAbilityPilot=id;img.src=marked;
 }
 function refreshAll(){for(const img of document.images)refresh(img);}
 function set(value){enabled=value;saveMarks(storage,value);sync();refreshAll();}
 document.addEventListener('click',e=>{const b=e.target?.closest?.('[data-br-marks-choice]');if(b)set(b.dataset.brMarksChoice==='on');});
 document.addEventListener('load',e=>refresh(e.target),true);
 const observer=new MutationObserver(records=>{
  const images=new Set();
  for(const r of records){
   if(r.type==='attributes'){images.add(r.target);continue;}
   for(const n of r.addedNodes){if(n.nodeType!==1)continue;if(n.matches('img'))images.add(n);for(const img of n.querySelectorAll('img'))images.add(img);}
  }
  for(const img of images)if(img.isConnected)refresh(img);
  if(records.some(r=>r.type==='childList'&&[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('[data-br-marks-choice]')||n.querySelector('[data-br-marks-choice]')))))sync();
 });
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
 window.addEventListener('storage',e=>{if(e.key===MARK_SETTING||e.key===null){enabled=marksEnabled(storage);sync();refreshAll();}});
 sync();refreshAll();
}
if(typeof document!=='undefined')mountPilotMarks();
