// FIGUREN: kleine Läufer-Sprites von oben (7×9 Pixel), in 8 Richtungen gedreht und zwischengespeichert.
(function () {
  'use strict';
  // Blickrichtung oben. h=Haare s=Haut t=Shirt k=Shirt dunkel p=Hose o=Schuh
  const F0 = ['....o..', '.s..s..', '..hhh..', '..hhh..', '.thhht.', '.ttttt.', '..kkks.', '..s....', '..o....'];
  const F1 = ['.......', '.......', '..hhh..', '.shhhs.', '.thhht.', '.ttttt.', '..kpk..', '..o.o..', '.......'];
  const F2 = F0.map(r => [...r].reverse().join(''));
  const FRAMES = [F0, F1, F2, F1];
  const S = 11, cache = new Map();

  function palette(m) {
    return { h: m.hair, s: m.skin, t: m.shirt, k: LG.map.shadeHex(m.shirt, -38), p: m.shorts, o: m.shoes || '#1b1b1f' };
  }
  function atlas(m) {
    const key = [m.hair, m.skin, m.shirt, m.shorts, m.shoes].join();
    if (cache.has(key)) return cache.get(key);
    const pal = palette(m), cv = document.createElement('canvas');
    cv.width = S * 4; cv.height = S * 8;
    const c = cv.getContext('2d');
    for (let d = 0; d < 8; d++) {
      const rot = d * Math.PI / 4, co = Math.cos(rot), si = Math.sin(rot);
      for (let f = 0; f < 4; f++) {
        const G = FRAMES[f];
        for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) {
          const dx = u + 0.5 - S / 2, dy = v + 0.5 - S / 2;
          const gx = Math.floor(co * dx + si * dy + 3.5), gy = Math.floor(-si * dx + co * dy + 4.5);
          const ch = G[gy] && G[gy][gx];
          if (ch && ch !== '.') { c.fillStyle = pal[ch]; c.fillRect(f * S + u, d * S + v, 1, 1); }
        }
      }
    }
    // dunkle Kontur, damit die Figuren auf Gras und Bahn gut lesbar sind
    const img = c.getImageData(0, 0, cv.width, cv.height), D = img.data, src = new Uint8ClampedArray(D), w = cv.width;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3]) continue;
      const cx = x % S, cy = y % S;
      const on = (dx, dy) => { const nx = cx + dx, ny = cy + dy; return nx >= 0 && ny >= 0 && nx < S && ny < S && src[((y + dy) * w + x + dx) * 4 + 3]; };
      if (on(1, 0) || on(-1, 0) || on(0, 1) || on(0, -1)) { D[i] = 24; D[i + 1] = 22; D[i + 2] = 20; D[i + 3] = 150; }
    }
    c.putImageData(img, 0, 0);
    cache.set(key, cv);
    return cv;
  }
  const dirOf = a => ((Math.round((a + Math.PI / 2) / (Math.PI / 4)) % 8) + 8) % 8;
  function draw(c, at, x, y, a, frame) {
    const rx = Math.round(x), ry = Math.round(y);
    c.fillStyle = 'rgba(15,25,12,.32)';
    c.fillRect(rx - 4, ry, 5, 3); c.fillRect(rx - 3, ry - 1, 3, 5);
    c.drawImage(at, (frame & 3) * S, dirOf(a) * S, S, S, rx - 5, ry - 5, S, S);
  }
  // Große Vorschau für Infofenster
  function preview(canvas, m, scale = 5) {
    const at = atlas(m), c = canvas.getContext('2d');
    canvas.width = S * scale; canvas.height = S * scale;
    c.imageSmoothingEnabled = false;
    c.drawImage(at, S, 0, S, S, 0, 0, S * scale, S * scale);
  }
  const NPC = {
    shirts: ['#d9d4c7', '#6c8fb5', '#b8574a', '#e3c35a', '#5d7d58', '#8b6aa8', '#2d3a4f', '#cf7c48'],
    hair: ['#2b211a', '#6b4528', '#cfae66', '#8c8c8c', '#a5552c'],
    skin: ['#f0c9a0', '#e1b086', '#c58b60', '#9a6644']
  };
  function npcMember(r = Math.random) {
    const p = a => a[Math.floor(r() * a.length)];
    return { shirt: p(NPC.shirts), shorts: p(['#2b2f3a', '#4a4f5c', '#6b5a48']), hair: p(NPC.hair), skin: p(NPC.skin) };
  }
  LG.sprites = { atlas, draw, preview, npcMember, S };
})();
