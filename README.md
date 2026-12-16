# RING/27 — The 6 February 2027 annular eclipse over Accra, Ghana

An interactive solar-eclipse and weather simulator for Accra, Ghana — Saturday 6 February 2027. Scrub the day, shape the sky, and watch the ring of fire sink into the Gulf of Guinea.

## Run

No build step. Serve the folder with any static file server:

```
npx serve .
```

or open `index.html` directly in a browser.

## Structure

- `index.html` — single-page markup (hero simulation, eclipse, weather, watch spots, Ghana atlas, safety)
- `styles.css` — all styling
- `js/model.js` — eclipse/astronomy calculations (eclipse timings for Accra)
- `js/scene.js` — canvas sky/scene rendering
- `js/ghana.js`, `js/atlas.js` — Ghana regions and watch-location data
- `js/app.js` — UI wiring, playback clock, weather lab
- `js/kwame.js` — assistant/guide features
- `fonts/`, `img/` — self-hosted fonts and photography
