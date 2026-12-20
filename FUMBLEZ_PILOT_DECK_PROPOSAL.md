# Fumblez BattleRoyal — パイロットデッキ刷新案（2026-12-20 08:52 JST）

## 状態・目的
ユーザーが提示した新ルール案を保存する。旧版のデッキ構築の面白さを取り戻し、実物のカードとサイコロでも処理可能なボードゲームらしさを維持する。デッキ制刷新へ着手するユーザー承認あり。旧スキルハントに代わる設計を隔離開発し、現行公開版は検査完了まで維持する。現行本番 a37c4c16a3292c009865ecc31ec13ea94d6ee723 は変更しない。未決定事項を勝手に補完して公開しない。

## ユーザー提示仕様
- 各プレイヤーは機体1枚、メインパイロット1枚、別枠のパイロット山札12枚。山札内の同名カードは2枚まで。色違い（青ブルと通常ブル等）も合計2枚。メインを含め同名3枚の構築は可能。
- 各山札はゲーム開始時にシャッフルする。最初の手番はSP最高のターンプレイヤー。ターン開始時に山札から1枚引く。攻撃対象になったプレイヤーもその時1枚引く。
- 引いたサブはメインの下に自動で重ねる。サブの保有枚数制限なし（山札由来）。効果を発動できるのはメインと上側のサブ2枚のみ。同タイミングの効果は上から順に処理。同名効果も重複（ギルを含む）。
- 攻撃対象決定後、通常ダイスロール前にスタンバイフェイズ。まずTPがサブ2枚まで選び、その選択を見て非TPがサブ2枚まで選ぶ。サブ2枚以下なら選択を省略する。選択は全画面で最大12枚からタップ、1枚目をメイン直下、2枚目をその下に置き、効果順にする。発動サブは浅く重ねて識別可能にし、控えは深く重ねる。
- サブ選択が双方終わってからTPの騎変形、非TPの騎変形、ダイスロール。振り直しでもTP→非TPの順にサブを選び直せる。「そのまま」ボタン案。
- TPは機体の代わりに相手のパイロットを攻撃対象にできる。サブへの攻撃は通常勝ち点に影響しない。機体同士の通常ダイス対決を行う。非TPが反撃に成功した場合、通常通りTP機体を倒し得る。
- TPが勝てば選択したパイロットと同名の相手カードを全て墓地へ送る（メインが同名ならそれも含む）。以降、相手が山札から同名を引いたら即墓地へ、そのドローは終了し追加で引き直さない。
- メインを失ったプレイヤーはゲーム終了までSPモード選択不可。メインと同名をサブに重ねることは強みと同時にリスク。メインと異なる同名サブ2枚ならメイン喪失のリスクを避けられる。

## 確認を要する事項（未承認・実装禁止）
- メイン直接攻撃禁止、控えを含む全サブを攻撃可能、同名除去とドロー無効は色違いも含む（確定）。再確認不要。
- パイロット攻撃時、TP勝利だけで墓地送りか、正のダメージを必要とするか。機体HPにはダメージを与えずカードを除去する理解でよいか。メインは直接攻撃不可。
- 機体撃破・リスポーン時もサブ、山札、墓地、除去済み同名記録を維持（ユーザー確定）。メイン喪失によるSP禁止は試合中永続。通常のSP使用済み状態の扱いは別途確認。
- SPで裏返したメインの能力とサブの能力、SPモード/防御/攻撃宣言の順序、同時効果の両陣営間の優先順、振り直しでの態勢・変形・追加ドローの扱い。ギルのDF加算その他の重複時の上限は既存カード効果との照合が必要。
- 山札切れ、デッキ編集・保存、連勝時のデッキリセット、既存中断対戦の移行方針。カード解放と選択時間・自動選択は以下の最新確定に従う。
- UIは現在のスマホ1画面戦闘、演出・SE・既存カード素材を再利用し、他モード/残高/既存記録への影響を避ける。サーバーでシャッフル・未公開山札・選択を管理。実装時は別候補で回帰と実戦検証を行う。

## 変更状況
設計記録のみ。ゲームコード、公開ブランチ、勝敗・チップ・ランキングには変更なし。

## ユーザー追加確定（2026-12-20）
メインパイロットには直接攻撃できない。サブへの同名除去でのみメインを失い得る。リスポーンでも山札・サブ・墓地を維持する。ゲームコード・本番は未変更。

## 最新ユーザー確定：操作時間・演出・解放（2026-12-20）
過去の助手による短縮提案は撤回し無効。決定済み仕様を再質問・勝手に変更しない。人間は制限時間内に選択が確定したら即進行し、時間を使う人には必要な時間を保障する。CPUは既存の別処理を維持。演出時間の調整を任されたことを操作時間短縮の許可と解釈しない。
1. 50 CHIPでパイロットの使用権を解放し所有枚数による制約なし。メイン1枚・山札12枚・山札同名2枚上限は維持。既解放の権利維持。
2. ユーザー指定の二段階攻撃選択：相手プレイヤー5秒（現行）、続いて相手の機体と全サブ（控え含む、メインは不可）を並べて選択5秒。自動の場合はパイロットを狙わず機体攻撃。反撃はTPの機体への通常攻撃。
3. ドロー：1.5秒以上。カード裏面からくるんと回り中央へ移動し、表を見せて本人パイロット束の下に重なる。名前付近に小型裏面アイコン＋各自山札残数。盤面に収まれば中央等（2人戦は下も可）に演出用共有カード束を1個のみ置き、斜めに深く重なった裏面カードの上面を見せる。論理的な山札は各人別。除去済みの同名（色違い含む）を引いたら下辺からさーっと消え墓地へ、追加ドローなし。
4. サブ攻撃確定：緑の細い照準がTP機体上から対象サブへピピピピ……と移動。対象サブは裏面が一瞬見える回転で中央へ、照準が勢いよく追いかけて合流し、太く発光、ピーー！の瞬間は白っぽく強発光。約4秒。機体とサブの激突は行わない。その後既存モード選択・スタンバイ等を経てダイス対決。
5. TPがサブ攻撃に成功した際の実攻撃は対象サブが重なった場所からシュッと出てきて、攻撃した機体のダイス個数に対応する既存攻撃演出を受ける。同名カード（色違い・メイン・控え含む）は中央に出て下辺からさーっと消える。機体対機体の既存激突/攻撃演出は変更しない。
6. サブ2枚選択は各8秒、TP→非TP、2枚以下は省略、1枚目/2枚目タップで発動順を指定、確定次第進行。「そのまま」選択可。自動は現在の並び維持、初期は引いた順。振り直しも既指定通り再選択可。
7. 騎変形の選択・演出時間、モード選択その他既存確定仕様は変更しない。既存の順序・演出・SEを再利用。変更が必要な箇所だけ刷新。
8. 今後質問が本当に必要な場合、既回答内容は除き、短く明確な番号付き質問にする。設計の出典はユーザー指示であり、二段階選択等を助手の提案と誤記しない。

現時点は設計記録更新のみ。ゲームコード未変更、本番未反映。

## 最新確定：スキルハント廃止・初心者ガイドとRULE（2026-12-20）
- SKILL HUNTを完全廃止。対戦開始時の席順を試合終了まで固定し、撃破・リスポーン・サブ攻撃でもプレイヤーを移動させない。旧HUNTの借用・横向きパイロット・移動選択・演出・案内は新方式に持ち込まない。
- 現行メニュー online.html に初心者ガイド（practice.html）あり。practice.mjs は実戦画面・エンジンを共用し、guide.mjs が場面別の説明を出す。旧HUNT説明あり。これを新版の実操作に合わせ全面改訂する。練習では時間制限なし、報酬・記録なし、画面を止めて一話題ずつ短い常体（君／だ／しよう）で説明する。カードの役割→山札→ドロー→相手と攻撃対象→態勢・ダイス→サブの選択と発動順→同名排除→メイン喪失とSP→撃破・復帰・勝利条件→自分でデッキを組む、の順。未実装の挙動を説明するだけのガイドを本番に出さない。
- 現行BRメニューに専用RULEリンクなし。新版では独立したRULE画面を用意し、初心者ガイドとは別にいつでもメニューから開けるようにする。ゲーム内のカード名称、図と実例、同名・色違い、メイン保護、時間制限、自動選択、振り直し、態勢、撃破・勝利条件を新版エンジンと一致させる。全ての既存ゲーム共通ルールを不用意に変更しない。
- 開発は既存本番を維持した隔離ブランチで行う。ガイド・RULE・本戦の整合を公開前に回帰検証する。

## 最新確定：山札12枚・デッキ編集・ガイド順（2026-12-20 09:56 JST）
- 山札は20枚ではなく12枚（メインは別枠）。既存の同名2枚・色違い合算・50 CHIP解放方式は変更しない。初期デッキは交換不要の12種を各1枚、自動でセットし、初心者がデッキを組まずに遊べる。cards.jsonで無料12種を確認済み：arkin,ray,jake,arts,bull,fan,gil,oath,emperor,shield,sword,cannon。
- デッキ構築画面：カードプールとデッキのカード画像を並べる。カードプールのカードを2回タップでデッキに追加、デッキ内カードを2回タップでその1枚を除去。1回タップは分かりやすい効果・解説・詳細仕様の閲覧。2回タップと詳細閲覧を両立させ、詳細表示が次のタップを妨げない。「全て0にする」ボタンでデッキを空にできる。編集時は0〜12枚、対戦開始時は12枚と採用上限・解放権を検証する。誤操作による交換・チップ消費禁止。
- 初心者ガイドでは初回戦闘は機体同士のみを教える。最初からサブ攻撃を教えない。機体攻撃・基本のダイス対決を理解してから、2回目程度の戦闘で実際にサブパイロットを攻撃させ、同名除去を説明する。既存の実戦形式・時間制限なし・一話題ずつの方針維持。
- 隔離開発ブランチ feature/fumblez-pilot-deck を使用。旧20枚の記述・数値を新実装に持ち込まない。

## 開発進捗：12枚デッキ基礎処理
feature/fumblez-pilot-deck HEAD 88693ff61b210c985e7b2bb2e9f344531ed86a05。pilot-deck.mjs と pilot-deck.test.mjs 追加。実cards.jsonを使って同一関数の29検査をJS実行で合格（Node CI未確認）。初期無料12枚、色違い同名制限、解放権、編集増減、シャッフル、1枚ドロー、順序維持/再選択、控えも攻撃可能、メイン直接攻撃禁止、同名一括排除、後続同名ドローの墓地送り、山札秘密化。現行バトル/API/UIにはまだ未接続。SP使用済みメインの除外は既存動作を踏襲したモデル上の扱いで、新版戦闘との統合時に確認する。山札切れはモデルではドローなし。操作時間・演出・既存本番は未変更。次は戦闘統合、デッキ編集、ガイド/RULE、検査。公開禁止（未統合）。

## 開発進捗：デッキ戦闘エンジン候補
feature/fumblez-pilot-deck HEAD 6d07a21205b11c434498c015c82bfc6b7e39b51f。deck-battle.mjs と deck-battle.test.mjs を追加。現行 battle.mjs を基に隔離した新エンジン、各自のメイン＋サブ上2枚、カード単位の発動元ID、ギル3枚DF+150、ドロー二重実行防止、控え対象の同名排除関数、SP禁止、固定席順、リスポーン時山札/サブ/墓地維持、1vs1撃破終了を実カードデータと既存純粋関数で18検査合格（JS実行、Node CI未確認）。Master加算重複・INMAカード単位の蓄積/SP消費とリスポーン時リセットは既存能力とユーザー重複指定からの候補扱い、実戦検証必要。サブ攻撃の勝敗判定への接続はまだ行っていない（独立排除関数のみ）。スタンバイ順序・選択期限・ロックオン・ドロー演出・API/UI・ガイド/RULE未統合。旧 battle.mjs や本番は変更せず。公開禁止。次は戦闘ターゲット解決とフェイズ統合。

## 開発進捗：攻撃対象・同名排除の戦闘接続
feature/fumblez-pilot-deck HEAD 2bc8df758a7490fb6bbf1bb63dec2deff3211cad。deck-battle.mjs/test更新。機体または全サブ選択、メイン直接指定禁止、対象の二重確定禁止、通常ロールのTP勝利で選択した同名全カード排除、反撃は通常機体攻撃、振り直し時に対象と山札維持、攻撃演出用ダイス個数・カードIDイベントを実装。旧18＋新19検査=37項目合格（実カードデータ・JS実行、Node CI未確認）。ユーザーの『ターンプレイヤーが勝てば』をそのまま適用し、サブ除去はDFや攻撃値によるダメージ条件なし、通常機体攻撃分のHP減少・勝ち点なし。既存のダイス能力によるHP変化・先行撃破は維持。サブ除去自体の皇帝回復/INMA消費は現候補では発生させず、未確定のため公開前に検討する。ギル3枚の除去とSP禁止、反撃KO、振り直しを検査。選択時間・順次フェイズ・UI/演出・API・ガイド/RULE未接続。既存本番は未変更。公開禁止。

## 最新確定：INMA（2026-12-20）
- 発動中のINMAはメイン＋サブ2枚の最大3枚。各カードが独立して6の数をカウントし、そのロールの攻撃にも1カウントにつき+50を直ちに適用（既存上限維持）。成功時に発動中の全INMAのカウントを同時に0。控えに戻したサブINMAのみ0にし、再選択時にも蓄積は戻らない。スタンバイ画面の各カード上に現在カウントを表示する。既存のリスポーンリセットを維持。
- feature/fumblez-pilot-deck HEAD 5fd99e23664b82a7f1fbf4929d724e9858f3d503。deck-battle.mjs/test更新。控えリセット、各INMAの公開カウント（0含む）、消費イベントを実装。実カードデータで既存37＋新11=48項目のJS検査合格。6を含む双方ファンブルの勝利で3枚分+150が同一ロールの攻撃に反映することを確認。サブ攻撃成功もINMA消費する解釈で候補実装。皇帝回復は既存HPダメージに限定し、サブ排除そのものでは回復しない解釈（ユーザー未明示につき公開前確認）。画面・順次フェイズ・API・ガイド/RULE未接続、Node CI未確認、現行本番未変更。

## 最新確定：皇帝・INMAのサブ攻撃時の処理
ユーザー明示確認：皇帝は機体HPへのダメージを与えた時のみ回復。サブパイロット排除そのものでは回復しない。INMAは機体への攻撃成功だけでなくサブパイロットへの攻撃成功でも発動中の全カードのカウントを0にする（カード28174.pngの『攻撃成功後カウントは0になる』に従う）。既存候補実装と一致。皇帝の回復条件の回帰検査3件を追加し、既存48件と合計51件のJS検査合格。候補HEAD 73579d7aa2ecf533cd330459093caa25fb68035b。Node CI・UI・本番は未反映。

## 開発進捗：新戦闘フェイズ候補
feature/fumblez-pilot-deck HEAD f3e231a8550a7b68769ace6e75f35ef99ffc3c2c。deck-play.mjs と deck-play.test.mjs を追加。旧play.mjs由来の独立アダプター。手番ドロー1500ms→相手選択5000ms（2人なら省略）→相手ドロー1500ms→機体/全サブ選択5000ms（機体のみなら省略）→機体対象の既存演出またはロックオン4000ms→既存態勢選択・演出→TP/非TP順スタンバイ各8000ms（2枚以下省略、現状維持可）→既存騎変形→双方ダイス。人間の全確定で選択窓のみ早期進行、既存の選択前注意表示3000ms・CPU自動窓・既存態勢/変形演出維持。自動は機体攻撃・サブ維持。振り直しは再スタンバイ、変形、ダイスへ、追加ドローなし。カードID単位の能力/INMA表示データ、山札とCPU事前選択の非公開、既存攻撃種別をサブ攻撃の表示時間へ反映。実cards.jsonと純粋JS関数で36検査合格（Node CI未実行）。ロックオンやドローの実際の映像・音、カード編集、既存UI/API・CPU連勝・観戦・保存への接続、ガイド/RULEは未実装。現行本番変更なし、公開禁止。次はデッキ編集および表示アダプター、公開前に全経路統合検査。

## 開発進捗：デッキ編集画面候補
feature/fumblez-pilot-deck HEAD f7b82f0e805847d3aea8d2f11b42775811cfec84。deck-editor.mjs/css/test と隔離 deck-editor-preview.html を追加。初期無料12枚、同じカード連続2タップで追加/除去、1タップで17種の能力説明、全て0、枚数・同名・解放検査、12枚時のみ保存。詳細欄固定高で2回目タップ時の位置ずれを抑える設計。実カードデータで編集モデル12項目のJS検査合格、ブラウザ/Android実機未確認。カード素材は既存のステージ生成asset-indexを参照（リポジトリ直下には存在しない）。隔離プレビューは本戦・CHIP・記録に未接続。保存はコンポーネント内のみ、アカウント永続化・既存SHOP/連勝/対人/観戦への統合未実装。既存本番未変更、公開禁止。次は戦闘表示、演出とAPI統合、ガイド/RULE。

## 開発進捗：戦闘表示部品
feature/fumblez-pilot-deck HEAD b52ee93fc8bdf4a189fbc0936aad6b04f0f97073。deck-view-parts.mjs/css/testを追加。メインと発動中サブ2枚を浅く重ね、控え枚数・山札残数を省スペース表示する部品、SP使用済み・メイン喪失対応、INMAカード単位のカウンター、全画面の機体/全サブ攻撃対象選択とスタンバイ2枚順序付き選択（そのまま可）を作成。表示モデル12検査合格（JS実行）。既存battle-viewへの組み込み、実ブラウザ/Android、SEとアニメーション、APIは未実施。デッキ編集は現在上下各4列、左右2列ずつ独立スクロール案をユーザーに説明したが変更未承認なので未変更。現行本番未変更、公開禁止。

## 最新確定・進捗：カードプールと戦闘表示の接続
ユーザー指定：カードプールの並びは既存パイロット選択画面に合わせる。既存orderedPickerCards/pilotPickerSlots/appendPickerCategoryを共用し、通常12枚・交換5枚を既存順と2列ペア・分類で表示。デッキ本体は上下配置の既存候補を維持、左右配置は未確定。編集13検査合格（JS実行）。feature/fumblez-pilot-deck HEAD ed2bd4e4ad0cc5f8caa029bdb08282e944387c67。deck-battle-view.mjs を既存battle-viewから派生し、デッキスタック・残数・個別INMA・全画面攻撃/スタンバイ選択を接続、選択画面に残り秒数追加。構文検査合格、DOM/実機未検査。ドロー・ロックオン・サブ攻撃/墓地送りの実演出とSE、画面起動/スタイル接続、API/保存/観戦/ガイド/RULE未完成。現行本番未変更、公開禁止。

## 開発進捗：ドロー・ロックオン・排除演出候補
feature/fumblez-pilot-deck HEAD 5c7c24471c96c605eb3fac88a64dd89e820b3e3b。deck-visuals.mjs追加、deck-battle-view/deck-play/deck-view-parts.css/se更新。ドロー1500ms（名前横の山札残数アイコンから裏表回転、中央から束に移動、無効同名は下から消失）、ロックオン4000ms（緑の細い照準がTP機体→対象→中央、カード回転、白発光、ピピピ/ピーSE）、サブへの実攻撃は既存機体・ダイス数別attackStyleを中央の対象カードに向ける、同名排除は追加1600msの中央表示と下辺消失。既存の選択期限・機体攻撃処理は変更なし。4モジュール構文検査・3件の演出段階判定合格。共有山札束はまだ設置せず個別残数アイコンを起点にした候補（盤面の実測確認後に共有束可否を判断）。DOM描画・SE聴感・演出レイヤー/実機・全回帰は未検証。既存本番未変更、公開禁止。次は隔離画面の起動、描画確認、API/保存、ガイド/RULE統合。

## 最新演出調整（ユーザー指定候補）
ドロー2秒、ロックオン3.5秒へ調整。中央で表面を読める時間を約0.9秒確保（30〜75%）、照準の白発光に合わせSE確定を2.73秒に設定。既存の操作時間・変形・態勢・他の演出は変更しない。feature/fumblez-pilot-deck HEAD da4e4fc7b12931d9757e9f20401eaa01140ee6f2。新進行の36検査・構文検査合格。実映像/実機の体感は未確認。本番未変更、公開禁止。

## 開発進捗：新デッキCPU戦の隔離起動ページ
feature/fumblez-pilot-deck HEAD 6564b51f628a8f1da2e7d61703b4b164e6ab5ae3。deck-preview.html/mjs と deck-preview-smoke.test.mjs を追加。既存previewを基にデッキ編集、機体/メイン選択、新フェイズ、戦闘表示、既存BGM/SE、CPU連勝進行、別キーでの端末内保存/中断再開を接続。開発確認専用のため交換5種も解放扱い、CHIP・正式記録・本番には影響なし。実カードデータで2〜6人戦を各1回、計1033フェイズを決定的JSシミュレーション（人間選択も自動生成）し全5試合終了、サブ攻撃2件・振り直し2件、途中JSON保存復元・公開山札秘匿を検査。プレビューJS構文確認済。実ブラウザ描画/実音/Android、中断再開の実操作、既存本番API・対人・観戦・アカウント保存・ガイド/RULE・CI未確認。素材の配信環境に依存、一般公開していない。次は実画面確認と本番接続に向けた回帰検査。

## 開発進捗：初心者ガイド・RULE候補
feature/fumblez-pilot-deck HEAD fde22b10cee2864a460d5bdf9625ed6b257939b0。deck-practice.html/mjs、deck-guide.mjs、deck-rules.html を追加、隔離deck-previewから各入口を接続。既存実戦形式を共用。最初は機体のみ選択可能、機体への通常攻撃結果を経験した後の自分の攻撃でサブを実選択する練習、その後は自由選択。練習内進捗はページ内で保持、時間制限なし、説明停止時に全画面選択を無効化しガイドを前面に表示、勝敗・CHIP・記録に反映なし。RULEにカードの構成、戦闘順、態勢、ダイス、同名排除、SP、勝利条件、デッキ編集・17種能力一覧を掲載。図式は簡易HTML。最新ガイド分岐7検査・構文検査合格。DOM/スマホ実機・素材付き起動・ガイド全操作/説明量の確認は未実施、正式API/対人/観戦/アカウント保存・CI未接続。既存本番未変更、公開禁止。

## 開発進捗：正式サーバー接続の候補
feature/fumblez-pilot-deck HEAD 95ee449e87953db08791faeeb82ab0b17eb25893。server-deck-draft.mjs/versioned-play.mjs追加、cpu-service/pvp-service/spectator-service/remote-client更新。新デッキ付きdraftは認証済み所有権・12枚・同名2枚をサーバーで検証、クライアントからunlocked指定禁止。保存済み検証済draftからエンジン用解放情報を構成。新規デッキ付き対戦はrulesVersion=2、既存進行中の試合や旧draftのみの試合は旧エンジンを維持する互換候補。混在ロビーの旧draftは初期12枚に補完。CPU/PvPの既存保存キー、報酬、ランキング、予想・NICE処理を維持。観戦の新target ID匿名化、サブ順序配列/null通信選択追加。所有権偽装拒否等の純粋JS13検査と構文検査合格。実際のDO/API/旧新混在/観戦匿名化全回帰は未実行。オンラインUIは未接続（旧新renderer振り分け、デッキ編集・正式アカウント永続保存、stage.pyクライアント許可リスト、予想と観戦回帰、実ブラウザが次）。既存旧draftを新版に切り替える最終方針は公開前に検証。現行本番未変更、公開禁止。

## 開発進捗：オンライン画面・アカウントデッキ保存候補
feature/fumblez-pilot-deck HEAD 5a77824899d40ac0568e6a9632e75345c4440a4c。既存オンライン画面にデッキ構築、RULE、新実戦ガイド、rulesVersionによる旧新描画振り分けを接続。SHOPのdeck-read/deck-saveで認証済アカウントのbattleRoyalDeckに保存（CHIPの増減なし）。未保存/不正な既存値は初期12枚、解放権を再検証。保存ボタンはサーバー成功後のみ閉じる、連勝・待機・対人中は編集不可、新規draftに12枚を含める。stage.pyの正式クライアント許可リスト更新（開発previewやサーバー/テストファイルは追加しない）。ユーザーが考案したオース2・INMA2・盾2・ギル2・皇帝2・アーキン1・ファン1は、INMA解放済みの模擬アカウントで保存/再読込を確認しただけで実アカウントは未変更。模擬保存・権限・CHIP不変7検査、JS構文検査合格。旧版保存の次戦移行方針、実DO/API/ブラウザ/Android、観戦/予想と既存機能の回帰、CIは未完了。本番未変更、公開禁止。次は実統合検査と残存の表示不整合修正。

## 開発進捗：旧新エンジン統合回帰
feature/fumblez-pilot-deck HEAD 6cb4d736f7c626be6baf9cb3a02334973d243c4c。versioned-deck-integration.test.mjs追加。実カードと実versioned-play/旧play/新deck-playをJS実行し、ユーザー案（メイン通常ブル、オース2、INMA2、盾2、ギル2、皇帝2、アーキン1、ファン1）で2〜6人各1試合、計972フェイズ、全試合完走、2勝・サブ攻撃1回。機体は検査用に将を仮使用、選択は自動生成で強さの評価ではない。新デッキ正確性、旧保存試合の継続、旧新混在の初期デッキ補完、山札非公開、観戦者選択非公開、JSON往復を確認し30項目合格。アカウント未変更。最新候補へのpush CIは前HEADでは起動なし。Node CI、実DO/API/観戦予想、実ブラウザ/Android未実行、本番未変更・公開禁止。次はAPI統合テストとCIの対象設定、表示回帰、旧連勝の移行方針確認。

## 開発進捗：API統合回帰とCI起動設定
feature/fumblez-pilot-deck HEAD c938083115445f107863966c296ee6405e3b7993。api.test.mjsに新デッキ保存・他アカウント隔離・未解放拒否・CPU中断・混在PvP・予想の観戦後締切・観戦匿名化/山札秘匿・サブ攻撃選択/ロックオンまでの実サービス統合テストを追加。構文確認済、テスト実行結果未確認。既存の非公開・非デプロイ候補回帰 workflow のpush対象に feature/fumblez-pilot-deck を追加（deploy-friendはmain限定のまま）。確認時CI: [{"id":50566687758,"name":"BattleRoyal candidate regression","status":"queued","conclusion":null}]。クルと通常ブルは現行各攻撃+50、クルは双方いずれか1で別ダメージ50、クル2枚＋ブルで常時+150。能力変更なし。次はCI結果取得、失敗修正、実ブラウザ新デッキ経路の検査追加。現行本番未変更、公開禁止。

## 開発進捗：既存回帰合格・新デッキ実ブラウザ検査追加
feature/fumblez-pilot-deck HEAD 71775e6d62af75693c19a3efd06c44bd15db60c4。前回CI 50566687758の結果 [{"name":"worker","status":"completed","conclusion":"success"},{"name":"mobile-preview","status":"completed","conclusion":"success"},{"name":"battle-royal","status":"completed","conclusion":"success"}]。新デッキAPIを含むNode全回帰、Worker dry-run・ローカル実通信の検査は合格。新デッキ専用deck-browser.mjs追加、実Chromiumで320×740・384×853・853×384のカード画像、既存順、2タップ編集、保存再読み込み、戦闘スタック、ドロー、中断再開、横はみ出し・JS例外を確認するテスト。CIでのみ隔離previewページをstage先へコピー（正式配信許可リストは変更なし）。新CI [{"id":50566938752,"status":"in_progress","conclusion":null}]、まだ結果未確認。クル少数振り・盾3個振りというユーザーの運用指摘は仕様変更なし。次は新CI結果と表示修正、新規対人/サブ選択/ガイドのブラウザ検査、旧保存移行。現行本番未変更、公開禁止。

## 開発進捗：サブ選択ブラウザ回帰追加
feature/fumblez-pilot-deck HEAD f0ea184c97eda2d04d8c0cb647ab55c22e0d8d4d。deck-browser.mjsに実DOM選択部品の隔離fixtureを追加、機体+全サブ（控え含む）、メイン非対象、INMA個別4/6・0/6、攻撃5秒/スタンバイ8秒、1枚目の順序表示・2枚確定時のみ送信、順序配列、維持nullを実タップで検査する。構文確認済、ブラウザ実行は未確認。前CI50566938752 [{"name":"worker","status":"completed","conclusion":"success","active":[]},{"name":"mobile-preview","status":"in_progress","conclusion":null,"active":["Existing site guidance browser regression"]},{"name":"battle-royal","status":"completed","conclusion":"success","active":[]}]、最新CI [{"id":50567142172,"status":"in_progress","conclusion":null}]。盾2枚の重複発動は既存仕様のまま。公開前に新画面のCI合格・新ガイド/対人/観戦画面の回帰・実機確認と旧連勝移行を確認する。本番未変更、公開禁止。

## 開発進捗：クルの発動順と相打ちの検証
feature/fumblez-pilot-deck HEAD 10c4bb84e68e778bdddf4b59a056476a04ab2663。既存挙動を変更せず、deck-battle.test.mjsにクル専用12検査を追加し実エンジンJS実行で合格。共通66/666自傷→各パイロット順（TPメイン/サブ1/サブ2→非TP同順）でクル自傷50×自分の6→双方いずれか1で相手50→生存している場合のみダメージ起点回復（各該当能力）。HP0でも相手へのクル効果は発動、通常効果すべて終了後に撃破判定。後順のオース等通常回復は現コードでHP0からも回復し得ることを検証し、ユーザーに明示（未変更）。双方HP0なら2人戦はTP敗北、3〜6人戦は双方−1（下限0）・双方復帰、第三者不変。片方のみなら相手+1/被撃破−1。新規CI合否未確認。前CI50567142172 [{"name":"worker","status":"completed","conclusion":"success"},{"name":"mobile-preview","status":"completed","conclusion":"success"},{"name":"battle-royal","status":"completed","conclusion":"success"}]。本番未変更、公開禁止。

## 最優先・ユーザー確定修正：能力記載順、HP0、逐次撃破点
直前のクルの自傷先行/HP0からオース回復/一律相打ち仕様は誤り。2026-12-20ユーザー指示：同タイミングはカード記載上から処理、HP0から回復不可、クルの効果で相手撃破後に自滅は+1→−1で差引0。feature/fumblez-pilot-deck HEAD 8e4923d0b0ccf66c9340bb66232f26fe4ecd2944。deck-battle.mjsでクルの相手50→ダメージ起点回復→自分6×50へ変更、HP0回復を全般で禁止、致死ダメージにcredit/同時フラグを記録して順番通り勝ち点集計、撃破済み相手へ後発自滅の加点なし。勝ち点3は能力処理終了時判定（途中3から自滅で2なら続行）。66/666の共通自傷による真の双方同時撃破は従来通り。2人戦で時間順のある撃破は最初の撃破を勝利とする候補（ユーザー明示なし、相打ちの既存TP敗北は真の同時のみ維持）。既に発動条件を満たしたダイス効果の継続は変更せず、HP0回復のみ禁止。RULE/クル説明/勝ち点演出（+1/−1の両方を表示）更新。新旧deck-battleテスト計67項目を実JS実行して合格、追加UI構文確認済。CI・実ブラウザ再確認は未完了。現行本番未変更、公開禁止。

## 最優先・追加確定修正：混在出目のファンブルダメージ
ユーザー指摘：166でも先にファンブルダメージ50、6が2個なら50、3個なら100。全出目が6である必要はない。新デッキ専用deckFumbleDamageをdice.mjsに追加、deck-battle.mjsの共通自傷に適用し旧版進行中試合の関数は維持。オースの共通自傷無効、クルの独立自傷、HP0回復禁止、カード記載順と逐次勝ち点は維持。クル相手撃破後自滅の例を開始HP100・相手HP50・166（共通−50→相手−50→自己+50→自己−100）へ修正。新エンジンおよび出目検査計81項目合格。RULEとオース説明更新。HEAD 7845639f66c6b3013f851cd5d4389805ae624d98。CI/実ブラウザ再確認未完、本番未変更・公開禁止。

## 最優先・確定修正：共通ファンブル撃破後の能力停止
ユーザー指示：共通ファンブルダメージで死んだ場合はパイロット効果は発動しない。deck-battle.mjsで双方の共通ダメージ処理（出目変換・オース無効化を先に適用）の直後、どちらかHP0なら即settleし、その後の双方の通常能力・通常攻撃・振り直しを省略。戦闘そのものを終了する解釈で実装。クルの通常能力の相手撃破→回復→自傷順と逐次点は維持。クルHP50/166では共通自傷で撃破、相手への50なし、相手+1/本人−1。盾・クル・INMA等7種の停止、双方同時、1v1、オース無効化、非致死時の通常発動を検査。実JS計103項目合格、RULE更新。候補HEAD 87de7bf95e6cd1bb92a629188c152110f0e2e386。CIと実機再確認未完、現行本番未変更・公開禁止。

## 最優先・確定修正：撃破された本人のみ以降の能力停止
直前の双方一括停止を撤回。ユーザー指示：原因を問わず機体HP0の時点で、その手番のそのプレイヤーの未処理能力のみ発動しない。既発動効果は維持、生存相手の未処理能力は通常順で処理する。共通ファンブル直後の一括settleを削除し、各slot開始時のHP判定・ダメージ発生元HP判定を導入。HP0回復禁止、共通ダメージ同時処理、オース無効化、クル記載順・逐次勝ち点、通常能力処理後いずれか撃破時の通常攻撃/振り直し省略を維持。生存INMA蓄積・ジェイク回復、クル自滅後の後続サブ不発、盾撃破後の相手クル不発、生存側の後発自滅時の点も検証。実JS計117項目合格、RULE更新。HEAD 60daaeb3781f37aa3e17c61e38768b90119c2ae5。CI/実機未確認、現行本番未変更・公開禁止。

## 最優先・確定調整：INMAとクルは本人の出目限定
ユーザー指示：カード原文は双方の出目にも読めるが強すぎるため、INMAは自分の6のみ、クルの直接50ダメージは自分の1のみ。新deck-battleでクルの相手1条件を削除、INMAは既に本人の6のみなので挙動維持。自分の1が複数でもクル1枚につき直接50は1回、同名複数発動は独立。攻撃+50、相手ダメージによる回復、自身6×50自傷、記載順、撃破後本人のみ能力停止、勝ち点処理は維持。本人/相手の出目分離、非TP、複数カードを実JSで検証し全127項目合格。deck-editorの能力説明を更新、カード選択・SHOPにも新版pilotDetailsを渡して旧HUNT説明等を避ける。印刷カード画像と旧版互換のcatalog原文は変更なし。HEAD c4de3bb13e94519d8736f9076f78f52c221dcc06。CI・実画面再確認未完、本番未変更・公開禁止。

## 開発進捗：盾2・クル2の両候補で再回帰
ユーザーは通常ブルをメインにオース2/INMA2/盾2またはクル2/ギル2/皇帝2/アーキン1/ファン1を検討中。確定デッキではなく実アカウント未変更。versioned-deck-integration.test.mjsを両構成対応に更新し、実JSで各2〜6人戦1回、合計10試合・1944フェイズ完走、60検査合格。双方2勝/5戦（将を仮使用・自動選択・同じ乱数系列の少数試行であり優劣判断不可）。旧版互換・観戦秘匿も再検証。HEAD 3b0c406a30a9f793ce32065398c4d9e2baefc371。直前CI50569347553 [{"name":"mobile-preview","status":"in_progress","conclusion":null,"failed":[]},{"name":"battle-royal","status":"completed","conclusion":"success","failed":[]},{"name":"worker","status":"completed","conclusion":"success","failed":[]}]。最新コミットCI未確認、実機未確認。本番未変更、公開禁止。

## 開発進捗：初心者ガイドの撃破説明と実画面回帰
盾2枚の運用は既存仕様維持。deck-guide.mjsで通常攻撃前に撃破が成立した場合、ダイス勝者が攻撃すると誤説明しないよう撃破済み本人の後続能力停止・生存相手の能力処理・通常攻撃省略を説明。分岐3件実JS合格。deck-browser.mjsに実ガイド画面の開始・停止・山札説明・初回機体のみ選択・態勢説明・終了のタップ回帰を追加、構文確認済。実行結果未確認。候補HEAD 00500e3f0c6e3166346033a658c698590b9a58b6。前CI50569573361 [{"name":"mobile-preview","status":"completed","conclusion":"success","failed":[]},{"name":"battle-royal","status":"completed","conclusion":"success","failed":[]},{"name":"worker","status":"completed","conclusion":"success","failed":[]}]。本番未変更、公開禁止。

## 開発進捗：CPUの山札多様化
ユーザーは盾2を残しINMA/クルの2枠を検討中（未確定、アカウント未変更）。deck-play.mjsのCPU専用山札生成を追加。全17種から同名色違い合計2枚制限・12枚を守って生成、CPUは有料パイロットも利用可、プレイヤーの山札秘匿・設定に依存しない。初心者ガイドはCPU初期デッキを維持。100デッキの合法性・多様性と既存進行を含む241検査合格、INMA1/クル1の試験構成で2〜6人各1戦、489フェイズ完走。CPUのサブ選択戦術・攻撃対象のAIは今回未変更。HEAD c35266fe3435f305e7e47e63585bee14604bf53e。直前CI50569828683 [{"name":"worker","status":"completed","conclusion":"success","active":[]},{"name":"mobile-preview","status":"in_progress","conclusion":null,"active":["Deck preview mobile regression (test-only staged pages)"]},{"name":"battle-royal","status":"completed","conclusion":"success","active":[]}]。新CI/実機未確認、本番未変更、公開禁止。

## 開発進捗：CPUのスタンバイ選択改善
HEAD 30a96cd1703150c9afffbcd460f4e8c90f88dc78。CPUが全サブの公開カード情報、自分のINMA蓄積、HP、相手HP、宣言態勢から2枚と順序を選択する簡易評価を追加。蓄積INMA温存、防御時ギル、相手HP100以下で盾2、低HP時回復優先など。未来の出目・相手山札・非公開選択は参照せず、既存CPU確定時点を維持。練習は従来順維持。進行とCPUデッキ検査込み248項目合格。初回検査の順序固定アサーションはセット選択確認へ修正（効果順の新規固定仕様なし）。戦術は開発判断の簡易評価、勝率未評価、CPU攻撃対象AI未変更。ガイド追加済みCI50569828683は全3部門合格、直前CPUデッキCI50570026135 [{"name":"battle-royal","status":"completed","conclusion":"success","active":[]},{"name":"worker","status":"completed","conclusion":"success","active":[]},{"name":"mobile-preview","status":"completed","conclusion":"success","active":[]}]。最新CI・実機未確認、本番未変更、公開禁止。

## 開発進捗：CPUの攻撃対象選択
HEAD 160e5b3458091903802a46d074bbd78477c9b7ef。CPUは低HP・機体撃破見込みを優先し、それ以外で公開場の同名複数・メイン同名・蓄積INMA等の高価値サブを狙う評価を追加。メイン直接指定不可、控えを含む合法サブのみ、隠し山札/相手選択/未来出目は使わない。初心者ガイドは機体攻撃維持。実JS255検査合格、2〜6人各2戦・1664フェイズ完走。ただし自然進行10戦ではCPUサブ攻撃選択0件、専用fixtureで選択を確認したのみ。頻度調整は必要性を実プレイで判断。前回スタンバイCI50570367357 [{"name":"battle-royal","status":"completed","conclusion":"success","active":[]},{"name":"worker","status":"completed","conclusion":"success","active":[]},{"name":"mobile-preview","status":"in_progress","conclusion":null,"active":["Run BR_PREVIEW_ROOT=/tmp/br-staged CHROME_BIN=\"$(command -v google-chrome)\" node fumblez-battleroyal/layout-browser.mjs"]}]。最新CI/Android実機未確認。本番未変更・公開禁止。残りは新版の対人/観戦画面回帰と旧連勝移行、公開前確認。

## 開発進捗：正式対人・観戦・アカウント保存のブラウザ回帰拡張
HEAD a5b8c907e44c0194155735a1b291faa257ac8ca4。サブ攻撃の勝ち点なし・敗北時機体への反撃・反撃でサブ排除なしは維持、CPUサブ攻撃頻度を強制増加しない。spectator-serviceで新撃破イベントのcreditとchanges内IDもseat別名に変換。純粋変換3検査と4モジュール構文検査合格、API投影回帰追加。worker-local/online-browserを更新しローカル実認証・SQLite DO上の新版混在PvP、観戦時新スタック/選択UI非表示、デッキ編集・サーバー保存・再読込・CPU開始draft保持を実ブラウザで検査する構成に変更。新テスト実行結果は未確認。前回CI50570527424 [{"name":"mobile-preview","status":"completed","conclusion":"success","failed":[]},{"name":"battle-royal","status":"completed","conclusion":"success","failed":[]},{"name":"worker","status":"completed","conclusion":"success","failed":[]}]。旧進行中試合と既存連勝保存は維持、旧runの移行判断・最新CI・実機確認・公開が残る。現行本番未変更・公開禁止。

## 開発進捗：旧連勝から新版への安全な移行と実通信fixture修正
前CI50570808618 [{"name":"battle-royal","status":"completed","conclusion":"success"},{"name":"mobile-preview","status":"in_progress","conclusion":null},{"name":"worker","status":"completed","conclusion":"failure"}]。worker-local行115でrulesVersion 1 != 2。原因は旧CPU保存draftがPvP入力draftより優先される既存仕様（新版fixtureなのにCPU開始が旧draft）。fixtureのCPU開始を新版化し、PvP混在/実画面検査を維持。cpu-serviceでは旧CPU試合を途中変更せず報酬確定後next時のみアカウントの合法保存デッキ（なければ初期デッキ）を追加し、旧機体・メイン・配分・連勝数・人数を維持して新版へ移行する。旧runのランキング/CHIPはリセットしない開発判断。旧進行中PvPはそのまま、旧run中のPvPは既存共有draftを維持。メニューに移行案内、API回帰追加。4モジュール構文合格、最新CIの実行結果未確認。候補HEAD e9a440bbb1d89b5d7817a5489a9a9b2d55ff2421、main a37c4c16a3292c009865ecc31ec13ea94d6ee723。本番未変更、最新3job成功前は公開不可。

## 公開直前：実通信検査合格・差分確認
HEAD e9a440bbb1d89b5d7817a5489a9a9b2d55ff2421 のCI50570990760 [{"name":"mobile-preview","status":"in_progress","conclusion":null,"active":["Run BR_PREVIEW_ROOT=/tmp/br-staged CHROME_BIN=\"$(command -v google-chrome)\" node fumblez-battleroyal/layout-browser.mjs"]},{"name":"battle-royal","status":"completed","conclusion":"success","active":[]},{"name":"worker","status":"completed","conclusion":"success","active":[]}]。workerログで新版PvP→メニュー→本人放送→NICE→同一PvP、CPUデッキ保存/再読込・共通セーブ再開、6人認証セッションを確認。main a37c4c16a3292c009865ecc31ec13ea94d6ee723 に対し108コミットahead/behind0、差分42ファイルはBRと候補CIのみ。追加仕様変更なし。最新mobile-previewも合格したらHEADとmainを再取得・比較し、承認済み範囲を非forceでmainへ反映、配信workflowとaccount-smokeを確認する。失敗時は原因を直す。本番未変更、Android実機未確認。

## 本番反映開始：全3部門合格
候補CI50570990760のbattle-royal/worker/mobile-preview全成功を直接確認。main a37c4c16a3292c009865ecc31ec13ea94d6ee723→e9a440bbb1d89b5d7817a5489a9a9b2d55ff2421を期待SHA付き非force fast-forwardで更新成功、再取得一致。42差分はBRと候補CIのみ。FRIEND配信50571376000、Pages配信50571376054を確認。現在のjob状態 [[{"name":"deploy","status":"in_progress","conclusion":null}],[{"name":"deploy","status":"in_progress","conclusion":null}]]。配信完了・account-smokeを確認するまで公開完了と言わない。再push不要。Android実機未確認。

## 本番配信完了・次回アップデート候補
main/feature/fumblez-pilot-deck=e9a440bbb1d89b5d7817a5489a9a9b2d55ff2421。候補CI50570990760全3job成功、FRIEND50571376000 deploy/account-smokeともsuccess、Pages50571376054 deploy successを直接確認。本番配信完了、追加push不要。Android実機でのプレイは未確認。旧進行中対戦は終了後の次戦で新デッキに移行、記録・CHIP維持。ユーザーは次回候補のSNS共有用デッキ画像（機体1、メイン1、サブ12、プレイヤー名を一枚にまとめて端末保存）に賛同。今回は未実装、公開直後の実プレイを優先し別の変更として扱う。

## 緊急修正：本番の新規デッキファイル404
ユーザー実機画像29101/29103で機体/パイロット/ランキング/CHIP未ロード、別ページnot_found。原因はstage.pyには新規12ファイルを追加済みだがfriend-worker.jsの/battleroyal/公開許可正規表現が旧版のままで、online.mjs依存の新版モジュール等を404にしていたこと。従来のブラウザプロキシがstagedディレクトリを直接配信していたため検査をすり抜けた。明示許可に新版HTML/CSS/JSを追加、全HTML同一CSP。server/test/previewは引き続き拒否。実正規表現21検査合格。worker-localで全公開stagedファイルの実Worker応答/内容/CSPと非公開ファイル404を検査、online-browserの資産配信も実Worker経由へ修正。戦闘・アカウント・残高変更なし。候補 5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4、本番 e9a440bbb1d89b5d7817a5489a9a9b2d55ff2421。CI確認後非force反映、配信と実際の新版URL応答確認必須。SNS機能は保留。

## 緊急復旧：修正版main反映済み
候補CI50573166795全3job成功。実Worker経由全公開資産・新版デッキ保存・対人・観戦のブラウザ検査も成功。main e9a440bbb1d89b5d7817a5489a9a9b2d55ff2421から5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4へ期待SHA付き非force fast-forward成功、再取得一致。変更3ファイル。配信run [{"id":50573513795,"name":"Mission05 adaptive goal release gate","status":"in_progress","conclusion":null},{"id":50573513679,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":50573513724,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":50573166795,"name":"BattleRoyal candidate regression","status":"completed","conclusion":"success"}]。本番配信/認証/新規ファイルURLの実応答は未確認、完了を断定しない。再push不要。

## 緊急復旧：本番Worker配信成功・公開資産直接検査追加
FRIEND50573513724 deploy/account-smoke success。Version ID 5ac3c040-f8c5-4e1c-82ba-637ff77e45e2。Pages50573513679の状況 [{"name":"deploy","status":"completed","conclusion":"success"}]。main変更なし。web/実行環境のDNSから公開新版URL直接取得不可のため、独立した検査専用branch verify/br-deck-live-assets-20261220（937fe36a90b5a5f75db3f7cbf55e6464deafcc31）でGitHub runnerから公開15ファイルの200/完全一致と非公開3ファイルの404を読み取り専用で確認するworkflowを追加。配信やアカウント書込なし。run [{"id":50573999355,"name":"Verify live BattleRoyal deck assets","status":"in_progress","conclusion":null}]。結果確認まで実URL検査完了とは言わない。Android実機未確認。

## ガイド改善（実機指摘・態勢を感覚的に）
緊急復旧の本番直接検査50573999355成功、ユーザー実機でガイド起動確認。ユーザー指摘：縦は通常攻撃、横は防御DF、逆さは速攻決着SPと感覚的に教える。初回の態勢説明を向き→防御→SPの短い3ページに変更、HP/勝利条件・ドロー・ダイスなども短い順序に分割。練習再開始時に進捗をリセット。戦闘仕様変更なし。実ブラウザのページ送り・表示切れ検査を更新。候補 171d4c59e2cf003c65598c775bdb5a7487f0eb72、main 5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4、CI [{"id":50574531023,"name":"BattleRoyal candidate regression","status":"in_progress","conclusion":null}]。全検査後に配信する。未公開。

## 実機指摘：機体の隠れ・山札とサブの配置
ユーザー指摘29109。旧DFモードの機体位置に新stackが重なるため、旧版のパイロット位置をstackにも適用し機体優先。勝敗は既存status/ダイスに表示、重複する中央帯と機体を覆う能力captionを除去（能力発動表示・浮上・SE維持）。山札を新規にカード下の独立した裏面＋残数表示へ移動。サブの名前・顔の上部が見える縦ずらし、メイン手前、発動カード浮上維持。スマホ実ブラウザのDF配置と山札位置検査追加。先のガイド改善CI50574531023全合格、今回候補 b00aaf1254270b44aed8d3310e2f28a464e334e2 CI [{"id":50575083547,"status":"in_progress","conclusion":null}]。main 5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4、未公開。ルール・記録変更なし。全検査後の非force配信・実URL確認必須。

## 攻撃演出の旧版復元
ユーザー実機指摘。通常機体攻撃のshowAttackFxを旧battle-view.mjsの関数全文と完全一致に復元、サブ攻撃専用showPilotAttackFxへ分離。攻撃時間・SE・計算は変更なし。パイロット浮上時間も旧版のwindow指定を継承。配置修正候補50575083547はbattle-royal/mobile-preview合格、workerの旧DOM隣接セレクタ（art + who）が山札追加で不一致になり失敗。新DOMの直下whoを検査するよう更新、テスト削除なし。最新候補 95abb42a962c1dc8edc3e15409b7b62d1b18ad6f CI [{"id":50576035946,"status":"in_progress","conclusion":null}]。main 5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4。未公開。

## 攻撃演出の共通化（ユーザー訂正）
機体同士だけでなくパイロットにも旧版と同じ攻撃演出を適用することが必須。別レンダラを撤回、旧showAttackFxの演出部分（ring.dataset.attackStyle以降）を文字列完全一致のまま共通化し、攻撃先の座標と被弾対象だけを差し替える。中央に出るパイロットが攻撃エフェクトより前面にあったためz-indexを11（エフェクト12）に修正、旧被弾揺れをパイロットにも適用。機体HP変動演出をサブ排除に誤適用しない。攻撃時間・SE・戦闘仕様不変。最新候補 298ddcc018651ac910bb28a39549ca71cc296582 CI [{"id":50576173869,"status":"queued","conclusion":null}]。main 5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4、未公開。全検査後に配信。

## サブパイロットの扇形配置・発動時最前面
ユーザー明示指示：2枚のサブを斜め扇形、人数が増えたら少し縮小可、発動したカードは毎回一番上。左右16度、メイン手前、発動したカードのみ中央で正立・最前面、旧浮上時間を維持、5/6人のみ僅かに縮小。機体の攻撃演出・SE・ルール変更なし。実ブラウザで左右角度と3枚それぞれの最前面を検査追加。最新候補 6616a269651504126b34cb86896fd936c7fdfc92 CI [{"id":50576501765,"status":"in_progress","conclusion":null}]、main 5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4。前候補CI50576173869 [{"name":"mobile-preview","status":"completed","conclusion":"success"},{"name":"battle-royal","status":"completed","conclusion":"success"},{"name":"worker","status":"completed","conclusion":"success"}]。未公開。最新候補全検査後のみ非force反映、公開実URL確認。

## 機体を隠さないことの再確認
前候補6616a269651504126b34cb86896fd936c7fdfc92 CI50576501765全3合格。ただしDF時に発動サブのstackが機体より前になる余地を確認したため、機体とパイロットの表示領域を分離（54%/44%・2%間隔）、発動カードはパイロット内最前面、機体を覆わない。実ブラウザ検査を中心座標差から矩形非重複へ強化。攻撃演出・山札・扇形・ガイドの修正は維持、他の変更なし。候補 8b2d83d8bdbfb56a8cebe6adc708a6d1595e2bb6 CI [{"id":50576888729,"status":"queued","conclusion":null}]。未公開、全3合格後に本番反映。

## 全修正の本番反映開始
候補8b2d83d8bdbfb56a8cebe6adc708a6d1595e2bb6 CI50576888729全3job合格。mainを5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4から期待SHA付き非forceで反映、再取得 8b2d83d8bdbfb56a8cebe6adc708a6d1595e2bb6。変更7ファイル、戦闘仕様・記録・残高不変。配信run [{"id":50577147546,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":50577147594,"name":"Deploy website","status":"queued","conclusion":null},{"id":50576888729,"name":"BattleRoyal candidate regression","status":"completed","conclusion":"success"}]。本番配信と実URL応答・Android実機は未確認。再push不要。

## 控えサブの常時表示を省略
8b2d83d8bdbfb56a8cebe6adc708a6d1595e2bb6のFRIEND50577147546 deploy/account-smokeとPages50577147594 deploy成功確認。実URL・実Android未確認。ユーザー追加指示：扇形の2枚以外の控えサブは常時表示しない。控え表示バッジのみ除去、メイン・有効サブ2枚・山札は維持。待機選択・攻撃対象選択では控えも従来通り表示し、カードデータ・ルール・演出不変。ブラウザ検査に3枚目の控え非表示を追加。候補 c51d8717625234b253dbdd7b7e5e9192777edd53 CI [{"id":50577548528,"status":"queued","conclusion":null}]、追加修正は未公開。

## 攻撃対象を表のサブ2枚に限定
ユーザー追加指示。攻撃対象選択時に表示されている先頭2枚のみ直接攻撃可、控え・メイン直接攻撃不可。人間・CPU・サーバー検証・選択UI共通。控えの待機選択と同名一括除去は維持。既存保存対戦の旧選択肢は除外し、既に入力済みで未確定の控え指定のみ機体にフォールバック、確定済み攻撃は維持。ルール・ガイド・検査更新。候補 0ac8ca4bc95a8a0960e5d07bb1ecd04e670228c3 CI [{"id":50577896560,"status":"queued","conclusion":null}]。未公開。

## 攻撃演出の再判断用プレビュー
ユーザー希望：変更した攻撃演出をすべて見てから再判断。通常戦の演出・ルール・報酬は変更せず、練習ページの明示的な `?attack-review=1` だけ比較モード。変更直後5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4と現在8b2d83d8bdbfb56a8cebe6adc708a6d1595e2bb6のshowAttackFx全文を名前のみ変更して比較用に使用、旧パイロットz18と現在z11・被弾揺れの差、実カードとSE。全11機体/形態×3ダイス×2攻撃先を選択/連続再生、停止可能。比較用盤面であり完全な対戦再現ではない。控え攻撃制限CI50577896560は旧仕様のdeck-view-parts.test期待値だけ失敗し修正済み。最新候補 03da8669bc2b2703892b23a78d63b9f7ae4bfb57 CI [{"id":50578876337,"status":"queued","conclusion":null}]。未公開。合格・本番配信後の比較URLは既存練習ページhttps://zaamd-friend.zaamd-support.workers.dev/battleroyal/deck-practice.html?attack-review=1。実URL確認までは未公開と明示。

## ユーザー最終指定：攻撃演出とガイド、選択取消
比較ページは不要との指示で完全撤去（練習の通常動作維持）。ユーザーが一度改悪と呼んだデッキ導入時5a6be8f51b1c5e8e55b57b5b75462bd5b84c14b4のshowAttackFxを全文完全一致で採用、サブ攻撃のz18も当時の値。扇形・機体非重複・山札・発動カード最前面・控え非表示/攻撃不可は維持。STANDBYの1枚目を再タップで解除、2枚目確定は従来通り。ガイドはユーザー例文そのまま「通常の攻撃モードは縦。防御態勢のDFモードは横。速攻決着のSPモードは逆さ。」から説明、DF/SPの意図を簡潔に説明し裏向き制限は別ページ。ダイス判定はユーザー訂正につき変更なし。最新候補 21311dd1f9eefe3077f7e8e96e31f522d82aeaa5 CI [{"id":50579598821,"status":"queued","conclusion":null}]。main 8b2d83d8bdbfb56a8cebe6adc708a6d1595e2bb6。未公開、最新候補合格後に配信。比較ページの開発を再開しない。

## 山札の表示は必ず1個
ユーザー確定：2人戦は盤面下、3〜6人戦は盤面中央に山札の裏面を1個だけ常設。全員のドロー演出は同じ山札から開始。人数分の表示・残数表示は廃止。個別デッキの内部処理・戦闘計算・演出速度は変更なし。前の確定修正全て維持。候補 d2515f873eafac252e7806f5a9fb76ef9f709396 CI50579914591、本番main 8b2d83d8bdbfb56a8cebe6adc708a6d1595e2bb6、未公開。最新候補全3job合格後のみ非force配信。

## 最新修正版の本番配信開始
CI50579914591全3job合格。mainを8b2d83d8bdbfb56a8cebe6adc708a6d1595e2bb6から期待SHA付き非forceで d2515f873eafac252e7806f5a9fb76ef9f709396 へ反映成功、再取得 d2515f873eafac252e7806f5a9fb76ef9f709396。配信run [{"id":50580354349,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":50580354240,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":50579914591,"name":"BattleRoyal candidate regression","status":"completed","conclusion":"success"}]。本番配信完了と実URL・実機はまだ未確認。再push不要。

## ガイドの略称を廃止
ユーザー確定：初心者ガイド全体でメインパイロット、サブパイロットを省略しない。前回本番 d2515f873eafac252e7806f5a9fb76ef9f709396 のFRIEND50580354240 deploy/account-smoke、Pages50580354349 deploy成功確認済み。今回の変更はdeck-guide.mjsのみ、最新候補 d9a21aaf31a3fda6389f9fbbd050ad65b0969aa1 CI50580727446、戦闘検査合格・スマホ/通信検査中。全3job合格後に期待SHA付き非forceで本番反映、配信確認。未公開。

## 初心者ガイドでも通常戦と同じ攻撃選択
ユーザー確定：ガイドのために攻撃対象を強制絞り込みしない。機体と表のサブパイロットを全て通常戦と同じく選べる。初回は機体同士の戦闘を試すよう促し、次は「今度は試しに相手のサブパイロットを攻撃してみよう。」と説明のみ。略称廃止も維持。deck-practiceの選択肢改変を削除、ブラウザ検査も機体とサブの両方確認へ変更。候補 f902d5c492945f3591b820cc5338e1d0a3cdcd24 CI [{"id":50581060637,"status":"queued","conclusion":null}]、main d2515f873eafac252e7806f5a9fb76ef9f709396。未公開。最新候補全検査合格後のみ配信。

## 拡大カードの前を塞がない
ユーザー指示：控え表示不要、機体・パイロット拡大時は他の表示を上に重ねない。控えのDOMは既に削除済み、残存CSSと描画フォールバックも削除。拡大演出中の通常バナー・山札・パイロット上のSPバッジ等を隠し、DF/SPの態勢数値は画像外の説明行へ移動、拡大カードの前面を確保。承認済み攻撃演出・SE・速度は維持。スマホ検査追加。前候補f902d5c492945f3591b820cc5338e1d0a3cdcd24 CI50581060637全3合格。最新候補 97af60f4d9531e1c37f9421558e03c78233e4c5e CI [{"id":50581707018,"status":"in_progress","conclusion":null}]、main d2515f873eafac252e7806f5a9fb76ef9f709396。未公開。最新候補全検査合格後のみ配信。

## 最新修正版の本番反映
CI50581707018全3job合格。mainをd2515f873eafac252e7806f5a9fb76ef9f709396から期待SHA付き非forceで 97af60f4d9531e1c37f9421558e03c78233e4c5e へ反映成功、再取得 97af60f4d9531e1c37f9421558e03c78233e4c5e。ガイド略称廃止・通常戦と同じ攻撃選択・控え非表示・拡大カードの遮蔽防止を含む。配信run [{"id":50581999303,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":50581999350,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":50581707018,"name":"BattleRoyal candidate regression","status":"completed","conclusion":"success"}]。配信完了・実URL・実機は未確認。再push不要。

## 攻撃SEの重厚化
前回本番97af60f4d9531e1c37f9421558e03c78233e4c5eのPages50581999303、FRIEND50581999350 deploy/account-smoke成功確認済み。ユーザー指示で攻撃音の可愛い電子音を抑え、格闘・射撃・ビーム・被弾音を重く調整。se.mjsのみ変更、ノイズ層を追加。音声API模擬試験9種＋非攻撃2種成功、CI50582324808全3job成功。mainへ 5762513e0eeb2b0042cf448ddebd1fe3fbd5da24 を期待SHA付き非force反映成功、再取得 5762513e0eeb2b0042cf448ddebd1fe3fbd5da24。配信run [{"id":50582668074,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":50582667985,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":50582324808,"name":"BattleRoyal candidate regression","status":"completed","conclusion":"success"}]。配信完了、実機での聴感は未確認。再push不要。

## 攻撃SEの本番配信完了
main 5762513e0eeb2b0042cf448ddebd1fe3fbd5da24、Pages50582668074、FRIEND50582667985 deploy/account-smoke全成功確認。実機での聴感は未確認。再push不要。

## 被弾とパイロット消滅演出の修正
ユーザー指摘：DF被弾で斜め下に滑る、パイロット被弾・消滅が速すぎる、以前確定した下からゆっくり消える演出が必要。原因はDF位置指定translateを既存被弾shakeが上書き、消滅は行全体のclipと短時間。DF専用shakeで中心位置維持、パイロット攻撃段階を従来より1200ms延長、消滅3200ms（最初960ms表示、その後約2.08秒かけ各カード下端から上へclip）、旧保存結果は1600msで互換。戦闘ルール・通常攻撃時間・SEは変更しない。新候補 48aa44dc5871fa544f6446e69cc8b7771aae49ce CI [{"id":50584269412,"status":"queued","conclusion":null}]、main 5762513e0eeb2b0042cf448ddebd1fe3fbd5da24。検査中・未公開。全3job合格後のみ非forceで本番反映、配信確認。

## 被弾・消滅演出の本番反映
CI50584269412全3job合格。mainを5762513e0eeb2b0042cf448ddebd1fe3fbd5da24から期待SHA付き非forceで 48aa44dc5871fa544f6446e69cc8b7771aae49ce へ反映成功、再取得 48aa44dc5871fa544f6446e69cc8b7771aae49ce。配信run [{"id":50584942760,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null},{"id":50584942745,"name":"Deploy website","status":"in_progress","conclusion":null},{"id":50584269412,"name":"BattleRoyal candidate regression","status":"completed","conclusion":"success"}]。配信完了・実機での見え方は未確認。再push不要。

## 被弾・消滅演出の本番配信完了
main 48aa44dc5871fa544f6446e69cc8b7771aae49ce、Pages50584942745、FRIEND50584942760 deploy/account-smoke全成功確認。実機での見え方は未確認。再push不要。
