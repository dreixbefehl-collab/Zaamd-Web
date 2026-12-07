// Authoritative FRIEND battle engine; LOCAL and DATABASE are not modified.
export const PATTERNS={"king":[".###./...../#...#/..#../.....",".###./.#.#./#...#/..#../.....","#####/.#.#./#...#/..#../....."],"servant":[".#.#./.#.#./...../.#.#./.....",".###./.#.#./...../.#.#./..#..",".###./##.##/...../.#.#./..#.."],"guard":[".#.#./.#.#./...../.#.#./.....",".###./.#.#./...../.###./.....","#####/.#.#./...../.###./....."],"fighter":[".#.#./.#.#./...../.#.#./.....",".#.#./.###./...../.###./.....",".#.#./.###./#...#/.###./....."],"knight":["#.#.#/..#../...../..#../..#..","#.#.#/..#../...../..#../#.#.#","#.#.#/..#../#...#/..#../#.#.#"],"scholar":[".###./..#../...../.#.#./.....",".###./.###./...../.#.#./.....","#####/.###./...../.#.#./....."],"general":[".###./...../...../#...#/..#..",".###./.#.#./...../#...#/..#..",".###./##.##/...../#...#/..#.."],"officer":[".#.#./.###./...../..#../.....",".#.#./.###./.#.#./..#../.....",".#.#./.###./##.##/..#../....."],"emperor":["..#../#.#.#/...../.#.#./.....",".###./#.#.#/...../.#.#./.....",".###./#.#.#/#...#/.#.#./....."],"cannon":[".###./..#../...../..#../..#..",".###./.###./...../..#../..#..","#####/.###./...../..#../..#.."],"sword":[".###./..#../...../..#../..#..",".###./..#../.#.#./..#../..#..",".###./#.#.#/.#.#./..#../..#.."],"shield":[".###./..#../...../..#../..#..",".###./..#../...../.###./..#..",".###./..#../#...#/.###./..#.."],"soldier":["...../..#../.#.#./..#../.....","..#../..#../##.##/..#../..#..","...../.###./.#.#./.###./....."]};
export const NAMES={"king":"王","servant":"仕","guard":"護","fighter":"闘","knight":"騎","scholar":"博","general":"将","officer":"官","emperor":"帝","cannon":"砲","sword":"剣","shield":"盾","soldier":"兵","core_2":"核"};
export const other=s=>s==="white"?"black":"white";
const clone=s=>JSON.parse(JSON.stringify(s)), leader=p=>["king","knight","emperor"].includes(p.k), big=p=>p.k!=="soldier"&&p.k!=="core_2";
const piece=(k,side)=>({k,side,original:side,lv:1});
export const top=(s,i)=>s.cells[i]?.at(-1);
export const front=(i,side)=>side==="white"?i<15:i>=20;
export const merge=(s,i)=>s.cells[i].length===2&&s.cells[i][0].side===top(s,i).side;
export const suppress=(s,i)=>s.cells[i].length===2&&!merge(s,i);
export const boost=(s,side)=>s.cells.some((a,i)=>merge(s,i)&&top(s,i).side===side&&front(i,side));
export const pu=(s,i,p)=>p.k==="core_2"||(p.k==="knight"&&p.form>1)?0:Math.min(3-p.lv,boost(s,p.side)?2:Number(merge(s,i))+Number(front(i,p.side)));
export const level=(s,i,p)=>p.k==="soldier"?(front(i,p.side)||boost(s,p.side)?2:merge(s,i)?1:0):p.lv-1+pu(s,i,p);
export function ranges(s,i){
 const p=top(s,i),m=new Map();if(!p)return m;
 const pats=p.k==="knight"&&p.form===2?Array(3).fill("...../.###./.#.#./.###./....."):p.k==="knight"&&p.form===3?Array(3).fill(".#.#./##.##/...../.#.#./....."):PATTERNS[p.k]||[];
 const l=level(s,i,p);
 pats.forEach((pat,t)=>[...pat.replaceAll("/","")].forEach((v,j)=>{if(v!=="#")return;const x=i%5+j%5-2,y=Math.floor(i/5)+(Math.floor(j/5)-2)*(p.side==="white"?1:-1);if(x<0||x>=5||y<0||y>=7)return;const n=y*5+x,e=m.get(n)||{tier:t,active:false};if(t===l||(p.k==="soldier"&&l===2&&merge(s,i)&&t===1))e.active=true;m.set(n,e)}));
 return m;
}
const active=(s,i)=>[...ranges(s,i)].filter(([,e])=>e.active).map(([j])=>j);
const home=(i,side)=>side==="white"?i>=15:i<20;
const up=p=>{if(big(p))p.lv=Math.min(3,p.lv+1)};
function kill(s,p){if(p.k==="soldier")s.stock[other(p.side)]++;else if(big(p))s.dead[p.original].push({...p,side:p.original});if(p.k==="core_2"||(leader(p)&&p.side===p.original))s.score[other(p.side)]+=1.5}
function depart(s,a,b){
 const p=top(s,a);
 if(suppress(s,a)&&big(s.cells[a][0])&&s.units.white!==s.units.black){
  const q=s.cells[a][0];if(leader(q)){if(q.side===q.original)s.score[p.side]+=1.5;else if(p.side===q.original)s.score[q.side]=Math.max(0,s.score[q.side]-1.5)}q.side=p.side;
 }
 s.cells[b].push(s.cells[a].pop());
}
function hit(s,a,b){kill(s,s.cells[b].pop());up(top(s,a))}
const shots=(s,a)=>active(s,a).filter(b=>top(s,b)&&top(s,b).side!==s.turn&&!ranges(s,b).get(a)?.active);
function scoreWinner(s){return s.score.black>=3?"black":s.score.white>=3?"white":null}
function end(s,winner,reason){s.result={winner,reason};s.deadline=null}
export const MAX_ROUNDS=30;
export function newBattle(board,units,now){
 return {cells:board.map(p=>p?[piece(p.k,p.side)]:[]),units:{...units},turn:"white",score:{white:0,black:0},dead:{white:[],black:[]},stock:{white:0,black:0},clock:{white:900000,black:900000},timeouts:{white:0,black:0},musicStartedAt:now,specialBgm:null,startedAt:now,deadline:now+90000,revision:0,round:1,result:null};
}
export function legal(s,firstOnly=false){
 if(s.result)return [];
 const out=[],side=s.turn;
 for(let a=0;a<35;a++){
  if(firstOnly&&out.length)return out;
  const p=top(s,a);if(!p||p.side!==side)continue;
  for(const b of active(s,a)){
   const q=top(s,b);
   if(!q)out.push({kind:"move",a,b});
   else if(q.side===side){if(s.cells[b].length===1)out.push({kind:"merge",a,b})}
   else{out.push({kind:"melee",a,b});if(!ranges(s,b).get(a)?.active)out.push({kind:"shoot",a,b});if(s.cells[b].length===1)out.push({kind:"suppress",a,b})}
  }
  if(suppress(s,a))out.push({kind:"crush",a});
  if(p.k==="knight")for(const form of [1,2,3])if(form!==(p.form||1))out.push({kind:"transform",a,form});
  if(p.k==="emperor")for(const b of active(s,a).filter(b=>!top(s,b))){
    const n=clone(s);depart(n,a,b);if(scoreWinner(n)){out.push({kind:"accelerate",a,b,c:null});continue}const next=active(n,b).filter(c=>!top(n,c));
    if(next.length)for(const c of next)out.push({kind:"accelerate",a,b,c});else out.push({kind:"accelerate",a,b,c:null});
  }
  if(p.k==="king")for(const b of shots(s,a)){
    const n=clone(s);hit(n,a,b);const next=shots(n,a);
    if(next.length){if(scoreWinner(n))out.push({kind:"burst",a,b,c:null});else for(const c of next)out.push({kind:"burst",a,b,c})}
  }
  if(p.k==="core_2"&&s.cells[a].length===1){
    for(let b=0;b<35;b++){
      const q=top(s,b);
      if(s.score[other(side)]+1.5<3){for(let j=0;j<s.cells[b].length;j++){const v=s.cells[b][j];if(v.side===side&&big(v)&&v.lv<3)out.push(j===s.cells[b].length-1?{kind:"core_level",a,b}:{kind:"core_level",a,b,index:j})}}
      if(home(b,side)&&s.cells[b].length<2&&(!q||q.side===side))for(let index=0;index<s.dead[side].length;index++){const v=s.dead[side][index];if(s.score[other(side)]+1.5-(leader(v)?1.5:0)<3)out.push({kind:"revive",a,b,index})}
    }
  }
 }
 if(s.stock[side]>0)for(let b=0;b<35;b++)if(home(b,side)&&!top(s,b))out.push({kind:"deploy",b});
 return out;
}
function nextTurn(s,now){
 delete s.presentationRevision;
 const w=scoreWinner(s);if(w){end(s,w,"王冠3");return}
 s.round??=Math.min(MAX_ROUNDS,Math.floor(Math.max(0,s.revision-1)/2)+1);
 if(s.turn==="black"){
  if(s.round>=MAX_ROUNDS){end(s,s.score.white>s.score.black?"white":"black",s.score.white===s.score.black?"平行線":"30往復・王冠差");return}
  s.round++;
 }
 s.turn=other(s.turn);s.startedAt=now;s.deadline=now+Math.min(90000,s.clock[s.turn]);
 if(!legal(s,true).length)end(s,other(s.turn),"合法な行動なし");
}
export function advanceBattle(s,now){
 while(!s.result&&s.deadline<=now){
  const at=s.deadline,side=s.turn;
  s.clock[side]=Math.max(0,s.clock[side]-(at-s.startedAt));s.revision++;
  if(s.clock[side]===0){end(s,other(side),"時間切れ");break}
  s.timeouts[side]++;if(s.timeouts[side]>=3){end(s,other(side),"3回タイムアウト");break}
  nextTurn(s,at);
 }
 return s;
}
export function applyBattle(s,side,command,now,revision){
 if(s.result)return {error:"finished"};
 if(revision!==s.revision)return {error:"stale"};
 if(!["white","black"].includes(side)||!command||typeof command!=="object")return {error:"invalid_input"};
 if(command.kind==="resign"){const n=clone(s);end(n,other(side),"投了");n.revision++;return {state:n}}
 if(side!==s.turn||now<s.startedAt)return {error:"wrong_turn"};
 if(now>=s.deadline)return {error:"stale"};
 const match=legal(s).find(a=>Object.keys(a).length===Object.keys(command).length&&Object.keys(a).every(k=>a[k]===command[k]));
 if(!match)return {error:"illegal"};
 return applyKnownLegalBattle(s,side,match,now);
}
// Internal search adapter: only commands already enumerated by legal(s).
// Public battle requests must always go through applyBattle above.
export function applyKnownLegalBattle(s,side,match,now){
 const n=clone(s),{kind,a,b,c,form,index}=match;
 if(["move","merge","suppress"].includes(kind))depart(n,a,b);
 else if(kind==="melee"){hit(n,a,b);depart(n,a,b)}
 else if(kind==="shoot")hit(n,a,b);
 else if(kind==="crush"){kill(n,n.cells[a].shift());up(top(n,a))}
 else if(kind==="transform")top(n,a).form=form;
 else if(kind==="accelerate"){depart(n,a,b);if(c!==null&&!scoreWinner(n))depart(n,b,c)}
 else if(kind==="burst"){hit(n,a,b);if(c!==null)hit(n,a,c)}
 else if(kind==="core_level"){kill(n,n.cells[a].pop());(index===undefined?top(n,b):n.cells[b][index]).lv=3}
 else if(kind==="revive"){const q=n.dead[side].splice(index,1)[0];kill(n,n.cells[a].pop());if(leader(q)&&q.side===q.original)n.score[other(side)]=Math.max(0,n.score[other(side)]-1.5);n.cells[b].push({...q,side:q.original,form:1})}
 else if(kind==="deploy"){n.cells[b].push(piece("soldier",side));n.stock[side]--}
 n.clock[side]=Math.max(0,n.clock[side]-Math.max(0,now-n.startedAt));n.revision++;n.lastAction={...match,side,revision:n.revision};nextTurn(n,now);return {state:n};
}
