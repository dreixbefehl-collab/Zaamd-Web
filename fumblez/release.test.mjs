import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {releaseDate,fumblezNews,fumblezLatest,fumblezSound} from '../fumblez-release-content.mjs';
import {fumblezHomeLink} from '../fumblez-home.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const news=read('news.html'),home=read('index.html'),sound=read('sound.html'),origin='https://example.test',date='2026-12-08';
test('release date requires valid calendar date, not an announced draft',()=>{
 for(const v of [undefined,'','2026-02-30','2026-13-01','2026-2-1','<script>'])assert.equal(releaseDate(v),null);
 assert.equal(releaseDate(date),date);
 assert.equal(fumblezNews(news,undefined,origin),news);
 assert.equal(fumblezLatest(home,undefined),home);
 assert.ok(!news.includes('id="news-fumblez-launch"'));
});
test('launch composes a single news article and homepage link in correct order',()=>{
 const n=fumblezNews(news,date,origin),h=fumblezHomeLink(fumblezLatest(home,date),origin);
 assert.equal((n.match(/id="news-fumblez-launch"/g)||[]).length,1);
 assert.equal(fumblezNews(n,date,origin),n);
 assert.ok(n.includes('https://example.test/fumblez'));assert.ok(n.includes('FUMBLEZ内のGUIDE'));assert.ok(!n.includes('<h3>TEAM EDIT'));assert.ok(n.includes('datetime="'+date+'"'));
 assert.ok(n.indexOf('news-fumblez-launch')<n.indexOf('news-expect-arena'));
 assert.ok(h.indexOf('class="title-art"')<h.indexOf('id="fumblezEntrance"'));
 assert.ok(h.indexOf('id="fumblezEntrance"')<h.indexOf('id="latestNews"'));
 assert.ok(h.includes('news.html#news-fumblez-launch'));assert.equal((h.match(/id="latestNews"/g)||[]).length,1);
});
test('prelaunch sound stays at original 18 tracks, launch adds exactly four',()=>{
 const off=fumblezSound(sound,false),on=fumblezSound(sound,true);
 assert.equal((off.match(/class="track"/g)||[]).length,18);
 assert.equal((on.match(/class="track"/g)||[]).length,22);
 assert.ok(off.includes('全18曲。'));assert.ok(on.includes('全22曲。'));
 assert.ok(!off.includes('Fumblez1.mp3'));
 for(let i=1;i<=4;i++)assert.ok(on.includes('Fumblez'+i+'.mp3'));
});
