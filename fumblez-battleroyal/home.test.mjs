import test from 'node:test';import assert from 'node:assert/strict';import {battleRoyalHomeEnabled,battleRoyalHomeLink,fumblezHomeLink,withFumblezCm} from '../fumblez-home.mjs';
const env={BATTLEROYAL_ENABLED:'1',BATTLEROYAL_HOME_ENABLED:'1',BR_ASSETS:{},FUMBLEZ_RELEASE_ENABLED:'0'};
test('home cutover requires all release gates and explicit legacy stop',()=>{
 assert.equal(battleRoyalHomeEnabled(env),true);
 for(const key of Object.keys(env))assert.equal(battleRoyalHomeEnabled({...env,[key]:undefined}),false,key);
 assert.equal(battleRoyalHomeEnabled({...env,FUMBLEZ_RELEASE_ENABLED:'1'}),false);
});
test('new home link is isolated and idempotent, leaves old entry alone',()=>{
 const html='<nav aria-label="公開予定のコンテンツ"></nav><!-- LATEST_NEWS_START -->',origin='https://example.com/rear-home';
 const next=battleRoyalHomeLink(html,origin);assert.match(next,/href="https:\/\/example.com\/battleroyal"/);assert.match(next,/<span>自動で進む編成バトル！<\/span><span>デッキを組んでダイスで戦おう。<\/span>/);assert.doesNotMatch(next,/2〜6人対戦/);assert.ok(!next.includes('homePartyGuideNotice'));assert.equal(battleRoyalHomeLink(next,origin),next);
 const old=fumblezHomeLink(html,origin);assert.equal(battleRoyalHomeLink(old,origin),old);
});

test('CM preview is separate from PLAY, uses provided assets and only loads video on request',()=>{
 const input='<body><!-- LATEST_NEWS_START --></body>',origin='https://example.com/rear-home';
 const normal=battleRoyalHomeLink(input,origin),trial=withFumblezCm(normal);
 assert.doesNotMatch(normal,/id="fumblezCmOpen"/);assert.equal(withFumblezCm(input),input);
 assert.match(trial,/<\/a><script>[\s\S]*?<\/script><style>#fumblezCmOpen/);
 assert.match(trial,/fumblez-cm-thumb\.webp/);assert.match(trial,/fumblez-cm\.mp4/);
 assert.match(trial,/<video id="fumblezCmVideo" controls playsinline preload="none" poster="[^"]+" aria-label="FUMBLEZ CM"><\/video>/);
 assert.match(trial,/id="battleRoyalEntrance" href="https:\/\/example.com\/battleroyal"/);
 assert.equal(withFumblezCm(trial),trial);
});
