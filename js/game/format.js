// Zahlenformat (deutsch): Meter unter 1 km, darüber km mit Tsd./Mio./Mrd. …
(function () {
  const nfs = {};
  const nf = d => nfs[d] || (nfs[d] = new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const UNITS = ['', ' Tsd.', ' Mio.', ' Mrd.', ' Bio.', ' Brd.', ' Trio.'];
  function m(v) {
    if (!isFinite(v)) return '∞';
    if (v < 1000) return nf(0).format(Math.floor(v)) + ' m';
    let km = v / 1000, i = 0;
    while (km >= 1000 && i < UNITS.length - 1) { km /= 1000; i++; }
    const d = km < 10 ? 2 : km < 100 ? 1 : 0;
    return nf(d).format(Math.floor(km * 10 ** d) / 10 ** d) + UNITS[i] + ' km';
  }
  LG.fmt = {
    m,
    rate: v => (v < 10 && v > 0 ? nf(1).format(v) + ' m' : m(v)) + '/s',
    int: v => nf(0).format(Math.floor(v)),
    pct: v => nf(0).format(v * 100) + ' %',
    dur(sec) {
      const h = Math.floor(sec / 3600), mi = Math.floor(sec % 3600 / 60);
      return h ? `${h} h ${mi} min` : mi ? `${mi} min` : `${Math.floor(sec)} s`;
    }
  };
})();
