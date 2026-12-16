import { upcomingEclipses, otherEvents } from '../engine/astro';

export default function EventsList({ date }) {
  const events = [...upcomingEclipses(date, 2), ...otherEvents(date)].sort((a, b) => a.peak - b.peak);
  return (
    <section className="card" aria-label="Upcoming astronomical events">
      <h3>Upcoming Events</h3>
      <ul className="events">
        {events.map((e, i) => (
          <li key={i}>
            <time>{e.peak.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</time>
            <span>{e.type === 'solar' || e.type === 'lunar' ? `${e.kind[0].toUpperCase()}${e.kind.slice(1)} ${e.type} eclipse` : e.kind}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
