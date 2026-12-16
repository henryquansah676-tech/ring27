// Lightweight 3D preview. Positions come from the engine; this file only renders.
// NOTE: sizes and orbit spacing are VISUALLY EXAGGERATED (shown in the on-canvas label).
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { PLANETS, planetState } from '../engine/astro';

export default function SolarSystemPreview({ date, onSelect }) {
  const mount = useRef(null);
  const dateRef = useRef(date); dateRef.current = date;

  useEffect(() => {
    const el = mount.current;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    el.appendChild(renderer.domElement);

    const sun = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 24), new THREE.MeshBasicMaterial({ color: 0xffc14d }));
    const glow = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 24), new THREE.MeshBasicMaterial({ color: 0xff9d2e, transparent: true, opacity: 0.18 }));
    scene.add(sun, glow);

    const stars = new THREE.BufferGeometry();
    const pts = new Float32Array(900);
    for (let i = 0; i < pts.length; i++) pts[i] = (Math.random() - 0.5) * 300;
    stars.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xaecbff, size: 0.5, sizeAttenuation: true })));

    const orbitR = (au) => 6 + Math.sqrt(au) * 9; // exaggerated, compressed spacing
    const meshes = PLANETS.map((p) => {
      const st = planetState(p, dateRef.current);
      const R = orbitR(st.distAU);
      const ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.04, R + 0.04, 128), new THREE.MeshBasicMaterial({ color: 0x3b4a75, side: THREE.DoubleSide, transparent: true, opacity: 0.5 }));
      ring.rotation.x = Math.PI / 2; scene.add(ring);
      const size = 0.5 + Math.log10(p.diameterKm / 4000) * 1.1;
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 20, 20), new THREE.MeshBasicMaterial({ color: p.color }));
      m.userData = { planet: p, R };
      scene.add(m); return m;
    });
    const saturn = meshes.find((m) => m.userData.planet.id === 'Saturn');
    const sr = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.6, 48), new THREE.MeshBasicMaterial({ color: 0xcdb98a, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    sr.rotation.x = Math.PI / 2.3; saturn.add(sr);

    const resize = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    resize(); window.addEventListener('resize', resize);

    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    const click = (e) => {
      const r = renderer.domElement.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(meshes)[0];
      if (hit) onSelect(hit.object.userData.planet);
    };
    renderer.domElement.addEventListener('click', click);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let angle = 0, raf, visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.01 });
    io.observe(el);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      if (!reduce) angle += 0.0015;
      meshes.forEach((m) => {
        const lon = THREE.MathUtils.degToRad(planetState(m.userData.planet, dateRef.current).lonDeg);
        m.position.set(Math.cos(lon) * m.userData.R, 0, -Math.sin(lon) * m.userData.R);
      });
      camera.position.set(Math.cos(angle) * 48, 26, Math.sin(angle) * 48);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener('resize', resize);
      renderer.domElement.removeEventListener('click', click);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      renderer.dispose(); el.removeChild(renderer.domElement);
    };
  }, [onSelect]);

  return (
    <div className="viewport">
      <div ref={mount} className="three" role="img" aria-label="Interactive 3D solar system preview; click a planet for details" />
      <span className="badge" title="Planet sizes and orbit spacing are not to scale">⚠ Sizes & distances exaggerated — positions are real for today</span>
    </div>
  );
}
