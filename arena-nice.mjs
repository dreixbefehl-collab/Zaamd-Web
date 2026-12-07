// Server-owned per-match reaction ledger; no rewards or gameplay mutation.
export const NICE_KEY='arena-nice-v1',NICE_LIMIT=2,NICE_MATCH_MAX=600;
export function niceRemaining(state,id,actor){return NICE_LIMIT-(state?.id===id?state.counts?.[actor]??0:0)}
export function recordNice(state,id,actor,publicViewer,now){
 const old=state?.id===id?state:{id,counts:{},total:0,events:[]};
 if(niceRemaining(old,id,actor)<=0||old.total>=NICE_MATCH_MAX)return null;
 const event={type:'nice',id,seq:old.total+1,name:publicViewer.name,sender:publicViewer.ref,at:now};
 const next={id,counts:{...old.counts,[actor]:(old.counts[actor]??0)+1},total:old.total+1,events:[...old.events,event].slice(-12)};
 return {state:next,event,remaining:niceRemaining(next,id,actor)};
}
export function recentNice(state,id,now){return state?.id===id?state.events.filter(e=>now-e.at<=10000&&e.at<=now):[]}
