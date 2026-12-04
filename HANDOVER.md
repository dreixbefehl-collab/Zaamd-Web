# 鋼王騎帝 -ツァームド- 公式交流サイト 制作引き継ぎ

最終更新: 2026-12-04 (JST) / 制作チャット上限からの復旧

## 最初に読むこと
- 対象は Zaamd-Web のみ。Zaamd2（本編アプリ）は完全に分離し、無断変更禁止。Firebase禁止。通信は Cloudflare Workers + SQLite Durable Objects。
- ユーザーはスマホ一台で制作・確認。既存の完成機能・ゲームルールは原則凍結。仕様変更や素材不足はユーザーに確認する。
- 本ファイルは専用ブランチ `docs/handover` のルートに置き、main/検証ブランチへマージしない。公開配信対象外。リポジトリ自体は公開のため、秘密・認証情報・個人情報は記録しない。
- 各工程の完了（実装、検証、修正、公開等）ごとに本ファイルを更新してコミット。作業開始時はまず本ファイルを読み、main、検証HEAD、Actionsを照合。過去チャット・全コード・全ログの読み直しを避ける。対象ファイルと必要な差分/失敗箇所だけ取得する。
- 実装済み、テスト済み、公開済みを厳密に区別。最新の正常公開を守り、検証結果が揃う前にmainへマージしたりWorkerをデプロイしない。

## 現在の状態（GitHubで確認）
- 本番: main = 8f688febde74fe40d2b751ff4b0f48b5b3d78b64（ユーザーが Zaamd_Profile_Icons.zip のみ追加）。以前の正常公開SHA 70b21f93af7e9bbdc0da0f7a736ea396e673c867。アップロード後のPages: [{"id":47271867052,"status":"completed","conclusion":"success","name":"Deploy website"}]。機能は未公開。
- Pages公開: Deploy website run 46991880283 成功、deploy-pages ステップ成功。公開サイトの実機挙動は今回未確認。
- 検証: prototype/online-cpu-practice = ad9215a4ea67a71871335c79b05d0088681607f1。報酬保護run 47274449620 全工程合格。CPU勝利統合試験run 47274802023: [{"id":144845856065,"status":"completed","conclusion":"success","steps":[{"name":"Set up job","conclusion":"success"},{"name":"Run actions/checkout@v4","conclusion":"success"},{"name":"Run actions/setup-node@v4","conclusion":"success"},{"name":"Test existing rules and practice","conclusion":"success"},{"name":"Prepare verified BGM durations","conclusion":"success"},{"name":"Test mobile browser with mocked network only","conclusion":"success"},{"name":"Post Run actions/setup-node@v4","conclusion":"success"},{"name":"Post Run actions/checkout@v4","conclusion":"success"},{"name":"Complete job","conclusion":"success"}]}]。今回HEADで実workerdローカルHTTP/SQLiteの報酬試験を追加。新run: [{"id":47275025798,"status":"in_progress","conclusion":null}]。未公開。
- Actions: Test ONLINE CPU practice run 47268145810（上記検証HEAD）。初回job 144823820386 は既存ルール/CPU/アカウントのNodeテスト工程成功、BGM準備中にキャンセル、スマホブラウザテストはスキップ。失敗と混同しない。
- 2026-12-04 再試行job 144828361702 / run 47268145810: completed / success。全工程成功（既存ルール/CPU/アカウントNodeテスト、BGM準備、モック通信スマホブラウザテスト）。検証HEAD 46904a1ef19586123997738df73076c54a42d72e。
- 公開ワークフロー .github/workflows/pages.yml はmainへのpushで公開し、site/の明示されたファイルのみ配信。HANDOVER.mdはその対象外。Workerの自動デプロイもmainへの対象パスpushのみ（workflow_dispatchを誤操作しない）。今回の担当は検証コードと引き継ぎ資料のみ変更。本番Workerには変更なし。

## 進行中の採用仕様・実装状況
- ONLINE: 入場で端末側CPU戦、自動マッチングを並行し成立時は対人戦に移行。CPU勝敗はランキングに反映しない。通信障害時もCPU戦を継続。検証ブランチで実装・テストコードあり、既存自動ブラウザテスト合格。実機・実通信は未確認。
- 難易度 NORMAL（初期CPU相当）、HARD（従来CPU）、GAMER（より強い探索型）。3種類の選択UIと分岐を確認。HARDが初期選択。GAMERの実力、スマホ負荷、NORMAL/HARDとの差は実戦評価が残る。既存ルールを変えず、兵への攻撃・兵ストック投入・核を狙う判断などを検証する。
- PLAYER: KING/KNIGHT/EMPERORの12アイコン、83選択式セリフ（player-account.mjsの定義数を確認）。本編で使われていたキャラクターのセリフであり、自由入力16文字ではない。アイコンとセリフ独立選択・保存。最新のユーザー決定: 登録者限定チップ制度へ変更。ONLINE CPU NORMAL勝利1、HARD勝利3、GAMER勝利5、対人戦勝利10チップ。2026-12-04追加決定: CPU戦中に対人戦へ切替時、登録者へ補填2チップ。各12キャラ15チップで交換（全180）。チップ制度は部分実装（対人勝利10・残高/所有/交換・PLAYER UI）。CPU報酬の発行・検証・表示は未実装。初期0・未交換はシンプルな♞・永久所有/再選択無料・セリフ無料・対象外モード報酬なしは提案済みの詳細。CPUは端末処理のため不正/二重受領対策要設計。
- 対人マッチ時は両者の名前・アイコン・一言セリフ、VICTORY/LOSEでは勝者の名前・アイコン・一言セリフを表示。未登録者は名無しの騎士・暫定騎士シンボル。未設定/未所有アイコンはguestへ変更済み。セリフ初期値は闘:database。関連実装・テストコードあり。実画像ZIPのハッシュ一致、13枚の320×320 WebPと破損なしを確認。新URL assets/profile-icons/{id}.webp、guest.webp（簡素な♞）を使用。実画像ブラウザ検証 run 47272191742 合格。実環境のPLAYER CSPが旧画像パスだったため今回修正、再検証中。
- 既存戦績、FRIEND、LOCAL、TRAINING、MISSION、COMMUNITY、DATABASE、RULE、NEWS、MOVIE、SOUNDなどは無断変更しない。CPU待機は既存通信制限に配慮し、本番で負荷の大きい試験をしない。

## 作業対象の目印
- CPU: friend-cpu.mjs / friend-cpu-engine.mjs（既存ルールから生成）/ friend-cpu-page.mjs / friend-cpu.test.mjs
- マッチング・画面: friend-match.mjs / friend-test-page.mjs / friend-worker.js / friend-cpu-ui.test.mjs / friend-match-ui.test.mjs / friend-separation-ui.test.mjs
- プロフィール: player-account.mjs / player-service.mjs / player-page.mjs / player-integration.mjs と各test
- 検証: .github/workflows/test-online-practice.yml（Node 22、ルール/CPU/アカウント、BGM準備、Playwrightモバイル・モック通信）。
- 公開: .github/workflows/deploy-friend.yml / .github/workflows/pages.yml。Pagesは必要な場合に同一コミットのWorkerデプロイ成功とヘルスチェックを待つ。

## チップ制度の今回の実装
- 既存アカウントは残高未設定を0、所有未設定を空配列扱い。新規も0。guest無料、未所有アイコンの装備はサーバーが拒否。交換価格15固定、同じアイコンへの再交換は追加消費なし。残高・所有を同一ストレージトランザクションで更新。対人勝利10は既存の戦績確定処理に追加し、同一対戦の二重受領を防ぐ。残高・所有一覧は本人アカウントAPIのみ返し、対戦相手へは公開しない。交換後は選択状態にしてプロフィール保存で装備（今回のUI判断）。
- 次: CPU報酬。端末が申告する勝利/難易度だけを信頼しない。サーバー発行の一回限りの試合識別子と、難易度を固定した検証可能な対戦記録などを検討。通信断時もローカル対戦は継続、報酬の受取可否は検証設計後に明確化。CPU戦の戦績非反映を維持し、通信負荷も検証。勝利演出で報酬表示も残る。

## CPU報酬検証試作（2026-12-04）
- friend-cpu-replay.mjs / friend-cpu-replay.test.mjs を追加。固定seed、相対時間、許可された操作だけを再現し、結果はエンジンから算出する。未終了・改ざん操作・過大な記録等を拒否。friend-cpu.mjsに検証モードを追加（GAMERは検証時だけ探索上限を時間から返信数へ変更、通常プレイは変更なし）。RPS自動タイムアウトは現段階の検証では拒否する。通常ゲームルールは変更なし。
- 未接続: サーバー発行の試合ID・seedとアカウント紐付け、難易度固定、報酬の原子的確定と二重受取対策、端末記録、受取UI、通信断時の扱い。公開エンドポイントはまだ追加していない。固定seedの事前探索/記録偽造を完全には防げない。Cloudflare無料枠でフル再現（特にGAMER）のCPU時間とデータサイズを検証し、必要なら方式を変更する。CPU報酬の付与は未実装。
- 次は新runの結果を確認、失敗時は該当テストのみ修正。通常プレイ・既存機能を凍結し、CPU報酬を繋ぐ前に検証方式の性能と不正耐性を確認。

## CPU報酬チケット試作（2026-12-04）
- player-cpu-reward.mjs / player-cpu-reward.test.mjs を追加。登録者ごとに現在の試合ID・seed・難易度・期限を管理する部品、サーバーで検証した勝敗に基づく1/3/5チップ確定、同一IDの再確定では同じ受領結果を返す。別アカウント、期限切れ、難易度不一致、経過時間不整合を拒否。CPU勝敗は戦績へ反映しない。現時点では実際のストレージトランザクション/API/UIへ未接続。試合ID発行間隔1秒、期限60分、再現時間45分、ログ最大5000件、CPU tick間隔上限2500msは試作上の仮制限であり実機評価後に見直す。画面非表示・RPSタイムアウトなどで報酬が検証不能になる場合の扱いも未確定。
- 再現テストでNORMAL/HARD/GAMERの完走・ログサイズ・再現処理時間を計測するよう変更。CPU tickを意図的に省略する操作も検出。GitHub Actionsで計測、実測結果は未確認。通常ゲームは変更しない。
- Cloudflare公式の通常Free WorkerはHTTP CPU 10ms、DOのドキュメントでは呼出し既定30秒。実際の契約・runtime・CPU使用量は未確認。全再現は本番対戦と同じDOの処理を長時間占有させないこと。必要なら検証専用DO/分割・通信負荷制限を検討。課金プランへ無断移行禁止。
- 次: 新runの結果と計測値を確認。再現結果を実アカウントへ付与する前に、安全なルーティング、トランザクション、通信失敗時の再送、難易度固定と試合終了演出を設計・実装。公開は行わない。

## CPU報酬サーバー接続（2026-12-04）
- player-service.mjs / player-cpu-reward.mjs / friend-worker.js / wrangler.jsonc に認証付きcpuTicket/cpuClaimを実装。cpuClaimから内部専用のcontext予約・検証用DO・settleへ分ける。結果は既存アカウント格納のトランザクションで確定。外部から内部verdictを直接送れない。別アカウント・期限・重複・不正ログ・並行受領を拒否。45秒の予約/最大3試行は暫定の負荷保護。検証DOは試合ID別、通常対戦と同じDOを長時間占有しない。wrangler v2 migration は検証ブランチのみ。Cloudflareへ未デプロイ。
- player-cpu-service.test.mjs を追加し、認証・予約・無効証明・再試行・5チップ一回だけ・ランキング非反映を検証する。テスト/本番Workerデプロイ前のテスト設定に追加。実際のHTTP/DO構成はまだローカル統合試験が必要。
- 未実装: CPU画面へのチケット/seed/記録接続、勝利時の申請/再送・報酬表示、ゲスト/オフライン/画面非表示・RPSタイムアウト時の扱い、対人勝利のチップ獲得表示。CPU再現の計測値・本番Free環境のCPU/通信負荷は未確定。既存ルールの無断変更・課金移行・本番公開禁止。
- 次は新runの合否と前runのベンチマークを確認。CPU画面へ接続する際、チケット発行に失敗してもCPU戦は開始/継続させ、報酬未確定を正確に表示する。記録制限・時計・再送・マッチング移行との競合をテストする。

## CPU画面接続（2026-12-04）
- 前run 47273101354 job 144840232117 のログ実測: NORMAL 98ms/132イベント/4719B、HARD 98ms/74イベント/2197B、GAMER 307ms/56イベント/1729B。GitHub上の短い試験対戦のwall時間であり、本番DOのCPU時間・最長対戦の上限を保証しない。
- friend-cpu-page.mjs をチケット/seed・操作記録・勝利申請に接続。ONLINE内のiframeのみreward=1で有効化。開始時のチケット取得は最大3.5秒で失敗時は報酬対象外と表示してCPU戦を継続。勝利で確定済みの報酬と残高表示、通信失敗時の手動再確認を追加。試作段階の相対時計・RPS自動タイムアウトの報酬対象外・45分/5000イベント上限あり。GAMERは報酬付き試合でのみ検証モードの決定的探索。通常ルール変更なし。CPUターン中に記録が不自然に欠落する場合は再現拒否、演出時間中の間隔は許容。ゲスト/通信障害の動作を既存UI試験で確認する。
- 残る重要項目: 実際の登録者の勝利/報酬・再送のブラウザ統合試験、対人マッチ成立と勝利報酬申請が競合した時の処理（現在はiframe除去で申請中断/未確定表示消失の可能性あり）、対人勝利10CHIPの表示、実際のWorker/DO移行と負荷検証、RPSタイムアウトや画面非表示でも正当に報酬を受けられるかの設計。チケットの有効期限・記録容量・試行回数等の暫定制限を見直す。本番公開なし。ユーザーへ実装済み/検証済みを区別して伝える。

## CPU戦中断補填（2026-12-04）
- ユーザー正式決定: CPU戦中にONLINE対人戦が始まった場合、補填2CHIP。登録者限定。難易度に依存しない。対人戦にも勝てば計12CHIP。
- friend-match.mjs / player-account.mjs / player-integration.mjs / friend-worker.js / friend-test-page.mjs / friend-cpu-page.mjs に接続。画面から中断時の有効なCPU試合IDを取得し、ルームの本人席のREADYに添付。両者READYで対人戦が始まった時にアカウント/ルームを同一トランザクションで更新。別人チケット、未登録、期限切れ、既に確定したチケットは対象外。CPUチケットには中断受領記録を残し、再送・再受領や同一試合のCPU勝利報酬との重複を防止。CPUで少なくとも一度操作済みで、結果未確定の試合を対象にするUI判断。キャンセルだけ・単なる待機は対象外。既に完了したCPU戦の報酬申請中にマッチが成立した場合の引継ぎは別途残る。チケット取得できない通信断や改ざんへの完全な対策も未確定。
- 中断補填+2 CHIPと、サーバーで確定した対人勝利+10 CHIPを本人のみ表示。Node統合試験に中断・二重受け取り・他人チケット・戦績非反映を追加。モックブラウザで受領表示を確認する。実際のWorker HTTP/DO試験、登録者が実際にCPUを勝って受け取る一連の試験、マッチ切替時の申請保全、無料基盤の実負荷、GAMERの実戦評価が残る。今回のrun合格前に本番公開しない。

## CPU勝利報酬の保全（2026-12-04）
- 完了したCPU勝利の証明を勝敗演出前にONLINE親画面へ渡し、親画面が申請を担当する。iframe除去後も申請継続。sessionStorageに未確定の証明1件を保持し、同じタブ再読込後に手動再確認可能。未確定証明を上書きしない。未確定中は新CPU戦を報酬対象外として遊べる。通信切断/429/5xx/401は再確認対象。サーバー確定後だけ獲得表示。CPU勝利確定済み/申請中の試合は中断補填と二重付与しない。
- friend-cpu-ui.test.mjs に、親画面に未確定報酬を持たせ、対人マッチ時のiframe除去後にモック報酬レスポンスを返し、1回だけ申請されること・表示・保存消去を確認する試験を追加。実際のCPU勝利証明のブラウザ試験とは別物。sessionStorageは同じタブのみで、別端末/タブ/ブラウザ終了、試合ID期限超過、別タブで新ID発行した場合は保証しない。
- 次: 今回runの結果確認、実際の登録者CPU勝利から申請までのブラウザ統合試験、通信障害・再送・両READYの補填・対人勝利の実Workerローカル試験。現在のCPU報酬はRPSタイムアウトや長い非表示/演出の記録欠落で対象外となる可能性あり。無料枠の検証負荷、GAMER実戦、公開前の既存機能回帰確認を残す。本番変更なし。

## CPU勝利報酬の統合テスト（2026-12-04）
- friend-cpu-fixture.test.mjs（テスト専用の合法対局生成器、CPUとプレイヤーの乱数を分離）、player-cpu-win.test.mjs（本物の合法勝利記録→再現検証→認証付き取引→残高1・戦績不変を確認）、friend-cpu-win-ui.test.mjs（モバイルブラウザ上の実画面run/cpuTickを仮想時刻で最後まで動かし、実再現/アカウント処理で報酬を確定）を追加。テスト用seedは試験ストレージのみ固定。ネットワークはモック、実Cloudflareにはアクセスしない。ゲームルールや本番機能は変更していない。Actionsに両試験を追加、公開時の事前試験にも組み込み。
- 次: 今回runの合否を確認。ブラウザ試験で時刻/演出/記録の不整合があれば原因を特定して修正。実Worker/DOのローカルHTTP統合試験、全難易度の報酬実証、通信失敗再送、長期戦/タイムアウト/画面非表示の扱い、無料基盤の負荷、GAMER強さの確認は残る。未公開。
 
## ローカルWorker統合試験（2026-12-04）
- 既存 player-worker-local.test.mjs に本物のサーバー発行NORMALチケット・合法な勝利記録・実経過時間検査・専用検証DO・残高1確定・二重受取防止を追加。ゲストの受取、公開HTTPから内部確定API呼出し、不正証明を拒否。対人マッチ中断補填2・対人勝利10で合計13、CPU戦績非加算、COMMUNITY等の既存検証も維持。テスト用のランダムな対局で勝利記録を生成するため、12試行以内に勝てない場合は試験失敗。経過時間のため最大180秒待機するテスト。実行はGitHub Actionsの別ジョブ local-worker で Wrangler local / SQLite。クラウドへのデプロイ・本番通信はしない。実際の無料プランのCPU/ストレージ制限とは別。
- 次: 先行runのブラウザ結果・新runの両ジョブの結果確認。不具合があればログに基づき修正。全難易度の勝利受取、長期戦/非表示/RPSタイムアウト、無料基盤の実負荷、GAMERの実戦評価、最終公開判定は残る。

## 次の工程（優先順）
1. 完了: run 47268145810 の再試行は全工程合格。実アセット取り込み・画像テスト合格。今回のチップ基盤の新runの結果を確認し、CPU報酬の設計・実装へ進む。修正が必要なら同じ検証ブランチで、重複実装禁止。
2. ブラウザ試験でCPU単独/通信断/待機解除/2人マッチ/対戦切替/戦績非反映/ゲストと登録者/勝敗表示/プロフィール変更保存を確認。テストが対象を網羅しない場合だけ追加。12アイコン素材が公開アセットに実在し、表示されるかも確認する。
3. GAMERの強さ・速度・スマホ操作性を評価し、必要なら改善。ユーザーはまず遊びながら待てる形を優先。難易度の追加を理由に既存ルールを変更しない。
4. mainとの差分を確認し、テスト合格を記録。本番公開はユーザーに状況を報告し、公開の合意後に行う。公開後はWorker/PagesのActions結果と実際のサイト、既存FRIEND/ONLINE/PLAYERを確認する。問題時は正常公開コミットを基準に復旧方針を決める。
5. 各工程完了時に本ファイルを更新。最新正常公開SHA、検証HEAD、テストrun/job ID・結果、残タスクを最新にする。

## 参照先
- https://github.com/dreixbefehl-collab/Zaamd-Web
- https://dreixbefehl-collab.github.io/Zaamd-Web/
- https://github.com/dreixbefehl-collab/Zaamd-Web/actions/runs/47268145810
- https://github.com/dreixbefehl-collab/Zaamd-Web/actions/runs/46991880283
