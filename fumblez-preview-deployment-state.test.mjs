import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeDeployment,rollbackTarget} from './fumblez-preview-deployment-state.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const message='owner-preview test';
const response=(n,annotation=message)=>({success:true,result:{deployments:[{id:id(n),versions:[{version_id:id(n+10),percentage:100}],annotations:{'workers/message':annotation}}]}});
test('only a single fully active version can be captured',()=>{
 assert.equal(activeDeployment(response(1)).version,id(11));
 for(const v of [{success:false},response(1),response(1)] .map((v,i)=>{if(i===1)v.result.deployments[0].versions[0].percentage=50;if(i===2)v.result.deployments[0].versions.push({version_id:id(99),percentage:0});return v;}))assert.throws(()=>activeDeployment(v),/cannot_identify/);
});
test('rollback is restricted to the exact newly deployed candidate message',()=>{
 const before=activeDeployment(response(1,'old')),after=activeDeployment(response(2));
 assert.equal(rollbackTarget(before,after,message),id(11));
 assert.throws(()=>rollbackTarget(before,before,message),/refuse_rollback/);
 assert.throws(()=>rollbackTarget(before,activeDeployment(response(3,'unrelated')),message),/refuse_rollback/);
});
