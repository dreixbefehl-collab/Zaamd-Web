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
  const view=(code,room,seat)=>{
    const g=room.game;
    return {code,seat,state:room.guest?"paired":"waiting",expiresAt:room.expiresAt,hostReady:!!room.hostReady,guestReady:!!room.guestReady,game:g?{phase:g.phase,round:g.round,submitted:!!g.hands[seat],last:g.last??null,winner:g.winner??null,units:{...g.units},choice:g.choice??null,white:g.white??null}:null};
  };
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
  if(action==="ready"){if(!room.guest)return fail(409,"waiting");room[seat+"Ready"]=true;if(room.hostReady&&room.guestReady&&!room.game)room.game={phase:"rps",round:1,hands:{},units:{}};return ok(view(code,room,seat))}
  if(["hand","unit","side"].includes(action)){
    const g=room.game, other=seat==="host"?"guest":"host";
    if(!g)return fail(409,"wrong_phase");
    if(action==="hand"){
      if(g.phase!=="rps"||input.round!==g.round||g.hands[seat])return fail(409,"wrong_phase");
      if(!["rock","paper","scissors"].includes(input.value))return fail(400,"invalid_input");
      g.hands[seat]=input.value;
      if(g.hands.host&&g.hands.guest){
        const h=g.hands.host,j=g.hands.guest;
        const winner=h===j?null:({rock:"scissors",scissors:"paper",paper:"rock"}[h]===j?"host":"guest");
        g.last={round:g.round,host:h,guest:j,winner};
        if(winner){g.winner=winner;g.phase="unit_winner"}else{g.round++;g.hands={}}
      }
    }else if(action==="unit"){
      const allowed=g.phase==="unit_winner"?g.winner:g.phase==="unit_loser"?(g.winner==="host"?"guest":"host"):null;
      if(seat!==allowed)return fail(409,"wrong_phase");
      if(!["KING","KNIGHT","EMPEROR"].includes(input.value))return fail(400,"invalid_input");
      g.units[seat]=input.value;g.phase=g.phase==="unit_winner"?"unit_loser":"side";
    }else{
      if(g.phase!=="side"||seat!==g.winner)return fail(409,"wrong_phase");
      if(!["white","black"].includes(input.value))return fail(400,"invalid_input");
      g.choice=input.value;g.white=input.value==="white"?seat:other;g.phase="placement_pending";
    }
    return ok(view(code,room,seat));
  }
  if(action==="leave"){delete rooms[code];return ok({state:"closed"})}
  return fail(400,"invalid_action");
}
