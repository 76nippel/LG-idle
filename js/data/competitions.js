// WETTKAMPF-KONFIGURATION: alles hier ist frei anpassbar (Normen, Ebenen, Kalender, Vereine, Namen).
// Leistungsmodell: Leistungsindex P (0–100). Laufzeit = Referenzzeit × (1 + 0,012 × (100 − P)).
LG.compConfig = {
  weekHours: 3,        // 1 Spielwoche = 3 echte Stunden -> eine Saison (52 Wochen) dauert 6,5 Tage
  firstYear: 2027,     // Kalenderjahr von Saison 1
  maxOwn: 1,           // Philipp: nur eine eigene Person pro Wettkampf (je Rubrik)
  timeK: 0.012,
  aheadWeeks: 4,       // so viele Wochen im Voraus kann man schon starten (dazu die ganze laufende Saison)
  // Regeneration nach einem Rennen in echten Minuten (×1,5 bei Meisterschaften, +25 % je höherer Ebene,
  // Vorbereitung Regeneration ×0,6, Intensiv ×1,25, hohe Consistency etwas schneller)
  recoverMin: { '800': 20, '1500': 25, '3000': 35, '5000': 45, '10k': 60, 'hm': 90, 'cross': 60, '60': 8, '100': 10, '200': 12, '400': 18, '110h': 12, '400h': 20, 'steeple': 35,
    weit: 15, drei: 18, hoch: 15, stab: 18, kugel: 12, diskus: 14, speer: 15, hammer: 15 },
  // Distanztraining: Trainingsstand 1–100 je Distanz. gainPerHour wird auf die gewählten Distanzen aufgeteilt
  form: { start: 50, gainPerHour: 12, decayPerHour: 0.8, floor: 15, effect: 0.04 }   // effect: Leistung je Punkt über/unter 50
};

// Disziplinen: ref = Referenzzeit (Sekunden) bei P 100, w = Gewichtung der Attribute
LG.disciplines = {
  '800':   { name: '800 m',        m: 800,   ref: 104,  surf: 'track', w: { spd: .45, str: .25, end: .15, men: .15 } },
  '1500':  { name: '1500 m',       m: 1500,  ref: 212,  surf: 'track', w: { spd: .35, end: .30, str: .20, men: .15 } },
  '3000':  { name: '3000 m',       m: 3000,  ref: 460,  surf: 'track', w: { spd: .25, end: .45, str: .15, men: .15 } },
  '5000':  { name: '5000 m',       m: 5000,  ref: 790,  surf: 'track', w: { spd: .15, end: .55, str: .15, men: .15 } },
  '10k':   { name: '10 km Straße', m: 10000, ref: 1660, surf: 'road',  w: { spd: .12, end: .58, str: .15, men: .15 } },
  'hm':    { name: 'Halbmarathon', m: 21097, ref: 3650, surf: 'road',  w: { spd: .08, end: .62, str: .15, men: .15 } },
  'cross': { name: 'Cross 8 km',   m: 8000,  ref: 1410, surf: 'cross', w: { spd: .10, end: .50, str: .25, men: .15 } },
  // Sprint & Hürden (k = eigene Streuung: Zeit = ref × (1 + k × (100 − P)))
  'steeple': { name: '3000 m Hindernis', short: '3000 H', g: 'lauf', m: 3000, ref: 485, k: 0.012, surf: 'track', hurdles: 'steeple', w: { spd: .20, end: .45, str: .20, men: .15 } },
  '60':    { name: '60 m',         short: '60',    g: 'sprint', m: 60,  ref: 6.45,  k: 0.0048, surf: 'track', w: { spd: .65, str: .20, men: .15 } },
  '100':   { name: '100 m',        short: '100',   g: 'sprint', m: 100, ref: 9.85,  k: 0.005,  surf: 'track', w: { spd: .60, str: .25, men: .15 } },
  '200':   { name: '200 m',        short: '200',   g: 'sprint', m: 200, ref: 19.75, k: 0.0055, surf: 'track', w: { spd: .55, str: .20, end: .10, men: .15 } },
  '400':   { name: '400 m',        short: '400',   g: 'sprint', m: 400, ref: 43.9,  k: 0.007,  surf: 'track', w: { spd: .45, end: .25, str: .15, men: .15 } },
  '110h':  { name: '110 m Hürden', short: '110 H', g: 'sprint', m: 110, ref: 12.95, k: 0.0068, surf: 'track', hurdles: '110', w: { spd: .50, str: .35, men: .15 } },
  '400h':  { name: '400 m Hürden', short: '400 H', g: 'sprint', m: 400, ref: 46.9,  k: 0.0075, surf: 'track', hurdles: '400', w: { spd: .40, end: .25, str: .20, men: .15 } },
  // Sprung und Wurf: Weite/Höhe in Metern, höher = besser (intern als negative Zahl gespeichert, damit „kleiner = besser“ überall gilt)
  'weit':  { name: 'Weitsprung',     short: 'Weit',   g: 'sprung', kind: 'jump',  ref: 8.45, k: 0.0095, surf: 'track', w: { spd: .50, str: .35, men: .15 } },
  'drei':  { name: 'Dreisprung',     short: 'Drei',   g: 'sprung', kind: 'jump',  ref: 17.6, k: 0.0095, surf: 'track', w: { spd: .40, str: .45, men: .15 } },
  'hoch':  { name: 'Hochsprung',     short: 'Hoch',   g: 'sprung', kind: 'high',  ref: 2.36, k: 0.0072, surf: 'track', w: { spd: .30, str: .55, men: .15 } },
  'stab':  { name: 'Stabhochsprung', short: 'Stab',   g: 'sprung', kind: 'high',  ref: 6.05, k: 0.011,  surf: 'track', w: { spd: .45, str: .40, men: .15 } },
  'kugel': { name: 'Kugelstoßen',    short: 'Kugel',  g: 'wurf',   kind: 'throw', ref: 22.5, k: 0.0135, surf: 'track', w: { str: .70, spd: .15, men: .15 } },
  'diskus':{ name: 'Diskuswurf',     short: 'Diskus', g: 'wurf',   kind: 'throw', ref: 70,   k: 0.0135, surf: 'track', w: { str: .65, spd: .20, men: .15 } },
  'speer': { name: 'Speerwurf',      short: 'Speer',  g: 'wurf',   kind: 'throw', ref: 89,   k: 0.012,  surf: 'track', w: { str: .55, spd: .30, men: .15 } },
  'hammer':{ name: 'Hammerwurf',     short: 'Hammer', g: 'wurf',   kind: 'throw', ref: 81,   k: 0.0145, surf: 'track', w: { str: .70, spd: .15, men: .15 } }
};
for (const d of Object.values(LG.disciplines)) { d.g = d.g || 'lauf'; d.kind = d.kind || 'run'; }
for (const [k, v] of Object.entries({ '800': '800', '1500': '1500', '3000': '3000', '5000': '5000', '10k': '10 km', hm: 'HM', cross: 'Cross' })) LG.disciplines[k].short = v;
// Rubriken: Lauf, Sprint & Hürden, Sprung, Wurf
LG.discGroups = {
  lauf:   { name: 'Lauf',             who: 'Läufer:innen' },
  sprint: { name: 'Sprint & Hürden',  who: 'Sprinter:innen' },
  sprung: { name: 'Sprung',           who: 'Springer:innen' },
  wurf:   { name: 'Wurf',             who: 'Werfer:innen' }
};
LG.isField = d => LG.disciplines[d] && LG.disciplines[d].kind !== 'run';

// Wettkampfebenen. normF: Norm = Referenzzeit × normF (null = offen). fieldP: Stärke der Gegner.
// reward: sec = Sekunden Teamleistung als Trainingspunkte für Platz 1, base = feste Trainingspunkte, xp, prestige; purse = Preisgeld in € für Platz 1 (Plätze 2–8 anteilig)
LG.compLevels = {
  regional: { name: 'Regional',                   short: 'REG', order: 0, normF: null, minTeam: 1,  fieldP: [66, 84], field: 10, slots: 3, color: '#4f8a3a', reward: { sec: 300,  base: 1500,   xp: 800,    prestige: 1 }, purse: 150 },
  bayern:   { name: 'Bayerische Meisterschaften', short: 'BY',  order: 1, normF: 1.22, minTeam: 4,  fieldP: [80, 90], field: 12, slots: 3, color: '#3d7fd6', reward: { sec: 900, base: 20000,  xp: 8000,   prestige: 5 }, purse: 600 },
  deutsch:  { name: 'Deutsche Meisterschaften',   short: 'DM',  order: 2, normF: 1.085, minTeam: 8,  fieldP: [88, 96], field: 12, slots: 2, color: '#c43c2e', reward: { sec: 2700, base: 3e5,    xp: 1e5,    prestige: 20 }, purse: 2500 },
  intl:     { name: 'International',              short: 'INT', order: 3, normF: 1.055, minTeam: 12, fieldP: [94, 100], field: 12, slots: 1, color: '#e2a72a', reward: { sec: 7200, base: 5e6,   xp: 2e6,    prestige: 80 }, purse: 8000 },
  em:       { name: 'Europameisterschaften',      short: 'EM',  order: 4, normF: 1.04, minTeam: 16, fieldP: [96, 101], field: 12, slots: 3, color: '#1f4fbf', reward: { sec: 14400, base: 5e8,   xp: 1e8,    prestige: 200 }, purse: 20000 },
  wm:       { name: 'Weltmeisterschaften',        short: 'WM',  order: 5, normF: 1.025, minTeam: 22, fieldP: [98, 102.5], field: 12, slots: 3, color: '#7a1fbf', reward: { sec: 28800, base: 5e10, xp: 1e10,   prestige: 500 }, purse: 50000 },
  olympia:  { name: 'Olympische Spiele',          short: 'OS',  order: 6, normF: 1.02, minTeam: 26, fieldP: [99.5, 103], field: 12, slots: 3, color: '#d4a017', reward: { sec: 43200, base: 5e12, xp: 1e12,   prestige: 1500 }, purse: 120000 }
};

// Feste Meisterschaften (einmal pro Saison). every: 2 = nur jede zweite Saison (odd = ungerade Saisons)
LG.compFixed = [
  { week: 3,  name: 'Bayerische Hallenmeisterschaften',        lvl: 'bayern',   d: ['1500', '3000', '60', '400', 'weit', 'hoch', 'stab', 'drei', 'kugel'], city: 'München', indoor: true, champ: true },
  { week: 5,  name: 'Oberpfalz-Hallenmeisterschaften',         lvl: 'regional', d: ['1500', '3000', '60', '200', 'weit', 'hoch', 'kugel'], city: 'Regensburg', indoor: true, champ: true },
  { week: 7,  name: 'Bayerische Crosslaufmeisterschaften',     lvl: 'bayern',   d: ['cross'], city: 'Ingolstadt', champ: true },
  { week: 10, name: 'Deutsche Crosslaufmeisterschaften',       lvl: 'deutsch',  d: ['cross'], city: 'Ohrdruf', champ: true },
  { week: 12, name: 'Internationaler Crosslauf',               lvl: 'intl',     d: ['cross'], city: 'Edinburgh' },
  { week: 16, name: 'Oberpfalzmeisterschaften',                lvl: 'regional', d: ['800', '1500', '5000', '100', '200', '400', '110h', 'weit', 'hoch', 'kugel', 'diskus', 'speer'], city: 'Regensburg', champ: true },
  { week: 20, name: 'Bayerische Meisterschaften 5000 m',       lvl: 'bayern',   d: ['5000'], city: 'Regensburg', champ: true },
  { week: 23, name: 'Bayerische Meisterschaften 800 m',        lvl: 'bayern',   d: ['800'], city: 'Nürnberg', champ: true },
  { week: 24, name: 'Bayerische Meisterschaften 1500 m',       lvl: 'bayern',   d: ['1500'], city: 'Nürnberg', champ: true },
  { week: 26, name: 'Bayerische Meisterschaften 3000 m',       lvl: 'bayern',   d: ['3000'], city: 'Augsburg', champ: true },
  { week: 28, name: 'Deutsche Jugendmeisterschaften',          lvl: 'deutsch',  d: ['800', '1500', '3000', '100', '400', '110h', 'weit', 'hoch', 'speer', 'diskus'], city: 'Ulm', champ: true },
  { week: 30, name: 'Deutsche Meisterschaften',                lvl: 'deutsch',  d: ['800', '1500', '5000', 'steeple', '100', '200', '400', '110h', '400h', 'weit', 'drei', 'hoch', 'stab', 'kugel', 'diskus', 'speer', 'hammer'], city: 'Kassel', champ: true },
  { week: 33, name: 'Europameisterschaften',                   lvl: 'em',       d: ['800', '1500', '5000', '10k', 'steeple', '100', '200', '400', '110h', '400h', 'weit', 'drei', 'hoch', 'stab', 'kugel', 'diskus', 'speer', 'hammer'], city: 'Lissabon', champ: true, every: 2, rem: 1 },
  { week: 34, name: 'Weltmeisterschaften',                     lvl: 'wm',       d: ['800', '1500', '5000', '10k', 'steeple', '100', '200', '400', '110h', '400h', 'weit', 'drei', 'hoch', 'stab', 'kugel', 'diskus', 'speer', 'hammer'], city: 'Tokio', champ: true, every: 4, rem: 2 },
  { week: 32, name: 'Olympische Spiele',                       lvl: 'olympia',  d: ['800', '1500', '5000', '10k', 'steeple', '100', '200', '400', '110h', '400h', 'weit', 'drei', 'hoch', 'stab', 'kugel', 'diskus', 'speer', 'hammer'], city: 'Los Angeles', champ: true, every: 4, rem: 0 },
  { week: 9,  name: 'Hallen-Weltmeisterschaften',              lvl: 'wm',       d: ['1500', '3000', '60', '400', 'weit', 'drei', 'hoch', 'stab', 'kugel'], city: 'Toruń', indoor: true, champ: true, every: 2, rem: 0 },
  { week: 11, name: 'Cross-Weltmeisterschaften',               lvl: 'wm',       d: ['cross'], city: 'Bathurst', champ: true, every: 2, rem: 1 },
  { week: 37, name: 'Halbmarathon-Weltmeisterschaften',        lvl: 'wm',       d: ['hm'], city: 'Kopenhagen', champ: true },
  { week: 38, name: 'Bayerische Halbmarathonmeisterschaften',  lvl: 'bayern',   d: ['hm'], city: 'Regensburg', champ: true },
  { week: 40, name: 'Deutsche Halbmarathonmeisterschaften',    lvl: 'deutsch',  d: ['hm'], city: 'Hannover', champ: true },
  { week: 42, name: 'Oberpfalz-Crossmeisterschaften',          lvl: 'regional', d: ['cross'], city: 'Amberg', champ: true },
  { week: 44, name: 'Bayerische Laufserie – Finale',           lvl: 'regional', d: ['10k'], city: 'Landshut' },
  { week: 50, name: 'Crosslauf-Europameisterschaften',          lvl: 'em',       d: ['cross'], city: 'Brüssel', champ: true }
];

// Weitere Meisterschaften für Sprint, Sprung und Wurf (werden nach den Laufwettkämpfen angelegt, damit alte Spielstände passen)
LG.compFixed2 = [
  { week: 10, name: 'Deutsche Winterwurf-Meisterschaften',     lvl: 'deutsch',  d: ['diskus', 'speer', 'hammer'], city: 'Halle (Saale)', champ: true },
  { week: 8,  name: 'Deutsche Hallenmeisterschaften',          lvl: 'deutsch',  d: ['60', '400', '1500', '3000', 'weit', 'drei', 'hoch', 'stab', 'kugel'], city: 'Dortmund', indoor: true, champ: true },
  { week: 25, name: 'Bayerische Meisterschaften Sprint & Hürden', lvl: 'bayern', d: ['100', '200', '400', '110h', '400h', 'steeple'], city: 'Erding', champ: true },
  { week: 27, name: 'Bayerische Meisterschaften Sprung',       lvl: 'bayern',   d: ['weit', 'drei', 'hoch', 'stab'], city: 'Regensburg', champ: true },
  { week: 29, name: 'Bayerische Meisterschaften Wurf',         lvl: 'bayern',   d: ['kugel', 'diskus', 'speer', 'hammer'], city: 'Fürth', champ: true }
];
// Wöchentliche Wettkämpfe für Sprint, Sprung und Wurf (je Rubrik einer pro Woche)
LG.compTemplates2 = {
  sprint: { Winter: [{ name: 'Hallensportfest {city}', d: ['60', '200', '400'], pick: 2, indoor: true }], other: [{ name: 'Sprintermeeting {city}', d: ['100', '200', '400', '110h', '400h'], pick: 3 }, { name: 'Abendsportfest {city}', d: ['100', '200', '110h', 'steeple'], pick: 2 }] },
  sprung: { Winter: [{ name: 'Hallen-Springermeeting {city}', d: ['weit', 'drei', 'hoch', 'stab'], pick: 2, indoor: true }], other: [{ name: 'Springermeeting {city}', d: ['weit', 'drei', 'hoch', 'stab'], pick: 2 }] },
  wurf:   { Winter: [{ name: 'Winterwurf {city}', d: ['diskus', 'speer', 'hammer'], pick: 2 }, { name: 'Hallen-Kugelstoßen {city}', d: ['kugel'], indoor: true }], other: [{ name: 'Werfertag {city}', d: ['kugel', 'diskus', 'speer', 'hammer'], pick: 2 }] }
};

// Jahreszeiten (Spielwochen) und wöchentliche Wettkampf-Vorlagen. {city} wird ersetzt. pick = so viele Disziplinen zufällig
LG.compSeasons = [
  { name: 'Winter',   from: 1,  to: 8 },
  { name: 'Frühjahr', from: 9,  to: 21 },
  { name: 'Sommer',   from: 22, to: 35 },
  { name: 'Herbst',   from: 36, to: 48 },
  { name: 'Winter',   from: 49, to: 52 }
];
LG.compTemplates = {
  Winter:   [{ name: 'Crosslauf {city}', d: ['cross'] }, { name: 'Hallenmeeting {city}', d: ['1500', '3000'], indoor: true }, { name: 'Bayerische Laufserie – Winterlauf {city}', d: ['10k'] }],
  Frühjahr: [{ name: 'Bahnmeeting {city}', d: ['800', '1500', '3000', '5000'], pick: 2 }, { name: 'Stadtlauf {city}', d: ['10k'] }, { name: 'Halbmarathon {city}', d: ['hm'] }, { name: 'Bayerische Laufserie – {city}', d: ['10k'] }],
  Sommer:   [{ name: 'Abendsportfest {city}', d: ['800', '1500', '5000'], pick: 2 }, { name: 'Bahnmeeting {city}', d: ['800', '1500', '3000', '5000'], pick: 2 }, { name: 'Stadtlauf {city}', d: ['10k'] }],
  Herbst:   [{ name: 'Stadtlauf {city}', d: ['10k'] }, { name: 'Halbmarathon {city}', d: ['hm'] }, { name: 'Bayerische Laufserie – {city}', d: ['10k'] }, { name: 'Crosslauf {city}', d: ['cross'] }]
};
LG.compCities = {
  regional: ['Regensburg', 'Amberg', 'Weiden', 'Neumarkt', 'Cham', 'Schwandorf', 'Straubing', 'Kelheim', 'Landshut', 'Sulzbach-Rosenberg'],
  deutsch: ['Mannheim', 'Dessau', 'Pfungstadt', 'Karlsruhe', 'Leverkusen', 'Regensburg'],
  intl: ['Oslo', 'Rom', 'Paris', 'Zürich', 'Brüssel', 'Monaco', 'Stockholm', 'London']
};

// Vereine (frei erfunden) und Namen für die Gegner
LG.compClubs = {
  regional: ['TSV Naabtal', 'LG Vilstal', 'SV Regental', 'TV Oberpfalzwald', 'LAC Labertal', 'TuS Altmühlgrund', 'LG Bayerwald', 'SC Donautal', 'DJK Juraland', 'SG Schwarzachtal'],
  bayern: ['LG Isartal', 'TSV Frankenhöhe', 'LAC Alpenvorland', 'LG Mainfranken', 'SV Lechfeld', 'TS Allgäu-Süd', 'LG Inn-Salzach', 'TV Steigerwald'],
  deutsch: ['LG Elbsandstein', 'SC Rheinufer', 'LAV Nordseeküste', 'TV Ruhrhöhen', 'LG Spreewald', 'SG Schwarzwald', 'LC Teutoburg', 'ASV Harzland', 'LG Moseltal']
};
LG.compNames = {
  GER: { f: ['Lukas', 'Felix', 'Jonas', 'Maximilian', 'Tim', 'Niklas', 'Moritz', 'Jakob', 'Simon', 'Tobias', 'Benedikt', 'Florian', 'Lennart', 'Matthias', 'Vincent', 'Anton', 'Korbinian', 'Quirin', 'Valentin', 'David', 'Fabian', 'Julian', 'Marco', 'Nils', 'Raphael'],
         l: ['Huber', 'Wagner', 'Schmid', 'Bauer', 'Hofmann', 'Weber', 'Maier', 'Fischer', 'Brunner', 'Lehner', 'Gruber', 'Kellner', 'Wimmer', 'Zeller', 'Reiter', 'Pichler', 'Stadler', 'Eder', 'Hartl', 'Seidl', 'Vogl', 'Kraus', 'Lindner', 'Mayr', 'Ostermeier'] },
  KEN: { f: ['Daniel', 'Kipchumba', 'Edwin', 'Brian', 'Wilson'], l: ['Kiprono', 'Cheruiyot', 'Mutai', 'Kiplagat', 'Rotich'] },
  ETH: { f: ['Abebe', 'Haile', 'Yomif', 'Tadesse', 'Selemon'], l: ['Gebre', 'Tesfaye', 'Bekele', 'Alemu', 'Worku'] },
  GBR: { f: ['Oliver', 'Harry', 'James', 'Callum'], l: ['Wright', 'Hughes', 'Fletcher', 'Moran'] },
  FRA: { f: ['Hugo', 'Théo', 'Louis', 'Mathis'], l: ['Lefèvre', 'Moreau', 'Girard', 'Roux'] },
  ESP: { f: ['Pablo', 'Adrián', 'Mario', 'Iker'], l: ['García', 'Navarro', 'Romero', 'Ortega'] },
  ITA: { f: ['Lorenzo', 'Matteo', 'Davide', 'Pietro'], l: ['Ricci', 'Colombo', 'Greco', 'Marini'] },
  NOR: { f: ['Sondre', 'Eirik', 'Håkon', 'Magnus'], l: ['Haugen', 'Lunde', 'Bakke', 'Solberg'] },
  NED: { f: ['Daan', 'Sem', 'Ruben', 'Thijs'], l: ['de Wit', 'Visser', 'Mulder', 'Bos'] },
  USA: { f: ['Tyler', 'Chase', 'Logan', 'Evan'], l: ['Carter', 'Brooks', 'Hayes', 'Bennett'] },
  JPN: { f: ['Haruto', 'Ren', 'Sota', 'Yuto'], l: ['Sato', 'Tanaka', 'Kobayashi', 'Yamada'] },
  UGA: { f: ['Joshua', 'Isaac', 'Moses'], l: ['Okello', 'Kiprotich', 'Musinguzi'] },
  POL: { f: ['Jakub', 'Kacper', 'Szymon'], l: ['Nowak', 'Kowalski', 'Wójcik'] },
  SUI: { f: ['Luca', 'Noah', 'Jonas'], l: ['Keller', 'Frei', 'Meier'] },
  IRL: { f: ['Cian', 'Oisín', 'Seán'], l: ['Murphy', 'Byrne', 'Walsh'] }
};

// Ausrüstung aus Mystery-Boxen. bonus in Leistungspunkten je Untergrund (all = überall). IDs nicht ändern (Spielstände)
LG.compItems = [
  { id: 'socks',   name: 'Kompressionssocken',     rarity: 'common',    bonus: { all: 0.2 },   desc: '+0,2 Leistung überall' },
  { id: 'trikot',  name: 'Vereinstrikot',          rarity: 'common',    bonus: { all: 0.3 },   desc: '+0,3 Leistung überall' },
  { id: 'gels',    name: 'Energie-Gels',           rarity: 'common',    bonus: { road: 0.5 },  desc: '+0,5 Leistung auf der Straße' },
  { id: 'trainer', name: 'Trainingsschuhe',        rarity: 'common',    bonus: { all: 0.2 },   desc: '+0,2 Leistung überall' },
  { id: 'cap',     name: 'Laufkappe',              rarity: 'common',    bonus: { cross: 0.4 }, desc: '+0,4 Leistung im Cross' },
  { id: 'spikes',  name: 'Carbon-Spikes',          rarity: 'rare',      bonus: { track: 0.8 }, desc: '+0,8 Leistung auf der Bahn' },
  { id: 'racer',   name: 'Carbon-Straßenschuh',    rarity: 'rare',      bonus: { road: 1.0 },  desc: '+1,0 Leistung auf der Straße' },
  { id: 'xc',      name: 'Cross-Spikes',           rarity: 'rare',      bonus: { cross: 1.0 }, desc: '+1,0 Leistung im Cross' },
  { id: 'nomio',   name: 'Nomio',                  rarity: 'rare',      bonus: { all: 0.4 },   desc: '+0,4 Leistung überall' },
  { id: 'bicarb',  name: 'Bicarb',                 rarity: 'epic',      bonus: { all: 0.3, track: 0.6 }, desc: '+0,3 Leistung überall, auf der Bahn +0,9' },
  { id: 'watch',   name: 'Pulsuhr Pro',            rarity: 'epic',      bonus: { all: 0.5 },   desc: '+0,5 Leistung überall' },
  { id: 'boots',   name: 'Regenerationsstiefel',   rarity: 'epic',      bonus: { all: 0.6 },   desc: '+0,6 Leistung überall' },
  { id: 'gun',     name: 'Massagepistole',         rarity: 'epic',      bonus: { all: 0.5 },   desc: '+0,5 Leistung überall' },
  { id: 'camp',    name: 'Höhentrainingslager',    rarity: 'legendary', bonus: { all: 1.2 },   desc: '+1,2 Leistung überall' },
  { id: 'kit',     name: 'Vereinstrikot Gold',     rarity: 'legendary', bonus: { all: 1.0 },   desc: '+1,0 Leistung überall' },
  { id: 'prospk',  name: 'Carbon-Spikes Pro',      rarity: 'legendary', bonus: { track: 1.6 }, desc: '+1,6 Leistung auf der Bahn' },
  { id: 'proto',   name: 'Prototyp-Carbonschuh',   rarity: 'mythic',    bonus: { all: 2.0 },   desc: '+2,0 Leistung überall' }
];
// Mystery-Boxen: Preis in € Preisgeld, Chancen (%) je Seltenheit. Doppelte Ausrüstung gibt 30 % des Preises zurück
LG.compBoxes = [
  { id: 'bronze', name: 'Bronze-Box', price: 500,   color: '#b07a45', odds: { common: 70, rare: 25, epic: 5 } },
  { id: 'silber', name: 'Silber-Box', price: 3000,  color: '#9aa3ad', odds: { common: 25, rare: 45, epic: 24, legendary: 6 } },
  { id: 'gold',   name: 'Gold-Box',   price: 15000, color: '#e2b23c', odds: { rare: 30, epic: 42, legendary: 25, mythic: 3 } }
];

// Wettkampfvorbereitung (gilt je Läufer:in)
LG.compPrep = {
  normal: { name: 'Normales Training', desc: 'Kein Bonus, kein Risiko.' },
  intensiv: { name: 'Intensives Training', desc: '+2 Leistung, aber nach mehr als 2 Spielwochen am Stück droht Übertraining.' },
  regeneration: { name: 'Regeneration', desc: 'Halbiert die Tagesform-Schwankung nach unten und macht Bestzeiten wahrscheinlicher.' },
  spezifisch: { name: 'Wettkampfspezifisch', desc: 'Ab der zweiten Woche +1,5 Leistung bei Meisterschaften.' }
};
