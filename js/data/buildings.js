// GEBÄUDE auf dem Gelände.
// rect = [x, y, Breite, Höhe] in Welt-Pixeln (Karte 690 × 946).
// kind 'real' = echtes Gebäude vom Luftbild (Zeichnung in map.js -> BDRAW[id])
// kind 'plot' = Bauplatz, auf dem nach dem Freischalten ein Haus entsteht (Zeichnung 'cottage')
// resident = id aus members.js (Bewohner:in des Hauses; mitlaufen kann sie/er erst nach dem Freischalten im Kader)
// unlock: cost (Meter) und Team-Level
// base = Trainingsmeter pro Sekunde je Stufe, costBase = Kosten für Stufe 1 -> 2
LG.buildings = [
  { id: 'rt_halle', name: 'RT-Halle', kind: 'real', rect: [585, 225, 51, 339], resident: 'elias',
    unlock: { cost: 0, level: 1 }, base: 2, costBase: 25,
    desc: 'Die große Halle östlich der Laufbahn mit dem Solardach. Hier sitzt die Team-Zentrale.' },
  { id: 'nordhaus', name: 'Nordhaus', kind: 'real', rect: [546, 178, 51, 38], resident: 'adane',
    unlock: { cost: 400, level: 2 }, base: 9, costBase: 300,
    desc: 'Das kleine Flachdachgebäude am Nordende des Hallenkomplexes.' },
  { id: 'schuppen', name: 'Geräteschuppen', kind: 'real', rect: [190, 742, 30, 28], resident: 'jonas',
    unlock: { cost: 5000, level: 3 }, base: 50, costBase: 3500,
    desc: 'Die Holzhütte südwestlich der Kurve, daneben stapeln sich die Hürden.' },
  { id: 'suedost', name: 'Haus Südost', kind: 'real', rect: [575, 666, 73, 78], resident: 'paul',
    unlock: { cost: 45000, level: 5 }, base: 260, costBase: 30000,
    desc: 'Das Gebäude mit den weißen Technikboxen auf dem Dach, gleich am Biergarten.' },
  { id: 'grosse_halle', name: 'Große Halle', kind: 'real', rect: [603, 748, 87, 146], resident: 'liam',
    unlock: { cost: 400000, level: 7 }, base: 1500, costBase: 280000,
    desc: 'Die große Halle mit dem Metalldach im Südosten an der Lieblstraße.' },
  { id: 'sporthalle', name: 'Sporthalle am Oberen Wöhrd', kind: 'real', rect: [240, 852, 264, 94], resident: 'eddie',
    unlock: { cost: 3.5e6, level: 9 }, base: 9000, costBase: 2.5e6,
    desc: 'Die Sporthalle am Südrand des Geländes.' },
  { id: 'west_1', name: 'Haus West 1', kind: 'plot', rect: [42, 192, 44, 44], resident: 'leander',
    unlock: { cost: 3e7, level: 11 }, base: 55000, costBase: 2e7,
    desc: 'Ein Bauplatz im Park westlich der Bahn.' },
  { id: 'west_2', name: 'Haus West 2', kind: 'plot', rect: [42, 312, 44, 44], resident: 'sam',
    unlock: { cost: 2.5e8, level: 13 }, base: 330000, costBase: 1.6e8,
    desc: 'Ein Bauplatz im Park westlich der Bahn.' },
  { id: 'west_3', name: 'Haus West 3', kind: 'plot', rect: [42, 436, 44, 44], resident: 'oskar',
    unlock: { cost: 2e9, level: 15 }, base: 2e6, costBase: 1.3e9,
    desc: 'Ein Bauplatz im Park westlich der Bahn.' },
  { id: 'west_4', name: 'Haus West 4', kind: 'plot', rect: [62, 600, 44, 44], resident: 'johannes',
    unlock: { cost: 1.6e10, level: 17 }, base: 1.3e7, costBase: 1e10,
    desc: 'Ein Bauplatz im Park westlich der Bahn.' },
  { id: 'west_5', name: 'Haus West 5', kind: 'plot', rect: [60, 516, 44, 44], resident: 'juri',
    unlock: { cost: 1.2e11, level: 19 }, base: 8e7, costBase: 8e10,
    desc: 'Ein Bauplatz im Park westlich der Bahn.' },
  { id: 'west_6', name: 'Haus West 6', kind: 'plot', rect: [52, 688, 44, 44], resident: 'luis',
    unlock: { cost: 9e11, level: 21 }, base: 5e8, costBase: 6e11,
    desc: 'Ein Bauplatz im Park westlich der Bahn.' },
  { id: 'west_7', name: 'Haus West 7', kind: 'plot', rect: [66, 60, 44, 44], resident: 'philipp',
    unlock: { cost: 7e12, level: 23 }, base: 3e9, costBase: 5e12,
    desc: 'Ein Bauplatz im Park westlich der Bahn.' }
];
