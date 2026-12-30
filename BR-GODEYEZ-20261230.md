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


## UI修正：Zar1限定公開完了
対象915dd62371559ad0d49595693c3dacc53993a1f5。Worker 52689090604 deploy/account-smoke、Pages 52689090633 deploy 全成功確認。Zar1限定公開完了。本人端末での3修正確認は未確認。一般公開は承認待ち。

## 一般公開時の導線・名称
本人は既存「ガイド終了」ボタンを初回スキップとして利用する案に同意。本人提案「新ガイドなんだけど、名前、ガイドじゃなくて プロローグにする？」。名称「プロローグ」、終了ボタン「プロローグ終了」を提案（本人確定待ち）。既存セリフ・演出・内容は変更禁止。今回のUI限定公開には含めない。


## 14:59 本人追加：相手側SP振り直しで6が出た時のGodEyez
本人「SPモードで振り直した時、相手のダイスを振り直して6が出た時にGodEyezが発動するようにして欲しい」。既存のHP最低（同率、撃破除外）・敗北かつ同数の全1で勝ち/あいこへの救済条件は保持、相手側のみSPで振り直した場合も変換後の相手出目に6があれば再判定。GodEyezで変わった自分側の出目を実際の勝敗にも反映。候補542588c04edd6d9db391fde1b720196a1e96383f、base915dd62371559ad0d49595693c3dacc53993a1f5、CI52691225967。承認差分deck-battle.mjsとgod-eyes.test.mjsのみ。相手振り直し→6→救済→攻撃権、自分生存・HP条件・OFF・一騎打ち・非6・既に勝利時を試験。限定公開前。候補全検査成功・main比較・owner gate維持後main非force、正式Worker deploy/account-smoke/Pages成功確認して限定公開完了。一般公開・新ガイド変更禁止。


## 最新本人追加：FIRST TURN拡大／自分が相手を振り直した場合
本人指示：中央帯のFIRST TURNと名前を8文字が入る範囲で大きくする。斜め上表示は復活させない。自分のSP権で相手を振り直して6を出させた場合もGodEyez判定。前候補542588c0は振り直しの実行者を問わないため両方対応。最新候補 994876ea62409836863f7c1b35b0d8222721b734（親542588c04edd6d9db391fde1b720196a1e96383f、正式main起点915dd62371559ad0d49595693c3dacc53993a1f5）、CI 52691780637。初心者試遊だけの帯、名前幅の11%（最大48px）、見出し17〜26px、320/384/430幅で漢字8文字・W8文字・Zar1を検査。プレイヤーSP権での相手振り直しの実勝敗・消費1回・HP条件・一騎打ち・OFF・非6・keep検査追加。最新候補全CI合格後のみ公開。以前の候補だけで完了扱いしない。一般公開禁止、新ガイド変更なし。


## 最新候補main反映
994876ea62409836863f7c1b35b0d8222721b734、CI52691780637 stages/public-worker/isolated-worker 全成功（voluntary-home対象外）。915dd62371559ad0d49595693c3dacc53993a1f5からahead2 behind0、承認済み4ファイルのみ確認しexpected_sha付き非force main反映成功。正式配信run: []。正式Worker deploy/account-smokeとPages成功待ち、限定公開前。一般公開は本人試遊確認後。新ガイド・旧ガイドの一般公開導線は別途。


## 最新Zar1限定公開完了
994876ea62409836863f7c1b35b0d8222721b734。正式Pages 52692514491 deploy成功、Worker 52692514536 deploy/account-smoke成功。候補CI52691780637も成功済み。Zar1限定公開完了、本人実機確認は未確認。一般公開未承認。一般公開時はプロローグへの名称変更・初回即開始・終了で初回スキップ・メニュー再プレイ・旧ガイド廃止。既存ガイド本文と演出維持。


## 最新本人指示：CPU名と色
「CPU1とかCPU2の名前表記やめる？ パイロットの名前にせん？ ブルとかアーキンとかの表示にかえようや あと、自分の名前を緑に。CPUの名前を赤にしよ。」初心者限定試遊CPU戦のみ変更。CPUはメインパイロットの名（中点前、例：ブル、アーキン、皇帝、INMA）、メイン排除後も墓地mainから元の名前を維持。自分は登録名・緑#72e7a3、CPUは赤#ff8585。機体下、FIRST TURN、ダイス名、勝者名に適用。内部ID・戦闘処理・手番枠色・プロローグ・対人戦・通常公開は維持。候補d0286e2870c6db32786606f13ab6d8d5a90055f5、base994876ea62409836863f7c1b35b0d8222721b734、CI 52695010167。変更4ファイル deck-battle-view.mjs, online.mjs, online.html, br-public-browser.mjs。320/384/430で8文字・ブル・アーキン・FIRST TURN両色・main喪失時維持、実際の1面アーツ/レイ表示を検査。全候補検査成功、main差分確認後非force、正式Worker deploy/account-smoke、Pages成功後のみZar1限定公開完了。一般公開は承認待ち。

本人追記：青ブルも普通の「ブル」表記。橙アーキン→アーキン、赤皇帝→皇帝と同様、色違いは同名表示。現候補はカードデータの同名を利用しているため対応済み。

本人追記：自分の名前は「名無しの騎士」または自分で決めた名前。限定CPU戦で名無しの騎士→Youの置換を停止し、プロフィール未取得時も自分の表示は名無しの騎士（CPUにしない）。登録名はそのまま緑。最新候補 193fd756785e5b7e384a92860cf6b774e6d94c0e、親d0286e2870c6db32786606f13ab6d8d5a90055f5、正式main起点994876ea62409836863f7c1b35b0d8222721b734、CI 52695291302。旧候補だけで公開しない。320/384/430幅で名無しの騎士を機体下・FIRST TURNで確認する検査追加。一般公開・プロローグ・対人戦は変更なし。

## CPU名・色・名無しの騎士候補の正式main反映
193fd756785e5b7e384a92860cf6b774e6d94c0e、CI52695291302 stages/public-worker/isolated-worker全成功、voluntary-home対象外。起点994876ea62409836863f7c1b35b0d8222721b734からahead2 behind0、承認済み4ファイルのみ。expected_sha付き非force main反映成功。正式配信run [{"id":52695941950,"name":"Deploy FRIEND Worker","status":"queued"},{"id":52695941850,"name":"Deploy website","status":"queued"},{"id":52695291302,"name":"Original BattleRoyal isolated candidate","status":"completed"}]。Worker deploy/account-smoke・Pages正式配信成功確認待ち。限定公開前、一般公開未承認、本人実機確認未実施。

## GodEyez説明冒頭の本人提案
「INMAによる戦闘サポート。」をGodEyezの?説明ダイアログの最初の段落にそのまま追加。他の説明・ルール・プロローグは変更なし。候補1c1716ae37022e08077bd84dcf591a68963534ec、base193fd756785e5b7e384a92860cf6b774e6d94c0e、CI52696286370。変更はonline.htmlとbr-public-browser.mjsのみ（実際に?を開いて冒頭文と閉じる操作を検査）。CPU名・色修正の正式Worker52695941950とPages52695941850の成功確認を先に行い、最新候補CI全成功かつmain差分確認後に非force main反映。正式Worker deploy/account-smoke・Pages成功まで限定公開前。一般公開未承認。

## GodEyez説明追加 main反映
CPU名・文字色・名無しの騎士のWorker52695941950 deploy/account-smoke、Pages52695941850 deploy成功確認。説明候補1c1716ae37022e08077bd84dcf591a68963534ec CI52696286370 stages/public-worker/isolated-worker全成功、voluntary-home対象外。base193fd756785e5b7e384a92860cf6b774e6d94c0eからahead1 behind0、承認2ファイルのみ。expected_sha付き非force main反映成功。正式配信run [{"id":52696823373,"name":"Deploy FRIEND Worker","status":"queued"},{"id":52696823312,"name":"Deploy website","status":"queued"},{"id":52696286370,"name":"Original BattleRoyal isolated candidate","status":"completed"}]。正式Worker deploy/account-smoke・Pages成功確認待ち、全修正の限定公開前。一般公開未承認、本人実機確認未実施。

## 全修正Zar1限定公開完了
対象main 1c1716ae37022e08077bd84dcf591a68963534ec。正式Worker52696823373 deploy/account-smoke、Pages52696823312 deploy全成功確認。CPU名・色・名無しの騎士とGodEyez説明追加のZar1限定公開完了。本人実機未確認。一般公開未承認。既存プロローグの台詞・演出・戦闘ルールは今回変更なし。次は本人試遊確認後、承認済み一般公開導線（プロローグ初回即開始・終了スキップ・再プレイ・旧ガイド廃止）を別途実装・検査。

## 16:34 本人試遊後：プロローグ画像読み込みと戦闘名
30310.mp4で冒頭アーツ機体・パイロットおよびINMA画像がセリフ後に遅れて表示されることを確認。本人指示：読み込み改善、戦闘画面で自分は名無しの騎士または登録名で緑、ブル・ファンは赤。会話の話者名・台詞・演出・パイロットカード・ルールは変更しない。候補 12676d412845949d3a28d81b2408174f95d7189b、base 1c1716ae37022e08077bd84dcf591a68963534ec、CI 52704469634。lesson-entry.mjsで冒頭3画像をAPIと並行で先読み・decode、他の登場カードも先読み。初回/再開の表示を冒頭画像decodeまで待機、失敗時既存エラーと再読み込み。lesson-service.mjsで認証済みactor.nameをlesson-readに返す、lesson-client.mjsで通常攻略の名前・色を共有、lesson.cssと実Workerブラウザ検査br-public-browser.mjs追加。承認5ファイルのみ。一般公開禁止。全候補CI成功・最新mainとの差分確認後非force expected_sha付きmain反映、正式Worker deploy/account-smoke・Pages成功後のみZar1限定公開完了。本人端末の改善確認未実施。

## 16:34 プロローグ修正：正式main反映
候補12676d412845949d3a28d81b2408174f95d7189b、CI52704469634 stages・isolated-worker・public-worker全成功（voluntary-home対象外）。base1c1716ae37022e08077bd84dcf591a68963534ecからahead1 behind0、承認5ファイルのみ、owner認証維持・一般GodEyezフラグOFF確認。expected_sha付き非force main更新成功。正式Worker 52705088318、Pages 52705088327 開始（queued）。正式Worker deploy/account-smoke・Pages成功確認まで限定公開前。本人実機確認未実施。一般公開は未承認。

## プロローグ画像先読み・戦闘名：Zar1限定公開完了
対象12676d412845949d3a28d81b2408174f95d7189b。正式Worker52705088318 deploy/account-smoke、Pages52705088327 deploy全成功確認。Zar1限定公開完了。本人実機での画像読み込み・名前色確認は未実施。一般公開未承認。既存プロローグの台詞・戦闘ルール維持。限定公開確認タスク停止対象。

## 一般公開承認・公開候補（2026-12-30）
茜が最新限定公開を実機確認「完璧！」「一般公開しようぜ」。今回の指示：アップデート以降全員（Zar1含む）TOPのファンブルズ入口から初回即アーツ登場、INDIEGAME.JPへの送信済みメールの実URL https://zaamd-friend.zaamd-support.workers.dev/battleroyal/online.html も初回同様、2回目はメニュー。プロローグ終了でスキップ、完了後メニュー、メニューから再プレイ、旧ガイドと初心者限定モード廃止。プロローグの台詞・演出・戦闘ルールは変更禁止。未解放者は士/アーツ・デッキ12枚アーツ、攻略進捗で解放、既存の所持カード・攻略/ランキング記録は消さない。色付き所持（おみくじ/お守り/CHIP交換共通のownedBattleRoyalPilots）から赤皇帝→帝、青ブル/INMA/クル→騎、橙アーキン→王を追加解放、所有機体は重複表示しない。GodEyezは試遊同様初期ON（既存の通常用設定があれば尊重）、6面まで、ON開始攻略ランキング対象外。プロローグ自体はCHIP/ランキングなし。
候補 feat/br-prologue-public-release 2829b2aff2aa3a807b32bc04b0529a52a046c8fa、正式main起点12676d412845949d3a28d81b2408174f95d7189b、CI52709777229。先行b42a404a CI52709445947のstages成功、新公開検査はテスト名9文字で登録失敗。候補修正済み、公開検査再実行中。公開フラグ3種と別の初回記録brPrologueSeenV1、ゲストの再入場cookie、既存ゲスト登録引継ぎ、既存旧ガイドAPI無効/リンクredirect、公開CPU表示を試遊同様化。実Worker・モバイルブラウザでTOP/メール直URL/ゲスト/Zar1相当owner/再生/終了/全ステップ完了/実CHIP交換/全色カードを検査。旧版回帰も維持。全候補CI成功（stages/isolated-worker/public-worker/released-prologue）、最新mainとの差分確認、他の並行新年イベント変更を巻き戻さずexpected_sha付き非force main反映。失敗ログ調査・必要最小限修正・再検査。正式Worker deploy/account-smoke・Pages対象SHA成功、公開URLの未認証初回リダイレクト・実公開内容確認後のみ『一般公開完了』と通知。一般公開前。本人実機での新導線確認は未実施。

## 一般公開候補の検査更新
2829b2afのCI52709777229はstages成功、released-prologueの実ブラウザでローカルプロキシのTOPリンクを相対URLに変換したため既存base hrefでGitHub Pagesの誤ったパスに遷移（実サービスの絶対URLは変更なし）。テスト用プロキシのみ絶対ローカルoriginに修正。最新候補1913632d2eb06fd3783e3d283a8ee8dfd904569d、CI52710097742、正式main起点12676d41。公開前。最新候補の全4job成功後にのみmain反映・正式配信確認。Fumblez一般公開確認タスクは一般公開承認内容へ更新済み。旧限定公開禁止の引き継ぎは今回の明示承認で解除。

## 一般公開候補main反映 1913632d
CI52710097742 stages・isolated-worker・public-worker・released-prologue全成功、voluntary-home対象外。最新main12676d41起点ahead5 behind0、承認13ファイルのみ、公開フラグ3種ON、expected_sha付き非force main更新成功。対象1913632d2eb06fd3783e3d283a8ee8dfd904569d。正式配信run [{"id":52710764365,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":52710764411,"name":"Mission05 adaptive goal release gate","status":"queued","conclusion":null},{"id":52710764370,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":52710097742,"name":"Original BattleRoyal isolated candidate","status":"completed","conclusion":"success"}]。正式Worker deploy/account-smoke・Pages対象SHA成功と公開URLの初回導線確認後のみ一般公開完了。現時点は一般公開前、本人実機未確認。

## 一般公開正式配信成功・実URL確認
1913632d2eb06fd3783e3d283a8ee8dfd904569d 正式Worker52710764365 deploy/account-smoke、Pages52710764370 deploy全成功。Mission05回帰52710764411全成功。公開URLへのこちらのweb/container直アクセスはネットワーク制約で不可。mainを変更せず検証専用branch verify/br-public-live-20261230、commit743dcc0873153e812680c7b4e982f4a14c94edcc の読み取り専用GitHub Actionsで本番未認証初回302、公開プロローグHTML、通常メニュー入口、公開JSの確認開始。run [{"id":52711727756,"name":"Verify published Fumblez prologue","status":"in_progress","conclusion":null}]。アカウント・対戦の新規作成なし。成功後のみ一般公開完了通知・本人実機未確認明示・自動タスク停止。

## Fumblezプロローグ・GodEyez・カード進捗 一般公開完了
対象main 1913632d2eb06fd3783e3d283a8ee8dfd904569d、候補CI52710097742全対象4job成功。Worker52710764365 deploy/account-smoke、Pages52710764370 deploy、Mission05回帰52710764411全成功。本番読み取り専用CI52711727756 live-readonly成功。メール送付済み直接URLの未認証初回302→prologue.html、通常入口、公開プロローグHTML、メニュー再プレイリンクとJS確認済み。初回/再入場・全色所持解放・旧ガイド廃止・GodEyezは候補実ブラウザ検査成功。一般公開完了。新一般公開導線の本人スマホ実機は未確認。公開確認自動タスク停止対象。

## 一般公開本人実機確認・RULE記載修正
茜が一般公開後に本人スマホ確認「素晴らしい！完成してたよ！」、RULEの初期デッキ12種類各1枚の古い記載を発見、他のルールも確認依頼。現行実装と照合し、RULE本文のみ初期士/アーツ12枚、1〜6面の解放（官・軍は3面で撃破してクリア）、色付き所持による対応機体解放、全11面/コンティニュー回数順上位6名/同数先着、GodEyez生存機体のHP比較・6面まで・ON開始ランキング対象外、旧ガイドリンクをプロローグへ修正。ゲーム処理・プロローグ台詞・図版・既存レイアウト変更なし。候補720e265521ce99567e81c67ddcea806389a374b6、base1913632d2eb06fd3783e3d283a8ee8dfd904569d、branch feat/br-prologue-public-release、CI52714614324、変更2ファイル（deck-rules.html、public-rule-copy.test.mjs）。全4対象CI成功後に最新main差分確認・非force expected_shaで反映、正式Worker deploy/account-smoke・Pages成功後のみRULE修正一般公開完了。現在RULE修正一般公開前、先のゲーム一般公開は完了。

## RULE修正とCPU勝利報酬変更 承認済み
茜が95→58 CHIP案を明示承認。CPU1〜6面各3、7〜8面各5、9〜11面各10、合計58。対人戦20、交換50、イベント報酬、既受領残高・既存決済済receipt変更なし。ボス撃破による色付きカード解放なし（所持のみ）も再検査追加。RULEに報酬、ボス非解放を記載、前候補720e2655のRULE修正込み。最新候補2b59af54bf6eed439932aaefd712dad93f25e2b4、branch feat/br-prologue-public-release、main起点1913632d2eb06fd3783e3d283a8ee8dfd904569d。CI [{"id":52715937486,"name":"Original BattleRoyal isolated candidate","status":"queued","conclusion":null}]。全4対象job成功後に最新main比較・非force expected_sha付き反映、正式Worker deploy/account-smoke・Pages成功後にRULE/報酬修正一般公開完了。以前のゲーム一般公開は完了済み。現時点修正一般公開前。

## RULE・報酬修正 main反映 2b59af54
CI52715937486 stages/isolated-worker/public-worker/released-prologue全成功、voluntary-home対象外。main1913632d起点ahead2 behind0、承認範囲9ファイルのみ、expected_sha付き非force main更新成功。対象2b59af54bf6eed439932aaefd712dad93f25e2b4。正式配信run [{"id":52716514006,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":52716513973,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":52715937486,"name":"Original BattleRoyal isolated candidate","status":"completed","conclusion":"success"}]。正式Worker deploy/account-smoke・Pages対象SHA成功後のみRULE・報酬修正一般公開完了。現時点一般公開前。

## RULE・報酬修正 一般公開完了 2b59af54
候補CI52715937486全対象4job成功。main 2b59af54bf6eed439932aaefd712dad93f25e2b4、正式Worker52716514006 deploy/account-smoke成功、Pages52716513973 deploy成功を確認。CPU勝利報酬3/5/10（全11面58）、PvP20維持、RULE修正とボス非解放検査完了。一般公開完了。今回の修正後の本人実機未確認。公開確認自動タスク停止対象。

## RULEネタバレ削除（本人指示・12/30）
本人「また11面あることとか3面は官と軍があることとかルールで言っちゃってるよ。報酬についても11面あること言わないんなら書かなくていいよ」。攻略の総面数、各面での登場機体・解放時期、ボス面範囲、勝利報酬の節（対人戦含む）をRULEから削除。ランキングは攻略クリア時のコンティニュー回数順、カード解放は攻略を進めると機体/パイロット解放、色付きは攻略で解放されないと記載。GodEyezの6面までの有効期限は必要な機能説明として保持、本人指定の説明と整合。実ゲーム・報酬3/5/10・プロローグ・既存図版変更なし。再混入防止テスト追加。候補def7df3d8899d024112bda45185b2043bde5b08f、branch feat/br-prologue-public-release、起点main2b59af54bf6eed439932aaefd712dad93f25e2b4、変更2ファイル。CI [{"id":52721136593,"name":"Original BattleRoyal isolated candidate","status":"in_progress","conclusion":null}]。全4対象job成功後にmain最新比較、非force expected_sha付き反映、正式Worker deploy/account-smoke・Pages成功確認後のみRULE修正一般公開完了。現時点修正一般公開前。今後攻略面数・敵・解放段階・面別報酬のネタバレ禁止。

## RULEネタバレ削除 main反映 def7df3d
CI52721136593全対象4job成功、main2b59af54からahead1 behind0、承認範囲2ファイルのみ、非force expected_sha付きmain反映成功。正式配信run [{"id":52721819927,"name":"Deploy website","status":"queued","conclusion":null},{"id":52721820015,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":52721136593,"name":"Original BattleRoyal isolated candidate","status":"completed","conclusion":"success"}]。Worker deploy/account-smokeとPagesの対象SHA成功を確認後に一般公開完了とする。現時点一般公開前。

## RULEネタバレ削除 一般公開完了 def7df3d
候補CI52721136593全4対象job成功、main反映def7df3d8899d024112bda45185b2043bde5b08f。正式Worker52721820015 deploy/account-smoke成功、Pages52721819927 deploy成功確認。総面数・面ごとの敵/解放時期・ボス面・勝利報酬節を削除したRULE一般公開完了。実ゲーム・報酬変更なし。本人スマホ確認のみ未実施。

## 12/30 深夜 プロローグ詳細計測（一般公開前）
本人TikTok再宣伝990円、直接URL。22:31ゲスト7・ガイド戦闘中2・通常戦闘0、23:25ゲスト21・ガイド戦闘中15・メニュー4・通常戦闘0。本人「そんなの調べられるなら調べれるようにしよう」。候補 feat/br-prologue-public-release 365d9e9785edc129be1400e97698c520486da388、起点main 68c813cac3b665c49210912ee39973bbeafa8d78（MISSION連射修正を維持）。変更5ファイル rear-line-analytics.mjs, lesson-client.mjs, lesson-service.mjs, prologue-release.test.mjs, br-public-browser.mjs。既存のガイド大分類とは別の集計キーにプロローグの最後に記録された具体的セリフ・選択・演出番号、開始/完了/明示途中終了（位置つき）を保持。15秒間隔の最新場面＋ページ非表示/離脱時送信、既存正答APIと完了・終了処理で補完。30分内同一ランの古い場面から移動、重複・遅着除外、日上限1500/活動トークン256、30日分、ランのランダムIDのみ一時保持、運営者本人除外。過去の詳細は復元不可。集計は任意でゲーム中断しない。セリフ/ゲーム/UI/戦闘ルールは変更なし。旧ガイドを含む従来項目は名称を併記。単体テストと公開実Worker・実スマホ幅の初回テレメトリー、完了/途中終了表示、権限制限試験追加。候補run [{"id":52770685983,"status":"in_progress"}]。候補全4対象job合格後、最新main比較し新年イベント含む並行変更を巻き戻さず非force expected_sha付きmain反映、正式Worker/Pages全成功後一般公開完了。初回候補80123286のCIだけでは公開不可。本人実機未確認。

### 23:34 到達位置表示改善
本人「そのきさいじゃどこまで進んだのかわからんな」。全125場面を導入1〜9、初戦10〜30、反撃31〜63、ブル戦64〜105、戦闘後106〜125に分け最終到達区間を集計、場面番号/全場面数と割合を表示。折りたたみで具体的セリフ・演出・選択、途中終了位置を表示、完了は別行。割合は時間・完了率ではない。新候補 003d9d8d8b7c90f0912e9e625342df0f635ab318、CI [{"id":52771331696,"status":"in_progress"}]。最新候補のみ検査後反映、プロローグ本体は無変更、一般公開前。

### プロローグ詳細計測 main反映
候補003d9d8d CI52771331696全4対象job成功、voluntary-home対象外。main 68c813caからahead3 behind0、承認5ファイルのみ、expected_sha付き非force反映成功。正式配信run [{"id":52771955652,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":52771955723,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":52771331696,"name":"Original BattleRoyal isolated candidate","status":"completed","conclusion":"success"}]。正式Worker deploy/account-smoke・Pages全成功後のみ一般公開完了。現時点一般公開前。

### プロローグ詳細計測 一般公開完了
main 003d9d8d8b7c90f0912e9e625342df0f635ab318、正式Worker run 52771955723 deploy/account-smoke成功、Pages run 52771955652 deploy成功。本人の実機および実利用集計は未確認。アクセス分析のプロローグ詳細で新規記録を確認可能。過去の詳細は復元不可。

## 12/31 戦闘一時通知の視線統一（一般公開前）
本人動画30413.mp4でギルATモード確定重複、ダイス上下Zar1の重複を指摘。「異なる文字表示を一度に別々の場所に表示するのは基本ご法度」「プロローグとCPU戦、オンライン戦を全部同じ形式」。現行共通deck-battle-viewでダイス下の旧You相当名を削除、選択中の重複・戦闘バナー、モード下段、PICK、勝敗、ドロー、各種効果の通知を一箇所へ。カード・操作・ダイスのグラフィックや既存タイミング、HP/DF、数値、振り直し時間、報酬・敗北回数・ゲスト受取条件、セリフ・ルールは維持。プロローグの会話時は会話に集中。古い非デッキ保存対戦は変更の影響を受けない。main基点003d9d8d8b7c90f0912e9e625342df0f635ab318、候補feat/br-prologue-public-release 134a89b592ae1aaa15af62982ef63ae731b0b8f1（初回50209e39、修正134a89b5）。最新CI52837610914、4対象job成功後、最新main差分確認、新年イベント含む並行変更の巻き戻し禁止、expected_sha非force main反映、正式Worker/Pages成功確認。新しい表示の実機未確認。既存の実素材縦画面検査に重複非表示・ダイス下名削除・カード拡大モード・PICK・能力通知の確認追加。追加変更は本人指定範囲のみ。
