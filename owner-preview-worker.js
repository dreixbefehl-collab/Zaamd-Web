import friend,{FriendRoom,CpuReplayVerifier} from './friend-worker.js';
import {Community,communityAccess} from './community-worker.js';
import {ownerPreviewFetch} from './owner-preview-gate.mjs';
export {FriendRoom,CpuReplayVerifier,Community};
export default {fetch(request,env){
 return ownerPreviewFetch(request,env,req=>{
  const bridgeEnv={BOARD:env.BOARD,PLAYER_ROOMS:env.ROOMS,READ_LIMIT:env.READ_LIMIT,WRITE_LIMIT:env.WRITE_LIMIT,POSTING_OPEN:env.POSTING_OPEN,ADMIN_KEY:env.PREVIEW_PASSWORD};
  return friend.fetch(req,{...env,COMMUNITY_BRIDGE:{access:(...args)=>communityAccess(bridgeEnv,...args)}});
 });
}};
