// Ghana Eclipse Intelligence — Leaflet map of all 16 regions with per-town
// eclipse visibility computed by the engine, plus best-viewing ranking and a
// best-effort Open-Meteo cloud-cover lookup for the eclipse date.
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import geojsonRaw from '../data/ghana-regions.geojson?raw';
const geojson = JSON.parse(geojsonRaw);
import { TOWNS } from '../data/towns';
import { upcomingSolarEclipses, upcomingLunarEclipses, townSolarVisibility, townLunarVisibility, lunarContacts, eclipseKindLabel } from '../engine/eclipses';

const normRegion = (s) => (s || '').replace(/\s*Region$/i, '').trim().toLowerCase();
const regionOf = {};
geojson.features.forEach((f) => { regionOf[normRegion(f.properties.shapeName)] = f.properties.shapeName.replace(/\s*Region$/i, ''); });

// colour ramp: none → gold → red by visibility fraction
function visColor(frac) {
  if (frac <= 0) return '#26315c';
  const h = 45 - frac * 45; // gold(45) → red(0)
  return `hsl(${h} 90% ${30 + frac * 15}%)`;
}

export default function GhanaMap() {
  const now = useMemo(() => new Date(), []);
  const [kind, setKind] = useState('solar'); // 'solar' | 'lunar'
  const solar = useMemo(() => upcomingSolarEclipses(now, 1)[0], [now]);
  const lunar = useMemo(() => upcomingLunarEclipses(now, 1)[0], [now]);
  const lc = useMemo(() => (kind === 'lunar' ? lunarContacts(lunar.peak.date) : null), [kind, lunar]);
  const eclipseDate = kind === 'solar' ? solar.peak.date : lunar.peak.date;

  const towns = useMemo(() => {
    if (kind === 'solar') return townSolarVisibility(solar.peak.date).map((x) => ({ ...x, value: x.visible ? x.obscuration : 0, label: x.visible ? `${(x.obscuration * 100).toFixed(0)}% obscured` : 'not visible' }));
    return townLunarVisibility(lc).map((x) => ({ ...x, value: x.visible ? clamp01(x.altitude / 70) : 0, label: x.visible ? `Moon ${x.altitude.toFixed(0)}° up` : 'below horizon' }));
  }, [kind, solar, lc]); // eslint-disable-line react-hooks/exhaustive-deps

  // per-region aggregate: best town value + name
  const regions = useMemo(() => {
    const out = {};
    towns.forEach((x) => {
      const key = normRegion(x.town.region);
      if (!out[key] || x.value > out[key].value) out[key] = { value: x.value, town: x.town.name, label: x.label };
    });
    return out;
  }, [towns]);

  const mapRef = useRef(null);
  const [weather, setWeather] = useState({}); // townName -> cloud % or null
  const [weatherNote, setWeatherNote] = useState('');

  // Open-Meteo cloud cover for eclipse date — only within ~16-day forecast range
  useEffect(() => {
    setWeather({});
    const dayMs = 864e5;
    if (eclipseDate.getTime() - now.getTime() > 16 * dayMs || eclipseDate < now) { setWeatherNote('Forecast unavailable — eclipse is outside the ~16-day cloud forecast window.'); return; }
    setWeatherNote('Loading cloud-cover forecast…');
    const ctrl = new AbortController();
    const dateStr = eclipseDate.toISOString().slice(0, 10);
    const jobs = towns.filter((x) => x.value > 0).slice(0, 10).map(async (x) => {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${x.town.lat}&longitude=${x.town.lon}&hourly=cloud_cover&start_date=${dateStr}&end_date=${dateStr}&timezone=UTC`;
      try {
        const r = await fetch(url, { signal: ctrl.signal });
        const j = await r.json();
        const vals = (j.hourly?.cloud_cover || []).filter((v) => v != null);
        return [x.town.name, vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null];
      } catch { return [x.town.name, null]; }
    });
    Promise.all(jobs).then((pairs) => {
      const o = {}; pairs.forEach(([k, v]) => { o[k] = v; });
      setWeather(o); setWeatherNote('Cloud cover = mean % for eclipse date (Open-Meteo forecast).');
    });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eclipseDate.getTime(), kind]);

  // Leaflet map lifecycle
  useEffect(() => {
    if (!mapRef.current) return;
    const map = L.map(mapRef.current, { scrollWheelZoom: false }).setView([7.9, -1.0], 7);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO', maxZoom: 12,
    }).addTo(map);
    const geoLayer = L.geoJSON(geojson, {
      style: (f) => {
        const reg = regions[normRegion(f.properties.shapeName)];
        return { color: '#3b4a75', weight: 1.2, fillColor: reg ? visColor(reg.value) : '#26315c', fillOpacity: reg ? 0.45 + reg.value * 0.35 : 0.25 };
      },
      onEachFeature: (f, layer) => {
        const reg = regions[normRegion(f.properties.shapeName)];
        layer.bindTooltip(`<b>${f.properties.shapeName.replace(/\s*Region$/i, '')}</b><br/>${reg ? `${reg.label} — best: ${reg.town}` : 'no data'}`);
      },
    }).addTo(map);
    const markers = L.layerGroup().addTo(map);
    const api = { markers, geoLayer };
    mapRef.current._api = api;
    return () => { map.remove(); mapRef.current._api = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // update layers when data changes
  useEffect(() => {
    const api = mapRef.current?._api;
    if (!api) return;
    api.geoLayer.setStyle((f) => {
      const reg = regions[normRegion(f.properties.shapeName)];
      return { color: '#3b4a75', weight: 1.2, fillColor: reg ? visColor(reg.value) : '#26315c', fillOpacity: reg ? 0.45 + reg.value * 0.35 : 0.25 };
    });
    api.markers.clearLayers();
    towns.forEach((x) => {
      const col = kind === 'solar' ? visColor(x.value) : (x.value > 0 ? '#ffb454' : '#26315c');
      L.circleMarker([x.town.lat, x.town.lon], { radius: 6, color: '#0a1330', weight: 1.5, fillColor: col, fillOpacity: 0.95 })
        .bindTooltip(`<b>${x.town.name}</b><br/>${x.town.region}<br/>${x.label}${weather[x.town.name] != null ? `<br/>cloud ~${weather[x.town.name]}%` : ''}`)
        .addTo(api.markers);
    });
  }, [towns, regions, weather, kind]);

  const ranking = towns.filter((x) => x.value > 0).slice(0, 8);
  const eclipseLabel = `${eclipseKindLabel(kind === 'solar' ? solar.kind : lunar ? lunar.kind : 'partial')} ${eclipseDate.toISOString().slice(0, 10)}`;

  return (
    <main id="main" className="mapview">
      <header className="hero"><h1>Ghana Eclipse Intelligence</h1>
        <p>All 16 regions, computed town-by-town visibility for the next {kind} eclipse. Colours show relative visibility — brighter = better.</p></header>
      <div className="map-grid">
        <div className="map-card">
          <div className="tabs">
            <button className={kind === 'solar' ? 'on' : ''} onClick={() => setKind('solar')}>Solar eclipse</button>
            <button className={kind === 'lunar' ? 'on' : ''} onClick={() => setKind('lunar')}>Lunar eclipse</button>
          </div>
          <div ref={mapRef} className="leaflet-map" />
          <div className="legend">
            <span><i style={{ background: visColor(0.9) }} />High visibility</span>
            <span><i style={{ background: visColor(0.4) }} />Partial</span>
            <span><i style={{ background: '#26315c' }} />None / below horizon</span>
          </div>
        </div>
        <aside className="map-side">
          <section className="card">
            <h3>{eclipseLabel}</h3>
            <p className="muted">Greatest eclipse: {eclipseDate.toISOString().slice(0, 16).replace('T', ' ')} UTC{kind === 'solar' ? ` · ${solar.latitude.toFixed(1)}°, ${solar.longitude.toFixed(1)}°` : ''}</p>
            <h3 style={{ marginTop: 12 }}>Best viewing locations</h3>
            <ol className="rank">
              {ranking.map((x, i) => (
                <li key={x.town.name}>
                  <b>{i + 1}. {x.town.name}</b>
                  <span>{x.town.region} · {x.label}{weather[x.town.name] != null ? ` · cloud ~${weather[x.town.name]}%` : ''}</span>
                </li>
              ))}
              {ranking.length === 0 && <li className="muted">No towns have favourable visibility for this eclipse.</li>}
            </ol>
            <p className="muted" style={{ marginTop: 8 }}>{weatherNote}</p>
          </section>
          <section className="card">
            <h3>All regions</h3>
            <div className="region-grid">
              {Object.entries(regions).sort().map(([key, r]) => (
                <div key={key} className="region-chip" style={{ borderColor: visColor(r.value) }}>
                  <b>{r.town}</b><span>{key} · {r.label}</span>
                </div>
              ))}
              {Object.keys(regions).length < 16 && <p className="muted">Some regions have no town data yet — boundaries still shown on the map.</p>}
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}

function clamp01(v) { return Math.min(1, Math.max(0, v)); }
