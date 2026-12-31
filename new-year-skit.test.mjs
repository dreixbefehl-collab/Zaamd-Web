import test from 'node:test';
import assert from 'node:assert/strict';
import {withNewYearSkit,withNewYearHistory} from './new-year-skit.mjs';
const home='<html><head></head><body><!-- LATEST_NEWS_START --><a id="latestNews">Christmas</a><!-- LATEST_NEWS_END --></body></html>';
test('preview preserves Christmas news and has independent entrance',()=>{const h=withNewYearSkit(home,'home',{preview:true});assert.match(h,/新年イベント 限定試遊/);assert.match(h,/Christmas/);assert.match(h,/カード……？/);assert.equal((h.match(/俺は！？/g)||[]).length,2);for(const [,script] of h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(script);});
test('January news replaces latest only; history is read-only',()=>{assert.match(withNewYearSkit(home,'home'),/あけましておめでとう！/);const h=withNewYearHistory('<html><head></head><body><section id="profile" hidden></section></body></html>');assert.match(h,/今年のおみくじを開く/);assert.doesNotMatch(h,/mode:\s*['"]open/);for(const [,script] of h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(script);});
import {withChristmasSkit,christmasActive} from './christmas-skit.mjs';
import {christmasCompletionGift,registrationGift} from './christmas-rewards.mjs';
import {newYearActive} from './new-year-rewards.mjs';
test('January public news heading and Christmas archive coexist without Christmas gifts',()=>{
 const now=Date.parse('2027-01-01T00:00:00+09:00');assert.equal(newYearActive(now),true);assert.equal(christmasActive(now),false);
 const p={chips:0};assert.equal(christmasCompletionGift(p,now),0);assert.equal(registrationGift(p,now),0);assert.equal(p.chips,0);
 const latest=withNewYearSkit(withChristmasSkit(home,'home',{now}),'home');assert.match(latest,/<strong>あけましておめでとう！<\/strong>/);assert.doesNotMatch(latest,/<strong>新年あけましておめでとう！<\/strong>/);
 const news=withNewYearSkit(withChristmasSkit('<html><head></head><body><div aria-label="公式ニュース一覧"></div></body></html>','news',{now}),'news');assert.match(news,/<h2>あけましておめでとう！<\/h2>/);assert.match(news,/id="news-christmas"/);assert.match(news,/data-christmas-open>寸劇を見る/);assert.match(news,/クリスマスは終了しました。/);assert.ok(news.indexOf('id="news-new-year"')<news.indexOf('id="news-christmas"'));assert.doesNotMatch(news,/新年イベント 限定試遊/);
});
