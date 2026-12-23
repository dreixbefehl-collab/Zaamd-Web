// Read-only release admission. No deployment, promotion or credentials needed.
import {pathToFileURL} from 'node:url';
const sha=v=>typeof v==='string'&&/^[0-9a-f]{40}$/.test(v);
const branch='feature/br-original-preserved-three-player';
const workflows=['br-original-isolated-candidate.yml'];
export function verifyPreviewAdmission({candidate,baseline,currentMain,currentCandidate,currentPrevious,runs}){
 if(!sha(candidate)||!sha(baseline)||candidate===baseline)throw Error('invalid_pinned_revisions');
 if(currentPrevious!=='5700cc043c8feca10d25c4cbee57df6154f912fe')throw Error('previous_preview_head_changed');
 if(currentMain!==baseline)throw Error('public_baseline_changed');
 if(currentCandidate!==candidate)throw Error('candidate_head_changed');
 if(!Array.isArray(runs))throw Error('missing_ci_runs');
 for(const workflow of workflows){
  const eligible=runs.filter(r=>r.path==='.github/workflows/'+workflow&&r.head_sha===candidate&&r.head_branch===branch&&r.event==='push').sort((a,b)=>b.id-a.id);
  const latest=eligible[0];
  if(!latest||latest.status!=='completed'||latest.conclusion!=='success')throw Error('candidate_ci_not_green:'+workflow);
 }
 return {candidate,baseline,checks:workflows,mode:'owner-preview-only'};
}
async function get(path){
 const token=process.env.GH_TOKEN;
 if(!token)throw Error('missing_read_only_GH_TOKEN');
 const response=await fetch('https://api.github.com/repos/dreixbefehl-collab/Zaamd-Web/'+path,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
 if(!response.ok)throw Error('github_read_failed:'+response.status);
 return response.json();
}
async function main(){
 const [candidate,baseline]=process.argv.slice(2);
 if(!sha(candidate)||!sha(baseline))throw Error('full_commit_shas_required');
 const [mainRef,candidateRef,previousRef,...workflowRuns]=await Promise.all([
  get('git/ref/heads/main'),get('git/ref/heads/'+branch),get('git/ref/heads/release/fumblez-owner-preview'),
  ...workflows.map(w=>get('actions/workflows/'+w+'/runs?event=push&head_sha='+candidate+'&per_page=100'))
 ]);
 const result=verifyPreviewAdmission({candidate,baseline,currentMain:mainRef.object.sha,currentCandidate:candidateRef.object.sha,currentPrevious:previousRef.object.sha,runs:workflowRuns.flatMap(r=>r.workflow_runs??[])});
 console.log(JSON.stringify(result));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
