import assert from 'node:assert/strict';
import {createThirdTryLearner} from './mission05-learning-similar-client.mjs';
const storageMap=new Map(),storage={getItem:k=>storageMap.get(k)??null,setItem:(k,v)=>storageMap.set(k,v)};
const p=(k,side,lv=1,form)=>({k,side,original:side,lv,...(form?{form}:{})});
const board=(c,k,variant)=>{const cells=Array.from({length:35},()=>[]);cells[c].push(p("cannon","black"));cells[k].push(p("knight","white",1,2));cells[26].push(p("soldier","white"));cells[6].push(p("soldier","black"));cells[variant].push(p("soldier","white"));return JSON.stringify({cells,stock:{black:0,white:0},score:{black:0,white:0},dead:[]})};
const id=(i,j,kind)=>JSON.stringify({i,j,kind}),right=id(7,18,"move"),left=id(7,16,"move"),melee=id(16,26,"melee"),shoot=id(16,26,"shoot"),other=id(16,11,"move");
const early="1:"+board(7,19,32),attack="2:"+board(16,19,32);
function play(variant){const l=createThirdTryLearner(storage);l.begin();let actions=[];for(const [round,stateKey,base,eligible] of [[1,early,left,[left,right]],[2,attack,melee,[melee,other,shoot]]]){const chosen=l.choose(stateKey,base,eligible,eligible);actions.push(chosen);l.record({round,stateKey,base,chosen,eligible,changed:chosen!==base});l.after(board(round===1?16:chosen===shoot?16:26,19,variant),round)}assert.ok(l.finish("white","砲を倒した",6,false));return {actions,diag:l.diagnostics()}}
const a=play(32),b=play(33),c=play(34);assert.ok(b.diag.pairedLesson&&b.diag.lesson===2);assert.equal(c.actions[0],left);assert.equal(c.actions[1],shoot);
const d=play(30);assert.equal(c.diag.lesson,null);assert.equal(d.actions[0],left);assert.equal(d.actions[1],shoot);
console.log(JSON.stringify({test:"attack_pair",first:a,second:b,third:c,fourth:d}));