// SPIELSCHLEIFE: Kamera (ziehen, zoomen, Pinch), Antippen, Idle-Ticks, Offline-Fortschritt, Speichern, Tag/Nacht.
(function () {
  'use strict';
  const M = LG.map, E = LG.eco, A = LG.actors, UI = LG.ui, F = LG.fmt;
  const cv = document.getElementById('world'), ctx = cv.getContext('2d');
  const cam = { x: M.T.cx, y: 440, z: 2, tx: null, ty: null };
  let st, staticCv, dpr = 1, vw = 0, vh = 0, sel = null, lastLogic = Date.now(), lastSave = Date.now(), lastGoal = 0, level = 1, week = -1, offline = 0, dailyT = 0, dailyPending = 0, achT = 0, boardT = 0, cheerHeat = 0, cheerT = 0;
  const X = LG.extras, taskSeen = new Set();
  const floats = [];

  const G = LG.game = {
    get st() { return st; },
    staticCanvas: () => staticCv,
    toScreen: (x, y) => w2s(x, y),
    select(s) { sel = s; },
    focus(b) {
      const [x, y, w, h] = b.rect;
      if (cam.z < 2.2) cam.z = Math.min(2.6, maxZ());
      cam.tx = x + w / 2; cam.ty = y + h / 2 + (vw < 700 ? vh * 0.26 / cam.z : 0);   // am Handy über dem Infofenster zeigen
    },
    cheer(wx, wy) {
      const now = performance.now();   // Dauertippen lohnt nicht: je schneller, desto weniger pro Tipp
      cheerHeat = Math.max(0, cheerHeat - (now - cheerT) / 1000) + 1; cheerT = now;
      const gain = E.cheerGain(st) * Math.min(1, 2 / cheerHeat);
      E.earn(st, gain); st.cheers++; LG.audio.sfx('clap');
      A.boost = LG.config.cheerBoostSec;
      if (wx === undefined) { const r = A.runners[Math.floor(Math.random() * A.runners.length)]; wx = r ? r.x : M.T.cx; wy = r ? r.y : M.T.cy1; }
      floats.push({ x: wx, y: wy, t: 0, text: '+' + F.m(gain) });
      UI.hud(true);
    },
    onChange(kind, b) {
      st.cnt.builds++;
      if (kind === 'unlock') {
        A.sync(st);
        UI.toast(b.kind === 'wing' ? `${b.name} gebaut! Im Athletenhaus ist jetzt Platz für ${LG.comp.houseSlots(st)}.` : `${b.name} freigeschaltet! Hier wohnt ${LG.memberOf(b).name}.`, 'good');
      }
      if (b && (b.kind === 'plot' || b.kind === 'wing') || kind === 'unlock') staticCv = M.buildStatic(st);
      if (b) { const [x, y, w] = b.rect; floats.push({ x: x + w / 2, y, t: 0, text: kind === 'unlock' ? 'Neu!' : 'Stufe ' + st.buildings[b.id] }); }
      LG.store.save(st); UI.hud(true);
    },
    doubleOffline() {   // einmal pro Rückkehr
      if (!offline) return;
      E.earn(st, offline); LG.audio.sfx('coin'); A.boost = LG.config.cheerBoostSec;
      UI.toast(`Verdoppelt! +${F.m(offline)}`, 'good'); offline = 0; LG.store.save(st); UI.hud(true);
    },
    claimDaily() {
      const d = st.daily, today = dayKey(0);
      if (d.last === today) return;
      d.streak = d.last === dayKey(-1) ? d.streak + 1 : 1; d.last = today;
      const gain = dailyPending || dailyGain(d.streak); dailyPending = 0;   // so viel wie angezeigt
      E.earn(st, gain); LG.audio.sfx('coin');
      UI.toast(`Tag ${d.streak}: +${F.m(gain)}`, 'good'); LG.store.save(st); UI.hud(true);
    },
    onChar(kind, c, before) {
      if (kind === 'unlock') { LG.audio.sfx('fanfare'); A.sync(st); A.burst(c); sel = { type: 'm', id: c.id, follow: true }; UI.reveal(c); }
      else {
        st.cnt.trains++;
        const r = A.runners.find(q => q.c === c), L = st.chars[c.id];
        if (r) floats.push({ x: r.x, y: r.y, t: 0, text: 'Stufe ' + L });
        const hit = LG.config.levelMilestones.filter(ms => before < ms && L >= ms);   // Meilenstein überschritten
        if (hit.length) { UI.toast(`${c.name} erreicht Stufe ${hit[hit.length - 1]}: Leistung ×${String(+(LG.config.milestoneFactor ** hit.length).toFixed(2)).replace(".", ",")}!`, 'good'); if (r) A.burst(c); }
      }
      LG.store.save(st); UI.hud(true);
    },
    replaceState(ns) {
      st = ns; LG.comp.ensure(st); LG.extras.ensure(st); achT = 0; level = E.level(st); A.runners = []; A.sync(st);
      staticCv = M.buildStatic(st); LG.store.save(st); UI.hud(true);
    }
  };

  // ---------- Kamera ----------
  const minZ = () => Math.max(vw / M.W, vh / M.H);   // Karte füllt immer den ganzen Bildschirm
  const maxZ = () => 8;
  function clampCam() {
    cam.z = Math.max(minZ(), Math.min(maxZ(), cam.z));
    const hw = vw / 2 / cam.z, hh = vh / 2 / cam.z;
    cam.x = hw * 2 >= M.W ? M.W / 2 : Math.max(hw, Math.min(M.W - hw, cam.x));
    cam.y = hh * 2 >= M.H ? M.H / 2 : Math.max(hh, Math.min(M.H - hh, cam.y));
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    vw = cv.clientWidth || innerWidth; vh = cv.clientHeight || innerHeight;   // Größe der Fläche selbst (iPhone-App: inkl. Statusleiste)
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    clampCam();
  }
  const s2w = (sx, sy) => ({ x: (sx - vw / 2) / cam.z + cam.x, y: (sy - vh / 2) / cam.z + cam.y });
  const w2s = (wx, wy) => ({ x: (wx - cam.x) * cam.z + vw / 2, y: (wy - cam.y) * cam.z + vh / 2 });
  function zoomAt(sx, sy, f) {
    const w = s2w(sx, sy);
    cam.z = Math.max(minZ(), Math.min(maxZ(), cam.z * f));
    cam.x = w.x - (sx - vw / 2) / cam.z; cam.y = w.y - (sy - vh / 2) / cam.z;
    cam.tx = cam.ty = null; clampCam();
  }

  // ---------- Eingabe ----------
  const ptrs = new Map();
  let drag = null, pinch = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, t: performance.now(), moved: 0 };
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z }; drag = null;
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) {
      if (e.pointerType === 'mouse') { const w = s2w(e.clientX, e.clientY); cv.style.cursor = (A.hitRunner(w.x, w.y, Math.max(7, 14 / cam.z)) || M.hitBuilding(w.x, w.y) || M.onTrackArea(w.x, w.y)) ? 'pointer' : 'grab'; }
      return;
    }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.z * d / pinch.d / cam.z);
    } else if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      if (drag.moved > 5) { if (sel) sel.follow = false; cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; cam.tx = cam.ty = null; clampCam(); cv.style.cursor = 'grabbing'; }
    }
  });
  function up(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (drag && drag.moved <= 5 && performance.now() - drag.t < 500 && !pinch) tap(e.clientX, e.clientY);
    if (ptrs.size < 2) pinch = null;
    drag = null; cv.style.cursor = 'grab';
  }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());

  function tap(sx, sy) {
    const w = s2w(sx, sy);
    const r = A.hitRunner(w.x, w.y, Math.max(7, 24 / cam.z));   // ca. 24 px Fingerradius
    if (r) { sel = { type: 'm', id: r.c.id, follow: true }; UI.open('member', r.c.id); return; }
    const k = A.hitCoach(w.x, w.y, Math.max(7, 20 / cam.z));
    if (k) { sel = null; UI.open('coach'); return; }
    const b = M.hitBuilding(w.x, w.y);
    if (b && b.kind === 'wing') { sel = { type: 'b', id: b.id }; UI.open('house'); return; }
    if (b) { sel = { type: 'b', id: b.id }; UI.open('building', b.id); return; }
    if (M.onTrackArea(w.x, w.y)) { sel = { type: 'track' }; G.cheer(w.x, w.y); UI.open('track'); return; }
    sel = null; UI.close();
  }

  // ---------- Tägliche Belohnung ----------
  const dayKey = off => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  // Belohnung wächst mit der Serie (ab Tag 7 voll): Minuten Teamleistung
  const dailyGain = n => Math.max(500 * n, E.rate(st) * 60 * LG.config.dailyMinutes * Math.min(n, 7));
  function checkDaily() {
    const d = st.daily;
    if (d.last === dayKey(0) || d.offered === dayKey(0)) return;
    d.offered = dayKey(0);
    const n = d.last === dayKey(-1) ? d.streak + 1 : 1;
    const boxes = Array.from({ length: 7 }, (_, i) => `<i class="${i < n ? 'on' : ''}${i === Math.min(n, 7) - 1 ? ' now' : ''}">${i + 1}</i>`).join('');
    UI.queueModal(`<h2>Tägliche Belohnung</h2><p>${n > 1 ? `Tag ${n} in Folge! ` : ''}Komm jeden Tag vorbei, die Belohnung wächst bis Tag 7.</p><div class="days">${boxes}</div><p class="big">+${F.m(dailyPending = dailyGain(n))}</p><div class="buy"><button class="btn" data-act="daily">Abholen</button></div>`);
  }

  // ---------- Logik ----------
  function grant(sec, showModal) {
    const cap = E.offlineCapSec(st), eff = Math.min(sec, cap), gain = E.rate(st) * eff * (showModal ? E.offlineFactor(st) : 1);
    E.earn(st, gain);
    if (showModal && gain > 0) {
      offline = gain;
      UI.modal(`<h2>Willkommen zurück!</h2><p>Du warst ${F.dur(sec)} weg. Das Team hat in der Zeit trainiert${sec > cap ? ` (maximal ${F.dur(cap)} – mehr gibt es mit Flutlicht)` : ''}:</p><p class="big">+${F.m(gain)}</p><p class="muted">Das sind ${F.int(gain / 400)} Stadionrunden. ${LG.weather.types[LG.weather.now()].name} draußen gerade.${X.tasksReady(st) ? ' Eine Tagesaufgabe wartet auf dich.' : ''}</p><div class="buy"><button class="btn red" data-act="offx2">Anfeuern: verdoppeln<small>+${F.m(gain)}</small></button><button class="btn alt" data-act="mclose">Weiter</button></div>`);
    }
  }
  function logic() {
    const now = Date.now();
    let dt = (now - lastLogic) / 1000;
    lastLogic = now;
    if (dt > 5) grant(dt, dt > 60); else if (dt > 0) E.tick(st, dt);
    const L = E.level(st);
    if (L > level) {
      level = L;
      const nb = LG.buildings.filter(b => b.unlock.level === L);
      UI.toast(`Team-Level ${L}!` + (nb.length ? ` Neu verfügbar: ${nb.map(b => b.name).join(', ')}` : ''), 'good');
    }
    if (now - lastGoal > 500) {
      lastGoal = now;
      const got = E.checkGoals(st);
      if (got.length === 1) UI.toast(`Ziel erreicht: ${got[0].name}! Dauerhaft +5 %`, 'good');
      else if (got.length) UI.toast(`${got.length} Ziele erreicht (bis ${got[got.length - 1].name})! Dauerhaft +${got.length * 5} %`, 'good');
    }
    if (now - dailyT > 30e3) { dailyT = now; checkDaily(); }
    if (now - achT > 1000) {   // Erfolge, Tagesaufgaben, Rangliste
      const first = !achT; achT = now;
      X.rollTasks(st); LG.notify.tick(st);
      const got = X.checkAch(st);
      if (got.length && first) { if (got.length > 1) UI.toast(`${got.length} Abzeichen schon verdient – siehe Ziele`, 'good'); else UI.toast(`Abzeichen: ${got[0].name}`, 'good'); }
      else if (got.length) { LG.audio.sfx('fanfare'); for (const a of got) UI.toast(`Abzeichen: ${a.name}!`, 'good'); }
      st.tasks.list.forEach((t, i) => { const k = st.tasks.day + i; if (!t.claimed && !taskSeen.has(k) && X.taskProg(st, t) >= 1) { taskSeen.add(k); if (!first) UI.toast(`Tagesaufgabe geschafft: ${X.taskName(t)}. Belohnung unter Ziele abholen.`, 'good'); } });
      if (st.board.name && now - boardT > 600e3) { boardT = now; LG.board.send(st).catch(() => {}); }
    }
    const wk = LG.comp.nowWeek(st);
    if (wk !== week) {   // neue Wettkampfwoche
      if (week >= 0) { const evs = LG.comp.events(st, wk), wi = LG.comp.weekInfo(wk); UI.toast(`${wi.week === 1 ? 'Neue Saison ' + wi.season + '! ' : ''}Wettkampfwoche ${wi.week}: ${evs.length} Wettkämpfe`, 'good'); }
      week = wk;
    }
    if (now - lastSave > LG.config.autosaveSec * 1000) { lastSave = now; LG.store.save(st); }
    return Math.min(dt, 0.1);
  }

  // ---------- Tag & Nacht (echte Uhrzeit) ----------
  function nightFactor() {
    const d = new Date(), h = LG.debugHour ?? d.getHours() + d.getMinutes() / 60;
    if (h >= 7 && h < 17) return 0;
    if (h >= 17 && h < 19.5) return (h - 17) / 2.5;
    if (h >= 5 && h < 7) return 1 - (h - 5) / 2;
    return 1;
  }
  function drawNight(c, n) {
    if (n <= 0) return;
    const warm = Math.sin(Math.min(1, n) * Math.PI);   // Abend- und Morgenrot in der Dämmerung
    if (warm > 0.02) { c.fillStyle = `rgba(255,110,40,${0.2 * warm})`; c.fillRect(0, 0, M.W, M.H); }
    c.fillStyle = `rgba(14,20,48,${0.5 * n})`;
    c.fillRect(0, 0, M.W, M.H);
    c.globalCompositeOperation = 'lighter';
    const trackLights = st.upg.flutlicht > 0, on = n > 0.35;   // Flutlicht geht in der Dämmerung an, ausgebaut heller
    M.LIGHTS.forEach(([x, y], i) => {
      if (i >= 6 && !on) return;
      const rad = i < 6 ? 60 : trackLights ? 95 : 70, gr = c.createRadialGradient(x, y, 2, x, y, rad);
      gr.addColorStop(0, `rgba(255,236,180,${(i < 6 || trackLights ? 0.32 : 0.22) * n})`); gr.addColorStop(1, 'rgba(255,236,180,0)');
      c.fillStyle = gr; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    });
    c.fillStyle = `rgba(255,214,120,${0.6 * n})`;   // erleuchtete Fenster/Oberlichter
    for (let yy = 353; yy < 365; yy += 5) for (let xx = 590; xx < 631; xx += 5) c.fillRect(xx, yy, 3, 2);
    c.globalCompositeOperation = 'source-over';
  }

  // ---------- Zeichnen ----------
  let lastFrame = performance.now();
  function frame(now) {
    const fdt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    logic();
    if (LG.arena && LG.arena.open) { LG.arena.frame(fdt); UI.hud(); requestAnimationFrame(frame); return; }   // Stadion verdeckt die Karte
    A.update(fdt, st);
    if (sel && sel.follow) {   // Kamera folgt der ausgewählten Läufer:in
      const r = A.runners.find(q => q.c.id === sel.id);
      if (r) { cam.tx = r.x; cam.ty = r.y + (vw < 700 ? vh * 0.26 / cam.z : 0); }
    }
    if (cam.tx !== null) { const k = 1 - Math.pow(0.002, fdt); cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k; if (Math.hypot(cam.tx - cam.x, cam.ty - cam.y) < 0.5) cam.tx = cam.ty = null; clampCam(); }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#598737'; ctx.fillRect(0, 0, cv.width, cv.height);
    const k = cam.z * dpr, ox = Math.round(vw / 2 * dpr - cam.x * k), oy = Math.round(vh / 2 * dpr - cam.y * k);
    ctx.setTransform(k, 0, 0, k, ox, oy);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(staticCv, 0, 0);
    A.drawOverlays(ctx, st, sel);
    A.drawEntities(ctx, sel);
    A.drawSky(ctx);
    drawNight(ctx, nightFactor());

    // Bildschirm-Ebene: Wetter, Namensschilder und schwebende Zahlen
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    LG.weather.draw(ctx, vw, vh, fdt);
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    let label = null;
    if (sel && sel.type === 'b') { const b = E.byId[sel.id], [x, y, w] = b.rect; label = { x: x + w / 2, y: y - 4, t: b.kind === 'wing' ? 'Athletenhaus' : b.name }; }
    if (sel && sel.type === 'm') { const r = A.runners.find(q => q.c.id === sel.id); if (r) label = { x: r.x, y: r.y - 12, t: r.c.name }; }
    if (label) {
      const p = w2s(label.x, label.y);
      ctx.font = '16px "Jersey 10", system-ui, sans-serif';
      const tw = ctx.measureText(label.t).width + 12;
      ctx.fillStyle = '#1f1d1a'; ctx.fillRect(Math.round(p.x - tw / 2) - 2, Math.round(p.y) - 22, tw + 4, 22);
      ctx.fillStyle = '#f3ecdf'; ctx.fillRect(Math.round(p.x - tw / 2), Math.round(p.y) - 20, tw, 18);
      ctx.fillStyle = '#1f1d1a'; ctx.fillText(label.t, p.x, p.y - 4);
    }
    ctx.font = '19px "Jersey 10", system-ui, sans-serif';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.t += fdt;
      if (f.t > 1.4) { floats.splice(i, 1); continue; }
      const p = w2s(f.x, f.y);
      ctx.globalAlpha = Math.min(1, 2 * (1.4 - f.t));
      ctx.fillStyle = '#1f1d1a'; ctx.fillText(f.text, p.x + 1, p.y - 10 - f.t * 30 + 1);
      ctx.fillStyle = '#fff3b0'; ctx.fillText(f.text, p.x, p.y - 10 - f.t * 30);
      ctx.globalAlpha = 1;
    }
    UI.hud();
    requestAnimationFrame(frame);
  }

  // ---------- Start ----------
  function start(hot) {
    st = LG.store.load() || (hot && hot.save ? LG.store.sanitize(hot.save) : LG.store.defaults());
    LG.comp.ensure(st); LG.extras.ensure(st);
    level = E.level(st);
    const away = (Date.now() - st.last) / 1000;
    lastLogic = Date.now();
    UI.init();
    staticCv = M.buildStatic(st);
    A.init(st);
    resize();
    cam.z = Math.max(minZ(), vw < 700 ? vw / 350 : Math.min(3, (vh - 140) / 640));   // Handy: ganze Bahnbreite sichtbar
    cam.x = M.T.cx; cam.y = 440; clampCam();
    addEventListener('resize', resize);
    if (X.migrated) { X.migrated = false; UI.modal(`<h2>Neues Balancing</h2><p>Das Spiel dauert jetzt viel länger. Dein Spielstand war weit über dem, was mit den neuen Regeln möglich ist, darum startest du neu. Name und Rangliste bleiben.</p><div class="buy"><button class="btn" data-act="mclose">Los geht's</button></div>`); }
    else if (away > 60) grant(away, true); else if (away > 0) E.tick(st, away);
    const save = () => LG.store.save(st);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    addEventListener('pagehide', save);
    window.claude?.hot?.snapshot?.(() => ({ save: st }));
    document.getElementById('loading').remove();
    UI.hud(true);
    requestAnimationFrame(frame);
  }
  const boot = () => (window.claude?.hot?.ready ? window.claude.hot.ready(d => start(d || {})) : start(window.claude?.hot?.data ?? {}));
  // Pixel-Schrift abwarten, damit Beschriftungen nicht springen (max. 1,5 s)
  Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1500))]).then(boot);
})();
