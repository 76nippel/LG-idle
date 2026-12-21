// SPIELWELT: Sportgelände nach Luftbild, gerendert als Pixel-Art.
// Koordinaten: 1 Weltpixel ≈ 1,67 Bildpixel des Luftbilds (Faktor 0,6). Norden ist oben.
(function () {
  'use strict';
  const W = 690, H = 946;
  // 400-m-Bahn: zwei Kurvenmittelpunkte (cx,cy1)/(cx,cy2), Innenradius rin, 6 Bahnen à 5 px
  const T = { cx: 337, cy1: 283, cy2: 604, rin: 138, rout: 168, lanes: 6, laneW: 5 };
  const SPR = { x0: 169, x1: 199, y0: 204, y1: 676 };          // Sprintgerade West (verlängerte Gerade)
  const FIELD = { x0: 206, y0: 262, x1: 468, y1: 636, cx: 337, cy: 449 };
  const COURT = { x0: 286, y0: 156, x1: 390, y1: 229 };          // Hartplatz im Innenraum Nord
  const RUNWAY = { x0: 224, y0: 665, x1: 336, y1: 676 };         // Weitsprung-Anlauf
  const SAND = { x0: 336, y0: 662, x1: 420, y1: 703 };           // Sprunggrube
  const TURF = { x0: 111, y0: 0, x1: 508, y1: 107 };             // Trainingsplätze Nord
  const TURF2 = { x0: 654, y0: 420, x1: 690, y1: 618 };          // Kunstrasen Ost
  const DIRT = { x0: 330, y0: 806, x1: 470, y1: 842 };
  const ROAD = { x0: 538, y0: 648, x1: 566, y1: 946 };           // Lieblstraße
  const FINISH_Y = 560;

  const PATHS = [
    { k: 'gravel', w: 5, pts: [[205, 108], [178, 132], [156, 175], [146, 230], [144, 300], [144, 640], [150, 700], [172, 744], [200, 778], [250, 792], [330, 798], [420, 800], [500, 796], [540, 792]] },
    { k: 'gravel', w: 4, pts: [[205, 110], [513, 112]] },
    { k: 'gravel', w: 4, pts: [[0, 150], [60, 164], [120, 172], [156, 175]] },
    { k: 'pave', w: 7, pts: [[0, 540], [10, 620], [18, 720], [26, 820], [34, 946]] },
    { k: 'pave', w: 12, pts: [[515, 0], [515, 640], [540, 664]] },
    { k: 'pave', w: 6, pts: [[300, 798], [300, 852]] }
  ];
  const SEGS = [];
  for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) {
    const [ax, ay] = p.pts[i], [bx, by] = p.pts[i + 1], m = p.w / 2 + 1;
    SEGS.push({ ax, ay, bx, by, p, minx: Math.min(ax, bx) - m, maxx: Math.max(ax, bx) + m, miny: Math.min(ay, by) - m, maxy: Math.max(ay, by) + m });
  }
  function segDist(px, py, s) {
    const dx = s.bx - s.ax, dy = s.by - s.ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - s.ax) * dx + (py - s.ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - s.ax - t * dx, py - s.ay - t * dy);
  }
  function pathAt(px, py, extra = 0) {
    for (const s of SEGS) {
      if (px < s.minx - extra || px > s.maxx + extra || py < s.miny - extra || py > s.maxy + extra) continue;
      if (segDist(px, py, s) < s.p.w / 2 + extra) return s.p;
    }
    return null;
  }

  // ---------- Hilfen ----------
  function h2(x, y, s = 0) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s, 982451653);
    n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function vnoise(x, y, sc, s) {
    const gx = x / sc, gy = y / sc, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const sd = (x, y) => Math.hypot(x - T.cx, y - Math.max(T.cy1, Math.min(T.cy2, y)));  // Abstand zur Bahn-Mittelachse
  const inR = (x, y, r, m = 0) => x >= r.x0 - m && x < r.x1 + m && y >= r.y0 - m && y < r.y1 + m;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const shade = (c, a) => [c[0] + a, c[1] + a, c[2] + a];
  function shadeHex(h, a) { const c = hex(h).map(v => Math.max(0, Math.min(255, Math.round(v + a)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  const P = {
    grass: ['#4d7a31', '#598737', '#64923d', '#70a046'].map(hex),
    infield: ['#58883a', '#629440', '#6c9d46', '#78a84d'].map(hex),
    fieldA: hex('#5f9b3c'), fieldB: hex('#548e37'),
    turfA: hex('#4b984d'), turfB: hex('#438e47'),
    track: hex('#b4553f'), trackD: hex('#a44a36'), trackL: hex('#c2634b'), line: hex('#efe5da'),
    curb: hex('#dedacf'), curbD: hex('#b6b1a4'), border: hex('#6f604f'),
    gravel: ['#c8b794', '#baa986', '#d3c3a1'].map(hex),
    pave: ['#bebbb2', '#b2afa6', '#c9c6bd'].map(hex),
    asphalt: ['#6a6b6e', '#606164', '#76777a'].map(hex),
    sand: ['#e6d6aa', '#d9c899', '#efe2bc'].map(hex),
    dirt: ['#a68f68', '#99835d', '#b29c74'].map(hex),
    white: hex('#f1efe8'), flowerW: hex('#f6f3e6'), flowerY: hex('#ead04c'), flowerP: hex('#d98bb3')
  };
  function pick(arr, x, y) { const n = h2(x, y, 21); return n < 0.22 ? arr[1] : n > 0.86 ? arr[2] : arr[0]; }
  function trackCol(lane, x, y) {
    const f = Math.floor(lane);
    if (f > 0 && f < 30 && f % 5 === 0) return P.line;
    const n = h2(x, y, 3);
    let c = n < 0.13 ? P.trackD : n > 0.93 ? P.trackL : P.track;
    if (f < 5) c = shade(c, -7); // Bahn 1 ist am stärksten abgelaufen
    return c;
  }
  function grassCol(x, y, pal, flowers) {
    const v = vnoise(x, y, 26, 1) * 0.62 + vnoise(x, y, 8, 2) * 0.38 + (h2(x, y, 4) - 0.5) * 0.24;
    if (flowers && h2(x, y, 11) < 0.0022) { const f = h2(x, y, 12); return f < 0.45 ? P.flowerW : f < 0.85 ? P.flowerY : P.flowerP; }
    return pal[v < 0.36 ? 0 : v < 0.5 ? 1 : v < 0.65 ? 2 : 3];
  }
  function infieldCol(x, y, px, py) {
    if (inR(px, py, COURT)) return pick(P.asphalt, x, y);
    if (inR(px, py, RUNWAY)) return trackCol(7, x, y);
    if (inR(px, py, SAND)) return pick(P.sand, x, y);
    if (inR(px, py, FIELD)) {
      const c = (Math.floor((py - FIELD.y0) / 17) & 1) ? P.fieldA : P.fieldB, n = h2(x, y, 7);
      return n < 0.1 ? shade(c, -7) : n > 0.93 ? shade(c, 7) : c;
    }
    return grassCol(x, y, P.infield, false);
  }
  function outsideCol(x, y, px, py) {
    if (inR(px, py, TURF) || inR(px, py, TURF2)) {
      const c = (Math.floor(px / 12) & 1) ? P.turfA : P.turfB;
      return h2(x, y, 8) < 0.08 ? shade(c, -6) : c;
    }
    if (inR(px, py, ROAD)) return pick(P.asphalt, x, y);
    if (inR(px, py, DIRT)) return pick(P.dirt, x, y);
    const p = pathAt(px, py);
    if (p) return pick(p.k === 'gravel' ? P.gravel : P.pave, x, y);
    if (px >= 522 && py >= 172 && !(px < 538 && py >= 664)) return pick(P.pave, x, y);
    return grassCol(x, y, P.grass, true);
  }

  // ---------- Boden (Pixel für Pixel) ----------
  function buildGround() {
    const cv = mk(W, H), g = cv.getContext('2d'), img = g.createImageData(W, H), D = img.data;
    const put = (x, y, c) => {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255;
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5, py = y + 0.5, d = sd(px, py);
      let c;
      if (d >= T.rin && d < T.rout) c = trackCol(d - T.rin, x, y);
      else if (x >= SPR.x0 && x < SPR.x1 && y >= SPR.y0 && y < SPR.y1) c = trackCol(T.cx - px - T.rin, x, y);
      else if (d < T.rin && d >= T.rin - 2) c = h2(x, y, 9) < 0.18 ? P.curbD : P.curb;
      else if (d >= T.rout && d < T.rout + 1.5) c = P.border;
      else if ((x === SPR.x0 - 1 && y >= SPR.y0 - 1 && y <= SPR.y1) || ((y === SPR.y0 - 1 || y === SPR.y1) && x >= SPR.x0 - 1 && x < SPR.x1)) c = P.border;
      else if (d < T.rin) c = infieldCol(x, y, px, py);
      else c = outsideCol(x, y, px, py);
      put(x, y, c);
    }
    const L = P.line;
    const hl = (x0, x1, y, c = L) => { for (let x = x0; x < x1; x++) put(x, y, c); };
    const vl = (x, y0, y1, c = L) => { for (let y = y0; y < y1; y++) put(x, y, c); };
    const ring = (cx, cy, r, ok = () => true, c = L) => {
      const n = Math.ceil(r * 8);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.round(cx + r * Math.cos(a) - 0.5), y = Math.round(cy + r * Math.sin(a) - 0.5); if (ok(x, y)) put(x, y, c); }
    };
    // Innenraum: Wurffeld statt Fußballfeld (Sektor wird in techDecor gezeichnet)
    // Hartplatz
    const K = COURT;
    hl(K.x0 + 3, K.x1 - 3, K.y0 + 3, P.white); hl(K.x0 + 3, K.x1 - 3, K.y1 - 4, P.white);
    vl(K.x0 + 3, K.y0 + 3, K.y1 - 3, P.white); vl(K.x1 - 4, K.y0 + 3, K.y1 - 3, P.white); vl(338, K.y0 + 3, K.y1 - 3, P.white);
    ring(338, 192, 8, () => true, P.white);
    for (const x0 of [K.x0 + 3, K.x1 - 22]) { hl(x0, x0 + 19, 182, P.white); hl(x0, x0 + 19, 202, P.white); }
    vl(K.x0 + 22, 182, 203, P.white); vl(K.x1 - 22, 182, 203, P.white);
    // Trainingsplätze Nord (nur der südliche Teil liegt im Bild)
    for (const [x0, x1] of [[116, 304], [314, 502]]) {
      const mx = (x0 + x1) >> 1;
      vl(x0, 0, 102); vl(x1 - 1, 0, 102); hl(x0, x1, 101);
      vl(mx - 50, 66, 102); vl(mx + 49, 66, 102); hl(mx - 50, mx + 50, 66);
      vl(mx - 20, 88, 102); vl(mx + 19, 88, 102); hl(mx - 20, mx + 20, 88);
      put(mx, 78, L); ring(mx, 78, 18, (x, y) => y < 66);
      hl(x0, x1, 8);  // Mittellinie ganz oben angeschnitten
    }
    // Ziellinie, Bahnnummern, Startlinie Sprintgerade, 100-m-Markierungen
    // Ziellinie wie auf der echten Bahn: Westgerade, Bahn 1 innen
    for (let x = T.cx - T.rout; x < T.cx - T.rin; x++) { put(x, FINISH_Y, L); put(x, FINISH_Y + 1, L); }
    const DIG = { 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'] };
    for (let k = 0; k < 6; k++) {
      const bx = T.cx - T.rin - 4 - 5 * k;
      DIG[k + 1].forEach((row, ry) => [...row].forEach((ch, rx) => { if (ch === '1') put(bx + rx, FINISH_Y + 4 + ry, L); }));
    }
    for (let x = SPR.x0; x < SPR.x1; x++) { put(x, SPR.y0 + 4, L); put(x, SPR.y0 + 5, L); }
    for (let x = SPR.x0; x < SPR.x1; x += 2) put(x, SPR.y1 - 6, L);
    // Anlaufbrett Weitsprung
    vl(330, RUNWAY.y0, RUNWAY.y1, P.white);
    g.putImageData(img, 0, 0);
    return cv;
  }

  // ---------- Zeichenhilfen (Canvas) ----------
  const R = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const SHADOW = 'rgba(18,28,16,.34)';
  function shadowRect(c, x, y, w, h, o = 3) { c.fillStyle = SHADOW; c.fillRect(x - o, y + o, w, h); }
  const ROOF = {
    light: { roof: '#d2d0c9', edge: '#e6e4de', dark: '#76746e' },
    mid: { roof: '#a19f99', edge: '#b7b5af', dark: '#5b5a56' },
    dark: { roof: '#5f6165', edge: '#74767b', dark: '#393a3d' },
    warm: { roof: '#b9ab98', edge: '#cdbfac', dark: '#6b5f50' }
  };
  let rnd = mulberry(1);
  function flatRoof(c, x, y, w, h, o, sh = 3) {
    if (sh) shadowRect(c, x, y, w, h, sh);
    R(c, o.dark, x, y, w, h); R(c, o.edge, x + 1, y + 1, w - 2, h - 2); R(c, o.roof, x + 2, y + 2, w - 4, h - 4);
    c.fillStyle = 'rgba(0,0,0,.07)';
    for (let i = 0; i < w * h / 12; i++) c.fillRect(x + 2 + Math.floor(rnd() * (w - 4)), y + 2 + Math.floor(rnd() * (h - 4)), 1, 1);
  }
  function solar(c, x, y, w, h) {
    R(c, '#1d2740', x, y, w, h);
    for (let yy = y + 1; yy < y + h - 2; yy += 4) for (let xx = x + 1; xx < x + w - 2; xx += 3) {
      R(c, '#33507c', xx, yy, 2, 3); R(c, '#5d80b0', xx, yy, 1, 1);
    }
  }
  function vent(c, x, y, w = 3, h = 3) { R(c, 'rgba(0,0,0,.3)', x - 1, y + 1, w, h); R(c, '#dcdad3', x, y, w, h); R(c, '#f4f2ec', x, y, w, 1); }
  function greenRoof(c, x, y, w, h) {
    const cols = ['#6f9447', '#7ea152', '#8aa95a', '#a3a75a', '#5f8740'];
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { c.fillStyle = cols[Math.floor(h2(xx, yy, 31) * cols.length)]; c.fillRect(xx, yy, 1, 1); }
  }
  function goal(c, x, y, w, h) {
    R(c, 'rgba(255,255,255,.35)', x, y, w, h);
    c.fillStyle = 'rgba(255,255,255,.55)';
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if ((xx + yy) % 2 === 0) c.fillRect(xx, yy, 1, 1);
    c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  function pole(c, x, y, len = 26) {
    c.fillStyle = 'rgba(18,28,16,.3)';
    for (let i = 2; i < len; i++) c.fillRect(x - i, y + i, 1, 1);
    R(c, '#3d3f44', x - 1, y - 1, 3, 3); R(c, '#9aa0a8', x - 2, y - 3, 5, 2); R(c, '#e9eef2', x - 1, y - 3, 3, 1);
  }
  function bench(c, x, y, vert) {
    if (vert) { R(c, SHADOW, x - 1, y + 1, 2, 7); R(c, '#6d4c30', x, y, 2, 7); R(c, '#8b6440', x, y, 1, 7); }
    else { R(c, SHADOW, x - 1, y + 1, 7, 2); R(c, '#6d4c30', x, y, 7, 2); R(c, '#8b6440', x, y, 7, 1); }
  }
  function car(c, x, y, col, vert = true) {
    const w = vert ? 5 : 9, h = vert ? 9 : 5;
    R(c, SHADOW, x - 1, y + 1, w, h);
    R(c, shadeHex(col, -40), x, y, w, h); R(c, col, x + 1, y + 1, w - 2, h - 2);
    if (vert) { R(c, '#26313d', x + 1, y + 2, 3, 2); R(c, shadeHex(col, 25), x + 1, y + 4, 3, 3); R(c, '#26313d', x + 1, y + 7, 3, 1); }
    else { R(c, '#26313d', x + 2, y + 1, 2, 3); R(c, shadeHex(col, 25), x + 4, y + 1, 3, 3); R(c, '#26313d', x + 7, y + 1, 1, 3); }
  }
  function disc(cx, cy, r, fn) {
    const r2 = r * r + r * 0.8;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r2) fn(cx + dx, cy + dy, dx, dy);
  }

  // ---------- Echte Gebäude (vom Luftbild) ----------
  const BDRAW = {
    rt_halle(c) {
      const x = 585, y = 225, w = 51, h = 339;
      flatRoof(c, x, y, w, h, ROOF.light);
      solar(c, x + 4, y + 6, w - 8, 118); solar(c, x + 4, y + 233, w - 8, 98);
      for (let yy = y + 128; yy < y + 140; yy += 5) for (let xx = x + 5; xx < x + w - 5; xx += 5) R(c, '#9fc3d6', xx, yy, 3, 2);
      flatRoof(c, x + 13, y + 143, w - 13, 86, ROOF.mid, 4);
      vent(c, x + 20, y + 152); vent(c, x + 30, y + 170, 5, 4); vent(c, x + 20, y + 205); vent(c, x + 40, y + 190);
      R(c, '#3c5a74', x + 18, y + h - 2, 14, 2);
    },
    nordhaus(c) {
      flatRoof(c, 546, 178, 51, 38, ROOF.light);
      vent(c, 552, 184); vent(c, 557, 184); vent(c, 586, 202, 5, 4);
      R(c, '#9fc3d6', 566, 189, 11, 3); R(c, '#9fc3d6', 566, 197, 11, 3);
    },
    schuppen(c) {
      const x = 190, y = 742, w = 30, h = 28;
      shadowRect(c, x, y, w, h);
      R(c, '#4a3626', x, y, w, h); R(c, '#9a7650', x + 1, y + 1, w - 2, 13); R(c, '#79593b', x + 1, y + 14, w - 2, 13);
      for (let xx = x + 3; xx < x + w - 1; xx += 4) R(c, 'rgba(0,0,0,.13)', xx, y + 1, 1, h - 2);
      R(c, '#bb986c', x + 1, y + 13, w - 2, 1);
      for (let i = 0; i < 4; i++) { R(c, SHADOW, x + w + 2, y + 5 + i * 3, 11, 1); R(c, '#f1efe8', x + w + 3, y + 4 + i * 3, 10, 1); R(c, '#c23b2b', x + w + 5 + (i % 2) * 3, y + 4 + i * 3, 3, 1); }
    },
    suedost(c) {
      const x = 575, y = 666, w = 73, h = 78;
      flatRoof(c, x, y, w, h, ROOF.mid);
      for (const [bx, by, bw, bh] of [[x + 6, y + 7, 14, 8], [x + 25, y + 7, 14, 8], [x + 44, y + 7, 14, 8], [x + 8, y + 28, 10, 7], [x + 30, y + 30, 22, 11]]) {
        R(c, 'rgba(0,0,0,.3)', bx - 2, by + 2, bw, bh); R(c, '#e9e7e1', bx, by, bw, bh); R(c, '#fbfaf6', bx, by, bw, 1); R(c, '#c9c7c0', bx, by + bh - 1, bw, 1);
      }
      greenRoof(c, x + 6, y + 50, w - 12, 22);
    },
    grosse_halle(c) {
      const x = 603, y = 748, w = 87, h = 146;
      shadowRect(c, x, y, w, h, 4);
      R(c, '#55585c', x, y, w, h);
      for (let yy = y + 1; yy < y + h - 1; yy++) R(c, yy % 3 === 0 ? '#7e8286' : '#93979b', x + 1, yy, w - 2, 1);
      R(c, '#b0b4b8', x + 1, y + (h >> 1), w - 2, 1);
      for (let xx = x + 8; xx < x + w - 6; xx += 18) { R(c, '#b9d2de', xx, y + 8, 3, (h >> 1) - 12); R(c, '#b9d2de', xx, y + (h >> 1) + 5, 3, (h >> 1) - 12); }
    },
    sporthalle(c) {
      const x = 240, y = 852, w = 264, h = 94;
      shadowRect(c, x, y, w, h, 4);
      R(c, '#4d5156', x, y, w, h);
      for (let xx = x + 1; xx < x + w - 1; xx++) R(c, xx % 3 === 0 ? '#97a1a9' : '#afb8bf', xx, y + 1, 1, h - 2);
      R(c, '#cdd4d9', x + 1, y + 44, w - 2, 1);
      flatRoof(c, x + 170, y, 94, 26, ROOF.dark, 0);
      vent(c, x + 180, y + 8, 6, 4); vent(c, x + 196, y + 8, 6, 4); vent(c, x + 240, y + 12, 4, 4);
      R(c, '#3e3229', x, y + 30, 46, 64); R(c, '#6e5546', x + 1, y + 31, 22, 62); R(c, '#5c4639', x + 23, y + 31, 22, 62); R(c, '#82685a', x + 22, y + 31, 1, 62);
    }
  };

  function cottage(c, b, m) {
    const [x, y, w, h] = b.rect, roof = m.shirt;
    R(c, '#6e9b44', x + 1, y + 1, w - 2, h - 2);
    c.fillStyle = '#7b5a3a';
    for (let i = 0; i < w; i += 2) { c.fillRect(x + i, y, 1, 1); c.fillRect(x + i, y + h - 1, 1, 1); }
    for (let i = 0; i < h; i += 2) { c.fillRect(x, y + i, 1, 1); c.fillRect(x + w - 1, y + i, 1, 1); }
    R(c, '#cbbd9c', x + (w >> 1) - 2, y + 30, 4, h - 31);   // Gartenweg
    const hx = x + 8, hy = y + 7, hw = w - 16, hh = 22;
    shadowRect(c, hx, hy, hw, hh);
    R(c, shadeHex(roof, -60), hx, hy, hw, hh);
    R(c, shadeHex(roof, 18), hx + 1, hy + 1, (hw >> 1) - 1, hh - 2);
    R(c, shadeHex(roof, -22), hx + (hw >> 1), hy + 1, (hw >> 1) - 1, hh - 2);
    for (let yy = hy + 3; yy < hy + hh - 1; yy += 3) R(c, 'rgba(0,0,0,.12)', hx + 1, yy, hw - 2, 1);
    R(c, shadeHex(roof, 45), hx + (hw >> 1) - 1, hy + 1, 1, hh - 2);
    R(c, '#7a3b2c', hx + hw - 7, hy + 3, 3, 3); R(c, '#4a2a20', hx + hw - 6, hy + 4, 1, 1);
    R(c, '#5a3a24', x + (w >> 1) - 2, hy + hh, 4, 2);
    for (let i = 0; i < 6; i++) { c.fillStyle = ['#e8c54a', '#d9608a', '#f3f0e2'][i % 3]; c.fillRect(x + 4 + i * 2, y + h - 6 + (i % 2), 1, 1); c.fillRect(x + w - 6 - i, y + 34 + (i % 3), 1, 1); }
  }
  // Athletenhaus: ein großes Haus, jedes gebaute Stockwerk wird als Fensterreihe sichtbar
  function athleteHouse(c, st) {
    const [x, y, w, h] = LG.houseRect, floors = LG.buildings.filter(b => b.kind === 'wing' && st.buildings[b.id] > 0).length;
    if (!floors) { plotEmpty(c, { rect: [x + 18, y + 70, 54, 54] }); return; }
    R(c, '#6e9b44', x, y, w, h);
    R(c, '#cbbd9c', x + (w >> 1) - 3, y + h - 34, 6, 34);   // Weg zur Tür
    const hx = x + 8, hy = y + 10, hw = w - 16, hh = h - 48;
    shadowRect(c, hx, hy, hw, hh, 4);
    R(c, '#3e3a36', hx, hy, hw, hh); R(c, '#b8574a', hx + 1, hy + 1, hw - 2, hh - 2);
    R(c, '#c96a5a', hx + 1, hy + 1, (hw >> 1) - 1, hh - 2);   // Satteldach, linke Hälfte heller
    R(c, '#8d3f35', hx + (hw >> 1), hy + 1, 1, hh - 2);
    const rows = 7, rh = Math.floor((hh - 8) / rows);
    for (let f = 0; f < rows; f++) {   // Dachfenster je Stockwerk (gebaut = erleuchtet)
      const yy = hy + hh - 6 - (f + 1) * rh, on = f < floors;
      for (const xx of [hx + 6, hx + 14, hx + hw - 20, hx + hw - 12]) { R(c, '#2b2622', xx, yy, 6, 4); R(c, on ? '#ffe9a6' : '#5a514a', xx + 1, yy + 1, 4, 2); }
    }
    R(c, '#f3ecdf', hx + (hw >> 1) - 12, hy + hh - 2, 24, 6); R(c, '#1f1d1a', hx + (hw >> 1) - 11, hy + hh - 1, 22, 4);   // Schild
    c.fillStyle = '#f3ecdf'; for (let i = 0; i < 9; i++) c.fillRect(hx + (hw >> 1) - 9 + i * 2, hy + hh + 1, 1, 1);
    for (let i = 0; i < 10; i++) { c.fillStyle = ['#e8c54a', '#d9608a', '#f3f0e2'][i % 3]; c.fillRect(x + 4 + (i % 5) * 3, y + h - 10 + (i % 2) * 3, 1, 1); c.fillRect(x + w - 18 + (i % 5) * 3, y + h - 12 + (i % 3) * 2, 1, 1); }
  }
  function plotEmpty(c, b) {
    const [x, y, w, h] = b.rect;
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { c.fillStyle = h2(xx, yy, 41) < 0.25 ? '#8f7650' : '#a48a61'; c.fillRect(xx, yy, 1, 1); }
    for (let i = 0; i < w; i++) { c.fillStyle = (i >> 1) % 2 ? '#f2efe6' : '#e2752e'; c.fillRect(x + i, y, 1, 1); c.fillRect(x + i, y + h - 1, 1, 1); }
    for (let i = 0; i < h; i++) { c.fillStyle = (i >> 1) % 2 ? '#f2efe6' : '#e2752e'; c.fillRect(x, y + i, 1, 1); c.fillRect(x + w - 1, y + i, 1, 1); }
    R(c, '#c9b48a', x + 8, y + 26, 10, 7); R(c, '#d8c59c', x + 9, y + 26, 6, 3);   // Sandhaufen
    R(c, SHADOW, x + 25, y + 13, 12, 7); R(c, '#f1efe8', x + 26, y + 10, 12, 7); R(c, '#2c2b28', x + 28, y + 12, 8, 1); R(c, '#2c2b28', x + 28, y + 14, 6, 1);
  }

  // ---------- Bäume ----------
  const TREE_PAL = [
    ['#264d24', '#336a2c', '#4b8a38', '#6aa64a'],
    ['#2f5a26', '#467a32', '#62973f', '#86b55a'],
    ['#1f3f22', '#2b5630', '#3d6e3a', '#568a4a'],
    ['#6b4a5a', '#b9869b', '#dcaec0', '#f2d6e1']
  ];
  function genTrees() {
    const r = mulberry(7), trees = [];
    const allB = () => LG.buildings.map(b => b.rect);
    const DECO_RECTS = [[528, 168, 162, 778], [507, 756, 30, 54], [156, 393, 10, 20], [156, 465, 10, 20]];
    function blocked(x, y, rad) {
      if (sd(x, y) < T.rout + 3 + rad) return true;
      if (x > SPR.x0 - 4 - rad && x < SPR.x1 + rad && y > SPR.y0 - 4 - rad && y < SPR.y1 + 4 + rad) return true;
      if (inR(x, y, TURF, rad + 2) || inR(x, y, DIRT, rad) || inR(x, y, ROAD, rad)) return true;
      if (x > 520 && y > 168) return true;
      if (pathAt(x, y, rad * 0.55)) return true;
      for (const [bx, by, bw, bh] of allB().concat(DECO_RECTS)) if (x > bx - rad * 0.6 && x < bx + bw + rad * 0.6 && y > by - rad * 0.6 && y < by + bh + rad * 0.6) return true;
      for (const t of trees) { const dx = t.x - x, dy = t.y - y; if (dx * dx + dy * dy < ((t.r + rad) * 0.72) ** 2) return true; }
      return false;
    }
    const zones = [[0, 0, 140, 946, 900, 5, 10], [140, 100, 515, 800, 160, 4, 8], [0, 770, 540, 852, 260, 4, 9], [522, 0, 690, 166, 150, 5, 9], [146, 180, 167, 700, 60, 3, 5]];
    for (const [x0, y0, x1, y1, n, rmin, rmax] of zones) for (let i = 0; i < n; i++) {
      const x = Math.round(x0 + r() * (x1 - x0)), y = Math.round(y0 + r() * (y1 - y0)), rad = Math.round(rmin + r() * (rmax - rmin));
      if (!blocked(x, y, rad)) trees.push({ x, y, r: rad, v: r() < 0.03 ? 3 : r() < 0.22 ? 1 : r() < 0.3 ? 2 : 0, s: Math.floor(r() * 1e6) });
    }
    for (let y = 236; y < 640; y += 15) trees.push({ x: 525, y: y + Math.round(r() * 4), r: 4, v: 1, s: y });   // Baumreihe am Fußweg
    for (const [x, y] of [[538, 400], [560, 420], [540, 470], [566, 500], [545, 540]]) trees.push({ x, y, r: 5, v: 0, s: x * y });
    trees.sort((a, b) => a.y - b.y);
    return trees;
  }
  function drawTree(c, t) {
    const pal = TREE_PAL[t.v], rr = mulberry(t.s);
    const blobs = [[0, 0, t.r]];
    if (t.r > 4) for (let i = 0; i < 3; i++) { const a = rr() * Math.PI * 2; blobs.push([Math.round(Math.cos(a) * t.r * 0.55), Math.round(Math.sin(a) * t.r * 0.55), Math.max(2, Math.round(t.r * 0.6))]); }
    c.fillStyle = 'rgba(16,30,12,.36)';
    for (const [bx, by, br] of blobs) disc(t.x + bx - 3, t.y + by + 3, br, (px, py) => c.fillRect(px, py, 1, 1));
    for (const [bx, by, br] of blobs) disc(t.x + bx, t.y + by, br, (px, py) => {
      const dx = px - t.x, dy = py - t.y, rel = Math.hypot(dx, dy) / (t.r + 1);
      const l = (dx - dy) / (t.r + 1) * 0.55 + (h2(px, py, 9) - 0.5) * 0.55 - rel * 0.35;
      c.fillStyle = pal[l > 0.32 ? 3 : l > 0.02 ? 2 : l > -0.32 ? 1 : 0];
      c.fillRect(px, py, 1, 1);
    });
  }

  // ---------- Deko rund um die Gebäude ----------
  const LIGHTS = [[225, 21], [321, 30], [441, 39], [192, 94], [288, 100], [408, 104], [162, 366], [162, 564], [509, 230], [509, 430], [509, 630]];
  function drawDecor(c) {
    rnd = mulberry(3);
    // Zaun um die Trainingsplätze
    c.fillStyle = '#3e4a3a';
    for (let x = TURF.x0; x < TURF.x1; x++) c.fillRect(x, TURF.y1, 1, 1);
    for (let y = 0; y < TURF.y1; y++) { c.fillRect(TURF.x0 - 1, y, 1, 1); c.fillRect(TURF.x1, y, 1, 1); }
    for (let x = TURF.x0; x < TURF.x1; x += 8) c.fillRect(x, TURF.y1 - 1, 1, 3);
    goal(c, 204, 102, 14, 4); goal(c, 402, 102, 14, 4);
    goal(c, 222, 118, 8, 3); goal(c, 252, 124, 8, 3); goal(c, 450, 128, 8, 3); goal(c, 471, 134, 3, 8);
    goal(c, 418, 214, 7, 3); goal(c, 440, 222, 3, 7);
    R(c, '#f4f4f0', COURT.x0 + 1, 187, 1, 10); R(c, '#e0782f', COURT.x0 + 2, 190, 3, 3);
    R(c, '#f4f4f0', COURT.x1 - 2, 187, 1, 10); R(c, '#e0782f', COURT.x1 - 5, 190, 3, 3);
    for (const [x, y] of LIGHTS) pole(c, x, y, y < 120 ? 34 : 26);
    // Bänke und Hütten westlich der Bahn
    for (const y of [300, 520, 620]) bench(c, 150, y, true);
    for (const x of [260, 360, 440]) bench(c, x, 116, false);
    flatRoof(c, 156, 393, 10, 20, ROOF.warm, 2); flatRoof(c, 156, 465, 10, 20, ROOF.warm, 2);
    // Hallenkomplex: Verbindungsbau, Garten mit Hochbeeten, Platz, Innenhof
    flatRoof(c, 528, 216, 114, 10, ROOF.dark); flatRoof(c, 548, 226, 24, 26, ROOF.dark);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const bx = 532 + i * 10, by = 258 + j * 26;
      R(c, '#6f5137', bx, by, 5, 20); R(c, '#4f3a28', bx + 1, by + 1, 3, 18);
      c.fillStyle = '#6fa043'; for (let k = 0; k < 6; k++) c.fillRect(bx + 1 + (k % 3), by + 2 + k * 3, 1, 1);
    }
    c.fillStyle = 'rgba(255,255,255,.18)';
    for (let yy = 340; yy < 378; yy += 4) for (let xx = 528; xx < 585; xx += 4) if (((xx + yy) >> 2) & 1) c.fillRect(xx, yy, 4, 4);
    for (let y = 386; y < 556; y += 10) { R(c, '#8d8f93', 572, y, 8, 1); }   // Fahrradständer
    R(c, '#d3d0c7', 636, 225, 18, 415);
    greenRoof(c, 654, 168, 36, 114);
    for (const yy of [206, 244]) R(c, '#c9c6bd', 654, yy, 36, 2);
    for (const [x, y] of [[660, 300], [672, 330], [660, 380]]) bench(c, x, y, false);
    c.fillStyle = '#eef0ea';
    c.fillRect(656, 422, 32, 1); c.fillRect(656, 615, 32, 1); c.fillRect(656, 422, 1, 194); c.fillRect(687, 422, 1, 194); c.fillRect(656, 518, 32, 1);
    // Parkplatz vor der Halle
    R(c, '#66676a', 564, 568, 76, 86);
    for (let x = 566; x < 638; x += 8) { R(c, '#e8e6df', x, 570, 1, 12); R(c, '#e8e6df', x, 640, 1, 12); }
    const carCols = ['#c8463a', '#e7e4dc', '#2f5f9a', '#3a3c40', '#8fa3b0', '#d9a33a', '#e7e4dc', '#4c7a4a'];
    [567, 583, 599, 615].forEach((x, i) => car(c, x + 1, 571, carCols[i]));
    [575, 591, 623].forEach((x, i) => car(c, x + 1, 642, carCols[i + 4]));
    // Biergarten mit Sonnenschirmen
    R(c, '#cdbb9a', 650, 648, 40, 52);
    for (const [x, y, col] of [[658, 656, '#f2efe6'], [674, 656, '#c43c2e'], [658, 676, '#c43c2e'], [674, 676, '#f2efe6'], [666, 692, '#f2efe6']]) {
      c.fillStyle = SHADOW; disc(x - 2, y + 2, 4, (px, py) => c.fillRect(px, py, 1, 1));
      c.fillStyle = col; disc(x, y, 4, (px, py) => c.fillRect(px, py, 1, 1));
      c.fillStyle = 'rgba(0,0,0,.15)'; disc(x, y, 4, (px, py, dx, dy) => { if (dx + dy > 1) c.fillRect(px, py, 1, 1); });
      R(c, '#6b5a48', x, y, 1, 1);
    }
    // Kleines Gebäude an der Lieblstraße, Mittelstreifen, parkende Autos
    flatRoof(c, 507, 756, 30, 54, ROOF.mid); vent(c, 514, 764); vent(c, 524, 790, 5, 4);
    for (let y = 652; y < 946; y += 10) R(c, '#d9d6cc', 551, y, 1, 5);
    car(c, 541, 700, '#3a3c40'); car(c, 541, 724, '#c8463a'); car(c, 559, 860, '#2f5f9a'); car(c, 541, 900, '#e7e4dc');
    // Sandiger Platz im Süden mit Fahrspuren
    c.fillStyle = 'rgba(0,0,0,.08)';
    for (let x = DIRT.x0 + 4; x < DIRT.x1 - 4; x++) { c.fillRect(x, 818 + Math.round(Math.sin(x / 9) * 2), 1, 1); c.fillRect(x, 826 + Math.round(Math.sin(x / 9) * 2), 1, 1); }
  }

  // Technik-Anlagen im Innenraum: Wurfring mit Käfig, Speer-Anlauf, Hochsprungmatte, Hürden auf der Sprintgeraden
  // ring = Käfig für Diskus/Hammer/Kugel (Wurf nach Süden), jav = Speer-Anlauf von Süden nach Norden [x, y0, y1]
  const TECH = { ring: [300, 250], jav: [420, 650, 606], hj: [424, 236, 16, 14], hurdles: [300, 345, 390, 435, 480, 525], sec: 0.305 };
  function techDecor(c) {
    const [rx, ry] = TECH.ring, A0 = Math.PI / 2, sec = TECH.sec, inside = (x, y) => sd(x, y) < T.rin - 3;
    // Wurfsektor 34,92° mit Weitenbögen alle 10 m (1 m = 4 px) und Weitentafeln
    c.fillStyle = 'rgba(255,255,255,.9)';
    for (const sg of [-1, 1]) for (let k = 8; k < 420; k += 0.5) { const x = rx + Math.cos(A0 + sg * sec) * k, y = ry + Math.sin(A0 + sg * sec) * k; if (!inside(x, y)) break; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
    for (let m = 10; m <= 90; m += 10) {
      const rr = m * 4; let last = null;
      c.fillStyle = m % 50 ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.8)';
      for (let a = -sec; a <= sec; a += 0.5 / rr) { const x = rx + Math.cos(A0 + a) * rr, y = ry + Math.sin(A0 + a) * rr; if (inside(x, y)) { c.fillRect(Math.round(x), Math.round(y), 1, 1); last = [x, y]; } }
      if (last && m % 20 === 0) { const bx = Math.round(rx + Math.cos(A0 + sec + 0.04) * rr) + 3, by = Math.round(ry + Math.sin(A0 + sec + 0.04) * rr) - 2; if (inside(bx + 6, by)) { R(c, SHADOW, bx + 1, by + 1, 8, 5); R(c, '#f4f4f0', bx, by, 8, 5); R(c, '#c43c2e', bx, by, 8, 1); } }
    }
    // Speerwurf-Sektor (gestrichelt) vom Anlauf im Süden nach Norden
    const [jx, jy0, jy1] = TECH.jav;
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (const sg of [-1, 1]) for (let k = 8; k < 300; k += 3) { const x = jx + Math.cos(-A0 + sg * 0.25) * k, y = jy1 + Math.sin(-A0 + sg * 0.25) * k; if (!inside(x, y)) break; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
    R(c, '#a85a44', jx - 3, jy1, 6, jy0 - jy1); R(c, '#f4f4f0', jx - 3, jy1, 1, jy0 - jy1); R(c, '#f4f4f0', jx + 2, jy1, 1, jy0 - jy1);
    c.strokeStyle = '#f4f4f0'; c.lineWidth = 1; c.beginPath(); c.arc(jx, jy1 + 6, 6, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); c.stroke();
    // Wurfring mit Käfig (offen nach Süden)
    disc(rx, ry, 3, (px, py) => { c.fillStyle = '#9c968a'; c.fillRect(px, py, 1, 1); });
    c.strokeStyle = '#f4f4f0'; c.beginPath(); c.arc(rx, ry, 3.5, 0, 7); c.stroke();
    R(c, SHADOW, rx - 6, ry - 6, 13, 13);
    c.strokeStyle = 'rgba(30,30,30,.9)'; c.lineWidth = 1.5; c.beginPath(); c.arc(rx, ry, 7, A0 + 0.75, A0 - 0.75 + Math.PI * 2); c.stroke();
    R(c, '#3a3631', Math.round(rx + Math.cos(A0 + 0.75) * 7) - 1, Math.round(ry + Math.sin(A0 + 0.75) * 7), 2, 2); R(c, '#3a3631', Math.round(rx + Math.cos(A0 - 0.75) * 7) - 1, Math.round(ry + Math.sin(A0 - 0.75) * 7), 2, 2);
    const [hx, hy, hw, hh] = TECH.hj;
    R(c, SHADOW, hx + 2, hy + 2, hw, hh); R(c, '#1d3f75', hx, hy, hw, hh); R(c, '#2f6fb3', hx + 1, hy + 1, hw - 2, hh - 2); R(c, '#4a8fd6', hx + 1, hy + 1, hw - 2, 1);
    R(c, '#3a3631', hx - 2, hy - 1, 2, 2); R(c, '#3a3631', hx - 2, hy + hh - 1, 2, 2); R(c, '#f2c500', hx - 1, hy, 1, hh);
    for (const y of TECH.hurdles) { R(c, 'rgba(0,0,0,.25)', SPR.x0 + 2, y + 2, SPR.x1 - SPR.x0 - 4, 1); R(c, '#f4f4f0', SPR.x0 + 1, y, SPR.x1 - SPR.x0 - 2, 1); for (let x = SPR.x0 + 3; x < SPR.x1 - 2; x += 5) R(c, '#1f1d1a', x, y + 1, 1, 1); }
  }

  function drawBuilding(c, b, lvl) {
    rnd = mulberry(b.id.length * 97 + b.rect[0]);
    if (b.kind === 'plot') { lvl ? cottage(c, b, LG.memberOf(b)) : plotEmpty(c, b); return; }
    if (b.kind === 'wing') return;   // wird einmal als Athletenhaus gezeichnet
    (BDRAW[b.id] || ((cc) => flatRoof(cc, ...b.rect, ROOF.light)))(c, b, lvl);
  }

  // ---------- öffentliche Schnittstelle ----------
  let ground = null, trees = null;
  function buildStatic(st) {
    if (!ground) ground = buildGround();
    if (!trees) trees = genTrees();
    const cv = mk(W, H), c = cv.getContext('2d');
    c.drawImage(ground, 0, 0);
    drawDecor(c);
    techDecor(c);
    for (const b of LG.buildings) drawBuilding(c, b, st.buildings[b.id] || 0);
    athleteHouse(c, st);
    for (const t of trees) drawTree(c, t);
    return cv;
  }

  const SEG_L = T.cy2 - T.cy1;
  const laneR = i => T.rin + 2.5 + T.laneW * (i % T.lanes);
  const perim = r => 2 * SEG_L + 2 * Math.PI * r;
  // Position auf einer Bahn (gegen den Uhrzeigersinn, Start unten auf der Zielgeraden Ost)
  function lanePos(r, s) {
    const C = Math.PI * r, Pm = 2 * SEG_L + 2 * C;
    s = ((s % Pm) + Pm) % Pm;
    if (s < SEG_L) return { x: T.cx + r, y: T.cy2 - s, a: -Math.PI / 2 };
    s -= SEG_L;
    if (s < C) { const th = s / r; return { x: T.cx + r * Math.cos(th), y: T.cy1 - r * Math.sin(th), a: Math.atan2(-Math.cos(th), -Math.sin(th)) }; }
    s -= C;
    if (s < SEG_L) return { x: T.cx - r, y: T.cy1 + s, a: Math.PI / 2 };
    s -= SEG_L;
    const th = Math.PI + s / r;
    return { x: T.cx + r * Math.cos(th), y: T.cy2 - r * Math.sin(th), a: Math.atan2(-Math.cos(th), -Math.sin(th)) };
  }
  // Pfade für Spaziergänger: Position entlang eines Polygonzugs
  const polyLen = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };
  function polyPos(pts, d) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay);
      if (d <= l || i === pts.length - 1) { const t = Math.max(0, Math.min(1, d / l)); return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, a: Math.atan2(by - ay, bx - ax) }; }
      d -= l;
    }
    return { x: pts[0][0], y: pts[0][1], a: 0 };
  }

  LG.map = {
    W, H, T, SPR, FIELD, TECH, RUNWAY, SAND, COURT, TURF, PATHS, LIGHTS, FINISH_Y, SEG_L,
    buildStatic, lanePos, laneR, perim, polyLen, polyPos, sd, mulberry, shadeHex,
    onTrackArea: (x, y) => sd(x, y) < T.rout + 2 || inR(x, y, SPR, 2),
    hitBuilding(x, y) {
      for (const b of LG.buildings) { const [bx, by, bw, bh] = b.rect; if (x >= bx && x < bx + bw && y >= by && y < by + bh) return b; }
      return null;
    }
  };
})();
