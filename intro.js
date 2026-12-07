/* =========================================================
   AN HO — intro (voorstel, versie 4)
   Eén doorlopend camerashot, geen losse effecten:
     0,3 s  "Welcome to the world of beauty." vóór het stilstaande, levende portaal
     3,1 s  de tekst lost op
     3,4 s  de camera loopt door de boog (het portaal blijft dicht en heel) en gaat
            zonder knip de kristallen tunnel in, recht op het licht af
     einde  het licht vult het beeld; daarin verschijnt het model en het portaal van de
            homepage settelt erachter; daarna landt ze op haar plek en neemt de homepage over
   Overslaan kan altijd. Versies 2 en 3 staan ongewijzigd in voorstel/v2 en voorstel/v3.
   ========================================================= */
(() => {
  const d = document.documentElement;
  const intro = document.getElementById('intro');
  if (!intro) return;
  if (!d.classList.contains('intro-on')) { intro.remove(); return; }
  try { sessionStorage.setItem('anho-intro-sessie', '1'); } catch (e) {}

  // Tijdens de intro is de pagina eronder niet bereikbaar met Tab of schermlezer
  const behind = [...document.body.children].filter((el) => el !== intro && el.tagName !== 'SCRIPT');
  behind.forEach((el) => { el.inert = true; });

  const lite = d.classList.contains('intro-lite');
  const $ = (s) => intro.querySelector(s);
  const bg = $('.intro-bg');
  const portalImg = $('.ib-portal');
  const ride = $('.ib-ride');
  const pearl = $('.intro-pearl'), pearlCore = $('.ip-core');
  const canvas = $('.intro-motes');
  const edModel = $('.ed-model');
  const skip = $('.intro-skip');
  const soundBtn = $('.intro-sound');

  // Beeld 16:9; binnenopening van de boog in fracties van het beeld
  const IMG = { w: 1920, h: 1080 };
  const OPEN = { l: 0.586, r: 0.803, t: 0.115, b: 0.72 };
  const AXF = (OPEN.l + OPEN.r) / 2;
  // Tijden (s). De rit zelf loopt op de tijd in de video, zo kan niets uit de pas lopen.
  // De camera rijdt al rustig vooruit terwijl de tekst er staat (video vanaf T.go); is de video er
  // uiterlijk op T.latest niet, dan blijft het portaal staan en gaat de intro zonder rit naar het licht.
  const T = { title: 0.35, go: 0.5, latest: 2.2, copyOut: 3.1, noRide: 3.4 };
  const COPY_OUT_V = 2.5;        // videotijd (s): de tekst lost op als de camera begint te versnellen
  const PUSH_BEFORE_END = 1.4;   // het licht begint ruim vóór het einde: de video loopt door tot alles licht is
  const PUSH_MS = 1400;          // duur van het licht tot het hele beeld parelmoer is (traag genoeg: geen flits)
  const HOME_MS = 1500;          // zo lang staat het model in het licht vóór de homepage overneemt
  // hoe ver de camera van de boog naar het midden van de tunnel gedraaid is, per 0,1 s videotijd (gemeten uit de video)
  const PAN = [0.000,0.000,0.000,0.005,0.015,0.028,0.043,0.060,0.077,0.095,0.112,0.130,0.148,0.167,0.185,0.204,0.223,0.242,0.262,0.281,0.301,0.321,0.340,0.360,0.380,0.401,0.421,0.441,0.461,0.481,0.501,0.520,0.540,0.559,0.578,0.597,0.616,0.635,0.654,0.673,0.693,0.713,0.734,0.756,0.780,0.805,0.831,0.857,0.884,0.910,0.934,0.956,0.975,0.989,0.997,1.000];
  const panAt = (t) => { const x = Math.max(0, t * 10), i = Math.floor(x); if (i >= PAN.length - 1) return 1; return PAN[i] + (PAN[i + 1] - PAN[i]) * (x - i); };

  // Staande gsm: eigen video met een meebewegende uitsnede (boog → midden van de tunnel)
  const portrait = innerWidth < 860 && innerWidth / innerHeight <= 0.75;   // zelfde grens als de <picture>-bron
  if (portrait) intro.classList.add('vid-portrait');
  if (!lite) ride.src = (portrait && ride.dataset.srcM) || ride.dataset.src;

  let state = 'start';
  const timers = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const eio = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const ease = (k) => k * k * (3 - 2 * k);

  // ---------- Opmaak: boog op ±68 % (desktop) of in het midden (gsm) ----------
  let obp = 50;   // object-position (%) waarbij de boog goed staat
  let panFrom = 0; // desktop: verschuiving (px) van de video t.o.v. gecentreerd, zodat het eerste beeld exact op het portaal valt
  function layout() {
    const W = innerWidth;
    const BW = bg.clientWidth, BH = bg.clientHeight, off = (BW - W) / 2;
    const s = Math.max(BW / IMG.w, BH / IMG.h);
    const dw = IMG.w * s, dh = IMG.h * s;
    const want = (W < 860 ? W * 0.5 : W * 0.68) + off;
    const ox = dw > BW + 1 ? Math.max(BW - dw, Math.min(0, want - AXF * dw)) : (BW - dw) / 2;
    const oy = (BH - dh) / 2;
    obp = dw > BW + 1 ? (ox / (BW - dw)) * 100 : 50;
    const set = (k, v) => intro.style.setProperty(k, v);
    set('--obp', obp.toFixed(2) + '% 50%');
    // desktop: de video krijgt zijn volle beeldmaat en schuift met een transform (subpixel, geen verspringen)
    if (!portrait) {
      Object.assign(ride.style, { left: (BW - dw) / 2 + 'px', top: oy + 'px', width: dw + 'px', height: dh + 'px', maxWidth: 'none', maxHeight: 'none' });
      panFrom = ox - (BW - dw) / 2;
      if (state === 'start' || state === 'portal') ride.style.translate = panFrom.toFixed(2) + 'px 0';
    }
    set('--gx', ox + OPEN.l * dw + 'px');
    set('--gy', oy + OPEN.t * dh + 'px');
    set('--gw', (OPEN.r - OPEN.l) * dw + 'px');
    set('--gh', (OPEN.b - OPEN.t) * dh + 'px');
    const diag = Math.hypot(W, innerHeight);
    Object.assign(pearlCore.style, { width: diag * 2.3 + 'px', height: diag * 2.3 + 'px' });
    placeModel();
    sizeCanvas();
    fitTitle();
  }
  // Titel zo groot dat de langste regel ±88 % van de schermbreedte vult (en nooit hoger dan ±52 % van het scherm)
  function fitTitle() {
    const t = $('.ic-title');
    intro.style.setProperty('--title-fs', '100px');
    const rg = document.createRange(); rg.selectNodeContents(t);
    const w = rg.getBoundingClientRect().width, h = t.offsetHeight;
    if (!w || !h) return;
    const fs = Math.min(100 * innerWidth * 0.88 / w, 100 * innerHeight * 0.52 / h, 190);
    intro.style.setProperty('--title-fs', fs.toFixed(1) + 'px');
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitTitle());

  // ---------- Lichtdeeltjes met diepte (heel subtiel; tijdens de rit stromen ze mee naar buiten) ----------
  const ctx = lite ? null : canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  (() => {
    const g = sprite.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(240,248,255,.8)');
    r.addColorStop(.6, 'rgba(210,235,255,.18)'); r.addColorStop(1, 'rgba(210,235,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  })();
  let parts = [], CW = 0, CH = 0, warp = 0, raf = 0;
  const rand = (a, b) => a + Math.random() * (b - a);
  function spawn(p) {
    p.x = rand(-40, CW + 40); p.y = rand(-40, CH + 40);
    p.z = Math.pow(Math.random(), 1.8) * 1.6 + 0.2;
    p.v = rand(0.06, 0.22) * p.z; p.ph = rand(0, 6.3); p.tw = rand(0.5, 1.4);
    p.a = p.z > 1.2 ? rand(0.1, 0.22) : rand(0.25, 0.6);
    return p;
  }
  function sizeCanvas() {
    if (!ctx) return;
    CW = innerWidth; CH = innerHeight;
    canvas.width = Math.round(CW * dpr); canvas.height = Math.round(CH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(70, (CW * CH) / 18000));
    if (parts.length !== n) parts = Array.from({ length: n }, () => spawn({}));
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    ctx.clearRect(0, 0, CW, CH);
    const s = t / 1000, cx = CW / 2, cy = CH * 0.47;
    for (const p of parts) {
      if (warp > 0.01) {
        const dx = p.x - cx, dy = p.y - cy, dist = Math.hypot(dx, dy) || 1;
        const v = (0.4 + dist * 0.022) * warp * p.z * 1.6;
        p.x += dx / dist * v; p.y += dy / dist * v;
        if (p.x < -80 || p.x > CW + 80 || p.y < -80 || p.y > CH + 80) { spawn(p); p.x = cx + rand(-80, 80); p.y = cy + rand(-50, 50); }
      } else {
        p.y -= p.v; p.x += Math.sin(s * 0.4 + p.ph) * 0.12 * p.z;
        if (p.y < -40) { p.y = CH + 40; p.x = rand(0, CW); }
      }
      const tw = 0.6 + 0.4 * Math.sin(s * p.tw + p.ph);
      const size = 3 + p.z * p.z * 6;
      const x = p.x + mx * p.z * -22, y = p.y + my * p.z * -14;
      ctx.globalAlpha = p.a * tw;
      ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }
  function tweenWarp(to, ms) {
    const from = warp, ts = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - ts) / ms);
      warp = from + (to - from) * ease(k);
      if (k < 1 && state !== 'done') requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- Muis → lichte diepte ----------
  let tx = 0, ty = 0, mx = 0, my = 0, parRaf = 0;
  function onPointer(e) {
    if (e.pointerType === 'touch') return;
    tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1;
    if (!parRaf) parRaf = requestAnimationFrame(parStep);
  }
  function parStep() {
    mx += (tx - mx) * 0.07; my += (ty - my) * 0.07;
    intro.style.setProperty('--px', mx.toFixed(4));
    intro.style.setProperty('--py', my.toFixed(4));
    parRaf = Math.abs(tx - mx) + Math.abs(ty - my) > 0.001 ? requestAnimationFrame(parStep) : 0;
  }

  // ---------- Geluid: zelf opgewekt met Web Audio (geen bestanden). Staat uit tot de bezoeker het aanzet:
  //            browsers laten geen geluid toe zonder klik of tik. De keuze wordt onthouden. ----------
  const Snd = (() => {
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null, out = null, wet = null, live = [], noise = null, dust = null, harp = [];
    const rnd = (a, b) => a + Math.random() * (b - a);
    // E-groot pentatonisch vanaf E5 (0 = E5, 5 = E6, 10 = E7): alle tonen klinken samen mooi
    const note = (i) => 659.255 * Math.pow(2, (Math.floor(i / 5) * 12 + [0, 2, 4, 7, 9][((i % 5) + 5) % 5]) / 12);
    function build() {
      ctx = new AC();
      const sr = ctx.sampleRate;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.4;
      out = ctx.createGain(); out.gain.value = 0.85;
      out.connect(comp); comp.connect(ctx.destination);
      // heldere galm met een korte aanloop (niet te lang: klanken mogen niet door elkaar blijven hangen)
      const n = (sr * 3.0) | 0, pre = (sr * 0.02) | 0, ir = ctx.createBuffer(2, n, sr);
      for (let c = 0; c < 2; c++) { const dd = ir.getChannelData(c); for (let i = pre; i < n; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      const conv = ctx.createConvolver(); conv.buffer = ir;
      wet = ctx.createGain(); wet.gain.value = 0.45; wet.connect(conv); conv.connect(out);
      // ruis voor lucht en wind (één keer aangemaakt: geen werk tijdens de animatie)
      const nn = (sr * 3) | 0; noise = ctx.createBuffer(1, nn, sr);
      const nd = noise.getChannelData(0); for (let i = 0; i < nn; i++) nd[i] = Math.random() * 2 - 1;
      // feeënstof: honderden piepkleine, heel hoge pingeltjes, links en rechts verschillend
      dust = ctx.createBuffer(2, nn, sr);
      for (let c = 0; c < 2; c++) {
        const dd = dust.getChannelData(c);
        for (let k = 0; k < 950; k++) {
          const i0 = (Math.random() * nn) | 0, L = (sr * rnd(0.004, 0.022)) | 0, a = rnd(0.15, 0.7), w = 2 * Math.PI * rnd(4200, 10500) / sr;
          for (let j = 0; j < L && i0 + j < nn; j++) dd[i0 + j] += a * Math.sin(w * j) * Math.exp(-5 * j / L);
        }
      }
      // harpsnaren (Karplus-Strong): een getokkelde, warme snaar per toon, vooraf berekend
      harp = [];
      for (let i = 0; i <= 12; i++) {
        const N = Math.max(2, Math.round(sr / note(i) - 0.5)), len = (sr * 1.8) | 0, b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
        let p = 0;
        for (let k = 0; k < N; k++) { p = 0.55 * p + 0.45 * (Math.random() * 2 - 1); d[k] = p; }
        for (let k = N; k < len; k++) d[k] = 0.4994 * (d[k - N] + (k > N ? d[k - N - 1] : 0));
        harp.push(b);
      }
    }
    const running = () => ctx && ctx.state === 'running';
    // een klankbron naar droog + galm, met (indien mogelijk) een plaats in het stereobeeld
    function bus(t, pan, wetAmt) {
      const g = ctx.createGain();
      let last = g;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); last = p; }
      last.connect(out);
      const s = ctx.createGain(); s.gain.value = wetAmt; last.connect(s); s.connect(wet);
      live.push(g);
      return g;
    }
    // kristalbel: grondtoon + twee niet-harmonische boventonen die sneller uitsterven
    function bell(t, f, gain, dur = 1.8, pan = 0, wetAmt = 0.6) {
      const g = bus(t, pan, wetAmt);
      [[1, 1, 1], [2.756, 0.32, 0.45], [5.404, 0.1, 0.25]].forEach(([m, a, d]) => {
        const o = ctx.createOscillator(), e = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f * m;
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(gain * a, t + 0.004);
        e.gain.exponentialRampToValueAtTime(0.0001, t + dur * d);
        o.connect(e); e.connect(g); o.start(t); o.stop(t + dur * d + 0.05);
      });
    }
    // feeënbelletje: kort, hoog, veel galm
    const tink = (t, f, gain, pan) => bell(t, f, gain, rnd(0.5, 0.9), pan, 0.9);
    // getokkelde harpsnaar (i = toon 0..12)
    function pluck(t, i, gain, pan) {
      const b = harp[Math.max(0, Math.min(harp.length - 1, i))]; if (!b) return;
      const s = ctx.createBufferSource(), e = ctx.createGain();
      s.buffer = b; e.gain.value = gain; s.connect(e); e.connect(bus(t, pan, 0.7)); s.start(t);
    }
    // glinsterstof: env = [[seconden na t, sterkte 0..1], ...], eindigt op 0
    function glitter(t, env, peak, pan = 0, hp = 4500) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), e = ctx.createGain();
      s.buffer = dust; s.loop = true; f.type = 'highpass'; f.frequency.value = hp;
      e.gain.setValueAtTime(0, t);
      env.forEach(([dt, v]) => e.gain.linearRampToValueAtTime(Math.max(0, v) * peak, t + dt));
      const end = t + env[env.length - 1][0];
      s.connect(f); f.connect(e); e.connect(bus(t, pan, 0.9));
      s.start(t, rnd(0, 2.5)); s.stop(end + 0.05);
    }
    function noiseSrc() { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; return s; }
    // magisch aanzwellen: lucht die oplicht (ruis door een stijgend filter)
    function rise(t, dur, gain, f0, f1) {
      const nz = noiseSrc(), bp = ctx.createBiquadFilter(), e = ctx.createGain();
      bp.type = 'bandpass'; bp.Q.value = 1.6; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(gain, t + dur * 0.8); e.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
      nz.connect(bp); bp.connect(e); e.connect(bus(t, 0, 0.7)); nz.start(t, rnd(0, 2)); nz.stop(t + dur + 0.7);
    }
    return {
      get on() { return running(); },
      // moet binnen een klik/tik gebeuren
      enable() {
        if (!AC) return false;
        if (!ctx) build();
        out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setValueAtTime(0.85, ctx.currentTime);
        return (ctx.state === 'running' ? Promise.resolve() : ctx.resume()).then(() => running(), () => false);
      },
      disable() {
        if (!ctx) return;
        const t = ctx.currentTime;
        out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 0.25);
        setTimeout(() => { if (ctx) { ctx.close(); ctx = null; live = []; } }, 320);
      },
      // Rustig geluidsontwerp: per moment één herkenbare, magische klank, met ruimte ertussen.
      // 1. welkomsttekst: een korte, opstijgende sliert feeënstof
      sparkle() {
        if (!running()) return;
        const t = ctx.currentTime + 0.03;
        rise(t, 0.6, 0.022, 1600, 8000);
        for (let k = 0; k < 9; k++) {
          const u = k / 8;
          tink(t + 0.1 + k * 0.085, note(4 + k), 0.026 * (1 - 0.4 * u), -0.6 + u * 1.2);
        }
        glitter(t + 0.08, [[0.3, 1], [1.3, 0]], 0.04, 0, 5000);
      },
      // 2. de rit: alleen zachte lucht die aanzwelt met de snelheid en oplost in het licht
      //    (v0 = videotijd nu, lightAt = videotijd waarop alles licht is)
      whoosh(v0, accel, lightAt) {
        if (!running()) return;
        const now = ctx.currentTime, T = (v) => now + Math.max(0, v - v0);
        const end = lightAt + 1.0;
        if (v0 >= end) return;
        const nz = noiseSrc(), bp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), e = ctx.createGain();
        bp.type = 'bandpass'; bp.Q.value = 0.9; lp.type = 'lowpass'; lp.frequency.value = 5000;
        const f = bp.frequency;
        f.setValueAtTime(320, now);
        if (v0 < lightAt * 0.6) f.exponentialRampToValueAtTime(1100, T(lightAt * 0.6));
        f.exponentialRampToValueAtTime(3400, T(lightAt));
        const g = e.gain;
        g.setValueAtTime(0, now);
        g.linearRampToValueAtTime(0.05, now + 0.6);
        g.linearRampToValueAtTime(0.22, T(lightAt - 0.2));
        g.exponentialRampToValueAtTime(0.0001, T(end));
        nz.connect(bp); bp.connect(lp); lp.connect(e);
        const b = bus(now, 0, 0.3); e.connect(b);
        if (ctx.createStereoPanner) {
          const p = ctx.createStereoPanner(), lfo = ctx.createOscillator(), lg = ctx.createGain();
          lfo.frequency.value = 0.18; lg.gain.value = 0.35; lfo.connect(lg); lg.connect(p.pan);
          e.disconnect(); e.connect(p); p.connect(b); lfo.start(now); lfo.stop(T(end) + 0.1);
        }
        nz.start(now, rnd(0, 2)); nz.stop(T(end) + 0.1);
      },
      // 3. aankomst in het licht (het model verschijnt): één harpglissando omhoog met een vleugje glinster
      shimmer() {
        if (!running()) return;
        const t = ctx.currentTime + 0.05;
        for (let i = 0; i <= 12; i++) pluck(t + i * 0.05, i, 0.12 - i * 0.004, -0.6 + i * 0.1);
        glitter(t + 0.15, [[0.3, 1], [1.2, 0]], 0.025, 0, 5500);
      },
      // 4. de homepage staat er: een zacht, warm slotakkoord (E-groot add9) met één kristaltoon
      landing(delay = 0) {
        if (!running()) return;
        const t = ctx.currentTime + delay;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(2000, t + 1.6);
        const b = bus(t, 0, 0.45); lp.connect(b);
        [164.8, 246.9, 370.0, 415.3, 493.9].forEach((f, i) => {
          [-6, 6].forEach((det) => {
            const o = ctx.createOscillator(), e = ctx.createGain();
            o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = det;
            e.gain.setValueAtTime(0, t);
            e.gain.linearRampToValueAtTime(0.018, t + 0.9 + i * 0.08);
            e.gain.setValueAtTime(0.018, t + 1.8);
            e.gain.exponentialRampToValueAtTime(0.0001, t + 4.8);
            o.connect(e); e.connect(lp); o.start(t); o.stop(t + 4.9);
          });
        });
        bell(t + 0.9, note(5), 0.024, 2.8, 0.1, 0.6);
      },
      fadeOut(sec = 0.6) {
        if (!running()) return;
        const t = ctx.currentTime;
        out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + sec);
      },
    };
  })();
  let soundPref = false;
  try { soundPref = localStorage.getItem('anho-geluid') !== '0'; } catch (e) { soundPref = true; }

  // De geluiden volgen de tijdlijn. Wordt het geluid halverwege aangezet, dan sluit het aan waar de intro is.
  let whooshed = false, lightAt = 0, pushT0 = 0, arriveT0 = 0, arrivedCued = false;
  function cueWhoosh() {
    if (!Snd.on || whooshed) return;
    if (state === 'riding' && !ride.paused) { whooshed = true; Snd.whoosh(ride.currentTime, COPY_OUT_V, lightAt); }
    else if (state === 'pushing') {
      whooshed = true;
      const left = Math.max(0.3, PUSH_MS / 1000 - (performance.now() - pushT0) / 1000);
      Snd.whoosh(0, 0, left);
    }
  }
  // model (harpglissando) → de rest van de homepage (slotakkoord); el = seconden sinds aankomst
  function cueArrive(el) {
    if (!Snd.on || arrivedCued) return;
    arrivedCued = true;
    if (el < 1.2) Snd.shimmer();
    Snd.landing(Math.max(0, 2.45 - el));
  }
  // de knop toont de keuze (aan/uit), ook als de browser nog op een eerste klik of tik wacht
  function setSoundUi() {
    soundBtn.setAttribute('aria-pressed', String(soundPref));
    soundBtn.setAttribute('aria-label', soundPref ? 'Geluid uit' : 'Geluid aan');
  }
  // sluit aan bij waar de intro nu is (elk geluid maar één keer)
  function catchUp(fromButton) {
    if (!soundPref || !Snd.on) return;
    if (state === 'portal' || state === 'start') { if (fromButton) Snd.sparkle(); }
    else if (state === 'riding' || state === 'pushing') cueWhoosh();
    else if (state === 'arrived') cueArrive((performance.now() - arriveT0) / 1000);
  }
  function soundOn(fromButton) {
    const p = Snd.enable();
    if (p) p.then((ok) => { if (ok) catchUp(fromButton); });
  }
  soundBtn.addEventListener('click', () => {
    soundPref = !soundPref;
    try { localStorage.setItem('anho-geluid', soundPref ? '1' : '0'); } catch (e) {}
    if (soundPref) { whooshed = false; arrivedCued = false; soundOn(true); }
    else { Snd.disable(); whooshed = true; arrivedCued = true; }   // niet halverwege opnieuw beginnen
    setSoundUi();
  });
  if (!window.AudioContext && !window.webkitAudioContext) soundBtn.hidden = true;
  // Geluid staat standaard aan. Laat de browser het meteen toe, dan klinkt het vanaf de eerste seconde;
  // anders start het bij de eerste klik, tik of toets en sluit het aan waar de intro dan is.
  if (soundPref && !soundBtn.hidden) {
    soundOn(false);
    const evs = ['pointerdown', 'keydown', 'touchend'];
    const first = (e) => {
      evs.forEach((n) => removeEventListener(n, first, true));
      if (e.target && e.target.closest && e.target.closest('.intro-sound')) return;   // de knop regelt het zelf
      if (state === 'done' || Snd.on) return;
      soundOn(false);
    };
    evs.forEach((n) => addEventListener(n, first, true));
  }
  setSoundUi();

  // ---------- Tijdlijn ----------
  let videoOk = false;
  function start() {
    if (state !== 'start') return;
    state = 'portal';
    layout();
    intro.classList.add('is-portal');
    if (ctx) raf = requestAnimationFrame(frame);
    at(T.title * 1000, () => {
      const fontsIn = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      Promise.race([fontsIn, new Promise((r) => setTimeout(r, 700))]).then(() => {
        if (state !== 'portal' && state !== 'riding') return;
        fitTitle();
        requestAnimationFrame(() => { intro.classList.add('is-titled'); Snd.sparkle(); });
      });
    });
    // de rit begint zodra de video vlot kan spelen (vanaf T.go); anders zonder rit naar het licht
    const t0 = performance.now();
    const tryGo = () => {
      if (state !== 'portal') return;
      const el = (performance.now() - t0) / 1000;
      if (videoOk && el >= T.go) { rideStart(); return; }
      if (el >= T.latest) {
        at((T.copyOut - el) * 1000, () => intro.classList.add('copy-out'));
        at((T.noRide - el) * 1000, pushToLight);
        return;
      }
      timers.push(setTimeout(tryGo, 80));
    };
    tryGo();
  }
  // De rit: de video speelt; op desktop schuift de uitsnede mee van de boog naar het midden van de tunnel
  function rideStart() {
    if (state !== 'portal') return;
    state = 'riding';
    const p = ride.play();
    if (p && p.catch) p.catch(() => pushToLight());
    const dur = ride.duration || 6;
    lightAt = dur - PUSH_BEFORE_END + PUSH_MS / 1000;   // videotijd waarop alles licht is
    ride.addEventListener('playing', () => { intro.classList.add('is-riding'); cueWhoosh(); }, { once: true });
    const watch = () => {
      if (state !== 'riding') return;
      const t = ride.currentTime;
      if (!portrait) {
        // volgt de draai van de camera in de video (boog → midden van de tunnel)
        const k = panAt(t);
        ride.style.translate = `${(panFrom * (1 - k)).toFixed(2)}px 0`;
      }
      if (t >= COPY_OUT_V && !intro.classList.contains('copy-out')) intro.classList.add('copy-out');
      if (t > COPY_OUT_V + 0.3 && warp === 0) tweenWarp(0.6, 1600);
      if (t >= dur - PUSH_BEFORE_END) { pushToLight(); return; }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    ride.addEventListener('ended', pushToLight, { once: true });
    at((dur + 4) * 1000, pushToLight);   // vangnet als de video blijft hangen
  }
  // Het licht aan het einde van de tunnel groeit tot het hele beeld
  function pushToLight() {
    if (state !== 'portal' && state !== 'riding') return;
    state = 'pushing';
    pushT0 = performance.now();
    if (!whooshed) cueWhoosh();      // geen rit (video niet klaar): toch een zachte glijklank naar het licht
    intro.classList.add('is-push');
    tweenWarp(0.8, 900);
    const ts = performance.now();
    const step = (now) => {
      if (state !== 'pushing') return;
      const k = clamp((now - ts) / PUSH_MS);
      // het licht zwelt zacht aan (geen flits): groei en dekking volgen allebei een vloeiende curve
      pearlCore.style.transform = `translate(-50%,-50%) scale(${0.06 + ease(k) * 0.94})`;
      pearl.style.opacity = ease(clamp(k / 0.85)).toFixed(3);
      // de video loopt onder het licht door: de meedraai van het beeld ook (anders stopt die in één keer)
      if (!portrait && videoOk) ride.style.translate = `${(panFrom * (1 - panAt(ride.currentTime))).toFixed(2)}px 0`;
      if (k >= 1) { arrive(); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function arrive() {
    if (state === 'arrived' || state === 'leaving' || state === 'done') return;
    state = 'arrived';
    // alles is nu licht: de scrollbalk komt al terug (geen verschuiving meer achteraf) en het model
    // wordt meteen op haar eindplaats gezet; de tekst van de homepage verschijnt mee (eerst de titel)
    splitTitle();
    d.classList.add('intro-landing', 'intro-text', 'intro-model');
    void document.body.offsetWidth;
    placeModel();
    // het licht bedekt nu alles: eigen beeld weg, daarachter staat de echte hero met hetzelfde portaal
    intro.classList.add('is-arrived', 'ride-over');
    d.classList.add('intro-settle');
    tweenWarp(0, 900);
    arriveT0 = performance.now();
    // klanken pas na de zware opbouw van de homepage aanmaken (niet in hetzelfde beeld: geen gemist frame)
    setTimeout(() => { if (state === 'arrived') cueArrive((performance.now() - arriveT0) / 1000); }, 90);
    setTimeout(() => ride.pause(), 400);
    at(HOME_MS, () => leave(false));
    try { localStorage.setItem('anho-intro-gezien', String(Date.now())); } catch (e) {}
  }
  // De titel van de homepage woord voor woord: "Beauty" → "deserves" → "attention." (werkt ook voor FR/EN)
  function splitTitle() {
    const h1 = document.querySelector('.hero h1');
    if (!h1 || h1.dataset.split) return;
    h1.dataset.split = '1';
    let i = 0;
    [...h1.childNodes].forEach((n) => {
      let w = null;
      if (n.nodeType === 3 && n.textContent.trim()) { w = document.createElement('span'); w.textContent = n.textContent; n.replaceWith(w); }
      else if (n.nodeType === 1 && n.tagName !== 'BR') w = n;
      if (w) { w.classList.add('ht-w'); w.style.animationDelay = (0.3 + i * 0.55).toFixed(2) + 's'; i++; }
    });
  }
  // Het model komt precies waar ze in de hero staat (zelfde portaalboog erachter)
  function placeModel() {
    const hm = document.querySelector('.hero-model');
    if (!hm) return;
    d.classList.add('intro-meet');            // even zonder instap-animatie meten
    const r = hm.getBoundingClientRect();
    d.classList.remove('intro-meet');
    if (!r.width) return;
    const cx = r.left + r.width / 2;
    Object.assign(edModel.style, { left: cx + 'px', top: r.top + 'px', bottom: 'auto', height: r.height + 'px' });
  }

  // ---------- Naar de homepage ----------
  function finish() {
    state = 'done';
    cancelAnimationFrame(raf);
    ride.pause();
    behind.forEach((el) => { el.inert = false; });
    d.classList.add('intro-done');
    d.classList.remove('intro-on', 'intro-landing');
    removeEventListener('wheel', onWheel); removeEventListener('touchmove', onTouch);
    removeEventListener('keydown', onKey); removeEventListener('pointermove', onPointer);
    removeEventListener('resize', layout);
    setTimeout(() => intro.remove(), 450);
  }
  function leave(viaKeyboard) {
    if (state === 'leaving' || state === 'done') return;
    timers.forEach(clearTimeout);
    const arrived = state === 'arrived';
    state = 'leaving';
    if (!arrived) {
      Snd.fadeOut(0.6);
      intro.classList.add('is-skipping');
      d.classList.add('intro-settle');
      setTimeout(() => { finish(); if (viaKeyboard) focusTitle(); }, 620);
      return;
    }
    // Het model staat al op haar plek: het is het echte model van de homepage. Alleen de rest van de intro lost op.
    intro.classList.add('is-leaving');
    setTimeout(() => {
      d.classList.remove('intro-landing');
      finish();
      if (viaKeyboard) focusTitle();
    }, 600);
  }
  function focusTitle() {
    const h = document.getElementById('hero-title');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  // ---------- Bediening ----------
  function onWheel(e) {
    if (state === 'leaving') { e.preventDefault(); return; }
    if (Math.abs(e.deltaY) > 4) leave(false);
  }
  let touchY = null;
  addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  function onTouch(e) {
    if (state === 'leaving') { e.preventDefault(); return; }
    if (touchY !== null && Math.abs(e.touches[0].clientY - touchY) > 24) leave(false);
  }
  function onKey(e) {
    if (e.key === 'Escape' || e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && e.target === document.body)) {
      e.preventDefault(); leave(true);
    }
  }
  skip.addEventListener('click', (e) => leave(e.detail === 0));
  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('touchmove', onTouch, { passive: false });
  addEventListener('keydown', onKey);
  addEventListener('pointermove', onPointer, { passive: true });
  addEventListener('resize', layout);
  scrollTo(0, 0);

  // Start zodra het portaalbeeld er is. De video laadt terwijl de tekst er staat; is hij bij vertrek
  // niet klaar om vlot af te spelen, dan gaat de intro zonder rit rustig naar het licht.
  if (!lite) {
    if (ride.readyState >= 4) videoOk = true;
    else ride.addEventListener('canplaythrough', () => { videoOk = true; }, { once: true });
  }
  const decode = (img) => (img && img.decode ? img.decode().catch(() => {}) : Promise.resolve());
  Promise.race([decode(portalImg), new Promise((r) => setTimeout(r, 1500))]).then(start);
})();
