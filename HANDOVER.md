# 鋼王騎帝 -ツァームド- 公式交流サイト 制作引き継ぎ

最終更新: 2026-12-04 (JST) / 制作チャット上限からの復旧

## 最初に読むこと
- 対象は Zaamd-Web のみ。Zaamd2（本編アプリ）は完全に分離し、無断変更禁止。Firebase禁止。通信は Cloudflare Workers + SQLite Durable Objects。
- ユーザーはスマホ一台で制作・確認。既存の完成機能・ゲームルールは原則凍結。仕様変更や素材不足はユーザーに確認する。
- 本ファイルは専用ブランチ `docs/handover` のルートに置き、main/検証ブランチへマージしない。公開配信対象外。リポジトリ自体は公開のため、秘密・認証情報・個人情報は記録しない。
- 各工程の完了（実装、検証、修正、公開等）ごとに本ファイルを更新してコミット。作業開始時はまず本ファイルを読み、main、検証HEAD、Actionsを照合。過去チャット・全コード・全ログの読み直しを避ける。対象ファイルと必要な差分/失敗箇所だけ取得する。
- 実装済み、テスト済み、公開済みを厳密に区別。最新の正常公開を守り、検証結果が揃う前にmainへマージしたりWorkerをデプロイしない。

## 現在の状態（GitHubで確認）
- 本番: main = 70b21f93af7e9bbdc0da0f7a736ea396e673c867 (Improve discoverability with clear robot strategy game introduction)。
- Pages公開: Deploy website run 46991880283 成功、deploy-pages ステップ成功。公開サイトの実機挙動は今回未確認。
- 検証: prototype/online-cpu-practice = 46904a1ef19586123997738df73076c54a42d72e (Test both ONLINE profiles and winner on victory and defeat screens)。mainに対して28コミット先行、0遅れ、20ファイル差分。未マージ。
- Actions: Test ONLINE CPU practice run 47268145810（上記検証HEAD）。初回job 144823820386 は既存ルール/CPU/アカウントのNodeテスト工程成功、BGM準備中にキャンセル、スマホブラウザテストはスキップ。失敗と混同しない。
- 2026-12-04、同じjobの再実行を要求し成功応答。再試行job 144828361702: in_progress / 最終結論未確定。工程: Set up job: success / Run actions/checkout@v4: success / Run actions/setup-node@v4: success / Test existing rules and practice: success / Prepare verified BGM durations: success / Test mobile browser with mocked network only: in_progress / Post Run actions/setup-node@v4: pending / Post Run actions/checkout@v4: pending。次回は同runの最新attemptのjobsと結論を確認。
- 公開ワークフロー .github/workflows/pages.yml はmainへのpushで公開し、site/の明示されたファイルのみ配信。HANDOVER.mdはその対象外。Workerの自動デプロイもmainへの対象パスpushのみ（workflow_dispatchを誤操作しない）。今回はmain・検証コード・本番Workerに変更なし。

## 進行中の採用仕様・実装状況
- ONLINE: 入場で端末側CPU戦、自動マッチングを並行し成立時は対人戦に移行。CPU勝敗はランキングに反映しない。通信障害時もCPU戦を継続。検証ブランチで実装・テストコードあり、全ブラウザテスト合格未確認。
- 難易度 NORMAL（初期CPU相当）、HARD（従来CPU）、GAMER（より強い探索型）。3種類の選択UIと分岐を確認。HARDが初期選択。GAMERの実力、スマホ負荷、NORMAL/HARDとの差は実戦評価が残る。既存ルールを変えず、兵への攻撃・兵ストック投入・核を狙う判断などを検証する。
- PLAYER: KING/KNIGHT/EMPERORの12アイコン、83選択式セリフ（player-account.mjsの定義数を確認）。本編で使われていたキャラクターのセリフであり、自由入力16文字ではない。アイコンとセリフ独立選択・保存。交流サイトはチップなし、無料。
- 対人マッチ時は両者の名前・アイコン・一言セリフ、VICTORY/LOSEでは勝者の名前・アイコン・一言セリフを表示。未登録者は名無しの騎士・暫定騎士シンボル。既存登録者の未設定値はアーツ（fighter）と闘:database。関連実装・テストコードあり。実際の全アイコン素材表示、保存/再読込、未登録表示はブラウザ検証を要する。
- 既存戦績、FRIEND、LOCAL、TRAINING、MISSION、COMMUNITY、DATABASE、RULE、NEWS、MOVIE、SOUNDなどは無断変更しない。CPU待機は既存通信制限に配慮し、本番で負荷の大きい試験をしない。

## 作業対象の目印
- CPU: friend-cpu.mjs / friend-cpu-engine.mjs（既存ルールから生成）/ friend-cpu-page.mjs / friend-cpu.test.mjs
- マッチング・画面: friend-match.mjs / friend-test-page.mjs / friend-worker.js / friend-cpu-ui.test.mjs / friend-match-ui.test.mjs / friend-separation-ui.test.mjs
- プロフィール: player-account.mjs / player-service.mjs / player-page.mjs / player-integration.mjs と各test
- 検証: .github/workflows/test-online-practice.yml（Node 22、ルール/CPU/アカウント、BGM準備、Playwrightモバイル・モック通信）。
- 公開: .github/workflows/deploy-friend.yml / .github/workflows/pages.yml。Pagesは必要な場合に同一コミットのWorkerデプロイ成功とヘルスチェックを待つ。

## 次の工程（優先順）
1. run 47268145810 の再試行結果を確認。未完了なら状態を正確に報告し、失敗時のみ該当ステップの必要最小限のログを取得して修正。修正は同じ検証ブランチで、重複実装禁止。
2. ブラウザ試験でCPU単独/通信断/待機解除/2人マッチ/対戦切替/戦績非反映/ゲストと登録者/勝敗表示/プロフィール変更保存を確認。テストが対象を網羅しない場合だけ追加。12アイコン素材が公開アセットに実在し、表示されるかも確認する。
3. GAMERの強さ・速度・スマホ操作性を評価し、必要なら改善。ユーザーはまず遊びながら待てる形を優先。難易度の追加を理由に既存ルールを変更しない。
4. mainとの差分を確認し、テスト合格を記録。本番公開はユーザーに状況を報告し、公開の合意後に行う。公開後はWorker/PagesのActions結果と実際のサイト、既存FRIEND/ONLINE/PLAYERを確認する。問題時は正常公開コミットを基準に復旧方針を決める。
5. 各工程完了時に本ファイルを更新。最新正常公開SHA、検証HEAD、テストrun/job ID・結果、残タスクを最新にする。

## 参照先
- https://github.com/dreixbefehl-collab/Zaamd-Web
- https://dreixbefehl-collab.github.io/Zaamd-Web/
- https://github.com/dreixbefehl-collab/Zaamd-Web/actions/runs/47268145810
- https://github.com/dreixbefehl-collab/Zaamd-Web/actions/runs/46991880283
