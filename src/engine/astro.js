// RING/27 scientific engine — pure calculations, NO rendering code here.
// All values come from Astronomy Engine (VSOP87 / NOVAS-grade accuracy).
import * as A from 'astronomy-engine';

// Physical constants: NASA Planetary Fact Sheet (mean values). Distances/phases are computed live.
export const PLANETS = [
  { id: 'Mercury', body: A.Body.Mercury, diameterKm: 4879,   periodDays: 87.97,    rotationH: 1407.6, color: '#b5b1aa', blurb: 'Smallest planet; extreme temperature swings.' },
  { id: 'Venus',   body: A.Body.Venus,   diameterKm: 12104,  periodDays: 224.7,    rotationH: -5832.5, color: '#e8c98b', blurb: 'Rotates retrograde; hottest planet surface.' },
  { id: 'Earth',   body: A.Body.Earth,   diameterKm: 12742,  periodDays: 365.25,   rotationH: 23.93,  color: '#4a8fe7', blurb: 'Our home and the only known world with life.' },
  { id: 'Mars',    body: A.Body.Mars,    diameterKm: 6779,   periodDays: 686.98,   rotationH: 24.62,  color: '#d1623b', blurb: 'The Red Planet, with the tallest volcano known.' },
  { id: 'Jupiter', body: A.Body.Jupiter, diameterKm: 139820, periodDays: 4332.59,  rotationH: 9.93,   color: '#d9a877', blurb: 'Gas giant with the fastest rotation of any planet.' },
  { id: 'Saturn',  body: A.Body.Saturn,  diameterKm: 116460, periodDays: 10759.22, rotationH: 10.66,  color: '#e6d3a0', blurb: 'Famed for its extensive ring system.' },
  { id: 'Uranus',  body: A.Body.Uranus,  diameterKm: 50724,  periodDays: 30688.5,  rotationH: -17.24, color: '#8fd8e0', blurb: 'Ice giant tilted about 98° on its side.' },
  { id: 'Neptune', body: A.Body.Neptune, diameterKm: 49244,  periodDays: 60182,    rotationH: 16.11,  color: '#4a6df0', blurb: 'Windiest planet; farthest from the Sun.' },
];

export const KM_PER_AU = 149597870.7;

/** Live heliocentric distance (AU) and ecliptic longitude (deg). */
export function planetState(p, date) {
  const dist = p.body === A.Body.Earth ? A.HelioDistance(A.Body.Earth, date) : A.HelioDistance(p.body, date);
  const lon = A.EclipticLongitude(p.body, date);
  return { distAU: dist, distKm: dist * KM_PER_AU, lonDeg: lon };
}

/** Earth–planet distance (AU) — geocentric. */
export function earthDistance(body, date) {
  return A.GeoVector(body, date, true).Length();
}

/** Geocentric equatorial coordinates (RA hours, Dec deg) of date, J2000-of-date frame via GeoVector. */
export function equatorial(body, date) {
  const eq = A.EquatorFromVector(A.GeoVector(body, date, true));
  return { ra: eq.ra, dec: eq.dec, distAU: eq.dist };
}

/** Format RA hours as h m s. */
export function raToHMS(ra) {
  const h = Math.floor(ra), m = Math.floor((ra - h) * 60), s = Math.round(((ra - h) * 60 - m) * 60);
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

/** Topocentric altitude/azimuth (deg) of a body for a {latitude,longitude,height} observer. */
export function horizon(body, date, observer) {
  const obs = new A.Observer(observer.latitude, observer.longitude, observer.height || 0);
  const eq = A.Equator(body, A.MakeTime(date), obs, true, true);
  const h = A.Horizon(date, obs, eq.ra, eq.dec, 'normal');
  return { altitude: h.altitude, azimuth: h.azimuth };
}

/** Next rise/set (Date or null) of a body for an observer. direction: +1 rise, -1 set. */
export function riseSet(body, observer, date, direction) {
  const obs = new A.Observer(observer.latitude, observer.longitude, observer.height || 0);
  const r = A.SearchRiseSet(body, obs, direction, date, 2);
  return r ? r.date : null;
}

/** Next moon quarter details: {quarter: 0..3, time: Date, angle}. */
export function nextQuarter(date) {
  const q = A.SearchMoonQuarter(date);
  const names = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];
  return { quarter: q.quarter, kind: names[q.quarter], time: q.time.date, angle: A.MoonPhase(q.time.date) };
}

/** Summary of a planet at `date`: state, elongation, RA/Dec, next conj/opp. */
export function planetSummary(p, date, n = 1) {
  const st = planetState(p, date);
  const eq = equatorial(p.body, date);
  const el = A.Elongation(p.body, date);
  const ev = planetEventsSafe(p.body, date, n);
  return { ...st, ra: eq.ra, dec: eq.dec, elongation: el.elongation, visibility: el.visibility, events: ev };
}

function planetEventsSafe(body, date, n) {
  try {
    const conj = [], opp = [];
    let c = A.SearchRelativeLongitude(body, 0, date);
    let o = A.SearchRelativeLongitude(body, 180, date);
    for (let i = 0; i < n; i++) {
      conj.push(c.date); opp.push(o.date);
      c = A.SearchRelativeLongitude(body, 0, c.date);
      o = A.SearchRelativeLongitude(body, 180, o.date);
    }
    return { conjunctions: conj, oppositions: opp };
  } catch { return { conjunctions: [], oppositions: [] }; }
}

const PHASE_NAMES = [
  [22.5, 'New Moon'], [67.5, 'Waxing Crescent'], [112.5, 'First Quarter'], [157.5, 'Waxing Gibbous'],
  [202.5, 'Full Moon'], [247.5, 'Waning Gibbous'], [292.5, 'Last Quarter'], [337.5, 'Waning Crescent'],
];
export function moonInfo(date) {
  const angle = A.MoonPhase(date); // 0=new, 180=full
  const illum = A.Illumination(A.Body.Moon, date);
  const name = (PHASE_NAMES.find(([lim]) => angle < lim) || [0, 'New Moon'])[1];
  return { angle, name, illuminated: illum.phase_fraction, distKm: A.GeoVector(A.Body.Moon, date, true).Length() * KM_PER_AU };
}

export function nextSolarEclipse(date) {
  const e = A.SearchGlobalSolarEclipse(date);
  return { type: 'solar', kind: e.kind, peak: e.peak.date, lat: e.latitude, lon: e.longitude, obscuration: e.obscuration };
}
export function nextLunarEclipse(date) {
  const e = A.SearchLunarEclipse(date);
  return { type: 'lunar', kind: e.kind, peak: e.peak.date, obscuration: e.obscuration };
}

/** Next `n` solar + `n` lunar eclipses after `date`, sorted. */
export function upcomingEclipses(date, n = 3) {
  const out = [];
  let s = A.SearchGlobalSolarEclipse(date);
  let l = A.SearchLunarEclipse(date);
  for (let i = 0; i < n; i++) {
    out.push({ type: 'solar', kind: s.kind, peak: s.peak.date });
    out.push({ type: 'lunar', kind: l.kind, peak: l.peak.date });
    s = A.NextGlobalSolarEclipse(s.peak);
    l = A.NextLunarEclipse(l.peak);
  }
  return out.sort((a, b) => a.peak - b.peak);
}

/** Other calendar events: next moon quarter and next equinox/solstice. */
export function otherEvents(date) {
  const q = A.SearchMoonQuarter(date);
  const names = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];
  const ev = [{ type: 'moon', kind: names[q.quarter], peak: q.time.date }];
  const yr = date.getUTCFullYear();
  for (const y of [yr, yr + 1]) {
    const s = A.Seasons(y);
    [['March Equinox', s.mar_equinox], ['June Solstice', s.jun_solstice], ['September Equinox', s.sep_equinox], ['December Solstice', s.dec_solstice]]
      .forEach(([kind, t]) => { if (t.date > date) ev.push({ type: 'season', kind, peak: t.date }); });
  }
  return ev.sort((a, b) => a.peak - b.peak).slice(0, 3);
}

export function countdown(target, now) {
  let ms = Math.max(0, target - now);
  const d = Math.floor(ms / 864e5); ms -= d * 864e5;
  const h = Math.floor(ms / 36e5); ms -= h * 36e5;
  const m = Math.floor(ms / 6e4); ms -= m * 6e4;
  return { d, h, m, s: Math.floor(ms / 1000) };
}
