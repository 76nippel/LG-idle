// SOUND: alles wird im Browser erzeugt (Web Audio, keine Dateien).
// Szenen: 'lobby' = Trainingsgelände (Wind, Vögel, ruhige Musik), 'race' = Stadion (Publikum, Klatschen, schnelle Musik).
(function () {
  'use strict';
  const KEY = 'lgrr-audio';
  let opt = { music: true, sfx: true };
  try { Object.assign(opt, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
  let ctx = null, bus = {}, noise = null, scene = 'lobby', hype = 0, nextNote = 0, step = 0, timer = 0, birdT = 0, clapT = 0;
  const AU = LG.audio = {};

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function start() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    for (const k of ['music', 'amb', 'sfx']) { bus[k] = ctx.createGain(); bus[k].connect(master); }
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Dauergeräusche: Wind (Lobby) und Publikum (Stadion)
    bus.wind = loopNoise('lowpass', 420, 0.7); bus.crowd = loopNoise('lowpass', 380, 0.5);   // Publikum: nur leises Grundgemurmel
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 0.025; lfo.connect(lg); lg.connect(bus.wind.gain); lfo.start();
    apply(); setScene(scene, true);
    nextNote = ctx.currentTime + 0.1;
    timer = setInterval(tick, 60);
  }
  function loopNoise(type, f, q) {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
    s.connect(fl); fl.connect(g); g.connect(bus.amb); s.start();
    return { gain: g.gain, filter: fl };
  }
  function apply() {
    if (!ctx) return;
    const t = ctx.currentTime;
    bus.music.gain.setTargetAtTime(opt.music ? 0.32 : 0, t, 0.2);
    bus.amb.gain.setTargetAtTime(opt.sfx ? 1 : 0, t, 0.2);
    bus.sfx.gain.setTargetAtTime(opt.sfx ? 0.7 : 0, t, 0.05);
  }
  function setScene(s, force) {
    if (s === scene && !force) return;
    scene = s; step = 0;
    if (!ctx) return;
    const t = ctx.currentTime;
    bus.wind.gain.setTargetAtTime(s === 'lobby' ? 0.045 : 0, t, 0.6);
    bus.crowd.gain.setTargetAtTime(s === 'race' ? 0.06 : 0, t, 0.6);
    nextNote = Math.max(nextNote, t + 0.05);
  }

  // ---- Klangbausteine ----
  function tone(f, t, dur, type, vol, out = bus.music, slideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function hit(t, dur, f, vol, out = bus.music, type = 'highpass') {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; fl.type = type; fl.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  const kick = t => tone(140, t, 0.16, 'sine', 0.5, bus.music, 45);
  // Eine jubelnde Stimme: Sägezahn durch zwei Vokal-Formanten („aah/jeah“), Tonhöhe steigt beim Rufen
  function voice(t, vol, dur, out = bus.amb) {
    const f0 = 150 + Math.random() * 260, o = ctx.createOscillator(), vib = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (1.15 + Math.random() * 0.25), t + dur * 0.35); o.frequency.linearRampToValueAtTime(f0 * 0.9, t + dur);
    vib.frequency.value = 5 + Math.random() * 3; vg.gain.value = f0 * 0.03; vib.connect(vg); vg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [f, q, a] of [[650 + Math.random() * 250, 5, 1], [1100 + Math.random() * 300, 6, 0.6], [2500, 4, 0.25]]) {
      const bp = ctx.createBiquadFilter(), ga = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; ga.gain.value = a;
      o.connect(bp); bp.connect(ga); ga.connect(g);
    }
    g.connect(out); o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  }
  // Ein Klatscher: kurzer, heller Knall mit zwei Resonanzen
  function clap(t, vol, out = bus.amb) {
    const f = 900 + Math.random() * 1400;
    hit(t, 0.025, f, vol, out, 'bandpass'); hit(t + 0.004, 0.06, f * 1.6, vol * 0.5, out, 'bandpass');
  }
  function roar(t, power) {   // Jubelwelle beim Zieleinlauf
    for (let i = 0; i < 18 * power; i++) voice(t + Math.random() * 0.8, 0.02 + Math.random() * 0.02, 1 + Math.random() * 1.4, bus.sfx);
    for (let i = 0; i < 60 * power; i++) clap(t + Math.random() * 2.5, 0.08 + Math.random() * 0.08, bus.sfx);
  }

  // ---- Musik: ruhig im Training, treibend im Wettkampf ----
  const LOBBY = { bpm: 84, chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]], scale: [72, 74, 76, 79, 81, 84] };
  const RACE = { bpm: 150, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], scale: [69, 72, 74, 76, 79, 81] };
  function schedule(t) {
    const P = scene === 'race' ? RACE : LOBBY, s16 = step % 16, bar = Math.floor(step / 16) % 4, ch = P.chords[bar];
    if (scene === 'race') {
      tone(mtof(ch[s16 % ch.length] + 12), t, 0.09, 'square', 0.05);                         // Arpeggio 16tel
      if (s16 % 2 === 0) tone(mtof(ch[0] - 24 + (s16 % 4 === 2 ? 12 : 0)), t, 0.14, 'sawtooth', 0.07);   // pumpender Bass
      if (s16 % 4 === 0) kick(t);
      if (s16 % 8 === 4) hit(t, 0.12, 1800, 0.25, bus.music, 'bandpass');                   // Snare
      if (s16 % 2 === 1) hit(t, 0.03, 7000, 0.08);                                            // Hi-Hat
      if (s16 % 4 === 0 && Math.random() < 0.6) tone(mtof(P.scale[Math.floor(Math.random() * P.scale.length)] + 12), t, 0.22, 'square', 0.035);
    } else {
      if (s16 % 2 === 0) tone(mtof(ch[(s16 / 2) % ch.length] + 12), t, 0.5, 'triangle', 0.07);   // weiches Arpeggio
      if (s16 === 0 || s16 === 8) tone(mtof(ch[0] - 12), t, 1.1, 'sine', 0.12);
      if (s16 % 4 === 2 && Math.random() < 0.35) tone(mtof(P.scale[Math.floor(Math.random() * P.scale.length)]), t, 0.7, 'sine', 0.05);
    }
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime, P = scene === 'race' ? RACE : LOBBY, dt = 60 / P.bpm / 4;
    if (nextNote < now - 0.5) nextNote = now + 0.05;   // nach Pausen nicht nachholen
    while (nextNote < now + 0.2) { if (opt.music) schedule(nextNote); nextNote += dt; step++; }
    if (!opt.sfx) return;
    if (scene === 'lobby' && now > birdT) {   // Vogelgezwitscher
      birdT = now + 2 + Math.random() * 5;
      const base = 2400 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) tone(base * (1 + Math.random() * 0.15), now + i * 0.11, 0.08, 'sine', 0.025, bus.amb, base * 1.35);
    }
    if (scene === 'race') {
      bus.crowd.gain.setTargetAtTime(0.025 + hype * 0.03, now, 0.4);
      if (now > clapT) {   // Rufe und Klatschen, dichter je spannender
        clapT = now + 0.06;
        if (Math.random() < 0.15 + hype * 0.9) voice(now + Math.random() * 0.06, 0.012 + hype * 0.02, 0.6 + Math.random() * 0.9);
        if (Math.random() < 0.3 + hype * 1.2) clap(now + Math.random() * 0.06, 0.04 + hype * 0.07);
        if (hype > 0.6 && Math.random() < hype * 0.5) clap(now + Math.random() * 0.06, 0.05 + hype * 0.06);
      }
    }
  }

  // ---- Effekte ----
  const FX = {
    gun: t => { hit(t, 0.35, 300, 0.9, bus.sfx, 'lowpass'); hit(t, 0.08, 2500, 0.6, bus.sfx); },
    cheer: t => roar(t, 1),
    roar: t => roar(t, 1.6),
    finish: t => roar(t, 0.6),
    fanfare: t => [72, 76, 79, 84, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.13 + (i > 3 ? 0.1 : 0), i === 5 ? 0.7 : 0.16, 'square', 0.09, bus.sfx)),
    clap: t => { for (let i = 0; i < 3; i++) clap(t + i * 0.08, 0.25, bus.sfx); },
    rattle: t => { for (let i = 0; i < 7; i++) hit(t + i * 0.1, 0.04, 700 + i * 90, 0.18 + i * 0.03, bus.sfx, 'bandpass'); },
    burst: t => { hit(t, 0.25, 180, 0.8, bus.sfx, 'lowpass'); tone(mtof(72), t, 0.5, 'triangle', 0.07, bus.sfx, mtof(96)); },
    coin: t => { tone(mtof(84), t, 0.08, 'square', 0.06, bus.sfx); tone(mtof(91), t + 0.07, 0.14, 'square', 0.06, bus.sfx); }
  };
  AU.sfx = name => { if (ctx && opt.sfx && FX[name]) FX[name](ctx.currentTime + 0.01); };
  AU.scene = setScene;
  AU.hype = v => { hype = Math.max(0, Math.min(1, v)); };
  AU.opt = () => opt;
  AU.toggle = k => { opt[k] = !opt[k]; try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch (e) { } apply(); };
  // Browser erlauben Ton erst nach einer Berührung. iPhone: nur in touchend/click, und der Lautlos-Schalter
  // schaltet Web Audio stumm – ein stilles <audio>-Element stellt auf „Wiedergabe“ um (wie bei Musik-Apps).
  let silent = null;
  function silentWav() {
    const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => [...t].forEach((c, i) => b[o + i] = c.charCodeAt(0));
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
    b.fill(128, 44);
    let str = ''; b.forEach(x => str += String.fromCharCode(x));
    return 'data:audio/wav;base64,' + btoa(str);
  }
  const unlock = () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    if (!silent) { silent = new Audio(silentWav()); silent.loop = true; silent.setAttribute('playsinline', ''); }
    if (silent.paused) silent.play().catch(() => { });
    start();
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume();
    const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0);   // iOS-Freischaltung
  };
  for (const ev of ['touchend', 'click', 'pointerup', 'keydown']) addEventListener(ev, unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); if (silent) silent.pause(); } else { ctx.resume(); if (silent) silent.play().catch(() => { }); }
  });
})();
