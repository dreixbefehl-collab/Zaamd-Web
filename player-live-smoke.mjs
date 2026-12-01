import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const base='https://zaamd-friend.zaamd-support.workers.dev';
const community='https://zaamd-community.zaamd-support.workers.dev';
const name='T'+randomBytes(4).toString('hex').slice(0,6)+'.';
const password=randomBytes(24).toString('hex');
const post=async(origin,path,data,cookie='')=>{
 const r=await fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
 const body=await r.json();return {status:r.status,body,cookie:r.headers.get('set-cookie')?.split(';')[0]??'',setCookie:r.headers.get('set-cookie')??''};
};
const acct=(action,data={},cookie='')=>post(base,'/account-api/'+action,data,cookie);
let cookie='';
try{
 const h=await fetch(base+'/health',{signal:AbortSignal.timeout(10000)});assert.equal(h.status,200);assert.equal((await h.json()).accountApi,true);
 const ch=await fetch(community+'/health',{signal:AbortSignal.timeout(10000)});const cv=await ch.json();assert.equal(cv.accountBridge,true);assert.equal(cv.postingEnabled,true);
 const reg=await acct('register',{name,password,agreed:true});assert.equal(reg.status,200,'Registration status: '+reg.status+' '+String(reg.body.error??''));cookie=reg.cookie;assert.ok(cookie);
 assert.match(reg.setCookie,/HttpOnly/i);assert.match(reg.setCookie,/Secure/i);assert.equal(reg.body.session,undefined);
 const profile=await acct('profile',{},cookie);assert.equal(profile.status,200);assert.equal(profile.body.player.name,name);assert.equal(profile.body.player.wins,0);
 const wrong=await acct('login',{name,password:password+'wrong'});assert.equal(wrong.status,401);
 const login=await acct('login',{name,password});assert.equal(login.status,200);assert.ok(login.cookie);cookie=login.cookie;
 const blocked=await post(base,'/community-api/create',{name,title:'',body:''});assert.equal(blocked.status,409);assert.equal(blocked.body.error,'reserved_name');
 const legacy=await post(community,'/api/create',{name,title:'',body:''});assert.equal(legacy.status,409);assert.equal(legacy.body.error,'reserved_name');
 const list=await post(base,'/community-api/list',{});assert.equal(list.status,200);
 const rank=await fetch(base+'/account-ranking',{signal:AbortSignal.timeout(10000)});assert.equal(rank.status,200);const rv=await rank.json();assert.ok(Number.isSafeInteger(rv.registeredCount));assert.ok(Array.isArray(rv.top));
 assert.ok(!rv.top.some(p=>p.name===name),'Zero-game smoke account must not appear on leaderboard');
 console.log('Live account smoke passed; no matches or forum posts created.');
}finally{
 if(cookie){const d=await acct('delete',{confirm:true},cookie);assert.equal(d.status,200,'Temporary test account cleanup failed');assert.equal((await acct('profile',{},cookie)).status,401);}
}
