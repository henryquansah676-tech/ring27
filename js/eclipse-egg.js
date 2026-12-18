/* RING/27 — hidden interlude
   Two quick clicks on the logo open a slow eclipse reverie: three drifting
   scenes (beach, highlands, park) with procedural ambience and rotating
   field-note quotes. No assets — scenes are inline SVG, sound is Web Audio. */
(function () {
  'use strict';

  var QUOTES = [
    'The Moon does not steal the Sun — it borrows it for a ring of fire.',
    'For five minutes and thirty-one seconds, day becomes dusk and dusk becomes gold.',
    'Baily\u2019s beads: the last pearls of sunlight before the ring.',
    'Even the eclipsed Sun refuses to go out quietly.',
    'A ring hangs low over the Gulf of Guinea, and for a moment the sky holds its breath.',
    'Totality belongs to the Moon. Annularity belongs to the patient.',
    'The ring of fire is the Sun saying: not yet, not completely.',
    'You do not watch an eclipse. For a few minutes, you stand inside one.',
    'When the light returns, it returns changed — and everyone looks up.',
    'The Moon\u2019s shadow is a place you can visit, if only for minutes.',
    'A perfect ring demands an imperfect alignment — and on 6 February 2027, it happens.',
    'Dusk does not arrive all at once. It arrives in a circle.',
    'Nothing wonderful, since Zeus made night from mid-day, hiding the light of the shining Sun. — Archilochus',
    'O dark, dark, dark, amid the blaze of noon. — John Milton',
    'Clouds and eclipses stain both moon and sun. — William Shakespeare',
    'Eclipse — was all we could see at the Window; And Awe — was all we could feel. — Emily Dickinson',
    'All is well, provided the light returns and the eclipse does not become endless night. — Victor Hugo',
    'An eclipse is gravity turning mathematics into art.',
    'The universe has no stage, yet every eclipse is a performance.',
    'What we call darkness, astronomy calls alignment.',
    'A few moments of shadow, millions of years of cosmic motion.',
    'The heavens follow equations, yet leave us speechless.',
    'The Moon needs no light of its own to create an unforgettable spectacle.',
    'Every eclipse is a reminder that our universe is constantly moving.',
    'Science explains the phenomenon; wonder explains our reaction.',
    'Even the Sun has moments when it must surrender the sky.',
    'The most extraordinary beauty sometimes exists in the briefest moments.',
    'A shadow cannot erase the light that created it.',
    'The universe doesn\u2019t hide its beauty; sometimes it simply changes its perspective.',
    'Some alignments happen once in a lifetime. Others remind us how vast eternity is.',
    'Between darkness and light lies a universe of possibilities.',
    'Not even darkness can convince the universe to stop shining.',
    'The stars don\u2019t disappear during the day; we simply lose sight of them.',
    'There is something extraordinary about watching the impossible become visible.',
    'For a moment, the ordinary sky becomes extraordinary.',
    'A celestial coincidence. An eternal memory.',
    'The architecture of darkness.',
    'Where celestial bodies tell stories.',
    'A dance written in gravity.',
    'One shadow. Infinite wonder.',
    'The universe, perfectly aligned.',
    'Witness the extraordinary.',
    'A fleeting moment in an endless universe.',
    'When daylight meets mystery.',
    'Cosmic perfection in motion.',
    'Millions of kilometres apart, yet connected by one moment.',
    'Somewhere between the Sun\u2019s brilliance and the Moon\u2019s shadow, the universe creates a masterpiece that lasts only minutes but lives forever in memory.'
  ];

  var SCENES = [
    { id: 'beach', label: 'Beach' },
    { id: 'mountains', label: 'Highlands' },
    { id: 'park', label: 'Park' },
    { id: 'desert', label: 'Desert' }
  ];
  var SCENE_MS = 22000;
  var QUOTE_MS = 18000;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ============================ scene artwork ============================ */

  var BEACH_SVG =
    '<svg class="egg-art" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + '<defs>'
    + '<linearGradient id="eggBSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#131c29"/><stop offset=".5" stop-color="#46303f"/><stop offset=".74" stop-color="#b96a3c"/><stop offset="1" stop-color="#ffcf8f"/></linearGradient>'
    + '<linearGradient id="eggBSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e4636"/><stop offset=".3" stop-color="#33344a"/><stop offset="1" stop-color="#0c1a22"/></linearGradient>'
    + '<linearGradient id="eggBGlitter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffe0a0" stop-opacity="0"/></linearGradient>'

    + '</defs>'
    + '<rect width="1440" height="900" fill="url(#eggBSky)"/>'

    + '<rect y="552" width="1440" height="348" fill="url(#eggBSea)"/>'
    + '<rect x="1010" y="552" width="100" height="348" fill="url(#eggBGlitter)" class="egg-shimmer"/>'
    + '<rect y="550" width="1440" height="2.5" fill="#ffd9a0" opacity=".4"/>'
    + '<g class="egg-wave egg-wave-a"><path d="M-360 648 q90 -13 180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0" fill="none" stroke="rgba(255,214,150,.3)" stroke-width="3" stroke-linecap="round"/></g>'
    + '<g class="egg-wave egg-wave-b"><path d="M-360 726 q90 -11 180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0 t180 0" fill="none" stroke="rgba(150,180,200,.2)" stroke-width="2.5" stroke-linecap="round"/></g>'
    + '<path d="M0 872 Q 360 846 720 866 T 1440 856 V900 H0 Z" fill="#191309"/>'
    + '<g class="egg-palm"><g transform="translate(1300 872)">'
    + '<path d="M0 0 C -16 -110 8 -210 -4 -320 L 10 -322 C 20 -215 -2 -105 16 0 Z" fill="#0a110d"/>'
    + '<path d="M3 -322 Q -80 -370 -160 -345 Q -85 -335 -8 -305 Z" fill="#0a110d"/>'
    + '<path d="M3 -322 Q -40 -395 -120 -395 Q -45 -370 -5 -312 Z" fill="#0a110d"/>'
    + '<path d="M3 -322 Q 30 -400 110 -390 Q 40 -370 8 -310 Z" fill="#0a110d"/>'
    + '<path d="M3 -322 Q 90 -355 165 -330 Q 90 -325 10 -305 Z" fill="#0a110d"/>'
    + '<path d="M3 -322 Q 0 -390 -60 -410 Q -10 -385 5 -315 Z" fill="#0a110d"/>'
    + '<path d="M3 -322 Q 60 -385 130 -370 Q 60 -350 12 -308 Z" fill="#0a110d"/>'
    + '<circle cx="-4" cy="-326" r="7" fill="#0a110d"/><circle cx="9" cy="-324" r="6" fill="#0a110d"/>'
    + '</g></g>'
    + '<g class="egg-fly" style="--dur:125s;--del:-30s"><g transform="translate(0 210)"><path d="M0 0 q9 -9 18 0 q9 -9 18 0" fill="none" stroke="rgba(16,20,26,.85)" stroke-width="3.5" stroke-linecap="round"/></g></g>'
    + '<g class="egg-fly" style="--dur:95s;--del:-70s"><g transform="translate(0 300) scale(.7)"><path d="M0 0 q9 -9 18 0 q9 -9 18 0" fill="none" stroke="rgba(16,20,26,.7)" stroke-width="4" stroke-linecap="round"/></g></g>'
    + '<g class="egg-fly" style="--dur:150s;--del:-95s"><g transform="translate(0 160) scale(.55)"><path d="M0 0 q9 -9 18 0 q9 -9 18 0" fill="none" stroke="rgba(16,20,26,.6)" stroke-width="4.5" stroke-linecap="round"/></g></g>'
    + '</svg>';

  var MOUNTAIN_SVG =
    '<svg class="egg-art" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + '<defs>'
    + '<linearGradient id="eggMSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1626"/><stop offset=".5" stop-color="#2c2745"/><stop offset=".76" stop-color="#6e4a48"/><stop offset="1" stop-color="#c98a4e"/></linearGradient>'
    + '<linearGradient id="eggMMist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8b98a" stop-opacity="0"/><stop offset=".5" stop-color="#e8b98a" stop-opacity=".3"/><stop offset="1" stop-color="#e8b98a" stop-opacity="0"/></linearGradient>'

    + '</defs>'
    + '<rect width="1440" height="900" fill="url(#eggMSky)"/>'
    + '<g fill="#ffe9c8">'
    + '<circle class="egg-star" style="--dur:6s" cx="180" cy="120" r="1.8"/><circle class="egg-star" style="--dur:8s;--del:-2s" cx="420" cy="80" r="1.4"/>'
    + '<circle class="egg-star" style="--dur:7s;--del:-4s" cx="640" cy="150" r="1.6"/><circle class="egg-star" style="--dur:9s;--del:-1s" cx="900" cy="90" r="1.5"/>'
    + '<circle class="egg-star" style="--dur:6.5s;--del:-3s" cx="1150" cy="140" r="1.8"/><circle class="egg-star" style="--dur:8.5s;--del:-5s" cx="1330" cy="70" r="1.3"/>'
    + '<circle class="egg-star" style="--dur:7.5s;--del:-2.5s" cx="760" cy="60" r="1.4"/><circle class="egg-star" style="--dur:10s;--del:-6s" cx="60" cy="220" r="1.5"/>'
    + '</g>'

    + '<g class="egg-cloud" style="--dur:160s;--del:-30s"><ellipse cx="330" cy="190" rx="190" ry="26" fill="rgba(255,205,160,.1)"/><ellipse cx="470" cy="172" rx="130" ry="20" fill="rgba(255,205,160,.08)"/></g>'
    + '<g class="egg-cloud" style="--dur:190s;--del:-120s"><ellipse cx="1050" cy="140" rx="220" ry="24" fill="rgba(255,205,160,.09)"/><ellipse cx="900" cy="122" rx="120" ry="17" fill="rgba(255,205,160,.07)"/></g>'
    + '<g class="egg-cloud" style="--dur:140s;--del:-80s"><ellipse cx="720" cy="90" rx="160" ry="18" fill="rgba(255,220,180,.07)"/></g>'
    + '<path d="M0 620 L180 430 L340 560 L520 380 L700 540 L900 400 L1100 560 L1290 440 L1440 580 V900 H0 Z" fill="#232a3d"/>'
    + '<path d="M150 452 L180 430 L214 458 L196 452 L184 466 L172 452 Z" fill="#dfe8f2" opacity=".75"/>'
    + '<path d="M488 402 L520 380 L556 410 L534 402 L522 416 L510 402 Z" fill="#dfe8f2" opacity=".75"/>'
    + '<path d="M868 424 L900 400 L934 428 L918 422 L906 436 L894 422 Z" fill="#dfe8f2" opacity=".75"/>'
    + '<path d="M1256 464 L1290 440 L1322 468 L1304 462 L1292 476 L1280 462 Z" fill="#dfe8f2" opacity=".75"/>'
    + '<rect y="640" width="1440" height="170" fill="url(#eggMMist)" class="egg-mist"/>'
    + '<path d="M0 700 L240 540 L430 660 L640 500 L860 680 L1080 540 L1290 690 L1440 620 V900 H0 Z" fill="#171e30"/>'
    + '<path d="M0 800 L300 660 L560 780 L820 640 L1100 790 L1440 720 V900 H0 Z" fill="#0e1420"/>'
    + '<g class="egg-fly" style="--dur:170s;--del:-60s"><g transform="translate(0 480) scale(.6)"><path d="M0 0 q9 -9 18 0 q9 -9 18 0" fill="none" stroke="rgba(20,24,34,.8)" stroke-width="4" stroke-linecap="round"/></g></g>'
    + '<g class="egg-fly" style="--dur:140s;--del:-110s"><g transform="translate(0 540) scale(.45)"><path d="M0 0 q9 -9 18 0 q9 -9 18 0" fill="none" stroke="rgba(20,24,34,.7)" stroke-width="4.5" stroke-linecap="round"/></g></g>'
    + '</svg>';

  var PARK_SVG =
    '<svg class="egg-art" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + '<defs>'
    + '<linearGradient id="eggPSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10182a"/><stop offset=".5" stop-color="#332b47"/><stop offset=".78" stop-color="#7c4c42"/><stop offset="1" stop-color="#e2a05c"/></linearGradient>'

    + '</defs>'
    + '<rect width="1440" height="900" fill="url(#eggPSky)"/>'

    + '<path d="M0 700 Q 300 640 620 690 T 1440 670 V760 H0 Z" fill="#1a2b22" opacity=".85"/>'
    + '<path d="M0 800 Q 400 720 760 780 T 1440 760 V900 H0 Z" fill="#122219"/>'
    + '<g class="egg-tree" style="--dur:8s"><g transform="translate(240 838)">'
    + '<rect x="-7" y="-118" width="14" height="118" rx="6" fill="#0c1712"/>'
    + '<circle cx="0" cy="-162" r="60" fill="#0f2419"/><circle cx="-44" cy="-130" r="42" fill="#0d2015"/><circle cx="46" cy="-132" r="44" fill="#0e2217"/>'
    + '</g></g>'
    + '<g class="egg-tree" style="--dur:10.5s;--del:-3.5s"><g transform="translate(720 852) scale(1.25)">'
    + '<rect x="-7" y="-118" width="14" height="118" rx="6" fill="#0c1712"/>'
    + '<circle cx="0" cy="-162" r="60" fill="#10281c"/><circle cx="-44" cy="-130" r="42" fill="#0e2417"/><circle cx="46" cy="-132" r="44" fill="#0f2619"/>'
    + '</g></g>'
    + '<g class="egg-tree" style="--dur:9s;--del:-6s"><g transform="translate(1190 836) scale(.9)">'
    + '<rect x="-7" y="-118" width="14" height="118" rx="6" fill="#0c1712"/>'
    + '<circle cx="0" cy="-162" r="60" fill="#0e2218"/><circle cx="-44" cy="-130" r="42" fill="#0c1e14"/><circle cx="46" cy="-132" r="44" fill="#0d2016"/>'
    + '</g></g>'
    + '<path d="M60 884 q 30 -18 60 0 M420 890 q 30 -16 60 0 M980 886 q 30 -18 60 0 M1300 892 q 30 -16 60 0" fill="none" stroke="#1d3a28" stroke-width="3" stroke-linecap="round"/>'
    + '<g fill="#ffe6a8">'
    + '<circle class="egg-fire" style="--dx:34px;--dy:-46px;--dur:9s;--del:-1s" cx="300" cy="700" r="2.6"/>'
    + '<circle class="egg-fire" style="--dx:-40px;--dy:-30px;--dur:11s;--del:-4s" cx="520" cy="660" r="2.2"/>'
    + '<circle class="egg-fire" style="--dx:28px;--dy:-52px;--dur:8s;--del:-6s" cx="760" cy="690" r="2.8"/>'
    + '<circle class="egg-fire" style="--dx:-30px;--dy:-38px;--dur:12s;--del:-2s" cx="980" cy="640" r="2.3"/>'
    + '<circle class="egg-fire" style="--dx:44px;--dy:-28px;--dur:10s;--del:-7s" cx="1150" cy="710" r="2.6"/>'
    + '<circle class="egg-fire" style="--dx:-36px;--dy:-50px;--dur:9.5s;--del:-3s" cx="620" cy="740" r="2.1"/>'
    + '<circle class="egg-fire" style="--dx:24px;--dy:-34px;--dur:13s;--del:-8s" cx="430" cy="600" r="2.4"/>'
    + '</g>'
    + '<g fill="#e8b48a">'
    + '<ellipse class="egg-petal" style="--dur:34s;--del:-6s" cx="700" cy="640" rx="5" ry="3"/>'
    + '<ellipse class="egg-petal" style="--dur:29s;--del:-18s" cx="240" cy="600" rx="5" ry="3"/>'
    + '<ellipse class="egg-petal" style="--dur:38s;--del:-25s" cx="1190" cy="620" rx="5" ry="3"/>'
    + '<ellipse class="egg-petal" style="--dur:31s;--del:-12s" cx="500" cy="560" rx="5" ry="3"/>'
    + '<ellipse class="egg-petal" style="--dur:36s;--del:-22s" cx="900" cy="580" rx="5" ry="3"/>'
    + '</g>'
    + '</svg>';

  var DESERT_SVG =
    '<svg class="egg-art" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + '<defs>'
    + '<linearGradient id="eggDSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120e24"/><stop offset=".5" stop-color="#3a2240"/><stop offset=".76" stop-color="#8a4a34"/><stop offset="1" stop-color="#e8a44e"/></linearGradient>'
    + '<linearGradient id="eggDDune" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c3226"/><stop offset="1" stop-color="#241209"/></linearGradient>'
    + '</defs>'
    + '<rect width="1440" height="900" fill="url(#eggDSky)"/>'
    + '<g fill="#ffe9c8">'
    + '<circle class="egg-star" style="--dur:7s" cx="200" cy="110" r="1.6"/><circle class="egg-star" style="--dur:9s;--del:-3s" cx="520" cy="70" r="1.3"/>'
    + '<circle class="egg-star" style="--dur:6s;--del:-2s" cx="860" cy="130" r="1.7"/><circle class="egg-star" style="--dur:8s;--del:-5s" cx="1180" cy="80" r="1.4"/>'
    + '<circle class="egg-star" style="--dur:10s;--del:-4s" cx="1380" cy="200" r="1.5"/><circle class="egg-star" style="--dur:7.5s;--del:-1s" cx="90" cy="240" r="1.4"/>'
    + '</g>'
    + '<circle cx="1080" cy="560" r="86" fill="#ffdf9e" opacity=".9"/>'
    + '<circle cx="1080" cy="560" r="120" fill="#ffbf72" opacity=".25"/>'
    + '<path d="M0 640 Q 240 560 520 620 T 1040 600 T 1440 640 V900 H0 Z" fill="url(#eggDDune)" opacity=".85"/>'
    + '<path d="M0 720 Q 360 640 720 700 T 1440 690 V900 H0 Z" fill="#2b140c"/>'
    + '<path d="M0 810 Q 420 740 840 800 T 1440 780 V900 H0 Z" fill="#1a0c07"/>'
    + '<g transform="translate(640 806)">'
    + '<circle cx="0" cy="-52" r="9" fill="#120a06"/><path d="M0 -43 C -10 -30 -14 -18 -14 0 L 14 0 C 14 -18 10 -30 0 -43 Z" fill="#120a06"/>'
    + '<path d="M-14 0 L -30 26 M14 0 L 30 26 M-8 8 L -20 30 M8 8 L 20 30" stroke="#120a06" stroke-width="4" stroke-linecap="round"/>'
    + '<path d="M-30 26 L -52 12 M30 26 L 52 12" stroke="#120a06" stroke-width="3" stroke-linecap="round"/>'
    + '</g>'
    + '<g class="egg-fly" style="--dur:130s;--del:-50s"><g transform="translate(0 300) scale(.5)"><path d="M0 0 q9 -9 18 0 q9 -9 18 0" fill="none" stroke="rgba(30,20,40,.8)" stroke-width="4" stroke-linecap="round"/></g></g>'
    + '</svg>';

  /* The shared eclipse: one sun, one moon. On open, the moon glides in from
     the upper left, settles into annularity and leaves a slow-drifting ring. */
  var ECLIPSE_SVG =
    '<svg class="egg-eclipse" viewBox="0 0 220 220" aria-hidden="true">'
    + '<defs>'
    + '<radialGradient id="eclGlow"><stop offset="0" stop-color="#ffdf9e" stop-opacity=".85"/><stop offset=".45" stop-color="#ffbf72" stop-opacity=".28"/><stop offset="1" stop-color="#ffbf72" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="eclSun" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#fff3d4"/><stop offset=".7" stop-color="#ffd98f"/><stop offset="1" stop-color="#f7a94e"/></radialGradient>'
    + '<radialGradient id="eclMoon" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#26333d"/><stop offset=".7" stop-color="#101820"/><stop offset="1" stop-color="#070c11"/></radialGradient>'
    + '</defs>'
    + '<circle class="ecl-halo" cx="110" cy="110" r="98" fill="url(#eclGlow)"/>'
    + '<circle class="ecl-flare" cx="110" cy="110" r="72" fill="url(#eclGlow)"/>'
    + '<circle class="ecl-bead" cx="110" cy="110" r="72" fill="#fff8e0"/>'
    + '<circle class="ecl-sun" cx="110" cy="110" r="54" fill="url(#eclSun)"/>'
    + '<g class="ecl-moon-g">'
    + '<circle class="ecl-moon" cx="110" cy="110" r="45" fill="url(#eclMoon)"/>'
    + '<circle cx="110" cy="110" r="45" fill="none" stroke="rgba(255,220,160,.14)" stroke-width="1.5"/>'
    + '</g>'
    + '<circle class="ecl-ring2" cx="110" cy="110" r="57" fill="none" stroke="#ffdf9e" stroke-width="11" opacity=".28"/>'
    + '<circle class="ecl-ring" cx="110" cy="110" r="49.5" fill="none" stroke="#fff0c4" stroke-width="5"/>'
    + '</svg>';

  /* ============================ procedural audio ============================ */

  var FX = {
    ctx: null, master: null, bus: null, live: [], timers: [], gen: 0,
    scene: null, enabled: true, _nb: null,

    ensure: function () {
      if (this.ctx && this.ctx.state === 'closed') {
        this.ctx = null; this.master = null; this.verb = null;
        this.verbGain = null; this._nb = null;
      }
      if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.0001;
        this.master.connect(this.ctx.destination);
        this.verb = this.ctx.createConvolver();
        this.verb.buffer = this.impulse(1.9, 2.6);
        this.verbGain = this.ctx.createGain();
        this.verbGain.gain.value = 0.32;
        this.verb.connect(this.verbGain);
        this.verbGain.connect(this.master);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    },

    target: function () { return this.enabled ? 0.5 : 0.0001; },

    fadeMaster: function (to, tc) {
      if (!this.ctx || !this.master) return;
      var t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(this.master.gain.value, t);
      this.master.gain.exponentialRampToValueAtTime(Math.max(to, 0.0001), t + (tc || 1.4));
    },

    track: function (n, stoppable) { this.live.push({ n: n, s: !!stoppable }); },

    noiseBuf: function () {
      if (this._nb) return this._nb;
      var c = this.ctx, len = c.sampleRate * 2;
      var buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      var b0 = 0, b1 = 0, b2 = 0;
      for (var i = 0; i < len; i++) {
        var w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + 0.029591 * w;
        b1 = 0.985 * b1 + 0.032534 * w;
        b2 = 0.95 * b2 + 0.048056 * w;
        d[i] = (b0 + b1 + b2 + w * 0.05) * 0.7;
      }
      this._nb = buf;
      return buf;
    },

    impulse: function (dur, decay) {
      var c = this.ctx, len = Math.floor(c.sampleRate * dur);
      var buf = c.createBuffer(2, len, c.sampleRate);
      for (var ch = 0; ch < 2; ch++) {
        var d = buf.getChannelData(ch);
        for (var i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
        }
      }
      return buf;
    },

    bed: function (type, freq, q) {
      var c = this.ctx;
      var src = c.createBufferSource(); src.buffer = this.noiseBuf(); src.loop = true;
      var f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      var g = c.createGain(); g.gain.value = 0.0001;
      src.connect(f); f.connect(g); g.connect(this.bus);
      src.start();
      this.track(src, true); this.track(f, false); this.track(g, false);
      return { filter: f, gain: g };
    },

    lfo: function (freq, depth, param) {
      var c = this.ctx;
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = freq; g.gain.value = depth;
      o.connect(g); g.connect(param);
      o.start();
      this.track(o, true); this.track(g, false);
    },

    bedIn: function (bed, level) {
      var t = this.ctx.currentTime;
      bed.gain.gain.setValueAtTime(0.0001, t);
      bed.gain.gain.exponentialRampToValueAtTime(level, t + 2.4);
    },

    _note: function (t, f0, f1, dur, vol) {
      var c = this.ctx, out = this.bus || this.master;
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(f1, 40), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + 0.1);
      this.track(o, true);
    },

    gull: function () {
      var t = this.ctx.currentTime + 0.05;
      this._note(t, 1320, 780, 0.5, 0.05);
      if (Math.random() < 0.4) this._note(t + 0.75, 1180, 920, 0.45, 0.035);
    },

    bird: function () {
      var t = this.ctx.currentTime + 0.05;
      var n = 2 + Math.floor(Math.random() * 3);
      var f = 2300 + Math.random() * 800;
      for (var i = 0; i < n; i++) {
        var tt = t + i * 0.19;
        var c = this.ctx, out = this.bus || this.master;
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f * (1 + Math.random() * 0.12), tt);
        o.frequency.exponentialRampToValueAtTime(f * 0.82, tt + 0.11);
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.linearRampToValueAtTime(0.036, tt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.13);
        o.connect(g); g.connect(out);
        o.start(tt); o.stop(tt + 0.16);
        this.track(o, true);
      }
    },

    distantBird: function () {
      this._note(this.ctx.currentTime + 0.05, 1700, 1150, 0.8, 0.02);
    },

    wash: function () {
      // a wave breaking on the shore: filtered noise swelling, then fading
      var c = this.ctx, t = c.currentTime;
      var src = c.createBufferSource(); src.buffer = this.noiseBuf();
      var f = c.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 480 + Math.random() * 160; f.Q.value = 0.7;
      var g = c.createGain(); g.gain.value = 0.0001;
      var out = this.bus || this.master;
      src.connect(f); f.connect(g); g.connect(out);
      var dur = 2.6 + Math.random() * 0.8;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13 + Math.random() * 0.05, t + dur * 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.start(t); src.stop(t + dur + 0.1);
      this.track(src, true); this.track(f, false); this.track(g, false);
    },

    owl: function () {
      var t = this.ctx.currentTime + 0.05;
      this._note(t, 370, 335, 0.4, 0.03);
      this._note(t + 0.62, 350, 318, 0.55, 0.026);
    },

    cricketBurst: function () {
      var c = this.ctx, t = c.currentTime + 0.03;
      var dur = 0.8 + Math.random() * 0.6;
      var o = c.createOscillator(), g = c.createGain();
      var am = c.createOscillator(), amg = c.createGain();
      o.type = 'sine'; o.frequency.value = 4250 + Math.random() * 300;
      am.type = 'square'; am.frequency.value = 26 + Math.random() * 6;
      g.gain.value = 0.0001;
      amg.gain.value = 0.013;
      am.connect(amg); amg.connect(g.gain);
      o.connect(g); g.connect(this.bus || this.master);
      o.start(t); am.start(t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.015, t + 0.08);
      g.gain.setValueAtTime(0.015, t + dur - 0.1);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      setTimeout(function () {
        try { o.stop(); am.stop(); } catch (e) { /* already stopped */ }
        try { o.disconnect(); am.disconnect(); g.disconnect(); amg.disconnect(); } catch (e) { /* gone */ }
      }, (dur + 0.3) * 1000);
    },

    voiceBlip: function () {
      var c = this.ctx, t = c.currentTime + 0.03;
      var out = this.bus || this.master;
      var o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 95 + Math.random() * 90;
      f.type = 'bandpass'; f.frequency.value = 420 + Math.random() * 700; f.Q.value = 2.5;
      var dur = 0.07 + Math.random() * 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.012, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + 0.05);
      this.track(o, true); this.track(f, false); this.track(g, false);
    },

    crowd: function (level) {
      var self = this;
      var bed = this.bed('bandpass', 480, 0.7);
      this.bedIn(bed, level || 0.05);
      this.lfo(0.11, 0.02, bed.gain.gain);
      this.lfo(0.043, 120, bed.filter.frequency);
      this.later(0.4, 1.4, function () { self.voiceBlip(); });
    },

    crackle: function () {
      var c = this.ctx, t = c.currentTime + Math.random() * 0.2;
      var out = this.bus || this.master;
      var src = c.createBufferSource(); src.buffer = this.noiseBuf();
      var f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2600 + Math.random() * 2000;
      var g = c.createGain();
      var dur = 0.02 + Math.random() * 0.05;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.02 + Math.random() * 0.03, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(out);
      src.start(t); src.stop(t + dur + 0.02);
      this.track(src, true); this.track(f, false); this.track(g, false);
      var self = this;
      this.later(0.05, 0.5, function () { self.crackle(); });
    },

    later: function (min, max, fn) {
      var self = this, gen = this.gen;
      var id = setTimeout(function () {
        if (gen !== self.gen || !self.scene) return;
        fn();
        self.later(min, max, fn);
      }, min + Math.random() * (max - min));
      this.timers.push(id);
    },

    startScene: function (name) {
      this.stopScene();
      if (!this.ctx) return;
      this.scene = name;
      this.bus = this.ctx.createGain();
      this.bus.gain.value = 1;
      this.bus.connect(this.master);
      if (this.verb) this.bus.connect(this.verb);
      var self = this;

      if (name === 'beach') {
        var bed = this.bed('lowpass', 380, 0.4);
        this.bedIn(bed, 0.3);
        this.lfo(0.06, 0.12, bed.gain.gain);
        this.lfo(0.021, 0.07, bed.gain.gain);
        var chop = this.bed('bandpass', 950, 0.8);
        this.bedIn(chop, 0.06);
        this.lfo(0.16, 0.035, chop.gain.gain);
        this.later(6, 14, function () { self.gull(); });
        this.later(7, 13, function () { self.wash(); });
        self.crowd(0.04);
      } else if (name === 'mountains') {
        var mbed = this.bed('bandpass', 300, 0.6);
        this.bedIn(mbed, 0.28);
        this.lfo(0.05, 0.11, mbed.gain.gain);
        this.lfo(0.018, 170, mbed.filter.frequency);
        var whistle = this.bed('bandpass', 1150, 9);
        this.bedIn(whistle, 0.014);
        this.lfo(0.028, 0.009, whistle.gain.gain);
        this.lfo(0.011, 260, whistle.filter.frequency);
        this.later(12, 24, function () { self.distantBird(); });
      } else if (name === 'park') {
        var pbed = this.bed('bandpass', 820, 0.4);
        this.bedIn(pbed, 0.12);
        this.lfo(0.08, 0.045, pbed.gain.gain);
        var leaves = this.bed('bandpass', 2600, 0.7);
        this.bedIn(leaves, 0.018);
        this.lfo(1.7, 0.01, leaves.gain.gain);
        this.later(3.5, 9, function () { self.bird(); });
        this.later(1.8, 4.5, function () { self.cricketBurst(); });
        this.later(16, 30, function () { self.owl(); });
        self.crowd(0.035);
        this.later(0.3, 1.2, function () { self.crackle(); });
      } else if (name === 'desert') {
        var dbed = this.bed('lowpass', 240, 0.5);
        this.bedIn(dbed, 0.3);
        this.lfo(0.04, 0.13, dbed.gain.gain);
        this.lfo(0.017, 200, dbed.filter.frequency);
        var heat = this.bed('bandpass', 1400, 6);
        this.bedIn(heat, 0.008);
        this.lfo(0.3, 0.004, heat.gain.gain);
        this.later(18, 40, function () { self.distantBird(); });
      }
    },

    stopScene: function () {
      this.gen++;
      this.timers.forEach(function (id) { clearTimeout(id); });
      this.timers = [];
      this.scene = null;
      var self = this;
      if (this.bus && this.ctx) {
        var bus = this.bus, t = this.ctx.currentTime;
        try {
          bus.gain.cancelScheduledValues(t);
          bus.gain.setValueAtTime(bus.gain.value, t);
          bus.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
        } catch (e) { /* noop */ }
        setTimeout(function () {
          self.live.forEach(function (it) {
            try { it.n.disconnect(); } catch (e) { /* noop */ }
            if (it.s && it.n.stop) { try { it.n.stop(); } catch (e) { /* noop */ } }
          });
          self.live = [];
          try { bus.disconnect(); } catch (e) { /* noop */ }
        }, 1000);
      }
      this.bus = null;
    },

    shutdown: function () {
      this.stopScene();
      if (this.ctx) {
        var c = this.ctx, m = this.master, self = this;
        this.ctx = null; this.master = null;
        this.verb = null; this.verbGain = null;
        try {
          m.gain.cancelScheduledValues(c.currentTime);
          m.gain.setValueAtTime(m.gain.value, c.currentTime);
          m.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.8);
        } catch (e) { /* noop */ }
        setTimeout(function () {
          self.live.forEach(function (it) {
            try { it.n.disconnect(); } catch (e) { /* noop */ }
            if (it.s && it.n.stop) { try { it.n.stop(); } catch (e) { /* noop */ } }
          });
          self.live = [];
          try { c.close(); } catch (e) { /* noop */ }
          self._nb = null;
        }, 1100);
      }
    },

    setEnabled: function (on) {
      this.enabled = on;
      if (this.ctx && this.master && this.scene) this.fadeMaster(this.target(), 0.3);
    }
  };
  window.__RING_EGG_FX = FX;

  /* ============================ overlay ============================ */

  var root = null, scenes = [], quoteEl = null, sceneNameEl = null;
  var soundBtn = null, closeBtn = null;
  var open = false, sceneIdx = 0, lastQuote = '', lastTrigger = null;
  var sceneTimer = 0, quoteTimer = 0;

  function sceneHTML(id, inner) {
    return '<section class="egg-scene" data-egg-scene="' + id + '" aria-hidden="true">' + inner + '</section>';
  }

  function build() {
    root = document.createElement('div');
    root.className = 'egg';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Hidden eclipse interlude');
    root.innerHTML =
      '<div class="egg-stage">'
      + sceneHTML('beach', BEACH_SVG)
      + sceneHTML('mountains', MOUNTAIN_SVG)
      + sceneHTML('park', PARK_SVG)
      + sceneHTML('desert', DESERT_SVG)
      + '<div class="egg-dim" aria-hidden="true"></div>'
      + ECLIPSE_SVG
      + '<div class="egg-vignette" aria-hidden="true"></div>'
      + '</div>'
      + '<p class="egg-kicker">a quiet interlude &middot; 06.02.27</p>'
      + '<figure class="egg-quote"><blockquote id="eggQuote"></blockquote><figcaption>RING/27 &middot; eclipse field notes</figcaption></figure>'
      + '<div class="egg-ui">'
      + '<div class="egg-scenes"><span class="egg-scene-name" id="eggSceneName">' + SCENES[0].label + '</span></div>'
      + '<button type="button" class="egg-btn" id="eggSound">Sound &middot; on</button>'
      + '<button type="button" class="egg-btn egg-btn-leave" id="eggClose">'
      + '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>Leave'
      + '</button>'
      + '</div>'
      + '<p class="egg-hint">click anywhere or press Esc to return</p>';
    document.body.appendChild(root);

    scenes = Array.prototype.slice.call(root.querySelectorAll('.egg-scene'));
    quoteEl = root.querySelector('#eggQuote');
    sceneNameEl = root.querySelector('#eggSceneName');
    soundBtn = root.querySelector('#eggSound');
    closeBtn = root.querySelector('#eggClose');

    root.querySelector('.egg-stage').addEventListener('click', function () { closeEgg(); });
    soundBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      FX.setEnabled(!FX.enabled);
      soundBtn.innerHTML = FX.enabled ? 'Sound &middot; on' : 'Sound &middot; off';
      soundBtn.classList.toggle('is-off', !FX.enabled);
    });
    closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closeEgg();
    });
    document.addEventListener('keydown', function (e) {
      if (open && e.key === 'Escape') closeEgg();
    });
  }

  function pickQuote(first) {
    var q;
    do {
      q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    } while (q === lastQuote && QUOTES.length > 1);
    lastQuote = q;
    if (!quoteEl) return;
    quoteEl.style.opacity = '0';
    setTimeout(function () {
      quoteEl.textContent = '\u201C' + q + '\u201D';
      quoteEl.style.opacity = '1';
    }, first ? 60 : 480);
  }

  function setScene(i) {
    sceneIdx = ((i % SCENES.length) + SCENES.length) % SCENES.length;
    scenes.forEach(function (el, idx) {
      var on = idx === sceneIdx;
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-hidden', on ? 'false' : 'true');
    });
    if (sceneNameEl) sceneNameEl.textContent = SCENES[sceneIdx].label;
    FX.startScene(SCENES[sceneIdx].snd || SCENES[sceneIdx].id);
  }

  function openEgg(trigger) {
    if (open) return;
    open = true;
    lastTrigger = trigger || null;
    if (!root) build();
    document.body.classList.add('egg-open');
    root.hidden = false;
    void root.offsetWidth;
    root.classList.add('is-open');

    var startIdx = Math.floor(Math.random() * SCENES.length);
    setScene(startIdx);
    pickQuote(true);

    sceneTimer = setInterval(function () {
      if (reduceMotion.matches) return;
      var next;
      do { next = Math.floor(Math.random() * SCENES.length); } while (next === sceneIdx);
      setScene(next);
    }, SCENE_MS);
    quoteTimer = setInterval(function () { pickQuote(false); }, QUOTE_MS);

    if (FX.ensure()) {
      FX.startScene(SCENES[startIdx].id);
      FX.fadeMaster(FX.target(), 1.8);
    } else {
      soundBtn.hidden = true;
    }

    if (closeBtn) closeBtn.focus();
  }

  function closeEgg() {
    if (!open) return;
    open = false;
    clearInterval(sceneTimer);
    clearInterval(quoteTimer);
    FX.shutdown();
    if (root) root.classList.remove('is-open');
    setTimeout(function () {
      if (root) root.hidden = true;
      document.body.classList.remove('egg-open');
      if (lastTrigger && lastTrigger.focus) {
        try { lastTrigger.focus({ preventScroll: true }); } catch (e) { lastTrigger.focus(); }
      }
    }, 720);
  }

  /* ---------- trigger: two quick clicks (or a double-click) on the logo ---------- */
  function bindTriggers() {
    var brands = document.querySelectorAll('.brand');
    brands.forEach(function (el) {
      var clicks = 0, timer = 0;
      el.addEventListener('click', function (e) {
        clicks += 1;
        clearTimeout(timer);
        if (clicks >= 2) {
          clicks = 0;
          e.preventDefault();
          openEgg(el);
        } else {
          timer = setTimeout(function () { clicks = 0; }, 480);
        }
      });
      el.addEventListener('dblclick', function (e) {
        e.preventDefault();
        openEgg(el);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindTriggers);
  } else {
    bindTriggers();
  }
})();
