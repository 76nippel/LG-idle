// LEBEN AUF DEM GELÄNDE: Läufer:innen auf der Bahn, Spaziergänger, Kicker, Vögel, Wolkenschatten.
(function () {
  'use strict';
  const M = LG.map, T = M.T, SP = LG.sprites, rnd = Math.random;
  const A = LG.actors = { runners: [], npcs: [], kids: [], ball: null, birds: [], clouds: [], fx: [], boost: 0, time: 0 };
  const MODES = { lap: 'Dauerlauf', interval: 'Intervalle', drill: 'Sprints auf der Gegengeraden' };
  A.modeName = r => (r.grp === 'wurf' ? 'Wurftraining' : r.grp === 'sprung' ? 'Sprungtraining' : r.drill ? MODES.drill : MODES[r.mode] || MODES.lap);

  // ---- Läufer:innen = freigeschaltete Charaktere ----
  A.sync = function (st) {
    A.runners = A.runners.filter(r => st.chars[r.c.id] > 0 && LG.memberById[r.c.id] === r.c);
    for (const r of A.runners) r.at = SP.atlas(LG.comp.gearLook(st, r.c));   // Ausrüstung sichtbar
    LG.members.filter(c => st.chars[c.id] > 0).forEach((c, i) => {
      if (A.runners.some(r => r.c === c)) return;
      const r = M.laneR(i);
      const grp = LG.groupOf(c), disc = (c.distances || [])[0];
      A.runners.push({ c, grp, disc, hurdler: /h$|steeple/.test(disc || ''), at: SP.atlas(LG.comp.gearLook(st, c)), R: LG.rarityOf(c), lane: i % T.lanes, r, s: rnd() * M.perim(r), mode: grp === 'sprung' || grp === 'wurf' ? 'tech' : 'lap', modeT: 15 + rnd() * 25, drill: null, anim: 0, phase: rnd() * 6, x: 0, y: 0, a: 0, spd: 0, lift: 0 });
    });
  };
  function updRunner(r, dt, st, bf) {
    if (r.mode === 'tech') return updTech(r, dt, bf);
    const lvl = st.chars[r.c.id] || 1, k = r.c.stats, base = 18 + 1.6 * k.spd + 3 * Math.log2(lvl + 1);
    r.modeT -= dt;
    // Consistency: beständige Läufer:innen laufen öfter gleichmäßig, unbeständige öfter wechselhafte Intervalle
    if (r.modeT <= 0 && !r.drill && r.grp === 'sprint') { r.mode = rnd() < 0.25 ? 'lap' : 'drill'; r.modeT = 20 + rnd() * 30; }   // Sprinter:innen meist auf der Sprintgeraden
    if (r.modeT <= 0 && !r.drill) { const p = rnd(), lap = 0.15 + k.con * 0.055; r.mode = p < lap ? 'lap' : p < lap + (1 - lap) * 0.6 ? 'interval' : 'drill'; r.modeT = 25 + rnd() * 35; }
    if (r.drill) return updDrill(r, dt, bf);
    const f = r.mode === 'interval' ? (Math.sin(A.time * 0.45 + r.phase) > 0 ? 1.6 : 0.6) : 1;
    r.spd = base * f * bf;
    const P = M.perim(r.r), before = ((r.s % P) + P) % P;
    r.s += r.spd * dt;
    const after = ((r.s % P) + P) % P, entry = M.SEG_L + Math.PI * r.r;   // Beginn der Gegengeraden (West)
    if (r.mode === 'drill' && before < entry && after >= entry) {
      r.drill = { ph: 'up', reps: 2 + Math.floor(rnd() * 2) };
      r.x = T.cx - r.r; r.y = T.cy1;
    } else { const p = M.lanePos(r.r, r.s); r.x = p.x; r.y = p.y; r.a = p.a; }
    r.anim += r.spd * dt / 5;
  }
  function updDrill(r, dt, bf) {
    const d = r.drill, S = M.SPR;
    let v;
    if (d.ph === 'up') { v = -20; r.a = -Math.PI / 2; if (r.y <= S.y0 + 8) d.ph = 'sprint'; }
    else if (d.ph === 'sprint') { v = 80 * bf; r.a = Math.PI / 2; if (r.y >= S.y1 - 8) { d.reps--; d.ph = d.reps > 0 ? 'up' : 'back'; } }
    else {
      v = -20; r.a = -Math.PI / 2;
      if (r.y <= T.cy2) { r.drill = null; r.mode = 'lap'; r.modeT = 20 + rnd() * 30; r.s = 2 * M.SEG_L + Math.PI * r.r; return; }
    }
    r.y += v * dt; r.spd = Math.abs(v);
    r.lift = 0;
    if (r.hurdler && d.ph === 'sprint') for (const hy of M.TECH.hurdles) { const q = Math.abs(r.y - hy); if (q < 4) r.lift = Math.max(r.lift, 2.5 * Math.cos(q / 4 * Math.PI / 2)); }
    r.anim += Math.abs(v) * dt / (d.ph === 'sprint' ? 5 : 3.5);
  }

  // ---- Springer:innen und Werfer:innen an den Anlagen im Innenraum ----
  // Ablauf: hingehen, warten, Anlauf bzw. Drehung, Sprung bzw. Wurf (Gerät fliegt), kurze Pause, zurück
  A.shots = [];
  function station(r) {
    const TE = M.TECH, d = r.disc;
    if (d === 'weit' || d === 'drei') return { start: [M.RUNWAY.x0 + 6, 670], take: [330, 670], land: () => [344 + rnd() * (d === 'drei' ? 30 : 20), 670 + (rnd() - 0.5) * 6], lift: d === 'drei' ? 4 : 5 };
    if (d === 'hoch' || d === 'stab') return { start: [d === 'stab' ? 372 : 400, d === 'stab' ? 243 : 258], take: [420, 243], land: () => [430 + rnd() * 6, 240 + rnd() * 6], lift: d === 'stab' ? 10 : 6 };
    if (d === 'speer') return { start: [TE.jav[0], TE.jav[1]], take: [TE.jav[0], TE.jav[2] + 4], throw: [180, 300], dir: -Math.PI / 2, spread: 0.4 };
    return { start: [TE.ring[0] - 14, TE.ring[1] - 4], take: TE.ring, spin: true, throw: d === 'kugel' ? [50, 80] : d === 'hammer' ? [180, 300] : [160, 260], heavy: d, dir: Math.PI / 2, spread: 0.5 };   // 1 m = 4 px
  }
  function moveTo(r, x, y, v, dt) {
    const dx = x - r.x, dy = y - r.y, l = Math.hypot(dx, dy);
    if (l < 1) { r.x = x; r.y = y; return true; }
    const k = Math.min(l, v * dt); r.x += dx / l * k; r.y += dy / l * k; r.a = Math.atan2(dy, dx); r.anim += k / 4;
    return false;
  }
  function updTech(r, dt, bf) {
    const S = r.st || (r.st = station(r)), f = r.f || (r.f = { ph: 'walk', t: rnd() * 3 });
    if (!r.x && !r.y) { r.x = S.start[0] + (rnd() - 0.5) * 10; r.y = S.start[1] + (rnd() - 0.5) * 10; }
    r.lift = 0; f.t -= dt;
    if (f.ph === 'walk') { if (moveTo(r, S.start[0], S.start[1], 14, dt)) { f.ph = 'wait'; f.t = 1 + rnd() * 4 / bf; r.a = Math.atan2(S.take[1] - r.y, S.take[0] - r.x); } }
    else if (f.ph === 'wait') { if (f.t <= 0) f.ph = 'go'; }
    else if (f.ph === 'go') {
      if (moveTo(r, S.take[0], S.take[1], (S.spin ? 12 : 55) * bf, dt)) {
        if (S.spin) { f.ph = 'spin'; f.t = 1.1; }
        else if (S.throw) { throwShot(r, S); f.ph = 'rest'; f.t = 1.5; }
        else { f.ph = 'fly'; f.t = 0.45; f.from = [r.x, r.y]; f.to = S.land(); }
      }
    } else if (f.ph === 'spin') { r.a += 13 * dt; r.anim += dt * 8; if (f.t <= 0) { throwShot(r, S); f.ph = 'rest'; f.t = 1.4; } }
    else if (f.ph === 'fly') { const u = 1 - Math.max(0, f.t) / 0.45; r.x = f.from[0] + (f.to[0] - f.from[0]) * u; r.y = f.from[1] + (f.to[1] - f.from[1]) * u; r.lift = S.lift * Math.sin(u * Math.PI); if (f.t <= 0) { f.ph = 'rest'; f.t = 1.2; } }
    else if (f.ph === 'rest') { if (f.t <= 0) f.ph = 'walk'; }
    r.spd = 0;
  }
  function throwShot(r, S) {
    const [a, b] = S.throw, dist = a + rnd() * (b - a), ang = S.dir + (rnd() - 0.5) * S.spread;
    A.shots.push({ x0: r.x, y0: r.y, x1: r.x + Math.cos(ang) * dist, y1: r.y + Math.sin(ang) * dist, t: 0, dur: 0.6 + dist / 160, h: S.heavy === 'kugel' ? 5 : 16, kind: r.disc, stay: 2.5 });
  }

  // ---- Spaziergänger (teils mit Hund) ----
  function initNpcs() {
    const routes = [M.PATHS[0].pts, M.PATHS[0].pts, M.PATHS[2].pts, M.PATHS[3].pts, M.PATHS[4].pts, M.PATHS[4].pts, M.PATHS[1].pts];
    A.npcs = routes.map((pts, i) => {
      const len = M.polyLen(pts);
      return { pts, len, d: rnd() * len, dir: rnd() < 0.5 ? 1 : -1, v: 7 + rnd() * 5, at: SP.atlas(SP.npcMember()), anim: 0, dog: i % 3 === 0, x: 0, y: 0, a: 0, side: (rnd() - 0.5) * 3 };
    });
  }
  function updNpc(n, dt) {
    n.d += n.dir * n.v * dt;
    if (n.d > n.len) { n.d = n.len; n.dir = -1; }
    if (n.d < 0) { n.d = 0; n.dir = 1; }
    const p = M.polyPos(n.pts, n.d);
    n.a = n.dir > 0 ? p.a : p.a + Math.PI;
    n.x = p.x + Math.cos(p.a + Math.PI / 2) * n.side; n.y = p.y + Math.sin(p.a + Math.PI / 2) * n.side;
    n.anim += n.v * dt / 3.5;
  }

  // ---- Kicker auf dem Trainingsplatz Nord ----
  const PITCH = { x0: 122, y0: 14, x1: 298, y1: 98 };
  function initKids() {
    A.ball = { x: 210, y: 60, vx: 0, vy: 0 };
    const teams = [{ shirt: '#e0e0d8', shorts: '#2b2f3a' }, { shirt: '#c23b2b', shorts: '#f2efe6' }];
    A.kids = Array.from({ length: 8 }, (_, i) => {
      const t = teams[i % 2], nm = SP.npcMember();
      return { x: 140 + rnd() * 140, y: 25 + rnd() * 60, a: 0, anim: 0, at: SP.atlas({ ...nm, ...t }), ox: (rnd() - 0.5) * 40, oy: (rnd() - 0.5) * 30, v: 13 + rnd() * 6 };
    });
  }
  function updKids(dt) {
    const b = A.ball;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const fr = Math.pow(0.35, dt); b.vx *= fr; b.vy *= fr;
    if (b.x < PITCH.x0 || b.x > PITCH.x1) { b.vx *= -1; b.x = Math.max(PITCH.x0, Math.min(PITCH.x1, b.x)); }
    if (b.y < PITCH.y0 || b.y > PITCH.y1) { b.vy *= -1; b.y = Math.max(PITCH.y0, Math.min(PITCH.y1, b.y)); }
    let nearest = null, nd = 1e9;
    for (const k of A.kids) { const d = Math.hypot(b.x - k.x, b.y - k.y); if (d < nd) { nd = d; nearest = k; } }
    for (const k of A.kids) {
      const chase = k === nearest;
      const tx = chase ? b.x : b.x + k.ox, ty = chase ? b.y : b.y + k.oy;
      const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
      if (d > 1.5) { const v = Math.min(d * 2, k.v * (chase ? 1.3 : 0.8)); k.x += dx / d * v * dt; k.y += dy / d * v * dt; k.a = Math.atan2(dy, dx); k.anim += v * dt / 4; }
      if (chase && d < 3 && Math.hypot(b.vx, b.vy) < 12) {
        const ang = rnd() * Math.PI * 2, sp = 45 + rnd() * 40;
        b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
        k.ox = (rnd() - 0.5) * 40; k.oy = (rnd() - 0.5) * 30;
      }
    }
  }

  // ---- Wolkenschatten und Vögel ----
  function initClouds() {
    A.clouds = [0, 1, 2].map(i => {
      const w = 150, h = 90, cv = document.createElement('canvas'), c = cv.getContext('2d'), r = M.mulberry(i + 11);
      cv.width = w; cv.height = h; c.fillStyle = 'rgb(10,25,45)';
      for (let k = 0; k < 6; k++) {
        const cx = 30 + r() * 90, cy = 30 + r() * 30, rad = 16 + r() * 18;
        for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) if (x * x + y * y <= rad * rad) c.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
      return { cv, x: rnd() * M.W, y: 100 + i * 300 + rnd() * 100, v: 2 + rnd() * 2 };
    });
  }
  function updSky(dt) {
    for (const cl of A.clouds) { cl.x += cl.v * dt; if (cl.x > M.W + 20) { cl.x = -170; cl.y = rnd() * (M.H - 90); } }
    if (rnd() < dt / 12) {
      const n = 1 + Math.floor(rnd() * 4), y0 = rnd() * M.H, vy = (rnd() - 0.5) * 16;
      for (let i = 0; i < n; i++) A.birds.push({ x: -10 - i * 8, y: y0 + i * (rnd() * 8 - 4), vx: 32 + rnd() * 6, vy, ph: rnd() * 6 });
    }
    for (const b of A.birds) { b.x += b.vx * dt; b.y += b.vy * dt; b.ph += dt * 10; }
    A.birds = A.birds.filter(b => b.x < M.W + 20);
  }

  // ---- Trainer:innen am Westrand: feuern an, Sprechblasen ohne Text ----
  A.coaches = [
    { name: 'Kurt Ring', x: 157, y: 536, phase: 0, m: { shirt: '#2f3f6b', shorts: '#23252b', hair: '#9a9a9a', skin: '#e3b48a' } },
    { name: 'Doris Scheck', x: 159, y: 550, phase: 2.2, m: { shirt: '#b8574a', shorts: '#23252b', hair: '#c9a35a', skin: '#e3b48a' } }
  ].map(k => Object.assign(k, { a: 0, anim: 1, at: SP.atlas(k.m), base: k.y }));
  A.hitCoach = (x, y, rad = 7) => A.coaches.find(k => Math.hypot(k.x - x, k.base - y) < rad);
  const shouting = k => Math.sin(A.time * (A.boost > 0 ? 4 : 1.4) + k.phase) > 0.45;

  A.init = function (st) { initNpcs(); initKids(); initClouds(); A.sync(st); };
  A.update = function (dt, st) {
    A.time += dt;
    if (A.boost > 0) A.boost -= dt;
    const bf = A.boost > 0 ? 1.8 : 1;
    for (const r of A.runners) updRunner(r, dt, st, bf);
    for (const n of A.npcs) updNpc(n, dt);
    updKids(dt);
    updSky(dt);
    // Seltenheits-Effekte: Funkenspur hinter Epic/Legendary/Mythic
    for (const r of A.runners) {
      const o = r.R.order;
      if (o >= 2 && rnd() < dt * (o === 2 ? 3 : 9)) A.fx.push({ x: r.x + (rnd() - 0.5) * 6, y: r.y + (rnd() - 0.5) * 6, vx: 0, vy: -4, t: 0, life: 0.9, col: rnd() < 0.5 ? r.R.color : r.R.glow });
    }
    for (const f of A.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    for (const q of A.shots) q.t += dt;
    A.shots = A.shots.filter(q => q.t < q.dur + q.stay);
    A.fx = A.fx.filter(f => f.t < f.life);
  };
  // Freischalt-Explosion in Seltenheitsfarben
  A.burst = function (c) {
    const r = A.runners.find(q => q.c === c), R = LG.rarityOf(c);
    if (!r) return;
    const n = 14 + R.order * 12;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, v = 15 + rnd() * (20 + R.order * 12);
      A.fx.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.8 + rnd() * 0.8, col: i % 2 ? R.color : R.glow });
    }
  };
  A.hitRunner = (x, y, rad = 7) => {
    let best = null, bd = rad;
    for (const r of A.runners) { const d = Math.hypot(r.x - x, r.y - y); if (d < bd) { bd = d; best = r; } }
    return best;
  };
  A.trainingCounts = () => {
    const c = { lap: 0, interval: 0, drill: 0 };
    for (const r of A.runners) c[r.drill ? 'drill' : r.mode === 'interval' ? 'interval' : 'lap']++;
    return c;
  };

  // ---- Zeichnen (Weltkoordinaten) ----
  const LOCK = ['.ddd.', 'd...d', 'd...d', 'ggggg', 'gyyyg', 'gy.yg', 'ggggg'];
  function icon(c, rows, x, y, pal) { rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { c.fillStyle = pal[ch]; c.fillRect(x + i, y + j, 1, 1); } })); }
  A.drawOverlays = function (c, st, sel) {
    const t = A.time, money = st.meters, lvlTeam = LG.eco.level(st);
    const wings = LG.buildings.filter(b => b.kind === 'wing'), built = wings.filter(b => st.buildings[b.id] > 0);
    const houseB = { rect: LG.houseRect, kind: 'wing', id: 'west_1' };   // Athletenhaus: ein gemeinsames Symbol für alle Stockwerke
    for (const b of LG.buildings.filter(b => b.kind !== 'wing').concat([houseB])) {
      const [x, y, w, h] = b.rect, wingHouse = b === houseB, cx = x + (w >> 1);
      const lvl = wingHouse ? built.length : st.buildings[b.id] || 0;
      if (!lvl) {
        if (b.kind !== 'plot' && !wingHouse) { c.fillStyle = 'rgba(28,26,36,.45)'; c.fillRect(x, y, w, h); }
        const ready = LG.eco.canUnlock(st, wingHouse ? wings[0] : b);
        icon(c, LOCK, cx - 2, y + (h >> 1) - 4 + (ready ? Math.round(Math.sin(t * 5)) : 0), { d: '#2b2b2e', g: ready ? '#3f8f3a' : '#8a6b20', y: ready ? '#7fd06a' : '#e6b84a' });
      } else {
        // Fahne in Shirtfarbe der Bewohner:in
        const fx = x + 3, fy = y + 2, col = wingHouse ? '#c43c2e' : LG.memberOf(b).shirt, wv = Math.floor(t * 4 + x) % 2;
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(fx - 1, fy + 1, 1, 7);
        c.fillStyle = '#2b2b2e'; c.fillRect(fx, fy - 1, 1, 8);
        c.fillStyle = col; c.fillRect(fx + 1, fy - 1, 4, 2); c.fillRect(fx + 1 + wv, fy + 1, 4 - wv, 1);
        if (wingHouse ? built.some(q => money >= LG.eco.upCost(q, st.buildings[q.id])) || wings.some(q => !st.buildings[q.id] && LG.eco.canUnlock(st, q)) : money >= LG.eco.upCost(b, lvl)) {
          const ay = y - 6 + Math.round(Math.sin(t * 4 + x) * 1.5);
          icon(c, ['..a..', '.aaa.', 'aaaaa', '.aaa.', '.aaa.'], cx - 2, ay, { a: '#4fd05a' });
          c.fillStyle = '#1d5a22'; c.fillRect(cx - 2, ay + 5, 5, 1);
        }
      }
      if (sel && sel.type === 'b' && (wingHouse ? wings.some(q => q.id === sel.id) : sel.id === b.id) && Math.floor(t * 3) % 2) {
        c.strokeStyle = '#ffe36b'; c.lineWidth = 1; c.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
      }
    }
  };
  A.drawEntities = function (c, sel) {
    const list = [];
    for (const r of A.runners) list.push([r.y, r]);
    for (const n of A.npcs) list.push([n.y, n]);
    for (const k of A.kids) list.push([k.y, k]);
    for (const k of A.coaches) { const s = shouting(k); k.y = k.base - (s && Math.sin(A.time * 14 + k.phase) > 0 ? 1 : 0); k.anim = s ? (Math.floor(A.time * 6) & 1 ? 1 : 3) : 1; list.push([k.y, k]); }
    list.sort((p, q) => p[0] - q[0]);
    for (const [, e] of list) {
      if (e.dog) {   // Hund läuft hinterher
        const dx = e.x - Math.cos(e.a) * 6 + 2, dy = e.y - Math.sin(e.a) * 6 + 1;
        c.fillStyle = 'rgba(15,25,12,.3)'; c.fillRect(Math.round(dx) - 2, Math.round(dy) + 1, 4, 2);
        c.fillStyle = '#8a5a30'; c.fillRect(Math.round(dx) - 2, Math.round(dy) - 1, 4, 2);
        c.fillStyle = '#5c3a1e'; c.fillRect(Math.round(dx + Math.cos(e.a) * 2), Math.round(dy + Math.sin(e.a) * 2) - 1, 1, 1);
      }
      if (e.R && e.R.order >= 1) {   // farbiger Schein unter den Füßen ab Rare
        const x = Math.round(e.x), y = Math.round(e.y), pulse = e.R.order >= 3 ? 0.35 + 0.25 * Math.sin(A.time * 5 + e.phase) : 0.4;
        c.globalAlpha = pulse; c.fillStyle = e.R.color;
        c.fillRect(x - 4, y - 1, 9, 5); c.fillRect(x - 3, y - 2, 7, 7);
        if (e.R.order >= 3) { c.fillStyle = e.R.glow; c.fillRect(x - 5, y, 11, 3); c.fillRect(x - 1, y - 4, 3, 11); }
        c.globalAlpha = 1;
      }
      SP.draw(c, e.at, e.x, e.y - (e.lift || 0), e.a, Math.floor(e.anim));
    }
    for (const q of A.shots) {   // fliegende Geräte, danach kurz liegend
      const u = Math.min(1, q.t / q.dur), x = q.x0 + (q.x1 - q.x0) * u, y = q.y0 + (q.y1 - q.y0) * u, l = q.h * Math.sin(u * Math.PI);
      c.globalAlpha = q.t > q.dur ? Math.max(0, 1 - (q.t - q.dur) / q.stay) : 1;
      if (l > 0.5) { c.fillStyle = 'rgba(15,25,12,.3)'; c.fillRect(Math.round(x), Math.round(y), 2, 1); }
      if (q.kind === 'speer') { c.strokeStyle = '#ece6d6'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 2, y - l - 2); c.lineTo(x + 2, y - l + 2); c.stroke(); }
      else { c.fillStyle = q.kind === 'diskus' ? '#c9a466' : '#4a4740'; c.fillRect(Math.round(x), Math.round(y - l), 2, 2); }
      c.globalAlpha = 1;
    }
    for (const k of A.coaches) if (shouting(k)) {   // kleine Ruf-Sprechblase
      const x = Math.round(k.x) + 3, y = Math.round(k.base) - 13;
      c.fillStyle = '#1f1d1a'; c.fillRect(x - 1, y - 1, 8, 6); c.fillRect(x, y + 5, 2, 1);
      c.fillStyle = '#ffffff'; c.fillRect(x, y, 6, 4); c.fillRect(x + 1, y + 4, 1, 1);
      c.fillStyle = '#1f1d1a'; c.fillRect(x + 7, y - 2, 1, 1); c.fillRect(x + 8, y + 1, 1, 1); c.fillRect(x + 7, y + 4, 1, 1);   // Ruf-Striche
    }
    for (const f of A.fx) {
      c.globalAlpha = Math.max(0, 1 - f.t / f.life); c.fillStyle = f.col;
      c.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    }
    c.globalAlpha = 1;
    const b = A.ball;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(Math.round(b.x) - 1, Math.round(b.y) + 1, 2, 1);
    c.fillStyle = '#ffffff'; c.fillRect(Math.round(b.x), Math.round(b.y) - 1, 2, 2);
    c.fillStyle = '#222'; c.fillRect(Math.round(b.x), Math.round(b.y) - 1, 1, 1);
    if (sel && sel.type === 'm') {
      const r = A.runners.find(q => q.c.id === sel.id);
      if (r) {
        const bob = Math.round(Math.sin(A.time * 6));
        c.fillStyle = '#ffe36b';
        c.fillRect(Math.round(r.x) - 1, Math.round(r.y) - 11 + bob, 3, 1); c.fillRect(Math.round(r.x), Math.round(r.y) - 10 + bob, 1, 1);
      }
    }
  };
  A.drawSky = function (c) {
    c.globalAlpha = 0.09;
    for (const cl of A.clouds) c.drawImage(cl.cv, Math.round(cl.x), Math.round(cl.y));
    c.globalAlpha = 1;
    for (const b of A.birds) {
      const x = Math.round(b.x), y = Math.round(b.y), up = Math.sin(b.ph) > 0;
      c.fillStyle = 'rgba(15,25,12,.22)'; c.fillRect(x - 8, y + 12, 3, 1);
      c.fillStyle = '#2a2a2e'; c.fillRect(x, y, 1, 1);
      if (up) { c.fillRect(x - 1, y - 1, 1, 1); c.fillRect(x + 1, y - 1, 1, 1); } else { c.fillRect(x - 1, y, 1, 1); c.fillRect(x + 1, y, 1, 1); }
    }
  };
})();
