// Conservative application budget, not Cloudflare account-wide metering.
export const REAR_BUDGET_KEY='rear-line-budget-v1',REAR_SOFT=3000,REAR_HARD=6000;
export const rearResetAt=now=>(Math.floor(now/86400000)+1)*86400000;
export async function reserveRearRequest(storage,now=Date.now()){
 const day=Math.floor(now/86400000),resetAt=rearResetAt(now);
 return storage.transaction(async tx=>{
  const previous=await tx.get(REAR_BUDGET_KEY);
  const used=previous?.day===day&&Number.isSafeInteger(previous.used)&&previous.used>=0?previous.used:0;
  if(used>=REAR_HARD)return {allowed:false,resetAt};
  const next=used+1;
  await tx.put(REAR_BUDGET_KEY,{day,used:next});
  return {allowed:true,resetAt,pollMs:next>=REAR_SOFT?120000:0};
 });
}
