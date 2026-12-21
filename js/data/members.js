// TEAM: Charaktere mit Seltenheit und Startwerten (Skala 1–10).
// Die Seltenheit ist eine eigene Klasse und wird NICHT aus den Attributen berechnet.
// Attribute: end = Endurance, con = Consistency, spd = Speed, str = Strength, pot = Potential, men = Mentality
// Felder specialty, distance, motto, skills: hier eintragen, sobald die Infos da sind.
// id nicht mehr ändern, sonst passen gespeicherte Spielstände nicht mehr.

// Seltenheitsstufen: Freischaltkosten (Trainingspunkte = Trainingsmeter), nötiges Team-Level, Grundleistung, Upgrade-Grundkosten, Farbe
// Jeder weitere Charakter derselben Seltenheit kostet LG.config.sameRarityFactor-mal so viel wie der vorige.
LG.rarities = {
  common:    { name: 'Common',    order: 0, unlock: 500,   level: 1,  base: 4,   upCost: 150,   color: '#9a968c', glow: '#d8d4c8' },
  rare:      { name: 'Rare',      order: 1, unlock: 25e3,  level: 4,  base: 10,  upCost: 2000,  color: '#3d7fd6', glow: '#9cc4ff' },
  epic:      { name: 'Epic',      order: 2, unlock: 5e6,   level: 9,  base: 25,  upCost: 2e5,   color: '#9b4fd1', glow: '#d6a8ff' },
  legendary: { name: 'Legendary', order: 3, unlock: 2.5e8, level: 14, base: 60,  upCost: 1e7,   color: '#e2a72a', glow: '#ffe08a' },
  goated:    { name: 'Goated',    order: 4, unlock: 2e9,   level: 16, base: 100, upCost: 1e8,   color: '#d01f1f', glow: '#ff6b5a' },   // Philipps Sonderstufe, nur Paul
  mythic:    { name: 'Mythic',    order: 5, unlock: 2e10,  level: 18, base: 150, upCost: 5e8,   color: '#e2405e', glow: '#ff9fb2' },  // noch ohne Charaktere
  stars:     { name: 'Stars',     order: 6, unlock: 5e11,  level: 22, base: 250, upCost: 2e10,  color: '#1aa3d9', glow: '#a6ecff' },  // deutsche Spitzenläufer (Philipps Wunsch)
  superstars:{ name: 'Superstars', order: 7, unlock: 5e13, level: 28, base: 600, upCost: 1e12,  color: '#1b1b1b', glow: '#ffd700' }   // Weltklasse
};

LG.statNames = { end: 'Endurance', con: 'Consistency', spd: 'Speed', str: 'Strength', pot: 'Potential', men: 'Mentality' };

const C_ = (id, name, rarity, end, con, spd, str, pot, men, shirt) => ({
  id, name, rarity, stats: { end, con, spd, str, pot, men },
  specialty: 'noch offen', distance: '', motto: '', skills: [],
  shirt, shorts: '#23252b', hair: '#3a2a1c', skin: '#e3b48a'
});
LG.members = [
  C_('elias',    'Elias',    'legendary', 7.5, 7.5, 7, 7, 7, 7,   '#e8b730'),
  C_('adane',    'Adane',    'legendary', 8, 7, 7.5, 5, 7.5, 8,  '#f2f0ea'),
  C_('paul',     'Paul',     'goated',     7, 6.5, 5.5, 5, 7.5, 7, '#2f6fb3'),
  C_('liam',     'Liam',     'epic',      7, 7, 6.5, 3, 7.5, 7, '#2f8f5b'),
  C_('eddie',    'Eddie',    'epic',      6.5, 6.5, 7.5, 6.5, 7, 8,  '#e0703a'),
  C_('leander',  'Leander',  'epic',      7.5, 8, 5.5, 6, 7.5, 7,   '#7d4bb0'),
  C_('sam',      'Sam',      'epic',      7.5, 7, 6, 5, 7.5, 7, '#1f9aa0'),
  C_('oskar',    'Oskar',    'epic',      7, 7, 7, 8, 7.5, 7, '#3b3f8f'),
  C_('johannes', 'Johannes', 'rare',      6.5, 7, 5, 5, 7, 5.5,   '#c43c2e'),
  C_('juri',     'Juri',     'rare',      5.5, 5, 6.5, 5.5, 7, 6, '#d14f86'),
  C_('luis',     'Luis',     'rare',      7, 1.5, 5, 5, 7, 6, '#5d7d58'),
  C_('philipp',  'Philipp',  'rare',      5.5, 5.5, 5.5, 4.5, 7.5, 6.5,   '#8a5530'),
  C_('jonas',    'Jonas',    'common',    5.5, 2.5, 3, 4, 6.5, 5,   '#9fb3c8'),
  // Stars: deutsche Spitzenläufer (Werte sind Spielwerte, keine Messungen)
  C_('farken',      'Robert Farken',          'stars', 8.5, 8.5, 9.5, 9,   8.5, 9,   '#20242c'),
  C_('abdilaahi',   'Mohamed Abdilaahi',      'stars', 9,   8.5, 9,   8.5, 9,   9,   '#c8102e'),
  C_('parsons',     'Sam Parsons',            'stars', 9.5, 9,   8.5, 8.5, 8.5, 9,   '#f2c500'),
  C_('petros',      'Amanal Petros',          'stars', 9.5, 9,   8,   8.5, 8.5, 9.5, '#20242c'),
  C_('bienenfeld',  'Davor Aaron Bienenfeld', 'stars', 9,   9,   8.5, 9,   9,   9,   '#c8102e'),
  C_('rath',        'Maxi Rath',              'stars', 8.5, 8.5, 8.5, 8.5, 10,  8.5, '#f2c500'),
  C_('albustin',    'Jonathan Albustin',      'stars', 8.5, 8.5, 8.5, 8.5, 9,   8.5, '#20242c'),
  // Superstars: Weltklasse
  C_('ingebrigtsen','Jakob Ingebrigtsen',     'superstars', 10,  10,  10,  9.5, 10,  10,  '#ba0c2f'),
  C_('kerr',        'Josh Kerr',              'superstars', 9.5, 9.5, 10,  9.5, 9.5, 10,  '#1d3c8f'),
  C_('kejelcha',    'Yomif Kejelcha',         'superstars', 10,  9.5, 9.5, 9.5, 9.5, 9.5, '#078930'),
  C_('hocker',      'Cole Hocker',            'superstars', 9.5, 9.5, 10,  9.5, 9.5, 10,  '#1d3c8f'),
  C_('cheptegei',   'Joshua Cheptegei',       'superstars', 10,  10,  9,   9.5, 9,   10,  '#fcdc04'),
  C_('fisher',      'Grant Fisher',           'superstars', 10,  9.5, 9.5, 9.5, 9.5, 9.5, '#bf0a30'),
  C_('wanyonyi',    'Emmanuel Wanyonyi',      'superstars', 9.5, 9.5, 10,  10,  10,  9.5, '#bb0000'),
  C_('kiplimo',     'Jacob Kiplimo',          'superstars', 10,  9.5, 9.5, 9.5, 9.5, 9.5, '#fcdc04'),
  C_('aregawi',     'Berihu Aregawi',         'superstars', 10,  9.5, 9.5, 9.5, 9.5, 9.5, '#078930'),
  C_('nuguse',      'Yared Nuguse',           'superstars', 9.5, 9.5, 10,  9,   9.5, 9.5, '#bf0a30'),
  C_('ruppert',     'Frederik Ruppert',       'stars', 9,   9,   8.5, 9,   9,   9,   '#c8102e'),
  C_('bebendorf',   'Karl Bebendorf',         'stars', 9,   8.5, 8.5, 9,   8.5, 9,   '#f2c500'),
  // ---- Sprint & Hürden, Sprung, Wurf (Philipps Wunsch 2026-12-21): Stars = deutsche Spitze, alle anderen frei erfunden ----
  C_('ansah',       'Owen Ansah',             'stars', 5,   8.5, 10,  9,   9,   9,   '#20242c'),
  C_('hartmann',    'Joshua Hartmann',        'stars', 5.5, 8.5, 9.5, 9,   8.5, 9,   '#c8102e'),
  C_('bredau',      'Jean Paul Bredau',       'stars', 7,   8.5, 9,   8.5, 9,   9,   '#f2c500'),
  C_('mordi',       'Manuel Mordi',           'stars', 5,   8.5, 9.5, 9,   9,   8.5, '#20242c'),
  C_('agyekum',     'Emil Agyekum',           'stars', 7.5, 9,   9,   9,   9.5, 9,   '#c8102e'),
  C_('k_stern',     'Kilian Stern',           'legendary', 4.5, 7, 8, 7, 7.5, 7, '#e8b730'),
  C_('m_owusu',     'Malik Owusu',            'epic',  4,   6.5, 7,   6.5, 7,   6.5, '#e0703a'),
  C_('j_roth',      'Jannik Roth',            'epic',  4.5, 7,   6.5, 6.5, 7,   6.5, '#2f6fb3'),
  C_('n_brenner',   'Noah Brenner',           'rare',  5.5, 6,   6,   5.5, 6.5, 6,   '#2f8f5b'),
  C_('l_weiss',     'Luca Weiß',              'rare',  6,   5.5, 5.5, 5.5, 6.5, 6,   '#f2f0ea'),
  C_('b_kowalski',  'Ben Kowalski',           'common', 4,  4.5, 5,   4.5, 6,   5,   '#9fb3c8'),
  C_('t_seidl',     'Tom Seidl',              'common', 4,  4,   4.5, 5,   6,   5,   '#c43c2e'),
  C_('batz',        'Simon Batz',             'stars', 5,   8.5, 9.5, 9,   9,   8.5, '#20242c'),
  C_('potye',       'Tobias Potye',           'stars', 5,   9,   8.5, 9.5, 8.5, 9,   '#c8102e'),
  C_('hess',        'Max Heß',                'stars', 5,   8.5, 9,   9.5, 8.5, 9,   '#f2c500'),
  C_('litabaehre',  'Bo Kanda Lita Baehre',   'stars', 5,   8.5, 9.5, 9,   9.5, 9,   '#20242c'),
  C_('j_falk',      'Jonte Falk',             'legendary', 4.5, 7, 7.5, 7.5, 7.5, 7, '#7d4bb0'),
  C_('l_frey',      'Lennard Frey',           'epic',  4,   6.5, 6.5, 7,   7,   6.5, '#1f9aa0'),
  C_('n_berger',    'Nico Berger',            'epic',  4,   6.5, 7,   6.5, 7,   7,   '#e0703a'),
  C_('t_kessler',   'Tim Kessler',            'rare',  4.5, 6,   6,   5.5, 6.5, 6,   '#3b3f8f'),
  C_('e_haas',      'Erik Haas',              'rare',  4.5, 5.5, 6,   6,   6.5, 6,   '#5d7d58'),
  C_('m_lang',      'Moritz Lang',            'common', 4,  4.5, 5,   4.5, 6,   5,   '#e8b730'),
  C_('f_albrecht',  'Finn Albrecht',          'common', 4,  4,   4.5, 5,   6,   5,   '#d14f86'),
  C_('weber',       'Julian Weber',           'stars', 5,   9,   9,   9,   9,   9.5, '#20242c'),
  C_('sosna',       'Mika Sosna',             'stars', 5,   8.5, 8.5, 9.5, 9.5, 9,   '#c8102e'),
  C_('hummel',      'Merlin Hummel',          'stars', 5,   8.5, 8.5, 9.5, 9.5, 9,   '#f2c500'),
  C_('maihoefer',   'Eric Maihöfer',          'stars', 5,   8.5, 8,   9.5, 9,   8.5, '#20242c'),
  C_('l_eichner',   'Lorenz Eichner',         'legendary', 4.5, 7, 6.5, 8, 7.5, 7, '#c43c2e'),
  C_('h_riedl',     'Hannes Riedl',           'epic',  4.5, 6.5, 6.5, 7,   7,   6.5, '#2f8f5b'),
  C_('b_kraft',     'Bastian Kraft',          'epic',  4,   6.5, 6,   7.5, 7,   6.5, '#20242c'),
  C_('f_dorn',      'Felix Dorn',             'rare',  4.5, 6,   5,   6.5, 6.5, 6,   '#8a5530'),
  C_('a_gruber',    'Anton Gruber',           'rare',  4.5, 5.5, 5,   6.5, 6.5, 6,   '#3d7fd6'),
  C_('m_huber',     'Max Huber',              'common', 4,  4.5, 4,   5.5, 6,   5,   '#9a968c'),
  C_('l_zach',      'Leon Zach',              'common', 4,  4,   5,   5,   6,   5,   '#e0703a'),
  // Superstars der anderen Rubriken (Weltklasse, Werte sind Spielwerte)
  C_('lyles',       'Noah Lyles',             'superstars', 6,   9.5, 10,  9.5, 9.5, 10,  '#bf0a30'),
  C_('kthompson',   'Kishane Thompson',       'superstars', 5.5, 9.5, 10,  10,  10,  9.5, '#009b3a'),
  C_('tebogo',      'Letsile Tebogo',         'superstars', 6,   9.5, 10,  9.5, 10,  10,  '#75aadb'),
  C_('holloway',    'Grant Holloway',         'superstars', 5.5, 10,  10,  9.5, 9.5, 10,  '#bf0a30'),
  C_('warholm',     'Karsten Warholm',        'superstars', 7.5, 10,  9.5, 10,  9.5, 10,  '#ba0c2f'),
  C_('duplantis',   'Mondo Duplantis',        'superstars', 5.5, 10,  10,  10,  10,  10,  '#fecc02'),
  C_('tentoglou',   'Miltiadis Tentoglou',    'superstars', 5.5, 9.5, 10,  9.5, 9.5, 10,  '#0d5eaf'),
  C_('hkerr',       'Hamish Kerr',            'superstars', 5.5, 9.5, 9.5, 10,  9.5, 10,  '#1b1b1b'),
  C_('pichardo',    'Pedro Pichardo',         'superstars', 5.5, 9.5, 9.5, 10,  9.5, 9.5, '#da291c'),
  C_('crouser',     'Ryan Crouser',           'superstars', 5.5, 10,  9,   10,  9.5, 10,  '#bf0a30'),
  C_('alekna',      'Mykolas Alekna',         'superstars', 5.5, 9.5, 9.5, 10,  10,  9.5, '#fdb913'),
  C_('chopra',      'Neeraj Chopra',          'superstars', 5.5, 9.5, 10,  9.5, 9.5, 10,  '#ff9933'),
  C_('katzberg',    'Ethan Katzberg',         'superstars', 5.5, 9.5, 9.5, 10,  10,  9.5, '#d52b1e')
];
// Hauttöne der Profis (sonst gilt der Standard)
for (const [id, skin] of [['abdilaahi', '#9a6644'], ['petros', '#8d5a3b'], ['kejelcha', '#7a4a2e'], ['cheptegei', '#6e4228'], ['wanyonyi', '#6e4228'], ['kiplimo', '#6e4228'], ['aregawi', '#7a4a2e'], ['nuguse', '#8d5a3b'], ['ansah', '#7a4a2e'], ['agyekum', '#6e4228'], ['mordi', '#8d5a3b'], ['litabaehre', '#7a4a2e'], ['m_owusu', '#6e4228'], ['hartmann', '#c58b60'], ['lyles', '#7a4a2e'], ['kthompson', '#6e4228'], ['tebogo', '#6e4228'], ['holloway', '#7a4a2e'], ['pichardo', '#7a4a2e'], ['chopra', '#c58b60'], ['hkerr', '#f0c9a0']]) LG.members.find(m => m.id === id).skin = skin;

// Distanzen (Philipps Vorgabe): alle 1500 m bis Halbmarathon + Cross, Juri und Eddie bleiben Mittelstrecke
const ALL_D = ['1500', '3000', '5000', '10k', 'hm', 'cross'], OWN_D = {
  juri: ['800', '1500', '3000'], eddie: ['800', '1500', '3000'],
  // Profis: ihre Hauptdisziplinen
  farken: ['800', '1500'], abdilaahi: ['1500', '3000', '5000'], parsons: ['3000', '5000', '10k'], petros: ['10k', 'hm'],
  bienenfeld: ['5000', '10k', 'hm', 'cross'], rath: ['1500', '3000', '5000', '10k'], albustin: ['1500', '3000', '5000', '10k'],
  ingebrigtsen: ['1500', '3000', '5000', 'cross'], kerr: ['1500', '3000'], kejelcha: ['3000', '5000', '10k', 'hm'], hocker: ['1500', '3000', '5000'],
  cheptegei: ['5000', '10k', 'hm', 'cross'], fisher: ['3000', '5000', '10k'], wanyonyi: ['800', '1500'], kiplimo: ['10k', 'hm', 'cross'],
  aregawi: ['5000', '10k', 'cross'], nuguse: ['1500', '3000'],
  ruppert: ['steeple', '3000', '5000'], bebendorf: ['steeple', '3000'],
  // Sprint & Hürden
  ansah: ['60', '100', '200'], hartmann: ['100', '200'], bredau: ['200', '400'], mordi: ['60', '110h'], agyekum: ['400h', '400'],
  k_stern: ['60', '100', '200'], m_owusu: ['100', '200'], j_roth: ['110h', '100'], n_brenner: ['200', '400'], l_weiss: ['400h', '400'], b_kowalski: ['60', '100', '200'], t_seidl: ['110h'],
  // Sprung
  batz: ['weit'], potye: ['hoch'], hess: ['drei', 'weit'], litabaehre: ['stab'],
  j_falk: ['stab'], l_frey: ['hoch'], n_berger: ['drei', 'weit'], t_kessler: ['weit', 'drei'], e_haas: ['stab'], m_lang: ['weit'], f_albrecht: ['hoch'],
  // Wurf
  weber: ['speer'], sosna: ['diskus'], hummel: ['hammer'], maihoefer: ['kugel'],
  l_eichner: ['kugel', 'diskus'], h_riedl: ['speer'], b_kraft: ['diskus'], f_dorn: ['diskus', 'kugel'], a_gruber: ['hammer'], m_huber: ['kugel'], l_zach: ['speer'],
  lyles: ['100', '200'], kthompson: ['60', '100'], tebogo: ['100', '200'], holloway: ['110h', '60'], warholm: ['400h', '400'],
  duplantis: ['stab'], tentoglou: ['weit'], hkerr: ['hoch'], pichardo: ['drei'],
  crouser: ['kugel'], alekna: ['diskus'], chopra: ['speer'], katzberg: ['hammer']
};
for (const m of LG.members) m.distances = OWN_D[m.id] || ALL_D;
LG.members.find(m => m.id === 'paul').aura = '∞';   // Extra-Wert nur zur Anzeige, fließt in keine Rechnung ein

LG.memberById = Object.fromEntries(LG.members.map(m => [m.id, m]));
LG.allDistances = ALL_D;
LG.groupOf = m => { const d = LG.disciplines[(m.distances || [])[0]]; return d ? d.g : 'lauf'; };   // Rubrik nach Hauptdisziplin
LG.rarityOf = m => LG.rarities[m.rarity] || LG.rarities.common;
LG.memberOf = b => LG.memberById[b.resident] ||
  { id: '?', name: 'Noch frei', rarity: 'common', stats: { end: 5, con: 5, spd: 5, str: 5, pot: 5, men: 5 }, specialty: '–', distance: '', motto: '', shirt: '#9a968c', shorts: '#23252b', hair: '#3a2a1c', skin: '#e3b48a', skills: [] };
