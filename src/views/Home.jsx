import { useMemo, useState, useCallback } from 'react';
import SolarSystemPreview from '../components/SolarSystemPreview';
import Countdown from '../components/Countdown';
import MoonPhase from '../components/MoonPhase';
import EventsList from '../components/EventsList';
import PlanetPanel from '../components/PlanetPanel';
import { PLANETS, nextSolarEclipse, nextLunarEclipse } from '../engine/astro';

const MODULES = [
  ['solar-system', 'Solar System', 'Explore the planets in 3D', 2],
  ['solar-eclipse', 'Solar Eclipse', 'Umbra, penumbra & contacts', 3],
  ['lunar-eclipse', 'Lunar Eclipse', "Moon in Earth's shadow", 4],
  ['ghana-map', 'Ghana Visibility Map', 'Region-by-region visibility', 5],
  ['tracker', 'Eclipse Tracker', 'Past & future eclipses', 6],
];

// Well-established, citable milestones (not predictions).
const DISCOVERIES = [
  ['2019', 'First image of a black hole', 'Event Horizon Telescope imaged the shadow of M87*.'],
  ['2022', 'JWST first deep field', 'The James Webb Space Telescope released its first science images.'],
  ['2022', 'Image of Sagittarius A*', 'The Milky Way’s central black hole was imaged by the EHT.'],
];

export default function Home({ go }) {
  const now = useMemo(() => new Date(), []);
  const solar = useMemo(() => nextSolarEclipse(now), [now]);
  const lunar = useMemo(() => nextLunarEclipse(now), [now]);
  const [planet, setPlanet] = useState(PLANETS[2]);
  const select = useCallback((p) => setPlanet(p), []);

  return (
    <main id="main" className="home">
      <header className="hero">
        <h1>Beyond the Shadow. <em>Into the Cosmos.</em></h1>
        <p>Live, calculation-driven astronomy — every date and position below is computed, not scripted.</p>
      </header>
      <div className="grid">
        <div className="span2"><SolarSystemPreview date={now} onSelect={select} /></div>
        <PlanetPanel planet={planet} date={now} />
        <Countdown title="Next Solar Eclipse" event={solar} accent="#ffb454" />
        <Countdown title="Next Lunar Eclipse" event={lunar} accent="#ff6b5e" />
        <MoonPhase date={now} />
        <EventsList date={now} />
        <section className="card span2" aria-label="Simulation modules">
          <h3>Simulation Modules</h3>
          <div className="modules">
            {MODULES.map(([id, t, d]) => (
              <button key={id} onClick={() => go(id)}><b>{t}</b><span>{d}</span></button>
            ))}
          </div>
        </section>
        <section className="card span2" aria-label="Featured discoveries">
          <h3>Featured Discoveries</h3>
          <ul className="events">{DISCOVERIES.map(([y, t, d]) => (<li key={t}><time>{y}</time><span><b>{t}</b> — {d}</span></li>))}</ul>
        </section>
      </div>
    </main>
  );
}
