// Fumblez 4v4 rules, isolated from Zaamd state and network.
export const MACHINES = Object.freeze({
  knight:{hp:500,df:150,sp:3,attack:[250,300,350]},
  general:{hp:350,df:50,sp:8,attack:[250,300,350]},
  scholar:{hp:600,df:150,sp:1,attack:[250,300,350]},
  officer:{hp:400,df:100,sp:6,attack:[250,300,350]},
  emperor:{hp:400,df:50,sp:7,attack:[250,300,350]},
  guard:{hp:600,df:100,sp:2,attack:[250,300,350]},
  king:{hp:500,df:100,sp:4,attack:[250,300,350]},
  soldier:{hp:450,df:100,sp:5,attack:[250,300,350]}
});
export const PILOTS = Object.freeze(['bull','fan','oath','gil','emperor','shield','sword','cannon','arkin','ray','arts','jake']);
export const KNIGHT_ATTACK = [[250,300,350],[350,300,250],[250,350,300]];
export function seededRandom(seed) {
  let n=seed>>>0;
  return ()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
const pick=(xs,rng)=>xs[Math.floor(rng()*xs.length)];
export function shuffle(xs,rng) {
  const a=xs.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
const compositions=[];
for(let a=0;a<=10;a++)for(let b=0;b<=10-a;b++)compositions.push([a,b,10-a-b]);
export function allocation(value,rng) {
  if(value==null)return pick(compositions,rng).slice();
  if(!Array.isArray(value)||value.length!==3||value.some(x=>!Number.isInteger(x)||x<0||x>10)||value.reduce((a,b)=>a+b,0)!==10)throw Error('invalid allocation');
  return value.slice();
}
export function cycle(counts,rng) {
  const bag=allocation(counts,rng).flatMap((n,i)=>Array(n).fill(i+1));
  let pending=[];
  return ()=>{if(!pending.length)pending=shuffle(bag,rng);return pending.pop();};
}
// A broken alternate form is permanently excluded; start a fresh ten-draw bag.
export function remainingFormAllocation(lost){
 return lost.length===0?null:[1,2,3].map(f=>lost.includes(f)?0:lost.length===1?5:10);
}
export function forcedAttackWinner(pair,broken){
 const a=broken.has(pair[0].id),b=broken.has(pair[1].id);
 return a&&b?null:a?1:b?0:undefined;
}
export const cardLimit=(key,id)=>key==='machine'&&['soldier','guard'].includes(id)?3:1;
export function validCardCounts(values,key){
  const counts=new Map();
  for(const id of values){const n=(counts.get(id)??0)+1;if(n>cardLimit(key,id))return false;counts.set(id,n);}
  return true;
}
function completeField(slots,key,choices,rng) {
  const fixed=slots.map(s=>s[key]).filter(v=>v!=null);
  if(fixed.some(v=>!choices.includes(v))||!validCardCounts(fixed,key))throw Error('invalid or duplicate '+key);
  const available=shuffle(choices.flatMap(x=>Array(cardLimit(key,x)-fixed.filter(v=>v===x).length).fill(x)),rng);
  return slots.map(s=>s[key]??available.pop());
}
export function completeTeam(input=[],rng=Math.random) {
  if(!Array.isArray(input)||input.length>4)throw Error('invalid team');
  const slots=Array.from({length:4},(_,i)=>input[i]??{});
  const machines=completeField(slots,'machine',Object.keys(MACHINES),rng);
  const pilots=completeField(slots,'pilot',PILOTS,rng);
  return slots.map((s,i)=>{
    const machine=machines[i],pilot=pilots[i],target=s.target??null;
    if(target!==null&&(!Array.isArray(target)||target.length!==4||new Set(target).size!==4||target.some(n=>!Number.isInteger(n)||n<0||n>3)))throw Error('invalid target priority');
    return {machine,pilot,target:target?.slice()??null,
      ...(machine==='knight'?{forms:allocation(s.forms,rng),formDice:Array.from({length:3},(_,j)=>allocation(s.formDice?.[j],rng))}:{dice:allocation(s.dice,rng)})};
  });
}
export const priority=(a,b)=>MACHINES[b.machine].sp-MACHINES[a.machine].sp||a.slot-b.slot||(a.side==='white'?0:1)-(b.side==='white'?0:1);
export function sources(team,slot) {return team.filter(u=>u.hp>0&&Math.abs(u.slot-slot)<=1).sort(priority);}
const has=(xs,p)=>xs.some(u=>u.pilot===p);
export function effectiveSP(a,b,aDF,bDF) {
  return [MACHINES[a.machine].sp+Math.max(0,Math.floor((bDF-aDF)/50)),MACHINES[b.machine].sp+Math.max(0,Math.floor((aDF-bDF)/50))];
}
const duplicate=xs=>new Set(xs).size!==xs.length;
const count=(xs,n)=>xs.filter(x=>x===n).length;
const sum=xs=>xs.reduce((a,b)=>a+b,0);
export function transform(raw,own,enemy) {
  if(!duplicate(raw))return raw.slice();
  return raw.map(n=>n===6&&has(own,'arkin')?1:n===1&&has(enemy,'fan')?6:n);
}
// index 0/1 wins; null means reroll. Sword trigger is wider than a true tie.
export function judge(a,b) {
  const af=a.includes(6),bf=b.includes(6);
  if(af!==bf)return {winner:af?1:0,sword:false,fumble:true};
  if(af&&bf)return {winner:null,sword:true,fumble:false};
  if(a.length===b.length)return {winner:sum(a)===sum(b)?null:sum(a)<sum(b)?0:1,sword:true,fumble:false};
  return {winner:(a.length===3&&b.length===2)||(a.length===2&&b.length===1)||(a.length===1&&b.length===3)?0:1,sword:false,fumble:false};
}
export function simulate(blackInput=[],whiteInput=[],{seed=1,maxRounds=500,maxRerolls=200}={}) {
  const rng=seededRandom(seed),events=[];
  const configs={black:completeTeam(blackInput,rng),white:completeTeam(whiteInput,rng)};
  const teams={};
  for(const side of ['black','white'])teams[side]=configs[side].map((c,slot)=>({...c,side,slot,id:side+':'+slot,hp:MACHINES[c.machine].hp,form:1,lostForms:[],
    draw:c.machine==='knight'?c.formDice.map(x=>cycle(x,rng)):[cycle(c.dice,rng)],
    drawForm:c.machine==='knight'?cycle(c.forms,rng):null}));
  const all=[...teams.black,...teams.white],order=all.slice().sort(priority);
  const emit=(type,data={})=>events.push({type,...data});
  const active=u=>sources(teams[u.side],u.slot);
  const alive=u=>u.hp>0;
  const df=u=>MACHINES[u.machine].df+(has(active(u),'gil')?50:0);
  const result=()=>!teams.black.some(alive)?'white':!teams.white.some(alive)?'black':null;
  const heal=(u,n,source)=>{if(!alive(u)||n<=0)return;const before=u.hp;u.hp+=n;emit('heal',{unit:u.id,source:source.id,amount:u.hp-before,hp:u.hp});};
  const brokenInDuel=new Set();
  const damage=(from,to,n,source,kind)=>{
    if(!alive(from)||!alive(to)||n<=0)return;
    const before=to.hp;to.hp=Math.max(0,to.hp-n);
    emit('damage',{from:from.id,to:to.id,source:source?.id??null,kind,amount:before-to.hp,hp:to.hp});
    if(to.machine==='knight'&&to.form!==1){
      const lost=to.form;to.lostForms.push(lost);to.form=1;
      const allocation=remainingFormAllocation(to.lostForms);
      to.drawForm=cycle(allocation,rng);
      if(kind==='ability')brokenInDuel.add(to.id);
      emit('form-break',{unit:to.id,lost,form:1,lostForms:to.lostForms.slice(),allocation,kind,source:source?.id??null});
    }
    if(!alive(to))emit('destroy',{unit:to.id});
    const e=active(from).find(u=>u.pilot==='emperor');
    if(e){emit('ability',{source:e.id,unit:from.id,pilot:'emperor',interrupt:true});heal(from,50,e);}
  };
  const roll=n=>Array.from({length:n},()=>1+Math.floor(rng()*6));
  const form=u=>{if(u.drawForm){const next=u.drawForm();if(next!==u.form){u.form=next;emit('form',{unit:u.id,form:next});}}};
  const draw=u=>u.draw[u.machine==='knight'?u.form-1:0]();
  const rollEffects=(pair,raw,bonus,additional=false)=>{
    const [a,b]=pair, present=raw.map(x=>x!==null);
    const values=raw.map((x,i)=>x===null?null:transform(x,active(pair[i]),active(pair[1-i])));
    emit('roll',{units:pair.map(u=>u.id),raw,values,additional});
    // Conversion triggers use the original faces, never an already converted face.
    const conversions=[];
    for(let i=0;i<2;i++){
      if(raw[i]===null||!duplicate(raw[i]))continue;
      for(const [p,owner,from,to] of [['arkin',i,6,1],['fan',1-i,1,6]]){
        const source=active(pair[owner]).find(u=>u.pilot===p);
        const indices=raw[i].flatMap((n,j)=>n===from?[j]:[]);
        if(source&&indices.length)conversions.push({source,owner,i,from,to,indices});
      }
    }
    conversions.sort((x,y)=>priority(x.source,y.source));
    for(const c of conversions)emit('conversion',{source:c.source.id,pilot:c.source.pilot,unit:pair[c.owner].id,target:pair[c.i].id,indices:c.indices,from:c.from,to:c.to});
    const j=additional?null:judge(...values);
    if(j)emit('judge',{units:pair.map(u=>u.id),...j});
    for(let i=0;i<2;i++)if(present[i])bonus[i]+=count(values[i],1)*50;
    const pending=pair.flatMap((u,i)=>active(u).map(source=>({source,i}))).sort((x,y)=>priority(x.source,y.source));
    for(const {source,i} of pending){
      const u=pair[i],v=pair[1-i],own=values[i],other=values[1-i];
      if(!alive(u)||!alive(v)||!alive(source)||!active(u).includes(source))continue;
      const p=source.pilot;
      let action=null;
      if(p==='arts'&&own&&count(own,1))action=()=>{bonus[i]+=50*count(own,1);};
      if(p==='oath'&&own&&count(own,6))action=()=>heal(u,50*count(own,6),source);
      if(p==='jake'&&own&&count(own,1))action=()=>heal(u,50*count(own,1),source);
      if((p==='shield'&&own?.includes(6))||(p==='cannon'&&other?.includes(6))||(p==='ray'&&other&&duplicate(other))||(p==='sword'&&j?.sword))action=()=>damage(u,v,50,source,'ability');
      if(action){emit('ability',{source:source.id,unit:u.id,pilot:p});action();}
    }
    return {values,j};
  };
  let unresolved=null,round=0;
  outer:for(round=1;round<=maxRounds&&!result();round++){
    for(const a of order){
      if(!alive(a))continue;
      const enemies=teams[a.side==='black'?'white':'black'].filter(alive);
      if(!enemies.length)break outer;
      const b=a.target? a.target.map(s=>enemies.find(u=>u.slot===s)).find(Boolean):pick(enemies,rng);
      emit('duel',{attacker:a.id,defender:b.id,round});
      brokenInDuel.clear();form(a);form(b);
      let resolved=false;
      for(let retry=0;retry<maxRerolls;retry++){
        const pair=[a,b],sizes=pair.map(draw),bonus=[0,0];
        const {j}=rollEffects(pair,sizes.map(roll),bonus);
        if(!alive(a)||!alive(b)){resolved=true;break;}
        const forced=forcedAttackWinner(pair,brokenInDuel);
        if(forced===null){emit('form-clash',{units:pair.map(u=>u.id)});resolved=true;break;}
        if(forced===undefined&&j.winner===null)continue;
        let w=forced??j.winner;
        if(forced!==undefined)emit('reversal',{winner:pair[w].id,reason:'form-break'});
        if(forced===undefined&&!j.fumble){
          const sp=effectiveSP(a,b,df(a),df(b));
          let extra=Math.max(0,sp[1-w]-sp[w]);
          emit('sp-check',{units:pair.map(u=>u.id),sp,winner:pair[w].id,extra});
          while(extra>0){
            const n=Math.min(3,extra),raw=[null,null];raw[w]=roll(n);
            const {values}=rollEffects(pair,raw,bonus,true);
            if(!alive(a)||!alive(b))break;
            const forcedExtra=forcedAttackWinner(pair,brokenInDuel);
            if(forcedExtra===null){w=null;emit('form-clash',{units:pair.map(u=>u.id)});break;}
            if(forcedExtra!==undefined){w=forcedExtra;emit('reversal',{winner:pair[w].id,reason:'form-break'});break;}
            if(values[w].includes(6)){w=1-w;emit('reversal',{winner:pair[w].id});break;}
            extra-=n;
          }
        }
        if(w!==null&&alive(a)&&alive(b)){
          const u=pair[w],v=pair[1-w];
          const base=(u.machine==='knight'?KNIGHT_ATTACK[u.form-1]:MACHINES[u.machine].attack)[sizes[w]-1];
          const bull=active(u).find(x=>x.pilot==='bull'),gil=active(v).find(x=>x.pilot==='gil');
          emit('attack',{from:u.id,to:v.id,base,critical:bonus[w],bull:bull?.id??null,gil:gil?.id??null,df:df(v),amount:Math.max(0,base+bonus[w]+(bull?50:0)-df(v))});
          damage(u,v,Math.max(0,base+bonus[w]+(bull?50:0)-df(v)),null,'normal');
        }
        resolved=true;break;
      }
      if(!resolved){unresolved='reroll-limit';break outer;}
      if(result())break outer;
    }
  }
  const winner=result();
  return {winner,unresolved:winner?null:unresolved??'round-limit',configs,events,teams:Object.fromEntries(Object.entries(teams).map(([side,us])=>[side,us.map(({draw,drawForm,...u})=>u)]))};
}
