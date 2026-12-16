// Lunar Eclipse simulator — Earth's umbra/penumbra cones, contact stages P1–P4/U1–U4,
// playback controls, per-town Moon-altitude visibility for Ghana.
import { useEffect, useMemo, useRef, useState } from 'react';
import { upcomingLunarEclipses, lunarContacts, lunarShadowState, lunarEclipsePhase, lunarUmbraDepth, townLunarVisibility, eclipseKindLabel, eclipseSelection } from '../engine/eclipses';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmtT = (d) => (d ? d.toISOString().slice(11, 16) + ' UTC' : '—');
const fmtD = (d) => (d ? d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '—');

const CONTACTS = [
  ['p1', 'P1 · Penumbra begins'], ['u1', 'U1 · Partial begins'], ['u2', 'U2 · Totality begins'],
  ['u3', 'U3 · Totality ends'], ['u4', 'U4 · Partial ends'], ['p4', 'P4 · Penumbra ends'],
];

export default function LunarEclipse() {
  const now = useMemo(() => new Date(), []);
  const eclipses = useMemo(() => upcomingLunarEclipses(now, 8), [now]);
  const [peakMs, setPeakMs] = useState(() => {
    const want = eclipseSelection.lunarPeak;
    const hit = eclipses.find((e) => Math.abs(e.peak.date - want) < 864e5);
    return (hit || eclipses[0]).peak.date.getTime();
  });
  const eclipse = eclipses.find((e) => e.peak.date.getTime() === peakMs) || eclipses[0];
  const lc = useMemo(() => lunarContacts(eclipse.peak.date), [eclipse]);

  const c = lc.contacts;
  const t0 = c.p1 || new Date(lc.peak - 5 * 3600e3);
  const t1 = c.p4 || new Date(lc.peak + 5 * 3600e3);
  const span = t1 - t0;

  const [tMs, setTMs] = useState(() => lc.peak.getTime());
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(300);
  const tRef = useRef(tMs); tRef.current = tMs;
  const playingRef = useRef(playing); playingRef.current = playing;
  const speedRef = useRef(speed); speedRef.current = speed;
  useEffect(() => {
    let raf, last = performance.now();
    const loop = (nowMs) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (nowMs - last) / 1000); last = nowMs;
      if (playingRef.current) {
        let nt = tRef.current + speedRef.current * dt * 1000;
        if (nt > t1) nt = t0;
        tRef.current = nt; setTMs(nt);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [t0, t1]);

  const t = new Date(tMs);
  const phase = lunarEclipsePhase(t, lc);
  const depth = lunarUmbraDepth(t, lc);
  const towns = useMemo(() => townLunarVisibility(lc), [lc]);

  // shadow diagram geometry (angular → px; scale fits penumbra)
  const sh = lunarShadowState(t);
  const pxPerDeg = 120 / Math.max(sh.penAng, 0.8);
  const moonX = 400 + sh.beta * pxPerDeg;
  const moonRpx = Math.max(sh.mr * pxPerDeg, 14);
  const penR = sh.penAng * pxPerDeg;
  const umbR = sh.umbraAng * pxPerDeg;
  const pct = clamp((tMs - t0) / span, 0, 1);
  const moonTint = phase === 'total' ? '#7a1f2b' : phase === 'partial' ? '#a33' : phase === 'penumbral' ? '#5a4a6e' : '#dfe6f5';

  return (
    <main id="main" className="ecl">
      <header className="hero"><h1>Lunar Eclipse Simulator</h1>
        <p>Earth's shadow cones computed from real lunar geometry. The Moon's path across the shadow is shown to angular scale.</p></header>
      <div className="ecl-layout">
        <section className="card span2">
          <h3>Eclipse</h3>
          <div className="ecl-picker">
            {eclipses.map((e) => (
              <button key={e.peak.date.toISOString()} className={e.peak.date.getTime() === peakMs ? 'on' : ''} onClick={() => { setPeakMs(e.peak.date.getTime()); eclipseSelection.lunarPeak = e.peak.date.getTime(); setTMs(e.peak.date.getTime()); setPlaying(false); }}>
                <b>{eclipseKindLabel(e.kind)}</b>
                <span>{e.peak.date.toISOString().slice(0, 10)}</span>
              </button>
            ))}
          </div>
          <dl className="ecl-facts">
            <div><dt>Type</dt><dd>{eclipseKindLabel(eclipse.kind)}</dd></div>
            <div><dt>Greatest eclipse</dt><dd>{fmtD(lc.peak)}</dd></div>
            <div><dt>Penumbral magnitude</dt><dd>{lc.sdPenum?.toFixed(3) ?? '—'}</dd></div>
            <div><dt>Partial magnitude</dt><dd>{lc.sdPartial?.toFixed(3) ?? '—'}</dd></div>
            {lc.sdTotal != null && <div><dt>Total magnitude</dt><dd>{lc.sdTotal.toFixed(3)}</dd></div>}
          </dl>
          <h3 style={{ marginTop: 14 }}>Contacts (UTC)</h3>
          <div className="contacts">
            {CONTACTS.map(([k, label]) => (
              <div key={k} className={c[k] ? 'has' : ''}>
                <b>{label}</b><span>{fmtT(c[k])}</span>
              </div>
            ))}
          </div>
          {!lc.isTotal && <p className="muted">{lc.isPartial ? 'Partial eclipse — the Moon does not enter the umbra fully.' : 'Penumbral eclipse — only the faint outer shadow is crossed.'}</p>}
        </section>

        <section className="card span2">
          <svg viewBox="0 0 800 400" className="sim" role="img" aria-label="Moon crossing Earth's shadow">
            <defs>
              <radialGradient id="penGrad" cx="50%" cy="50%" r="50%">
                <stop offset="70%" stopColor="#6b4a86" stopOpacity=".15" /><stop offset="100%" stopColor="#6b4a86" stopOpacity=".4" />
              </radialGradient>
              <radialGradient id="umbGrad" cx="50%" cy="50%" r="50%">
                <stop offset="60%" stopColor="#5e1622" /><stop offset="100%" stopColor="#2a0810" />
              </radialGradient>
            </defs>
            <rect x="0" y="0" width="800" height="400" fill="#05070f" />
            {/* Earth's shadow, to angular scale */}
            <circle cx="400" cy="200" r={penR} fill="url(#penGrad)" stroke="#6b4a86" strokeWidth="1" strokeDasharray="5 4" />
            <circle cx="400" cy="200" r={umbR} fill="url(#umbGrad)" stroke="#a33" strokeWidth="1.2" />
            <text x="400" y="200 - penR - 10" textAnchor="middle" fill="#8d9bc4" fontSize="11">penumbra</text>
            <text x="400" y="200 + umbR + 16" textAnchor="middle" fill="#e08" fontSize="11">umbra</text>
            {/* Moon path (beta → x offset, angular scale) */}
            <line x1={400 - penR - moonRpx - 20} y1="200" x2={400 + penR + moonRpx + 20} y2="200" stroke="#22305c" strokeDasharray="3 5" />
            <circle cx={clamp(moonX, 60, 740)} cy="200" r={moonRpx} fill={moonTint} stroke="#dfe6f5" strokeWidth="1.2" />
            <text x="30" y="30" fill="#e9eefc" fontSize="15">{phase === 'none' ? 'Outside shadow' : phase[0].toUpperCase() + phase.slice(1) + ' eclipse'}</text>
            <text x="30" y="52" fill="#8d9bc4" fontSize="12">Umbral depth {(depth * 100).toFixed(0)}% · β = {sh.beta.toFixed(3)}°</text>
          </svg>
          <div className="ecl-controls">
            <button className="primary" onClick={() => setPlaying(!playing)}>{playing ? '⏸ Pause' : '▶ Play'}</button>
            <label>Speed
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                {[60, 300, 900, 3600, 10800].map((s) => <option key={s} value={s}>{s}×</option>)}
              </select>
            </label>
            <input type="range" min="0" max="1000" value={pct * 1000} onChange={(e) => { const nt = t0 + (Number(e.target.value) / 1000) * span; tRef.current = nt; setTMs(nt); setPlaying(false); }} aria-label="Eclipse timeline" />
            <span className="sys-date">{fmtD(t)} · {phase}</span>
          </div>
        </section>

        <section className="card span2">
          <h3>Ghana visibility — {eclipseKindLabel(eclipse.kind)} {lc.peak.toISOString().slice(0, 10)}</h3>
          <p className="muted">Lunar eclipses are visible wherever the Moon is above the horizon. This table ranks towns by lunar altitude at greatest eclipse — higher is better (less horizon haze, longer visibility).</p>
          <div className="town-table-wrap">
            <table className="town-table">
              <thead><tr><th>#</th><th>Town</th><th>Region</th><th>Moon alt. at peak</th><th>Azimuth</th><th>Status</th></tr></thead>
              <tbody>
                {towns.map((x, i) => (
                  <tr key={x.town.name} className={x.visible ? '' : 'dim'}>
                    <td>{i + 1}</td><td><b>{x.town.name}</b></td><td>{x.town.region}</td>
                    <td>{x.altitude.toFixed(1)}°</td><td>{x.azimuth.toFixed(0)}°</td>
                    <td>{x.visible ? 'Visible' : 'Below horizon'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
