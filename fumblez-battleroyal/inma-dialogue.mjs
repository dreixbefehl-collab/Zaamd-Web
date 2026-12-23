// Stage 7 only. Exact creator-authored dialogue, independent of combat rules.
export const INMA_LINES=Object.freeze({
 intro:Object.freeze(['ここまでこれたか。凄いな。だがここからは一筋縄では行かん。','俺も本気で戦う。君も本気で戦え。行くぞ！！']),
 win:Object.freeze(['負けた人間に言葉などない。行け……！！']),
 loss:Object.freeze(['君には、これからも走り続けてもらいたいもんだな。良い勝負だった。ありがとう。'])
});
export const INMA_CHAR_MS=38, INMA_READ_MS=2200, INMA_WARP_MS=850;
export function inmaDialogue(id,scene,page=0){
 const text=INMA_LINES[scene]?.[page];if(!text)return null;
 return {id,scene,page,text,duration:Array.from(text).length*INMA_CHAR_MS+INMA_READ_MS};
}
export function inmaEnding(winner,inmaId,playerId){return winner===inmaId?'loss':winner===playerId?'win':null;}
export function showInmaDialogue({ring,showcase,deadline,clock,artNode,playTap}){
 const d=ring.ownerDocument,wrap=d.createElement('div');wrap.className='br-inma-dialogue';wrap.setAttribute('role','status');
 const card=artNode({pilot:'inma'},'pilot');card.classList.add('br-inma-speaker-card');const panel=d.createElement('div');panel.className='br-inma-copy';
 const name=d.createElement('strong');name.textContent='INMA';const text=d.createElement('p');text.setAttribute('aria-label',showcase.text);panel.append(name,text);wrap.append(card,panel);ring.append(wrap);
 const chars=Array.from(showcase.text);let count=Math.min(chars.length,Math.max(0,Math.floor((showcase.duration-(deadline-clock()))/INMA_CHAR_MS)));text.textContent=chars.slice(0,count).join('');
 const frame=()=>{if(!wrap.isConnected)return;const next=Math.min(chars.length,Math.max(0,Math.floor((showcase.duration-(deadline-clock()))/INMA_CHAR_MS)));if(next>count){text.textContent=chars.slice(0,next).join('');playTap();count=next;}if(next<chars.length)requestAnimationFrame(frame);};
 if(count<chars.length)requestAnimationFrame(frame);
 return wrap;
}
export function showInmaWarp({ring,id,artNode,deadline,clock}){
 const fighter=[...ring.querySelectorAll('.fighter')].find(e=>e.dataset.player===id);
 const art=fighter?.querySelector('.art'),target=art?.querySelector('img:not(:first-child)')??art?.querySelector('.art img')??art;
 if(!target)return;
 const bounds=ring.getBoundingClientRect(),dest=target.getBoundingClientRect(),card=artNode({pilot:'inma'},'pilot');card.classList.add('br-inma-warp-card');ring.append(card);
 const w=Math.min(bounds.width*.56,200),h=w*1.42,x=bounds.width/2,y=bounds.height*.37,tx=dest.left-bounds.left+dest.width/2,ty=dest.top-bounds.top+dest.height/2,scale=Math.min(1,dest.width/w,dest.height/h);
 Object.assign(card.style,{width:w+'px',height:h+'px',left:x+'px',top:y+'px'});
 const flash=target.animate([{opacity:0},{opacity:0,offset:.75},{opacity:1,offset:.81},{opacity:.1,offset:.89},{opacity:1}],{duration:INMA_WARP_MS,fill:'both'});
 const from='translate(-50%,-50%)',to='translate(-50%,-50%) translate('+(tx-x)+'px,'+(ty-y)+'px) scale('+scale+')';
 const motion=card.animate([{transform:from,opacity:1},{transform:from,opacity:.08,offset:.15},{transform:from,opacity:1,offset:.30},{transform:from,opacity:0,offset:.43},{transform:to,opacity:0,offset:.44},{transform:to,opacity:1,offset:.60},{transform:to,opacity:.05,offset:.75},{transform:to,opacity:0,offset:1}],{duration:INMA_WARP_MS,fill:'both'});
 const elapsed=Math.max(0,INMA_WARP_MS-(deadline-clock()));flash.currentTime=elapsed;motion.currentTime=elapsed;
}
