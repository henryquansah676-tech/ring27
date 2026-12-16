import { moonInfo } from '../engine/astro';

export default function MoonPhase({ date }) {
  const m = moonInfo(date);
  const r = 40, k = Math.cos((m.angle * Math.PI) / 180); // terminator ellipse x-radius
  const waxing = m.angle < 180;
  // Lit limb path: right half lit when waxing, left when waning; terminator bulges by k.
  const sweepLimb = waxing ? 1 : 0;
  const sweepTerm = (k > 0) === waxing ? 0 : 1;
  const d = `M50 10 A${r} ${r} 0 0 ${sweepLimb} 50 90 A${Math.abs(k) * r} ${r} 0 0 ${sweepTerm} 50 10 Z`;
  return (
    <section className="card" aria-label="Current Moon phase">
      <h3>Moon Phase</h3>
      <svg viewBox="0 0 100 100" width="96" height="96" role="img" aria-label={`${m.name}, ${(m.illuminated * 100).toFixed(0)}% illuminated`}>
        <circle cx="50" cy="50" r={r} fill="#1a2238" /><path d={d} fill="#e9eefc" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="#3b4a75" />
      </svg>
      <p className="kind">{m.name}</p>
      <p className="muted">{(m.illuminated * 100).toFixed(1)}% illuminated · {Math.round(m.distKm).toLocaleString()} km away</p>
    </section>
  );
}
