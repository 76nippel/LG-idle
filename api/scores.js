// Rangliste mit Freunden: ein Eintrag pro Gerät/Spielstand als eigene Datei im Vercel-Blob-Speicher (privat).
// GET liefert alle Einträge, POST speichert den eigenen. Werte werden hier geprüft, nicht blind übernommen.
const { put, list, get } = require('@vercel/blob');

const num = v => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0);
const clean = s => String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 20);
const DIST = ['800', '1500', '3000', '5000', '10k', 'hm', 'cross', 'steeple', '60', '100', '200', '400', '110h', '400h'];
const FIELD = ['weit', 'drei', 'hoch', 'stab', 'kugel', 'diskus', 'speer', 'hammer'];   // Weite/Höhe als negative Zahl (kleiner = besser)

async function readAll() {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix: 'p/', cursor, limit: 1000 });
    cursor = r.hasMore ? r.cursor : undefined;
    const got = await Promise.all(r.blobs.map(async b => {
      try {
        const g = await get(b.pathname, { access: 'private', useCache: false });
        return g && g.stream ? JSON.parse(await new Response(g.stream).text()) : null;
      } catch (e) { return null; }
    }));
    out.push(...got.filter(Boolean));
  } while (cursor);
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') return res.status(200).json({ players: await readAll() });
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const id = String(b.id || '');
      if (!/^[a-z0-9]{12,32}$/.test(id)) return res.status(400).json({ error: 'id' });
      const name = clean(b.name);
      if (!name) return res.status(400).json({ error: 'name' });
      const pbs = {};
      if (b.pbs && typeof b.pbs === 'object') for (const d of DIST) if (num(b.pbs[d])) pbs[d] = Math.round(num(b.pbs[d]) * 100) / 100;
      if (b.pbs && typeof b.pbs === 'object') for (const d of FIELD) { const v = b.pbs[d]; if (typeof v === 'number' && v < 0 && v > -200) pbs[d] = Math.round(v * 100) / 100; }
      const entry = {
        id, name, t: Date.now(), code: b.code === true,
        km: num(b.km), level: Math.floor(num(b.level)), team: Math.floor(num(b.team)),
        wins: Math.floor(num(b.wins)), pods: Math.floor(num(b.pods)), prestige: Math.floor(num(b.prestige)),
        badges: Math.floor(num(b.badges)), pbs
      };
      await put('p/' + id + '.json', JSON.stringify(entry), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: 'server' });
  }
};
