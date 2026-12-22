// BENUTZEROBERFLÄCHE: HUD, Infofenster (Gebäude, Läufer:in, Bahn, Team, Ziele, Menü), Hinweise, Dialoge.
(function () {
  'use strict';
  const E = LG.eco, F = LG.fmt, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const UI = LG.ui = {};
  let cur = null, lastHtml = '', lastDown = 0;
  const g = () => LG.game, st = () => LG.game.st;

  const btn = (label, act, id, ok, cls = '') => `<button class="btn ${cls}" data-act="${act}" data-id="${esc(id)}"${ok ? '' : ' disabled'}>${label}</button>`;
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;

  // Charakterkarte mit Rahmen in Seltenheitsfarbe; big = große Karte im Detailfenster
  function card(c, s, big) {
    const R = LG.rarityOf(c), lvl = s.chars[c.id] || 0;
    const stats = Object.entries(LG.statNames).map(([k, n]) => `<div><span>${big ? n : n.slice(0, 3)}</span><i style="--w:${c.stats[k] * 10}%"></i><b>${String(c.stats[k]).replace('.', ',')}</b></div>`).join('')
      + (c.aura ? `<div class="aura"><span>${big ? 'Aura' : 'Aur'}</span><i style="--w:100%"></i><b>${c.aura}/10</b></div>` : '');
    return `<div class="ccard r-${c.rarity}${lvl ? '' : ' locked'}${big ? ' lg' : ''}" style="--rc:${R.color};--rg:${R.glow}"${big ? '' : ` data-act="open-m" data-id="${esc(c.id)}"`}>
      <div class="ch"><span>${R.name}</span>${big && lvl ? '<b>Stufe ' + lvl + '</b>' : ''}</div>
      <div class="cp"><canvas data-sp="${esc(c.id)}"${big ? ' data-big="1"' : ''}></canvas></div>
      <b class="cn">${esc(c.name)}</b><div class="cd">${LG.comp.profile(c).map(d => `<i>${LG.disciplines[d].short || d}</i>`).join('')}</div>${big ? '' : `<small class="cf">${lvl ? 'Stufe ' + lvl : E.level(s) < R.level ? 'ab Level ' + R.level : F.m(E.unlockCost(s, c))}</small>`}<div class="cs">${stats}</div></div>`;
  }

  // ---- Wettkampf-Bausteine ----
  const K = LG.comp, D = LG.disciplines, LV = LG.compLevels;
  const evDist = {}, nomSel = {};
  let tgrp = 'lauf', cgrp = 'lauf', hgrp = 'lauf';   // gewählte Rubrik im Team- und Wettkampf-Tab
  const grpTabs = (act, cur, cnt) => `<div class="tabs grp">${Object.entries(LG.discGroups).map(([k, G]) => `<button class="btn ${k === cur ? '' : 'alt'}" data-act="${act}" data-id="${k}">${G.name}${cnt ? ` <small>${cnt(k)}</small>` : ''}</button>`).join('')}</div>`;
  const inGrp = (ev, g) => ev.d.some(d => D[d].g === g);
  const ranAll = (s, ev, g) => ev.d.filter(d => D[d].g === g).every(d => K.isDone(s, ev, d));   // Philipp: gelaufene Wettkämpfe ausblenden   // gewählte Disziplin / Nominierung je Wettkampf (nur Anzeige, nicht gespeichert)
  const badge = ev => `<span class="lv" style="--lc:${LV[ev.lvl].color}">${LV[ev.lvl].short}</span>`;
  function evList(s, list, now) {
    if (!list.length) return '<p class="muted">Keine Wettkämpfe.</p>';
    return `<ul class="list evs">${list.map(ev => {
      const gd = ev.d.filter(d => D[d].g === cgrp), n = gd.filter(d => K.isDone(s, ev, d)).length, lock = E.level(s) < LV[ev.lvl].minTeam;
      return `<li data-act="open-ev" data-id="${esc(ev.id)}" class="${lock ? 'locked' : ''}">${badge(ev)}<div><b>${esc(ev.name)}</b><span>${K.dateStr(ev.date)}, ${ev.time} · ${esc(ev.city)}</span><span>${ev.d.filter(d => D[d].g === cgrp).map(d => D[d].name).join(', ')}${ev.champ ? ' · Meisterschaft' : ''}</span></div><em>${lock ? 'ab Lv ' + LV[ev.lvl].minTeam : n === gd.length ? 'fertig' : n ? n + '/' + gd.length : K.canStart(s, ev) ? 'melden' : ''}</em></li>`;
    }).join('')}</ul>`;
  }
  const recList = list => (list.length ? `<ul class="list">${list.map(([k, v]) => `<li><div><b>${esc(k)}</b><span>${esc(v.who)}${v.club ? ' · ' + esc(v.club) : ''}${v.season ? ' · Saison ' + v.season : ''}</span></div><em>${K.fmt(v.t)}</em></li>`).join('')}</ul>` : '<p class="muted">Noch keine.</p>');
  const wxText = () => { const k = LG.weather.now(), w = LG.weather.types[k]; return `${w.name}${LG.weather.night() ? ' · Flutlicht' : ''}${w.pen > 0 ? ` <small>(${w.stat ? { str: 'Strength', end: 'Endurance', con: 'Consistency', men: 'Mentality' }[w.stat] + ' hilft' : 'bremst etwas'})</small>` : w.pen < 0 ? ' <small>(ideal, etwas schneller)</small>' : ''}`; };
  // Rangliste mit Freunden
  let board = null, boardErr = '', boardSort = 'km', boardBusy = false;
  const SORTS = { km: ['Kilometer', p => p.km, v => F.m(v * 1000)], level: ['Team-Level', p => p.level, v => 'Lv ' + v], wins: ['Siege', p => p.wins, v => v + ' Siege'], prestige: ['Prestige', p => p.prestige, v => F.int(v)], badges: ['Abzeichen', p => p.badges, v => v + ' / ' + LG.achievements.length] };
  function loadBoard(force) {
    if (boardBusy || (board && !force)) return;
    boardBusy = true; boardErr = '';
    LG.board.load().then(l => { board = l; }, () => { boardErr = 'Rangliste nicht erreichbar. Sie funktioniert auf lg-idle.vercel.app mit Internet.'; }).finally(() => { boardBusy = false; UI.refresh(true); });
  }
  function boardHtml(s) {
    loadBoard();
    let h = `<p class="lead">${s.board.name ? `Du stehst als <b>${esc(s.board.name)}</b> in der Liste.` : 'Trag dich mit einem Namen ein, damit deine Freunde dich sehen.'}</p>`;
    h += `<div class="buy">${btn(s.board.name ? 'Jetzt aktualisieren' : 'Eintragen', s.board.name ? 'bsend' : 'bname', '', true)}${s.board.name ? btn('Name ändern', 'bname', '', true, 'alt') : ''}${btn('Neu laden', 'bload', '', !boardBusy, 'alt')}</div>`;
    h += `<div class="tabs">${Object.entries(SORTS).map(([k, v]) => `<button class="btn ${k === boardSort ? '' : 'alt'}" data-act="bsort" data-id="${k}">${v[0]}</button>`).join('')}</div>`;
    if (boardErr) return h + `<p class="muted">${esc(boardErr)}</p>`;
    if (!board) return h + `<p class="muted">Lädt …</p>`;
    const [, val, fmt] = SORTS[boardSort], list = board.slice().sort((a, b) => val(b) - val(a));
    h += `<ul class="list board">${list.map((p, i) => `<li class="${p.id === s.board.id ? 'me' : ''}"><span class="medal m${Math.min(4, i + 1)}">${i + 1}</span><div><b>${esc(p.name)}</b><span>Lv ${p.level} · ${p.team} im Team · ${p.wins} Siege · ${p.badges} Abzeichen</span></div><em>${fmt(val(p))}${p.id !== s.board.id && p.pbs && Object.keys(p.pbs).length ? `<br>${btn('Duell', 'duel', p.id, true, 'alt sm')}` : ''}</em></li>`).join('') || '<li><div><span>Noch niemand eingetragen.</span></div></li>'}</ul>`;
    const ds = Object.keys(D).filter(d => board.some(p => p.pbs && p.pbs[d]));
    if (ds.length) h += `<h3>Beste Zeiten</h3><table class="pbt"><thead><tr><th>Disziplin</th><th>Bestzeit</th><th>von</th></tr></thead><tbody>${ds.map(d => { const b = board.filter(p => p.pbs && p.pbs[d]).sort((a, c) => a.pbs[d] - c.pbs[d])[0]; return `<tr><td>${D[d].name}</td><td>${K.fmt(b.pbs[d])}</td><td>${esc(b.name)}</td></tr>`; }).join('')}</tbody></table>`;
    return h + `<p class="muted">Dein Eintrag wird alle 10 Minuten automatisch aktualisiert, solange das Spiel offen ist.</p>`;
  }
  // Kleine Grafik: Rennzeiten (Punkte) und Bestzeit-Linie
  function pbChart(name, ts) {
    const W = 260, H = 90, lo = Math.min(...ts), hi = Math.max(...ts), sp = Math.max(1, hi - lo), x = i => 8 + (W - 16) * i / (ts.length - 1), y = t => 10 + (H - 24) * (hi - t) / sp;
    let best = Infinity; const line = ts.map((t, i) => { best = Math.min(best, t); return `${x(i).toFixed(1)},${y(best).toFixed(1)}`; }).join(' ');
    return `<figure class="pbc"><figcaption>${esc(name)} <b>${K.fmt(lo)}</b></figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)}: ${ts.length} Rennen, Bestzeit ${K.fmt(lo)}"><polyline points="${line}" fill="none" stroke="#4f8a3a" stroke-width="3"/>${ts.map((t, i) => `<rect x="${(x(i) - 3).toFixed(1)}" y="${(y(t) - 3).toFixed(1)}" width="6" height="6" fill="#1f1d1a"/>`).join('')}<text x="8" y="${H - 2}" font-size="11" fill="#7a7266">1. Rennen</text><text x="${W - 8}" y="${H - 2}" font-size="11" fill="#7a7266" text-anchor="end">${ts.length}.</text></svg></figure>`;
  }
  // „Erstelle dich selbst“
  const selfDraft = { skin: LG.self.LOOK.skin[1], hair: LG.self.LOOK.hair[0], shirt: LG.self.LOOK.shirt[0], dist: '5000', time: '', name: '' };
  function selfModal() {
    if ($('sname')) { selfDraft.name = $('sname').value; selfDraft.dist = $('sdist').value; selfDraft.time = $('stime').value; }
    const L = LG.self.LOOK, sw = (k) => `<div class="swatches">${L[k].map(v => `<button class="sw${selfDraft[k] === v ? ' on' : ''}" style="background:${v}" data-act="selfpick" data-id="${k}|${v}" aria-label="${v}"></button>`).join('')}</div>`;
    UI.modal(`<h2>Erstelle dich selbst</h2><p>Das geht nur einmal. Danach bist du fest im Team.</p>
      <label class="fl">Dein Name<input id="sname" maxlength="20" autocomplete="off" value="${esc(selfDraft.name)}" placeholder="Name"></label>
      <label class="fl">Deine Disziplin und Bestleistung<span class="row2"><select id="sdist">${Object.entries(LG.discGroups).map(([g, G]) => `<optgroup label="${G.name}">${Object.keys(D).filter(d => D[d].g === g).map(d => `<option value="${d}"${selfDraft.dist === d ? ' selected' : ''}>${D[d].name}</option>`).join('')}</optgroup>`).join('')}</select><input id="stime" inputmode="decimal" autocomplete="off" value="${esc(selfDraft.time)}" placeholder="17,45 · 10,95 · 7,20"></span></label>
      <p class="muted">Die Disziplin legt fest, in welcher Rubrik du startest. Bestleistung freiwillig: Laufzeit wie 17:45 oder 17,45, Sprintzeit in Sekunden wie 10,95, Sprung und Wurf in Metern wie 7,20. Die DLV- und BLV-Ergebnisse kann das Spiel nicht selbst abrufen, ohne Eingabe wird gewürfelt. Höchstens Epic.</p>
      <b>Haut</b>${sw('skin')}<b>Haare</b>${sw('hair')}<b>Trikot</b>${sw('shirt')}
      <div class="buy">${btn('Erstellen (einmalig)', 'selfdo', '', true, 'red')}${btn('Abbrechen', 'mclose', '', true, 'alt')}</div>`);
  }
  // Wettkampf-Teil im Läuferprofil
  function compSection(s, c) {
    const rec = K.rec(s, c.id), season = K.weekInfo(K.nowWeek(s)).season, prof = K.profile(c);
    const dists = Object.keys(D).filter(d => prof.includes(d) || rec.pb[d]);
    let h = `<h3>Wettkampf</h3><dl class="stats">${row('Disziplinen', prof.map(d => D[d].name).join(', ') + (K.profileDerived(c) ? '<br><small class="muted">vorläufig, aus den Attributen abgeleitet</small>' : ''))}${row('Taktik', K.tactic(c, prof[0]))}${row('Starts · Siege · Podien', `${rec.starts} · ${rec.wins} · ${rec.pods}`)}${row('Fitness', K.restMs(s, c.id) > 0 ? `<span class="no">regeneriert noch ${F.dur(K.restMs(s, c.id) / 1000)}</span>` : '<span class="ok">bereit</span>')}</dl>`;
    h += `<table class="pbt"><thead><tr><th>Disziplin</th><th>PB</th><th>SB ${season}</th></tr></thead><tbody>${dists.map(d => `<tr><td>${D[d].name}</td><td>${K.fmt(rec.pb[d])}</td><td>${K.fmt(rec.sb[season + '|' + d])}</td></tr>`).join('')}</tbody></table>`;
    const charts = dists.filter(d => (rec.hist[d] || []).length >= 2).map(d => pbChart(D[d].name, rec.hist[d]));
    if (charts.length) h += `<h3>Verlauf deiner Leistungen</h3><div class="pbcharts">${charts.join('')}</div><p class="muted">Jeder Punkt ist ein Wettkampf, die Linie zeigt die Bestleistung. Weiter oben = besser.</p>`;
    const q = Object.entries(rec.quals).flatMap(([d, l]) => l.map(k => LV[k].short + ' ' + D[d].name));
    h += `<dl class="stats">${row('Qualifiziert für', q.length ? q.join(', ') : '–')}</dl>`;
    if (K.inHouse(s, c.id)) { const hb = K.houseBonus(s); h += `<p class="muted">Wohnt im Athletenhaus: −${Math.round((1 - hb.rest) * 100)} % Regeneration, +${Math.round((hb.train - 1) * 100)} % schnelleres Distanztraining.</p>`; }
    h += `<h3>Disziplintraining</h3><p class="muted">Wähle, welche Disziplinen trainiert werden. Der Trainingsstand (1–100) steigt mit der Zeit, auch offline, und wird auf die gewählten Disziplinen aufgeteilt. Nicht trainierte sinken langsam. Er wirkt direkt auf Zeiten und Weiten.</p><ul class="list forms">${prof.map(d => { const f = K.form(s, c.id, d), on = rec.focus.includes(d); return `<li data-act="focusd" data-id="${esc(c.id + '|' + d)}" class="${on ? 'on' : ''}"><i class="chk">${on ? '✓' : ''}</i><div><b>${D[d].name}</b><i class="prog"><i style="width:${f}%"></i></i></div><em>${f}</em></li>`; }).join('')}</ul>`;
    const weeks = K.nowWeek(s) - rec.prepWeek;
    h += `<h3>Vorbereitung</h3><div class="tabs">${Object.entries(LG.compPrep).map(([k, p]) => `<button class="btn ${rec.prep === k ? '' : 'alt'}" data-act="prep" data-id="${esc(c.id + '|' + k)}">${p.name.split(' ')[0]}</button>`).join('')}</div>`;
    h += `<p class="muted">${esc(LG.compPrep[rec.prep].desc)}${rec.prep !== 'normal' ? ` Seit ${weeks} Spielwoche${weeks === 1 ? '' : 'n'}.` : ''}${K.overtrained(s, c) ? ' <b class="no">Übertrainiert! Leistung sinkt.</b>' : ''}</p>`;
    if (rec.last.length) h += `<h3>Letzte Ergebnisse</h3><ul class="list">${rec.last.slice(0, 6).map(x => `<li><span class="medal m${Math.min(4, x.place)}">${x.place}</span><div><b>${esc(x.name)}</b><span>${D[x.dist].name} · ${K.fmt(x.time)} · ${x.of} am Start</span></div></li>`).join('')}</ul>`;
    if (rec.champs.length) h += `<h3>Meisterschaften</h3><ul class="list">${rec.champs.slice(0, 6).map(x => `<li><span class="medal m${Math.min(4, x.place)}">${x.place}</span><div><b>${esc(x.name)}</b><span>${D[x.dist].name} · Saison ${x.season}</span></div></li>`).join('')}</ul>`;
    return h;
  }

  // ---- Fenster-Inhalte ----
  const PANELS = {
    building(id) {
      const s = st(), b = E.byId[id], lvl = s.buildings[id] || 0, m = LG.memberOf(b), mult = E.mult(s);
      let h = `<canvas class="pv" data-pv="${esc(id)}"></canvas>`;
      const who = `<button class="who" data-act="open-m" data-id="${esc(m.id)}" style="--rc:${LG.rarityOf(m).color}"><canvas data-sp="${esc(m.id)}"></canvas><span><small>Bewohner:in · ${LG.rarityOf(m).name}</small><b>${esc(m.name)}</b><em>${s.chars[m.id] ? 'läuft im Team mit' : 'noch nicht im Kader'}</em></span></button><p class="lead">${esc(b.desc)}</p>`;
      if (lvl) {
        const ms = E.nextMilestone(lvl), a1 = E.upCost(b, lvl), a10 = E.affordable(b, lvl, s.meters, 10), amax = E.affordable(b, lvl, s.meters);
        h += `<dl class="stats">${row('Stufe', lvl)}${row('Leistung', F.rate(E.bRate(b, lvl) * mult))}${row('Nächste Stufe', '+' + F.rate(b.base * mult * E.milestoneMult(lvl + 1) * (lvl + 1) - E.bRate(b, lvl) * mult))}${ms ? row('Bonus ab Stufe ' + ms, 'Leistung ×' + String(LG.config.milestoneFactor).replace('.', ',')) : ''}</dl>`;
        h += `<div class="buy">${btn('Ausbauen<small>' + F.m(a1) + '</small>', 'up', id, s.meters >= a1)}${btn('+10<small>' + (a10.n === 10 ? F.m(a10.cost) : 'zu teuer') + '</small>', 'up10', id, a10.n === 10, 'alt')}${btn('Max<small>' + (amax.n ? '+' + amax.n : '–') + '</small>', 'upmax', id, amax.n > 0, 'alt')}</div>`;
      } else {
        const okL = E.level(s) >= b.unlock.level, okC = s.meters >= b.unlock.cost;
        h += `<dl class="stats">${row('Team-Level', `<span class="${okL ? 'ok' : 'no'}">${b.unlock.level} (du: ${E.level(s)})</span>`)}${row('Kosten', `<span class="${okC ? 'ok' : 'no'}">${F.m(b.unlock.cost)}</span>`)}${row('Leistung danach', F.rate(b.base * mult))}</dl>`;
        h += `<div class="buy">${btn(b.kind === 'plot' ? 'Haus bauen' : 'Freischalten', 'unlock', id, okL && okC)}</div>`;
      }
      h += who;
      return { title: b.name + (lvl || b.kind !== 'plot' ? '' : ' · Bauplatz'), body: h };
    },
    member(id) {
      const s = st(), c = LG.memberById[id], R = LG.rarityOf(c), lvl = s.chars[id] || 0, r = LG.actors.runners.find(q => q.c === c);
      const home = LG.buildings.find(b => b.resident === id), mm = s.memberMeters[id] || 0, mult = E.mult(s);
      let h = card(c, s, true);
      if (lvl) {
        const ms = E.nextMilestone(lvl), a1 = E.cCost(c, lvl), a10 = E.affordable(c, lvl, s.meters, 10, E.cCost), amax = E.affordable(c, lvl, s.meters, 1e4, E.cCost);
        h += `<dl class="stats">${row('Trainingsstufe', lvl)}${row('Leistung', F.rate(E.cRate(c, lvl) * mult))}${row('Nächste Stufe', '+' + F.rate((E.cRate(c, lvl + 1) - E.cRate(c, lvl)) * mult))}${ms ? row('Bonus ab Stufe ' + ms, 'Leistung ×' + String(LG.config.milestoneFactor).replace('.', ',')) : ''}${row('Gelaufen', F.m(mm))}${row('Stadionrunden', F.int(mm / 400))}${r ? row('Gerade dran', LG.actors.modeName(r)) : ''}</dl>`;
        h += `<div class="buy">${btn('Trainieren<small>' + F.m(a1) + '</small>', 'cup', id, s.meters >= a1)}${btn('+10<small>' + (a10.n === 10 ? F.m(a10.cost) : 'zu teuer') + '</small>', 'cup10', id, a10.n === 10, 'alt')}${btn('Max<small>' + (amax.n ? '+' + amax.n : '–') + '</small>', 'cupmax', id, amax.n > 0, 'alt')}</div>`;
      } else {
        const uc = E.unlockCost(s, c), okL = E.level(s) >= R.level;
        h += `<dl class="stats">${row('Team-Level', `<span class="${okL ? 'ok' : 'no'}">${R.level} (du: ${E.level(s)})</span>`)}${row('Kosten', `<span class="${s.meters >= uc ? 'ok' : 'no'}">${F.m(uc)}</span>`)}${row('Leistung danach', F.rate(E.cRate(c, 1) * mult))}</dl>`;
        h += `<div class="buy">${btn('Ins Team holen<small>' + F.m(uc) + '</small>', 'cunlock', id, E.canUnlockChar(s, c), 'rar')}</div>`;
        h += `<p class="muted">Jeder weitere ${R.name}-Charakter kostet ${String(LG.config.sameRarityFactor).replace('.', ',')}-mal so viel wie der vorige.</p>`;
      }
      if (lvl) h += compSection(s, c);
      h += `<h3>Steckbrief</h3><dl class="stats">${row('Spezialität', c.specialty && c.specialty !== 'noch offen' ? esc(c.specialty) : '<span class="muted">noch offen</span>')}${c.distance ? row('Distanz', esc(c.distance)) : ''}${row('Motto / Insider', c.motto ? '„' + esc(c.motto) + '“' : '<span class="muted">noch offen</span>')}${home ? row('Wohnt in', `<a href="#" data-act="open-b" data-id="${esc(home.id)}">${esc(home.name)}</a>`) : ''}</dl>`;
      h += `<h3>Fähigkeiten</h3>` + (c.skills && c.skills.length ? `<ul class="list">${c.skills.map(k => `<li><b>${esc(k.name)}</b><span>${esc(k.desc || '')}</span></li>`).join('')}</ul>` : `<p class="muted">Noch offen. Werden ergänzt, sobald die Infos da sind.</p>`);
      h += `<p class="muted">So wirken die Werte: Endurance, Speed und Consistency bestimmen die Leistung, Potential das Wachstum pro Trainingsstufe, Strength verstärkt das Anfeuern, Mentality den Offline-Fortschritt. Speed und Consistency sieht man auch auf der Bahn.</p>`;
      return { title: c.name, body: h };
    },
    track() {
      const s = st(), p = E.multParts(s), cnt = LG.actors.trainingCounts();
      let h = `<p class="lead">400-m-Rundbahn mit sechs Bahnen und verlängerter Sprintgeraden im Westen. Gelaufen wird gegen den Uhrzeigersinn, die Ziellinie liegt auf der Westgeraden, dort stehen auch Kurt und Doris.</p>`;
      h += `<dl class="stats">${row('Auf der Bahn', LG.actors.runners.length + ' Läufer:innen')}${row('Teamleistung', F.rate(E.rate(s)))}${row('Stadionrunden gesamt', F.int(s.lifetime / 400))}${row('Gerade im Training', `${cnt.lap}× Dauerlauf · ${cnt.interval}× Intervalle · ${cnt.drill}× Sprints`)}</dl>`;
      h += `<h3>Bonus</h3><div class="bars">${[['Trainingsplan', p.plan], ['Team-Level', p.team], ['Erreichte Ziele', p.goals], ['Prestige', p.prestige]].map(([k, v]) => `<div><span>${k}</span><i style="--w:${Math.min(100, (v - 1) * 25 + 4)}%"></i><b>×${v.toFixed(2).replace('.', ',')}</b></div>`).join('')}</div>`;
      h += `<h3>Ausbau der Anlage</h3><ul class="list">`;
      for (const u of LG.trackUpgrades) {
        const lvl = s.upg[u.id] || 0, c = E.upgCost(u, lvl), max = lvl >= u.max;
        h += `<li><div><b>${esc(u.name)} <small>Stufe ${lvl}${max ? ' (max)' : ''}</small></b><span>${esc(u.desc)}</span></div>${max ? '' : btn('Kaufen<small>' + F.m(c) + '</small>', 'upg', u.id, s.meters >= c)}</li>`;
      }
      h += `</ul><p class="muted">Offline läuft das Training bis zu ${F.dur(E.offlineCapSec(s))} weiter.</p>`;
      return { title: 'Laufbahn', body: h };
    },
    coach() {   // Kurt Ring & Doris Scheck: Trainingsplan und allgemeine Ausbauten
      const s = st(), p = E.multParts(s);
      let h = `<div class="coaches">${LG.actors.coaches.map((k, i) => `<div><canvas data-co="${i}"></canvas><b>${esc(k.name)}</b><small>Trainer:in</small></div>`).join('')}</div>`;
      h += `<p class="lead">Kurt und Doris stehen an der Ziellinie und feuern an. Bei ihnen stellst du den Trainingsplan ein und kaufst die allgemeinen Ausbauten.</p>`;
      h += `<ul class="list">`;
      for (const u of LG.trackUpgrades) {
        const lvl = s.upg[u.id] || 0, c = E.upgCost(u, lvl), max = lvl >= u.max;
        h += `<li><div><b>${esc(u.name)} <small>Stufe ${lvl}${max ? ' (max)' : ''}</small></b><span>${esc(u.desc)}</span></div>${max ? '' : btn('Kaufen<small>' + F.m(c) + '</small>', 'upg', u.id, s.meters >= c)}</li>`;
      }
      h += `</ul><h3>Aktueller Bonus</h3><div class="bars">${[['Trainingsplan', p.plan], ['Team-Level', p.team], ['Erreichte Ziele', p.goals], ['Prestige', p.prestige]].map(([k, v]) => `<div><span>${k}</span><i style="--w:${Math.min(100, (v - 1) * 25 + 4)}%"></i><b>×${v.toFixed(2).replace('.', ',')}</b></div>`).join('')}</div>`;
      return { title: 'Kurt & Doris · Trainer', body: h };
    },
    team() {
      const s = st(), list = [...LG.members].filter(c => LG.groupOf(c) === tgrp).sort((a, b) => LG.rarityOf(b).order - LG.rarityOf(a).order);
      let h = s.me ? '' : `<div class="selfcard"><b>Erstelle dich selbst</b><span>Einmalig: Hol dich selbst ins Team. Deine Werte kommen aus deiner Bestzeit, ohne Bestzeit werden sie zufällig erwürfelt (höchstens Epic).</span>${btn('Jetzt erstellen', 'selfnew', '', true, 'red')}</div>`;
      h += grpTabs('tgrp', tgrp, g => { const l = LG.members.filter(c => LG.groupOf(c) === g); return l.filter(c => s.chars[c.id] > 0).length + '/' + l.length; });
      h += `<p class="lead">${E.team(s).length} von ${LG.members.length} im Team. Tippe auf eine Karte für Details.${tgrp === 'lauf' ? '' : ' Jede Seltenheit zählt in jeder Rubrik neu: Der erste Charakter einer Seltenheit ist hier wieder günstig.'}</p>`;
      for (const [rk, Rr] of Object.entries(LG.rarities).sort((a, b) => b[1].order - a[1].order)) {
        const l = list.filter(c => c.rarity === rk);
        if (l.length) h += `<h3 class="rh" style="--rc:${Rr.color}">${rk === 'stars' && tgrp !== 'lauf' ? 'Stars · deutsche Spitze' : Rr.name}</h3><div class="cards">${l.map(c => card(c, s, false)).join('')}</div>`;
      }
      h += `${tgrp === 'lauf' ? `<p class="muted">Mythic: noch keine Charaktere (ab Team-Level ${LG.rarities.mythic.level}, ${F.m(LG.rarities.mythic.unlock)}).</p>` : ''}<h3>Gebäude</h3><ul class="list team">`;
      for (const b of LG.buildings) {
        if (b.kind === 'wing') {   // Athletenhaus nur einmal
          if (b.id === 'west_1') h += `<li data-act="focus" data-id="west_1" class="${K.houseFloors(s) ? '' : 'locked'}"><span class="hico"></span><div><b>Athletenhaus</b><span>${s.house.length} von ${K.houseSlots(s) * Object.keys(LG.discGroups).length} Plätzen belegt</span></div><em>${K.houseFloors(s) ? K.houseFloors(s) + ' Stockwerke' : 'ab Level ' + b.unlock.level}</em></li>`;
          continue;
        }
        const lvl = s.buildings[b.id] || 0, m = LG.memberOf(b);
        h += `<li data-act="focus" data-id="${esc(b.id)}" class="${lvl ? '' : 'locked'}"><canvas data-sp="${esc(m.id)}"></canvas><div><b>${esc(b.name)}</b><span>Bewohner:in: ${esc(m.name)}</span></div><em>${lvl ? 'Stufe ' + lvl + '<br>' + F.rate(E.bRate(b, lvl) * E.mult(s)) : 'ab Level ' + b.unlock.level + '<br>' + F.m(b.unlock.cost)}</em></li>`;
      }
      return { title: 'Kader & Gebäude', body: h + '</ul>' };
    },
    // ---- Wettkämpfe ----
    comp(tab = 'cal') {
      const s = st(), w = K.nowWeek(s), wi = K.weekInfo(w), c = s.comp;
      let h = `<div class="tabs">${[['cal', 'Kalender'], ['rec', 'Rekorde'], ['tro', 'Pokale']].map(([k, n]) => `<button class="btn ${k === tab ? '' : 'alt'}" data-act="ctab" data-id="${k}">${n}</button>`).join('')}</div>`;
      h += grpTabs('cgrp', cgrp);
      h += `<dl class="stats">${row('Saison ' + wi.season, `Woche ${wi.week} · ${K.seasonName(wi.week)}`)}${row('Nächste Woche in', F.dur(K.weekLeftMs(s) / 1000))}${row('Prestige', `${F.int(c.prestige)} <small>(+${F.int(c.prestige * LG.config.prestigeBonus * 100)} % Leistung)</small>`)}${row('Wetter', wxText())}${row('Rivale', `${esc(K.RIVAL.club)} <small>(${F.int(c.rivalW)} : ${F.int(c.rivalL)} für euch)</small>`)}</dl>`;
      if (tab === 'cal') {
        h += `<p class="lead">Tippe auf einen Wettkampf, wähle deine Starterin oder deinen Starter und starte. Gute Plätze bringen Kilometer, XP, Prestige und Preisgeld für den Shop.</p>`;
        const evs = ww => K.events(s, ww).filter(e => inGrp(e, cgrp) && !ranAll(s, e, cgrp));
        h += `<h3>Diese Woche</h3>` + evList(s, evs(w), true);
        for (let k = 1; k <= 4; k++) { const ww = w + k, i2 = K.weekInfo(ww); h += `<h3>Woche ${i2.week}${i2.season !== wi.season ? ' · Saison ' + i2.season : ''} <small>in ${F.dur(K.weekStartsInMs(s, ww) / 1000)}</small></h3>` + evList(s, evs(ww), false); }
        h += `<h3>Meisterschaften Saison ${wi.season}</h3><ul class="list evs">`;
        for (let ww = (wi.season - 1) * 52; ww < wi.season * 52; ww++) for (const ev of K.events(s, ww).filter(e => (e.champ || e.lvl === 'intl') && inGrp(e, cgrp) && !ranAll(s, e, cgrp))) {
          const n = ev.d.filter(d => K.isDone(s, ev, d)).length;
          h += `<li class="${n === ev.d.length ? 'past' : ''}" data-act="open-ev" data-id="${esc(ev.id)}">${badge(ev)}<div><b>${esc(ev.name)}</b><span>Woche ${ev.week} · ${esc(ev.city)} · ${ev.d.filter(d => D[d].g === cgrp).map(d => D[d].name).join(', ')}</span></div><em>${n ? n + '× gestartet' : ww === w ? 'diese Woche' : 'Woche ' + ev.week}</em></li>`;
        }
        h += `</ul><p class="muted">1 Spielwoche = ${LG.compConfig.weekHours} echte Stunden. Alle Wettkämpfe der Saison und der nächsten ${LG.compConfig.aheadWeeks} Wochen kannst du jederzeit laufen, jede Disziplin einmal. Gelaufene Wettkämpfe werden ausgeblendet, ihre Ergebnisse stehen unter Rekorde und Pokale. Nach jedem Rennen braucht die Person Regeneration.</p>`;
      } else if (tab === 'rec') {
        const R = c.records, wk = wi.season;
        h += `<h3>Vereinsrekorde ${esc(K.club(s))}</h3>` + recList(Object.keys(D).filter(d => R.team[d]).map(d => [D[d].name, R.team[d]]));
        h += `<h3>Saisonrekorde ${wk}</h3>` + recList(Object.keys(D).filter(d => R.season[wk + '|' + d]).map(d => [D[d].name, R.season[wk + '|' + d]]));
        h += `<h3>Meisterschaftsrekorde</h3>` + recList(Object.entries(R.champ).map(([k, v]) => [k.split('|')[0] + ' · ' + D[k.split('|')[1]].name, v]));
        h += `<h3>Streckenrekorde</h3>` + recList(Object.entries(R.course).map(([k, v]) => { const [n, d, hall] = k.split('|'); return [n + ' · ' + D[d].name + (hall ? ' (Halle)' : ''), v]; }));
      } else {
        h += `<h3>Pokale (${c.trophies.length})</h3>` + (c.trophies.length ? `<ul class="list">${c.trophies.slice(0, 40).map(t => `<li><span class="medal m${t.place}">${t.place}</span><div><b>${esc(t.who)} · ${D[t.dist].name}</b><span>${esc(t.name)} · Saison ${t.season}</span></div></li>`).join('')}</ul>` : `<p class="muted">Noch keine. Pokale gibt es für Podiumsplätze bei Meisterschaften und überregionalen Wettkämpfen.</p>`);
      }
      return { title: 'Wettkämpfe', body: h };
    },
    event(id) {
      const s = st(), ev = K.findEvent(s, id);
      if (!ev) return { title: 'Wettkampf', body: '<p>Nicht gefunden.</p>' };
      const L = LV[ev.lvl], gds = inGrp(ev, cgrp) ? ev.d.filter(d => D[d].g === cgrp) : ev.d, dist = evDist[id] && gds.includes(evDist[id]) ? evDist[id] : gds[0], now = K.canStart(s, ev), past = ev.w < K.nowWeek(s);
      let h = `<p class="evhead">${badge(ev)} <span>${L.name}${ev.champ ? ' · Meisterschaft' : ''}${ev.indoor ? ' · Halle' : ''}</span></p>`;
      const win = (L.reward.base + E.rate(s) * L.reward.sec);
      h += `<dl class="stats">${row('Datum', K.dateStr(ev.date) + ', ' + ev.time + ' Uhr')}${row('Ort', esc(ev.city))}${row('Disziplinen', gds.map(d => D[d].name).join(', ') + (gds.length < ev.d.length ? `<br><small class="muted">dazu ${ev.d.length - gds.length} aus anderen Rubriken</small>` : ''))}${row('Zugang', E.level(s) >= L.minTeam ? `<span class="ok">ab Team-Level ${L.minTeam}</span>` : `<span class="no">ab Team-Level ${L.minTeam} (du: ${E.level(s)})</span>`)}${row('Normen', L.normF ? gds.map(d => D[d].name + ' ' + K.fmt(K.norm(ev.lvl, d))).join('<br>') : 'keine, offen für alle')}${row('Startplätze', `${ev.slots} eigene je Disziplin`)}${row('Feld', L.field + ' Gegner:innen')}${row('Sieg bringt', `${F.m(win)} · ${F.int(L.reward.xp)} XP · ${L.reward.prestige} Prestige`)}${row('Wetter jetzt', ev.indoor ? 'Halle, kein Einfluss' : wxText())}</dl>`;
      h += `<div class="tabs">${gds.map(d => `<button class="btn ${d === dist ? '' : 'alt'}" data-act="evd" data-id="${esc(id + '|' + d)}">${D[d].name}${K.isDone(s, ev, d) ? ' ✓' : ''}</button>`).join('')}</div>`;
      const key = ev.id + '|' + dist;
      if (K.isDone(s, ev, dist)) {
        const res = s.comp.results[key];
        h += res ? `<ul class="list">${res.rows.filter(x => x.own).map(x => `<li><span class="medal m${Math.min(4, x.place)}">${x.place}</span><div><b>${esc(x.name)}</b><span>${K.fmt(x.time)}${x.isPb ? ' · neue PB' : ''}</span></div></li>`).join('')}</ul><div class="buy">${btn(D[dist].kind === 'run' ? 'Rennen nochmal ansehen' : 'Wettkampf nochmal ansehen', 'replay', key, true)}</div>` : '<p class="muted">Bereits gelaufen.</p>';
        return { title: ev.name, body: h };
      }
      const used = K.nominatedElsewhere(s, ev, dist), sel = nomSel[key] || (nomSel[key] = []), team = E.team(s);
      const field = K.field(s, ev, dist), fav = field.slice().sort((a, b) => a.pb - b.pb)[0];
      h += `<p class="muted">Stärkste:r Gegner:in: ${esc(fav.name)} (${esc(fav.club)}), PB ${K.fmt(fav.pb)}. Freie Plätze: ${ev.slots - used.length}.</p><ul class="list noms">`;
      for (const c of team.filter(c => K.profile(c).includes(dist) || LG.groupOf(c) === D[dist].g)) {
        const el = K.eligible(s, ev, c, dist), rec = K.rec(s, c.id), R = LG.rarityOf(c), on = sel.includes(c.id), busy = used.includes(c.id);
        const ch = el.ok && !busy ? K.chances(s, ev, dist, c) : null;
        h += `<li class="${el.ok && !busy ? '' : 'locked'} ${on ? 'on' : ''}" style="--rc:${R.color}" ${el.ok && !busy && now ? `data-act="nom" data-id="${esc(key + '|' + c.id)}"` : ''}>
          <canvas data-sp="${esc(c.id)}"></canvas><div><b>${esc(c.name)} <small class="rc">${R.name}</small></b>
          <span>${Object.keys(LG.statNames).map(k => k.toUpperCase().slice(0, 3) + ' ' + String(c.stats[k]).replace('.', ',')).join(' · ')}${c.aura ? ' · AUR ' + c.aura : ''}</span>
          <span>Disziplinen: ${K.profile(c).map(d => D[d].name).join(', ')}</span>
          <span>PB ${K.fmt(rec.pb[dist])} · Training ${K.form(s, c.id, dist)}/100 · ${busy ? 'läuft schon eine andere Disziplin' : el.why}${K.overtrained(s, c) ? ' · <b class="no">übertrainiert</b>' : ''}</span></div>
          <em>${ch ? `Sieg ${F.pct(ch.win)}<br>Podium ${F.pct(ch.pod)}` : '–'}${el.ok && !busy && now ? `<i class="chk">${on ? '✓' : ''}</i>` : ''}</em></li>`;
      }
      h += `</ul>`;
      if (!team.length) h += `<p class="muted">Noch niemand im Team.</p>`;
      if (now) {
        const ok = sel.length > 0 && sel.length + used.length <= ev.slots;
        h += `<div class="buy">${btn(`${D[dist].kind === 'run' ? 'Rennen' : 'Wettkampf'} starten<small>${sel.length} von ${ev.slots - used.length} nominiert</small>`, 'race', key, ok, 'red')}</div>`;
      } else h += `<p class="muted">Dieser Wettkampf ist noch zu weit weg. Starten kannst du alles aus der laufenden Saison und den nächsten ${LG.compConfig.aheadWeeks} Wochen.</p>`;
      h += `<p class="muted">Die Chancen sind geschätzt. Die Leistung ergibt sich aus Attributen, Trainingsstufe, Wettkampferfahrung, Ausrüstung, Vorbereitung und Tagesform. Pro Disziplin startet eine eigene Person. Andere Disziplinen im selben Wettkampf kannst du danach extra laufen.</p><p class="muted"><b>Timing:</b> ${{ lauf: 'Kurz vor dem Ziel wird das Rennen langsam. Tippe den Endspurt, wenn der Balken im grünen Feld ist. Zu früh im Roten und die Person geht ein.', sprint: 'Tippe den Start, wenn der Balken im grünen Feld ist. Rot heißt Fehlstart oder verschlafen.', sprung: 'Tippe den Absprung im grünen Feld. Rot heißt übertreten bzw. gerissen.', wurf: 'Tippe den Abwurf im grünen Feld. Rot heißt ungültig.' }[D[dist].g]} Mentality macht das grüne Feld etwas breiter.</p>`;
      return { title: ev.name, body: h };
    },
    goals(tab = 'goals') {
      const s = st(), X = LG.extras;
      let h = `<div class="tabs">${[['goals', 'Ziele'], ['tasks', 'Aufgaben' + (X.tasksReady(s) ? ' •' : '')], ['ach', 'Erfolge'], ['board', 'Rangliste']].map(([k, n]) => `<button class="btn ${k === tab ? '' : 'alt'}" data-act="gtab" data-id="${k}">${n}</button>`).join('')}</div>`;
      if (tab === 'tasks') {
        h += `<p class="lead">Jeden Tag drei neue Aufgaben. Jede bringt ${F.m(X.taskReward(s))} (10 Minuten Teamleistung).</p><ul class="list goals">`;
        s.tasks.list.forEach((t, i) => { const p = X.taskProg(s, t); h += `<li class="${t.claimed ? 'done' : ''}"><div><b>${esc(X.taskName(t))}</b><i class="prog"><i style="width:${(p * 100).toFixed(1)}%"></i></i></div><em>${t.claimed ? 'erledigt' : p >= 1 ? btn('Abholen', 'task', String(i), true) : F.pct(p)}</em></li>`; });
        return { title: 'Ziele', body: h + `</ul><p class="muted">Neue Aufgaben gibt es um Mitternacht. Erledigt insgesamt: ${F.int(s.cnt.tasks)}.</p>` };
      }
      if (tab === 'ach') {
        h += `<p class="lead">${s.ach.length} von ${LG.achievements.length} Abzeichen.</p><div class="badges">${LG.achievements.map(a => `<div class="${s.ach.includes(a.id) ? 'on' : ''}"><i></i><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></div>`).join('')}</div>`;
        return { title: 'Ziele', body: h };
      }
      if (tab === 'board') return { title: 'Ziele', body: h + boardHtml(s) };
      h += `<p class="lead">Jedes Ziel zählt alle jemals gelaufenen Meter und gibt dauerhaft +5 % Leistung.</p><ul class="list goals">`;
      for (const gl of LG.goals) {
        const done = s.goals.includes(gl.id), p = Math.min(1, s.lifetime / gl.m);
        h += `<li class="${done ? 'done' : ''}"><div><b>${esc(gl.name)}</b><span>${F.m(gl.m)}</span><i class="prog"><i style="width:${(p * 100).toFixed(1)}%"></i></i></div><em>${done ? 'geschafft' : F.pct(p)}</em></li>`;
      }
      return { title: 'Ziele', body: h + '</ul>' };
    },
    house() {
      const s = st(), wings = LG.buildings.filter(b => b.kind === 'wing'), floors = K.houseFloors(s), slots = K.houseSlots(s), hb = K.houseBonus(s), mult = E.mult(s);
      let h = `<p class="lead">Im Athletenhaus wohnen bis zu 5 Athlet:innen pro Rubrik (Lauf, Sprint & Hürden, Sprung, Wurf). Wer hier wohnt, erholt sich schneller nach Rennen und verbessert sich schneller im Distanztraining. Je weiter das Haus ausgebaut ist, desto stärker.</p>`;
      h += `<dl class="stats">${row('Stockwerke', `${floors} von ${wings.length}`)}${row('Hausstufe', K.houseLevel(s))}${row('Plätze je Rubrik', slots)}${row('Erholung', floors ? `−${Math.round((1 - hb.rest) * 100)} % Regenerationszeit` : '–')}${row('Verbesserung', floors ? `+${Math.round((hb.train - 1) * 100)} % schnelleres Distanztraining` : '–')}</dl>`;
      if (floors) {
        h += `<h3>Bewohner:innen</h3>` + grpTabs('hgrp', hgrp, g => K.houseIn(s, g) + '/' + slots) + `<ul class="list noms">`;
        const tl = E.team(s).filter(c => LG.groupOf(c) === hgrp);
        if (!tl.length) h += `<li><div><span>Noch niemand aus dieser Rubrik im Team.</span></div></li>`;
        for (const c of tl) {
          const inH = s.house.includes(c.id), R = LG.rarityOf(c);
          h += `<li style="--rc:${R.color}" class="${inH ? 'on' : ''}"><canvas data-sp="${esc(c.id)}"></canvas><div><b>${esc(c.name)} <small class="rc">${R.name}</small></b><span>${inH ? 'wohnt im Haus' : 'wohnt woanders'}</span></div>${inH ? btn('Auszug', 'hout', c.id, true, 'alt') : btn('Einziehen', 'hin', c.id, K.houseFree(s, c.id))}</li>`;
        }
        h += `</ul>`;
      }
      h += `<h3>Stockwerke</h3><ul class="list">`;
      for (const b of wings) {
        const lvl = s.buildings[b.id] || 0, okL = E.level(s) >= b.unlock.level;
        h += `<li class="${lvl ? '' : 'locked'}"><div><b>${esc(b.name.replace('Athletenhaus · ', ''))}${lvl ? ` <small>Stufe ${lvl}</small>` : ''}</b><span>${lvl ? F.rate(E.bRate(b, lvl) * mult) : `ab Team-Level ${b.unlock.level}`}</span></div>${lvl ? btn('Ausbauen<small>' + F.m(E.upCost(b, lvl)) + '</small>', 'up', b.id, s.meters >= E.upCost(b, lvl)) : btn('Bauen<small>' + F.m(b.unlock.cost) + '</small>', 'unlock', b.id, okL && s.meters >= b.unlock.cost)}</li>`;
      }
      h += `</ul><p class="muted">Jedes Stockwerk bringt Trainingskilometer wie ein Gebäude und einen Platz mehr je Rubrik (bis 5). Jede Ausbaustufe macht Erholung und Verbesserung stärker: bis −50 % Regeneration und +150 % Distanztraining.</p>`;
      return { title: 'Athletenhaus', body: h };
    },
    shop() {
      const s = st(), c = s.comp;
      let h = `<p class="lead">Mit Preisgeld aus Wettkämpfen kaufst du Mystery-Boxen oder gezielt Ausrüstung. Ausrüstung gilt für das ganze Team und macht alle schneller.</p>`;
      h += `<dl class="stats">${row('Dein Preisgeld', `<b>${F.int(c.cash)} €</b>`)}${row('Insgesamt gewonnen', F.int(c.cashTotal) + ' €')}${row('Ausrüstung', `${c.items.length} von ${LG.compItems.length}`)}</dl><h3>Mystery-Boxen</h3><ul class="list boxes">`;
      for (const b of LG.compBoxes) h += `<li style="--rc:${b.color}"><span class="boxi"></span><div><b class="rc">${esc(b.name)}</b><span>${Object.entries(b.odds).map(([k, p]) => `<i style="color:${LG.rarities[k].color}">${LG.rarities[k].name} ${p} %</i>`).join(' · ')}</span></div>${btn(F.int(b.price) + ' €', 'box', b.id, c.cash >= b.price)}</li>`;
      h += `</ul><p class="muted">Doppelte Ausrüstung aus einer Box bringt 30 % des Boxpreises zurück.</p><h3>Ausrüstung direkt kaufen</h3><ul class="list">`;
      for (const it of LG.compItems) {
        const own = c.items.includes(it.id), pr = K.itemPrice(it);
        h += `<li class="${own ? 'done' : ''}" style="--rc:${LG.rarities[it.rarity].color}"><div><b class="rc">${esc(it.name)}</b><span>${esc(it.desc)} · ${LG.rarities[it.rarity].name}</span></div>${own ? '<em>im Besitz</em>' : btn(F.int(pr) + ' €', 'ibuy', it.id, c.cash >= pr)}</li>`;
      }
      h += `</ul><p class="muted">Preisgeld gibt es für die Plätze 1 bis 8, je höher der Wettkampf, desto mehr. Direkt kaufen ist teurer als eine Box, dafür weißt du, was du bekommst.</p>`;
      return { title: 'Shop', body: h };
    },
    help() {
      const sec = [['1', 'Kilometer sammeln', 'Dein Team trainiert von selbst, auch wenn das Spiel zu ist. Oben links siehst du deine Kilometer und wie viele pro Sekunde dazukommen. Mit „Anfeuern“ gibt es einen kleinen Schub.'],
        ['2', 'Gebäude ausbauen', 'Tippe auf ein Gebäude auf der Karte. Jede Ausbaustufe bringt mehr Kilometer pro Sekunde.'],
        ['3', 'Team', 'Unter „Team“ holst du neue Läufer:innen und trainierst sie. Seltene Charaktere sind teurer, aber viel stärker. Wer im Team ist, läuft auf der Bahn mit.'],
        ['4', 'Team-Level', 'Oben rechts. Es steigt mit jedem gelaufenen Meter und schaltet neue Gebäude, Seltenheiten und Wettkämpfe frei.'],
        ['5', 'Wettkampf', 'Melde Läufer:innen für Rennen an und schau zu. Je besser die Werte, das Distanztraining und die Ausrüstung, desto schneller. Danach brauchen sie etwas Erholung.'],
        ['6', 'Shop', 'Preisgeld aus Rennen gibst du für Mystery-Boxen oder Ausrüstung aus. Ausrüstung macht das ganze Team schneller.'],
        ['7', 'Bahn und Trainer', 'Unter „Bahn“ (oder bei Kurt und Doris an der Ziellinie) kaufst du Ausbauten, die alles verbessern.'],
        ['8', 'Ziele', 'Langzeitziele geben dauerhaft Bonus, dazu jeden Tag drei Aufgaben, Abzeichen und die Rangliste mit deinen Freunden.']];
      return { title: 'So funktioniert’s', body: `<div class="help">${sec.map(([n, t, d]) => `<h3><i>${n}</i>${t}</h3><p>${d}</p>`).join('')}<p class="muted">Einstellungen, Speichern und diese Anleitung findest du über das Zahnrad oben rechts.</p><div class="buy">${btn('Los geht’s', 'hclose', '', true)}</div></div>` };
    },
    menu() {
      const s = st();
      const h = `<dl class="stats">${row('Gesamt gelaufen', F.m(s.lifetime))}${row('Angefeuert', F.int(s.cheers) + '×')}${row('Dabei seit', new Date(s.started).toLocaleDateString('de-DE'))}</dl>
        <div class="buy col">${btn('Musik: ' + (LG.audio.opt().music ? 'an' : 'aus'), 'snd', 'music', true, 'alt')}${btn('Geräusche: ' + (LG.audio.opt().sfx ? 'an' : 'aus'), 'snd', 'sfx', true, 'alt')}${btn('Jetzt speichern', 'save', '', true, 'alt')}${btn('Spielstand als Code kopieren', 'export', '', true, 'alt')}${btn('Spielstand per Code laden', 'import', '', true, 'alt')}${btn('Code einlösen', 'redeem', '', true, 'alt')}${btn('Spielfortschritt zurücksetzen', 'reset', '', true, 'red')}</div>
        <p class="muted">Der Spielstand wird automatisch in diesem Browser gespeichert. Mit dem Code nimmst du ihn auf ein anderes Gerät mit.</p>`;
      return { title: 'Menü', body: `<div class="buy col">${btn('So funktioniert’s', 'help', '', true)}${btn('Vereinsname: ' + esc(K.club(s)), 'club', '', true, 'alt')}${btn('Benachrichtigungen: ' + (LG.notify.on() ? 'an' : 'aus'), 'notify', '', true, 'alt')}</div>` + h };
    }
  };

  function paintCanvases(root) {
    root.querySelectorAll('canvas[data-sp]').forEach(cv => LG.sprites.preview(cv, LG.memberById[cv.dataset.sp] || LG.memberOf({}), cv.dataset.big ? 8 : 4));
    root.querySelectorAll('canvas[data-co]').forEach(cv => LG.sprites.preview(cv, LG.actors.coaches[cv.dataset.co].m, 6));
    root.querySelectorAll('canvas[data-pv]').forEach(cv => {
      const b = E.byId[cv.dataset.pv], [x, y, w, h] = b.rect, pad = 10;
      const sx = Math.max(0, x - pad), sy = Math.max(0, y - pad), sw = Math.min(LG.map.W - sx, w + pad * 2), sh = Math.min(LG.map.H - sy, h + pad * 2);
      const k = Math.max(1, Math.min(6, Math.floor(Math.min(320 / sw, 150 / sh))));
      cv.width = sw * k; cv.height = sh * k;
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      c.drawImage(g().staticCanvas(), sx, sy, sw, sh, 0, 0, sw * k, sh * k);
    });
  }

  UI.open = function (kind, id) {
    cur = { kind, id }; lastHtml = '';
    $('panel').hidden = false;
    document.querySelectorAll('#dock [data-open]').forEach(b => b.classList.toggle('on', b.dataset.open === (kind === 'event' ? 'comp' : kind)));
    UI.refresh(true);
    $('pbody').scrollTop = 0;
  };
  UI.close = function () {
    cur = null; $('panel').hidden = true;
    document.querySelectorAll('#dock [data-open]').forEach(b => b.classList.remove('on'));
    g().select(null);
  };
  UI.toggle = kind => (cur && cur.kind === kind ? UI.close() : (g().select(kind === 'track' ? { type: 'track' } : null), UI.open(kind)));
  UI.current = () => cur;
  UI.refresh = function (force) {
    if (!cur) return;
    if (!force && performance.now() - lastDown < 700) return;   // nicht unter dem Finger neu aufbauen
    const p = PANELS[cur.kind](cur.id), html = p.title + '|' + p.body;
    if (html === lastHtml) return;
    lastHtml = html;
    $('ptitle').textContent = p.title;
    $('pbody').innerHTML = p.body;
    paintCanvases($('pbody'));
  };

  // ---- Aktionen ----
  function onAct(e) {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    e.preventDefault();
    const s = st(), id = el.dataset.id, b = E.byId[id], act = el.dataset.act;
    if (act === 'up' || act === 'up10' || act === 'upmax') {
      const n = E.upgrade(s, b, act === 'up' ? 1 : act === 'up10' ? 10 : 1e4);
      if (n) g().onChange('up', b);
    } else if (act === 'unlock') { if (E.unlock(s, b)) g().onChange('unlock', b); }
    else if (act === 'cunlock') { const c = LG.memberById[id]; if (E.unlockChar(s, c)) g().onChar('unlock', c); }
    else if (act === 'cup' || act === 'cup10' || act === 'cupmax') { const c = LG.memberById[id]; const before = s.chars[id]; if (E.upgradeChar(s, c, act === 'cup' ? 1 : act === 'cup10' ? 10 : 1e4)) g().onChar('up', c, before); }
    else if (act === 'upg') { if (E.buyUpg(s, E.upgById[id])) g().onChange('upg'); }
    else if (act === 'open-m') { g().select({ type: 'm', id, follow: true }); UI.open('member', id); return; }
    else if (act === 'open-b') { g().select({ type: 'b', id }); g().focus(b); UI.open('building', id); return; }
    else if (act === 'focus') { g().select({ type: 'b', id }); g().focus(b); UI.open(b.kind === 'wing' ? 'house' : 'building', id); return; }
    else if (act === 'hin') { if (LG.memberById[id] && K.houseFree(s, id) && !s.house.includes(id) && s.chars[id] > 0) { s.house.push(id); LG.store.save(s); } }
    else if (act === 'hout') { s.house = s.house.filter(x => x !== id); LG.store.save(s); }
    else if (act === 'save') { UI.toast(LG.store.save(s) ? 'Gespeichert.' : 'Speichern in diesem Browser nicht möglich – nutze den Code.'); }
    else if (act === 'export') {
      const code = LG.store.exportCode(s);
      UI.modal(`<h2>Spielstand-Code</h2><p>Kopiere den Code und lade ihn auf einem anderen Gerät über „Spielstand per Code laden“.</p><textarea id="code" readonly rows="5">${esc(code)}</textarea><div class="buy">${btn('Kopieren', 'copy', '', true)}${btn('Schließen', 'mclose', '', true, 'alt')}</div>`);
    } else if (act === 'copy') {
      const ta = $('code'); ta.select();
      (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(() => UI.toast('Code kopiert.'), () => UI.toast('Bitte den markierten Code manuell kopieren.'));
      return;
    } else if (act === 'import') {
      UI.modal(`<h2>Spielstand laden</h2><p>Füge hier deinen Code ein. Der aktuelle Spielstand wird ersetzt.</p><textarea id="code" rows="5" placeholder="Code einfügen"></textarea><div class="buy">${btn('Laden', 'doimport', '', true)}${btn('Abbrechen', 'mclose', '', true, 'alt')}</div>`);
      return;
    } else if (act === 'doimport') {
      try { g().replaceState(LG.store.importCode($('code').value)); UI.modalClose(); UI.toast('Spielstand geladen.'); }
      catch (err) { UI.toast('Der Code ist ungültig.'); }
      return;
    } else if (act === 'reset') {
      UI.modal(`<h2>Fortschritt zurücksetzen?</h2><p>Alle Kilometer, Läufer:innen, Gebäude, Wettkämpfe, Ziele und Abzeichen gehen verloren. Das kann man nicht rückgängig machen. Dein Name in der Rangliste bleibt und zeigt danach den neuen Stand.</p><div class="buy">${btn('Ja, alles löschen', 'doreset', '', true, 'red')}${btn('Abbrechen', 'mclose', '', true, 'alt')}</div>`);
      return;
    } else if (act === 'doreset') { const ns = LG.store.defaults(); ns.board = { id: s.board.id, name: s.board.name, sent: 0 }; g().replaceState(ns); UI.modalClose(); UI.close(); UI.toast('Spielfortschritt zurückgesetzt.'); LG.board.send(g().st).catch(() => {}); return; }
    else if (act === 'mclose') { UI.modalClose(); return; }
    else if (act === 'snd') { LG.audio.toggle(id); }
    else if (act === 'redeem') { UI.modal(`<h2>Code einlösen</h2><input id="rcode" autocomplete="off" autocapitalize="characters" placeholder="Code"><div class="buy">${btn('Einlösen', 'doredeem', '', true)}${btn('Abbrechen', 'mclose', '', true, 'alt')}</div>`); $('rcode').focus(); return; }
    else if (act === 'doredeem') {
      const code = $('rcode').value.trim().toUpperCase();
      let h = 2166136261; for (const ch of code) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
      if ((h >>> 0) === 2011935902) { s.comp.cash += 1e6; LG.store.save(s); UI.modalClose(); UI.refresh(true); UI.toast('1.000.000 € Preisgeld gutgeschrieben!', 'good'); return; }   // Philipps Test-Code für Boxen
      if ((h >>> 0) === 4239809835) {   // Philipps Neustart-Code: ersetzt den Spielstand (3 Lauf-Epics + Ingebrigtsen + 1 Mrd. km)
        const ns = LG.store.defaults(); ns.board = { id: s.board.id, name: s.board.name, sent: 0 }; ns.clubName = s.clubName;
        for (const id of ['liam', 'leander', 'sam', 'ingebrigtsen']) ns.chars[id] = 1;
        ns.meters = 1e12; ns.lifetime = 1e12;
        g().replaceState(ns); UI.modalClose(); UI.close(); UI.toast('Neuer Spielstand geladen!', 'good'); LG.board.send(g().st).catch(() => {}); return;
      }
      if ((h >>> 0) !== 326412947) { UI.toast('Unbekannter Code.'); return; }   // nur der Hash steht im Code, nicht der Code selbst
      for (const c of LG.members) s.chars[c.id] = Math.max(s.chars[c.id] || 0, 50);
      for (const b2 of LG.buildings) s.buildings[b2.id] = Math.max(s.buildings[b2.id] || 0, 50);
      for (const u of LG.trackUpgrades) s.upg[u.id] = u.max;
      s.redeemed = true;
      s.goals = LG.goals.map(gl => gl.id);
      s.xp = Math.max(s.xp, E.xpForLevel(30) + 1);   // Lv30: über Superstars (28) und Olympia (26) s.meters += 1e15; s.lifetime = Math.max(s.lifetime, 1e15);
      g().replaceState(s); UI.modalClose(); UI.close(); UI.toast('Alles freigeschaltet!', 'good'); return;
    }
    else if (act === 'offx2') { g().doubleOffline(); UI.modalClose(); return; }
    else if (act === 'daily') { g().claimDaily(); UI.modalClose(); return; }
    else if (act === 'ctab') { UI.open('comp', id); return; }
    else if (act === 'tgrp') { tgrp = id; UI.open('team'); return; }
    else if (act === 'hgrp') { hgrp = id; UI.open('house'); return; }
    else if (act === 'cgrp') { cgrp = id; UI.open('comp', 'cal'); return; }
    else if (act === 'help') { UI.open('help'); return; }
    else if (act === 'club') { UI.modal(`<h2>Vereinsname</h2><p>So heißt dein Verein im Spiel, in Ergebnislisten und Rekorden.</p><input id="clubn" maxlength="30" autocomplete="off" value="${esc(K.club(s))}"><div class="buy">${btn('Speichern', 'doclub', '', true)}${btn('Abbrechen', 'mclose', '', true, 'alt')}</div>`); $('clubn').focus(); return; }
    else if (act === 'doclub') { const n = $('clubn').value.replace(/[<>]/g, '').trim().slice(0, 30); if (!n) { UI.toast('Bitte einen Namen eingeben.'); return; } s.clubName = n; LG.store.save(s); UI.modalClose(); UI.hud(true); }
    else if (act === 'notify') { LG.notify.toggle().then(v => { UI.toast('Benachrichtigungen: ' + v + (v === 'an' ? '. Kommen, solange das Spiel im Hintergrund offen ist.' : ''), v === 'an' ? 'good' : ''); UI.refresh(true); }); return; }
    else if (act === 'selfnew') { selfModal(); return; }
    else if (act === 'selfpick') { const [k, v] = id.split('|'); selfDraft[k] = v; selfModal(); return; }
    else if (act === 'selfdo') {
      selfDraft.name = $('sname').value; selfDraft.dist = $('sdist').value; selfDraft.time = $('stime').value;
      if (selfDraft.time && !LG.self.parseMark(selfDraft.dist, selfDraft.time)) { UI.toast(D[selfDraft.dist].kind !== 'run' ? 'Bitte die Weite oder Höhe in Metern eingeben, z. B. 7,20.' : D[selfDraft.dist].m <= 400 ? 'Bitte die Zeit in Sekunden eingeben, z. B. 10,95.' : 'Zeit bitte als Minuten und Sekunden, z. B. 17:45 oder 17,45.'); return; }
      const c = LG.self.create(s, selfDraft); if (!c) { UI.toast('Bitte einen Namen eingeben.'); return; }
      LG.store.save(s); LG.actors.sync(s); UI.modalClose(); UI.refresh(true); UI.reveal(c); return;
    }
    else if (act === 'duel') {
      const o = board && board.find(p => p.id === id); if (!o) return;
      const d = LG.duel(LG.board.entry(s), o);
      UI.modal(`<h2>Duell gegen ${esc(o.name)}</h2>${d.rows.length ? `<p class="big">${d.w} : ${d.l}</p><p>${d.w > d.l ? 'Gewonnen! Dein Team war schneller.' : d.w < d.l ? 'Verloren. Trainier weiter und fordere sie nochmal heraus.' : 'Unentschieden!'}</p><table class="pbt"><thead><tr><th>Disziplin</th><th>Du</th><th>${esc(o.name)}</th></tr></thead><tbody>${d.rows.map(x => `<tr><td>${D[x.d].name}</td><td${x.win ? ' class="ok"' : ''}>${K.fmt(x.a)}</td><td${x.win ? '' : ' class="ok"'}>${K.fmt(x.b)}</td></tr>`).join('')}</tbody></table><p class="muted">Gelaufen werden die Disziplinen, in denen beide Teams schon eine Bestzeit haben, mit etwas Tagesform. Heute bleibt das Ergebnis gleich.</p>` : '<p>Ihr habt noch keine gemeinsame Disziplin mit Bestzeit. Lauft erst Wettkämpfe.</p>'}<div class="buy">${btn('Schließen', 'mclose', '', true)}</div>`);
      return;
    }
    else if (act === 'hclose') { UI.close(); return; }
    else if (act === 'ibuy') { const it = K.buyItem(s, id); if (it) { LG.store.save(s); LG.actors.sync(s); LG.audio.sfx('cheer'); UI.toast(`${it.name} gekauft!`, 'good'); } }
    else if (act === 'box') {
      const o = K.openBox(s, id); if (!o) return;
      const R = LG.rarities[o.item.rarity];
      LG.store.save(s); LG.actors.sync(s); UI.open('shop');
      const B = LG.compBoxes.find(x => x.id === id);
      const show = () => {   // Inhalt aufdecken
        if (!$('bopen')) return;
        LG.audio.sfx(o.item.rarity === 'common' ? 'cheer' : 'fanfare');
        $('mbox').innerHTML = `<div class="reveal r-${o.item.rarity}" style="--rc:${R.color};--rg:${R.glow}"><div class="rays"></div><p class="rl">${R.name}!</p><h2>${esc(o.item.name)}</h2><p>${esc(o.item.desc)} für das ganze Team.</p>${o.dup ? `<p>Hast du schon, dafür gibt es ${F.int(o.refund)} € zurück.</p>` : ''}<div class="buy">${btn('Weiter', 'mclose', '', true)}</div></div>`;
      };
      // Öffnungs-Animation: Box fällt rein, wackelt immer stärker, Licht in Seltenheitsfarbe dringt durch, Deckel fliegt weg
      UI.modal(`<div id="bopen" class="bopen" style="--bc:${B.color};--rg:${R.glow}"><div class="bx"><i class="lid"></i><i class="body"></i><i class="leak"></i></div><div class="flash"></div>${'<b></b>'.repeat(14)}<p>${esc(B.name)}</p><small>Tippe zum Überspringen</small></div>`);
      $('mbox').classList.add('rv');
      const el = $('bopen'), T = [];
      el.querySelectorAll('b').forEach((p, i) => p.style.setProperty('--a', (i * 360 / 14) + 'deg'));
      T.push(setTimeout(() => { el.classList.add('shake'); LG.audio.sfx('rattle'); }, 500));
      T.push(setTimeout(() => el.classList.add('glow'), 1300));
      T.push(setTimeout(() => { el.classList.add('open'); LG.audio.sfx('burst'); }, 1900));
      T.push(setTimeout(show, 2500));
      el.addEventListener('pointerdown', () => { T.forEach(clearTimeout); show(); }, { once: true });
      return;
    }
    else if (act === 'gtab') { UI.open('goals', id); return; }
    else if (act === 'task') { const gain = LG.extras.claimTask(s, +id); if (gain) { LG.audio.sfx('coin'); UI.toast(`Aufgabe erledigt: +${F.m(gain)}`, 'good'); LG.store.save(s); UI.hud(true); } }
    else if (act === 'bsort') { boardSort = id; }
    else if (act === 'bload') { loadBoard(true); }
    else if (act === 'bname') { UI.modal(`<h2>Name für die Rangliste</h2><p>So sehen dich deine Freunde. Höchstens 20 Zeichen.</p><input id="bname" maxlength="20" autocomplete="off" value="${esc(s.board.name)}" placeholder="Dein Name"><div class="buy">${btn('Speichern', 'dobname', '', true)}${btn('Abbrechen', 'mclose', '', true, 'alt')}</div>`); $('bname').focus(); return; }
    else if (act === 'dobname' || act === 'bsend') {
      if (act === 'dobname') { const n = $('bname').value.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 20); if (!n) { UI.toast('Bitte einen Namen eingeben.'); return; } s.board.name = n; LG.store.save(s); UI.modalClose(); }
      LG.board.send(s).then(ok => { UI.toast(ok ? 'Rangliste aktualisiert.' : 'Senden hat nicht geklappt.', ok ? 'good' : ''); if (ok) loadBoard(true); }, () => UI.toast('Rangliste nicht erreichbar.'));
    }
    else if (act === 'open-ev') { UI.open('event', id); return; }
    else if (act === 'evd') { const [eid, d] = id.split('|'); evDist[eid] = d; }
    else if (act === 'nom') {
      const [eid, d, cid] = id.split('|'), key = eid + '|' + d, sel = nomSel[key] || (nomSel[key] = []), ev = K.findEvent(s, eid);
      if (sel.includes(cid)) sel.splice(sel.indexOf(cid), 1);
      else if (sel.length + K.nominatedElsewhere(s, ev, d).length < ev.slots) sel.push(cid);
      else if (sel.length === 1 && K.nominatedElsewhere(s, ev, d).length + 1 === ev.slots) sel[0] = cid;   // bei einem Platz: tauschen statt meckern
      else UI.toast(ev.slots === 1 ? 'Nur eine Person pro Disziplin.' : `Höchstens ${ev.slots} Startplätze.`);
    } else if (act === 'race') {
      const [eid, d] = id.split('|'), ev = K.findEvent(s, eid), ids = [...new Set(nomSel[id] || [])];
      if (!K.canRun(s, ev, d, ids)) { UI.toast('Start nicht möglich.'); }
      else { delete nomSel[id]; LG.arena.live(s, ev, d, ids); return; }   // Ergebnis wird nach den Timing-Spielen gespeichert
    } else if (act === 'replay') { const res = s.comp.results[id]; if (res) LG.arena.play(res); return; }
    else if (act === 'focusd') { const [cid, d] = id.split('|'); K.toggleFocus(s, cid, d); LG.store.save(s); }
    else if (act === 'prep') { const [cid, k] = id.split('|'), rec = K.rec(s, cid); if (rec.prep !== k) { rec.prep = k; rec.prepWeek = K.nowWeek(s); LG.store.save(s); } }
    UI.refresh(true);
  }

  // Freischalt-Animation: Karte dreht sich in Seltenheitsfarbe ins Bild
  UI.reveal = function (c) {
    const R = LG.rarityOf(c);
    UI.modal(`<div class="reveal r-${c.rarity}" style="--rc:${R.color};--rg:${R.glow}"><div class="rays"></div><p class="rl">${R.name}!</p>${card(c, st(), true)}<p>${esc(c.name)} ist jetzt im Team und läuft auf der Bahn mit.</p><div class="buy">${btn('Weiter', 'mclose', '', true)}</div></div>`);
    $('mbox').classList.add('rv');
    paintCanvases($('mbox'));
  };
  UI.modal = html => { $('mbox').classList.remove('rv'); $('mbox').innerHTML = html; $('modal').hidden = false; };
  const queue = [];
  UI.modalClose = () => { $('modal').hidden = true; if (queue.length) UI.modal(queue.shift()); };
  UI.queueModal = html => ($('modal').hidden ? UI.modal(html) : queue.push(html));   // nach dem aktuellen Dialog zeigen
  UI.toast = function (msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast card ' + kind; el.textContent = msg;
    $('toasts').appendChild(el);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    setTimeout(() => el.classList.add('out'), 3200);
    setTimeout(() => el.remove(), 3700);
  };

  let hudT = 0;
  UI.hud = function (force) {
    const now = performance.now();
    if (!force && now - hudT < 200) return;
    hudT = now;
    const s = st(), L = E.level(s), a = E.xpForLevel(L), b = E.xpForLevel(L + 1);
    $('km').textContent = F.m(s.meters); $('club').textContent = K.club(s);
    $('rate').textContent = '+' + F.rate(E.rate(s));
    $('lvl').textContent = L;
    $('xp').style.width = Math.min(100, (s.xp - a) / (b - a) * 100).toFixed(1) + '%';
  };

  UI.init = function () {
    $('panel').addEventListener('pointerdown', () => { lastDown = performance.now(); });
    $('panel').addEventListener('click', onAct);
    $('modal').addEventListener('click', onAct);
    $('close').addEventListener('click', () => UI.close());
    document.querySelectorAll('#dock [data-open]').forEach(b => b.addEventListener('click', () => UI.toggle(b.dataset.open)));
    $('cheer').addEventListener('click', () => g().cheer());
    $('gear').addEventListener('click', () => UI.toggle('menu'));
    try { if (!localStorage.getItem('lgrr-help')) { localStorage.setItem('lgrr-help', '1'); setTimeout(() => { if (!UI.current() && $('modal').hidden) UI.open('help'); }, 1500); } } catch (e) { /* privater Modus */ }
    addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('modal').hidden) UI.modalClose(); else UI.close(); } });
    LG.arena.init();
    setInterval(() => UI.refresh(), 500);
  };
})();
