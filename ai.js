/*
 * 梅花心易 · AI 深度解读：读取用户自备的大模型 API Key，浏览器直连 OpenAI 兼容接口。
 * Key 只存本机 localStorage，不经过任何中间服务器。
 */
(function (root) {
  'use strict';

  const STORE_KEY = 'meihua.ai.v1';

  const PRESETS = {
    deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    qwen: { name: '通义千问', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
    kimi: { name: 'Kimi', base: 'https://api.moonshot.cn/v1', model: 'kimi-latest' },
    zhipu: { name: '智谱 GLM', base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
    openai: { name: 'OpenAI', base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    custom: { name: '自定义', base: '', model: '' }
  };

  let cache;
  let loaded = false;

  function normalize(c) {
    const provider = c && PRESETS[c.provider] ? c.provider : 'custom';
    const preset = PRESETS[provider];
    return {
      provider: provider,
      key: String((c && c.key) || '').trim(),
      base: String((c && c.base) || preset.base || '').trim(),
      model: String((c && c.model) || preset.model || '').trim()
    };
  }

  function getConfig() {
    if (loaded) return cache;
    loaded = true;
    cache = null;
    try {
      const raw = root.localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') cache = normalize(parsed);
      }
    } catch (e) {
      cache = null;
    }
    return cache;
  }

  function saveConfig(c) {
    const cfg = normalize(c);
    cache = cfg;
    loaded = true;
    try {
      root.localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
    } catch (e) {}
    return cfg;
  }

  function clearConfig() {
    cache = null;
    loaded = true;
    try {
      root.localStorage.removeItem(STORE_KEY);
    } catch (e) {}
  }

  function isReady(cfg) {
    return !!(cfg && cfg.key && cfg.base && cfg.model);
  }

  const SYSTEM_PROMPT = [
    '你是一位精通《梅花易数》体用生克之法、说话通俗温和的解卦顾问。用户带着一个具体的问题起了一卦，请你针对他的问题来解这一卦，而不是泛泛地讲卦。',
    '要求：',
    '1. 开头第一句直接给出针对问题的结论（偏顺、偏难，还是需要什么条件），明确但不绝对。',
    '2. 接着分 3~4 个短段落（可用「1.」「2.」这类序号开头），围绕体用生克来讲：体卦代表问卦人自己，用卦代表所问之事或对方；本卦看现状，互卦看中间过程，变卦看最终走向；再结合动爻爻辞、卦象取象与月令旺衰，说明现在的处境、接下来的变化趋势、关键点或风险、可以怎么做。如果问的是时机或选择，就正面回应时机或选择。',
    '3. 全程用大白话，少用术语；必须提到的术语随手用白话解释；引用经文时顺手翻成白话。',
    '4. 态度务实积极，强调事在人为，不渲染宿命，不吓唬人。',
    '5. 涉及健康、法律、投资等重大事项，只作文化参考，提醒用户咨询专业人士。',
    '6. 全文 350~550 字，纯文本分段，不要使用 #、*、- 等 Markdown 符号。'
  ].join('\n');

  function buildMessages(question, res) {
    const cast = res.cast;
    const lines = [];

    lines.push('【所问】' + question);
    lines.push('');
    lines.push('【起卦方式】' + MEIHUA.castTitle(cast) + '：' + cast.headline);
    cast.steps.forEach(function (s) {
      lines.push('- ' + s.k + '：' + s.v);
    });
    lines.push('');
    lines.push('【卦象】');
    lines.push('本卦：' + res.ben.name + '（第' + res.ben.n + '卦，' + res.upper.name + '上' + res.lower.name + '下）');
    lines.push('本卦卦辞：' + res.ben.jud);
    lines.push('本卦大象：' + res.ben.xiang);
    lines.push('互卦：' + res.hu.name + '（第' + res.hu.n + '卦，' + res.huUpper.name + '上' + res.huLower.name + '下）');
    lines.push('互卦卦辞：' + res.hu.jud);
    lines.push('变卦：' + res.bian.name + '（第' + res.bian.n + '卦，' + (res.movingInLower ? res.upper.name + '上' + res.bianYong.name + '下' : res.bianYong.name + '上' + res.lower.name + '下') + '）');
    lines.push('变卦卦辞：' + res.bian.jud);
    lines.push('动爻：第' + res.movingNum + '爻（' + res.movingName + '，' + res.ben.name + '·' + res.movingTag + '）');
    lines.push('');
    lines.push('【体用生克】');
    lines.push('体卦（代表问卦人）：' + res.ti.name + '，五行属' + res.ti.element);
    lines.push('本卦用卦（所问之事）：' + res.yong.name + '，五行属' + res.yong.element + ' → ' + res.benRel.label + '。' + res.benRel.desc);
    lines.push('互卦（中间过程）：体 ' + res.huTi.name + '（' + res.huTi.element + '）、用 ' + res.huYong.name + '（' + res.huYong.element + '）→ ' + res.huRel.label + '。' + res.huRel.desc);
    lines.push('变卦用卦（结果走向）：' + res.bianYong.name + '，五行属' + res.bianYong.element + ' → ' + res.bianRel.label + '。' + res.bianRel.desc);
    lines.push('月令旺衰：' + res.season.label + '，' + res.season.lingText + '；' + res.season.desc);
    lines.push('综合评定：' + res.verdict.label + '。' + res.verdict.text + res.combo);
    lines.push('');
    lines.push('【重点原文】');
    lines.push('[动爻] ' + res.ben.name + ' · ' + res.movingTag + '：' + MEIHUA.yaoText(res.ben.lx[res.movingIdx]));
    lines.push('- 本卦卦辞：' + res.ben.jud);
    lines.push('- 变卦卦辞：' + res.bian.jud);
    lines.push('');
    lines.push('【白话参考】');
    lines.push('本卦 ' + res.ben.name + '：' + res.ben.read);
    lines.push('互卦 ' + res.hu.name + '：' + res.hu.read);
    lines.push('变卦 ' + res.bian.name + '：' + res.bian.read);
    lines.push('体卦取象：' + res.ti.tiNote);
    lines.push('用卦取象：' + res.yong.yongNote);
    lines.push('动爻提示：' + MEIHUA.POSITION_ADVICE[res.movingIdx]);

    return [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: lines.join('\n') }
    ];
  }

  const FOLLOWUP_PROMPT = [
    '现在是追问环节：用户已经读过你上面针对卦象的解读，又提出了新的问题。',
    '请结合此前的梅花易数卦象（体用生克、本互变三卦、动爻）与解读直接回答这个追问，要求：',
    '1. 第一句先直接回应追问，不要重复整篇解读；',
    '2. 一般 150~350 字，分 2~3 个短段，用大白话；',
    '3. 追问超出卦象能回答的范围时（比如具体日期、具体数字，或医疗、法律、投资等决定），如实说明卦象只作文化参考，给出务实的思路，提醒理性决策；',
    '4. 不要使用 #、*、- 等 Markdown 符号。'
  ].join('\n');

  function buildFollowUpMessages(question, res, reading, turns, followUp) {
    const first = buildMessages(question, res);
    const msgs = [
      { role: 'system', content: SYSTEM_PROMPT + '\n\n' + FOLLOWUP_PROMPT },
      first[1],
      { role: 'assistant', content: reading }
    ];
    (turns || []).forEach(function (t) {
      msgs.push({ role: 'user', content: t.q });
      if (t.a) msgs.push({ role: 'assistant', content: t.a });
    });
    msgs.push({ role: 'user', content: followUp });
    return msgs;
  }

  function makeErr(message) {
    const e = new Error(message);
    e.name = 'AiError';
    return e;
  }

  async function readErrorDetail(res) {
    let detail = '';
    try {
      const txt = await res.text();
      try {
        const j = JSON.parse(txt);
        detail = (j && j.error && (j.error.message || j.error.code || j.error.type)) || (j && (j.message || j.msg)) || '';
      } catch (e2) {
        detail = txt;
      }
    } catch (e3) {}
    return detail;
  }

  function httpError(status, detail) {
    let msg;
    if (status === 401 || status === 403) msg = 'API Key 无效或没有权限（HTTP ' + status + '），请检查 Key 是否填对、对应模型是否已开通。';
    else if (status === 402) msg = '服务商提示余额不足（HTTP 402）。';
    else if (status === 404) msg = '接口地址或模型名不对（HTTP 404），请检查「接口地址」和「模型」。';
    else if (status === 429) msg = '请求太频繁或额度受限（HTTP 429），稍等一会儿再试。';
    else if (status >= 500) msg = '服务商暂时出错（HTTP ' + status + '），稍后再试。';
    else msg = '请求失败（HTTP ' + status + '）。';
    if (detail) msg += ' ' + String(detail).replace(/\s+/g, ' ').slice(0, 100);
    return makeErr(msg);
  }

  async function streamChat(cfg, messages, onDelta, signal) {
    const url = cfg.base.replace(/\/+$/, '') + '/chat/completions';
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + cfg.key
        },
        body: JSON.stringify({
          model: cfg.model,
          stream: true,
          temperature: 0.7,
          messages: messages
        }),
        signal: signal
      });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      throw makeErr('请求没发出去：可能是网络断了，或该服务不允许浏览器直连（CORS）。可换 DeepSeek、通义千问等再试，并检查接口地址是否填对。');
    }

    if (!res.ok) {
      throw httpError(res.status, await readErrorDetail(res));
    }

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.indexOf('text/event-stream') === -1 || !res.body || !res.body.getReader) {
      const j = await res.json().catch(function () { return null; });
      const text = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (!text) throw makeErr('模型没有返回内容，请稍后重试或换一个模型。');
      if (onDelta) onDelta(text, text);
      return text;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buf = '';
    let full = '';

    function consume(line) {
      const s = line.trim();
      if (s.indexOf('data:') !== 0) return;
      const payload = s.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      try {
        const j = JSON.parse(payload);
        const ch = j.choices && j.choices[0];
        const delta = ch && ((ch.delta && ch.delta.content) || (ch.message && ch.message.content));
        if (delta) {
          full += delta;
          if (onDelta) onDelta(delta, full);
        }
      } catch (e) {}
    }

    for (;;) {
      const step = await reader.read();
      if (step.done) break;
      buf += decoder.decode(step.value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        consume(buf.slice(0, idx));
        buf = buf.slice(idx + 1);
      }
    }
    if (buf) consume(buf);

    if (!full.trim()) throw makeErr('模型没有返回内容，请稍后重试或换一个模型。');
    return full;
  }

  const NON_CHAT_RE = /(embed|whisper|tts|dall-?e|moderation|audio|transcribe|speech|image|realtime|search|rerank|davinci|babbage|curie|ada\b)/i;

  async function listModels(creds, signal) {
    const base = String((creds && creds.base) || '').trim().replace(/\/+$/, '');
    const key = String((creds && creds.key) || '').trim();
    let res;
    try {
      res = await fetch(base + '/models', {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Authorization': 'Bearer ' + key
        },
        signal: signal
      });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      throw makeErr('请求没发出去：可能是网络断了，或该服务不允许浏览器直连（CORS）。可换 DeepSeek、通义千问等再试，并检查接口地址是否填对。');
    }

    if (!res.ok) {
      const detail = await readErrorDetail(res);
      let msg;
      if (res.status === 401 || res.status === 403) msg = 'API Key 无效或没有权限（HTTP ' + res.status + '），请检查 Key 是否填对。';
      else if (res.status === 404) msg = '这个接口地址获取不到模型列表（HTTP 404），可以检查地址，或直接手动输入模型名称。';
      else if (res.status === 405) msg = '这个服务商不支持获取模型列表（HTTP 405），请直接手动输入模型名称。';
      else if (res.status === 429) msg = '请求太频繁或额度受限（HTTP 429），稍等一会儿再试。';
      else if (res.status >= 500) msg = '服务商暂时出错（HTTP ' + res.status + '），稍后再试。';
      else msg = '获取模型列表失败（HTTP ' + res.status + '）。';
      if (detail) msg += ' ' + String(detail).replace(/\s+/g, ' ').slice(0, 100);
      throw makeErr(msg);
    }

    let json = null;
    try {
      json = await res.json();
    } catch (e) {
      throw makeErr('模型列表返回的内容看不懂，请检查接口地址，或直接手动输入模型名称。');
    }

    const raw = Array.isArray(json)
      ? json
      : json && Array.isArray(json.data)
        ? json.data
        : json && Array.isArray(json.models)
          ? json.models
          : json && json.data && Array.isArray(json.data.models)
            ? json.data.models
            : null;
    if (!raw) throw makeErr('接口返回里没有模型列表，请检查接口地址，或直接手动输入模型名称。');

    const seen = {};
    const ids = [];
    raw.forEach(function (m) {
      const id = typeof m === 'string' ? m : m && (m.id || m.model || m.name);
      const s = String(id || '').trim();
      if (!s || seen[s]) return;
      seen[s] = true;
      ids.push(s);
    });
    if (!ids.length) throw makeErr('没有获取到可用模型，请检查接口地址是否正确，或直接手动输入模型名称。');

    ids.sort(function (a, b) {
      const ra = NON_CHAT_RE.test(a) ? 1 : 0;
      const rb = NON_CHAT_RE.test(b) ? 1 : 0;
      if (ra !== rb) return ra - rb;
      const la = a.toLowerCase();
      const lb = b.toLowerCase();
      return la < lb ? -1 : la > lb ? 1 : 0;
    });
    return ids;
  }

  root.YI_AI = {
    PRESETS: PRESETS,
    getConfig: getConfig,
    saveConfig: saveConfig,
    clearConfig: clearConfig,
    isReady: isReady,
    buildMessages: buildMessages,
    buildFollowUpMessages: buildFollowUpMessages,
    streamChat: streamChat,
    listModels: listModels
  };
})(typeof window !== 'undefined' ? window : globalThis);
