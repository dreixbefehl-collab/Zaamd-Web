import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./deck-rules.html',import.meta.url),'utf8');
test('RULE matches public starter, progression and prologue',()=>{
 assert.match(html,/初期デッキにはアーツが12枚入っています/);
 assert.doesNotMatch(html,/初期デッキには通常パイロット12種類が1枚ずつ|初心者ガイドで練習する/);
 for(const text of ['CPU攻略を進めると、機体やパイロットが解放されます。','赤皇帝を所持していると帝','青ブル・INMA・クルを所持していると騎','橙アーキンを所持していると王','上位6名','生存している機体の中で','ONで始めた攻略はランキング対象外','CPU攻略の6面まで有効','href="./prologue.html">プロローグ</a>','色付きパイロットは攻略では解放されません。'])assert.ok(html.includes(text),text);
});
test('RULE does not spoil stage count, opponents, or victory rewards',()=>{
 assert.doesNotMatch(html,/11面|3面で|官と軍は|1〜6面|7〜8面|9〜11面|7〜11面|勝利報酬|合計58 CHIP|対人戦は20 CHIP|ボスを倒して/);
});
