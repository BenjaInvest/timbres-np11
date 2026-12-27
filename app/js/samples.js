// Transforma arquivos de áudio (.wav, .mp3...) em um timbre: acha a nota, corta o silêncio, cria o laço e distribui pelo teclado.
const MAX = 12; // segundos aproveitados de cada arquivo
const mono = b => { const o = new Float32Array(b.length), n = b.numberOfChannels; for (let c = 0; c < n; c++) { const d = b.getChannelData(c); for (let i = 0; i < o.length; i++) o[i] += d[i] / n; } return o; };
const rms = (x, a, b) => { a = Math.max(0, a | 0); b = Math.min(x.length, b | 0); let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };

// período por YIN em uma janela; devolve [frequência, confiança]
function yin(x, at, sr) {
  const W = 2048, T = Math.min(900, x.length - at - W - 1); if (T < 40) return [0, 0];
  const d = new Float32Array(T + 1); let sum = 0, t0 = 0, low = 1, lowT = 0; d[0] = 1;
  for (let t = 1; t <= T; t++) { let s = 0; for (let i = at; i < at + W; i++) { const q = x[i] - x[i + t]; s += q * q; } sum += s; d[t] = sum ? s * t / sum : 1; }
  for (let t = 8; t < T; t++) { if (d[t] < low) { low = d[t]; lowT = t; } if (!t0 && d[t] < .12 && d[t + 1] >= d[t]) t0 = t; }
  t0 ||= lowT; if (!t0) return [0, 0];
  // refina medindo vários períodos de uma vez
  const cor = L => { let s = 0, a = 0, b = 0; for (let i = at; i < at + W; i++) { s += x[i] * x[i + L]; a += x[i] ** 2; b += x[i + L] ** 2; } return s / Math.sqrt(a * b + 1e-20); };
  const peak = (c, r) => { let bl = 0, bv = -2; for (let l = Math.max(2, Math.floor(c - r)); l <= Math.min(T - 1, Math.ceil(c + r)); l++) { const v = cor(l); if (v > bv) { bv = v; bl = l; } } const a = cor(bl - 1), z = cor(bl + 1), q = a - 2 * bv + z; return bl + (q ? Math.max(-.5, Math.min(.5, .5 * (a - z) / q)) : 0); };
  let p = peak(t0, 1); for (let k = 2; k * p < T - 2; k *= 2) p = peak(k * p, Math.max(1, p * .08)) / k;
  return [sr / p, 1 - d[t0]];
}

// acorde: a “fundamental” encontrada quase não existe no som, a energia está só nos harmônicos altos
function hollow(x, at, sr, f) {
  const N = Math.min(8192, x.length - at), e = k => { const w = 2 * Math.PI * f * k / sr, c = 2 * Math.cos(w); let a = 0, b = 0; for (let i = 0; i < N; i++) { const v = x[at + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N)) + c * a - b; b = a; a = v; } return a * a + b * b - c * a * b; };
  let low = 0, all = 0; for (let k = 1; k <= 12 && f * k < sr / 2.2; k++) { const v = e(k); all += v; if (k < 4) low += v; } return low < all * .04;
}

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const fromName = n => { const m = [...n.replace(/\.[^.]+$/, '').matchAll(/(?:^|[^a-z0-9])([a-g])(#|♯|s|b)?(-?\d)(?![0-9a-z])/gi)].pop(); if (!m) return null; const v = PC[m[1].toLowerCase()] + (m[2] ? /b/i.test(m[2]) ? -1 : 1 : 0) + 12 * (+m[3] + 1); return v >= 12 && v <= 108 ? v : null; };

export function analyse(buf, name = '') {
  const x = mono(buf), sr = buf.sampleRate; let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v));
  if (pk < 1e-3) throw new Error(`${name} está em silêncio.`);
  const w = sr * .02 | 0, limit = Math.min(x.length, MAX * sr); let start = 0; while (Math.abs(x[start]) < pk * .015) start++; start = Math.max(0, start - (sr * .002 | 0));
  let end = Math.min(x.length, start + limit); while (end - w > start && rms(x, end - w, end) < pk * .003) end -= w;
  // nota: várias janelas depois do ataque, em meia taxa
  const h = new Float32Array((end - start) >> 1); for (let i = 0; i < h.length; i++) h[i] = (x[start + 2 * i] + x[start + 2 * i + 1]) / 2;
  const votes = new Map(), len = h.length / (sr / 2); let n = 0;
  for (const f of [.08, .16, .3, .45, .6]) {
    const at = Math.min(h.length - 2990, Math.max(0, f * Math.min(len, 3) * sr / 2)) | 0; if (at < 0 || rms(h, at, at + 2048) < pk * .01) continue;
    const [hz, c] = yin(h, at, sr / 2); if (hz < 25 || hz > 2600) continue; const m = 69 + 12 * Math.log2(hz / 440), k = Math.round(m), v = votes.get(k) || { c: 0, m: 0 }; v.c += c; v.m += m * c; votes.set(k, v); n++;
  }
  const best = [...votes].sort((a, b) => b[1].c - a[1].c)[0], conf = best ? best[1].c / Math.max(n, 1) : 0, hint = fromName(name);
  const at0 = Math.max(0, Math.min(h.length - 8192, len * .1 * sr / 2)) | 0, sure = conf > .5 && !hollow(h, at0, sr / 2, 440 * 2 ** ((best[1].m / best[1].c - 69) / 12)), note = sure ? best[0] : hint ?? best?.[0] ?? 60;
  const dur = (end - start) / sr, a = rms(x, start + dur * sr * .2, start + dur * sr * .35), b = rms(x, start + dur * sr * .6, start + dur * sr * .75);
  return { start, end, note: Math.max(12, Math.min(108, note)), conf, cents: sure ? Math.round((best[1].m / best[1].c - best[0]) * 100) : 0, sure: sure || hint !== null, hold: dur > .35 && b > a * .88, dur };
}

function findLoop(x, a, b, sr) { // fim onde o som ainda está firme; começo no ponto mais parecido com o fim
  const w = sr * .03 | 0, ref = rms(x, a + (b - a) * .2, a + (b - a) * .5); let e = b - w; while (e > a + (b - a) * .4 && rms(x, e - w, e) < ref * .6) e -= w;
  const N = Math.min(sr * .03, (e - a) * .15) | 0, from = a + (e - a) * .25 | 0, to = e - Math.max(N * 2, (e - a) * .25) | 0; if (N < 32 || to <= from) return null;
  const cor = s => { let p = 0, q = 0, r = 0; for (let i = 0; i < N; i += 3) { const u = x[s - N + i], v = x[e - N + i]; p += u * v; q += u * u; r += v * v; } return p / Math.sqrt(q * r + 1e-20) - Math.abs(Math.log(Math.sqrt((q + 1e-12) / (r + 1e-12)))) * .3; };
  let s = from, best = -9; const step = Math.max(2, sr / 12000 | 0); for (let i = from; i < to; i += step) { const c = cor(i); if (c > best) { best = c; s = i; } }
  for (let i = s - step, c0 = s; i <= c0 + step; i++) { const c = cor(i); if (c > best) { best = c; s = i; } }
  return { s, e, N, best };
}

// items: [{ buf, note, cents, hold }] → zonas no formato do motor .sf2
export function buildZones(ctx, items) {
  const list = items.map(i => ({ ...i, ...(({ start, end }) => ({ start, end }))(analyse(i.buf)) })).sort((a, b) => a.note - b.note);
  return list.map((z, i) => {
    const sr = z.buf.sampleRate, x = mono(z.buf), L = z.hold ? findLoop(x, z.start, z.end, sr) : null, end = L ? L.e : z.end, n = end - z.start + 1;
    const out = ctx.createBuffer(Math.min(2, z.buf.numberOfChannels), n, sr), fade = Math.min(sr * .01, n / 4) | 0;
    let loud = 0, pk = 0; for (let p = z.start; p < Math.min(end, z.start + sr); p += sr * .05) loud = Math.max(loud, rms(x, p, p + sr * .1)); for (let p = z.start; p < end; p++) pk = Math.max(pk, Math.abs(x[p]));
    for (let c = 0; c < out.numberOfChannels; c++) {
      const s = z.buf.getChannelData(c), d = out.getChannelData(c); for (let k = 0; k < n; k++) d[k] = s[z.start + k] || 0;
      if (L) for (let k = 0; k < L.N; k++) { const m = (k + 1) / L.N; d[n - 1 - L.N + k] = s[L.e - L.N + k] * (1 - m) + s[L.s - L.N + k] * m; }
      else for (let k = 0; k < fade; k++) d[n - 1 - k] *= k / fade;
    }
    if (L) for (let c = 0; c < out.numberOfChannels; c++) out.getChannelData(c)[n - 1] = z.buf.getChannelData(c)[L.s];
    return { lo: i ? Math.floor((list[i - 1].note + z.note) / 2) + 1 : 0, hi: list[i + 1] ? Math.floor((z.note + list[i + 1].note) / 2) : 127, vlo: 0, vhi: 127, buf: out, root: z.note, tune: -z.cents, scale: 1,
      loop: !!L, ls: L ? (L.s - z.start) / sr : 0, le: L ? (L.e - z.start) / sr : 0, a: .001, h: 0, d: 1, s: 1, r: z.hold ? .15 : .3, g: Math.min(.27 / loud, .9 / pk), pan: 0, fc: 13500 };
  });
}
