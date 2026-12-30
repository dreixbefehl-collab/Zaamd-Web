# GodEyez 2026-12-30 本人限定試遊
本人は新初心者ガイドを端末で確認し「完璧だったよ！」。新ガイドの演出・セリフ・操作は変更禁止。本人承認「OK！それでいこう！ちょっとそれで何戦か初心者モードやってみるから、限定公開で公開して！」。GodEyezはHP最低（同率含む）、変換・通常パイロット効果・自滅処理後に生存し、現出目で敗北かつ自分の同じ個数すべて1で勝ち/あいこにできる場合だけ発動。既に勝ち/あいこ、逆転不可能は発動なし。SP処理順・対象・消費は従来通り（自分のダイスがSPで振り直された場合に再判定、相手のみなら再判定なし）。既存6面まで・3人存命・ランキング除外・初心者試遊の本番データ隔離を維持。
「？」ボタンをGodEyezチェック横に追加。本人承認文言：HPが最も低い時（同率を含む）、ダイス対決で負けており、すべての出目を⚀にすることで勝利またはあいこにできる場合に発動する。／ダイスの個数はそのまま、すべての出目を⚀にして振り直す。／6面まで有効。ONで始めた攻略はランキング対象外。閉じる付きダイアログ。
候補 fix/br-godeyez-rescue-only ca639e11743476a909851f997edf438b3c3f601a、main bb37f923a4ce84fa62319974d9957ec467198e99起点。候補CI 52678000487 stages成功、isolated-worker/public-worker実ブラウザ検査中。差分6ファイル（deck-battle、deck-battle-view、online.html、online.mjs、god-eyes.test、候補CIブランチ追加）。本人端末・新説明の実画面未確認。一般プレイヤー向けGodEyezはwrangler-liveのフラグなし、beginner.html/APIは既存の認証済みownerのみ。限定公開前。候補全検査成功後、最新main差分・owner gate・公開フラグOFF確認して非force更新、正式Worker deploy/account-smoke/Pages成功後のみ限定公開完了と通知。新年やMISSION03など並行作業のmainを巻き戻さない。競合時は最新mainに該当差分のみ移植、再検査。一般公開は本人承認まで禁止。

## 正式配信開始
候補CI 52678000487 の stages・isolated-worker・public-worker 全成功（voluntary-homeは対象外）。main bb37f923からahead1/behind0、承認差分6ファイルのみ。一般用GodEyezフラグ未設定・初心者ページ/APIの認証済みowner制限確認。main を expected_sha 付き非forceで ca639e11743476a909851f997edf438b3c3f601a に更新成功。正式Worker run 52678954184、Pages run 52678954239 実行中。限定公開完了は両方の成功とaccount-smoke確認後。本人端末での新説明表示は未確認。
