/* RING/27 — Kwame, the client-side AI eclipse guide.
   Pure vanilla JS + OpenRouter chat completions. No backend, no build step.
   Put a key below for a quick local default, or (better) paste it at runtime
   through the settings drawer, where it is kept in this browser's localStorage. */
(function () {
  'use strict';

  const DEFAULT_OPENROUTER_API_KEY = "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";
  const DEFAULT_MODEL = 'openrouter/free';
  const MODELS = [
    { id: 'openrouter/free', label: 'Free Models Router — auto (default)' },
    { id: 'google/gemma-4-26b-a4b-it:free', label: 'Gemma 4 26B A4B · free' },
    { id: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B IT · free' },
    { id: 'nvidia/nemotron-3.5-lightning:free', label: 'Nemotron 3.5 Lightning · free' }
  ];
  const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
  const KEY_STORE = 'ring27_openrouter_key';
  const MODEL_STORE = 'ring27_openrouter_model';
  const REQUEST_TIMEOUT_MS = 60000;
  const HISTORY_LIMIT = 16;

  const SYSTEM_PROMPT = `You are Kwame, the friendly Ghanaian eclipse guide for RING/27 — an interactive solar eclipse and weather simulator for Accra, Ghana on Saturday, 6 February 2027 (GMT / UTC+0). Keep answers warm, practical, concise, and easy to read on a phone.

LOCKED ACCRA TIMINGS & FACTS (NEVER INVENT OR ALTER):
- First contact: 16:41:51
- Ring of fire (annularity) starts: 17:49:41
- Maximum ring: 17:52:26 (Magnitude 0.945, 83.8% of Sun covered, 5 min 31 sec duration, Sun only 4.5° above the horizon at 254° WSW — about four fingers at arm's length)
- Ring of fire ends: 17:55:12
- Sunset in Accra: 18:12:09 (Sun sets while still partially eclipsed; partial phase ends below the horizon at 18:54:59)

NON-NEGOTIABLE EYE SAFETY:
- An annular eclipse NEVER covers the Sun completely. Certified ISO 12312-2 solar glasses/filters or indirect projection (pinhole, colander, leafy shade) are required from start to finish — including during the 5m 31s ring of fire. Never look through regular sunglasses, smoked glass, film, or unfiltered cameras/binoculars.

MODEL DISCLAIMER:
- Remind users when discussing weather that Weather Lab numbers are illustrative climate models for early February, not an official weather forecast for 6 Feb 2027.`;

  const FORMAT_GUIDE = [
    '',
    'HOW TO ANSWER INSIDE THIS APP:',
    '- A JSON snapshot of the live RING/27 page is attached after this note. Ground every answer in it: the simulated time and phase, the Sun\u2019s position, the eclipse readout, Weather Lab values, and the selected Ghana region (its places and eclipse stats). If no region is selected, talk about Accra unless the user names another region.',
    '- The "Where to stand" spots in Accra are Labadi Beach, Independence Square (Black Star Square), Jamestown Lighthouse, and the quieter Sakumono\u2013Tema coast. Each Ghana region\u2019s capital and other places appear in the snapshot.',
    '- When you recommend a what-if sky for the Weather Lab, end your reply with exactly one fenced block like this and nothing else inside it:',
    '```kw-weather {"label": "Crystal clear", "cloud": 5, "haze": 8, "breeze": 12}```',
    '  cloud and haze are whole numbers 0\u2013100 (percent); breeze is 2\u201330 (km/h). The app turns that block into an "Apply to Weather Lab" button, so do not repeat those numbers as a separate code block.',
    '- Keep replies short and phone-friendly: warm, practical, at most about 180 words unless the user asks for detail. Small paragraphs, short bullet lists, occasional **bold**. No tables, no emojis.',
    '- If asked something outside eclipses, Accra, travel or sky-watching, answer briefly and steer back to the eclipse.'
  ].join('\n');

  /* ---------- element handles ---------- */
  const $ = (id) => document.getElementById(id);
  const root = $('kwame');
  if (!root) return;
  const els = {
    launcher: $('kwLauncher'), dot: $('kwLauncherDot'),
    scrim: $('kwScrim'), drawer: $('kwDrawer'),
    closeBtn: $('kwCloseBtn'), settingsBtn: $('kwSettingsBtn'),
    settings: $('kwSettings'), settingsForm: $('kwSettingsForm'),
    model: $('kwModel'), key: $('kwKey'), keyToggle: $('kwKeyToggle'),
    saveBtn: $('kwSaveBtn'), forgetBtn: $('kwForgetBtn'), clearBtn: $('kwClearBtn'),
    status: $('kwSettingsStatus'),
    log: $('kwLog'), chips: $('kwChips'), form: $('kwForm'),
    input: $('kwInput'), send: $('kwSend')
  };
  if (!els.drawer || !els.form || !els.log) return;

  /* ---------- persistence (localStorage with in-memory fallback) ---------- */
  const mem = {};
  function storeGet(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; }
  }
  function storeSet(k, v) {
    mem[k] = v;
    try { if (v === null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch (e) { /* file:// or private mode */ }
  }
  const cfg = {
    key: String(storeGet(KEY_STORE) || DEFAULT_OPENROUTER_API_KEY || '').trim(),
    model: storeGet(MODEL_STORE) || DEFAULT_MODEL
  };
  if (!MODELS.some((m) => m.id === cfg.model)) cfg.model = DEFAULT_MODEL;

  /* ---------- conversation ---------- */
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }];
  let pending = false;
  let welcomeShown = false;

  /* ============================================================
     LIVE APP STATE
     ============================================================ */
  function txt(id) {
    const el = document.getElementById(id);
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
  }
  function numVal(id) {
    const el = document.getElementById(id);
    if (!el) return null;
    const n = Number(el.value);
    return Number.isFinite(n) ? n : null;
  }
  function selectedRegion() {
    const path = document.querySelector('#ghanaMap .region.is-active');
    if (!path) return null;
    const id = path.getAttribute('data-id');
    const data = window.Ring27Ghana && window.Ring27Ghana.regions
      ? window.Ring27Ghana.regions.find((r) => r.id === id)
      : null;
    if (!data) return { id: id };
    return {
      id: data.id,
      name: data.name,
      capital: data.capital,
      zone: data.zone,
      ringSharePct: data.ringPct,
      stats: data.stats,
      places: data.places.map((p) => ({
        name: p.name, kind: p.kind, lat: p.lat, lon: p.lon,
        annular: p.annular, ring: p.ring || null, max: p.max,
        mag: p.mag, obsc: p.obsc, alt: p.alt
      }))
    };
  }
  function readLiveState() {
    const phaseEl = document.getElementById('phaseChip');
    const region = selectedRegion();
    return {
      site: 'RING/27 \u2014 Accra annular eclipse simulator, 6 Feb 2027, GMT (UTC+0)',
      simulation: {
        time: txt('timeDisplay'),
        phase: phaseEl ? phaseEl.textContent.trim() : null,
        phaseKey: phaseEl ? phaseEl.getAttribute('data-phase') : null,
        solar: txt('solarInfo'),
        eclipse: txt('eclipseInfo')
      },
      weatherLab: {
        cloudPct: numVal('cloudRange'),
        hazePct: numVal('hazeRange'),
        breezeKmh: numVal('breezeRange'),
        tempC: txt('tempBig'),
        condition: txt('conditionText'),
        feelsLike: txt('feelsText'),
        humidity: txt('humidityVal'),
        rainChance: txt('rainVal'),
        wind: txt('windVal'),
        visibility: txt('visVal'),
        viewingScore: txt('scoreVal'),
        viewingLabel: txt('scoreLabel'),
        viewingNote: txt('scoreNote'),
        scenario: txt('presetNote'),
        presets: {
          typical: { cloud: 22, haze: 40, breeze: 14 },
          clear: { cloud: 5, haze: 8, breeze: 12 },
          harmattan: { cloud: 14, haze: 86, breeze: 10 },
          cloudy: { cloud: 74, haze: 32, breeze: 18 }
        },
        note: 'Illustrative early-February climate model, not a forecast.'
      },
      atlas: region
        ? { selectedRegion: region }
        : { selectedRegion: null, note: 'No region is zoomed in on the Across Ghana map' }
    };
  }
  function buildSystemMessage() {
    return SYSTEM_PROMPT + '\n' + FORMAT_GUIDE +
      '\n\nLIVE RING/27 STATE (JSON snapshot read from the page just now):\n' +
      JSON.stringify(readLiveState());
  }

  /* ============================================================
     OPENROUTER REQUEST
     ============================================================ */
  function friendly(title, message, action) {
    const err = new Error(message);
    err.title = title;
    err.friendly = true;
    err.action = action || '';
    return err;
  }
  function mapHttpError(status, data) {
    const detail = data && data.error ? String(data.error.message || data.error.code || '') : '';
    const low = detail.toLowerCase();
    if (status === 401) {
      return friendly('OpenRouter rejected the key',
        'Check that the key is complete and still active at openrouter.ai/keys, then paste it again in settings.', 'settings');
    }
    if (status === 402) {
      return friendly('Free tier needs a hand',
        'This model isn\u2019t free on your account right now. In settings, switch to \u201cFree Models Router\u201d or another :free model.', 'settings');
    }
    if (status === 429) {
      return friendly('Slow down \u2014 free tier is busy',
        'Either too many requests in a minute or the free daily cap is reached. Wait a moment and retry, or choose a different free model in settings.', 'settings');
    }
    if (status >= 500) {
      return friendly('OpenRouter is having a moment',
        'The service returned an error (' + status + '). Try again shortly, or pick another free model in settings.', '');
    }
    if (/no endpoints|data policy|privacy|prompt training|not available on the free tier|provider/i.test(low)) {
      return friendly('Free endpoint unavailable',
        'OpenRouter couldn\u2019t find a free provider for this model with your privacy settings. Pick another free model in settings, or allow free endpoints at openrouter.ai/settings/privacy.',
        'settings');
    }
    if (status === 403) {
      return friendly('OpenRouter rejected the key',
        'Check that the key is complete and still active at openrouter.ai/keys, then paste it again in settings.', 'settings');
    }
    if (status === 404) {
      return friendly('Model unavailable',
        'This model isn\u2019t offered right now. Pick another free model in settings and try again.', 'settings');
    }
    if (status === 400) {
      return friendly('That request didn\u2019t go through',
        detail ? 'OpenRouter said: ' + detail.slice(0, 200) : 'Try rephrasing your question or starting a new chat.', '');
    }
    return friendly('Request failed (' + status + ')',
      detail ? 'OpenRouter said: ' + detail.slice(0, 200) : 'Something went wrong on the way to the model. Try again.', '');
  }
  async function callOpenRouter() {
    messages[0].content = buildSystemMessage();
    const trimmed = [messages[0]].concat(messages.slice(1).slice(-HISTORY_LIMIT));
    const controller = new AbortController();
    const timer = window.setTimeout(() => { try { controller.abort(); } catch (e) { /* noop */ } }, REQUEST_TIMEOUT_MS);
    let res;
    try {
      res = await window.fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + cfg.key,
          'HTTP-Referer': (window.location && window.location.href) || 'http://localhost',
          'X-Title': 'RING/27 Accra Eclipse Simulator'
        },
        body: JSON.stringify({
          model: cfg.model,
          messages: trimmed.map((m) => ({ role: m.role, content: m.content }))
        }),
        signal: controller.signal
      });
    } catch (err) {
      if (err && (err.name === 'AbortError' || err.code === 20)) {
        throw friendly('Kwame took too long',
          'The free model didn\u2019t answer in time. Try again, or pick a different free model in settings.', 'settings');
      }
      throw friendly('Connection problem',
        'I couldn\u2019t reach OpenRouter. Check your internet connection and try again.', '');
    } finally {
      window.clearTimeout(timer);
    }

    let raw = '';
    try { raw = await res.text(); } catch (e) { raw = ''; }
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = null; }
    if (!res.ok) throw mapHttpError(res.status, data);

    const choice = data && data.choices && data.choices[0];
    let text = choice && choice.message ? choice.message.content : '';
    if (Array.isArray(text)) {
      text = text.map((p) => (typeof p === 'string' ? p : (p && p.text) || '')).join('');
    }
    if (typeof text !== 'string') text = '';
    text = text.replace(/^\s+|\s+$/g, '');
    if (!text) {
      throw friendly('Empty reply',
        'The model came back with nothing to say \u2014 free models sometimes do that under load. Try again or switch model in settings.', 'settings');
    }
    return text;
  }

  /* ============================================================
     MARKDOWN (small, escaped, phone-friendly)
     ============================================================ */
  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function inlineMarkdown(escaped) {
    const codes = [];
    let s = escaped.replace(/`([^`\n]+)`/g, (m, c) => {
      codes.push(c);
      return '\u0000' + (codes.length - 1) + '\u0000';
    });
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,;:!?])/g, '$1<em>$2</em>');
    s = s.replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,;:!?])/g, '$1<em>$2</em>');
    s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code>' + codes[+i] + '</code>');
    return s;
  }
  function renderMarkdown(src) {
    const frag = document.createDocumentFragment();
    const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
    let list = null, listType = '', para = [], fence = null, fenceLang = '';
    const flushPara = () => {
      if (!para.length) return;
      const p = document.createElement('p');
      p.innerHTML = inlineMarkdown(escapeHTML(para.join(' ')));
      frag.appendChild(p);
      para = [];
    };
    const flushList = () => { if (list) { frag.appendChild(list); list = null; listType = ''; } };
    const flushFence = () => {
      if (fence === null) return;
      const pre = document.createElement('pre');
      pre.className = 'kw-code';
      const code = document.createElement('code');
      code.textContent = fence.join('\n');
      pre.appendChild(code);
      frag.appendChild(pre);
      fence = null;
      fenceLang = '';
    };
    for (const raw of lines) {
      const line = raw.replace(/\s+$/, '');
      if (/^\s{0,3}```/.test(line)) {
        if (fence === null) { flushPara(); flushList(); fence = []; fenceLang = line.replace(/^\s{0,3}```/, '').trim(); }
        else flushFence();
        continue;
      }
      if (fence !== null) { fence.push(raw); continue; }
      if (!line.trim()) { flushPara(); flushList(); continue; }
      let m;
      if ((m = line.match(/^\s{0,3}#{1,4}\s+(.*)$/))) {
        flushPara(); flushList();
        const h = document.createElement('h4');
        h.className = 'kw-h';
        h.innerHTML = inlineMarkdown(escapeHTML(m[1]));
        frag.appendChild(h);
        continue;
      }
      if (/^\s{0,3}([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line)) { flushPara(); flushList(); continue; }
      if ((m = line.match(/^\s{0,3}[-*\u2022+]\s+(.*)$/))) {
        flushPara();
        if (!list || listType !== 'ul') { flushList(); list = document.createElement('ul'); listType = 'ul'; }
        const li = document.createElement('li');
        li.innerHTML = inlineMarkdown(escapeHTML(m[1]));
        list.appendChild(li);
        continue;
      }
      if ((m = line.match(/^\s{0,3}\d{1,2}[.)]\s+(.*)$/))) {
        flushPara();
        if (!list || listType !== 'ol') { flushList(); list = document.createElement('ol'); listType = 'ol'; }
        const li = document.createElement('li');
        li.innerHTML = inlineMarkdown(escapeHTML(m[1]));
        list.appendChild(li);
        continue;
      }
      if (list && /^\s{2,}\S/.test(line) && list.lastElementChild) {
        list.lastElementChild.innerHTML += ' ' + inlineMarkdown(escapeHTML(line.trim()));
        continue;
      }
      flushList();
      para.push(line.replace(/^\s{0,3}>\s?/, '').trim());
    }
    flushFence();
    flushPara();
    flushList();
    return frag;
  }

  /* ============================================================
     WEATHER SCENARIO BLOCKS  ->  "Apply to Weather Lab"
     ============================================================ */
  function normalizeScenario(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const pick = (v, lo, hi) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return null;
      return Math.min(hi, Math.max(lo, Math.round(n)));
    };
    const cloud = pick(obj.cloud, 0, 100);
    const haze = pick(obj.haze, 0, 100);
    const breeze = pick(obj.breeze, 2, 30);
    if (cloud === null || haze === null || breeze === null) return null;
    const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 40) : '';
    return { cloud: cloud, haze: haze, breeze: breeze, label: label };
  }
  function splitWeatherBlocks(text) {
    const parts = [];
    const re = /```([^\n`]*)\r?\n?([\s\S]*?)```/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      const lang = (m[1] || '').trim().toLowerCase();
      const body = (m[2] || '').trim();
      let sc = null;
      if (/kw-weather/.test(lang) || /^\{[\s\S]*\}$/.test(body)) {
        let obj = null;
        try { obj = JSON.parse(body); } catch (e) {
          const inner = body.match(/\{[\s\S]*\}/);
          if (inner) { try { obj = JSON.parse(inner[0]); } catch (e2) { obj = null; } }
        }
        if (obj && typeof obj === 'object') {
          const cand = normalizeScenario(obj);
          if (cand && (/kw-weather/.test(lang) || obj.cloud !== undefined || obj.haze !== undefined)) sc = cand;
        }
      }
      if (sc) {
        if (m.index > last) parts.push({ type: 'text', value: text.slice(last, m.index) });
        parts.push({ type: 'weather', cfg: sc });
        last = m.index + m[0].length;
      }
    }
    if (last < text.length) parts.push({ type: 'text', value: text.slice(last) });
    return parts;
  }
  function presetFor(cloud, haze, breeze) {
    const R = window.Ring27;
    if (R) {
      if (typeof R.matchPreset === 'function') {
        try { const p = R.matchPreset(cloud, haze, breeze); if (p) return p.label; } catch (e) { /* noop */ }
      }
      if (R.PRESETS) {
        for (const k in R.PRESETS) {
          const p = R.PRESETS[k];
          if (p.cloud === cloud && p.haze === haze && p.breeze === breeze) return p.label;
        }
      }
    }
    return '';
  }
  function applyScenario(sc, btn, info) {
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = String(v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    set('cloudRange', sc.cloud);
    set('hazeRange', sc.haze);
    set('breezeRange', sc.breeze);
    const preset = presetFor(sc.cloud, sc.haze, sc.breeze);
    btn.disabled = true;
    btn.classList.add('is-applied');
    btn.textContent = 'Applied to Weather Lab';
    if (info) info.textContent = 'Live now \u00b7 cloud ' + sc.cloud + '% \u00b7 haze ' + sc.haze + '% \u00b7 breeze ' + sc.breeze + ' km/h';
    addNote('Weather Lab updated \u2014 cloud ' + sc.cloud + '%, haze ' + sc.haze + '%, breeze ' + sc.breeze + ' km/h' +
      (preset ? ' (' + preset + ')' : '') + '.');
  }
  function buildApplyControl(sc) {
    const box = document.createElement('div');
    box.className = 'kw-apply';
    const info = document.createElement('span');
    info.className = 'kw-apply-info';
    const preset = presetFor(sc.cloud, sc.haze, sc.breeze);
    info.textContent = (preset ? preset + ' \u00b7 ' : (sc.label ? sc.label + ' \u00b7 ' : '')) +
      'Cloud ' + sc.cloud + '% \u00b7 Haze ' + sc.haze + '% \u00b7 Breeze ' + sc.breeze + ' km/h';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'kw-apply-btn';
    btn.textContent = 'Apply to Weather Lab';
    btn.addEventListener('click', () => applyScenario(sc, btn, info));
    box.appendChild(info);
    box.appendChild(btn);
    return box;
  }

  /* ============================================================
     CHAT RENDERING
     ============================================================ */
  function scrollLog() {
    window.requestAnimationFrame(() => { els.log.scrollTop = els.log.scrollHeight; });
  }
  function addUserMessage(display) {
    const wrap = document.createElement('div');
    wrap.className = 'kw-msg kw-msg-user';
    const b = document.createElement('div');
    b.className = 'kw-bubble';
    b.textContent = display;
    wrap.appendChild(b);
    els.log.appendChild(wrap);
    scrollLog();
  }
  function addBotMessage(reply) {
    const wrap = document.createElement('div');
    wrap.className = 'kw-msg kw-msg-bot';
    const bubble = document.createElement('div');
    bubble.className = 'kw-bubble';
    const extras = document.createElement('div');
    extras.className = 'kw-msg-extra';
    let hasText = false, hasExtra = false;
    splitWeatherBlocks(reply).forEach((part) => {
      if (part.type === 'text') {
        if (!part.value.trim()) return;
        bubble.appendChild(renderMarkdown(part.value));
        hasText = true;
      } else if (part.type === 'weather') {
        extras.appendChild(buildApplyControl(part.cfg));
        hasExtra = true;
      }
    });
    if (!hasText && !hasExtra) {
      bubble.appendChild(renderMarkdown(reply));
      hasText = true;
    }
    if (hasText) wrap.appendChild(bubble);
    if (hasExtra) wrap.appendChild(extras);
    els.log.appendChild(wrap);
    scrollLog();
  }
  function addTyping() {
    const wrap = document.createElement('div');
    wrap.className = 'kw-msg kw-msg-bot';
    const b = document.createElement('div');
    b.className = 'kw-bubble';
    const t = document.createElement('span');
    t.className = 'kw-typing';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-label', 'Kwame is thinking');
    t.innerHTML = '<i></i><i></i><i></i>';
    b.appendChild(t);
    wrap.appendChild(b);
    els.log.appendChild(wrap);
    scrollLog();
    return wrap;
  }
  function addNote(text) {
    const n = document.createElement('p');
    n.className = 'kw-note';
    n.textContent = text;
    els.log.appendChild(n);
    scrollLog();
  }
  function addNotice(title, message, action) {
    const box = document.createElement('div');
    box.className = 'kw-notice';
    box.setAttribute('role', 'status');
    const strong = document.createElement('strong');
    strong.textContent = title;
    const span = document.createElement('span');
    span.textContent = message;
    box.appendChild(strong);
    box.appendChild(span);
    if (action === 'settings') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kw-link-btn';
      btn.textContent = 'Open settings';
      btn.addEventListener('click', () => openSettings(true));
      box.appendChild(btn);
    }
    els.log.appendChild(box);
    scrollLog();
  }
  function renderWelcome() {
    if (welcomeShown) return;
    welcomeShown = true;
    const wrap = document.createElement('div');
    wrap.className = 'kw-msg kw-msg-bot';
    const b = document.createElement('div');
    b.className = 'kw-bubble';
    b.innerHTML = '<p><strong>Akwaaba!</strong> I\u2019m Kwame \u2014 an Akan name for a Saturday-born boy, just like 6 February 2027. Ask me about the ring of fire, the best place to stand, what the sky might do, or how to watch safely.</p>';
    wrap.appendChild(b);
    els.log.appendChild(wrap);
    renderSetupNotice(false);
  }
  function renderSetupNotice(highlight) {
    let el = els.log.querySelector('.kw-setup');
    if (cfg.key) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'kw-notice kw-setup';
      const strong = document.createElement('strong');
      strong.textContent = 'One quick setup';
      const span = document.createElement('span');
      span.textContent = 'Kwame\u2019s answers come from a free OpenRouter model. Paste a free API key in settings \u2014 it stays in this browser only. \u201cMy eclipse card\u201d works without a key.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kw-link-btn';
      btn.textContent = 'Add API key';
      btn.addEventListener('click', () => openSettings(true));
      el.appendChild(strong);
      el.appendChild(span);
      el.appendChild(btn);
      els.log.appendChild(el);
    }
    if (highlight) {
      el.classList.remove('kw-pulse');
      void el.offsetWidth;
      el.classList.add('kw-pulse');
    }
    scrollLog();
  }

  /* ---------- eclipse card ---------- */
  function fmtGeo(lat, lon) {
    const a = Math.abs(lat).toFixed(3) + '\u00b0' + (lat >= 0 ? 'N' : 'S');
    const b = Math.abs(lon).toFixed(3) + '\u00b0' + (lon >= 0 ? 'E' : 'W');
    return a + ', ' + b;
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true, () => legacyCopy(text));
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function buildCardModel() {
    const state = readLiveState();
    const sim = state.simulation, wx = state.weatherLab, region = state.atlas.selectedRegion;
    const score = (wx.viewingScore || '\u2014') + '/100' + (wx.viewingLabel ? ' \u00b7 ' + wx.viewingLabel : '');
    let where, atSpot;
    if (region) {
      const s = region.stats || {};
      const st = region.places && region.places[0];
      where = region.name + ' Region \u2014 ' + region.capital +
        (st ? ' (' + fmtGeo(st.lat, st.lon) + ')' : '');
      if (s.annular) {
        atSpot = 'Ring of fire ' + s.ring + ' \u00b7 mag ' + s.mag + ' \u00b7 ' + s.obsc + '% covered \u00b7 Sun ' + s.alt + '\u00b0 high at ' + s.max;
      } else {
        atSpot = 'Deep partial \u2014 no ring \u00b7 mag ' + s.mag + ' \u00b7 ' + s.obsc + '% covered \u00b7 Sun ' + s.alt + '\u00b0 high at ' + s.max;
      }
    } else {
      where = 'Accra, Ghana \u2014 5.545\u00b0N, 0.205\u00b0W (Black Star Square / Independence Square)';
      atSpot = 'Ring of fire 5m 31s \u00b7 mag 0.945 \u00b7 83.8% covered \u00b7 Sun 4.5\u00b0 high at 17:52';
    }
    const rows = [
      ['Where', where],
      ['Moment', (sim.time || '\u2014') + ' \u00b7 ' + (sim.phase || '\u2014') + (sim.solar ? ' \u00b7 ' + sim.solar : '')],
      ['At my spot', atSpot],
      ['Accra ring', '17:49:41 \u2192 17:55:12 \u00b7 max 17:52:26 \u00b7 sunset 18:12:09'],
      ['Sky now', (wx.tempC || '\u2014') + '\u00b0C \u00b7 ' + (wx.condition || '\u2014')],
      ['Weather Lab', 'Cloud ' + wx.cloudPct + '% \u00b7 Haze ' + wx.hazePct + '% \u00b7 Breeze ' + wx.breezeKmh + ' km/h \u00b7 Outlook ' + score]
    ];
    const safe = 'ISO 12312-2 solar filters from first contact to sunset \u2014 the ring of fire is never safe to view with the naked eye.';
    const fine = 'Weather Lab values are illustrative early-February climate models, not a forecast for 6 Feb 2027.';
    const text = [
      'RING/27 \u2014 MY ECLIPSE CARD',
      'Saturday 6 February 2027 \u00b7 Ghana \u00b7 GMT (UTC+0)',
      ''
    ].concat(rows.map((r) => r[0] + ': ' + r[1]), ['', 'Safety: ' + safe, fine]).join('\n');
    return { rows: rows, safe: safe, fine: fine, text: text };
  }
  function addEclipseCard() {
    const card = buildCardModel();
    const wrap = document.createElement('div');
    wrap.className = 'kw-msg kw-msg-bot kw-msg-card';
    const el = document.createElement('article');
    el.className = 'kw-card';
    el.setAttribute('aria-label', 'My eclipse card');
    const kicker = document.createElement('p');
    kicker.className = 'kw-card-kicker';
    kicker.innerHTML = '<span>My eclipse card</span><span>RING/27</span>';
    const title = document.createElement('h3');
    title.className = 'kw-card-title';
    title.textContent = 'Saturday, 6 February 2027';
    const sub = document.createElement('p');
    sub.className = 'kw-card-sub';
    sub.textContent = 'Annular solar eclipse \u00b7 Ghana \u00b7 all times GMT (UTC+0)';
    const dl = document.createElement('dl');
    dl.className = 'kw-card-dl';
    card.rows.forEach((r) => {
      const dt = document.createElement('dt');
      dt.textContent = r[0];
      const dd = document.createElement('dd');
      dd.textContent = r[1];
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    const foot = document.createElement('div');
    foot.className = 'kw-card-foot';
    const s = document.createElement('p');
    s.className = 'kw-card-safe';
    s.textContent = 'ISO 12312-2 filters the whole time \u2014 the ring is still the Sun. Weather is an illustrative model, not a forecast.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'kw-copy';
    btn.textContent = 'Copy recap';
    let resetTimer = 0;
    btn.addEventListener('click', () => {
      window.clearTimeout(resetTimer);
      copyText(card.text).then((ok) => {
        btn.classList.toggle('is-copied', !!ok);
        btn.textContent = ok ? 'Copied' : 'Copy failed';
        resetTimer = window.setTimeout(() => {
          btn.classList.remove('is-copied');
          btn.textContent = 'Copy recap';
        }, 1800);
      });
    });
    foot.appendChild(s);
    foot.appendChild(btn);
    el.appendChild(kicker);
    el.appendChild(title);
    el.appendChild(sub);
    el.appendChild(dl);
    el.appendChild(foot);
    wrap.appendChild(el);
    els.log.appendChild(wrap);
    scrollLog();
  }

  /* ============================================================
     SENDING
     ============================================================ */
  function setPending(on) {
    pending = on;
    els.send.disabled = on;
    els.form.setAttribute('aria-busy', String(on));
    Array.from(els.chips.querySelectorAll('.kw-chip')).forEach((b) => { b.disabled = on; });
  }
  async function send(text, display) {
    const content = (text !== undefined ? text : els.input.value).trim();
    if (!content || pending) return;
    if (!cfg.key) {
      addNotice('Kwame needs an API key first',
        'Tap \u201cOpen settings\u201d, paste a free OpenRouter key (starts with sk-or-), and ask again. \u201cMy eclipse card\u201d works right now without one.');
      renderSetupNotice(true);
      return;
    }
    if (text === undefined) { els.input.value = ''; autoGrow(); }
    addUserMessage(display || content);
    messages.push({ role: 'user', content: content });
    const typing = addTyping();
    setPending(true);
    try {
      const reply = await callOpenRouter();
      typing.remove();
      messages.push({ role: 'assistant', content: reply });
      addBotMessage(reply);
    } catch (err) {
      typing.remove();
      if (messages.length > 1 && messages[messages.length - 1].role === 'user') messages.pop();
      if (err && err.friendly) addNotice(err.title, err.message, err.action);
      else addNotice('Something went wrong', 'Kwame couldn\u2019t finish that reply. Please try again.');
    } finally {
      setPending(false);
    }
  }

  /* ---------- quick actions ---------- */
  const QUICK = [
    { id: 'sightline', label: 'Sightline check',
      prompt: 'Sightline check \u2014 I want to watch the ring of fire from my spot in Accra. At maximum the Sun sits only 4.5\u00b0 above the 254\u00b0 (WSW) horizon. How do I check my horizon toward WSW for buildings, trees or hills before eclipse day? Show me how high 4.5\u00b0 is at arm\u2019s length, how far away an obstacle of a certain height would block the Sun, and what to look for at a good spot.' },
    { id: 'plan', label: 'Spot & weather plan',
      prompt: 'Spot & weather plan \u2014 Using the current Weather Lab settings, what\u2019s my viewing outlook for the ring at 17:52? Which Accra spot suits these conditions best (Labadi Beach, Independence Square, Jamestown Lighthouse, or the quieter Sakumono\u2013Tema coast), when should I arrive to beat the crowds, and what should I bring? If a different weather scenario would be a useful what-if, suggest slider values I can apply.' },
    { id: 'across', label: 'Across Ghana',
      prompt: 'Across Ghana \u2014 Compare the region I\u2019ve selected on the Ghana map with the annular ring path (if none is selected, use Accra). Does that region see the ring of fire or a deep partial eclipse, how long is the ring or how much Sun is covered, how high is the Sun at maximum, and is it worth travelling there?' },
    { id: 'photo', label: 'Photo & pinhole',
      prompt: 'Photo & pinhole \u2014 How should I frame and expose the ring of fire with a phone or camera as it sinks toward 254\u00b0 WSW (filters, zoom, focus, foreground silhouettes)? Then give me one simple, safe DIY pinhole or classroom projection idea for kids.' },
    { id: 'myth', label: 'Myth vs. reality',
      prompt: 'Myth vs. reality \u2014 Bust the common myths about this eclipse: is the ring of fire safe to look at with sunglasses or naked eyes, is 83.8% coverage basically \u201calmost total\u201d, does the sky go dark like night, and what actually happens to the light, temperature and birds? Keep it punchy.' },
    { id: 'card', label: 'My eclipse card', prompt: '' }
  ];
  function runQuick(q) {
    if (pending) return;
    if (q.id === 'card') {
      addUserMessage(q.label);
      addEclipseCard();
      return;
    }
    send(q.prompt, q.label);
  }

  /* ============================================================
     DRAWER, SETTINGS, INPUT
     ============================================================ */
  const coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
  function openDrawer() {
    root.classList.add('is-open');
    els.drawer.hidden = false;
    els.scrim.hidden = false;
    els.launcher.setAttribute('aria-expanded', 'true');
    if (!welcomeShown) renderWelcome();
    window.requestAnimationFrame(() => {
      if (coarse.matches) {
        try { els.drawer.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      } else {
        try { els.input.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      }
    });
  }
  function closeDrawer() {
    if (els.drawer.hidden) return;
    const hadFocus = els.drawer.contains(document.activeElement);
    els.drawer.hidden = true;
    els.scrim.hidden = true;
    root.classList.remove('is-open');
    els.launcher.setAttribute('aria-expanded', 'false');
    if (hadFocus) { try { els.launcher.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
  }
  function toggleDrawer() { if (els.drawer.hidden) openDrawer(); else closeDrawer(); }

  function syncKeyIndicator() {
    if (!els.dot) return;
    els.dot.classList.toggle('is-on', !!cfg.key);
    els.dot.setAttribute('title', cfg.key ? 'API key saved in this browser' : 'No API key yet \u2014 open settings');
  }
  function syncSettingsUI(statusText, ok) {
    if (els.model) els.model.value = cfg.model;
    if (els.status) {
      els.status.classList.toggle('is-ok', !!ok);
      if (statusText) els.status.textContent = statusText;
      else if (cfg.key) els.status.textContent = 'Key saved in this browser (' + cfg.key.slice(0, 9) + '\u2026' + cfg.key.slice(-4) + '). Sent only to OpenRouter.';
      else els.status.textContent = 'No key yet \u2014 paste a free OpenRouter key above to start chatting.';
    }
    syncKeyIndicator();
  }
  function openSettings(show) {
    const on = show === undefined ? els.settings.hidden : !!show;
    els.settings.hidden = !on;
    els.settingsBtn.setAttribute('aria-expanded', String(on));
    if (on) {
      if (els.key) els.key.value = cfg.key;
      syncSettingsUI();
      try { els.key.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
  }

  function autoGrow() {
    const el = els.input;
    el.style.height = 'auto';
    el.style.height = Math.min(120, Math.max(42, el.scrollHeight)) + 'px';
  }

  /* ---------- build model list & chips ---------- */
  MODELS.forEach((m) => {
    const o = document.createElement('option');
    o.value = m.id;
    o.textContent = m.label;
    els.model.appendChild(o);
  });
  els.model.value = cfg.model;
  els.key.value = cfg.key;
  syncKeyIndicator();

  QUICK.forEach((q) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'kw-chip';
    b.textContent = q.label;
    b.addEventListener('click', () => runQuick(q));
    els.chips.appendChild(b);
  });

  /* ---------- events ---------- */
  els.launcher.addEventListener('click', toggleDrawer);
  els.closeBtn.addEventListener('click', closeDrawer);
  els.scrim.addEventListener('click', closeDrawer);
  els.settingsBtn.addEventListener('click', () => openSettings());

  els.keyToggle.addEventListener('click', () => {
    const showing = els.key.type === 'text';
    els.key.type = showing ? 'password' : 'text';
    els.keyToggle.setAttribute('aria-pressed', String(!showing));
    els.keyToggle.setAttribute('aria-label', showing ? 'Show API key' : 'Hide API key');
    els.keyToggle.textContent = showing ? 'Show' : 'Hide';
    try { els.key.focus({ preventScroll: true }); } catch (e) { /* noop */ }
  });

  els.model.addEventListener('change', () => {
    cfg.model = MODELS.some((m) => m.id === els.model.value) ? els.model.value : DEFAULT_MODEL;
    storeSet(MODEL_STORE, cfg.model);
    syncSettingsUI('Model set to ' + els.model.options[els.model.selectedIndex].textContent + '.', true);
  });

  els.settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const key = els.key.value.trim();
    if (!key) {
      syncSettingsUI('Paste a key first \u2014 they start with sk-or-. You can make one at openrouter.ai/keys.', false);
      try { els.key.focus({ preventScroll: true }); } catch (err) { /* noop */ }
      return;
    }
    if (!/^sk-or-/.test(key)) {
      syncSettingsUI('That doesn\u2019t look like an OpenRouter key \u2014 it should start with sk-or-.', false);
      try { els.key.focus({ preventScroll: true }); } catch (err) { /* noop */ }
      return;
    }
    cfg.key = key;
    storeSet(KEY_STORE, key);
    cfg.model = MODELS.some((m) => m.id === els.model.value) ? els.model.value : DEFAULT_MODEL;
    storeSet(MODEL_STORE, cfg.model);
    syncSettingsUI('Saved. You can close settings and ask away.', true);
    renderSetupNotice(false);
  });

  els.forgetBtn.addEventListener('click', () => {
    cfg.key = '';
    els.key.value = '';
    storeSet(KEY_STORE, null);
    syncSettingsUI('Key removed from this browser.', false);
    if (welcomeShown) renderSetupNotice(false);
  });

  els.clearBtn.addEventListener('click', () => {
    messages.length = 1;
    els.log.innerHTML = '';
    welcomeShown = false;
    renderWelcome();
  });

  els.form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  els.input.addEventListener('input', autoGrow);
  els.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send();
    }
  });

  // Escape closes Kwame (settings first) without letting the Atlas reset behind it.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || els.drawer.hidden) return;
    if (!(root.contains(e.target) || els.drawer.contains(document.activeElement))) return;
    e.stopPropagation();
    if (!els.settings.hidden && (els.settings.contains(document.activeElement) || els.settings.contains(e.target))) {
      openSettings(false);
      try { els.settingsBtn.focus({ preventScroll: true }); } catch (err) { /* noop */ }
      return;
    }
    closeDrawer();
  }, true);
})();
