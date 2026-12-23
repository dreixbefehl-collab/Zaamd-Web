import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyPreviewAdmission} from './fumblez-preview-preflight.mjs';
const candidate='a'.repeat(40),baseline='b'.repeat(40),head_branch='feature/fumblez-combined-release-candidate';
const runs=['battleroyal-candidate.yml','fumblez-four-unit-candidate.yml'].map((name,i)=>({id:i+1,path:'.github/workflows/'+name,head_sha:candidate,head_branch,event:'push',status:'completed',conclusion:'success'}));
const ok={candidate,baseline,currentMain:baseline,currentCandidate:candidate,runs};
test('exact tested candidate and unchanged public baseline are required',()=>{
 assert.equal(verifyPreviewAdmission(ok).mode,'owner-preview-only');
 assert.throws(()=>verifyPreviewAdmission({...ok,currentMain:'c'.repeat(40)}),/public_baseline_changed/);
 assert.throws(()=>verifyPreviewAdmission({...ok,currentCandidate:'c'.repeat(40)}),/candidate_head_changed/);
 assert.throws(()=>verifyPreviewAdmission({...ok,candidate:'a123'}),/invalid_pinned_revisions/);
});
test('no missing, stale, failed or running required CI is accepted',()=>{
 for(const r of [[],[runs[0]],[runs[0],{...runs[1],head_sha:baseline}],[runs[0],{...runs[1],conclusion:'failure'}],[runs[0],{...runs[1],status:'in_progress',conclusion:null}],[...runs,{...runs[0],id:999,conclusion:'failure'}],[runs[0],{...runs[1],event:'workflow_dispatch'}]]){
  assert.throws(()=>verifyPreviewAdmission({...ok,runs:r}),/candidate_ci_not_green/);
 }
});
