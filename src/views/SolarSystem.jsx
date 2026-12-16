// Advanced Solar System — interactive 3D explorer.
// Positions/distances from Astronomy Engine (real for the simulated date);
// sizes & orbit spacing are VISUALLY EXAGGERATED (labelled on canvas).
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { PLANETS, planetState, planetSummary, earthDistance, raToHMS, riseSet } from '../engine/astro';

const BODIES = [...PLANETS, { id: 'Moon', body: null, diameterKm: 3474, periodDays: 27.32, rotationH: 655.7, color: '#cfd6ea', blurb: 'Earth’s natural satellite.', moon: true }];
const ACCRA = { latitude: 5.6037, longitude: -0.1870, height: 0 };
const orbitR = (au) => 6 + Math.sqrt(au) * 9;
const wrap180 = (d) => ((d % 360) + 540) % 360 - 180;

export default function SolarSystem() {
  const mount = useRef(null);
  const [simMs, setSimMs] = useState(() => Date.now());
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1); // simulated days per real second
  const [selId, setSelId] = useState('Earth');
  const [camMode, setCamMode] = useState('free'); // 'free' | 'follow'
  const simRef = useRef(simMs); simRef.current = simMs;
  const speedRef = useRef(speed); speedRef.current = speed;
  const apiRef = useRef(null);
  const playingRef = useRef(playing); playingRef.current = playing;
  const selIdRef = useRef(selId); selIdRef.current = selId;
  const camModeRef = useRef(camMode); camModeRef.current = camMode;

  // Live date string, updated ~4x/sec while playing
  const [dateLabel, setDateLabel] = useState(() => new Date(simMs).toISOString().slice(0, 16).replace('T', ' ') + ' UTC');

  useEffect(() => {
    const el = mount.current;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0x334466, 1.4));
    const sunLight = new THREE.PointLight(0xffe0b0, 2.2, 0);
    scene.add(sunLight);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 32), new THREE.MeshBasicMaterial({ color: 0xffc14d }));
    const glow = new THREE.Mesh(new THREE.SphereGeometry(3.8, 24, 24), new THREE.MeshBasicMaterial({ color: 0xff9d2e, transparent: true, opacity: 0.16 }));
    scene.add(sun, glow);

    const stars = new THREE.BufferGeometry();
    const pts = new Float32Array(1400);
    for (let i = 0; i < pts.length; i++) pts[i] = (Math.random() - 0.5) * 600;
    stars.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xaecbff, size: 0.6, sizeAttenuation: true })));

    // Orbits + planet meshes
    const orbitMeshes = [], planetMeshes = [], worldPos = {};
    for (const p of PLANETS) {
      const st = planetState(p, new Date(simRef.current));
      const R = orbitR(st.distAU);
      const ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.05, R + 0.05, 160),
        new THREE.MeshBasicMaterial({ color: 0x3b4a75, side: THREE.DoubleSide, transparent: true, opacity: 0.45 }));
      ring.rotation.x = Math.PI / 2; scene.add(ring); orbitMeshes.push(ring);
      const size = 0.5 + Math.log10(p.diameterKm / 4000) * 1.15;
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 24), new THREE.MeshBasicMaterial({ color: p.color }));
      m.userData = { planet: p, R, size };
      scene.add(m); planetMeshes.push(m); worldPos[p.id] = new THREE.Vector3();
    }
    // Earth's Moon
    const earthMesh = planetMeshes.find((m) => m.userData.planet.id === 'Earth');
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), new THREE.MeshBasicMaterial({ color: 0xcfd6ea }));
    earthMesh.add(moon);
    // Saturn's rings
    const saturn = planetMeshes.find((m) => m.userData.planet.id === 'Saturn');
    const sr = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.7, 64),
      new THREE.MeshBasicMaterial({ color: 0xcdb98a, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    sr.rotation.x = Math.PI / 2.3; saturn.add(sr);
    // Selection marker ring
    const selRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.18, 48),
      new THREE.MeshBasicMaterial({ color: 0xffb454, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    selRing.rotation.x = Math.PI / 2; scene.add(selRing);
    // Conjunction lines pool
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.8 });
    const conjLines = Array.from({ length: 6 }, () => {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const l = new THREE.Line(g, lineMat); l.visible = false; scene.add(l); return l;
    });

    const resize = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    resize(); window.addEventListener('resize', resize);

    // Camera: spherical orbit, drag to rotate
    const cam = { az: 0.8, el: 0.55, r: 60, tAz: 0.8, tEl: 0.55, tR: 60 };
    let dragging = false, px = 0, py = 0;
    const dom = renderer.domElement;
    const down = (e) => { dragging = true; px = e.clientX; py = e.clientY; };
    const move = (e) => {
      if (!dragging) return;
      cam.tAz -= (e.clientX - px) * 0.006; cam.tEl = THREE.MathUtils.clamp(cam.tEl + (e.clientY - py) * 0.004, 0.08, 1.45);
      px = e.clientX; py = e.clientY;
    };
    const up = () => { dragging = false; };
    const wheel = (e) => { cam.tR = THREE.MathUtils.clamp(cam.tR * (1 + Math.sign(e.deltaY) * 0.08), 12, 220); };
    dom.addEventListener('pointerdown', down); window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up); dom.addEventListener('wheel', wheel, { passive: true });

    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    const click = (e) => {
      const r = dom.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(planetMeshes)[0];
      if (hit) { setSelId(hit.object.userData.planet.id); setCamMode('follow'); }
    };
    dom.addEventListener('click', click);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let visible = true, raf, last = performance.now(), lastLabel = 0;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.01 });
    io.observe(el);

    const conjPairs = [];
    const loop = (nowMs) => {
      raf = requestAnimationFrame(loop);
      if (!visible) { last = nowMs; return; }
      const dt = Math.min(0.1, (nowMs - last) / 1000); last = nowMs;
      if (playingRef.current && !reduce) simRef.current += speedRef.current * dt * 864e5;
      const date = new Date(simRef.current);
      // planet positions
      planetMeshes.forEach((m) => {
        const st = planetState(m.userData.planet, date);
        const lon = THREE.MathUtils.degToRad(st.lonDeg);
        m.position.set(Math.cos(lon) * m.userData.R, 0, -Math.sin(lon) * m.userData.R);
        m.getWorldPosition(worldPos[m.userData.planet.id]);
      });
      // Moon orbits Earth (sidereal month ≈ 27.32 d)
      const moonAge = (simRef.current / 864e5) % 27.32 / 27.32 * Math.PI * 2;
      moon.position.set(Math.cos(moonAge) * 0.9, 0, Math.sin(moonAge) * 0.9);
      // selection ring follows selected planet
      const sel = planetMeshes.find((m) => m.userData.planet.id === selIdRef.current);
      if (sel) { sel.getWorldPosition(selRing.position); selRing.scale.setScalar(sel.userData.size + 0.45); selRing.lookAt(camera.position); }
      // conjunction detection (heliocentric longitude within 9°)
      conjPairs.length = 0;
      const lons = planetMeshes.map((m) => ({ id: m.userData.planet.id, lon: planetState(m.userData.planet, date).lonDeg, pos: worldPos[m.userData.planet.id] }));
      for (let i = 0; i < lons.length; i++) for (let j = i + 1; j < lons.length; j++) {
        if (Math.abs(wrap180(lons[i].lon - lons[j].lon)) < 9) conjPairs.push([lons[i], lons[j]]);
      }
      conjLines.forEach((l, i) => {
        const pair = conjPairs[i];
        if (!pair) { l.visible = false; return; }
        l.visible = true;
        const pos = l.geometry.attributes.position;
        pos.setXYZ(0, pair[0].pos.x, pair[0].pos.y, pair[0].pos.z);
        pos.setXYZ(1, pair[1].pos.x, pair[1].pos.y, pair[1].pos.z);
        pos.needsUpdate = true;
      });
      // camera
      const k = 1 - Math.pow(0.001, dt); // smooth damping
      cam.az += (cam.tAz - cam.az) * k; cam.el += (cam.tEl - cam.el) * k; cam.r += (cam.tR - cam.r) * k;
      let target = new THREE.Vector3(0, 0, 0), dist = cam.r;
      if (camModeRef.current === 'follow' && sel) {
        sel.getWorldPosition(target);
        cam.tR = Math.max(cam.tR, sel.userData.size * 5); // keep minimum follow distance
        dist = cam.r;
      }
      camera.position.set(
        target.x + Math.cos(cam.el) * Math.sin(cam.az) * dist,
        target.y + Math.sin(cam.el) * dist,
        target.z + Math.cos(cam.el) * Math.cos(cam.az) * dist);
      camera.lookAt(target);
      if (nowMs - lastLabel > 250) { lastLabel = nowMs; setSimMs(simRef.current); setDateLabel(date.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'); }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    apiRef.current = { setFollow: (id) => { setSelId(id); setCamMode('follow'); }, resetCam: () => { setCamMode('free'); cam.tAz = 0.8; cam.tEl = 0.55; cam.tR = 60; } };

    return () => {
      cancelAnimationFrame(raf); io.disconnect();
      window.removeEventListener('resize', resize); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      dom.removeEventListener('pointerdown', down); dom.removeEventListener('wheel', wheel); dom.removeEventListener('click', click);
      scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      renderer.dispose(); el.removeChild(dom);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const planet = BODIES.find((b) => b.id === selId) || PLANETS[2];
  const dayBucket = Math.floor(simMs / 864e5);
  const summary = useMemo(() => (planet.body ? planetSummary(planet, new Date(dayBucket * 864e5)) : null), [planet, dayBucket]); // eslint-disable-line react-hooks/exhaustive-deps
  const rs = useMemo(() => {
    if (!planet.body) return null;
    try {
      const hourBucket = Math.floor(simMs / 36e5);
      return { rise: riseSet(planet.body, ACCRA, new Date(hourBucket * 36e5), 1), set: riseSet(planet.body, ACCRA, new Date(hourBucket * 36e5), -1) };
    } catch { return null; }
  }, [planet, Math.floor(simMs / 36e5)]);
  const earthAU = planet.body && planet.id !== 'Earth' ? earthDistance(planet.body, new Date(simMs)) : null;

  const fmtDate = (d) => (d ? d.toISOString().slice(0, 10) : '—');
  const speeds = [0.1, 0.5, 1, 5, 20, 60];

  return (
    <main id="main" className="sys">
      <header className="hero"><h1>Solar System Explorer</h1>
        <p>Real orbital positions from Astronomy Engine · drag to orbit · scroll to zoom · click a planet to follow it.</p></header>
      <div className="sys-grid">
        <div className="viewport tall">
          <div ref={mount} className="three" role="img" aria-label="Interactive 3D solar system; drag to rotate, click a planet to follow" />
          <span className="badge">⚠ Sizes & orbit spacing exaggerated — positions & distances are real for the simulated date</span>
          <div className="sys-controls">
            <button className="primary" onClick={() => setPlaying(!playing)}>{playing ? '⏸ Pause' : '▶ Play'}</button>
            <label>Speed
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                {speeds.map((s) => <option key={s} value={s}>{s} day{s > 1 ? 's' : ''}/s</option>)}
              </select>
            </label>
            <button onClick={() => { simRef.current = Date.now(); setSimMs(simRef.current); setPlaying(false); }}>⟲ Now</button>
            <button onClick={() => apiRef.current?.resetCam()}>Reset camera</button>
            <span className="sys-date">{dateLabel}</span>
          </div>
          {camMode === 'follow' && <span className="badge follow">Following {planet.id} — drag rotates around it</span>}
        </div>
        <aside className="sys-side">
          <section className="card">
            <h3>Planets</h3>
            <div className="plist">
              {PLANETS.map((p) => {
                const d = planetState(p, new Date(simMs));
                return (
                  <button key={p.id} className={selId === p.id ? 'on' : ''} onClick={() => { setSelId(p.id); setCamMode('follow'); }}>
                    <i style={{ background: p.color }} />{p.id}
                    <span>{d.distAU.toFixed(2)} AU</span>
                  </button>
                );
              })}
              <button className={selId === 'Moon' ? 'on' : ''} onClick={() => setSelId('Moon')}><i style={{ background: '#cfd6ea' }} />Moon</button>
            </div>
          </section>
          <section className="card">
            <h3 style={{ color: planet.color }}>{planet.id} — live data</h3>
            {planet.body && summary ? (
              <dl>
                <div><dt>Diameter</dt><dd>{planet.diameterKm.toLocaleString()} km</dd></div>
                <div><dt>Orbital period</dt><dd>{planet.periodDays.toLocaleString()} d</dd></div>
                <div><dt>Distance from Sun</dt><dd>{summary.distAU.toFixed(3)} AU</dd></div>
                <div><dt>Distance from Earth</dt><dd>{earthAU !== null ? `${earthAU.toFixed(3)} AU` : '—'}</dd></div>
                <div><dt>Right ascension</dt><dd>{raToHMS(summary.ra)}</dd></div>
                <div><dt>Declination</dt><dd>{summary.dec >= 0 ? '+' : ''}{summary.dec.toFixed(2)}°</dd></div>
                <div><dt>Elongation</dt><dd>{summary.elongation.toFixed(1)}° ({summary.visibility})</dd></div>
                {rs?.rise && <div><dt>Rise / set (Accra)</dt><dd>{rs.rise.toISOString().slice(11, 16)} / {rs.set ? rs.set.toISOString().slice(11, 16) : '—'} UTC</dd></div>}
                {summary.events.conjunctions[0] && <div><dt>Next conjunction</dt><dd>{fmtDate(summary.events.conjunctions[0])}</dd></div>}
                {summary.events.oppositions[0] && <div><dt>Next opposition</dt><dd>{fmtDate(summary.events.oppositions[0])}</dd></div>}
              </dl>
            ) : (
              <p className="muted">{planet.blurb} The Moon’s position is shown orbiting Earth in the 3D view.</p>
            )}
            <p className="muted" style={{ marginTop: 8 }}>Conjunctions appear as gold lines between planets within 9° of heliocentric longitude.</p>
          </section>
        </aside>
      </div>
    </main>
  );
}
