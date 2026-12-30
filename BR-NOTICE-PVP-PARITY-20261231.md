# BattleRoyal 表示統一・2026-12-31 JST
本人指示：プロローグ・CPU戦・オンライン戦の重複通知を除き、異なる一時通知も視線が分散しないよう一箇所にまとめる。ダイス上下の名前重複を解消。追加承認：オンライン戦の自分名は緑、相手2名は赤、先攻プレイヤー名のサイズをCPU戦と統一。登録名は維持、観戦は従来配色。戦闘ルール・カード配置・ガイドセリフ・報酬・通信中断仕様は変更しない。
候補 feat/br-prologue-public-release 4ef0ebd08aa22eecbaaaa5510ee0daa529d447d8。main 003d9d8d8b7c90f0912e9e625342df0f635ab318 起点。重複修正候補134a89b592ae1aaa15af62982ef63ae731b0b8f1のCI52837610914全対象成功、新候補は名前と配色を分離しCPU専用の登録名置換をPvPに適用しない。先攻サイズを共通CSS指定に、3人PvPの名前・色、観戦の色非適用、320/384/430幅の先攻文字サイズと8文字幅検査を追加。最新CI52839155483はreleased-prologue/stages成功、public-worker/isolated-worker実行中、voluntary-home対象外。一般公開前。全対象合格、実画像確認・mainとの差分照合後にのみ非force更新し、正式Worker/account-smoke/Pages対象SHA成功と公開後検査を確認する。新年イベント等の並行変更を巻き戻さない。本人スマホ未確認。

## 正式配信開始
候補4ef0ebd08aa22eecbaaaa5510ee0daa529d447d8、CI52839155483のreleased-prologue/stages/public-worker/isolated-worker全成功、voluntary-home対象外。実ブラウザ画像artifact18277272459取得、オンライン3人と先攻サイズの検査画像確認済み。main 003d9d8dからahead3/behind0、指定範囲8ファイルのみ、非force更新成功・SHA照合済み。正式Worker52840130125 deploy163571376733・Pages52840130051 deploy163571377367実行中。一般公開前。Worker deploy/account-smokeおよびPages deploy対象SHA・公開後素材確認後にのみ一般公開完了。本人スマホ未確認。

## 一般公開完了
対象4ef0ebd08aa22eecbaaaa5510ee0daa529d447d8。正式Worker52840130125 deploy163571376733成功（06:11:07 JST、version d102b218-870e-4ad2-9792-9cda5eeb0a6c）、account-smoke163573586310成功06:11:34、Pages52840130051 deploy163571377367対象SHA deployment・Reported success 06:12:30、公開後素材照合06:12:34成功。一般公開完了。本人スマホでの公開後確認は未実施。追加変更なし。

## 追加修正・一般公開完了（2026-12-31 06:34 JST）
本人指摘：追加した色枠付き通知（ドロー等）と機体上の薄い計算式は不要。共通deck-battle-viewから追加caption/group/formula/ability-captionを削除し、関連CSS削除。既存ドロー・ダメージ・回復演出、名前配色・先攻サイズ・重複抑止を維持。プロローグ/CPU/PvPすべて共通描画。余計な通知・説明を再追加しない。対象5b2a07f3a75587e47c4e69981abfd0ae5c169184、候補CI52842878009全対象成功、実画像artifact18277814437確認、main非force更新成功。正式Worker52843670085 deploy163583427443成功（version ae3b5fad-73b7-4b40-bd7c-09796265031c）、account-smoke163585539252成功、Pages52843669930 deploy163583426717対象SHA成功、公開後素材照合成功。本人端末での公開後確認は未実施。
