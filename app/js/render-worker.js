/* Gera as "amostras" dos instrumentos percutidos/dedilhados por modelagem.
   Cada nota sai em duas camadas (suave e forte) com as mesmas fases, para o
   motor poder misturar as duas conforme a força do toque. */
'use strict';
const TAU = Math.PI * 2;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const mix = (a, b, t) => a + (b - a) * t;

// Soma uma senoide com decaimento em dois estágios.
function partial(L, R, sr, f, aL, aR, t1, t2, slow, ph) {
  if (f >= sr * .46) return;
  const w = TAU * f / sr, cw = Math.cos(w), sw = Math.sin(w);
  let c = Math.cos(ph), s = Math.sin(ph), e1 = 1 - slow, e2 = slow;
  const k1 = Math.exp(-1 / (t1 * sr)), k2 = Math.exp(-1 / (t2 * sr));
  const amp = Math.max(Math.abs(aL), Math.abs(aR));
  const life = Math.log(Math.max(amp, 1e-9) / 2e-5);
  if (life <= 0) return;
  const n = Math.min(L.length, Math.ceil((slow > 0 ? t2 : t1) * life * sr));
  for (let i = 0; i < n; i++) {
    const v = s * (e1 + e2);
    L[i] += v * aL; if (R) R[i] += v * aR;
    const nc = c * cw - s * sw; s = s * cw + c * sw; c = nc; e1 *= k1; e2 *= k2;
  }
}

// Corda percutida ou dedilhada (pianos, cravo, clavinete, violão, harpa, baixo).
function string(m, v, sr, p, rand) {
  const f = hz(m), hi = Math.max(0, m - 36);
  const tau = p.tau * Math.pow(2, -hi / p.tauOct);
  const len = Math.min(p.max, tau * (p.slow ? p.slowT : 1) * 5 + .25);
  const L = new Float32Array(Math.ceil(len * sr)), R = p.mono ? null : new Float32Array(L.length);
  const B = p.B * (Math.exp(.0926 * m - 13.64) + Math.exp(-.0847 * m - 5.82));
  const fc = mix(p.soft, p.hard, v) * (1 + p.track * (m - 60) / 40);
  const top = Math.min(sr * .45, p.top || 12000), pan = p.mono ? 0 : (m - 62) / 90;
  const courses = p.courses || [{ r: 1, g: 1 }];
  for (const co of courses) for (let n = 1; n < 160; n++) {
    const fn = f * co.r * n * Math.sqrt(1 + B * n * n);
    const j = .7 + rand() * .6, pr = (rand() - .5) * .7, beat = .6 + rand() * .8;
    if (fn > top) break;
    let a = co.g * Math.pow(n, -p.slope) * Math.exp(-fn / fc) * (Math.abs(Math.sin(n * Math.PI * p.pos)) + p.fill);
    if (p.pick) a *= Math.abs(Math.sin(n * Math.PI * p.pick)) + .05;
    if (fn < p.low) a *= Math.pow(fn / p.low, 1.3);
    a *= mix(1, j, p.rough);
    if (a < 1e-5) continue;
    const rate = 1 / tau * (1 + .12 * (n - 1) * p.damp) + p.air * fn * fn;
    const t1 = 1 / rate, t2 = t1 * p.slowT;
    const pl = Math.min(1, Math.max(-1, pan + pr)), gl = Math.sqrt(.5 - pl * .5) * 1.41, gr = Math.sqrt(.5 + pl * .5) * 1.41;
    const d = p.det * beat * Math.pow(2, hi / 60);
    if (d > 0) {
      partial(L, R, sr, fn * Math.pow(2, d / 1200), a * .6 * gl, a * .45 * gr, t1, t2, p.slow, 0);
      partial(L, R, sr, fn * Math.pow(2, -d / 1200), a * .42 * gl, a * .57 * gr, t1 * .9, t2 * 1.05, p.slow, 0);
    } else partial(L, R, sr, fn, a * gl, a * gr, t1, t2, p.slow, 0);
  }
  if (p.knock) { // batida do martelo na madeira
    const k = p.knock * mix(.35, 1, v);
    for (const [kf, kt, ka] of [[92, .05, .5], [148, .04, .45], [237, .03, .35], [410, .02, .25], [780, .012, .16], [1500, .007, .1]])
      partial(L, R, sr, kf * (1 + rand() * .06), k * ka, k * ka * .9, kt, kt, 0, 0);
  }
  if (p.noise) burst(L, R, sr, p.noise * mix(.25, 1, v), p.noiseT || .006, rand);
  return [L, R];
}
function burst(L, R, sr, g, t, rand) {
  const n = Math.min(L.length, Math.ceil(t * 8 * sr)); let last = 0;
  for (let i = 0; i < n; i++) {
    const x = rand() * 2 - 1, y = x - last; last = x;
    const e = Math.exp(-i / (t * sr)) * Math.min(1, i / 20) * g; L[i] += y * e; if (R) R[i] += y * e * .85;
  }
}

// Lâmina/palheta diante de um captador: a não linearidade cria o "latido".
function pickup(m, v, sr, p, rand) {
  const f = hz(m), hi = Math.max(0, m - 36), tau = p.tau * Math.pow(2, -hi / p.tauOct);
  const len = Math.min(p.max, tau * 5 + .2), N = Math.ceil(len * sr), L = new Float32Array(N);
  const amp = mix(p.aSoft, p.aHard, v) * Math.pow(2, -hi / 60), off = p.off, w = TAU * f / sr;
  const wb = TAU * f * p.bellR / sr, bell = mix(p.bell * .3, p.bell, v);
  let prev = null;
  const reed = p.kind === 'reed';
  for (let i = 0; i < N; i++) {
    const t = i / sr, e = Math.exp(-t / tau) * .75 + Math.exp(-t / (tau * .22)) * .25;
    const att = Math.min(1, t / .0012);
    const x = amp * att * (e * Math.sin(w * i) + (reed ? .1 : .05) * Math.exp(-t / .05) * Math.sin(w * 6.27 * i));
    const u = reed ? 1 / (1.15 - Math.min(1.08, x)) : 1 / (1 + (x + off) * (x + off) * p.sharp);
    if (prev === null) prev = u;
    let y = (u - prev) / w; prev = u;
    if (f * p.bellR < sr * .45) y += bell * att * Math.exp(-t / p.bellT) * Math.sin(wb * i);
    L[i] = y;
  }
  for (const [kf, kt] of [[110, .03], [260, .018], [620, .01]]) partial(L, null, sr, kf, p.thump * mix(.3, 1, v), 0, kt, kt, 0, 0);
  return [L, null];
}

// Síntese FM em pares portadora/modulador.
function fm(m, v, sr, p, rand) {
  const f = hz(m), hi = Math.max(0, m - 36), sc = Math.pow(2, -hi / p.tauOct);
  const N = Math.ceil(Math.min(p.max, Math.max(...p.ops.map(o => o.d)) * sc * 5 + .2) * sr);
  const L = new Float32Array(N), R = p.wide ? new Float32Array(N) : null;
  p.ops.forEach((o, q) => {
    const det = Math.pow(2, (o.det || 0) / 1200), wc = TAU * f * o.c * det / sr, wm = TAU * f * o.m / sr;
    if (f * o.c > sr * .45) return;
    let idx = mix(o.i * (o.vs ?? .25), o.i, v);
    // segura o brilho no agudo para não gerar aliasing
    idx *= Math.min(1, Math.max(0, (sr * .45 - f * o.c) / (f * o.m) / (o.i + 1)));
    const a = o.a * mix(o.as ?? .7, 1, v), d = o.d * sc, id = o.id * Math.sqrt(sc);
    const gl = R ? (q % 2 ? .75 : 1) : 1, gr = q % 2 ? 1 : .75;
    for (let i = 0; i < N; i++) {
      const t = i / sr, y = a * Math.min(1, t / .0015) * Math.exp(-t / d) *
        Math.sin(wc * i + (idx * Math.exp(-t / id) + (o.is || 0) * idx) * Math.sin(wm * i));
      L[i] += y * gl; if (R) R[i] += y * gr;
    }
  });
  return [L, R];
}

// Barras, lâminas e sinos: lista de modos [razão, amplitude, decaimento].
function modal(m, v, sr, p, rand) {
  const f = hz(m), hi = Math.max(0, m - 36), sc = Math.pow(2, -hi / p.tauOct);
  const L = new Float32Array(Math.ceil(Math.min(p.max, p.modes[0][2] * sc * 5 + .2) * sr));
  p.modes.forEach(([r, a, d], i) => partial(L, null, sr, f * r, a * (i ? mix(.25, 1, v) : 1), 0, d * sc, d * sc, 0, 0));
  if (p.noise) burst(L, null, sr, p.noise * mix(.3, 1, v), p.noiseT || .004, rand);
  if (p.thump) partial(L, null, sr, 180, p.thump, 0, .02, .02, 0, 0);
  return [L, null];
}

const MODELS = { string, pickup, fm, modal };
onmessage = ({ data: { id, model, p, m, v, sr } }) => {
  const [L, R] = MODELS[model](m, v, sr, p, rng(m * 977 + 11));
  const N = L.length, fade = Math.min(N, Math.ceil(.15 * sr)), chans = R ? [L, R] : [L];
  for (const c of chans) for (let i = 0; i < 24; i++) c[i] *= i / 24;
  let e = 0; const w = Math.min(N, Math.ceil(.3 * sr));
  for (const c of chans) for (let i = 0; i < w; i++) e += c[i] * c[i];
  const g = .16 * Math.pow(261 / hz(m), .12) / Math.sqrt(e / (w * chans.length) + 1e-12);
  for (const c of chans) for (let i = 0; i < N; i++) c[i] *= g * (i > N - fade ? (N - i) / fade : 1);
  postMessage({ id, chans }, chans.map(c => c.buffer));
};
