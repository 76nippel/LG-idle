// WETTKÄMPFE: Kalender, Qualifikation, Rennsimulation, Bestleistungen, Rekorde, Belohnungen.
// Alles ist aus einem Zufallssamen pro Spielstand reproduzierbar: gleiche Eingaben -> gleiches Rennen.
(function () {
  'use strict';
  const CC = LG.compConfig, D = LG.disciplines, LV = LG.compLevels, E = LG.eco;
  const K = LG.comp = {};
  const WEEK_MS = () => CC.weekHours * 3600e3;
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const rngOf = s => LG.map.mulberry(hashStr(String(s)));
  const pickR = (r, a) => a[Math.floor(r() * a.length)];
  function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
  function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);

  // ---------- Spielstand ----------
  K.ensure = function (st) {
    const o = st.comp && typeof st.comp === 'object' ? st.comp : {};
    const c = st.comp = {
      epoch: num(o.epoch) || Date.now(), seed: num(o.seed) || Math.floor(Math.random() * 1e9),
      done: o.done && typeof o.done === 'object' ? o.done : {},
      results: o.results && typeof o.results === 'object' ? o.results : {},
      log: Array.isArray(o.log) ? o.log.filter(k => typeof k === 'string') : [],
      chars: o.chars && typeof o.chars === 'object' ? o.chars : {},
      records: Object.assign({ team: {}, course: {}, champ: {}, season: {} }, o.records && typeof o.records === 'object' ? o.records : {}),
      prestige: num(o.prestige), trophies: Array.isArray(o.trophies) ? o.trophies : [], items: Array.isArray(o.items) ? o.items.filter(i => typeof i === 'string') : [], cash: num(o.cash), cashTotal: num(o.cashTotal), rivalW: num(o.rivalW), rivalL: num(o.rivalL)
    };
    return c;
  };
  K.rec = function (st, id) {
    const all = st.comp.chars, r = all[id] = all[id] && typeof all[id] === 'object' ? all[id] : {};
    for (const [k, v] of [['pb', {}], ['sb', {}], ['quals', {}], ['champs', []], ['last', []], ['hist', {}]]) if (typeof r[k] !== 'object' || !r[k]) r[k] = v;
    for (const k of ['wins', 'pods', 'starts', 'rx', 'prepWeek', 'restUntil']) r[k] = num(r[k]);
    if (!LG.compPrep[r.prep]) r.prep = 'normal';
    if (!r.form || typeof r.form !== 'object') r.form = {};
    if (!Array.isArray(r.focus)) r.focus = [];
    updForm(r, LG.memberById[id], K.inHouse(st, id) ? K.houseBonus(st).train : 1);
    return r;
  };

  // Distanztraining: gewählte Distanzen steigen (mit abnehmendem Zuwachs), die anderen sinken langsam
  function updForm(r, c, mult = 1) {
    const F = CC.form, now = Date.now(), h = r.formT ? Math.min(24 * 14, (now - r.formT) / 3600e3) : 0;
    r.formT = now;
    if (!c) return;
    const focus = r.focus.filter(d => K.profile(c).includes(d));
    for (const d of K.profile(c)) {
      let v = typeof r.form[d] === 'number' && isFinite(r.form[d]) ? r.form[d] : F.start;
      if (focus.includes(d)) v = 100 - (100 - v) * Math.exp(-h * F.gainPerHour * mult / focus.length / 100);
      else v = Math.max(F.floor, v - h * F.decayPerHour);
      r.form[d] = Math.max(1, Math.min(100, v));
    }
  }
  K.form = (st, id, dist) => Math.round(K.rec(st, id).form[dist] || CC.form.start);
  K.toggleFocus = function (st, id, dist) {
    const r = K.rec(st, id), i = r.focus.indexOf(dist);
    if (i >= 0) r.focus.splice(i, 1); else r.focus.push(dist);
  };

  // ---------- Zeit & Kalender ----------
  K.nowWeek = st => Math.max(0, Math.floor((Date.now() - st.comp.epoch) / WEEK_MS()));
  K.weekInfo = w => ({ season: Math.floor(w / 52) + 1, week: (w % 52) + 1 });
  K.seasonName = week => LG.compSeasons.find(s => week >= s.from && week <= s.to).name;
  K.weekLeftMs = st => st.comp.epoch + (K.nowWeek(st) + 1) * WEEK_MS() - Date.now();
  K.weekStartsInMs = (st, w) => st.comp.epoch + w * WEEK_MS() - Date.now();
  const cache = new Map();
  K.events = function (st, w) {
    const key = st.comp.seed + '|' + w;
    if (cache.has(key)) return cache.get(key);
    const { season, week } = K.weekInfo(w), r = rngOf(key), sname = K.seasonName(week), list = [];
    const add = (name, lvl, d, city, extra = {}) => {
      const dow = lvl === 'regional' ? (r() < 0.8 ? 5 + Math.floor(r() * 2) : 2 + Math.floor(r() * 3)) : 4 + Math.floor(r() * 3);
      const evening = d.some(x => D[x].surf === 'track') && r() < 0.4;
      const hh = evening ? 18 + Math.floor(r() * 2) : 9 + Math.floor(r() * 8), mm = pickR(r, ['00', '15', '30', '45']);
      list.push({ id: `${w}-${list.length}`, w, season, week, name, lvl, d, city, indoor: !!extra.indoor, champ: !!extra.champ,
        date: new Date(CC.firstYear + season - 1, 0, 1 + (week - 1) * 7 + dow).getTime(), time: `${hh}:${mm}`, slots: Math.min(CC.maxOwn, LV[lvl].slots), tpl: extra.tpl || name });
    };
    for (const f of LG.compFixed) if (f.week === week && (!f.every || season % f.every === f.rem)) add(f.name, f.lvl, f.d, f.city, f);
    const tpls = LG.compTemplates[sname];
    for (let i = 0, n = 1 + (r() < 0.55 ? 1 : 0); i < n; i++) {
      const t = pickR(r, tpls), city = pickR(r, LG.compCities.regional);
      add(t.name.replace('{city}', city), 'regional', t.pick ? shuffle(r, t.d).slice(0, t.pick) : t.d, city, { indoor: t.indoor, tpl: t.name });
    }
    if (sname === 'Sommer' && r() < 0.35) { const city = pickR(r, LG.compCities.deutsch); add(`Nationales Bahnmeeting ${city}`, 'deutsch', shuffle(r, ['800', '1500', '5000']).slice(0, 2), city, { tpl: 'Nationales Bahnmeeting' }); }
    if ((sname === 'Sommer' || sname === 'Frühjahr') && r() < 0.15) { const city = pickR(r, LG.compCities.intl); add(`Internationales Meeting ${city}`, 'intl', shuffle(r, ['800', '1500', '5000']).slice(0, 2), city, { tpl: 'Internationales Meeting' }); }
    // Sprint, Sprung, Wurf: eigener Zufall, damit die Laufwettkämpfe alter Spielstände gleich bleiben
    const r2 = rngOf(key + '|tf');
    for (const f of LG.compFixed2) if (f.week === week) add(f.name, f.lvl, f.d, f.city, f);
    for (const g of ['sprint', 'sprung', 'wurf']) {
      const T2 = LG.compTemplates2[g], pool = sname === 'Winter' ? T2.Winter : T2.other, t = pickR(r2, pool), city = pickR(r2, LG.compCities.regional);
      add(t.name.replace('{city}', city), 'regional', t.pick ? shuffle(r2, t.d).slice(0, t.pick) : t.d, city, { indoor: t.indoor, tpl: t.name });
    }
    if (sname === 'Sommer' && r2() < 0.35) { const city = pickR(r2, LG.compCities.deutsch); add(`Nationales Sportfest ${city}`, 'deutsch', shuffle(r2, ['100', '200', '400h', 'weit', 'hoch', 'speer', 'diskus', 'kugel']).slice(0, 4), city, { tpl: 'Nationales Sportfest' }); }
    if ((sname === 'Sommer' || sname === 'Frühjahr') && r2() < 0.15) { const city = pickR(r2, LG.compCities.intl); add(`Diamond-Meeting ${city}`, 'intl', shuffle(r2, ['100', '200', '400', '110h', '400h', 'steeple', 'weit', 'drei', 'hoch', 'stab', 'kugel', 'diskus', 'speer']).slice(0, 5), city, { tpl: 'Diamond-Meeting' }); }
    list.sort((a, b) => a.date - b.date);
    cache.set(key, list);
    return list;
  };
  K.findEvent = (st, id) => K.events(st, parseInt(id, 10)).find(e => e.id === id);

  // ---------- Läuferprofil, Normen, Qualifikation ----------
  K.profile = function (c) {
    if (Array.isArray(c.distances) && c.distances.length) return c.distances;
    const d = c.stats.end - c.stats.spd;   // vorläufig aus den Attributen abgeleitet
    return d <= 0 ? ['800', '1500', '3000'] : d < 1.5 ? ['1500', '3000', '5000', 'cross'] : ['3000', '5000', '10k', 'cross'];
  };
  K.profileDerived = c => !(Array.isArray(c.distances) && c.distances.length);
  // Norm über den Leistungsindex: bei Laufstrecken wie bisher ref × normF, bei Sprung/Wurf die entsprechende Weite
  K.norm = (lvl, dist) => (LV[lvl].normF ? Math.round(K.timeOf(dist, 100 - (LV[lvl].normF - 1) / CC.timeK) * 100) / 100 : null);
  K.qualified = (st, c, lvl, dist) => { const n = K.norm(lvl, dist); if (!n) return true; const pb = K.rec(st, c.id).pb[dist]; return !!pb && pb <= n; };
  // Startplätze gelten je Rubrik (Lauf, Sprint & Hürden, Sprung, Wurf)
  K.nominatedElsewhere = (st, ev, dist) => ev.d.filter(x => x !== dist && D[x].g === D[dist].g).flatMap(x => st.comp.done[ev.id + '|' + x] || []);
  K.eligible = function (st, ev, c, dist) {
    if (!st.chars[c.id]) return { ok: false, why: 'nicht im Team' };
    if (!K.profile(c).includes(dist)) return { ok: false, why: 'Distanz passt nicht' };
    if (E.level(st) < LV[ev.lvl].minTeam) return { ok: false, why: `ab Team-Level ${LV[ev.lvl].minTeam}` };
    if (!K.qualified(st, c, ev.lvl, dist)) return { ok: false, why: `Norm ${K.fmt(K.norm(ev.lvl, dist))} fehlt` };
    const rest = K.restMs(st, c.id);
    if (rest > 0) return { ok: false, why: `regeneriert noch ${LG.fmt.dur(rest / 1000)}` };
    return { ok: true, why: K.qualified(st, c, ev.lvl, dist) && LV[ev.lvl].normF ? 'qualifiziert' : 'startberechtigt' };
  };

  // ---------- Leistungsmodell ----------
  K.timeOf = (dist, P) => { const d = D[dist], k = d.k || CC.timeK; return d.kind === 'run' ? d.ref * (1 + k * (100 - P)) : -d.ref * Math.max(0.15, 1 - k * (100 - P)); };
  K.itemBonus = (st, surf) => st.comp.items.reduce((a, id) => { const it = LG.compItems.find(i => i.id === id); return a + (it ? (it.bonus.all || 0) + (it.bonus[surf === 'indoor' ? 'track' : surf] || 0) : 0); }, 0);
  K.basePerf = function (st, c, dist) {
    const w = D[dist].w, s = c.stats, lvl = st.chars[c.id] || 1, rec = K.rec(st, c.id);
    const wsum = (w.spd || 0) * s.spd + (w.end || 0) * s.end + (w.str || 0) * s.str + (w.men || 0) * s.men;
    // Realistische Skala: Verein (Werte bis 8) läuft voll trainiert ca. 3:55–4:10 über 1500 m, Stars ca. 3:31–3:40, Superstars ca. 3:26
    return 46 + 4.6 * wsum + Math.log2(lvl) * 0.6 * s.pot / 10 + Math.min(2, rec.rx * 0.05) * s.pot / 10 + K.itemBonus(st, D[dist].surf) * 0.5 + ((rec.form[dist] || CC.form.start) - 50) * CC.form.effect;
  };
  K.prepBonus = function (st, c, ev) {
    const rec = K.rec(st, c.id), weeks = K.nowWeek(st) - rec.prepWeek;
    if (rec.prep === 'intensiv') return weeks <= 2 ? 1.2 : Math.max(-4, 1.2 - (weeks - 2) * 1.5);   // Übertraining
    if (rec.prep === 'spezifisch') return weeks >= 1 && ev.champ ? 1 : 0;
    if (rec.prep === 'regeneration') return 0.3;
    return 0;
  };
  K.overtrained = (st, c) => { const rec = K.rec(st, c.id); return rec.prep === 'intensiv' && K.nowWeek(st) - rec.prepWeek > 2; };
  K.tactic = (c, dist) => (dist && D[dist].kind !== 'run' ? 'Technik' : c.stats.spd >= c.stats.end ? 'Endspurt' : c.stats.end - c.stats.spd >= 1.5 ? 'Tempo' : 'Gleichmäßig');
  const tacticBonus = (t, s) => (t === 'Tempo' ? (s.end >= 9 ? 0.4 : -0.3) : t === 'Endspurt' ? (s.spd >= 9 ? 0.4 : -0.2) : 0);
  const sdOf = con => 0.5 + (10 - con) * 0.45;   // Consistency: Schwankung von Rennen zu Rennen
  K.meanPerf = (st, c, ev, dist) => K.basePerf(st, c, dist) + K.prepBonus(st, c, ev) + tacticBonus(K.tactic(c, dist), c.stats) + LV[ev.lvl].order * (c.stats.men - 7.5) * 0.12 - LG.weather.pen(ev, dist, c.stats);

  // Gegnerfeld: fest pro Wettkampf und Disziplin
  const fieldCache = new Map();
  K.field = function (st, ev, dist) {
    const key = st.comp.seed + '|' + ev.id + '|' + dist;
    if (fieldCache.has(key)) return fieldCache.get(key);
    const r = rngOf(key + '|field'), L = LV[ev.lvl], N = LG.compNames, countries = Object.keys(N).filter(k => k !== 'GER');
    const clubs = ev.lvl === 'regional' ? LG.compClubs.regional : ev.lvl === 'bayern' ? LG.compClubs.bayern.concat(LG.compClubs.regional) : LG.compClubs.deutsch.concat(LG.compClubs.bayern);
    const used = new Set(), out = [];
    for (let i = 0; i < L.field; i++) {
      const nat = L.order >= 3 ? (r() < 0.2 ? 'GER' : pickR(r, countries)) : 'GER';
      let name; do name = pickR(r, N[nat].f) + ' ' + pickR(r, N[nat].l); while (used.has(name)); used.add(name);
      const P = L.fieldP[0] + (L.fieldP[1] - L.fieldP[0]) * (r() + r()) / 2;
      const s = { spd: 6 + r() * 4, end: 6 + r() * 4, con: 4 + r() * 5 };
      out.push({ name, club: nat === 'GER' ? pickR(r, clubs) : nat, nat, P, con: s.con, end: s.end, tactic: pickR(r, ['Tempo', 'Gleichmäßig', 'Endspurt']), pb: Math.round(K.timeOf(dist, P + 0.4 + r() * 2) * 100) / 100 });
    }
    // Rivale: ein:e Läufer:in vom festen Gegner-Verein, wird jede Saison stärker
    const rn = pickR(r, K.RIVAL.names), sp = L.fieldP[1] - L.fieldP[0], P = L.fieldP[0] + sp * Math.min(1.1, 0.62 + 0.07 * (ev.season - 1));
    out[out.length - 1] = { name: rn, club: K.RIVAL.club, nat: 'GER', P, con: 7, end: 8, tactic: 'Endspurt', rival: true, pb: Math.round(K.timeOf(dist, P + 1) * 100) / 100 };
    fieldCache.set(key, out);
    return out;
  };
  // Geschätzte Chancen (Sieg / Podium) per Monte-Carlo gegen das feste Feld
  K.chances = function (st, ev, dist, c) {
    const field = K.field(st, ev, dist), wp = LG.weather.pen(ev, dist, null), m = K.meanPerf(st, c, ev, dist), sd = sdOf(c.stats.con), r = rngOf('mc|' + ev.id + dist + c.id);
    let win = 0, pod = 0;
    for (let k = 0; k < 300; k++) {
      const me = m + gauss(r) * sd;
      let better = 0;
      for (const o of field) if (o.P - wp + gauss(r) * sdOf(o.con) > me) better++;
      if (!better) win++; if (better < 3) pod++;
    }
    return { win: win / 300, pod: pod / 300 };
  };

  // ---------- Rennen ----------
  // over: Ergebnis der Timing-Spiele je eigener Person, { id: { dP } } (Lauf: Leistungspunkte) oder { id: { mark } } / { id: { nm: true } } (Sprung/Wurf)
  K.simulate = function (st, ev, dist, ids, over) {
    const r = rngOf([st.comp.seed, 'race', ev.id, dist, ids.join(','), ids.map(id => st.chars[id] + K.rec(st, id).prep).join(',')].join('|'));
    const rows = [];
    for (const id of ids) {
      const c = LG.memberById[id], rec = K.rec(st, id);
      let g = gauss(r);
      if (rec.prep === 'regeneration' && g < 0) g *= 0.5;
      const P = K.meanPerf(st, c, ev, dist) + g * sdOf(c.stats.con);
      const o = over && over[id], row = { own: true, id, name: c.name, club: K.club(st), tactic: K.tactic(c, dist), end: c.stats.end, time: Math.round(K.timeOf(dist, P + (o && o.dP || 0)) * 100) / 100, pbBefore: rec.pb[dist] || null };
      if (o && o.mark) row.time = -Math.round(o.mark * 100) / 100;
      if (o && o.nm) { row.time = 0; row.nm = true; }   // ohne gültigen Versuch
      rows.push(row);
    }
    const wp = LG.weather.pen(ev, dist, null);   // Gegner: durchschnittlicher Wetterabzug
    for (const o of K.field(st, ev, dist)) {
      const P = o.P - wp + gauss(r) * sdOf(o.con) + (r() - 0.5);
      rows.push({ own: false, rival: !!o.rival, name: o.name, club: o.club, tactic: o.tactic, end: o.end, time: Math.round(K.timeOf(dist, P) * 100) / 100, pbBefore: o.pb });
    }
    rows.sort((a, b) => (!!a.nm - !!b.nm) || a.time - b.time);
    rows.forEach((x, i) => { x.place = i + 1; if (x.nm) { x.gap = 0; x.pb = x.pbBefore; x.isPb = false; return; } x.gap = Math.round((x.time - rows[0].time) * 100) / 100; x.pb = x.pbBefore ? Math.min(x.pbBefore, x.time) : x.time; x.isPb = !x.pbBefore || x.time < x.pbBefore; });
    return rows;
  };

  K.isDone = (st, ev, dist) => !!st.comp.done[ev.id + '|' + dist];
  // Startbar: jeder Wettkampf der laufenden Saison und der nächsten Wochen, jederzeit (jede Disziplin einmal)
  K.canStart = (st, ev) => { const w = K.nowWeek(st); return ev.season === K.weekInfo(w).season || ev.w <= w + CC.aheadWeeks; };
  // Regeneration nach jedem Rennen (echte Minuten)
  K.restMs = (st, id) => Math.max(0, num(K.rec(st, id).restUntil) - Date.now());
  K.restMinutes = function (st, c, ev, dist) {
    const prep = K.rec(st, c.id).prep, f = prep === 'regeneration' ? 0.6 : prep === 'intensiv' ? 1.25 : 1;
    return (K.inHouse(st, c.id) ? K.houseBonus(st).rest : 1) * CC.recoverMin[dist] * (ev.champ ? 1.5 : 1) * (1 + LV[ev.lvl].order * 0.25) * f * (1.15 - c.stats.con * 0.03);
  };
  // Mystery-Box öffnen: Seltenheit nach Chancen, dann zufällige Ausrüstung dieser Seltenheit; doppelt = 30 % zurück
  K.openBox = function (st, boxId, rnd = Math.random) {
    const b = LG.compBoxes.find(x => x.id === boxId);
    if (!b || st.comp.cash < b.price) return null;
    st.comp.cash -= b.price;
    let roll = rnd() * 100, rar = null;
    for (const [k, p] of Object.entries(b.odds)) { if ((roll -= p) < 0) { rar = k; break; } }
    rar = rar || Object.keys(b.odds).pop();
    const pool = LG.compItems.filter(i => i.rarity === rar), it = pool[Math.floor(rnd() * pool.length)];
    const dup = st.comp.items.includes(it.id), refund = dup ? Math.round(b.price * 0.3) : 0;
    if (dup) st.comp.cash += refund; else st.comp.items.push(it.id);
    return { item: it, dup, refund };
  };
  // Ausrüstung direkt kaufen (teurer als eine Box)
  K.itemPrice = it => ({ common: 1000, rare: 5000, epic: 20000, legendary: 80000, mythic: 300000 })[it.rarity] || 1e9;
  K.buyItem = function (st, id) {
    const it = LG.compItems.find(i => i.id === id), p = it && K.itemPrice(it);
    if (!it || st.comp.items.includes(id) || st.comp.cash < p) return null;
    st.comp.cash -= p; st.comp.items.push(id); return it;
  };
  // Athletenhaus: Stockwerke = alte Häuser West 1–7. Hausstufe = Summe ihrer Ausbaustufen
  K.houseFloors = st => LG.buildings.filter(b => b.kind === 'wing' && st.buildings[b.id] > 0).length;
  K.houseLevel = st => LG.buildings.reduce((a, b) => a + (b.kind === 'wing' ? st.buildings[b.id] || 0 : 0), 0);
  K.houseSlots = st => (K.houseFloors(st) ? Math.min(5, 2 + K.houseFloors(st)) : 0);   // Plätze je Rubrik (Lauf, Sprint, Sprung, Wurf)
  K.houseIn = (st, g) => (st.house || []).filter(id => LG.memberById[id] && LG.groupOf(LG.memberById[id]) === g).length;
  K.houseFree = (st, id) => K.houseIn(st, LG.groupOf(LG.memberById[id])) < K.houseSlots(st);
  K.inHouse = (st, id) => Array.isArray(st.house) && st.house.includes(id);
  K.houseBonus = st => { const L = K.houseLevel(st); return { rest: Math.max(0.5, 1 - 0.004 * L), train: 1 + Math.min(1.5, 0.008 * L) }; };
  K.club = st => st.clubName || 'LG Region Regensburg';
  K.RIVAL = { club: 'TSV Isarwölfe', names: ['Lukas Brandl', 'Felix Moosbauer', 'Simon Rieger', 'Jakob Huber', 'Tobias Wimmer'] };
  // Sichtbare Ausrüstung: goldenes Trikot und Schuhfarbe passend zum Untergrund (Training = beste Schuhe)
  const SHOES = { proto: '#ff3df0', prospk: '#ffb000', spikes: '#ff5a1f', racer: '#2fe0c0', xc: '#9bdc28', trainer: '#f3ecdf' };
  K.gearLook = function (st, m, surf) {
    const it = st.comp ? st.comp.items : [], pick = l => l.find(i => it.includes(i));
    const order = surf === 'track' || surf === 'indoor' ? ['proto', 'prospk', 'spikes'] : surf === 'road' ? ['proto', 'racer'] : surf === 'cross' ? ['proto', 'xc'] : ['proto', 'racer', 'trainer'];
    const shoe = pick(order), gold = it.includes('kit');
    return shoe || gold ? Object.assign({}, m, { shirt: gold ? '#e2b23c' : m.shirt, shoes: shoe ? SHOES[shoe] : m.shoes }) : m;
  };
  K.canRun = function (st, ev, dist, ids) {
    const other = K.nominatedElsewhere(st, ev, dist);
    if (!ev || !K.canStart(st, ev) || K.isDone(st, ev, dist)) return false;
    if (!ids.length || ids.length + other.length > ev.slots) return false;
    return !ids.some(id => !LG.memberById[id] || !K.eligible(st, ev, LG.memberById[id], dist).ok);
  };
  K.run = function (st, ev, dist, ids, over) {
    ids = [...new Set(ids)];
    if (!K.canRun(st, ev, dist, ids)) return null;
    const wx = ev.indoor ? null : LG.weather.now(), night = !ev.indoor && LG.weather.night();
    const rows = K.simulate(st, ev, dist, ids, over), L = LV[ev.lvl], r = rngOf(st.comp.seed + '|reward|' + ev.id + dist);
    const res = { key: ev.id + '|' + dist, ev: { id: ev.id, name: ev.name, lvl: ev.lvl, city: ev.city, date: ev.date, champ: ev.champ, indoor: ev.indoor, season: ev.season }, dist, rows, wx, night, pbs: [], quals: [], records: [], trophies: [], cash: 0, meters: 0, xp: 0, prestige: 0 };
    const rate = E.rate(st);
    const rec = st.comp.records;
    for (const row of rows.filter(x => x.own)) {
      const c = LG.memberById[row.id], cr = K.rec(st, row.id);
      cr.starts++; cr.rx++; cr.restUntil = Date.now() + K.restMinutes(st, c, ev, dist) * 60e3;
      if (row.place === 1) cr.wins++;
      if (row.place <= 3) cr.pods++;
      cr.last.unshift({ name: ev.name, dist, time: row.time, place: row.place, of: rows.length, date: ev.date });
      cr.last.length = Math.min(cr.last.length, 10);
      if (row.nm) { if (ev.champ) cr.champs.unshift({ name: ev.name, dist, place: row.place, season: ev.season }); res.meters += L.reward.base * 0.05; continue; }   // ohne gültigen Versuch: keine Bestleistung, kaum Belohnung
      const hl = cr.hist[dist] = Array.isArray(cr.hist[dist]) ? cr.hist[dist] : []; hl.push(row.time); if (hl.length > 40) hl.shift();   // Verlauf für die Grafik
      if (ev.champ) { cr.champs.unshift({ name: ev.name, dist, place: row.place, season: ev.season }); cr.champs.length = Math.min(cr.champs.length, 30); }
      if (row.isPb) { res.pbs.push({ id: row.id, name: c.name, time: row.time, old: cr.pb[dist] || null }); cr.pb[dist] = row.time; }
      const sk = ev.season + '|' + dist;
      if (!cr.sb[sk] || row.time < cr.sb[sk]) cr.sb[sk] = row.time;
      for (const lk of Object.keys(LV)) {
        const n = K.norm(lk, dist);
        if (!n || row.time > n) continue;
        cr.quals[dist] = cr.quals[dist] || [];
        if (!cr.quals[dist].includes(lk)) { cr.quals[dist].push(lk); res.quals.push({ name: c.name, lvl: lk, dist }); }
      }
      // Belohnung nach Platz
      const frac = [1, 0.7, 0.5][row.place - 1] || Math.max(0.1, 0.35 - row.place * 0.02);
      res.meters += (L.reward.base + rate * L.reward.sec) * frac;
      res.xp += L.reward.xp * frac;
      res.prestige += Math.ceil(L.reward.prestige * frac);
      if (row.place <= 3 && (ev.champ || ev.lvl !== 'regional')) {
        const t = { name: ev.name, dist, place: row.place, season: ev.season, who: c.name, lvl: ev.lvl };
        st.comp.trophies.unshift(t); res.trophies.push(t);
      }
      res.cash += Math.round(L.purse * ([1, 0.6, 0.4, 0.25, 0.15, 0.1, 0.07, 0.05][row.place - 1] || 0));   // Preisgeld Plätze 1–8
      // Rekorde des Teams
      const tr = rec.team[dist];
      if (!tr || row.time < tr.t) { rec.team[dist] = { t: row.time, who: c.name, ev: ev.name, season: ev.season }; res.records.push({ kind: 'Vereinsrekord', who: c.name, t: row.time, old: tr ? tr.t : null }); }
      const sr = rec.season[sk];
      if (!sr || row.time < sr.t) { rec.season[sk] = { t: row.time, who: c.name }; if (sr) res.records.push({ kind: 'Saisonrekord', who: c.name, t: row.time, old: sr.t }); }
    }
    // Strecken- und Meisterschaftsrekorde gelten für alle Starter:innen
    const best = rows[0], ck = ev.name + '|' + dist + (ev.indoor ? '|Halle' : ''), old = rec.course[ck];
    if (!old || best.time < old.t) { rec.course[ck] = { t: best.time, who: best.name, club: best.club, season: ev.season }; if (old) res.records.push({ kind: 'Streckenrekord', who: best.name, t: best.time, old: old.t }); }
    if (ev.champ) {
      const mk = ev.tpl.replace(/ \d+ m$/, '') + '|' + dist, om = rec.champ[mk];
      if (!om || best.time < om.t) { rec.champ[mk] = { t: best.time, who: best.name, club: best.club, season: ev.season }; if (om) res.records.push({ kind: 'Meisterschaftsrekord', who: best.name, t: best.time, old: om.t }); }
    }
    st.comp.trophies.length = Math.min(st.comp.trophies.length, 100);
    const rv = rows.find(x => x.rival);
    if (rv) {   // Duell mit dem Rivalen: vorderste eigene Person gegen den Rivalen
      const best = Math.min(...rows.filter(x => x.own).map(x => x.place));
      res.rival = { win: best < rv.place, name: rv.name, place: rv.place };
      if (best < rv.place) { st.comp.rivalW++; res.cash += Math.round(L.purse * 0.5); res.prestige += 2 + L.order * 2; } else st.comp.rivalL++;
    }
    st.comp.prestige += res.prestige;
    st.comp.cash += res.cash; st.comp.cashTotal += res.cash;
    E.earn(st, res.meters); st.xp += res.xp;
    st.comp.done[res.key] = ids;
    st.comp.results[res.key] = res;
    st.comp.log.unshift(res.key);
    for (const k of st.comp.log.splice(40)) delete st.comp.results[k];
    LG.extras.onRace(st, res);
    return res;
  };

  // ---------- Anzeige ----------
  K.fmt = function (t) {
    if (!t) return '–';
    if (t < 0) return (-t).toFixed(2).replace('.', ',') + ' m';   // Sprung/Wurf
    if (t < 60) return t.toFixed(2).replace('.', ',');
    const m = Math.floor(t / 60), s = t - m * 60, ss = s.toFixed(2).padStart(5, '0').replace('.', ',');
    return t >= 3600 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  };
  K.dateStr = ts => new Date(ts).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
})();
