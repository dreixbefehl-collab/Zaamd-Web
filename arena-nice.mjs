// Server-owned per-match reaction ledger; no rewards or gameplay mutation.
export const NICE_KEY='arena-nice-v1',NICE_LIMIT=2,NICE_MATCH_MAX=600,NICE_COOLDOWN_MS=5000;
export function niceRemaining(state,id,actor){return NICE_LIMIT-(state?.id===id?state.counts?.[actor]??0:0)}
export function niceCooldown(state,id,now){return state?.id===id?Math.max(0,(state.events.at(-1)?.at??-NICE_COOLDOWN_MS)+NICE_COOLDOWN_MS-now):0}
export function recordNice(state,id,actor,publicViewer,now){
 const old=state?.id===id?state:{id,counts:{},total:0,events:[]};
 if(niceRemaining(old,id,actor)<=0||old.total>=NICE_MATCH_MAX||niceCooldown(old,id,now)>0)return null;
 const event={type:'nice',id,seq:old.total+1,name:publicViewer.name,sender:publicViewer.ref,at:now};
 const next={id,counts:{...old.counts,[actor]:(old.counts[actor]??0)+1},total:old.total+1,events:[...old.events,event].slice(-12)};
 return {state:next,event,remaining:niceRemaining(next,id,actor)};
}
export function recentNice(state,id,now){return state?.id===id?state.events.filter(e=>now-e.at<=10000&&e.at<=now):[]}

export const niceOverlayScript=String.raw`function showArenaNice(e){if(!e||typeof e.name!=='string'||!Number.isSafeInteger(e.seq))return;document.getElementById('arenaNiceOverlay')?.remove();const n=document.createElement('div');n.id='arenaNiceOverlay';n.setAttribute('role','status');n.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:2147483647;pointer-events:none;text-align:center;color:#ffe5a0;text-shadow:0 2px 5px #15100b,0 0 20px #e9b94c;font:900 clamp(44px,14vw,78px)/1 system-ui;white-space:nowrap';const t=document.createElement('div');t.textContent='NICE';const by=document.createElement('div');by.textContent='By '+e.name;by.style.cssText='font:700 19px system-ui;color:#fff3c9;margin-top:10px';n.append(t,by);for(let i=0;i<8;i++){const s=document.createElement('span');s.textContent='✧';s.style.cssText='position:absolute;font-size:20px;left:'+(i%4)*30+'%;top:'+(i<4?'-20px':'100%')+';pointer-events:none';n.append(s);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)s.animate([{opacity:.25,transform:'scale(.7)'},{opacity:1,transform:'scale(1.3)'}],{duration:650,iterations:3,direction:'alternate'})}document.body.append(n);setTimeout(()=>n.remove(),2200)}`;
