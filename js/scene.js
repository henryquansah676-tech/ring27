/* RING/27 — animated sky, sundown and eclipse renderer (Canvas 2D). */
(function (global) {
  'use strict';

  const M = global.Ring27;
  const { clamp, lerp, smoothstep, mixRgb, TAU, DEG, EVENTS, ECLIPSE } = M;
  const rgba = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

  /* ---------- deterministic randomness ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function sampleColors(keys, h) {
    const n = keys.length;
    if (h <= keys[0][0]) return keys[0].slice(1).map(hexToRgb);
    if (h >= keys[n - 1][0]) return keys[n - 1].slice(1).map(hexToRgb);
    for (let i = 0; i < n - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (h >= a[0] && h <= b[0]) {
        const u = (h - a[0]) / (b[0] - a[0]);
        const s = (1 - Math.cos(u * Math.PI)) / 2;
        const out = [];
        for (let c = 1; c < a.length; c++) out.push(mixRgb(hexToRgb(a[c]), hexToRgb(b[c]), s));
        return out;
      }
    }
    return keys[n - 1].slice(1).map(hexToRgb);
  }

  /* ---------- palettes ---------- */
  const SKY_KEYS = [
    [4.6, '#050b16', '#0b1728', '#142338'],
    [5.6, '#0c1730', '#33284a', '#8a4650'],
    [6.1, '#1d2c52', '#8a4f5c', '#e08b62'],
    [6.5, '#3c5c80', '#c27f72', '#ffc27a'],
    [7.6, '#3a7398', '#9dbfc4', '#f0d6a6'],
    [10.0, '#2a7fa4', '#84c2d0', '#efdfbd'],
    [13.0, '#1d78a2', '#72bfd6', '#f2e3c2'],
    [15.4, '#2d7a9f', '#8fc3ca', '#f4d9a8'],
    [16.7, '#356f98', '#cfa27c', '#ffd18e'],
    [17.5, '#2b527e', '#c57867', '#ffbb68'],
    [18.25, '#1b335f', '#a55561', '#ff9a52'],
    [18.8, '#101d42', '#593e66', '#d66a51'],
    [19.35, '#091331', '#262d54', '#6f405b'],
    [20.1, '#050b16', '#0b1728', '#142338']
  ];
  const OCEAN_KEYS = [
    [4.6, '#132235', '#09141f', '#050c15'],
    [5.8, '#3a3048', '#152030', '#09111e'],
    [6.5, '#e09a6e', '#4f5a70', '#172c3f'],
    [8.0, '#cfc6b0', '#3f7b8d', '#11384b'],
    [12.0, '#b9d2cf', '#2d7e98', '#0d3a52'],
    [15.4, '#dccba8', '#337d94', '#0d374d'],
    [16.7, '#f3c489', '#5d8292', '#12364b'],
    [17.5, '#f6b26f', '#5a6078', '#102b42'],
    [18.25, '#e88655', '#4e4766', '#0d2139'],
    [18.8, '#9b5a63', '#2e2f52', '#0a1a30'],
    [19.35, '#3a304c', '#141e36', '#07101f'],
    [20.1, '#132235', '#09141f', '#050c15']
  ];

  /* ---------- stars, dust, clouds, birds ---------- */
  const STARS = (function () {
    const rnd = mulberry32(20270206);
    const arr = [];
    for (let i = 0; i < 170; i++) {
      arr.push({
        x: rnd(), y: rnd() * 0.9, r: 0.45 + Math.pow(rnd(), 2.2) * 1.5,
        a: 0.35 + rnd() * 0.65, tw: 0.6 + rnd() * 1.8, ph: rnd() * TAU
      });
    }
    return arr;
  })();
  const DUST = (function () {
    const rnd = mulberry32(270206);
    const arr = [];
    for (let i = 0; i < 34; i++) {
      arr.push({
        x: rnd(), y: rnd(), r: 0.7 + rnd() * 2.3, sp: 0.25 + rnd() * 0.9,
        ph: rnd() * TAU, a: 0.25 + rnd() * 0.55
      });
    }
    return arr;
  })();
  const CLOUD_DEFS = [
    { x: 0.43, yN: 0.28, s: 0.070, layer: 1, seed: 11 },
    { x: 0.82, yN: 0.19, s: 0.085, layer: 1, seed: 23 },
    { x: 0.37, yN: 0.62, s: 0.105, layer: 0, seed: 37 },
    { x: 0.55, yN: 0.50, s: 0.065, layer: 0, seed: 41 },
    { x: 0.66, yN: 0.31, s: 0.070, layer: 1, seed: 53 },
    { x: 0.24, yN: 0.22, s: 0.095, layer: 2, seed: 67 },
    { x: 0.91, yN: 0.46, s: 0.090, layer: 0, seed: 71 },
    { x: 0.49, yN: 0.13, s: 0.110, layer: 2, seed: 83 },
    { x: 0.72, yN: 0.55, s: 0.080, layer: 0, seed: 97 },
    { x: 0.12, yN: 0.40, s: 0.085, layer: 1, seed: 103 },
    { x: 0.58, yN: 0.39, s: 0.115, layer: 2, seed: 113 },
    { x: 0.36, yN: 0.50, s: 0.070, layer: 0, seed: 127 },
    { x: 0.86, yN: 0.66, s: 0.110, layer: 0, seed: 131 },
    { x: 0.44, yN: 0.68, s: 0.095, layer: 0, seed: 149 },
    { x: 0.64, yN: 0.48, s: 0.085, layer: 0, seed: 157 },
    { x: 0.78, yN: 0.11, s: 0.125, layer: 2, seed: 163 }
  ];
  CLOUD_DEFS.forEach((c) => {
    const rnd = mulberry32(c.seed * 7919 + 13);
    c.blobs = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      c.blobs.push({
        x: -0.66 + t * 1.32 + (rnd() - 0.5) * 0.08,
        y: (i > 1 && i < n - 2 ? -0.16 : 0.08) + (rnd() - 0.5) * 0.16,
        r: 0.30 + 0.17 * Math.sin(Math.PI * t) + rnd() * 0.04
      });
    }
  });
  const CIRRUS = [
    { x: 0.22, y: 0.22, len: 0.22, th: 0.012, tilt: -0.09, a: 0.5, ph: 0.4 },
    { x: 0.62, y: 0.34, len: 0.26, th: 0.010, tilt: -0.06, a: 0.42, ph: 2.2 },
    { x: 0.84, y: 0.10, len: 0.20, th: 0.014, tilt: -0.08, a: 0.46, ph: 4.0 },
    { x: 0.42, y: 0.48, len: 0.18, th: 0.009, tilt: -0.04, a: 0.32, ph: 5.3 }
  ];
  const BIRDS = [
    { x: 0.32, y: 0.30, sp: 0.0075, s: 6.5, ph: 0.3, fl: 5.2 },
    { x: 0.49, y: 0.40, sp: 0.0058, s: 5.0, ph: 1.7, fl: 5.8 },
    { x: 0.62, y: 0.22, sp: 0.0068, s: 7.2, ph: 3.1, fl: 4.7 },
    { x: 0.14, y: 0.46, sp: 0.0048, s: 4.2, ph: 4.4, fl: 6.1 }
  ];
  const FAR_LEFT_H = [16, 26, 13, 32, 19, 11, 28, 38, 17, 24, 13, 20, 15, 27, 12, 18, 23, 14, 21, 11, 17, 25, 14];
  const FAR_LEFT_W = [26, 20, 34, 24, 18, 30, 22, 20, 28, 18, 26, 34, 22, 18, 24, 20, 30, 26, 18, 24, 22, 28, 20];

  /* ---------- environment / palette ---------- */
  function buildEnv(frame, W, H) {
    const sun = frame.sun, ecl = frame.ecl, wx = frame.weather;
    const cloud = frame.settings.cloud, haze = frame.settings.haze, breeze = frame.settings.breeze;
    const cf = cloud / 100, hf = haze / 100;
    const alt = sun.altApp;
    const hzFrac = W < 700 ? 0.61 : 0.645;
    const hz = H * hzFrac;
    const u = clamp(Math.min(W / 1100, H / 700), 0.46, 1.35);
    const baseSunR = clamp(Math.min(W, H) * 0.036, 17, 34);
    const sunR = baseSunR * (1 + 0.18 * (1 - clamp(alt / 14, 0, 1)));
    const topMargin = H * 0.075;
    const f = clamp(Math.sin(Math.max(sun.altGeom, -10) * DEG) / Math.sin(68.95 * DEG), 0, 1);
    const sunX = W * (0.16 + 0.50 * sun.dayProgress);
    const sunY = hz - Math.pow(f, 0.92) * (hz - topMargin);

    const golden = 1 - smoothstep(0, 30, Math.max(0, alt));
    const dayFactor = smoothstep(-9, 2, alt);
    const nightFactor = 1 - smoothstep(-10, -1, alt);
    const sunInSky = alt > -1.2;
    const ek = (ecl.active && sunInSky) ? ecl.obscuration * smoothstep(-3, 6, alt) : 0;

    // sky
    const sky = sampleColors(SKY_KEYS, frame.hours);
    sky[0] = mixRgb(sky[0], [146, 164, 174], hf * 0.16);
    sky[1] = mixRgb(sky[1], [202, 142, 100], hf * 0.26);
    sky[2] = mixRgb(sky[2], [236, 164, 96], hf * 0.42);
    const cloudTint = mixRgb([152, 156, 160], [160, 128, 118], golden * 0.65);
    for (let i = 0; i < 3; i++) sky[i] = mixRgb(sky[i], cloudTint, cf * 0.36);
    const twilight = [[10, 20, 42], [56, 62, 96], [188, 100, 64]];
    const darkMix = clamp(ek * 0.76, 0, 0.82);
    const dim = 1 - ek * 0.18;
    for (let i = 0; i < 3; i++) {
      const c = mixRgb(sky[i], twilight[i], darkMix);
      sky[i] = [c[0] * dim, c[1] * dim, c[2] * dim];
    }

    // ocean
    const ocean = sampleColors(OCEAN_KEYS, frame.hours);
    ocean[0] = mixRgb(ocean[0], [226, 154, 98], hf * 0.28);
    const oceanTwilight = [[92, 70, 92], [28, 35, 60], [10, 19, 36]];
    for (let i = 0; i < 3; i++) ocean[i] = mixRgb(ocean[i], oceanTwilight[i], clamp(ek * 0.62, 0, 0.64));

    // silhouettes
    const ink = mixRgb([9, 17, 23], [3, 7, 13], clamp(nightFactor * 0.75 + ek * 0.35, 0, 1));
    const inkSoft = mixRgb(ink, [22, 36, 46], 0.42);
    const farColor = mixRgb(sky[2], ink, 0.56);

    // sun colours
    const lowF = 1 - smoothstep(0, 36, Math.max(0, alt));
    const sunCore = mixRgb([255, 252, 236], [255, 240, 197], lowF);
    const sunMidBase = mixRgb([255, 227, 132], [255, 189, 92], lowF);
    const sunEdgeBase = mixRgb([255, 174, 48], [255, 112, 44], lowF);
    const sunMid = mixRgb(sunMidBase, [255, 166, 82], hf * 0.25 * lowF);
    const sunEdge = mixRgb(sunEdgeBase, [255, 102, 42], hf * 0.35 * lowF);
    const glowColor = mixRgb(sunEdge, [255, 128, 62], 0.45);
    const glowStrength = clamp((alt + 5) / 12, 0, 1) * (1 - cf * 0.45) *
      (1 - (ecl.active ? ecl.obscuration * 0.5 : 0));

    // clouds
    const dayLight = mixRgb([255, 248, 238], [255, 206, 154], golden * 0.9);
    const dayMid = mixRgb([226, 232, 240], [228, 156, 128], golden * 0.85);
    const dayShadow = mixRgb([158, 172, 190], [112, 86, 112], golden * 0.8);
    let cloudLight = mixRgb([40, 52, 76], dayLight, dayFactor);
    let cloudMid = mixRgb([26, 36, 58], dayMid, dayFactor);
    let cloudShadow = mixRgb([12, 19, 34], dayShadow, dayFactor);
    const ecCloud = clamp(ek * 0.86, 0, 0.9);
    const ecDim = 1 - ek * 0.3;
    cloudLight = mixRgb(cloudLight, [112, 120, 148], ecCloud * 0.55).map((v) => v * ecDim);
    cloudMid = mixRgb(cloudMid, [64, 72, 104], ecCloud * 0.68).map((v) => v * ecDim);
    cloudShadow = mixRgb(cloudShadow, [26, 34, 62], ecCloud * 0.76).map((v) => v * ecDim);

    return {
      W, H, hz, u, sunX, sunY, sunR, baseSunR,
      cf, hf, breeze, cloud, haze,
      golden, dayFactor, nightFactor, sunInSky, ek,
      sky, ocean, ink, inkSoft, farColor,
      sunCore, sunMid, sunEdge, glowColor, glowStrength,
      cloudLight, cloudMid, cloudShadow,
      windowLit: clamp(0.18 + nightFactor * 0.82 + ek * 0.55 + golden * 0.3, 0, 1),
      starAlpha: clamp(nightFactor * 0.95 + (ecl.active && sunInSky ? ecl.obscuration * 0.24 : 0) - cf * 0.55, 0, 0.95)
    };
  }

  /* ---------- sky, stars, eclipse disc ---------- */
  function drawSky(ctx, env) {
    const g = ctx.createLinearGradient(0, 0, 0, env.hz);
    g.addColorStop(0, rgba(env.sky[0], 1));
    g.addColorStop(0.56, rgba(env.sky[1], 1));
    g.addColorStop(1, rgba(env.sky[2], 1));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, env.W, env.hz + 1);
  }

  function drawStars(ctx, env, now) {
    if (env.starAlpha < 0.02) return;
    for (const s of STARS) {
      const x = s.x * env.W;
      const y = s.y * env.hz * 0.92;
      if (y > env.hz - 12) continue;
      const tw = 0.68 + 0.32 * Math.sin(now * s.tw + s.ph);
      const a = env.starAlpha * s.a * tw * (1 - s.y * 0.35);
      if (a < 0.02) continue;
      ctx.fillStyle = `rgba(244,238,224,${a})`;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, TAU);
      ctx.fill();
    }
  }

  function drawDisc(ctx, cx, cy, R, frame, env, scope) {
    const ecl = frame.ecl;
    const k = ECLIPSE.k;
    const mr = R * k;
    const mx = cx + ecl.x * R;
    const my = cy + ecl.y * R;
    const strength = clamp(env.glowStrength * (scope ? 1.3 : 1), 0, 1.2);

    // wide atmospheric glow
    if (strength > 0.01) {
      let g = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 7.2);
      g.addColorStop(0, rgba(env.glowColor, 0.46 * strength));
      g.addColorStop(0.24, rgba(env.glowColor, 0.2 * strength));
      g.addColorStop(0.58, rgba(env.glowColor, 0.06 * strength));
      g.addColorStop(1, rgba(env.glowColor, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, R * 7.2, 0, TAU); ctx.fill();

      g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 2.9);
      g.addColorStop(0, rgba(env.sunMid, 0.5 * strength));
      g.addColorStop(0.5, rgba(env.sunMid, 0.16 * strength));
      g.addColorStop(1, rgba(env.sunMid, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, R * 2.9, 0, TAU); ctx.fill();
    }

    // halo hugging the annulus
    if (ecl.annular) {
      const ring = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 2.7);
      ring.addColorStop(0, 'rgba(255,214,140,0)');
      ring.addColorStop(0.07, rgba(env.sunMid, 0.3 * Math.max(0.45, strength)));
      ring.addColorStop(0.22, rgba(env.glowColor, 0.12));
      ring.addColorStop(1, 'rgba(255,150,80,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = ring;
      ctx.beginPath(); ctx.arc(cx, cy, R * 2.7, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // solar photosphere
    const sg = ctx.createRadialGradient(cx - R * 0.16, cy - R * 0.2, R * 0.04, cx, cy, R);
    sg.addColorStop(0, rgba(env.sunCore, 1));
    sg.addColorStop(0.58, rgba(env.sunMid, 1));
    sg.addColorStop(1, rgba(env.sunEdge, 1));
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();

    // lunar silhouette clipped to the solar disc
    if (ecl.active) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.022, 0, TAU); ctx.clip();
      const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.34, mr * 0.05, mx, my, mr * 1.06);
      mg.addColorStop(0, '#202a38');
      mg.addColorStop(0.55, '#101823');
      mg.addColorStop(1, '#06090f');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // crisp luminous limb on the ring
    if (ecl.annular) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(env.sunCore, 0.55);
      ctx.lineWidth = Math.max(0.8, R * 0.03);
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.978, 0, TAU); ctx.stroke();
      ctx.restore();
      // warm outer edge of the moon limb
      ctx.save();
      ctx.strokeStyle = rgba(env.sunEdge, 0.42);
      ctx.lineWidth = Math.max(0.7, R * 0.024);
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    // Baily's beads around second and third contact
    if (ecl.active && !ecl.annular) {
      const gap = ecl.d - (1 - k);
      if (gap > 0 && gap < 0.031) {
        const inten = Math.pow(1 - gap / 0.031, 1.45);
        const dd = ecl.d || 1;
        const a0 = Math.atan2(-ecl.y / dd, -ecl.x / dd);
        const beads = [
          { da: 0, s: 0.2, a: 1 }, { da: 0.115, s: 0.125, a: 0.78 },
          { da: -0.105, s: 0.11, a: 0.66 }, { da: 0.22, s: 0.075, a: 0.45 },
          { da: -0.21, s: 0.07, a: 0.42 }
        ];
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const b of beads) {
          const ang = a0 + b.da;
          const bx = cx + Math.cos(ang) * R * 0.985;
          const by = cy + Math.sin(ang) * R * 0.985;
          const rad = Math.max(1.2, R * b.s * (0.62 + 0.55 * inten));
          const bg = ctx.createRadialGradient(bx, by, 0, bx, by, rad * 2.4);
          bg.addColorStop(0, `rgba(255,252,240,${0.96 * inten * b.a})`);
          bg.addColorStop(0.26, `rgba(255,220,150,${0.72 * inten * b.a})`);
          bg.addColorStop(1, 'rgba(255,176,86,0)');
          ctx.fillStyle = bg;
          ctx.beginPath(); ctx.arc(bx, by, rad * 2.4, 0, TAU); ctx.fill();
          ctx.fillStyle = `rgba(255,255,246,${0.95 * inten * b.a})`;
          ctx.beginPath(); ctx.arc(bx, by, rad * 0.45, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  /* ---------- clouds, haze, birds ---------- */
  function drawCirrus(ctx, env, now) {
    const amt = smoothstep(24, 80, env.cloud);
    if (amt < 0.03) return;
    const col = mixRgb(env.cloudLight, env.sky[2], 0.25);
    for (const w of CIRRUS) {
      const drift = ((w.x + now * 0.0012) % 1.25) - 0.12;
      const cx = drift * env.W;
      const cy = w.y * env.hz;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(w.tilt);
      ctx.scale(w.len * env.W, w.th * env.W);
      const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
      g.addColorStop(0, rgba(col, 0.42 * amt * w.a));
      g.addColorStop(0.55, rgba(col, 0.18 * amt * w.a));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  function drawClouds(ctx, env, frame, now) {
    const total = CLOUD_DEFS.length;
    let count = Math.round((env.cloud / 100) * total);
    if (env.cloud > 0 && count === 0) count = 1;
    if (count <= 0) return;
    const wind = 0.35 + env.breeze * 0.045;
    const layerSpeed = [0.32, 0.58, 0.95];
    const layerAlpha = [0.58, 0.82, 0.92];
    const layerScale = [0.8, 1.0, 1.16];
    const alphaScale = 0.72 + 0.28 * clamp(env.cloud / 45, 0, 1);

    for (let i = 0; i < count; i++) {
      const def = CLOUD_DEFS[i];
      const rx = def.s * env.W * layerScale[def.layer];
      const ry = rx * 0.42;
      const span = env.W + rx * 3.2;
      let x = (def.x * env.W + now * wind * layerSpeed[def.layer] * 1.5 + rx * 1.6) % span;
      if (x < 0) x += span;
      x -= rx * 1.6;
      const y = def.yN * env.hz;
      drawOneCloud(ctx, x, y, rx, ry, def.blobs, env, def.layer, layerAlpha[def.layer] * alphaScale);
    }
  }

  function drawOneCloud(ctx, cx, cy, rx, ry, blobs, env, layer, alpha) {
    let light = env.cloudLight, mid = env.cloudMid, shadow = env.cloudShadow;
    if (layer === 0) {
      light = mixRgb(light, env.sky[2], 0.38);
      mid = mixRgb(mid, env.sky[2], 0.32);
      shadow = mixRgb(shadow, env.sky[1], 0.25);
    } else if (layer === 2) {
      light = mixRgb(light, [255, 250, 242], 0.1);
    }
    // soft flat base
    ctx.save();
    ctx.translate(cx, cy + ry * 0.42);
    ctx.scale(1, 0.26);
    const bg = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx * 1.04);
    bg.addColorStop(0, rgba(shadow, 0.8 * alpha));
    bg.addColorStop(0.62, rgba(shadow, 0.46 * alpha));
    bg.addColorStop(1, rgba(shadow, 0));
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 0, rx * 1.04, 0, TAU); ctx.fill();
    ctx.restore();

    // lit lobes
    for (const b of blobs) {
      const bx = cx + b.x * rx;
      const by = cy + b.y * ry;
      const br = b.r * rx;
      const g = ctx.createRadialGradient(bx - br * 0.28, by - br * 0.36, br * 0.06, bx, by, br * 1.14);
      g.addColorStop(0, rgba(light, 0.95 * alpha));
      g.addColorStop(0.48, rgba(mid, 0.82 * alpha));
      g.addColorStop(1, rgba(shadow, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, br * 1.14, 0, TAU); ctx.fill();
    }
  }

  function drawHaze(ctx, env, frame, now) {
    const W = env.W, hz = env.hz, u = env.u;
    // warm dust band hugging the horizon
    const h = 112 * u;
    const dustCol = mixRgb(env.sky[2], [238, 166, 98], 0.45);
    const bandTop = hz - h;
    const g = ctx.createLinearGradient(0, bandTop, 0, hz);
    g.addColorStop(0, rgba(dustCol, 0));
    g.addColorStop(0.58, rgba(dustCol, 0.12 + env.hf * 0.24 + env.ek * 0.08));
    g.addColorStop(1, rgba(dustCol, 0.22 + env.hf * 0.46));
    ctx.fillStyle = g;
    ctx.fillRect(0, bandTop, W, h + 1);

    // floating harmattan motes
    const moteAmt = smoothstep(18, 85, env.haze) * (0.35 + env.dayFactor * 0.65);
    if (moteAmt > 0.03) {
      const col = mixRgb(env.sunMid, [255, 236, 205], 0.35);
      for (const d of DUST) {
        const x = ((d.x + now * 0.004 * d.sp) % 1) * W;
        const y = hz - 12 * env.u - d.y * h * 0.92 + Math.sin(now * 0.5 + d.ph) * 5 * env.u;
        const a = moteAmt * d.a * 0.42;
        ctx.fillStyle = rgba(col, a);
        ctx.beginPath();
        ctx.arc(x, y, d.r * env.u * 0.72, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawBirds(ctx, env, now) {
    const vis = env.dayFactor * (1 - clamp((env.cloud - 65) / 30, 0, 1));
    if (vis < 0.15) return;
    ctx.save();
    ctx.strokeStyle = rgba(env.ink, 0.5 * vis);
    ctx.lineWidth = Math.max(1.1, 1.35 * env.u);
    ctx.lineCap = 'round';
    for (const b of BIRDS) {
      const x = (((b.x + now * b.sp) % 1.25) - 0.12) * env.W;
      const y = b.y * env.hz + Math.sin(now * 0.5 + b.ph) * 7 * env.u;
      const w = b.s * env.u * 1.7;
      const flap = Math.sin(now * b.fl + b.ph) * 0.28 * w;
      ctx.beginPath();
      ctx.moveTo(x - w, y + flap);
      ctx.quadraticCurveTo(x - w * 0.42, y - w * 0.42 - flap * 0.5, x, y);
      ctx.quadraticCurveTo(x + w * 0.42, y - w * 0.42 - flap * 0.5, x + w, y + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- ocean ---------- */
  function drawOcean(ctx, env, frame, now) {
    const W = env.W, H = env.H, hz = env.hz, u = env.u;
    const g = ctx.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, rgba(env.ocean[0], 1));
    g.addColorStop(0.3, rgba(env.ocean[1], 1));
    g.addColorStop(1, rgba(env.ocean[2], 1));
    ctx.fillStyle = g;
    ctx.fillRect(0, hz, W, H - hz);

    // horizon bloom
    const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.3);
    bloom.addColorStop(0, rgba(env.glowColor, 0.5 * env.glowStrength + 0.06));
    bloom.addColorStop(0.35, rgba(env.glowColor, 0.2 * env.glowStrength + 0.02));
    bloom.addColorStop(1, rgba(env.glowColor, 0));
    ctx.save();
    ctx.translate(env.sunX, hz);
    ctx.scale(1, 0.34);
    ctx.fillStyle = bloom;
    ctx.beginPath(); ctx.arc(0, 0, W * 0.3, 0, TAU); ctx.fill();
    ctx.restore();

    // horizon sheen
    const line = ctx.createLinearGradient(0, 0, W, 0);
    line.addColorStop(0, rgba(env.sky[2], 0));
    line.addColorStop(clamp(env.sunX / W, 0.05, 0.95), rgba(env.sky[2], 0.55));
    line.addColorStop(1, rgba(env.sky[2], 0));
    ctx.fillStyle = line;
    ctx.fillRect(0, hz - 0.6, W, Math.max(1.1, 1.2 * u));

    // rolling swell lines
    const crest = mixRgb(env.ocean[0], [255, 244, 224], 0.35);
    const depth = H - hz;
    const waveCount = 16;
    ctx.save();
    for (let i = 0; i < waveCount; i++) {
      const f = (i + 0.5) / waveCount;
      const y = hz + 4 * u + Math.pow(f, 1.65) * depth * 0.94;
      const amp = (0.35 + f * 2.4) * u;
      const freq = 0.012 / (0.35 + f * 0.9);
      const sp = 0.55 + f * 0.9;
      const alpha = (0.07 + f * 0.2) * (0.5 + 0.5 * env.dayFactor);
      ctx.strokeStyle = rgba(crest, alpha);
      ctx.lineWidth = 0.7 + f * 1.3 * u;
      ctx.beginPath();
      const step = 18;
      for (let x = -step; x <= W + step; x += step) {
        const yy = y + Math.sin(x * freq + now * sp + i * 1.7) * amp + Math.sin(x * freq * 0.37 - now * 0.3 + i) * amp * 0.5;
        if (x === -step) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // sun glitter column
    const sunVisible = clamp((frame.sun.altApp + 1.5) / 5, 0, 1);
    const refl = (0.28 + env.glowStrength * 0.9) * sunVisible * (1 - env.cf * 0.35);
    if (refl > 0.02) {
      const col = env.W;
      const n = 38;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.6) / n;
        const y = hz + 3 * u + Math.pow(f, 1.28) * depth * 0.9;
        const spread = lerp(0.28, 1.24, f) * env.sunR * 2.6;
        const x = env.sunX + Math.sin(i * 12.9898 + now * 0.35) * spread * 0.5 + Math.sin(now * 0.9 + i * 1.3) * spread * 0.14;
        const flick = Math.pow(Math.abs(Math.sin(i * 4.13 + now * (1.15 + f * 0.5))), 2.2);
        const len = env.sunR * (0.7 + f * 2.5) * (0.35 + 0.65 * flick) * (0.75 + env.ek * 0.4);
        const thick = Math.max(0.7, len * 0.1);
        const c = mixRgb(env.sunEdge, env.sunCore, 0.25 + flick * 0.5);
        ctx.fillStyle = rgba(c, refl * (0.2 + 0.75 * flick) * (1 - f * 0.3));
        ctx.beginPath();
        ctx.ellipse(x, y, len, thick, 0, 0, TAU);
        ctx.fill();
      }
      // ring reflection shimmer during annularity
      if (frame.ecl.annular && sunVisible > 0.5) {
        ctx.save();
        for (let k = 0; k < 3; k++) {
          const ry = hz + depth * (0.115 + k * 0.085) + Math.sin(now * 1.5 + k) * 1.5 * u;
          const rw = env.sunR * (2.2 + k * 1.15 + Math.sin(now * 1.1 + k) * 0.12);
          const rh = env.sunR * (0.26 + k * 0.08);
          ctx.strokeStyle = rgba(env.sunMid, (0.4 - k * 0.1) * refl * 1.6);
          ctx.lineWidth = Math.max(1.2, env.sunR * (0.08 - k * 0.015));
          ctx.beginPath();
          ctx.ellipse(env.sunX + Math.sin(now * 0.7 + k) * 3 * u, ry, rw, rh, 0, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  /* ---------- landmarks & silhouettes ---------- */
  function drawStar(ctx, cx, cy, R, rot) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? R : R * 0.42;
      const a = -Math.PI / 2 + (rot || 0) + i * Math.PI / 5;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawFarSkyline(ctx, env, now) {
    const W = env.W, hz = env.hz, u = env.u;
    ctx.save();
    // left distant city
    let x = -8 * u;
    let i = 0;
    ctx.fillStyle = rgba(env.farColor, 0.94);
    while (x < W * 0.375) {
      const bw = FAR_LEFT_W[i % FAR_LEFT_W.length] * u;
      const bh = FAR_LEFT_H[i % FAR_LEFT_H.length] * u;
      ctx.fillRect(x, hz - bh, bw + 0.6, bh + 2);
      x += bw;
      i++;
    }
    // dome + slender tower
    ctx.beginPath();
    ctx.arc(W * 0.318, hz - 34 * u, 9.5 * u, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(W * 0.348, hz - 58 * u, 3.4 * u, 58 * u);
    ctx.beginPath(); ctx.arc(W * 0.348 + 1.7 * u, hz - 60 * u, 3.6 * u, 0, TAU); ctx.fill();
    // right distant headland
    ctx.beginPath();
    ctx.moveTo(W * 0.70, hz + 1);
    ctx.quadraticCurveTo(W * 0.82, hz - 22 * u, W * 0.90, hz - 16 * u);
    ctx.quadraticCurveTo(W * 0.97, hz - 12 * u, W, hz - 18 * u);
    ctx.lineTo(W, hz + 2); ctx.closePath();
    ctx.fillStyle = rgba(env.farColor, 0.82);
    ctx.fill();
    // right distant blocks
    x = W * 0.76; i = 6;
    while (x < W) {
      const bw = (FAR_LEFT_W[i % FAR_LEFT_W.length] * 0.9) * u;
      const bh = (FAR_LEFT_H[(i + 4) % FAR_LEFT_H.length] * 0.62) * u;
      ctx.fillRect(x, hz - bh, bw + 0.6, bh + 2);
      x += bw; i++;
    }
    ctx.restore();
  }

  function drawShore(ctx, env) {
    const W = env.W, H = env.H, hz = env.hz, u = env.u;
    ctx.fillStyle = rgba(env.ink, 1);
    // left shore
    ctx.beginPath();
    ctx.moveTo(0, hz + 16 * u);
    ctx.lineTo(W * 0.34, hz + 16 * u);
    ctx.bezierCurveTo(W * 0.42, hz + 15 * u, W * 0.475, hz + 22 * u, W * 0.502, hz + 48 * u);
    ctx.bezierCurveTo(W * 0.514, hz + 62 * u, W * 0.516, hz + 100 * u, W * 0.518, H + 20);
    ctx.lineTo(0, H + 20);
    ctx.closePath(); ctx.fill();
    // right shore
    ctx.beginPath();
    ctx.moveTo(W, hz + 16 * u);
    ctx.lineTo(W * 0.80, hz + 16 * u);
    ctx.bezierCurveTo(W * 0.735, hz + 17 * u, W * 0.703, hz + 26 * u, W * 0.688, hz + 46 * u);
    ctx.bezierCurveTo(W * 0.678, hz + 64 * u, W * 0.672, hz + 104 * u, W * 0.668, H + 20);
    ctx.lineTo(W, H + 20);
    ctx.closePath(); ctx.fill();
    // subtle lit shoreline edge
    ctx.strokeStyle = rgba(env.glowColor, 0.12 + env.glowStrength * 0.22);
    ctx.lineWidth = Math.max(1, 1.2 * u);
    ctx.beginPath();
    ctx.moveTo(W * 0.34, hz + 16 * u);
    ctx.bezierCurveTo(W * 0.42, hz + 15 * u, W * 0.475, hz + 22 * u, W * 0.502, hz + 48 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W * 0.80, hz + 16 * u);
    ctx.bezierCurveTo(W * 0.735, hz + 17 * u, W * 0.703, hz + 26 * u, W * 0.688, hz + 46 * u);
    ctx.stroke();
  }

  function drawBuilding(ctx, cxFrac, wU, hU, env, seed, style) {
    const baseY = env.hz + 16 * env.u;
    const W = env.W, u = env.u;
    const x = W * cxFrac - (wU * u) / 2;
    const w = wU * u, h = hU * u;
    const top = baseY - h;
    ctx.fillStyle = rgba(env.ink, 1);
    ctx.fillRect(x, top, w, h + 1);
    if (style === 'tower') {
      ctx.fillRect(x + w * 0.44, top - 9 * u, w * 0.12, 9 * u);
      ctx.fillRect(x + w * 0.24, top - 2.5 * u, w * 0.52, 2.5 * u);
    } else if (style === 'tank') {
      ctx.fillRect(x + w * 0.16, top - 4.5 * u, w * 0.26, 4.5 * u);
      ctx.beginPath(); ctx.moveTo(x + w * 0.08, top - 4.5 * u); ctx.lineTo(x + w * 0.29, top - 8 * u); ctx.lineTo(x + w * 0.5, top - 4.5 * u); ctx.closePath(); ctx.fill();
    } else if (style === 'pitched') {
      ctx.beginPath();
      ctx.moveTo(x - 1.5 * u, top);
      ctx.lineTo(x + w * 0.5, top - 7 * u);
      ctx.lineTo(x + w + 1.5 * u, top);
      ctx.closePath(); ctx.fill();
    } else if (style === 'antenna') {
      ctx.fillRect(x + w * 0.5 - 0.9 * u, top - 13 * u, 1.8 * u, 13 * u);
      ctx.fillRect(x + w * 0.5 - 4 * u, top - 9 * u, 8 * u, 1.2 * u);
    }
    // windows
    const lit = env.windowLit;
    if (h > 14 * u && w > 12 * u) {
      const rnd = mulberry32(seed * 9973 + 7);
      const cols = Math.max(2, Math.floor(w / (5.2 * u)));
      const rows = Math.max(1, Math.floor((h - 6 * u) / (6.4 * u)));
      const gapX = w / (cols + 1);
      const gapY = (h - 5 * u) / (rows + 0.5);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const on = rnd();
          if (on < 0.24 + lit * 0.34) {
            const wx = x + gapX * (c + 1) - 1.2 * u;
            const wy = top + 5 * u + gapY * (r + 0.3);
            const warm = on < 0.12 ? [255, 214, 142] : [255, 174, 96];
            ctx.fillStyle = rgba(warm, (0.25 + (on < 0.3 ? 0.65 : 0.32)) * (0.4 + lit * 0.6));
            ctx.fillRect(wx, wy, 2.4 * u, 3.1 * u);
          }
        }
      }
    }
  }

  function drawNearBuildings(ctx, env) {
    const list = [
      [0.085, 46, 36, 'flat', 3], [0.205, 34, 24, 'tank', 5], [0.292, 28, 34, 'flat', 7],
      [0.335, 34, 58, 'tower', 11], [0.372, 22, 30, 'antenna', 13],
      [0.448, 26, 28, 'flat', 17], [0.436, 16, 18, 'pitched', 19], [0.488, 22, 15, 'pitched', 23],
      [0.698, 22, 17, 'pitched', 29], [0.738, 34, 28, 'tank', 31], [0.775, 40, 36, 'flat', 37],
      [0.812, 26, 20, 'flat', 41], [0.858, 36, 30, 'antenna', 43], [0.925, 62, 44, 'flat', 47],
      [0.972, 34, 24, 'tank', 53]
    ];
    for (const b of list) drawBuilding(ctx, b[0], b[1], b[2], env, b[4], b[3]);
  }

  function drawGate(ctx, cx, baseY, u, env) {
    const w = 46 * u, h = 78 * u;
    const left = cx - w / 2, right = cx + w / 2, top = baseY - h;
    ctx.save();
    ctx.fillStyle = rgba(env.ink, 1);
    // plinth
    ctx.fillRect(cx - 28 * u, baseY - 6 * u, 56 * u, 7 * u);
    // pylons
    const pw = 11 * u;
    const pyTop = top + 24 * u;
    const pBottom = baseY - 5 * u;
    ctx.fillRect(left, pyTop, pw, pBottom - pyTop);
    ctx.fillRect(right - pw, pyTop, pw, pBottom - pyTop);
    // lintel and cornice
    ctx.fillRect(left - 3.5 * u, top + 17 * u, w + 7 * u, 11 * u);
    ctx.fillRect(left - 5.5 * u, top + 14 * u, w + 11 * u, 3.6 * u);
    // pediment
    ctx.beginPath();
    ctx.moveTo(left + 5 * u, top + 14 * u);
    ctx.lineTo(left + 15 * u, top + 2 * u);
    ctx.lineTo(right - 15 * u, top + 2 * u);
    ctx.lineTo(right - 5 * u, top + 14 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 6 * u, top - 3 * u, 12 * u, 5 * u);
    // Black Star
    ctx.fillStyle = rgba(env.ink, 1);
    drawStar(ctx, cx, top - 11 * u, 7.5 * u, 0);
    ctx.fill();
    // star cut-outs on the lintel
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = rgba(env.sky[2], 0.85);
      drawStar(ctx, cx + i * 11 * u, top + 22.5 * u, 2.3 * u, 0);
      ctx.fill();
    }
    // rim light from the low sun
    ctx.strokeStyle = rgba(env.glowColor, 0.34 + env.glowStrength * 0.3);
    ctx.lineWidth = Math.max(1, 1.2 * u);
    ctx.beginPath();
    ctx.moveTo(right - pw, pyTop);
    ctx.lineTo(right, pyTop);
    ctx.lineTo(right, pBottom);
    ctx.moveTo(right - 5 * u, top + 14 * u);
    ctx.lineTo(right - 15 * u, top + 2 * u);
    ctx.lineTo(cx + 6 * u, top + 2 * u);
    ctx.stroke();
    ctx.restore();
  }

  function drawLighthouse(ctx, cx, baseY, u, env) {
    const ink = rgba(env.ink, 1);
    ctx.save();
    ctx.fillStyle = ink;
    // keeper's house
    ctx.fillRect(cx - 37 * u, baseY - 21 * u, 27 * u, 22 * u);
    ctx.beginPath();
    ctx.moveTo(cx - 40 * u, baseY - 21 * u);
    ctx.lineTo(cx - 23.5 * u, baseY - 31 * u);
    ctx.lineTo(cx - 7 * u, baseY - 21 * u);
    ctx.closePath(); ctx.fill();
    // windows on house
    ctx.fillStyle = rgba([255, 190, 110], 0.22 + env.windowLit * 0.62);
    ctx.fillRect(cx - 30 * u, baseY - 15 * u, 3.2 * u, 4.2 * u);
    ctx.fillRect(cx - 21 * u, baseY - 15 * u, 3.2 * u, 4.2 * u);
    // tower
    ctx.fillStyle = ink;
    const topY = baseY - 74 * u;
    ctx.beginPath();
    ctx.moveTo(cx - 8.5 * u, baseY);
    ctx.lineTo(cx - 5.4 * u, topY);
    ctx.lineTo(cx + 5.4 * u, topY);
    ctx.lineTo(cx + 8.5 * u, baseY);
    ctx.closePath(); ctx.fill();
    // painted bands (subtle lightening)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = rgba(mixRgb(env.ink, [238, 226, 208], 0.32), 0.75);
    ctx.fillRect(cx - 12 * u, baseY - 26 * u, 24 * u, 9 * u);
    ctx.fillRect(cx - 12 * u, baseY - 53 * u, 24 * u, 8 * u);
    ctx.restore();
    // gallery
    ctx.fillStyle = ink;
    ctx.fillRect(cx - 9.2 * u, topY - 4 * u, 18.4 * u, 4.4 * u);
    ctx.fillRect(cx - 6.8 * u, topY - 7 * u, 1.2 * u, 3.5 * u);
    ctx.fillRect(cx + 5.6 * u, topY - 7 * u, 1.2 * u, 3.5 * u);
    // lantern room
    ctx.fillRect(cx - 4.6 * u, topY - 17 * u, 9.2 * u, 10.5 * u);
    // glowing panes
    const lit = env.windowLit;
    const lg = ctx.createLinearGradient(0, topY - 16 * u, 0, topY - 7 * u);
    lg.addColorStop(0, rgba([255, 236, 180], 0.35 + lit * 0.65));
    lg.addColorStop(1, rgba([255, 168, 84], 0.3 + lit * 0.62));
    ctx.fillStyle = lg;
    ctx.fillRect(cx - 3.1 * u, topY - 15.4 * u, 6.2 * u, 7.4 * u);
    // roof + finial
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(cx - 6.6 * u, topY - 17 * u);
    ctx.lineTo(cx, topY - 27.5 * u);
    ctx.lineTo(cx + 6.6 * u, topY - 17 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 0.8 * u, topY - 33 * u, 1.6 * u, 7 * u);
    ctx.beginPath(); ctx.arc(cx, topY - 33 * u, 1.8 * u, 0, TAU); ctx.fill();
    // lantern glow
    const glowA = clamp(lit * 0.8 + env.ek * 0.4, 0, 0.9);
    if (glowA > 0.05) {
      const cg = ctx.createRadialGradient(cx, topY - 12 * u, 0, cx, topY - 12 * u, 26 * u);
      cg.addColorStop(0, rgba([255, 210, 136], 0.6 * glowA));
      cg.addColorStop(0.35, rgba([255, 160, 86], 0.22 * glowA));
      cg.addColorStop(1, rgba([255, 140, 70], 0));
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(cx, topY - 12 * u, 26 * u, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawPalm(ctx, x, baseY, h, lean, phase, now, env) {
    const u = env.u;
    const windAmp = 0.35 + env.breeze / 26;
    const topX = x + lean * h;
    const topY = baseY - h;
    const cpx = x + lean * h * 0.12 - Math.sign(lean || 1) * h * 0.04;
    const cpy = baseY - h * 0.56;
    const ink = rgba(env.ink, 1);
    // trunk
    const N = 12, leftPts = [], rightPts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const mt = 1 - t;
      const px = mt * mt * x + 2 * mt * t * cpx + t * t * topX;
      const py = mt * mt * baseY + 2 * mt * t * cpy + t * t * topY;
      const dx = 2 * mt * (cpx - x) + 2 * t * (topX - cpx);
      const dy = 2 * mt * (cpy - baseY) + 2 * t * (topY - cpy);
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const half = lerp(3.9 * u, 1.55 * u, t) * (h / (100 * u));
      leftPts.push([px + nx * half, py + ny * half]);
      rightPts.push([px - nx * half, py - ny * half]);
    }
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(leftPts[0][0], leftPts[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(leftPts[i][0], leftPts[i][1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(rightPts[i][0], rightPts[i][1]);
    ctx.closePath(); ctx.fill();

    // crown fronds
    const n = 10;
    const baseH = h * 0.46;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const ang = -Math.PI + 0.16 + t * (Math.PI - 0.32);
      const L = baseH * (0.86 + 0.22 * Math.sin(Math.PI * t) + (i % 2 ? 0.05 : 0));
      const sway = Math.sin(now * 1.05 + phase + i * 0.55) * h * 0.034 * windAmp;
      const tx = topX + Math.cos(ang) * L + sway;
      const ty = topY + Math.sin(ang) * L * 0.62 + L * 0.34 + Math.abs(sway) * 0.15;
      const bx = topX + Math.cos(ang) * L * 0.52;
      const by = topY + Math.sin(ang) * L * 0.4;
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      const w = L * 0.15;
      ctx.fillStyle = i % 3 === 0 ? rgba(mixRgb(env.ink, [52, 62, 58], 0.45), 0.97) : ink;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(bx + nx * w, by + ny * w * 0.9 - w * 0.25, tx, ty);
      ctx.quadraticCurveTo(bx - nx * w * 0.25, by - ny * w * 0.25, topX, topY);
      ctx.fill();
    }
    // crown knot
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(topX, topY + 1.5 * u, 2.9 * u * (h / (100 * u)), 0, TAU); ctx.fill();
  }

  function drawWatchers(ctx, x, baseY, u, env) {
    const ink = rgba(env.ink, 1);
    const s = u * 1.22;
    ctx.save();
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    // telescope tripod pointing toward the sun
    const tx = x + 12 * s, ty = baseY - 15 * s;
    ctx.lineWidth = Math.max(1, 1.15 * s);
    ctx.beginPath();
    ctx.moveTo(tx, ty); ctx.lineTo(tx - 4.6 * s, baseY);
    ctx.moveTo(tx, ty); ctx.lineTo(tx + 0.4 * s, baseY);
    ctx.moveTo(tx, ty); ctx.lineTo(tx + 5.0 * s, baseY);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, 2.1 * s);
    ctx.beginPath();
    ctx.moveTo(tx + 3.4 * s, ty + 1.6 * s); ctx.lineTo(tx - 7.2 * s, ty - 4.4 * s);
    ctx.stroke();
    // observer one
    const ax = x, ab = baseY;
    ctx.beginPath(); ctx.arc(ax, ab - 24 * s, 3.1 * s, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ax - 4.1 * s, ab - 20.5 * s);
    ctx.quadraticCurveTo(ax, ab - 22 * s, ax + 4.1 * s, ab - 20.5 * s);
    ctx.lineTo(ax + 3.2 * s, ab - 9 * s);
    ctx.lineTo(ax + 2.6 * s, ab);
    ctx.lineTo(ax + 0.5 * s, ab);
    ctx.lineTo(ax, ab - 8 * s);
    ctx.lineTo(ax - 0.6 * s, ab);
    ctx.lineTo(ax - 2.7 * s, ab);
    ctx.lineTo(ax - 3.2 * s, ab - 9 * s);
    ctx.closePath(); ctx.fill();
    // observer two (slightly shorter, arm raised)
    const bx = x - 10.5 * s, bb = baseY + 1 * s;
    ctx.beginPath(); ctx.arc(bx, bb - 19.5 * s, 2.7 * s, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx - 3.4 * s, bb - 16.5 * s);
    ctx.quadraticCurveTo(bx, bb - 18 * s, bx + 3.4 * s, bb - 16.5 * s);
    ctx.lineTo(bx + 2.6 * s, bb - 7.4 * s);
    ctx.lineTo(bx + 2.2 * s, bb);
    ctx.lineTo(bx + 0.3 * s, bb);
    ctx.lineTo(bx, bb - 6.6 * s);
    ctx.lineTo(bx - 0.5 * s, bb);
    ctx.lineTo(bx - 2.4 * s, bb);
    ctx.lineTo(bx - 2.8 * s, bb - 7.4 * s);
    ctx.closePath(); ctx.fill();
    // raised arm with eclipse glasses
    ctx.lineWidth = Math.max(1.2, 1.7 * s);
    ctx.beginPath();
    ctx.moveTo(bx + 2.6 * s, bb - 15 * s);
    ctx.lineTo(bx + 5.6 * s, bb - 19.6 * s);
    ctx.lineTo(bx + 3.2 * s, bb - 21.4 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawBoat(ctx, x, y, s, phase, now, env) {
    const u = env.u * s;
    const bob = Math.sin(now * 1.25 + phase) * 1.6 * u;
    const yy = y + bob;
    const ink = rgba(env.ink, 1);
    ctx.save();
    // hull
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(x - 26 * u, yy - 4 * u);
    ctx.quadraticCurveTo(x, yy + 10 * u, x + 26 * u, yy - 4 * u);
    ctx.lineTo(x + 20 * u, yy - 8 * u);
    ctx.quadraticCurveTo(x, yy + 1 * u, x - 20 * u, yy - 8 * u);
    ctx.closePath(); ctx.fill();
    // mast + flag
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.beginPath(); ctx.moveTo(x + 2 * u, yy - 7 * u); ctx.lineTo(x + 2 * u, yy - 31 * u); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 2 * u, yy - 31 * u);
    ctx.quadraticCurveTo(x + 10 * u + Math.sin(now * 3 + phase) * 2 * u, yy - 29 * u, x + 13 * u, yy - 25.5 * u);
    ctx.quadraticCurveTo(x + 8 * u, yy - 25 * u, x + 2 * u, yy - 23 * u);
    ctx.closePath(); ctx.fill();
    // tiny outrigger and fisherman
    ctx.lineWidth = Math.max(0.9, 1.1 * u);
    ctx.beginPath(); ctx.moveTo(x - 6 * u, yy - 6 * u); ctx.lineTo(x - 6 * u, yy - 13 * u); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x - 21 * u, yy - 5.5 * u, 2.2 * u, 2.2 * u, 0, 0, TAU); ctx.fill();
    // lamp
    const lit = clamp(0.25 + env.windowLit * 0.8, 0, 1);
    const lx = x + 22 * u, ly = yy - 11 * u;
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 11 * u);
    lg.addColorStop(0, rgba([255, 210, 138], 0.7 * lit));
    lg.addColorStop(0.4, rgba([255, 154, 82], 0.25 * lit));
    lg.addColorStop(1, rgba([255, 140, 70], 0));
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, 11 * u, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba([255, 236, 190], 0.9 * lit);
    ctx.beginPath(); ctx.arc(lx, ly, 1.6 * u, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawMidground(ctx, env, frame, now) {
    const W = env.W, hz = env.hz, u = env.u;
    // boats in the open water gap
    drawBoat(ctx, W * 0.548, hz + 68 * u, 0.94, 0.4, now, env);
    drawBoat(ctx, W * 0.597, hz + 45 * u, 0.66, 2.1, now, env);
    drawBoat(ctx, W * 0.648, hz + 96 * u, 1.1, 4.0, now, env);

    drawShore(ctx, env);
    drawNearBuildings(ctx, env);

    // Black Star Gate — symbol of the walk to independence
    drawGate(ctx, W * 0.405, hz + 15 * u, u, env);
    // Jamestown lighthouse
    drawLighthouse(ctx, W * 0.708, hz + 14 * u, u, env);

    // palms along the shore
    const palms = [
      [0.343, 18, 108, 0.10, 0.4], [0.476, 19, 72, -0.08, 1.9], [0.518, 20, 58, 0.14, 3.2],
      [0.742, 17, 82, 0.09, 0.9], [0.792, 18, 104, -0.06, 2.6], [0.862, 19, 78, 0.12, 4.4],
      [0.958, 18, 92, -0.09, 5.1]
    ];
    for (const p of palms) {
      drawPalm(ctx, W * p[0], hz + p[1] * u, p[2] * u, p[3], p[4], now, env);
    }

    // two sky-watchers and a telescope beside the bay
    drawWatchers(ctx, W * 0.684, hz + 19 * u, u, env);
  }

  /* ---------- filtered scope inset ---------- */
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y); ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr); ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h); ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr); ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  function drawScope(ctx, env, frame, now) {
    const W = env.W, H = env.H;
    if (W < 1000 || H < 580 || (global.innerWidth || W) <= 1180) return;
    const cx = W * 0.497, cy = H * 0.255;
    const Ri = clamp(Math.min(W, H) * 0.08, 56, 78);
    const sun = frame.sun, ecl = frame.ecl;
    const sunAbove = sun.altApp > -1.2;

    // connector line to the real sun
    if (sunAbove) {
      const dx = env.sunX - cx, dy = env.sunY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const x1 = cx + ux * (Ri + 10), y1 = cy + uy * (Ri + 10);
      const x2 = env.sunX - ux * (env.sunR + 17), y2 = env.sunY - uy * (env.sunR + 17);
      if (dist > Ri + env.sunR + 36) {
        ctx.save();
        ctx.setLineDash([2.5, 6]);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(248,238,221,0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.restore();
        // tiny target brackets around the real sun
        ctx.save();
        ctx.strokeStyle = 'rgba(248,238,221,0.4)';
        ctx.lineWidth = 1;
        const rr = env.sunR + 12;
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + Math.PI / 4;
          const bx = env.sunX + Math.cos(a) * rr, by = env.sunY + Math.sin(a) * rr;
          ctx.beginPath();
          ctx.moveTo(bx - 4, by); ctx.lineTo(bx, by); ctx.lineTo(bx, by - 4);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // halo behind the scope
    const halo = ctx.createRadialGradient(cx, cy, Ri * 0.82, cx, cy, Ri * 1.55);
    halo.addColorStop(0, 'rgba(6,12,18,0.32)');
    halo.addColorStop(0.55, 'rgba(6,12,18,0.22)');
    halo.addColorStop(1, 'rgba(6,12,18,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, Ri * 1.55, 0, TAU); ctx.fill();

    // clipped lens
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, Ri, 0, TAU); ctx.clip();
    const bg = ctx.createRadialGradient(cx - Ri * 0.2, cy - Ri * 0.25, Ri * 0.1, cx, cy, Ri);
    bg.addColorStop(0, '#122434');
    bg.addColorStop(0.6, '#08131f');
    bg.addColorStop(1, '#040a12');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - Ri, cy - Ri, Ri * 2, Ri * 2);
    // faint reticle
    ctx.strokeStyle = 'rgba(248,238,221,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - Ri, cy); ctx.lineTo(cx + Ri, cy);
    ctx.moveTo(cx, cy - Ri); ctx.lineTo(cx, cy + Ri);
    ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      const r1 = Ri * 0.84, r2 = Ri * (k % 3 === 0 ? 0.95 : 0.9);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    if (sunAbove) {
      drawDisc(ctx, cx, cy - Ri * 0.03, Ri * 0.54, frame, env, true);
    } else {
      // below horizon
      ctx.fillStyle = 'rgba(248,238,221,0.18)';
      ctx.fillRect(cx - Ri, cy + Ri * 0.22, Ri * 2, 1);
      ctx.fillStyle = 'rgba(248,238,221,0.5)';
      ctx.font = '500 10px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SUN BELOW HORIZON', cx, cy + 4);
    }
    ctx.restore();

    // lens rings
    ctx.strokeStyle = 'rgba(248,238,221,0.62)';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(cx, cy, Ri, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(248,238,221,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, Ri + 7, 0, TAU); ctx.stroke();
    // outer ticks
    ctx.strokeStyle = 'rgba(248,238,221,0.55)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 24; k++) {
      const a = k * Math.PI / 12;
      const len = k % 6 === 0 ? 7 : 3.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (Ri + 9), cy + Math.sin(a) * (Ri + 9));
      ctx.lineTo(cx + Math.cos(a) * (Ri + 9 + len), cy + Math.sin(a) * (Ri + 9 + len));
      ctx.stroke();
    }

    // label pill
    ctx.save();
    ctx.font = '500 10px "DM Mono", monospace';
    ctx.textBaseline = 'middle';
    const label = 'SCOPE VIEW  ×8';
    const lw = ctx.measureText(label).width + 26;
    const lx = cx - Ri + 2, ly = cy - Ri - 18;
    ctx.fillStyle = 'rgba(6,12,18,0.62)';
    roundRect(ctx, lx, ly - 11, lw, 22, 11); ctx.fill();
    ctx.fillStyle = '#ff9d55';
    ctx.beginPath(); ctx.arc(lx + 11, ly, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(248,238,221,0.9)';
    ctx.textAlign = 'left';
    ctx.fillText(label, lx + 18, ly + 0.5);

    // caption pill
    let caption;
    if (!sunAbove) caption = 'FILTERED VIEW · BELOW HORIZON';
    else if (ecl.annular) caption = 'ANNULAR · ' + (ecl.obscuration * 100).toFixed(1) + '% OBSCURED';
    else if (ecl.active) caption = 'PARTIAL · ' + (ecl.obscuration * 100).toFixed(0) + '% OBSCURED';
    else caption = 'FULL SOLAR DISC · USE A FILTER';
    const cw = ctx.measureText(caption).width + 24;
    const cxp = cx, cyp = cy + Ri + 22;
    ctx.fillStyle = 'rgba(6,12,18,0.62)';
    roundRect(ctx, cxp - cw / 2, cyp - 11, cw, 22, 11); ctx.fill();
    ctx.fillStyle = 'rgba(248,238,221,0.84)';
    ctx.textAlign = 'center';
    ctx.fillText(caption, cxp, cyp + 0.5);
    ctx.restore();
  }

  /* ---------- main draw ---------- */
  function render(ctx, frame, now, W, H) {
    if (W < 2 || H < 2) return;
    const env = buildEnv(frame, W, H);

    drawSky(ctx, env);
    drawStars(ctx, env, now);

    // sun + moon
    const sunAbove = frame.sun.altApp > -1.6;
    if (sunAbove) drawDisc(ctx, env.sunX, env.sunY, env.sunR, frame, env, false);

    // everything that lives in the atmosphere gets clipped at the horizon
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, env.hz + 1); ctx.clip();

    // overcast veil
    const veil = smoothstep(52, 100, env.cloud);
    if (veil > 0.01) {
      const vc = mixRgb(env.cloudMid, env.sky[2], 0.3);
      const vg = ctx.createLinearGradient(0, 0, 0, env.hz);
      vg.addColorStop(0, rgba(vc, veil * 0.22));
      vg.addColorStop(1, rgba(vc, veil * 0.44));
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, env.hz + 1);
    }
    drawCirrus(ctx, env, now);
    drawClouds(ctx, env, frame, now);
    drawHaze(ctx, env, frame, now);
    drawBirds(ctx, env, now);
    ctx.restore();

    drawFarSkyline(ctx, env, now);
    drawOcean(ctx, env, frame, now);
    drawMidground(ctx, env, frame, now);
    drawScope(ctx, env, frame, now);

    // soft vignette at the very bottom so overlaid UI always reads
    const vg = ctx.createLinearGradient(0, H * 0.78, 0, H);
    vg.addColorStop(0, 'rgba(4,10,12,0)');
    vg.addColorStop(1, 'rgba(4,10,12,0.5)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, H * 0.78, W, H * 0.22);
  }

  function createScene(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const nw = Math.max(1, Math.round(rect.width));
      const nh = Math.max(1, Math.round(rect.height));
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      if (nw === W && nh === H && canvas.width === Math.round(nw * dpr)) return;
      W = nw; H = nh;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    return {
      resize,
      draw(frame, nowSec) {
        resize();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        render(ctx, frame, nowSec, W, H);
      },
      get size() { return { W, H }; }
    };
  }

  global.Ring27 = Object.assign(global.Ring27 || {}, { createScene });
})(window);
