/* Voorstel — aanvullingen op de homepage (na script.js). Zie homepage.css. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 1. Haarrand: de fijne lokken nemen de kleur van het haar aan ----------
  // De halfdoorzichtige randpixels van de uitsnede dragen nog de lichtgrijze kleur van de oude
  // fotoachtergrond; daardoor ogen losse lokken grijs en uitgewassen voor het portaal. Hier krijgen
  // alleen die randpixels in het haar de kleur van het haar ernaast. Doorzichtigheid, gezicht, huid,
  // nagels en oorbel blijven exact zoals ze zijn; het originele bestand wordt niet aangepast.
  // Het rekenwerk gebeurt in een worker, zodat de intro er niet van hapert.
  function zuiver(d, W, H) {
    const SOLID = 235, N = W * H, RINGS = 48, YMAX = Math.round(H * 0.64);
    const known = new Uint8Array(N), mark = new Uint8Array(N), F = new Float32Array(N * 3);
    let ring = [];
    for (let i = 0; i < N; i++) if (d[i * 4 + 3] >= SOLID) { known[i] = 1; F[i * 3] = d[i * 4]; F[i * 3 + 1] = d[i * 4 + 1]; F[i * 3 + 2] = d[i * 4 + 2]; }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (known[i] && (!known[i - 1] || !known[i + 1] || !known[i - W] || !known[i + W])) ring.push(i);
    }
    // de kleur van de rand van het haar ring per ring naar buiten dragen
    for (let r = 0; r < RINGS && ring.length; r++) {
      const next = [];
      for (const i of ring) {
        const x = i % W, y = (i - x) / W;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx;
          if (!known[j] && !mark[j]) { mark[j] = 1; next.push(j); }
        }
      }
      for (const j of next) {
        const x = j % W, y = (j - x) / W; let s0 = 0, s1 = 0, s2 = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const k = yy * W + xx;
          if (known[k]) { s0 += F[k * 3]; s1 += F[k * 3 + 1]; s2 += F[k * 3 + 2]; n++; }
        }
        if (n) { F[j * 3] = s0 / n; F[j * 3 + 1] = s1 / n; F[j * 3 + 2] = s2 / n; }
      }
      for (const j of next) known[j] = 1;
      ring = next;
    }
    // alleen halfdoorzichtige pixels in het bovenste deel, en alleen waar het haar ernaast donker is
    for (let y = 0; y < YMAX; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = d[i * 4 + 3];
      if (a === 0 || a >= SOLID || !known[i]) continue;
      const lum = F[i * 3] * 0.3 + F[i * 3 + 1] * 0.59 + F[i * 3 + 2] * 0.11;
      const w = Math.max(0, Math.min(1, (115 - lum) / 45)) * 0.92;
      if (w > 0) for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(d[i * 4 + c] * (1 - w) + F[i * 3 + c] * w);
    }
  }
  const modelImg = document.querySelector('.hero-model img');
  // Veiligheid: het model mag nooit verdwijnen. Het nieuwe beeld wordt alleen gebruikt als het even
  // zichtbaar is als het origineel (Safari leverde in een worker soms een leeg, doorzichtig beeld op).
  function dekking(src) {
    const c = document.createElement('canvas'); c.width = 74; c.height = 120;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, 74, 120);
    const d = g.getImageData(0, 0, 74, 120).data; let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
    return n;
  }
  function haarZuiveren() {
    const W = modelImg.naturalWidth, H = modelImg.naturalHeight;
    let id, ref;
    try {
      ref = dekking(modelImg);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(modelImg, 0, 0);
      id = g.getImageData(0, 0, W, H);
    } catch (e) { return; }
    if (ref < 1500) return;   // het origineel is (nog) niet goed leesbaar: niets aanraken
    const zet = (blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob), n = new Image();
      n.src = url;
      n.decode().then(() => {
        if (dekking(n) >= ref * 0.97) modelImg.src = url;
        else URL.revokeObjectURL(url);
      }).catch(() => URL.revokeObjectURL(url));
    };
    // op deze computer coderen (geen worker of geen OffscreenCanvas)
    const lokaal = (data) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      c.getContext('2d').putImageData(new ImageData(data, W, H), 0, 0);
      c.toBlob(zet, 'image/png');
    };
    if (window.Worker) {
      // de pixels zelf gaan naar de worker (geen ImageBitmap); de worker rekent en maakt er een png van
      const code = zuiver.toString() + '\nonmessage = async (e) => { const { buf, W, H } = e.data, d = new Uint8ClampedArray(buf);' +
        ' zuiver(d, W, H);' +
        ' if (typeof OffscreenCanvas === "undefined") { postMessage({ buf: d.buffer }, [d.buffer]); return; }' +
        ' try { const c = new OffscreenCanvas(W, H); c.getContext("2d").putImageData(new ImageData(d, W, H), 0, 0);' +
        ' postMessage({ blob: await c.convertToBlob({ type: "image/png" }) }); } catch (err) { postMessage({ buf: d.buffer }, [d.buffer]); } };';
      const wurl = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      let w;
      try { w = new Worker(wurl); } catch (e) { URL.revokeObjectURL(wurl); return; }
      w.onmessage = (e) => {
        w.terminate(); URL.revokeObjectURL(wurl);
        if (e.data.blob) zet(e.data.blob); else if (e.data.buf) lokaal(new Uint8ClampedArray(e.data.buf));
      };
      w.onerror = () => { w.terminate(); URL.revokeObjectURL(wurl); };
      w.postMessage({ buf: id.data.buffer, W, H }, [id.data.buffer]);
    } else {
      zuiver(id.data, W, H);
      lokaal(id.data);
    }
  }
  if (modelImg) {
    if (modelImg.complete && modelImg.naturalWidth) haarZuiveren();
    else modelImg.addEventListener('load', haarZuiveren, { once: true });
  }

  // ---------- 2. Behandelingen: crystal-galerij ----------
  const section = document.querySelector('.treatments');
  const grid = section && section.querySelector('.arch-grid');
  if (!grid) return;
  section.classList.add('tg');
  const portal = document.createElement('span');
  portal.className = 'tg-portal'; portal.setAttribute('aria-hidden', 'true');
  grid.appendChild(portal);
  const cards = [...grid.querySelectorAll('.arch')];
  if (reduce || !('IntersectionObserver' in window)) {
    grid.classList.add('tg-live');
    cards.forEach((c) => c.classList.add('tg-in', 'tg-done'));
    return;
  }

  // Elke kaart vertrekt uit de diepte, iets naar het midden van het raster toe (waar het portaal is)
  function aim() {
    const g = grid.getBoundingClientRect(), gx = g.left + g.width / 2;
    cards.forEach((c) => {
      if (c.classList.contains('tg-in')) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty('--tx', ((gx - (r.left + r.width / 2)) * 0.35).toFixed(0) + 'px');
    });
  }
  aim();
  addEventListener('resize', aim);

  // Kaarten die samen in beeld komen, landen kort na elkaar (van links naar rechts)
  let batch = [], timer = 0;
  function land() {
    timer = 0;
    grid.classList.add('tg-live');
    batch.sort((a, b) => cards.indexOf(a) - cards.indexOf(b)).forEach((c, i) => {
      c.style.setProperty('--d', (0.12 + i * 0.14).toFixed(2) + 's');
      c.classList.add('tg-in');
      setTimeout(() => { c.classList.add('tg-done'); c.style.removeProperty('--d'); }, 2300 + i * 140);
    });
    batch = [];
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      batch.push(e.target);
      if (!timer) timer = setTimeout(land, 60);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  cards.forEach((c) => io.observe(c));
})();
