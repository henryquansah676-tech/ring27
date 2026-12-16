import { planetState } from '../engine/astro';

export default function PlanetPanel({ planet, date }) {
  const s = planetState(planet, date);
  const rot = Math.abs(planet.rotationH);
  const rows = [
    ['Diameter', `${planet.diameterKm.toLocaleString()} km`],
    ['Orbital period', `${planet.periodDays.toLocaleString()} days`],
    ['Distance from Sun (now)', `${s.distAU.toFixed(3)} AU · ${(s.distKm / 1e6).toFixed(1)} M km`],
    ['Rotation period', `${rot.toLocaleString()} h${planet.rotationH < 0 ? ' (retrograde)' : ''}`],
  ];
  return (
    <section className="card" aria-live="polite">
      <h3 style={{ color: planet.color }}>{planet.id}</h3>
      <p className="muted">{planet.blurb}</p>
      <dl>{rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}</dl>
    </section>
  );
}
