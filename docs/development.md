# 開発者向け情報（doe-calc）

利用者向けの説明は [README.md](../README.md) にあります。

## ファイル構成

```
index.html             画面（スタイルを含む）。日本語版。解説は docs/explanation.md から埋め込む
en/index.html          英語版の画面。tools/make-en.js が index.html・i18n/en.json・i18n/explanation.en.html から作る（手で直さない）
i18n/en.json           英語の訳（日本語の文 → 英語の文の辞書）
i18n/explanation.en.html 英語の解説（tools/build.py が docs/explanation.en.md から作る）
js/i18n.js             画面の文を <html lang> に合わせて訳す I18N.t() と、計算のファイルが作る文を訳す I18N.msg()
js/i18n-en.js          英語の辞書（window.I18N_EN）。tools/make-en.js が作る（手で直さない）
js/doe.js              計算（直交表・割り付け・SN比・分散分析・プール・推定）。Node でも読み込み可
js/doechart.js         要因効果図・交互作用図（SVG）
js/stats.js            分布関数（cpk-calc・logit-calc と同じファイル）
js/table.js            入力表（キー操作・複数セルの貼り付け。logit-calc と同じファイル）
js/charts.js           目盛り・色の置き換え・PNG 保存（cpk-calc と同じファイル）
js/app.js              画面処理
sw.js                  オフライン用のキャッシュ処理（Service Worker）
manifest.webmanifest   アプリとして追加するための設定
en/manifest.webmanifest 英語版をアプリとして追加するための設定。tools/make-en.js が manifest.webmanifest と i18n/en.json から作る（手で直さない）
icons/                 アプリアイコン（tools/make_icons.py で作成）
og.png / og-en.png     SNS 用の画像（tools/make_og.py で作成。英語は --en）
docs/explanation.md    「解説」タブの原稿
docs/explanation.en.md 英語版の「解説」タブ（Methods）の原稿
README.en.md           英語の README
docs/screenshots/      README 用のスクリーンショット（tools/screenshots.py で撮影）
tools/build.py         解説を index.html に埋め込み、英語の解説 i18n/explanation.en.html を作る
tools/make-en.js       英語版（en/index.html・en/manifest.webmanifest・js/i18n-en.js）を作る
tools/i18n-scan.js     JS の日本語の文を集める（テストと make-en が使う）
tools/check-en.js      日本語版と英語版の画面をブラウザで比べる（Playwright）
tests/                 テスト（下記）
.github/workflows/     push 時の自動テスト
docs/development.md    この文書
```

## 更新して公開するとき

- 解説を直すときは `docs/explanation.md` を編集し、`python tools/build.py`（Python 3.11 以上で `pip install markdown`）で index.html に埋め込んでください。埋め込み忘れは CI で検出します
- `js/stats.js`・`js/table.js`・`js/charts.js` はほかのツールと共通です。直すときは両方に反映してください
- 解説や画面の文を直したら、英語版も作り直してください（下の「英語版」）
- GitHub Pages は main ブランチのルートを公開しています

## 英語版

- 英語版は `en/`（https://kotaooka.github.io/doe-calc/en/）。ブラウザの言語では切り替えず、ヘッダーの English / 日本語 のリンクで行き来する。入力（`doe-calc-v1`）と表示切替の保存は日本語版と共通
- 画面の文を変えたら、`i18n/en.json` に訳を足して `node tools/make-en.js` を実行する。訳が無い文があると、一覧を出して終了コード 1 で止まる
- 解説を直したら `docs/explanation.en.md` も直し、`python tools/build.py` → `node tools/make-en.js` の順に実行する
- `js/app.js`・`js/doechart.js`・`js/table.js` の画面の文は `t('日本語の文')` で囲む。値は `t('因子{0}', n)` のように `{0}` で差し込む（テンプレート文字列に日本語を直接書かない）。並べるときの「・」は `t('{0}・{1}', a, b)`（英語は `, `）
- `js/doe.js` は日本語の文をそのまま作る（エラー・注意・指標の名前・直交表の説明）。画面に出すときに `I18N.msg()` で訳す。辞書の見出しはテンプレート文字列の `${…}` を `{0}`・`{1}`… にした形で、`msg()` はそれを型にして値を取り出す（「3・7」のように「・」で並べた値は 1 つずつ訳して並べ直す）
- `js/stats.js` の日本語の文（工程能力・管理図）はこのツールの画面に出ないので訳していない
- 利用者が入れた因子名・水準・単位・特性値の名前、読み込む JSON の中身は訳さない。サンプルのボタンが入れる計画（因子名・水準など）は画面の言語で入れる
- 英語は数値と単位の間を空け（`10 %`・`6 dB`）、生成のときに改行しない空白（U+00A0）に置き換える
- `node tests/test.js` が、訳の漏れ・使っていない訳・生成したファイルの食い違い・英語版に残った日本語・`{0}` の不一致・`msg()` の訳を確かめる
- 画面の動作は `node tools/check-en.js`（Playwright）で確かめる。日本語版と英語版に同じ操作（特性・直交表・データの取り方の切り替え、因子・交互作用の追加、割り付けられない組み合わせ、サンプル、指標・プール・条件の切り替え、確認実験、空欄・数値でない値）をして数値が一致すること、そのたびに英語版に日本語が残らないこと、読み込めない JSON のトースト、言語のリンク。また、JS を 400 ms 遅らせて開いたときの画面のずれ（CLS）が日英 × 390・1280 px で 0.02 以下であることと、HTML に書いた最初の表示が JS の入れる中身と同じであること（「実装のメモ」の「最初の表示」）

## テスト

```
node tests/test.js                 # 不一致があれば終了コード 1
python tests/make_reference.py     # 参照値 tests/reference.json を作り直す（numpy・scipy・pandas・statsmodels）
```

- 参照値は js/doe.js と別の方法で計算しています（README の「計算の検証」）
- テストが計算の誤りを検出できることは、式を一部変えて失敗することで確かめています（望目タイプIの SN比、擬水準の水準の置き換え、t の分位点、予測区間、寄与率、交互作用の平方和）

## 実装のメモ

- **直交表**：L4・L8・L16 は、列 j の値を「j の 2 進数で立っているビットに対応する基本列の和（mod 2）」で作ります。基本列 2^i は行番号の上位から i 番目のビットです。これで田口の標準形と同じ列の並びになり、列 a と列 b の交互作用は列 a XOR b に現れます。L9 は列3 = a + b、列4 = 2a + b（mod 3）。L12・L18 は教科書の表をそのまま持っています（L18 は MIT OpenCourseWare 16.881 の資料と一致することを確認済み。L12 は直交性と、どの 2 列でも値が決まる列がないことをテストで確認）
- **交互作用の列**：列 i・j の水準の組で値が決まる列を、表から直接求めています（2 水準は XOR の 1 列、L9 は残りの 2 列、L12 はなし、L18 は列2・列4・列5 の組だけが互いに決まる：0 始まりの水準で列5 = 列2 + 列4 mod 3）。L18 の列1×列2 だけは、列を使わずに求まる交互作用として扱います（自由度 2。ほかの列と直交）
- **自動割り付け**：列を指定した因子 → 交互作用に関わる因子（多い順）→ 残りの順に、列の候補（本来の水準数の列を先、擬水準を後）を深さ優先で試し、交互作用の列がほかと重ならない最初の解を返します（20 万手で打ち切り）
- **擬水準**：列の水準3 を指定した水準（`dup`）に置き換えます。自由度は 1 で、列との差の 1 自由度は誤差に入ります
- **平方和**：主効果は水準ごとの Σ T²/n − CT、交互作用はセル（2 因子の水準の組）の平方和から両方の主効果を引いた値。直交表なので、これが最小二乗法の Type II の平方和と一致します。誤差は合計から割り付けた項を引いた残りです（空き列・擬水準の差・L18 の列1×列2 を割り付けないときの 2 自由度を含む）
- **解析の単位**：繰り返しのデータの平均は全データ（N × k 個）で、それ以外（調合した誤差因子の平均、標準偏差・SN比・感度）は実験ごとの値（N 個）で分析します
- **プールの候補**：誤差の自由度が 0 なら V の小さい半分（切り捨て）を先にプールし、そのあと F < 2 の項を V の小さい順に 1 つずつ加えます。交互作用を残すなら、その主効果のプールは外します。すべてプールになるときは V が最大の項を残します
- **推定**：プールしていない項（交互作用があればその主効果も）を処理対比のダミー変数にして最小二乗法で当てはめ、推定値 xᵀβ、分散 Vp·xᵀ(XᵀX)⁻¹x を計算します。有効反復数は 1 / xᵀ(XᵀX)⁻¹x。予測区間は分散に Vp / m を足します
- **最適条件の初期値**：推定に使う因子の水準の組み合わせを総当たり（5 万通りまで）し、SN比（なければ平均）の推定値が最も良い組み合わせを選びます。推定に使わない因子は水準ごとの平均で選びます
- **最初の表示**：JS が届く前から最終の高さを取り、開いた直後に画面がずれないようにしています。`index.html` の計画タブの `#arraySel`・`#charHint`・`#outerSeg`・`#outerHint`・`#outerNames`・`#facBody`・`#interList`・`#asgLog`・`#colBody`・`#orderHint`・`#orderTbl` には、保存した入力が無いときに JS が入れる中身をそのまま書いてあり（特性の種類・直交表・データ数の既定の値も選んだ状態にしてある）、JS は同じ中身で置き換えます。画面の出し方や既定の値を変えたら、保存した入力を消して開いたページのこれらの要素を `index.html` に写し、新しい日本語の文を `i18n/en.json` に足してください（違っていれば `node tools/check-en.js` が知らせます）
- **入力の保存**：ブラウザの localStorage（キー `doe-calc-v1`）に計画・データ・設定を保存します。割り付け・特性の種類・データの取り方が変わったら、プールの指定と条件の選択を初期化します

## ツールの使い方

### `tools/screenshots.py`

- README 用のスクリーンショットを撮り直す（docs/screenshots/ に保存）
- Python 3.11 以上。スクリプトが一時的な HTTP サーバーを自分で立ててページを開くので、別のウィンドウで `http.server` を起動しなくてよい

```
pip install playwright && python -m playwright install chromium
npm pack @fontsource/biz-udpgothic @fontsource/ibm-plex-mono  → 展開した 2 つのフォルダを 1 つのフォルダ（FONT_DIR）に置く
python tools/screenshots.py FONT_DIR      # 英語版の en-*.png も撮る
```

- 画面と同じ字体（BIZ UDPGothic・IBM Plex Mono）で撮るため、Google Fonts への要求を FONT_DIR のフォントで返し、読み込めたことを確かめてから撮る（読めていなければ止まる）
- ファイルの先頭（サーバー・字体の差し替え）は QC Workbench の全ツールで共通。qc-workbench-new-tool の `references/images.md` にそろえる

### `tools/make_og.py`

- SNS 共有用の画像 og.png（1200×630）を作る。ツール名・説明・札を変えたら作り直す
- Python 3.11 以上と Pillow（`pip install pillow`）。字体は BIZ UDPゴシック（Google Fonts の `BIZUDPGothic-Regular.ttf`・`BIZUDPGothic-Bold.ttf`）

```
python tools/make_og.py [TTF のフォルダ]   （省略時は C:\Windows\Fonts と ~/.fonts を探す）
python tools/make_og.py --en [TTF のフォルダ]   # og-en.png
```

- 直すのは上の「ツールごとに変えるところ」（名前・説明・札・右の図）だけ。下の共通部分は qc-workbench-new-tool の `references/images.md`（見本は cpk-calc）と同じに保つ

## コードの根拠（規格・資料）

コードの各所が依っている規格・表・資料です。`` の中は、その根拠を使っている宣言です。

### `js/doe.js`

- `function twoLevel(k) {`：直交表（田口の標準形の列の並び）
- `function canPlace(a, f, c) {`：戻り値 = { ok, cols: [因子ごとの列], pseudo: [因子ごとに擬水準か], inter: [{ a, b, cols, hidden }], errors, warnings, table }

### `js/stats.js`

- `const FACTORS = {`：工程能力指数（AIAG SPC マニュアルの定義）
- `const FACTORS = {`：管理図係数（AIAG / ASTM E2587）。n: [A2, A3, D3, D4, B3, B4, c4, d2]
- `const RULES = {`：管理図の異常判定ルール（JIS Z 9020-2 / ISO 7870-2 の 8 つのルール。Nelson のルールと同じ）

### `js/table.js`

- `(function (root) {`：MsaTable.create(container, opts)
