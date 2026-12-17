/* 梅花心易 · 交互逻辑 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const M = window.MEIHUA;
  const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const MIN_TIME = new Date(1900, 0, 31, 0, 0).getTime();
  const MAX_TIME = new Date(2100, 11, 31, 23, 59).getTime();

  function buzz(ms) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (e) {}
    }
  }

  const state = {
    question: '',
    method: 'time',
    numMode: 'two',
    cast: null,
    result: null,
    historyId: null
  };

  const HISTORY_KEY = 'meihua.history.v1';
  const HISTORY_MAX = 30;
  let historyList = [];
  let toastTimer = null;
  let timeAuto = true;

  const STAGES = { ask: $('stage-ask'), result: $('stage-result') };
  const STEP_IDX = { ask: 0, result: 2 };
  const stepItems = Array.prototype.slice.call(document.querySelectorAll('.steps li'));

  /* ── 主题（浅色 / 深色 / 跟随系统） ── */

  const THEME_KEY = 'meihua.theme.v1';
  const themeMedia = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let themePref = 'light';

  function readThemePref() {
    try {
      const v = window.localStorage.getItem(THEME_KEY);
      if (v === 'light' || v === 'dark' || v === 'system') return v;
    } catch (e) {}
    return 'light';
  }

  function resolvedTheme(pref) {
    if (pref === 'system') return themeMedia && themeMedia.matches ? 'dark' : 'light';
    return pref === 'dark' ? 'dark' : 'light';
  }

  function nativePlugins() {
    return (window.Capacitor && window.Capacitor.Plugins) || null;
  }

  function pluginCall(name, method, opts) {
    const P = nativePlugins();
    if (!P || !P[name] || typeof P[name][method] !== 'function') return;
    try {
      const r = P[name][method](opts);
      if (r && typeof r.catch === 'function') r.catch(function () {});
    } catch (e) {}
  }

  let nativeSdkInt = 99;

  function syncStatusBar(resolved) {
    const dark = resolved === 'dark';
    // Android 5.x 不支持深色状态栏图标，浅色主题也改用深色状态栏，免得白图标看不清
    const darkBar = dark || nativeSdkInt < 23;
    pluginCall('StatusBar', 'setBackgroundColor', { color: darkBar ? '#14110e' : '#f4eee4' });
    pluginCall('StatusBar', 'setStyle', { style: darkBar ? 'DARK' : 'LIGHT' });
    pluginCall('SystemBars', 'setNavigationBar', { color: dark ? '#14110e' : '#f4eee4', light: !dark });
  }

  function applyTheme(pref, persist) {
    themePref = pref === 'dark' || pref === 'system' ? pref : 'light';
    const resolved = resolvedTheme(themePref);
    document.documentElement.setAttribute('data-theme', resolved);
    syncStatusBar(resolved);
    document.querySelectorAll('[data-theme-choice]').forEach(function (b) {
      const on = b.getAttribute('data-theme-choice') === themePref;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    if (persist) {
      try {
        window.localStorage.setItem(THEME_KEY, themePref);
      } catch (e) {}
    }
  }

  function showStage(name) {
    Object.keys(STAGES).forEach((k) => STAGES[k].classList.toggle('is-active', k === name));
    const idx = STEP_IDX[name];
    stepItems.forEach(function (li, i) {
      li.classList.toggle('is-on', i === idx);
      li.classList.toggle('is-done', i < idx);
    });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    if (name === 'ask') refreshPreviews();
  }

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatTime(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /* ── 起卦方式与预览 ── */

  function clearMethodErr() {
    $('method-err').textContent = '';
  }

  function updateGoState() {
    const q = $('question').value.trim();
    $('char-count').textContent = q.length + ' / 100';
    $('btn-go').disabled = q.length === 0;
  }

  function syncTimeInputNow() {
    const d = new Date();
    $('time-input').value = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function setMethod(m) {
    if (['time', 'numbers', 'chars'].indexOf(m) === -1) m = 'time';
    state.method = m;
    document.querySelectorAll('[data-method-choice]').forEach(function (b) {
      const on = b.getAttribute('data-method-choice') === m;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    $('panel-time').hidden = m !== 'time';
    $('panel-numbers').hidden = m !== 'numbers';
    $('panel-chars').hidden = m !== 'chars';
    clearMethodErr();
    refreshPreviews();
  }

  function setNumMode(m) {
    state.numMode = m === 'three' ? 'three' : 'two';
    const three = state.numMode === 'three';
    document.querySelectorAll('[data-num-mode]').forEach(function (b) {
      const on = b.getAttribute('data-num-mode') === state.numMode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    $('num-c-field').hidden = !three;
    $('num-hint').textContent = three
      ? '三数起卦：前两数取上下卦，第三数除 6 取动爻。'
      : '两数起卦：前数取上卦、后数取下卦，两数之和除 6 取动爻。';
    clearMethodErr();
    refreshPreviews();
  }

  function readTimeInput() {
    const v = $('time-input').value;
    if (!v) return { error: '请选择起卦时刻，或点「此刻」。' };
    const d = new Date(v);
    if (isNaN(d.getTime())) return { error: '起卦时刻格式不对，请重新选择。' };
    if (d.getTime() < MIN_TIME || d.getTime() > MAX_TIME) return { error: '起卦时刻请选在 1900–2100 年之间。' };
    return { date: d };
  }

  function parseNum(id) {
    const v = $(id).value.trim();
    if (!/^\d+$/.test(v)) return null;
    const n = Number(v);
    if (!isFinite(n) || n < 1 || n > 99999999) return null;
    return n;
  }

  function resultPreview(cast) {
    const res = M.analyze(cast);
    return '上卦 ' + res.upper.name + '（' + cast.upperNum + '）· 下卦 ' + res.lower.name + '（' + cast.lowerNum + '）· ' +
      M.movingLabel(cast.movingNum) + ' → 本卦 ' + res.ben.name;
  }

  function setPreview(el, text, empty) {
    el.textContent = text;
    el.classList.toggle('is-empty', !!empty);
  }

  function refreshPreviews() {
    const now = new Date();

    const t = readTimeInput();
    if (t.error) {
      setPreview($('time-pv-main'), '等待选择起卦时刻', true);
      setPreview($('time-pv-sub'), t.error, true);
    } else {
      const cast = M.castTime(t.date);
      setPreview($('time-pv-main'), cast.headline + (cast.lateZi ? '（晚子时按次日论）' : ''), false);
      setPreview($('time-pv-sub'), resultPreview(cast), false);
    }

    const a = parseNum('num-a');
    const b = parseNum('num-b');
    const three = state.numMode === 'three';
    const c = three ? parseNum('num-c') : null;
    const numPv = $('num-preview');
    if (a == null || b == null || (three && c == null)) {
      setPreview(numPv, three ? '填写三个正整数后，这里会显示卦象预览。' : '填写两个正整数后，这里会显示卦象预览。', true);
    } else {
      setPreview(numPv, resultPreview(M.castNumbers(a, b, c, now)), false);
    }

    const charsPv = $('chars-preview');
    const raw = $('chars-input').value;
    if (!M.cleanChars(raw).length) {
      setPreview(charsPv, '输入字句后，这里会按字数与当前时辰显示卦象预览。', true);
    } else {
      const cast = M.castChars(raw, now);
      setPreview(
        charsPv,
        '共 ' + cast.n + ' 字：上取 ' + cast.upperHalf + '、下取 ' + cast.lowerHalf + '，' + cast.hourBranch.name + '时 → ' + resultPreview(cast),
        false
      );
    }
  }

  function buildCurrentCast() {
    const now = new Date();
    if (state.method === 'time') {
      const t = readTimeInput();
      if (t.error) return { error: t.error, focus: 'time-input' };
      return { cast: M.castTime(t.date) };
    }
    if (state.method === 'numbers') {
      const a = parseNum('num-a');
      if (a == null) return { error: '请填写「上卦之数」：1 以上的整数。', focus: 'num-a' };
      const b = parseNum('num-b');
      if (b == null) return { error: '请填写「下卦之数」：1 以上的整数。', focus: 'num-b' };
      let c = null;
      if (state.numMode === 'three') {
        c = parseNum('num-c');
        if (c == null) return { error: '请填写「动爻之数」：1 以上的整数，或切回两数起卦。', focus: 'num-c' };
      }
      return { cast: M.castNumbers(a, b, c, now) };
    }
    const raw = $('chars-input').value;
    if (!M.cleanChars(raw).length) return { error: '请先输入要起卦的字句（至少一个字）。', focus: 'chars-input' };
    return { cast: M.castChars(raw, now) };
  }

  function doCast() {
    const q = $('question').value.trim();
    clearMethodErr();
    if (!q) {
      $('question').focus();
      return;
    }
    const built = buildCurrentCast();
    if (built.error) {
      $('method-err').textContent = built.error;
      if (built.focus) {
        try { $(built.focus).focus(); } catch (e) {}
      }
      return;
    }
    const cast = built.cast;
    if (!M.validCast(cast)) {
      $('method-err').textContent = '起卦参数有误，请检查后重试。';
      return;
    }
    buzz(10);

    state.question = q;
    state.cast = cast;
    state.result = null;
    state.historyId = null;

    const rec = {
      id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      q: q,
      t: new Date().toISOString(),
      cast: cast
    };
    state.historyId = rec.id;
    historyList.unshift(rec);
    if (historyList.length > HISTORY_MAX) historyList.length = HISTORY_MAX;
    persistHistory();
    refreshHistoryEntry();

    renderResult();
  }

  /* ── 结果渲染 ── */

  function castMetaLine(cast) {
    const title = M.castTitle(cast);
    if (cast.method === 'time') {
      return title + ' · ' + String(cast.headline || '') + ' · ' + String(cast.detail || '');
    }
    const d = new Date(cast.at);
    return String(cast.headline || title) + (isNaN(d.getTime()) ? '' : ' · 起卦于 ' + formatTime(d));
  }

  function triChip(role, tri, cls) {
    const el = document.createElement('span');
    el.className = 'tri-chip ' + cls;
    el.appendChild(document.createTextNode(role + ' '));
    const b = document.createElement('b');
    b.textContent = tri.name;
    el.appendChild(b);
    const i = document.createElement('i');
    i.textContent = '（' + tri.element + '）';
    el.appendChild(i);
    return el;
  }

  function renderStageCard(card, stage, movingIdx) {
    card.textContent = '';
    card.className = 'hex-card stage-' + stage.key;

    const top = document.createElement('div');
    top.className = 'hex-top';
    const role = document.createElement('span');
    role.className = 'hex-role';
    role.textContent = stage.name + ' · ' + stage.role;
    const rel = document.createElement('span');
    rel.className = 'rel-tag tone-' + stage.rel.tone;
    rel.textContent = stage.rel.label;
    top.appendChild(role);
    top.appendChild(rel);

    const head = document.createElement('div');
    head.className = 'hex-head';
    const name = document.createElement('h3');
    name.className = 'hex-name';
    name.textContent = stage.hex.name;
    const glyph = document.createElement('span');
    glyph.className = 'hex-glyph';
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = String.fromCodePoint(0x4dc0 + stage.hex.n - 1);
    head.appendChild(name);
    head.appendChild(glyph);

    const sub = document.createElement('p');
    sub.className = 'hex-sub';
    sub.textContent = '第 ' + stage.hex.n + ' 卦 · ' + stage.hex.u + '上' + stage.hex.l + '下';

    const lines = document.createElement('div');
    lines.className = 'hex-lines';
    const bits = stage.bits;
    const markText = stage.key === 'ben' ? '动' : stage.key === 'bian' ? '变' : '';
    for (let i = 5; i >= 0; i--) {
      const yang = bits[i] === '1';
      const isMoving = stage.key !== 'hu' && i === movingIdx;
      const row = document.createElement('div');
      row.className = 'hline ' + (yang ? 'yang' : 'yin') + (isMoving ? ' moving' : '');

      const tag = document.createElement('span');
      tag.className = 'h-tag';
      tag.textContent = M.lineTag(i, bits);

      const bar = document.createElement('span');
      bar.className = 'h-bar';
      bar.appendChild(document.createElement('i'));
      bar.appendChild(document.createElement('i'));

      const mark = document.createElement('span');
      mark.className = 'h-mark';
      mark.textContent = isMoving ? markText : '';

      row.appendChild(tag);
      row.appendChild(bar);
      row.appendChild(mark);
      lines.appendChild(row);
    }

    const chips = document.createElement('div');
    chips.className = 'hex-chips';
    chips.appendChild(triChip('体', stage.ti, 'tri-ti'));
    chips.appendChild(triChip('用', stage.yong, 'tri-yong'));

    card.appendChild(top);
    card.appendChild(head);
    card.appendChild(sub);
    card.appendChild(lines);
    card.appendChild(chips);
  }

  function verdictTone(code) {
    if (code === 'ji' || code === 'pianji') return 'good';
    if (code === 'ping') return 'ok';
    if (code === 'piannan') return 'warn';
    return 'bad';
  }

  function renderVerdict(res) {
    const box = $('verdict-box');
    box.textContent = '';
    box.className = 'verdict-box tone-' + verdictTone(res.verdict.code);

    const seal = document.createElement('div');
    seal.className = 'verdict-seal';
    seal.textContent = res.verdict.label;

    const body = document.createElement('div');
    body.className = 'verdict-body';
    const cap = document.createElement('p');
    cap.className = 'verdict-cap';
    cap.textContent = '综合评定';
    const text = document.createElement('p');
    text.className = 'verdict-text';
    text.textContent = res.verdict.text;
    const combo = document.createElement('p');
    combo.className = 'verdict-combo';
    combo.textContent = res.combo;
    body.appendChild(cap);
    body.appendChild(text);
    body.appendChild(combo);

    box.appendChild(seal);
    box.appendChild(body);
  }

  function renderDuanRows(res) {
    const wrap = $('duan-rows');
    wrap.textContent = '';
    res.stages.forEach(function (stage) {
      const row = document.createElement('div');
      row.className = 'duan-row';

      const head = document.createElement('div');
      head.className = 'duan-row-head';
      const name = document.createElement('span');
      name.className = 'duan-stage';
      name.appendChild(document.createTextNode(stage.name));
      const em = document.createElement('em');
      em.textContent = stage.role;
      name.appendChild(em);
      const rel = document.createElement('span');
      rel.className = 'rel-tag tone-' + stage.rel.tone;
      rel.textContent = stage.rel.label;
      head.appendChild(name);
      head.appendChild(rel);

      const pair = document.createElement('p');
      pair.className = 'duan-pair';
      [['体', stage.ti], ['用', stage.yong]].forEach(function (it, idx) {
        if (idx) pair.appendChild(document.createTextNode(' · '));
        pair.appendChild(document.createTextNode(it[0] + ' '));
        const b = document.createElement('b');
        b.textContent = it[1].name;
        pair.appendChild(b);
        const i = document.createElement('i');
        i.textContent = '（' + it[1].element + '）';
        pair.appendChild(i);
      });

      const desc = document.createElement('p');
      desc.className = 'duan-desc';
      desc.textContent = stage.rel.desc;

      row.appendChild(head);
      row.appendChild(pair);
      row.appendChild(desc);
      wrap.appendChild(row);
    });
  }

  function renderSeason(res) {
    const el = $('season-strip');
    el.textContent = '';

    const head = document.createElement('p');
    head.className = 'season-head';
    const cap = document.createElement('span');
    cap.className = 'season-cap';
    cap.textContent = '月令旺衰';
    const chip = document.createElement('span');
    chip.className = 'season-chip';
    chip.textContent = res.season.state;
    const txt = document.createElement('span');
    txt.textContent = '农历' + res.season.label + ' · ' + res.season.lingText + ' · 体卦' + res.season.state;
    head.appendChild(cap);
    head.appendChild(chip);
    head.appendChild(txt);

    const desc = document.createElement('p');
    desc.className = 'season-desc';
    desc.textContent = res.season.desc;

    el.appendChild(head);
    el.appendChild(desc);
  }

  function renderPlain(res) {
    const wrap = $('plain-list');
    wrap.textContent = '';
    res.reading.forEach(function (p) {
      const el = document.createElement('p');
      const strong = document.createElement('strong');
      strong.textContent = p.label + '：';
      el.appendChild(strong);
      el.appendChild(document.createTextNode(p.text));
      wrap.appendChild(el);
    });
  }

  function renderQuotes(res) {
    const list = $('quote-list');
    list.textContent = '';
    res.quotes.forEach(function (q) {
      const main = q.tag === '动爻';
      const bq = document.createElement('blockquote');
      bq.className = 'quote' + (main ? ' is-main' : '');

      const src = document.createElement('p');
      src.className = 'q-src';
      src.textContent = q.src;
      if (main) {
        const flag = document.createElement('span');
        flag.className = 'q-flag';
        flag.textContent = '重点';
        src.appendChild(flag);
      }

      const txt = document.createElement('p');
      txt.className = 'q-text';
      txt.textContent = q.text;

      bq.appendChild(src);
      bq.appendChild(txt);
      list.appendChild(bq);
    });
  }

  function renderRecordSteps(cast) {
    const list = $('record-list');
    list.textContent = '';
    const items = (cast.steps || []).map(function (s) {
      return { k: String((s && s.k) || ''), v: String((s && s.v) || '') };
    });
    const at = new Date(cast.at);
    if (!isNaN(at.getTime())) {
      items.push({ k: '起卦于', v: cast.method === 'time' ? String(cast.detail || formatTime(at)) : formatTime(at) });
    }
    items.forEach(function (s) {
      const li = document.createElement('li');
      const k = document.createElement('span');
      k.className = 'rec-k';
      k.textContent = s.k;
      const v = document.createElement('span');
      v.className = 'rec-v';
      v.textContent = s.v;
      li.appendChild(k);
      li.appendChild(v);
      list.appendChild(li);
    });
  }

  function renderResult() {
    const res = M.analyze(state.cast);
    state.result = res;

    $('result-question').textContent = state.question;
    $('result-meta').textContent = castMetaLine(state.cast);

    const cards = { ben: $('ben-card'), hu: $('hu-card'), bian: $('bian-card') };
    res.stages.forEach(function (stage) {
      renderStageCard(cards[stage.key], stage, res.movingIdx);
    });

    renderVerdict(res);
    renderDuanRows(res);
    renderSeason(res);
    renderPlain(res);
    renderQuotes(res);
    renderRecordSteps(state.cast);

    showStage('result');
    resetAiPanel();
    try {
      $('btn-copy').focus({ preventScroll: true });
    } catch (e) {}
  }

  /* ── AI 深度解读与追问 ── */

  const AI = window.YI_AI;
  const settingsDialog = $('settings-dialog');
  const aiFormEl = $('ai-form');
  const aiState = {
    controller: null,
    running: false,
    kind: null, // 'initial' | 'follow' | null
    text: '',
    done: false,
    label: '',
    turns: [], // [{ q, a, status, note, _aEl }]
    prev: null // 重新生成前暂存的旧解读，新内容毫无产出时用于恢复
  };

  function aiCfg() {
    return AI.getConfig();
  }

  function aiProviderLabel(cfg) {
    const p = AI.PRESETS[cfg.provider];
    return (p ? p.name : '自定义') + ' · ' + cfg.model;
  }

  function setAiError(msg) {
    $('ai-error').textContent = msg || '';
  }

  function cleanAiText(t) {
    return String(t || '')
      .replace(/\*\*/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/^\s+/, '');
  }

  function aiReadingText() {
    return cleanAiText(aiState.text).trim();
  }

  function aiLabelNow() {
    const cfg = aiCfg();
    return aiState.label || (cfg ? aiProviderLabel(cfg) : '');
  }

  function aiFootnote(label) {
    return '以上解读由 ' + label + ' 生成，仅供文化体验与娱乐参考。';
  }

  function restorePrevAi() {
    const prev = aiState.prev;
    aiState.prev = null;
    if (!prev || !prev.text) return false;
    aiState.text = prev.text;
    aiState.done = prev.done;
    aiState.label = prev.label;
    aiState.turns = prev.turns;
    const textEl = $('ai-text');
    textEl.textContent = cleanAiText(prev.text).trim();
    textEl.classList.remove('is-streaming');
    $('ai-output').hidden = false;
    const label = prev.label || (aiCfg() ? aiProviderLabel(aiCfg()) : 'AI');
    $('ai-footnote').textContent = aiFootnote(label);
    renderThread();
    return true;
  }

  function renderThread() {
    const thread = $('ai-thread');
    thread.textContent = '';
    aiState.turns.forEach(function (t) {
      const wrap = document.createElement('div');
      wrap.className = 'ai-turn';

      const q = document.createElement('p');
      q.className = 'ai-q';
      const tag = document.createElement('span');
      tag.className = 'ai-q-tag';
      tag.textContent = '追问';
      q.appendChild(tag);
      q.appendChild(document.createTextNode(t.q));

      const a = document.createElement('div');
      a.className = 'ai-text ai-turn-a';
      a.textContent = cleanAiText(t.a || '');
      if (t.status === 'streaming') a.classList.add('is-streaming');
      t._aEl = a;

      wrap.appendChild(q);
      wrap.appendChild(a);
      if (t.note) {
        const note = document.createElement('p');
        note.className = 'ai-turn-note';
        note.textContent = t.note;
        wrap.appendChild(note);
      }
      thread.appendChild(wrap);
    });
    thread.hidden = aiState.turns.length === 0;
  }

  function syncFollowControls() {
    const following = aiState.kind === 'follow' && aiState.running;
    $('btn-ai-follow').textContent = following ? '停止' : '追问';
    $('ai-follow-input').disabled = following;
    $('btn-ai-run').disabled = following;
  }

  function refreshFollowUi() {
    const ready = AI.isReady(aiCfg());
    const hasReading = !!aiReadingText();
    const initialRunning = aiState.kind === 'initial' && aiState.running;
    const show = !!state.result && ready && hasReading && !initialRunning;
    $('ai-follow-form').hidden = !show;
    if (!show) $('ai-follow-err').textContent = '';
    $('ai-thread').hidden = aiState.turns.length === 0;
    syncFollowControls();
  }

  function refreshAiIdle() {
    const cfg = aiCfg();
    const ready = AI.isReady(cfg);
    const hint = $('ai-hint');
    const btn = $('btn-ai-run');
    const hasReading = !!aiReadingText();
    btn.disabled = false;
    btn.classList.remove('btn-ghost', 'btn-accent');
    if (ready) {
      btn.classList.add('btn-accent');
      if (hasReading) {
        hint.textContent = '已配置 ' + aiProviderLabel(cfg) + '。还想追问，可以在下方接着问；也可以重新生成整段解读。';
        btn.textContent = '重新生成解读';
      } else {
        hint.textContent = '已配置 ' + aiProviderLabel(cfg) + '。点一下，AI 会结合你问的具体问题来解这一卦；不想用也没关系，上面的默认解读不受影响。';
        btn.textContent = '让 AI 解读我的问题';
      }
    } else {
      btn.classList.add('btn-ghost');
      btn.textContent = '配置 AI';
      hint.textContent = '还没配置 AI 大模型。点下方按钮或右上角设置，填入你自己的 API Key，AI 会结合所问、卦象和经文来解读；不配置也不影响上面的默认解读。';
    }
    refreshFollowUi();
  }

  function resetAiPanel() {
    if (aiState.controller) {
      try { aiState.controller.abort(); } catch (e) {}
    }
    aiState.controller = null;
    aiState.running = false;
    aiState.kind = null;
    aiState.text = '';
    aiState.done = false;
    aiState.label = '';
    aiState.turns = [];
    aiState.prev = null;
    const textEl = $('ai-text');
    textEl.textContent = '';
    textEl.classList.remove('is-streaming');
    $('ai-output').hidden = true;
    $('ai-footnote').textContent = '';
    $('ai-follow-err').textContent = '';
    const input = $('ai-follow-input');
    input.value = '';
    input.disabled = false;
    input.style.height = '';
    renderThread();
    setAiError('');
    refreshAiIdle();
  }

  /* ── 设置面板 ── */

  function refreshSettingsUi() {
    const cfg = aiCfg();
    const desc = $('settings-ai-desc');
    if (AI.isReady(cfg)) {
      desc.textContent = '已配置 ' + aiProviderLabel(cfg);
      desc.classList.add('is-on');
    } else {
      desc.textContent = '未配置 · 使用默认解读';
      desc.classList.remove('is-on');
    }
  }

  function fillAiForm() {
    const cfg = aiCfg();
    const provider = cfg && AI.PRESETS[cfg.provider] ? cfg.provider : 'deepseek';
    const preset = AI.PRESETS[provider];
    $('ai-provider').value = provider;
    $('ai-key').value = cfg ? cfg.key : '';
    $('ai-base').value = (cfg && cfg.base) || preset.base;
    $('ai-model').value = (cfg && cfg.model) || preset.model;
    $('ai-form-err').textContent = '';
  }

  function showSettingsView(view) {
    const showAi = view === 'ai';
    if (!showAi) cancelModelScan();
    $('settings-main').hidden = showAi;
    aiFormEl.hidden = !showAi;
    $('settings-title').textContent = showAi ? 'AI 大模型' : '设置';
    $('settings-back').hidden = !showAi;
    refreshSettingsUi();
    if (showAi) fillAiForm();
  }

  function openSettings(view) {
    const showAi = view === 'ai';
    showSettingsView(showAi ? 'ai' : 'main');
    if (typeof settingsDialog.showModal === 'function') {
      if (!settingsDialog.open) settingsDialog.showModal();
    } else {
      settingsDialog.setAttribute('open', '');
    }
    if (showAi) setTimeout(function () { $('ai-key').focus(); }, 40);
  }

  function closeSettings() {
    cancelModelScan();
    if (modelDialog.open) closeModelDialog();
    if (typeof settingsDialog.close === 'function') settingsDialog.close();
    else settingsDialog.removeAttribute('open');
  }

  /* ── 模型列表扫描 ── */

  const modelDialog = $('model-dialog');
  const modelScan = { controller: null, loading: false, items: [] };

  function setScanLoading(on) {
    modelScan.loading = on;
    const btn = $('btn-ai-models');
    btn.disabled = on;
    btn.classList.toggle('is-loading', on);
    btn.setAttribute('aria-busy', on ? 'true' : 'false');
    $('ai-scan-text').textContent = on ? '扫描中…' : '刷新模型';
  }

  function cancelModelScan() {
    if (modelScan.controller) {
      const c = modelScan.controller;
      modelScan.controller = null;
      try { c.abort(); } catch (e) {}
    }
    if (modelScan.loading) setScanLoading(false);
  }

  function renderModelList() {
    const list = $('model-list');
    const emptyEl = $('model-empty');
    const q = $('model-search').value.trim().toLowerCase();
    const cur = $('ai-model').value.trim();
    const items = modelScan.items.filter(function (id) {
      return !q || id.toLowerCase().indexOf(q) !== -1;
    });
    list.textContent = '';
    items.forEach(function (id) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'model-opt';
      btn.setAttribute('data-model', id);
      if (id === cur) btn.classList.add('is-on');
      const name = document.createElement('span');
      name.className = 'mo-name';
      name.textContent = id;
      btn.appendChild(name);
      if (id === cur) {
        const tag = document.createElement('span');
        tag.className = 'mo-tag';
        tag.textContent = '当前';
        btn.appendChild(tag);
      }
      btn.addEventListener('click', function () { chooseModel(id); });
      li.appendChild(btn);
      list.appendChild(li);
    });
    const has = items.length > 0;
    list.hidden = !has;
    emptyEl.hidden = has;
  }

  function openModelDialog(ids, meta) {
    modelScan.items = ids;
    $('model-search').value = '';
    $('model-note').textContent = '已获取 ' + ids.length + ' 个可用模型' + (meta ? '（' + meta + '）' : '') + '，点选即填入「模型」栏，也可随时手动修改。';
    renderModelList();
    if (typeof modelDialog.showModal === 'function') {
      if (!modelDialog.open) modelDialog.showModal();
    } else {
      modelDialog.setAttribute('open', '');
    }
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (!coarse) $('model-search').focus();
  }

  function closeModelDialog() {
    if (typeof modelDialog.close === 'function') modelDialog.close();
    else modelDialog.removeAttribute('open');
  }

  function chooseModel(id) {
    $('ai-model').value = id;
    $('ai-form-err').textContent = '';
    closeModelDialog();
    try { $('ai-model').focus({ preventScroll: true }); } catch (e) {}
  }

  async function scanModels() {
    if (modelScan.loading) return;
    const key = $('ai-key').value.trim();
    const base = $('ai-base').value.trim();
    const errEl = $('ai-form-err');
    errEl.textContent = '';
    if (!key) {
      errEl.textContent = '请先填写 API Key，再扫描可用模型。';
      $('ai-key').focus();
      return;
    }
    if (!/^https?:\/\//i.test(base)) {
      errEl.textContent = '接口地址需要以 http:// 或 https:// 开头，例如 https://api.deepseek.com/v1';
      $('ai-base').focus();
      return;
    }
    const provider = $('ai-provider').value;
    const preset = AI.PRESETS[provider];
    const meta = (preset && provider !== 'custom' ? preset.name + ' · ' : '') + base.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    modelScan.controller = controller;
    setScanLoading(true);
    try {
      const ids = await AI.listModels({ key: key, base: base }, controller ? controller.signal : undefined);
      if (modelScan.controller !== controller) return;
      modelScan.controller = null;
      setScanLoading(false);
      openModelDialog(ids, meta);
    } catch (e) {
      if (modelScan.controller !== controller) return;
      modelScan.controller = null;
      setScanLoading(false);
      errEl.textContent = (e && e.message) || '扫描模型失败，请稍后再试，或直接手动输入模型名称。';
    }
  }

  function stopAi() {
    if (aiState.kind !== 'initial' || !aiState.running) return;
    const controller = aiState.controller;
    aiState.controller = null;
    aiState.running = false;
    aiState.kind = null;
    if (controller) {
      try { controller.abort(); } catch (e) {}
    }

    const textEl = $('ai-text');
    textEl.classList.remove('is-streaming');
    if (aiReadingText()) {
      aiState.prev = null;
      $('ai-footnote').textContent = '已停止生成，以上是已经写出的部分，仅供参考。';
      refreshAiIdle();
      syncHistoryAi();
    } else if (restorePrevAi()) {
      refreshAiIdle();
    } else {
      $('ai-output').hidden = true;
      $('ai-footnote').textContent = '';
      refreshAiIdle();
    }
  }

  function autoGrowFollow() {
    const ta = $('ai-follow-input');
    ta.style.height = 'auto';
    ta.style.height = Math.max(42, Math.min(ta.scrollHeight, 108)) + 'px';
  }

  function stopFollow() {
    if (aiState.kind !== 'follow' || !aiState.running) return;
    const controller = aiState.controller;
    aiState.controller = null;
    aiState.running = false;
    aiState.kind = null;
    if (controller) {
      try { controller.abort(); } catch (e) {}
    }

    const turn = aiState.turns[aiState.turns.length - 1];
    if (turn && turn.status === 'streaming') {
      const partial = cleanAiText(turn.a).trim();
      if (partial) {
        turn.a = partial;
        turn.status = 'stopped';
        turn.note = '已停止生成，以上是已经写出的部分，仅供参考。';
      } else {
        aiState.turns.pop();
        const input = $('ai-follow-input');
        if (!input.value.trim()) {
          input.value = turn.q;
          autoGrowFollow();
        }
      }
    }
    renderThread();
    refreshFollowUi();
    syncHistoryAi();
  }

  function askFollowUp() {
    if (aiState.running) return;
    if (!state.result) return;
    const input = $('ai-follow-input');
    const q = input.value.trim();
    if (!q) {
      input.focus();
      return;
    }
    const cfg = aiCfg();
    if (!AI.isReady(cfg)) {
      refreshAiIdle();
      openSettings('ai');
      return;
    }
    const reading = aiReadingText();
    if (!reading) return;

    const prior = aiState.turns
      .filter(function (t) { return t.a && t.a.trim(); })
      .map(function (t) { return { q: t.q, a: cleanAiText(t.a).trim() }; });
    const messages = AI.buildFollowUpMessages(state.question, state.result, reading, prior, q);

    if (aiState.controller) {
      try { aiState.controller.abort(); } catch (e) {}
    }
    const controller = new AbortController();
    aiState.controller = controller;
    aiState.running = true;
    aiState.kind = 'follow';
    aiState.label = aiProviderLabel(cfg);
    aiState.prev = null;
    $('ai-follow-err').textContent = '';
    setAiError('');

    const turn = { q: q, a: '', status: 'streaming', note: '', _aEl: null };
    aiState.turns.push(turn);
    renderThread();
    $('ai-thread').hidden = false;
    input.value = '';
    input.style.height = '';
    refreshFollowUi();

    AI.streamChat(cfg, messages, function (_delta, all) {
      if (aiState.controller !== controller) return;
      turn.a = all;
      if (turn._aEl) turn._aEl.textContent = cleanAiText(all);
    }, controller.signal).then(function (full) {
      if (aiState.controller !== controller) return;
      aiState.controller = null;
      aiState.running = false;
      aiState.kind = null;
      turn.a = cleanAiText(full).trim();
      turn.status = 'done';
      renderThread();
      refreshFollowUi();
      syncHistoryAi();
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      if (aiState.controller !== controller) return;
      aiState.controller = null;
      aiState.running = false;
      aiState.kind = null;
      const partial = cleanAiText(turn.a).trim();
      if (partial) {
        turn.a = partial;
        turn.status = 'stopped';
        turn.note = '生成中断，以上是已经写出的部分。';
      } else {
        aiState.turns.pop();
        input.value = q;
        autoGrowFollow();
      }
      renderThread();
      $('ai-follow-err').textContent = (err && err.message) || '追问失败，请稍后再试。';
      refreshFollowUi();
      syncHistoryAi();
      if (!partial) input.focus();
    });
  }

  function runAi() {
    if (aiState.running) {
      if (aiState.kind === 'initial') stopAi();
      return;
    }
    if (!AI.isReady(aiCfg())) {
      openSettings('ai');
      return;
    }
    if (!state.result) return;

    const cfg = aiCfg();
    const btn = $('btn-ai-run');
    const textEl = $('ai-text');
    if (aiState.controller) {
      try { aiState.controller.abort(); } catch (e) {}
    }
    const hadText = !!aiReadingText();
    aiState.prev = hadText ? {
      text: aiState.text,
      done: aiState.done,
      label: aiState.label,
      turns: aiState.turns.map(function (t) {
        return { q: t.q, a: t.a, status: 'done', note: '', _aEl: null };
      })
    } : null;
    const controller = new AbortController();
    aiState.controller = controller;
    aiState.running = true;
    aiState.kind = 'initial';
    aiState.text = '';
    aiState.done = false;
    aiState.label = aiProviderLabel(cfg);
    aiState.turns = [];
    renderThread();
    $('ai-follow-input').value = '';
    $('ai-follow-input').style.height = '';
    setAiError('');
    $('ai-follow-err').textContent = '';
    $('ai-output').hidden = false;
    $('ai-footnote').textContent = '';
    textEl.textContent = '';
    textEl.classList.add('is-streaming');
    btn.disabled = false;
    btn.textContent = '停止生成';
    refreshFollowUi();

    AI.streamChat(cfg, AI.buildMessages(state.question, state.result), function (_delta, all) {
      if (aiState.controller !== controller) return;
      aiState.text = all;
      textEl.textContent = cleanAiText(all);
    }, controller.signal).then(function (full) {
      if (aiState.controller !== controller) return;
      aiState.controller = null;
      aiState.running = false;
      aiState.kind = null;
      aiState.prev = null;
      aiState.text = cleanAiText(full).trim();
      aiState.done = true;
      textEl.textContent = aiState.text;
      textEl.classList.remove('is-streaming');
      $('ai-footnote').textContent = aiFootnote(aiState.label);
      refreshAiIdle();
      syncHistoryAi();
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      if (aiState.controller !== controller) return;
      aiState.controller = null;
      aiState.running = false;
      aiState.kind = null;
      textEl.classList.remove('is-streaming');
      if (aiReadingText()) {
        aiState.prev = null;
        syncHistoryAi();
        refreshAiIdle();
      } else {
        const restored = restorePrevAi();
        refreshAiIdle();
        if (!restored) btn.textContent = '重试';
      }
      setAiError((err && err.message) || '解读失败，请稍后再试。');
    });
  }

  function restoreAiFromRecord(rec) {
    const ai = rec.ai;
    if (!ai || !ai.text) return;
    aiState.prev = null;
    aiState.text = cleanAiText(ai.text).trim();
    aiState.done = true;
    aiState.label = ai.label || '';
    aiState.turns = (ai.turns || [])
      .filter(function (t) { return t && t.q && t.a; })
      .map(function (t) {
        return { q: String(t.q), a: cleanAiText(t.a).trim(), status: 'done', note: '', _aEl: null };
      });
    const textEl = $('ai-text');
    textEl.textContent = aiState.text;
    textEl.classList.remove('is-streaming');
    $('ai-output').hidden = false;
    const label = aiState.label || (aiCfg() ? aiProviderLabel(aiCfg()) : 'AI');
    $('ai-footnote').textContent = aiFootnote(label);
    renderThread();
    refreshAiIdle();
  }

  /* ── 历史卦例 ── */

  const historyDialog = $('history-dialog');

  function validHistoryRecord(r) {
    if (!r || typeof r !== 'object') return false;
    if (typeof r.q !== 'string' || !r.q) return false;
    if (!r.id || !r.t) return false;
    return M.validCast(r.cast);
  }

  function loadHistory() {
    historyList = [];
    try {
      const raw = window.localStorage.getItem(HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) historyList = arr.filter(validHistoryRecord).slice(0, HISTORY_MAX);
    } catch (e) {
      historyList = [];
    }
    refreshHistoryEntry();
  }

  function persistHistory() {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(historyList));
    } catch (e) {
      historyList = historyList.slice(0, 10);
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(historyList));
      } catch (e2) {}
    }
  }

  function refreshHistoryEntry() {
    $('btn-history').hidden = historyList.length === 0;
    $('history-count').textContent = historyList.length ? String(historyList.length) : '';
  }

  function currentHistoryRecord() {
    if (!state.historyId) return null;
    for (let i = 0; i < historyList.length; i++) {
      if (historyList[i].id === state.historyId) return historyList[i];
    }
    return null;
  }

  function syncHistoryAi() {
    const rec = currentHistoryRecord();
    if (!rec) return;
    const text = aiReadingText();
    const turns = aiState.turns
      .filter(function (t) { return t.q && t.a && t.a.trim(); })
      .map(function (t) { return { q: t.q, a: cleanAiText(t.a).trim() }; });
    if (!text && !turns.length) {
      if (rec.ai) {
        delete rec.ai;
        persistHistory();
      }
      return;
    }
    rec.ai = { text: text, label: aiLabelNow(), turns: turns };
    persistHistory();
  }

  function historyHexName(rec) {
    try {
      const res = M.analyze(rec.cast);
      return res.ben.name + ' 之 ' + res.bian.name + ' · ' + res.verdict.label;
    } catch (e) {
      return '';
    }
  }

  function renderHistoryList() {
    const list = $('history-list');
    list.textContent = '';
    $('history-title').textContent = historyList.length ? '历史卦例 · ' + historyList.length : '历史卦例';
    $('history-empty').hidden = historyList.length > 0;
    list.hidden = historyList.length === 0;

    historyList.forEach(function (rec) {
      const li = document.createElement('li');
      li.className = 'history-item';

      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'history-open';
      open.addEventListener('click', function () { openHistoryRecord(rec.id); });

      const q = document.createElement('p');
      q.className = 'hi-q';
      q.textContent = rec.q;

      const meta = document.createElement('p');
      meta.className = 'hi-meta';
      const hex = document.createElement('span');
      hex.className = 'hi-hex';
      hex.textContent = historyHexName(rec);
      meta.appendChild(hex);
      const d = new Date(rec.t);
      if (!isNaN(d.getTime())) {
        const time = document.createElement('span');
        time.textContent = formatTime(d);
        meta.appendChild(time);
      }

      const tags = document.createElement('p');
      tags.className = 'hi-meta';
      const mtag = document.createElement('span');
      mtag.className = 'hi-tag';
      mtag.textContent = M.METHOD_NAMES[rec.cast.method] || '起卦';
      tags.appendChild(mtag);
      if (rec.ai && rec.ai.text) {
        const atag = document.createElement('span');
        atag.className = 'hi-tag hi-tag-ai';
        const n = rec.ai.turns && rec.ai.turns.length ? ' · 追问 ' + rec.ai.turns.length : '';
        atag.textContent = '含 AI 解读' + n;
        tags.appendChild(atag);
      }

      open.appendChild(q);
      open.appendChild(meta);
      open.appendChild(tags);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'history-del';
      del.title = '删除';
      del.setAttribute('aria-label', '删除这条卦例');
      del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"></path><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>';
      del.addEventListener('click', function () { deleteHistoryRecord(rec.id); });

      li.appendChild(open);
      li.appendChild(del);
      list.appendChild(li);
    });
  }

  function openHistory() {
    renderHistoryList();
    if (typeof historyDialog.showModal === 'function') {
      if (!historyDialog.open) historyDialog.showModal();
    } else {
      historyDialog.setAttribute('open', '');
    }
  }

  function closeHistory() {
    if (typeof historyDialog.close === 'function') historyDialog.close();
    else historyDialog.removeAttribute('open');
  }

  function deleteHistoryRecord(id) {
    const before = historyList.length;
    historyList = historyList.filter(function (r) { return r.id !== id; });
    if (historyList.length === before) return;
    if (state.historyId === id) state.historyId = null;
    persistHistory();
    renderHistoryList();
    refreshHistoryEntry();
  }

  function openHistoryRecord(id) {
    let rec = null;
    for (let i = 0; i < historyList.length; i++) {
      if (historyList[i].id === id) {
        rec = historyList[i];
        break;
      }
    }
    if (!rec) return;
    closeHistory();

    state.question = rec.q;
    state.cast = rec.cast;
    state.historyId = rec.id;
    state.result = null;

    $('question').value = rec.q;
    updateGoState();

    renderResult();
    restoreAiFromRecord(rec);
  }

  /* ── 复制与分享 ── */

  function recordText() {
    const res = state.result;
    const cast = res.cast;
    const lines = [];
    lines.push('【梅花心易】' + M.castTitle(cast));
    lines.push('所问：' + state.question);
    lines.push('起卦：' + castMetaLine(cast));
    lines.push('');
    lines.push('起卦推演：');
    (cast.steps || []).forEach(function (s, i) {
      lines.push(i + 1 + '. ' + s.k + '：' + s.v);
    });
    lines.push('');
    lines.push('本卦：' + res.ben.name + '（第' + res.ben.n + '卦 · ' + res.ben.u + '上' + res.ben.l + '下）');
    lines.push('卦辞：' + res.ben.jud);
    lines.push('大象：' + res.ben.xiang);
    lines.push('互卦：' + res.hu.name + '（第' + res.hu.n + '卦 · ' + res.hu.u + '上' + res.hu.l + '下）');
    lines.push('卦辞：' + res.hu.jud);
    lines.push('变卦：' + res.bian.name + '（第' + res.bian.n + '卦 · ' + res.bian.u + '上' + res.bian.l + '下）');
    lines.push('卦辞：' + res.bian.jud);
    lines.push('动爻：' + res.movingName + '（' + res.ben.name + ' · ' + res.movingTag + '）');
    lines.push('');
    lines.push('体用断卦：');
    lines.push('· 本卦：体 ' + res.ti.name + '（' + res.ti.element + '）· 用 ' + res.yong.name + '（' + res.yong.element + '）→ ' + res.benRel.label);
    lines.push('· 互卦：体 ' + res.huTi.name + '（' + res.huTi.element + '）· 用 ' + res.huYong.name + '（' + res.huYong.element + '）→ ' + res.huRel.label);
    lines.push('· 变卦：体 ' + res.ti.name + '（' + res.ti.element + '）· 用 ' + res.bianYong.name + '（' + res.bianYong.element + '）→ ' + res.bianRel.label);
    lines.push('· 月令：' + res.season.label + ' · ' + res.season.lingText + ' · 体卦' + res.season.state);
    lines.push('· 评定：' + res.verdict.label + '。' + res.verdict.text + res.combo);
    lines.push('');
    lines.push('白话解读：');
    res.reading.forEach(function (p) { lines.push('· ' + p.label + '：' + p.text); });
    lines.push('');
    lines.push('经典原文：');
    res.quotes.forEach(function (q) { lines.push('· ' + q.src + '：' + q.text + (q.tag === '动爻' ? '（重点）' : '')); });
    const aiText = aiReadingText();
    const aiTurns = aiState.turns
      .map(function (t) { return { q: t.q, a: cleanAiText(t.a).trim() }; })
      .filter(function (t) { return t.q && t.a; });
    if (aiText || aiTurns.length) {
      const label = aiLabelNow();
      lines.push('');
      lines.push('AI 解读' + (label ? '（' + label + '）' : '') + '：');
      if (aiText) lines.push(aiText);
      aiTurns.forEach(function (t) {
        lines.push('');
        lines.push('追问：' + t.q);
        lines.push('答：' + t.a);
      });
    }
    lines.push('');
    lines.push('—— 梅花心易 · 仅供传统文化体验与娱乐参考');
    return lines.join('\n');
  }

  function copyRecord() {
    if (!state.result) return;
    const text = recordText();

    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      ta.remove();
      toast(ok ? '卦例已复制' : '复制失败，请手动选择文本');
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('卦例已复制');
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  function shareRecord() {
    if (!state.result) return;
    const res = state.result;
    const title = '梅花心易 · ' + res.ben.name + (res.ben.n !== res.bian.n ? ' 之 ' + res.bian.name : '');
    const text = recordText();
    const P = nativePlugins();
    if (P && P.Share && typeof P.Share.share === 'function') {
      P.Share.share({ title: title, text: text, dialogTitle: '分享卦例' }).catch(function (err) {
        if (err && /cancel/i.test(String(err.message || err))) return;
        copyRecord();
      });
      return;
    }
    if (!navigator.share) {
      copyRecord();
      return;
    }
    navigator.share({ title: title, text: text }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      copyRecord();
    });
  }

  function resetAll() {
    state.question = '';
    state.cast = null;
    state.result = null;
    state.historyId = null;
    $('question').value = '';
    $('num-a').value = '';
    $('num-b').value = '';
    $('num-c').value = '';
    $('chars-input').value = '';
    clearMethodErr();
    timeAuto = true;
    syncTimeInputNow();
    updateGoState();
    resetAiPanel();
    showStage('ask');
    refreshPreviews();
    setTimeout(function () { $('question').focus(); }, 80);
  }

  /* ── 事件绑定 ── */

  function onTimeEdit() {
    timeAuto = false;
    clearMethodErr();
    refreshPreviews();
  }

  function onFieldEnter(e) {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      doCast();
    }
  }

  $('question').addEventListener('input', updateGoState);

  $('question').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      doCast();
    }
  });

  $('btn-go').addEventListener('click', doCast);

  document.querySelectorAll('[data-method-choice]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setMethod(btn.getAttribute('data-method-choice'));
    });
  });

  document.querySelectorAll('[data-num-mode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setNumMode(btn.getAttribute('data-num-mode'));
    });
  });

  $('time-input').addEventListener('input', onTimeEdit);
  $('time-input').addEventListener('change', onTimeEdit);

  $('btn-now').addEventListener('click', function () {
    timeAuto = true;
    syncTimeInputNow();
    clearMethodErr();
    refreshPreviews();
  });

  ['num-a', 'num-b', 'num-c'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      clearMethodErr();
      refreshPreviews();
    });
    $(id).addEventListener('keydown', onFieldEnter);
  });

  $('btn-rand-num').addEventListener('click', function () {
    const r = function () { return String(Math.floor(Math.random() * 99) + 1); };
    $('num-a').value = r();
    $('num-b').value = r();
    if (state.numMode === 'three') $('num-c').value = r();
    clearMethodErr();
    refreshPreviews();
    buzz(8);
  });

  $('chars-input').addEventListener('input', function () {
    clearMethodErr();
    refreshPreviews();
  });
  $('chars-input').addEventListener('keydown', onFieldEnter);

  $('btn-share').addEventListener('click', shareRecord);
  $('btn-copy').addEventListener('click', copyRecord);
  $('btn-again').addEventListener('click', resetAll);

  $('btn-history').addEventListener('click', openHistory);
  $('history-close').addEventListener('click', closeHistory);
  historyDialog.addEventListener('click', function (e) {
    if (e.target === historyDialog) closeHistory();
  });

  /* ── 主题事件 ── */

  document.querySelectorAll('[data-theme-choice]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyTheme(btn.getAttribute('data-theme-choice'), true);
    });
  });

  if (themeMedia) {
    const onSchemeChange = function () {
      if (themePref === 'system') applyTheme('system', false);
    };
    if (themeMedia.addEventListener) themeMedia.addEventListener('change', onSchemeChange);
    else if (themeMedia.addListener) themeMedia.addListener(onSchemeChange);
  }

  /* ── 设置事件 ── */

  $('btn-settings').addEventListener('click', function () { openSettings('main'); });
  $('settings-close').addEventListener('click', closeSettings);
  $('settings-back').addEventListener('click', function () { showSettingsView('main'); });

  $('settings-ai-row').addEventListener('click', function () {
    showSettingsView('ai');
    setTimeout(function () { $('ai-key').focus(); }, 40);
  });

  settingsDialog.addEventListener('click', function (e) {
    if (e.target === settingsDialog) closeSettings();
  });
  settingsDialog.addEventListener('close', function () { cancelModelScan(); });

  /* ── AI 事件 ── */

  $('btn-ai-run').addEventListener('click', runAi);
  $('btn-ai-settings').addEventListener('click', function () { openSettings('ai'); });

  $('btn-ai-models').addEventListener('click', scanModels);
  $('model-close').addEventListener('click', closeModelDialog);
  $('model-search').addEventListener('input', renderModelList);
  $('model-search').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const first = document.querySelector('#model-list .model-opt');
      if (first) chooseModel(first.getAttribute('data-model'));
    }
  });
  modelDialog.addEventListener('click', function (e) {
    if (e.target === modelDialog) closeModelDialog();
  });
  // 模型列表弹窗叠在设置弹窗之上：Esc 只关模型列表。捕获阶段拦下 Esc，
  // 避免慢速扫描（超时用户激活）时两个对话框的关闭监听被编成一组、一起被关掉。
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modelDialog.open) {
      e.preventDefault();
      closeModelDialog();
    }
  }, true);
  modelDialog.addEventListener('cancel', function (e) {
    e.preventDefault();
    closeModelDialog();
  });

  $('ai-follow-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (aiState.kind === 'follow' && aiState.running) {
      stopFollow();
      return;
    }
    askFollowUp();
  });

  $('ai-follow-input').addEventListener('input', autoGrowFollow);

  $('ai-follow-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (aiState.kind === 'follow' && aiState.running) return;
      askFollowUp();
    }
  });

  $('ai-provider').addEventListener('change', function () {
    cancelModelScan();
    const p = AI.PRESETS[this.value];
    if (p && this.value !== 'custom') {
      $('ai-base').value = p.base;
      $('ai-model').value = p.model;
    }
    $('ai-form-err').textContent = '';
  });

  $('ai-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const key = $('ai-key').value.trim();
    const base = $('ai-base').value.trim();
    const model = $('ai-model').value.trim();
    const errEl = $('ai-form-err');
    if (!key) {
      errEl.textContent = '请填写 API Key。';
      $('ai-key').focus();
      return;
    }
    if (!/^https?:\/\//i.test(base)) {
      errEl.textContent = '接口地址需要以 http:// 或 https:// 开头，例如 https://api.deepseek.com/v1';
      $('ai-base').focus();
      return;
    }
    if (!model) {
      errEl.textContent = '请填写模型名称。';
      $('ai-model').focus();
      return;
    }
    AI.saveConfig({ provider: $('ai-provider').value, key: key, base: base, model: model });
    refreshSettingsUi();
    closeSettings();
    if (aiState.running) {
      if (aiState.kind === 'follow') stopFollow();
      else stopAi();
    }
    refreshAiIdle();
    toast('AI 设置已保存');
  });

  $('ai-clear').addEventListener('click', function () {
    cancelModelScan();
    AI.clearConfig();
    if (aiState.running) {
      if (aiState.kind === 'follow') stopFollow();
      else stopAi();
    }
    fillAiForm();
    refreshSettingsUi();
    refreshAiIdle();
    toast('已清除 AI 配置');
  });

  /* ── 手机端原生壳（Capacitor）：状态栏、返回键、系统分享 ── */

  function handleNativeBack() {
    if (modelDialog.open) { closeModelDialog(); return true; }
    if (settingsDialog.open) { closeSettings(); return true; }
    if (historyDialog.open) { closeHistory(); return true; }
    const active = document.querySelector('.stage.is-active');
    if (active && active.id === 'stage-result') {
      showStage('ask');
      return true;
    }
    return false;
  }

  function bindNativeShell() {
    const P = nativePlugins();
    if (!P) return;
    if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) {
      document.documentElement.classList.add('is-native');
    }
    pluginCall('StatusBar', 'setOverlaysWebView', { overlay: false });
    syncStatusBar(resolvedTheme(themePref));
    const bars = P.SystemBars;
    if (bars && typeof bars.getInfo === 'function') {
      try {
        Promise.resolve(bars.getInfo({})).then(function (info) {
          if (info && typeof info.sdkInt === 'number' && info.sdkInt !== nativeSdkInt) {
            nativeSdkInt = info.sdkInt;
            syncStatusBar(resolvedTheme(themePref));
          }
        }).catch(function () {});
      } catch (e) {}
    }
    if (P.App && typeof P.App.addListener === 'function') {
      try {
        P.App.addListener('backButton', function () {
          if (handleNativeBack()) return;
          pluginCall('App', 'minimizeApp');
        });
      } catch (e) {}
    }
  }

  if (navigator.share || (nativePlugins() && nativePlugins().Share)) $('btn-share').hidden = false;
  applyTheme(readThemePref(), false);
  bindNativeShell();
  loadHistory();
  syncTimeInputNow();
  setMethod('time');
  setNumMode('two');
  updateGoState();
  resetAiPanel();
  refreshSettingsUi();

  setInterval(function () {
    if (!$('stage-ask').classList.contains('is-active')) return;
    if (timeAuto && state.method === 'time') syncTimeInputNow();
    refreshPreviews();
  }, 15000);
})();
