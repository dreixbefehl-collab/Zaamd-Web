// Pure local combat candidate. No account, reward, or public deployment effects.
import {machineCatalog,pilotCatalog,knightForms} from './card-catalog.mjs';
import {normalWinner,normalCritical,deckFumbleDamage,hasRepeatedFace} from '../fumblez-battleroyal/dice.mjs';
import {additionalDiceGroups} from './sp-check.mjs';
const count=(a,v)=>a.filter(x=>x===v).length;
const identity=id=>id.replace(/-master$/,'');
const alive=u=>u.hp>0;
const limit=id=>['knight','emperor','king','guard','soldier'].includes(id)?3:1;
export const ALLOCATION_TOTAL=9;
function allocation(a){if(a==null)return [3,3,3];if(!Array.isArray(a)||a.length!==3||a.some(x=>!Number.isInteger(x)||x<0)||a.reduce((s,x)=>s+x,0)!==ALLOCATION_TOTAL)throw Error('invalid_allocation');return [...a];}
// Migrate a saved trial draft, not a battle record. Preserve the old proportions
// as closely as possible by removing one occurrence of a most frequent choice.
export function migrateDraftToNine(slots){
 const convert=a=>{if(!Array.isArray(a)||a.length!==3||a.some(n=>!Number.isInteger(n)||n<0)||a.reduce((s,n)=>s+n,0)!==10)return a;const next=[...a];next[next.indexOf(Math.max(...next))]--;return next;};
 return structuredClone(slots).map(s=>({...s,...(s.dice?{dice:convert(s.dice)}:{}),...(s.forms?{forms:convert(s.forms)}:{}),...(s.formDice?{formDice:s.formDice.map(convert)}:{})}));
}
export function createTeam(slots,side){
 if(!Array.isArray(slots)||slots.length!==4)throw Error('four_units_required');
 const machines={},pilots={};
 return slots.map((s,i)=>{
  if(!Object.hasOwn(machineCatalog,s.machine)||!Object.hasOwn(pilotCatalog,s.pilot)||s.patch!=null||s.customization!=null)throw Error('invalid_card');
  const p=identity(s.pilot);machines[s.machine]=(machines[s.machine]??0)+1;pilots[p]=(pilots[p]??0)+1;
  if(machines[s.machine]>limit(s.machine)||pilots[p]>1)throw Error('card_limit');
  const m=machineCatalog[s.machine];
  return {id:side+i,side,slot:i,machine:s.machine,pilot:s.pilot,hp:m.hp,maxHp:m.hp,sp:m.sp,df:m.df,form:1,count:0,dice:allocation(s.dice),forms:allocation(s.forms),formDice:[0,1,2].map(j=>allocation(s.formDice?.[j]??s.dice)),bags:{}};
 });
}
export function sources(team,u){return team.filter(v=>alive(v)&&Math.abs(v.slot-u.slot)<=1).sort((a,b)=>a===u?-1:b===u?1:a.slot-b.slot);}
export function frontTarget(team,u){return team.filter(alive).sort((a,b)=>Math.abs(a.slot-u.slot)-Math.abs(b.slot-u.slot)||a.slot-b.slot)[0];}
const has=(ss,id)=>ss.some(s=>s.pilot===id);
function draw(u,key,weights,rng){let bag=u.bags[key];if(!bag?.length){bag=weights.flatMap((n,i)=>Array(n).fill(i+1));for(let i=bag.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}u.bags[key]=bag;}return bag.pop();}
const faces=(n,rng)=>Array.from({length:n},()=>1+Math.floor(rng()*6));
export function duel(teams,a,b,rng=Math.random){
 const units=[a,b],events=[],ss=u=>sources(teams[u.side],u),other=u=>u===a?b:a;
 const emit=(kind,data)=>events.push({kind,...data});
 const order=()=>units.flatMap(u=>ss(u).map(card=>({u,card})));
 function harm(u,n,from=null,reason='pilot',card=null){
  const amount=Math.min(u.hp,Math.max(0,n));if(!amount)return;
  u.hp-=amount;emit('damage',{id:u.id,from:from?.id??null,amount,hp:u.hp,reason,card:card?.id});
  if(!alive(u)){
   u.count=0;emit('defeat',{id:u.id});
   // A surviving knight loses the borrowed transformation ability as soon
   // as its blue Bull carrier is defeated. Its form-I dice bag is preserved.
   for(const k of teams[u.side])if(alive(k)&&k.machine==='knight'&&k.form!==1&&!has(ss(k),'bull-master')){
    k.form=1;emit('form',{id:k.id,form:1,reason:'transformation_lost'});
   }
  }
  if(from&&alive(from))for(const c of ss(from))if(['emperor','emperor-master','kul-master'].includes(c.pilot))heal(from,50,c);
 }
 function heal(u,n,card){if(!alive(u))return;const amount=Math.min(u.maxHp-u.hp,n);if(amount>0){u.hp+=amount;emit('heal',{id:u.id,card:card.id,amount,hp:u.hp});}}
 for(const u of units){const form=u.machine==='knight'&&has(ss(u),'bull-master')?draw(u,'forms',u.forms,rng):1;if(u.form!==form){u.form=form;emit('form',{id:u.id,form});}}
 const sizes=units.map(u=>draw(u,'dice'+u.form,u.machine==='knight'?u.formDice[u.form-1]:u.dice,rng));
 const critical=[0,0],arts=[0,0];
 function rollEffect(raw,additional=false){
  const rolled=raw.map(x=>x!=null),f=raw.map(x=>x?.slice()??[]),eligible=f.map(x=>x.length>0&&hasRepeatedFace(x)),locked=[new Set(),new Set()];
  for(const {u,card} of order()){
   const i=units.indexOf(u),arkin=['arkin','arkin-master'].includes(card.pilot),fan=card.pilot==='fan';if(!arkin&&!fan)continue;
   const j=arkin?i:1-i,from=arkin?6:1,to=arkin?1:6;if(!eligible[j])continue;
   f[j]=f[j].map((v,k)=>{if(v!==from||locked[j].has(k))return v;locked[j].add(k);emit('conversion',{card:card.id,id:units[j].id,index:k,from,to});return to;});
  }
  emit('roll',{units:units.map(u=>u.id),raw,values:f,additional});
  for(let i=0;i<2;i++)if(rolled[i]){critical[i]+=normalCritical(f[i]);for(const card of ss(units[i]).filter(c=>c.pilot==='arts')){const amount=50*count(f[i],1);arts[i]+=amount;if(amount)emit('ability',{id:units[i].id,card:card.id,pilot:card.pilot,amount,effect:'attack-bonus',additional});}}
  if(!additional)for(let i=0;i<2;i++)if(!has(ss(units[i]),'oath'))harm(units[i],deckFumbleDamage(f[i]),null,'fumble');
  for(const {u,card} of order()){
   if(!alive(u)||!alive(card))continue;
   const i=units.indexOf(u),v=other(u),own=f[i],op=f[1-i],p=card.pilot;
   if(rolled[i]&&p==='inma'){const before=card.count,after=Math.min(6,before+count(own,6));if(after!==before){card.count=after;emit('counter',{card:card.id,id:u.id,count:after,before});}}
   if(rolled[i]&&['jake','oath'].includes(p))heal(u,50*count(own,p==='jake'?1:6),card);
   if((p==='sword'&&rolled.every(Boolean)&&own.length===op.length)||(rolled[1-i]&&((p==='ray'&&hasRepeatedFace(op))||(p==='cannon'&&op.includes(6))))||(rolled[i]&&((p==='shield'&&own.includes(6))||(p==='kul-master'&&own.includes(1)))))harm(v,50,u,'pilot',card);
   if(rolled[i]&&p==='kul-master')harm(u,50*count(own,6),null,'kul-self',card);
  }
  return f;
 }
 let result=null;
 // A tied normal roll stays in this duel. Keep the configured dice counts
 // for the retry; only the eventual winning roll supplies attack bonuses.
 for(let retry=0;retry<100;retry++){
  critical.fill(0);arts.fill(0);
  const f=rollEffect(sizes.map(n=>faces(n,rng)));
  if(!units.every(alive))return events;
  result=normalWinner(...f);emit('judge',{winner:result==='a'?a.id:result==='b'?b.id:null});
  if(result!==null)break;
  emit('reroll',{units:units.map(u=>u.id),sizes:[...sizes]});
 }
 if(result===null){emit('duel-limit',{reason:'candidate_retry_limit'});return events;}
 const w=result==='a'?0:1,u=units[w],v=units[1-w];
 for(const n of additionalDiceGroups(u.sp,v.sp)){
  const raw=[null,null];raw[w]=faces(n,rng);const r=rollEffect(raw,true);
  if(!units.every(alive)||r[w].includes(6)){emit('hit-result',{id:u.id,success:false,defeated:!units.every(alive)});emit('miss',{id:u.id,noCounterattack:true});return events;}emit('hit-result',{id:u.id,success:true});
 }
 const cards=ss(u),base=u.machine==='knight'?knightForms[u.form-1].attack[sizes[w]-1]:machineCatalog[u.machine].attack[sizes[w]-1];
 const attack=base+critical[w]+arts[w]+50*cards.filter(c=>['bull','bull-master','kul-master'].includes(c.pilot)).length+100*cards.filter(c=>c.pilot==='emperor-master'&&u.machine==='emperor'&&base===250||c.pilot==='arkin-master'&&u.machine==='king'&&base===350).length+50*cards.filter(c=>c.pilot==='inma').reduce((n,c)=>n+c.count,0);
 const df=v.df+50*ss(v).filter(c=>c.pilot==='gil').length;
 emit('attack',{from:u.id,to:v.id,attack,df,amount:Math.abs(attack-df),diceCount:sizes[w]});
 if(attack>df){harm(v,attack-df,u,'attack');for(const c of cards)if(c.pilot==='inma'&&c.count>0){const before=c.count;c.count=0;emit('counter',{card:c.id,id:u.id,count:0,before});}}
 else if(attack<df)harm(u,df-attack,null,'reflection');
 return events;
}
export function* battle(white,black,rng=Math.random,{maxRounds=300}={}){
 const teams={white:createTeam(white,'white'),black:createTeam(black,'black')};
 yield {kind:'start',teams:structuredClone(teams)};
 for(let round=1;round<=maxRounds;round++){
  const turns=[...teams.white,...teams.black].sort((a,b)=>b.sp-a.sp||a.slot-b.slot||(a.side==='white'?-1:1));
  for(const a of turns){if(!alive(a))continue;const b=frontTarget(teams[a.side==='white'?'black':'white'],a);if(!b)break;
   const events=duel(teams,a,b,rng);yield {kind:'duel',round,attacker:a.id,target:b.id,events,teams:structuredClone(teams)};
   const w=teams.white.some(alive),k=teams.black.some(alive);if(!w||!k){yield {kind:'end',winner:w?'white':k?'black':null};return;}
  }
 }
 yield {kind:'end',winner:null,reason:'candidate_round_limit'};
}
