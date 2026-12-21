// EXTRAS: Wetter, Tagesaufgaben, Erfolge (Abzeichen) und die Rangliste mit Freunden.
(function () {
  'use strict';
  const E = LG.eco;
  const num = v => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0);
  const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const dayKey = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  // ---------- Wetter (wechselt alle 3 echten Stunden, Jahreszeit nach Kalendermonat) ----------
  // pen: Leistungsabzug im Rennen (Punkte), stat: welcher Wert dagegen hilft
  const WX = {
    sonne:  { name: 'Sonnig',   pen: 0,    stat: null },
    wolken: { name: 'Bewölkt',  pen: -0.4, stat: null },    // ideales Laufwetter: kleiner Bonus
    regen:  { name: 'Regen',    pen: 1.0,  stat: 'str' },
    wind:   { name: 'Wind',     pen: 1.2,  stat: 'str' },
    hitze:  { name: 'Hitze',    pen: 1.5,  stat: 'end' },
    schnee: { name: 'Schnee',   pen: 2.0,  stat: 'con' },
    nebel:  { name: 'Nebel',    pen: 0.3,  stat: 'men' }
  };
  const SEASON = [   // Wahrscheinlichkeiten je Monat (Jan..Dez)
    { sonne: 2, wolken: 3, regen: 1, wind: 2, schnee: 3, nebel: 2 }, { sonne: 2, wolken: 3, regen: 2, wind: 2, schnee: 2, nebel: 2 },
    { sonne: 3, wolken: 3, regen: 2, wind: 3, schnee: 1, nebel: 1 }, { sonne: 4, wolken: 3, regen: 3, wind: 2 },
    { sonne: 5, wolken: 3, regen: 2, wind: 1, hitze: 1 }, { sonne: 5, wolken: 2, regen: 2, hitze: 3 },
    { sonne: 5, wolken: 2, regen: 2, hitze: 4 }, { sonne: 5, wolken: 2, regen: 2, hitze: 3 },
    { sonne: 4, wolken: 3, regen: 2, wind: 1, nebel: 1 }, { sonne: 3, wolken: 3, regen: 3, wind: 2, nebel: 2 },
    { sonne: 2, wolken: 3, regen: 3, wind: 2, nebel: 3, schnee: 1 }, { sonne: 2, wolken: 3, regen: 1, wind: 2, schnee: 4, nebel: 2 }
  ];
  const W = LG.weather = {
    types: WX,
    now(t = Date.now()) {
      if (LG.debugWeather) return LG.debugWeather;
      const d = new Date(t), tab = SEASON[d.getMonth()], r = rng('wx|' + Math.floor(t / 108e5))();
      const sum = Object.values(tab).reduce((a, b) => a + b, 0);
      let x = r * sum;
      for (const k in tab) { x -= tab[k]; if (x < 0) return k; }
      return 'sonne';
    },
    night() { const h = new Date().getHours(); return h >= 18 || h < 7; },
    label(k = W.now()) { return WX[k].name + (W.night() ? ' · Flutlicht' : ''); },
    // Abzug (in Leistungspunkten) für eigene Läufer:innen; Gegner haben immer den Durchschnitt (stat = 7)
    pen(ev, dist, stats, k = W.now()) {
      if (!ev || ev.indoor) return 0;
      const w = WX[k]; if (!w.pen) return 0;
      const len = k === 'hitze' ? ({ '800': 0.5, '1500': 0.7, '10k': 1.4, hm: 1.8 }[dist] || 1) : 1;
      const s = w.stat && stats ? stats[w.stat] : 7;
      return w.pen * len * Math.max(0.5, 1.42 - s * 0.06);
    },
    // Regen/Schnee/Nebel als Bildschirm-Ebene (CSS-Pixel)
    draw(c, w, h, dt, k = W.now()) {
      if (!['regen', 'schnee', 'nebel', 'wind'].includes(k)) return;
      const ps = W._p || (W._p = []), n = k === 'regen' ? 140 : k === 'schnee' ? 90 : k === 'wind' ? 26 : 0;
      if (k === 'nebel') { c.fillStyle = 'rgba(225,228,232,.28)'; c.fillRect(0, 0, w, h); return; }
      while (ps.length < n) ps.push({ x: Math.random() * w, y: Math.random() * h, v: 0.6 + Math.random() * 0.8 });
      ps.length = n;
      c.save();
      for (const p of ps) {
        if (k === 'regen') { p.x -= 60 * dt * p.v; p.y += 520 * dt * p.v; c.fillStyle = 'rgba(190,210,235,.55)'; c.fillRect(Math.round(p.x), Math.round(p.y), 1, 9); }
        else if (k === 'schnee') { p.x += Math.sin(p.y / 30 + p.v * 9) * 20 * dt; p.y += 45 * dt * p.v; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(Math.round(p.x), Math.round(p.y), 3, 3); }
        else { p.x += 420 * dt * p.v; p.y += 20 * dt; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(Math.round(p.x), Math.round(p.y), 18, 1); }
        if (p.y > h + 10) { p.y = -10; p.x = Math.random() * (w + 60); }
        if (p.x > w + 20) { p.x = -20; p.y = Math.random() * h; }
        if (p.x < -20) p.x = w + 10;
      }
      c.restore();
    }
  };

  // ---------- Zähler, Tagesaufgaben ----------
  const TASKS = [
    { id: 'cheer',  name: n => `Feuere ${n}-mal an`,              ns: [25, 50],    of: s => s.cheers },
    { id: 'race',   name: n => n === 1 ? 'Lauf einen Wettkampf' : `Lauf ${n} Wettkämpfe`, ns: [1, 2, 3], of: s => s.cnt.races },
    { id: 'pod',    name: () => 'Hol einen Podestplatz',           ns: [1],         of: s => s.cnt.pods },
    { id: 'build',  name: n => `Bau ${n}-mal Gebäude aus`,         ns: [5, 10],     of: s => s.cnt.builds },
    { id: 'train',  name: n => `Trainiere ${n}-mal Läufer:innen`,  ns: [3, 5],      of: s => s.cnt.trains },
    { id: 'meters', name: () => 'Sammle 30 Minuten Teamleistung',  ns: [1],         of: s => s.lifetime, goal: s => E.rate(s) * 1800 }
  ];
  const X = LG.extras = {
    TASKS,
    ensure(st) {
      X.migrate(st);
      st.clubName = typeof st.clubName === 'string' ? st.clubName.replace(/[<>]/g, '').trim().slice(0, 30) : '';
      LG.self.apply(st);
      { const n = {}, max = LG.comp.houseSlots(st); st.house = [...new Set(Array.isArray(st.house) ? st.house : [])].filter(id => { if (!LG.memberById[id] || !(st.chars[id] > 0)) return false; const g = LG.groupOf(LG.memberById[id]); return (n[g] = (n[g] || 0) + 1) <= max; }); }
      const c = st.cnt && typeof st.cnt === 'object' ? st.cnt : {};
      st.cnt = { races: num(c.races), pods: num(c.pods), builds: num(c.builds), trains: num(c.trains), tasks: num(c.tasks), wins: num(c.wins) };
      if (st.comp) {   // Rennen von vor den Zählern mitnehmen
        let w = 0, p = 0, n = 0;
        for (const m of LG.members) { const r = LG.comp.rec(st, m.id); w += r.wins; p += r.pods; n += r.starts; }
        st.cnt.wins = Math.max(st.cnt.wins, w); st.cnt.pods = Math.max(st.cnt.pods, p); st.cnt.races = Math.max(st.cnt.races, Math.min(n, Object.keys(st.comp.done).length));
      }
      st.ach = Array.isArray(st.ach) ? st.ach.filter(a => typeof a === 'string') : [];
      const t = st.tasks && typeof st.tasks === 'object' ? st.tasks : {};
      st.tasks = { day: String(t.day || ''), list: Array.isArray(t.list) ? t.list.filter(x => x && TASKS.some(d => d.id === x.id)).map(x => ({ id: x.id, n: num(x.n), base: num(x.base), goal: num(x.goal), claimed: !!x.claimed })) : [] };
      const b = st.board && typeof st.board === 'object' ? st.board : {};
      st.board = { id: /^[a-z0-9]{12,32}$/.test(b.id) ? b.id : Array.from({ length: 16 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join(''), name: String(b.name || '').slice(0, 20), sent: num(b.sent) };
      X.rollTasks(st);
    },
    // Neues Balancing (v2): Spielstände, die mit dem Freischalt-Code von jemand anderem aufgeblasen wurden, fangen neu an.
    // Erkennung: über 1 Billiarde Meter gesamt, ohne selbst eingelösten Code (der Code setzt seit v2 st.redeemed).
    migrate(st) {
      if (st.ecoV >= 2) return;
      if (st.lifetime >= 1e15 && !st.redeemed) {
        const keep = LG.store.defaults();
        for (const k of ['meters', 'lifetime', 'xp', 'buildings', 'chars', 'upg', 'goals', 'memberMeters', 'cheers']) st[k] = keep[k];
        st.comp = { epoch: st.comp && st.comp.epoch, seed: st.comp && st.comp.seed };
        LG.comp.ensure(st);
        st.ach = []; st.cnt = null; st.tasks = null;
        X.migrated = true;
      }
      st.ecoV = 2;
    },
    rollTasks(st) {
      const today = dayKey();
      if (st.tasks.day === today && st.tasks.list.length) return;
      const r = rng('tasks|' + today + '|' + st.board.id), pool = TASKS.slice(), list = [];
      while (list.length < 3) {
        const d = pool.splice(Math.floor(r() * pool.length), 1)[0], n = d.ns[Math.floor(r() * d.ns.length)];
        list.push({ id: d.id, n, base: d.of(st), goal: d.goal ? d.goal(st) : n, claimed: false });
      }
      st.tasks = { day: today, list };
    },
    taskDef: id => TASKS.find(d => d.id === id),
    taskProg(st, t) { const d = X.taskDef(t.id); return Math.min(1, (d.of(st) - t.base) / (t.goal || 1)); },
    taskName(t) { return X.taskDef(t.id).name(t.n); },
    taskReward: st => Math.max(300, E.rate(st) * 600),   // 10 Minuten Teamleistung
    claimTask(st, i) {
      const t = st.tasks.list[i];
      if (!t || t.claimed || X.taskProg(st, t) < 1) return 0;
      const g = X.taskReward(st);
      t.claimed = true; st.cnt.tasks++; E.earn(st, g);
      return g;
    },
    tasksReady: st => st.tasks.list.filter(t => !t.claimed && X.taskProg(st, t) >= 1).length,
    // Nach jedem Rennen: Zähler und rennbezogene Abzeichen
    onRace(st, res) {
      const own = res.rows.filter(r => r.own);
      st.cnt.races++;
      st.cnt.pods += own.filter(r => r.place <= 3).length;
      st.cnt.wins += own.filter(r => r.place === 1).length;
      const won = own.some(r => r.place === 1), give = id => !st.ach.includes(id) && X.flags.push(id);
      if (won && res.ev.champ && res.ev.lvl === 'regional') give('champ_reg');
      if (won && res.ev.champ && res.ev.lvl === 'bayern') give('champ_by');
      if (won && res.ev.champ && res.ev.lvl === 'deutsch') give('champ_dm');
      if (LG.compLevels[res.ev.lvl].order >= 3) give('intl');
      if (won && res.ev.champ && res.ev.lvl === 'em') give('champ_em');
      if (won && res.ev.champ && res.ev.lvl === 'wm') give('champ_wm');
      if (won && res.ev.lvl === 'olympia') give('olympia');
      if (res.ev.lvl === 'olympia') give('olympia_start');
      if (won && res.ev.lvl === 'intl') give('intl_win');
      if (res.records.some(r => r.kind === 'Vereinsrekord')) give('record');
      if (won && res.wx === 'regen') give('rain_win');
      if (res.wx === 'schnee') give('snow');
      if (res.wx === 'hitze') give('heat');
      if (res.night) give('night');
      if (own.length >= 3 && own.every(r => r.place <= 3)) give('sweep');
    },
    flags: []
  };

  // ---------- Erfolge ----------
  const pbCount = st => LG.members.reduce((a, c) => a + Object.keys(LG.comp.rec(st, c.id).pb).length, 0);
  LG.achievements = [
    { id: 'race1',    name: 'Erster Wettkampf',      desc: 'Lauf deinen ersten Wettkampf.',            ok: s => s.cnt.races >= 1 },
    { id: 'win1',     name: 'Erster Sieg',           desc: 'Gewinn ein Rennen.',                       ok: s => s.cnt.wins >= 1 },
    { id: 'pod10',    name: 'Stammgast auf dem Podest', desc: '10 Podestplätze.',                      ok: s => s.cnt.pods >= 10 },
    { id: 'win25',    name: 'Seriensieger',          desc: '25 Siege.',                                ok: s => s.cnt.wins >= 25 },
    { id: 'races50',  name: 'Wettkampftier',         desc: '50 Wettkämpfe.',                           ok: s => s.cnt.races >= 50 },
    { id: 'champ_reg', name: 'Oberpfalzmeister',     desc: 'Gewinn eine regionale Meisterschaft.' },
    { id: 'champ_by', name: 'Bayerischer Meister',   desc: 'Gewinn eine Bayerische Meisterschaft.' },
    { id: 'champ_dm', name: 'Erster DM-Sieg',        desc: 'Gewinn eine Deutsche Meisterschaft.' },
    { id: 'intl',     name: 'International',         desc: 'Starte bei einem internationalen Rennen.' },
    { id: 'intl_win', name: 'Weltklasse',            desc: 'Gewinn ein internationales Rennen.' },
    { id: 'champ_em', name: 'Europameister',         desc: 'Gewinn eine Europameisterschaft.' },
    { id: 'champ_wm', name: 'Weltmeister',           desc: 'Gewinn eine Weltmeisterschaft.' },
    { id: 'olympia_start', name: 'Olympionike',      desc: 'Starte bei Olympischen Spielen.' },
    { id: 'olympia', name: 'Olympiasieger',          desc: 'Gewinn Gold bei Olympischen Spielen.' },
    { id: 'star',     name: 'Star im Team',          desc: 'Hol einen Star ins Team.',                 ok: s => E.team(s).some(c => c.rarity === 'stars') },
    { id: 'superstar', name: 'Weltklasse im Team',   desc: 'Hol einen Superstar ins Team.',            ok: s => E.team(s).some(c => c.rarity === 'superstars') },
    { id: 'sweep',    name: 'Dreifachsieg',          desc: 'Drei eigene Läufer:innen auf dem Podest.' },
    { id: 'record',   name: 'Vereinsrekord',         desc: 'Stell einen Vereinsrekord auf.' },
    { id: 'pb10',     name: 'Bestzeitenjäger',       desc: '10 persönliche Bestzeiten im Team.',       ok: s => pbCount(s) >= 10 },
    { id: 'rain_win', name: 'Regenläufer',           desc: 'Gewinn ein Rennen im Regen.' },
    { id: 'snow',     name: 'Winterhart',            desc: 'Lauf ein Rennen im Schnee.' },
    { id: 'heat',     name: 'Hitzeschlacht',         desc: 'Lauf ein Rennen bei Hitze.' },
    { id: 'night',    name: 'Unter Flutlicht',       desc: 'Lauf ein Rennen am Abend.' },
    { id: 'cheer100', name: 'Lautstark',             desc: '100-mal angefeuert.',                      ok: s => s.cheers >= 100 },
    { id: 'cheer1k',  name: 'Fanclub-Chef',          desc: '1.000-mal angefeuert.',                    ok: s => s.cheers >= 1000 },
    { id: 'streak7',  name: 'Eine Woche dabei',      desc: '7 Tage in Folge die tägliche Belohnung.',  ok: s => s.daily.streak >= 7 },
    { id: 'tasks10',  name: 'Fleißig',               desc: '10 Tagesaufgaben erledigt.',               ok: s => s.cnt.tasks >= 10 },
    { id: 'team5',    name: 'Trainingsgruppe',       desc: '5 Läufer:innen im Team.',                  ok: s => E.team(s).length >= 5 },
    { id: 'teamall',  name: 'Ganzer Kader',          desc: 'Alle Läufer:innen im Team.',               ok: s => E.team(s).length >= LG.members.length },
    { id: 'legend',   name: 'Legende',               desc: 'Hol eine Legendary-Läufer:in ins Team.',   ok: s => E.team(s).some(c => c.rarity === 'legendary') },
    { id: 'paul',     name: 'Paul freigeschaltet',   desc: 'Hol Paul ins Team.',                       ok: s => s.chars.paul > 0 },
    { id: 'lvl10',    name: 'Team-Level 10',         desc: 'Erreiche Team-Level 10.',                  ok: s => E.level(s) >= 10 },
    { id: 'lvl25',    name: 'Team-Level 25',         desc: 'Erreiche Team-Level 25.',                  ok: s => E.level(s) >= 25 },
    { id: 'marathon', name: 'Marathon',              desc: 'Insgesamt 42,195 km gelaufen.',            ok: s => s.lifetime >= 42195 },
    { id: 'erde',     name: 'Weltreise',             desc: 'Einmal um die Erde gelaufen.',             ok: s => s.lifetime >= 4.0075e7 }
  ];
  // Neue Abzeichen einsammeln (Zustand + Renn-Flags); gibt die neuen zurück
  X.checkAch = function (st) {
    const got = [];
    for (const a of LG.achievements) {
      if (st.ach.includes(a.id)) continue;
      if ((a.ok && a.ok(st)) || X.flags.includes(a.id)) { st.ach.push(a.id); got.push(a); }
    }
    X.flags.length = 0;
    return got;
  };

  // ---------- Rangliste mit Freunden (nur auf der Vercel-Seite, die hat den gemeinsamen Speicher) ----------
  const API = location.hostname.endsWith('vercel.app') ? '/api/scores' : 'https://lg-idle.vercel.app/api/scores';
  LG.board = {
    api: API,
    entry(st) {
      const pbs = {};
      for (const c of LG.members) { const r = LG.comp.rec(st, c.id); for (const d in r.pb) if (!pbs[d] || r.pb[d] < pbs[d]) pbs[d] = r.pb[d]; }
      return { id: st.board.id, name: st.board.name, code: false /* keine Code-Markierung in der Rangliste */, km: st.lifetime / 1000, level: E.level(st), team: E.team(st).length, wins: st.cnt.wins, pods: st.cnt.pods, prestige: st.comp.prestige, badges: st.ach.length, pbs };
    },
    async send(st) {
      if (!st.board.name) return false;
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(LG.board.entry(st)) });
      if (r.ok) st.board.sent = Date.now();
      return r.ok;
    },
    async load() {
      const r = await fetch(API, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return (await r.json()).players || [];
    }
  };

  // ---------- „Erstelle dich selbst“: einmaliger eigener Avatar ----------
  // Bewertung aus der eigenen Bestzeit (Umrechnung auf 5000 m nach Riegel), sonst zufällig. Höchstens Epic.
  const LOOK = {
    skin: ['#f0c9a0', '#e3b48a', '#c58b60', '#9a6644', '#6e4228'],
    hair: ['#2b211a', '#6b4528', '#cfae66', '#a5552c', '#8c8c8c', '#1b1b1f'],
    shirt: ['#c43c2e', '#2f6fb3', '#2f8f5b', '#e8b730', '#7d4bb0', '#e0703a', '#20242c', '#f2f0ea']
  };
  const SELF_D = { '1500': 1500, '5000': 5000, '10k': 10000 };
  LG.self = {
    LOOK, SELF_D,
    parseTime(t) {   // "17:30" oder "1:02:30" oder "4:15,3"
      let x = String(t || '').trim().replace(/\s+/g, ':');
      // iPhone-Zahlenfeld hat kein ":" – ohne Doppelpunkt gelten , und . als Trenner ("17,45" = 17:45)
      x = x.includes(':') ? x.replace(',', '.') : /^\d{3,6}$/.test(x) ? x.replace(/(\d{1,2})(?=(\d{2})+$)/g, '$1:') : x.replace(/[.,]/g, ':');
      const p = x.split(':').map(Number);
      if (!p.length || p.some(v => !isFinite(v) || v < 0)) return null;
      const sec = p.reduce((a, v) => a * 60 + v, 0);
      return sec > 60 && sec < 36000 ? sec : null;
    },
    // Eingabe je Disziplin: Laufzeit (mm:ss), Sprintzeit in Sekunden ("10,85") oder Weite/Höhe in Metern ("7,20")
    parseMark(dist, t) {
      const d = LG.disciplines[dist]; if (!d) return null;
      if (d.kind === 'run' && d.m > 400) return LG.self.parseTime(t);
      const v = Number(String(t || '').trim().replace(/\s*m$/i, '').replace(',', '.'));
      if (!isFinite(v) || v <= 0) return null;
      return d.kind === 'run' ? (v > d.ref * 0.95 && v < d.ref * 3 ? v : null) : (v > d.ref * 0.15 && v < d.ref * 1.05 ? -v : null);
    },
    rate(dist, sec) {   // Durchschnittswert der Attribute (gedeckelt auf Epic-Niveau)
      if (!sec) return null;
      if (!SELF_D[dist]) {   // alle anderen Disziplinen: über den Leistungsindex P zurückrechnen
        const d = LG.disciplines[dist], k = d.k || LG.compConfig.timeK, P = d.kind === 'run' ? 100 - (sec / d.ref - 1) / k : 100 - (1 + sec / d.ref) / k;
        return Math.max(3, Math.min(7.5, (P - 48) / 4.6));
      }
      const t5 = sec * Math.pow(5000 / SELF_D[dist], 1.06), pts = [[900, 7.5], [960, 6.8], [1050, 5.8], [1140, 5], [1260, 4.2], [1500, 3.2]];
      if (t5 <= pts[0][0]) return 7.5;
      for (let i = 1; i < pts.length; i++) if (t5 <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (t5 - x0) / (x1 - x0); }
      return 3;
    },
    create(st, o) {
      if (st.me) return null;
      const name = String(o.name || '').replace(/[<>]/g, '').trim().slice(0, 20);
      if (!name) return null;
      const r = Math.random, avg = LG.self.rate(o.dist, LG.self.parseMark(o.dist, o.time)) ?? 4 + r() * 3.2;
      const st6 = {}; for (const k of Object.keys(LG.statNames)) st6[k] = Math.max(1, Math.min(8, Math.round((avg + (r() - 0.5) * 1.2) * 2) / 2));
      const rarity = avg >= 6.6 ? 'epic' : avg >= 5.3 ? 'rare' : 'common', pick = (l, v) => (l.includes(v) ? v : l[0]);
      st.me = { name, rarity, stats: st6, skin: pick(LOOK.skin, o.skin), hair: pick(LOOK.hair, o.hair), shirt: pick(LOOK.shirt, o.shirt), rated: avg === LG.self.rate(o.dist, LG.self.parseMark(o.dist, o.time)) ? o.dist : null, disc: LG.disciplines[o.dist] ? o.dist : '5000', made: Date.now() };
      LG.self.apply(st); st.chars.me = Math.max(1, st.chars.me || 0);
      return LG.memberById.me;
    },
    // Disziplinen des eigenen Avatars: Läufer:innen alle Laufstrecken, sonst die gewählte (Sprint mit Nachbarstrecken)
    dists(disc) {
      const d = LG.disciplines[disc];
      if (!d || d.g === 'lauf') return disc === 'steeple' ? ['steeple', '3000', '5000'] : LG.allDistances;
      return { '60': ['60', '100'], '100': ['60', '100', '200'], '200': ['100', '200', '400'], '400': ['200', '400'], '400h': ['400h', '400'], '110h': ['110h', '60'] }[disc] || [disc];
    },
    apply(st) {   // Avatar als Charakter „me“ einsetzen bzw. entfernen
      const i = LG.members.findIndex(m => m.id === 'me');
      if (i >= 0) LG.members.splice(i, 1);
      delete LG.memberById.me;
      const m = st.me;
      if (!m || typeof m !== 'object' || !LG.rarities[m.rarity] || LG.rarities[m.rarity].order > 2 || !m.stats) { st.me = null; delete st.chars.me; return; }
      const stats = {}; for (const k of Object.keys(LG.statNames)) stats[k] = Math.max(1, Math.min(8, Number(m.stats[k]) || 1));
      const c = { id: 'me', name: String(m.name).replace(/[<>]/g, '').slice(0, 20) || 'Ich', rarity: m.rarity, stats, self: true, specialty: 'noch offen', distance: '', motto: '', skills: [],
        shirt: LOOK.shirt.includes(m.shirt) ? m.shirt : LOOK.shirt[0], shorts: '#23252b', hair: LOOK.hair.includes(m.hair) ? m.hair : LOOK.hair[0], skin: LOOK.skin.includes(m.skin) ? m.skin : LOOK.skin[1], distances: LG.self.dists(m.disc) };
      LG.members.unshift(c); LG.memberById.me = c;
      if (!st.chars.me) st.chars.me = 1;
    }
  };

  // ---------- Duell mit Freunden: Team-Bestzeiten je Disziplin, mit etwas Tagesform ----------
  LG.duel = function (mine, other) {
    const r = rng(mine.id + '|' + other.id + '|' + dayKey()), g = () => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
    const rows = [];
    for (const d of Object.keys(LG.disciplines)) {
      const a = mine.pbs && mine.pbs[d], b = other.pbs && other.pbs[d];
      if (!a || !b) continue;
      const ta = a * (1 + 0.008 * g()), tb = b * (1 + 0.008 * g());
      rows.push({ d, a: ta, b: tb, win: ta < tb });
    }
    return { rows, w: rows.filter(x => x.win).length, l: rows.filter(x => !x.win).length };
  };

  // ---------- Benachrichtigungen (wenn das Spiel im Hintergrund offen ist) ----------
  LG.notify = {
    on: () => { try { return localStorage.getItem('lgrr-notify') === '1' && 'Notification' in window && Notification.permission === 'granted'; } catch (e) { return false; } },
    async toggle() {
      if (!('Notification' in window)) return 'nicht unterstützt';
      if (LG.notify.on()) { localStorage.setItem('lgrr-notify', '0'); return 'aus'; }
      const p = await Notification.requestPermission();
      if (p === 'granted') { localStorage.setItem('lgrr-notify', '1'); return 'an'; }
      return 'nicht erlaubt';
    },
    last: { rest: null, day: null },
    tick(st) {
      const t = LG.notify, resting = LG.comp ? LG.members.filter(c => st.chars[c.id] > 0 && LG.comp.restMs(st, c.id) > 0).length : 0, day = dayKey();
      if (t.on() && document.hidden) {
        if (t.last.rest > 0 && resting === 0) t.send('Alle erholt!', 'Deine Läufer:innen sind wieder bereit für Wettkämpfe.');
        if (t.last.day && t.last.day !== day) t.send('Neue Tagesaufgaben', 'Drei neue Aufgaben warten auf dich.');
      }
      t.last.rest = resting; t.last.day = day;
    },
    send(title, body) { try { new Notification(title, { body, icon: 'icons/apple-touch-icon.png', tag: title }); } catch (e) { /* z. B. iOS ohne Push */ } }
  };
})();
