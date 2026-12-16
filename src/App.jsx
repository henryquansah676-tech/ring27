import { lazy, Suspense, useEffect, useState } from 'react';
import Logo from './components/Logo';
import Home from './views/Home';
import About from './views/About';

const SolarSystem = lazy(() => import('./views/SolarSystem'));
const SolarEclipse = lazy(() => import('./views/SolarEclipse'));
const LunarEclipse = lazy(() => import('./views/LunarEclipse'));
const GhanaMap = lazy(() => import('./views/GhanaMap'));
const Tracker = lazy(() => import('./views/Tracker'));

const NAV = [
  ['home', 'Home'], ['solar-system', 'Solar System'], ['solar-eclipse', 'Solar Eclipse'],
  ['lunar-eclipse', 'Lunar Eclipse'], ['ghana-map', 'Ghana Visibility Map'], ['tracker', 'Eclipse Tracker'], ['about', 'About RING/27'],
];
const VIEWS = { 'solar-system': SolarSystem, 'solar-eclipse': SolarEclipse, 'lunar-eclipse': LunarEclipse, 'ghana-map': GhanaMap, tracker: Tracker };
const fromHash = () => (NAV.find(([id]) => id === location.hash.slice(1)) ? location.hash.slice(1) : 'home');

export default function App() {
  const [view, setView] = useState(fromHash);
  const [open, setOpen] = useState(false);
  const [calm, setCalm] = useState(false);
  useEffect(() => { const h = () => setView(fromHash()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  const go = (id) => { location.hash = id; setView(id); setOpen(false); window.scrollTo(0, 0); };
  const View = VIEWS[view];

  return (
    <div className={calm ? 'app calm' : 'app'}>
      <a className="skip" href="#main">Skip to content</a>
      <div className="nebula" aria-hidden="true" />
      <nav className="top">
        <button className="brand" onClick={() => go('home')} aria-label="RING/27 home">
          <Logo /><span><b>RING/27</b><small>THE ASTRONOMICAL OBSERVATORY</small></span>
        </button>
        <button className="burger" aria-expanded={open} aria-label="Toggle menu" onClick={() => setOpen(!open)}>☰</button>
        <ul className={open ? 'open' : ''}>
          {NAV.map(([id, label]) => (
            <li key={id}><button className={view === id ? 'on' : ''} aria-current={view === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button></li>
          ))}
          <li><button title="Reduce motion and glow" aria-pressed={calm} onClick={() => setCalm(!calm)}>◐ Calm</button></li>
        </ul>
      </nav>
      {view === 'home' && <Home go={go} />}
      {view === 'about' && <About />}
      {View && <Suspense fallback={<main id="main" className="soon"><p className="muted">Loading module…</p></main>}><View go={go} /></Suspense>}
    </div>
  );
}
