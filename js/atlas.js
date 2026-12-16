/* RING/27 — Across Ghana: interactive region map.
   Consumes window.Ring27Ghana (js/ghana.js) and fills #ghanaMap / #atlasPanel. */
(function () {
  'use strict';

  const DATA = window.Ring27Ghana;
  const svg = document.getElementById('ghanaMap');
  if (!DATA || !svg) return;

  const NS = 'http://www.w3.org/2000/svg';
  const panel = document.getElementById('atlasPanel');
  const chips = document.getElementById('atlasChips');
  const resetBtn = document.getElementById('atlasReset');
  const statusEl = document.getElementById('atlasStatus');
  const hintEl = document.getElementById('atlasHint');
  const mapCard = svg.closest('.atlas-map');
  const atlasEl = svg.closest('.atlas');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 980px)');

  const VW = DATA.view.w, VH = DATA.view.h;
  const ASPECT = VW / VH;
  const FULL = { x: 0, y: 0, w: VW, h: VH };
  const byId = {};
  DATA.regions.forEach((r) => { byId[r.id] = r; });

  let selected = null;
  let lit = -1;
  let view = { x: FULL.x, y: FULL.y, w: FULL.w, h: FULL.h };
  let animId = 0;

  /* ---------- tiny helpers ---------- */
  function el(name, attrs, text) {
    const n = document.createElementNS(NS, name);
    if (attrs) Object.keys(attrs).forEach((k) => n.setAttribute(k, attrs[k]));
    if (text != null) n.textContent = text;
    return n;
  }
  const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
  function fmtGeo(lat, lon) {
    return lat.toFixed(3) + '°N, ' + Math.abs(lon).toFixed(3) + '°' + (lon < 0 ? 'W' : 'E');
  }
  function ringLine(r) {
    if (r.zone !== 'ring') return 'deep partial — no ring';
    return 'ring of fire, ' + r.stats.ring;
  }
  function skyBadge(r) {
    if (r.stats.annular) return 'Ring ' + r.stats.ring;
    return 'Partial';
  }

  /* ---------- build the map ---------- */
  svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + VH);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.innerHTML = '';

  const defs = el('defs');
  const grad = el('linearGradient', { id: 'atlasBandGrad', x1: 0, y1: 0, x2: 1, y2: 0 });
  grad.appendChild(el('stop', { offset: '0', 'stop-color': '#f7a24a', 'stop-opacity': '.24' }));
  grad.appendChild(el('stop', { offset: '.5', 'stop-color': '#ee6a2c', 'stop-opacity': '.34' }));
  grad.appendChild(el('stop', { offset: '1', 'stop-color': '#e0501d', 'stop-opacity': '.42' }));
  defs.appendChild(grad);
  const clip = el('clipPath', { id: 'ghanaClip' });
  DATA.regions.forEach((r) => clip.appendChild(el('path', { d: r.d })));
  defs.appendChild(clip);
  svg.appendChild(defs);

  const regionsG = el('g', { 'aria-label': 'Regions of Ghana' });
  const pathEls = {};
  DATA.regions.forEach((r) => {
    const p = el('path', {
      class: 'region',
      d: r.d,
      'data-id': r.id,
      tabindex: '0',
      role: 'button',
      'aria-pressed': 'false',
      'aria-label': r.name + ' Region — ' + ringLine(r) + '. Select to zoom in.'
    });
    const t = el('title', null, r.name + ' Region — ' + ringLine(r));
    p.appendChild(t);
    regionsG.appendChild(p);
    pathEls[r.id] = p;
  });
  svg.appendChild(regionsG);

  svg.appendChild(el('path', { class: 'atlas-band', d: DATA.band, 'clip-path': 'url(#ghanaClip)', 'aria-hidden': 'true' }));
  svg.appendChild(el('path', { class: 'atlas-limit', d: DATA.limit, 'aria-hidden': 'true' }));

  const capsG = el('g', { 'aria-hidden': 'true' });
  DATA.regions.forEach((r) => {
    capsG.appendChild(el('circle', { class: 'atlas-cap', cx: r.capXY[0], cy: r.capXY[1], r: '3' }));
  });
  svg.appendChild(capsG);

  const labelsG = el('g', { 'aria-hidden': 'true' });
  DATA.regions.forEach((r) => {
    if (r.leader) {
      labelsG.appendChild(el('path', {
        class: 'atlas-leader',
        d: 'M' + (r.label[0] - 38) + ' ' + (r.label[1] - 6) + ' L' + (r.capXY[0] + 4) + ' ' + (r.capXY[1] + 4)
      }));
    }
    const lines = r.labelLines;
    lines.forEach((line, i) => {
      const y = r.label[1] + (i - (lines.length - 1) / 2) * 13;
      labelsG.appendChild(el('text', {
        class: 'atlas-label' + (lines.length > 1 || r.leader ? ' atlas-label-sm' : ''),
        x: r.label[0],
        y: y,
        dy: '.35em'
      }, line));
    });
  });
  svg.appendChild(labelsG);

  const markersG = el('g', { class: 'atlas-markers' });
  svg.appendChild(markersG);

  /* ---------- viewBox animation ---------- */
  function setView(v) {
    view = v;
    svg.setAttribute('viewBox', v.x.toFixed(2) + ' ' + v.y.toFixed(2) + ' ' + v.w.toFixed(2) + ' ' + v.h.toFixed(2));
    scaleMarkers();
  }
  function scaleMarkers() {
    const k = view.w / VW;
    const r = 10.5 * k, rHalo = r * 1.9, fs = 11.5 * k;
    markersG.querySelectorAll('.atlas-marker').forEach((g) => {
      const halo = g.querySelector('.halo');
      const disc = g.querySelector('.disc');
      const txt = g.querySelector('text');
      if (halo) halo.setAttribute('r', rHalo.toFixed(2));
      if (disc) disc.setAttribute('r', r.toFixed(2));
      if (txt) txt.setAttribute('font-size', fs.toFixed(2));
    });
  }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function animateTo(target, instant) {
    window.cancelAnimationFrame(animId);
    if (instant || reduceMotion.matches) { setView(target); return; }
    const from = { x: view.x, y: view.y, w: view.w, h: view.h };
    const fcx = from.x + from.w / 2, fcy = from.y + from.h / 2;
    const tcx = target.x + target.w / 2, tcy = target.y + target.h / 2;
    const lw0 = Math.log(from.w), lw1 = Math.log(target.w);
    const lh0 = Math.log(from.h), lh1 = Math.log(target.h);
    const t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    const D = 740;
    function step(now) {
      const t = Math.min(1, Math.max(0, (now - t0) / D));
      const e = ease(t);
      const w = Math.exp(lw0 + (lw1 - lw0) * e);
      const h = Math.exp(lh0 + (lh1 - lh0) * e);
      const cx = fcx + (tcx - fcx) * e, cy = fcy + (tcy - fcy) * e;
      setView({ x: cx - w / 2, y: cy - h / 2, w: w, h: h });
      if (t < 1) animId = window.requestAnimationFrame(step);
    }
    animId = window.requestAnimationFrame(step);
  }
  function targetFor(r) {
    const bb = r.bbox;
    let w = (bb[2] - bb[0]) * 1.32 + 26, h = (bb[3] - bb[1]) * 1.32 + 26;
    const minW = 178;
    if (w < minW) { w = minW; h = Math.max(h, minW / ASPECT); }
    if (w / h < ASPECT) w = h * ASPECT; else h = w / ASPECT;
    let vx = (bb[0] + bb[2]) / 2 - w / 2, vy = (bb[1] + bb[3]) / 2 - h / 2;
    const pad = 26;
    vx = (w >= VW + 2 * pad) ? (VW - w) / 2 : Math.min(Math.max(vx, -pad), VW + pad - w);
    vy = (h >= VH + 2 * pad) ? (VH - h) / 2 : Math.min(Math.max(vy, -pad), VH + pad - h);
    return { x: vx, y: vy, w: w, h: h };
  }

  /* ---------- markers for the selected region ---------- */
  function buildMarkers(r) {
    markersG.innerHTML = '';
    const k = targetFor(r).w / VW;
    const rad = 10.5 * k, minD = rad * 2.36;
    const pos = [];
    r.places.forEach((p) => {
      let spot = { x: p.xy[0], y: p.xy[1], d: 0 };
      if (pos.length) {
        for (let n = 1; n <= 90; n++) {
          const d = minD * 0.62 * Math.sqrt(n);
          const a = n * 2.399963229728653;
          const x = p.xy[0] + Math.cos(a) * d, y = p.xy[1] + Math.sin(a) * d;
          let clear = true;
          for (let j = 0; j < pos.length; j++) {
            const q = pos[j];
            if ((q.x - x) * (q.x - x) + (q.y - y) * (q.y - y) < minD * minD) { clear = false; break; }
          }
          if (clear) { spot = { x: x, y: y, d: d }; break; }
        }
      }
      pos.push(spot);
      if (spot.d > 0.2) {
        const trueDot = el('circle', { class: 'atlas-truedot', cx: p.xy[0], cy: p.xy[1], r: (1.9 * k).toFixed(2) });
        markersG.appendChild(trueDot);
        markersG.appendChild(el('line', {
          class: 'atlas-spoke',
          x1: p.xy[0].toFixed(2), y1: p.xy[1].toFixed(2),
          x2: spot.x.toFixed(2), y2: spot.y.toFixed(2)
        }));
      }
    });
    r.places.forEach((p, i) => {
      const g = el('g', {
        class: 'atlas-marker ' + (p.annular ? 'is-ring' : 'is-partial'),
        'data-i': i,
        transform: 'translate(' + pos[i].x.toFixed(2) + ' ' + pos[i].y.toFixed(2) + ')',
        tabindex: '0',
        role: 'button',
        'aria-label': 'Place ' + (i + 1) + ': ' + p.name + ' — ' + (p.annular ? 'ring of fire ' + p.ring : 'deep partial, magnitude ' + p.mag)
      });
      const title = el('title', null, (i + 1) + '. ' + p.name + ' — ' + (p.annular ? 'ring ' + p.ring : 'partial, mag ' + p.mag));
      g.appendChild(title);
      const pin = el('g', { class: 'atlas-pin' });
      pin.appendChild(el('circle', { class: 'halo' }));
      pin.appendChild(el('circle', { class: 'disc' }));
      pin.appendChild(el('text', { dy: '.36em', 'text-anchor': 'middle' }, String(i + 1)));
      g.appendChild(pin);
      const onEnter = () => hoverPlace(i, true);
      const onLeave = () => hoverPlace(i, false);
      const onAct = () => toggleLit(i, true);
      g.addEventListener('mouseenter', onEnter);
      g.addEventListener('mouseleave', onLeave);
      g.addEventListener('focus', onEnter);
      g.addEventListener('blur', onLeave);
      g.addEventListener('click', onAct);
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAct(); }
      });
      markersG.appendChild(g);
    });
    scaleMarkers();
  }

  /* ---------- place highlight sync ---------- */
  function placeRow(i) { return panel.querySelector('.place-item[data-i="' + i + '"]'); }
  function placeMarker(i) { return markersG.querySelector('.atlas-marker[data-i="' + i + '"]'); }
  function hoverPlace(i, on) {
    const row = placeRow(i), mk = placeMarker(i);
    if (row) row.classList.toggle('is-hover', on);
    if (mk) mk.classList.toggle('is-hover', on);
  }
  function syncLit() {
    panel.querySelectorAll('.place-item').forEach((n) => n.classList.toggle('is-lit', +n.getAttribute('data-i') === lit));
    markersG.querySelectorAll('.atlas-marker').forEach((n) => n.classList.toggle('is-lit', +n.getAttribute('data-i') === lit));
  }
  function toggleLit(i, fromMarker) {
    lit = (lit === i) ? -1 : i;
    syncLit();
    if (lit >= 0 && !fromMarker) {
      const mk = placeMarker(lit);
      if (mk) mk.classList.add('is-hover');
    }
    if (lit >= 0 && fromMarker) {
      const row = placeRow(lit);
      if (row) row.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
  }

  /* ---------- panel templates ---------- */
  function regionKicker(r) {
    if (r.zone !== 'ring') return 'Region ' + pad2(r.no) + ' of 16 · Deep partial — no ring';
    if (r.ringPct >= 95) return 'Region ' + pad2(r.no) + ' of 16 · Ring of fire across the region';
    if (r.ringPct >= 50) return 'Region ' + pad2(r.no) + ' of 16 · Ring of fire over ' + r.ringPct + '% of the region';
    return 'Region ' + pad2(r.no) + ' of 16 · The band clips ' + r.ringPct + '% of the region';
  }
  function badgeFor(r) {
    if (r.zone !== 'ring') return { cls: 'zone-partial', txt: 'Deep partial' };
    return { cls: 'zone-ring', txt: r.ringPct >= 50 ? 'Ring of fire' : 'Edge of the ring' };
  }
  function regionHTML(r) {
    const s = r.stats;
    const badge = badgeFor(r);
    const ringDD = s.annular ? '<dd class="is-ring">' + s.ring + '</dd>' : '<dd class="is-none">No ring</dd>';
    const places = r.places.map((p, i) => {
      const pill = p.annular
        ? '<span class="pt-pill is-ring">Ring ' + p.ring + '</span>'
        : '<span class="pt-pill is-partial">Partial</span>';
      return '<li class="place-item ' + (p.annular ? 'is-ring' : 'is-partial') + '" data-i="' + i + '">' +
        '<button class="place-btn" type="button" aria-pressed="false">' +
          '<span class="place-no" aria-hidden="true">' + (i + 1) + '</span>' +
          '<span class="place-main">' +
            '<span class="place-top"><strong>' + p.name + '</strong><em class="place-kind">' + p.kind + '</em>' +
              '<span class="place-geo">' + fmtGeo(p.lat, p.lon) + '</span></span>' +
            '<span class="place-note">' + p.note + '</span>' +
            '<span class="place-times">' + pill +
              '<span>mag ' + p.mag + '</span><span>' + p.obsc + '% covered</span>' +
              '<span>' + p.first + ' → ' + p.max + ' → ' + p.sunset + '</span>' +
              '<span>Sun ' + p.alt + '° high</span></span>' +
          '</span>' +
        '</button></li>';
    }).join('');
    return '<article class="rcard rcard-region">' +
      '<figure class="rcard-photo">' +
        '<img src="' + r.photo + '" alt="' + r.photoAlt + '" width="1200" height="800" loading="lazy" decoding="async">' +
        '<figcaption><span class="ph-cap">' + r.photoCap + '</span>' +
          '<a href="' + r.creditUrl + '" target="_blank" rel="noopener noreferrer">Photo: ' + r.credit + '</a></figcaption>' +
      '</figure>' +
      '<div class="rcard-body">' +
        '<div class="rcard-title">' +
          '<div><p class="rcard-kicker">' + regionKicker(r) + '</p>' +
          '<h3 tabindex="-1">' + r.name + '</h3>' +
          '<p class="rcard-sub">Capital ' + r.capital + ' · ' + fmtGeo(r.places[0].lat, r.places[0].lon) + ' · ' + r.places.length + ' places</p></div>' +
          '<span class="zone-badge ' + badge.cls + '">' + badge.txt + '</span>' +
        '</div>' +
        '<dl class="rcard-stats">' +
          '<div><dt>Ring of fire</dt>' + ringDD + '</div>' +
          '<div><dt>Magnitude</dt><dd>' + s.mag + '</dd></div>' +
          '<div><dt>Sun covered</dt><dd>' + s.obsc + '%</dd></div>' +
          '<div><dt>First contact</dt><dd>' + s.first + '</dd></div>' +
          '<div><dt>Maximum</dt><dd>' + s.max + '</dd></div>' +
          '<div><dt>Sunset</dt><dd>' + s.sunset + '</dd></div>' +
        '</dl>' +
        '<p class="rcard-alt">At maximum the Sun stands ' + s.alt + '° above the ' + s.az + '° (WSW) horizon, and it sets still partly eclipsed at ' + s.sunset + '. All times GMT.</p>' +
        '<p class="rcard-blurb">' + r.blurb + '</p>' +
        '<div class="rcard-places">' +
          '<h4>Places to watch <span>tap a place to light it up on the map</span></h4>' +
          '<ol class="places">' + places + '</ol>' +
        '</div>' +
      '</div></article>';
  }

  function glanceHTML() {
    const sorted = DATA.regions.slice().sort((a, b) => parseFloat(b.stats.mag) - parseFloat(a.stats.mag));
    const rows = sorted.map((r) => {
      const ring = r.zone === 'ring';
      return '<li><button class="glance-row" type="button" data-id="' + r.id + '" aria-label="' + r.name + ' Region — ' +
        (r.stats.annular ? 'ring of fire ' + r.stats.ring : 'deep partial') + ', ' + r.stats.obsc + '% covered. Zoom in.">' +
        '<span class="glance-name"><i class="zone-dot ' + (ring ? 'zone-ring' : 'zone-partial') + '" aria-hidden="true"></i>' + r.name + '</span>' +
        '<span class="glance-sky ' + (r.stats.annular ? 'is-ring' : 'is-partial') + '">' + skyBadge(r) + '</span>' +
        '<span class="glance-num">' + r.stats.obsc + '%</span>' +
        '<span class="glance-num glance-mag">' + r.stats.mag + '</span></button></li>';
    }).join('');
    return '<article class="rcard rcard-glance"><div class="rcard-body">' +
      '<p class="rcard-kicker">Ghana at a glance · 16 regions · 61 places</p>' +
      '<h3 tabindex="-1">Where the ring falls</h3>' +
      '<p class="rcard-blurb">Seven of Ghana\'s sixteen regions touch the annular band: the ring of fire sweeps the coast from Axim to Keta and reaches inland as far as Koforidua, Obuasi and the far south-west of Western North. The other nine see a deep partial eclipse — from 83% coverage in Ahafo to 73% in Upper East.</p>' +
      '<div class="glance-legend">' +
        '<span><i class="gk-swatch gk-ring" aria-hidden="true"></i>Ring of fire — the Sun becomes an annulus</span>' +
        '<span><i class="gk-swatch gk-part" aria-hidden="true"></i>Deep partial — a brilliant crescent, no ring</span>' +
      '</div>' +
      '<div class="glance-head" aria-hidden="true"><span>Region</span><span>Sky at maximum</span><span>Covered</span><span>Mag</span></div>' +
      '<ul class="glance">' + rows + '</ul>' +
      '<p class="rcard-foot">Ranked by eclipse magnitude at each regional capital. Click a region — in the list, on the chips or on the map — to zoom in on its places and timings. Figures are computed from NASA/GSFC Besselian elements for 6 February 2027; times are GMT (UTC+0).</p>' +
      '</div></article>';
  }

  /* ---------- render + wiring ---------- */
  function wirePanel() {
    panel.querySelectorAll('.glance-row').forEach((btn) => {
      btn.addEventListener('click', () => select(btn.getAttribute('data-id'), { fromPanel: true }));
    });
    panel.querySelectorAll('.place-item').forEach((li) => {
      const i = +li.getAttribute('data-i');
      const btn = li.querySelector('.place-btn');
      btn.addEventListener('click', () => {
        toggleLit(i, false);
        btn.setAttribute('aria-pressed', lit === i ? 'true' : 'false');
        panel.querySelectorAll('.place-btn').forEach((b, j) => {
          if (j !== i) b.setAttribute('aria-pressed', 'false');
        });
      });
      li.addEventListener('mouseenter', () => hoverPlace(i, true));
      li.addEventListener('mouseleave', () => hoverPlace(i, false));
    });
  }
  function renderPanel(html) {
    panel.innerHTML = html;
    wirePanel();
  }

  function select(id, opts) {
    opts = opts || {};
    const r = byId[id];
    if (!r) return;
    const keepFocus = panel.contains(document.activeElement) || chips.contains(document.activeElement);
    selected = id;
    lit = -1;
    svg.classList.add('is-zoomed', 'has-sel');
    DATA.regions.forEach((x) => {
      const on = x.id === id;
      pathEls[x.id].classList.toggle('is-active', on);
      pathEls[x.id].setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    Array.from(chips.children).forEach((c) => {
      const on = c.getAttribute('data-id') === id;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    resetBtn.hidden = false;
    hintEl.textContent = 'Tap another region or “All Ghana”';
    buildMarkers(r);
    renderPanel(regionHTML(r));
    animateTo(targetFor(r), opts.instant);
    statusEl.textContent = r.name + ' Region selected — ' + ringLine(r) + '. ' + r.places.length + ' places shown.';
    if (keepFocus) {
      const h = panel.querySelector('.rcard-title h3');
      if (h) h.focus({ preventScroll: true });
    }
    if (opts.fromPanel && narrow.matches) {
      window.requestAnimationFrame(() => {
        const top = mapCard.getBoundingClientRect().top + window.scrollY - 74;
        window.scrollTo({ top: top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      });
    }
    if (opts.fromMap && narrow.matches) {
      window.requestAnimationFrame(() => {
        panel.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      });
    }
  }

  function resetAll(opts) {
    opts = opts || {};
    const keepFocus = panel.contains(document.activeElement) || chips.contains(document.activeElement);
    selected = null;
    lit = -1;
    svg.classList.remove('is-zoomed', 'has-sel');
    DATA.regions.forEach((x) => {
      pathEls[x.id].classList.remove('is-active');
      pathEls[x.id].setAttribute('aria-pressed', 'false');
    });
    Array.from(chips.children).forEach((c) => {
      c.classList.remove('is-active');
      c.setAttribute('aria-pressed', 'false');
    });
    resetBtn.hidden = true;
    hintEl.textContent = 'Tap a region to zoom in';
    markersG.innerHTML = '';
    renderPanel(glanceHTML());
    animateTo(FULL, opts.instant);
    statusEl.textContent = 'Showing all of Ghana. ' + DATA.regions.length + ' regions.';
    if (keepFocus) {
      const h = panel.querySelector('.rcard-glance h3');
      if (h) h.focus({ preventScroll: true });
    }
  }

  /* ---------- chips ---------- */
  DATA.regions.forEach((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'atlas-chip';
    b.setAttribute('data-id', r.id);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<i class="zone-dot ' + (r.zone === 'ring' ? 'zone-ring' : 'zone-partial') + '" aria-hidden="true"></i><span>' + r.name + '</span>';
    b.addEventListener('click', () => select(r.id, { fromPanel: true }));
    chips.appendChild(b);
  });

  /* ---------- region interactions ---------- */
  DATA.regions.forEach((r) => {
    const p = pathEls[r.id];
    p.addEventListener('click', () => select(r.id, { fromMap: true }));
    p.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(r.id, { fromPanel: true }); }
    });
  });
  resetBtn.addEventListener('click', () => resetAll({}));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && selected) resetAll({});
  });

  /* ---------- go ---------- */
  setView(FULL);
  renderPanel(glanceHTML());
  atlasEl.classList.add('is-ready');
})();
