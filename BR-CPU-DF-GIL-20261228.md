# 2026-12-28 高DFボス・全CPUギル整合
本人指示：DF100以上のボスはATよりDF優先、ギル込みでもHP50を守れない場合AT可、SPも選択肢、全CPUはギルをサブパイロットに選ぶならDF。
候補558188ad472ee06cdf1819214f883a102fa242cd、feat/fumblez-eleven-stage-challenge、main e350927feb2e787c3ae91eaa5dd56137e9e88b58からahead1/behind0。CI52193782621 stages成功、public-worker/isolated-worker検査中。一般公開前。
現行新ルールの素DF100以上のボスは基本DF、HP<=50かつ見えているギル最大加算でも相手の最低通常攻撃を生存不可ならAT可（相手未宣言はAT仮定、クリティカル/バーンは別）。SP合法時はDF/ATとSPで適合サブペアを別々に予測、既存10ポイント差基準、低DF/SPピンチ優先は維持（ギル不可避ならDF優先）。全CPUのモード決定時にギルなしの合法サブ2枚が不可能ならDF、AT/SPならギル以外のみ選ぶ。既に宣言済みの旧保存ターンは遡って変更しない。
変更はdeck-play.mjsとテスト2ファイル。ガイド/セリフ、ドロー、乱数、カード性能、報酬、演出未変更。本人実機未確認。次：最新CI全結果確認、失敗修正、公開承認を尊重。HANDOVER.mdが巨大（取得文字数1090382）のため履歴を破壊しないよう別ファイル記録。

## 正式配信開始
本人「OKつづけて」。候補CI52193782621のstages（356/356）・isolated-worker・public-worker全成功、mainからahead1/behind0、承認範囲3ファイル確認し非強制更新成功、main照合558188ad472ee06cdf1819214f883a102fa242cd。正式配信: [{"id":52194170706,"name":"Deploy website","status":"in_progress","conclusion":null,"head_sha":"558188ad472ee06cdf1819214f883a102fa242cd"},{"id":52194170591,"name":"Deploy FRIEND Worker","status":"in_progress","conclusion":null,"head_sha":"558188ad472ee06cdf1819214f883a102fa242cd"}]。一般公開前。次：正式Worker deploy/account-smoke、Pages deploy対象SHA成功確認、公開完了を記録。本人実機は未確認。追加変更なし。

## 一般公開完了
2026-12-28、対象558188ad472ee06cdf1819214f883a102fa242cd。正式Worker52194170591 deploy/account-smoke成功（09:24:54 JST Worker version c688a642-edde-4e49-bdc0-803dfbdead69、09:25:18 JST account-smoke成功）。正式Pages52194170706 deploy成功、対象SHAおよびReported success確認。一般公開完了。本人実機未確認。既に宣言済みの旧保存ターンは変更しない。本人は新規1面から11面を試遊後、納得できればYouTube実況者募集へ進む意向。募集は未投稿。
