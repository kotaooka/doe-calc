(function () {
  'use strict';
  const D = window.DoeCalc, C = window.CpkCharts, G = window.DoeCharts, T = window.MsaTable;
  const { t, msg } = window.I18N;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const num = D.toNum;

  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(() => { el.hidden = true; }, 2800);
  }
  const sig = (v, n = 4) => v == null || !Number.isFinite(v) ? '―' : (Math.abs(v) < 1e-12 ? '0' : String(Number(v.toPrecision(n))));
  const fix = (v, d = 2) => v == null || !Number.isFinite(v) ? '―' : v.toFixed(d);
  const pval = p => p == null || !Number.isFinite(p) ? '―' : p < 0.0001 ? '< 0.0001' : p.toFixed(4);
  const pctv = v => v == null || !Number.isFinite(v) ? '―' : t('{0}%', (100 * v).toFixed(1));
  const range = (a, b) => t('{0} 〜 {1}', a, b);
  const paren = s => t('（{0}）', s);
  const list = a => a.reduce((x, y) => t('{0}・{1}', x, y));
  function download(data, name, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const stamp = () => { const d = new Date(), p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; };
  const debounce = (f, ms = 300) => { let h; return () => { clearTimeout(h); h = setTimeout(f, ms); }; };
  const safeName = s => String(s || '').replace(/[\\/:*?"<>|]/g, '_').trim();

  const KEY = 'doe-calc-v1';
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const newFactor = (i, nlev = 2) => ({ name: LETTERS[i] || t('因子{0}', i + 1), unit: '', nlev, levels: ['', '', ''], col: 'auto', dup: 0 });
  function defaults() {
    return {
      title: '', charName: '', charUnit: '', char: 'nominal1', array: 'L8',
      factors: [newFactor(0), newFactor(1), newFactor(2)], inter: [],
      outer: { kind: 'repeat', k: 2, names: [] }, seed: 1, data: [],
      metric: 'sn', alpha: 0.05, pool: {}, optCond: null, curCond: null,
      conf: { opt: [], cur: [] }, tol: 30, sig: '', tab: 'plan',
    };
  }
  let st = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && Array.isArray(s.factors)) st = Object.assign(defaults(), s);
  } catch (e) { }
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(st)); $('#saved').textContent = t('この端末に保存しました'); } catch (e) { } }, 400);
  }

  const charts = [];
  function mount(id, render) {
    const el = document.getElementById(id); if (!el) return;
    const draw = () => { const btn = el.querySelector('.save'); el.innerHTML = render(); if (btn) el.appendChild(btn); };
    draw(); charts.push({ el, render: draw });
  }
  function redrawCharts() { for (let i = charts.length - 1; i >= 0; i--) { if (!document.body.contains(charts[i].el)) charts.splice(i, 1); else charts[i].render(); } }
  const chartHtml = (id, name, wide) => `<div class="chart${wide ? ' wide' : ''}" id="${id}"><button class="btn small save no-print" type="button" data-png="${id}" data-name="${esc(safeName(name))}">${esc(t('画像を保存'))}</button></div>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-png]'); if (!b) return;
    const svg = document.getElementById(b.dataset.png).querySelector('svg');
    if (svg) C.svgToPng(svg, `${stamp()}_${b.dataset.name}.png`);
  });
  const THEMES = ['auto', 'light', 'dark'], THEME_LABEL = { auto: t('表示：自動'), light: t('表示：ライト'), dark: t('表示：ダーク') };
  const THEME_KEY = 'qc-workbench-theme';
  const readTheme = () => { try { const v = localStorage.getItem(THEME_KEY); return THEMES.includes(v) ? v : 'auto'; } catch (e) { return 'auto'; } };
  let theme = readTheme();
  function applyTheme(v) {
    if (v === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = v;
    $('#themeBtn').textContent = THEME_LABEL[v]; redrawCharts();
  }
  $('#themeBtn').addEventListener('click', () => { theme = THEMES[(THEMES.indexOf(theme) + 1) % 3]; try { localStorage.setItem(THEME_KEY, theme); } catch (e) { } applyTheme(theme); });
  window.addEventListener('storage', e => { if (e.key === THEME_KEY || e.key === null) { theme = readTheme(); applyTheme(theme); } });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (theme === 'auto') redrawCharts(); });
  const TABS = ['plan', 'analysis', 'explain'];
  function showTab(tab) {
    if (!TABS.includes(tab)) tab = 'plan';
    $$('nav.tabs button').forEach(x => x.setAttribute('aria-selected', String(x.dataset.tab === tab)));
    $$('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== tab; });
    st.tab = tab;
    if (tab === 'analysis') { grid.render(); compute(); }
    redrawCharts();
  }
  $$('nav.tabs button').forEach(b => b.addEventListener('click', () => { showTab(b.dataset.tab); save(); window.scrollTo({ top: 0 }); }));

  const arr = () => D.getArray(st.array);
  const K = () => Math.max(1, Math.min(10, st.outer.k | 0));
  const defaultOuter = j => (st.outer.kind === 'noise' ? `N${j + 1}` : t('{0}回目', j + 1));
  function outerName(j) {
    const n = (st.outer.names[j] || '').trim();
    if (n) return n;
    return st.outer.kind === 'noise' ? `N${j + 1}` : (K() === 1 ? t('データ') : t('{0}回目', j + 1));
  }
  const levelLabel = (f, j) => (f.levels[j] || '').trim() || t('水準{0}', j + 1);
  const levelFull = (f, j) => { const v = (f.levels[j] || '').trim(); return v ? (f.unit ? `${v} ${f.unit}` : v) : t('水準{0}', j + 1); };
  const facName = (f, i) => (f.name || '').trim() || LETTERS[i] || t('因子{0}', i + 1);
  function design() {
    return {
      array: st.array,
      factors: st.factors.map((f, i) => ({ name: facName(f, i), nlev: f.nlev, col: f.col === 'auto' ? null : (f.col | 0) - 1, dup: f.dup | 0 })),
      inter: st.inter.filter(([p, q]) => st.factors[p] && st.factors[q]),
    };
  }
  let DES = null, ASG = null;
  function recomputeAssign() {
    DES = design();
    ASG = D.assign(DES);
    const sigNow = JSON.stringify([st.array, ASG.ok ? ASG.cols : null, DES.inter, st.factors.map(f => f.nlev), st.char, st.outer.kind, K()]);
    if (st.sig !== sigNow) { st.sig = sigNow; st.pool = {}; st.optCond = null; st.curCond = null; }
  }
  function fixShape() {
    const N = arr().N, k = K();
    st.data = st.data.slice(0, N);
    while (st.data.length < N) st.data.push([]);
    st.data = st.data.map(r => { const x = (r || []).slice(0, k); while (x.length < k) x.push(''); return x; });
    for (const key of ['opt', 'cur']) { const x = (st.conf[key] || []).slice(0, k); while (x.length < k) x.push(''); st.conf[key] = x; }
  }

  $('#arraySel').innerHTML = D.ARRAY_NAMES.map(n => `<option value="${n}">${esc(t('{0}（{1}実験・{2}）', n, D.getArray(n).N, msg(D.ARRAY_DEFS[n].note)))}</option>`).join('');
  const CHAR_HINT = {
    smaller: t('SN比η = −10 log₁₀(Σy²/n)。0に近いほど良い特性（摩耗量・不良率・騒音など）。'),
    larger: t('SN比η = −10 log₁₀(Σ(1/y²)/n)。大きいほど良い特性（強度・寿命など）。正の値だけ使えます。'),
    nominal1: t('SN比η = 10 log₁₀[(Sm − Ve)/n ÷ Ve]、感度S = 10 log₁₀[(Sm − Ve)/n]。ばらつきが平均に比例する正の値（寸法・重さなど）。1つの実験でデータが2個以上必要です。'),
    nominal2: t('SN比η = −10 log₁₀(Ve)。0をまたぐ値や、平均を変えてもばらつきが変わらない特性（ずれ量・位置など）。1つの実験でデータが2個以上必要です。'),
  };
  function renderSetup() {
    $('#titleIn').value = st.title; $('#charNameIn').value = st.charName; $('#charUnitIn').value = st.charUnit;
    $('#charSel').value = st.char; $('#arraySel').value = st.array; $('#kIn').value = K();
    $('#charHint').textContent = CHAR_HINT[st.char];
    $$('#outerSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === st.outer.kind)));
    $('#outerHint').textContent = st.outer.kind === 'noise'
      ? t('誤差因子（使用環境・材料のばらつきなど）を、特性値が小さくなる条件（N1）と大きくなる条件（N2）などにまとめ、同じ実験No. で全条件を測ります。条件の名前を変えられます。')
      : t('同じ条件で繰り返して測ります。平均の分散分析は全データで行い、繰り返しの誤差を誤差に含めます。');
    const k = K();
    $('#outerNames').innerHTML = st.outer.kind === 'noise' || k > 1
      ? Array.from({ length: k }, (_, j) => `<input type="text" data-oname="${j}" size="${Math.max(6, [...(st.outer.names[j] || '')].length * 2)}" value="${esc(st.outer.names[j] || '')}" placeholder="${esc(defaultOuter(j))}" aria-label="${esc(t('データ{0}の名前', j + 1))}">`).join('')
      : '';
  }
  const onSetup = debounce(() => { refreshPlan(); }, 250);
  $('#titleIn').addEventListener('input', e => { st.title = e.target.value; save(); });
  $('#charNameIn').addEventListener('input', e => { st.charName = e.target.value; save(); });
  $('#charUnitIn').addEventListener('input', e => { st.charUnit = e.target.value; save(); });
  $('#charSel').addEventListener('change', e => { st.char = e.target.value; if (st.char.startsWith('nominal') && K() < 2) st.outer.k = 2; refreshPlan(); });
  $('#arraySel').addEventListener('change', e => {
    st.array = e.target.value;
    const a = arr();
    st.factors.forEach(f => { if (f.col !== 'auto' && ((f.col | 0) > a.nc || !canUse(f, (f.col | 0) - 1))) f.col = 'auto'; });
    refreshPlan();
  });
  $$('#outerSeg button').forEach(b => b.addEventListener('click', () => { st.outer.kind = b.dataset.v; refreshPlan(); }));
  $('#kIn').addEventListener('input', e => { const v = num(e.target.value); if (v != null && v >= 1 && v <= 10) { st.outer.k = Math.round(v); onSetup(); } });
  $('#outerNames').addEventListener('input', e => { const j = e.target.dataset.oname; if (j == null) return; st.outer.names[+j] = e.target.value; save(); renderOrder(); grid.render(); });
  const canUse = (f, c) => { const L = arr().levels[c]; return L === f.nlev || (f.nlev === 2 && L === 3); };

  function renderFactors() {
    const a = arr();
    $('#facBody').innerHTML = st.factors.map((f, i) => {
      const colOpts = [`<option value="auto">${esc(t('自動'))}</option>`].concat(Array.from({ length: a.nc }, (_, c) => canUse(f, c) ? `<option value="${c + 1}">${c + 1}</option>` : '')).join('');
      const pseudo = ASG && ASG.ok && ASG.pseudo[i];
      const dupSel = pseudo ? `<select data-f="${i}" data-k="dup" aria-label="${esc(t('重複させる水準'))}">${[0, 1].map(j => `<option value="${j}"${(f.dup | 0) === j ? ' selected' : ''}>${esc(t('{0}を重複', levelLabel(f, j)))}</option>`).join('')}</select>` : '';
      return `<tr>
        <td class="l"><input type="text" class="nm" data-f="${i}" data-k="name" value="${esc(f.name)}" aria-label="${esc(t('因子{0}の名前', i + 1))}"></td>
        <td class="l"><input type="text" class="un" data-f="${i}" data-k="unit" value="${esc(f.unit)}" placeholder="${esc(t('単位'))}" aria-label="${esc(t('単位'))}"></td>
        <td class="l"><select data-f="${i}" data-k="nlev" aria-label="${esc(t('水準数'))}"><option value="2"${f.nlev === 2 ? ' selected' : ''}>2</option><option value="3"${f.nlev === 3 ? ' selected' : ''}>3</option></select></td>
        ${[0, 1, 2].map(j => `<td class="l">${j < f.nlev ? `<input type="text" class="lv" data-f="${i}" data-k="lv${j}" value="${esc(f.levels[j] || '')}" placeholder="${esc(t('水準{0}', j + 1))}" aria-label="${esc(t('水準{0}', j + 1))}">` : ''}</td>`).join('')}
        <td class="l"><select data-f="${i}" data-k="col" aria-label="${esc(t('列'))}">${colOpts}</select>${ASG && ASG.ok && f.col === 'auto' ? ` <span class="hint">→ ${ASG.cols[i] + 1}</span>` : ''}</td>
        <td class="ps">${pseudo ? esc(t('擬水準')) + dupSel : ''}</td>
        <td><button class="del" type="button" data-delf="${i}" title="${esc(t('この因子を削除'))}" aria-label="${esc(t('削除'))}">×</button></td>
      </tr>`;
    }).join('');
    st.factors.forEach((f, i) => { const s = $(`#facBody select[data-f="${i}"][data-k="col"]`); if (s) s.value = String(f.col); });
  }
  $('#facBody').addEventListener('input', e => {
    const i = e.target.dataset.f, k = e.target.dataset.k; if (i == null) return;
    const f = st.factors[+i];
    if (k === 'name') f.name = e.target.value;
    else if (k === 'unit') f.unit = e.target.value;
    else if (k && k.startsWith('lv')) f.levels[+k.slice(2)] = e.target.value;
    else return;
    recomputeAssign(); renderInter(true); renderAssign(); renderOrder(); save();
  });
  $('#facBody').addEventListener('change', e => {
    const i = e.target.dataset.f, k = e.target.dataset.k; if (i == null) return;
    const f = st.factors[+i];
    if (k === 'nlev') { f.nlev = +e.target.value; if (f.col !== 'auto' && !canUse(f, (f.col | 0) - 1)) f.col = 'auto'; }
    else if (k === 'col') f.col = e.target.value === 'auto' ? 'auto' : +e.target.value;
    else if (k === 'dup') f.dup = +e.target.value;
    else return;
    refreshPlan();
  });
  $('#facBody').addEventListener('click', e => {
    const b = e.target.closest('[data-delf]'); if (!b) return;
    const i = +b.dataset.delf;
    st.factors.splice(i, 1);
    st.inter = st.inter.filter(([p, q]) => p !== i && q !== i).map(([p, q]) => [p > i ? p - 1 : p, q > i ? q - 1 : q]);
    refreshPlan();
  });
  $('#addFac').addEventListener('click', () => {
    if (st.factors.length >= arr().nc) { toast(t('{0}の列数（{1}）を超えるので追加できません', st.array, arr().nc)); return; }
    const used = new Set(st.factors.map(f => f.name));
    let i = st.factors.length; while (used.has(LETTERS[i]) && i < 25) i++;
    st.factors.push(newFactor(i, arr().levels.includes(3) ? 3 : 2)); refreshPlan();
  });
  function renderInter(labelsOnly) {
    const opts = sel => st.factors.map((f, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(facName(f, i))}</option>`).join('');
    if (labelsOnly) { $$('#interList select').forEach(s => { const v = +s.value; s.innerHTML = opts(v); }); return; }
    const lab = esc(t('因子')), del = esc(t('削除'));
    $('#interList').innerHTML = st.inter.length ? st.inter.map(([p, q], k) => `<div class="it"><select data-ii="${k}" data-side="0" aria-label="${lab}">${opts(p)}</select><span>×</span><select data-ii="${k}" data-side="1" aria-label="${lab}">${opts(q)}</select><button class="del" type="button" data-deli="${k}" aria-label="${del}">×</button></div>`).join('') : `<p class="hint">${esc(t('なし（交互作用を調べないときは空のままにします）'))}</p>`;
  }
  $('#interList').addEventListener('change', e => { const k = e.target.dataset.ii; if (k == null) return; st.inter[+k][+e.target.dataset.side] = +e.target.value; refreshPlan(); });
  $('#interList').addEventListener('click', e => { const b = e.target.closest('[data-deli]'); if (!b) return; st.inter.splice(+b.dataset.deli, 1); refreshPlan(); });
  $('#addInter').addEventListener('click', () => {
    if (st.factors.length < 2) { toast(t('因子を2つ以上入れてください')); return; }
    for (let p = 0; p < st.factors.length; p++) for (let q = p + 1; q < st.factors.length; q++) {
      if (!st.inter.some(([a, b]) => (a === p && b === q) || (a === q && b === p))) { st.inter.push([p, q]); refreshPlan(); return; }
    }
    toast(t('すべての組を指定済みです'));
  });
  function renderAssign() {
    const a = arr(), F = DES.factors;
    const log = [];
    if (!ASG.ok) ASG.errors.forEach(m => log.push(`<li class="err">${esc(msg(m))}</li>`));
    else {
      log.push(`<li class="info">${esc(t('{0}：{1}実験 × データ{2}個 ＝ {3}回の測定。誤差の自由度（行ごとの指標の解析）：{4}', a.name, a.N, K(), a.N * K(), a.N - 1 - D.termsOf(DES, ASG).reduce((s, x) => s + x.df, 0)))}</li>`);
      ASG.warnings.forEach(m => log.push(`<li class="warn">${esc(msg(m))}</li>`));
    }
    $('#asgLog').innerHTML = log.join('');
    if (!ASG.ok) { $('#colBody').innerHTML = ''; return; }
    const nameI = it => `${F[it.a].name}×${F[it.b].name}`;
    let h = ASG.table.map(r => {
      let use = `<td class="use-e">${esc(t('空き（誤差）'))}</td>`;
      if (r.use === 'factor') use = `<td class="use-f">${esc(F[r.factor].name)}${ASG.pseudo[r.factor] ? `<span class="hint">${esc(t('（擬水準：水準3 → {0}）', levelLabel(st.factors[r.factor], F[r.factor].dup)))}</span>` : ''}</td>`;
      else if (r.use === 'inter') { const it = ASG.inter[r.inter]; use = `<td class="use-i">${esc(nameI(it))}${it.cols.length > 1 ? `<span class="hint">${esc(t('（{0}/{1}列目）', it.cols.indexOf(r.col) + 1, it.cols.length))}</span>` : ''}</td>`; }
      const al = r.alias.map(([p, q]) => `${F[p].name}×${F[q].name}`).join(t('、'));
      return `<tr><td class="num">${r.col + 1}</td><td class="num">${r.levels}</td>${use}<td class="alias${al ? '' : ' none'}">${al ? esc(al) : '―'}</td></tr>`;
    }).join('');
    ASG.inter.filter(it => it.hidden).forEach(it => { h += `<tr><td class="num">―</td><td class="num">2×3</td><td class="use-i">${esc(nameI(it))}<span class="hint">${esc(t('（列を使わずに求める：列1×列2）'))}</span></td><td class="alias none">―</td></tr>`; });
    $('#colBody').innerHTML = h;
  }

  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function orderRuns() {
    const N = arr().N, k = K(), u = rng(st.seed * 2654435761);
    const runs = [];
    if (st.outer.kind === 'repeat' && k > 1) { for (let r = 0; r < N; r++) for (let j = 0; j < k; j++) runs.push({ r, j }); }
    else for (let r = 0; r < N; r++) runs.push({ r, j: null });
    for (let i = runs.length - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [runs[i], runs[j]] = [runs[j], runs[i]]; }
    return runs;
  }
  function orderRows() {
    if (!ASG.ok) return null;
    const lev = D.runLevels(DES, ASG), k = K();
    const head = [t('順番'), t('実験No.')].concat(st.outer.kind === 'repeat' && k > 1 ? [t('回')] : [], st.factors.map((f, i) => facName(f, i) + (f.unit ? paren(f.unit) : '')), st.outer.kind === 'noise' ? [t('測る条件')] : []);
    const rows = orderRuns().map((x, i) => [String(i + 1), String(x.r + 1)].concat(
      st.outer.kind === 'repeat' && k > 1 ? [outerName(x.j)] : [],
      st.factors.map((f, fi) => levelLabel(f, lev[x.r][fi])),
      st.outer.kind === 'noise' ? [list(Array.from({ length: k }, (_, j) => outerName(j)))] : []));
    return { head, rows };
  }
  function renderOrder() {
    const k = K();
    $('#orderHint').textContent = st.outer.kind === 'repeat' && k > 1
      ? t('{0}実験 × {1}回の全{2}回を、ランダムな順番で行います。同じ条件をまとめて続けて行うと、時間とともに変わる要因（温度・材料・慣れ）が因子の効果に混ざるためです。', arr().N, k, arr().N * k)
      : st.outer.kind === 'noise' ? t('実験No. をランダムな順番で行い、それぞれで{0}を測ります。', list(Array.from({ length: k }, (_, j) => outerName(j))))
        : t('実験No. をランダムな順番で行います。');
    const o = orderRows();
    if (!o) { $('#orderTbl').innerHTML = `<p class="empty">${esc(t('割り付けを直すと表示します。'))}</p>`; return; }
    $('#orderTbl').innerHTML = `<table class="order"><thead><tr>${o.head.map((h, i) => `<th class="${i >= 2 ? 'l' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${o.rows.map(r => `<tr>${r.map((v, i) => `<td class="${i === 0 ? 'run' : i >= 2 ? 'l' : 'num'}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  $('#shuffleBtn').addEventListener('click', () => { st.seed = (st.seed % 1000000) + 1; renderOrder(); save(); toast(t('順番を並べ替えました')); });
  $('#orderCsv').addEventListener('click', () => {
    const o = orderRows(); if (!o) return;
    const q = v => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
    const csv = '﻿' + [o.head].concat(o.rows).map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
    download(csv, `${stamp()}_${safeName(st.title) || t('実験順序表')}.csv`, 'text/csv');
  });
  $('#orderPrint').addEventListener('click', () => { document.body.classList.add('print-order'); window.print(); });
  window.addEventListener('afterprint', () => document.body.classList.remove('print-order'));

  function refreshPlan() {
    fixShape(); recomputeAssign(); renderSetup(); renderFactors(); renderInter(); renderAssign(); renderOrder(); save();
    if (st.tab === 'analysis') { grid.render(); compute(); }
  }

  const grid = T.create($('#grid'), {
    rows: () => arr().N, cols: () => K(),
    get: (r, c) => (st.data[r] || [])[c], set: (r, c, v) => { st.data[r][c] = v; },
    rowHead: r => {
      const lv = ASG && ASG.ok ? D.runLevels(DES, ASG)[r].map(x => x + 1).join(' ') : '';
      return `No.${r + 1}<span class="lvs">${lv}</span>`;
    },
    colHead: c => esc(outerName(c)),
    grow: () => { },
    onPaste: (block, r0, c0) => {
      const rows = block.filter(row => row.some(v => num(v) != null));
      rows.forEach((row, i) => row.forEach((v, j) => { if (r0 + i < arr().N && c0 + j < K()) st.data[r0 + i][c0 + j] = v.trim(); }));
      if (rows.length + r0 > arr().N || Math.max(...rows.map(r => r.length)) + c0 > K()) toast(t('表に入らない分は読み込んでいません（実験数・データ数を確認してください）'));
      grid.render(); onData(); return true;
    },
    onChange: () => onData(),
  });
  const onData = debounce(() => { save(); compute(); }, 350);
  $('#clearData').addEventListener('click', () => {
    if (!confirm(t('データ（確認実験の値を含む）をすべて消します。よろしいですか？'))) return;
    st.data = []; st.conf = { opt: [], cur: [] }; fixShape(); grid.render(); save(); compute();
  });

  let RES = {}, METRICS = [];
  function dataMatrix() {
    return st.data.map(r => r.map(v => { const x = num(v); return x == null ? NaN : x; }));
  }
  const filled = () => st.data.some(r => r.some(v => String(v).trim() !== ''));
  const yUnit = m => m === 'sn' || (m === 'sens' && st.char === 'nominal1') ? t('db') : (st.charUnit || '');
  const withUnit = m => metricName(m) + (yUnit(m) ? paren(yUnit(m)) : '');
  const metricName = m => m === 'sens' && st.char === 'nominal2' ? t('感度（平均）') : msg(D.METRIC_LABEL[m]);
  const charLabel = () => (st.charName || t('特性値')) + (st.charUnit ? paren(st.charUnit) : '');
  const CHAR_NAME = { smaller: t('望小特性'), larger: t('望大特性'), nominal1: t('望目特性タイプI'), nominal2: t('望目特性タイプII') };
  const RESULT_HEAD = `<h2><span class="step">5</span>${esc(t('結果'))}</h2>`;

  function compute() {
    const out = $('#out');
    const act = document.activeElement, actId = act && out.contains(act) ? act.id : null, selS = actId ? act.selectionStart : null;
    out.innerHTML = renderOut();
    charts.length = 0;
    afterRender();
    if (actId) { const el = document.getElementById(actId); if (el) { el.focus(); try { el.setSelectionRange(selS, selS); } catch (e) { } } }
  }

  function renderOut() {
    RES = {}; METRICS = [];
    if (!ASG || !ASG.ok) return RESULT_HEAD + `<p class="err-msg">${esc(t('計画タブの「因子と割り付け」を直してください。'))}</p>`;
    if (!filled()) return RESULT_HEAD + `<p class="empty">${esc(t('データを入れると、ここに分散分析・要因効果図・推定の結果を表示します。動作を確かめるときは「サンプル」のボタンを押してください（計画も入れ替わります）。'))}</p>`;
    const Y = dataMatrix(), k = K(), F = DES.factors;
    METRICS = D.metricsFor(st.char, k);
    if (!METRICS.includes(st.metric)) st.metric = METRICS.includes('sn') ? 'sn' : 'mean';
    for (const m of METRICS) RES[m] = D.analyze(DES, ASG, Y, { kind: st.outer.kind, char: st.char, metric: m, pool: st.pool[m] ?? null, alpha: st.alpha });
    const R = RES[st.metric];
    let h = RESULT_HEAD;
    h += `<div class="banner"><span class="big">${esc(t('{0}・{1}', st.array, CHAR_NAME[st.char]))}</span><span class="sub2">${esc(t('因子{0} ／ 交互作用{1} ／ 1実験のデータ{2}個（{3}）／ 特性値：{4}', F.length, DES.inter.length, k, st.outer.kind === 'noise' ? t('誤差因子の調合') : t('繰り返し'), charLabel()))}</span></div>`;
    h += `<div class="metric-bar"><div class="seg seg-wrap" id="metricSeg">${METRICS.map(m => `<button type="button" data-metric="${m}" aria-pressed="${m === st.metric}">${esc(metricName(m))}</button>`).join('')}</div>
      <label class="field"><span class="lbl">${esc(t('有意水準'))}</span><input type="number" id="alphaIn" step="0.01" min="0.001" max="0.5" value="${st.alpha}"></label></div>`;
    h += `<div class="print-only"><h3 class="sec">${esc(t('指標：{0}', metricName(st.metric)))}</h3></div>`;
    if (R.errors && R.errors.length) {
      h += `<ul class="log">${R.errors.map(e => `<li class="err">${esc(msg(e))}</li>`).join('')}</ul>`;
      return h + runTable();
    }
    if (R.warnings.length) h += `<ul class="log">${R.warnings.map(w => `<li class="warn">${esc(msg(w))}</li>`).join('')}</ul>`;
    h += anovaTable(R);
    h += `<h3 class="sec">${esc(t('要因効果図'))}</h3><div class="charts">` + chartHtml('effChart', t('要因効果図_{0}', metricName(st.metric)), true) + DES.inter.map((_, i) => chartHtml(`intChart${i}`, t('交互作用図_{0}', i + 1))).join('') + '</div>';
    if (METRICS.includes('sn') && st.char.startsWith('nominal')) h += twoStage();
    h += estimateSec();
    h += confirmSec();
    h += runTable();
    h += planSummary();
    h += `<div class="tools no-print"><button class="btn primary" type="button" id="printBtn">${esc(t('レポートを印刷・PDF'))}</button><button class="btn" type="button" id="saveJson2">${esc(t('保存（JSON）'))}</button></div>`;
    return h;
  }

  function anovaTable(R) {
    const manual = st.pool[st.metric] != null;
    const row = x => `<tr class="${x.pooled ? 'pooled' : ''}"><td class="l">${esc(x.label)}</td><td class="num">${sig(x.S, 5)}</td><td class="num">${x.df}</td><td class="num">${sig(x.V, 5)}</td>
      <td class="num">${x.pooled ? esc(t('（プール）')) : fix(x.F, 2)}</td><td class="num${x.sig ? ' sig' : ''}">${x.pooled ? '' : pval(x.p)}</td><td class="num">${x.pooled ? '' : pctv(x.rho)}</td>
      <td class="pl no-print"><input type="checkbox" data-pool="${x.key}"${x.pooled ? ' checked' : ''} aria-label="${esc(t('{0}をプール', x.label))}"></td></tr>`;
    let h = `<h3 class="sec">${esc(t(R.raw ? '分散分析表（{0}・全データ）' : '分散分析表（{0}・実験ごとの値）', metricName(st.metric)))}</h3>`;
    h += `<div class="tbl-wrap"><table class="anova"><thead><tr><th class="l">${esc(t('要因'))}</th><th>${esc(t('平方和S'))}</th><th>${esc(t('自由度φ'))}</th><th>${esc(t('分散V'))}</th><th>F</th><th>${esc(t('p値'))}</th><th>${esc(t('寄与率ρ'))}</th><th class="no-print">${esc(t('プール'))}</th></tr></thead><tbody>`;
    h += R.terms.map(row).join('');
    if (R.e2) {
      h += `<tr class="sub"><td class="l">${esc(t('空き列などの誤差e₁'))}</td><td class="num">${sig(R.Se - R.e2.S, 5)}</td><td class="num">${R.dfe - R.e2.df}</td><td class="num">${R.dfe - R.e2.df > 0 ? sig((R.Se - R.e2.S) / (R.dfe - R.e2.df), 5) : '―'}</td><td colspan="4"></td></tr>`;
      h += `<tr class="sub"><td class="l">${esc(t('繰り返しの誤差e₂'))}</td><td class="num">${sig(R.e2.S, 5)}</td><td class="num">${R.e2.df}</td><td class="num">${R.e2.df > 0 ? sig(R.e2.S / R.e2.df, 5) : '―'}</td><td colspan="4"></td></tr>`;
    }
    h += `<tr class="err"><td class="l">${esc(t('誤差（プール後）'))}</td><td class="num">${sig(R.Sp, 5)}</td><td class="num">${R.dfp}</td><td class="num">${R.dfp > 0 ? sig(R.Vp, 5) : '―'}</td><td></td><td></td><td class="num">${pctv(R.rhoE)}</td><td class="no-print"></td></tr>`;
    h += `<tr class="tot"><td class="l">${esc(t('合計'))}</td><td class="num">${sig(R.ST, 5)}</td><td class="num">${R.dfT}</td><td colspan="5"></td></tr>`;
    h += '</tbody></table></div>';
    h += `<p class="hint">${esc(t(manual ? 'プールの指定は手動です：誤差の自由度が0なら効果の小さい半分を、そのあとF < 2の項を順に誤差に含めます（交互作用を残すなら、その主効果は残します）。最終的な判断はチェックで変えてください。寄与率は純変動 (S − φ·Ve) ÷ 合計です。' : 'プールの候補を表示しています：誤差の自由度が0なら効果の小さい半分を、そのあとF < 2の項を順に誤差に含めます（交互作用を残すなら、その主効果は残します）。最終的な判断はチェックで変えてください。寄与率は純変動 (S − φ·Ve) ÷ 合計です。'))}${manual ? ` <button class="btn small no-print" type="button" id="poolReset">${esc(t('候補に戻す'))}</button>` : ''}</p>`;
    return h;
  }

  function twoStage() {
    const sn = RES.sn, adjM = st.char === 'nominal1' && RES.sens ? 'sens' : 'mean', adj = RES[adjM];
    if (!sn || sn.errors.length || !adj || adj.errors.length) return '';
    const F = DES.factors, cls = D.classify(F, sn, adj);
    const LAB = { sn: t('SN比を上げる因子'), adjust: t('調整因子'), both: t('SN比を優先（調整にも効く）'), none: t('コスト・作業性で決める') };
    const bestLv = (R, i, dir) => { const lm = R.levelMeans[i]; let b = 0; lm.forEach((v, j) => { if (dir * v > dir * lm[b] + 1e-12) b = j; }); return b; };
    const an = metricName(adjM), eff = esc(t('効く'));
    let h = `<h3 class="sec">${esc(t('2段階設計'))}</h3><p class="hint">${esc(t('SN比に効く因子でばらつきを小さくし、SN比に効かず{0}だけに効く因子（調整因子）で目標値に合わせます。「効く」はプール後に残った項で、統計的に有意でも実用上は小さい効果がありえるので、幅の大きさも見て判断してください。', an))}</p>`;
    h += `<div class="tbl-wrap"><table><thead><tr><th class="l">${esc(t('因子'))}</th><th>${esc(t('SN比'))}</th><th>${esc(t('SN比の幅（db）'))}</th><th class="l">${esc(t('SN比が最大の水準'))}</th><th>${esc(an)}</th><th>${esc(t('{0}の幅', an))}</th><th class="l">${esc(t('分類'))}</th></tr></thead><tbody>`;
    h += cls.map(c => {
      const f = st.factors[c.f];
      return `<tr><td class="l">${esc(F[c.f].name)}</td><td class="${c.sn ? 'sig' : ''}">${c.sn ? eff : '―'}</td><td class="num">${fix(c.snRange, 2)}</td><td class="l">${esc(levelFull(f, bestLv(sn, c.f, 1)))}</td>
        <td class="${c.adj ? 'sig' : ''}">${c.adj ? eff : '―'}</td><td class="num">${sig(c.adjRange, 3)}</td><td class="l"><span class="kind ${c.kind}">${esc(LAB[c.kind])}</span></td></tr>`;
    }).join('');
    return h + '</tbody></table></div>';
  }

  function defaultOpt() {
    const F = DES.factors;
    const base = RES.sn && !RES.sn.errors.length ? RES.sn : null;
    if (base) return D.bestCondition(base, F, 1);
    const m = RES.mean;
    if (m && !m.errors.length) return D.bestCondition(m, F, D.goodDir('mean', st.char) || 1);
    return F.map(() => 0);
  }
  const validCond = c => Array.isArray(c) && c.length === DES.factors.length && c.every((v, i) => Number.isInteger(v) && v >= 0 && v < DES.factors[i].nlev);
  const optCond = () => (validCond(st.optCond) ? st.optCond : defaultOpt());
  const curCond = () => (validCond(st.curCond) ? st.curCond : DES.factors.map(() => 0));
  const mOf = R => (R.raw ? K() : 1);

  function estimateSec() {
    const F = DES.factors, opt = optCond(), cur = curCond();
    const how = RES.sn && !RES.sn.errors.length ? t('最適条件の初期値は、SN比の推定値が最大になる組み合わせです（プールした因子は水準ごとの平均で選びます）。') : t('最適条件の初期値は、平均の推定値が最も良い組み合わせです（プールした因子は水準ごとの平均で選びます）。');
    let h = `<h3 class="sec">${esc(t('最適条件の推定'))}</h3><p class="hint">${esc(how)}${st.char.startsWith('nominal') ? esc(t('望目特性では、調整因子の水準を変えて平均（感度）を目標値に合わせてください。')) : ''}${esc(t('現行条件には今の条件を選びます。'))}</p>`;
    h += `<div class="tbl-wrap"><table class="cond"><thead><tr><th class="l">${esc(t('因子'))}</th><th class="l">${esc(t('最適条件'))}</th><th class="l">${esc(t('現行条件'))}</th></tr></thead><tbody>`;
    h += F.map((f, i) => {
      const opts = sel => Array.from({ length: f.nlev }, (_, j) => `<option value="${j}"${j === sel ? ' selected' : ''}>${esc(levelFull(st.factors[i], j))}</option>`).join('');
      return `<tr><td class="l">${esc(f.name)}</td><td class="l"><select data-cond="opt" data-i="${i}" aria-label="${esc(t('{0}の最適条件', f.name))}">${opts(opt[i])}</select></td><td class="l"><select data-cond="cur" data-i="${i}" aria-label="${esc(t('{0}の現行条件', f.name))}">${opts(cur[i])}</select></td></tr>`;
    }).join('');
    h += '</tbody></table></div>';
    if (validCond(st.optCond)) h += `<div class="tools no-print"><button class="btn small" type="button" id="optReset">${esc(t('最適条件を自動で選び直す'))}</button></div>`;
    h += `<div class="tbl-wrap"><table class="est"><thead><tr><th class="l">${esc(t('指標'))}</th><th>${esc(t('最適条件の推定'))}</th><th>${esc(t('信頼区間（{0}%）', Math.round((1 - st.alpha) * 100)))}</th><th>${esc(t('現行条件の推定'))}</th><th>${esc(t('差（利得）'))}</th><th>${esc(t('差の信頼区間'))}</th><th>${esc(t('有効反復数'))}</th></tr></thead><tbody>`;
    for (const m of METRICS) {
      const R = RES[m];
      if (R.errors.length || !R.model) { h += `<tr><td class="l">${esc(metricName(m))}</td><td colspan="6" class="l verdict-na">${esc(t('計算できません'))}</td></tr>`; continue; }
      const eo = D.estimate(R, opt, mOf(R)), ec = D.estimate(R, cur, mOf(R)), g = D.gain(R, opt, cur);
      const ci = eo.ci ? range(sig(eo.ci[0], 5), sig(eo.ci[1], 5)) : t('―（誤差の自由度0）');
      h += `<tr><td class="l">${esc(withUnit(m))}</td><td class="num best">${sig(eo.est, 5)}</td><td class="num">${esc(ci)}</td><td class="num">${sig(ec.est, 5)}</td><td class="num best">${sig(g.est, 4)}</td><td class="num">${g.ci ? esc(range(sig(g.ci[0], 4), sig(g.ci[1], 4))) : '―'}</td><td class="num">${fix(eo.ne, 2)}</td></tr>`;
    }
    h += '</tbody></table></div>';
    if (RES.sd && !RES.sd.errors.length && RES.sd.model) {
      const e = D.estimate(RES.sd, opt, 1);
      if (e.est <= 0) h += `<ul class="log"><li class="warn">${esc(t('標準偏差の推定値が0以下です。標準偏差は加法性が成り立ちにくいので、ばらつきの評価にはSN比を使ってください'))}</li></ul>`;
    }
    h += `<p class="hint">${esc(t('推定は、プールしていない項だけで当てはめた最小二乗モデルによります（交互作用を残すと、その主効果も含めます）。有効反復数n_eは、推定値の分散がVe ÷ n_eになる数で、直交表では伊奈の式・田口の式と同じ値です。'))}</p>`;
    return h;
  }

  function confirmSec() {
    const k = K(), opt = optCond(), cur = curCond();
    const inputs = key => Array.from({ length: k }, (_, j) => `<input type="text" inputmode="decimal" id="conf-${key}-${j}" data-conf="${key}" data-j="${j}" value="${esc(st.conf[key][j] || '')}" placeholder="${esc(outerName(j))}" aria-label="${esc(t(key === 'opt' ? '最適条件の{0}' : '現行条件の{0}', outerName(j)))}">`).join('');
    let h = `<h3 class="sec">${esc(t('確認実験'))}</h3><p class="hint">${esc(t('上で選んだ最適条件と現行条件で、計画と同じ取り方（{0}個：{1}）でデータを取って入れます。推定した利得と確認実験の利得を比べ、最適条件の値が予測区間に入るかを見ます。', k, list(Array.from({ length: k }, (_, j) => outerName(j)))))}</p>`;
    h += `<div class="conf-in"><div class="card"><h4>${esc(t('最適条件'))}</h4>${inputs('opt')}</div><div class="card"><h4>${esc(t('現行条件'))}</h4>${inputs('cur')}</div></div>`;
    h += `<div class="metric-bar" style="margin-top:10px"><label class="field"><span class="lbl">${esc(t('利得の再現の許容幅 ±'))}</span><input type="number" id="tolIn" min="1" max="100" step="1" value="${st.tol}"><span class="lbl">%</span></label></div>`;
    h += `<p class="hint">${esc(t('許容幅の既定値（±30%）は目安です。文献によって基準が異なり、統一された値はありません。'))}</p>`;
    const vals = key => st.conf[key].map(num);
    const vo = vals('opt'), vc = vals('cur');
    const okO = vo.every(v => v != null), okC = vc.every(v => v != null);
    if (!okO) return h + `<p class="empty">${esc(t('最適条件の確認データ（全部）を入れると判定します。'))}</p>`;
    h += `<div class="tbl-wrap"><table><thead><tr><th class="l">${esc(t('指標'))}</th><th>${esc(t('確認（最適）'))}</th><th>${esc(t('予測区間（最適）'))}</th><th>${esc(t('区間内'))}</th><th>${esc(t('確認の利得'))}</th><th>${esc(t('推定の利得'))}</th><th>${esc(t('再現率'))}</th><th class="l">${esc(t('判定'))}</th></tr></thead><tbody>`;
    for (const m of METRICS) {
      const R = RES[m];
      if (R.errors.length || !R.model) continue;
      const mo = D.metricOf(vo, m, st.char), mc = okC ? D.metricOf(vc, m, st.char) : null;
      if (mo.err) { h += `<tr><td class="l">${esc(metricName(m))}</td><td colspan="7" class="l verdict-na">${esc(msg(mo.err))}</td></tr>`; continue; }
      const eo = D.estimate(R, opt, R.raw ? vo.length : 1), g = D.gain(R, opt, cur);
      const inPI = eo.pi ? mo.v >= eo.pi[0] && mo.v <= eo.pi[1] : null;
      let obsG = null, ratio = null, verdict = `<span class="verdict-na">${esc(t('現行条件のデータがあると判定します'))}</span>`;
      if (mc && !mc.err) {
        obsG = mo.v - mc.v;
        ratio = Math.abs(g.est) > 1e-12 ? obsG / g.est : NaN;
        const rep = Number.isFinite(ratio) && Math.abs(ratio - 1) <= st.tol / 100;
        verdict = rep ? `<span class="verdict-ok">${esc(t('再現した'))}</span>` : `<span class="verdict-ng">${esc(t('再現していない'))}</span>`;
      }
      h += `<tr><td class="l">${esc(metricName(m))}</td><td class="num">${sig(mo.v, 5)}</td><td class="num">${eo.pi ? esc(range(sig(eo.pi[0], 5), sig(eo.pi[1], 5))) : '―'}</td>
        <td class="${inPI === false ? 'verdict-ng' : inPI ? 'verdict-ok' : 'verdict-na'}">${inPI == null ? '―' : esc(inPI ? t('入る') : t('外れる'))}</td>
        <td class="num">${sig(obsG, 4)}</td><td class="num">${sig(g.est, 4)}</td><td class="num">${ratio == null ? '―' : pctv(ratio)}</td><td class="l">${verdict}</td></tr>`;
    }
    h += '</tbody></table></div>';
    h += `<p class="hint">${esc(t('利得が再現しないときは、割り付けていない交互作用が残っている、誤差因子の選び方が実態に合っていない、特性値の選び方に加法性がない、などを疑います。SN比の判定を最も重く見てください。'))}</p>`;
    return h;
  }

  function runTable() {
    const lev = D.runLevels(DES, ASG), k = K(), F = DES.factors;
    const ms = METRICS;
    let h = `<h3 class="sec">${esc(t('実験ごとのデータと指標'))}</h3><div class="tbl-wrap"><table><thead><tr><th>No.</th>` + F.map(f => `<th class="l">${esc(f.name)}</th>`).join('') + Array.from({ length: k }, (_, j) => `<th>${esc(outerName(j))}</th>`).join('') + ms.map(m => `<th>${esc(metricName(m))}</th>`).join('') + '</tr></thead><tbody>';
    const Y = dataMatrix();
    const blank = `<span class="verdict-ng">${esc(t('空欄'))}</span>`;
    h += lev.map((l, r) => '<tr><td class="num">' + (r + 1) + '</td>' + l.map((v, i) => `<td class="l">${esc(levelLabel(st.factors[i], v))}</td>`).join('') + Y[r].map(v => `<td class="num">${Number.isFinite(v) ? sig(v, 6) : blank}</td>`).join('') +
      ms.map(m => { if (Y[r].some(v => !Number.isFinite(v))) return '<td></td>'; const x = D.metricOf(Y[r], m, st.char); return `<td class="num">${x.err ? '<span class="verdict-ng">―</span>' : sig(x.v, 5)}</td>`; }).join('') + '</tr>').join('');
    return h + '</tbody></table></div>';
  }
  function planSummary() {
    const F = DES.factors;
    let h = `<h3 class="sec">${esc(t('計画の要約'))}</h3><div class="tbl-wrap"><table><thead><tr><th class="l">${esc(t('因子'))}</th><th>${esc(t('列'))}</th>${[1, 2, 3].map(j => `<th class="l">${esc(t('水準{0}', j))}</th>`).join('')}</tr></thead><tbody>`;
    h += F.map((f, i) => `<tr><td class="l">${esc(f.name)}</td><td class="num">${ASG.cols[i] + 1}${ASG.pseudo[i] ? esc(t('（擬水準）')) : ''}</td>${[0, 1, 2].map(j => `<td class="l">${j < f.nlev ? esc(levelFull(st.factors[i], j)) : ''}</td>`).join('')}</tr>`).join('');
    h += ASG.inter.map(it => `<tr><td class="l">${esc(F[it.a].name)}×${esc(F[it.b].name)}</td><td class="num">${it.hidden ? esc(t('列1×列2')) : esc(list(it.cols.map(c => c + 1)))}</td><td colspan="3"></td></tr>`).join('');
    return h + '</tbody></table></div>';
  }

  function afterRender() {
    const R = RES[st.metric];
    $('#printTitle').textContent = st.title ? t('実験計画法：{0}', st.title) : t('実験計画法');
    if (!R || (R.errors && R.errors.length)) return;
    const F = DES.factors, dir = D.goodDir(st.metric, st.char);
    mount('effChart', () => G.effects({
      title: t('要因効果図：{0}', metricName(st.metric)), yLabel: withUnit(st.metric), mean: R.mean,
      factors: F.map((f, i) => {
        const lm = R.levelMeans[i];
        let best = null;
        if (dir) { best = 0; lm.forEach((v, j) => { if (dir * v > dir * lm[best] + 1e-12) best = j; }); }
        const term = R.terms.find(x => x.key === 'f' + i);
        return { name: f.name, levels: Array.from({ length: f.nlev }, (_, j) => levelLabel(st.factors[i], j)), means: lm, muted: term.pooled, best };
      }),
    }));
    ASG.inter.forEach((it, k) => mount(`intChart${k}`, () => G.interaction({
      title: t('交互作用：{0}', `${F[it.a].name}×${F[it.b].name}`), yLabel: withUnit(st.metric),
      aName: F[it.a].name, aLevels: Array.from({ length: F[it.a].nlev }, (_, j) => levelLabel(st.factors[it.a], j)),
      bName: F[it.b].name, bLevels: Array.from({ length: F[it.b].nlev }, (_, j) => levelLabel(st.factors[it.b], j)),
      cells: R.cellMeans[k],
    })));
  }

  $('#out').addEventListener('click', e => {
    const mb = e.target.closest('[data-metric]');
    if (mb) { st.metric = mb.dataset.metric; save(); compute(); return; }
    if (e.target.id === 'poolReset') { delete st.pool[st.metric]; save(); compute(); return; }
    if (e.target.id === 'optReset') { st.optCond = null; save(); compute(); return; }
    if (e.target.id === 'printBtn') { window.print(); return; }
    if (e.target.id === 'saveJson2') { saveJson(); return; }
  });
  $('#out').addEventListener('change', e => {
    const x = e.target;
    if (x.dataset.pool) {
      st.pool[st.metric] = $$('#out [data-pool]').filter(c => c.checked).map(c => c.dataset.pool);
      save(); compute(); return;
    }
    if (x.dataset.cond) {
      const key = x.dataset.cond === 'opt' ? 'optCond' : 'curCond';
      const c = (x.dataset.cond === 'opt' ? optCond() : curCond()).slice();
      c[+x.dataset.i] = +x.value; st[key] = c; save(); compute(); return;
    }
  });
  const onConf = debounce(() => { save(); compute(); }, 500);
  $('#out').addEventListener('input', e => {
    const x = e.target;
    if (x.dataset.conf) { st.conf[x.dataset.conf][+x.dataset.j] = x.value; onConf(); return; }
    if (x.id === 'alphaIn') { const v = num(x.value); if (v != null && v > 0 && v < 0.5) { st.alpha = v; onConf(); } return; }
    if (x.id === 'tolIn') { const v = num(x.value); if (v != null && v > 0 && v <= 100) { st.tol = v; onConf(); } }
  });

  function saveJson() {
    const o = Object.assign({}, st); delete o.tab; delete o.sig;
    o.app = 'doe-calc'; o.version = 1;
    download(JSON.stringify(o, null, 1), `${stamp()}_${safeName(st.title) || t('実験計画')}.json`, 'application/json');
  }
  $('#saveJson').addEventListener('click', saveJson);
  $('#loadJson').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (!o || o.app !== 'doe-calc' || !Array.isArray(o.factors)) throw new Error(t('形式が違います'));
      if (!D.ARRAY_NAMES.includes(o.array)) throw new Error(t('直交表の指定が不正です'));
      const tab = st.tab;
      st = Object.assign(defaults(), o, { tab, sig: '' });
      delete st.app; delete st.version;
      const keep = { pool: st.pool, optCond: st.optCond, curCond: st.curCond };
      fixShape(); recomputeAssign(); Object.assign(st, keep);
      refreshPlan(); toast(t('{0}を読み込みました', f.name));
    } catch (err) { toast(t('読み込めませんでした：{0}', err.message)); }
  });
  let themeBeforePrint = null;
  window.addEventListener('beforeprint', () => {
    themeBeforePrint = document.documentElement.getAttribute('data-theme'); document.documentElement.dataset.theme = 'light'; redrawCharts();
    const d = new Date(); $('#printDate').textContent = t('{0}作成', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  window.addEventListener('afterprint', () => { if (themeBeforePrint == null) document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = themeBeforePrint; redrawCharts(); });

  function seeded(seed) {
    let s = seed >>> 0;
    const u = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
    return { u, n: () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()) };
  }
  function loadSample(cfg, gen, seed) {
    if (filled() && !confirm(t('今の計画とデータをサンプルに置き換えます。よろしいですか？'))) return;
    const tab = st.tab;
    st = Object.assign(defaults(), cfg, { tab });
    fixShape(); recomputeAssign();
    const lev = D.runLevels(DES, ASG), r = seeded(seed);
    st.data = lev.map(l => Array.from({ length: K() }, (_, j) => gen(l, j, r)));
    refreshPlan(); grid.render(); compute();
    toast(t('サンプルの計画とデータを入れました'));
  }
  $('#sampleTaguchi').addEventListener('click', () => loadSample({
    title: t('成形品の寸法のばらつき低減（サンプル）'), charName: t('寸法'), charUnit: 'mm', char: 'nominal1', array: 'L18',
    factors: [
      { name: t('金型温度'), unit: t('℃'), nlev: 2, levels: ['40', '60', ''], col: 'auto', dup: 0 },
      { name: t('樹脂温度'), unit: t('℃'), nlev: 3, levels: ['200', '220', '240'], col: 'auto', dup: 0 },
      { name: t('射出速度'), unit: 'mm/s', nlev: 3, levels: ['20', '40', '60'], col: 'auto', dup: 0 },
      { name: t('保圧'), unit: 'MPa', nlev: 3, levels: ['40', '60', '80'], col: 'auto', dup: 0 },
      { name: t('保圧時間'), unit: 's', nlev: 3, levels: ['3', '6', '9'], col: 'auto', dup: 0 },
      { name: t('冷却時間'), unit: 's', nlev: 3, levels: ['10', '15', '20'], col: 'auto', dup: 0 },
      { name: t('ゲート'), unit: '', nlev: 2, levels: [t('ピン'), t('サイド'), ''], col: 'auto', dup: 0 },
      { name: t('背圧'), unit: 'MPa', nlev: 3, levels: ['5', '10', '15'], col: 'auto', dup: 0 },
    ],
    inter: [], outer: { kind: 'noise', k: 2, names: [t('N1（低温・ロット甲）'), t('N2（高温・ロット乙）')] }, metric: 'sn',
  }, (l, j, r) => {
    const mu = 49.85 + 0.12 * l[1] + 0.06 * l[7];
    const half = (0.16 - 0.05 * l[3]) * (1.15 - 0.12 * l[4]) * (l[6] ? 1.5 : 1) + 0.01 * l[2];
    return (mu + (j ? 1 : -1) * half + r.n() * 0.03).toFixed(3);
  }, 20261011));
  $('#sampleInter').addEventListener('click', () => loadSample({
    title: t('接着強度の向上（サンプル）'), charName: t('接着強度'), charUnit: 'N', char: 'larger', array: 'L8',
    factors: [
      { name: t('硬化温度'), unit: t('℃'), nlev: 2, levels: ['80', '100', ''], col: 'auto', dup: 0 },
      { name: t('硬化時間'), unit: 'min', nlev: 2, levels: ['30', '60', ''], col: 'auto', dup: 0 },
      { name: t('塗布量'), unit: 'g', nlev: 2, levels: ['0.2', '0.4', ''], col: 'auto', dup: 0 },
      { name: t('前処理'), unit: '', nlev: 2, levels: [t('なし'), t('あり'), ''], col: 'auto', dup: 0 },
    ],
    inter: [[0, 1]], outer: { kind: 'repeat', k: 2, names: [] }, metric: 'mean',
  }, (l, j, r) => (120 + 14 * l[0] + 9 * l[1] + 12 * l[0] * l[1] + 2 * l[2] + 7 * l[3] + r.n() * 3.5).toFixed(1), 1011));

  fixShape(); recomputeAssign();
  applyTheme(theme);
  renderSetup(); renderFactors(); renderInter(); renderAssign(); renderOrder();
  showTab(location.hash.slice(1) || st.tab);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
