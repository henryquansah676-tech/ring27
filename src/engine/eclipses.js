// Eclipse calculations — built on Astronomy Engine only.
// Provides global eclipse info, geocentric contact times, local circumstances
// for arbitrary observers, and shadow geometry helpers for the 3D simulators.
import * as A from 'astronomy-engine';
import { TOWNS } from '../data/towns';

export const KM_PER_AU = 149597870.7;
export const SUN_RADIUS_KM = 696000;
export const MOON_RADIUS_KM = 1737.4;
export const EARTH_RADIUS_KM = 6371.0;

const kindLabel = (k) => (k === 'total' ? 'Total' : k === 'annular' ? 'Annular' : k === 'hybrid' ? 'Hybrid' : k === 'partial' ? 'Partial' : k === 'penumbral' ? 'Penumbral' : k[0].toUpperCase() + k.slice(1));
export const eclipseKindLabel = kindLabel;

/** Next `n` global solar eclipses after `date` (oldest→newest). */
export function upcomingSolarEclipses(date, n = 8) {
  const out = [];
  let e = A.SearchGlobalSolarEclipse(date);
  for (let i = 0; i < n; i++) {
    out.push(e);
    e = A.NextGlobalSolarEclipse(e.peak);
  }
  return out;
}

export function upcomingLunarEclipses(date, n = 8) {
  const out = [];
  let e = A.SearchLunarEclipse(date);
  for (let i = 0; i < n; i++) {
    out.push(e);
    e = A.NextLunarEclipse(e.peak);
  }
  return out;
}

/** Geocentric apparent angular radius (degrees) of a body as seen from Earth center. */
export function geocentricAngularRadius(body, date, radiusKm) {
  const d = A.GeoVector(body, date, true).Length() * KM_PER_AU;
  return (Math.asin(radiusKm / d) * 180) / Math.PI;
}

function sepDeg(ra1, dec1, ra2, dec2) {
  const r1 = (ra1 * Math.PI) / 180, r2 = (ra2 * Math.PI) / 180;
  const d1 = (dec1 * Math.PI) / 180, d2 = (dec2 * Math.PI) / 180;
  const c = Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(r1 - r2);
  return (Math.acos(Math.min(1, Math.max(-1, c))) * 180) / Math.PI;
}

/**
 * Geocentric contact times for a solar eclipse found at/after `searchFrom`.
 * Returns {c1,c2,c3,c4,peak,kind,isTotal} or null. Times are Date objects.
 * Contacts computed by sampling apparent Sun–Moon separation against
 * sum/difference of angular radii (C1/C4 outer, C2/C3 inner contacts).
 */
export function solarContacts(searchFrom) {
  const e = A.SearchGlobalSolarEclipse(searchFrom);
  const t0 = e.peak.date.getTime();
  const windowMs = 6 * 3600e3; // generous window around peak
  const state = (ms) => {
    const t = new Date(ms);
    const sun = A.Ecliptic(A.Body.Sun, A.MakeTime(t));
    const moon = A.Ecliptic(A.Body.Moon, A.MakeTime(t));
    const sep = sepDeg(sun.lon, sun.lat, moon.lon, moon.lat);
    const sr = geocentricAngularRadius(A.Body.Sun, t, SUN_RADIUS_KM);
    const mr = geocentricAngularRadius(A.Body.Moon, t, MOON_RADIUS_KM);
    return { sep, sr, mr, annular: mr < sr };
  };
  const fOuter = (ms) => { const s = state(ms); return s.sep - (s.sr + s.mr); };
  const fInner = (ms) => { const s = state(ms); return s.sep - Math.abs(s.sr - s.mr); };
  const bisect = (fn, lo, hi) => { for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fn(lo) * fn(mid) <= 0) hi = mid; else lo = mid; } return new Date((lo + hi) / 2); };
  const findCrossing = (fn, fromMs, dir) => {
    // scan outward from peak for sign change of fn
    let prevMs = fromMs, prevV = fn(fromMs);
    for (let step = 60e3; step <= windowMs; step += 60e3) {
      const ms = fromMs + dir * step;
      const v = fn(ms);
      if (prevV === 0 || v === 0 || prevV * v < 0) return bisect(fn, Math.min(prevMs, ms), Math.max(prevMs, ms));
      prevMs = ms; prevV = v;
    }
    return null;
  };
  const atPeak = state(t0);
  // Outer contacts always exist for any solar eclipse (partial at minimum).
  const c1 = findCrossing(fOuter, t0 - 3600e3, -1) || findCrossing(fOuter, t0, -1);
  const c4 = findCrossing(fOuter, t0 + 3600e3, 1) || findCrossing(fOuter, t0, 1);
  // Inner contacts exist only if eclipse reaches totality/annularity somewhere.
  // Determine by minimum separation near peak vs |sr-mr|.
  let minSep = Infinity;
  for (let ms = t0 - 3600e3; ms <= t0 + 3600e3; ms += 120e3) minSep = Math.min(minSep, state(ms).sep);
  const pk = state(t0);
  const hasInner = minSep < Math.abs(pk.sr - pk.mr) - 1e-4;
  let c2 = null, c3 = null;
  if (hasInner) {
    c2 = findCrossing(fInner, t0 - 3600e3, -1);
    c3 = findCrossing(fInner, t0 + 3600e3, 1);
  }
  return { kind: e.kind, peak: e.peak.date, c1, c2, c3, c4, obscuration: e.obscuration, info: e, annularAtPeak: pk.mr < pk.sr, hasInner };
}

/**
 * Local circumstances of the solar eclipse nearest `approxDate` for an observer.
 * Returns null if no eclipse is visible (Sun not above horizon / no contact).
 * {kind, obscuration, contacts:{c1,c2,c3,c4} each {date,altitude} or null, peak:{date,altitude}}
 */
export function localSolarEclipse(observer, approxDate) {
  const anchor = new Date(approxDate.getTime() - 400 * 864e5); // ~13 months back
  const e = A.SearchLocalSolarEclipse(anchor, observer);
  // Accept only if this eclipse's peak is within a reasonable window of approxDate
  const dtDays = Math.abs(e.peak.time.date - approxDate) / 864e5;
  if (dtDays > 200) return null;
  const c = (ev) => (ev ? { date: ev.time.date, altitude: ev.altitude } : null);
  return {
    kind: e.kind,
    obscuration: e.obscuration,
    peak: { date: e.peak.time.date, altitude: e.peak.altitude },
    contacts: { c1: c(e.partial_begin), c2: c(e.total_begin), c3: c(e.total_end), c4: c(e.partial_end) },
    eclipseDate: e.peak.time.date,
  };
}

/** Find the solar eclipse nearest a target peak date that is actually visible at observer. */
export function solarEclipseForObserver(observer, targetPeakDate) {
  const le = localSolarEclipse(observer, targetPeakDate);
  if (!le) return null;
  const dt = Math.abs(le.eclipseDate - targetPeakDate) / 864e5;
  return dt <= 2 ? le : null;
}

/**
 * Lunar eclipse contact times (geocentric) by sampling the Moon's angular
 * distance from the antisolar point against shadow radii.
 * Returns {kind, peak, contacts:{p1,p2,u1,u2,u3,u4,p4}} — penumbral p*,
 * partial u1/u4, total u2/u3 — each a Date or null.
 */
/**
 * Lunar eclipse shadow state at time t: Moon's angular distance `beta` from the
 * shadow axis, its angular radius `mr`, and the penumbra/umbra angular radii —
 * all rigorous cone geometry at the Moon's distance.
 */
export function lunarShadowState(date) {
  const t = new Date(date);
  const moon = A.Ecliptic(A.Body.Moon, t);
  const sun = A.Ecliptic(A.Body.Sun, t);
  let lonAnti = sun.lon + 180; if (lonAnti >= 360) lonAnti -= 360;
  const beta = sepDeg(moon.lon, moon.lat, lonAnti, -sun.lat);
  const mr = geocentricAngularRadius(A.Body.Moon, t, MOON_RADIUS_KM);
  const dEM = A.GeoVector(A.Body.Moon, t, true).Length() * KM_PER_AU;
  const dSE = A.GeoVector(A.Body.Sun, t, true).Length() * KM_PER_AU;
  const umbraKm = Math.max(0, EARTH_RADIUS_KM - dEM * ((SUN_RADIUS_KM - EARTH_RADIUS_KM) / dSE));
  const penumbraKm = EARTH_RADIUS_KM + dEM * ((SUN_RADIUS_KM + EARTH_RADIUS_KM) / dSE);
  const toAng = (km) => (Math.asin(Math.min(1, km / dEM)) * 180) / Math.PI;
  return { beta, mr, umbraAng: toAng(umbraKm), penAng: toAng(penumbraKm), umbraKm, penumbraKm };
}

export function lunarContacts(searchFrom) {
  const e = A.SearchLunarEclipse(searchFrom);
  const peak = e.peak.date;
  const t0 = peak.getTime();
  const moonState = (ms) => lunarShadowState(new Date(ms));
  const g = (ms) => { const s = moonState(ms); return s.beta - s.mr - s.umbraAng; }; // <0 inside umbra (partial+)
  const p = (ms) => { const s = moonState(ms); return s.beta - s.mr - s.penAng; };   // <0 inside penumbra
  const total = (ms) => { const s = moonState(ms); return s.beta + s.mr - s.umbraAng; }; // <0 fully inside umbra
  const bisect = (fn, lo, hi) => { for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fn(lo) * fn(mid) <= 0) hi = mid; else lo = mid; } return new Date((lo + hi) / 2); };
  const find = (fn, dir) => {
    let prevMs = t0 + dir * 60e3, prevV = fn(prevMs);
    for (let step = 120e3; step <= 8 * 3600e3; step += 120e3) {
      const ms = t0 + dir * step;
      const v = fn(ms);
      if (prevV * v < 0) return bisect(fn, Math.min(prevMs, ms), Math.max(prevMs, ms));
      prevMs = ms; prevV = v;
    }
    return null;
  };
  const contacts = {
    p1: find(p, -1), p4: find(p, 1),
    u1: find(g, -1), u4: find(g, 1),
    u2: find(total, -1), u3: find(total, 1),
  };
  const isTotal = !!(contacts.u2 && contacts.u3);
  const isPartial = !!(contacts.u1 && contacts.u4) && !isTotal;
  return { kind: e.kind, peak, obscuration: e.obscuration, contacts, isTotal, isPartial, sdPenum: e.sd_penum, sdPartial: e.sd_partial, sdTotal: e.sd_total, info: e };
}

/** Phase of lunar eclipse at time t: 'none'|'penumbral'|'partial'|'total'. */
export function lunarEclipsePhase(t, lc) {
  const c = lc.contacts;
  const inWin = (a, b) => a && b && t >= a && t <= b;
  if (inWin(c.u2, c.u3)) return 'total';
  if (inWin(c.u1, c.u4)) return 'partial';
  if (inWin(c.p1, c.p4)) return 'penumbral';
  return 'none';
}

/** Depth of Moon inside Earth's umbra at time t (0 = outside umbra edge, 1 = fully inside). */
export function lunarUmbraDepth(t, lc) {
  const tt = new Date(t.getTime());
  const moon = A.Ecliptic(A.Body.Moon, A.MakeTime(tt));
  const sun = A.Ecliptic(A.Body.Sun, A.MakeTime(tt));
  let lonAnti = sun.lon + 180; if (lonAnti >= 360) lonAnti -= 360;
  const beta = sepDeg(moon.lon, moon.lat, lonAnti, -sun.lat);
  const mr = geocentricAngularRadius(A.Body.Moon, tt, MOON_RADIUS_KM);
  const dEM = A.GeoVector(A.Body.Moon, tt, true).Length() * KM_PER_AU;
  const dSE = A.GeoVector(A.Body.Sun, tt, true).Length() * KM_PER_AU;
  const dSM = dSE + dEM;
  const umbraKm = EARTH_RADIUS_KM - dEM * ((SUN_RADIUS_KM - EARTH_RADIUS_KM) / dSE);
  const umbraAng = (Math.asin(Math.min(1, Math.max(0, umbraKm) / dEM)) * 180) / Math.PI;
  // depth: 0 when moon limb just touches umbra edge (beta+mr = umbraAng), 1 when fully inside (beta+mr <= umbraAng - 2mr)
  const edge = beta + mr - umbraAng; // >0 outside
  const full = beta + mr - (umbraAng - 2 * mr);
  if (edge <= 0) return Math.min(1, 1 - full / (2 * mr));
  return 0;
}

/** Shared selection state so Tracker can deep-link into eclipse views. */
export const eclipseSelection = { solarPeak: null, lunarPeak: null };

/**
 * Solar eclipse shadow geometry at time t — the MOON's umbra/penumbra/antumbra
 * cones cast toward Earth (all km). Distances: dSE Sun–Earth, dEM Earth–Moon,
 * dSM Sun–Moon. `umbraKm` is the umbra radius at Earth's distance (0 when the
 * Moon is beyond its umbra apex → antumbra, i.e. annular geometry).
 */
export function solarShadowGeometry(date) {
  const t = new Date(date);
  const sunV = A.GeoVector(A.Body.Sun, t, true);          // Earth → Sun
  const moonV = A.GeoVector(A.Body.Moon, t, true);        // Earth → Moon
  const dSE = sunV.Length() * KM_PER_AU;
  const dEM = moonV.Length() * KM_PER_AU;
  // Sun → Moon = (Sun → Earth) + (Earth → Moon) = -sunV + moonV
  const dSM = Math.sqrt(
    (moonV.x - sunV.x) ** 2 + (moonV.y - sunV.y) ** 2 + (moonV.z - sunV.z) ** 2
  ) * KM_PER_AU;
  const sunR = SUN_RADIUS_KM, moonR = MOON_RADIUS_KM;
  // Moon's umbral cone length measured from the Moon's center
  const umbraLen = moonR * dSM / (sunR - moonR);
  // Radii of the shadow cross-sections at Earth's distance from the Moon
  const umbraRaw = moonR - dEM * ((sunR - moonR) / dSM);
  const umbraKm = Math.max(0, umbraRaw);
  const antumbraKm = umbraRaw < 0 ? -umbraRaw : 0;
  const penumbraKm = moonR + dEM * ((sunR + moonR) / dSM);
  const toAng = (km) => (Math.asin(Math.min(1, km / dEM)) * 180) / Math.PI;
  return {
    dSE, dEM, dSM, umbraLen, umbraKm, antumbraKm, penumbraKm,
    umbraAng: toAng(umbraKm), penumbraAng: toAng(penumbraKm), antumbraAng: toAng(antumbraKm),
    sunAng: geocentricAngularRadius(A.Body.Sun, t, sunR),
    moonAng: geocentricAngularRadius(A.Body.Moon, t, moonR),
    annularAtEarth: umbraRaw <= 0, // Moon beyond umbra apex → antumbra reaches Earth
  };
}

/** Geocentric angular separation (deg) between Sun and Moon centers. */
export function sunMoonSep(date) {
  const t = new Date(date);
  const sun = A.Ecliptic(A.Body.Sun, t);
  const moon = A.Ecliptic(A.Body.Moon, t);
  return sepDeg(sun.lon, sun.lat, moon.lon, moon.lat);
}

function circOverlap(r1, r2, d) {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const a1 = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const a2 = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const a3 = 0.5 * Math.sqrt(Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2)));
  return a1 + a2 - a3;
}

/**
 * Topocentric solar-eclipse sky state for an observer at time t.
 * Returns {obscuration (0..1 of solar disc area), magnitude, altitude, azimuth,
 * sepDeg, sunAng, moonAng} — all from real topocentric positions.
 */
export function solarSkyState(date, observer) {
  const t = new Date(date);
  const obs = new A.Observer(observer.latitude, observer.longitude, observer.height || 0);
  const tm = A.MakeTime(t);
  const sunEq = A.Equator(A.Body.Sun, tm, obs, true, true);
  const moonEq = A.Equator(A.Body.Moon, tm, obs, true, true);
  const sep = sepDeg(sunEq.ra * 15, sunEq.dec, moonEq.ra * 15, moonEq.dec);
  const sunR = (Math.asin(SUN_RADIUS_KM / (sunEq.dist * KM_PER_AU)) * 180) / Math.PI;
  const moonR = (Math.asin(MOON_RADIUS_KM / (moonEq.dist * KM_PER_AU)) * 180) / Math.PI;
  const hor = A.Horizon(t, obs, sunEq.ra, sunEq.dec, 'normal');
  const obscuration = circOverlap(sunR, moonR, sep) / (Math.PI * sunR * sunR);
  return {
    obscuration: Math.min(1, obscuration),
    magnitude: Math.min(1, (sunR + moonR - sep) / (2 * sunR)),
    altitude: hor.altitude, azimuth: hor.azimuth,
    sepDeg: sep, sunAng: sunR, moonAng: moonR,
  };
}

/**
 * Solar-eclipse visibility table for all Ghana towns for the eclipse whose
 * global peak is nearest `peakDate` (within ~200 days).
 * Returns [{town, kind, obscuration, peakAltitude, peakDate, contacts}] sorted
 * by obscuration desc; entries with no visibility have visible:false.
 */
export function townSolarVisibility(peakDate) {
  return TOWNS.map((town) => {
    const obs = { latitude: town.lat, longitude: town.lon, height: 0 };
    const le = localSolarEclipse(obs, new Date(peakDate));
    const dt = le ? Math.abs(le.eclipseDate - peakDate) / 864e5 : Infinity;
    const ok = le && dt <= 2 && le.peak.altitude > -6; // require Sun near/above horizon at peak
    return {
      town, visible: !!ok,
      kind: le ? le.kind : null,
      obscuration: ok ? le.obscuration : 0,
      peakAltitude: le ? le.peak.altitude : null,
      eclipseDate: le ? le.eclipseDate : null,
      contacts: le ? le.contacts : null,
    };
  }).sort((a, b) => b.obscuration - a.obscuration);
}

/**
 * Lunar-eclipse visibility per town: the eclipse is geocentric, so kind and
 * obscuration are the same everywhere; what differs is whether the Moon is
 * above the horizon. Returns moon altitude/azimuth at peak per town.
 */
export function townLunarVisibility(lc) {
  const peak = lc.peak;
  return TOWNS.map((town) => {
    const obs = { latitude: town.lat, longitude: town.lon, height: 0 };
    const h = horizonSafe(A.Body.Moon, peak, obs);
    return { town, altitude: h.altitude, azimuth: h.azimuth, visible: h.altitude > 0 };
  }).sort((a, b) => b.altitude - a.altitude);
}

function horizonSafe(body, date, observer) {
  const obs = new A.Observer(observer.latitude, observer.longitude, observer.height || 0);
  const eq = A.Equator(body, A.MakeTime(date), obs, true, true);
  const h = A.Horizon(date, obs, eq.ra, eq.dec, 'normal');
  return { altitude: h.altitude, azimuth: h.azimuth };
}

/** Next `n` lunar quarters after date. */
export function upcomingQuarters(date, n = 4) {
  const out = [];
  let q = A.SearchMoonQuarter(date);
  for (let i = 0; i < n; i++) {
    out.push({ quarter: q.quarter, kind: ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'][q.quarter], time: q.time.date });
    q = A.NextMoonQuarter(q);
  }
  return out;
}

/** Next `n` occurrences of each meteor shower peak after date. */
export function meteorShowerEvents(date, n = 2) {
  return METEOR_SHOWERS.map((s) => {
    const peaks = [];
    let d = new Date(date);
    for (let i = 0; i < n; i++) {
      const p = nextMeteorShowerPeak(s, d);
      peaks.push(p);
      d = new Date(p.getTime() + 864e5);
    }
    return { ...s, peaks };
  });
}

/** Conjunctions & oppositions for a planet, next `n` of each after date. */
export function planetEvents(planetBody, date, n = 2) {
  const conj = [], opp = [];
  let c = A.SearchRelativeLongitude(planetBody, 0, date);
  let o = A.SearchRelativeLongitude(planetBody, 180, date);
  for (let i = 0; i < n; i++) {
    conj.push(c.date); opp.push(o.date);
    c = A.SearchRelativeLongitude(planetBody, 0, c.date);
    o = A.SearchRelativeLongitude(planetBody, 180, o.date);
  }
  return { conjunctions: conj, oppositions: opp };
}

/** Next occurrence of an annual meteor shower (fixed peak month/day, e.g. {m:8,d:12}). */
export function nextMeteorShowerPeak({ month, day }, date) {
  let y = date.getUTCFullYear();
  let cand = new Date(Date.UTC(y, month - 1, day, 2, 0));
  if (cand < date) cand = new Date(Date.UTC(y + 1, month - 1, day, 2, 0));
  return cand;
}

// Major annual meteor showers (peak dates are stable, well-documented).
export const METEOR_SHOWERS = [
  { name: 'Quadrantids', month: 1, day: 3, zhr: 110, parent: '2003 EH₁' },
  { name: 'Lyrids', month: 4, day: 22, zhr: 18, parent: 'C/1861 G1 (Thatcher)' },
  { name: 'Eta Aquariids', month: 5, day: 6, zhr: 50, parent: '1P/Halley' },
  { name: 'Southern Delta Aquariids', month: 7, day: 30, zhr: 25, parent: '96P/Machholz' },
  { name: 'Perseids', month: 8, day: 12, zhr: 100, parent: '109P/Swift-Tuttle' },
  { name: 'Orionids', month: 10, day: 21, zhr: 20, parent: '1P/Halley' },
  { name: 'Leonids', month: 11, day: 17, zhr: 15, parent: '55P/Tempel-Tuttle' },
  { name: 'Geminids', month: 12, day: 14, zhr: 150, parent: '3200 Phaethon' },
  { name: 'Ursids', month: 12, day: 22, zhr: 10, parent: '8P/Tuttle' },
];

export { kindLabel };
