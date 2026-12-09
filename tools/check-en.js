// 英語版の画面の確認（Playwright）。node tools/check-en.js
// 日本語版と英語版で同じ操作をして、結果の数値が一致することと、英語版に日本語が残らないことを確かめる
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { JA } = require('./make-en');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// 数値の欄（td.num・順序表の順番・入力欄の値）から数を順に取り出す
async function numbers(page) {
  return page.evaluate(() => {
    const cells = [...document.querySelectorAll('#colBody td.num, #orderTbl td.num, #orderTbl td.run, #out td.num, #grid input, #kIn, #arraySel, #charSel')]
      .filter(el => el.offsetParent !== null || el.tagName === 'SELECT')
      .map(el => (el.tagName === 'INPUT' || el.tagName === 'SELECT' ? el.value : el.textContent));
    return cells.join(' | ').match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/g) || [];
  });
}

async function leftovers(page) {
  return page.evaluate(re => {
    const ja = new RegExp(re);
    const out = [];
    const text = document.body.innerText.replace('日本語', '');
    text.split('\n').forEach(l => { if (ja.test(l)) out.push(l); });
    document.querySelectorAll('[aria-label],[title],[placeholder],[alt],optgroup[label]').forEach(el => {
      for (const a of ['aria-label', 'title', 'placeholder', 'alt', 'label']) { const v = el.getAttribute(a); if (v && ja.test(v)) out.push(`${a}=${v}`); }
    });
    document.querySelectorAll('option').forEach(o => { if (ja.test(o.textContent)) out.push(o.textContent); });
    document.querySelectorAll('svg text').forEach(t => { if (ja.test(t.textContent)) out.push('svg: ' + t.textContent); });
    document.querySelectorAll('[data-name]').forEach(b => { if (ja.test(b.dataset.name)) out.push('data-name=' + b.dataset.name); });
    if (ja.test(document.title)) out.push(document.title);
    return [...new Set(out)];
  }, JA.source);
}

const tab = name => p => p.click(`nav.tabs button[data-tab="${name}"]`);
const click = sel => p => p.click(sel);
const select = (sel, v) => p => p.selectOption(sel, v);
const fill = (sel, v) => async p => { await p.fill(sel, v); await p.dispatchEvent(sel, 'input'); };
const cell = (r, c, v) => fill(`#grid input[data-r="${r}"][data-c="${c}"]`, v);
const facCol = (i, v) => select(`#facBody select[data-f="${i}"][data-k="col"]`, v);
const facLev = (i, v) => select(`#facBody select[data-f="${i}"][data-k="nlev"]`, v);
const STEPS = [
  ['計画の初期状態', tab('plan')],
  ['特性：望小', select('#charSel', 'smaller')], ['特性：望大', select('#charSel', 'larger')], ['特性：望目II', select('#charSel', 'nominal2')],
  ['L4', select('#arraySel', 'L4')], ['L9', select('#arraySel', 'L9')], ['L12', select('#arraySel', 'L12')], ['L16', select('#arraySel', 'L16')], ['L18', select('#arraySel', 'L18')],
  ['誤差因子の調合', click('#outerSeg button[data-v="noise"]')], ['データ数 3', fill('#kIn', '3')], ['繰り返し', click('#outerSeg button[data-v="repeat"]')],
  ['因子を追加', click('#addFac')], ['交互作用を追加', click('#addInter')], ['2水準にする（擬水準）', facLev(1, '2')],
  ['L8', select('#arraySel', 'L8')], ['交互作用を追加（2つ目）', click('#addInter')], ['割り付けられない組み合わせ', async p => { for (let i = 0; i < 4; i++) await p.click('#addInter'); }],
  ['L12 で交互作用', select('#arraySel', 'L12')], ['列を指定（重なり）', async p => { await select('#arraySel', 'L8')(p); await facCol(0, '1')(p); await facCol(1, '1')(p); }],
  ['列を指定（交絡）', async p => { await facCol(1, '3')(p); }], ['順番を並べ替え', click('#shuffleBtn')],
  ['解析：サンプル L18', async p => { await tab('analysis')(p); await p.click('#sampleTaguchi'); }],
  ['指標：平均', click('#metricSeg button[data-metric="mean"]')], ['指標：標準偏差', click('#metricSeg button[data-metric="sd"]')], ['指標：感度', click('#metricSeg button[data-metric="sens"]')],
  ['指標：SN比', click('#metricSeg button[data-metric="sn"]')], ['有意水準 0.1', fill('#alphaIn', '0.1')], ['プールを外す', click('#out input[data-pool]:checked')], ['候補に戻す', click('#poolReset')],
  ['最適条件を変える', select('#out select[data-cond="opt"][data-i="0"]', '1')], ['最適条件を選び直す', click('#optReset')],
  ['確認実験（最適）', async p => { await fill('#conf-opt-0', '49.9')(p); await fill('#conf-opt-1', '50.1')(p); }],
  ['確認実験（現行）', async p => { await fill('#conf-cur-0', '49.7')(p); await fill('#conf-cur-1', '50.3')(p); }], ['許容幅', fill('#tolIn', '50')],
  ['空欄', cell(2, 0, '')], ['数値でない値', cell(2, 0, 'abc')],
  ['サンプル L8・交互作用', click('#sampleInter')], ['指標：SN比（望大）', click('#metricSeg button[data-metric="sn"]')], ['指標：標準偏差（推定が 0 以下）', click('#metricSeg button[data-metric="sd"]')],
  ['望目I に 0 以下の値', async p => { await tab('plan')(p); await select('#charSel', 'nominal1')(p); await tab('analysis')(p); await cell(0, 0, '-5')(p); }],
  ['望目I で SN比', click('#metricSeg button[data-metric="sn"]')],
  ['データを消す', click('#clearData')],
];

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const problems = [];
  const dialogs = [];
  const open = async url => {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${url}: ${m.text()}`); });
    page.on('dialog', d => { if (url) dialogs.push(d.message()); d.accept(); });
    await page.goto(base + url);
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + url);
    return page;
  };
  const ja = await open(''), en = await open('en/');
  let compared = 0, steps = 0;
  for (const [name, act] of STEPS) {
    for (const p of [ja, en]) { await act(p); await p.waitForTimeout(700); }
    const a = await numbers(ja), b = await numbers(en);
    if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`数値が違う（${name}）\n  ja ${a.join(' ')}\n  en ${b.join(' ')}`);
    compared += a.length; steps++;
    const left = await leftovers(en);
    if (left.length) problems.push(`英語版に日本語が残る（${name}）: ${left.join(' | ')}`);
  }
  // 読み込めないファイル（エラーの文を訳す）
  for (const [file, body] of [['bad.json', 'not json'], ['other.json', '{"app":"x"}'], ['array.json', '{"app":"doe-calc","factors":[],"array":"L99"}']]) {
    await en.setInputFiles('#loadJson', { name: file, mimeType: 'application/json', buffer: Buffer.from(body) });
    await en.waitForTimeout(300);
    const toast = await en.textContent('#toast');
    if (JA.test(toast) || !/Could not load/.test(toast)) problems.push(`読み込めないファイルのトースト（${file}）: ${toast}`);
  }
  for (const b of ['#themeBtn', '#themeBtn', '#themeBtn', 'nav.tabs button[data-tab="explain"]']) {
    await en.click(b);
    const left = await leftovers(en);
    if (left.length) problems.push(`英語版に日本語が残る（${b} の後）: ${left.join(' | ')}`);
  }
  dialogs.filter(d => JA.test(d)).forEach(d => problems.push('確認の文に日本語: ' + d));
  const link = await en.evaluate(() => { const a = document.querySelector('a.lang'); return [a.getAttribute('href'), a.textContent, document.querySelector('a.home').getAttribute('href')]; });
  if (link[0] !== '../' || link[1] !== '日本語' || link[2] !== 'https://kotaooka.github.io/qc-workbench/en/') problems.push('言語のリンクが違う: ' + link);
  const jlink = await ja.evaluate(() => { const a = document.querySelector('a.lang'); return [a.getAttribute('href'), a.textContent]; });
  if (jlink[0] !== 'en/' || jlink[1] !== 'English') problems.push('日本語版の言語のリンクが違う: ' + jlink);
  const LATE = ['#arraySel', '#charHint', '#outerSeg', '#outerHint', '#outerNames', '#facBody', '#interList', '#asgLog', '#colBody', '#orderHint', '#orderTbl'];
  let shifts = 0;
  for (const lang of ['', 'en/']) {
    const fresh = fs.readFileSync(path.join(ROOT, lang, 'index.html'), 'utf8');
    for (const width of [390, 1280]) {
      const c2 = await browser.newContext({ serviceWorkers: 'block', viewport: { width, height: 800 } });
      await c2.route(/\.js$/, async r => { await new Promise(z => setTimeout(z, 400)); await r.continue(); });
      await c2.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
      const pg = await c2.newPage();
      await pg.goto(base + lang, { waitUntil: 'networkidle' });
      await pg.waitForTimeout(500);
      const r = await pg.evaluate(([html, sels]) => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const norm = s => s.replace(/ selected(="")?/g, '');
        const vals = ['#charSel', '#arraySel', '#kIn'].map(s => [s, doc.querySelector(s).value, document.querySelector(s).value]).filter(([, a, b]) => a !== b);
        return { cls: window.__cls, vals, diff: sels.filter(s => norm(doc.querySelector(s).outerHTML) !== norm(document.querySelector(s).outerHTML)) };
      }, [fresh, LATE]);
      if (r.cls > 0.02) problems.push(`開いた直後に画面がずれる（${lang || 'ja/'} ${width}px、JS を 400 ms 遅らせて CLS ${r.cls.toFixed(3)}）`);
      if (width === 1280 && r.diff.length) problems.push(`HTML に書いた最初の表示が、スクリプトが入れる中身と違う（${lang || 'ja/'}）: ${r.diff.join(' ')}`);
      if (width === 1280 && r.vals.length) problems.push(`HTML で選んだ既定の値が、スクリプトの既定と違う（${lang || 'ja/'}）: ${r.vals.map(v => v.join(' ')).join('、')}`);
      shifts++;
      await c2.close();
    }
  }
  await browser.close();
  srv.close();
  errors.forEach(e => problems.push('コンソールのエラー ' + e));
  console.log(`日英の比較 ${steps} 通りの操作、数値 ${compared} 個、開いた直後のずれの確認 ${shifts} 回`);
  if (problems.length) { problems.forEach(p => console.log('✕ ' + p)); process.exit(1); }
  console.log('問題なし');
})();
