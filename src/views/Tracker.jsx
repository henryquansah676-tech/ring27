// Astronomical Event Tracker — upcoming solar/lunar eclipses, meteor showers,
// moon quarters, seasons, and planetary conjunctions/oppositions.
import { useMemo } from 'react';
import { upcomingSolarEclipses, upcomingLunarEclipses, lunarContacts, upcomingQuarters, meteorShowerEvents, eclipseKindLabel, eclipseSelection, planetEvents } from '../engine/eclipses';
import { PLANETS } from '../engine/astro';
import * as A from 'astronomy-engine';

const fmt = (d) => d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const fmtD = (d) => d.toISOString().slice(0, 10);

export default function Tracker({ go }) {
  const now = useMemo(() => new Date(), []);
  const solar = useMemo(() => upcomingSolarEclipses(now, 10), [now]);
  const lunar = useMemo(() => upcomingLunarEclipses(now, 10), [now]);
  const quarters = useMemo(() => upcomingQuarters(now, 4), [now]);
  const meteors = useMemo(() => meteorShowerEvents(now, 2), [now]);
  const seasons = useMemo(() => {
    const yr = now.getUTCFullYear();
    const out = [];
    for (const y of [yr, yr + 1]) {
      const s = A.Seasons(y);
      [['March Equinox', s.mar_equinox], ['June Solstice', s.jun_solstice], ['September Equinox', s.sep_equinox], ['December Solstice', s.dec_solstice]]
        .forEach(([kind, t]) => { if (t.date > now) out.push({ kind, peak: t.date }); });
    }
    return out.sort((a, b) => a.peak - b.peak).slice(0, 4);
  }, [now]);
  const planetEv = useMemo(() => PLANETS.map((p) => ({ p, ev: planetEvents(p.body, now, 2) })), [now]);
  const lunarInfo = useMemo(() => lunar.map((e) => ({ e, lc: lunarContacts(e.peak.date) })), [lunar]);

  const openSolar = (e) => { eclipseSelection.solarPeak = e.peak.date.getTime(); go('solar-eclipse'); };
  const openLunar = (e) => { eclipseSelection.lunarPeak = e.peak.date.getTime(); go('lunar-eclipse'); };

  return (
    <main id="main" className="tracker">
      <header className="hero"><h1>Astronomical Event Tracker</h1>
        <p>Every entry is computed with Astronomy Engine — eclipses, lunar phases, seasons, meteor showers and planetary events.</p></header>
      <div className="grid">
        <section className="card span2">
          <h3>Upcoming solar eclipses</h3>
          <table className="town-table">
            <thead><tr><th>Date (UTC)</th><th>Type</th><th>Greatest eclipse</th><th>Obscuration</th><th></th></tr></thead>
            <tbody>
              {solar.map((e) => (
                <tr key={e.peak.date.toISOString()}>
                  <td>{fmtD(e.peak.date)}</td><td>{eclipseKindLabel(e.kind)}</td>
                  <td>{e.latitude.toFixed(1)}°, {e.longitude.toFixed(1)}°</td>
                  <td>{(e.obscuration * 100).toFixed(0)}%</td>
                  <td><button className="linkbtn" onClick={() => openSolar(e)}>Simulate →</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card span2">
          <h3>Upcoming lunar eclipses</h3>
          <table className="town-table">
            <thead><tr><th>Date (UTC)</th><th>Type</th><th>Penumbral mag.</th><th></th></tr></thead>
            <tbody>
              {lunarInfo.map(({ e, lc }) => (
                <tr key={e.peak.date.toISOString()}>
                  <td>{fmtD(e.peak.date)}</td><td>{eclipseKindLabel(e.kind)}</td>
                  <td>{lc.sdPenum?.toFixed(2) ?? '—'}</td>
                  <td><button className="linkbtn" onClick={() => openLunar(e)}>Simulate →</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h3>Meteor showers</h3>
          <ul className="events">
            {meteors.map((m) => (
              <li key={m.name}><time>{fmtD(m.peaks[0])}</time>
                <span><b>{m.name}</b> — ZHR {m.zhr} · next peak {fmt(m.peaks[0]).slice(5)}</span></li>
            ))}
          </ul>
          <p className="muted">ZHR = zenithal hourly rate under ideal conditions. Parent body shown on the Home dashboard's event list context.</p>
        </section>

        <section className="card">
          <h3>Moon quarters</h3>
          <ul className="events">
            {quarters.map((q) => (
              <li key={q.time.toISOString()}><time>{fmtD(q.time)}</time><span>{q.kind}</span></li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h3>Seasons &amp; equinoxes</h3>
          <ul className="events">
            {seasons.map((s) => (
              <li key={s.kind + s.peak.toISOString()}><time>{fmt(s.peak)}</time><span>{s.kind}</span></li>
            ))}
          </ul>
        </section>

        <section className="card span2">
          <h3>Planetary conjunctions &amp; oppositions</h3>
          <table className="town-table">
            <thead><tr><th>Planet</th><th>Next conjunction</th><th>Next opposition</th></tr></thead>
            <tbody>
              {planetEv.map(({ p, ev }) => (
                <tr key={p.id}>
                  <td><b style={{ color: p.color }}>{p.id}</b></td>
                  <td>{ev.conjunctions[0] ? fmt(ev.conjunctions[0]) : '—'}</td>
                  <td>{ev.oppositions[0] ? fmt(ev.oppositions[0]) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted">Heliocentric conjunction/opposition times (UTC). Use the Solar System view to watch geometry evolve.</p>
        </section>
      </div>
    </main>
  );
}
