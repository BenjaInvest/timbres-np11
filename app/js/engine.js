// Motor de som: partes (A/B) → efeitos de cada parte → eco e reverb comuns → saída.
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ROOTS = []; for (let m = 26; m <= 102; m += 4) ROOTS.push(m);
const MAX_VOICES = 56;

/* ---------- amostras calculadas em segundo plano ---------- */
class Bank {
  constructor(ctx) {
    this.ctx = ctx; this.sets = new Map(); this.jobs = new Map(); this.q = []; this.id = 0; this.free = [];
    const n = clamp((navigator.hardwareConcurrency || 4) - 1, 1, 6);
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./render-worker.js', import.meta.url));
      w.onmessage = e => this.done(w, e.data);
      w.onerror = e => { console.error('worker', e.message); };
      this.free.push(w);
    }
  }
  get(key, gen) {
    let s = this.sets.get(key);
    if (s) { this.sets.delete(key); this.sets.set(key, s); return s; }
    s = { zones: new Map(), total: ROOTS.length * 2, ready: 0, users: 0 };
    s.promise = new Promise(r => s.resolve = r);
    this.sets.set(key, s);
    // do centro para as pontas: já dá para tocar enquanto o resto carrega
    for (const m of [...ROOTS].sort((a, b) => Math.abs(a - 62) - Math.abs(b - 62))) for (const v of [1, 0])
      this.q.push({ s, msg: { id: ++this.id, model: gen.model, p: gen.p, m, v, sr: this.ctx.sampleRate } });
    this.pump(); this.trim();
    return s;
  }
  pump() { while (this.free.length && this.q.length) { const w = this.free.pop(), j = this.q.shift(); this.jobs.set(j.msg.id, j); w.postMessage(j.msg); } }
  done(w, { id, chans }) {
    const { s, msg } = this.jobs.get(id); this.jobs.delete(id); this.free.push(w);
    const b = this.ctx.createBuffer(chans.length, chans[0].length, this.ctx.sampleRate);
    chans.forEach((c, i) => b.copyToChannel(c, i));
    const z = s.zones.get(msg.m) || {}; z[msg.v] = b; s.zones.set(msg.m, z);
    if (++s.ready === s.total) s.resolve();
    s.onprogress?.(s.ready / s.total); this.pump();
  }
  trim() { for (const [k, s] of this.sets) { if (this.sets.size <= 5) break; if (!s.users && s.ready === s.total) this.sets.delete(k); } }
}

/* ---------- instrumentos gravados: um arquivo por timbre, com um MP3 por nota ---------- */
class RecBank {
  constructor(ctx, base = new URL('../sons/', import.meta.url)) { this.ctx = ctx; this.base = base; this.sets = new Map(); this.onerror = null; }
  get(file, lite) {
    const key = file + (lite ? ':leve' : ''); let s = this.sets.get(key);
    if (s) { this.sets.delete(key); this.sets.set(key, s); return s; }
    s = { layers: [], total: 1, ready: 0, users: 0, frac: 0 }; this.sets.set(key, s);
    s.promise = this.load(file, s, lite).catch(e => { this.sets.delete(key); s.failed = true; s.total = s.ready = 1; console.error('gravado', file, e); this.onerror?.(e); });
    this.trim(); return s;
  }
  async load(file, s, lite) {
    const r = await fetch(new URL(file + '.np11', this.base)); if (!r.ok) throw new Error('HTTP ' + r.status);
    const size = +r.headers.get('content-length') || 0; let buf;
    if (r.body && size) { // mostra o andamento do download na primeira metade da barra
      const parts = [], rd = r.body.getReader(); let n = 0;
      for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; s.frac = Math.min(.5, n / size * .5); }
      buf = await new Blob(parts).arrayBuffer();
    } else buf = await r.arrayBuffer();
    s.frac = .5; const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at = 4 + hl;
    // modo leve: só a camada fraca e a forte, em mono, para caber na memória do celular
    const use = lite && h.layers > 2 ? [0, h.layers - 1] : Array.from({ length: h.layers }, (_, i) => i);
    s.layers = use.map(() => new Map()); const cache = new Map();
    const q = h.zones.filter(z => use.includes(z.l)).sort((a, b) => Math.abs(a.n - 62) - Math.abs(b.n - 62) || b.l - a.l); s.total = q.length;
    const next = async () => {
      for (let z; (z = q.shift());) {
        const b = await (cache.get(z.o) || cache.set(z.o, this.decode(buf.slice(at + z.o, at + z.o + z.b), z.s, lite)).get(z.o));
        s.layers[use.indexOf(z.l)].set(z.n, { ...z, ...b }); s.ready++;
      }
    };
    await Promise.all([next(), next(), next(), next()]);
  }
  async decode(data, sec, lite) {
    let b = await this.ctx.decodeAudioData(data); const skip = b.duration - sec > .024 ? 1105 / 44100 : 0; // navegador que não desconta o atraso do MP3
    if (lite && b.numberOfChannels > 1) { const m = this.ctx.createBuffer(1, b.length, b.sampleRate), o = m.getChannelData(0), l = b.getChannelData(0), r = b.getChannelData(1); for (let i = 0; i < o.length; i++) o[i] = (l[i] + r[i]) * .5; b = m; }
    return { buf: b, skip };
  }
  trim() { let n = this.sets.size; for (const [k, s] of this.sets) { if (n <= 3) break; if (!s.users && s.ready === s.total) { this.sets.delete(k); n--; } } }
}

/* ---------- formas de onda ---------- */
const wave = (ctx, amps) => { const n = amps.length + 1, re = new Float32Array(n), im = new Float32Array(n); amps.forEach((a, i) => im[i + 1] = a); return ctx.createPeriodicWave(re, im, { disableNormalization: true }); };
const TONE = [1, 3, 2, 4, 6, 8, 10, 12, 16]; // harmônicos das barras, a partir de 16'
function organWave(ctx, bars, kind) {
  const H = kind === 'reed' ? 128 : 16, a = new Array(H).fill(0);
  bars.forEach((b, i) => {
    if (!b) return; const g = .16 * Math.pow(10, (b - 8) * 3 / 20);
    if (kind === 'reed') for (let k = 1; TONE[i] * k <= H; k += 1) a[TONE[i] * k - 1] += g * .8 * (k % 2 ? 1 : .35) / Math.pow(k, 1.25);
    else a[TONE[i] - 1] += g;
  });
  return wave(ctx, a);
}
function makeWaves(ctx) {
  const pulse = d => wave(ctx, Array.from({ length: 200 }, (_, i) => 2 / ((i + 1) * Math.PI) * Math.sin(Math.PI * (i + 1) * d)));
  return {
    pulse: pulse(.28),
    reed: wave(ctx, Array.from({ length: 60 }, (_, i) => .5 * (i % 2 ? .6 : 1) / Math.pow(i + 1, .85))),
    glass: wave(ctx, [.5, 0, .3, 0, .22, 0, 0, .2, 0, 0, .12, 0, .1]),
    flute: wave(ctx, [.8, .32, .12, .05, .025, .01]),
  };
}
function noiseBuf(ctx, sec, fn) {
  const b = ctx.createBuffer(2, Math.ceil(sec * ctx.sampleRate), ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (fn ? fn(i / ctx.sampleRate) : 1); }
  return b;
}
function impulse(ctx, sec, pre, damp) {
  const sr = ctx.sampleRate, b = ctx.createBuffer(2, Math.ceil((sec + pre) * sr), sr); let e = 0;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = Math.floor(pre * sr); i < d.length; i++) {
      const t = i / sr - pre, k = clamp(.75 * Math.exp(-t * damp) + .06);
      lp += ((Math.random() * 2 - 1) - lp) * k;
      d[i] = lp * Math.exp(-6.9 * t / sec) * Math.min(1, t / .012 + .1);
    }
    for (let k = 0; k < 7; k++) d[Math.floor((pre + .004 + Math.random() * .05) * sr)] += (Math.random() - .5) * .9;
    for (let i = 0; i < d.length; i++) e += d[i] * d[i];
  }
  const g = 1 / Math.sqrt(e / 2);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= g; }
  return b;
}
function curve(fn) { const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) c[i] = fn(i / 1024 - 1); return c; }

const FORMANTS = { ah: [[730, 5, 1.6], [1150, 7, .9], [2600, 9, .5], [3400, 9, .25]], oo: [[340, 4, 1.8], [800, 7, .7], [2300, 9, .12]] };

/* ---------- uma parte tocando um timbre ---------- */
class Part {
  constructor(eng, preset, set) {
    const c = eng.ctx; Object.assign(this, { eng, preset, voices: new Set(), stack: [], srcs: [], set: { ...set } });
    const G = v => { const g = c.createGain(); g.gain.value = v; return g; };
    this.in = G(1);
    this.bend = this.cs(0); this.modGain = G(0); this.bright = this.cs(0);
    this.pitch = G(1); this.bend.connect(this.pitch); this.lfo(5.5).connect(this.modGain).connect(this.pitch);
    const fx = preset.fx;
    if (fx.vib) { const g = G(fx.vibD); this.lfo(fx.vib).connect(g).connect(this.pitch); }
    let n = this.in;
    if (fx.formant) {
      const sum = G(1), m = fx.formantMix ?? .92, dry = G(1 - m); n.connect(dry).connect(sum);
      for (const [f, q, g] of FORMANTS[fx.formant]) { const b = this.filt('bandpass', f, q), a = G(g * m * 1.6); n.connect(b).connect(a).connect(sum); }
      n = sum;
    }
    this.pre = G(1); this.shaper = c.createWaveShaper(); this.shaper.oversample = '2x'; this.post = G(1);
    n.connect(this.pre).connect(this.shaper).connect(this.post);
    this.shelf = this.filt('highshelf', 2200, .7); this.tilt = this.filt('lowpass', 20000, .3);
    this.post.connect(this.shelf).connect(this.tilt);
    n = this.buildMod(this.tilt, fx.mod);
    this.vol = G(0); n.connect(this.vol).connect(eng.dry);
    this.dly = G(0); this.vol.connect(this.dly).connect(eng.delayIn);
    this.rev = G(0); this.vol.connect(this.rev).connect(eng.room(fx.room));
    this.gens = preset.gen.map(g => {
      if (g.t === 'smp') { const bank = eng.bank.get(JSON.stringify([g.model, g.p]), g); bank.users++; return { ...g, bank }; }
      if (g.t === 'rec') { const bank = eng.rec.get(g.file, eng.lite); bank.users++; return { ...g, bank }; }
      if (g.t === 'organ') return { ...g, bars: [...(set.bars && g === preset.gen[0] ? set.bars : g.bars)] };
      return g;
    });
    for (const g of this.gens) if (g.t === 'organ') g.pw = organWave(c, g.bars, g.wave);
    for (const k in this.set) this.param(k, this.set[k], true);
  }
  cs(v) { const s = this.eng.ctx.createConstantSource(); s.offset.value = v; s.start(); this.srcs.push(s); return s; }
  lfo(f, type = 'sine') { const o = this.eng.ctx.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.value = f; o.start(); this.srcs.push(o); return o; }
  filt(t, f, q, g) { const b = this.eng.ctx.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; if (g) b.gain.value = g; return b; }
  gain(v) { const g = this.eng.ctx.createGain(); g.gain.value = v; return g; }
  delay(t) { const d = this.eng.ctx.createDelay(.1); d.delayTime.value = t; return d; }
  mod(src, param, depth) { const g = this.gain(depth); src.connect(g).connect(param); return g; }

  buildMod(inp, type) {
    const c = this.eng.ctx, out = this.gain(1), fx = this.preset.fx;
    this.amt = () => { };
    const wetdry = () => { const d = this.gain(1), w = this.gain(0); inp.connect(d).connect(out); w.connect(out); return [d, w]; };
    if (type === 'chorus' || type === 'ensemble') {
      const [d, w] = wetdry(), mer = c.createChannelMerger(2), mono = this.gain(.7), n = type === 'chorus' ? 2 : 3;
      mono.channelCount = 1; mono.channelCountMode = 'explicit'; inp.connect(mono); mer.connect(w);
      for (let i = 0; i < n; i++) {
        const dl = this.delay(.009 + i * .0043), l = this.lfo([.51, .63, .72][i]), g1 = this.mod(l, dl.delayTime, 0);
        const deps = [[g1, type === 'chorus' ? .0032 : .0024]];
        if (type === 'ensemble') deps.push([this.mod(this.lfo([5.6, 6.1, 5.9][i]), dl.delayTime, 0), .00028]);
        (this.deps ||= []).push(...deps);
        mono.connect(dl); dl.connect(mer, 0, i % 2); if (i === 2) dl.connect(mer, 0, 1);
      }
      this.amt = (a, t) => { this.to(d.gain, 1 - a * .4, t); this.to(w.gain, a * .85, t); this.deps.forEach(([g, x]) => this.to(g.gain, x * (.4 + .6 * a), t)); };
    } else if (type === 'phaser') {
      const [d, w] = wetdry(); let n = inp; const l = this.lfo(.42), deps = [];
      for (let i = 0; i < 6; i++) { const f = this.filt('allpass', 700, .6); deps.push(this.mod(l, f.detune, 0)); n.connect(f); n = f; }
      n.connect(w);
      this.amt = (a, t) => { this.to(d.gain, 1 - a * .35, t); this.to(w.gain, a * .7, t); deps.forEach(g => this.to(g.gain, 1500 * (.5 + a / 2), t)); };
    } else if (type === 'trem') {
      const mer = c.createChannelMerger(2), sp = c.createChannelSplitter(2), l = this.lfo(fx.rate || 5), st = this.gain(1);
      st.channelCount = 2; st.channelCountMode = 'explicit'; inp.connect(st).connect(sp);
      const gs = [0, 1].map(i => { const g = this.gain(1); sp.connect(g, i); g.connect(mer, 0, i); return [g, this.mod(l, g.gain, 0)]; });
      mer.connect(out);
      this.amt = (a, t) => gs.forEach(([g, m], i) => { this.to(g.gain, 1 - a * .4, t); this.to(m.gain, (i ? -1 : 1) * a * .45, t); });
    } else if (type === 'wah') {
      const [d, w] = wetdry(), b = this.filt('bandpass', 420, 3.2); this.wah = b; inp.connect(b).connect(w);
      this.amt = (a, t) => { this.to(d.gain, 1 - a * .9, t); this.to(w.gain, a * 2.2, t); this.wahAmt = a; };
    } else if (type === 'rotary') {
      const [d, w] = wetdry(), mer = c.createChannelMerger(2), mono = this.gain(.8); mono.channelCount = 1; mono.channelCountMode = 'explicit';
      inp.connect(mono); mer.connect(w);
      const sin = c.createPeriodicWave(new Float32Array([0, 0]), new Float32Array([0, 1])), cos = c.createPeriodicWave(new Float32Array([0, .5]), new Float32Array([0, .866]));
      const lo = this.filt('lowpass', 800, .5), hi = this.filt('highpass', 800, .5); mono.connect(lo); mono.connect(hi);
      this.rot = [];
      const rotor = (src, slow, fast, tc, dop, am) => { const ls = [this.lfo(slow, sin), this.lfo(slow, cos)]; this.rot.push({ ls, slow, fast, tc });
        ls.forEach((l, i) => { const dl = this.delay(dop * 1.6 + .0004), g = this.gain(1 - am); this.mod(l, dl.delayTime, dop); this.mod(l, g.gain, -am); src.connect(dl).connect(g).connect(mer, 0, i); }); };
      rotor(hi, .83, 6.8, .45, .00032, .3); rotor(lo, .7, 5.8, 1.6, .00016, .16);
      this.amt = (a, t) => { this.to(d.gain, 1 - a, t); this.to(w.gain, a * 1.25, t); };
      this.setFast(this.eng.fast, true);
    } else inp.connect(out);
    return out;
  }
  setFast(f, now) { this.rot?.forEach(r => r.ls.forEach(l => { const v = f ? r.fast : r.slow; now ? l.frequency.value = v : l.frequency.setTargetAtTime(v, this.eng.ctx.currentTime, r.tc); })); }
  to(p, v, now) { if (now) p.value = v; else p.setTargetAtTime(v, this.eng.ctx.currentTime, .02); }

  param(k, v, now) {
    this.set[k] = v;
    if (k === 'vol') this.to(this.vol.gain, v * v * 1.6 * (this.preset.trim ?? 1), now);
    else if (k === 'fxAmt') this.amt(v, now);
    else if (k === 'delay') this.to(this.dly.gain, v * v, now);
    else if (k === 'rev') this.to(this.rev.gain, v * v * 1.5, now);
    else if (k === 'bright') {
      const x = (v - .5) * 2; this.to(this.bright.offset, x * 2400, now);
      this.to(this.shelf.gain, x > 0 ? x * 10 : x * 5, now); this.to(this.tilt.frequency, x < 0 ? 20000 * Math.pow(2, x * 4.6) : 20000, now);
    } else if (k === 'drive') {
      const g = 1 + v * v * 14; this.to(this.pre.gain, g, now); this.to(this.post.gain, 1 / Math.pow(g, .62), now);
      if (!this.shaper.curve !== !(v > .005)) this.shaper.curve = v > .005 ? DRIVE : null;
    } else if (k === 'bars' && v) {
      const g = this.gens.find(g => g.t === 'organ');
      if (g) { g.bars = [...v]; g.pw = organWave(this.eng.ctx, v, g.wave); for (const x of this.voices) x.gen === g && x.osc?.setPeriodicWave(g.pw); }
    }
  }

  on(note, vel, t) {
    if (this.wah) { const f = this.wah.frequency; f.cancelScheduledValues(t); f.setTargetAtTime(500 + 2300 * vel * (this.wahAmt || 0), t, .018); f.setTargetAtTime(420, t + .07, .16); }
    const vs = [];
    for (const g of this.gens) { const v = g.mono ? this.monoOn(g, note, vel, t) : this[g.t](g, note + (g.o || 0), vel, t); if (v) { v.gen = g; v.part = this; v.born = t; this.voices.add(v); vs.push(v); } }
    return vs;
  }
  end(v, node) { node.onended = () => { this.voices.delete(v); v.out.disconnect(); this.pitchOff(v); if (this.dead && !this.voices.size) this.scheduleKill(); }; }
  pitchOff(v) { for (const p of v.pitched) try { this.pitch.disconnect(p); } catch { } for (const p of v.filters || []) try { this.bright.disconnect(p); } catch { } }
  // envelope comum: ataque e soltura ajustáveis pelo usuário
  env(g, t, peak, a, d, s) { g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + a); if (s < 1) g.setTargetAtTime(peak * s, t + a, d / 3); }
  atk(a) { const k = this.set.atk ?? 0; return Math.max(.0015, a + k * k * 3); }
  relT(r) { const k = this.set.rel ?? .5; return Math.max(.012, r * Math.pow(10, (k - .5) * 2.4)); }
  releaser(v, g, r) {
    v.release = (t, fast) => {
      if (v.off) return; v.off = true; const x = fast ? .015 : this.relT(r) / 4;
      g.cancelAndHoldAtTime ? g.cancelAndHoldAtTime(t) : g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, x); const e = t + x * 7 + .03; v.stops.forEach(s => { try { s.stop(e); } catch { } });
    };
  }

  smp(g, note, vel, t) {
    let z, root, best = 99;
    for (const [m, b] of g.bank.zones) if (b[1] && Math.abs(m - note) < best) { best = Math.abs(m - note); z = b; root = m; }
    if (!z) return null;
    const c = this.eng.ctx, out = this.gain(0), v = { out, stops: [], pitched: [] };
    const w = z[0] ? Math.pow(vel, 1.25) : 1, amp = (.1 + .9 * Math.pow(vel, 1.6)) * (g.g ?? 1);
    for (const [b, k] of [[z[1], w], [z[0], 1 - w]]) {
      if (!b || k < .02) continue;
      const s = c.createBufferSource(), kg = this.gain(k); s.buffer = b; s.playbackRate.value = Math.pow(2, (note - root) / 12);
      if (s.detune) { this.pitch.connect(s.detune); v.pitched.push(s.detune); }
      s.connect(kg).connect(out); s.start(t); v.stops.push(s);
    }
    this.env(out.gain, t, amp, this.atk(0), 0, 1); out.connect(this.in);
    const damp = this.preset.fam === 'piano' && note > 88 ? 1.5 : this.preset.fx.relBase ?? .22;
    this.releaser(v, out.gain, damp); this.end(v, v.stops[0]); return v;
  }

  rec(g, note, vel, t) {
    const L = g.bank.layers; if (!L.length) return null;
    // a força escolhe a camada; se ela ainda não carregou, usa a mais próxima
    const want = clamp(Math.floor(Math.pow(vel, 1.1) * L.length), 0, L.length - 1); let z, best = 1e9;
    L.forEach((m, i) => { for (const [n, q] of m) { const d = Math.abs(n - note) + Math.abs(i - want) * 7; if (d < best) { best = d; z = q; } } });
    if (!z || Math.abs(z.n - note) > 30) return null;
    const c = this.eng.ctx, s = c.createBufferSource(), out = this.gain(0), v = { out, stops: [s], pitched: [] };
    s.buffer = z.buf; s.playbackRate.value = Math.pow(2, (note - z.n + (z.t || 0) / 100) / 12);
    if (z.loop) { s.loop = true; s.loopStart = z.loop[0] + z.skip; s.loopEnd = z.loop[1] + z.skip; }
    if (s.detune) { this.pitch.connect(s.detune); v.pitched.push(s.detune); }
    const amp = z.g * (g.flat ? .55 + .45 * vel : .1 + .9 * Math.pow(vel, 1.6));
    s.connect(out).connect(this.in); s.start(t, z.skip); this.env(out.gain, t, amp, this.atk(0), 0, 1);
    this.releaser(v, out.gain, this.preset.fam === 'piano' && note > 88 ? 1.5 : g.rel); this.end(v, s); return v;
  }

  sf2(g, note, vel, t) {
    const vv = Math.round(vel * 127), c = this.eng.ctx, zs = g.zones.filter(z => note >= z.lo && note <= z.hi && vv >= z.vlo && vv <= z.vhi).slice(0, 6);
    if (!zs.length) return null;
    const out = this.gain(1), v = { out, stops: [], pitched: [] }, rel = [];
    for (const z of zs) {
      const s = c.createBufferSource(), e = this.gain(0), pn = c.createStereoPanner(); s.buffer = z.buf; pn.pan.value = z.pan;
      s.playbackRate.value = Math.pow(2, ((note - z.root) * z.scale + z.tune / 100) / 12);
      if (z.loop && z.le > z.ls) { s.loop = true; s.loopStart = z.ls; s.loopEnd = z.le; }
      if (s.detune) { this.pitch.connect(s.detune); v.pitched.push(s.detune); }
      const peak = z.g * (.05 + .95 * vel * vel), a = this.atk(z.a);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(peak, t + a); if (z.s < .999) e.gain.setTargetAtTime(peak * z.s, t + a + z.h, Math.max(.005, z.d / 6));
      const f = this.filt('lowpass', Math.min(20000, 8.176 * Math.pow(2, z.fc / 1200)), 0);
      s.connect(f).connect(e).connect(pn).connect(out); s.start(t); v.stops.push(s); rel.push([e.gain, z.r]);
    }
    out.connect(this.in);
    v.release = (now, fast) => { if (v.off) return; v.off = true; let end = 0;
      for (const [p, r] of rel) { const x = fast ? .015 : this.relT(clamp(r, .08, 6)) / 4; p.cancelAndHoldAtTime ? p.cancelAndHoldAtTime(now) : p.cancelScheduledValues(now); p.setTargetAtTime(0, now, x); end = Math.max(end, now + x * 7 + .03); }
      v.stops.forEach(s => { try { s.stop(end); } catch { } }); };
    let left = v.stops.length; const probe = {}; this.end(v, probe); v.stops.forEach(s => s.onended = () => { if (!--left) probe.onended(); });
    return v;
  }

  organ(g, note, vel, t) {
    const c = this.eng.ctx, o = c.createOscillator(), out = this.gain(0), v = { out, osc: o, stops: [o], pitched: [o.detune] };
    o.setPeriodicWave(g.pw); o.frequency.value = hz(note - 12); o.detune.value = g.det || 0; this.pitch.connect(o.detune);
    o.connect(out); const a = this.atk(g.a ?? .004), lvl = g.g ?? 1; this.env(out.gain, t, lvl, a, 0, 1); o.start(t);
    // percussão só entra quando nenhuma tecla está presa, como no original
    if (g.perc && this.eng.held.size <= 1) { const p = c.createOscillator(), e = this.gain(0); p.frequency.value = hz(note - 12) * g.perc.h; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g.perc.g * .3, t + .002); e.gain.setTargetAtTime(0, t + .002, g.perc.d / 2); p.connect(e).connect(out); p.start(t); p.stop(t + g.perc.d * 5); }
    if (g.click) { const s = c.createBufferSource(), e = this.gain(g.click * .13); s.buffer = this.eng.click; s.connect(e).connect(this.in); s.start(t); }
    out.connect(this.in); this.releaser(v, out.gain, g.r ?? .03); this.end(v, o); return v;
  }

  sub(g, note, vel, t) {
    const c = this.eng.ctx, f = g.f, mix = this.gain(1), out = this.gain(0), v = { out, stops: [], pitched: [], filters: [], oscs: [] };
    const track = Math.pow(2, (note - 60) / 12 * .45), cut = Math.min(18000, f.cut * track);
    let vib; if (g.vib) { vib = this.gain(0); vib.gain.setValueAtTime(0, t + g.vib.w * .5); vib.gain.linearRampToValueAtTime(g.vib.d, t + g.vib.w * .5 + .6); const l = c.createOscillator(); l.frequency.value = g.vib.r * (.95 + Math.random() * .1); l.connect(vib); l.start(t); v.stops.push(l); }
    // modo leve: menos osciladores por nota, com o mesmo volume
    let list = g.osc; if (this.eng.lite && list.length > 3) { const n = list.length, k = [0, n >> 1, n - 1].map(i => list[i]), q = Math.sqrt(list.reduce((s, x) => s + x.g ** 2, 0) / k.reduce((s, x) => s + x.g ** 2, 0)); list = k.map(x => ({ ...x, g: x.g * q })); }
    for (const x of list) {
      const o = c.createOscillator(), a = this.gain(x.g * .32); const w = this.eng.waves[x.w]; w ? o.setPeriodicWave(w) : o.type = x.w;
      o.frequency.value = hz(note + (x.o || 0)); o.detune.value = x.d || 0; this.pitch.connect(o.detune); vib?.connect(o.detune);
      v.pitched.push(o.detune); v.oscs.push([o, x.o || 0]); o.connect(a);
      if (x.pan) { const p = c.createStereoPanner(); p.pan.value = x.pan; a.connect(p).connect(mix); } else a.connect(mix);
      // início levemente defasado evita que as serras se somem num clique
      o.start(t + (g.mono ? 0 : Math.random() * .004)); v.stops.unshift(o);
    }
    if (g.noise) { const s = c.createBufferSource(); s.buffer = this.eng.noise; s.loop = true; const a = this.gain(g.noise); s.connect(a).connect(mix); s.start(t, Math.random()); v.stops.push(s); }
    let n = mix; const env = (f.env || 0) * (.45 + .55 * vel), base = (f.vel || 0) * (vel - .6);
    for (let i = 0; i < (f.p4 ? 2 : 1); i++) {
      const b = this.filt('lowpass', cut, i ? 0 : f.q * 1.6), d = b.detune; this.bright.connect(d); v.filters.push(d);
      d.setValueAtTime(base, t);
      if (env) { const a = Math.max(.003, f.a ?? .01); d.linearRampToValueAtTime(base + env, t + a); d.setTargetAtTime(base + env * (f.s ?? .5), t + a, (f.d ?? .5) / 3); }
      if (f.lfo) { const l = c.createOscillator(), lg = this.gain(f.lfo.d); l.frequency.value = f.lfo.r; l.connect(lg).connect(d); l.start(t); v.stops.push(l); }
      n.connect(b); n = b;
    }
    n.connect(out); this.env(out.gain, t, (.3 + .7 * vel) * (g.g ?? 1), this.atk(g.a.a), g.a.d, g.a.s); out.connect(this.in);
    v.retrig = (t2, vv) => v.filters.forEach(d => { if (!env) return; const e = (f.env) * (.45 + .55 * vv), bs = (f.vel || 0) * (vv - .6), a = Math.max(.006, f.a ?? .01); d.cancelAndHoldAtTime ? d.cancelAndHoldAtTime(t2) : d.cancelScheduledValues(t2); d.linearRampToValueAtTime(bs + e, t2 + a); d.setTargetAtTime(bs + e * (f.s ?? .5), t2 + a, (f.d ?? .5) / 3); });
    this.releaser(v, out.gain, g.a.r); this.end(v, v.stops[0]); return v;
  }

  monoOn(g, note, vel, t) {
    const cur = this.monoV;
    this.stack = this.stack.filter(n => n !== note); this.stack.push(note);
    if (cur && !cur.off) { this.glideTo(cur, note, t, g.glide); cur.retrig(t, vel); cur.note = note; return null; }
    const v = this.sub(g, note, vel, t); this.monoV = v; v.mono = true; v.note = note; return v;
  }
  glideTo(v, note, t, gl) { for (const [o, off] of v.oscs) o.frequency.setTargetAtTime(hz(note + off), t, Math.max(.003, gl / 3)); }
  monoOff(note, t) {
    const v = this.monoV; this.stack = this.stack.filter(n => n !== note);
    if (!v || v.off) return;
    if (!this.stack.length) v.release(t);
    else if (v.note === note) { v.note = this.stack.at(-1); this.glideTo(v, v.note, t, v.gen.glide); }
  }
  // Ao trocar de timbre, as notas presas continuam no timbre antigo.
  retire() { this.dead = true; if (!this.voices.size) this.scheduleKill(); }
  scheduleKill() {
    if (this.killing) return; this.killing = true;
    const kill = () => { this.srcs.forEach(s => s.stop()); this.vol.disconnect(); this.dly.disconnect(); this.rev.disconnect(); this.pitch.disconnect(); this.bright.disconnect(); this.gens.forEach(g => g.bank && g.bank.users--); };
    setTimeout(kill, 400);
  }
}
const DRIVE = curve(x => Math.tanh(1.6 * (x + .12 * x * x)) / 1.1);

/* ---------- motor ---------- */
export class Engine {
  constructor(ctx, bank, lite = false) {
    this.lite = lite;
    this.ctx = ctx; this.bank = bank || new Bank(ctx); this.rec = new RecBank(ctx); this.waves = makeWaves(ctx);
    this.noise = noiseBuf(ctx, 2); this.click = noiseBuf(ctx, .012, t => Math.exp(-t * 500) * Math.min(1, t * 4000));
    const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.dry = G(1); this.master = G(.8); this.dry.connect(this.master);
    const clip = ctx.createWaveShaper(); // teto suave, sem o atraso de um compressor
    const half = G(.5); clip.curve = curve(x => { const y = x * 2, a = Math.abs(y); return a < .7 ? y : Math.sign(y) * (.7 + .28 * Math.tanh((a - .7) / .28)); });
    this.master.connect(half).connect(clip); this.out = clip; clip.connect(ctx.destination);
    this.meter = ctx.createAnalyser(); this.meter.fftSize = 1024; clip.connect(this.meter);
    // eco pingue-pongue
    this.delayIn = G(1); const mono = G(1); mono.channelCount = 1; mono.channelCountMode = 'explicit';
    this.dl = ctx.createDelay(1.5); this.dr = ctx.createDelay(1.5); this.setDelay(.36);
    const fb = G(.42), lp = ctx.createBiquadFilter(), mer = ctx.createChannelMerger(2); lp.frequency.value = 3200;
    this.delayIn.connect(mono).connect(this.dl); this.dl.connect(this.dr); this.dr.connect(lp).connect(fb).connect(this.dl);
    this.dl.connect(mer, 0, 0); this.dr.connect(mer, 0, 1); mer.connect(this.master);
    this.rooms = {}; this.parts = [null, null]; this.held = new Map(); this.sustained = new Set(); this.pedal = false; this.fast = false; this.wheel = 0; this.bendV = 0;
    this.layer = [{ on: true, zone: 'all', oct: 0 }, { on: false, zone: 'all', oct: 0 }]; this.split = 60; this.transpose = 0;
  }
  room(name = 'hall') {
    if (!this.rooms[name]) { const cv = this.ctx.createConvolver(); cv.normalize = false; cv.buffer = name === 'church' ? impulse(this.ctx, this.lite ? 3.2 : 5.2, .028, 1.1) : impulse(this.ctx, this.lite ? 1.6 : 2.3, .014, 2.6); const g = this.ctx.createGain(); g.gain.value = .55; cv.connect(g).connect(this.master); this.rooms[name] = cv; }
    return this.rooms[name];
  }
  setDelay(s) { for (const d of [this.dl, this.dr]) d.delayTime.setTargetAtTime(s, this.ctx.currentTime, .05); }
  setPart(i, preset, set) {
    const old = this.parts[i]; const p = this.parts[i] = new Part(this, preset, set);
    if (preset.fx.mod === 'rotary' && preset.fx.fast !== undefined) this.rotary(preset.fx.fast);
    p.modGain.gain.value = this.wheel * 45; p.bend.offset.value = this.bendV;
    if (old) old.retire(); return p;
  }
  loading() { return this.parts.map((p, i) => this.layer[i].on && p ? Math.min(1, ...p.gens.filter(g => g.bank).map(g => { const b = g.bank, x = b.ready / b.total; return b.frac === undefined || x === 1 ? x : b.ready ? .5 + x / 2 : b.frac; })) : 1); }
  noteOn(k, vel) {
    const t = this.ctx.currentTime; if (this.held.has(k)) this.noteOff(k, true);
    const h = { vs: [], monos: [] }; this.held.set(k, h);
    this.parts.forEach((p, i) => {
      const L = this.layer[i]; if (!p || !L.on || (L.zone === 'low' && k >= this.split) || (L.zone === 'high' && k < this.split)) return;
      const n = k + this.transpose + L.oct * 12; if (n < 0 || n > 127) return;
      const vs = p.on(n, vel, t); h.vs.push(...vs.filter(v => !v.mono)); if (p.gens.some(g => g.mono)) h.monos.push([p, n]);
    });
    this.steal(t);
  }
  noteOff(k, force) {
    const h = this.held.get(k); if (!h) return; this.held.delete(k);
    if (this.pedal && !force) this.sustained.add(h); else this.drop(h);
  }
  drop(h) { const t = this.ctx.currentTime; h.vs.forEach(v => v.release(t)); h.monos.forEach(([p, n]) => p.monoOff(n, t)); }
  sustain(on) { this.pedal = on; if (!on) { this.sustained.forEach(h => this.drop(h)); this.sustained.clear(); } }
  steal(t) {
    const all = this.parts.flatMap(p => p ? [...p.voices] : []).filter(v => !v.gone); const max = this.lite ? 26 : MAX_VOICES; if (all.length <= max) return;
    all.sort((a, b) => (b.off ? 1 : 0) - (a.off ? 1 : 0) || a.born - b.born);
    for (const v of all.slice(0, all.length - max)) { v.gone = true; if (v.off) { v.out.gain.cancelScheduledValues(t); v.out.gain.setTargetAtTime(0, t, .01); v.stops.forEach(s => { try { s.stop(t + .08); } catch { } }); } else v.release(t, true); }
  }
  bend(x) { this.bendV = x * 200; this.parts.forEach(p => p?.bend.offset.setTargetAtTime(this.bendV, this.ctx.currentTime, .005)); }
  modwheel(x) { this.wheel = x; this.parts.forEach(p => p?.modGain.gain.setTargetAtTime(x * 45, this.ctx.currentTime, .02)); }
  rotary(f) { this.fast = f; this.parts.forEach(p => p?.setFast(f)); }
  panic() { this.pedal = false; this.sustained.clear(); this.held.clear(); const t = this.ctx.currentTime; this.parts.forEach(p => { if (p) { p.stack = []; p.voices.forEach(v => v.release(t, true)); } }); }
}
