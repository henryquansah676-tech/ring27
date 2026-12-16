/* RING/27 — interface wiring, playback clock, weather lab and temperature chart. */
(function () {
  'use strict';

  const R = window.Ring27;
  const {
    EVENTS, RANGE, PLAY_STOP, PLAY_START, H, clamp, lerp,
    sunPosition, getEclipse, getPhase, getWeather,
    formatClock, formatHM, compass16, PRESETS, matchPreset
  } = R;

  document.documentElement.classList.add('js');
  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pad2 = (n) => (n < 10 ? '0' + n : '' + n);

  /* ---------- elements ---------- */
  const heroEl = $('simulation');
  const els = {
    nav: $('siteNav'),
    countdown: $('navCountdown'),
    ctaPlay: $('ctaPlay'), ctaLabel: $('ctaLabel'),
    timeDisplay: $('timeDisplay'), phaseChip: $('phaseChip'),
    solarInfo: $('solarInfo'), eclipseInfo: $('eclipseInfo'),
    tempBig: $('tempBig'), conditionText: $('conditionText'), feelsText: $('feelsText'),
    humidityVal: $('humidityVal'), rainVal: $('rainVal'), windVal: $('windVal'), visVal: $('visVal'),
    cloudRange: $('cloudRange'), hazeRange: $('hazeRange'), breezeRange: $('breezeRange'),
    cloudOut: $('cloudOut'), hazeOut: $('hazeOut'), breezeOut: $('breezeOut'),
    scoreBox: document.querySelector('.score'),
    scoreVal: $('scoreVal'), scoreFill: $('scoreFill'), scoreLabel: $('scoreLabel'), scoreNote: $('scoreNote'),
    presetNote: $('presetNote'),
    chips: Array.from(document.querySelectorAll('.chip[data-preset]')),
    timeline: $('timeline'), thumb: $('timelineThumb'), progress: $('timelineProgress'),
    trackEclipse: $('trackEclipse'), markSunrise: $('markSunrise'), markRing: $('markRing'), markSunset: $('markSunset'),
    scaleLabels: Array.from(document.querySelectorAll('#timelineScale span')),
    playBtn: $('playBtn'), playState: $('playState'),
    speedBtns: Array.from(document.querySelectorAll('.speed[data-speed]:not([hidden])')),
    jumpBtns: Array.from(document.querySelectorAll('.jump[data-jump]')),
    tempChart: $('tempChart'), chartPeak: $('chartPeak')
  };
  els.ctaIcon = els.ctaPlay ? els.ctaPlay.querySelector('path') : null;
  const scene = R.createScene($('sky'));

  /* ---------- state ---------- */
  const state = {
    time: EVENTS.maximum,
    playing: false,
    speed: 60,
    cloud: PRESETS.typical.cloud,
    haze: PRESETS.typical.haze,
    breeze: PRESETS.typical.breeze
  };
  let hasPlayed = false;

  const JUMPS = {
    sunrise: 6 * H + 23 * 60,
    first: 16 * H + 44 * 60 + 30,
    ringStart: 17 * H + 50 * 60 + 5,
    ring: EVENTS.maximum,
    maximum: EVENTS.maximum,
    ringEnd: 17 * H + 55 * 60 + 20,
    sunset: EVENTS.sunset
  };

  /* ---------- non-linear timeline scale (gives the eclipse room) ---------- */
  const KNOTS = [
    [5 * H, 0], [11 * H, 0.27], [15 * H, 0.44],
    [18 * H, 0.80], [19 * H, 0.93], [20 * H, 1]
  ];
  function timeToFrac(t) {
    const x = clamp(t, RANGE.start, RANGE.end);
    for (let i = 0; i < KNOTS.length - 1; i++) {
      const a = KNOTS[i], b = KNOTS[i + 1];
      if (x >= a[0] && x <= b[0]) return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
    }
    return 1;
  }
  function fracToTime(f) {
    const x = clamp(f, 0, 1);
    for (let i = 0; i < KNOTS.length - 1; i++) {
      const a = KNOTS[i], b = KNOTS[i + 1];
      if (x >= a[1] && x <= b[1]) return lerp(a[0], b[0], (x - a[1]) / (b[1] - a[1]));
    }
    return RANGE.end;
  }
  const pct = (f) => (f * 100).toFixed(3) + '%';

  // static timeline geography
  els.trackEclipse.style.left = pct(timeToFrac(EVENTS.firstContact));
  els.trackEclipse.style.width = pct(Math.max(0, timeToFrac(EVENTS.partialEnd) - timeToFrac(EVENTS.firstContact)));
  els.markSunrise.style.left = pct(timeToFrac(EVENTS.sunrise));
  els.markRing.style.left = pct(timeToFrac(EVENTS.maximum));
  els.markSunset.style.left = pct(timeToFrac(EVENTS.sunset));
  els.scaleLabels.forEach((el) => {
    el.style.left = pct(timeToFrac(parseInt(el.dataset.h, 10) * H));
  });

  /* ---------- frame ---------- */
  function computeFrame() {
    const sun = sunPosition(state.time);
    const ecl = getEclipse(state.time);
    const phase = getPhase(state.time, sun, ecl);
    const settings = { cloud: state.cloud, haze: state.haze, breeze: state.breeze };
    const weather = getWeather(state.time, settings, sun, ecl);
    return { timeSec: state.time, hours: state.time / H, settings, sun, ecl, phase, weather };
  }
  let currentFrame = computeFrame();

  /* ---------- DOM updates ---------- */
  function updatePlayUI() {
    if (!els.playBtn) return;
    els.playBtn.classList.toggle('is-playing', state.playing);
    els.playBtn.setAttribute('aria-label', state.playing ? 'Pause simulation' : 'Play the eclipse');
    let txt;
    if (state.playing) {
      const label = state.speed === 60 ? '1 min' : state.speed === 120 ? '2 min' : '5 min';
      txt = `Playing · ${label} of Accra time per second`;
    } else if (state.time >= PLAY_STOP - 0.5) {
      txt = 'End of playback — press play to replay';
    } else if (hasPlayed) {
      txt = 'Paused — press play to continue';
    } else {
      txt = 'Paused — drag the timeline or press play';
    }
    els.playState.textContent = txt;

    if (els.ctaLabel) {
      els.ctaLabel.textContent = state.playing
        ? 'Pause simulation'
        : hasPlayed ? 'Replay from first contact' : 'Watch from first contact';
    }
    if (els.ctaIcon) {
      els.ctaIcon.setAttribute('d', state.playing
        ? 'M6.2 4.2h3.2v11.6H6.2zM10.6 4.2h3.2v11.6h-3.2z'
        : 'M6.5 4.2v11.6L16 10z');
    }
  }

  function updateWeatherUI(frame) {
    const wx = frame.weather;
    els.tempBig.textContent = wx.temp.toFixed(1);
    els.conditionText.textContent = wx.condition;
    els.feelsText.textContent = `Feels like ${Math.round(wx.feels)}° · High ${Math.round(wx.high)}° / Low ${Math.round(wx.low)}°`;
    els.humidityVal.textContent = Math.round(wx.humidity) + '%';
    els.rainVal.textContent = Math.round(wx.rain) + '%';
    els.windVal.textContent = Math.round(wx.wind) + ' km/h';
    els.visVal.textContent = (wx.visibility >= 10 ? Math.round(wx.visibility) : wx.visibility.toFixed(1)) + ' km';

    els.cloudOut.textContent = `${R.cloudLabel(state.cloud)} · ${state.cloud}%`;
    els.hazeOut.textContent = `${R.hazeLabel(state.haze)} · ${state.haze}%`;
    els.breezeOut.textContent = `${state.breeze} km/h · SW`;
    els.cloudRange.style.setProperty('--fill', state.cloud + '%');
    els.hazeRange.style.setProperty('--fill', state.haze + '%');
    els.breezeRange.style.setProperty('--fill', (((state.breeze - 2) / 28) * 100).toFixed(1) + '%');

    const v = wx.viewing;
    els.scoreVal.textContent = v.score;
    els.scoreFill.style.width = v.score + '%';
    els.scoreLabel.textContent = v.label;
    els.scoreNote.textContent = v.note;
    els.scoreBox.dataset.level = v.label.toLowerCase().replace(/\s+/g, '');

    const preset = matchPreset(state.cloud, state.haze, state.breeze);
    els.presetNote.textContent = preset ? preset.label : 'Custom sky';
    els.chips.forEach((chip) => {
      const on = !!preset && chip.dataset.preset === preset.id;
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', String(on));
    });
  }

  function updateTimeUI(frame) {
    const t = state.time;
    const sun = frame.sun, ecl = frame.ecl, phase = frame.phase;
    els.timeDisplay.textContent = formatClock(t);
    els.phaseChip.textContent = phase.label;
    els.phaseChip.dataset.phase = phase.key;

    if (sun.altGeom > 0) {
      els.solarInfo.textContent = `Sun ${sun.altApp.toFixed(1)}° above ${compass16(sun.azimuth)} horizon`;
    } else if (sun.altGeom > -10) {
      els.solarInfo.textContent = `Sun just below ${compass16(sun.azimuth)} horizon`;
    } else {
      els.solarInfo.textContent = `Sun ${Math.round(-sun.altGeom)}° below the horizon`;
    }

    let info;
    if (ecl.active) {
      if (sun.altApp > -0.5) {
        info = `Magnitude ${ecl.mag.toFixed(3)} · ${(ecl.obscuration * 100).toFixed(1)}% obscured`;
      } else {
        info = 'Eclipse below the horizon · ends 18:54:59';
      }
    } else if (t < EVENTS.firstContact) {
      info = 'Annularity 17:49:41 – 17:55:12';
    } else {
      info = 'Eclipse over · ended 18:54:59';
    }
    els.eclipseInfo.textContent = info;

    const p = pct(timeToFrac(t));
    els.thumb.style.left = p;
    els.progress.style.width = p;
    els.timeline.setAttribute('aria-valuenow', String(Math.round(t)));
    els.timeline.setAttribute('aria-valuetext', `${formatClock(t)}, ${phase.label}`);

    els.jumpBtns.forEach((btn) => {
      const target = JUMPS[btn.dataset.jump];
      btn.classList.toggle('is-active', target !== undefined && Math.abs(t - target) < 100);
    });
  }

  function refreshUI() {
    currentFrame = computeFrame();
    updateTimeUI(currentFrame);
    updateWeatherUI(currentFrame);
    drawChart(currentFrame);
  }

  /* ---------- playback ---------- */
  function setTime(t, pause) {
    state.time = clamp(t, RANGE.start, RANGE.end);
    if (pause && state.playing) {
      state.playing = false;
      updatePlayUI();
    }
    refreshUI();
  }

  function togglePlay() {
    if (state.playing) {
      state.playing = false;
    } else {
      if (state.time >= PLAY_STOP - 0.2) state.time = PLAY_START;
      state.playing = true;
      hasPlayed = true;
    }
    updatePlayUI();
    refreshUI();
  }

  function playFromFirstContact() {
    state.time = PLAY_START;
    state.playing = true;
    hasPlayed = true;
    updatePlayUI();
    refreshUI();
  }

  function jumpTo(name) {
    const target = JUMPS[name];
    if (target === undefined) return null;
    state.playing = false;
    state.time = clamp(target, RANGE.start, RANGE.end);
    updatePlayUI();
    refreshUI();
    return target;
  }

  /* ---------- timeline interaction ---------- */
  let dragging = false;
  function timeFromPointer(e) {
    const rect = els.timeline.getBoundingClientRect();
    const f = clamp((e.clientX - rect.left) / (rect.width || 1), 0, 1);
    return fracToTime(f);
  }
  els.timeline.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    els.timeline.classList.add('is-dragging');
    try { els.timeline.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    state.playing = false;
    setTime(timeFromPointer(e), true);
    e.preventDefault();
  });
  els.timeline.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    setTime(timeFromPointer(e), true);
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    els.timeline.classList.remove('is-dragging');
    try { els.timeline.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
  }
  els.timeline.addEventListener('pointerup', endDrag);
  els.timeline.addEventListener('pointercancel', endDrag);

  els.timeline.addEventListener('keydown', (e) => {
    let t = state.time;
    const step = e.shiftKey ? 600 : 60;
    switch (e.key) {
      case 'ArrowLeft': case 'ArrowDown': t -= step; break;
      case 'ArrowRight': case 'ArrowUp': t += step; break;
      case 'PageDown': t -= 600; break;
      case 'PageUp': t += 600; break;
      case 'Home': t = RANGE.start; break;
      case 'End': t = RANGE.end; break;
      default: return;
    }
    e.preventDefault();
    state.playing = false;
    setTime(t, true);
  });

  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat) return;
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || tag === 'a') return;
    if (e.target && e.target.isContentEditable) return;
    e.preventDefault();
    togglePlay();
  });

  /* ---------- buttons ---------- */
  if (els.playBtn) els.playBtn.addEventListener('click', togglePlay);
  if (els.ctaPlay) els.ctaPlay.addEventListener('click', () => {
    if (state.playing) togglePlay(); else playFromFirstContact();
  });

  els.speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.speed = parseInt(btn.dataset.speed, 10) || 60;
      els.speedBtns.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      updatePlayUI();
    });
  });

  document.addEventListener('click', (e) => {
    const jumpEl = e.target.closest ? e.target.closest('[data-jump]') : null;
    if (!jumpEl) return;
    const target = jumpTo(jumpEl.dataset.jump);
    if (target === null) return;
    if (!heroEl.contains(jumpEl)) {
      heroEl.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    }
  });

  els.chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const preset = PRESETS[chip.dataset.preset];
      if (!preset) return;
      state.cloud = preset.cloud;
      state.haze = preset.haze;
      state.breeze = preset.breeze;
      els.cloudRange.value = String(state.cloud);
      els.hazeRange.value = String(state.haze);
      els.breezeRange.value = String(state.breeze);
      refreshUI();
    });
  });

  els.cloudRange.addEventListener('input', () => {
    state.cloud = clamp(parseInt(els.cloudRange.value, 10) || 0, 0, 100);
    refreshUI();
  });
  els.hazeRange.addEventListener('input', () => {
    state.haze = clamp(parseInt(els.hazeRange.value, 10) || 0, 0, 100);
    refreshUI();
  });
  els.breezeRange.addEventListener('input', () => {
    state.breeze = clamp(parseInt(els.breezeRange.value, 10) || 14, 2, 30);
    refreshUI();
  });

  /* ---------- temperature chart (SVG) ---------- */
  const CH = { W: 640, H: 330, L: 46, R: 18, T: 28, B: 42 };
  function smoothPath(pts) {
    if (!pts.length) return '';
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  }

  function drawChart(frame) {
    const svg = els.tempChart;
    if (!svg) return;
    const { W, H: HH, L, R: RM, T, B: BM } = CH;
    const x = (h) => L + ((h - 5) / 15) * (W - L - RM);
    const y = (v) => T + ((36 - v) / (36 - 21.5)) * (HH - T - BM);
    const yBottom = HH - BM;

    const pts = [];
    let peak = -Infinity, low = Infinity, peakTemp = 0, lowTemp = 0;
    for (let h = 5; h <= 20.0001; h += 0.25) {
      const t = h * H;
      const w = getWeather(t, frame.settings, sunPosition(t), getEclipse(t));
      pts.push([x(h), y(w.temp)]);
      if (w.temp > peak) { peak = w.temp; peakTemp = w.temp; }
      if (w.temp < low) { low = w.temp; lowTemp = w.temp; }
    }

    let grid = '';
    [24, 28, 32, 36].forEach((v) => {
      const yy = y(v).toFixed(1);
      grid += `<line x1="${L}" y1="${yy}" x2="${W - RM}" y2="${yy}" stroke="rgba(248,236,216,${v === 24 ? 0.22 : 0.1}})" stroke-width="1" ${v === 24 ? '' : 'stroke-dasharray="2 5"'}/>`;
      grid += `<text x="${L - 10}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" font-family="DM Mono, monospace" font-size="10" fill="rgba(248,236,216,0.52)">${v}°</text>`;
    });
    [6, 9, 12, 15, 18].forEach((h) => {
      const xx = x(h).toFixed(1);
      grid += `<line x1="${xx}" y1="${T}" x2="${xx}" y2="${yBottom}" stroke="rgba(248,236,216,0.07)" stroke-width="1"/>`;
      grid += `<text x="${xx}" y="${yBottom + 21}" text-anchor="middle" font-family="DM Mono, monospace" font-size="10" fill="rgba(248,236,216,0.52)">${pad2(h)}:00</text>`;
    });
    grid += `<line x1="${L}" y1="${yBottom}" x2="${W - RM}" y2="${yBottom}" stroke="rgba(248,236,216,0.22)" stroke-width="1"/>`;

    // eclipse window
    const ex1 = x(EVENTS.firstContact / H), ex2 = x(EVENTS.sunset / H);
    const xmax = x(EVENTS.maximum / H);
    const band = `
      <rect x="${ex1.toFixed(1)}" y="${T}" width="${(ex2 - ex1).toFixed(1)}" height="${yBottom - T}" fill="rgba(238,106,44,0.17)" stroke="rgba(255,160,90,0.4)" stroke-width="1" rx="2"/>
      <line x1="${xmax.toFixed(1)}" y1="${T}" x2="${xmax.toFixed(1)}" y2="${yBottom}" stroke="rgba(255,208,138,0.5)" stroke-width="1" stroke-dasharray="2 4"/>
      <text x="${xmax.toFixed(1)}" y="${T - 10}" text-anchor="middle" font-family="DM Mono, monospace" font-size="9" letter-spacing="1" fill="#ffd08a">RING 17:52</text>`;

    const line = smoothPath(pts);
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${yBottom} L${pts[0][0].toFixed(1)},${yBottom} Z`;

    // peak + low markers
    const peakH = pts.reduce((best, p, i) => (p[1] < best[1] ? { i, y: p[1] } : best), { i: 0, y: Infinity }).i;
    const lowH = pts.reduce((best, p, i) => (p[1] > best[1] ? { i, y: p[1] } : best), { i: 0, y: -Infinity }).i;
    const peakX = x(5 + peakH * 0.25), peakY = y(peakTemp);
    const lowX = x(5 + lowH * 0.25), lowY = y(lowTemp);
    const markers = `
      <circle cx="${peakX.toFixed(1)}" cy="${peakY.toFixed(1)}" r="3" fill="#ffd08a"/>
      <text x="${(peakX + 8).toFixed(1)}" y="${(peakY + 4).toFixed(1)}" font-family="DM Mono, monospace" font-size="9.5" fill="rgba(248,236,216,0.72)">high ${peakTemp.toFixed(1)}°</text>
      <circle cx="${lowX.toFixed(1)}" cy="${lowY.toFixed(1)}" r="3" fill="#9cc6cf"/>
      <text x="${(lowX + 3).toFixed(1)}" y="${(lowY + 17).toFixed(1)}" font-family="DM Mono, monospace" font-size="9.5" fill="rgba(248,236,216,0.72)">low ${lowTemp.toFixed(1)}°</text>`;

    // current time marker
    const hcur = clamp(state.time / H, 5, 20);
    const cx = x(hcur), cy = y(frame.weather.temp);
    const tagW = 42, tagH = 20;
    let tx = cx + 11;
    if (tx + tagW > W - RM) tx = cx - 11 - tagW;
    let ty = cy - 30;
    if (ty < T - 7) ty = cy + 13;
    ty = clamp(ty, T - 7, yBottom - tagH - 2);
    const cur = `
      <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yBottom}" stroke="rgba(248,236,216,0.24)" stroke-width="1" stroke-dasharray="2 4"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="rgba(255,170,90,0.22)"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.2" fill="#fff3dc" stroke="#ee6a2c" stroke-width="2.4"/>
      <rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${tagW}" height="${tagH}" rx="6" fill="#ffb35c"/>
      <text x="${(tx + tagW / 2).toFixed(1)}" y="${(ty + 13.6).toFixed(1)}" text-anchor="middle" font-family="DM Mono, monospace" font-weight="500" font-size="10.5" fill="#1d0f08">${frame.weather.temp.toFixed(1)}°</text>`;

    svg.innerHTML = `
      <defs>
        <linearGradient id="tempArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffb35c" stop-opacity="0.4"/>
          <stop offset="0.55" stop-color="#ee6a2c" stop-opacity="0.16"/>
          <stop offset="1" stop-color="#ee6a2c" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="tempLine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#ffe3b0"/>
          <stop offset="0.55" stop-color="#ffb35c"/>
          <stop offset="1" stop-color="#f0732f"/>
        </linearGradient>
      </defs>
      ${grid}
      ${band}
      <path d="${area}" fill="url(#tempArea)"/>
      <path d="${line}" fill="none" stroke="rgba(255,160,80,0.24)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${line}" fill="none" stroke="url(#tempLine)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      ${markers}
      ${cur}
    `;

    if (els.chartPeak) els.chartPeak.textContent = `${peakTemp.toFixed(1)}° high`;
    svg.setAttribute('aria-label',
      `Simulated air temperature at Accra from 05:00 to 20:00. Currently ${frame.weather.temp.toFixed(1)} degrees Celsius at ${formatHM(state.time)}. ` +
      `High ${peakTemp.toFixed(1)} degrees around ${formatHM(peakH * 0.25 * H + 5 * H)}; low ${lowTemp.toFixed(1)} degrees around ${formatHM(lowH * 0.25 * H + 5 * H)}.`);
  }

  /* ---------- countdown ---------- */
  const TARGET_FIRST = Date.UTC(2027, 1, 6, 16, 41, 51);
  const TARGET_PARTIAL_END = Date.UTC(2027, 1, 6, 18, 54, 59);
  function updateCountdown() {
    if (!els.countdown) return;
    const now = Date.now();
    let diff = TARGET_FIRST - now;
    if (diff <= 0) {
      if (now <= TARGET_PARTIAL_END) {
        els.countdown.textContent = 'Live now';
      } else {
        els.countdown.textContent = 'Event passed';
      }
      els.countdown.setAttribute('aria-label', 'The eclipse is underway or has finished');
      return;
    }
    const d = Math.floor(diff / 86400000);
    diff -= d * 86400000;
    const h = Math.floor(diff / 3600000);
    diff -= h * 3600000;
    const m = Math.floor(diff / 60000);
    els.countdown.textContent = `T−${d}d ${pad2(h)}h ${pad2(m)}m`;
    els.countdown.setAttribute('aria-label', `${d} days, ${h} hours and ${m} minutes until first contact in Accra`);
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);

  /* ---------- nav state + scroll reveals ---------- */
  function onScroll() {
    if (els.nav) els.nav.classList.toggle('is-stuck', window.scrollY > 36);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
    revealEls.forEach((el) => {
      if (el.classList.contains('act')) {
        const idx = Array.from(el.parentNode.children).indexOf(el);
        el.style.transitionDelay = (idx * 55) + 'ms';
      } else if (el.classList.contains('spot')) {
        const idx = Array.from(el.parentNode.children).indexOf(el);
        el.style.transitionDelay = ((idx % 4) * 65) + 'ms';
      }
      io.observe(el);
    });
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ---------- animation loop ---------- */
  let lastTs = 0, lastUi = 0;
  function tick(ts) {
    const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    if (state.playing) {
      state.time += dt * state.speed;
      if (state.time >= PLAY_STOP) {
        state.time = PLAY_STOP;
        state.playing = false;
        updatePlayUI();
        refreshUI();
      } else if (ts - lastUi > 85) {
        lastUi = ts;
        refreshUI();
      }
    }
    const ambient = reduceMotion.matches ? 4.2 : ts / 1000;
    scene.draw(currentFrame, ambient);
    window.requestAnimationFrame(tick);
  }

  /* ---------- go ---------- */
  els.cloudRange.value = String(state.cloud);
  els.hazeRange.value = String(state.haze);
  els.breezeRange.value = String(state.breeze);
  updatePlayUI();
  refreshUI();
  window.requestAnimationFrame(tick);
})();
