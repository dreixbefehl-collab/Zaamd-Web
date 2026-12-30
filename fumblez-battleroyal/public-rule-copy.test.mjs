import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./deck-rules.html',import.meta.url),'utf8');
test('RULE matches public starter, progression and prologue',()=>{
 assert.match(html,/初期デッキにはアーツが12枚入っています/);
 assert.doesNotMatch(html,/初期デッキには通常パイロット12種類が1枚ずつ|初心者ガイドで練習する/);
 for(const text of ['攻略の1〜6面','官と軍は3面で撃破した機体','赤皇帝を所持していると帝','青ブル・INMA・クルを所持していると騎','橙アーキンを所持していると王','全11面','上位6名','生存している機体の中で','ONで始めた攻略はランキング対象外','href="./prologue.html">プロローグ</a>'])assert.ok(html.includes(text),text);
});

test('RULE displays revised CPU victory rewards and unchanged PvP',()=>{for(const text of ['1〜6面が各3 CHIP','7〜8面が各5 CHIP','9〜11面が各10 CHIP','合計58 CHIP','対人戦は20 CHIP','7〜11面のボスを倒しても色付きパイロットは解放されません。'])assert.ok(html.includes(text),text);});
