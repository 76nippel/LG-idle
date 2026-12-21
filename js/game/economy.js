// Wirtschaft: Produktion, Kosten, Käufe, Ziele, Team-Level.
(function () {
  const C = LG.config;
  const byId = Object.fromEntries(LG.buildings.map(b => [b.id, b]));
  const upgById = Object.fromEntries(LG.trackUpgrades.map(u => [u.id, u]));

  const E = LG.eco = {
    byId, upgById,
    xpForLevel: L => (L <= 1 ? 0 : Math.round(120 * (Math.pow(2.75, L - 1) - 1))),
    levelFromXp(xp) { let L = 1; while (L < 200 && xp >= E.xpForLevel(L + 1)) L++; return L; },
    level: st => E.levelFromXp(st.xp),

    milestoneMult(lvl) { let m = 1; for (const ms of C.levelMilestones) if (lvl >= ms) m *= C.milestoneFactor; return m; },
    nextMilestone: lvl => C.levelMilestones.find(ms => ms > lvl),
    bRate: (b, lvl) => (lvl ? b.base * lvl * E.milestoneMult(lvl) : 0),
    multParts: st => ({
      plan: 1 + C.planBonus * st.upg.plan,
      team: 1 + C.teamLevelBonus * (E.level(st) - 1),
      goals: 1 + C.goalBonus * st.goals.length,
      prestige: 1 + C.prestigeBonus * (st.comp ? st.comp.prestige : 0)   // Wettkampf-Prestige
    }),
    mult(st) { const p = E.multParts(st); return p.plan * p.team * p.goals * p.prestige; },
    // Charaktere: Grundleistung kommt aus der Seltenheit, die Attribute geben jedem eine eigene Kurve.
    // Endurance/Speed/Consistency -> Leistung, Potential -> Wachstum pro Trainingsstufe.
    cRate(c, lvl) {
      if (!lvl) return 0;
      const s = c.stats, R = LG.rarityOf(c);
      return R.base * (0.5 * s.end + 0.3 * s.spd + 0.2 * s.con) / 10 * Math.pow(lvl, 0.85 + s.pot * 0.025) * E.milestoneMult(lvl);
    },
    cCost: (c, lvl) => Math.ceil(LG.rarityOf(c).upCost * Math.pow(C.charCostGrowth, lvl - 1)),
    unlockCost: (st, c) => LG.rarityOf(c).unlock * Math.pow(C.sameRarityFactor, LG.members.filter(o => o.rarity === c.rarity && o.id !== 'me' && LG.groupOf(o) === LG.groupOf(c) && st.chars[o.id] > 0).length),
    canUnlockChar: (st, c) => !st.chars[c.id] && E.level(st) >= LG.rarityOf(c).level && st.meters >= E.unlockCost(st, c),
    unlockChar(st, c) {
      if (!E.canUnlockChar(st, c)) return false;
      st.meters -= E.unlockCost(st, c); st.chars[c.id] = 1;
      return true;
    },
    upgradeChar(st, c, n) {
      const lvl = st.chars[c.id] || 0;
      if (!lvl) return 0;
      const a = E.affordable(c, lvl, st.meters, n, E.cCost);
      if (!a.n) return 0;
      st.meters -= a.cost; st.chars[c.id] = lvl + a.n;
      return a.n;
    },
    team: st => LG.members.filter(c => st.chars[c.id] > 0),
    rawRate(st) {
      let s = 0;
      for (const b of LG.buildings) s += E.bRate(b, st.buildings[b.id] || 0);
      for (const c of LG.members) s += E.cRate(c, st.chars[c.id] || 0);
      return s;
    },
    rate: st => E.rawRate(st) * E.mult(st),
    // Mentality: wie gut das Team trainiert, wenn keiner zuschaut (Offline-Anteil 84–100 %)
    offlineFactor(st) {
      const t = E.team(st);
      return t.length ? Math.min(1, 0.6 + t.reduce((a, c) => a + c.stats.men, 0) / t.length / 25) : 1;
    },

    upCost: (b, lvl) => Math.ceil(b.costBase * Math.pow(C.costGrowth, lvl - 1)),
    // wie viele Stufen bekommt man (höchstens max) für das vorhandene Geld?
    affordable(b, lvl, money, max = 1e4, costFn = E.upCost) {
      let n = 0, cost = 0;
      while (n < max) { const c = costFn(b, lvl + n); if (cost + c > money) break; cost += c; n++; }
      return { n, cost };
    },
    upgrade(st, b, n) {
      const lvl = st.buildings[b.id] || 0;
      if (!lvl) return 0;
      const a = E.affordable(b, lvl, st.meters, n);
      if (!a.n) return 0;
      st.meters -= a.cost; st.buildings[b.id] = lvl + a.n;
      return a.n;
    },
    canUnlock: (st, b) => !st.buildings[b.id] && E.level(st) >= b.unlock.level && st.meters >= b.unlock.cost,
    unlock(st, b) {
      if (!E.canUnlock(st, b)) return false;
      st.meters -= b.unlock.cost; st.buildings[b.id] = 1;
      return true;
    },

    upgCost: (u, lvl) => Math.ceil(u.costBase * Math.pow(u.growth, lvl)),
    buyUpg(st, u) {
      const lvl = st.upg[u.id] || 0, c = E.upgCost(u, lvl);
      if (lvl >= u.max || st.meters < c) return false;
      st.meters -= c; st.upg[u.id] = lvl + 1;
      return true;
    },

    offlineCapSec: st => (C.offlineBaseHours + C.offlineHoursPerLight * st.upg.flutlicht) * 3600,
    // Strength: jede:r im Team macht das Anfeuern stärker
    cheerGain: st => Math.max(1, E.rate(st) * (2 + 0.5 * st.upg.fans) * (1 + E.team(st).reduce((a, c) => a + c.stats.str, 0) / 200)),

    // Meter gutschreiben und anteilig auf die Läufer:innen verteilen.
    earn(st, m) {
      if (!(m > 0)) return;
      st.meters += m; st.lifetime += m; st.xp += m;
      const total = E.rawRate(st);
      if (!total) return;
      for (const c of LG.members) {
        const r = E.cRate(c, st.chars[c.id] || 0);
        if (r) st.memberMeters[c.id] = (st.memberMeters[c.id] || 0) + m * r / total;
      }
    },
    tick(st, dt) { const m = E.rate(st) * dt; E.earn(st, m); return m; },
    checkGoals(st) {
      const got = [];
      for (const g of LG.goals) if (!st.goals.includes(g.id) && st.lifetime >= g.m) { st.goals.push(g.id); got.push(g); }
      return got;
    }
  };
})();
