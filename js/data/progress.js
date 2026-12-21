// Langzeit-Ziele (gemessen an allen jemals gelaufenen Metern). Jedes Ziel gibt dauerhaft +5 %.
LG.goals = [
  { id: 'runde',  m: 400,       name: 'Erste Stadionrunde' },
  { id: '5k',     m: 5000,      name: '5 Kilometer' },
  { id: '10k',    m: 10000,     name: '10 Kilometer' },
  { id: 'hm',     m: 21097.5,   name: 'Halbmarathon' },
  { id: 'm',      m: 42195,     name: 'Marathon' },
  { id: '100k',   m: 1e5,       name: '100-km-Ultra' },
  { id: '1000k',  m: 1e6,       name: '1.000 Kilometer' },
  { id: '10000k', m: 1e7,       name: '10.000 Kilometer' },
  { id: 'erde',   m: 4.0075e7,  name: 'Einmal um die Erde' },
  { id: 'mond',   m: 3.844e8,   name: 'Bis zum Mond' },
  { id: 'sonne',  m: 1.496e11,  name: 'Bis zur Sonne' }
];

// Ausbauten der Laufbahn (global).
LG.trackUpgrades = [
  { id: 'plan', name: 'Trainingsplan', costBase: 2000, growth: 5, max: 30,
    desc: '+10 % Trainingsleistung für das ganze Team je Stufe.' },
  { id: 'flutlicht', name: 'Flutlicht', costBase: 5000, growth: 8, max: 5,
    desc: 'Abends wird weiter trainiert: +4 Stunden Offline-Fortschritt je Stufe. Nachts gehen die Bahnlichter an.' },
  { id: 'fans', name: 'Fanclub', costBase: 150, growth: 2.5, max: 40,
    desc: 'Anfeuern bringt eine halbe Sekunde Teamleistung mehr je Stufe.' }
];
