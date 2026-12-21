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
  mythic:    { name: 'Mythic',    order: 5, unlock: 2e10,  level: 18, base: 150, upCost: 5e8,   color: '#e2405e', glow: '#ff9fb2' }   // noch ohne Charaktere
};

LG.statNames = { end: 'Endurance', con: 'Consistency', spd: 'Speed', str: 'Strength', pot: 'Potential', men: 'Mentality' };

const C_ = (id, name, rarity, end, con, spd, str, pot, men, shirt) => ({
  id, name, rarity, stats: { end, con, spd, str, pot, men },
  specialty: 'noch offen', distance: '', motto: '', skills: [],
  shirt, shorts: '#23252b', hair: '#3a2a1c', skin: '#e3b48a'
});
LG.members = [
  C_('elias',    'Elias',    'legendary', 9.5, 9.5, 9,   9,   9,   9,   '#e8b730'),
  C_('adane',    'Adane',    'legendary', 10,  9,   9.5, 6,   9.5, 10,  '#f2f0ea'),
  C_('paul',     'Paul',     'goated',     8.5, 8,   7,   6,   9.5, 8.5, '#2f6fb3'),
  C_('liam',     'Liam',     'epic',      9,   8.5, 8,   4,   9.5, 8.5, '#2f8f5b'),
  C_('eddie',    'Eddie',    'epic',      8,   8,   9.5, 8,   9,   10,  '#e0703a'),
  C_('leander',  'Leander',  'epic',      9.5, 10,  7,   7.5, 9.5, 9,   '#7d4bb0'),
  C_('sam',      'Sam',      'epic',      9.5, 9,   7.5, 6.5, 9.5, 8.5, '#1f9aa0'),
  C_('oskar',    'Oskar',    'epic',      9,   8.5, 9,   10,  9.5, 8.5, '#3b3f8f'),
  C_('johannes', 'Johannes', 'rare',      8,   9,   6.5, 6.5, 8.5, 7,   '#c43c2e'),
  C_('juri',     'Juri',     'rare',      7,   6,   8,   7,   9,   7.5, '#d14f86'),
  C_('luis',     'Luis',     'rare',      8.5, 2,   6.5, 6,   9,   7.5, '#5d7d58'),
  C_('philipp',  'Philipp',  'rare',      7,   7,   7,   5.5, 9.5, 8,   '#8a5530'),
  C_('jonas',    'Jonas',    'common',    7,   3,   4,   5,   8,   6,   '#9fb3c8')
];

// Distanzen (Philipps Vorgabe): alle 1500 m bis Halbmarathon + Cross, Juri und Eddie bleiben Mittelstrecke
const ALL_D = ['1500', '3000', '5000', '10k', 'hm', 'cross'], OWN_D = { juri: ['800', '1500', '3000'], eddie: ['800', '1500', '3000'] };
for (const m of LG.members) m.distances = OWN_D[m.id] || ALL_D;
LG.members.find(m => m.id === 'paul').aura = '∞';   // Extra-Wert nur zur Anzeige, fließt in keine Rechnung ein

LG.memberById = Object.fromEntries(LG.members.map(m => [m.id, m]));
LG.rarityOf = m => LG.rarities[m.rarity] || LG.rarities.common;
LG.memberOf = b => LG.memberById[b.resident] ||
  { id: '?', name: 'Noch frei', rarity: 'common', stats: { end: 5, con: 5, spd: 5, str: 5, pot: 5, men: 5 }, specialty: '–', distance: '', motto: '', shirt: '#9a968c', shorts: '#23252b', hair: '#3a2a1c', skin: '#e3b48a', skills: [] };
