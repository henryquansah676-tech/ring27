/* RING/27 — eclipse egg enhancements
   Layered on top of eclipse-egg.js: phase-driven darkness, eclipse-dip
   transitions, typewriter quotes, meteors, embers, golden variant,
   progress indicator, audio ducking and mouse parallax. */
(function () {
  'use strict';

  var CYCLE_MS = 36000;          // one full eclipse pass
  var FX = null;                 // grabbed lazily from window.__RING_EGG_FX
  var timers = [];
  var observers = [];
  var stage = null, egg = null, quoteEl = null, dimEl = null;
  var progEl = null, progBar = null, progLabel = null, dipEl = null;
  var golden = false;
  var typing = false;

  function later(fn, ms) {
    var id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }
  function clearAll() {
    timers.forEach(clearTimeout);
    timers = [];
    observers.forEach(function (o) { o.disconnect(); });
    observers = [];
    document.removeEventListener('mousemove', onMove);
  }

  /* ---------- phase model ---------- */
  function coverage(t) {
    // triangle wave peaking at mid-cycle: partial -> ring -> diamond -> recovery
    var p = (t % CYCLE_MS) / CYCLE_MS;
    var c = p < 0.5 ? p * 2 : (1 - p) * 2;      // 0..1..0
    c = Math.min(1, Math.max(0, c * 1.15 - 0.05));
    return c;
  }
  function phaseName(c) {
    if (c < 0.15) return 'partial eclipse';
    if (c < 0.45) return 'approaching annularity';
    if (c < 0.62) return 'ring of fire';
    if (c < 0.8) return 'diamond ring';
    return 'light returns';
  }

  /* ---------- DOM injection ---------- */
  function inject() {
    if (!stage || dimEl) return;
    dimEl = document.createElement('div');
    dimEl.className = 'egg-phase-dim';
    dimEl.setAttribute('aria-hidden', 'true');
    stage.appendChild(dimEl);

    dipEl = document.createElement('div');
    dipEl.className = 'egg-dip';
    dipEl.setAttribute('aria-hidden', 'true');
    stage.appendChild(dipEl);

    progEl = document.createElement('div');
    progEl.className = 'egg-progress';
    progEl.setAttribute('aria-hidden', 'true');
    progLabel = document.createElement('span');
    progLabel.className = 'egg-progress-label';
    progBar = document.createElement('i');
    progEl.appendChild(progLabel);
    progEl.appendChild(progBar);
    egg.appendChild(progEl);
  }

  /* ---------- typewriter quotes ---------- */
  function typeQuote() {
    if (!quoteEl || typing) return;
    var full = quoteEl.textContent || '';
    if (!full) return;
    typing = true;
    quoteEl.textContent = '';
    var i = 0;
    var tick = function () {
      if (!quoteEl.isConnected) { typing = false; return; }
      i += 1;
      quoteEl.textContent = full.slice(0, i);
      if (i < full.length) {
        later(tick, 14 + Math.random() * 26);
      } else typing = false;
    };
    tick();
  }

  function watchQuote() {
    if (!quoteEl) return;
    var last = '';
    var mo = new MutationObserver(function () {
      var txt = quoteEl.textContent || '';
      if (txt && txt !== last && !typing) {
        last = txt;
        later(typeQuote, 500);   // after the fade-in completes
      }
    });
    mo.observe(quoteEl, { childList: true, characterData: true, subtree: true });
    observers.push(mo);
  }

  /* ---------- meteors & embers ---------- */
  function spawnMeteor() {
    if (!stage || !egg || !egg.classList.contains('is-open')) return;
    var m = document.createElement('div');
    m.className = 'egg-meteor';
    var x = 10 + Math.random() * 55, y = 4 + Math.random() * 26;
    m.style.left = x + '%';
    m.style.top = y + '%';
    m.style.setProperty('--mx', (60 + Math.random() * 30) + 'px');
    m.style.setProperty('--my', (140 + Math.random() * 120) + 'px');
    stage.appendChild(m);
    later(function () { if (m.parentNode) m.parentNode.removeChild(m); }, 1600);
    later(spawnMeteor, 11000 + Math.random() * 14000);
  }

  function spawnEmber() {
    if (!stage || !egg || !egg.classList.contains('is-open')) return;
    if (Math.random() > 0.6) { later(spawnEmber, 700 + Math.random() * 900); return; }
    var e = document.createElement('i');
    e.className = 'egg-ember';
    e.style.left = (8 + Math.random() * 84) + '%';
    e.style.bottom = (6 + Math.random() * 30) + '%';
    e.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px');
    e.style.setProperty('--dy', (-(30 + Math.random() * 90)) + 'px');
    e.style.animationDuration = (5 + Math.random() * 6) + 's';
    stage.appendChild(e);
    later(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 12000);
    later(spawnEmber, 900 + Math.random() * 1200);
  }

  /* ---------- scene transition dip ---------- */
  function watchScenes() {
    if (!stage) return;
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.attributeName === 'class' && /egg-scene/.test(m.target.className || '')) {
          if (m.target.classList.contains('is-on')) {
            dipEl.style.opacity = '0.9';
            later(function () { dipEl.style.opacity = '0'; }, 260);
          }
        }
      }
    });
    mo.observe(stage, { attributes: true, subtree: true, attributeFilter: ['class'] });
    observers.push(mo);
  }

  /* ---------- phase driver ---------- */
  function tickPhase() {
    if (!egg || !egg.classList.contains('is-open')) return;
    var c = coverage(Date.now());
    if (dimEl) dimEl.style.opacity = (c * 0.62).toFixed(3);
    if (progBar) progBar.style.transform = 'scaleX(' + c.toFixed(3) + ')';
    if (progLabel) progLabel.textContent = phaseName(c);
    // audio ducking during totality
    if (!FX) FX = window.__RING_EGG_FX || null;
    if (FX && FX.ctx && FX.master) {
      try {
        var g = FX.ctx.currentTime;
        FX.master.gain.setTargetAtTime(FX.target() * (1 - c * 0.6), g, 0.9);
      } catch (e) { /* noop */ }
    }
    later(tickPhase, 250);
  }

  /* ---------- parallax ---------- */
  function onMove(e) {
    if (!stage) return;
    var nx = (e.clientX / window.innerWidth - 0.5);
    var ny = (e.clientY / window.innerHeight - 0.5);
    stage.style.setProperty('--px', (nx * 14).toFixed(1) + 'px');
    stage.style.setProperty('--py', (ny * 9).toFixed(1) + 'px');
  }

  /* ---------- open / close ---------- */
  function onOpen() {
    stage = document.querySelector('.egg-stage');
    egg = document.querySelector('.egg');
    quoteEl = document.getElementById('eggQuote');
    if (!stage || !egg) return;
    stage.classList.add('is-par');
    inject();
    golden = Math.random() < 0.06;
    egg.classList.toggle('egg-golden', golden);
    watchQuote();
    watchScenes();
    document.addEventListener('mousemove', onMove);
    later(spawnMeteor, 5000 + Math.random() * 8000);
    later(spawnEmber, 3000);
    later(typeQuote, 700);
    tickPhase();
  }

  function onState() {
    var eggNow = document.querySelector('.egg');
    var openNow = !!(eggNow && eggNow.classList.contains('is-open'));
    if (openNow && !stage) onOpen();
    else if (!openNow && stage) {
      clearAll();
      if (eggNow) eggNow.classList.remove('egg-golden');
      [dimEl, dipEl, progEl].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
      if (stage) {
        stage.querySelectorAll('.egg-meteor,.egg-ember').forEach(function (n) { n.parentNode.removeChild(n); });
        stage.classList.remove('is-par');
      }
      stage = egg = quoteEl = dimEl = progEl = progBar = progLabel = dipEl = null;
    }
  }

  // poll cheaply — egg opens rarely
  var poll = setInterval(onState, 400);
})();
