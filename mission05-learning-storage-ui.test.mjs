import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
const source=readFileSync('mission05-learning-storage-experiment.mjs','utf8');
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:384,height:800},isMobile:true,hasTouch:true});
 const page=await ctx.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>requests.push(new URL(r.url()).pathname));
 await page.route('**/*',r=>{
  const p=new URL(r.request().url()).pathname;
  if(p==='/learning.mjs')return r.fulfill({contentType:'application/javascript',body:source});
  if(p==='/test')return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Storage experiment</title><script type="module">import * as api from "/learning.mjs";window.api=api;</script>'});
  return r.abort();
 });
 await page.goto('https://learning.invalid/test');
 await page.waitForFunction(()=>!!window.api);
 const setup=()=>page.evaluate(()=>{
  const {createLearningStore,createLearningLifecycle,LEARNING_KEY}=window.api;
  const createLearner=prior=>{
   const state=prior||{core:{accepted:[],pending:[],history:[]},evidence:[]};
   return {memory:()=>state.evidence.length,observe:r=>{if(r.winner==='white')state.evidence.push(['test',{wins:0,losses:Math.min(2,r.trace.length)}])},snapshot:()=>state};
  };
  window.store=createLearningStore(localStorage);
  window.life=createLearningLifecycle({store:window.store,createLearner});
  window.key=LEARNING_KEY;
 });
 await setup();
 const first=await page.evaluate(()=>{
  localStorage.setItem('zaamd-web.progress.v1.mission05','1');
  const start=life.begin();life.record({stateKey:'a'});life.abandon();
  const abandoned=life.finish('white'),afterAbandon=store.read();
  life.begin();life.record({stateKey:'a'});const saved=life.finish('white'),duplicate=life.finish('white');
  return {start,abandoned,afterAbandon,saved,duplicate,evidence:store.read().evidence.length};
 });
 assert.deepEqual(first,{start:0,abandoned:false,afterAbandon:null,saved:true,duplicate:false,evidence:1});
 await page.reload();await page.waitForFunction(()=>!!window.api);await setup();
 const next=await page.evaluate(()=>{
  const memory=life.begin();life.record({stateKey:'b'});life.finish('black');
  const preserved=store.read().evidence.length;
  localStorage.setItem(key,'{broken');const malformed=life.begin();
  localStorage.setItem(key,'x'.repeat(70000));const oversized=life.begin();
  const unavailable=api.createLearningStore({getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}});
  const state={core:{accepted:[],pending:[],history:[]},evidence:[]};
  return {memory,preserved,malformed,oversized,blockedRead:unavailable.read(),blockedWrite:unavailable.write(state),progress:localStorage.getItem('zaamd-web.progress.v1.mission05')};
 });
 assert.deepEqual(next,{memory:1,preserved:1,malformed:0,oversized:0,blockedRead:null,blockedWrite:false,progress:'1'});
 const faults=await page.evaluate(()=>{
  const empty={core:{accepted:[],pending:[],history:[]},evidence:[]};
  const bad=[
   {...empty,core:{...empty.core,pending:[['position',{used:[],choice:'x',wins:'1'}]]}},
   {...empty,core:{...empty.core,accepted:[['position',null]]}},
   {...empty,evidence:[['position',{wins:0,losses:99}]]},
   {...empty,core:{...empty.core,history:[['position',['a','a']]]}},
   {...empty,core:{...empty.core,accepted:[['position',['a']]],pending:[['position',{used:['a'],choice:'b',wins:0}]]}}
  ];
  const rejected=bad.map(state=>{localStorage.setItem(key,JSON.stringify({version:1,state}));return store.read()===null&&!store.write(state)});
  localStorage.removeItem(key);store.write(empty);
  const failObserve=api.createLearningLifecycle({store,createLearner:()=>({memory:()=>new Map(),observe(){throw Error('bad learner')},snapshot:()=>empty})});
  failObserve.begin();failObserve.record({stateKey:'a'});const failedFinish=failObserve.finish('white');
  const failBegin=api.createLearningLifecycle({store,createLearner:()=>({memory(){throw Error('bad memory')}})});
  const fallback=failBegin.begin().size;
  const failClone=api.createLearningLifecycle({store,createLearner:()=>({memory:()=>new Map(),observe(){throw Error('should not observe')},snapshot:()=>empty})});
  failClone.begin();failClone.record({uncloneable(){}});const cloneFinish=failClone.finish('white');
  return {rejected,failedFinish,fallback,cloneFinish,preserved:JSON.stringify(store.read())===JSON.stringify(empty),progress:localStorage.getItem('zaamd-web.progress.v1.mission05')};
 });
 assert.deepEqual(faults,{rejected:[true,true,true,true,true],failedFinish:false,fallback:0,cloneFinish:false,preserved:true,progress:'1'});
 assert.deepEqual(errors,[]);assert.ok(requests.every(p=>['/test','/learning.mjs'].includes(p)));
 console.log('Browser storage lifecycle: reload, completed-only, duplicate suppression, abandonment, corruption, size limit, unavailable storage and unrelated progress passed. Mock learner, no live mission integration.');
}finally{await browser.close()}
