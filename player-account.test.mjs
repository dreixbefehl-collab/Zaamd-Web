import assert from 'node:assert/strict';
import {addChips,monthlyChipCount,chipMonth,exchangeIcon,registerPlayer,authenticate,leaderboard,recordOnlineResult,cleanName,reservedGuestName,sessionPlayer,prunePlayers,DAY} from './player-account.mjs';
const players=[],now=1000,password='test password 123';
const a=await registerPlayer(players,'アーキン',password,now),b=await registerPlayer(players,'ブル',password,now+1);
assert.equal((await authenticate(players,'アーキン',password,now)).name,'アーキン');
assert.equal(await authenticate(players,'アーキン','bad password',now),null);
assert.equal(await authenticate(players,'wrong',password,now),null);
assert.equal((await registerPlayer(players,' アーキン ',password,now)).error,'name_taken');
assert.equal((await registerPlayer(players,'レイ','short',now)).error,'invalid_password');
assert.equal(cleanName('GUEST'),null);
assert.equal(cleanName('１２３４５６７８９'),null);
assert.equal(cleanName('<script>'),null);
assert.notEqual(players[0].salt,players[1].salt);
assert.notEqual(players[0].passwordHash,players[1].passwordHash);
assert.equal(JSON.stringify(players).includes(password),false);
assert.equal(JSON.stringify(players).includes(a.session),false);
assert.equal(sessionPlayer(players,a.session,now+DAY).name,'アーキン');
assert.equal(sessionPlayer(players,a.session,now+32*DAY),null);
assert.deepEqual(leaderboard(players,now),{registeredCount:2,month:chipMonth(now),monthlyTop:[],top:[]});
const room=(host,guest,winner='white',autoMatch=true,white='host')=>({autoMatch,playerIds:{host,guest},game:{phase:'battle',white,battle:{result:{winner}}}});
let r=room(players[0].id,players[1].id);
assert.equal(recordOnlineResult(r,players),true);
assert.equal(recordOnlineResult(r,players),false);
assert.equal(players[0].wins,1);assert.equal(players[0].chips,10);assert.equal(players[1].chips,0);assert.equal(players[1].losses,1);
assert.equal(recordOnlineResult(room(players[0].id,null,'black'),players),true);
assert.equal(players[0].losses,1);
assert.equal(recordOnlineResult(room(null,players[1].id,'white',true,'guest'),players),true);
assert.equal(players[1].wins,1);
assert.equal(recordOnlineResult(room(players[0].id,players[1].id,'white',false),players),false);
assert.equal(recordOnlineResult(room(players[0].id,players[0].id),players),false);
assert.equal(recordOnlineResult(room(players[0].id,players[1].id,null),players),false);
assert.equal(recordOnlineResult(room(null,null),players),false);
for(let i=0;i<7;i++){await registerPlayer(players,'騎士'+i,password,now+10+i);players.at(-1).wins=i+1;players.at(-1).losses=1;}
const ranking=leaderboard(players,now+DAY);
assert.equal(ranking.registeredCount,9);assert.equal(ranking.top.length,6);
assert.equal(ranking.top[0].name,'騎士6');assert.equal(ranking.top[0].net,6);
assert.equal(ranking.top[5].net,1);
assert.equal(JSON.stringify(ranking).includes('credential'),false);
const tie=[{id:'b',name:'B',wins:4,losses:2,createdAt:2,lastActive:now},{id:'a',name:'A',wins:3,losses:1,createdAt:1,lastActive:now}];
assert.equal(leaderboard(tie,now).top[0].name,'B');
console.log('Account prototype tests passed');

const old={id:'old',name:'OLD',wins:99,losses:0,createdAt:0,lastActive:0,sessions:[]};
assert.equal(leaderboard([old],90*DAY-1).top.length,1);
assert.equal(leaderboard([old],90*DAY).top.length,0);
assert.equal(leaderboard([old],180*DAY-1).registeredCount,1);
assert.equal(prunePlayers([old],180*DAY).length,0);

assert.equal(reservedGuestName(players,' ｱｰｷﾝ ',now+DAY),true);
assert.equal(reservedGuestName(players,'アー キン',now+DAY),true);
assert.equal(reservedGuestName(players,'アー\u200bキン',now+DAY),true);
assert.equal(reservedGuestName(players,'名無しの騎士',now+DAY),false);
assert.equal(cleanName('名無しの騎士'),null);
assert.equal(reservedGuestName([old],'OLD',180*DAY),false);

assert.equal(reservedGuestName([], '管 理 者',now),true);
assert.equal(reservedGuestName([], '名無しの騎士',now),false);

assert.equal(cleanName('Zar1.'),'Zar1.');
assert.equal(cleanName('...'),null);
assert.equal(cleanName('Zar1．'),'Zar1.');

// JST month boundary; legacy balance is not reconstructed as earnings.
const dec=Date.parse('2026-12-31T14:59:59Z'),jan=dec+1000;
const monthly=[{id:'a',name:'A',chips:100,wins:0,losses:0,lastActive:dec,createdAt:0},{id:'b',name:'B',chips:20,wins:0,losses:0,lastActive:dec,createdAt:1}];
assert.equal(leaderboard(monthly,dec).monthlyTop.length,0);
addChips(monthly[0],5,dec);addChips(monthly[1],10,dec);
assert.equal(exchangeIcon(monthly[1],'king'),null);assert.equal(monthly[1].chips,15);assert.equal(monthlyChipCount(monthly[1],dec),10);
assert.deepEqual(leaderboard(monthly,dec).monthlyTop.map(p=>[p.name,p.earned]),[['B',10],['A',5]]);
assert.equal(chipMonth(dec),'2026-12');assert.equal(chipMonth(jan),'2027-01');assert.equal(leaderboard(monthly,jan).monthlyTop.length,0);assert.equal(monthly[0].chips,105);
addChips(monthly[0],3,jan);assert.equal(monthlyChipCount(monthly[0],jan),3);assert.equal(leaderboard(monthly,jan).monthlyTop[0].earned,3);assert.equal(monthly[0].chips,108);
