// Spielstand: Standardwerte, Laden/Speichern (LocalStorage), Export/Import als Code.
(function () {
  const VERSION = 1;
  function defaults() {
    return {
      v: VERSION, ecoV: 2, redeemed: false, meters: 500, lifetime: 0, xp: 0,   // 500 Startguthaben = genau eine Common-Freischaltung
      buildings: { rt_halle: 1 }, chars: {},
      upg: { plan: 0, flutlicht: 0, fans: 0 },
      goals: [], memberMeters: {}, cheers: 0, daily: { last: '', streak: 0, offered: '' },
      started: Date.now(), last: Date.now()
    };
  }
  const num = v => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0);
  const intMap = o => {
    const r = {};
    if (o && typeof o === 'object') for (const k in o) r[k] = Math.floor(num(o[k]));
    return r;
  };
  // Fremde Daten (Import, alter Spielstand) nur feldweise und geprüft übernehmen.
  function sanitize(o) {
    const s = defaults();
    if (!o || typeof o !== 'object') return s;
    s.meters = o.chars ? num(o.meters) : Math.max(500, num(o.meters)); s.lifetime = num(o.lifetime); s.xp = num(o.xp); s.cheers = num(o.cheers);
    s.buildings = Object.assign(s.buildings, intMap(o.buildings));
    if (!s.buildings.rt_halle) s.buildings.rt_halle = 1;
    s.upg = Object.assign(s.upg, intMap(o.upg));
    s.chars = intMap(o.chars);
    s.goals = Array.isArray(o.goals) ? o.goals.filter(g => typeof g === 'string') : [];
    if (o.memberMeters && typeof o.memberMeters === 'object') for (const k in o.memberMeters) s.memberMeters[k] = num(o.memberMeters[k]);
    if (num(o.started)) s.started = o.started;
    if (num(o.last)) s.last = Math.min(o.last, Date.now());
    if (o.daily && typeof o.daily === 'object') s.daily = { last: String(o.daily.last || ''), streak: Math.floor(num(o.daily.streak)), offered: String(o.daily.offered || '') };
    s.ecoV = Math.floor(num(o.ecoV)); s.redeemed = o.redeemed === true;
    s.cnt = o.cnt; s.ach = o.ach; s.tasks = o.tasks; s.board = o.board;   // von LG.extras.ensure geprüft
    s.me = o.me; s.clubName = o.clubName; s.house = o.house;   // eigener Avatar und Vereinsname: von LG.extras.ensure geprüft
    s.comp = o.comp;   // Wettkämpfe: wird von LG.comp.ensure geprüft und ergänzt
    return s;
  }
  LG.store = {
    defaults, sanitize,
    load() {
      try {
        const raw = localStorage.getItem(LG.config.saveKey);
        if (raw) return sanitize(JSON.parse(raw));
      } catch (e) { /* kein LocalStorage verfügbar */ }
      return null;
    },
    save(st) {
      st.last = Date.now();
      try { localStorage.setItem(LG.config.saveKey, JSON.stringify(st)); return true; } catch (e) { return false; }
    },
    exportCode: st => btoa(unescape(encodeURIComponent(JSON.stringify(st)))),
    importCode(code) {
      const o = JSON.parse(decodeURIComponent(escape(atob(String(code).trim()))));
      if (!o || o.v !== VERSION) throw new Error('Ungültiger Code');
      return sanitize(o);
    },
    clear() { try { localStorage.removeItem(LG.config.saveKey); } catch (e) { } }
  };
})();
