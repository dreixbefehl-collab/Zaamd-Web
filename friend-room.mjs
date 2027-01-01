import {normalizePasswordCode} from './fumblez-battleroyal/password-code.mjs';
import {newBattle,advanceBattle,applyBattle,legal,pu,level,top,ranges,boost,front} from "./friend-battle.mjs";
// Pure room lifecycle. Bounded connection-test room lifecycle.
export const WAIT_MS=10*60_000, MATCH_MS=60*60_000, MAX_ROOMS=10;
// Identical grace for both settings, bounded even if the receiving client disconnects.
export const PRESENTATION_MS=2500, MAX_RECEIVE_WAIT_MS=5000;
const pilotKinds=new Set(["king","servant","guard","fighter","knight","scholar","general","officer","emperor","cannon","sword","shield"]),spokenKinds=new Set(["move","merge","melee","shoot","suppress","crush","transform","burst","accelerate"]);
function saveDialogue(room,seat,input){if(typeof input?.dialogue==="boolean"){room.dialogue??={};room.dialogue[seat]=input.dialogue}}
function presentationStart(b,at){b.startedAt=at;b.deadline=at+Math.min(90000,b.clock[b.turn])}
function openPresentation(b,now,room,previous){const a=b.lastAction;if(a?.revision!==b.revision)return;const hasLine=pilotKinds.has(previous.cells[a.a]?.at(-1)?.k)&&spokenKinds.has(a.kind);const dialogue=hasLine&&(room.dialogue?.host!==false||room.dialogue?.guest!==false);const fxMs=a.kind==="transform"?1100:a.kind==="burst"||a.kind==="accelerate"?1400:a.kind==="shoot"?750:650;a.dialogue=dialogue;a.presentationMs=dialogue?PRESENTATION_MS:fxMs;if(b.result)return;b.presentationRevision=b.revision;presentationStart(b,now+MAX_RECEIVE_WAIT_MS+a.presentationMs)}
function receivePresentation(g,seat,now){const b=g?.battle;if(!b||b.result||b.presentationRevision!==b.revision||b.turn!==(g.white===seat?"white":"black"))return;delete b.presentationRevision;presentationStart(b,Math.min(b.startedAt,now+(b.lastAction?.presentationMs||PRESENTATION_MS)))}

// Internal request budget: reserve room for admitted games before accepting new rooms.
export const DAILY_REQUESTS=20000, CLEANUP_RESERVE=100, ROOM_RESERVE=1800;
export function budgetError(budget,action,rooms,now){
  if(budget.total>=DAILY_REQUESTS+CLEANUP_RESERVE||(budget.total>=DAILY_REQUESTS&&action!=="leave"))return "daily_limit";
  if(action==="create"){
    const active=Object.values(rooms).filter(r=>r.expiresAt>now).length;
    if(budget.creates>=60||budget.total+ROOM_RESERVE*(active+1)>DAILY_REQUESTS)return "admission_limit";
  }
  if(action==="join"&&budget.joins>=240)return "admission_limit";
  return null;
}
const tokenPattern=/^[0-9a-f]{64}$/;
export function randomToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,"0")).join("")}
export function randomCode(){let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0]}while(n>=4294000000);return String(n%1000000).padStart(6,"0")}
export function prune(rooms,now){for(const [code,room] of Object.entries(rooms))if(room.expiresAt<=now)delete rooms[code]}
export const PLACE_MS=90000,RPS_MS=15000;
const formations={KING:["king","servant","guard","fighter"],KNIGHT:["knight","scholar","general","officer"],EMPEROR:["emperor","cannon","sword","shield"]};
const slots={white:[27,31,32,33],black:[7,1,2,3]};
const opposite=s=>s==="host"?"guest":"host";
function startPlacement(g,now){
  g.phase="placement";g.placing="white";g.deadline=now+PLACE_MS;
  g.board=Array.from({length:35},()=>null);
  for(const side of ["white","black"]){
    const row=side==="white"?25:5,back=side==="white"?30:0;
    for(const i of [0,1,3,4])g.board[row+i]={k:"soldier",side};
    for(const i of [0,4])g.board[back+i]={k:"core_2",side};
  }
}
function pool(g,side){const seat=side==="white"?g.white:opposite(g.white);return formations[g.units[seat]].filter(k=>!slots[side].some(i=>g.board[i]?.k===k))}
function finishPlacement(g,at){
  const side=g.placing,remaining=pool(g,side);
  for(const i of slots[side])if(!g.board[i])g.board[i]={k:remaining.shift(),side};
  if(side==="white"){g.placing="black";g.deadline=at+PLACE_MS}
  else startBattle(g,at)
}
function startBattle(g,at){g.phase="battle";g.placing=null;g.deadline=null;g.battle=newBattle(g.board,{white:g.units[g.white],black:g.units[opposite(g.white)]},at)}
function randomHand(){let v;do{v=crypto.getRandomValues(new Uint8Array(1))[0]}while(v===255);return ["rock","paper","scissors"][v%3]}
function resolveHands(g,now){
  const h=g.hands.host,j=g.hands.guest;
  if(!h||!j)return;
  const winner=h===j?null:({rock:"scissors",scissors:"paper",paper:"rock"}[h]===j?"host":"guest");
  g.last={round:g.round,host:h,guest:j,winner};
  if(winner){g.winner=winner;g.phase="unit_winner";g.deadline=null}
  else{g.round++;g.hands={};g.deadline=now+RPS_MS}
}
export function advancePlacement(rooms,now,chooseTimeoutHand=randomHand){
  for(const room of Object.values(rooms)){
    const g=room.game;if(!g)continue;
    if(g.phase==="rps"){if(!Number.isFinite(g.deadline))g.deadline=now+RPS_MS;if(g.deadline<=now){for(const seat of ["host","guest"])if(!g.hands[seat])g.hands[seat]=chooseTimeoutHand();resolveHands(g,now)}}
    if(g.phase==="placement_pending")startPlacement(g,now);
    while(g.phase==="placement"&&g.deadline<=now)finishPlacement(g,g.deadline);
    if(g.phase==="battle_pending")startBattle(g,now);
    if(g.phase==="battle")advanceBattle(g.battle,now);
  }
}
export function nextAlarm(rooms){return Math.min(...Object.values(rooms).flatMap(r=>[r.expiresAt,...(["placement","rps"].includes(r.game?.phase)&&Number.isFinite(r.game.deadline)?[r.game.deadline]:[]),...(r.game?.phase==="battle"&&!r.game.battle.result?[r.game.battle.deadline]:[])]))}
// Only password rooms are discoverable by password. Public/legacy room keys remain numeric.
export function passwordRoom(rooms,value,now){
 const code=normalizePasswordCode(value);
 return code===null?null:Object.entries(rooms).find(([,r])=>r.expiresAt>now&&r.passwordCode===code&&!r.autoMatch&&!r.rearChallenge)??null;
}
export function transition(rooms,action,input,now,generateCode=randomCode,generateToken=randomToken,chooseTimeoutHand=randomHand){
  prune(rooms,now);
  advancePlacement(rooms,now,chooseTimeoutHand);
  const fail=(status,error)=>({status,body:{error}});
  const ok=(body)=>({status:200,body});
  const view=(code,room,seat)=>{
    const g=room.game;
    const b=g?.battle,side=g?.white===seat?"white":"black";
    const battle=b?{...b,serverNow:now,actions:!b.result&&b.turn===side?legal(b):[],info:b.cells.map((a,i)=>a.length?{pu:pu(b,i,top(b,i)),level:level(b,i,top(b,i))+1,range:[...ranges(b,i)].filter(([,v])=>v.active).map(([j])=>j),rangeDetails:[...ranges(b,i)].map(([j,v])=>[j,top(b,i).k==="soldier"||top(b,i).form>1?0:v.tier,v.active]).filter(([,tier,active])=>top(b,i).k!=="soldier"&&!(top(b,i).form>1)||active),lowerPu:a.length===2?((a[0].k==="core_2"||a[0].form>1)?0:Math.min(3-a[0].lv,boost(b,a[0].side)?2:Number(front(i,a[0].side)))):null}:null)}:null;
    return {code,...(room.passwordCode!==undefined?{passwordCode:room.passwordCode}:{}),seat,serverNow:now,state:room.guest?"paired":"waiting",expiresAt:room.expiresAt,hostReady:!!room.hostReady,guestReady:!!room.guestReady,game:g?{phase:g.phase,round:g.round,submitted:!!g.hands[seat],last:g.last??null,winner:g.winner??null,units:{...g.units},choice:g.choice??null,white:g.white??null,placing:g.placing??null,deadline:g.deadline??null,board:g.board??null,battle,pool:g.phase==='placement'?pool(g,g.placing):[]}:null};
  };
  if(action==="password"){
    const password=normalizePasswordCode(input?.password);
    if(password===null)return fail(400,"invalid_code");
    const entry=passwordRoom(rooms,password,now);
    if(entry){
      const [code,room]=entry;
      if(room.guest)return fail(409,"unavailable");
      const token=generateToken();
      room.guest=token;room.expiresAt=now+MATCH_MS;saveDialogue(room,"guest",input);
      return ok({...view(code,room,"guest"),token});
    }
    const created=transition(rooms,"create",input,now,generateCode,generateToken,chooseTimeoutHand);
    if(created.status!==200)return created;
    rooms[created.body.code].passwordCode=password;
    return ok({...created.body,passwordCode:password});
  }
  if(action==="create"){
    if(Object.keys(rooms).length>=MAX_ROOMS)return fail(503,"capacity");
    let code;
    for(let i=0;i<8;i++){const candidate=generateCode();if(/^\d{6}$/.test(candidate)&&!rooms[candidate]){code=candidate;break}}
    if(!code)return fail(503,"capacity");
    const token=generateToken();
    const room={host:token,guest:null,expiresAt:now+WAIT_MS};
    saveDialogue(room,"host",input);rooms[code]=room;
    return ok({...view(code,room,"host"),token});
  }
  const code=input?.code;
  if(typeof code!=="string"||!/^\d{6}$/.test(code))return fail(400,"invalid_code");
  const room=rooms[code];
  if(action==="join"){
    if(!room||room.guest||room.passwordCode!==undefined)return fail(404,"unavailable");
    const token=generateToken();
    room.guest=token;room.expiresAt=now+MATCH_MS;saveDialogue(room,"guest",input);
    return ok({...view(code,room,"guest"),token});
  }
  const token=input?.token;
  if(!room||typeof token!=="string"||!tokenPattern.test(token))return fail(404,"unavailable");
  const seat=token===room.host?"host":token===room.guest?"guest":null;
  if(!seat||room.left?.[seat])return fail(404,"unavailable");
  saveDialogue(room,seat,input);
  if(action==="status"){receivePresentation(room.game,seat,now);return ok(view(code,room,seat))}
  if(action==="ready"){if(!room.guest)return fail(409,"waiting");room[seat+"Ready"]=true;if(room.hostReady&&room.guestReady&&!room.game){if(room.autoMatch)room.expiresAt=now+MATCH_MS;room.game={phase:"rps",round:1,hands:{},units:{},deadline:now+RPS_MS}}return ok(view(code,room,seat))}
  if(["hand","unit","side"].includes(action)){
    const g=room.game, other=seat==="host"?"guest":"host";
    if(!g)return fail(409,"wrong_phase");
    if(action==="hand"){
      if(g.phase!=="rps"||input.round!==g.round||g.hands[seat])return fail(409,"wrong_phase");
      if(!["rock","paper","scissors"].includes(input.value))return fail(400,"invalid_input");
      g.hands[seat]=input.value;
      resolveHands(g,now);
    }else if(action==="unit"){
      const allowed=g.phase==="unit_winner"?g.winner:g.phase==="unit_loser"?(g.winner==="host"?"guest":"host"):null;
      if(seat!==allowed)return fail(409,"wrong_phase");
      if(!["KING","KNIGHT","EMPEROR"].includes(input.value))return fail(400,"invalid_input");
      g.units[seat]=input.value;g.phase=g.phase==="unit_winner"?"unit_loser":"side";
    }else{
      if(g.phase!=="side"||seat!==g.winner)return fail(409,"wrong_phase");
      if(!["white","black"].includes(input.value))return fail(400,"invalid_input");
      g.choice=input.value;g.white=input.value==="white"?seat:other;startPlacement(g,now);
    }
    return ok(view(code,room,seat));
  }
  if(action==="place"||action==="confirm"){
    const g=room.game;
    if(g?.phase!=="placement"||seat!==(g.placing==="white"?g.white:opposite(g.white))||input.side!==g.placing)return fail(409,"wrong_phase");
    const side=g.placing;
    if(action==="place"){
      if(!Number.isInteger(input.index)||!slots[side].includes(input.index))return fail(400,"invalid_input");
      if(input.value===null){g.board[input.index]=null}
      else{if(g.board[input.index]||!pool(g,side).includes(input.value))return fail(400,"invalid_input");g.board[input.index]={k:input.value,side}}
    }else{if(pool(g,side).length)return fail(409,"incomplete");finishPlacement(g,now)}
    return ok(view(code,room,seat));
  }
  if(action==="battle"){
    const g=room.game;if(g?.phase!=="battle")return fail(409,"wrong_phase");
    const side=g.white===seat?"white":"black";
    const result=applyBattle(g.battle,side,input.command,now,input.revision);
    if(result.error)return fail(409,result.error);
    const previous=g.battle;g.battle=result.state;openPresentation(g.battle,now,room,previous);return ok(view(code,room,seat));
  }
  if(action==="leave"){
    const g=room.game;
    if(g?.phase==="battle"&&!g.battle.result){
      const side=g.white===seat?"white":"black";
      const result=applyBattle(g.battle,side,{kind:"resign"},now,g.battle.revision);
      if(result.state){g.battle=result.state;g.battle.result.reason="相手退出";}
    }
    if(room.game?.battle?.result){
      room.left??={};room.left[seat]=true;
      if(room.left[opposite(seat)])delete rooms[code];
      else room.expiresAt=Math.min(room.expiresAt,now+60000);
    }else delete rooms[code];
    return ok({state:"closed"});
  }
  return fail(400,"invalid_action");
}
