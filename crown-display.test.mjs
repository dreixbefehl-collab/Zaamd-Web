import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {testPage} from './friend-test-page.mjs';
for(const html of [readFileSync('index.html','utf8'),testPage]){
 const scripts=[...html.matchAll(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script>/g)].map(m=>m[1]);
 for(const s of scripts)new vm.Script(s);
 const h=html.match(/function hasPieceCrown\\(p\\)[\\s\\S]*?el.prepend\\(mark\\);}/)[0];
 const c=vm.createContext({document:{createElement(){return {setAttribute(k,v){this[k]=v}}}}});vm.runInContext(h,c);
 for(const k of ['king','knight','emperor','core_2'])assert.equal(c.hasPieceCrown({k,side:'white',original:'white'}),true);
 for(const k of ['king','knight','emperor']){assert.equal(c.hasPieceCrown({k,side:'black',original:'white'}),false);assert.equal(c.hasPieceCrown({k,side:'white'}),true)}
 for(const k of ['soldier','guard','officer','shield'])assert.equal(c.hasPieceCrown({k,side:'white',original:'white'}),false);
 const el={children:[],append(x){this.children.push(x)},prepend(x){this.children.unshift(x)}};c.appendPieceCrown(el,{k:'core_2'},true);c.appendPieceCrown(el,{k:'king',side:'white',original:'black'});c.appendPieceCrown(el,{k:'knight',side:'white',original:'white'});assert.equal(el.children.length,2);assert.equal(el.children[0].className,'piece-crown');assert.equal(el.children[1].className,'piece-crown piece-crown-solo');assert.equal(el.children[0]['aria-label'],'王冠 1.5');
}
console.log('Crown display helper and page syntax passed');
