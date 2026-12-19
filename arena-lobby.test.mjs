import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {withRefreshGuard,refreshGuardFrameScript} from './refresh-guard.mjs';
import {makeArenaPage,arenaHomeLink,arenaRewardBridge} from './arena-lobby.mjs';
import {rearHomePage,rearMissionPage,rearInfoPage,MISSION_FILES} from './rear-line-home.mjs';
import {makeGamerPreviewPage} from './friend-gamer-preview-page.mjs';
test('bottom home link and exactly two permanent arena options',()=>{
 const home=rearHomePage(readFileSync(new URL('./index.html',import.meta.url),'utf8'),'https://arena.example/rear-home',readFileSync(new URL('./sound.html',import.meta.url),'utf8'));
 const linked=arenaHomeLink(home,'https://arena.example/rear-home');
 const base=linked.match(/<base href="([^"]+)"/)?.[1];
 assert.equal(base,'https://dreixbefehl-collab.github.io/Zaamd-Web/');
 const href=linked.match(/<a class="db-btn db-open friend-open" href="([^"]+)"><h2>EXPECT Z ARENA<\/h2>/)?.[1];
 assert.equal(href,'https://arena.example/arena');
 assert.equal(new URL(href,base).href,'https://arena.example/arena');
 const page=makeArenaPage();assert.match(page,/勝敗を予想しろ！/);assert.match(page,/ひとりでCPU戦・GAMER育成/);assert.match(page,/開催中バトル観戦/);
 assert.match(page,/開催状況を更新/);
 assert.match(page,/<details id="arenaGuide"/);assert.match(page,/<details id="arenaRanking"/);assert.match(page,/現在のEXPECT所持数/);assert.match(page,/勝敗予想のキングになろう！/);assert.match(page,/1日合計50 CHIPまで/);assert.match(page,/10 CHIP返還<br>＋10 EXPECT/);assert.match(page,/10 EXPECT返還<br>＋10 EXPECT/);assert.match(page,/ポイントがなくても観戦/);assert.match(page,/NO CONTEST/);
 assert.ok(page.indexOf('id="arenaLive"')<page.indexOf('id="arenaGuide"'));
 assert.doesNotMatch(page,/<iframe[^>]+src=/);
 assert.doesNotMatch(page,/\/test-api\/|matchApi\(|setInterval\(/);
 assert.match(makeGamerPreviewPage({rewards:true,levels:true}),/zaamd\.gamer\.levels\.v3\./);
 assert.match(arenaRewardBridge(),/zaamd-pending-cpu-reward-v1/);
 assert.match(arenaRewardBridge(),/\/account-api\/cpuClear/);
});
test('menu opens only selected mode, accepts height messages only from own iframe, can return',async()=>{
 const page=makeArenaPage(),script=page.match(/<script>([\s\S]*?)<\/script>/)[1],nodes=new Map(),handlers={},confirms=[];
 const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,style:{},contentWindow:{},removeAttribute(k){delete this[k]}});return nodes.get(id)};
 const classes=new Set(),main={classList:{remove:k=>classes.delete(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}};
 const window={addEventListener:(k,f)=>handlers[k]=f},context={document:{addEventListener(){},getElementById:node,querySelector:sel=>{assert.equal(sel,'main');return main}},window,location:{origin:'https://arena.example'},URLSearchParams,confirm:message=>{confirms.push(message);return true},fetch:async()=>({ok:true,json:async()=>({active:true,id:'12345678-1234-1234-1234-123456789abc',kind:'ONLINE'})}),sessionStorage:{getItem:()=>null}};
 vm.runInNewContext(script,context);
 node('arenaLive').onclick();await new Promise(r=>setImmediate(r));assert.equal(node('arenaWatchLink').href,'/arena-intro#12345678-1234-1234-1234-123456789abc');assert.equal(node('arenaWatchPanel').hidden,false);assert.equal(node('arenaGuide').hidden,true);assert.equal(node('arenaRanking').hidden,true);assert.equal(node('practiceFrame').src,undefined);
 node('arenaBack').onclick();assert.equal(node('arenaMenu').hidden,false);assert.equal(node('arenaGuide').hidden,false);
 node('arenaSolo').onclick();assert.equal(node('practiceFrame').src,'/practice?reward=1');assert.equal(node('arenaHeading').hidden,true);assert.equal(node('arenaGuide').hidden,true);
 const frame=node('practiceFrame');handlers.message({origin:'https://other.example',source:frame.contentWindow,data:{type:'zaamd-practice-height',height:500}});assert.equal(frame.style.height,undefined);
 handlers.message({origin:'https://arena.example',source:frame.contentWindow,data:{type:'zaamd-practice-height',height:500}});assert.equal(frame.style.height,'500px');
 const phase=(origin,source,battle)=>handlers.message({origin,source,data:{type:'zaamd-practice-phase',battle}});
 phase('https://other.example',frame.contentWindow,true);phase('https://arena.example',{},true);assert.equal(classes.has('arena-solo-battle'),false);
 phase('https://arena.example',frame.contentWindow,true);assert.equal(classes.has('arena-solo-battle'),true);phase('https://arena.example',frame.contentWindow,false);assert.equal(classes.has('arena-solo-battle'),false);
 node('arenaBack').onclick();assert.equal(frame.src,undefined);assert.equal(node('arenaMenu').hidden,false);assert.equal(node('arenaGuide').hidden,false);assert.equal(confirms.length,0);assert.equal(classes.has('arena-solo-battle'),false);
 node('arenaSolo').onclick();phase('https://arena.example',frame.contentWindow,true);assert.equal(classes.has('arena-solo-battle'),true);frame.contentWindow.zaamdArenaExitState=()=>({active:true,reward:false});node('arenaBack').onclick();assert.deepEqual(confirms,['対戦を中断しますか？']);assert.equal(frame.src,undefined);assert.equal(classes.has('arena-solo-battle'),false);
 node('arenaSolo').onclick();frame.contentWindow.zaamdArenaExitState=()=>({active:false,reward:true});node('arenaBack').onclick();assert.equal(frame.src,'/practice?reward=1');assert.equal(node('arenaBackStatus').hidden,false);assert.equal(confirms.length,1);
 frame.contentWindow.zaamdArenaExitState=()=>({active:false,reward:false});window.zaamdArenaRewardInFlight=()=>true;node('arenaBack').onclick();assert.equal(frame.src,'/practice?reward=1');window.zaamdArenaRewardInFlight=()=>false;node('arenaBack').onclick();assert.equal(frame.src,undefined);assert.equal(node('arenaBackStatus').hidden,true);assert.equal(confirms.length,1);
 assert.equal(typeof window.claimCpuReward,'function');assert.equal(window.hasPendingCpuReward(),false);
});

test('ranking is loaded on demand, refreshes only on request and displays current balance safely',async()=>{
 const html=makeArenaPage(),script=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>')),nodes=new Map(),requests=[];
 const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,style:{},contentWindow:{},replaceChildren(...items){this.children=items},removeAttribute(k){delete this[k]}});return nodes.get(id)};
 const context={document:{addEventListener(){},getElementById:node,createElement:tag=>({tag,textContent:''})},window:{addEventListener(){}},location:{origin:'https://arena.example'},URLSearchParams,sessionStorage:{getItem:()=>null},fetch:async(_,opts)=>{requests.push(JSON.parse(opts.body));return {ok:true,json:async()=>({top:[{rank:1,name:'<B>',expect:12}],self:{rank:1,expect:12}})}}};
 vm.runInNewContext(script,context);assert.equal(requests.length,0);
 node('arenaRanking').open=true;node('arenaRanking').ontoggle();await new Promise(r=>setImmediate(r));assert.deepEqual(requests,[{action:'ranking'}]);assert.equal(node('arenaRankRows').children[0].textContent,'<B> ｜ 12 EXPECT');assert.equal(node('arenaRankSelf').textContent,'あなた：12 EXPECT ｜ 1位');
 node('arenaRanking').ontoggle();assert.equal(requests.length,1);node('arenaRankRefresh').onclick();await new Promise(r=>setImmediate(r));assert.equal(requests.length,2);
});

test('CPU arena sync UI is isolated-gated and generated scripts compile',()=>{
 const normal=makeGamerPreviewPage({rewards:true,levels:true}),candidate=makeGamerPreviewPage({rewards:true,levels:true,arenaSync:true});
 assert.doesNotMatch(normal,/id="arenaCpuEntry"/);assert.match(candidate,/id="arenaCpuEntry"/);assert.match(candidate,/自動的に出場資格を獲得/);assert.match(candidate,/window\.zaamdArenaExitState=/);assert.doesNotMatch(candidate,/arenaCpuToggle|自動出場を有効にする|自動出場を停止/);assert.match(candidate,/function loadArenaEntry\(\)\{void syncArenaEntry\(\)\}/);assert.match(candidate,/if\(gamerServerUnits\[unit\]<4\)continue/);assert.match(candidate,/if\(!evidence.length\)continue/);
 for(const script of candidate.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script[1]);
});

test('all main navigation and mission continuations retain Worker origin despite static base',()=>{
 const origin='https://arena.example',read=file=>readFileSync(new URL('./'+file,import.meta.url),'utf8');
 const home=arenaHomeLink(rearHomePage(read('index.html'),origin+'/rear-home',read('sound.html')),origin+'/rear-home');
 for(const path of ['/arena','/player?rear=1','/test?rear=1','/test?online=1&amp;rear=1','/community?rear=1','/rear-info/news.html','/rear-info/sound.html',...MISSION_FILES.map(f=>'/rear-mission/'+f)])assert.ok(home.includes('href="'+origin+path),path);
 assert.ok(home.includes("location.href='"+origin+"/rear-mission/mission.html?v=continue1"));
 for(const file of MISSION_FILES){
  const html=rearMissionPage(read(file),origin+'/rear-mission/'+file);
  assert.ok(html.includes('href="'+origin+'/rear-home#training"'),file+' return anchor');
  assert.ok(html.includes("location.href='"+origin+"/rear-home#training'"),file+' return action');
  assert.doesNotMatch(html,/location\.href\s*=\s*['"](?:index|mission(?:0[2-8](?:win)?)?)\.html/,file+' relative assignment');
  if(file==='mission07.html')for(const next of ['mission08.html','mission08win.html'])assert.ok(html.includes(origin+'/rear-mission/'+next),next);
 }
 for(const file of ['news.html','sound.html']){
  const html=rearInfoPage(read(file),origin+'/rear-info/'+file);
  assert.ok(html.includes('href="'+origin+'/rear-home"'),file+' return');
 }
});

 test('refresh guard is idempotent and keeps ordinary page scroll available',()=>{const html='<html><head></head><body>game</body></html>',guarded=withRefreshGuard(html);assert.match(guarded,/html,body\{overscroll-behavior-y:none\}/);assert.equal(withRefreshGuard(guarded),guarded);assert.match(guarded,/<body>game<\/body>/);assert.doesNotMatch(guarded,/touch-action|preventDefault|overflow:hidden/)});
 test('arena restores its selected subpage on reload and clears it on explicit return',()=>{for(const view of ['solo','live']){const nodes=new Map(),changes=[],node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,style:{},contentWindow:{},removeAttribute(k){delete this[k]}});return nodes.get(id)},location={origin:'https://arena.example',href:'https://arena.example/arena?view='+view,search:'?view='+view};const context={document:{addEventListener(){},getElementById:node,querySelector:sel=>{assert.equal(sel,'main');return {classList:{remove(){}}}}},window:{addEventListener(){}},location,URL,URLSearchParams,history:{replaceState(_s,_t,url){changes.push(url);location.href=url}},sessionStorage:{getItem:()=>null},fetch:async()=>({ok:true,json:async()=>({active:false})})};const html=makeArenaPage();vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],context);assert.equal(node(view==='solo'?'practiceArea':'arenaWatchPanel').hidden,false);if(view==='solo')assert.equal(node('practiceFrame').src,'/practice?reward=1');node('arenaBack').onclick();assert.equal(changes.at(-1),'https://arena.example/arena');assert.equal(node('arenaMenu').hidden,false)}});

test('home reload restores known section only and explicit top navigation clears it',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('zaamdHomeView'));
 assert.ok(script);assert.match(html,/id="zaamd-refresh-guard"/);
 for(const [target,button] of [['trPage','trOpen'],['lcPage','lcOpen'],['db','dbOpen'],['rulePage','ruleOpen'],['moviePage','movieOpen']]){
  const nodes=new Map(),listeners=[],opened=[];const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,click(){opened.push(id);node(target).hidden=false}});return nodes.get(id)};
  const history={state:{zaamdHomeView:target,other:'preserved'},replaceState(state){this.state=state}};
  vm.runInNewContext(script,{document:{getElementById:node},history,location:{href:'https://arena.example/rear-home'},performance:{getEntriesByType:()=>[{type:'reload'}]},MutationObserver:class{constructor(cb){listeners.push(cb)}observe(){}}});
  assert.deepEqual(opened,[button]);assert.equal(history.state.zaamdHomeView,target);assert.equal(history.state.other,'preserved');node(target).hidden=true;listeners.forEach(cb=>cb());assert.equal(history.state.zaamdHomeView,null);
 }
});

 test('refresh guard remains at top level and lets same-origin embedded content scroll its protected parent',()=>{const script=refreshGuardFrameScript.slice(8,-9);let removed=0;const document={getElementById:()=>({remove(){removed++}})},location={origin:'https://arena.example'},top={location,document:{getElementById:()=>({})}};top.top=top;vm.runInNewContext(script,{window:top,location,document});assert.equal(removed,0);vm.runInNewContext(script,{window:{top},location,document});assert.equal(removed,1);vm.runInNewContext(script,{window:{top:{location:{origin:'https://other.example'},document:top.document}},location,document});assert.equal(removed,1);vm.runInNewContext(script,{window:{top:{location,document:{getElementById:()=>null}}},location,document});assert.equal(removed,1)});

test('shared Arena receipt panel reads only on request and shows both game results',async()=>{const html=makeArenaPage(),script=html.match(/<script>([\s\S]*?)<\/script>/)[1],nodes=new Map(),calls=[];const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,style:{},contentWindow:{}});return nodes.get(id)};const context={document:{addEventListener(){},getElementById:node},window:{addEventListener(){}},location:{origin:'https://arena.example'},URLSearchParams,sessionStorage:{getItem:()=>null},fetch:async(_,opts)=>{calls.push(JSON.parse(opts.body));return {ok:true,json:async()=>({zaamd:{accepted:true,outcome:'CORRECT',stake:{amount:10,currency:'EXPECT'},credit:{chip:0,expect:20}},battleroyal:{accepted:true,outcome:'INCORRECT',stake:{amount:5,currency:'CHIP'},credit:{chip:0,expect:0}},wallet:{chips:45,expect:20}})}}};vm.runInNewContext(script,context);assert.equal(calls.length,0);node('arenaReceipts').open=true;node('arenaReceipts').ontoggle();await new Promise(r=>setImmediate(r));assert.deepEqual(calls,[{action:'latest-receipts'}]);assert.match(node('arenaReceiptZaamd').textContent,/ツァームド：的中！.*20 EXPECT獲得/);assert.match(node('arenaReceiptBR').textContent,/ファンブルズ：不的中.*5 CHIP/);});
