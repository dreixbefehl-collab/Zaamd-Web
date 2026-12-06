// GENERATED from mission05.html; regenerate when rules change.
export function mission05ReplayEngine(runtime){
const {document,window,setTimeout,clearTimeout,clearInterval,confirm,chargeWork}=runtime;
const progressPrefix='zaamd-web.progress.v1.';function progressRead(key){for(const type of ['localStorage','sessionStorage'])try{if(window[type].getItem(progressPrefix+key)==='1')return true}catch(e){}return false}function progressWrite(key){for(const type of ['localStorage','sessionStorage'])try{window[type].setItem(progressPrefix+key,'1');return type}catch(e){}return ''}function hasPieceCrown(p){return !!p&&(p.k==='core_2'||(['king','knight','emperor'].includes(p.k)&&(p.original===undefined||p.side===p.original)))}function appendPieceCrown(el,p,standalone=false,viewer='white'){return;const inverted=p.side!==undefined&&p.side!==viewer;const mark=document.createElement('span');mark.className='piece-crown'+(standalone?' piece-crown-solo':'')+(inverted?' piece-crown-inverted':'');mark.textContent='♛ 1.5';mark.title='王冠 1.5';mark.setAttribute('aria-label','王冠 1.5');if(standalone)el.append(mark);else el.prepend(mark);}const audio=document.getElementById('bgm'),btn=document.getElementById('bgmToggle');audio.volume=.24;function sync(){btn.textContent=audio.paused?'♫ BGM OFF':'♫ BGM ON';btn.setAttribute('aria-pressed',String(!audio.paused))}audio.addEventListener('play',sync);audio.addEventListener('pause',sync);btn.addEventListener('click',async()=>{if(musicEnabled){musicEnabled=false;audio.pause();return}musicEnabled=true;if(musicScene==='battle'&&!currentBattle)battleSource();try{await audio.play()}catch(e){musicEnabled=false;btn.textContent='♫ 再生できません・再試行'}});const menuTrack='1Dawn After the War (Remastered).mp3',battleTracks=["5Overdriven Riffs.mp3","6Target Lock.mp3","7Target Lock2.mp3","8Commander's Gambit.mp3","9Heavy Metal Strategy.mp3","10Tactical Velocity.mp3","11Doubt.mp3 （リミックス） (Remastered).mp3","12Final Tactical Maneuver.mp3"],battleTitles=["Overdriven Riffs","Target Lock","Target Lock2","Commander's Gambit","Heavy Metal Strategy","Tactical Velocity","Doubt","Final Tactical Maneuver"];let musicScene='menu',musicEnabled=false,musicQueue=[],currentBattle=null,lastBattle=null;function musicLabel(){const name=musicScene==='battle'&&musicEnabled&&!audio.paused&&currentBattle?'♫ '+battleTitles[battleTracks.indexOf(currentBattle)]:'';for(const id of ['trMusicName','lcMusicName'])document.getElementById(id).textContent=name}function nextBattle(){if(!musicQueue.length){musicQueue=battleTracks.slice();for(let i=musicQueue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[musicQueue[i],musicQueue[j]]=[musicQueue[j],musicQueue[i]]}if(musicQueue.length>1&&musicQueue[0]===lastBattle)[musicQueue[0],musicQueue[1]]=[musicQueue[1],musicQueue[0]]}lastBattle=musicQueue.shift();return lastBattle}function battleSource(){currentBattle=nextBattle();audio.src=encodeURIComponent(currentBattle)}function musicSwitch(scene){if(scene===musicScene)return;musicScene=scene;audio.loop=scene==='menu';if(scene==='menu'){audio.src=encodeURIComponent(menuTrack);currentBattle=null}else if(musicEnabled)battleSource();else{audio.pause();audio.removeAttribute('src');audio.load();currentBattle=null}musicLabel();if(musicEnabled)audio.play().catch(()=>{musicEnabled=false;sync()})}audio.addEventListener('ended',()=>{if(musicScene==='battle'&&musicEnabled){battleSource();audio.play().catch(()=>{musicEnabled=false;sync()})}});audio.addEventListener('playing',musicLabel);audio.addEventListener('pause',musicLabel);const patterns={"王":[".###./...../#...#/..#../.....",".###./.#.#./#...#/..#../.....","#####/.#.#./#...#/..#../....."],"仕":[".#.#./.#.#./...../.#.#./.....",".###./.#.#./...../.#.#./..#..",".###./##.##/...../.#.#./..#.."],"護":[".#.#./.#.#./...../.#.#./.....",".###./.#.#./...../.###./.....","#####/.#.#./...../.###./....."],"闘":[".#.#./.#.#./...../.#.#./.....",".#.#./.###./...../.###./.....",".#.#./.###./#...#/.###./....."],"騎":["#.#.#/..#../...../..#../..#..","#.#.#/..#../...../..#../#.#.#","#.#.#/..#../#...#/..#../#.#.#"],"博":[".###./..#../...../.#.#./.....",".###./.###./...../.#.#./.....","#####/.###./...../.#.#./....."],"将":[".###./...../...../#...#/..#..",".###./.#.#./...../#...#/..#..",".###./##.##/...../#...#/..#.."],"官":[".#.#./.###./...../..#../.....",".#.#./.###./.#.#./..#../.....",".#.#./.###./##.##/..#../....."],"帝":["..#../#.#.#/...../.#.#./.....",".###./#.#.#/...../.#.#./.....",".###./#.#.#/#...#/.#.#./....."],"砲":[".###./..#../...../..#../..#..",".###./.###./...../..#../..#..","#####/.###./...../..#../..#.."],"剣":[".###./..#../...../..#../..#..",".###./..#../.#.#./..#../..#..",".###./#.#.#/.#.#./..#../..#.."],"盾":[".###./..#../...../..#../..#..",".###./..#../...../.###./..#..",".###./..#../#...#/.###./..#.."],"兵":["...../..#../.#.#./..#../.....","..#../..#../##.##/..#../..#..","...../.###./.#.#./.###./....."]};const trNames={king:'王',fighter:'闘',guard:'護',servant:'仕',soldier:'兵',core_2:'核'};return (()=>{const $=id=>document.getElementById(id),board=$('lcBoard'),actions=$('lcActions'),status=$('lcStatus'),hint=$('lcHint');const units={KING:['king','servant','guard','fighter'],KNIGHT:['knight','scholar','general','officer'],EMPEROR:['emperor','cannon','sword','shield']},names={...trNames,knight:'騎',scholar:'博',general:'将',officer:'官',emperor:'帝',cannon:'砲',sword:'剣',shield:'盾'};let picks=[],u={},cells=[],turn='white',phase='',sel=null,pool=[],score={},clock={},timeouts={},deadline=0,last=0,timer,mode='',dead={},stock={},round=1;const other=s=>s==='white'?'black':'white',top=i=>cells[i]?.at(-1),front=(i,s)=>s==='white'?i<15:i>=20,merge=i=>cells[i].length===2&&cells[i][0].side===top(i).side&&!top(i).storySuppress,suppress=i=>cells[i].length===2&&!merge(i),boost=s=>cells.some((a,i)=>a.length===2&&merge(i)&&top(i).side===s&&front(i,s)),pu=(i,p)=>p.k==='core_2'||(p.k==='knight'&&p.form>1)?0:Math.min(3-p.lv,boost(p.side)?2:Number(merge(i))+Number(front(i,p.side))),level=(i,p)=>p.k==='soldier'?(front(i,p.side)||boost(p.side)?2:merge(i)?1:0):p.lv-1+pu(i,p);const replayRangeCache=new Map();function ranges(i){chargeWork();let p=top(i),m=new Map();if(!p)return m;let l=level(i,p);const key=i+'|'+p.side+'|'+p.k+'|'+(p.form||0)+'|'+l+'|'+Number(merge(i));const prior=replayRangeCache.get(key);if(prior)return prior;(p.form===2?Array(3).fill('...../.###./.#.#./.###./.....'):p.form===3?Array(3).fill('.#.#./##.##/...../.#.#./.....'):patterns[names[p.k]]||[]).forEach((pat,t)=>pat.replaceAll('/','').split('').forEach((v,j)=>{if(v!=='#')return;let x=i%5+j%5-2,y=Math.floor(i/5)+(Math.floor(j/5)-2)*(p.side==='white'?1:-1);if(x<0||x>=5||y<0||y>=7)return;let n=y*5+x,e=m.get(n)||{tier:t,active:false};if(t===l||(p.k==='soldier'&&l===2&&merge(i)&&t===1))e.active=true;m.set(n,e)}));if(replayRangeCache.size<12000)replayRangeCache.set(key,m);return m}function btn(t,fn,disabled=false){let b=document.createElement('button');b.className='db-btn';b.textContent=t;b.disabled=disabled;b.onclick=()=>{if(checkInputTime())fn()};actions.append(b)}const LIMIT=25;const bossKinds=['cannon'];const initialLayout=[[2,'soldier','black'],[6,'soldier','black'],[7,'cannon','black'],[8,'soldier','black'],[26,'soldier','white'],[27,'knight','white'],[28,'soldier','white'],[32,'soldier','white']];let placementPick=null;let cpuTimer=null,introTimer=null,patrol=1,endingReason='',cpuNote='',reinforcement=false,animating=false,actionEpoch=0;
async function perform(a,b,kind,commit,options={}){if(animating||phase!=='play')return false;animating=true;const epoch=actionEpoch;document.body.classList.add('mission-animating');try{const play=()=>window.ZaamdBattleEffects.play(board,a,b,kind,top(a)?.side||turn,options);if(window.ZaamdPilotDialogue)await window.ZaamdPilotDialogue.run(board,top(a),kind,options,false,()=>epoch===actionEpoch&&phase==='play',play);else await play()}catch(e){console.warn('Battle animation unavailable',e)}finally{if(epoch===actionEpoch){animating=false;document.body.classList.remove('mission-animating')}}if(epoch!==actionEpoch||phase!=='play')return false;commit();return true}
function syncBattleSE(){const on=window.ZaamdBattleSound.isEnabled();for(const id of ['introBattleSE','battleSE']){const el=$(id);el.textContent='戦闘SE '+(on?'ON':'OFF');el.setAttribute('aria-pressed',String(on))}}for(const id of ['introBattleSE','battleSE'])$(id).onclick=()=>{const audio=window.ZaamdBattleSound;audio.setEnabled(!audio.isEnabled());syncBattleSE();if(audio.isEnabled()){audio.unlock().then(()=>audio.play('select'))}};syncBattleSE();window.ZaamdPilotDialogue?.bind(['introDialogue','missionDialogue']);
function setup(){document.querySelectorAll('.mission-story').forEach(e=>e.remove());window.ZaamdBattleSound.unlock();audio.volume=.24;window.ZaamdPilotDialogue?.cancel();actionEpoch++;animating=false;document.body.classList.remove('mission-animating');clearTimeout(cpuTimer);clearTimeout(introTimer);clearInterval(timer);cpuTimer=null;document.querySelectorAll('.lc-result').forEach(e=>e.remove());$('missionIntro').hidden=true;$('lcPage').hidden=false;phase='play';turn='white';sel=null;mode='';reviveChoice=null;round=1;patrol=1;reinforcement=false;endingReason='';cpuNote='';u={white:'KNIGHT',black:'EMPEROR'};cells=Array.from({length:35},()=>[]);for(const [i,k,side] of initialLayout)cells[i]=[piece(k,side)];dead={white:[],black:[]};stock={white:0,black:0};score={white:0,black:0};clock={white:900,black:900};timeouts={white:0,black:0};musicSwitch('battle');phase='play';render()}
let introAudio=null,introSoundOn=false;
function introTick(){if(!introSoundOn||!introAudio||introAudio.state!=='running')return;try{const now=introAudio.currentTime,o=introAudio.createOscillator(),g=introAudio.createGain();o.type='triangle';o.frequency.setValueAtTime(840,now);o.frequency.exponentialRampToValueAtTime(480,now+.028);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.035,now+.004);g.gain.exponentialRampToValueAtTime(.0001,now+.035);o.connect(g);g.connect(introAudio.destination);o.start(now);o.stop(now+.04);o.onended=()=>{o.disconnect();g.disconnect()}}catch(e){}}
function intro(){const groups=[['アーキン達を逃がしたブル。','砲との戦いは免れない。'],['騎を使って生き延びろ。','砲を倒すか、','騎を倒されずに25ターン','時間を稼げ。','幸運を祈る。']];const target=$('missionNarration'),skip=$('introSkip'),sound=$('introSound'),read=$('introRead'),start=$('missionStart');let entries=[],i=0,j=0,finished=false,started=false,starting=false,wantSound=true;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;function showAll(){if(!started)return;clearTimeout(introTimer);for(const e of entries)e.el.textContent=e.text;finished=true;skip.disabled=true;target.style.cursor='default';start.hidden=false}function tick(){if(finished||$('missionIntro').hidden)return;const e=entries[i];if(!e){showAll();return}const ch=e.chars[j++];e.el.textContent+=ch;if(!'、。　'.includes(ch))introTick();if(j>=e.chars.length){j=0;i++;introTimer=setTimeout(tick,i===entries.length?100:e.last?340:100)}else introTimer=setTimeout(tick,37)}function startText(){clearTimeout(introTimer);target.replaceChildren();entries=[];i=0;j=0;finished=false;started=true;target.hidden=false;read.hidden=true;$('introSoundNotice').hidden=true;skip.disabled=false;target.style.cursor='pointer';for(const group of groups){const p=document.createElement('p');group.forEach((line,n)=>{const el=document.createElement('span');p.append(el);entries.push({el,text:line,chars:Array.from(line),last:n===group.length-1})});target.append(p)}if(reduced)showAll();else introTimer=setTimeout(tick,100)}
function syncSound(){sound.textContent=wantSound?'文字音 ON':'文字音 OFF';sound.setAttribute('aria-pressed',String(wantSound))}
async function enableAudio(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('unavailable');introAudio??=new C();await introAudio.resume();introSoundOn=wantSound&&introAudio.state==='running';if(wantSound&&!introSoundOn)throw Error('blocked')}catch(e){introSoundOn=false;wantSound=false;syncSound()}}
target.onclick=showAll;skip.onclick=showAll;sound.onclick=async()=>{wantSound=!wantSound;introSoundOn=false;syncSound();if(wantSound&&started)await enableAudio()};read.onclick=async()=>{if(starting||started)return;starting=true;read.disabled=true;if(wantSound)await Promise.race([enableAudio(),new Promise(resolve=>setTimeout(resolve,500))]);startText();starting=false};start.onclick=setup;syncSound()}
function piece(k,s){return {k,side:s,original:s,lv:1}}function checkInputTime(){return !animating&&(phase==='end'||(phase==='play'&&turn==='white'))}function updateStatus(){ $('lcBlack').textContent='CPU / EMPEROR　兵投入 '+stock.black;$('lcWhite').textContent='PLAYER / KNIGHT　兵投入 '+stock.white;status.textContent=phase==='end'?(endingReason||'終了'):(phase==='story'||phase==='finale')?'MISSION 05':'MISSION 05　残り '+Math.max(0,LIMIT-round+1)+' 手 ｜ '+(turn==='white'?'あなたの手番':'CPU 行動中…');board.setAttribute('data-thinking',phase==='play'&&turn==='black'?'1':'0');hint.textContent=cpuNote; } function render(){document.body.classList.toggle('lc-match',true);$('lcBlack').hidden=$('lcWhite').hidden=$('lcBlackActions').hidden=!document.body.classList.contains('lc-match');updateStatus();board.replaceChildren();actions.replaceChildren();$('lcBlackActions').replaceChildren();let m=phase==='play'&&sel!==null?ranges(sel):new Map();cells.forEach((a,i)=>{let b=document.createElement('button'),p=top(i),e=m.get(i);b.className=(front(i,'white')?'front ':'')+(sel===i&&phase==='play'?'selected':'');if(e){let o=document.createElement('span');o.className='tr-range '+(e.active?'active':'future');o.style.setProperty('--range-color',['#40c4ff','#ffd740','#ff5252'][e.tier]);if(e.active)o.classList.add(!p?'move':p.side===top(sel).side?'merge':'enemy');b.append(o)}if(p){let im=document.createElement('img');im.src='assets/pieces/'+p.side+'_'+p.k+(p.k==='knight'&&p.form>1?'_'+p.form:'')+'.png';im.className=p.side;if(p.faceUp)im.style.transform='rotate(0deg)';im.alt=names[p.k];b.append(im);appendPieceCrown(b,p,true);let t=document.createElement('small');t.className='tr-stack-label';for(let q of a.slice().reverse()){let line=document.createElement('span');line.textContent=(a.length===2?(q===p?'上：':'下：'):'')+names[q.k]+(q.k==='soldier'||q.k==='core_2'?'':' Lv'+q.lv+(q===p&&pu(i,q)?' / Pu'+pu(i,q):''));if(a.length===2&&q!==p)appendPieceCrown(line,q);t.append(line)}b.append(t);if(a.length===2){b.classList.add(merge(i)?'tr-merged':'tr-suppressed');let tag=document.createElement('span');tag.className='tr-state';tag.textContent=merge(i)?'合流':'制圧';b.append(tag)}}b.onclick=()=>{if(checkInputTime())tap(i)};board.append(b)});if(phase==='play'&&turn==='black')return;if(phase==='play'){if(mode){if(mode==='兵投入'){hint.textContent='自陣側4列の空きマスを選んでください。';for(let i=15;i<35;i++)if(!top(i))board.children[i].classList.add('inrange')}btn('選択中：'+mode,()=>{},true);if(!['加速2','連射2'].includes(mode))btn('取消',()=>{mode='';reviveChoice=null;render()});return}if(sel!==null&&top(sel)?.side===turn){let p=top(sel);if(p.k==='knight')for(let n of [1,2,3])if(n!==(p.form||1))btn('変形 '+n,()=>{const a=sel;perform(a,a,'transform',()=>{top(a).form=n;end()},{form:n,image:'assets/pieces/'+p.side+'_knight'+(n>1?'_'+n:'')+'.png'})});if(p.k==='emperor'&&[...ranges(sel)].some(([i,e])=>e.active&&!top(i)))btn('加速',()=>{mode='加速1';render()});if(p.k==='king'&&firstShots(sel).length)btn('連射',()=>{mode='連射1';render()});if(p.k==='core_2'&&cells[sel].length===1){if(score[other(turn)]+1.5<3&&cells.some(a=>a.some(q=>q.side===turn&&!['soldier','core_2'].includes(q.k)&&q.lv<3)))btn('核：Lv3',()=>{mode='核Lv3';render()});if(dead[turn].some(q=>score[other(turn)]+1.5-(['king','knight','emperor'].includes(q.k)?1.5:0)<3))btn('核：復活',()=>{mode='核復活';render();actionsForRevive()})}}if(stock[turn]>0&&cells.some((a,i)=>!a.length&&(turn==='white'?i>=15:i<20)))btn('兵投入 '+stock[turn],()=>{mode='兵投入';sel=null;render()});if(sel!==null&&top(sel)?.side===turn&&suppress(sel))btn('制圧破壊',()=>{const a=sel;perform(a,a,'destroy',()=>{kill(cells[a].shift());up(top(a));end()})});btn('投了',()=>{if(confirm('投了しますか？'))finish(other(turn),'投了')})}}function shots(a){return [...ranges(a)].filter(([i,e])=>e.active&&top(i)&&top(i).side!==turn&&!ranges(i).get(a)?.active).map(([i])=>i)}function firstShots(a){return shots(a).filter(i=>{let p=top(a),lv=p.lv,q=cells[i].pop();p.lv=Math.min(3,lv+1);let ok=shots(a).length>0;p.lv=lv;cells[i].push(q);return ok})}let reviveChoice=null;function actionsForRevive(){let target=turn==='black'?$('lcBlackActions'):actions;target.replaceChildren();dead[turn].forEach((p,j)=>{if(score[other(turn)]+1.5-(['king','knight','emperor'].includes(p.k)?1.5:0)<3)btn(names[p.k]+' Lv'+p.lv,()=>{reviveChoice=j;target.replaceChildren();btn('復活先を選択',()=>{},true);btn('取消',()=>{mode='';reviveChoice=null;render()})})});btn('取消',()=>{mode='';reviveChoice=null;render()})}function tap(i){if(phase!=='play'||turn!=='white')return;let p=top(i);if(p&&!mode&&sel!==i)window.ZaamdBattleSound.play('select');if(mode){let a=sel;if(mode.startsWith('加速')){if(p||!ranges(a).get(i)?.active)return;depart(a,i);if(crownWinner()){end();return}if(mode==='加速1'&&[...ranges(i)].some(([j,e])=>e.active&&!top(j))){sel=i;mode='加速2';render()}else end();return}if(mode.startsWith('連射')){if(!(mode==='連射1'?firstShots(a):shots(a)).includes(i))return;kill(cells[i].pop());up(top(a));if(mode==='連射1'&&!crownWinner()){mode='連射2';render()}else end();return}if(mode==='核Lv3'){let candidates=cells[i].filter(q=>q.side===turn&&!['soldier','core_2'].includes(q.k)&&q.lv<3);if(!candidates.length)return;let activate=q=>{kill(cells[a].pop());q.lv=3;end()};if(candidates.length===1)activate(candidates[0]);else{let target=turn==='black'?$('lcBlackActions'):actions;target.replaceChildren();for(let q of candidates)btn(names[q.k]+' Lv'+q.lv+' → Lv3',()=>activate(q))}return}if(mode==='核復活'){if(reviveChoice===null||(turn==='white'?i<15:i>=20)||cells[i].length>1||(p&&p.side!==turn))return;let q=dead[turn].splice(reviveChoice,1)[0];kill(cells[a].pop());if(['king','knight','emperor'].includes(q.k)&&q.side===q.original)score[other(turn)]=Math.max(0,score[other(turn)]-1.5);cells[i].push({...q,side:q.original,form:1});reviveChoice=null;end();return}if(mode==='兵投入'){if(p||(turn==='white'?i<15:i>=20))return;window.ZaamdBattleSound.play('deploy');cells[i].push(piece('soldier',turn));stock[turn]--;end();return}}if(sel!==null&&top(sel)?.side===turn&&ranges(sel).get(i)?.active){let from=sel;if(!p){perform(from,i,'move',()=>{depart(from,i);end()});return}if(p.side===turn&&cells[i].length===1){actions.replaceChildren();$('lcBlackActions').replaceChildren();btn('合流',()=>perform(from,i,'merge',()=>{depart(from,i);end()}));btn('取消',render);return}if(p.side!==turn){actions.replaceChildren();$('lcBlackActions').replaceChildren();btn('格闘',()=>attack(from,i,'melee'));let clash=ranges(i).get(from)?.active;btn(clash?'拮抗':'射撃',()=>attack(from,i,'shoot'),clash);btn('制圧',()=>attack(from,i,'suppress'),cells[i].length>1);btn('取消',render);return}}if(p){sel=sel===i?null:i;render()}else if(sel!==null){sel=null;render()}}function depart(a,b){let p=top(a);if(suppress(a)&&cells[a][0].k!=='soldier'&&cells[a][0].k!=='core_2'&&u.white!==u.black){let q=cells[a][0];if(['king','knight','emperor'].includes(q.k)){if(q.side===q.original)score[p.side]+=1.5;else if(p.side===q.original)score[q.side]=Math.max(0,score[q.side]-1.5)}q.side=p.side;}cells[b].push(cells[a].pop())}function up(p){if(p.k!=='soldier'&&p.k!=='core_2')p.lv=Math.min(3,p.lv+1)}function kill(p){if(p.k==='soldier')stock[other(p.side)]++;else if(p.k!=='core_2')dead[p.original].push({...p,side:p.original});if(p.k==='core_2'||(['king','knight','emperor'].includes(p.k)&&p.side===p.original))score[other(p.side)]+=1.5}function attack(a,b,kind){return perform(a,b,kind,()=>{if(kind!=='suppress'){kill(cells[b].pop());up(top(a))}if(kind!=='shoot')depart(a,b);end()})}function crownWinner(){return !alliesAlive()?'black':bossesRemaining()===0?'white':null}function hasAction(s){if(stock[s]>0&&cells.some((a,i)=>!a.length&&(s==='white'?i>=15:i<20)))return true;return cells.some((a,i)=>{const p=top(i);if(!p||p.side!==s)return false;if(p.k==='core_2'){if(a.length!==1)return false;const canLv=score[other(s)]+1.5<3&&cells.some(v=>v.some(q=>q.side===s&&!['soldier','core_2'].includes(q.k)&&q.lv<3));const canRevive=dead[s].some(q=>score[other(s)]+1.5-(['king','knight','emperor'].includes(q.k)?1.5:0)<3);return canLv||canRevive}if(suppress(i)||p.k==='knight')return true;return [...ranges(i)].some(([j,e])=>e.active&&(!top(j)||top(j).side!==s||cells[j].length===1))})}
const cast={knight:['ブル','knight'],cannon:['砲','cannon'],shield:['盾','shield'],scholar:['オース','scholar'],officer:['ギル','officer'],fighter:['アーツ','fighter'],king:['アーキン','king'],servant:['レイ','attendant'],guard:['ジェイク','guard']};
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function storyLine(key,line,epoch,drop){
 if(epoch!==actionEpoch)return;
 if(drop){const [i,k]=drop;cells[i].push(piece(k,'white'));render();const image=board.children[i]?.querySelector('img');if(image&&!matchMedia('(prefers-reduced-motion: reduce)').matches)image.animate([{transform:'translateY(-110px) scale(1.25)',opacity:0},{transform:'translateY(0) scale(1)',opacity:1}],{duration:450,easing:'ease-in'});window.ZaamdBattleSound.play('deploy');await delay(460);if(epoch!==actionEpoch)return;}
 const panel=document.createElement('div');panel.className='mission-story';panel.setAttribute('role','dialog');const info=cast[key];if(info){const img=document.createElement('img');img.src='assets/pilots/'+info[1]+'.webp';img.alt='';panel.append(img)}
 const content=document.createElement('div');const name=document.createElement('strong');name.textContent=info?info[0]:'';const words=document.createElement('p');const next=document.createElement('button');next.className='db-btn';next.textContent='次へ ▶';content.append(name,words,next);panel.append(content);document.body.append(panel);
 await new Promise(resolve=>{let i=0,complete=false,t;const chars=Array.from(line);function fill(){clearTimeout(t);words.textContent=line;complete=true}function close(){clearTimeout(t);panel.remove();resolve()}function tick(){if(epoch!==actionEpoch){close();return}if(i>=chars.length){complete=true;return}words.textContent+=chars[i++];t=setTimeout(tick,34)}next.onclick=()=>{if(!complete)fill();else close()};if(window.ZaamdBattleSound.isEnabled())window.ZaamdBattleSound.play('pilot_type');if(matchMedia('(prefers-reduced-motion: reduce)').matches)fill();else tick()});
}
async function finaleMotion(i,frames,sound,e,ms=340){
 if(e!==actionEpoch)return false;const img=board.children[i]?.querySelector('img');
 window.ZaamdBattleSound.play(sound);
 if(img&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&img.animate){try{await img.animate(frames,{duration:ms,easing:'ease-in-out',fill:'forwards'}).finished}catch{}}
 else await delay(50);
 return e===actionEpoch
}
function knightIndex(){return cells.findIndex(a=>a.some(p=>p.k==='knight'&&p.original==='white'&&p.side==='white'))}
function alliesAlive(){return knightIndex()>=0}
async function victory(reason){
 if(phase==='finale'||phase==='end')return;
 phase='finale';sel=null;mode='';clearTimeout(cpuTimer);const e=actionEpoch;
 const i=knightIndex();if(i<0){finish('black','騎を失った');return}
 const knight=cells[i].find(p=>p.k==='knight'&&p.original==='white'&&p.side==='white');
 await storyLine('knight','そろそろ頃合だな……。',e);if(e!==actionEpoch)return;
 // Display the escaping knight in its current form even if it was below another piece.
 const rest=cells[i].filter(p=>p!==knight);cells[i]=[knight];render();
 if(!await finaleMotion(i,[{transform:'translateX(0)',opacity:1},{transform:'translateX(120vw)',opacity:0}],'move',e,550))return;
 cells[i]=rest;render();
 await storyLine('cannon','キー！！ナンダトイウンダ！！',e);if(e!==actionEpoch)return;
 await storyLine(null,'つづく。',e);if(e===actionEpoch)finish('white',reason)
}
function bossIndex(k){return cells.findIndex(a=>a.some(p=>p.k===k&&p.original==='black'&&p.side==='black'))}
function bossesRemaining(){return bossKinds.filter(k=>bossIndex(k)>=0).length}
function cpuCandidates(){const options=[];for(let i=0;i<35;i++){const p=top(i);if(p?.side!=='black')continue;if(suppress(i)&&cells[i][0].side==='white')options.push({i,j:i,kind:'destroy'});if(p.k==='knight')for(const form of [1,2,3])if(form!==(p.form||1))options.push({i,j:i,kind:'transform',form});
 for(const [j,e] of ranges(i)){if(!e.active)continue;const q=top(j);if(!q)options.push({i,j,kind:'move'});else if(q.side==='black'){if(cells[j].length===1)options.push({i,j,kind:'merge'})}else{options.push({i,j,kind:'melee'});if(!ranges(j).get(i)?.active)options.push({i,j,kind:'shoot'});if(cells[j].length===1)options.push({i,j,kind:'suppress'})}}}
 if(stock.black>0)for(let j=0;j<20;j++)if(!top(j))options.push({i:j,j,kind:'deploy'});
 return options}
function cpuApply({i,j,kind,form}){if(kind==='deploy'){cells[j].push(piece('soldier','black'));stock.black--;return}if(kind==='transform'){top(i).form=form;return}if(kind==='destroy'){kill(cells[i].shift());up(top(i));return}if(kind==='melee'||kind==='shoot'){kill(cells[j].pop());up(top(i))}if(kind!=='shoot')depart(i,j)}
// Preserve the cannon while pursuing the player's knight.
function bossInImmediateDanger(k){
 const g=bossIndex(k);if(g<0)return false;
 if(top(g)?.side==='white')return true; // suppression destruction or capture on departure
 const exposed=top(g)?.k===k&&top(g).side==='black';
 if(exposed&&cells.some((a,i)=>top(i)?.side==='white'&&ranges(i).get(g)?.active))return true;
 // King's legal two-shot sequence can also expose and destroy a covered general.
 const previous=turn;turn='white';
 try{for(let i=0;i<35;i++){const p=top(i);if(p?.side!=='white'||p.k!=='king')continue;
 for(const j of firstShots(i)){const victim=cells[j].pop(),lv=p.lv;up(p);
 let danger=false;try{danger=top(g)?.k===k&&top(g).side==='black'&&shots(i).includes(g)}
 finally{p.lv=lv;cells[j].push(victim)}
 if(danger)return true;
 }}return false}finally{turn=previous}
}
function bossesInImmediateDanger(){return bossKinds.filter(bossInImmediateDanger).length}
// Compare actual board outcomes, never award points for a type of move.
function tacticalSnapshot(){return JSON.stringify({cells,stock,score,dead})}
function tacticalRestore(state){({cells,stock,score,dead}=JSON.parse(state))}
function tacticalMap(){
 const white=[],black=[],whiteRange=new Set(),blackRange=new Set();
 for(let i=0;i<35;i++){const p=top(i);if(!p)continue;
 const entry={i,p,range:new Set([...ranges(i)].filter(([,e])=>e.active).map(([j])=>j))};
 const own=p.side==='white'?white:black,union=p.side==='white'?whiteRange:blackRange;own.push(entry);for(const j of entry.range)union.add(j)}
 return {white,black,whiteRange,blackRange}
}
function tacticalThreats(map){
 const safe=map.black.filter(a=>!map.whiteRange.has(a.i));
 const targets=map.white.filter(w=>safe.some(a=>a.range.has(w.i)));
 const majorTargets=targets.filter(w=>w.p.k!=='soldier');
 const bosses=safe.filter(a=>bossKinds.includes(a.p.k));
 const target=knightIndex();return [Number(safe.some(a=>a.range.has(target))),majorTargets.length,targets.length,bosses.filter(a=>a.range.has(target)).length];
}
function tacticalPieces(side){return cells.flat().filter(p=>p.side===side)}
function tacticalReplies(){
 const out=[];
 for(let i=0;i<35;i++){const p=top(i);if(p?.side!=='white')continue;
 if(suppress(i))out.push({i,j:i,kind:'destroy'});
 for(const [j,e] of ranges(i)){if(!e.active)continue;const q=top(j);
 if(!q)out.push({i,j,kind:'move'});
 else if(q.side==='white'){if(cells[j].length===1)out.push({i,j,kind:'merge'})}
 else {out.push({i,j,kind:'melee'});if(!ranges(j).get(i)?.active)out.push({i,j,kind:'shoot'});if(cells[j].length===1)out.push({i,j,kind:'suppress'})}}
 if(p.k==='knight')for(const form of [1,2,3])if(form!==(p.form||1))out.push({i,j:i,kind:'transform',form});
 if(p.k==='king'){const previous=turn;turn='white';try{
 for(const j of firstShots(i)){const v=cells[j].pop(),lv=p.lv;up(p);
 try{if(bossesRemaining()===0||!alliesAlive())out.push({i,j,kind:'shoot'});else for(const k of shots(i))out.push({i,j,k,kind:'burst'})}
 finally{p.lv=lv;cells[j].push(v)}}
 }finally{turn=previous}}
 }
 if(stock.white>0)for(let j=15;j<35;j++)if(!top(j))out.push({j,kind:'deploy'});
 return out
}
function tacticalApply(m){if(m.kind==='deploy'){cells[m.j].push(piece('soldier','white'));stock.white--;return}
 if(m.kind==='burst'){cpuApply({...m,kind:'shoot'});if(bossesRemaining()>0&&alliesAlive())cpuApply({i:m.i,j:m.k,kind:'shoot'});return}
 cpuApply(m)
}
function tacticalCompare(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i]?1:-1;return 0}
function tacticalOutcome(){
 const map=tacticalMap(),black=tacticalPieces('black'),white=tacticalPieces('white');
 // Count both deployed soldiers and available reserves, not fixed rewards for actions.
 const blackSoldiers=black.filter(p=>p.k==='soldier').length+stock.black;
 const whiteSoldiers=white.filter(p=>p.k==='soldier').length+stock.white;
 const cannon=cells.flat().find(p=>p.k==='cannon'&&p.original==='black'&&p.side==='black');
 return [Number(!alliesAlive()),bossesRemaining(),blackSoldiers-whiteSoldiers,cannon?.lv||0,...tacticalThreats(map),black.length-white.length,map.blackRange.size-map.whiteRange.size];
}
// Find a genuinely safe attacking position reachable in future moves.
// BFS traverses only empty squares outside the whole opposing action range.
function tacticalDistance(map){
 let best=36,majorBest=36;
 for(const a of map.black){const original=cells[a.i],moving=original.at(-1);if(!moving)continue;
 const queue=[[a.i,0]],seen=new Set([a.i]);let found=36;
 while(queue.length){const [i,n]=queue.shift();if(n>=Math.min(found,5))continue;
 const old=cells[i];if(i!==a.i){cells[a.i]=original.slice(0,-1);cells[i]=[moving]}
 try{
 const active=[...ranges(i)].filter(([,e])=>e.active).map(([j])=>j);
 const enemyMap=tacticalMap();
 if(!enemyMap.whiteRange.has(i)&&active.includes(knightIndex())){found=n;continue}
 for(const j of active)if(!seen.has(j)&&!cells[j].length&&!enemyMap.whiteRange.has(j)){seen.add(j);queue.push([j,n+1])}
 }finally{if(i!==a.i){cells[i]=old;cells[a.i]=original}}
 }
 best=Math.min(best,found);if(bossKinds.includes(moving.k))majorBest=Math.min(majorBest,found)
 }
 return [-best,-majorBest]
}

function formationMetrics(map){
 const k=knightIndex(), cannon=bossIndex('cannon');
 if(k<0||cannon<0)return [0,0,0,0,0,0];
 const distance=(a,b)=>Math.max(Math.abs(a%5-b%5),Math.abs(Math.floor(a/5)-Math.floor(b/5)));
 // Evaluate every possible next form without moving the knight.
 // This is a threat envelope, not a claim that transformation+move is one turn.
 const knight=cells[k].find(p=>p.k==='knight'&&p.side==='white');
 const old=knight.form, envelope=new Set();
 try{if(top(k)===knight)for(const form of [1,2,3]){knight.form=form;for(const [j,e] of ranges(k))if(e.active)envelope.add(j)}}
 finally{if(old===undefined)delete knight.form;else knight.form=old}
 const safe=map.black.filter(a=>!map.whiteRange.has(a.i));
 const soldiers=safe.filter(a=>a.p.k==='soldier');
 const cover=new Set(soldiers.flatMap(a=>[...a.range]));
 const safeCannon=!map.whiteRange.has(cannon)&&!envelope.has(cannon);
 const escapes=top(k)===knight?[...ranges(k)].filter(([j,e])=>e.active&&(!top(j)||top(j).side==='white'&&cells[j].length===1)).map(([j])=>j):[];
 const escapeCovered=escapes.filter(j=>safe.some(a=>a.range.has(j))).length;
 const forward=soldiers.filter(a=>Math.floor(a.i/5)>=4&&cells[a.i].length===2&&cells[a.i].every(p=>p.side==='black')&&a.range.size>=5).length;
 const supports=soldiers.filter(a=>a.range.has(cannon)||safe.some(b=>b.i!==a.i&&a.range.has(b.i))).length;
 const nearby=[...cover].filter(j=>distance(j,k)<=2).length;
 return [Number(safeCannon),escapeCovered-escapes.length,forward,supports,nearby,cover.size];
}

function canFinishKnight(){
   const k=knightIndex();if(k<0)return true;if(!bossesRemaining())return false;
   const saved=tacticalSnapshot();
   try{for(const m of cpuCandidates()){
    if(m.i!==k&&m.j!==k)continue;
    if(m.kind==='deploy'||m.kind==='transform')continue;
    tacticalRestore(saved);cpuApply(m);if(!alliesAlive())return true;
   }return false}finally{tacticalRestore(saved)}
  }

function cpuChoose(){
 const initial=tacticalSnapshot(),options=cpuCandidates();let best=null,bestKey=null;
 try{for(const m of options){
 tacticalRestore(initial);cpuApply(m);
 const after=tacticalSnapshot(),map=tacticalMap(),own=tacticalOutcome();
 if(!alliesAlive())return m;
 const danger=bossesInImmediateDanger();
 const safe=tacticalThreats(map);
 const replies=tacticalReplies();let worst=null,replyCount=0,winningReplies=0,worstSoldierLoss=0;const totalAfter=cells.flat().filter(p=>p.side==='black'&&p.k==='soldier').length+stock.black;
 for(const reply of replies){tacticalRestore(after);tacticalApply(reply);
 const result=tacticalOutcome();if(!worst||tacticalCompare(result,worst)<0)worst=result;
 replyCount++;
 worstSoldierLoss=Math.max(worstSoldierLoss,totalAfter-(cells.flat().filter(p=>p.side==='black'&&p.k==='soldier').length+stock.black));
 if(round<LIMIT&&result[1]>0&&canFinishKnight())winningReplies++;
 if(result[1]===0)break;
 }
 tacticalRestore(after);
 const remaining=worst||own,actual=tacticalMap();
 const exposed=actual.black.filter(p=>actual.whiteRange.has(p.i)).length;
 const destination=m.kind==='shoot'||m.kind==='destroy'?m.i:m.j;
 // Compare exchanges after the opponent's strongest reply; a safe capture may both
 // expand the cannon's range through leveling and earn a deployable soldier.
 const f=formationMetrics(actual);const pressure=replyCount?Math.floor(1000*winningReplies/replyCount):0;const key=[-danger,remaining[1],Number(pressure===1000),-worstSoldierLoss,pressure,remaining[2],own[2],remaining[3],own[3],...safe,...f,...tacticalDistance(actual),...remaining.slice(4),own[8],own[9],Number(!actual.whiteRange.has(destination)),-exposed];
 if(!bestKey||tacticalCompare(key,bestKey)>0){best=m;bestKey=key}
 }}finally{tacticalRestore(initial)}
 return best
}
function cpuAct(){if(phase!=='play'||turn!=='black'||animating)return;const m=cpuChoose();board.setAttribute('data-thinking','0');status.textContent='MISSION 05　残り '+Math.max(0,LIMIT-round+1)+' 手 ｜ CPU 行動中…';if(!m){cpuNote='CPU 待機';end();return}if(m.kind==='deploy'){cpuNote='兵：投入';window.ZaamdBattleSound.play('deploy');cpuApply(m);end();return}cpuNote=names[top(m.i).k]+'：'+({destroy:'制圧破壊',melee:'格闘',shoot:'射撃',move:'移動',merge:'合流',suppress:'制圧',transform:'変形 '+(['','壱式','弐式','参式'][m.form]||'')})[m.kind];perform(m.i,m.j,m.kind,()=>{cpuApply(m);end()},m.kind==='transform'?{form:m.form,image:'assets/pieces/black_knight'+(m.form>1?'_'+m.form:'')+'.png'}:{})}
function end(){
 mode='';reviveChoice=null;
 if(!alliesAlive()){finish('black','騎を失った');return}
 if(bossesRemaining()===0){victory('砲を倒した');return}
 if(turn==='white'){turn='black';sel=null;render();clearTimeout(cpuTimer);cpuTimer=setTimeout(cpuAct,500);return}
 if(round>=LIMIT){victory('25ターン生存した');return}
 round++;turn='white';sel=null;render()
}
function finish(w,why){clearTimeout(cpuTimer);if(w==='white')progressWrite('mission05');phase='end';sel=null;endingReason=(w==='white'?'MISSION CLEAR':'MISSION FAILED')+' ｜ '+why;render();status.textContent=endingReason;actions.replaceChildren();const result=document.createElement('div');result.className='lc-result';result.setAttribute('role','dialog');result.setAttribute('aria-label','ミッション結果');const panel=document.createElement('div');panel.className='lc-result-side '+(w==='white'?'won':'lost');const title=document.createElement('strong');title.textContent=w==='white'?'CLEAR':'FAILED';const reason=document.createElement('small');reason.textContent=why+' ｜ '+round+' / '+LIMIT+' 手';const retry=document.createElement('button');retry.className='db-btn';retry.textContent='もう一度挑戦';retry.onclick=()=>{result.remove();setup()};const close=document.createElement('button');close.className='db-btn';close.textContent='盤面を確認';close.onclick=()=>result.remove();const link=document.createElement('a');link.className='db-btn';link.href='index.html#training';link.textContent='TRAINING MENU';panel.append(title,reason);const canContinue=w==='white'&&progressRead('mission05');if(canContinue){const next=document.createElement('a');next.className='db-btn mission-continue';next.href='mission06.html?v=continue07';next.textContent='続きをプレイ ▶ MISSION 06　四天王の試験';panel.append(next)}else if(w==='white'){const notice=document.createElement('small');notice.textContent='クリア情報を保存できません。ブラウザの保存設定をご確認ください。';panel.append(notice)}panel.append(retry,close,link);result.append(panel);document.body.append(result);if(canContinue)btn('続きをプレイ ▶ MISSION 06　四天王の試験',()=>{location.href='mission06.html?v=continue07'});btn('再挑戦',setup)}
$('lcBack').onclick=()=>{if((phase==='play'||phase==='finale')&&!confirm('ミッションを終了しますか？'))return;window.ZaamdPilotDialogue?.cancel();actionEpoch++;clearTimeout(cpuTimer);location.href='index.html#training'};window.addEventListener('pagehide',()=>{clearTimeout(cpuTimer);clearTimeout(introTimer)});perform=(a,b,kind,commit)=>{if(animating||phase!=='play')return false;commit();return true};
let replayWinner=null;
finish=(w,why)=>{clearTimeout(cpuTimer);phase='end';sel=null;replayWinner=w;render()};
victory=()=>finish('white','victory');
setup();
return {state:()=>({phase,turn,round,winner:replayWinner,cells:JSON.parse(JSON.stringify(cells)),stock:{...stock},score:{...score},selection:sel,mode}),cpuAct,board,actions};})();
}
