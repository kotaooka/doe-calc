# 開発者向け情報（doe-calc）

利用者向けの説明は [README.md](../README.md) にあります。

## ファイル構成

```
index.html             画面（スタイルを含む）。解説は docs/explanation.md から埋め込む
js/doe.js              計算（直交表・割り付け・SN比・分散分析・プール・推定）。Node でも読み込み可
js/doechart.js         要因効果図・交互作用図（SVG）
js/stats.js            分布関数（cpk-calc・logit-calc と同じファイル）
js/table.js            入力表（キー操作・複数セルの貼り付け。logit-calc と同じファイル）
js/charts.js           目盛り・色の置き換え・PNG 保存（cpk-calc と同じファイル）
js/app.js              画面処理
sw.js                  オフライン用のキャッシュ処理（Service Worker）
manifest.webmanifest   アプリとして追加するための設定
icons/                 アプリアイコン（tools/make_icons.py で作成）
og.png                 SNS 用の画像（tools/make_og.py で作成）
docs/explanation.md    「解説」タブの原稿
docs/screenshots/      README 用のスクリーンショット（tools/screenshots.py で撮影）
tools/build.py         解説を index.html に埋め込む
tests/                 テスト（下記）
.github/workflows/     push 時の自動テスト
docs/development.md    この文書
```

## 更新して公開するとき

- 解説を直すときは `docs/explanation.md` を編集し、`python tools/build.py`（Python 3.11 以上で `pip install markdown`）で index.html に埋め込んでください。埋め込み忘れは CI で検出します
- `js/stats.js`・`js/table.js`・`js/charts.js` はほかのツールと共通です。直すときは両方に反映してください
- GitHub Pages は main ブランチのルートを公開しています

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
- **入力の保存**：ブラウザの localStorage（キー `doe-calc-v1`）に計画・データ・設定を保存します。割り付け・特性の種類・データの取り方が変わったら、プールの指定と条件の選択を初期化します

## ツールの使い方

### `tools/screenshots.py`

- README 用のスクリーンショットを撮り直す（docs/screenshots/ に保存）
- Python 3.11 以上。スクリプトが一時的な HTTP サーバーを自分で立ててページを開くので、別のウィンドウで `http.server` を起動しなくてよい

```
pip install playwright && python -m playwright install chromium
npm pack @fontsource/biz-udpgothic @fontsource/ibm-plex-mono  → 展開した 2 つのフォルダを 1 つのフォルダ（FONT_DIR）に置く
python tools/screenshots.py FONT_DIR
```

- 画面と同じ字体（BIZ UDPGothic・IBM Plex Mono）で撮るため、Google Fonts への要求を FONT_DIR のフォントで返し、読み込めたことを確かめてから撮る（読めていなければ止まる）
- ファイルの先頭（サーバー・字体の差し替え）は QC Workbench の全ツールで共通。qc-workbench-new-tool の `references/images.md` にそろえる

### `tools/make_og.py`

- SNS 共有用の画像 og.png（1200×630）を作る。ツール名・説明・札を変えたら作り直す
- Python 3.11 以上と Pillow（`pip install pillow`）。字体は BIZ UDPゴシック（Google Fonts の `BIZUDPGothic-Regular.ttf`・`BIZUDPGothic-Bold.ttf`）

```
python tools/make_og.py [TTF のフォルダ]   （省略時は C:\Windows\Fonts と ~/.fonts を探す）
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
