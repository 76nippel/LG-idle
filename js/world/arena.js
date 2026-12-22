// STADION: eigene Pixel-Arena für Wettkämpfe. Spielt ein vorher berechnetes Rennergebnis animiert ab
// (Taktik, Ermüdung, Positionskämpfe), danach Ergebnistabelle, Bestzeiten, Rekorde und Belohnungen.
(function () {
  'use strict';
  const K = LG.comp, D = LG.disciplines, LV = LG.compLevels, SP = LG.sprites;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Grundriss (Querformat; im Hochformat wird um 90° gedreht)
  const AW = 460, AH = 280, cx = 230, cy = 140, HL = 80, RIN = 60, LANE = 5, LANES = 6, ROUT = RIN + LANE * LANES;
  const laneR = off => RIN + LANE / 2 + off * LANE;
  const loopLen = r => 4 * HL + 2 * Math.PI * r;
  const FIN = 2 * HL;   // Ziellinie: Ende der Zielgeraden (unten)

  // Punkt auf dem Oval: p = Weg ab Beginn der Zielgeraden, gegen den Uhrzeigersinn
  function ovalPos(p, r) {
    const L = loopLen(r); p = ((p % L) + L) % L;
    const S = 2 * HL, C = Math.PI * r;
    if (p < S) return { x: cx - HL + p, y: cy + r, a: 0 };
    p -= S; if (p < C) { const t = p / r; return { x: cx + HL + r * Math.sin(t), y: cy + r * Math.cos(t), a: -t }; }
    p -= C; if (p < S) return { x: cx + HL - p, y: cy - r, a: Math.PI };
    p -= S; const t = p / r; return { x: cx - HL - r * Math.sin(t), y: cy - r * Math.cos(t), a: Math.PI - t };
  }
  // Abstand eines Punkts zum Oval-Mittelstreifen (für das Zeichnen der Flächen)
  function ovalDist(x, y) {
    const dx = Math.max(0, Math.abs(x - cx) - HL);
    return Math.hypot(dx, y - cy);
  }

  const SURF = {
    track:  { name: 'Bahn',   track: '#b4553f', dark: '#9a4535', line: '#f3ecdf', infield: ['#5d8f3f', '#548436'], loop: 400 },
    indoor: { name: 'Halle',  track: '#3f6fae', dark: '#345e95', line: '#f3ecdf', infield: ['#c9a466', '#bf9a5d'], loop: 400 },
    road:   { name: 'Straße', track: '#5a5c61', dark: '#4c4e53', line: '#f1e9a8', infield: ['#5d8f3f', '#548436'], loop: 1000 },
    cross:  { name: 'Cross',  track: '#7b5c3c', dark: '#6a4e33', line: '#e7d9b8', infield: ['#4f7f35', '#45722e'], loop: 1000 }
  };
  const surfOf = (dist, ev) => (ev.indoor ? 'indoor' : D[dist].surf);

  // ---------- Strecke für Straße und Cross: kurvige Runde durch Stadt bzw. Gelände ----------
  const CW = 800, CH = 560, PW = { road: 24, cross: 20 };
  const courses = {};
  function hashStr(s) { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
  function buildCourse(sk, name) {
    const key = sk + '|' + name; if (courses[key]) return courses[key];
    const r = LG.map.mulberry(hashStr(key)), n = sk === 'road' ? 8 : 11, ctrl = [];
    for (let i = 0; i < n; i++) {   // sternförmige Kontrollpunkte -> Runde ohne Überschneidung
      const t = (i + (r() - 0.5) * 0.35) / n * Math.PI * 2, k = 0.62 + r() * 0.38;
      ctrl.push([CW / 2 + Math.cos(t) * (CW / 2 - 70) * k, CH / 2 + Math.sin(t) * (CH / 2 - 60) * k]);
    }
    const raw = [];
    for (let i = 0; i < n; i++) {   // Catmull-Rom
      const [p0, p1, p2, p3] = [ctrl[(i + n - 1) % n], ctrl[i], ctrl[(i + 1) % n], ctrl[(i + 2) % n]];
      for (let s = 0; s < 40; s++) {
        const t = s / 40, t2 = t * t, t3 = t2 * t;
        raw.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    const pts = [];   // gleichmäßig je 1 Einheit
    let acc = 0;
    for (let i = 0; i < raw.length; i++) {
      const a = raw[i], b = raw[(i + 1) % raw.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      while (acc <= l) { pts.push({ x: a[0] + (b[0] - a[0]) * acc / l, y: a[1] + (b[1] - a[1]) * acc / l, a: ang }); acc += 1; }
      acc -= l;
    }
    const L = pts.length, near = (x, y, d) => { for (let i = 0; i < L; i += 3) if (Math.hypot(pts[i].x - x, pts[i].y - y) < d) return true; return false; };
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const c = cv.getContext('2d'), img = c.createImageData(CW, CH), d = img.data;
    const base = sk === 'road' ? [93, 143, 63] : [79, 127, 53];
    for (let i = 0; i < CW * CH; i++) { const v = r() < 0.1 ? -9 : r() < 0.05 ? 7 : 0; d[i * 4] = base[0] + v; d[i * 4 + 1] = base[1] + v; d[i * 4 + 2] = base[2] + v; d[i * 4 + 3] = 255; }
    c.putImageData(img, 0, 0);
    const stroke = (w, col, dash) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.lineWidth = w; c.strokeStyle = col; c.lineJoin = c.lineCap = 'round'; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); };
    const side = (off, f) => { for (let i = 0; i < L; i += 2) { const p = pts[i], nx = -Math.sin(p.a), ny = Math.cos(p.a); f(p.x + nx * off, p.y + ny * off, i, p); } };
    const free = [];   // Plätze neben der Strecke für Häuser/Bäume
    for (let i = 0; i < 260; i++) { const x = 8 + r() * (CW - 16), y = 8 + r() * (CH - 16); if (!near(x, y, sk === 'road' ? 34 : 24)) free.push([Math.round(x), Math.round(y)]); }
    if (sk === 'road') {
      stroke(PW.road + 12, '#b9b1a2'); stroke(PW.road + 2, '#8d877c'); stroke(PW.road, '#5a5c61');
      for (let i = 0; i < 2500; i++) { const p = pts[Math.floor(r() * L)]; c.fillStyle = r() < 0.5 ? '#4c4e53' : '#66686d'; c.fillRect(Math.round(p.x + (r() - 0.5) * PW.road), Math.round(p.y + (r() - 0.5) * PW.road), 1, 1); }
      stroke(1, '#f1e9a8', [5, 5]);
      const roofs = ['#b8574a', '#a04a3a', '#6f6a60', '#8a5a3c', '#5a6f86'], walls = ['#e8dcc4', '#d9cbb0', '#f3ecdf', '#cdb99a'];
      const houses = [];
      for (const [x, y] of free) {
        if (houses.some(([hx, hy, hw, hh]) => x > hx - 8 && x < hx + hw + 8 && y > hy - 8 && y < hy + hh + 8)) continue;
        if (r() < 0.55) {   // Haus mit Dach
          const w = 14 + Math.floor(r() * 14), h = 12 + Math.floor(r() * 10);
          if (near(x + w / 2, y + h / 2, 22 + Math.max(w, h) / 2) || houses.some(([hx, hy, hw, hh]) => x < hx + hw + 4 && x + w + 4 > hx && y < hy + hh + 4 && y + h + 4 > hy)) continue;
          houses.push([x, y, w, h]);
          c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 3, y + 3, w, h);
          c.fillStyle = walls[Math.floor(r() * 4)]; c.fillRect(x, y, w, h);
          c.fillStyle = roofs[Math.floor(r() * 5)]; c.fillRect(x, y, w, Math.ceil(h * 0.6));
          c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, y + Math.ceil(h * 0.3), w, 1);
        } else tree(c, x, y, r);
      }
    } else {
      for (let i = 0; i < 5; i++) { const [x, y] = free[Math.floor(r() * free.length)] || [60, 60]; c.fillStyle = 'rgba(40,70,25,.35)'; c.beginPath(); c.ellipse(x, y, 30 + r() * 30, 18 + r() * 18, r() * 3, 0, 7); c.fill(); }   // Hügel
      const pond = free.find(([x, y]) => !near(x, y, 55));
      if (pond) { c.fillStyle = '#3f6f8f'; c.beginPath(); c.ellipse(pond[0], pond[1], 26, 15, 0.3, 0, 7); c.fill(); c.fillStyle = '#5b8fb0'; c.fillRect(pond[0] - 10, pond[1] - 4, 8, 1); }
      stroke(PW.cross + 4, '#5c4128'); stroke(PW.cross, '#7b5c3c');
      for (let i = 0; i < 3000; i++) { const p = pts[Math.floor(r() * L)]; c.fillStyle = r() < 0.5 ? '#6a4e33' : '#8d6c48'; c.fillRect(Math.round(p.x + (r() - 0.5) * PW.cross), Math.round(p.y + (r() - 0.5) * PW.cross), 1, 1); }
      for (const off of [-PW.cross / 2 - 4, PW.cross / 2 + 4]) side(off, (x, y, i) => { c.fillStyle = (i >> 2) & 1 ? '#d8372f' : '#f3ecdf'; c.fillRect(Math.round(x), Math.round(y), 1, 1); });
      for (const [x, y] of free) if (r() < 0.7) tree(c, x, y, r); else if (!near(x, y, 20)) { c.fillStyle = '#d7b35a'; c.fillRect(x, y, 8, 5); c.fillStyle = '#b8933f'; c.fillRect(x, y + 4, 8, 1); }
    }
    // Start/Ziel: Schachbrettlinie und Zielbogen quer zur Strecke
    const f = pts[0], nx = -Math.sin(f.a), ny = Math.cos(f.a), hw = PW[sk] / 2 + 3;
    for (let k = -hw; k <= hw; k++) for (let j = 0; j < 2; j++) { c.fillStyle = (k + j) & 1 ? '#1f1d1a' : '#ffffff'; c.fillRect(Math.round(f.x + nx * k + Math.cos(f.a) * j), Math.round(f.y + ny * k + Math.sin(f.a) * j), 1, 1); }
    for (const s of [-1, 1]) { c.fillStyle = '#3a3631'; c.fillRect(Math.round(f.x + nx * (hw + 2) * s) - 1, Math.round(f.y + ny * (hw + 2) * s) - 1, 3, 3); }
    c.strokeStyle = '#c43c2e'; c.lineWidth = 3; c.beginPath(); c.moveTo(f.x - nx * (hw + 2) - Math.cos(f.a) * 3, f.y - ny * (hw + 2) - Math.sin(f.a) * 3); c.lineTo(f.x + nx * (hw + 2) - Math.cos(f.a) * 3, f.y + ny * (hw + 2) - Math.sin(f.a) * 3); c.stroke();
    // Zuschauer:innen am Rand, dicht am Ziel
    const cols = ['#c43c2e', '#2f6fb3', '#e2b23c', '#f3ecdf', '#2f8f5b', '#7d4bb0', '#1f1d1a', '#e0703a'], fans = [];
    for (const s of [-1, 1]) side(s * (PW[sk] / 2 + (sk === 'road' ? 9 : 7)), (x, y, i) => {
      const dz = Math.min(i, L - i);
      if (r() < (dz < 60 ? 0.9 : 0.12)) for (let q = 0; q < (dz < 60 ? 2 : 1); q++) fans.push({ x: Math.round(x + (r() - 0.5) * 3 + -Math.sin(pts[i].a) * s * q * 3), y: Math.round(y + (r() - 0.5) * 3 + Math.cos(pts[i].a) * s * q * 3), c: cols[Math.floor(r() * cols.length)], ph: r() * 6.28, fan: r() < 0.08 });
    });
    return (courses[key] = { cv, pts, L, fans });
  }
  function tree(c, x, y, r) {
    const s = 5 + Math.floor(r() * 4);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x + 2, y + 2, s, 0, 7); c.fill();
    c.fillStyle = '#2f5a24'; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill();
    c.fillStyle = '#3f7a2f'; c.beginPath(); c.arc(x - s / 3, y - s / 3, s / 2, 0, 7); c.fill();
  }

  // ---------- statisches Stadionbild ----------
  const statics = {};
  function buildStatic(sk) {
    if (statics[sk]) return statics[sk];
    const S = SURF[sk], cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
    const c = cv.getContext('2d'), img = c.createImageData(AW, AH), d = img.data, r = LG.map.mulberry(7);
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const put = (x, y, col) => { const i = (y * AW + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; };
    const tr = hex(S.track), trd = hex(S.dark), inf = S.infield.map(hex), ln = hex(S.line);
    const outer = sk === 'indoor' ? hex('#2a2a33') : sk === 'cross' ? hex('#4a7a31') : hex('#6f6a60');
    for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
      const od = ovalDist(x + 0.5, y + 0.5);
      let col;
      if (od < RIN) col = inf[Math.floor((x - cx + 400) / 12) & 1];                  // Rasen mit Mähstreifen
      else if (od < ROUT) {
        col = r() < 0.12 ? trd : tr;
        if (sk === 'track' || sk === 'indoor') { const k = (od - RIN) % LANE; if (od - RIN > 0.6 && k < 0.6) col = ln; }   // Bahnlinien
        if (sk === 'cross' && r() < 0.06) col = hex('#5c4128');
      } else if (od < ROUT + 3) col = sk === 'cross' ? hex('#3f6a29') : hex('#e9e2d2');   // Bande
      else col = r() < 0.08 ? outer.map(v => v - 8) : outer;
      put(x, y, col);
    }
    c.putImageData(img, 0, 0);
    // Tribünen oben und unten
    for (const [y0, dir] of [[0, 1], [AH - 42, -1]]) {
      c.fillStyle = sk === 'indoor' ? '#3a3a46' : '#8a8478'; c.fillRect(24, y0, AW - 48, 42);
      for (let k = 0; k < 9; k++) { c.fillStyle = k % 2 ? '#7a7469' : '#948e82'; c.fillRect(24, y0 + (dir > 0 ? k * 4 + 4 : 38 - k * 4 - 4), AW - 48, 2); }
      c.fillStyle = '#3a3631'; c.fillRect(24, dir > 0 ? y0 + 40 : y0, AW - 48, 2);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(24, dir > 0 ? y0 : y0 + 39, AW - 48, 3);   // Dachschatten
    }
    // Werbebanden
    const ads = ['#c43c2e', '#2f6fb3', '#e2b23c', '#2f8f5b'];
    for (let x = 30, i = 0; x < AW - 40; x += 34, i++) { c.fillStyle = ads[i % 4]; c.fillRect(x, 43, 30, 3); c.fillRect(x, AH - 46, 30, 3); }
    // Ziellinie (Schachbrett) und Bahnnummern
    for (let k = 0; k < (ROUT - RIN); k++) { c.fillStyle = k % 2 ? '#1f1d1a' : '#ffffff'; c.fillRect(cx + HL, cy + RIN + k, 1, 1); c.fillStyle = k % 2 ? '#ffffff' : '#1f1d1a'; c.fillRect(cx + HL + 1, cy + RIN + k, 1, 1); }
    if (sk === 'track' || sk === 'indoor') {
      const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111'];
      for (let l = 0; l < LANES; l++) { const g = DIG[l + 1]; for (let i = 0; i < 15; i++) if (g[i] === '1') { c.fillStyle = '#f3ecdf'; c.fillRect(cx + HL + 4 + (i % 3), cy + RIN + l * LANE + 1 + Math.floor(i / 3) * 0.6, 1, 1); } }
      c.fillStyle = '#f3ecdf'; c.fillRect(cx - HL, cy + RIN, 1, ROUT - RIN);   // 200-m-Start
    }
    if (sk === 'cross') {   // Absperrband und Strohballen
      for (let t = 0; t < 1; t += 0.008) for (const rr of [RIN - 1, ROUT + 1]) { const p = ovalPos(t * loopLen(rr), rr); c.fillStyle = (Math.round(t * 125) & 1) ? '#d8372f' : '#f3ecdf'; c.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
      for (const [x, y] of [[cx - 30, cy - 10], [cx + 20, cy + 6], [cx - 5, cy - 30]]) { c.fillStyle = '#d7b35a'; c.fillRect(x, y, 8, 5); c.fillStyle = '#b8933f'; c.fillRect(x, y + 4, 8, 1); }
    }
    if (sk === 'road') {   // Mittellinie
      for (let t = 0; t < loopLen(RIN + 15); t += 8) { const p = ovalPos(t, RIN + 15); c.fillStyle = '#f1e9a8'; c.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); }
    }
    // Flutlichtmasten
    for (const [x, y] of [[14, 52], [AW - 20, 52], [14, AH - 60], [AW - 20, AH - 60]]) {
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + 2, y + 2, 6, 6);
      c.fillStyle = '#4a4740'; c.fillRect(x, y, 6, 6); c.fillStyle = '#fff6c8'; c.fillRect(x + 1, y + 1, 4, 2);
    }
    // Anzeigetafel-Gehäuse (Inhalt wird jede Frame aufrecht gezeichnet)
    c.fillStyle = '#3a3631'; c.fillRect(3, cy - 26, 46, 52);
    statics[sk] = cv;
    return cv;
  }

  // Zuschauer:innen (bewegen sich je nach Spannung)
  let crowd = [];
  function buildCrowd(sk) {
    const r = LG.map.mulberry(11), cols = ['#c43c2e', '#2f6fb3', '#e2b23c', '#f3ecdf', '#2f8f5b', '#7d4bb0', '#1f1d1a', '#e0703a'];
    crowd = [];
    const full = sk === 'cross' || sk === 'road' ? 0.45 : 0.8;
    for (const [y0, dir] of [[4, 1], [AH - 40, 1]]) for (let row = 0; row < 8; row++) for (let x = 27; x < AW - 28; x += 3) {
      if (r() > full) continue;
      crowd.push({ x: x + (row & 1), y: y0 + row * 4 + (dir > 0 ? 0 : 0), c: cols[Math.floor(r() * cols.length)], ph: r() * 6.28, fan: r() < 0.06 });
    }
  }

  // ---------- Rennen abspielen ----------
  // Lauf-Profile: Anteil der Strecke g(x) nach Anteil der eigenen Laufzeit x (monoton, g(1)=1)
  function prog(t, row) {
    const x = Math.max(0, Math.min(1, t / row.time));
    if (row.tactic === 'Tempo') { const a = row.end >= 8.5 ? 0.04 : 0.1; return (1 + a) * x - a * x * x; }   // schnell los, schwache Ausdauer = stärkerer Einbruch
    if (row.tactic === 'Endspurt') return 0.94 * x + 0.06 * Math.pow(x, 6);
    return 0.985 * x + 0.015 * x * x;
  }
  let R = null;   // laufendes Rennen
  const A = LG.arena = { open: false };

  // ---------- Timing-Leiste: oben und unten rot, dann gelb, in der Mitte grün. Tippen stoppt den Balken ----------
  let TM = null;
  const QUAL = { blue: 'IDEAL!', green: 'PERFEKT!', yellow: 'GUT', red: 'DANEBEN' };
  function timing(label, men, cb) {
    TM = { label, t: 0, cb, b: 0.05 + 0.002 * (men || 5), g: 0.08 + 0.008 * (men || 5), y: 0.45, per: 1.5 };   // b = kleiner blauer Idealbereich (Philipp)
    const el = $('atime'); el.hidden = false; el.className = ''; el.querySelector('b').textContent = label; el.querySelector('em').textContent = 'Tippen!';
    for (const k of ['b', 'g', 'y']) el.style.setProperty('--' + k, (TM[k] * 50).toFixed(2) + '%');   // x ∈ [-1, 1] liegt auf der halben Balkenhöhe
  }
  const tmPos = () => { const u = (TM.t / TM.per) % 1; return u < 0.5 ? -1 + 4 * u : 3 - 4 * u; };   // -1 (oben) … 1 (unten)
  function tmResolve(forced) {
    if (!TM) return;
    const x = tmPos(), q = forced || (Math.abs(x) < TM.b ? 'blue' : Math.abs(x) < TM.g ? 'green' : Math.abs(x) < TM.y ? 'yellow' : 'red'), cb = TM.cb, el = $('atime');
    TM = null;
    el.querySelector('em').textContent = forced ? 'zu langsam' : q === 'red' ? (x < 0 ? 'ZU FRÜH!' : 'ZU SPÄT!') : QUAL[q];
    el.className = 'q-' + q; LG.audio.sfx(q === 'blue' || q === 'green' ? 'roar' : 'finish'); if (q === 'blue') LG.audio.sfx('fanfare');
    setTimeout(() => { if (!TM) { el.hidden = true; el.className = ''; } }, 650);
    cb(q);
  }
  function tmTick(dt) {
    if (!TM) return;
    TM.t += dt;
    $('atime').style.setProperty('--p', ((tmPos() + 1) * 50).toFixed(2) + '%');
    if (TM.t > 6) tmResolve('yellow');   // nicht getippt: wird als „gut“ gewertet
  }
  // Live-Wettkampf: erst ansehen und timen, dann mit den Timing-Ergebnissen speichern
  A.live = function (st, ev, dist, ids) {
    const rows = K.simulate(st, ev, dist, ids), night = !ev.indoor && LG.weather.night();
    A.play({ key: ev.id + '|' + dist, ev: { id: ev.id, name: ev.name, lvl: ev.lvl, city: ev.city, date: ev.date, champ: ev.champ, indoor: ev.indoor, season: ev.season, time: ev.time }, dist, rows, wx: ev.indoor ? null : LG.weather.now(), night, pbs: [], quals: [], records: [], trophies: [], cash: 0, meters: 0, xp: 0, prestige: 0, live: true }, { st, ev, ids, over: {} });
  };
  function commit() {
    const L = R && R.live; if (!L || L.done) return;
    L.done = true;
    if (R.field) for (const rn of R.runners) if (rn.row.own) {   // nicht getimte Versuche zählen als „gut“
      R.seq.filter(q => q.rn === rn && q.mark === undefined).forEach(q => { q.mark = ownMark(rn, 'yellow'); });
      const v = R.seq.filter(q => q.rn === rn && q.mark).map(q => q.mark);
      L.over[rn.row.id] = v.length ? { mark: Math.max(...v) } : { nm: true };
    }
    const res = K.run(L.st, L.ev, R.dist, L.ids, L.over);
    if (!res) { LG.ui.toast('Ergebnis konnte nicht gespeichert werden.'); return; }
    LG.store.save(L.st); LG.ui.hud(true);
    for (const rn of R.runners) rn.row = res.rows.find(x => (rn.row.own ? x.id === rn.row.id : !x.own && x.name === rn.row.name)) || rn.row;
    R.res = res;
  }
  let vw = 0, vh = 0, dpr = 1, rot = false, cam = { x: cx, y: cy, z: 1 }, near = false, speed = 1, confetti = [], rankT = 0, cz = 1;
  const cv = () => $('acv');

  A.play = function (res, live) {
    TM = null; $('atime').hidden = true;
    if (LG.isField(res.dist)) { playField(res); R.live = live || null; return; }
    const ev = res.ev, dist = res.dist, sk = surfOf(dist, ev), m = D[dist].m, lanes = m <= 400, n = res.rows.length;
    const co = sk === 'road' || sk === 'cross' ? buildCourse(sk, ev.name) : null;
    if (co) crowd = co.fans; else { buildStatic(sk); buildCrowd(sk); }
    const r = LG.map.mulberry(5);
    const runners = res.rows.map((row, i) => {
      const own = row.own && LG.memberById[row.id], mem = own ? K.gearLook(LG.game.st, own, sk) : SP.npcMember(LG.map.mulberry(row.name.length * 977 + row.name.charCodeAt(0) * 31 + row.name.charCodeAt(1)));
      if (!own) mem.shirt = row.rival ? '#8b1d1d' : clubColor(row.club);
      const o0 = lanes ? i * (LANES - 0.6) / Math.max(1, n - 1) : (i % LANES) * 0.8;   // Sprint: jede:r bleibt auf der eigenen Bahn
      return { row, mem, fin: false, at: SP.atlas(mem), off: o0, off0: o0, d: 0, wob: r() * 6, frame: 0, fp: 0, R: own ? LG.rarityOf(own) : row.own ? LG.rarities.common : null };
    });
    const durReal = m < 800 ? 6 + 2.5 * Math.log2(m / 50) : 9 + 3.5 * Math.log2(m / 800);   // Langstrecke kompakt, der Schluss läuft langsamer
    R = { res, ev, dist, sk, m, lanes, loop: SURF[sk].loop, runners, t: -3, k: res.rows[0].time / durReal, end: res.rows[res.rows.length - 1].time, shown: false, course: co, close: res.rows.length > 1 && res.rows[1].time - res.rows[0].time < (lanes ? 0.05 : 1), finCam: false, finDone: false, finHold: 0, flash: 0, slow: 1, evening: res.night || ev.time && parseInt(ev.time, 10) >= 18 };
    R.startP = FIN / loopLen(laneR(0)) * R.loop - m;   // Start so legen, dass das Ziel auf der Ziellinie liegt
    R.hurdles = hurdlesOf(D[dist].hurdles, m, R.startP);
    R.live = live || null; R.kickZone = lanes ? 0 : Math.min(400, Math.max(150, m * 0.12));
    for (const rn of runners) rn.base = rn.row.time;
    if (R.live && lanes) {   // Sprint: Start timen, eine Leiste je eigener Person
      R.hold = true;
      const own = runners.filter(rn => rn.row.own), next = i => {
        if (!R || !R.hold) return;
        if (i >= own.length) { R.hold = false; return; }
        const rn = own[i]; timing('Start · ' + rn.row.name, LG.memberById[rn.row.id].stats.men, q => { setDP(rn, { blue: 3, green: 1.5, yellow: 0, red: -2.5 }[q]); setTimeout(() => next(i + 1), 500); });
      };
      setTimeout(() => next(0), 600);
    }
    speed = 1; near = false; confetti = [];
    $('alvl').textContent = `${LV[ev.lvl].name} · ${ev.city}${ev.indoor ? ' · Halle' : ''}${res.wx ? ' · ' + LG.weather.types[res.wx].name : ''}${res.night ? ' · Flutlicht' : ''}`;
    $('aname').textContent = `${ev.name} – ${D[dist].name}`;
    $('ares').hidden = true; $('ares').innerHTML = ''; $('arank').hidden = false; $('anext').hidden = true;
    $('arena').hidden = false; A.open = true;
    setSpeedBtns(); resize();
    if (co) { cz = courseZ(); const p = posOf(runners[0]); cam = { x: p.x, y: p.y, z: cz }; setSpeedBtns(); }
    LG.ui.close(); LG.audio.scene('race');
  };
  A.close = function () {
    if (R) commit();
    TM = null; $('atime').hidden = true;
    A.open = false; R = null; $('arena').hidden = true; LG.audio.scene('lobby');
  };
  // Hürden-Positionen (Meter ab Start). Hindernis: 4 Balken je Runde an festen Stellen der Bahn
  function hurdlesOf(kind, m, startP) {
    const out = [];
    if (kind === '110') for (let i = 0; i < 10; i++) out.push(13.72 + i * 9.14);
    else if (kind === '400') for (let i = 0; i < 10; i++) out.push(45 + i * 35);
    else if (kind === 'steeple') for (const q of [70, 170, 270, 370]) for (let d = ((q - startP) % 400 + 400) % 400; d < m - 8; d += 400) if (d > 8) out.push(d);
    return out;
  }
  function clubColor(club) { let h = 0; for (const ch of club) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ['#d9d4c7', '#6c8fb5', '#b8574a', '#e3c35a', '#5d7d58', '#8b6aa8', '#2d3a4f', '#cf7c48', '#3a8fa0', '#a04a6a'][h % 10]; }

  function resize() {
    const c = cv(); dpr = Math.min(window.devicePixelRatio || 1, 3); vw = c.clientWidth || innerWidth; vh = c.clientHeight || innerHeight;
    c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr);
    rot = vh > vw * 1.1 && !(R && (R.course || R.field));
  }
  const courseZ = () => Math.max(2, Math.min(vw, vh) / 190);
  const fitZ = () => Math.min(vw / CW, (vh - 70) / CH);   // ganze Strecke sichtbar
  const setCz = z => { cz = Math.max(fitZ(), Math.min(courseZ() * 3, z)); setSpeedBtns(); };
  const closeView = () => (R && R.finCam) || (R && R.course ? cz > courseZ() * 1.4 : near);
  const baseZ = () => (rot ? Math.min(vw / AH, (vh - 120) / AW) : Math.min(vw / AW, (vh - 70) / AH));
  function l2s(x, y) {
    let u = (x - cam.x) * cam.z, v = (y - cam.y) * cam.z;
    if (rot) [u, v] = [-v, u];
    return { x: vw / 2 + u, y: vh / 2 + v + (rot ? 20 : 18) };
  }

  function posOf(rn) {
    if (R.course) {   // Weg ab Ziel auf der Runde, seitlicher Versatz quer zur Laufrichtung
      const co = R.course, u = ((((rn.d - R.m) / R.loop) % 1 + 1) % 1) * co.L, i = Math.floor(u), p = co.pts[i % co.L], q = co.pts[(i + 1) % co.L], f = u - i, o = (rn.off - 2) * 3;
      return { x: p.x + (q.x - p.x) * f - Math.sin(p.a) * o, y: p.y + (q.y - p.y) * f + Math.cos(p.a) * o, a: p.a };
    }
    const lapP = ((R.startP + rn.d) / R.loop) * loopLen(laneR(rn.off));
    return ovalPos(lapP, laneR(rn.off));
  }

  A.frame = function (dt) {
    if (!R) return;
    const c = cv().getContext('2d');
    if (vw !== cv().clientWidth || vh !== cv().clientHeight) resize();
    if (R.field) return fieldFrame(c, dt);
    // Uhr
    tmTick(dt);
    if (R.hold) { $('acount').textContent = 'Auf die Plätze'; $('acount').hidden = false; }
    else if (R.t < 0) { R.t += dt; if (R.t >= 0) LG.audio.sfx('gun'); }
    else if (!R.shown) R.t += dt * R.k * speed * R.slow;
    if (R.hold) { /* wartet auf das Start-Timing */ }
    else if (R.t < 0) { const n = Math.ceil(-R.t); $('acount').textContent = n; $('acount').hidden = false; }
    else if (R.t < R.k * 0.8) { $('acount').textContent = 'Los!'; $('acount').hidden = false; }
    else $('acount').hidden = true;
    const t = Math.max(0, R.t);
    // Positionen + Ausweichen nach außen
    for (const rn of R.runners) {
      const T = rn.row.time, dPrev = rn.d;
      const kk = rn.kick;
      rn.d = kk && t > kk.t0 ? (t <= T ? kk.d0 + (R.m - kk.d0) * (t - kk.t0) / (T - kk.t0) : R.m + 14 * (1 - Math.exp(-(t - T) / 4)))
        : t <= T ? R.m * prog(t, rn.row) : R.m + 14 * (1 - Math.exp(-(t - T) / 4));
      rn.fp += (rn.d - dPrev) * 1.2;
      if (!rn.fin && rn.d >= R.m) {   // Zieleinlauf: Jubel, am lautesten für Sieger:in und eigene Leute
        rn.fin = true;
        if (!R.firstIn && R.finCam) R.flash = 1;   // Zielfoto-Blitz
        if (!R.firstIn || rn.row.own) LG.audio.sfx(rn.row.own || !R.firstIn ? 'roar' : 'finish'); else LG.audio.sfx('finish');
        R.firstIn = true;
        if (rn.row.own && R.runners.every(q => !q.row.own || q.fin)) { commit(); $('anext').hidden = false; }   // alle eigenen im Ziel
      }
    }
    const order = R.runners.slice().sort((a, b) => b.d - a.d);
    order.forEach((rn, i) => {
      if (R.lanes) { rn.off = rn.off0; return; }
      let target = rn.d < 100 ? rn.off0 * Math.max(0, 1 - rn.d / 100) : 0;
      for (let j = 0; j < i; j++) { const o = order[j]; if (o.d - rn.d < 4.5 && Math.abs(o.off - target) < 0.9) target = Math.min(3.5, o.off + 1); }
      if (rn.d >= R.m) target = Math.min(5, rn.off0 * 0.6 + 1);
      rn.off += (target - rn.off) * Math.min(1, dt * 2.5);
    });
    // Zielkamera: kurz vor dem Ziel steht die Kamera wie ein:e Zuschauer:in an der Ziellinie, bei knappem Ausgang in Zeitlupe
    if (!R.finDone && !R.shown && R.t > 0) {
      if (!R.finCam && order[0].d > R.m - (R.course ? 70 : Math.min(45, R.m * 0.3))) R.finCam = true;
      if (R.finCam && order[Math.min(2, order.length - 1)].d >= R.m && (R.finHold += dt) > 1.2) { R.finCam = false; R.finDone = true; }
    }
    // Endspurt (Lauf, live): im letzten Abschnitt wird es langsam, je eigene Person eine Timing-Leiste
    if (R.live && R.kickZone && !R.shown) {
      const lead = order.find(rn => rn.row.own && !rn.fin && !rn.kickDone);
      if (lead && lead.d >= R.m - R.kickZone && !TM && !R.skipped) {
        R.inKick = true; lead.kickDone = true;
        timing('Endspurt · ' + lead.row.name, LG.memberById[lead.row.id].stats.men, q => kick(lead, { blue: 4.5, green: 2.5, yellow: 0.5, red: -2 }[q]));
      }
      if (R.inKick && R.runners.every(rn => !rn.row.own || rn.fin)) R.inKick = false;
    }
    R.slow = TM ? 0.06 : R.finCam ? (R.close ? 0.3 : 0.55) : R.inKick ? 0.45 : 1;
    // Kamera
    const z0 = baseZ();
    let fx = cx, fy = cy, z = z0;
    if (R.finCam) {
      const p = posOf({ d: R.m - 4, off: 2 });
      fx = p.x; fy = p.y; z = R.course ? courseZ() * 1.9 : z0 * 3.4;
    } else if (R.course) {   // Kamera folgt immer: eigene vorderste Läuferin bzw. Spitze
      const focus = order.find(rn => rn.row.own && rn.d < R.m) || order.find(rn => rn.row.own) || order[0], p = posOf(focus);
      z = cz;
      const hw = vw / 2 / z, hh = (vh - 70) / 2 / z, cl = (v, h, W) => (h * 2 >= W ? W / 2 : Math.max(h, Math.min(W - h, v)));
      fx = cl(p.x, hw, CW); fy = cl(p.y, hh, CH);   // nie über den Kartenrand hinaus; ganz rausgezoomt = ganze Strecke
    } else if (near) {
      const focus = order.find(rn => rn.row.own && rn.d < R.m) || order.find(rn => rn.row.own) || order[0], p = posOf(focus);
      fx = p.x; fy = p.y; z = z0 * 2.6;
    }
    const k = 1 - Math.pow(R.course ? 1e-4 : 0.02, dt);
    cam.x += (fx - cam.x) * k; cam.y += (fy - cam.y) * k; cam.z += (z - cam.z) * k;
    // Zeichnen
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = R.sk === 'indoor' ? '#1b1b22' : R.course ? '#2f5a24' : '#3f5a33'; c.fillRect(0, 0, cv().width, cv().height);
    const o = l2s(0, 0), zz = cam.z * dpr;
    if (rot) c.setTransform(0, zz, -zz, 0, o.x * dpr, o.y * dpr); else c.setTransform(zz, 0, 0, zz, o.x * dpr, o.y * dpr);
    c.imageSmoothingEnabled = false;
    c.drawImage(R.course ? R.course.cv : statics[R.sk], 0, 0);
    // Publikum
    const lead = order[0], hype = R.shown ? 1 : Math.max(0.15, Math.min(1, (lead.d / R.m - 0.75) * 4));
    const now = performance.now() / 1000;
    LG.audio.hype(R.t < 0 ? 0.1 : hype);
    for (const p of crowd) {
      const jump = Math.sin(now * 9 + p.ph) > 1 - hype * 1.4 ? 1 : 0;
      c.fillStyle = p.c; c.fillRect(p.x, p.y - jump, 2, 2);
      c.fillStyle = '#e3b48a'; c.fillRect(p.x, p.y - 1 - jump, 2, 1);
      if (p.fan && jump) { c.fillStyle = '#4f8a3a'; c.fillRect(p.x + 2, p.y - 4, 3, 2); }
    }
    // Hürden bzw. Hindernisbalken quer über die Bahnen
    for (const hd of R.hurdles) {
      const a = posOf({ d: hd, off: 0 }), b = posOf({ d: hd, off: LANES - 0.4 });
      c.strokeStyle = '#f3ecdf'; c.lineWidth = D[R.dist].hurdles === 'steeple' ? 1.6 : 0.9; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      c.fillStyle = '#1f1d1a'; c.fillRect(a.x - 0.5, a.y - 0.5, 1, 1); c.fillRect(b.x - 0.5, b.y - 0.5, 1, 1);
    }
    // Läufer:innen (hinten zuerst, eigene obenauf)
    const drawList = R.runners.slice().sort((a, b) => (a.row.own - b.row.own) || (a.d - b.d));
    for (const rn of drawList) {
      const p = posOf(rn);
      if (rn.R && rn.R.order >= 1) { c.fillStyle = rn.R.glow; c.globalAlpha = 0.55; c.fillRect(Math.round(p.x) - 4, Math.round(p.y) + 3, 8, 2); c.globalAlpha = 1; }
      let lift = 0; for (const hd of R.hurdles) { const q = Math.abs(rn.d - hd); if (q < 1.6) lift = Math.max(lift, 2.2 * Math.cos(q / 1.6 * Math.PI / 2)); }
      SP.draw(c, rn.at, p.x, p.y - lift, p.a, rn.d >= R.m + 13.5 ? 1 : Math.floor(rn.fp) & 3);
    }
    // Licht bei Abendrennen und in der Halle
    if (R.evening || R.sk === 'indoor') {
      c.fillStyle = 'rgba(14,20,48,.35)'; c.fillRect(0, 0, R.course ? CW : AW, R.course ? CH : AH);
      c.globalCompositeOperation = 'lighter';
      const lamps = R.course ? R.course.pts.filter((p, i) => i % 90 === 0).map(p => [p.x, p.y]) : [[cx - HL, cy], [cx + HL, cy], [cx, cy - 60], [cx, cy + 60]];
      for (const [x, y] of lamps) {
        const gr = c.createRadialGradient(x, y, 4, x, y, 120); gr.addColorStop(0, 'rgba(255,236,180,.22)'); gr.addColorStop(1, 'rgba(255,236,180,0)');
        c.fillStyle = gr; c.fillRect(x - 120, y - 120, 240, 240);
      }
      c.globalCompositeOperation = 'source-over';
    }
    // Bildschirm-Ebene: Anzeigetafel, Namensschilder, Konfetti
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    scoreboard(c, t, lead);
    c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.font = `${Math.max(13, Math.min(18, cam.z * 5))}px "Jersey 10", system-ui, sans-serif`;
    for (const rn of R.runners) {
      if (!rn.row.own && !rn.row.rival && !closeView()) continue;
      const p = posOf(rn), s = l2s(p.x, p.y), label = rn.row.own ? rn.row.name : (rn.row.rival ? 'Rivale ' : '') + rn.row.name.split(' ').pop();
      const w = c.measureText(label).width + 8, y = s.y - cam.z * 6;
      c.fillStyle = rn.row.own ? rn.R.color : rn.row.rival ? '#8b1d1d' : 'rgba(31,29,26,.75)'; c.fillRect(Math.round(s.x - w / 2), Math.round(y - 16), Math.round(w), 16);
      c.fillStyle = '#fff'; c.fillText(label, s.x, y - 1);
    }
    if (R.res.wx) LG.weather.draw(c, vw, vh, dt, R.res.wx);
    if (R.finCam) {
      c.font = `22px "Jersey 10", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const tx = R.close ? 'ZIELKAMERA · FOTOFINISH' : 'ZIELKAMERA', w = c.measureText(tx).width + 20, y = Math.round(vh * 0.24);
      c.fillStyle = 'rgba(31,29,26,.85)'; c.fillRect(Math.round(vw / 2 - w / 2), y - 15, Math.round(w), 30);
      c.fillStyle = R.close ? '#ffb02e' : '#fff'; c.fillText(tx, vw / 2, y + 1);
    }
    if (R.flash > 0) { c.fillStyle = `rgba(255,255,255,${0.7 * R.flash})`; c.fillRect(0, 0, vw, vh); R.flash = Math.max(0, R.flash - dt * 2.5); }
    for (let i = confetti.length - 1; i >= 0; i--) {
      const q = confetti[i]; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 140 * dt;
      if (q.y > vh + 20) { confetti.splice(i, 1); continue; }
      c.fillStyle = q.c; c.fillRect(Math.round(q.x), Math.round(q.y), 6, Math.abs(Math.sin(q.t * 8)) * 6 + 2);
    }
    // Rangliste
    if (performance.now() - rankT > 200 && !R.shown) { rankT = performance.now(); rank(order, t); }
    if (!R.shown && t > R.end + 2) { commit(); R.shown = true; $('anext').hidden = false; }
  };
  const tPerP = dist => D[dist].ref * (D[dist].k || LG.compConfig.timeK);   // Sekunden je Leistungspunkt
  function setDP(rn, dP) {
    R.live.over[rn.row.id] = { dP };
    rn.row.time = Math.round((rn.base - tPerP(R.dist) * dP) * 100) / 100;
    R.end = Math.max(...R.runners.map(q => q.row.time));
  }
  function kick(rn, dP) {   // Endspurt: ab jetzt geradlinig ins Ziel, Zeit nach Timing
    const t0 = Math.max(0, R.t), T = rn.base - tPerP(R.dist) * dP, rem0 = rn.base - t0, rem = Math.max(rem0 * 0.55, T - t0);
    const dPx = (rn.base - (t0 + rem)) / tPerP(R.dist);
    setDP(rn, dPx); rn.row.time = Math.max(rn.row.time, t0 + 0.2);
    rn.kick = { t0, d0: rn.d };
  }

  function scoreboard(c, t, lead) {
    const w = R.course ? 96 : Math.max(84, 46 * cam.z * 0.9), h = R.course ? 58 : Math.max(54, 50 * cam.z * 0.62);
    const p = R.course ? { x: vw - w / 2 - 14, y: vh - h / 2 - 90 } : l2s(26, cy);
    if (p.x < -w || p.y < -h || p.x > vw + w || p.y > vh + h) return;
    const x = Math.round(p.x - w / 2), y = Math.round(p.y - h / 2);
    c.fillStyle = '#1f1d1a'; c.fillRect(x - 3, y - 3, w + 6, h + 6);
    c.fillStyle = '#0d0c0b'; c.fillRect(x, y, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const lt = Math.min(t, R.res.rows[0].time), clock = K.fmt(lt).replace(/,(\d)\d$/, ',$1');
    c.font = `${Math.round(h * 0.42)}px "Jersey 10", monospace`; c.fillStyle = '#ffb02e'; c.fillText(clock, x + w / 2, y + h * 0.34);
    const left = Math.max(0, R.m - lead.d), laps = Math.ceil(left / R.loop - 0.001);
    c.font = `${Math.round(h * 0.26)}px "Jersey 10", monospace`; c.fillStyle = '#7fe07f';
    c.fillText(left <= 0 ? 'ZIEL' : R.lanes ? `noch ${Math.ceil(left)} m` : laps > 1 ? `noch ${laps} Rd.` : 'letzte Runde', x + w / 2, y + h * 0.75);
  }

  function rank(order, t) {
    const lead = order[0], show = order.filter((rn, i) => i < 5 || rn.row.own);
    $('arank').innerHTML = show.map(rn => {
      const i = order.indexOf(rn), gap = lead.d - rn.d, fin = rn.d >= R.m;
      const g = fin ? K.fmt(rn.row.time) : i === 0 ? `${Math.round(Math.min(rn.d, R.m))} m` : `+${(gap / Math.max(1, rn.d / Math.max(t, 1))).toFixed(1).replace('.', ',')} s`;
      return `<li class="${rn.row.own ? 'own' : rn.row.rival ? 'riv' : ''}"${rn.row.own ? ` style="--rc:${rn.R.color}"` : ''}><b>${i + 1}</b><span>${esc(rn.row.name)}</span><em>${g}</em></li>`;
    }).join('');
  }

  // ---------- Sprung und Wurf: Versuche im Innenraum, Kamera folgt Athlet:in bzw. Gerät ----------
  // h = Weit/Drei (Anlauf, Brett, Grube), v = Hoch/Stab (Latte, Matte), t = Wurf (Ring, Sektor). s = Weltpixel je Meter
  const FG = {
    weit:  { t: 'h', x0: 150, board: 296, s: 5 },
    drei:  { t: 'h', x0: 120, board: 250, s: 5 },
    hoch:  { t: 'v', x0: 250, bar: 300 },
    stab:  { t: 'v', x0: 140, bar: 300 },
    kugel: { t: 't', x0: 124, s: 8,   lift: 6,  sec: 0.3 },
    diskus:{ t: 't', x0: 116, s: 3.3, lift: 12, sec: 0.3, cage: true },
    hammer:{ t: 't', x0: 116, s: 3,   lift: 14, sec: 0.3, cage: true },
    speer: { t: 't', x0: 138, s: 2.4, lift: 18, sec: 0.24, run: true }
  };
  const fieldStatics = {};
  function buildField(dist, indoor) {
    const key = dist + (indoor ? '|h' : ''); if (fieldStatics[key]) return fieldStatics[key];
    const base = buildStatic(indoor ? 'indoor' : 'track'), cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
    const c = cv.getContext('2d'), g = FG[dist], Rr = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    c.drawImage(base, 0, 0);
    const tr = indoor ? '#3f6fae' : '#b4553f';
    if (g.t === 'h') {
      Rr(tr, g.x0, cy - 3, g.board - g.x0 + 2, 7); Rr('#f3ecdf', g.x0, cy - 4, g.board - g.x0 + 2, 1); Rr('#f3ecdf', g.x0, cy + 4, g.board - g.x0 + 2, 1);
      if (dist === 'drei') Rr(tr, g.board, cy - 3, 290 - g.board, 7);
      Rr('#c9b27a', 289, cy - 9, 62, 19); Rr('#e3cf94', 290, cy - 8, 60, 17);
      for (let i = 0; i < 40; i++) Rr('#d6bf84', 290 + (i * 37) % 59, cy - 8 + (i * 13) % 16, 1, 1);
      Rr('#ffffff', g.board, cy - 3, 2, 7);
      for (let mtr = 5; mtr <= 10; mtr++) { const x = g.board + (dist === 'drei' ? mtr + 7 : mtr) * g.s; if (x < 350) Rr('rgba(255,255,255,.5)', Math.round(x), cy + 9, 1, 2); }
    } else if (g.t === 'v') {
      if (dist === 'hoch') { c.fillStyle = tr; c.beginPath(); c.moveTo(300, cy); c.arc(300, cy, 62, Math.PI * 0.62, Math.PI * 1.38); c.closePath(); c.fill(); }
      else { Rr(tr, g.x0, cy - 3, 300 - g.x0, 7); Rr('#f3ecdf', g.x0, cy - 4, 300 - g.x0, 1); Rr('#f3ecdf', g.x0, cy + 4, 300 - g.x0, 1); Rr('#6a6660', 296, cy - 1, 3, 3); }
      Rr('#1d3f75', 301, cy - 15, 24, 31); Rr('#2f6fb3', 302, cy - 14, 22, 29); Rr('#3d82cc', 302, cy - 14, 22, 2);
      Rr('#3a3631', 299, cy - 17, 2, 3); Rr('#3a3631', 299, cy + 15, 2, 3);
    } else {
      const x0 = g.x0, a = g.sec, far = 372;
      if (g.run) { Rr(tr, 92, cy - 3, x0 - 92, 7); Rr('#f3ecdf', 92, cy - 4, x0 - 92, 1); Rr('#f3ecdf', 92, cy + 4, x0 - 92, 1); c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.beginPath(); c.arc(x0 - 10, cy, 10, -0.6, 0.6); c.stroke(); }
      else { c.fillStyle = '#9c968a'; c.beginPath(); c.arc(x0, cy, 5, 0, 7); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.beginPath(); c.arc(x0, cy, 5, 0, 7); c.stroke(); }
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1;
      for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(x0, cy); c.lineTo(x0 + Math.cos(a) * (far - x0), cy + sg * Math.sin(a) * (far - x0)); c.stroke(); }
      const step = dist === 'kugel' ? 2 : 10;
      c.strokeStyle = 'rgba(255,255,255,.35)';
      for (let mtr = step; x0 + mtr * g.s < far - 4; mtr += step) { c.beginPath(); c.arc(x0, cy, mtr * g.s, -a, a); c.stroke(); }
      if (g.cage) { c.strokeStyle = '#3a3631'; c.lineWidth = 1.5; c.beginPath(); c.arc(x0, cy, 10, 0.75, Math.PI * 2 - 0.75); c.stroke(); }
    }
    return (fieldStatics[key] = cv);
  }

  function playField(res) {
    const ev = res.ev, dist = res.dist, g = FG[dist], rnd = LG.map.mulberry(hashStr(res.key + '|att'));
    buildStatic(ev.indoor ? 'indoor' : 'track'); buildCrowd('track');
    // Reihenfolge wie im echten Wettkampf: schwächste Bestleistung zuerst
    const runners = res.rows.map((row) => {
      const own = row.own && LG.memberById[row.id], mem = own ? K.gearLook(LG.game.st, own, 'track') : SP.npcMember(LG.map.mulberry(row.name.length * 977 + row.name.charCodeAt(0) * 31 + row.name.charCodeAt(1)));
      if (!own) mem.shirt = row.rival ? '#8b1d1d' : clubColor(row.club);
      const best = -row.time, bi = Math.floor(rnd() * 3), att = [0, 1, 2].map(k => (k === bi ? best : rnd() < (g.t === 'v' ? 0.28 : 0.18) ? null : Math.round(best * (0.9 + rnd() * 0.09) * 100) / 100));
      return { row, mem, at: SP.atlas(mem), att, cur: 0, R: own ? LG.rarityOf(own) : row.own ? LG.rarities.common : null, ang: (rnd() - 0.5) * 2 * (g.sec || 0) * 0.7, marks: [] };
    }).sort((a, b) => (b.row.pbBefore || 0) - (a.row.pbBefore || 0));
    // kompakt: je Runde erst alle Gegner auf einmal (nur Anzeige), dann die eigenen Leute mit Animation und Timing
    const seq = [];
    let T = 0;
    for (let k = 0; k < 3; k++) {
      for (const rn of runners.filter(x => !x.row.own)) { seq.push({ rn, k, t0: T, dur: 0.08, quick: true, mark: rn.att[k] }); T += 0.08; }
      T += 0.6;
      for (const rn of runners.filter(x => x.row.own)) { seq.push({ rn, k, t0: T, dur: 2.6, mark: res.live ? undefined : rn.row.nm ? null : rn.att[k] }); T += 2.85; }
    }
    R = { res, ev, dist, field: true, g, runners, seq, t: -1.2, rnd, end: T, shown: false, done: 0, evening: res.night || ev.time && parseInt(ev.time, 10) >= 18, sk: ev.indoor ? 'indoor' : 'track', cv: buildField(dist, ev.indoor) };
    speed = 1; near = false; confetti = [];
    $('alvl').textContent = `${LV[ev.lvl].name} · ${ev.city}${ev.indoor ? ' · Halle' : ''}${res.wx ? ' · ' + LG.weather.types[res.wx].name : ''}${res.night ? ' · Flutlicht' : ''}`;
    $('aname').textContent = `${ev.name} – ${D[dist].name}`;
    $('ares').hidden = true; $('ares').innerHTML = ''; $('arank').hidden = false; $('anext').hidden = true; $('acount').hidden = true;
    $('arena').hidden = false; A.open = true;
    resize(); setSpeedBtns(); cam = { x: g.x0 + 40, y: cy, z: fieldZ() };
    LG.ui.close(); LG.audio.scene('race');
  }
  const fieldZ = () => Math.max(1, Math.min(vw / 170, (vh - 150) / 90));
  const lerp = (a, b, f) => a + (b - a) * Math.max(0, Math.min(1, f));
  // Stand eines Versuchs: Position der Person, Höhe über dem Boden, Gerät, gelandet?
  function attemptState(a, u) {
    const g = R.g, d = R.dist, m = a.mark, ok = m != null;
    const st = { x: 0, y: cy, a: 0, lift: 0, frame: Math.floor(u * 30) & 3, imp: null, landed: u > 0.82 };
    if (g.t === 'h') {
      const land = g.board + (ok ? m : -R.res.rows[0].time * 0.9) * g.s;
      if (u < 0.55) st.x = lerp(g.x0 + 4, g.board, u / 0.55);
      else if (u < 0.82) {
        const f = (u - 0.55) / 0.27; st.x = lerp(g.board, land, f);
        st.lift = d === 'drei' ? (f < 0.32 ? 3 * Math.sin(f / 0.32 * Math.PI) : f < 0.6 ? 3 * Math.sin((f - 0.32) / 0.28 * Math.PI) : 6 * Math.sin((f - 0.6) / 0.4 * Math.PI)) : 7 * Math.sin(f * Math.PI);
      } else { st.x = land; st.frame = 1; }
    } else if (g.t === 'v') {
      if (u < 0.55) { const f = u / 0.55; if (d === 'hoch') { st.x = lerp(250, 296, f); st.y = cy + 32 * (1 - f) * (1 - f); st.a = -0.6 * (1 - f); } else st.x = lerp(g.x0 + 4, 294, f); }
      else if (u < 0.8) { const f = (u - 0.55) / 0.25; st.x = lerp(296, 312, f); st.lift = (d === 'stab' ? 18 : 10) * Math.sin(f * Math.PI); st.frame = 1; }
      else { st.x = 312; st.frame = 1; }
      if (d === 'stab' && u < 0.8) st.pole = true;
    } else {
      const land = { x: g.x0 + Math.cos(a.rn.ang) * (ok ? m : 0.6 * -a.rn.row.time) * g.s, y: cy + Math.sin(a.rn.ang) * (ok ? m : 0.6 * -a.rn.row.time) * g.s };
      if (g.run) { st.x = u < 0.5 ? lerp(98, g.x0 - 4, u / 0.5) : g.x0 - 4; }
      else { st.x = g.x0; st.a = u < 0.5 ? u * 2 * Math.PI * 5 : 0; if (u >= 0.5) st.frame = 1; }
      if (u < 0.5) st.imp = { x: st.x + (R.dist === 'hammer' ? Math.cos(st.a) * 5 : 2), y: cy + (R.dist === 'hammer' ? Math.sin(st.a) * 5 : 0), lift: 1 };
      else if (u < 0.82) { const f = (u - 0.5) / 0.32; st.imp = { x: lerp(st.x, land.x, f), y: lerp(cy, land.y, f), lift: 1 + R.g.lift * Math.sin(f * Math.PI) }; }
      else st.imp = { x: land.x, y: land.y, lift: 0 };
      st.land = land;
    }
    return st;
  }
  // Weite eines eigenen Versuchs nach Timing: blau = +3 %, grün = volle Leistung, gelb = 95 %, rot = ungültig
  function ownMark(rn, q) {
    if (q === 'red') return null;
    const best = -rn.row.time || 0;
    return Math.round(best * (q === 'blue' ? 1.03 : q === 'green' ? 1 : 0.95) * (0.985 + 0.015 * R.rnd()) * 100) / 100;
  }
  const TAKE = { h: 0.5, v: 0.5, t: 0.45 };   // Zeitpunkt im Versuch, an dem getimt wird
  function fieldFrame(c, dt) {
    tmTick(dt);
    if (!R.shown && !R.paused) R.t += dt * speed;
    const t = R.t, g = R.g;
    // aktueller Versuch
    let a = R.seq.find(q => !q.quick && t >= q.t0 && t < q.t0 + q.dur + 0.25) || null;
    if (a && R.live && a.mark === undefined && !R.paused && (t - a.t0) / a.dur >= TAKE[g.t]) {   // Absprung bzw. Abwurf timen
      R.paused = true; R.t = a.t0 + a.dur * TAKE[g.t];
      const rn = a.rn;
      timing((g.t === 't' ? 'Abwurf · ' : 'Absprung · ') + rn.row.name, LG.memberById[rn.row.id].stats.men, q => { a.mark = ownMark(rn, q); if (R) R.paused = false; });
    }
    while (R.done < R.seq.length && t >= R.seq[R.done].t0 + R.seq[R.done].dur * 0.82) {   // Versuch gelandet: Weite zählt
      const q = R.seq[R.done++], rn = q.rn;
      rn.cur = Math.max(rn.cur, q.mark || 0);
      if (q.mark && g.t === 't') rn.marks.push(attemptState(q, 1).land);
      const lead = Math.max(...R.runners.map(x => x.cur));
      if (q.mark != null && !q.quick && t - q.t0 - q.dur * 0.82 < 0.5) LG.audio.sfx(rn.row.own || q.mark >= lead ? 'roar' : 'finish');   // nicht beim Überspringen
    }
    if (!R.shown && t > R.end + 1) { commit(); R.shown = true; $('anext').hidden = false; }
    const u = a ? Math.min(1, (t - a.t0) / a.dur) : 1, sa = a ? attemptState(a, u) : null;
    const rk = R.seq.find(q => q.quick && t >= q.t0 - 0.05 && t < q.t0 + 1.2);   // Runden-Hinweis
    // Kamera: Athlet:in bzw. fliegendes Gerät
    const z = fieldZ(), hw = vw / 2 / z;
    let fx = sa ? (sa.imp && u >= 0.5 ? sa.imp.x : sa.x) : cx; if (g.t === 'v') fx = Math.max(fx, 270);
    fx = Math.max(hw, Math.min(AW - hw, fx));
    const k = 1 - Math.pow(0.03, dt);
    cam.x += (fx - cam.x) * k; cam.y += (cy - cam.y) * k; cam.z += (z - cam.z) * k;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = R.sk === 'indoor' ? '#1b1b22' : '#3f5a33'; c.fillRect(0, 0, cv().width, cv().height);
    const o = l2s(0, 0), zz = cam.z * dpr;
    c.setTransform(zz, 0, 0, zz, o.x * dpr, o.y * dpr); c.imageSmoothingEnabled = false;
    c.drawImage(R.cv, 0, 0);
    const now = performance.now() / 1000, hype = a ? (a.k === 2 ? 0.9 : 0.45) : 0.3;
    LG.audio.hype(hype);
    for (const p of crowd) { const j = Math.sin(now * 9 + p.ph) > 1 - hype * 1.4 ? 1 : 0; c.fillStyle = p.c; c.fillRect(p.x, p.y - j, 2, 2); c.fillStyle = '#e3b48a'; c.fillRect(p.x, p.y - 1 - j, 2, 1); }
    // Markierungen der bisherigen Würfe
    for (const rn of R.runners) for (const mk of rn.marks) { c.fillStyle = rn.mem.shirt; c.fillRect(Math.round(mk.x), Math.round(mk.y) - 3, 1, 3); c.fillRect(Math.round(mk.x) + 1, Math.round(mk.y) - 3, 2, 2); }
    // Latte (Hoch/Stab): fällt bei ungültigem Versuch
    if (g.t === 'v') {
      const fall = a && a.mark == null && u > 0.7;
      c.strokeStyle = '#f2c500'; c.lineWidth = 1; c.beginPath(); c.moveTo(300, cy - 15); c.lineTo(fall ? 304 : 300, fall ? cy + 12 : cy + 15); c.stroke();
    }
    // Wartende am Rand
    const wait = R.runners.filter(rn => !a || rn !== a.rn);
    wait.forEach((rn, i) => SP.draw(c, rn.at, (g.t === 't' ? 150 : 170) + (i % 13) * 9, cy + 44 + Math.floor(i / 13) * 9, -Math.PI / 2, 1));
    if (sa) {
      if (sa.pole) { c.strokeStyle = '#d8d4c7'; c.lineWidth = 1; c.beginPath(); c.moveTo(sa.x, sa.y - sa.lift); c.lineTo(u < 0.55 ? sa.x + 12 : 297, u < 0.55 ? sa.y - 1 : cy); c.stroke(); }
      SP.draw(c, a.rn.at, sa.x, sa.y - sa.lift, sa.a, sa.frame);
      if (sa.imp) {
        const p = sa.imp, ix = Math.round(p.x), iy = Math.round(p.y - p.lift);
        if (p.lift > 1) { c.fillStyle = 'rgba(15,25,12,.35)'; c.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1); }
        if (R.dist === 'speer') { c.strokeStyle = '#e8e2d4'; c.lineWidth = 1; c.beginPath(); c.moveTo(ix - 3, iy + 1); c.lineTo(ix + 3, iy - 1); c.stroke(); }
        else { c.fillStyle = R.dist === 'diskus' ? '#c9a466' : '#4a4740'; c.fillRect(ix - 1, iy - 1, R.dist === 'diskus' ? 3 : 2, 2); }
        if (R.dist === 'hammer' && u < 0.5) { c.strokeStyle = 'rgba(40,40,40,.7)'; c.beginPath(); c.moveTo(sa.x, sa.y); c.lineTo(ix, iy); c.stroke(); }
      }
    }
    if (R.evening || R.sk === 'indoor') { c.fillStyle = 'rgba(14,20,48,.3)'; c.fillRect(0, 0, AW, AH); }
    // Bildschirm-Ebene: Namensschild, Anzeigetafel, Konfetti
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.textAlign = 'center'; c.textBaseline = 'bottom'; c.font = `${Math.max(14, Math.min(18, cam.z * 5))}px "Jersey 10", system-ui, sans-serif`;
    if (sa) {
      const s2 = l2s(sa.x, sa.y - sa.lift), rn = a.rn, label = rn.row.own ? rn.row.name : (rn.row.rival ? 'Rivale ' : '') + rn.row.name.split(' ').pop(), w = c.measureText(label).width + 8, y = s2.y - cam.z * 7;
      c.fillStyle = rn.row.own ? rn.R.color : rn.row.rival ? '#8b1d1d' : 'rgba(31,29,26,.8)'; c.fillRect(Math.round(s2.x - w / 2), Math.round(y - 16), Math.round(w), 16);
      c.fillStyle = '#fff'; c.fillText(label, s2.x, y - 1);
    }
    const W2 = 120, H2 = 58, x = Math.round(vw - W2 - 14), y = Math.round(vh - H2 - 96);
    c.fillStyle = '#1f1d1a'; c.fillRect(x - 3, y - 3, W2 + 6, H2 + 6); c.fillStyle = '#0d0c0b'; c.fillRect(x, y, W2, H2);
    c.textBaseline = 'middle'; c.font = `24px "Jersey 10", monospace`;
    const shown = a && u >= 0.82, big = !a ? (rk ? `Runde ${rk.k + 1}` : 'ENDE') : shown ? (a.mark == null ? 'X  ungültig' : K.fmt(-a.mark)) : `${a.k + 1}. Versuch`;
    c.fillStyle = shown && a.mark == null ? '#ff6b5a' : '#ffb02e'; c.fillText(big, x + W2 / 2, y + H2 * 0.36);
    c.font = `15px "Jersey 10", monospace`; c.fillStyle = '#7fe07f';
    c.fillText(!a && rk ? (g.t === 't' ? 'Gegner werfen' : 'Gegner springen') : a ? (g.t === 'v' && !shown ? `Latte ${K.fmt(-(a.mark || a.rn.cur || -a.rn.row.time * 0.95))}` : `Runde ${a.k + 1} von 3`) : 'alle Versuche', x + W2 / 2, y + H2 * 0.76);
    if (R.res.wx) LG.weather.draw(c, vw, vh, dt, R.res.wx);
    for (let i = confetti.length - 1; i >= 0; i--) {
      const q = confetti[i]; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 140 * dt;
      if (q.y > vh + 20) { confetti.splice(i, 1); continue; }
      c.fillStyle = q.c; c.fillRect(Math.round(q.x), Math.round(q.y), 6, Math.abs(Math.sin(q.t * 8)) * 6 + 2);
    }
    if (performance.now() - rankT > 200 && !R.shown) {
      rankT = performance.now();
      const order = R.runners.slice().sort((p, q) => q.cur - p.cur), show = order.filter((rn, i) => i < 5 || rn.row.own);
      $('arank').innerHTML = show.map(rn => `<li class="${rn.row.own ? 'own' : rn.row.rival ? 'riv' : ''}"${rn.row.own ? ` style="--rc:${rn.R.color}"` : ''}><b>${order.indexOf(rn) + 1}</b><span>${esc(rn.row.name)}</span><em>${rn.cur ? K.fmt(-rn.cur) : '–'}</em></li>`).join('');
    }
  }

  // Podium: Plätze 1–3 mit Name und Verein, danach alle Platzierungen
  function showPodium() {
    R.shown = true; $('anext').hidden = true; $('arank').hidden = true;
    const top = R.res.rows.slice(0, 3), ownPod = top.some(x => x.own);
    let h = `<h2>Siegerehrung ${esc(D[R.dist].name)}</h2><div class="podium">`;
    for (const i of [1, 0, 2]) {
      const x = top[i]; if (!x) continue;
      const rn = R.runners.find(q => q.row === x);
      h += `<div class="pc p${i + 1}${x.own ? ' own' : ''}"><canvas data-pod="${R.runners.indexOf(rn)}"></canvas><b>${esc(x.name)}</b><small>${esc(x.club)}</small><em>${K.fmt(x.time)}</em><div class="blk">${i + 1}</div></div>`;
    }
    h += `</div><div class="buy"><button class="btn" data-ar="all">Alle Platzierungen</button></div>`;
    $('ares').innerHTML = h; $('ares').hidden = false; $('ares').scrollTop = 0;
    $('ares').querySelectorAll('canvas[data-pod]').forEach(cv => SP.preview(cv, R.runners[cv.dataset.pod].mem, 6));
    LG.audio.sfx('cheer');
    if (ownPod) { LG.audio.sfx('fanfare'); for (let i = 0; i < 140; i++) confetti.push({ x: Math.random() * vw, y: -Math.random() * vh * 0.6, vx: (Math.random() - 0.5) * 80, vy: Math.random() * 60, t: Math.random() * 3, c: ['#e2b23c', '#c43c2e', '#2f6fb3', '#f3ecdf', '#4f8a3a'][i % 5] }); }
  }
  function showResults() {
    const res = R.res, own = res.rows.filter(x => x.own), best = own.reduce((a, b) => (a.place < b.place ? a : b));
    $('arank').hidden = true;
    let h = '';
    if (best.place <= 3) h += `<div class="cele p${best.place}"><b>${best.place === 1 ? (res.ev.champ ? 'MEISTER:IN!' : 'SIEG!') : best.place === 2 ? 'SILBER!' : 'BRONZE!'}</b><span>${esc(best.name)} · Platz ${best.place}</span></div>`;
    const fld = LG.isField(res.dist);
    for (const p of res.pbs) h += `<div class="bn pb"><b>${fld ? 'NEUE BESTLEISTUNG!' : 'NEUE BESTZEIT!'}</b> ${esc(p.name)} · ${D[res.dist].name} <strong>${K.fmt(p.time)}</strong>${p.old ? `<small>Alte PB ${K.fmt(p.old)} · Verbesserung ${fld ? '+' : '−'}${(p.old - p.time).toFixed(2).replace('.', ',')} ${fld ? 'm' : 's'}</small>` : `<small>${fld ? 'Erste Leistung in dieser Disziplin' : 'Erste Zeit über diese Distanz'}</small>`}</div>`;
    for (const q of res.quals) h += `<div class="bn q"><b>NORM GEKNACKT</b> ${esc(q.name)} darf jetzt bei <strong>${LV[q.lvl].name}</strong> über ${D[q.dist].name} starten.</div>`;
    for (const r of res.records) h += `<div class="bn rec"><b>${esc(r.kind.toUpperCase())}</b> ${esc(r.who)} ${K.fmt(r.t)}${r.old ? ` <small>vorher ${K.fmt(r.old)}</small>` : ''}</div>`;
    if (res.rival) h += res.rival.win ? `<div class="bn q"><b>RIVALE GESCHLAGEN</b> ${esc(res.rival.name)} (${esc(K.RIVAL.club)}) wurde nur ${res.rival.place}. Bonus: +50 % Preisgeld und Extra-Prestige.</div>` : `<div class="bn rec"><b>RIVALE VORN</b> ${esc(res.rival.name)} (${esc(K.RIVAL.club)}) war mit Platz ${res.rival.place} vor euch. Nächstes Mal!</div>`;
    for (const tr of res.trophies) h += `<div class="bn tro"><b>POKAL</b> ${esc(tr.who)}: Platz ${tr.place} · ${esc(tr.name)}</div>`;
    if (res.cash) h += `<div class="bn item" style="--rc:#e2b23c"><b>PREISGELD +${LG.fmt.int(res.cash)} €</b> Jetzt ${LG.fmt.int(LG.game.st.comp.cash)} € für Mystery-Boxen im Shop</div>`;
    h += `<p class="rew">Belohnung: <b>+${LG.fmt.m(res.meters)}</b> · <b>+${LG.fmt.int(res.xp)} XP</b> · <b>+${res.prestige} Prestige</b></p>`;
    h += `<div class="tbl"><table><thead><tr><th>Pl.</th><th>Name</th><th>Verein</th><th>${fld ? 'Leistung' : 'Zeit'}</th><th>PB</th><th>Rückst.</th></tr></thead><tbody>`;
    for (const x of res.rows) h += `<tr class="${x.own ? 'own' : x.rival ? 'riv' : ''}"><td>${x.place}</td><td>${esc(x.name)}</td><td>${esc(x.club)}</td><td>${K.fmt(x.time)}${x.isPb ? ' <i>PB</i>' : ''}</td><td>${K.fmt(x.pb)}</td><td>${x.gap ? (fld ? '−' : '+') + x.gap.toFixed(2).replace('.', ',') + (fld ? ' m' : '') : '–'}</td></tr>`;
    h += `</tbody></table></div><div class="buy"><button class="btn alt" data-ar="replay">Nochmal ansehen</button><button class="btn" data-ar="back">Zurück</button></div>`;
    $('ares').innerHTML = `<h2>Ergebnis ${esc(D[res.dist].name)}</h2>` + h;
    $('ares').hidden = false; $('ares').scrollTop = 0;
  }

  function setSpeedBtns() { document.querySelectorAll('#atop [data-sp]').forEach(b => b.classList.toggle('on', +b.dataset.sp === speed)); 
    const co = R && R.course, b = $('anear');
    b.textContent = !co ? 'Nah dran' : cz <= fitZ() * 1.05 ? 'Ganze Strecke' : cz > courseZ() * 1.4 ? 'Nah dran' : 'Folgen';
    b.classList.toggle('on', co ? cz > courseZ() * 1.4 : near);
  }
  A.init = function () {
    document.querySelectorAll('#atop [data-sp]').forEach(b => b.addEventListener('click', () => { speed = +b.dataset.sp; setSpeedBtns(); }));
    $('anear').addEventListener('click', () => {
      if (!R || !R.course) { near = !near; setSpeedBtns(); return; }
      const b = courseZ();   // Folgen -> Nah dran -> Ganze Strecke -> Folgen
      setCz(cz <= fitZ() * 1.05 ? b : cz > b * 1.4 ? fitZ() : b * 1.8);
    });
    // Strecke: Mausrad und Zwei-Finger-Zoom
    const acv = $('acv');
    acv.addEventListener('wheel', e => { if (!R || !R.course) return; e.preventDefault(); setCz(cz * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    let pinch = 0;
    const pd = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    acv.addEventListener('touchstart', e => { if (e.touches.length === 2) pinch = pd(e.touches); }, { passive: true });
    acv.addEventListener('touchmove', e => { if (!R || !R.course || e.touches.length !== 2 || !pinch) return; e.preventDefault(); const d = pd(e.touches); setCz(cz * d / pinch); pinch = d; }, { passive: false });
    acv.addEventListener('touchend', () => { pinch = 0; });
    $('askip').addEventListener('click', () => { if (TM) tmResolve('yellow'); if (R && R.hold) R.hold = false; if (R) R.skipped = true; if (R && !R.shown) R.t = R.end + 2.01; });   // auch bei Sprung/Wurf: alle Versuche sofort
    $('atime').addEventListener('pointerdown', e => { e.preventDefault(); tmResolve(); });
    $('anext').addEventListener('click', () => { if (R) { commit(); showPodium(); } });
    $('ares').addEventListener('click', e => {
      const b = e.target.closest('[data-ar]'); if (!b || !R) return;
      if (b.dataset.ar === 'replay') { const res = R.res; A.play(res); }
      else if (b.dataset.ar === 'all') showResults();
      else { const id = R.res.ev.id; A.close(); LG.ui.open('event', id); }
    });
    addEventListener('resize', () => { if (A.open) resize(); });
  };
})();
