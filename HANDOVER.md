# 鋼王騎帝 -ツァームド- WEB EDITION 制作・運営引き継ぎ

最終更新: 2026-12-05 (JST) / MISSION 02再挑戦ヒント公開・実機確認完了

## 最優先：現行仕様と残作業（この節が過去の記録より優先）

### 運営追加中：登録者のMISSIONクリア報酬（2026-12-05 JST）
- ユーザー承認：MISSION 01脱獄は0、02奇妙な援軍は3、03四天王の憂鬱・04騎士の真意・05孤高の騎士・06四天王の試験は各4、07最終決戦・08/08' FINAL WARは各5 CHIP。初回限定でなく勝利ごと、登録者のみ、月間獲得CHIPへ加算、対人戦績・六光柱は無変更。TRAININGの該当ミッションには「登録者獲得チップ：N CHIP」のみ、未登録者の勧誘・？・ポップアップなし。登録者は確定付与後のみ獲得演出。過去のクリア記録への遡及付与なし。
- 第一工程：検証ブランチ prototype/web-novel 28a888d0c43f1f17039c994487f602235de7c013 にメニュー報酬表示、固定報酬設定と一致テスト、CI追加をコミット済み。公開は不可（実際の報酬処理未実装）。mainは前回正常公開 a6ccbbd0512d45d0918c4a4b9d1c241ccea502c2 のまま。
- 第二工程：検証ブランチ be40c39e58eb677cb392f6a62584f58b2c5cd602 に内部専用のplayer-mission-reward.mjsと単体テストを追加。認証済みプレイヤーのミッション別チケット（2時間有効、1アクティブ）、45秒検証リース・最大3検証試行、同一チケットの再受け取り防止、既存addChipsによる残高・月間集計の同時更新、対人戦績・CPUチケット・装飾の保持。HTTP公開経路はまだ接続していない。テストのCI実行を開始したが結果は未確認。サーバーの実戦リプレイが完成するまで報酬を公開しない。
- 第三工程：検証ブランチ c0bff26e5639902574cbf1b67731b85248002516 にMISSION 02の決定論的リプレイ試作を追加（mission02-replay-generator.mjs／generated.mjs／replay.mjs／test.mjs）。既存HTMLから静的生成し、実行時evalなし。演出・待機だけ省略し、実盤面・入力ボタン・行動範囲・CPU・勝敗を再現する。端末の自己申告結果は不採用。ソース一致・初期盤面・合法入力・CPU決定性・未完了・投了・不正入力・終了後入力をCI検証中。実際の勝利ログとブラウザとの照合、全MISSIONへの展開、Cloudflare無料枠でのCPU負荷検証、ブラウザ記録・認証API接続は未完了。第2工程CI 47500667000: completed/success。main／本番は変更しない。
- 第四工程：検証ブランチ 3ee13c4645272e2c4435b38259dc3261fcdb74cc に全報酬対象ミッション（02〜08/08win）の静的リプレイアダプターを追加。実配置操作とCPUをそのまま再現し、勝敗確定後の演出だけ省略。既存HTML本体・難易度は未変更。ソース一致、初期配置、自由配置の完了条件、分岐、投了時非付与、終了後入力等のテストをCIへ追加。MISSION 02試作の前段CI 47500986522 は completed/success。全ミッションの最新CI結果は未確認。実勝利ログ照合、負荷測定、ブラウザ入力記録、認証・付与APIの接続は引き続き未完了。公開はまだ行わない。
- 第五工程：前段全ミッション基本リプレイ・回帰・モバイル・ローカルWorker CI 47501281269/47501281240 全成功。検証ブランチ d48bed4a9168d1209da2a9bdf8262c90e39a7b71 に認証付きmissionTicket/missionClaimと内部検証・トランザクション経路を追加。MISSION_REWARDS_ENABLED=1のときのみ外部API有効（設定はまだ変更なし）。既存CPU_VERIFY DOで独立検証、既存残高・月間加算と同一トランザクション。クライアント勝敗・額を受理しない。仮の無料枠保護として独立した100件/日（チケット・検証受付合計、既存CPU/アカウント枠と別）、結果確定・既受領レシートは受付枠を消費しない。ブラウザ操作記録・勝利ログ実証・実Workerの負荷・API試験・UIは未完了。決定論的な合法棋譜を繰り返す自動プレイまでは排除できないので、完全な不正防止と称さない。最新CI結果未確認。本番は変更なし。
- 第六工程：検証ブランチ 366e5ba90c51a3238e1b753e125ee08c6e42affe に登録者向け操作記録とクリア報酬表示を追加。アカウントCookieがあり機能有効時のみWorkerミッションHTMLへ注入、MISSION 01・未登録者・静的サイトの元HTMLはそのまま。開始時チケット取得1回、配置・盤面・操作ボタンの実入力のみ最大240件を記録、勝利時だけ検証送信、サーバー確定額の一致時「N CHIP 獲得！」表示。結果通信中は結果画面の移動ボタンのみ一時制限し、タイムアウト/失敗時は解除。前段API CI 47501824594 は in_progress/null。最新CI未確認。次に実勝利ログ取得、実ブラウザ入力との照合、ゲスト・通信障害・再受け取りの検証、実Workerの負荷測定が必要。機能フラグ未有効、本番未変更。
- 次工程：現状のMISSION 02〜08/08winはブラウザ内で完結し、進捗は端末フラグのみ。フラグや自己申告CLEARを信用して報酬を配らない。既存CPU報酬の認証・サーバー側の再現検証・チケット・二重付与防止・取引内addChipsと月間集計を参考に、ミッション固有の操作・配置・CPU・勝敗の合法性を再現できる仕組みを構築。既存ルール/難易度を変えず、通信は開始と終了を基本に無料枠保護、匿名は従来通り。投了・敗北・未認証・改ざん・重複・通信失敗をテスト。登録者以外は付与案内を出さない。完了・全QA合格まではmainに昇格しない。

### 運営修正完了：MISSION 02「奇妙な援軍」再挑戦ヒント（2026-12-05 JST）
- ユーザー・初見プレイヤーの難易度感想を受け、難易度や15手制限、CPU、盤面を変えず、1回敗北した後の再挑戦時に攻略ヒントを出す方針を承認。文面は「将をタップして、行動範囲を確認しよう！」「将の行動範囲に入らず、周囲の兵を撃破しよう！」「将が自陣に攻め込んだら、兵投入で追い詰めよう！」の3点。
- prototype/web-novel HEAD a6ccbbd0512d45d0918c4a4b9d1c241ccea502c2 に実装。既存の開始会話直後、操作開始前に吹き出し表示、OKで通常の戦闘開始。初回は非表示。敗北記録は独立した端末内キーに保存し再読込後も保持、クリア後にヒント用フラグのみ消去。既存クリア記録・通信・対人戦績・報酬・本編アプリは変更なし。
- モバイルで初回非表示、敗北後再挑戦、再読込、ヒント中の操作不可、OK、クリア後の非表示を確認する試験を追加。既存MISSION 02〜08の回帰試験も検証CIに追加。検証Actions 47497421868・47497421841 全成功（MISSION回帰・モバイル・実ローカルWorker合格）。mainを非forceで a6ccbbd0512d45d0918c4a4b9d1c241ccea502c2 に昇格済み。初回本番配信はCloudflareデプロイAPIの504 Gateway Timeoutで失敗し、Pagesも既存配信維持のため停止。検証合格済みの同一コミットでFRIEND 47497784478・Pages 47497784498 の失敗ジョブを再実行済み。再実行のFRIEND 47497784478 はdeploy・account-smokeとも成功。Pages 47497784498 は既存バックエンド確認を通過しサイト構築中。Pagesも再実行で成功。無料枠・既存データ・設定は変更なし。Actions [{"id":47497784498,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":47497784478,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":47497421841,"name":"Stage and verify chapter one","status":"completed","conclusion":"success"},{"id":47497421868,"name":"Test ONLINE CPU practice","status":"completed","conclusion":"success"}]。直前の正常公開は ac7b740cc2400f5240189adf010d0c3344ac5a2c。

- ユーザーがスマホで敗北後のヒント表示を確認。表示はやや目立たないが現状で了承、追加改修なし。

### 運営修正完了：プレイヤー欄の初回ガイド（2026-12-05 JST）
- ユーザーはランキング修正版のスマホ画面を確認し、PLAYER／月間CHIP／六光柱の短い吹き出しナビを承認。初回表示・次へ・戻る・完了・スキップ・任意再表示。通常画面の説明文は増やさない。
- prototype/web-novel HEAD ac7b740cc2400f5240189adf010d0c3344ac5a2c に実装済み。既存ガイドとは独立した端末内保存キーを使用。既存トップメニュー／REAR LINEのガイド記録は変更しない。通信・ゲームルール・戦績・CHIP・課金設定は変更なし。モバイルの3ステップ、位置、閉じる、再読込、再表示を試験に追加。
- 検証Actions 47494567257・47494567243 全成功（既存ルール・単体・モバイル・実ローカルWorker合格）。mainを非forceで ac7b740cc2400f5240189adf010d0c3344ac5a2c に昇格済み。本番FRIEND 47495079403・Pages 47495079419 とも全成功。ユーザーがスマホでナビの表示を確認済み。直前の正常公開は ea9047c9f95d9fa8131f070f2d5ee242cd20b097。

### 運営修正完了（2026-12-05 JST、本番公開済み）
- ユーザー承認：月間CHIPランキングと六光柱を明確に分離し、説明を増やさない。六光柱はONLINEとREAR LINEの通算対人戦績を共通化し、従来条件（上位6・10勝・勝ち越し6）を維持。同じ相手との連戦は制限せず、自己対戦除外・サーバー確定・二重記録防止を維持。過去の指名対戦を推測で遡及加算しない。CPU/FRIEND/LOCALは称号対象外。
- 検証ブランチ prototype/web-novel HEAD ea9047c9f95d9fa8131f070f2d5ee242cd20b097：ホームの月間CHIPと六光柱を別枠化、条件は折りたたみ、既存topの称号保持者を同じ応答で表示。指名対戦を既存recordOnlineResultで確定し、勝利10 CHIPは従来通り。既存残高・戦績・装飾・BGM・対戦ルール・無料枠は無変更。単体/統合/実ローカルWorker/モバイル表示の試験を更新。
- 検証Actions 47493476676・47493476669 は全成功（既存ルール・単体/統合・モバイル・実ローカルWorker合格）。mainを非forceで ea9047c9f95d9fa8131f070f2d5ee242cd20b097 に昇格済み。本番FRIEND 47493832425（deploy・実セッション確認・account-smoke）とPages 47493832424 は全成功。旧正常公開は 261e8e0c66141a1bba9be4b79509a423df21d7da。スマホでのユーザー目視確認は未実施。ユーザーの実データを使った試験はしない。
- 対象: `dreixbefehl-collab/Zaamd-Web` のみ。公式入口 https://dreixbefehl-collab.github.io/Zaamd-Web/ 、通常は https://zaamd-friend.zaamd-support.workers.dev/rear-home へ移行する。Zaamd2本編・Fumblezとは別作品。Firebaseを再導入しない。
- 現在のmain/検証済みHEAD: `a6ccbbd0512d45d0918c4a4b9d1c241ccea502c2`（検証・本番Actions成功、MISSION 02ヒント実機確認済み）。直前の正常公開はac7b740cc2400f5240189adf010d0c3344ac5a2c。
- ユーザーは大型制作から運営へ移行する方針を承認。新機能の追加をむやみに行わない。ユーザーはスマホで随時サイトを確認し、出来栄えを高く評価。大型制作は終了し運営へ移行する。残作業は公開後の不具合対応・告知・運営、未確認の実機対人機能の確認。自動試験合格と実機対人確認を混同しない。実機確認のためにユーザーの戦績や残高を勝手に変更しない。

### 公開済みの主要機能
- TRAINING/MISSION 01〜08・分岐、LOCAL、FRIEND（コード制）、ONLINE（CPU戦中に自動マッチング、NORMAL/HARD/GAMER）、PLAYER、RULE、DATABASE、NEWS、MOVIE、COMMUNITY、SOUND、NOVEL〈Z〉。既存ゲームルールと解禁・クリア記録は維持。
- REAR LINEは通常トップに常設、匿名/登録者が利用。オンライン状態表示、個別プロフィール、登録者のお気に入り、いいね、本人の一覧用交流コメント（60文字・上書き/解除・24時間、掲示板式の投稿履歴に戻さない）、各種初回ガイド、プロフィール背景9種（通常8種30 CHIP、金庫150 CHIP、標準無料）、キャラクターアイコン、BGM選択。装飾枠は不採用。COMMUNITYのアイコン表示は投稿時の情報を使う。
- リアライン指名対戦は承諾式、登録者勝利10 CHIP、ONLINEと共通の通算対人戦績に加算する。ONLINE・リアラインの確定戦闘は自由観戦、FRIENDは非公開。参加者は観戦人数表示。暫定3人/試合、15秒更新、90秒リース、300読取/日、非表示時停止。対戦者の追加ポーリングなし。
- NOVEL〈Z〉は第一章12話を登録/解禁条件なしで公開。製品版画像278枚（表紙12、本文266）を固定SHA256検証した本編公開ZIPから自動取り込み。第二章は非公開。各話専用BGM、同話内ループ・次話切替・読書位置保存・拡大・OFF保存。SOUND/リアライン全18曲。既存対戦BGM変更なし。素材追加アップロード不要。
- 正式名称「鋼王騎帝 -ツァームド- WEB EDITION」公開済み。URLとタイトル画像を維持。最新NEWSはトップに表示。

### 月間CHIPランキング（全QA合格・本番公開済み）
- TOP6は月間獲得CHIP数。ONLINE/リアライン勝利10、CPU NORMAL 1/HARD 3/GAMER 5、中断補償2、いいね1（既存上限内）。報酬付与と同一トランザクションで集計。日本時間月初0時に月間集計のみ切替、所持CHIP・購入済み装飾・通算戦績は維持。購入で順位を減らさない。過去の獲得履歴はないため新規集計開始時は0。0はランキングに掲載しない。同点は登録順/idの安定順。
- 称号Sechs LichtsäulenはONLINE・REAR LINE共通の通算勝ち越し上位6位・10勝以上・勝ち越し6以上。月間CHIPと別枠表示、条件は折りたたみ。旧戦績は保持。既存account-rankingにmonth/monthlyTopを追加、旧topも維持、追加の定期通信なし。

### 最終確認・運営ルール
- 運営中の確認項目として、通常URLからWEB EDITION/REAR LINE、既存ログイン・所持CHIP/装飾、CPU戦の報酬と月間順位、第一章の画像とBGMを確認。2人の実機が揃うとき指名対戦・ONLINE・観戦を確認。FRIEND非公開も確認。既存データの個別照合は未実施。
- 既存の無料枠監視タスクを維持。無料プラン・通信上限を勝手に変更しない。利用増加、429、配信失敗を確認し、具体的な対処を提案。Cloudflareの実測使用量が取れない場合は不明と明示する。課金はユーザーが判断。
- 運営の優先は不具合対応、遊ぶ人への案内、NEWS/告知、コミュニティの管理。アクセスや定着は未計測のため成功/失敗を断定しない。不要な改修より安定を優先。
- 制作再開時はmainとActionsを照合、必要箇所のみ調べる。必ず検証ブランチで既存ルール・モバイル・実ローカルWorker試験を通し、非forceで反映、配信確認。工程ごとにdocs/handoverの本ファイルを更新。秘密や個人情報は書かない。公開リポジトリであることに注意。

---

## 以下は過去の制作記録（履歴保存・現行指示ではない）
旧見出しの「最新」「未実装」「一般公開禁止」などは当時の状況。現行仕様は必ず上記を優先し、過去の作業に戻らないこと。

# 鋼王騎帝 -ツァームド- 公式交流サイト 制作引き継ぎ

最終更新: 2026-12-05 (JST) / REAR LINE大型改修着手

## 最初に読むこと
- 対象は Zaamd-Web のみ。Zaamd2（本編アプリ）は完全に分離し、無断変更禁止。Firebase禁止。通信は Cloudflare Workers + SQLite Durable Objects。
- ユーザーはスマホ一台で制作・確認。既存の完成機能・ゲームルールは原則凍結。仕様変更や素材不足はユーザーに確認する。
- 本ファイルは専用ブランチ `docs/handover` のルートに置き、main/検証ブランチへマージしない。公開配信対象外。リポジトリ自体は公開のため、秘密・認証情報・個人情報は記録しない。
- 各工程の完了（実装、検証、修正、公開等）ごとに本ファイルを更新してコミット。作業開始時はまず本ファイルを読み、main、検証HEAD、Actionsを照合。過去チャット・全コード・全ログの読み直しを避ける。対象ファイルと必要な差分/失敗箇所だけ取得する。
- 実装済み、テスト済み、公開済みを厳密に区別。最新の正常公開を守り、検証結果が揃う前にmainへマージしたりWorkerをデプロイしない。

## 最新作業（最優先・2026-12-05 / REAR LINE）
- 最新：交流コメントを含む run 47460585961 全成功。PR #10で所有者限定先行公開に着手、新main 22bd20bfb889e6a43ee1fd08839f337cf87793d2。本番Actions完了・実機確認は未確認。一般公開は別承認まで禁止。装飾枠なし。

- ユーザー再確認：装飾枠は一切実装しない。プロフィール背景9種のみ。交流コメントは60文字を維持し、実際の使用感で再検討。最新検証HEAD eb23d5d9dacabd04c76bb1e33be8b92731110160、run 47460585961。背景交換run 47460284425は全成功。所有者限定の実機確認が可能になった時点でユーザーにURLと確認項目を案内する。一般公開は別途承認が必要。

- 背景素材登録解決（2026-12-05）: ユーザーがmainへ Zaamd_Profile_Backgrounds.zip をアップロード（commit f815dff49f0ed89c5c362b9cdc6469fac13c0592）。GitHub blob 89435fc08237033e6147486ef4878f3a4ee56608 が手元ZIPのgit hash-objectと完全一致。9件のWebPを実デコード、寸法864または865×1536、正常。第4工程のrun 47457225364は全4ジョブ合格確認。
- 素材だけ先行公開するためmainのPagesワークフローにZIP整合性/9画像展開・存在検証を追加（5d4ea0889b9bba0d5906d1df00446edd66fe837c、Pages run 47459991580 確認時in_progress）。ゲーム・Worker・UI・交換機能はmainに統合していない。PR #9でmain→prototype/rear-lineへ素材と展開処理を同期、merge HEAD 251367fbd9e4b264083a111ac03268f3b0110596。REAR LINEの先行公開・一般公開とも未実施。BACKGROUNDS_READYはfalseを維持。次はPages成功と9画像の実URL確認後に検証ブランチのみ交換有効化、テスト。その後交流コメント。
- 第4工程（背景交換・装備）: 第3工程HEAD 40ebfefa4f5cdfba757a551b038e9f4176b66bf4 のrun 47455582777 全4ジョブ合格確認。今回HEAD 98704cae856e21b7d9130fad2c08a3a0b4e361a9。rear-line-background.mjs に無料標準＋通常8種各30 CHIP＋黄金の金庫150 CHIP、所有・装備・残高不足・重複交換無消費を定義。既存CHIP残高を使用し、サーバーの単一トランザクションで交換。装備は所有済みのみ、無料で切替。REAR LINE内の背景ショップとプロフィール背景表示を実装、Zar1.固定ID限定、同一オリジンPOST /rear-background、IP制限。一般アカウント・匿名拒否。既存PLAYERや対戦報酬は未変更。
- 素材9枚は会話添付23789/23791/23792/23793/23794/23795/23796/23797/23798.png（実体WebP）から無劣化で Zaamd_Profile_Backgrounds.zip にまとめ、assets/profile-backgrounds/{wasteland,hangar,palace,moonflowers,crystal,aurora,teddy,hotspring,vault}.webp の9件をZIP検証済み。今回のGitHub連携はローカルバイナリを転送できず、ZIPは未登録。BACKGROUNDS_READY=false で有料背景の交換・装備をサーバー側から拒否し、残高を減らさない。UIも準備中・交換不可。ZIP登録後、Pages展開と画像検証を追加し、画像が確認できてからフラグを有効化・再テストする。未確認の画像を有料交換させない。
- 単体・実ローカルWorker・モバイル試験に価格、残高不足、二重交換、非所有装備拒否、認証、素材準備中のUIを追加。Actions [{"id":47457225364,"status":"in_progress","conclusion":null}] は確認時点の状態。合否未確認。main・Worker・本番Pagesは未変更。次: 第4工程最終HEAD試験確認、背景素材の登録・展開の解決、交流コメントへ。

- 第3工程（個別プロフィール）: 5状態追加HEAD 57d60ba4223af7acbe0b9b88ada1b29397e74d33 のrun 47454884895 全4ジョブ合格確認。今回HEAD 40ebfefa4f5cdfba757a551b038e9f4176b66bf4。REAR LINEのアイコン/名前をタップすると同じ画面にプロフィール詳細ダイアログを開く。既存装備アイコン、名前、一言セリフ、訪問状態、対人WIN/LOSE/NET、既存六光柱称号を表示。背景は仮の黒系。CHIP残高・所有物・内部ID・セッション・正確な訪問時刻は一覧/詳細へ送らない。既存の許可済みZar1.限定一覧に公開プロフィール項目を追加し、タップ時の追加通信なし。自動一覧更新時は開いた詳細も更新、対象消失で閉じる。HTML属性をエスケープし、更新はtextContentを使用。背景装備・コメント・指名対戦は未実装。既存アカウント/報酬/戦績は無変更。
- 単体テストに公開フィールド限定・個別詳細を追加、新規 rear-line-profile-ui.test.mjs で384pxモバイルのタップ、閉じる、称号、文字エスケープ、一覧更新、消失時閉鎖をモック通信で検証する。検証CIと本番前のWorkerテストに組み込み。Actions [{"id":47455582777,"status":"queued","conclusion":null}] は確認時点、合否未確定。本番/実機未確認、main変更なし。次は最終HEADテスト確認、背景交換/装備へ。

- 第2工程追加（5状態・2026-12-05）: ユーザー承認の待機中（緑/REAR LINE滞在）、対人戦中（赤）、CPU戦中（青）、離席中（黄/サイト内別ページ）、OFFLINE（灰/訪問確認なし）を自動表示。手動設定なし。オンライン4状態はOFFLINEより上、各群内訪問順。対戦ページを開いただけでは対戦中にしない。CPUの実ゲーム状態は同一オリジンiframeから真偽のみ取得。対人戦は対戦UIのゲーム/ペア成立と保存された有効な対人ルームを優先、終了済み除外。FRIENDは画面情報から判定。状態は表示用のヒントで、対戦許可や報酬の認証に使わない。静的Pages側の訪問は未接続。
- rear-line-presence.mjs、rear-line-preview.mjs、friend-worker.js、単体/ローカルWorker試験を更新。訪問保存を時刻+状態に拡張（旧時刻だけのデータも離席中として読み込み）。端末内5秒間隔判定、状態不変時は2分通信、変化時は最短5秒、失敗時は同状態の再試行も2分。非表示/iframeの独立通信なし。サーバー認証と状態ホワイトリスト、書き込み間隔と日次上限維持。既存Zar1.だけにREAR LINEの一覧を返す（heartbeatに同梱しDOMのtextContentで更新、ページリロード不要）。一般アカウントがwaitingを送っても一覧を返さない。表示遅れ、複数タブ競合、静的Pages、無料枠負荷は今後検証。指名対戦の可否判定未実装。
- 前段階HEAD 40b83a4e264ff5506dd6be3078e6e381a105e5fd のrun 47454263421 は全4ジョブ合格。5状態追加HEAD 57d60ba4223af7acbe0b9b88ada1b29397e74d33 のrun [{"id":47454884895,"status":"in_progress","conclusion":null}] は確認時の状態。5状態の本番/実機検証は未実施。main・本番変更なし。次: 最終HEADの試験確認、必要な修正、個別プロフィールへ。引き続き一般公開禁止。

- 第2工程（訪問状態・2026-12-05）: prototype/rear-line HEAD 40b83a4e264ff5506dd6be3078e6e381a105e5fd。rear-line-presence.mjsを追加、friend-worker.js / player-page.mjs / rear-line-preview.mjs / 単体・ローカルWorker試験を更新。認証済み同一オリジンのPOST /rear-presenceのみ、他人IDの指定不可、別Origin拒否。PLAYER、COMMUNITY、対戦、REAR LINEのWorkerページに2分間隔のheartbeat（非表示タブ・iframe除外、ゲスト401後停止、ログイン成功時再確認）。独立した保存キーで1人1時刻、90秒以内の重複書き込み抑制、全体3000書込/日を暫定上限、独立IP制限キー。既存報酬・対戦・セッションの予算/状態を変更しない。5分以内の確認をONLINE、他はOFFLINE、各区分内の最終訪問順（未記録は既存lastActiveで代用）。時刻・内部IDは公開しない。現在の一覧はページ取得時点の表示、リアルタイム自動更新・静的GitHub Pages側の訪問検知は未接続。別オリジンのStrict/HttpOnly Cookieを弱めず、別途安全な同一オリジン化等を検討する。ログアウト/閉じた直後も最大約5分残る、通信上限や休止時はOFFLINEに見える場合あり。無料枠実負荷未測定。
- 第2工程のActions: [{"id":47454263421,"status":"in_progress","conclusion":null}]。合否は確認時点の状態。実機・本番未確認、main変更なし。次: 最終HEAD検証、訪問者表示の更新・静的ページ連携の安全な設計、プロフィール詳細へ進む。
- ユーザー承認: REAR LINEに短文の公開交流コメントを追加する。登録者限定、60文字、最新30件程度、アイコン/名前表示・プロフィール導線、連投制限・通報、低通信更新を採用案として記録。DMではない。未実装。指名対戦報酬の細部は未確定。

- CPU連勝/難易度別記録案は保留。prototype/cpu-challengeは統合しない。対人戦と交流・収集を重視。最新正常公開main b9d809279b2a4bed0984cdec5c16b4eff250e1b5 を基準に新規 prototype/rear-line を作成。本番無変更。
- REAR LINEは登録者一覧。サイト現訪問中の登録者を上、その他を最終訪問順に下へ。アイコンをタップすると個別プロフィール。トップページ（本人）、COMMUNITYスレッド・返信、ランキング、対人戦にもアイコン反映。装飾枠はオミット。REAR LINE全体と無料プロフィール背景は既存黒系で開始する案。提供済み背景9枚（荒野、格納庫、王宮、月夜の花畑、水晶洞窟、オーロラ、クマ、温泉、黄金の金庫）。通常8枚各30 CHIP、金庫150 CHIPはユーザー同意済み。背景永久所有・再選択無料を想定。既存アイコン15 CHIP維持。背景素材は未登録。
- 月間CHIP RANKINGは日本時間月初にランキング用獲得数のみ0、残高・所有アイコン/背景・対人戦績は維持。報酬確定と同一取引で加算、交換時に減算しない。既存対人ランキングの差し替え、称号移行・同率順位の詳細は後続で確定。NEWSは収集・プロフィールを前面に。未実装。
- ユーザー承認: REAR LINE実装、制作期間中の実機確認は既存Zar1.のみ。公開入口はCOMING SOONの方針。第一工程: rear-line-preview.mjs / test、friend-worker.js、ローカルWorkerテスト、CI・Pages/Worker連携条件を更新。認証済みセッションと内部で固定した固有IDを照合。初回は2026-12-05 00:00 JSTより前に作成された一意の既存Zar1.を内部DOで固定。該当者がいなければ閉鎖。同名の後発アカウントへの権限移譲なし。匿名・一般登録者は403/COMING SOON、内部ルートは直接公開しない。no-store。試作一覧は名前・既存WebPアイコンのみ、lastActive降順（実訪問状態とは異なる）。生ID・セッション非表示。現訪問判定、プロフィール詳細、背景交換、トップ入口は未実装。
- 検証HEAD 5a6829306a89ebbf9b4586df6b864891bfc37914、Actions run 47453373843 全4ジョブ成功確認（既存ルール・単体・モバイルブラウザ・実ローカルWorker/SQLite合格。任意実験の比較ステップはskip）。単体テスト（原所有者・別人・未ログイン・同名再登録拒否・安全な出力）と実ローカルWorker匿名/一般403・内部ルート404を追加。本番所有者・実機確認なし。合格前はmainへマージしない。次: 最終HEADのテスト結果確認、必要な修正後に訪問状態の低通信設計・個別プロフィール・背景交換へ。Firebase/課金変更禁止。

- 次の相談: REAR LINEから指名対戦を申し込む機能とCHIP報酬を検討中。勝利10 CHIP・同一相手からの獲得に日次上限（回数未定）は提案のみ。FRIEND報酬なし維持案。未確定につき指名対戦・報酬変更は未実装。

## 保留作業（履歴・2026-12-05）
- ユーザー承認: ONLINEでCPU戦自体を遊びたくなる仕組みを制作する。候補は連勝記録、ユニット別戦績、CPU専用ランキング、達成報酬。詳細仕様・報酬額は未決定。GAMER強化より継続動機を優先。
- 最新正常公開mainは引き続き b9d809279b2a4bed0984cdec5c16b4eff250e1b5。Worker/Pages未変更。検証ブランチ prototype/cpu-challenge を最新mainから作成。HEAD 14b8e5cec4d85468edd4ded6ffc9058a7bb79132。未公開。
- 第1段階: player-account.mjs、player-cpu-reward.mjs、player-service.mjs、player-page.mjs に登録者本人の難易度別累積CPU勝利数を追加。既存のサーバー検証済み勝利の報酬確定と同一取引で一度だけ加算。既存アカウントは0から、過去勝利は遡及しない。対人戦績、チップ、アイコン、称号、ルール、無料枠は変更なし。PLAYERにCPU RECORDの3列表示。CPU敗北は現行画面が証明送信しないため、真の連勝をまだ実装していない。
- 検証: 既存報酬単体テストに3難易度・重複・敗北非加算を追加、アカウント新規0とモバイル表示も追加。test-online-practice.ymlの対象に新検証ブランチ追加。run 47446972131 は確認時queued、合否未確認。次はテスト結果を確認し修正が必要なら対象箇所だけ修正。連勝は敗北・任意中断・対人戦への正当な切替・期限・再戦に対する整合性を設計してから実装。ランキング・ユニット別記録・達成報酬は未実装。公開は検証合格とユーザー合意後。

## 現在の状態（最優先・2026-12-04 17:55以降の確認）
- 最新正常公開main: b9d809279b2a4bed0984cdec5c16b4eff250e1b5。Pages run 47301385470 は全工程成功。ユーザーも公開を実機で確認し「いいね」と評価。未公開の修正は現在なし。
- 最新Worker公開: 8dedcad1c971f69c4fcec3ff77936425aa6476b1 (PR #8)。FRIEND/PLAYER/ONLINEのdeployとaccount-smoke run 47298663189、COMMUNITY run 47298663181、Pages run 47298663188、COMMUNITY試験 run 47298663177 は全成功。以後2コミットはNEWS/INFORMATION等の静的サイト更新のみ。ユーザーは新UIを実機で「かなり良くなってる」と評価。
- 最終検証HEAD: prototype/online-cpu-practice = 2d2e8edfdfbd1058236a5e95c737683a2af16ce8。run 47297619920 の全4ジョブ成功。その後mainへ統合済み。新規作業は最新mainを基準にした検証ブランチから開始（古い検証ブランチをそのまま起点にしない）。
- 公開済み: TRAINING、MISSION 01〜05、LOCAL、FRIEND、ONLINE、PLAYER、COMMUNITY、DATABASE、RULE、NEWS、MOVIE、SOUND。完成機能は無断で変えない。
- 以下の「作業対象の目印」以降の工程記録は履歴。過去の「未実装」「未公開」「次は」の記述は当時の状態であり、現在の状態はこの冒頭と末尾の最新工程を優先する。CPU報酬等の再実装は禁止。

## 最新の採用仕様（公開済み）
- ONLINE: 入場でCPU戦と自動マッチングを開始。相手が見つかると対人戦準備へ切替。NORMAL/HARD/GAMER、初期HARD。CPU戦はランキング対象外。対戦中は難易度欄非表示かつ変更拒否。ゲストも無料で遊べる。
- PLAYER: 12キャラクターアイコン各15 CHIP、無料の名無しの騎士、83種類の既存キャラクターセリフ（自由入力ではない）、アイコンとセリフは独立。CPU勝利NORMAL1/HARD3/GAMER5、対人戦勝利10、CPU中断から双方READY成立2。所有永久・再選択無料。サーバー検証済み勝敗のみ報酬確定、二重受領防止・未確定時再確認あり。ユーザーの実機でHARD3復元・GAMER5獲得・当時残高8を確認済み（残高の現在値ではない）。マッチ時双方、勝敗時勝者の名前・アイコン・一言を表示。ゲストは名無しの騎士。新規登録のパスワード確認欄・表示切替、ログイン表示切替あり。
- UI: 無料アイコン最上段中央、その下にアーキン/レイから12人を6行2列。選択欄は画像・パイロット名・価格/所有のみ、駒記号や独自分類不要。ジャンケン結果は3区画、ユニット選択はリーダー画像付き。戦闘BGM/SE/セリフ横一列、TURN・王冠・持ち時間・兵ストック・タイムアウトは枠付き。対戦の説明文を減らし、戻るリンク上下を維持。対戦中の難易度変更不可。
- NEWS: タイトル画像直下、ランキング上に最新1件の日付・見出し・詳細リンク。Pages公開時 scripts/latest-news.py がnews.htmlから最新記事を静的生成（同日は先頭優先）。新記事はnews.htmlの上部に追加するだけ。該当記事へのリンクで自動展開。INFORMATIONは基本紹介のみ、旧FRIEND告知や個別更新記事を置かない。12/4 CPU待機ニュース公開済み、ユーザー実機確認済み。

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

## RPSタイムアウトと準備待ちの報酬保護（2026-12-04）
- friend-room.mjs の自動ジャンケン手選択に内部注入用の引数を追加、報酬付きCPU戦と再現検証のみ同一seedの乱数を使う。既存FRIEND/対人ONLINE/通常CPUは既存のランダム処理を保持。共有ルールからfriend-cpu-engine.mjsを再生成。ジャンケン時間切れだけで報酬対象外にしない。人間の準備選択待ちはCPUの処理待ちとは区別し、長めの間隔を許す。CPU側の手番/選択が必要な場合の記録欠落検査は維持。
- 再現試験に自動ジャンケンの一致と、CPU選択待ちの記録欠落拒否を追加。勝利・残高統合試験をジャンケン時間切れからの合法勝利に変更。未公開、合否未確認。長いバックグラウンド停止、45分・5000イベント上限、通信失敗時の再送、無料Cloudflare実環境での負荷、GAMER実戦評価はなお残る。先行ローカルWorker試験の結果も確認すること。

## 長期対局・報酬応答喪失試験（2026-12-04）
- friend-cpu-fixture.test.mjs に人間側の準備待ち/思考時間を追加。player-cpu-win.test.mjs で自動RPS後、準備10分・手番15秒思考を挟む合法NORMAL勝利と実際のアカウント確定を検証、イベント数とサイズを出力する。
- friend-cpu-win-ui.test.mjs は実際の報酬確定の後にHTTP応答を切断し、残高が1のまま、同じタブ再読み込み後に保全済み証明を再送し、二重加算されず表示が復旧することを確認する。新規チケットが未確定証明を上書きしないことも検査。モック通信・テスト時計であり、本番環境は未検証。
- 検証リース期限切れ（invalid_lease）は一時エラーとして再確認を許可。長時間バックグラウンド停止時のCPU手番欠落、45分/5000イベント上限、ブラウザ終了後の保全は残る制約。無料枠の実環境負荷、HARD/GAMERの合法勝利の報酬受取、GAMER実戦評価、新run両ジョブの合否確認を残す。本番変更なし。

## 全難易度報酬・難易度比較試験（2026-12-04）
- player-cpu-difficulties.test.mjs を追加。NORMAL/HARD/GAMERに対し同一HARDプレイヤー方策・同じ6seedで合法対局、CPU勝数・プレイヤー勝数・イベント数・実行時間を出力する。サンプルが少なく、対人の強さや難易度順序を保証する試験ではない。
- 各難易度の合法勝利証明を再現し認証付き残高確定、再申請、戦績非加算を検査。1/3/5CHIPで合計9CHIP。比較対局で勝利がなければGAMER方策・異なるユニット/先後/seedの最大24試行で勝利証明を探す。見つからない場合は試験未達として失敗する。テストストレージだけseed固定、実際の報酬処理を通す。既存ゲームロジックやGAMERのAIは変更しない。CIと公開前テストに追加。
- 次: 先行runの全結果・新runの結果とサンプルログを確認。長期対局・負荷実測とGAMERの比較を報告。実環境の無料枠負荷・実機プレイは別途確認。必要ならGAMER調整を独立工程とし、ユーザー合意前に本番公開しない。残る制約（長時間非表示、タブ終了、チケット期限、試行回数）も公開判断時に明示する。

## 無料通信基盤の保護（2026-12-04）
- Cloudflare公式（2026-11-13更新） https://developers.cloudflare.com/durable-objects/platform/pricing/ と /platform/limits/ を確認。FreeはDOリクエスト10万/日、13,000 GB-s/日、SQLite行書込10万/日（アカウント全体、実使用量は未確認）。DO CPU既定30秒。上限超過時は対象操作が失敗、日次枠UTC 0時更新。通常Workerの枠や他サービスの使用量も考慮。課金移行なし。
- player-service.mjs でCPU報酬の新規チケット/証明予約を独立した500回/日の暫定受付枠へ分離。既存アカウントの500回/日・ランキング枠は維持。既に予約した検証の確定と受領済み結果の再取得は受付枠の上限で阻害しない。ゲストはCPU報酬APIのDOに到達させない。既存IP制限、アカウント認証、試合ID/検証リース、3試行制限は維持。試験に受付上限・アカウント処理維持・確定/再取得・翌日リセットを追加。新規受付上限に達すれば報酬対象外/再確認表示、CPU戦自体は継続可能。
- 実計測ログ（取得できたもののみ）: 2026-12-04T05:42:18.5757652Z {"test":"long_cpu_match","elapsedMs":827419,"events":1202,"bytes":27629}
2026-12-04T05:42:20.1975024Z {"test":"difficulty_sample","difficulty":"NORMAL","playerPolicy":"HARD","games":6,"cpuWins":0,"playerWins":6,"samples":[{"seed":1,"playerWon":true,"events":62,"elapsedMs":380},{"seed":2,"playerWon":true,"events":54,"elapsedMs":275},{"seed":3,"playerWon":true,"events":51,"elapsedMs":147},{"seed":4,"playerWon":true,"events":41,"elapsedMs":111},{"seed":5,"playerWon":true,"events":50,"elapsedMs":249},{"seed":6,"playerWon":true,"events":36,"elapsedMs":106}]}
2026-12-04T05:42:20.2520181Z {"test":"verified_cpu_reward","difficulty":"NORMAL","awarded":1,"balance":1,"replayMs":52,"proofBytes":2711,"events":62,"gameMs":28021}
2026-12-04T05:42:22.7584174Z {"test":"difficulty_sample","difficulty":"HARD","playerPolicy":"HARD","games":6,"cpuWins":4,"playerWins":2,"samples":[{"seed":1,"playerWon":false,"events":91,"elapsedMs":478},{"seed":2,"playerWon":false,"events":62,"elapsedMs":264},{"seed":3,"playerWon":true,"events":102,"elapsedMs":348},{"seed":4,"playerWon":false,"events":48,"elapsedMs":179},{"seed":5,"playerWon":true,"events":160,"elapsedMs":1062},{"seed":6,"playerWon":false,"events":34,"elapsedMs":174}]}
2026-12-04T05:42:22.8680662Z {"test":"verified_cpu_reward","difficulty":"HARD","awarded":3,"balance":4,"replayMs":109,"proofBytes":4249,"events":102,"gameMs":50429}
2026-12-04T05:42:26.5429156Z {"test":"difficulty_sample","difficulty":"GAMER","playerPolicy":"HARD","games":6,"cpuWins":0,"playerWins":6,"samples":[{"seed":1,"playerWon":true,"events":73,"elapsedMs":1106},{"seed":2,"playerWon":true,"events":32,"elapsedMs":362},{"seed":3,"playerWon":true,"events":32,"elapsedMs":488},{"seed":4,"playerWon":true,"events":32,"elapsedMs":474},{"seed":5,"playerWon":true,"events":40,"elapsedMs":757},{"seed":6,"playerWon":true,"events":41,"elapsedMs":488}]}
2026-12-04T05:42:26.9912483Z {"test":"verified_cpu_reward","difficulty":"GAMER","awarded":5,"balance":9,"replayMs":447,"proofBytes":3210,"events":73,"gameMs":33624}
2026-12-04T05:42:26.9913766Z All three difficulty rewards verified using complete legal wins; no ranking impact
2026-12-04T05:43:54.5054579Z Mobile browser: legal complete CPU win, actual replay and account settlement, lost response, reload and exactly-once UI receipt passed 
- 次: 比較試験の勝数と処理時間を確認、新run合否確認。公開前の最終差分・既存機能・制約を確認し、実機GAMER評価や実Cloudflare使用量は未検証と明示。公開は合意後。

## GAMER核攻防型の試作（2026-12-04）
- ユーザー方針: HARDの性能に加えて核を取りに行く意識と核を取られない意識。前GAMERはHARD相手6戦全敗、HARDは4勝2敗。別の探索評価を廃止しHARDの評価を土台に核の危険度、安全な射程圧力、安全な大駒2機の接近・味方のカバーを追加。核の上の駒や制圧状態も確認。即勝利・王冠差・王冠駒の安全など既存HARD評価を維持。NORMAL/HARD、対戦ルールは変更なし。GAMERは報酬有無で同じ思考方策。新しいGAMERが強いことは未確定。
- friend-cpu.test.mjs に核への即敗北回避を追加。以前の即勝利・不用意な格闘回避試験は維持。6seedの難易度比較、合法勝利報酬のテストも再実施する。結果確認後、必要に応じてGAMERのみ調整する。テスト結果と人間プレイ評価を区別。公開・課金プラン変更なし。

## GAMER核攻防型の再現試験修正（2026-12-04）
- run 47276561039 job 144851614990 で既存ルール108対局・CPU戦術テスト（核防御・即勝利・不要な格闘回避）合格。friend-cpu-replay.test.mjs のGAMER再現はillegal_actionで失敗。原因候補は試験で同一CPUセッションを使って人間側の手も選び、核攻防型の同順位選択でCPUの乱数列を進めていたこと。今回、人間役に独立したセッションとseedを与える修正のみ実施。本番コードや判定条件は変更なし。
- 次: 新runの合否と3難易度比較ログを確認し、乱数分離で再現一致が回復したか確かめる。強さ改善の効果は未確認。実機評価・本番無料枠負荷・公開前差分確認は残る。公開はユーザー合意後。

## GAMER核攻防型の第二調整（2026-12-04）
- run 47276715709 全工程合格。旧GAMER全敗から1勝5敗に改善したがHARD4勝2敗に及ばない。GAMER勝利記録再現51ms・2407B、3難易度1/3/5報酬・再送・ローカルWorker合格。6局のみで人間への強さは未評価。
- GAMERのみ、次の合法な相手行動の王冠/核損失リスク（直接捕獲、連射、制圧破壊、敵による原所属の王冠駒の鹵獲）を追加。即敗北リスクを優先し、HARDの大駒安全・駒の優位評価を追加の核圧力/接近より前に置く。相手応手の評価は合法手リストからの近似であり、全応手の厳密探索ではない。NORMAL/HARD/ルール不変。
- 比較試験にユニット・先後・seedの異なる追加12局ずつ（HARD/GAMER）、終局時の核数・王冠数・理由・ラウンドを追加。合否と勝率/負荷は未確認。次: 新runの結果、GAMERがHARDを上回るか・核損失が減るかを確認し、改善不足なら再調整。公開は合意後。既存機能は凍結。

## GAMER優先順位の比較実験（2026-12-04）
- 第二調整run 47277022066 のNode/ブラウザ合格。18局はHARD/GAMERとも9勝9敗。追加12局の核損失HARD6/GAMER9、敵核減少HARD7/GAMER11（自壊も含む残数差であり撃破数ではない）。攻撃成果増加と自核損失増加が併存。安易な優先順位変更を本番へ入れない。
- friend-cpu-priority-experiment.test.mjsを追加。現行HARD、現行GAMER、HARDベースの核優先順位4候補を同条件18局ずつ比較。候補上位2つと両基準を未使用seedの18局ずつで再試験、計180局。勝数・自核減少・敵核減少・終局理由・先後/ユニットを記録。試験専用の候補関数、ゲーム本体・報酬処理には適用しない。CI gamer-experiment別ジョブを追加。
- 次: 新runの全ジョブと比較ログを取得し、未使用seedの成績を重視して候補採否を判断。HARDを超えることが未確認なら過剰な試行錯誤を避け、実機試遊用に選択できる形も検討。ただし公開はユーザー合意後。NORMAL/HARD・ルール・本番は変更なし。

## GAMER優先順位実験の結果・合法応手比較（2026-12-04）
- 180局比較完了（job 144855244359成功）。調整18局: HARD9勝/現行GAMER11勝/同順位核評価9勝/攻撃重視11勝/防御重視11勝/バランス11勝。未使用18局: HARD7勝/現行GAMER7勝/攻撃重視7勝/防御重視7勝。現行GAMERを明確に上回る候補なし。HARD16/36、GAMER18/36は小標本で強さを保証しない。
- friend-cpu-reply-experiment.test.mjsを追加。現行GAMERの上位4候補とHARD最上位の手について、敵の合法な応手を実際に適用し、即敗北・王冠・核・駒損失を評価する2種類の試験用方策を比較。新seed12局ずつ、HARDと現行GAMERも含む計48局。処理時間も記録。試験専用、報酬・本体ルール・公開AI変更なし。過去180局試験は手動実行時のみ再実行。
- 次: 新runの結果を確認。明瞭な改善がなければ探索の追加を見送り、現行GAMERを実機で確認する方向へ進める。試験候補の最悪処理時間・再現一致は採用時に要確認。公開合意前に本番変更しない。

## GAMER選定・公開前確認（2026-12-04）
- 追加48局（run 47277965538 job 144856261585）: HARD 6/12、現行GAMER 6/12、王冠応手探索 5/12、駒損失応手探索 5/12。全対局試験時間はそれぞれ6591ms/5453ms/7097ms/13261ms（GitHub CI、端末速度ではない）。探索追加の明確な利益なし。現行核攻防型GAMERを初回公開候補とし、追加探索は採用しない。直近の36+12局ではHARD22/48、現行GAMER24/48。統計的優位や対人の強さは未確認。実機の感触を優先して後日調整。
- mainとの差分を確認: 35ファイル、49コミット先行、遅れなし。変更はFRIEND/ONLINE共有Worker、CPU・報酬・PLAYER、試験、CI、アイコンZIP展開に限定。MISSION/LOCAL/物語/音源等への直接変更なし。既存本番mainは不変。CPU_VERIFY SQLite DOのv2 migrationを含むため、本番公開時はWorker migrationとPagesの結果を確認し、復旧時にmigrationを安易に取り消さない。課金変更なし。無料枠の本番使用量は未確認。
- 次: 全ジョブ合格を確認して公開合意を得る。実機試遊・本番通信/報酬/アイコン交換・FRIEND/ONLINE/PLAYERの確認を公開後に実施。試験を際限なく増やさない。

## ONLINE本番公開着手（2026-12-04）
- ユーザーが公開を明示承認。main旧SHA 8f688febde74fe40d2b751ff4b0f48b5b3d78b64、検証HEAD 89d3f12929fc9af6c8aac9324822faa9747857e7、run 47277965538全ジョブ成功を再確認。PR #3 https://github.com/dreixbefehl-collab/Zaamd-Web/pull/3 をmerge、main新SHA cdfa422b2dabc52dbeab989fd99d35f04a4cda56。Worker/Pages公開開始。Actionsの結果: [{"id":47278485050,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":47278485032,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null}]。公開完了の判定は両Actions成功と本番確認後。課金設定変更なし。
- 次: 公開runの完了・成功、CPU_VERIFY migration v2、Pagesアイコン13点、既存FRIEND/COMMUNITY/PLAYER、ONLINE CPU待機と報酬を確認。実ユーザーの対戦・チップ残高・無料枠実使用量は未確認。失敗時に安易にmigrationを巻き戻さない。GAMERは現行核攻防型、強さは実機試遊で評価。

## 本番Worker公開成功（2026-12-04）
- Worker run 47278485032、deploy job 144857975621 と account-smoke job 144859037302 全工程成功。実通信2セッション・本番認証・COMMUNITY名保護も合格。Pages run 47278485050: [{"id":144857976090,"name":"deploy","status":"in_progress","conclusion":null}]。アイコン展開とアーティファクト準備合格。Pagesの最終デプロイ完了確認待ち。 本番CPU勝利チップ・アイコン交換・ユーザー実機・実使用量は未確認。
- 次: Pagesの成功確認後、公開URLと実機プレイを確認。 GAMERの難易度比較は同じHARD相手に、HARD22/48勝、GAMER24/48勝。明確な格上とは断言しない。課金変更なし。

## ONLINE公開完了（2026-12-04）
- Worker run 47278485032、Pages run 47278485050（job 144857976090）とも全工程成功。公開main cdfa422b2dabc52dbeab989fd99d35f04a4cda56。旧正常公開SHA 8f688febde74fe40d2b751ff4b0f48b5b3d78b64。公開サイト https://dreixbefehl-collab.github.io/Zaamd-Web/ 。ユーザーはスマホで再読み込みしONLINEを試遊。GAMERの実機強さ、CPU勝利チップ・アイコン交換・2人マッチ中断補填・実運用通信量は未確認。課金設定変更なし。
- 次: 実機結果の聞き取り。不具合があれば対象機能のみ修正して検証。本番migration v2を安易に巻き戻さない。

## 公開後CPU起動不具合（2026-12-04）
- ユーザー実機でONLINEのCPU iframeが「報酬確認中」のまま、難易度選択disabled、ジャンケン画面なし。正常操作ではない。原因候補: Workerバンドル後のcreateCpuSession/seededRandom.toString()をブラウザへ埋め込むことでバンドラ補助関数参照が混入。直接本番HTML取得は現環境で不可、原因は未確定。
- 検証HEAD 5800cd0b7acc8981a63d6b6d4df546271d83610e：未バンドルの元関数を文字列として固定し、サーバー関数との完全一致テスト追加。実際のwrangler devから返るHTML・CSP・実認証APIでゲスト/登録者CPU開始、パー選択、待機終了をChromiumで確認する回帰試験追加。ゲームルール・GAMER・報酬仕様は変更なし。検証run [{"id":47280055827,"status":"in_progress","conclusion":null}]。本番への反映は修正試験合格後。
- 次: 実Workerブラウザ試験の成否とエラー確認、合格後にhotfix公開。ユーザーに再読み込みと実機再試験をお願いする。修正前の公開はActions成功済みだが、CPU動作は不合格扱い。

## CPU起動修正の実Worker試験（2026-12-04）
- run 47280055827 local-worker job 144863169685: ゲストの実Worker/CSP/ブラウザでジャンケン、パー選択、待機終了に成功。登録者の試験用ブラウザCookie注入がChromium Invalid cookie fieldsで失敗（CPU起動前）。試験環境の設定問題。本体修正は維持。
- HEAD 75c418b9f718262207bf53aef3dd2764872ae3fe でテストの登録者側を実際の/playerと/account-api/login・profileを使う方式へ変更。新run [{"id":47280355861,"status":"in_progress","conclusion":null}]。登録者CPU起動は未確認。本番未反映。両試験合格後hotfix公開。ゲームルール・CPU性能・課金設定不変。

## CPU起動hotfix公開着手（2026-12-04）
- run 47280355861 全ジョブ成功。local-worker job 144864178140で実Worker/CSP・ゲストと実ログイン登録者のCPU起動、パー、終了合格。実Worker合法CPU報酬・重複防止・中断2/対人10報酬も合格。job 144864178137でブラウザCPU待機/マッチ切替/勝利報酬/再送合格。
- 修正PR #4 https://github.com/dreixbefehl-collab/Zaamd-Web/pull/4 をmainへマージ、main f2b19083c76811e339c256a360374724603fe21b。公開Actions [{"id":47280625201,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":47280625139,"name":"Deploy website","status":"in_progress","conclusion":null}]。旧公開 cdfa422b2dabc52dbeab989fd99d35f04a4cda56 は実機CPU起動不具合あり。修正完了と判断するのは公開Actions成功・実機再試験後。課金、ゲームルール、GAMER性能不変。
- 次: Worker・Pages公開run確認、ユーザーにページ再読み込みとONLINEジャンケン・登録者報酬再確認を依頼。未検証の本番実使用量は別途確認。

## 実機CPU勝利報酬不具合（2026-12-04）
- 起動hotfix f2b19083c76811e339c256a360374724603fe21b のWorker/Pages公開成功。ユーザー実機でCPU対戦できた、VICTORY 王冠3 TURN19/30、報酬を確認できませんでした。GAMERの強さは「とりたてて強くは無い」。難易度表示はスクショから判別不可。旧画面は拒否proofを消すため当該勝利の復元・付与は現時点で不可。勝利報酬の修復が優先。
- 検証HEAD dfa0435ee4daac810a6180534dccc333233d1bb7：player-service.mjsで検証由来の安全な理由コードをinvalid_proofに付加、親とCPU画面で拒否理由表示、最後の拒否proofを同一タブsessionStorageに保存（新規対戦を妨げない、旧試合の復元は不可）。二重付与防止、照合・時間制約は変更しない。
- player-worker-local.test.mjsに実Worker/実ログイン/実発行seed/実時間/実battle-effects.jsでNORMALを最後までプレイして勝利・1 CHIPを検証する試験を追加。既存の仮想時間・演出なしのテストと異なる。実ブラウザ試験の成否と拒否理由コードの確認が次。GAMERのルール・性能変更なし。修正は未公開。根本原因を確認できていないので直ったと言わない。
- 次: 新runの実演出ブラウザ勝利報酬ログを確認し、原因が再現すれば修正。実機でのエラーコード/残高の確認も必要。原因が明確でない場合は報酬診断改善をテスト合格後に公開し、再現条件を絞る。証明なしのチップ付与や検証の無効化はしない。

## 報酬検証の遅延対策（2026-12-04）
- run 47282702070全ジョブ成功。local-worker job 144871904388: 実Worker/ログイン/実battle-effects.js/実時間NORMAL勝利14ターン、1CHIP、HTTP200、96イベント、最大間隔2760ms。既存ブラウザ・再送・実Worker報酬試験も合格。ユーザーの報酬失敗は未再現。原因確定ではない。
- replayの旧条件はCPU応手更新が2.5秒超遅れると拒否する。HEAD 3f128368d18243d179bfe88b043ff5a36328f435 では実際のstepイベントのみ8秒まで許容し、期限をまたぐ遅延とCPUタイムアウトを利用した勝利は拒否。通常のプレイヤー操作の検証、seed、勝敗の再現、チケット有効期限、二重付与防止は維持。ルール・CPU性能・チップ価格変更なし。8秒超の遅延等は依然拒否する場合あり。
- player-cpu-win.test.mjsにCPU応手4.5秒遅延のGAMER合法勝利5CHIP、CPU期限を超える証明拒否、二重付与防止の試験追加。新run [{"id":47283515006,"status":"in_progress","conclusion":null}]。次: 合格確認・必要なら失敗修正・本番公開。その後ユーザー実機で再試験、失敗時は表示理由を確認。元の失敗試合は復元できていない。強さ調整は報酬修正後。

## 遅延GAMER試験条件の修正（2026-12-04）
- run 47283515006 test job 144874548693: 既存108対局、全難易度再現、長時間勝利、報酬基盤合格。新遅延GAMERのassert「4.5秒以上のstep間隔が存在」が失敗。演出開始前のtickでCPUが応手していたため、at>=battle.startedAt条件だと遅延が起きなかった。テストの不備であり報酬改善の合否は未確認。
- HEAD 1b64e725a0446d7020439486f2ea18e0aa86512e はfixtureのみ修正、CPU手番中のtick間隔を4.5秒に指定。報酬検証の本体変更は3f128368のまま。新run [{"id":47283730170,"status":"in_progress","conclusion":null}]。前run実Worker [{"name":"local-worker","id":144874549115,"status":"completed","conclusion":"success"}]。試験合格を確認後、hotfix公開（未実施）。実機の元の報酬失敗原因は未確定。

## 報酬修正の公開準備（2026-12-04）
- ユーザーが公開を承認。run 47283730170のTest existing rules and practiceステップ成功。遅延GAMER試験も当該ステップに含む。最終ブラウザ・実Workerの全ジョブ完了確認は残る。
- main f2b19083c76811e339c256a360374724603fe21b、候補 1b64e725a0446d7020439486f2ea18e0aa86512e。差分8ファイル・4コミット、behind 0。PR #5 https://github.com/dreixbefehl-collab/Zaamd-Web/pull/5 作成、未マージ。全ジョブ成功時のみマージしWorker/Pages公開確認。元の実機報酬失敗原因は未確定。ゲームルール・難易度・課金設定変更なし。

## CPU報酬hotfix公開着手（2026-12-04）
- run 47283730170全ジョブ成功。test job 144875260709で遅延GAMER勝利5CHIP、53イベント、91519ms、4.5秒遅延を確認。local-worker job 144875260351で実演出ブラウザNORMAL12ターン勝利、1CHIP、HTTP200、88イベント、最大間隔2822ms。実Worker報酬、重複防止、中断補填、対人戦報酬、ブラウザ再送も合格。
- ユーザー承認済みPR #5 https://github.com/dreixbefehl-collab/Zaamd-Web/pull/5 をmainにマージ。main 29ccdd49212842694fd6b4091eef0caa7b490e18、旧本番 f2b19083c76811e339c256a360374724603fe21b。公開Actions [{"id":47284181736,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":47284181727,"name":"Deploy website","status":"in_progress","conclusion":null}]。公開完了判定は両Actions成功後。元の実機失敗の根本原因は未確定。CPU強さ・ゲームルール・課金設定は不変。
- 次: Worker/Pages公開成功を確認、ユーザーに再読み込み・勝利報酬/エラー理由の実機確認を依頼。GAMER強化は報酬確認後。

## 実機報酬失敗の具体的原因と修正（2026-12-04）
- 本番29ccdd49212842694fd6b4091eef0caa7b490e18。ユーザーGAMER/HARD両方勝利（平行線TURN30、王冠3 TURN21）、両方 [invalid_proof / invalid_input]。以前の遅延対策とは別。
- friend-test-page.mjs renderGame.choose(action,value,label) が全ボタンで {value,round:g.round} をrunに渡していた。friend-cpu-replay.mjsはunit/sideのroundを許可せず正常な対戦を拒否。従来のテストがrun直接呼出しだったため見逃した。今回実コードで矛盾を確認。
- HEAD 7b23106ead90aedf913f487fb577f744cf816af7：roundはhandのみ送る。旧proofのunit/sideのroundは直前の正しいroundと一致する整数のみ互換受理、ほかの未知キーは拒否。全難易度で旧形式の正常proof・改竄round拒否を検証。実Worker完走試験のセットアップを実ボタンclickに変更。旧拒否proofを同一タブsessionStorageからpendingへ復帰し再確認可能にする（ユーザーにはタブ保持・新規対戦しないよう依頼済み）。旧proofの有効なチケット・期限・未上書き・ログイン・サーバー再現が必要。直近1件のみ復元可能性あり、過去の全勝利分の回復は保証不可。テストrun [{"id":47287129250,"status":"in_progress","conclusion":null}]。未公開。
- 次: 全ジョブ成功確認、合格後にhotfix公開。実機は同じタブ再読込後「未確定のCPU戦報酬があります」→再確認。チケット有効期限60分。実際の入金確認前に直ったと言わない。GAMER強化は別。

## 実ボタン報酬hotfix公開着手（2026-12-04）
- run 47287129250全ジョブ成功。local-worker job 144886405158: 実Worker・実セットアップボタン・実演出でNORMAL13ターン王冠3勝利、1CHIP、HTTP200、94イベント。実UIのunit/sideにroundがないことを確認。test job 144886405229: 全難易度の旧形式互換・誤round拒否、遅延GAMER勝利5CHIP、再送・復元・二重受取防止合格。
- ユーザーは過去チップ補填不要、今後の正常化優先と明示。手動付与なし。PR #6 https://github.com/dreixbefehl-collab/Zaamd-Web/pull/6 をmainへマージ。main 56933cdcc9db7f399f6666b66b3c01aba993a266。公開Actions [{"id":47287592243,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":47287592197,"name":"Deploy website","status":"in_progress","conclusion":null}]。ルール・CPU性能・課金変更なし。
- 次: Worker/Pages公開成功確認。同じタブ再読込後、未確定報酬表示があれば再確認または新規対戦。ユーザーは過去報酬復元を希望していないため再試合の正常動作優先。実機確認前に完全解決と断定しない。

## 実機報酬正常化・登録安全性改善（2026-12-04）
- 実ボタン報酬修正のWorker run 47287592243全ジョブ成功。Pages run 47287592197 [{"status":"completed","conclusion":"success"}]。ユーザー実機で旧HARD勝利報酬3CHIP復元、GAMER20ターン王冠3勝利で5CHIP獲得、PLAYER所持8CHIPを画像確認。実機の報酬不具合解消を確認。セリフ選択欄のパイロット名は識別用、対戦相手にはlineのみ表示。
- ユーザーから登録時の入力間違い対策要望。HEAD b9bbea759d01f6e541883a01f4eb5504ce8c4ba7：PLAYER新規登録に必須のパスワード確認欄、一致しない場合送信阻止・インライン警告、登録2欄とログイン欄それぞれ任意の表示切替、初期非表示・成功後クリア/非表示。確認入力は送信しない。認証API・既存アカウント・パスワード保存・チップ・ルール変更なし。
- player-ui.test.mjsで空欄・不一致・表示切替・登録/ログイン成功・成功後クリア試験、player-worker-local.test.mjsで実Workerフォーム登録/ログインおよび既存報酬試験追加。run [{"id":47290815091,"status":"in_progress","conclusion":null}]。未公開。全ジョブ成功後に本番反映。

## PLAYER・対戦準備UI改善（2026-12-04）
- パスワード改善単独run 47290815091全ジョブ成功。ユーザーはこれと以下のUI改善を一緒に実施希望。独自のユニット分類・追加説明・アイコン選択時の駒記号併記は不要と明示。
- HEAD 07de613df295eccdf3c97d5813fa87d490290d4b：PLAYERの文字だけのselectを開閉式の画像付き2列アイコン一覧13枚へ変更。既存PROFILE_QUOTESのパイロット名・画像・無料/所有済み/価格のみ。砲・剣・盾はDATABASEとPROFILE_QUOTESでもそれが正式パイロット名。プレビュー・選択・交換・保存処理維持。交換ボタンをアイコン直下へ移動。
- 共通FRIEND/ONLINE/CPUの準備画面：ジャンケン結果を自分/勝敗/相手の一つの表示に統合、重複文・未選択表示を削除。現在の操作見出しを強調。3ユニット選択ボタンに既存の白リーダー駒画像を添付、選択済みユニットもリーダー駒で識別。追加の性能分類・説明なし。バトル本体、ルール、CPU・報酬・通信・既存アカウントは変更なし。
- player-ui.test.mjsを実カード操作に変更、CPUの旧結果文を参照する試験を新結果要素へ更新。新run [{"id":47292315907,"status":"in_progress","conclusion":null}]。全ジョブ合格確認後に本番へ反映。実機表示未確認。

## CPU待機画面の簡素化と戻る導線（2026-12-04）
- 直前のパスワード・アイコン・対戦準備UIのrun 47292315907全ジョブ合格。ユーザーはCPU戦中の戦績対象外・勝利報酬などの説明が操作を埋もれさせる、公式サイトへ戻るリンクを上下両方に設置と指摘。
- HEAD 73a8996c08f512094386b8741bd6287e9ee38515：ONLINEのプレイ中は登録説明・繰り返しの待機説明・戦績対象外・通常報酬説明を隠し、折りたたみの「野良戦の遊び方」へまとめた。検索中の表示と終了ボタンは短く小さく、操作画面の余白縮小。例外の報酬対象外/通信エラー/未確定報酬と勝利後の報酬表示は維持。内部状態はdata-reward-stateで試験。FRIEND/ONLINE、PLAYER、COMMUNITYのページ上下に同じ公式サイトリンク、ONLINEの上下とも既存の検索キャンセル処理を適用。CPU iframe内の重複リンクは非表示。トップページ内各モードは今回未変更。
- 既存ゲームルール・報酬・認証・マッチ処理は変更なし。新run [{"id":47293042628,"status":"in_progress","conclusion":null}]。試験後に本番反映。

## PLAYER・準備UI改善の公開着手（2026-12-04）
- run 47293042628全ジョブ成功。実Workerでパスワード確認・表示切替・登録ログイン成功、実ボタン操作のNORMAL5ターン勝利1CHIP成功。既存報酬・通信・登録削除試験も合格。
- PR #7 https://github.com/dreixbefehl-collab/Zaamd-Web/pull/7 をmainへマージ。main d7008b15bf660a6ccf2f2f5e1ac20836c334ce91。公開Actions [{"id":47293383367,"name":"Test COMMUNITY (not public)","status":"in_progress","conclusion":null},{"id":47293383227,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":47293383238,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":47293383233,"name":"Deploy COMMUNITY","status":"in_progress","conclusion":null}]。旧本番 56933cdcc9db7f399f6666b66b3c01aba993a266。ゲームルール・CPU性能・報酬額・認証API変更なし。
- 次: Worker/Pages公開成功確認、ユーザーのスマホでアイコン一覧・準備画面・上下リンクを確認。実機の表示確認は未完了。

## 公開再試行とCOMMUNITY導線の補修（2026-12-04）
- UI公開初回Worker 47293383227は事前ブラウザ試験のfriend-ui.test.mjs:81でセリフDOM待ちtimeout（30秒）。Pages 47293383238もWorker失敗に伴い停止。前の全試験は成功済みなので両runの失敗ジョブを再実行。再実行状況 [[{"name":"deploy","status":"in_progress","conclusion":null,"step":"Deploy FRIEND only"}],[{"name":"deploy","status":"in_progress","conclusion":null,"step":"Keep existing website until account backend is ready"}]]。安全試験は省略していない。
- COMMUNITY 47293383233成功、従来掲示板の上下リンクだけ反映。通常のFRIEND Worker /community が使用するplayerCommunityPageには未反映だったことをソース確認。検証HEAD 5086c0b98affc0d918a86ee1e654eb50ad8acb13で同じ上下リンクを追加、community.test.mjsで両HTMLの上下リンク2本・JS構文を検証し、検証workflowにも追加。新run [{"id":47295028342,"status":"in_progress","conclusion":null}]。未公開。
- 次: 既存mainの再公開完了確認、補修HEAD試験合格確認後に別PRで公開。既存通知タスクは旧mainのrunを監視しているため、補修分と区別する。掲示板機能・データ変更なし。

## 戦闘画面整理・難易度ロック（2026-12-04）
- main d7008b15bf660a6ccf2f2f5e1ac20836c334ce91 の公開再試行成功を確認。通常COMMUNITY上下リンク補修 5086c0b98affc0d918a86ee1e654eb50ad8acb13 の全試験合格。
- ユーザー指摘：BGMスイッチを戦闘SE・セリフと並べる、TURN/王冠/時計等を枠で区切る、対戦中の難易度変更が心配。従来の難易度変更は確認後の新規戦であり試合途中のCPU性能変更ではなかった。
- HEAD 6d32179ef4f1b33d7a759c84c44a1f1c27d682d2：共通戦闘画面で既存BGMボタンをSE・セリフと同列に移動、曲名は直下。HUDを9小枠（手番/先後・TURN、自分/相手王冠、自分/相手/1手時計、兵ストック/タイムアウト）に整理。CPU戦中は難易度欄非表示・変更ハンドラも拒否、終了後に復帰。CPU iframeの戦闘開始を親に通知し、親の重複待機UIを隠し盤面付近へ移動。再戦時復帰。ルール・報酬・難易度性能変更なし。
- 既存ブラウザ試験に音量設定の位置・HUD枠・時計の検証追加。新run [{"id":47296768308,"status":"in_progress","conclusion":null}]。実機表示未確認。次は新HEAD試験結果を確認し、難易度ロック試験も追加確認して公開。

## アイコンの配列整形・戦闘HUD回帰修正（2026-12-04）
- ユーザー実機画像で無料アイコンとアーキンが同列に入り以降の組がずれることを確認。無料アイコンを最上段の中央、通常カードと同幅に独立。次の行からアーキン・レイ、ジェイク・アーツ、ブル・オース、ファン・ギル、皇帝・砲、剣・盾の6行2列。順序・画像・名前・交換価格は変更なし。モバイルブラウザで中央位置・全6行の組・幅を確認する試験追加。
- 前run 47296768308 で実Workerは実戦報酬まで成功後、CPU終了ボタン非表示で失敗。FRIEND UIは退出時に移動したBGM要素をgame.replaceChildrenで破棄し例外。両方補修。既存上下の戻るリンクとCPU終了ボタンを残し、結果後に親UI通常化。BGM要素の参照を維持し退出時renderGameで戻す。
- 実Worker戦闘中の難易度欄非表示・disabled・changeイベント直接発火でも難易度が変化しない試験追加。新HEAD 2d2e8edfdfbd1058236a5e95c737683a2af16ce8、run [{"id":47297619920,"status":"in_progress","conclusion":null}]。検証合格後に前のCOMMUNITY補修とHUD変更をまとめて公開。実機未確認。

## HUD・アイコン整列の公開着手（2026-12-04）
- run 47297619920 の4ジョブ全成功。無料アイコン中央独立、既存12枚の6行2列整列、BGM移動・退出回帰、9枠HUD、CPU戦中難易度ロック、実Worker報酬、COMMUNITY両画面の上下リンクを検証。
- PR #8 をmainへマージ。main 8dedcad1c971f69c4fcec3ff77936425aa6476b1。公開Actions [{"id":47298663177,"name":"Test COMMUNITY (not public)","status":"completed","conclusion":"success"},{"id":47298663189,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":47298663181,"name":"Deploy COMMUNITY","status":"in_progress","conclusion":null},{"id":47298663188,"name":"Deploy website","status":"in_progress","conclusion":null}]。旧公開main d7008b15bf660a6ccf2f2f5e1ac20836c334ce91。
- 次: 公開Actions全成功確認後、スマホ実機表示を確認する。ルール・CPU性能・チップ・登録データに変更なし。

## HUD・アイコン整列の公開完了（2026-12-04）
- PR #8 main 8dedcad1c971f69c4fcec3ff77936425aa6476b1 の公開成功確認。Worker deploy/account-smoke、COMMUNITY、Pages、COMMUNITY試験の全ジョブがsuccess。最新正常公開コミットは 8dedcad1c971f69c4fcec3ff77936425aa6476b1。
- 無料アイコンの中央独立、12人の2列整列、戦闘HUD枠、BGM/SE/セリフ横並び、CPU戦中難易度ロック、COMMUNITY上下リンクが公開済み。ユーザーのスマホでの表示確認のみ未完了。

## ONLINE CPU待機告知（2026-12-04）
- ユーザーが新UIを実機確認し「かなり良くなってる」と評価。NEWSとINFORMATIONへのCPU待機機能の告知を依頼。
- main b3fca3303b78068fad1c09e0405246c63bb96691：index.htmlのINFORMATIONにCPU戦しながら自動マッチング・3難易度を短く追加。news.html最上段に12月4日付ONLINE更新記事、登録者の勝利報酬1/3/5 CHIP・アイコン交換・無料ゲスト利用・ランキング戦績対象外を明記、ONLINEへのリンクを追加。旧ONLINE記事の導線を現行仕様に更新し、NEWSの下部にも既存デザインのTOP MENUリンクを追加。変更はこの2ファイルのみ。ゲーム・サーバー処理変更なし。
- 公開Actions [{"id":47300858041,"name":"Deploy website","status":"in_progress","conclusion":null}]。Pages公開成功を確認する。

## 最新NEWSの常設導線（2026-12-04）
- ユーザー要望によりINFORMATIONは基本紹介のみとし、直前に追加したONLINE告知と旧FRIEND β告知を削除（NEWS記事は保存）。
- main b9d809279b2a4bed0984cdec5c16b4eff250e1b5：タイトル画像直下・PLAYERランキング上に最新NEWSを1件だけ日付・見出し・詳細リンクで表示。Pagesビルドで scripts/latest-news.py がnews.htmlの日付最新記事を抽出して静的カード生成。同日記事は先頭優先。今後の告知はnews.html上部に記事追加すれば自動反映。記事固有リンクで該当detailsを自動展開。ゲームやWorkerに変更なし。
- 前回告知のPages run 47300858041成功確認。今回 [{"id":47301385470,"name":"Deploy website","status":"in_progress","conclusion":null}] の公開結果を確認する。

## 最新NEWS公開完了・引き継ぎ確定（2026-12-04）
- main b9d809279b2a4bed0984cdec5c16b4eff250e1b5、Pages run 47301385470 completed/success。ユーザーが公開確認。今回の予定修正は完了。
- HANDOVER.md冒頭を最新の正常公開状態に整理し、過去の試作記述と現行仕様を区別した。次の担当は最新main・Actionsと本ファイル冒頭/末尾を照合し、旧試作から再実装しない。

## 次の工程（優先順）
1. 現在の依頼はすべて完了、公開済み。次の作業はユーザーの指示を受ける。GAMER強化は残候補であり無断着手しない。
2. GAMERはHARDを明確に上回ることが目標。以前の48試合比較でHARD22/48、GAMER24/48、直接比較50%で、圧倒的優位は確認できていない。HARDの判断力を維持し、自分の核を守りながら相手の核を狙う意識を強化。兵への攻撃・兵投入の見落としも検証。既存ルールは変えない。CPU変更時はfriend-cpu-browser-source.mjsとの一致と既発行報酬チケットへの互換性を確認。
3. 実際の別端末による対人マッチ・対人戦・報酬の総合確認はユーザー実機で未確認の部分あり。自動試験合格と実機確認を区別し、必要時だけ検証。Cloudflare無料枠の実測・長期運用負荷も未確定。課金変更は禁止。
4. 今後もスマホでの美観（余白・左右整列・情報の優先順位・ボタン配置）、既存デザインの統一、余計な説明を増やさないことを重視。試験合格後に公開し、Actions成功を実際に確認。各工程でHANDOVER.mdを更新する。

## 参照先
- https://github.com/dreixbefehl-collab/Zaamd-Web
- https://dreixbefehl-collab.github.io/Zaamd-Web/
- https://github.com/dreixbefehl-collab/Zaamd-Web/actions/runs/47268145810
- https://github.com/dreixbefehl-collab/Zaamd-Web/actions/runs/46991880283

## REAR LINE 背景素材公開・交換検証（2026-12-05）
- main 5d4ea0889b9bba0d5906d1df00446edd66fe837c：ユーザーアップロードの Zaamd_Profile_Backgrounds.zip（f815dff49f0ed89c5c362b9cdc6469fac13c0592）をPagesで展開。run 47459991580 completed/success。9種類のファイル存在確認を含む。一般向けREAR LINEの公開ではない。
- prototype/rear-line HEAD 7f9dd7e1bdf5424ba19017807977720394ec6895：背景交換フラグ有効化、所有者限定APIの150 CHIP交換・重複交換防止・装備・標準復帰の回帰試験、スマホブラウザの交換/装備/背景表示試験を追加。通常背景8種30 CHIP、黄金の金庫150 CHIP。課金・本番Worker・本番残高は変更なし。
- 新HEADのActions状態 [{"id":47460284425,"status":"queued","conclusion":null}]。合格・実機確認は未確定。次は試験結果確認後、短い交流コメント機能を検証ブランチで実装する。一般公開前にアクセス制限と既存機能の回帰を確認する。

## REAR LINE 交流コメント試作（2026-12-05）
- 背景交換の run 47460284425 は4ジョブ全success。スマホブラウザ交換・装備、単体試験、既存Worker回帰合格。実機は未確認。
- prototype/rear-line HEAD eb23d5d9dacabd04c76bb1e33be8b92731110160：ONLINE一覧とOFFLINE一覧の間に交流コメント欄、サーバー認証済み名前/アイコン、60 Unicodeコードポイント上限、最新30件、24h表示期限、10秒連投制限、自分の投稿削除、手動更新。閲覧・投稿・削除は所有者限定のpreviewActorで認可、同一Origin/JSON/セッション/IPレート制限、入力検証、textContentによる安全な表示。別の定期ポーリングは追加せず、既存の約120秒のpresence応答でコメント更新。期限経過分は表示から除外し次の書き込み時に整理。COMMUNITY・ルール・報酬・課金設定は変更なし。
- run 47460585961 queued。単体試験・スマホ模擬通信・非所有者/未認証/異Originの実Workerアクセス拒否試験を追加。新試験の成功・実機の確認は未完了。本番Workerへの反映はしていない。
- 次: runの結果確認、必要なら補修。装飾枠は実装しない（ユーザー再確認済み）。所有者限定の実機確認を先行し、一般公開前に交流コメントの通報・管理者削除/利用制限、負荷見積もり、アクセス制限の検証を行う。一般公開はユーザー合意まで禁止。

## REAR LINE 所有者限定先行公開着手（2026-12-05）
- run 47460585961 全4ジョブ成功。単体の交流コメント認証・文字数・連投・削除・保存上限/期限、スマホ模擬ブラウザ投稿/削除・XSS安全表示、実Worker一般/匿名/別Origin拒否、既存ルール・CPU/報酬回帰合格。装飾枠なし、60文字維持。
- ユーザー指示に従い所有者限定の実機確認用に PR #10 https://github.com/dreixbefehl-collab/Zaamd-Web/pull/10 をmainにマージ。検証HEAD eb23d5d9dacabd04c76bb1e33be8b92731110160、旧main 5d4ea0889b9bba0d5906d1df00446edd66fe837c、新main 22bd20bfb889e6a43ee1fd08839f337cf87793d2。差分11ファイル、behind0。一般公開ではない。Worker/PagesのActions [{"id":47461023277,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":47461023268,"name":"Deploy website","status":"in_progress","conclusion":null}]。完了は未確認。
- 次: Worker/Pages公開成功確認、匿名REAR LINE 403/COMING SOON・既存ヘルスと一般アカウント拒否確認。ユーザーが既存Zar1.でPLAYERにログインした同じブラウザから https://zaamd-friend.zaamd-support.workers.dev/rear-line を開く。プロフィール詳細、背景画像/価格/装備（交換は実残高を消費するので本人判断）、投稿/削除を実機で確認。一般公開・通報/管理・指名対戦・月間CHIPランキング・他ページアイコン連携は未完了。課金変更なし。

## REAR LINE 実機確認と背景試着改修（2026-12-05）
- 所有者限定公開main 22bd20bfb889e6a43ee1fd08839f337cf87793d2：Worker run 47461023277・Pages run 47461023268 成功。ユーザーのスマホ画面でZar1.入場、待機中緑枠、交流コメント「リアライン開設！！」送信、プロフィールのアイコン/セリフ/戦績、背景ショップ残高23 CHIPと複数画像/価格を確認。購入・装備・コメント削除は実機未確認。一般公開なし。
- ユーザー指示：標準＋背景9種類の2列順を維持。閉じるボタンと試着のみ改善、装飾枠なし。prototype/rear-line HEAD b51d2ba600f605dad39708efc2a3973331a45fda：ショップの画像一覧だけスクロールし閉じるボタン常時表示。全背景に試着ボタン、残高不足でも試着可（素材未準備時は不可）、認証済み本人の公開プロフィール項目をショップ応答に追加し、実際のプロフィールと同じ描画で選んだ背景を一時表示。試着はクライアント内のみ、交換・装備・残高変更なし。購入価格・並び・従来交換操作・アクセス制限維持。試着終了でショップに戻る。
- 新試験：23 CHIPで150 CHIP背景の試着、本人アイコン/名前/セリフ/戦績、無書込・残高/装備不変、スクロール中閉じる位置不変、通常交換/装備と既存コメント回帰。Actions [{"id":47462293908,"status":"in_progress","conclusion":null}]。合格・本番反映・実機未確認。合格後に所有者限定版を更新し、実機確認を依頼する。

- 背景試着改修 PR #11 https://github.com/dreixbefehl-collab/Zaamd-Web/pull/11 作成。main 22bd20bfb889e6a43ee1fd08839f337cf87793d2 と検証HEAD b51d2ba600f605dad39708efc2a3973331a45fda の変更範囲はリアライン本体とテストの3ファイルのみ。run 47462293908 は単体試験成功、モバイル・実Worker試験実行中。全合格前はマージしない。一般公開なし。

- run 47462293908：test job 145490516385 全成功（REAR LINEモバイル試験、残高不足時の試着、無消費、閉じる固定、既存交換とコメントを確認）。実Worker job 145490516380 は実行中。PR #11 はmergeable、未マージ。全合格確認後のみ限定公開更新。

- run 47462293908 の4ジョブ全successを確認し、PR #11 をマージ。新main e7b7bad92828b6cd7af27dfdfd6ffa1fdf68ae1e、旧main 22bd20bfb889e6a43ee1fd08839f337cf87793d2。限定公開更新のActions [{"id":47462564376,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":47462564329,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null}]。公開完了未確認。Worker/Pages成功後、実機で閉じる固定・試着・残高不変確認を依頼。一般公開なし。

## REAR LINE 背景全体表示・遊びプロフィール再確認（2026-12-05）
- main e7b7bad92828b6cd7af27dfdfd6ffa1fdf68ae1e：Worker 47462564329、Pages 47462564376 成功。実機スクショで閉じる固定、29 CHIP表示、クマ背景試着を確認。アイコンはブル。背景装備/購入は実機未確認。
- ユーザー指示：複雑な配置変更不要、背景全体が映ればよい。prototype/rear-line HEAD b0d11b147e85bf33c18afd04ee4c30f38ede9a32：共通プロフィールカードのaspect-ratioを9:16、背景画像contain・no-repeatに変更。既存アイコン/文字配置・価格・並び・暗さを維持。試着と装備の両方をモバイル試験で比率・非トリミング・共通設定確認。Actions [{"id":47465101366,"status":"in_progress","conclusion":null}]。合否・公開未確認、一般公開なし。
- 本編の旧仕様書 Zaamd_REAR_LINE_spec_v1.4_2026-10-18.txt の「遊びプロフィール」を再確認：10質問から5項目、各10程度の既定回答、約半数無料・残りCHIP解放。質問：将来の夢／戦う理由／好きなもの／苦手なもの／戦場での役割／自分を一言で／欲しいもの／大事なもの／座右の銘／もし戦争が終わったら。交流サイトでは未実装。旧本編の価格・編集回数制限を無断流用しない。サイト向け価格等の仕様決定後に着手。

## REAR LINE 遊びプロフィール試作（2026-12-05）
- ユーザー承認により検証ブランチ prototype/rear-line-qa を公開main e7b7bad92828b6cd7af27dfdfd6ffa1fdf68ae1e から独立作成。背景全体表示の検証とは分離。HEAD 593334732f1349588e7da153f1874edc830a225b、Actions [{"id":47465425570,"status":"in_progress","conclusion":null}]。
- 旧仕様書の10質問・各10固定回答をrear-line-qa.mjsに登録。最大5項目、未設定可、各先頭5回答を暫定無料、後半5回答は価格未決定のため準備中・選択拒否。自由記述なし。編集保存・確認・本人のみ書込・公開プロフィール/試着下部に回答表示。価格・チップ残高・所有背景・既存戦績を変えない。新API /rear-qa は従来の所有者限定認可・同一Origin・セッション・IP制限・入力長制限を利用。保存後にサーバーの一覧を返し同名推定に頼らない。無効質問・重複・6個・未解放回答等はサーバー拒否。
- 単体・モバイル・実Workerアクセス制限の試験追加。合否未確認、main未統合、一般公開なし。今後は無料/有料分類・価格をユーザーと決定してから解放機能を実装。背景全体表示run 47465101366 状態 [{"name":"local-worker","status":"completed","conclusion":"success"},{"name":"gamer-experiment","status":"completed","conclusion":"success"},{"name":"gamer-reply-experiment","status":"completed","conclusion":"success"},{"name":"test","status":"completed","conclusion":"success"}]。両検証の結果確認後、背景変更とQAを安全に統合して再試験。

## 遊びプロフィール回答解放（2026-12-05）
- ユーザー承認：各質問5無料回答＋5/10 CHIP追加回答。一度解放した回答は永久所有、再選択/編集は無料。各質問の後半5回答のうち、ネタ性の強い2～3回答を10 CHIP、残り5 CHIPと暫定分類。例：将来の夢の無職/赤ちゃん10、隠居/有名人/特にない5。個別価格の調整は実機評価後。現金課金なし。
- prototype/rear-line-qa HEAD 12237d8299067f489624b1283ab28d41ec7fb391。rear-line-qa.mjsで価格・所有・入力検証、チップ控除と所有権/回答保存を同一トランザクションで処理。再送・再設定無消費、残高不足/価格超過/無効入力は保存も消費もなし。UIに残高/今回の解放額/所有済みラベルと確認、キャンセル無消費。サーバーが価格を再計算しクライアント提示上限maxCostを超える場合拒否。従来の所有者限定アクセスを維持。既存背景全体表示（9:16/contain）も統合し再検証。単体/モバイル試験を更新。
- 新run [{"id":47465711763,"status":"in_progress","conclusion":null}]、旧無料QA run 47465425570 [{"name":"gamer-reply-experiment","status":"completed","conclusion":"success"},{"name":"gamer-experiment","status":"completed","conclusion":"success"},{"name":"local-worker","status":"completed","conclusion":"success"},{"name":"test","status":"completed","conclusion":"failure"}]。背景単独run 47465101366 全4ジョブ成功。新HEADの合否・公開未確認。mainはe7b7bad92828b6cd7af27dfdfd6ffa1fdf68ae1eから変更していない。全成功後に限定公開更新、スマホ確認。一般公開なし。

## REAR LINE いいね試作（2026-12-05）
- ユーザー確定：プロフィールから何回でも送信、受信1件1 CHIP、受信者合計週5 CHIPまで、同一送信者から週3 CHIPまで。月曜0時JSTリセット。報酬上限後も累計・通知・演出継続。自分宛不可。相手がオンライン対人戦中なら送信禁止、CPU/ミッション/待機/離席/オフライン相手は可。オフライン受信は次回アクセス時に通知、画面に金色のキラキラ落下、送信者名と受信報酬。旧本編の月20上限や同一相手月1回は不採用。
- prototype/rear-line-qa HEAD 7415deb30bddc6cbef765520dc34d359db50abca、Actions [{"id":47466855715,"status":"in_progress","conclusion":null}]。rear-line-likes.mjs：週/送信者別上限、累計、同一リクエスト再送抑止、送信者別にまとめる永続受信箱・受信確認。players-v2のトランザクション内で加算。ターゲットは内部IDからSHA-256生成した識別子を使い同名誤送信を防ぐ。実際の対人ルームでサーバー判定。プロフィールに累計♡・いいねボタン、送信後一覧更新。既存withPresenceを使うWorkerページ（REAR LINE/PLAYER/COMMUNITY/CPU戦等）で受信演出、操作を遮らない自動消去。所有者プレビューのみ20秒ポーリング、対人戦中は演出保留。オフライン複数受信を送信者別にまとめる。静的GitHub Pages上のMISSION画面でのリアルタイム通知は未接続（異なるオリジンの認証・通信設計が必要）。
- 所有者限定認可を送受信APIにも維持、一般ユーザーへの通知解放はまだ行わない。実アカウント間の報酬/通知テストは未実施、架空データの単体・モバイル・実Worker権限試験のみ。一般公開/本番反映なし。前段階の背景全体表示＋回答5/10 CHIP run 47465711763 全4ジョブ成功。新しいいいねの全合格確認後、MISSION連携と限定試験方法を検討し、安全に公開判断。mainは変更なし。

## トップページ常設REAR LINE・名無し参加（2026-12-05）
- ユーザー確定：トップのPLAYER欄の下に常設、入場操作不要、3列・縦2行程度の固定スクロール枠、オンライン優先＋オフライン登録者、コメントも独立スクロール。未登録の「名無しの騎士」も簡易プロフィール・閲覧・コメント・いいね送受信。名無しが送信元または受信先の場合はCHIP報酬なし、通知・演出は通常どおり。登録を遊びの必須条件にしない。
- prototype/rear-line-qa HEAD 2b9e06fe729ebfa1e9af7c909baca9ef1b30fa57、Actions [{"id":47467637757,"status":"in_progress","conclusion":null}]。rear-line-preview.mjsの一覧を218px固定スクロール、コメント108px固定スクロール、一覧更新でスクロール位置維持。簡易ゲスト表示（編集ボタン・戦績非表示、登録案内）。index.htmlのPLAYER直下に580pxの常設枠を追加したがhiddenかつ未接続のまま。rear-line-guests.mjsで別管理のサーバー発行匿名セッション/同名識別/公開プロフィール投影の基礎、テスト。rear-line-likes.mjsで名無しが関与する場合のCHIPなしを実装、単体試験追加。
- いいね前回run 47466855715は3ジョブ成功・モバイル試験1件失敗。通知試験用HTMLにcharset未指定のため文字化け。UTF-8指定を追加して再試験。新runの合否未確認。
- 未完了：実際の匿名セッション発行API・コメント/いいね/通知の永続化への接続、ゲスト状態と対人戦の紐付け、静的トップ/MISSIONとWorkerの異なるオリジンで既存PLAYERセッションを正しく共有する構成（第三者Cookie依存を避ける）。ゲストIDの有効期限24h・最大200は試作値、運用は未確定。一般公開・本番デプロイ・既存ログイン方式変更なし。安全な認証設計と荒らし対策・報告手段を確認してから有効化。main変更なし。

## 名無しと登録者の共通交流サーバー処理（2026-12-05）
- prototype/rear-line-qa HEAD 4458e1fd22922a00002bfa584bc481fbc7c7f826、Actions [{"id":47467868629,"status":"in_progress","conclusion":null}]。rear-line-social.mjsのサーバー側明示enableが必要な共通ディスパッチャーを追加。rear-line-preview.mjsの一覧/コメント/いいねを共有し、既存所有者限定ルートはデフォルトで従来認可。登録セッションが無効な場合に名無しへ勝手に切り替えない。匿名セッションは別のGUEST_KEYで管理、同名でも別ID、ハッシュ識別子以外は一覧に出さない。guest pulse・共通コメント・自分の投稿だけ削除・クールダウン・相互いいね・報酬なし・通知確認・登録者の既定報酬維持をテスト。名無し通知は同一表示名でまとめて保存し、無制限な匿名IDの受信箱蓄積を防ぐ。
- 旧スクロール・名無し基礎run 47467637757：[{"name":"gamer-experiment","status":"completed","conclusion":"success"},{"name":"test","status":"completed","conclusion":"success"},{"name":"gamer-reply-experiment","status":"completed","conclusion":"success"},{"name":"local-worker","status":"in_progress","conclusion":null}]。新テスト合否未確認。
- 未完了：HTTP接続・トップ常設表示の実際の認証連携・MISSION通知・実対人ルームと名無しIDの対応（現時点の名無し対人状態は自己申告pulseの暫定検証のみ）・公開用通報/荒らし対策。現在トップ枠hidden、一般公開ルート未接続、main未変更。既存所有者限定運用のまま。公開モード切替前に全ルートの認可を統一し、匿名コメントが旧所有者ルートの書込みで消えないことを確認。既存登録者のプロフィール編集/背景購入はpublicモードで未接続。実機・本番反映はまだ不可。

## 受信いいねの一覧優先（2026-12-05）
- ユーザー指示：自分にいいねを送ったオンラインプレイヤーを自分のREAR LINE一覧上部に優先表示。prototype/rear-line-qa HEAD ee3caacb1685f2953eb2e097e04efb7a8a37b8bb、Actions [{"id":47468071304,"status":"in_progress","conclusion":null}]。受信時に送信者別の時刻をサーバーで記録、閲覧者本人への受信に限りオンライン内で新しい順を優先、オフラインは従来どおり下部。名無しも有効な個別IDで対象。報酬上限後のいいねも対象、通知確認後も並び優先は維持。優先期間24時間・最大400件は試作判断（ユーザー未指定、調整可）。内部時刻は一覧レスポンスに含めない。単体/共有交流試験を追加。旧run 47467868629 [{"name":"gamer-reply-experiment","status":"completed","conclusion":"success","id":145509056343},{"name":"gamer-experiment","status":"completed","conclusion":"success","id":145509056611},{"name":"test","status":"in_progress","conclusion":null,"id":145509056710},{"name":"local-worker","status":"in_progress","conclusion":null,"id":145509056732}]。新run合否未確認、本番反映なし。HTTP/トップ常設認証連携など前項の未完了を継続。

## REAR LINE 共通HTTP接続（2026-12-05）
- ユーザー確認：いいね送信者の優先表示はオンライン内のみ。オフラインになれば通常のOFFLINE欄へ、従来の最終訪問順。追加回帰テストあり。前run 47468071304（優先表示）・47467868629（共通交流）・47467637757（スクロール）は全4ジョブ成功。
- prototype/rear-line-qa HEAD c073a6221e5eba747c958a3001c15b2b578b6a4a、Actions [{"id":47468437634,"status":"in_progress","conclusion":null}]。REAR_SOCIAL_ENABLED='1' の明示設定時のみ、Worker /rear-line と /rear-presence, /rear-likes, /rear-chat, /rear-qa, /rear-background を共通サービスへ転送。DO側も同じ設定を必須とし、内部/rear-socialの直接外部アクセスなし。ゲスト専用HttpOnly/Secure/SameSite=Strict cookie、登録Cookie優先、無効登録Cookieを勝手に名無し化しない。登録者はQA/背景編集可、ゲストは不可。既定wrangler.jsoncは未変更＝本番は従来の所有者限定。別ポート8792・別SQLiteのローカルWorkerで設定を有効化するHTTP＋スマホUI試験を追加、実データを使用しない。
- 未完了：新runの合否、トップ常設枠の実際の接続（GitHub Pages/Workerの別オリジン・Strict Cookie問題）、MISSION通知、実対人ルームと名無しのサーバー照合、公開時の通報/荒らし対策。現段階の名無しPvP状態はheartbeat自己申告のため公開準備未完。公開スイッチは入れない。main未変更、実機公開なし。オフラインに移った際はオンライン優先が外れるが、24h内再訪時の再優先は現在の試作実装ではあり得る（期間の最終確定は未実施）。

## いいね優先表示の確定仕様（2026-12-05）
- ユーザー確定：24h優先を廃止。一度OFFLINEになった送信者は通常順位に戻り、再ログインしても旧いいねでは再優先しない。新たないいねで再優先。連続オンライン中は時間で解除しない。既存の最終通信から5分のOFFLINE判定を使用。累計・報酬・通知保存に影響なし。
- prototype/rear-line-qa HEAD 850d3ca6234c62e49152f04c5908db9e3055283b、Actions [{"id":47468809731,"status":"queued","conclusion":null}]。登録者heartbeatにsince、ゲストにonlineSinceを記録。受信時刻が送信者の現在のオンライン期間内の場合だけ優先。閲覧者が離席中でも再接続した送信者の旧いいねは復活しない。登録/名無し両方の再入場・再送・無観測オフライン・24h以上連続オンラインを回帰検証。最新の合否は未確認。前run 47468437634（共通HTTP・実Workerローカル試験）は全4ジョブ合格。公開スイッチOFF、main変更なし。前記トップ/ミッション/名無し対人状態の連携は未完。

## REAR LINE お気に入り（2026-12-05）
- ユーザー承認：相手への通知なし、人数非公開、解除自由、オフラインでも保持。ONLINE順位は今のオンライン期間の受信いいね＞お気に入り＞通常。OFFLINE欄内はお気に入り優先。prototype/rear-line-qa HEAD a8028d9ad2f6b68f3cbb5d223d662849fcb2b105。登録者のお気に入りはアカウントに保持、ゲストのお気に入りは匿名セッションに保持。試作では対象は永続アカウントのみ（名無しをお気に入りにする機能は未採用、匿名セッションの期限があるため）。本人だけのレスポンスにfavorite/canFavorite、相手側には通知・変更なし。UIに☆/★ボタン、一覧の★マーク、解除。既存所有者限定HTTPおよび設定有効時の共通HTTPへ追加。
- 旧run 47468809731は3ジョブ成功、単体テスト1件失敗（再入場で時刻を進めた後、コメント削除試験が過去時刻に戻りゲスト認証403）。時刻を単調に進める修正を追加。お気に入りの単体・モバイル・公開モードのローカルWorker試験コード追加済み。最後に予定していた既定モード用テスト更新はツール側でブロックされ未実施。最新変更のCI合否未確認。公開スイッチOFF、main変更なし、トップ・MISSION連携等は未完。

## REAR LINE トップ常設の同一オリジン試作（2026-12-05）
- prototype/rear-line-qa HEAD 41f020ef730c39351dc4df573daa7bcde7d7b892、Actions [{"id":47469499115,"status":"in_progress","conclusion":null}]。既存index.htmlをWorkerのテキストモジュールとして同梱、rear-line-home.mjsでPLAYER欄直下の既存枠を可視化し、同じWorkerオリジンの/rear-line?embedded=1を埋め込む試作。/rear-homeはREAR_SOCIAL_ENABLED='1'かつREAR_HOME_PREVIEW='1'の場合のみ。静的画像/BGM等は既存Pagesへのbase URL、PLAYER/ONLINE/FRIEND/COMMUNITY/rankingの既存リンクのみ同一Worker起点へ。埋め込み側で簡易UIを使用。Cookieを緩和せず、登録者を誤って名無しにしないことを別ブラウザコンテキストで検証するローカル試験追加。既存Pages URL・canonical・localStorageのTRAINING/MISSION進行データは未変更。別オリジンの進行は引き継がれないため/rear-homeは試作のまま。公開URL移行はユーザー未承認、実施しない。
- お気に入りの前コミットはskip ciで未実行、今回のpushでまとめて検証。新runの合否未確認。既定の本番設定に公開フラグは追加していない。main未変更。次は試験合否、進行状況を失わず既存トップと認証をつなぐ設計、MISSION通知、匿名対人戦の状態照合、荒らし対策。前回ブロックされた既定モード用テストの追加は未実施。

## 対人戦中のいいね受信仕様変更（2026-12-05）
- ユーザーの新指示：対人戦中もいいね送信可。キラキラ・送信者名・報酬の通知は対戦終了後に表示する。旧「対人戦中への送信禁止」は撤回。累計とチップは受信時に加算し、既定週5/同一送信者週3、日本時間月曜0時リセット、ゲスト関与時0 CHIPは維持。通知受信箱は対人ルーム中readしない。UIのいいねボタンは対人戦中も利用可。prototype/rear-line-qa HEAD d6a6baa993167738d2129a40825278f9be085d87、Actions [{"id":47469870728,"status":"in_progress","conclusion":null}]。
- 対人状態の実ルーム照合：friend-match.mjsのキューとroom.rearActorIds、FRIEND create/joinのroom.rearActorIdsにサーバー解決済みのリアライン識別子を記録（公開モードのみ）。既存playerIds/戦績/チップ/対戦ルールは変更なし。actual roomのactivePvpIdsにrearActorIds追加。匿名の自己申告状態は暫定補助。ローカル試験にゲスト2名の実FRIEND部屋で受信を保留、退室後に通知を取得する回帰検証を追加。ONLINEのroom識別子も単体試験追加。新run未確認。
- 前回run 47469499115（お気に入り＋同一オリジンのトップ常設試作）は全4ジョブ成功。現行公式トップのURL/保存データを維持する本番統合、MISSION通知、初回直接対戦のゲスト識別子発行とゲームページ通知の接続は未完。公開スイッチOFF、main未変更。既存サイト・利用者に変更なし。

## いいね通知の最新5件集約（2026-12-05）
- ユーザー承認：連続/蓄積した通知はキラキラ演出1回、最新5件のいいねを新しい順に表示し、同じ送信者は×件数でまとめる。残りは「ほかN件のいいね」。累計・CHIP報酬・優先表示の判定は省略しない。
- prototype/rear-line-qa HEAD f7adb7fd614d271486d3a8660c66ded9dc56a7b0、Actions [{"id":47470128537,"status":"in_progress","conclusion":null}]。rear-line-likes.mjsで未通知キューを最新5個の個別いいね＋省略件数/省略CHIP合計に圧縮し、通知時に送信者別に集約する。通知の合計CHIPには省略分を含める。既存旧式の送信者別集約キューは個別時刻が無いので保存順を使用し、件数と報酬合計を維持する。既に取得したバッチIDとACKは従来どおり。受信側UIも最新5件・省略表示・全報酬を描画。30件/25件省略/5 CHIP、同一送信者集約、ACK後の新着、旧形式、スマホUIを試験追加。
- 前回対人中受信保留run 47469870728: [{"id":145515573233,"name":"gamer-experiment","status":"completed","conclusion":"success"},{"id":145515573450,"name":"test","status":"completed","conclusion":"success"},{"id":145515573482,"name":"gamer-reply-experiment","status":"completed","conclusion":"success"},{"id":145515573613,"name":"local-worker","status":"completed","conclusion":"success"}]。今回新run合否未確認。公開フラグOFF、main変更なし。既存公式トップへの認証・進行維持接続、MISSION通知等は未完。

## ゲーム・PLAYER・COMMUNITYからの直接参加連携（2026-12-05）
- prototype/rear-line-qa HEAD e7d9243cda0dfdef4456f2dba7be9fdb1b6162d4、Actions [{"id":47470272716,"status":"queued","conclusion":null}]。REAR_SOCIAL_ENABLED時のみ /test（FRIEND/ONLINE）・/practice・/player・/community のページ応答で未登録者用セッションをサーバー側で発行/継続。リアラインを先に開く必要なし。登録Cookieがある場合はゲストに変換しない。ゲスト処理失敗時もゲームを妨げない。ゲームページも公開モードの通知ポーリングを使用。ログイン成功イベントで状態を再確認。直接ゲームに入る場合のゲストCookieと継続のローカル試験追加。既存公式サイトURL・ゲームルール・保存データ変更なし。公開フラグOFF。
- 前回通知集約run 47470128537: [{"id":145516412857,"name":"test","status":"in_progress","conclusion":null},{"id":145516413107,"name":"gamer-reply-experiment","status":"completed","conclusion":"success"},{"id":145516413132,"name":"gamer-experiment","status":"completed","conclusion":"success"},{"id":145516413217,"name":"local-worker","status":"in_progress","conclusion":null}]。新run合否未確認。MISSION/LOCALの静的Pages側通知と進行維持を含む現行トップの統合、複数ページ間通知競合・通信量対策、公開前の実機確認は未完。main未変更。

## MISSIONとトップ内TRAININGの通知接続試作（2026-12-05）
- prototype/rear-line-qa HEAD 7c5f3b6666c70055ac40cd6281bebc8a41d0c26e、Actions [{"id":47470562348,"status":"in_progress","conclusion":null}]。公開モード＋トップ試作フラグが有効な場合に限り、既存MISSION全9 HTMLをWorkerにテキスト同梱し/rear-mission/配下で表示。元のゲーム処理・アセット・進行条件は変更しない。トップ/次MISSIONへのナビだけ同一オリジン試作URLへ差替え、MISSIONをCPU状態として通知ポーリング。トップ内TRAININGレッスンもCPU、LOCAL等の他メニューは現状離席表示（別の状態ラベルは未確定）。トップ常設枠が見えているときはリアライン側だけポーリング、隠れたときは親ページの通知・状態通信を使用。外部アセットbaseがあってもAPIはlocation.originを明示。ブラウザ試験でMISSIONの実heartbeat、TRAINING保存キーの試作内維持、戻り先を確認する。旧公式Pagesの進行データは一切変更なし、別オリジンへの自動引継ぎも未実装。既存公開URL移行は未承認・未実施。
- 前回通知集約run 47470128537全4ジョブ成功。直接ゲーム入口run 47470272716: [{"id":145516893463,"name":"gamer-experiment","status":"completed","conclusion":"success","failed":[]},{"id":145516893704,"name":"local-worker","status":"completed","conclusion":"success","failed":[]},{"id":145516893716,"name":"gamer-reply-experiment","status":"completed","conclusion":"success","failed":[]},{"id":145516893725,"name":"test","status":"completed","conclusion":"success","failed":[]}]。今回の合否未確認。main未変更、公開スイッチOFF。今後は現行トップの認証/進行維持の本番統合方針、MISSION通知演出の実ブラウザ検証、通信量/複数タブ/荒らし対策、オーナー実機確認。

## リアライン通信軽量化（2026-12-05）
- prototype/rear-line-qa HEAD c801c8115e1674e5a419de9a000a412bded41d94。サーバーで閲覧者ごとの一覧・コメントの内容タグを算出し、前回と同一なら本文を省略。変更時は全内容返却、通知/報酬・認証・優先表示の仕様と更新周期は維持。クライアントは公開モードのみタグを送信。単体試験に同一時の省略・コメント変更時の再送・不正タグ拒否を追加。ローカルHTTP追加試験の更新はツールでブロックされたため未実施。途中コミットはskip ciで新規試験は未実行。サーバー呼出回数/DB読取回数そのものの削減は未実施。
- 前回MISSION試験run 47470562348: [{"name":"gamer-reply-experiment","id":145517865959,"status":"completed","conclusion":"success","failed":[]},{"name":"gamer-experiment","id":145517866090,"status":"completed","conclusion":"success","failed":[]},{"name":"local-worker","id":145517866117,"status":"completed","conclusion":"success","failed":[]},{"name":"test","id":145517866128,"status":"completed","conclusion":"success","failed":[]}]。main未変更・公開フラグOFF。次は既存試験結果の確認と未検証事項、現行トップの統合・実機確認。

## リアライン問い合わせ頻度調整（2026-12-05）
- prototype/rear-line-qa HEAD 4839a2bab795248854d35648eac59011d9d21bd4、Actions [{"id":47471016471,"status":"queued","conclusion":null}]。公開モードで活動中の待機画面は20秒、2分以上操作なしの待機・CPU・離席は60秒、対人戦中120秒。タブ非表示中は既存どおり停止し、再表示/状態変更時は短い間隔制限内で速やかに更新。従来のOFFLINE判定5分、優先表示、CHIP、対人中通知保留は維持。待機時20秒→60秒の定常ポーリング回数は180→60回/時（70%弱減、通信費の実測値ではない）。旧モードの120秒間隔は維持。前回の同一内容送信省略を含め単体試験追加、今回CI未確認。実際のCloudflare無料枠内に収まるかは利用者数・他のAPI呼び出し・DB・対戦通信を含め検証が必要。main未変更・公開フラグOFF。現在の公式トップと進行データを維持する本番統合、実機テスト、負荷試験は残る。

## リアライン無料枠保護（2026-12-05）
- ユーザー承認：無料枠超過の予防。prototype/rear-line-qa HEAD 0fbb007c8d0544c80f05cee7e34214b4d1686de9、Actions [{"id":47471411561,"status":"in_progress","conclusion":null}]。rear-line-budget.mjsでリアライン共通サービスの処理受付をSQLiteトランザクションで日次カウント。暫定値3,000回でポーリング120秒へ減速、6,000回で新規処理停止（429・Retry-After・resetAt）、UTC 0時/日本9時に日次更新。ゲスト発行・閲覧・通知・装飾等の共通ルート対象。停止判明後はDOインスタンスとWorker isolate内にも期限を保持し、余分なDBアクセスとDO転送を抑制。リクエスト拒否もCloudflare側で数えられ得る。開いている画面の定期通信は停止時刻まで休止、上限到達時の新規リアライン枠は休止案内。再訪問で復帰、開いている通常のリアラインは次回ポーリングで復帰。ゲーム本体の既存日次予算/ルール/報酬は変更なし。既存対戦予算による新規受付制限も維持。上限値は全利用状況の実測ではなく保守的な試作値。Cloudflare公式 Workers Free/DO Free 各100,000 requests/day・UTC日次リセット、DO SQLite行書込100,000/day。Cloudflareアカウント全体の計測・他サービス通信・CPU/ストレージ・攻撃による上限超過は保証対象外。無料プランの変更なし。試験は境界/翌日リセットの単体試験を追加、最新CIは未確認。前回run 47471016471全4ジョブ成功。main未変更、公開フラグOFF。

## 休止表示・復帰のクライアント処理（2026-12-05）
- prototype/rear-line-qa HEAD a8295cd08df4d6a04ed912856856bc7080b002b0、Actions [{"id":47471902524,"status":"in_progress","conclusion":null}]。rear-line-pause.mjsを追加、リアライン操作と滞在/通知専用の共通リクエスト処理で日次上限429を受けたら同じ画面からの無駄な通信を期限まで遮断。通常対戦通信は変更なし。各操作のエラー文を休止理由に統一。新規アクセス時の休止枠をサイトに合わせたHTML表示にして朝9時以降に再読込、非表示時は復帰時に再開。開いている通常画面の滞在更新も既存期限処理で復帰。ブラウザ試験で429後の再操作時の通信抑制を追加。新CIの合否未確認。前回無料枠保護 run 47471411561 全4ジョブ成功。アカウント全体の使用量実測や利用停止回避を保証するものではない。既存サイトへの統合・進行維持・負荷/実機確認は残る。main未変更、一般公開OFF。

## 既存クリア情報の引継ぎ試作（2026-12-05）
- prototype/rear-line-qa HEAD 1938437f2a01aa4728affd834629b8ab0afa725d、Actions [{"id":47472121051,"status":"in_progress","conclusion":null}]。rear-line-progress.mjsを追加し、TRAINING・MISSIONの既存12個のローカル進行キーだけを固定リストで転送・加算保存する。URLフラグメント（サーバーへ送信しない）で試作トップへ渡し、保存成功後に通常のURL/#trainingへ戻す。既存の進行を消さず、移行先のクリア情報も上書き消去しない。アカウント・ログイン・CHIP・任意のストレージ項目は対象外。旧サイトを模した別オリジンからブラウザで渡し、両方の進行と登録者セッション維持を試験に追加。旧公式index.htmlには入口・リダイレクト未追加。公開URL移行は未承認、実施していない。現在は一方向の引継ぎ試作で、旧サイトへの戻り・進行同期・静的サイトのフォールバック・オーナー実機確認は残る。
- 前回休止UI run 47471902524: [{"name":"local-worker","id":145522207447,"status":"in_progress","conclusion":null,"failed":[]},{"name":"gamer-reply-experiment","id":145522207534,"status":"completed","conclusion":"success","failed":[]},{"name":"test","id":145522207613,"status":"completed","conclusion":"success","failed":[]},{"name":"gamer-experiment","id":145522207657,"status":"completed","conclusion":"success","failed":[]}]。新CI未確認。main未変更、公開フラグOFF。次はCI合否確認、戻り導線と既存URLの運用方針、実機確認。勝手な一般公開・有料プラン移行はしない。

## 検証トップへの戻り導線（2026-12-05）
- prototype/rear-line-qa HEAD 881e38e161572ba9325613148b861333a0d385ef、Actions [{"id":47472385423,"status":"queued","conclusion":null}]。検証トップのPLAYER・FRIEND・ONLINE・COMMUNITYリンクにrear=1を付加（online=1など元の条件維持）。公開モード/トップ試作フラグが両方ONの場合だけ、対象ページの公式トップ戻りリンクを同一オリジンの検証トップに変更。通常アクセスでは既存公式トップを維持。画像・BGMのURLは変更しない。戻り時のログイン・MISSION進行・常設リアラインの維持を実ブラウザ試験へ追加。新CIは未確認。前回引継ぎrun 47472121051: [{"name":"gamer-experiment","id":145522930679,"status":"completed","conclusion":"success","failed":[]},{"name":"local-worker","id":145522930945,"status":"completed","conclusion":"failure","failed":[{"name":"Test actual local Worker and SQLite Durable Objects (no deployment)","status":"completed","conclusion":"failure","number":5}]},{"name":"gamer-reply-experiment","id":145522931023,"status":"completed","conclusion":"success","failed":[]},{"name":"test","id":145522931078,"status":"completed","conclusion":"success","failed":[]}]。休止UI run 47471902524全4ジョブ成功。main未変更、一般公開OFF。既存静的トップとWorker側の統合方針、NEWS/SOUND等の静的ページからの復帰、逆方向進行引継ぎ・実機・負荷確認は残る。

- 追加修正: 前回run 47472121051 はlocal-workerで引継ぎ後の /rear-home#training 到達待ちがタイムアウト。他3ジョブ合格。外部アセット用base要素により相対history.replaceStateが別オリジン解決される可能性を修正し、進行引継ぎ時とTRAINING終了時のhistory URLを現在のoriginから組立てる。最新HEAD 3cfad3a21385ad1b12aad3f6daf2f267d24dbbea、Actions [{"id":47472443053,"status":"in_progress","conclusion":null}]。再試験結果は未確認。本番変更なし。

## NEWS・SOUND戻り導線統合（2026-12-05）
- prototype/rear-line-qa HEAD e79f6be5e69d39c07ffbecbf6feb6d88c5449402、Actions [{"id":47472615059,"status":"in_progress","conclusion":null}]。トップのNEWS/SOUND/最新ニュースを同一オリジンの検証ページへ接続し、戻る・記事アンカー・TRAINING/ONLINEへの遷移を検証トップ系に揃えた。元HTMLと音源はそのまま利用し、音源配信は既存静的ホストのまま。検証ページはnoindex、公開モードと試作フラグ両方ON時のみ有効。通常の公式Pagesサイト、NEWS、SOUNDに変更なし。追加のHTML遷移テストを作成、CI未確認。前回引継ぎ修正run 47472443053: [{"name":"local-worker","id":145523981891,"status":"in_progress","conclusion":null,"failed":[]},{"name":"gamer-experiment","id":145523982192,"status":"completed","conclusion":"success","failed":[]},{"name":"gamer-reply-experiment","id":145523982203,"status":"completed","conclusion":"success","failed":[]},{"name":"test","id":145523982272,"status":"in_progress","conclusion":null,"failed":[]}]。本番main未変更。公開URLの方針、旧サイトへの戻りと進行データの逆引継ぎ、実機確認と通信保護の総合確認は残る。

## REAR LINE初回ガイド（2026-12-05）
- ユーザー要望：初回だけリアラインの機能をガイド。prototype/rear-line-qa HEAD 3b4fc4c584f83ef3e61bed86fc15715cb95b75c2、Actions [{"id":47472948286,"status":"in_progress","conclusion":null}]。rear-line-guide.mjsを追加、初回表示時に端末のlocalStorage（不可ならsessionStorage）へ既読フラグを保存。公開モードの通常/埋込リアラインのみ自動表示、旧オーナー専用画面は従来のまま。ガイドはインラインで対象欄を金色で強調し、次へ・戻る・閉じる・完了、？ガイドで任意再表示。ゲスト5段階（ONLINE/OFFLINEと状態色、プロフィール、お気に入り、いいね、交流コメント）、登録者6段階（背景/遊びプロフィール追加）。ゲストのCHIP対象外、登録者間報酬上限・対人戦終了後通知、登録者限定お気に入りを説明。ガイド用API・サーバー保存なし。同一ブラウザ保存が有効な限り2回目以降は自動表示しない。別端末や保存削除時は再表示。モバイルブラウザ試験を追加、今回CI合否未確認。前回NEWS/SOUND run 47472615059全4ジョブ成功。main未変更、一般公開OFF。

## 全メニュー初回ガイド・COMMUNITY投稿アイコン（2026-12-05）
- ユーザー要望：全項目を開いたときに初回ナビ、COMMUNITY書き込みアイコン反映。prototype/rear-line-qa HEAD ca59c2d6f38e2487f4ccec747014fcb6afeeba28、Actions [{"id":47473503220,"status":"in_progress","conclusion":null}]。menu-guide.mjsでTRAINING/LOCAL/DATABASE/RULE/MOVIE/PLAYER/FRIEND/ONLINE/CPU戦/COMMUNITY/NEWS/SOUND/MISSION各入口に初回だけインライン案内。各メニュー独立の端末保存、閉じる・？ガイド再表示、通信なし。試作トップ・公開モードの両フラグON時のみ。MISSIONは共通初回ガイド、埋込CPUには重複表示しない。REAR LINE既存6/5段階ガイドは維持。ブラウザ試験を追加。
- COMMUNITY: friend-worker.jsが認証済みprofileのiconを既存サービスbindingの追加引数で渡し、community-worker.jsは入力からの偽装値を上書き、community-store.mjsは固定のアイコンIDを登録投稿時点のスナップショットとして保存。非登録/旧投稿にアイコン情報なしの場合はguest.webp、削除済み投稿にはアイコンを出さない。現行・旧掲示板両方の表示とCSPの画像許可を追加。名前一致だけで既存投稿へアイコンを割当てない。画像は従来の静的ホスト・lazy loading。アカウント名・戦績・チップ等は変更しない。公開反映時はcommunity Workerとfriend Workerの両方を整合させる必要あり（互換性のためCommunity側を先行推奨）。単体/ブラウザテスト追加、今回CI未確認。前回REAR LINE初回ガイド run 47472948286全4ジョブ合格。main未変更、一般公開OFF。既存トップへの最終統合・逆方向進行引継ぎ・実機と総合負荷確認は残る。

- 試験結果確定：run 47473503220 の local-worker / test / gamer-experiment / gamer-reply-experiment 全4ジョブ成功。メニュー別初回表示と再表示、COMMUNITY投稿アイコン保存・描画・旧投稿/ゲスト/削除済み表示の試験を通過。検証ブランチ ca59c2d6f38e2487f4ccec747014fcb6afeeba28。本番未反映。次工程は最終統合・逆引継ぎと実機確認。

## 旧サイトへのクリア情報の逆引継ぎ（2026-12-05）
- prototype/rear-line-qa HEAD e2775a008a13c202c29a6e19f472661825870e13、Actions [{"id":47474022225,"status":"in_progress","conclusion":null}]。検証トップにのみ「従来のサイトへ戻る（クリア情報を引き継ぐ）」を追加。既存公式URLは変更せず、固定12キーのクリア情報だけをフラグメントで渡し、元のサイト・検証側の保存済みクリアを維持する。検証ブランチのindex.htmlに共通の進行取込スクリプトを埋込み、通常アクセス時は何もしない。共通生成スクリプトと静的埋込の一致、両オリジンでのクリア保持、無関係な項目保持、登録セッション維持のブラウザ試験を追加。自動リダイレクトや公開先変更なし。公開中のPagesにはまだ取込処理がないため、今は本番の旧サイトで逆引継ぎできる状態ではない。実際の往復はテスト中。一般公開前にスマホ確認、統合方式とリリース順序、総合負荷確認が必要。main未変更、公開フラグOFF。

## トップ全体へのいいね通知演出（2026-12-05）
- prototype/rear-line-qa HEAD 2942b7b851cefe684ce7fa11efc502bb5f3a19fc、Actions [{"id":47474198980,"status":"in_progress","conclusion":null}]。埋込REAR LINEの受信演出を同一オリジンの親トップへ渡し、金色の光24個と最新5件の通知・獲得CHIPをトップ画面全体に表示。実際のrearLineHomeFrameと/rear-home、親の可視状態・通知準備を確認できる時のみ渡し、その他は従来の表示。ACKは親の既存処理で1回、追加の通知取得APIはなし。通知・CHIP仕様変更なし。埋込表示とACK回数のブラウザ試験を追加。前回双方向進行引継ぎrun 47474022225: [{"name":"test","id":145529091339,"status":"completed","conclusion":"success","failed":[]},{"name":"local-worker","id":145529091535,"status":"in_progress","conclusion":null,"failed":[]},{"name":"gamer-reply-experiment","id":145529091603,"status":"completed","conclusion":"success","failed":[]},{"name":"gamer-experiment","id":145529091644,"status":"completed","conclusion":"success","failed":[]}]。今回CI未確認。main未変更、公開フラグOFF。既存公式URLからの本番移行方式は未承認のため変更せず。公開前の実機確認と総合負荷確認は残る。

## 公式入口の切替準備・旧サイト維持（2026-12-05）
- prototype/rear-line-qa HEAD f235d07d6057d72fac111adfeb8c9ae6da3972b4、Actions [{"id":47474460060,"status":"in_progress","conclusion":null}]。既存の公式URLを維持しつつ、公開承認後に新トップへ遷移させる案を試作。静的indexの切替スクリプトはenabled=false、Workerの/rear-home-readyもREAR_SOCIAL_ENABLED・REAR_HOME_PREVIEW・REAR_HOME_LAUNCH全て1の場合だけready=true。通常時・未承認時は自動遷移なし、確認通信もなし。将来ON時でも2.5秒以内に応答しない・準備未完了・先に操作開始・非表示なら従来サイトに残る。固定12キーのクリア情報を持ち越す。旧トップへ戻るリンクは?classic=1で再切替を防止。余分な閉じscript文字列も除去。静的埋込一致・未公開ゲート・旧サイト復帰のテスト追加。ON時の遷移/不応答のブラウザ総合試験は次工程。サーバーが準備確認直後に停止した場合等は完全には防げない。前回双方向引継ぎ run 47474022225 全4ジョブ成功、いいね通知 run 47474198980: [{"name":"gamer-experiment","id":145529660350,"status":"completed","conclusion":"success","failed":[]},{"name":"gamer-reply-experiment","id":145529660588,"status":"completed","conclusion":"success","failed":[]},{"name":"test","id":145529660686,"status":"completed","conclusion":"success","failed":[]},{"name":"local-worker","id":145529660747,"status":"completed","conclusion":"success","failed":[]}]。最新CI未確認。main未変更、公開フラグOFF、URL切替未承認。正式公開には所有者の確認・実機テスト・負荷確認・リリース順序の確定が必要。

## 次担当への引継ぎ時点（2026-12-05）
- 最新検証HEAD f235d07d6057d72fac111adfeb8c9ae6da3972b4、run 47474460060 全4ジョブ成功（test / local-worker / gamer-experiment / gamer-reply-experiment）。一般公開・公式URL自動切替は未実施。次担当は先に静的入口ON時の正常遷移、準備未完了、タイムアウト、操作開始時の中止、classic=1の戻りループ防止をブラウザで試験すること。その後通信負荷・実機確認用のオーナー限定公開方法を検討する。ユーザー承認前に本番公開フラグをONにしない。既存のmain、対戦ルール、アカウント・戦績・CHIP、既存のクリア情報を保護する。CommunityとFriend Worker双方のデプロイ順序も確認。無料枠監視は既存の毎時タスクを維持、有料化はユーザーの判断のみ。作業工程ごとにdocs/handoverのHANDOVER.mdを更新する。Zaamd2・Fumblezは対象外。

## 公式入口のブラウザ総合試験追加（2026-12-05 / 次担当）
- 引継ぎ確認: prototype/rear-line-qa の開始HEAD f235d07d6057d72fac111adfeb8c9ae6da3972b4 と指定HEADが完全一致。run 47474460060 は全4ジョブ成功（任意CPU比較実験はskip、既存ルール・モバイル・実ローカルWorker成功）。main HEAD e7b7bad92828b6cd7af27dfdfd6ffa1fdf68ae1e を確認。
- 最新検証HEAD 9f67fa3fbed6f9ea1fff15d3dfad114c39dd9392。rear-line-worker-local.test.mjs に実際の staticLaunchScript を使った384pxモバイルChromium試験を追加。ready=trueで遷移・固定クリアフラグ引継ぎ、503/ready=false/不正JSON/2.5秒超過で旧サイト維持、pointerdown/keydown/hashchangeによる遷移中止、classic=1と切替OFFで確認通信0を検証する。2オリジンともブラウザでモックし本番通信なし。既存ローカルWorkerの未公開ゲート503試験も維持。変更はテストのみ。run 47475004041 は確認時 in_progress、合否未確定。次にこのrunの合否・失敗箇所を確認し、必要なら修正。実WorkerのON条件・本番負荷・実機は別途検証する。
- main、公開スイッチ、Worker、本番データ、対戦ルール、Zaamd2、Fumblezは今回変更なし。一般公開はユーザー承認後のみ。有料化禁止。次工程は総合試験の結果確認、通信負荷・無料枠保護、所有者限定実機環境（一般公開フラグをONにしない安全な方式）。

- 並行のコード確認: mainのwrangler.jsoncには公開3フラグの指定なし。検証コードの readiness は3フラグ全てONが必要だが、/rear-home と新リアラインのAPIはREAR_SOCIAL_ENABLED等で一般利用可能になるため、LAUNCHだけOFFにしてもオーナー限定にはならない。オーナー専用環境にはサーバー認証・固定内部ID照合を全プレビュー経路に適用する別の設計が必要（未実装）。通信保護は新リアライン処理の日次3,000件で低速化（120秒）、6,000件で拒否、UTC日次リセット（JST9時）。通常対戦等を含むCloudflareアカウント全体の使用量上限ではない。実負荷は未測定。本番の環境変数の実値は未確認、今回は変更していない。run 47475004041 は再確認時CPU比較2ジョブ成功、test/local-worker実行中。

## 切替試験合格・通信保護追加修正（2026-12-05）
- 9f67fa3fbed6f9ea1fff15d3dfad114c39dd9392 のrun 47475004041 全4ジョブ成功を確認（test/local-worker実試験、任意CPU実験2ジョブはskip）。静的入口の正常遷移、失敗時フォールバック、操作中止、OFF時通信なし、クリア移行の追加試験を通過。
- 最新検証HEAD bc357f82b16a8f4ad84bc0b6b8a8557faecd45d1。rear-line-presence.mjs の自動pulseでサーバーからpollMs=120000を受信後、状態変更やforce（認証・画面復帰）でも120秒の下限を維持する。通常時の間隔・対戦通信は変更なし。リアライン表示の状態変化は低速化中に遅れる。端末内/ページ単位の制御であり、多タブやページ再読込で全アカウントの通信を完全に抑制する保証ではない。サーバー側の日次上限は維持。384pxブラウザ試験で模擬時刻を使い、30秒の操作・認証・復帰で通信が増えず、120秒経過後にpvp状態のpulseが出ることを検証する。run 47475302935 は確認時 queued、合否未確定。
- オーナー限定環境は未構築。既存の固定内部ID照合は旧リアラインに限定され、新トップの全経路には適用されない。実機用には所有者認証とテストデータの隔離（既存他者CHIPや投稿・戦績に影響しない方式）を優先検討し、一般公開・自動切替OFFを維持。main、Workerデプロイ、Cloudflareプラン、Zaamd2、Fumblez未変更。次は新CI結果確認と通信負荷試験の残り、オーナー限定環境の設計・検証。

## 所有者専用の分離検証環境・初期実装（2026-12-05）
- 通信保護修正HEAD bc357f82b16a8f4ad84bc0b6b8a8557faecd45d1 の run 47475302935 全4ジョブ成功確認（任意CPU比較はskip）。
- 新検証HEAD 863ff3a19f30e606173d3e994f7cb9df43b9a768、run 47475554101 確認時queued。owner-preview-gate.mjs / owner-preview-worker.js / wrangler-owner-preview.jsonc / owner-preview-gate.test.mjs を追加。別Worker名 zaamd-owner-preview、独立したROOMS/CPU_VERIFY/BOARD（外部script_name、service bindingなし）、別rate-limit namespace。既存CommunityBridgeの共通処理をcommunityAccess関数に抽出し、分離環境のローカルBOARD/ROOMSを使用。本番側の呼出仕様は維持。検証側はREAR_SOCIAL_ENABLED=1、REAR_HOME_PREVIEW=1、REAR_HOME_LAUNCH=0固定、公開readyは常時503。PREVIEW_ONLYと32文字以上のランダムな秘密設定がなければ閉鎖。全HTTP経路の前段でBasic認証（秘密はGitHub/コード/引継ぎに記録禁止）、認証失敗ではDO処理なし、no-store/noindex。既存公式ホストは拒否。認証ヘッダは下流に渡さない。画面の旧公式ホームへのリンク等を検証内へ向け、終了リンクはテストクリア情報の逆転送を削除。試験用アカウントを新規登録し本番アカウント/パスワード/データをコピーしない。静的画像と音源は従来の公開資産を共有。別WorkerでもCloudflareアカウント全体の無料枠は共有される。
- 現段階は分離構成とゲートの単体試験を実装したのみ。未デプロイ・秘密未設定・実機URL未提供。次はCI結果確認、実ローカルWorkerで認証拒否/成功、スマホブラウザの認証保持、登録/ログイン、リアライン、COMMUNITY、各遷移/対戦、検証データの逆転送禁止・本番リンク/通信漏れなしを追加検証する。実負荷の確認、Cloudflare権限と秘密の安全な設定方法も未確認。新Workerのデプロイは本番を変えないことを確認してから。main、既存Worker、公開スイッチ、既存データ、有料プラン、Zaamd2、Fumblez未変更。

## 所有者検証環境の初期CI結果（2026-12-05）
- HEAD 863ff3a19f30e606173d3e994f7cb9df43b9a768 のrun 47475554101 全4ジョブ成功（任意CPU比較2ジョブはskip）。所有者ゲート/分離設定の単体試験、既存ルール・モバイル・既存ローカルWorker試験合格。所有者専用Worker自体の実ローカル統合試験は未実施。
- 新しい統合試験の登録はツール側の安全性チェックにより拒否され、検証コードの追加・コミット・デプロイは確認できていない。既存CIの合格と実機環境の完成を混同しない。次は実際の専用Worker統合試験を安全な利用可能な経路で実施し、認証・分離・初回ガイド再表示・本番通信漏れなしを確認。ユーザーはページごとのガイド再表示を希望（既存仕様のまま）。一般公開OFF、本番・プラン変更なし。

## 匿名滞在情報の重複書込削減（2026-12-05）
- 開始HEAD 863ff3a19f30e606173d3e994f7cb9df43b9a768 を照合一致。最新検証HEAD 814cfafb4670135d7475f1c96f8df1c1ab7a68c2。rear-line-guests.mjs の既存ゲスト再joinは直近90秒以内ならトークンをそのまま返し、滞在情報の重複書込を省略。実際の状態変更のtouch、90秒以上経過時の更新、5分以上の再訪・TTLは維持。MIN_VISIT_MS共通定数を使用。HTTP/DOリクエスト総数の削減ではなく、ストレージ書込の削減。ゲスト20回連続再joinで書込増加なし、状態変更、90秒境界、再訪時onlineSinceを単体試験に追加。run 47475986721 は確認時queued、合否未確定。
- 所有者専用Workerの統合試験は前回のツール制限により未完了のまま。今回の変更は独立した通信負荷改善であり、所有者環境のデプロイは未実施。main・本番Worker・公開フラグ・プレイヤーデータ・ゲームルール・Cloudflareプラン・Zaamd2・Fumblez未変更。次は新CIの確認、所有者環境の安全な統合確認。

## MISSION検証環境内の画面遷移修正（2026-12-05）
- 前回HEAD 814cfafb4670135d7475f1c96f8df1c1ab7a68c2 のrun 47475986721 全4ジョブ成功（任意CPU比較2ジョブはskip）。匿名滞在情報の重複書込削減試験合格。
- 最新検証HEAD 666b10f4f259b4705a70e6bbae170bf85da03f6b。rear-line-home.mjs の検証用ナビ変換がlocation.replaceによる未解禁時のTRAINING復帰、およびMISSION07の勝敗別routeUrlを変換していなかったため修正。全9種類のMISSIONテンプレートに対し未解禁時の戻り先・メニューリンク・残存相対ナビ・最終話2分岐の変換を単体試験に追加。実ゲームのルール・クリア条件・素材・本番HTMLは変更なし。run 47476161504 は確認時queued、合否未確定。
- 専用Workerの実ローカル統合試験は引き続き未実施（以前の登録操作はツールの安全性制限で拒否）。制限を迂回せず、今回の作業は独立した画面遷移の不具合修正。実機環境は未デプロイ。次は新CI合否確認と、許可された環境での専用Worker統合確認。main・本番Worker・公開フラグ・料金プラン・既存データ・Zaamd2・Fumblez変更なし。

## ナビ再表示・対戦レイアウト保護（2026-12-05）
- 最新検証HEAD 2a6ebe681ef30ff360f65866d35524c84116903b。menu-guide.mjs の「？ ガイド」はページごとに表示・非表示トグル化、aria-expanded/aria-controls付与。トップ内メニュー退出でパネルを閉じ、再訪時は自動で開かずボタンから再表示可能。LOCAL配置/対戦中(body.lc-match)とTRAINING実技中(#trLesson可視)はガイド自体をCSSで非表示、終了後メニューで利用可能。端末保存・通信なし、ゲームルール変更なし。rear-line-profile-ui.test.mjs にトグル・退出/再入場・対戦中非表示を追加。
- MISSION修正run 47476161504 は確認時2ジョブ成功/2実行中。新run 47476315205 は実行中。両方の最終合否は未確定。専用Worker統合試験のツール制限は未解決、未デプロイ。main、本番、公開フラグ、既存データ、料金プラン、Zaamd2、Fumblezは変更なし。

## MISSION・ナビ修正のCI合格確認（2026-12-05）
- MISSION遷移修正 666b10f4f259b4705a70e6bbae170bf85da03f6b / run 47476161504、およびナビ改善 2a6ebe681ef30ff360f65866d35524c84116903b / run 47476315205、両方とも全4ジョブ成功（test/local-worker実試験、任意CPU比較2ジョブはskip）。最新確認済み検証HEAD 2a6ebe681ef30ff360f65866d35524c84116903b。
- 所有者専用Workerの実統合試験は過去のツール安全性制限により未実施。迂回せず、実機確認前に解決が必要。未デプロイ。既存本番・公開フラグ・プレイヤーデータ・料金プランは変更なし。小規模改善を無限に続けず、次は専用環境の統合確認を最優先とする。

## 本番への誤デプロイ防止・依存関係確認（2026-12-05）
- 最新検証HEAD 219caa04077d3e6f619743aa831cf8b53c6ff3b5。deploy-friend.yml、deploy-community.yml、pages.ymlのdeployジョブにmain限定のifを追加。Pagesのconcurrencyをrefごとに分け、検証ブランチの手動実行によるmain実行キャンセルを防ぐ。Friendのpush対象とPagesの依存待ちにmenu-guide.mjs、index/news/sound/mission*.htmlを追加。これらはWorker内に取り込まれるテンプレート。設定の読戻しで3ジョブの条件を確認。実デプロイによる試験は行っていない。run 47476846944 実行中、合否未確定。
- 上記はprototype/rear-line-qaに限った変更で、mainや旧コミットにある既存workflowには未適用。既存デプロイワークフローを手動実行しないこと。専用Worker統合試験の登録が拒否された制約は引き続き未解決。利用可能なGitHub連携にworkflow dispatchやCloudflareの直接操作がないことを確認。実機環境は未デプロイ。統合試験を許可された実行環境で実施・結果確認するまで専用サイトの公開は保留。既存本番、プレイヤーデータ、ゲームルール、料金プラン、Zaamd2、Fumblezは変更なし。

## 本番実装への方針変更・停止状態での段階反映（2026-12-05）
- ユーザーより「実機専用確認がそんなに難しいなら 本サイトに実装してもいいよ」と本番実装の許可。一般公開の明示承認とは分け、初段はリアライン公開・新トップ・自動切替すべてOFFのまま。専用Workerの統合試験は未完了で、その制限を迂回して実行したものではない。専用Workerはデプロイしていない。
- 検証HEAD 219caa04077d3e6f619743aa831cf8b53c6ff3b5 のrun 47476846944全4ジョブ成功（任意CPU実験2ジョブskip）確認。main比較は158コミットahead/0 behind、既存本番HEAD e7b7bad92828b6cd7af27dfdfd6ffa1fdf68ae1e、実行中main workflowなし、静的自動切替false、wrangler本番設定に公開有効化フラグなしを確認。非forceでmainを219caa04077d3e6f619743aa831cf8b53c6ff3b5へfast-forwardし読戻し一致。GitHubへの反映済み、実デプロイ未確認（直後のrun一覧は空）。次はmainのCOMMUNITY/FRIEND/Pagesの実行状況と公開側正常性を確認。無条件の本番フラグONは禁止、一般公開と既存データ保護を確認して進む。料金プラン・Zaamd2・Fumblezは変更なし。

## 本番段階反映・バックエンド成功確認（2026-12-05）
- main 219caa04077d3e6f619743aa831cf8b53c6ff3b5 のCOMMUNITY run 47477229766 deploy成功。FRIEND run 47477229817 deploy・account-smokeとも成功（本番基本アカウント動作確認）。Pages run 47477229798 は最終artifact待ち工程実行中、公開完了未確認。新リアライン公開スイッチは設定上OFF。既存プレイヤー全員のデータの個別照合は未実施。ユーザーによる実機確認はまだ不要。次はPages成功と公開側確認後、一般公開の承認・段階切替を検討。無料プラン維持。

## 本番REAR LINE直接アクセスの有効化（2026-12-05）
- 前段main 219caa04077d3e6f619743aa831cf8b53c6ff3b5 のPages run 47477229798 も成功。COMMUNITY/FRIEND/Pagesの停止状態での反映は全成功。ユーザーの本番実装許可と実機確認希望を踏まえ、mainのwrangler.jsoncのみ更新（commit c25dab47ca0ae1e6df4e403cefa2f98d53cfea52）。REAR_SOCIAL_ENABLED=1、REAR_HOME_PREVIEW=1、REAR_HOME_LAUNCH=0。公開Worker上で新リアラインと新トップの直接アクセスを有効化する設定。専用認証環境ではないためデプロイ後はURLを知る人もアクセス可能。旧トップからの自動切替はOFF維持。デプロイ成功・実URLの動作は未確認、まだユーザーへ実機確認開始を案内しない。直接URLでは旧Pagesの端末ローカルクリア情報が自動引継ぎされない（旧データは消さない）。アカウントは既存Worker同一origin。ゲームルール、DBバインディング、プラン変更なし。次は本番CI完了確認後、必要ならクリア情報の移行導線を確認して実機案内。一般トップ自動切替は承認後。

## 公式URLからの新トップ移行準備（2026-12-05）
- ユーザーは普段の公式URLをChromeから開き、ナビも表示する形を明示希望。一般トップ自動切替の実装を許可。main c25dab47ca0ae1e6df4e403cefa2f98d53cfea52（直接アクセスON、自動切替OFF）を親にQA 1008a795a87966204e39e16a4f02e82ff7358377 を作成、index.html のstaticLaunchScript true、wrangler REAR_HOME_LAUNCH=1、対応単体試験を更新。続くQA c2da4cac4790064a04fdf3cf315d4ea7b87a4d01 でローカルWorkerのOFF試験設定を明示（本番設定から独立）。現時点では自動切替はmain未反映。最新QAのCI成功と先行mainデプロイ成功確認後にmainへ非force反映、公開成功・公式URL経由動作を確認してユーザーに実機チェック開始を案内する。既存クリア引継ぎ・失敗時旧サイト維持・各初回ガイドを利用。無料プラン変更なし。

## 本番直接アクセス反映完了・公式URL自動移行試験の保留（2026-12-05）
- main c25dab47ca0ae1e6df4e403cefa2f98d53cfea52 のFRIEND run 47477628603 deploy/account-smoke成功、Pages run 47477628552 deploy成功。REAR_SOCIAL_ENABLED=1、REAR_HOME_PREVIEW=1、REAR_HOME_LAUNCH=0 の反映成功。新トップ直接URL https://zaamd-friend.zaamd-support.workers.dev/rear-home は実際のスマホ表示未確認。Web取得では旧トップも新トップも取得できず、ライブHTMLの独立照合は未完了。
- QA c2da4cac4790064a04fdf3cf315d4ea7b87a4d01 / run 47477814849 はtest成功、local-worker失敗。player-worker-local.test.mjs:38 の従来OFF前提403に対しON設定で200となった。試験設定修正の書込操作はツール安全性制限により拒否され、ブランチ未変更。制限を迂回せず自動切替のmain反映は保留。直接アクセスは既に許可された本番機能であり、暫定スマホ確認に利用できる。旧Pagesのローカルクリア情報は直接URLでは引継ぎされない旨を説明する。旧トップ自動切替OFF、プラン変更なし。

## 実機指摘：一言コメントを一覧に常時表示（2026-12-05）
- ユーザーの実機スクリーンショットで直接URLのREAR LINE、登録プロフィール・ナビ・オンライン一覧・交流コメントが表示されたことを確認。通常URLの自動移行はまだ未解決。
- ユーザー指示「オンライン一覧に表示されないと意味ない」「タップしなくてもコメントが出る」に対応。main c84f2e77f80ac396c3b24c928bd4cd06c5154113。rear-line-preview.mjs のONLINE/OFFLINEを3列アイコンから1列の横長リストへ変更。左アイコン、右に名前・状態・一言全文（折返し、空文字は省略）。初期HTMLと動的再描画両方に適用、HTMLエスケープ/textContent維持。詳細プロフィール・お気に入り・既存スクロール枠・通信/API・ゲームルール・データ変更なし。rear-line-profile-ui.test.mjs に一覧初期表示、長文、リアルタイム更新、HTML文字列の安全表示の試験追加。main反映済み、デプロイと実機表示未確認。QA c2da4cac4790064a04fdf3cf315d4ea7b87a4d01 はmainと分岐したためそのままmainへ反映しないこと。次はCI確認とユーザー実機再確認。自動切替試験の失敗・修正ツール制限は未解決、プラン変更なし。

## 公式URL切替最優先・本番設定とローカル設定の分離（2026-12-05）
- ユーザーより公式URLからの利用が最優先と再指示。前回のローカル試験ファイルへの修正はツール制限で拒否されたまま、同じ操作は繰り返さず、本番デプロイ設定そのものを分離する設計を採用。main c84f2e77f80ac396c3b24c928bd4cd06c5154113 から新規 prototype/rear-line-launch を作成、HEAD 6c6923bc46cb6f4fcd0ff660cc673f69b0e194ff。wrangler.jsoncは従来のフラグ未設定ローカル用、wrangler-live.jsoncは本番のREAR_SOCIAL_ENABLED/REAR_HOME_PREVIEW/REAR_HOME_LAUNCHを1。Worker名、DO、migration、service、ratelimits等は同一。設定一致の新試験を追加、FRIENDデプロイはlive設定を使用し、/rear-home-ready成功を公開完了条件に追加。Pages依存パス・QA対象ブランチを更新。indexの自動移行true、対応単体試験更新。既存の試験ファイルのOFF前提・ON試験は維持。新ブランチのCI合格確認前にmainへ反映しない。旧QA c2da4caは使用しない。
- 一言一覧のmain c84f2e77 のFRIEND run 47478782183 deploy/account-smoke成功確認、Pages run 47478782126は実行中。自動切替は本番未反映、スマホ再確認はまだ不要。無料プラン、既存データ、ゲームルール変更なし。

## 公式URL切替のCI合格・本番反映／PLAYER背景導線追加（2026-12-05）
- prototype/rear-line-launch 6c6923bc46cb6f4fcd0ff660cc673f69b0e194ff のrun 47478965210 全4ジョブ成功（test/local-worker実試験、任意CPU比較2ジョブskip）。mainをc84f2e77f80ac396c3b24c928bd4cd06c5154113から6c6923bc46cb6f4fcd0ff660cc673f69b0e194ffへ非force反映成功。公式URL自動切替ONの公開処理開始。実デプロイ・通常URLからの実機移行は未確認。
- ユーザーよりPLAYERプロフィール画面から背景購入画面が消えたとの報告。player-page.mjsには入口がなく、rear-line-preview.mjsに既存購入・試着・装備画面が残っていた。QA 32c759c98bc572bfe6e3aed45f297c842ab42dab に、REAR有効時のログイン済PLAYER内『プロフィール背景の購入・変更』リンクと、/rear-line#background-shop で既存ショップを自動表示する処理を追加。新規の購入処理や価格・データ変更なし。自動表示は読み取りのみ、ゲストは開かない。UI試験追加、player-uiの本番readiness通信をモック化し試験の外部依存を防止。背景導線はQAのみでCI未確認、本番未反映。次は公式URLデプロイの成功確認、QA合格後背景導線のmain反映。料金変更なし。

## 公式URL自動切替の公開成功確認（2026-12-05）
- main 6c6923bc46cb6f4fcd0ff660cc673f69b0e194ff のFRIEND run 47479796102 deploy/account-smoke成功、Pages run 47479796055 deploy成功。readinessを含む公開工程成功。従来URLからの自動移行ONを公開済み。実機Chromeでの通常URLからの表示・進行引継ぎはユーザー確認を依頼する段階。PLAYER背景導線 QA 32c759c98bc572bfe6e3aed45f297c842ab42dab のrun 47479860747 は確認時test成功、local-worker実行中。背景導線のmain反映は未実施。
- 名無しの騎士もいいね送受信可能（ゲスト関与はCHIPなし）、ONLINE/FRIEND参加可能。リアライン一覧からの個別対戦申込は現状未実装。ユーザーが関心を示したので、仕様確認を経て今後検討。既存機能と混同しない。無料プラン変更なし。

## PLAYER背景導線のCI合格・main反映（2026-12-05）
- QA 32c759c98bc572bfe6e3aed45f297c842ab42dab / run 47479860747 全4ジョブ成功（任意CPU実験2ジョブskip）。mainを6c6923bc46cb6f4fcd0ff660cc673f69b0e194ffから32c759c98bc572bfe6e3aed45f297c842ab42dabへ非force更新成功。背景購入・変更の導線の本番デプロイは未確認。公式URL自動切替の前段デプロイは成功済みで、ユーザーは通常URLからリアラインと一言一覧を実機確認可能。背景導線は次回公開結果確認後に再確認。プラン変更なし。

## REAR LINE個別対戦申込の制作開始（2026-12-05）
- ユーザーがリアラインから直接対戦できるように希望。既存FRIENDルーム利用、登録/匿名いずれも待機中の相手へ申込、承諾後に部屋作成、拒否/取消、期限3分、送信間隔30秒、既存部屋容量/予算制限、当事者限定表示と個別入室を設計。初期案はFRIEND扱いでONLINE戦績/CHIPを付けない（ユーザーの最終仕様確認は未実施）。通知は既存presence応答に相乗り予定。CPU/対人中やOFFLINEへの強制対戦なし。
- prototype/rear-line-launch HEAD 992c79022d7e4bfaddfd4c250c58d739d5c5f3b7 に rear-line-challenge.mjs（純粋な状態遷移・既存room transition再利用）と単体試験、QAワークフロー試験追加。CI未確定。現段階では本番API・UIへの接続なし、使用不可。次は認証済actor/target解決、DOの直列化/永続化/アラーム、presenceへの当事者限定通知、プロフィール申込ボタンと承諾/拒否UI、既存FRIENDセッションへの遷移、2端末統合試験。main 32c759c98bc572bfe6e3aed45f297c842ab42dab は背景導線公開工程中。個別申込機能を本番に反映していない。無料プラン変更なし。

## 旧サイト復帰リンク撤去・REAR LINE勝利CHIP（2026-12-05）
- ユーザーが通常画面の青い旧サイト復帰リンク撤去と、リアライン直接対戦でのCHIP付与を明示指示。先行QA 992c79022d7e4bfaddfd4c250c58d739d5c5f3b7 / run 47480363460 全4ジョブ成功（任意CPU実験2ジョブskip）。最新QA 989bb68e0e2ad07ba0360339f4da9c078b04a394。rear-line-home.mjsの通常トップから復帰リンクと関連スクリプトを撤去。明示的な/rear-home?recovery=1でのみクリア引継ぎ付き復旧導線を残す（認証限定ではなく通常UIから非表示）。通常URLからの新トップ移行は維持。テストに通常非表示と復旧時引継ぎを追加。
- 直接対戦の部屋にrearChallengeとサーバー確定登録者playerIdsを付与。player-integration.mjsの既存原子的結果保存で、対戦勝者が登録者ならONLINE_WIN_CHIPS（10 CHIP）を1回だけ加算、名無しには付与なし。ランキング勝敗は変更しない暫定設計（ユーザーはCHIP付与を明示、ランキングは未指定）。重複・匿名勝利・ランキング不変試験追加。現状は純粋ロジックのみ、API/画面/実際の対戦開始/報酬表示は未接続、未公開。最新run 47480803027 はqueued、合否未確定。次は結果確認後、対戦申込API・presence通知・承諾/拒否UI・入室・報酬画面を接続し統合試験。main 32c759c98bc572bfe6e3aed45f297c842ab42dab の背景導線 Pages run 47480118383 成功、前段FRIENDも成功。無料プラン維持。

## 実機指摘：交流コメントを騎士一覧へ優先表示（2026-12-05）
- ユーザーのスクリーンショットで横長一覧の選択セリフ『消え去れ。』と交流投稿『リアライン開設！！』が別表示だった。指示に従い最新の有効な交流投稿を一覧の一言に優先表示する。QA c7a57c4f5ffa4ec65e332284918c986357b4a17a。既存チャットの24時間/最新30件の可視範囲で投稿者IDごとに最新を取得、登録者・ゲストともrosterCommentを返す。既存comment/quoteId（対戦セリフ・詳細プロフィール）は維持。削除・失効時は残存最新投稿、なければ選択セリフに戻る。初期HTMLと動的再描画対応、投稿/削除の同じレスポンスに更新rosterを載せて本人即時反映、他者は既存presenceの差分更新。追加HTTPポーリングなし（roster内のチャット読取追加）。ガイド更新、単体/ブラウザ試験追加。run 47481067775 は確認時queued、合否未確定、main未反映。
- 先行QA 989bb68e0e2ad07ba0360339f4da9c078b04a394 / run 47480803027 全4ジョブ成功（任意CPU実験2ジョブskip）。青い復帰リンク撤去、直接対戦の勝利10CHIP基本処理は試験合格したが未公開。直接対戦API/UI接続は依然未実装。次は最新CI合否確認とmain反映判断、対戦申込接続。既存データ・料金プラン変更なし。

## 交流コメント仕様訂正：履歴ではなく1人1件の一言（2026-12-05）
- ユーザーより『交流コメントはその意味しかねーから！ こんなふうに全員分残るんじゃねーのよ』と明確な訂正。掲示板式の投稿一覧を廃止し、自分の一覧用一言設定・上書き・解除だけに変更。QA 754fe64e59ceb60d55b71f8e01ae2822070f763b。既存チャット保存形式から投稿者ごとに最新1件のみを採用、次回書込時に旧履歴も集約。個人別1件、従来24時間有効、60文字、10秒間隔は維持。解除で以前の投稿を復活させず選択セリフ（ゲストは空欄）へ戻る。他人のコメント履歴API返却を廃止、本人分だけ返す。ONLINE/OFFLINE一覧は既存差分更新、本人の設定/解除は即時更新。キャラ選択セリフ・対戦セリフ変更なし。ガイド、単体、実ブラウザ、Worker試験も仕様に合わせて更新。前回c7a57c4のCIはrosterComment新項目の旧期待値不一致でtest失敗、今回修正。最新CI合否未確定。本番未反映。次はCIを確認し、青いリンク撤去と一言仕様を公開する。対戦申込みのAPI/UI接続は未完了。無料プラン変更なし。

## REAR LINE吹き出しナビ（2026-12-05）
- ユーザー要望：初見にも楽しい交流場所と伝わる、吹き出しで対象を案内するナビ。QA f501aa2c8feb525244f999a2b477af4adf3ecb29。対象直前（歓迎のみ見出し直後）へ吹き出しを移動、金色の強調枠・矢印・騎士エンブレム・進捗バー・次へ/戻る/閉じる・手動再表示を実装。明示操作で対象付近へスクロール、初回は自動表示のみで勝手に親ページをスクロールしない。ゲスト6ステップ、登録者8ステップ。保存キーv2へ更新して旧ガイド閲覧者も新ガイドを一度見られる。対戦申込みは未接続なので案内へはまだ含めない。追加通信なし。スマホ試験に対象隣接、矢印、進捗、幅、戻る、閉じる、再表示を追加。
- 前回QA 754fe64 / run 47481251500 はtest合格、local-workerが旧サイトのテスト初期アクセス時に本番自動移行スクリプトが働きnavigationで失敗。旧サイト保存値の試験は明示classic=1で開始するよう修正。最新CI未確定。通常サイト・一言設定・旧リンク撤去・ナビはmain未反映、直接対戦API/UI未接続。次はCI成功確認後、実機指摘修正をmainへ反映。既存データ・無料プラン変更なし。

## 実機指摘修正と吹き出しナビの総合試験合格・本番反映開始（2026-12-05）
- QA f501aa2c8feb525244f999a2b477af4adf3ecb29 / run 47481695820 全4ジョブ成功（test/local-worker実試験、任意CPU実験2ジョブ）。mainを32c759c98bc572bfe6e3aed45f297c842ab42dabからf501aa2c8feb525244f999a2b477af4adf3ecb29へ非force反映成功。公開処理の完了と実機表示は未確認。青いリンクの通常画面からの撤去、1人1件の交流コメント設定/解除、一覧優先表示、吹き出し式ナビv2の一括公開対象。個別対戦は基本処理/勝利10CHIP処理のみ、API/UI未接続。次はデプロイ成功確認、通常公式URLからの実機案内、個別対戦の接続制作。料金プラン変更なし。

## 実機指摘：遊びプロフィールまで背景を適用（2026-12-05）
- ユーザー画像で背景が名前・戦績までで終わり、いいね数と遊びプロフィールが背景外だった。QA ef92b9d5b26082302713c6ad6d83086bb7ad23c3。実際のプロフィールと背景試着の両方でいいね数・QA全項目を同一profile-card内に移動。QAカード・戦績枠は半透明、背景は縦長を基準に内容に応じて伸長しcover（画像比率維持、必要時トリミング）。操作ボタンはカード外。背景素材・価格・購入状態・CHIP・戦績は変更なし。スマホ試験で5回答が背景内に収まりスクロール可能か確認する試験を追加。最新CI未確定、本番未反映。前段main f501aa2の公開処理は別途確認。個別対戦接続は未完了。

## 背景レイアウト再修正・個別対戦サーバー接続（2026-12-05）
- main f501aa2 のFRIEND run 47481982943 deploy/account-smoke、Pages run 47481982793 deploy成功。青い復帰リンク撤去、一言設定・履歴廃止、吹き出しナビは公開処理完了、実機未確認。
- QA ef92b9d のrun 47482228879 はlocal-worker成功、スマホ試験の全5回答が背景内に収まる判定で失敗。68ef0b8で背景カードを内容に応じて伸びるgrid（9:16最低比率を疑似要素で確保、内側コンテンツと重ねる）に修正。再試験未確定。
- QA 02f6b63b863a1e0f0233a28890f023b51a89f6b4：rear-line-challenge.mjsにサーバー認証済actor/target解決、待機状態と既存部屋/キュー照合、申込状態と部屋・予算の原子的保存、当事者限定inboxを実装。friend-worker.jsの/rear-challengeを既存同一origin・通信予算制限経由で接続、承諾時に部屋期限アラーム設定。rearSocialの待機pulseに当事者の申込状態を相乗り。双方READY後は既存対戦同様60分有効。単体試験追加、最新CI未確定、main未反映。残りはプロフィール申込ボタン、受信・承諾・拒否・取消・入室UI、専用sessionStorageキーで既存FRIENDと分離、勝利報酬表示・publicSeatsの対応、ガイド追記、2端末Worker統合試験。勝利10CHIPのみ（ランキング別）、無料枠変更なし。現時点で個別対戦を実機で利用できない。

## TOP MENUの吹き出し案内・背景修正の本番反映開始（2026-12-05）
- ユーザーよりREAR LINEの下、TRAINING/LOCAL等のメニュー一覧上部にも楽しい吹き出しナビ希望。背景修正QA 68ef0b8d050180d942258f85d060d46680b6aab2 / run 47482577741 全4ジョブ成功。mainをf501aa2から68ef0b8へ非force更新成功。公開処理完了は未確認。
- 対戦接続のQA 02f6b63/run 47482667546 はtest失敗、main未反映。この作業と分け、合格済み68ef0b8からprototype/rear-line-menuを作成。HEAD 4eebb79846becf9ead2dcbea7bec73182ecdcf32。rear-line-menu-guide.mjsを追加、rearHomePageでnav内の先頭にTOP MENU・？ガイドを設置。TRAINING, LOCAL, FRIEND, ONLINE, DATABASE, RULE, NEWS, COMMUNITY, MOVIE, SOUNDの全10項目を楽しい短文で案内、吹き出しは対象の行の直前に移動、矢印は左右対応、金色強調、次へ/戻る/閉じる、初回のみ自動、手動再表示、次へでスクロール。navとINFORMATIONの兄弟関係を維持、nav非表示時に閉じる。既存の各ページ内ガイドとREAR LINEガイドは独立、通信追加なし。スマホ試験追加、QA workflow対象ブランチ追加。最新CI合否未確認、本番未反映。次は背景公開結果、TOP MENU試験とmain反映、対戦QAの失敗修正・最新mainの変更を統合しAPI/UI/報酬表示の完成。無料プラン・既存データ・ゲームルール変更なし。

## TOP MENUナビ公開保留・統合試験の応答識別修正（2026-12-05）
- ユーザー実機でTOP MENUナビ未表示。main 68ef0b8d050180d942258f85d060d46680b6aab2 のFRIEND run 47482901249 deploy/account-smoke、Pages run 47482901262 deploy成功。プロフィール背景全体化公開済み（実機未確認）。TOP MENUナビは未公開。
- QA 4eebb798 / run 47482982285 はtest（ナビ10ステップのモバイル試験含む）成功、local-workerはMISSION遷移時の応答取得が直前のhome waiting pulseを捕捉しcpu期待と不一致。QA 4d059d726a4daf668ab4a901a6e37eb5f70811dc でCPU statusのリクエストに対応する応答を待つよう試験条件を修正。実装側・通信頻度は変更なし。再試験結果未確定。本番反映は合格後。個別対戦は別QAで未完成。無料プラン維持。

## TOP MENUナビ総合試験合格・本番反映開始（2026-12-05）
- prototype/rear-line-menu 4d059d726a4daf668ab4a901a6e37eb5f70811dc / run 47483338081 全4ジョブ成功（test/local-worker実試験）。mainを68ef0b8から同コミットへ非force更新成功。公開処理・実機確認は未完了。個別対戦QA 02f6b63は別ブランチ、local-worker合格・test失敗（friend-cpu.test.mjsの生成エンジン差分）。次は現mainと統合し、既存エンジンに影響しない接続方式を検討、画面・報酬表示・試験を完成させる。無料プラン維持。

## TOP MENU公開完了・個別対戦UI接続（2026-12-05）
- main 4d059d726a4daf668ab4a901a6e37eb5f70811dc のFRIEND run 47483559654 deploy/account-smoke、Pages run 47483559663 deploy成功。TOP MENUナビ全10項目の公開処理完了、実機確認未実施。
- 個別対戦の旧QA 02f6b63 はfriend-room変更によりCPU生成エンジン一致試験に失敗していた。最新mainからprototype/rear-line-battleを作成し31ab179baf738baa99924625400622aa114c7dd2でサーバー処理を統合、friend-room.mjsとゲームエンジンは変更せず、期限更新はWorker側に分離。291ac2fc7d5af812bdd3938bf61469afd7b35f99で待機中の他者プロフィールの申込ボタン、受信・承諾・拒否・取消・対戦へ進むUI、既存presence応答での通知、専用sessionStorage（zaamd-rear-battle-session）、専用対戦画面/test?challenge=1&rear=1、両者READY後60分、対戦者プロフィールと勝利10CHIP表示、ガイドの対戦項目を接続。明示入室操作が必要。ランキングは従来どおり別扱い。追加常時ポーリングなし。
- 最新QA 89b1c7ee64b52b383678b7ef9f9d03a2d342c783 にブラウザの送信/取消/拒否/承諾/入室とFRIEND・ONLINE session分離試験、ローカルWorkerで登録者＋ゲストの申込、第三者拒否、両者READY、ジャンケン・配置・対戦開始、退出による勝利10CHIP、重複付与なしの試験を追加。結果未確定。本番未反映。次は最新CIを確認、失敗修正、総合合格後mainへ反映し公開確認。無料プラン・既存ゲームルール変更なし。

## 個別対戦のCPU画面互換修正・Web版構想（2026-12-05）
- QA 89b1c7e/run 47484014495 はtestとlocal-worker失敗。ログではfriend-cpu-page.mjsのテンプレート置換マーカーがchallengeMode追加後と一致せず、CPU画面生成に失敗。ローカル試験もCPU画面待機でタイムアウトし、新規個別対戦統合試験まで未到達。QA edbd0c7deac9499d0e59d0893b3a0540b70cc6ed で生成時の新マーカーに合わせ、CPUページではchallengeMode/onlineModeともfalseに固定。再試験結果未確認、mainは4d059d7のまま。次はCI失敗有無を確認、個別対戦/勝利CHIPの総合試験を完了する。ゲームエンジン・料金変更なし。
- ユーザーが小説〈Z〉を掲載して公式Web版としてリリースする構想を相談。提案段階。静的なNOVELメニュー、章・話別閲覧、読了位置の端末内保存などは候補。原稿・公開範囲・形式・ネタバレ解禁の扱いは未確定。小説の追加、名称変更、Zaamd2変更は未実施。個別対戦完成を優先。

## REAR LINE MUSIC制作開始・個別対戦試験の通信間隔修正（2026-12-05）
- ユーザーがリアラインのBGMプレイヤー採用を承認。SOUND掲載14曲をカタログとして利用（タイトル/戦闘/特別/交流）。main 4d059d7から独立QA prototype/rear-line-musicを作成。0543e8683a3b2c0ed3683fa3a29b5c471070c08aでrear-line-music.mjs追加、rearHomePageにsoundTemplateを渡してREAR LINEのiframe直前に楽曲選択・前/次・再生停止・1曲リピート/全曲連続/ランダムを配置。既存のbgm audioを再利用し二重再生しない。TRAINING/LOCALの戦闘時は既存の戦闘曲、メニュー復帰時は選択曲。選択曲・モード・ON/OFFは端末内保存、ブラウザの自動再生制限時は再生操作を案内。音源は従来のGitHub Pages、追加のDB/Worker音楽通信・料金変更なし。小説内プレイヤーは未実装。
- QA 75cf537388515cedbbc925793f6da37ce761df33で実ホームの音声制御をモックしたブラウザ試験（14曲、停止、選曲、連続/ランダム/リピート、戦闘復帰、保存）と実Workerでのプレイヤー表示試験追加。結果未確認、本番未反映。個別対戦QAと独立で試験中、次に合格した変更をmainへ反映する際は両方の変更を統合して再試験すること。
- 個別対戦QA edbd0c7/run 47484261853：test成功（CPU互換修正・申込UI含む）、local-workerは新規対戦の申込→第三者拒否→承諾→入室→準備完了→ジャンケン→選択→配置途中まで成功後、同一IPから既存30回/分の制限に到達。22d95ece76db04e3d3961bd27082c92edc3168eaでローカル試験シナリオ間に61秒置くよう修正。本番制限は変更なし。最終勝敗/CHIPの実Worker検証未完、main未反映。最新CI未確定。

## 個別対戦総合合格・本番反映開始／BGM統合／観戦案（2026-12-05）
- QA 22d95ece76db04e3d3961bd27082c92edc3168ea / run 47484588337 全4ジョブ成功。local-workerログで登録者+名無しの騎士の申込、第三者拒否、承諾、双方READY、ジャンケン、配置、戦闘開始、退出による勝利、10CHIPの一度だけの付与まで確認。mainを4d059d7から22d95ecに非force更新成功。FRIEND 47484918577、Pages 47484918581の公開処理開始。最終公開結果は未確認。
- 音楽QA 75cf537/run 47484757369 のtest合格、local-worker最終結果未確定。最新mainの対戦実装を上書きしないよう、prototype/rear-line-battleにBGM関連の6ファイル変更を統合（friend-workerは引数だけ、両テスト内容を維持）。HEAD 3a4d16686bdf37397c0384b1b436469c9f2123d7。総合試験・本番未反映。次は公開確認と統合CI確認、合格後main反映。無料プラン維持。
- ユーザーが観戦機能を提案。未実装・仕様未確定。候補はREAR LINEの対人戦中表示から公開観戦、観戦者専用の読取専用盤面、対戦者の承諾/許可、参加者の接続情報や未確定ジャンケン・配置を出さない、低頻度更新と観戦人数上限、通信保護時に対戦優先。観戦チャット等は未決定。個別対戦・BGM・小説とWeb版リリースを優先し、勝敗/既存データに影響させない。

## 個別対戦公開完了・BGM総合合格・観戦基本処理（2026-12-05）
- main 22d95ec のFRIEND run 47484918577 deploy/account-smoke、Pages run 47484918581 deploy成功。個別対戦・勝利10CHIPは公開処理完了。ユーザー実機の2人対戦確認は未実施。
- BGM単独QA 75cf537/run 47484757369 全4ジョブ成功、個別対戦＋BGM統合QA 3a4d16686bdf37397c0384b1b436469c9f2123d7 / run 47484982439 全4ジョブ成功。mainを22d95ecから3a4d166に非force更新。公開処理の結果は未確認。
- ユーザーの観戦案を受け、3a4d166から別QA prototype/rear-line-spectatorを作成、85b9d2e3b40a929516b7a665d0e52002e5a783e1。rear-line-spectator.mjs/test.mjs追加。双方の観戦許可、独立した観戦ID、許可撤回で無効化、戦闘開始後の確定済み盤面/スコア/結果のみの許可リスト、接続情報・配置・手札・合法手非公開、読取専用、参加者自身の観戦不可、暫定1試合3人・15秒間隔・90秒リース・全体300読取/日（無料枠優先）を実装した純粋関数の試作。QA run 47485276146 はqueued。未接続のため本番観戦不可。次は実際の対戦者トークンで許可操作を認証し、既存REAR通信予算内で観戦API/リース保存を接続、リアラインからの観戦導線・読取専用盤面UI・実Worker複数ブラウザ試験、再試験と公開。観戦人数・頻度の数値は暫定判断。既存ルール・無料プラン・既存プレイヤーデータ変更なし。NOVELは未着手。

## BGM公開完了・観戦通信と画面接続（2026-12-05）
- main 3a4d166 のFRIEND 47485312533 deploy/account-smoke、Pages 47485312628 deploy成功。REAR LINE MUSIC公開完了、実機音声確認は未実施。個別対戦も公開済み。
- 観戦基本処理85b9d2e/run 47485276146 全4ジョブ成功。3b471002b67f11829c310958e2bbacd951a09cecでWorkerに実参加者のroom tokenでstatus内watchConsent認証、REAR通信予算内の/rear-watch-api、独立リース保存、previewRosterの観戦ID、プロフィールの観戦ボタン、/rear-watch専用読み取り画面（5×7盤面、重なり駒、王冠、手番、勝敗）、15秒間隔/非表示タブ停止を接続。観戦許可は両者の同意が必要、初期OFF、取り消すとID無効、準備情報なし、別の対戦中の観戦も不可。既存ルール・戦績・報酬は変更なし。観戦の暫定制限3人/試合・300読取/日を維持。実Worker試験に双方同意、準備中非公開、読取、当事者拒否、短間隔拒否、撤回拒否を追加。
- 最新QA 71f9ff488ae1e69fb91d4db0add45c8ba6f0dd6eでスマホ観戦導線・35マス・合流表示・操作不可・撤回時の非表示試験と既存ガイド追記、退出keepaliveを追加。最新総合試験未確定、観戦はmain未反映。次にCIを確認し失敗修正、総合合格後3a4d166からmainを更新、公開試験。NOVELは未着手。無料プラン維持。

## 観戦仕様変更・自由観戦（2026-12-05）
- ユーザー正式承認：ONLINEとリアライン個別対戦は観戦自由、FRIENDは非公開、対戦者に観戦人数を表示。双方許可制は廃止。mainは3a4d166のまま、個別対戦とBGM公開済み。
- prototype/rear-line-spectator f409f8c33b2a6fc487be841cd200e5805b323b9a：publicMatchをautoMatch===trueまたはrearChallenge===trueに限定、戦闘開始時の確定済み盤面のみ独立UUIDを発行（既存対戦は次回状況更新/アラーム時）。FRIENDはIDがあっても閲覧不可。許可処理・ボタン撤去。対戦者の既存status等応答へ有効観戦リース人数を追加し、専用追加ポーリングなし。観戦画面とリアラインガイドの文言も変更。観戦側15秒/3人/300読取日・非表示時停止は暫定維持。リース90秒のためタブを突然閉じると人数反映に最大90秒程度の遅れあり。観戦対象が終了すると一覧から消え、残存ルームでは結果取得可能、ルーム削除で終了。別対戦中の観戦も不可。準備情報、ルームコード、トークンは非公開。試験を新仕様に変更（ONLINE/FRIENDの区別、実Workerリアラインの自由観戦、人数1→0、終了後拒否）。
- 最新QA 7720b931e7c0544a68ebb86076ae2e2a897e1195で対戦開始前の公開観戦案内を追加、別対戦中の観戦拒否試験を補強。CI未確定。本番公開は総合合格後。旧許可制ブランチ/CIは公開しない。無料プラン・ゲームルール・既存データに変更なし。NOVEL未着手。

## 自由観戦総合合格・小説リーダー試作（2026-12-05）
- 自由観戦QA 7720b931e7c0544a68ebb86076ae2e2a897e1195 / run 47485993658 全4ジョブ成功。mainを3a4d166から7720b93へ非force更新成功。自由観戦・観戦者人数の本番公開処理は開始、デプロイ完了/実機確認は未確認。
- NOVEL〈Z〉の制作準備開始。Library検索で第1話「脱走、戦闘」、第2話「逆転、安堵」、第6話「石版、過去」、第2章1〜6話（同サイズの2ファイル）、第2章12話〜最終話（同サイズ3ファイル）、第2章12話、13話PDFが見つかった。全文・画像・版の比較・不足話の確認は未実施。第2章12/13の改訂版があるため旧版混入禁止。Zaamd2 mainのリポジトリ直下には2つのZIPとREADME/CIのみ、原稿PDF直置きなし。ZIP内未確認、Zaamd2は変更していない。
- prototype/web-novel 526f1cec7dec4cebf5f11e5d66b17327f16923c8（7720b93から分岐）で静的novel.html、novel-catalog.mjs（空・未確認原稿なし）、novel-reader.mjs、単体試験を作成。章/話順、スマホ1ページ画像表示、前後/次話、読書位置の端末保存、読み込み失敗時再試行、同一サイト画像のみ許可。追加DB通信なし。公開メニューにはまだ接続していない。QA run 47486275816 未確定。次は実原稿確認・必要ページの静的画像変換（文字可読性と画質保持）、最新版と話数を確定、スマホ試験、メニュー/ナビ接続。音楽継続と小説の解禁仕様は未決。WEB EDITION名称変更未実施。無料プラン継続。

## 第一章製品版データの移植方針・公開状況（2026-12-05）
- 自由観戦 main 7720b93 のFRIEND run 47486292849 deploy/account-smoke、Pages 47486292841 deploy成功。公開完了、実機観戦は未確認。小説リーダー試作 526f1ce/run 47486275816 全4ジョブ成功。
- ユーザーの正式指示：小説〈Z〉は第一章第1〜12話のみ掲載。第二章は掲載しない。旧プチブロック版PDFから再構成するのではなく、本編の製品版ページ表示と追加データを照合し移植する。Library旧PDFは1〜11話を発見したが第12話未発見。改めて素材を要求する前に本編データを確認する。
- Zaamd2公開リポジトリ（main d1998c94683e64b3e4e29416a5247f45a21cf8cf）release ending-v1 に Zaamd_Story_Panels_Chapter1_v5.zip（7985143 bytes）、Zaamd_Story_Images_Chapter1_v1.zip（32756159）、Zaamd_Images_v9.zip（43230462）が現存しSHA256も確認。旧v1/v4パネルは使わない候補。現行アプリ実装が使用する版と組み立て方式は未確認。作業コンテナはGitHub DNS不可、GitHub fetchもZIPはUTF-8のみのため内容未取得。
- prototype/web-novel 02ca075b612c0fec6cd111a256b94a0d80712413に読み取り専用検査workflow inspect-novel.ymlとtools/inspect-novel.pyを追加。公開ZIP3つを公式SHA256検証し、一時領域でファイル一覧/マニフェストを読む。現行mainの固定コミットのZaamd_Clean_Rebuild.zipからDartの小説関連コードを照合する。権限contents:read、Zaamd2無変更、公開サイト無変更。最新runを確認して実データを特定する。ユーザー側は現段階で準備不要。小説原稿はまだ未掲載。

## 第一章全12話の製品版データ確認・移植試験（2026-12-05）
- 読取専用検査 run 47487286002成功。Zaamd2現行mainのlib/main.dart 695/723/823〜837はZaamd_Images_v9.zipを実際に使用（Zaamd_Images/panels/配下）、3526〜3539/4304〜4307が正式12話タイトル、12話「夢の終わり」。製品版ZIPには12話全266 WebPパネル（各話8,13,11,10,12,25,25,30,30,35,33,34）、12 JPEG表紙、修正記録（旧絵→対応製品版の差し替え、個別修正）、マニフェストが揃う。旧v5でなく現行v9を利用。アプリは表紙に続きパネル1〜終端を表示。追加素材は不要と判断。画像そのものの視覚比較は未実施。
- prototype/web-novel HEAD fe6b9249498fb2cfcf39a851b4947eb8c16b4959で正式12話カタログ、表紙を最初の000.jpg、パネル番号001以降、章1限定、tools/import-novel.pyを追加。現行公開ZIPのSHA256とサイズを固定検証、必要278枚のみ抽出しバイト同一・形式・数・パス検証、第二章なし。stage-novel.ymlは読み取り専用権限で試験用novel-previewを生成し3日間artifact保存、公開なし。最新試験結果未確定。次はstage結果と実ブラウザの表紙/本文/前後/読書位置確認、公開メニュー/ナビ・Pagesビルド連携、既存音楽の継続方法検討。ユーザー側は現時点で準備不要。本編repoは変更していない。main 7720b93は観戦公開済み。

## 製品版小説確認済み・公開メニュー連携（2026-12-05）
- stage run 47487471974成功、artifact 15918872163 の実画像から第1話・第2/3話の製品版機体確認用画像をユーザーに提示、本人「OKまちがいない」。正式採用。全画像の旧絵混入目視監査は未実施だが現行本編のバイト同一パネルを使う。第1章12話のみ、素材追加不要。
- prototype/web-novel 7948d500c2a3919cc92b333fa105b81f5c0834e4：TOP MENU末尾NOVEL〈Z〉、11項目のガイド、NEWS先頭告知、sitemap、静的Pagesビルドに固定SHA256の画像抽出と読書ページ追加。12話表紙サムネイル、初回読書ガイド（端末保存）、タップ/キーボード拡大、読書位置、前後移動/次話接続。BGMのページ間シームレス継続は未実装、従来同様別ページに移動する。NOVELは登録・クリア条件なしの無料公開、静的ページでDB通信なし。全278画像decode、モバイル384x853、ページ移動・話をまたぐ・再開・拡大・ガイド・外部通信なしの実Chrome試験をstage workflowに追加。最新試験結果未確定。main 7720b93のまま、合格前に公開しない。WEB EDITIONの名称変更は別工程。

## NOVELの話別BGM確認（2026-12-05）
- ユーザーから本編の各話BGMについて確認依頼。現行Zaamd2のlib/main.dart 233〜249 `_StoryBgmPlan.byEpisode` を検査run 47488432397で直接確認。1 Target Lock、2 Unit Deployment、3 Commander's Gambit、4 Heavy Metal Strategy、5 Tactical Velocity、6 War Room Protocol、7 Overdriven Riffs、8 Unit Lockdown、9 Doubt（リミックス Remastered）、10 Target Lock2、11 Final Tactical Maneuver、12 Tactical Aftermathematical End。コードのコメントは仮選曲とあるが現行実装の設定。Zaamd_BGM_v1.zipに該当12音源全て存在（同検査ログ）。本編は話を開くと `_AppBgm.play` でループ、BGM OFFで停止、ONで再生。Web移植は現行設定を継承する提案、まだ音源取り込み・再生処理未実装。ブラウザ自動再生制約に対応し、話選択のユーザー操作で再生を試み、ページ間は継続・次話で切替・一覧へ戻れば停止、ON/OFF、静的配信を予定。ユーザーに選曲一覧を提示。
- stage run 47488210880成功（全278枚実Chrome decode、読書位置等）。総合run 47488210839のtestはモックTOP MENU HTMLのcharset欠落でNOVEL〈Z〉が文字化けし失敗。e46bfff67bc13a2b71aca8f5f749a78ee31091fcでテストfixtureにUTF-8明記修正、再試験必要。mainは7720b93、NOVEL未公開。BGMを含めて最終試験してから公開する。

## NOVEL話別BGM・SOUND/リアライン全18曲（2026-12-05）
- ユーザー承認：不足4曲（2話 Unit Deployment、6話 War Room Protocol、8話 Unit Lockdown、12話 Tactical Aftermathematical End）をSOUNDとリアラインBGMにも追加。prototype/web-novel 8e9a73810eb1e06fab1435e679c46fc971a86bf9に実装。既存14曲順序・ファイルは維持しSOUND末尾NOVEL欄4曲（15〜18）追加、リアラインは同じsoundCatalogで自動18曲。追加は本編公開Zaamd_BGM_v1.zip（SHA256 7ce89be20f54e47efbd9e8d6be7d23af4fa1cc65463689fbde5859f93a498cee、21399921bytes）からtools/import-novel-bgm.pyで4ファイルだけバイト同一抽出（mp3 2、m4a 2）、Pagesにnovel-bgm/で静的配信。既存8曲はWebの既存MP3使用。対戦用BGM選曲ルールは変更なし。novel-music.mjsに現行本編と同じ12話曲マップ、読書開始の操作でループ再生、同話ページ移動で継続、次/前話は切替、ON/OFF端末保存、一覧へ戻る/ページ離脱時停止。ブラウザ制約や失敗時案内あり。音源は静的配信でDO通信なし。
- stage-novelで実Chrome試験追加（278画像、各話曲のうち1/2/12再生・ループ・同話継続・OFF保存・一覧停止、SOUND全18ファイル存在・新4曲含む実音声再生）。総合QAは18曲とUTF8修正を含む。現時点で未確定、main 7720b93のまま、公開は試験合格後。ユーザーから追加素材不要。WEB EDITION名称変更は別工程。

## 第一章全話解放確定・音源試験修正（2026-12-05）
- ユーザー承認：Web小説は第一章1〜12話を初めからすべて解放、対戦/登録/クリア条件なし、好きな話から読める、1→12連続閲覧、途中位置を保存。現行読書実装で満たす。第二章は非掲載。
- stage run 47488839970で278枚と不足4曲の元ファイル同一抽出は成功、Chromeの初回BGM再生試験は失敗。ローカル試験サーバーのURLデコード欠落（曲名空白を%20のままファイル検索）を特定。総合run 47488839959はtest/gamer2件成功、local-workerのみ18曲を旧14曲と比較する試験が失敗。
- prototype/web-novel 3835953ef0ba7c4583e0b580a26e865d592641d5で試験HTTPのURLデコードとRange/Content-Length、local-workerの18曲期待値を修正。NOVEL BGMは自動再生失敗時専用再生ボタンを表示し、ON/OFFは常に切替可能に改善。再試験開始、結果未確定。mainは7720b93のまま、未公開。次は最新stageと総合run全ジョブ合格後mainを非force更新し、FRIENDとPagesの公開完了確認。追加素材・ユーザー操作なし。

## 小説・音源の実ブラウザ最終試験合格（2026-12-05）
- 3835953ef0ba7c4583e0b580a26e865d592641d5のstage run 47489279001 / job 145578060405成功。ログで278画像バイト同一、4音源バイト同一抽出、全278画像実Chrome decode、1→2話移動時曲切替・同話継続・ループ・OFF保存/再開・12話実再生・一覧停止・読書位置・拡大・ガイド確認、SOUND全18音源存在と新4曲を含む実再生・切替・停止を確認。総合run 47489278966はtestとgamer2件合格、local-workerのみ試験中。main 7720b93に対してbehind 0/ahead 8、変更22ファイル（小説・音源・メニュー・告知・試験・ビルドに限定）。本番はまだ未公開。残りlocal-workerの結果確認後にmainを非force昇格し、FRIENDとPagesの配信結果確認。スマホ操作・追加素材なし。

## 第一章・SOUND公開昇格／リアライン指名対戦の公開再確認（2026-12-05）
- QA 3835953ef0ba7c4583e0b580a26e865d592641d5: stage 47489279001成功、総合run 47489278966全4ジョブ成功（local-worker 145578060569含む）。main 7720b931e7c0544a68ebb86076ae2e2a897e1195 → 3835953ef0ba7c4583e0b580a26e865d592641d5非force更新成功。NOVEL全12話・18曲・話別BGMの本番配信ジョブの完了確認が次工程。ユーザー操作不要。
- ユーザー質問「リアライン対戦申し込み機能も公開されてたっけ？」に対し、直接対戦導入22d95eceのFRIEND 47484918577 deploy/account-smokeとPages 47484918581 deployすべて成功、観戦導入7720b93の後続FRIEND 47486292849とPages 47486292841もすべて成功を再確認。リアライン直接対戦は公開済み。勝利10 CHIP（登録者のみ、重複付与なし）、ランキング戦績不変、承諾式、自由観戦対象。実機2台対人試験未確認。現行本番フラグREAR_SOCIAL_ENABLED/REAR_HOME_PREVIEW/REAR_HOME_LAUNCH=1確認。対戦ルール・課金設定・既存アカウント変更なし。

## WEB EDITION名称・最終仕上げ（2026-12-05）
- 小説/BGM本番main 3835953ef0ba7c4583e0b580a26e865d592641d5の配信 run FRIEND 47489823202、Pages 47489823205を確認中。公開成功をまだ断言しない。
- prototype/web-novel 2566802581065dfc76381b961c799e8325f13a4e：トップの正式表記「鋼王騎帝 -ツァームド- WEB EDITION」、既存タイトル画像維持、WEB EDITIONを独立2行目（小さいサイズ）、公式Web版・交流サイトの補足、英語eyebrow、title/og:title、NEWS/SOUND/NOVELのtitleを統一。Workerはindex.htmlを直接テンプレートに読むため最新NEWSカードを小説公開記事に同期。Pages側は従来の自動生成維持。URL、ルール、ランキング、データ、課金設定は変更なし。試験開始、名称変更のmain公開は未実施。次は小説公開ジョブ完了と試験結果を確認し名称変更を昇格。実機確認は小説表示/BGM、リアライン対人・観戦。ユーザーの作業は不要。

## NOVEL第一章・18曲の正式公開完了（2026-12-05）
- main 3835953ef0ba7c4583e0b580a26e865d592641d5のFRIEND run 47489823202 deploy/account-smoke成功、Pages run 47489823205 deploy成功。小説〈Z〉第一章全12話・各話専用BGM・SOUND/リアライン18曲の本番配信完了。URL https://dreixbefehl-collab.github.io/Zaamd-Web/novel.html 。ユーザー実機での閲覧・音声確認は未実施。追加操作不要。
- WEB EDITION名称変更2566802のstage 47490045443成功。総合47490045436のtestのみ旧最新NEWSリンク（news-online-cpu）を期待する検証が失敗、最新記事news-novelへの変更に伴うテスト条件の更新漏れ。25f3b78e2a9def730f4e03770d792568ce9b60a2でrear-line-social.test.mjsを修正し、名称・NOVEL導線の検証も追加。最新再試験結果未確定、名称変更未公開。mainは3835953のまま。次は名称変更QA全合格と本番配信、運営用引き継ぎ最終整理。

## WEB EDITION名称変更の本番昇格（2026-12-05）
- QA 25f3b78e2a9def730f4e03770d792568ce9b60a2 stage 47490238509成功、総合47490238561全4ジョブ成功。main 3835953→25f3b78e非force更新成功。FRIEND run 47490995375、Pages 47490995407実行中。配信完了未確認。小説と18曲は前版で公開済み。ユーザーからランキングをCHIP数にするか相談あり。既存勝ち越し数ランキングおよび称号は現状維持し、CHIPランキングの設計は相談中。ランキングや報酬・データ変更なし。

## WEB EDITION公開完了／月間CHIPランキング実装（2026-12-05）
- main 25f3b78eのFRIEND 47490995375 deploy/account-smoke、Pages 47490995407 deployすべて成功。正式名称WEB EDITION公開完了。
- ユーザー再確認：月間獲得CHIP数で競うと以前決定済み。リアラインの活動もランキングに反映する。日本時間毎月1日0時に月間集計のみリセット、所持CHIP・装飾・対戦戦績は維持、消費で月間獲得数は減らさない。過去の会話合意を確認。
- prototype/web-novel 96d1abf429ba030e89ae7931877e2b08e9953d15：既存addChipsの原子的付与と同時に月キー＋月間earnedを記録、ONLINE勝利、リアライン指名勝利、CPU勝利、CPU中断補償、いいね報酬の各サーバー時刻を引き渡す。既存account-ranking応答にmonth/monthlyTopを追加、旧top維持、追加リクエストなし。トップTOP6を月間獲得CHIPへ変更、0は掲載しない、同点は登録順/idで安定順。旧戦績・称号条件は変更なし（称号の制度変更は未指定）。履歴が存在しない旧残高は月間獲得数として推定しないため初回は新規集計開始。残高や購入済みのリセットはしない。月境界・消費・旧残高・順位の単体試験を追加。最新CI未確定、mainは25f3b78eのまま。次は総合試験と全報酬経路の月間値の追加確認、合格後公開。ユーザー操作不要。

## 月間CHIPランキングの報酬経路・実画面試験強化（2026-12-05）
- 先行stage 47491452633成功。総合47491452646は実行中に旧player-uiモックが旧勝ち越し行を期待していることを確認。261e8e0c66141a1bba9be4b79509a423df21d7daで月間month/monthlyTopをモックへ追加、TOP6と月表示を試験。ONLINE勝利10・CPU中断2・リアライン勝利10を重複なし合計22、別人10の順位を原子的storage試験で検証、CPU3難度合計9・いいね上限付き8を検証追加。実Worker試験もリアライン勝者月間10、CPU1＋中断2＋ONLINE10＝13をランキングAPIから検証するよう追加。加算時の丸め誤差対策。最新試験結果未確定。mainは名称変更公開済み25f3b78eのまま、ランキング未公開。追加API呼び出しは試験のみ、製品UIは既存ランキング取得1回。ユーザー操作不要。

## 月間CHIPランキング最新試験確認（2026-12-05）
- 261e8e0c66141a1bba9be4b79509a423df21d7da のstage 47491704577成功、総合47491704567のtest 145585720554成功（報酬全経路、月境界、消費、旧残高、重複防止、TOP6実ChromeモックUI、既存ルール/称号回帰）、gamer2件成功。local-workerはin_progress/未確定。main 25f3b78eを維持、月間ランキング未公開。残りlocal-worker合格確認後にmain非force昇格し、FRIEND/Pages配信・account-smoke確認。ユーザー操作不要。

## 月間CHIPランキング総合合格・本番昇格（2026-12-05）
- 261e8e0c66141a1bba9be4b79509a423df21d7da のstage 47491704577成功、総合47491704567全4ジョブ成功。local-worker 145585720583で実Worker/SQLite DO、合法CPU勝利＋中断＋ONLINE勝利の月間13、リアライン指名対戦勝利の月間10、重複防止と既存戦績維持まで合格。main 25f3b78e→261e8e0c非force更新成功。
- 本番配信ジョブ：Deploy FRIEND Worker 47492122301 in_progress/未確定、Deploy website 47492122318 in_progress/未確定。次はFRIEND deploy/account-smoke・Pages deployの成功確認。公開完了はまだ未確認。既存所持CHIP・購入装飾・戦績・称号は維持、過去獲得履歴は推定せず新規月間集計のみ開始。ユーザー操作不要。

## 大型制作終了・運営担当への最終引き継ぎ（2026-12-05 JST）
- main 261e8e0c66141a1bba9be4b79509a423df21d7da。FRIEND 47492122301 deploy/account-smoke、Pages 47492122318 deploy、全成功確認。月間CHIPランキングを含む最新版本番配信完了。
- ユーザーはスマホで随時確認しており、出来栄えに満足。大型制作終了・運営引き継ぎを承認。個別機能の実機試験全項目および2人での対人・観戦は未確認であり、今後利用機会に確認。既存の所持CHIP・戦績・装飾を勝手に変更しない。新規実装より安定運営、広報、不具合対応を優先。
- 冒頭の現行仕様を最新版へ更新。過去の制作記録は保持。Zaamd2/Fumblezは変更しない。無料枠監視継続、無断課金禁止。
