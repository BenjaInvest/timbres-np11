// Leitor de SoundFont 2 (.sf2): devolve a lista de timbres e as zonas de cada um.
const G = { startOff: 0, endOff: 1, lStart: 2, lEnd: 3, startC: 4, fc: 8, endC: 12, pan: 17, atk: 34, hold: 35, dec: 36, sus: 37, rel: 38, inst: 41, key: 43, vel: 44, lStartC: 45, att: 48, lEndC: 50, coarse: 51, fine: 52, sample: 53, modes: 54, scale: 56, root: 58 };
const SUM = new Set([G.fc, G.pan, G.atk, G.hold, G.dec, G.sus, G.rel, G.att, G.coarse, G.fine]);
const tc = v => Math.pow(2, v / 1200);

export function parseSF2(ab) {
  const d = new DataView(ab), u8 = new Uint8Array(ab);
  const tag = o => String.fromCharCode(...u8.subarray(o, o + 4));
  const text = (o, n) => { let s = ''; for (let i = 0; i < n && u8[o + i]; i++) s += String.fromCharCode(u8[o + i]); return s.trim(); };
  if (ab.byteLength < 12 || tag(0) !== 'RIFF' || tag(8) !== 'sfbk') throw new Error('Este arquivo não é um SoundFont .sf2 válido.');
  const ck = {};
  const walk = (o, end) => { while (o + 8 <= end) {
    const id = tag(o), n = d.getUint32(o + 4, true);
    if (id === 'LIST') walk(o + 12, Math.min(end, o + 8 + n)); else ck[id] = { o: o + 8, n };
    o += 8 + n + (n & 1); } };
  walk(12, ab.byteLength);
  for (const k of ['smpl', 'phdr', 'pbag', 'pgen', 'inst', 'ibag', 'igen', 'shdr']) if (!ck[k]) throw new Error('O SoundFont está incompleto. Baixe o arquivo de novo.');
  const u16 = o => d.getUint16(o, true), i16 = o => d.getInt16(o, true), u32 = o => d.getUint32(o, true);
  const shdr = i => { const o = ck.shdr.o + i * 46; return { start: u32(o + 20), end: u32(o + 24), ls: u32(o + 28), le: u32(o + 32), sr: u32(o + 36), root: u8[o + 40], corr: d.getInt8(o + 41), link: u16(o + 42), type: u16(o + 44) }; };
  if (ck.shdr.n >= 92 && shdr(0).type & 0x10) throw new Error('Este SoundFont é comprimido (.sf3). Use a versão .sf2.');
  const zones = (bag, gen, a, b, end) => { // zona global + zonas
    let glob = {}; const out = [];
    for (let i = a; i < b; i++) {
      const g0 = u16(ck[bag].o + i * 4), g1 = u16(ck[bag].o + i * 4 + 4), z = {};
      for (let g = g0; g < g1; g++) { const o = ck[gen].o + g * 4, op = u16(o); z[op] = op === G.key || op === G.vel ? [u8[o + 2], u8[o + 3]] : op === G.inst || op === G.sample ? u16(o + 2) : i16(o + 2); }
      if (z[end] === undefined) { if (i === a) glob = z; } else out.push({ ...glob, ...z });
    }
    return out;
  };
  const presets = [];
  for (let i = 0; i < ck.phdr.n / 38 - 1; i++) {
    const o = ck.phdr.o + i * 38;
    presets.push({ name: text(o, 20) || 'Sem nome', prog: u16(o + 20), bank: u16(o + 22), a: u16(o + 24), b: u16(o + 62) });
  }
  presets.sort((x, y) => x.bank - y.bank || x.prog - y.prog);
  const data = ck.smpl;
  return {
    presets,
    load(ctx, p) {
      const cache = new Map(), res = [];
      for (const pz of zones('pbag', 'pgen', p.a, p.b, G.inst)) {
        const io = ck.inst.o + pz[G.inst] * 22;
        for (const iz of zones('ibag', 'igen', u16(io + 20), u16(io + 42), G.sample)) {
          const v = (k, def) => (iz[k] ?? def) + (SUM.has(k) ? pz[k] ?? 0 : 0);
          const pk = pz[G.key] || [0, 127], ik = iz[G.key] || [0, 127], pv = pz[G.vel] || [0, 127], iv = iz[G.vel] || [0, 127];
          const lo = Math.max(pk[0], ik[0]), hi = Math.min(pk[1], ik[1]), vlo = Math.max(pv[0], iv[0]), vhi = Math.min(pv[1], iv[1]);
          if (lo > hi || vlo > vhi) continue;
          const s = shdr(iz[G.sample]); if (s.type & 0x8000 || s.sr < 400) continue;
          const start = s.start + (iz[G.startOff] || 0) + 32768 * (iz[G.startC] || 0), end = s.end + (iz[G.endOff] || 0) + 32768 * (iz[G.endC] || 0);
          const n = Math.min(end, data.n / 2) - start; if (n < 8) continue;
          const key = start + ':' + n;
          let buf = cache.get(key);
          if (!buf) { buf = ctx.createBuffer(1, n, Math.min(96000, Math.max(8000, s.sr))); const c = buf.getChannelData(0); for (let k = 0; k < n; k++) c[k] = i16(data.o + (start + k) * 2) / 32768; cache.set(key, buf); }
          const mode = (iz[G.modes] || 0) & 3;
          res.push({ lo, hi, vlo, vhi, buf, root: iz[G.root] >= 0 && iz[G.root] < 128 ? iz[G.root] : s.root < 128 ? s.root : 60,
            tune: v(G.coarse, 0) * 100 + v(G.fine, 0) + s.corr, scale: (iz[G.scale] ?? 100) / 100,
            loop: mode === 1 || mode === 3, ls: (s.ls + (iz[G.lStart] || 0) + 32768 * (iz[G.lStartC] || 0) - start) / buf.sampleRate, le: (s.le + (iz[G.lEnd] || 0) + 32768 * (iz[G.lEndC] || 0) - start) / buf.sampleRate,
            a: tc(v(G.atk, -12000)), h: tc(v(G.hold, -12000)), d: tc(v(G.dec, -12000)), s: Math.pow(10, -Math.min(1000, Math.max(0, v(G.sus, 0))) / 200), r: tc(v(G.rel, -12000)),
            g: Math.pow(10, -Math.max(0, v(G.att, 0)) * .4 / 200), pan: Math.max(-1, Math.min(1, v(G.pan, 0) / 500)), fc: v(G.fc, 13500) });
        }
      }
      if (!res.length) throw new Error('Este timbre não tem amostras utilizáveis.');
      return res;
    },
  };
}
