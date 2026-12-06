import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {exportKey,extractMission08,mission08ExportPage} from './mission08-export.mjs';
const record={version:1,losses:9,entries:[['3:board|action',2],['4:board|action',4]],password:'never-export',chips:123,token:'never-export'};
const raw=JSON.stringify(record);
const result=extractMission08(raw);
assert.deepEqual(result,{format:'zaamd-mission08-learning-v1',mission:'mission08',version:1,losses:9,entries:record.entries});
for(const x of [null,'', '{',JSON.stringify({...record,version:2}),JSON.stringify({...record,losses:-1}),'x'.repeat(65537)])assert.equal(extractMission08(x),null);
assert.deepEqual(extractMission08(JSON.stringify({...record,entries:[null,['bad',9],['good',1]]})).entries,[['good',1]]);
const html=mission08ExportPage(),code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
for(const input of [raw,null]){
 const els=Object.fromEntries(['status','save','copy','data'].map(k=>[k,{disabled:true,hidden:true,focus(){},select(){}}]));
 let reads=0,download=null;
 const document={getElementById:k=>els[k],body:{append(){}},createElement(){return {click(){download=this.download},remove(){}}}};
 runInNewContext(code,{document,localStorage:{getItem(k){assert.equal(k,exportKey);reads++;return input}},Blob,URL,setTimeout(fn){fn()}});
 assert.equal(reads,1);
 if(input){
  assert.equal(els.save.disabled,false);assert.match(els.status.textContent,/CPU Lv\.5/);
  els.copy.onclick();assert.deepEqual(JSON.parse(els.data.value),result);
  els.save.onclick();assert.equal(download,'mission08-trained-cpu.json');
 }else{assert.equal(els.save.disabled,true);assert.match(els.status.textContent,/見つかりません/)}
}
console.log('Read-only export, exact local key, schema filtering, no account fields, missing storage, copy and download passed');
