/* RING/27 — eclipse, solar and weather model for Accra, 6 February 2027.
   All times are seconds after local midnight (Ghana = GMT, UTC+0). */
(function (global) {
  'use strict';

  const H = 3600;
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const rgb = (c, a) => a === undefined
    ? `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`
    : `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

  const EVENTS = Object.freeze({
    sunrise: 6 * H + 17 * 60 + 5,
    solarNoon: 12 * H + 14 * 60 + 24,
    firstContact: 16 * H + 41 * 60 + 51,
    annularityStart: 17 * H + 49 * 60 + 41,
    maximum: 17 * H + 52 * 60 + 26,
    annularityEnd: 17 * H + 55 * 60 + 12,
    sunset: 18 * H + 12 * 60 + 9,
    partialEnd: 18 * H + 54 * 60 + 59,
    nightfall: 19 * H + 12 * 60
  });

  const RANGE = Object.freeze({ start: 5 * H, end: 20 * H });
  const PLAY_STOP = 18 * H + 42 * 60;
  const PLAY_START = 16 * H + 39 * 60 + 30;

  const SITE = Object.freeze({
    city: 'Accra',
    country: 'Ghana',
    lat: 5.545,
    lon: -0.205,
    tz: 'GMT',
    dateLabel: 'Saturday 6 February 2027',
    shortDate: 'Sat 6 Feb 2027'
  });

  /* ---------- Solar position (low-precision, calibrated for Accra) ---------- */
  const DECLINATION = -15.5 * DEG;
  const LATITUDE = SITE.lat * DEG;
  const NOON = EVENTS.solarNoon / H;

  function sunPosition(t) {
    const hours = t / H;
    const hourAngle = (hours - NOON) * 15 * DEG;
    const sinAlt = Math.sin(LATITUDE) * Math.sin(DECLINATION) +
      Math.cos(LATITUDE) * Math.cos(DECLINATION) * Math.cos(hourAngle);
    const altGeom = Math.asin(clamp(sinAlt, -1, 1)) / DEG;
    const altApp = altGeom + 0.75; // refraction + solar semi-diameter for scene/display
    const y = Math.sin(hourAngle);
    const x = Math.cos(hourAngle) * Math.sin(LATITUDE) - Math.tan(DECLINATION) * Math.cos(LATITUDE);
    let azimuth = Math.atan2(y, x) / DEG + 180;
    azimuth = ((azimuth % 360) + 360) % 360;
    const dayProgress = clamp((t - EVENTS.sunrise) / (EVENTS.sunset - EVENTS.sunrise), 0, 1);
    return { altGeom, altApp, azimuth, hourAngleDeg: hourAngle / DEG, dayProgress, sinAlt };
  }

  /* ---------- Eclipse geometry ---------- */
  const ECLIPSE = (function () {
    const sunR = 0.270443;
    const moonR = 0.247642;
    const k = moonR / sunR;
    const D = 1 + k;
    const maxMag = 0.945;
    const dm = D - 2 * maxMag; // centre offset at greatest eclipse, in solar radii
    const direction = 24 * DEG;
    const P1 = EVENTS.firstContact;
    const MX = EVENTS.maximum;
    const U1 = EVENTS.annularityStart;
    const U4 = EVENTS.annularityEnd;
    const P4 = EVENTS.partialEnd;
    const ratioFor = (s) => clamp((1 - k - dm) / (D - dm), 1e-6, 1 - 1e-6);
    const sBefore = (MX - U1) / (MX - P1);
    const sAfter = (U4 - MX) / (P4 - MX);
    const pBefore = Math.log(ratioFor(sBefore)) / Math.log(sBefore);
    const pAfter = Math.log(ratioFor(sAfter)) / Math.log(sAfter);
    return { sunR, moonR, k, D, maxMag, dm, direction, P1, MX, U1, U4, P4, pBefore, pAfter };
  })();

  function discOverlapFraction(d, k) {
    if (d >= 1 + k) return 0;
    if (d <= 1 - k) return k * k;
    const a = (d * d + 1 - k * k) / (2 * d);
    const b = d - a;
    const term = Math.max(0, (-d + 1 + k) * (d + 1 - k) * (d - 1 + k) * (d + 1 + k));
    const area = Math.acos(clamp(a, -1, 1)) +
      k * k * Math.acos(clamp(b / k, -1, 1)) -
      0.5 * Math.sqrt(term);
    return clamp(area / Math.PI, 0, 1);
  }

  function getEclipse(t) {
    const E = ECLIPSE;
    const active = t >= E.P1 && t <= E.P4;
    let d = Infinity, mag = 0, obscuration = 0, x = 0, y = 0;
    if (active) {
      const before = t < E.MX;
      const s = before ? (E.MX - t) / (E.MX - E.P1) : (t - E.MX) / (E.P4 - E.MX);
      const p = before ? E.pBefore : E.pAfter;
      d = E.dm + (E.D - E.dm) * Math.pow(clamp(s, 0, 1), p);
      const l = (before ? -1 : 1) * Math.sqrt(Math.max(0, d * d - E.dm * E.dm));
      const cos = Math.cos(E.direction), sin = Math.sin(E.direction);
      x = l * cos - E.dm * sin;
      y = l * sin + E.dm * cos;
      mag = clamp((E.D - d) / 2, 0, 1);
      obscuration = discOverlapFraction(d, E.k);
    }
    const annular = t >= E.U1 && t <= E.U4;
    return {
      active, annular, d, mag, obscuration, x, y,
      gap: active ? d - (1 - E.k) : 99,
      k: E.k
    };
  }

  function getPhase(t, sun, ecl) {
    const E = EVENTS;
    let key, label;
    if (t < E.sunrise - 22 * 60) { key = 'before-dawn'; label = 'Before dawn'; }
    else if (t < E.firstContact) { key = 'daylight'; label = 'Daylight'; }
    else if (t < E.annularityStart - 6 * 60) { key = 'partial'; label = 'Partial eclipse'; }
    else if (t < E.annularityStart) { key = 'crescent'; label = 'Thin crescent'; }
    else if (t <= E.annularityEnd) {
      if (Math.abs(t - E.maximum) <= 24) { key = 'maximum'; label = 'Maximum ring'; }
      else { key = 'annular'; label = 'Ring of fire'; }
    }
    else if (t < E.sunset) { key = 'breaking'; label = 'Ring breaks'; }
    else if (t <= E.partialEnd) { key = 'below'; label = 'Sun has set'; }
    else if (t < E.nightfall) { key = 'dusk'; label = 'Dusk'; }
    else { key = 'night'; label = 'Night'; }
    return { key, label };
  }

  /* ---------- Weather model (illustrative, tuned to typical early-Feb Accra) ---------- */
  const TEMP_KEYS = [
    [0, 25.6], [4.5, 25.2], [6, 25.0], [7, 25.8], [8, 27.2], [9, 28.8],
    [10, 30.3], [11, 31.6], [12, 32.6], [13, 33.3], [14, 33.6], [15, 33.3],
    [16, 32.6], [17, 31.9], [18, 31.0], [19, 29.6], [20, 28.5], [21, 27.7],
    [22, 27.0], [24, 26.2]
  ];
  const HUMIDITY_KEYS = [
    [0, 86], [5, 90], [6, 88], [8, 82], [10, 76], [12, 70], [14, 66],
    [16, 67], [17, 71], [18, 75], [20, 81], [24, 85]
  ];

  const PRESETS = Object.freeze({
    typical: { id: 'typical', label: 'Typical 6 Feb', cloud: 22, haze: 40, breeze: 14 },
    clear: { id: 'clear', label: 'Crystal clear', cloud: 5, haze: 8, breeze: 12 },
    harmattan: { id: 'harmattan', label: 'Harmattan haze', cloud: 14, haze: 86, breeze: 10 },
    cloudy: { id: 'cloudy', label: 'Passing cloud', cloud: 74, haze: 32, breeze: 18 }
  });

  function sampleCurve(keys, x) {
    if (x <= keys[0][0]) return keys[0][1];
    const n = keys.length;
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    for (let i = 0; i < n - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (x >= a[0] && x <= b[0]) {
        const u = (x - a[0]) / (b[0] - a[0]);
        const s = (1 - Math.cos(u * Math.PI)) / 2;
        return lerp(a[1], b[1], s);
      }
    }
    return keys[n - 1][1];
  }

  function cloudLabel(v) {
    if (v <= 8) return 'Clear';
    if (v <= 30) return 'Scattered';
    if (v <= 55) return 'Partly cloudy';
    if (v <= 80) return 'Broken cloud';
    return 'Overcast';
  }
  function hazeLabel(v) {
    if (v <= 18) return 'Crisp';
    if (v <= 45) return 'Light haze';
    if (v <= 70) return 'Harmattan haze';
    return 'Thick dust';
  }

  function viewingScore(cloud, haze) {
    const cloudPenalty = cloud <= 25 ? cloud * 0.5 : 12.5 + (cloud - 25) * 0.95;
    const hazePenalty = haze <= 35 ? haze * 0.12 : 4.2 + (haze - 35) * 0.55;
    const score = Math.round(clamp(100 - cloudPenalty - hazePenalty, 0, 100));
    let label, note;
    if (score >= 85) {
      label = 'Excellent';
      note = 'The ring should cut through cleanly. Find a clear WSW horizon.';
    } else if (score >= 70) {
      label = 'Good';
      note = 'Soft haze or a few clouds may drift near the ring. Watch the western horizon.';
    } else if (score >= 50) {
      label = 'Fair';
      note = 'The ring will have to fight dust or cloud. Bring patience and a clear sightline.';
    } else if (score >= 30) {
      label = 'Poor';
      note = 'Cloud or thick haze is likely to soften the moment. Have a backup view.';
    } else {
      label = 'Very poor';
      note = 'The ring will probably be hidden. Try again another year.';
    }
    return { score, label, note };
  }

  function getWeather(t, settings, sun, ecl) {
    const E = EVENTS;
    const hours = t / H;
    const cloud = clamp(settings.cloud, 0, 100);
    const haze = clamp(settings.haze, 0, 100);
    const breeze = clamp(settings.breeze, 2, 30);
    const cf = cloud / 100, hf = haze / 100;

    const thermal = smoothstep(-4, 18, sun.altGeom);
    const daylight = smoothstep(-5, 3, sun.altApp);
    const sunInSky = sun.altApp > -0.8;
    const eclipseCool = (ecl.active && sunInSky ? ecl.obscuration * smoothstep(-2, 5, sun.altApp) * 0.6 : 0);

    let temp = sampleCurve(TEMP_KEYS, hours);
    temp += -cf * 1.5 * thermal - hf * 0.35 * thermal - (breeze - 8) * 0.04 * thermal;
    temp += cf * 0.3 * (1 - thermal) - eclipseCool;

    let humidity = sampleCurve(HUMIDITY_KEYS, hours);
    humidity += cf * 6 - hf * 2 - (breeze - 8) * 0.03 * thermal;
    humidity = clamp(humidity, 45, 96);

    const breezeCurve = 0.58 + 0.42 * smoothstep(8, 15, hours);
    const wind = Math.max(1, breeze * breezeCurve);

    const vapor = (humidity / 100) * 6.105 * Math.exp((17.27 * temp) / (237.7 + temp));
    const feels = temp + 0.33 * vapor - 0.7 * (wind / 3.6) - 4;

    const rain = Math.round(clamp(3 + Math.pow(Math.max(0, cloud - 45) / 55, 1.35) * 22, 3, 30));
    const visibility = clamp(16 - haze * 0.13 - cloud * 0.018, 2, 16);
    const sinAlt = Math.max(0, Math.sin(sun.altGeom * DEG));
    const uv = 12.5 * Math.pow(sinAlt, 0.85) * (1 - cf * 0.55) *
      (1 - (ecl.active ? ecl.obscuration * 0.8 : 0));

    let high = -Infinity, low = Infinity;
    for (let h = 5; h <= 20.0001; h += 0.25) {
      const th = smoothstep(-4, 18, sunPosition(h * H).altGeom);
      const v = sampleCurve(TEMP_KEYS, h) - cf * 1.5 * th - hf * 0.35 * th - (breeze - 8) * 0.04 * th;
      if (v > high) high = v;
      if (v < low) low = v;
    }

    let condition;
    if (daylight < 0.12) {
      condition = cloud >= 60 ? 'Close, cloudy night' : haze >= 55 ? 'Hazy tropical night' : 'Warm tropical night';
    } else if (cloud >= 80) {
      condition = haze >= 50 ? 'Overcast, dusty air' : 'Overcast sky';
    } else if (cloud >= 50) {
      condition = 'Broken cloud';
    } else if (haze >= 55) {
      condition = cloud >= 15 ? 'Hazy sun, scattered cloud' : 'Harmattan haze';
    } else if (cloud >= 15) {
      condition = haze >= 25 ? 'Hazy sun, scattered cloud' : 'Warm with scattered cloud';
    } else {
      condition = haze >= 25 ? 'Bright harmattan haze' : 'Clear and hot';
    }

    return {
      temp, feels, humidity, wind, rain, visibility, uv, high, low, condition, daylight,
      cloudLabel: cloudLabel(cloud),
      hazeLabel: hazeLabel(haze),
      viewing: viewingScore(cloud, haze)
    };
  }

  /* ---------- Formatting ---------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function formatClock(t) {
    let s = Math.floor(((t % 86400) + 86400) % 86400);
    const hh = Math.floor(s / 3600); s -= hh * 3600;
    const mm = Math.floor(s / 60); const ss = s - mm * 60;
    return pad(hh) + ':' + pad(mm) + ':' + pad(ss);
  }
  function formatHM(t) {
    let s = Math.floor(((t % 86400) + 86400) % 86400);
    const hh = Math.floor(s / 3600); const mm = Math.floor((s - hh * 3600) / 60);
    return pad(hh) + ':' + pad(mm);
  }
  function compass16(az) {
    const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return names[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
  }
  function matchPreset(cloud, haze, breeze) {
    for (const k in PRESETS) {
      const p = PRESETS[k];
      if (p.cloud === cloud && p.haze === haze && p.breeze === breeze) return p;
    }
    return null;
  }

  global.Ring27 = Object.assign(global.Ring27 || {}, {
    H, TAU, DEG, clamp, lerp, smoothstep, mixRgb, rgb,
    EVENTS, RANGE, PLAY_STOP, PLAY_START, SITE, ECLIPSE, PRESETS,
    sunPosition, getEclipse, getPhase, getWeather, viewingScore, discOverlapFraction,
    sampleCurve, TEMP_KEYS, HUMIDITY_KEYS, cloudLabel, hazeLabel,
    formatClock, formatHM, compass16, matchPreset
  });
})(window);
