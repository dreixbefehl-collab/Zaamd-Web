# GodEyez 2026-12-30 本人限定試遊
本人は新初心者ガイドを端末で確認し「完璧だったよ！」。新ガイドの演出・セリフ・操作は変更禁止。本人承認「OK！それでいこう！ちょっとそれで何戦か初心者モードやってみるから、限定公開で公開して！」。GodEyezはHP最低（同率含む）、変換・通常パイロット効果・自滅処理後に生存し、現出目で敗北かつ自分の同じ個数すべて1で勝ち/あいこにできる場合だけ発動。既に勝ち/あいこ、逆転不可能は発動なし。SP処理順・対象・消費は従来通り（自分のダイスがSPで振り直された場合に再判定、相手のみなら再判定なし）。既存6面まで・3人存命・ランキング除外・初心者試遊の本番データ隔離を維持。
「？」ボタンをGodEyezチェック横に追加。本人承認文言：HPが最も低い時（同率を含む）、ダイス対決で負けており、すべての出目を⚀にすることで勝利またはあいこにできる場合に発動する。／ダイスの個数はそのまま、すべての出目を⚀にして振り直す。／6面まで有効。ONで始めた攻略はランキング対象外。閉じる付きダイアログ。
候補 fix/br-godeyez-rescue-only ca639e11743476a909851f997edf438b3c3f601a、main bb37f923a4ce84fa62319974d9957ec467198e99起点。候補CI 52678000487 stages成功、isolated-worker/public-worker実ブラウザ検査中。差分6ファイル（deck-battle、deck-battle-view、online.html、online.mjs、god-eyes.test、候補CIブランチ追加）。本人端末・新説明の実画面未確認。一般プレイヤー向けGodEyezはwrangler-liveのフラグなし、beginner.html/APIは既存の認証済みownerのみ。限定公開前。候補全検査成功後、最新main差分・owner gate・公開フラグOFF確認して非force更新、正式Worker deploy/account-smoke/Pages成功後のみ限定公開完了と通知。新年やMISSION03など並行作業のmainを巻き戻さない。競合時は最新mainに該当差分のみ移植、再検査。一般公開は本人承認まで禁止。

## 正式配信開始
候補CI 52678000487 の stages・isolated-worker・public-worker 全成功（voluntary-homeは対象外）。main bb37f923からahead1/behind0、承認差分6ファイルのみ。一般用GodEyezフラグ未設定・初心者ページ/APIの認証済みowner制限確認。main を expected_sha 付き非forceで ca639e11743476a909851f997edf438b3c3f601a に更新成功。正式Worker run 52678954184、Pages run 52678954239 実行中。限定公開完了は両方の成功とaccount-smoke確認後。本人端末での新説明表示は未確認。


## 限定公開完了（2026-12-30）
対象 ca639e11743476a909851f997edf438b3c3f601a。正式Worker 52678954184 deploy 163028101737・account-smoke 163029900588、Pages 52678954239 deploy 163028102023、全成功確認。Zar1限定公開完了。新ガイド変更なし、一般公開は未承認のため禁止。説明ダイアログ・新仕様の本人実機試遊は未確認。公開確認タスク停止対象。


## 本人追加指示：撃破済みHP0を除外
本人「いや、0のやつは数えずに、生きてるやつだけでHPを比べて欲しい」。候補 e1a9cce4419d5685e2f1d9cba3e1a6e1278e96ce（fix/br-godeyez-rescue-only、現main ca639e11起点）。元の3席ringに残るHP0を最低HP判定から除外し、残り2機の一騎打ちでもHP最低（同率含む）なら従来の救済条件で発動。自身・対戦相手が撃破された場合は発動しない。6面まで、SP、説明文、新ガイド、その他仕様不変。変更2ファイル、HP低い/同率/高い、OFF、致死、SP再発動の回帰検査追加。限定公開前。候補CI全成功、最新mainとの差分とowner gate確認後のみ非force main更新、正式Worker/account-smoke/Pages成功後限定公開完了。一般公開禁止。


## 生存機体HP比較修正：正式配信開始
候補 e1a9cce4419d5685e2f1d9cba3e1a6e1278e96ce、CI52683139842 stages/isolated-worker/public-worker全成功（voluntary-home対象外）。main ca639e11からahead1/behind0、承認差分2ファイルのみ、owner gateと公開フラグは前回から変更なし。main expected_sha付き非force更新成功。正式Worker 52683600804、Pages 52683600737。限定公開前、正式deploy/account-smoke/Pages成功確認後のみ限定公開完了。本人端末未確認。


## 生存機体HP比較修正：Zar1限定公開完了
2026-12-30 対象 e1a9cce4419d5685e2f1d9cba3e1a6e1278e96ce。正式Worker 52683600804 deploy/account-smoke、Pages 52683600737 deploy 全成功。Zar1限定公開完了。本人端末での試遊は未確認。一般公開は未承認。

## 一般公開時の初回導線：本人提案（未実装）
TOPページのFumblezタップで初回はメニューや「つづきからはじめる」等を出さずに、直ちに新ガイドのアーツ登場から開始。ガイドクリアまたはスキップでメニューを表示し、以後は通常メニューへ。メニューからも新ガイド戦を選択可能にする。ガイド自体の既存セリフ・演出・構成を無断変更しない。中断時に自動再開するかは未確定。本人承認まで一般公開しない。


## 12/30 本人動画確認後の限定修正（一般公開前）
本人指示：名前登録上限8文字を確認して全表示、GodEyezの結果111の時間は延ばさず前段を少し長く、解放カードの機体行／パイロット行を分ける。今回の限定公開を本人確認後、一般公開を急ぐ。登録 cleanName はNFKC後Unicodeコードポイント8文字。候補 915dd62371559ad0d49595693c3dacc53993a1f5（fix/br-godeyez-rescue-only、base e1a9cce4419d5685e2f1d9cba3e1a6e1278e96ce）CI52688460468。初心者試遊だけのCSS/カード行分け、FIRST TURNのinma-readyでの位置指定と8文字全表示、GodEyez 3100→3500ms（INMA 1100→1300、発動750→950、振り直し580・結果670は不変、旧保存窓は旧時間）、タイミング回帰テスト、実Worker本人認証・320/384/430幅ブラウザ試験追加。新ガイド・台詞・発動条件・一般メニュー変更なし。一般公開禁止。候補全CI成功、最新main差分と本人認証維持確認後main非force反映、正式Worker deploy/account-smoke/Pages成功後のみ限定公開完了。新しい初回ガイド導線は別途実装予定、未実装。本人端末は未確認。


## UI修正の正式配信開始
候補915dd62371559ad0d49595693c3dacc53993a1f5、CI52688460468 stages/isolated-worker/public-worker全成功（voluntary-home対象外）。承認差分5ファイルのみ、ahead1/behind0。本人認証・一般GodEyezフラグのファイル変更なし。mainをexpected_sha付き非forceで反映成功。正式配信run: Deploy FRIEND Worker 52689090604 in_progress、Deploy website 52689090633 in_progress。限定公開前、正式Worker deploy/account-smoke/Pages全成功を確認後のみ限定公開完了。本人端末は未確認。


## 一般公開時の追加本人指示
「新ガイド一般公開時には、古いガイドは消そう。」新ガイド一般公開と同時に旧ガイドの入口・利用導線を廃止し、新ガイドへ一本化する。旧ガイドの進行中データや他機能への影響を調査してから実装し、既存の新ガイドのセリフ・演出は変更しない。初回TOPのFumblezタップから新ガイド即開始、完了またはスキップ後は通常メニュー、メニューから新ガイド再プレイ可能。現在の限定公開UI修正とは分離し、本人試遊承認前に一般公開しない。
