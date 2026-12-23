// Read-only Cloudflare deployment state, also used by the rollback guard.
import {pathToFileURL} from 'node:url';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function activeDeployment(body){
 const d=body?.result?.deployments?.[0];
 if(body?.success!==true||!uuid(d?.id)||d.versions?.length!==1||d.versions[0].percentage!==100||!uuid(d.versions[0].version_id))throw Error('cannot_identify_single_active_version');
 return {deployment:d.id,version:d.versions[0].version_id,message:d.annotations?.['workers/message']??null};
}
export function rollbackTarget(previous,current,expectedMessage){
 if(!uuid(previous?.version)||!uuid(previous?.deployment)||!uuid(current?.deployment)||!uuid(current?.version)||previous.deployment===current.deployment||previous.version===current.version||!expectedMessage||current.message!==expectedMessage)throw Error('refuse_rollback_unrelated_or_unknown_deployment');
 return previous.version;
}
async function main(){
 const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account}=process.env;
 if(!token||!/^[0-9a-f]{32}$/.test(account??''))throw Error('missing_cloudflare_credentials');
 const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/zaamd-friend/deployments',{headers:{Authorization:'Bearer '+token}});
 if(!r.ok)throw Error('cloudflare_deployments_read_failed:'+r.status);
 console.log(JSON.stringify(activeDeployment(await r.json())));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
