// Solar Eclipse simulator — geocentric contact times, shadow cone geometry,
// local sky simulation for Ghana towns, and town-by-town visibility ranking.
// All times/positions from Astronomy Engine; cone diagram distances are compressed.
import { useEffect, useMemo, useRef, useState } from 'react';
import { upcomingSolarEclipses, solarContacts, solarShadowGeometry, solarSkyState, townSolarVisibility, eclipseKindLabel, eclipseSelection, sunMoonSep } from '../engine/eclipses';
import { TOWNS } from '../data/towns';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmtT = (d) => (d ? d.toISOString().slice(11, 16) + ' UTC' : '—');
const fmtD = (d) => (d ? d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '—');

const STAGES = [
  ['c1', 'C1 · Partial begins'], ['c2', 'C2 · Totality begins'], ['c3', 'C3 · Totality ends'], ['c4', 'C4 · Partial ends'],
];

export default function SolarEclipse() {
  const now = useMemo(() => new Date(), []);
  const eclipses = useMemo(() => upcomingSolarEclipses(now, 8), [now]);
  const [peakMs, setPeakMs] = useState(() => {
    const want = eclipseSelection.solarPeak;
    const hit = eclipses.find((e) => Math.abs(e.peak.date - want) < 864e5);
    return (hit || eclipses[0]).peak.date.getTime();
  });
  const eclipse = eclipses.find((e) => e.peak.date.getTime() === peakMs) || eclipses[0];
  const [tab, setTab] = useState('geometry'); // 'geometry' | 'sky'
  const [townName, setTownName] = useState('Accra');
  const town = TOWNS.find((t) => t.name === townName) || TOWNS[0];

  const contacts = useMemo(() => solarContacts(eclipse.peak.date), [eclipse]);
  const geo = useMemo(() => ({ t0: contacts.c1 || new Date(eclipse.peak.date - 4 * 3600e3), t1: contacts.c4 || new Date(eclipse.peak.date + 4 * 3600e3) }), [contacts, eclipse]);
  const towns = useMemo(() => townSolarVisibility(eclipse.peak.date), [eclipse]);

  // playback state
  const [tMs, setTMs] = useState(() => eclipse.peak.date.getTime());
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(120); // simulated seconds per real second
  const tRef = useRef(tMs); tRef.current = tMs;
  const playingRef = useRef(playing); playingRef.current = playing;
  const speedRef = useRef(speed); speedRef.current = speed;
  const span = geo.t1 - geo.t0;
  const pct = clamp((tMs - geo.t0) / span, 0, 1);

  useEffect(() => {
    let raf, last = performance.now();
    const loop = (nowMs) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (nowMs - last) / 1000); last = nowMs;
      if (playingRef.current) {
        let nt = tRef.current + speedRef.current * dt * 1000;
        if (nt > geo.t1) { nt = geo.t0; } // loop
        tRef.current = nt; setTMs(nt);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [geo.t0, geo.t1]);

  const t = new Date(tMs);
  const stage = contacts.c4 && t > contacts.c4 ? 'After last contact'
    : contacts.c1 && t < contacts.c1 ? 'Before first contact'
    : contacts.c2 && contacts.c3 && t >= contacts.c2 && t <= contacts.c3 ? 'Totality / annularity'
    : contacts.c2 && t < contacts.c2 ? 'Partial (approach)'
    : contacts.c3 && t > contacts.c3 ? 'Partial (receding)'
    : 'Partial eclipse';

  // ---- geometry view data (Moon's shadow cones toward Earth) ----
  const geoView = useMemo(() => {
    const g = solarShadowGeometry(t);
    const sep = sunMoonSep(t);
    // Moon center offset from the Sun–Earth shadow axis ≈ dEM·sin(sep)
    const bKm = g.dEM * Math.sin((sep * Math.PI) / 180);
    const ER = 6371, pxPerER = 34;
    const yPx = clamp((bKm / ER) * pxPerER, -40, 40);
    // Moon→Earth gap drawn as 340px representing dEM; umbra apex position along it
    const gapPx = 340, moonX = 380, earthX = 720;
    const fApex = clamp(g.umbraLen / g.dEM, 0, 1.6);
    const apexX = moonX + fApex * gapPx;
    const uPx = Math.max((g.umbraKm / ER) * pxPerER, 1.4);       // umbra radius at Earth (exaggerated floor)
    const aPx = Math.max((g.antumbraKm / ER) * pxPerER, 1.4);    // antumbra radius at Earth
    const pPx = Math.max((g.penumbraKm / ER) * pxPerER, 3);      // penumbra radius at Earth
    const moonR = 10;
    // does the shadow spot fall on Earth's disk?
    const spotOnEarth = Math.abs(yPx) < 34 + Math.max(uPx, aPx, pPx);
    return { g, yPx, apexX, uPx, aPx, pPx, moonR, moonX, earthX, spotOnEarth, sep };
  }, [t]);

  // ---- sky view data ----
  const sky = useMemo(() => {
    try { return solarSkyState(t, town); } catch { return null; }
  }, [t, town]);

  const visibleTowns = towns.filter((x) => x.visible);

  return (
    <main id="main" className="ecl">
      <header className="hero"><h1>Solar Eclipse Simulator</h1>
        <p>Select an eclipse, then scrub time or press play. Geometry is computed live; the cone diagram compresses distances (labelled).</p></header>
      <div className="ecl-layout">
        <section className="card span2">
          <h3>Eclipse</h3>
          <div className="ecl-picker">
            {eclipses.map((e) => (
              <button key={e.peak.date.toISOString()} className={e.peak.date.getTime() === peakMs ? 'on' : ''} onClick={() => { setPeakMs(e.peak.date.getTime()); eclipseSelection.solarPeak = e.peak.date.getTime(); setTMs(e.peak.date.getTime()); setPlaying(false); }}>
                <b>{eclipseKindLabel(e.kind)}</b>
                <span>{e.peak.date.toISOString().slice(0, 10)}</span>
              </button>
            ))}
          </div>
          <dl className="ecl-facts">
            <div><dt>Type</dt><dd>{eclipseKindLabel(eclipse.kind)}</dd></div>
            <div><dt>Greatest eclipse</dt><dd>{fmtD(eclipse.peak.date)} · {eclipse.latitude.toFixed(1)}°, {eclipse.longitude.toFixed(1)}°</dd></div>
            <div><dt>Obscuration (geocentric)</dt><dd>{(eclipse.obscuration * 100).toFixed(1)}%</dd></div>
          </dl>
          <h3 style={{ marginTop: 14 }}>Geocentric contacts</h3>
          <div className="contacts">
            {STAGES.map(([k, label]) => (
              <div key={k} className={contacts[k] ? 'has' : ''}>
                <b>{label}</b><span>{fmtT(contacts[k])}</span>
              </div>
            ))}
            {contacts.c2 && contacts.c3 && <div className="has"><b>Totality duration (geocenter)</b><span>{((contacts.c3 - contacts.c2) / 60000).toFixed(1)} min</span></div>}
          </div>
          {!contacts.c2 && <p className="muted">Partial eclipse — no inner contacts (C2/C3) exist for this event.</p>}
        </section>

        <section className="card span2">
          <div className="tabs">
            <button className={tab === 'geometry' ? 'on' : ''} onClick={() => setTab('geometry')}>Shadow geometry</button>
            <button className={tab === 'sky' ? 'on' : ''} onClick={() => setTab('sky')}>Sky view · {town.name}</button>
          </div>
          {tab === 'geometry' ? (
            <svg viewBox="0 0 800 400" className="sim" role="img" aria-label="Solar eclipse shadow geometry diagram">
              <defs>
                <radialGradient id="sunGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="60%" stopColor="#ffcf6e" /><stop offset="100%" stopColor="#ff9d2e" />
                </radialGradient>
                <linearGradient id="umbraG" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#000" stopOpacity=".05" /><stop offset="1" stopColor="#000" stopOpacity=".85" />
                </linearGradient>
                <linearGradient id="penG" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".35" />
                </linearGradient>
              </defs>
              {/* penumbra cone: Moon → Earth (outer tangent approximation) */}
              <polygon points={`${geoView.moonX},${200 - geoView.moonR} ${geoView.earthX},${200 - geoView.pPx} ${geoView.earthX},${200 + geoView.pPx} ${geoView.moonX},${200 + geoView.moonR}`} fill="url(#penG)" />
              {/* umbra cone: narrows to apex; antumbra diverges beyond apex when annular */}
              {geoView.g.annularAtEarth ? (
                <>
                  <polygon points={`${geoView.moonX},${196} ${geoView.apexX},200 ${geoView.apexX},200 ${geoView.moonX},204`} fill="#000" opacity=".8" />
                  <polygon points={`${geoView.apexX},200 ${geoView.earthX},${200 - geoView.aPx} ${geoView.earthX},${200 + geoView.aPx}`} fill="#000" opacity=".55" />
                </>
              ) : (
                <polygon points={`${geoView.moonX},${200 - geoView.moonR * 0.8} ${geoView.apexX},200 ${geoView.moonX},${200 + geoView.moonR * 0.8}`} fill="#000" opacity=".85" />
              )}
              <circle cx="80" cy="200" r="70" fill="url(#sunGrad)" />
              <text x="80" y="310" textAnchor="middle" fill="#8d9bc4" fontSize="12">Sun</text>
              <circle cx={geoView.earthX} cy="200" r="34" fill="#1c2c55" stroke="#4a8fe7" strokeWidth="1.5" />
              <text x={geoView.earthX} y="310" textAnchor="middle" fill="#8d9bc4" fontSize="12">Earth</text>
              {/* shadow spot on Earth (exaggerated width; real umbra ~100–300 km across) */}
              {geoView.spotOnEarth && (
                <ellipse cx={geoView.earthX} cy={200 + geoView.yPx} rx={Math.max(geoView.g.annularAtEarth ? geoView.aPx : geoView.uPx, 3)} ry={Math.max(geoView.g.annularAtEarth ? geoView.aPx : geoView.uPx, 3) * 0.6} fill="#000" opacity=".8" />
              )}
              {/* Moon between Sun and Earth, offset from shadow axis by real geometry */}
              <circle cx={geoView.moonX} cy={200 + geoView.yPx} r={geoView.moonR} fill="#dfe6f5" />
              <circle cx={geoView.moonX} cy={200 + geoView.yPx} r={geoView.moonR} fill="none" stroke="#8d9bc4" strokeWidth="0.6" />
              <text x={geoView.moonX} y={182 + geoView.yPx} textAnchor="middle" fill="#8d9bc4" fontSize="11">Moon</text>
              {/* labels */}
              <text x="560" y="120" fill="#ffb454" fontSize="12">UMBRA</text>
              <text x="250" y="80" fill="#8d9bc4" fontSize="12">PENUMBRA</text>
              {geoView.g.annularAtEarth && <text x="600" y="255" fill="#8fd8e0" fontSize="12">ANTUMBRA</text>}
              <text x="400" y="385" textAnchor="middle" fill="#8d9bc4" fontSize="11">Moon→Earth distance compressed ×~1100 · cone widths exaggerated · angles &amp; timings real</text>
            </svg>
          ) : (
            <svg viewBox="0 0 800 400" className="sim" role="img" aria-label={`Simulated sky for ${town.name}`}>
              {sky ? (
                <g>
                  <rect x="0" y="0" width="800" height="400" fill="#05070f" />
                  {/* sky gradient by sun altitude */}
                  <rect x="0" y="0" width="800" height={400 * clamp(1 - (sky.altitude + 20) / 60, 0, 1)} fill="#0a1330" opacity="0.7" />
                  {/* Sun + Moon discs */}
                  <g transform={`translate(400,200)`}>
                    <circle r="86" fill="#ffcf6e" opacity={clamp(sky.altitude > -6 ? 1 : 0.15, 0, 1)} />
                    <circle r="86" fill="none" stroke="#ff9d2e" strokeWidth="2" opacity={clamp(sky.altitude > -6 ? 1 : 0.15, 0, 1)} />
                    {/* moon offset along x by topocentric separation (simplified PA) */}
                    <circle cx={clamp(sky.sepDeg * 22, -86, 86)} cy="0" r={86 * (sky.moonAng / sky.sunAng)} fill="#05070f" stroke="#dfe6f5" strokeWidth="1.5" />
                  </g>
                  <text x="30" y="370" fill="#e9eefc" fontSize="16">{(sky.obscuration * 100).toFixed(1)}% obscured</text>
                  <text x="30" y="392" fill="#8d9bc4" fontSize="12">Sun altitude {sky.altitude.toFixed(1)}° · azimuth {sky.azimuth.toFixed(0)}° · stage: {stage}</text>
                </g>
              ) : <text x="400" y="200" textAnchor="middle" fill="#8d9bc4">Eclipse not visible from {town.name} at this time.</text>}
            </svg>
          )}
          <div className="ecl-controls">
            <button className="primary" onClick={() => setPlaying(!playing)}>{playing ? '⏸ Pause' : '▶ Play'}</button>
            <label>Speed
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                {[15, 60, 120, 300, 900, 3600].map((s) => <option key={s} value={s}>{s}×</option>)}
              </select>
            </label>
            <input type="range" min="0" max="1000" value={pct * 1000} onChange={(e) => { const nt = geo.t0 + (Number(e.target.value) / 1000) * span; tRef.current = nt; setTMs(nt); setPlaying(false); }} aria-label="Eclipse timeline" />
            <span className="sys-date">{fmtD(t)} · {stage}</span>
          </div>
          {tab === 'sky' && (
            <label className="townpick">Observer town
              <select value={townName} onChange={(e) => setTownName(e.target.value)}>
                {TOWNS.map((x) => <option key={x.name}>{x.name}</option>)}
              </select>
            </label>
          )}
        </section>

        <section className="card span2">
          <h3>Ghana visibility — {eclipseKindLabel(eclipse.kind)} {eclipse.peak.date.toISOString().slice(0, 10)}</h3>
          <p className="muted">Computed per town with topocentric local-eclipse search. Ranked by obscuration, then peak Sun altitude. Weather: check a forecast closer to the date — long-range cloud data is unreliable.</p>
          <div className="town-table-wrap">
            <table className="town-table">
              <thead><tr><th>#</th><th>Town</th><th>Region</th><th>Kind</th><th>Obscuration</th><th>Peak Sun alt.</th></tr></thead>
              <tbody>
                {towns.map((x, i) => (
                  <tr key={x.town.name} className={x.visible ? '' : 'dim'}>
                    <td>{i + 1}</td><td><b>{x.town.name}</b></td><td>{x.town.region}</td>
                    <td>{x.visible ? eclipseKindLabel(x.kind) : 'Not visible'}</td>
                    <td>{x.visible ? (x.obscuration * 100).toFixed(1) + '%' : '—'}</td>
                    <td>{x.visible ? x.peakAltitude.toFixed(1) + '°' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visibleTowns.length > 0 && <p className="muted">Best viewing: <b>{visibleTowns[0].town.name}</b> ({(visibleTowns[0].obscuration * 100).toFixed(1)}% obscuration).</p>}
        </section>
      </div>
    </main>
  );
}
