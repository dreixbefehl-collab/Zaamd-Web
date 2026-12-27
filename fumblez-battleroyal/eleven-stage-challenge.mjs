// Stage data for the eleven-stage challenge. Keep dialogue verbatim.
export const FINAL_STAGE=11;
export const RANKING_LIMIT=6;
const stage=(pilots,lines)=>Object.freeze({pilots:Object.freeze(pilots),lines:Object.freeze(lines.map(([pilot,text])=>Object.freeze({pilot,text})))});
export const CHALLENGE_STAGES=Object.freeze([
 stage(['arts','ray'],[['arts','なんだ？俺たちと遊びてえのか？'],['ray','遊んでやろうじゃないの！！']]),
 stage(['arkin','jake'],[['arkin','やっぱりサイコロは3つ振らないとね！！'],['jake','さすがですぞ～！ファンブルを恐れないその精神！！']]),
 stage(['oath','gil'],[['oath','その無鉄砲な人間らしさ、羨ましいぞ。'],['gil','無謀だな。']]),
 stage(['fan','bull'],[['bull','やるな。ここまできたか。'],['fan','楽しいお遊びもここまでよ。']]),
 stage(['shield','sword'],[['shield','すごいすごい！こんな所まで来たのね！'],['sword','私には甘さはないと思え。']]),
 stage(['cannon','emperor'],[['emperor','消え去れ。全ての記憶とともに。'],['cannon','ハハハハハーーー！！ココマデオツカレサマデシタ！！']]),
 stage(['inma'],[]), // Existing INMA intro and result dialogue remain authoritative.
 stage(['kul-master'],[['kul-master','………………。']]),
 stage(['arkin-master'],[['arkin-master','冒険者よ！僕を倒して全クリだァ！']]),
 stage(['bull-master'],[['bull-master','少しだけ、驚かせてやるか。']]),
 stage(['emperor-master'],[['emperor-master','この世界の救世主にでもなるつもりか？']])
]);
export const FINAL_WIN_LINE=Object.freeze({pilot:'emperor-master',text:'お前が救世主だったのか。'});
export const SPECIAL_TRACKS=Object.freeze([
 Object.freeze({title:'STREET FLOWER',file:'../STREET FLOWER2.mp3'}),
 Object.freeze({title:"What's right(baby)",file:"../What's right(baby) .mp3"}),
 Object.freeze({title:"What's Right Where's The Dream",file:"../What's Right Where's The Dream (1).mp3"})
]);
export function challengeStage(n){
 if(!Number.isSafeInteger(n)||n<1||n>FINAL_STAGE)throw Error('invalid_challenge_stage');
 return CHALLENGE_STAGES[n-1];
}
export function challengeOpeningTracks(n){
 challengeStage(n);
 return n<7?[]:[SPECIAL_TRACKS[n<=8?0:n<=10?1:2]];
}
// Separate from legacy streak state. A loss counts only when retry is selected.
export const newChallenge=()=>({stage:1,continues:0,finished:false,awaitingContinue:false});
export function settleChallenge(run,won){
 if(run.finished||run.awaitingContinue)throw Error('challenge_not_active');
 return won?{...run,stage:Math.min(run.stage+1,FINAL_STAGE),finished:run.stage===FINAL_STAGE}:{...run,awaitingContinue:true};
}
export function continueChallenge(run){
 if(run.finished||!run.awaitingContinue)throw Error('continue_not_available');
 return {...run,continues:run.continues+1,awaitingContinue:false};
}
// One personal best per account, equal scores retain earlier completion.
const compare=(a,b)=>a.continues-b.continues||a.completedAt-b.completedAt||(a.id<b.id?-1:a.id>b.id?1:0);
export function challengeTopSix(records){
 const byId=new Map();
 for(const r of records){
  if(typeof r?.id!=='string'||!Number.isSafeInteger(r.continues)||r.continues<0||!Number.isSafeInteger(r.completedAt)||r.completedAt<0)continue;
  if(!byId.has(r.id)||compare(r,byId.get(r.id))<0)byId.set(r.id,r);
 }
 return [...byId.values()].sort(compare).slice(0,RANKING_LIMIT);
}
export function rankedOpeningTracks(topSix,playerIds){
 return topSix.some(r=>playerIds.includes(r.id))?SPECIAL_TRACKS.slice():[];
}
