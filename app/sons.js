// Recorte · biblioteca de sons
// Todos os efeitos e músicas são sintetizados aqui, na hora, com o motor de áudio do navegador.
// Nada é baixado e nada tem direitos autorais de terceiros: pode usar em qualquer vídeo.

const SR = 48000;

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const hashS = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const pick = (r, a) => a[Math.floor(r() * a.length)];
const mod = (a, n) => ((a % n) + n) % n;

function noiseBuf(c, sec, seed) {
  const r = rng(seed), n = Math.round(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; }
  return b;
}
function verbBuf(c, sec, seed = 3) {
  const r = rng(seed), n = Math.round(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) { const x = r() * 2 - 1, k = .55 - .45 * i / n; lp += (x - lp) * k; d[i] = lp * Math.pow(1 - i / n, 3); }
  }
  return b;
}

/* ---------- instrumentos ---------- */
const LAZY = new Set(['kick', 'snare', 'clap', 'hat', 'shaker', 'crash', 'tom', 'taiko', 'wood', 'sub', 'bass', 'pluck', 'ep', 'pad', 'bell', 'stab', 'braam', 'riser', 'roll', 'sweep']);
class Kit {
  constructor(c, out, seed = 1) { this.c = c; this.out = out; this.r = rng(seed); this.nb = noiseBuf(c, 2.5, seed + 11); }
  gain(v = 1, dest = this.out) { const g = this.c.createGain(); g.gain.value = v; g.connect(dest); return g; }
  filt(type, f, q, dest = this.out) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; b.connect(dest); return b; }
  osc(type, f, t0, t1, dest, det = 0) {
    const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0);
    if (det) o.detune.setValueAtTime(det, t0); o.connect(dest); o.start(t0); o.stop(t1 + .05); return o;
  }
  noise(t0, t1, dest) { const s = this.c.createBufferSource(); s.buffer = this.nb; s.loop = true; s.connect(dest); s.start(t0, this.r() * 2); s.stop(t1 + .05); return s; }
  hit(t, peak, dec, dest, a = .002) {
    const g = this.c.createGain(), p = g.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(Math.max(peak, 1e-4), t + a);
    p.exponentialRampToValueAtTime(1e-4, t + a + dec); g.connect(dest); return g;
  }
  adsr(t, peak, a, d, s, len, rl, dest) {
    const g = this.c.createGain(), p = g.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a);
    p.setTargetAtTime(peak * s, t + a, Math.max(.001, d / 3)); const te = t + Math.max(len, a + .01);
    p.setTargetAtTime(0, te, Math.max(.005, rl / 4)); g.connect(dest); g._end = te + rl * 1.6; return g;
  }
  ws(dest, amt = 3) {
    const w = this.c.createWaveShaper(), n = 1024, cu = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cu[i] = Math.tanh(x * amt) / Math.tanh(amt); }
    w.curve = cu; w.connect(dest); return w;
  }
  // bateria
  kick(t, v, d) {
    const g = this.hit(t, v, .42, d); const o = this.osc('sine', 155, t, t + .5, g); o.frequency.exponentialRampToValueAtTime(46, t + .11);
    this.noise(t, t + .03, this.filt('highpass', 1500, .7, this.hit(t, v * .3, .012, d)));
  }
  snare(t, v, d) {
    this.noise(t, t + .25, this.filt('bandpass', 1900, .6, this.hit(t, v * .8, .17, d)));
    const o = this.osc('triangle', 200, t, t + .15, this.hit(t, v * .55, .09, d)); o.frequency.exponentialRampToValueAtTime(150, t + .08);
  }
  clap(t, v, d) {
    const f = this.filt('bandpass', 1150, 1.1, d), g = this.c.createGain(), p = g.gain; p.setValueAtTime(0, t);
    for (let i = 0; i < 3; i++) { const ti = t + i * .011; p.setValueAtTime(v * .9, ti); p.exponentialRampToValueAtTime(v * .15, ti + .009); }
    p.setValueAtTime(v * .8, t + .033); p.exponentialRampToValueAtTime(1e-4, t + .2); g.connect(f); this.noise(t, t + .22, g);
  }
  hat(t, v, open, d) { this.noise(t, t + (open ? .35 : .06), this.filt('highpass', 7500, .5, this.hit(t, v * .5, open ? .28 : .035, d, .001))); }
  shaker(t, v, d) { this.noise(t, t + .08, this.filt('bandpass', 6500, 1.5, this.hit(t, v * .35, .05, d, .012))); }
  crash(t, v, d, len = 2) {
    this.noise(t, t + len + .1, this.filt('highpass', 3800, .4, this.hit(t, v * .5, len, d, .001)));
    this.noise(t, t + len, this.filt('bandpass', 9000, 2, this.hit(t, v * .22, len * .6, d, .001)));
  }
  tom(t, f, v, d) { const o = this.osc('sine', f, t, t + .32, this.hit(t, v, .28, d)); o.frequency.exponentialRampToValueAtTime(f * .62, t + .25); }
  taiko(t, v, d) {
    const o = this.osc('sine', 82, t, t + 1, this.hit(t, v, .9, d, .003)); o.frequency.exponentialRampToValueAtTime(44, t + .35);
    this.noise(t, t + .22, this.filt('lowpass', 380, .8, this.hit(t, v * .6, .18, d)));
  }
  wood(t, f, v, d) {
    this.osc('sine', f, t, t + .07, this.hit(t, v, .05, d, .001));
    this.osc('square', f * 1.5, t, t + .03, this.filt('bandpass', f * 1.5, 3, this.hit(t, v * .35, .02, d, .001)));
  }
  // tons
  sub(t, m, len, v, d, glideTo) {
    const g = this.adsr(t, v, .005, .3, .85, len, .08, d); const o = this.osc('sine', mtof(m), t, g._end, this.ws(g, 2.2));
    if (glideTo != null) { o.frequency.setValueAtTime(mtof(m), t + len * .55); o.frequency.exponentialRampToValueAtTime(mtof(glideTo), t + len * .85); }
  }
  bass(t, m, len, v, d, type = 'sawtooth', cut = 600) {
    const g = this.adsr(t, v, .004, .25, .7, len, .06, d), f0 = mtof(m);
    if (type === 'sine') { this.osc('sine', f0, t, g._end, g); this.osc('triangle', f0 * 2, t, g._end, this.gain(.12, g)); return; }
    const f = this.filt('lowpass', cut, 2, g); f.frequency.setValueAtTime(cut * 3.5, t); f.frequency.setTargetAtTime(cut, t, .06);
    this.osc(type, f0, t, g._end, f); this.osc('sine', f0, t, g._end, this.gain(.6, g));
  }
  pluck(t, m, len, v, d, bright = 3200, type = 'sawtooth') {
    const dec = Math.min(1.2, Math.max(.2, len * 1.1)), f = this.filt('lowpass', bright, 1, this.hit(t, v, dec, d, .003));
    f.frequency.setValueAtTime(bright, t); f.frequency.exponentialRampToValueAtTime(Math.max(300, bright * .15), t + dec * .8);
    const f0 = mtof(m); this.osc(type, f0, t, t + dec, f, -7); this.osc(type, f0, t, t + dec, f, 7);
  }
  ep(t, m, len, v, d) {
    const f0 = mtof(m), dec = Math.max(.8, len + .6), car = this.osc('sine', f0, t, t + dec, this.hit(t, v, dec, d, .004));
    const mg = this.c.createGain(); mg.gain.setValueAtTime(f0 * 2.2, t); mg.gain.exponentialRampToValueAtTime(f0 * .15, t + .5);
    this.osc('sine', f0, t, t + dec, mg); mg.connect(car.frequency);
    this.osc('sine', f0 * 4, t, t + .35, this.hit(t, v * .2, .3, d));
  }
  pad(t, ms, len, v, d, cut = 1500, a = .5, vib = 0) {
    const g = this.adsr(t, v, a, .5, .85, len, .9, d), f = this.filt('lowpass', cut, .6, g), e = g._end;
    let lg = null; if (vib) { lg = this.c.createGain(); lg.gain.value = vib; this.osc('sine', 5.2, t, e, lg); }
    for (const m of ms) {
      const gg = this.gain(1 / ms.length, f), f0 = mtof(m);
      for (const dt of [-9, 9]) { const o = this.osc('sawtooth', f0, t, e, gg, dt); if (lg) lg.connect(o.detune); }
    }
  }
  bell(t, m, v, d) {
    const f0 = mtof(m);
    for (const [r, a, dc] of [[1, 1, 2.2], [2.76, .35, 1.1], [5.4, .15, .5], [2, .25, 1.4]]) if (f0 * r < 18000) this.osc('sine', f0 * r, t, t + dc, this.hit(t, v * a, dc, d));
  }
  stab(t, ms, v, d, len = .18) {
    const f = this.filt('lowpass', 2400, 1, this.hit(t, v, len + .15, d, .004));
    f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(700, t + len + .1);
    for (const m of ms) { const gg = this.gain(1 / ms.length, f); this.osc('sawtooth', mtof(m), t, t + len + .2, gg, -6); this.osc('square', mtof(m), t, t + len + .2, gg, 6); }
  }
  braam(t, m, v, d, len = 2.6) {
    const g = this.adsr(t, v, .05, .6, .7, len, .8, d), f = this.filt('lowpass', 180, 2, this.ws(g, 1.8));
    f.frequency.setValueAtTime(160, t); f.frequency.exponentialRampToValueAtTime(1400, t + .35); f.frequency.exponentialRampToValueAtTime(260, t + len);
    for (const mm of [m - 12, m, m + 7]) { const gg = this.gain(.33, f); this.osc('sawtooth', mtof(mm), t, g._end, gg, -12); this.osc('sawtooth', mtof(mm), t, g._end, gg, 12); }
  }
  riser(t0, t1, v, d) {
    const g = this.c.createGain(); g.gain.setValueAtTime(1e-4, t0); g.gain.exponentialRampToValueAtTime(v, t1); g.gain.linearRampToValueAtTime(0, t1 + .05); g.connect(d);
    const f = this.filt('bandpass', 400, 1.5, g); f.frequency.setValueAtTime(400, t0); f.frequency.exponentialRampToValueAtTime(6000, t1); this.noise(t0, t1 + .06, f);
  }
  roll(t0, t1, v, d, fn = 'snare') {
    let t = t0; const L = t1 - t0;
    while (t < t1 - .01) { const p = (t - t0) / L; this[fn](t, v * (.3 + .7 * p), d); t += L * (p < .5 ? .125 : p < .8 ? .0625 : .03125); }
  }
  sweep(t0, dur, f0, f1, f2, peakAt, v, d, q = 1.2, pan0 = 0, pan1 = 0) {
    const p = this.c.createStereoPanner(); p.connect(d); p.pan.setValueAtTime(pan0, t0); p.pan.linearRampToValueAtTime(pan1, t0 + dur);
    const g = this.c.createGain(); g.connect(p); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + dur * peakAt); g.gain.linearRampToValueAtTime(0, t0 + dur);
    const f = this.filt('bandpass', f0, q, g); f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur * peakAt); f.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    this.noise(t0, t0 + dur, f); return g;
  }
}

function finish(b, peak = .89, trim = false) {
  let mx = 0, last = 0;
  for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > mx) mx = a; if (a > .002 && i > last) last = i; } }
  const k = mx > 0 ? Math.min(8, peak / mx) : 1;
  let n = b.length; if (trim) n = Math.min(b.length, last + Math.round(SR * .06));
  const out = new AudioBuffer({ length: Math.max(1, n), numberOfChannels: 2, sampleRate: b.sampleRate }), fl = Math.min(n, Math.round(SR * .03));
  for (let ch = 0; ch < 2; ch++) {
    const s = b.getChannelData(Math.min(ch, b.numberOfChannels - 1)), d = out.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = s[i] * k;
    for (let i = 0; i < fl; i++) d[n - 1 - i] *= i / fl;
  }
  return out;
}

/* ---------- efeitos sonoros ---------- */
const NOTE = { C5: 72, E5: 76, G5: 79, C6: 84, E6: 88, A6: 93, B5: 83 };
const SFXD = {
  whoosh: ['Whoosh', 'Transição', 1.1, K => { K.sweep(0, 1.05, 250, 2600, 450, .55, .9, K.out, 1.3, -.8, .8); K.sweep(0, 1.05, 120, 500, 200, .55, .5, K.out, .7, -.6, .6); }],
  swoosh: ['Swoosh rápido', 'Transição', .45, K => { K.sweep(0, .42, 600, 5000, 1500, .4, .9, K.out, 1.5, .7, -.7); }],
  zip: ['Zip', 'Transição', .35, K => { const g = K.hit(0, .5, .3, K.out, .02); const o = K.osc('sawtooth', 220, 0, .32, K.filt('lowpass', 3000, 2, g)); o.frequency.exponentialRampToValueAtTime(2200, .3); K.sweep(0, .3, 1000, 7000, 7000, .9, .5, K.out, 2); }],
  riser: ['Subida (riser)', 'Transição', 3.1, K => {
    K.riser(0, 3, .8, K.send(.4));
    const g = K.c.createGain(); g.gain.setValueAtTime(1e-4, 0); g.gain.exponentialRampToValueAtTime(.35, 3); g.gain.linearRampToValueAtTime(0, 3.05); g.connect(K.send(.3));
    for (const dt of [-15, 15]) { const o = K.osc('sawtooth', 110, 0, 3.05, K.filt('lowpass', 2500, 1, g), dt); o.frequency.exponentialRampToValueAtTime(880, 3); }
  }],
  queda: ['Descida', 'Transição', 1.6, K => { const g = K.hit(0, .7, 1.5, K.send(.3), .02); const o = K.osc('sine', 500, 0, 1.6, g); o.frequency.exponentialRampToValueAtTime(40, 1.5); K.sweep(0, 1.5, 5000, 800, 150, .1, .4, K.out, 1); }],
  glitch: ['Glitch', 'Transição', .6, K => {
    let t = 0; while (t < .55) { const L = .015 + K.r() * .05; if (K.r() < .5) K.noise(t, t + L, K.filt('bandpass', 500 + K.r() * 6000, 2, K.hit(t, .6, L, K.out, .001))); else K.osc('square', 80 + K.r() * 1500, t, t + L, K.hit(t, .35, L, K.out, .001)); t += L + K.r() * .03; }
  }],
  boom: ['Impacto', 'Impacto', 2, K => {
    const d = K.send(.35); const o = K.osc('sine', 120, 0, 1.9, K.ws(K.hit(0, 1, 1.6, d, .003), 2)); o.frequency.exponentialRampToValueAtTime(32, .7);
    K.noise(0, .5, K.filt('lowpass', 900, .7, K.hit(0, .7, .4, d))); K.crash(0, .25, d, 1.5);
  }],
  explosao: ['Explosão', 'Impacto', 3, K => {
    const d = K.send(.3), f = K.filt('lowpass', 2500, .5, K.hit(0, 1, 2.6, d, .005)); f.frequency.setValueAtTime(2500, 0); f.frequency.exponentialRampToValueAtTime(150, 2.5); K.noise(0, 2.8, f);
    const o = K.osc('sine', 90, 0, 2, K.hit(0, .9, 1.8, d)); o.frequency.exponentialRampToValueAtTime(28, 1.5);
    for (let i = 0; i < 30; i++) { const t = .05 + K.r() * 1.4; K.noise(t, t + .02, K.filt('highpass', 2000, .5, K.hit(t, .15 * K.r(), .015, d, .001))); }
  }],
  braam: ['Braam (cinema)', 'Impacto', 3.2, K => { K.braam(0, 45, .9, K.send(.4), 2.4); K.taiko(0, .8, K.out); }],
  badum: ['Ba-dum-tss', 'Impacto', 1.6, K => { K.snare(0, .7, K.out); K.tom(.16, 160, .8, K.out); K.kick(.32, .9, K.out); K.crash(.32, .7, K.out, 1.2); }],
  rufar: ['Rufar de tambor', 'Impacto', 2.8, K => { const d = K.send(.25); K.roll(0, 2, .7, d); K.snare(2, 1, d); K.crash(2, .7, d, 1.3); K.kick(2, .8, d); }],
  pop: ['Pop', 'Interface', .25, K => { const o = K.osc('sine', 650, 0, .2, K.hit(0, .9, .12, K.out, .001)); o.frequency.exponentialRampToValueAtTime(180, .07); K.noise(0, .01, K.filt('highpass', 3000, .5, K.hit(0, .2, .006, K.out, .0005))); }],
  clique: ['Clique', 'Interface', .1, K => { K.noise(0, .02, K.filt('highpass', 2500, .7, K.hit(0, .7, .01, K.out, .0005))); K.osc('sine', 2100, 0, .05, K.hit(0, .3, .02, K.out, .0005)); }],
  estalo: ['Estalo de dedo', 'Interface', .2, K => { K.noise(0, .05, K.filt('bandpass', 2600, 1.4, K.hit(0, 1, .035, K.send(.25), .0008))); }],
  ding: ['Ding', 'Interface', 2.2, K => { K.bell(0, NOTE.E6, .5, K.send(.25)); }],
  notif: ['Notificação', 'Interface', 1.2, K => { const d = K.send(.2); K.bell(0, NOTE.E6, .35, d); K.bell(.13, NOTE.A6, .4, d); }],
  sucesso: ['Sucesso', 'Interface', 1.4, K => { const d = K.send(.2); [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((m, i) => K.pluck(i * .08, m, i === 3 ? .8 : .2, .4, d, 4000, 'triangle')); }],
  erro: ['Erro', 'Interface', .7, K => { const f = K.filt('lowpass', 1400, 1); [[0, 220], [.22, 165]].forEach(([t, fr]) => K.osc('square', fr, t, t + .2, K.adsr(t, .3, .005, .1, .8, .18, .03, f))); }],
  moeda: ['Moeda', 'Interface', .6, K => { K.osc('square', mtof(NOTE.B5), 0, .08, K.adsr(0, .22, .002, .05, 1, .07, .01, K.out)); K.osc('square', mtof(NOTE.E6), .08, .55, K.hit(.08, .22, .42, K.out)); }],
  laser: ['Laser', 'Interface', .35, K => { const o = K.osc('sawtooth', 1800, 0, .3, K.filt('lowpass', 4000, 3, K.hit(0, .5, .25, K.send(.2), .002))); o.frequency.exponentialRampToValueAtTime(180, .25); }],
  digitar: ['Digitação', 'Interface', 1.6, K => { let t = 0; while (t < 1.45) { K.noise(t, t + .02, K.filt('bandpass', 2000 + K.r() * 2500, 1.5, K.hit(t, .4 + K.r() * .4, .015, K.out, .0005))); K.noise(t + .008, t + .03, K.filt('lowpass', 600, 1, K.hit(t + .008, .25, .02, K.out, .001))); t += .06 + K.r() * .1 + (K.r() < .1 ? .2 : 0); } }],
  coracao: ['Batida de coração', 'Ambiente e engraçado', 1.9, K => { for (const t of [0, .95]) { K.osc('sine', 58, t, t + .22, K.hit(t, .9, .18, K.out, .01)); K.osc('sine', 52, t + .2, t + .4, K.hit(t + .2, .65, .2, K.out, .01)); } }],
  tictac: ['Tic-tac', 'Ambiente e engraçado', 2, K => { for (let i = 0; i < 4; i++) K.wood(i * .5, i % 2 ? 2000 : 2600, .5, K.out); }],
  magica: ['Brilho mágico', 'Ambiente e engraçado', 1.8, K => { const d = K.send(.5); for (let i = 0; i < 12; i++) { const t = i * .06 + K.r() * .03; K.bell(t, 76 + Math.floor(i * 1.2 + K.r() * 3) * 2, .09, d); } }],
  vento: ['Vento', 'Ambiente e engraçado', 4.5, K => {
    const g = K.c.createGain(); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(.7, 1); g.gain.setValueAtTime(.7, 3.4); g.gain.linearRampToValueAtTime(0, 4.4); g.connect(K.out);
    const f = K.filt('bandpass', 500, 2, g); for (let i = 0; i < 9; i++) f.frequency.linearRampToValueAtTime(300 + K.r() * 900, (i + 1) * .5); K.noise(0, 4.5, f);
  }],
  aplausos: ['Aplausos', 'Ambiente e engraçado', 3.3, K => {
    const d = K.send(.3); for (let i = 0; i < 260; i++) { const t = K.r() * 3; const env = t < .3 ? t / .3 : t > 2.4 ? Math.max(0, (3 - t) / .6) : 1; if (env <= 0) continue; K.noise(t, t + .04, K.filt('bandpass', 900 + K.r() * 1800, 1.2, K.hit(t, .25 * env * (.5 + K.r() * .5), .03, d, .001))); }
  }],
  boing: ['Boing', 'Ambiente e engraçado', 1, K => {
    const o = K.osc('sine', 220, 0, .95, K.hit(0, .6, .9, K.out, .003)), lfo = K.c.createGain();
    lfo.gain.setValueAtTime(90, 0); lfo.gain.exponentialRampToValueAtTime(5, .9); K.osc('sine', 12, 0, .95, lfo); lfo.connect(o.frequency); o.frequency.linearRampToValueAtTime(330, .9);
  }],
};
export const SFX = Object.entries(SFXD).map(([k, [name, cat, dur]]) => ({ k, name, cat, dur }));

export async function renderSfx(k) {
  const D = SFXD[k]; if (!D) throw new Error('efeito desconhecido');
  const T = D[2] + .6, c = new OfflineAudioContext(2, Math.ceil(T * SR), SR), out = c.createGain(); out.connect(c.destination);
  const K = new Kit(c, out, k.length * 97 + 3), rv = c.createConvolver(); rv.buffer = verbBuf(c, 1.6); rv.connect(out);
  K.send = v => { const g = c.createGain(); g.connect(out); const s = c.createGain(); s.gain.value = v; g.connect(s); s.connect(rv); return g; };
  D[3](K, c);
  return finish(await c.startRendering(), .89, true);
}

/* ---------- músicas ---------- */
const Q = { M: [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], d7: [0, 4, 7, 10], s2: [0, 2, 7], m9: [0, 3, 7, 10, 14], M9: [0, 4, 7, 11, 14] };
const SC = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10], majP: [0, 2, 4, 7, 9], minP: [0, 3, 5, 7, 10] };
const KEYN = ['Dó', 'Dó#', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá#', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'];
const parseProg = s => s.split(' ').map(x => { const m = x.match(/^(\d+)(.*)$/); return { r: +m[1], q: m[2] || 'M' }; });
const P = s => [...s].map(ch => ch === 'x' ? 1 : ch === 'o' ? .6 : ch === '-' ? .35 : 0);

function makeMotif(r, dens) {
  const ns = []; let s = 0;
  while (s < 32) { if (r() < dens) { const L = Math.min(pick(r, [2, 2, 4, 2, 4, 6, 1, 3]), 32 - s); ns.push({ s, L, c: 0 }); s += L; } else s += 2; }
  let c = 0; for (const n of ns) { c = Math.max(-3, Math.min(6, c + pick(r, [-2, -1, -1, 0, 1, 1, 2, 3, -3]))); n.c = c; }
  if (ns.length) ns[ns.length - 1].c = 0;
  return ns;
}

const STY = {
  lofi: { name: 'Lo-fi', desc: 'Calmo, pra estudar ou vlog', bpm: [72, 86], swing: .33, lp: 4200, sweep: true, crackle: true,
    sets: [{ mode: 'maj', progs: ['2m7 7d7 0M7 9m7', '0M7 9m7 2m7 7d7', '5M7 4m7 2m7 0M7'] }, { mode: 'min', progs: ['0m7 5m7 10d7 3M7', '0m9 8M7 5m7 7m7'] }], build: lofi },
  pop: { name: 'Pop animado', desc: 'Alegre, pra vídeos do dia a dia', bpm: [108, 122], sweep: true,
    sets: [{ mode: 'maj', progs: ['0M 7M 9m 5M', '9m 5M 0M 7M', '0M 9m 5M 7M', '5M 0M 7M 9m'] }], build: pop },
  edm: { name: 'Eletrônica', desc: 'Batida forte, energia', bpm: [122, 128], sweep: true,
    sets: [{ mode: 'min', progs: ['0m 8M 3M 10M', '0m 10M 8M 10M', '0m 8M 5m 7M'] }, { mode: 'maj', progs: ['9m 5M 0M 7M'] }], build: edm },
  trap: { name: 'Trap', desc: 'Grave pesado, chimbal rápido', bpm: [136, 150], sweep: true, melScale: 'minP',
    sets: [{ mode: 'min', progs: ['0m 0m 8M 7M', '0m 8M 3M 10M', '0m 5m 8M 7M'] }], build: trap },
  funk: { name: 'Batidão (funk)', desc: 'Tamborzão e grave', bpm: [128, 134],
    sets: [{ mode: 'min', progs: ['0m 0m 10M 8M', '0m 8M 10M 0m', '0m 5m 10M 0m'] }], build: funk },
  suspense: { name: 'Suspense', desc: 'Tensão, mistério', bpm: [80, 96], tail: 4, rv: 4,
    sets: [{ mode: 'min', progs: ['0m 8M 0m 1M', '0m 0m 1M 1M', '0m 5m 0m 1M'] }], build: suspense },
  epico: { name: 'Épico', desc: 'Trailer, cinema, vitória', bpm: [92, 108], tail: 3.5, rv: 3.2,
    sets: [{ mode: 'min', progs: ['0m 8M 3M 10M', '0m 8M 10M 0m', '0m 3M 10M 8M'] }], build: epico },
  calmo: { name: 'Calmo', desc: 'Ambiente suave, sem bateria', bpm: [64, 80], tail: 4, rv: 4, melScale: 'majP',
    sets: [{ mode: 'maj', progs: ['0M9 5M7 9m7 5M7', '0M7 4m7 5M7 7s2', '5M7 0M9 7s2 9m7'] }], build: calmo },
  inspira: { name: 'Inspirador', desc: 'Positivo, tutorial, empresa', bpm: [96, 112], sweep: true,
    sets: [{ mode: 'maj', progs: ['0M 7M 9m 5M', '5M 0M 7M 9m', '0M 5M 9m 7M'] }], build: inspira },
};
export const STYLES = Object.entries(STY).map(([k, s]) => ({ k, name: s.name, desc: s.desc }));

export async function renderMusic(o = {}) {
  const style = STY[o.style] ? o.style : 'lofi', S = STY[style], seed = o.seed || 1, r = rng(hashS(style + ':' + seed));
  const set = pick(r, S.sets), keyPc = Math.floor(r() * 12), key = 55 + mod(keyPc - 7, 12);
  let bpm = o.bpm || Math.round(S.bpm[0] + r() * (S.bpm[1] - S.bpm[0]));
  const tail = S.tail ?? 2, len = Math.max(4, o.len || 30);
  let bars = Math.max(2, Math.round((len - tail) / (240 / bpm)));
  if (!o.bpm) { const b2 = 240 * bars / Math.max(1, len - tail); if (Math.abs(b2 - bpm) / bpm < .12) bpm = b2; } // fecha certinho no tamanho pedido
  const bar = 240 / bpm, beat = bar / 4, T = bars * bar + tail;
  const c = new OfflineAudioContext(2, Math.ceil(T * SR), SR);
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .008; comp.release.value = .2; comp.connect(c.destination);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = S.lp || 19000; lp.Q.value = .5; lp.connect(comp);
  const K0 = new Kit(c, lp, seed + 5), ev = [];
  // as notas são guardadas e só viram nós de áudio pouco antes de tocar (senão o motor processa tudo o tempo todo)
  const K = new Proxy(K0, { get(o, k) { const f = o[k]; if (typeof f === 'function' && LAZY.has(k)) return (...a) => { a[0] = Math.max(0, a[0]); ev.push([a[0], k, a]); }; return typeof f === 'function' ? f.bind(o) : f; } });
  const rv = c.createConvolver(); rv.buffer = verbBuf(c, S.rv || 2.6, seed); const rvg = K.gain(.8, lp); rv.connect(rvg);
  const dl = c.createDelay(2); dl.delayTime.value = beat * .75; const dlf = K.filt('lowpass', 3000, .5, lp); const fb = K.gain(.33, dl); dl.connect(dlf); dlf.connect(fb);
  const pumpG = K.gain(1, lp);
  const ch = (vol, rev = 0, del = 0, pan = 0, pump = false) => {
    const g = c.createGain(); g.gain.value = vol; let o2 = g;
    if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); o2 = p; }
    o2.connect(pump ? pumpG : lp);
    if (rev) { const s = c.createGain(); s.gain.value = rev; o2.connect(s); s.connect(rv); }
    if (del) { const s = c.createGain(); s.gain.value = del; o2.connect(s); s.connect(dl); }
    return g;
  };
  const progA = parseProg(pick(r, set.progs)), progB = r() < .5 ? progA : parseProg(pick(r, set.progs));
  const intro = bars >= 12 ? 4 : bars >= 6 ? 2 : bars >= 4 ? 1 : 0, mid = bars - intro - 1, blk = mid >= 16 ? 8 : 4;
  const sec = b => { if (b >= bars - 1 && bars >= 3) return 'end'; if (b < intro) return 'intro'; if (mid <= 4) return 'B'; return Math.floor((b - intro) / blk) % 2 ? 'B' : 'A'; };
  const H = {
    K, c, r, S, bars, bar, beat, T, EL: bar + tail * .55, key, mode: set.mode, ch, pumpG, sec, intro,
    scale: SC[S.melScale || set.mode],
    T16: (b, s) => b * bar + s * beat / 4 + (S.swing && s % 2 ? S.swing * beat / 4 : 0),
    chord: b => { if (sec(b) === 'end') return { r: 0, q: set.mode === 'min' ? 'm' : 'M' }; const p = sec(b) === 'B' ? progB : progA; return p[mod(b - intro, p.length)]; },
    pcs: C => Q[C.q].map(i => mod(key + C.r + i, 12)),
    voice: (C, lo, n) => { const rm = lo + mod(key + C.r - lo, 12); const v = Q[C.q].map(i => rm + i); return n ? v.slice(0, n) : v; },
    bassN: (C, lo = 33) => lo + mod(key + C.r - lo, 12),
    pat: (b, s, fn) => { const a = P(s); for (let i = 0; i < 16; i++) if (a[i]) fn(H.T16(b, i), a[i], i); },
    fill: b => b + 1 < bars - 1 && sec(b + 1) !== sec(b) && sec(b + 1) === 'B',
    first: b => b === intro || (sec(b) !== sec(b - 1) && sec(b) !== 'end'),
    motif: makeMotif(r, S.dens || .55),
  };
  const m2 = makeMotif(r, S.dens || .55); H.motif2 = H.motif.filter(n => n.s < 16).concat(m2.filter(n => n.s >= 16));
  H.mel = (b, oct, fn) => {
    const mot = mod(b - intro, 4) < 2 ? H.motif : H.motif2, half = mod(b - intro, 2), C = H.chord(b), sc = H.scale, pcs = H.pcs(C);
    let rd = 0; for (let i = 0; i < sc.length; i++) if (sc[i] <= mod(C.r, 12)) rd = i;
    for (const n of mot) {
      if (Math.floor(n.s / 16) !== half) continue;
      const dg = rd + n.c + 2; let m = key + 12 * oct + sc[mod(dg, sc.length)] + 12 * Math.floor(dg / sc.length);
      if (n.s % 8 === 0 && !pcs.includes(mod(m, 12))) { for (const dd of [1, -1, 2, -2]) if (pcs.includes(mod(m + dd, 12))) { m += dd; break; } }
      fn(H.T16(b, n.s % 16), m, n.L * beat / 4);
    }
  };
  if (S.sweep && intro) { lp.frequency.setValueAtTime(800, 0); lp.frequency.exponentialRampToValueAtTime(S.lp || 19000, intro * bar); }
  if (S.crackle) {
    const n = Math.ceil(T * SR), b = c.createBuffer(2, n, SR), cr = rng(seed + 99);
    for (let chn = 0; chn < 2; chn++) { const d = b.getChannelData(chn); let lpv = 0; for (let i = 0; i < n; i++) { lpv += ((cr() * 2 - 1) - lpv) * .3; d[i] = lpv * .012; } for (let i = 0; i < T * 9; i++) { const p = Math.floor(cr() * n), a = (cr() * 2 - 1) * (.05 + cr() * .12); for (let j = 0; j < 30 && p + j < n; j++) d[p + j] += a * Math.exp(-j / 4); } }
    const s = c.createBufferSource(); s.buffer = b; s.connect(K.gain(.8, comp)); s.start(0);
  }
  S.build(H); 
  const W = 1, groups = new Map(); for (const e of ev) { const g = Math.floor(e[0] / W); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(e); }
  const run = list => { for (const [, k, a] of list) K0[k](...a); };
  for (const [g, list] of groups) {
    const at = Math.floor((g * W - .3) * SR / 128) * 128 / SR;
    if (at <= .05) run(list); else c.suspend(at).then(() => { run(list); c.resume(); });
  }
  const raw = await c.startRendering();
  let buf = finish(raw, .89);
  if (buf.duration > len + .25) { // nunca passa do tamanho pedido: corta com fade suave
    const n = Math.round(len * SR), f = Math.round(1.2 * SR), b2 = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR });
    for (let chn = 0; chn < 2; chn++) { const d = b2.getChannelData(chn); d.set(buf.getChannelData(chn).subarray(0, n)); for (let i = 0; i < f; i++) d[n - 1 - i] *= Math.pow(i / f, 1.5); }
    buf = b2;
  }
  return { buf, bpm: Math.round(bpm), key: KEYN[keyPc] + (set.mode === 'min' ? ' menor' : ' maior'), dur: buf.duration, name: S.name };
}

/* ---------- estilos ---------- */
function lofi(H) {
  const { K, beat, bar } = H, dr = H.ch(.85, .06), keys = H.ch(.42, .28, 0, -.15), bs = H.ch(.55), mel = H.ch(.26, .35, .25, .2);
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), v = H.voice(C, 52, 4), t0 = b * bar, hum = () => (K.r() - .5) * .012;
    if (s === 'end') { v.forEach((m, i) => K.ep(t0 + i * .03, m, H.EL, .3, keys)); K.bass(t0, H.bassN(C, 36), 2, .55, bs, 'sine'); K.kick(t0, .7, dr); continue; }
    v.forEach((m, i) => K.ep(t0 + i * .018 + hum(), m, beat * 1.6, .26, keys));
    if (K.r() > .3) v.forEach((m, i) => K.ep(H.T16(b, 10) + i * .018, m, beat * 1.2, .2, keys));
    if (s === 'intro') continue;
    H.pat(b, b % 2 ? 'x......x..x..o..' : 'x......x.x......', (t, a) => K.kick(t + hum(), .85 * a, dr));
    H.pat(b, '....x.......x...', (t, a) => K.snare(t + hum(), .6 * a, dr));
    H.pat(b, 'o.-.o.-.o.-.o.-.', (t, a) => K.hat(t + hum(), .45 * a, false, dr));
    const rt = H.bassN(C, 36); K.bass(t0, rt, beat * 1.75, .55, bs, 'sine'); K.bass(H.T16(b, 10), K.r() < .5 ? rt : rt + 7, beat, .45, bs, 'sine');
    if (s === 'B') H.mel(b, 1, (t, m, L) => K.ep(t + hum(), m, L, .3, mel));
  }
}
function pop(H) {
  const { K, beat, bar } = H, dr = H.ch(.9, .05), bs = H.ch(.5), chd = H.ch(.28, .2, .1, .15), pad = H.ch(.14, .35), lead = H.ch(.28, .22, .2, -.1);
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), v = H.voice(C, 60, 3), t0 = b * bar, rt = H.bassN(C);
    if (s === 'end') { K.pad(t0, v, H.EL, .7, pad); v.forEach(m => K.pluck(t0, m, 1, .5, chd)); K.kick(t0, 1, dr); K.crash(t0, .6, dr, H.EL); K.bass(t0, rt, bar * .8, .6, bs); continue; }
    H.pat(b, 'x..x..x...x..x..', t => v.forEach(m => K.pluck(t, m, .2, .4, chd)));
    if (s === 'intro') continue;
    if (H.first(b) && s === 'B') K.crash(t0, .6, dr);
    H.pat(b, b % 2 ? 'x.....x.x...x...' : 'x.....x.x.......', (t, a) => K.kick(t, a, dr));
    H.pat(b, '....x.......x...', (t, a) => K.clap(t, .8 * a, dr));
    H.pat(b, s === 'B' ? 'x.x-x.x-x.x-x.x-' : 'x.-.x.-.x.-.x.-.', (t, a, i) => K.hat(t, .5 * a, s === 'B' && i % 4 === 2, dr));
    H.pat(b, 'x.x.x.x.x.x.x.x.', (t, a, i) => K.bass(t, i === 14 ? rt + 7 : rt + (i % 4 === 2 ? 12 : 0), beat * .45, .5, bs, 'sawtooth', 500));
    if (s === 'B') { K.pad(t0, H.voice(C, 55, 3), bar, .6, pad, 1800, .3); H.mel(b, 1, (t, m, L) => K.pluck(t, m, L, .45, lead, 3800, 'square')); H.pat(b, '-o-o-o-o-o-o-o-o', (t, a) => K.shaker(t, a, dr)); }
    if (H.fill(b)) for (let i = 12; i < 16; i++) K.snare(H.T16(b, i), .3 + i * .04, dr);
  }
}
function edm(H) {
  const { K, beat, bar } = H, dr = H.ch(.95, .04), bs = H.ch(.5, 0, 0, 0, true), pad = H.ch(.22, .3, 0, 0, true), arp = H.ch(.22, .2, .3, .2), fx = H.ch(.25, .3);
  const pg = H.pumpG.gain;
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), t0 = b * bar, rt = H.bassN(C);
    if (s === 'end') { pg.setValueAtTime(1, t0); K.pad(t0, H.voice(C, 55, 4), H.EL, .8, pad, 2600, .05); K.kick(t0, 1, dr); K.crash(t0, .7, dr, H.EL); K.sub(t0, rt, bar * .6, .6, bs); continue; }
    K.pad(t0, H.voice(C, 55, 4), bar - .05, .7, pad, s === 'intro' ? 1400 : 2600, .08);
    if (s === 'intro') { pg.setValueAtTime(1, t0); H.pat(b, '..x...x...x...x.', (t, a) => K.hat(t, .5, true, dr)); continue; }
    for (let q = 0; q < 4; q++) { const tb = t0 + q * beat; pg.setValueAtTime(.22, tb); pg.linearRampToValueAtTime(1, tb + beat * .6); }
    if (H.first(b)) K.crash(t0, .6, dr, 2);
    H.pat(b, 'x...x...x...x...', t => K.kick(t, 1, dr));
    H.pat(b, '....x.......x...', t => K.clap(t, .75, dr));
    H.pat(b, '..x...x...x...x.', t => K.hat(t, .55, true, dr));
    H.pat(b, '..x...x...x...x.', t => K.bass(t, rt, beat * .4, .6, bs, 'sawtooth', 450));
    if (s === 'B') { const v = H.voice(C, 64, 4); for (let i = 0; i < 16; i++) K.pluck(H.T16(b, i), v[i % v.length] + (i >= 8 ? 12 : 0), .12, .3, arp, 3500); H.pat(b, '-o-o-o-o-o-o-o-o', (t, a) => K.hat(t, .3 * a, false, dr)); }
    if (H.fill(b)) { K.riser(t0, t0 + bar, .5, fx); K.roll(t0 + bar / 2, t0 + bar, .55, dr); }
  }
}
function trap(H) {
  const { K, beat, bar } = H, dr = H.ch(.9, .04), sb = H.ch(.7), mel = H.ch(.3, .3, .2, .1), pad = H.ch(.11, .4);
  const KP = ['x......x..x.....', 'x.....x...x..x..', 'x..x......x.....', 'x.......x.x.....'];
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), t0 = b * bar, rt = H.bassN(C, 31);
    H.mel(b, 1, (t, m, L) => K.bell(t, m, s === 'intro' ? .28 : .24, mel));
    if (s === 'end') { K.sub(t0, rt, bar * .7, .8, sb); K.kick(t0, 1, dr); K.crash(t0, .5, dr, H.EL); K.pad(t0, H.voice(C, 55, 3), H.EL, .6, pad, 1100, .05); continue; }
    if (s === 'intro') continue;
    if (s === 'B') K.pad(t0, H.voice(C, 55, 3), bar, .7, pad, 1100, .4);
    const kp = KP[(b * 3 + (s === 'B' ? 1 : 0)) % KP.length], ks = [...kp].map((x, i) => x === 'x' ? i : -1).filter(i => i >= 0);
    ks.forEach((st, j) => { const t = H.T16(b, st), nx = j + 1 < ks.length ? ks[j + 1] : 16, L = (nx - st) * beat / 4; K.kick(t, .9, dr); K.sub(t, rt, L * .95, .8, sb, j === ks.length - 1 && K.r() < .25 ? rt + 12 : null); });
    K.clap(H.T16(b, 8), .85, dr); K.snare(H.T16(b, 8), .4, dr);
    const rb = K.r() < .7 ? Math.floor(K.r() * 4) : -1;
    for (let q = 0; q < 4; q++) {
      if (q === rb) { const n = K.r() < .5 ? 6 : 8; for (let i = 0; i < n; i++) K.hat(t0 + q * beat + i * beat / n, .25 + .2 * i / n, false, dr); }
      else for (let i = 0; i < 4; i++) K.hat(t0 + q * beat + i * beat / 4, i % 2 ? .22 : .38, false, dr);
    }
  }
}
function funk(H) {
  const { K, beat, bar } = H, dr = H.ch(.95, .04), sb = H.ch(.7), st = H.ch(.25, .15), lead = H.ch(.22, .2, .2, .15);
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), t0 = b * bar, rt = H.bassN(C, 31);
    if (s === 'end') { K.sub(t0, rt, bar * .6, .8, sb); K.kick(t0, 1, dr); K.stab(t0, H.voice(C, 60, 3), .5, st, .5); K.crash(t0, .5, dr, H.EL); continue; }
    if (s === 'intro') { H.pat(b, 'x..x..x.........', t => K.stab(t, H.voice(C, 60, 3), .4, st)); H.pat(b, '..o....o..o..o..', (t, a, i) => K.tom(t, i % 2 ? 230 : 170, .5, dr)); continue; }
    const kp = b % 2 ? 'x..x..x...x..x..' : 'x..x..x...x.....', ks = [...kp].map((x, i) => x === 'x' ? i : -1).filter(i => i >= 0);
    ks.forEach((sx, j) => { const t = H.T16(b, sx), L = ((j + 1 < ks.length ? ks[j + 1] : 16) - sx) * beat / 4; K.kick(t, .95, dr); K.sub(t, rt, L * .9, .7, sb); });
    H.pat(b, '....x.......x..o', (t, a) => K.clap(t, .85 * a, dr));
    H.pat(b, '..o....o..o..o..', (t, a, i) => K.tom(t, i % 2 ? 230 : 170, .55 * a, dr));
    H.pat(b, '..-...-...-...-.', (t, a) => K.hat(t, .6, false, dr));
    if (s === 'B') { H.pat(b, 'x..x..x.........', t => K.stab(t, H.voice(C, 60, 3), .45, st)); H.mel(b, 1, (t, m, L) => K.pluck(t, m, L, .35, lead, 3000, 'square')); }
  }
}
function suspense(H) {
  const { K, beat, bar, T, key } = H, dn = H.ch(.32, .3), pad = H.ch(.14, .5), tk = H.ch(.3, .15), bl = H.ch(.18, .7, .2), bm = H.ch(.45, .4), hb = H.ch(.8, .1);
  const end = H.bars * bar, g = K.adsr(0, .9, 2.5, 1, 1, end - .5, 2.5, dn), f = K.filt('lowpass', 260, 2, g), lf = K.c.createGain(); lf.gain.value = 140;
  K.osc('sine', .07, 0, g._end, lf); lf.connect(f.frequency);
  for (const [m, dt] of [[key - 24, -8], [key - 24, 8], [key - 17, 0]]) K.osc('sawtooth', mtof(m), 0, g._end, K.gain(.33, f), dt);
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), t0 = b * bar;
    if (s === 'end') { K.braam(t0, key - 12, .9, bm); K.bell(t0 + .5, key + 24, .2, bl); continue; }
    K.pad(t0, H.voice(C, 60, 3), bar - .1, .6, pad, 1200, 1.5, 6);
    if (b % 2 === 0) K.bell(H.T16(b, Math.floor(K.r() * 8) * 2), key + 24 + pick(K.r, [0, 1, 6, 7, 13]), .2, bl);
    if (s === 'intro') continue;
    H.pat(b, s === 'B' ? 'xoxoxoxoxoxoxoxo' : 'x.o.x.o.x.o.x.o.', (t, a) => K.wood(t, 1800, .25 * a, tk));
    if (s === 'B') { H.pat(b, 'x..x............', (t, a) => K.kick(t, .7 * a, hb)); if (mod(b - H.intro, 4) === 0) K.braam(t0, key - 12, .7, bm); }
  }
}
function epico(H) {
  const { K, beat, bar, key } = H, str = H.ch(.28, .45), low = H.ch(.4, .15), pc = H.ch(.95, .2), br = H.ch(.26, .3), ch2 = H.ch(.12, .5), ld = H.ch(.22, .4);
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), t0 = b * bar, rt = H.bassN(C, 40), v = H.voice(C, 52, 3);
    if (s === 'end') { K.pad(t0, v.concat(v.map(m => m + 12)), bar, .8, str, 2200, .05, 5); K.stab(t0, H.voice(C, 55, 3), .6, br, .8); K.taiko(t0, 1, pc); K.crash(t0, .7, pc, 3); K.bass(t0, rt - 12, bar, .6, low); continue; }
    K.pad(t0, v.concat([v[0] + 12]), bar - .05, .7, str, s === 'intro' ? 1100 : 2000, .4, 5);
    if (s === 'intro') { K.taiko(t0, .7, pc); continue; }
    if (H.first(b)) K.crash(t0, .55, pc, 2.5);
    const os = [0, 0, 7, 0, 12, 0, 7, 0];
    if (s === 'B') for (let i = 0; i < 16; i++) K.pluck(H.T16(b, i), rt + os[i % 8], .1, i % 4 ? .32 : .45, low, 1800);
    else for (let i = 0; i < 8; i++) K.pluck(H.T16(b, i * 2), rt + os[i], .18, i % 2 ? .35 : .45, low, 1600);
    H.pat(b, s === 'B' ? 'x..x..x.x...x.x.' : 'x.......x...x...', (t, a) => K.taiko(t, .85 * a, pc));
    if (s === 'B') { H.pat(b, 'x.......x.......', t => K.stab(t, H.voice(C, 55, 3), .5, br, .3)); K.pad(t0, H.voice(C, 67, 3), bar, .7, ch2, 900, .6); H.mel(b, 1, (t, m, L) => K.pad(t, [m], Math.max(L, beat * .5), .7, ld, 2500, .12, 7)); }
    if (H.fill(b)) K.roll(t0 + bar / 2, t0 + bar, .7, pc);
  }
}
function calmo(H) {
  const { K, beat, bar } = H, pad = H.ch(.22, .55), ep = H.ch(.3, .45, .15, .15), bl = H.ch(.18, .55, .3, -.2), bs = H.ch(.35);
  const ord = [0, 1, 2, 3, 2, 1, 2, 1];
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), t0 = b * bar;
    if (s === 'end') { K.pad(t0, H.voice(C, 55, 4), bar * 1.2, .8, pad, 1300, 1); H.voice(C, 60, 4).forEach((m, i) => K.ep(t0 + i * .12, m, 3, .25, ep)); continue; }
    K.pad(t0, H.voice(C, 55, 4), bar + .3, .7, pad, 1300, 1.2);
    if (s === 'intro') continue;
    const v = H.voice(C, 60, 4); for (let i = 0; i < 8; i++) if (K.r() > .12) K.ep(H.T16(b, i * 2), v[ord[i] % v.length], beat * .6, .22, ep);
    K.bass(t0, H.bassN(C, 36), bar * .9, .3, bs, 'sine');
    if (s === 'B') H.mel(b, 1, (t, m) => K.bell(t, m, .2, bl));
  }
}
function inspira(H) {
  const { K, beat, bar } = H, pn = H.ch(.34, .25, 0, .1), bs = H.ch(.5), dr = H.ch(.8, .08), pad = H.ch(.14, .4), bl = H.ch(.2, .35, .2, -.15);
  for (let b = 0; b < H.bars; b++) {
    const s = H.sec(b), C = H.chord(b), t0 = b * bar, r0 = H.bassN(C, 48), th = Q[C.q].includes(3) ? 3 : 4, rt = H.bassN(C);
    const arp = [r0, r0 + 7, r0 + 12, r0 + 12 + th, r0 + 12, r0 + 7, r0 + 12, r0 + 12 + th];
    if (s === 'end') { [r0, r0 + 7, r0 + 12, r0 + 12 + th].forEach((m, i) => K.ep(t0 + i * .05, m, 3, .3, pn)); K.bass(t0, rt, bar * .8, .5, bs, 'sine'); K.crash(t0, .5, dr, H.EL); K.kick(t0, .8, dr); K.pad(t0, H.voice(C, 55, 3), H.EL, .5, pad, 1700, .1); continue; }
    for (let i = 0; i < 8; i++) K.ep(H.T16(b, i * 2), arp[i], beat * .5, i % 2 ? .2 : .26, pn);
    if (s === 'intro') continue;
    K.bass(t0, rt, beat * 1.9, .5, bs, 'sine'); K.bass(t0 + beat * 2, rt, beat * 1.9, .45, bs, 'sine');
    H.pat(b, s === 'B' ? 'x...x...x...x...' : 'x.......x.......', (t, a) => K.kick(t, .8 * a, dr));
    H.pat(b, '....x.......x...', (t, a) => K.clap(t, .65 * a, dr));
    if (s === 'B') { if (H.first(b)) K.crash(t0, .5, dr); K.pad(t0, H.voice(C, 55, 3), bar, .6, pad, 1700, .4); H.mel(b, 1, (t, m) => K.bell(t, m, .2, bl)); H.pat(b, '-o-o-o-o-o-o-o-o', (t, a) => K.shaker(t, a, dr)); }
  }
}
