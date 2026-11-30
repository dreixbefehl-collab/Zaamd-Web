// Pure room lifecycle. Bounded connection-test room lifecycle.
export const WAIT_MS=10*60_000, MATCH_MS=60*60_000, MAX_ROOMS=10;
const tokenPattern=/^[0-9a-f]{64}$/;
export function randomToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,"0")).join("")}
export function randomCode(){let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0]}while(n>=4294000000);return String(n%1000000).padStart(6,"0")}
export function prune(rooms,now){for(const [code,room] of Object.entries(rooms))if(room.expiresAt<=now)delete rooms[code]}
export function transition(rooms,action,input,now,generateCode=randomCode,generateToken=randomToken){
  prune(rooms,now);
  const fail=(status,error)=>({status,body:{error}});
  const ok=(body)=>({status:200,body});
  const view=(code,room,seat)=>({code,seat,state:room.guest?"paired":"waiting",expiresAt:room.expiresAt,hostReady:!!room.hostReady,guestReady:!!room.guestReady});
  if(action==="create"){
    if(Object.keys(rooms).length>=MAX_ROOMS)return fail(503,"capacity");
    let code;
    for(let i=0;i<8;i++){const candidate=generateCode();if(/^\d{6}$/.test(candidate)&&!rooms[candidate]){code=candidate;break}}
    if(!code)return fail(503,"capacity");
    const token=generateToken();
    const room={host:token,guest:null,expiresAt:now+WAIT_MS};
    rooms[code]=room;
    return ok({...view(code,room,"host"),token});
  }
  const code=input?.code;
  if(typeof code!=="string"||!/^\d{6}$/.test(code))return fail(400,"invalid_code");
  const room=rooms[code];
  if(action==="join"){
    if(!room||room.guest)return fail(404,"unavailable");
    const token=generateToken();
    room.guest=token;room.expiresAt=now+MATCH_MS;
    return ok({...view(code,room,"guest"),token});
  }
  const token=input?.token;
  if(!room||typeof token!=="string"||!tokenPattern.test(token))return fail(404,"unavailable");
  const seat=token===room.host?"host":token===room.guest?"guest":null;
  if(!seat)return fail(404,"unavailable");
  if(action==="status")return ok(view(code,room,seat));
  if(action==="ready"){if(!room.guest)return fail(409,"waiting");room[seat+"Ready"]=true;return ok(view(code,room,seat))}
  if(action==="leave"){delete rooms[code];return ok({state:"closed"})}
  return fail(400,"invalid_action");
}
