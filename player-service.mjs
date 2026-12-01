import {registerPlayer,authenticate,publicPlayer,leaderboard} from './player-account.mjs';
// Prototype limits, intentionally conservative; not a public capacity promise.
export const MAX_PLAYERS=200, DAILY_REGISTRATIONS=30, DAILY_ACCOUNT_REQUESTS=500;
const ok=body=>({status:200,body}), fail=(status,error)=>({status,body:{error}});
export async function accountRequest(storage,action,input={},now=Date.now()){
 if(!['register','login','profile','ranking','delete'].includes(action))return fail(404,'not_found');
 return storage.transaction(async tx=>{
  const players=await tx.get('players-v1')??[];
  const day=Math.floor(now/86400000);
  let budget=await tx.get('account-budget-v1');
  if(!budget||budget.day!==day)budget={day,requests:0,registrations:0};
  if(budget.requests>=DAILY_ACCOUNT_REQUESTS)return fail(429,'account_limit');
  budget.requests++;
  await tx.put('account-budget-v1',budget);
  if(action==='ranking')return ok(leaderboard(players));
  if(action==='register'){
   if(players.length>=MAX_PLAYERS||budget.registrations>=DAILY_REGISTRATIONS)return fail(429,'registration_limit');
   const result=await registerPlayer(players,input.name,now);
   if(result.error)return fail(result.error==='name_taken'?409:400,result.error);
   budget.registrations++;
   await tx.put('account-budget-v1',budget);
   await tx.put('players-v1',players);
   return ok(result);
  }
  const player=await authenticate(players,input.credential);
  if(!player)return fail(401,'invalid_credential');
  if(action==='delete'){
   if(input.confirm!==true)return fail(400,'confirmation_required');
   await tx.put('players-v1',players.filter(p=>p.id!==player.id));
   return ok({deleted:true});
  }
  return ok({player:publicPlayer(player)});
 });
}
