// Verificação offline dos timbres gravados: afinação, volume, silêncio ao soltar e laço contínuo.
import { Engine } from './js/engine.js';
import { RECORDED } from './js/recorded.js';
import { PRESETS } from './js/presets.js';
const SR = 48000, off = { vol: .75, bright: .5, atk: 0, rel: .5, fxAmt: 0, drive: 0, delay: 0, rev: 0 };
const rms = (d, a, b) => { let s = 0; for (let i = a * SR | 0; i < (b * SR | 0); i++) s += d[i] * d[i]; return Math.sqrt(s / ((b - a) * SR)); };
async function render(p, notes, vel, hold, len) {
  const c = new OfflineAudioContext(2, SR * len, SR), e = new Engine(c, p.rec ? {} : null); e.master.gain.value = 1;
  const part = e.setPart(0, { ...p, trim: 1 }, off); await Promise.all(part.gens.map(g => g.bank?.promise)); if (part.gens.some(g => g.bank?.failed)) throw new Error('falhou');
  c.suspend(.1).then(() => { notes.forEach(n => e.noteOn(n, vel)); c.resume(); }); c.suspend(.1 + hold).then(() => { notes.forEach(n => e.noteOff(n)); c.resume(); });
  return (await c.startRendering()).getChannelData(0);
}
// desvio em cents: maior energia dos harmônicos 1, 2 e 4 em volta da frequência esperada
function cents(d, note, at) {
  const f = 440 * 2 ** ((note - 69) / 12), N = 36000, a = at * SR | 0, best = [-1, 0]; let m = 0; for (let n = 0; n < N; n++) m += d[a + n] / N;
  const mag = w => { const c = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (let n = 0; n < N; n++) { const s0 = (d[a + n] - m) * (.5 - .5 * Math.cos(2 * Math.PI * n / N)) + c * s1 - s2; s2 = s1; s1 = s0; } return Math.sqrt(s1 * s1 + s2 * s2 - c * s1 * s2); };
  for (let q = -80; q <= 80; q += 4) { const r = [1, 2, 4].reduce((s, h) => s + mag(2 * Math.PI * f * h * 2 ** (q / 1200) / SR), 0); if (r > best[0]) best.splice(0, 2, r, q); } return best[1];
}
export async function test(ids) {
  const grand = PRESETS.find(p => p.id === 'grand'), g = await render(grand, [60, 64, 67], .75, 2, 3), ref = rms(g, .1, 1.6), out = [];
  for (const id of ids) {
    const p = RECORDED.find(x => x.id === 'r-' + id); try {
      const bass = p.fam === 'lead', chord = bass ? [36] : [60, 64, 67], d = await render(p, chord, .75, 2, 4), L = ref / rms(d, .1, 1.6), org = p.gen[0].flat;
      let nan = d.some(Number.isNaN), pk = 0; d.forEach(x => pk = Math.max(pk, Math.abs(x)));
      const ct = []; for (const n of bass ? [36, 41, 48] : [45, 52, 60, 67, 74, 81]) ct.push(cents(await render(p, [n], .7, 1.2, 1.5), n, .25));
      const v = []; for (const x of [.25, .5, .9]) v.push(+(rms(await render(p, [60], x, .8, 1), .1, .8)).toFixed(3));
      const r = { id, nivel: +(L * (org ? .85 : 1)).toFixed(2), afinacao: ct.join(' '), forca: v.join(' '), solta: rms(d, 3.6, 4) < 2e-3, nan, inicio_ms: Math.round((d.findIndex(x => Math.abs(x) > pk * .05) / SR - .1) * 1000) };
      if (org || id === 'dxbrass') { const s = await render(p, [60], .8, 14, 14.2), w = []; for (let t = 1; t < 13.9; t += .1) w.push(rms(s, t, t + .1)); w.sort((a, b) => a - b); r.laco_dB = +(20 * Math.log10(w[0] / w[w.length >> 1])).toFixed(1); }
      out.push(r);
    } catch (e) { out.push({ id, erro: String(e) }); }
  }
  return out.map(o => JSON.stringify(o)).join('\n');
}
