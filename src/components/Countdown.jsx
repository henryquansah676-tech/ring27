import { useEffect, useState } from 'react';
import { countdown } from '../engine/astro';

const fmt = (d) => d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';

export default function Countdown({ title, event, accent }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const c = countdown(event.peak, now);
  return (
    <section className="card" style={{ '--accent': accent }} aria-label={title}>
      <h3>{title}</h3>
      <p className="kind">{event.kind[0].toUpperCase() + event.kind.slice(1)} {event.type} eclipse</p>
      <div className="clock" role="timer">
        {[['d', c.d], ['h', c.h], ['m', c.m], ['s', c.s]].map(([u, v]) => (
          <div key={u}><b>{String(v).padStart(u === 'd' ? 1 : 2, '0')}</b><span>{u}</span></div>
        ))}
      </div>
      <p className="muted">Greatest eclipse: {fmt(event.peak)}</p>
    </section>
  );
}
