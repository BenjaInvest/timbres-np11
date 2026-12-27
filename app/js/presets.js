// Timbres de fábrica. Todos são síntese própria; "ref" indica o som que inspirou.
const GRAND = { tau: 5.5, tauOct: 17, slow: .22, slowT: 3, max: 8, B: 1, soft: 850, hard: 3300, track: .55, slope: .55, pos: .122, fill: .12, low: 95, rough: .55, damp: .35, air: 1.5e-7, det: .45, knock: .3, noise: .012 };
const PLUCK = { ...GRAND, slow: 0, slowT: 1, knock: 0, det: 0, rough: .15, mono: true, low: 50, fill: .03 };
const TINE = { kind: 'tine', tau: 3.6, tauOct: 24, max: 7, aSoft: .3, aHard: 1.25, off: .42, sharp: 1.5, bell: .055, bellR: 7.1, bellT: .28, thump: .05 };
const smp = (model, p, x) => ({ t: 'smp', model, p, ...x });
const sub = x => ({ t: 'sub', ...x });
const organ = x => ({ t: 'organ', ...x });
const saws = (n, spread, g = 1, o = 0) => Array.from({ length: n }, (_, i) => {
  const k = n > 1 ? i / (n - 1) * 2 - 1 : 0;
  return { w: 'sawtooth', d: k * spread + (i % 2 ? 1.3 : 0), o, g: g / Math.sqrt(n), pan: (i % 2 ? 1 : -1) * Math.abs(k) * .8 };
});

export const FAMILIES = [
  { id: 'piano', name: 'Pianos' }, { id: 'ep', name: 'Elétricos' }, { id: 'organ', name: 'Órgãos' },
  { id: 'strings', name: 'Cordas e coros' }, { id: 'pad', name: 'Pads' }, { id: 'lead', name: 'Solos e baixos' },
  { id: 'pluck', name: 'Sinos e dedilhados' }, { id: 'mine', name: 'Importados' }];

const P = (id, fam, name, brand, ref, gen, fx = {}) => ({ id, fam, name, brand, ref, gen: [].concat(gen), fx });
// fx: bright .5 = neutro · mod = tipo de efeito · fxAmt · drive · delay · rev · room · atk/rel (s)

export const PRESETS = [
  P('grand', 'piano', 'Piano de concerto', 'Yamaha', 'cauda brilhante, série C', smp('string', { ...GRAND, hard: 4000, soft: 1050 }), { rev: .22 }),
  P('warm', 'piano', 'Piano quente', 'Nord', 'cauda alemão, redondo', smp('string', { ...GRAND, hard: 2300, soft: 600, slope: .7, tau: 6 }), { rev: .26 }),
  P('felt', 'piano', 'Piano com feltro', 'Nord', 'armário com surdina', smp('string', { ...GRAND, hard: 900, soft: 330, tau: 3.4, knock: .6, noise: .03, noiseT: .012, det: .9, slope: .8 }), { rev: .34 }),
  P('house', 'piano', 'Piano house', 'Korg', 'M1, Piano 16', smp('string', { ...GRAND, hard: 7000, soft: 3000, slope: .35, tau: 2.6, slow: .1, det: .2, knock: .15, rough: .8, fill: .3 }), { rev: .16, bright: .62 }),
  P('cp80', 'piano', 'Cauda elétrico', 'Yamaha', 'CP-80', smp('string', { ...GRAND, mono: true, hard: 4600, soft: 1500, slope: .3, B: 3.2, pick: .21, tau: 4, slow: .12, knock: .1, det: .7, low: 140 }), { rev: .18, mod: 'chorus', fxAmt: .4 }),
  P('honky', 'piano', 'Piano de saloon', 'Yamaha', 'armário desafinado', smp('string', { ...GRAND, hard: 4200, soft: 1700, det: 7, tau: 3 }), { rev: .15 }),
  P('pianostr', 'piano', 'Piano com cordas', 'Korg', 'combinação Triton', [smp('string', { ...GRAND, hard: 3200, soft: 900 }), sub({ g: .35, osc: saws(4, 11), f: { cut: 1700, q: .4 }, a: { a: .5, d: 1, s: .9, r: .9 } })], { rev: .36 }),

  P('tine', 'ep', 'Tine 73', 'Nord', 'Rhodes Mark I', smp('pickup', TINE), { rev: .14, mod: 'trem', fxAmt: 0 }),
  P('suitcase', 'ep', 'Tine com trêmolo', 'Nord', 'Rhodes Suitcase, estéreo', smp('pickup', { ...TINE, off: .32, bell: .035 }), { rev: .16, mod: 'trem', fxAmt: .6, rate: 4.6 }),
  P('dyno', 'ep', 'Tine brilhante', 'Korg', 'Rhodes Dyno, anos 80', smp('pickup', { ...TINE, bell: .16, bellT: .45, aHard: 1.4, off: .55 }), { rev: .2, mod: 'chorus', fxAmt: .6, bright: .68 }),
  P('phase', 'ep', 'Tine com phaser', 'Korg', 'Rhodes e Small Stone', smp('pickup', TINE), { rev: .14, mod: 'phaser', fxAmt: .65 }),
  P('reed', 'ep', 'Palheta 200', 'Nord', 'Wurlitzer 200A', smp('pickup', { ...TINE, kind: 'reed', tau: 1.9, aSoft: .3, aHard: .86, bell: .012, bellT: .1, thump: .08 }), { rev: .12, mod: 'trem', fxAmt: .35, rate: 5.6, drive: .12 }),
  P('dx', 'ep', 'Piano FM', 'Yamaha', 'DX7, E.Piano 1', smp('fm', { tauOct: 26, max: 7, wide: true, ops: [{ c: 1, m: 14, i: .75, id: .12, d: 2.2, a: .55, vs: .2, det: 2 }, { c: 1, m: 1, i: 1.5, id: 1.1, d: 3, a: .8, vs: .25, is: .1, det: -2 }, { c: 1, m: 1, i: .7, id: 1.6, d: 2.6, a: .4, det: 4 }] }), { rev: .24, mod: 'chorus', fxAmt: .45 }),
  P('dxballad', 'ep', 'Balada FM', 'Yamaha', 'DX7 com pad', [smp('fm', { tauOct: 26, max: 7, wide: true, ops: [{ c: 1, m: 14, i: .9, id: .2, d: 2.6, a: .5, vs: .2, det: 3 }, { c: 1, m: 1, i: 1.2, id: 1.4, d: 3.2, a: .8, det: -3 }, { c: 2, m: 2, i: .5, id: 1, d: 2, a: .2 }] }), sub({ g: .28, osc: saws(4, 13), f: { cut: 1100, q: .3 }, a: { a: .6, d: 1, s: .85, r: 1.1 } })], { rev: .4, mod: 'chorus', fxAmt: .5 }),
  P('clav', 'ep', 'Clavinete', 'Nord', 'Hohner D6', smp('string', { ...PLUCK, hard: 6500, soft: 2600, slope: .35, pos: .08, pick: .17, tau: 1.8, tauOct: 26, max: 4, noise: .05 }), { rev: .06, bright: .6, relBase: .03 }),
  P('clavwah', 'ep', 'Clavinete com wah', 'Nord', 'D6 e auto-wah', smp('string', { ...PLUCK, hard: 7500, soft: 3200, slope: .3, pos: .08, pick: .11, tau: 1.8, tauOct: 26, max: 4, noise: .05 }), { rev: .06, mod: 'wah', fxAmt: .75, drive: .15, relBase: .03 }),

  P('jazz', 'organ', 'Órgão jazz', 'Nord', 'Hammond B-3, 888', organ({ bars: [8, 8, 8, 0, 0, 0, 0, 0, 0], perc: { h: 6, d: .22, g: .55 }, click: .5 }), { rev: .14, mod: 'rotary', fxAmt: .7, drive: .12 }),
  P('gospel', 'organ', 'Órgão gospel', 'Nord', 'B-3 cheio, Leslie 122', organ({ bars: [8, 8, 8, 6, 4, 4, 5, 6, 8], click: .4 }), { rev: .24, mod: 'rotary', fxAmt: .85, drive: .22, fast: true }),
  P('rockorgan', 'organ', 'Órgão rock', 'Nord', 'B-3 saturado', organ({ bars: [8, 8, 8, 8, 0, 0, 0, 0, 4], perc: { h: 4, d: .3, g: .4 }, click: .6 }), { rev: .12, mod: 'rotary', fxAmt: .75, drive: .7 }),
  P('ballad', 'organ', 'Órgão suave', 'Korg', 'CX-3, louvor', organ({ bars: [8, 4, 8, 3, 0, 2, 0, 0, 2], click: .15 }), { rev: .34, mod: 'rotary', fxAmt: .6 }),
  P('combo', 'organ', 'Órgão combo', 'Nord', 'Vox Continental', organ({ bars: [5, 0, 8, 8, 3, 7, 2, 3, 4], wave: 'reed', click: .2 }), { rev: .12, vib: 6.5, vibD: 9, bright: .6 }),
  P('m1organ', 'organ', 'Órgão house', 'Korg', 'M1, Organ 2', smp('fm', { tauOct: 60, max: 3, ops: [{ c: .5, m: .5, i: .8, id: .3, d: 1.6, a: .8, vs: .7 }, { c: 1, m: 3, i: 1.3, id: .09, d: 1.1, a: .7, vs: .6 }, { c: 3, m: 1, i: .4, id: .1, d: .2, a: .35, vs: .6 }] }), { rev: .1, drive: .15, relBase: .04 }),
  P('pipe', 'organ', 'Órgão de tubos', 'Yamaha', 'igreja, registro cheio', [organ({ bars: [6, 2, 8, 7, 4, 6, 2, 3, 5], a: .05, r: .18, click: 0 }), organ({ g: .45, bars: [0, 0, 8, 5, 5, 4, 0, 3, 3], wave: 'reed', det: 5, a: .07, r: .2, click: 0 })], { rev: .7, room: 'church' }),
  P('accordion', 'organ', 'Sanfona', 'Roland', 'acordeão, registro musette', sub({ osc: [{ w: 'reed', d: -7, g: .6, pan: -.3 }, { w: 'reed', d: 8, g: .6, pan: .3 }, { w: 'reed', o: -12, d: 0, g: .35 }], f: { cut: 3600, q: .3, vel: 900 }, a: { a: .035, d: .2, s: .95, r: .07 } }), { rev: .16 }),

  P('strings', 'strings', 'Cordas de orquestra', 'Korg', 'Triton, seção completa', sub({ osc: [...saws(5, 14), { w: 'sawtooth', o: 12, d: 4, g: .13 }], f: { cut: 2300, q: .3, vel: 1300, env: 500, a: .3, d: 1, s: .7 }, a: { a: .16, d: .8, s: .9, r: .45 }, vib: { r: 5.2, d: 5, w: .35 } }), { rev: .42, mod: 'ensemble', fxAmt: .4 }),
  P('slowstr', 'strings', 'Cordas lentas', 'Yamaha', 'Motif, legato', sub({ osc: saws(5, 17), f: { cut: 1300, q: .3, vel: 900, env: 900, a: 1.2, d: 2, s: .8 }, a: { a: .75, d: 1, s: .95, r: 1.2 } }), { rev: .5, mod: 'ensemble', fxAmt: .5 }),
  P('solina', 'strings', 'Cordas analógicas', 'Nord', 'Solina, anos 70', sub({ osc: [{ w: 'sawtooth', g: .6 }, { w: 'sawtooth', o: 12, g: .5 }], f: { cut: 5200, q: .2 }, a: { a: .07, d: .3, s: 1, r: .5 } }), { rev: .26, mod: 'ensemble', fxAmt: 1 }),
  P('tape', 'strings', 'Flautas de fita', 'Nord', 'Mellotron', sub({ osc: [{ w: 'triangle', g: .9 }, { w: 'triangle', o: 12, d: 5, g: .22 }, { w: 'reed', d: -6, g: .1 }], noise: .035, f: { cut: 2200, q: .5 }, a: { a: .05, d: .4, s: .85, r: .14 }, vib: { r: 5.4, d: 11, w: .1 } }), { rev: .3, bright: .45 }),
  P('choir', 'strings', 'Coro "ah"', 'Korg', 'M1 e Triton, vozes mistas', sub({ osc: saws(5, 16), noise: .03, f: { cut: 4200, q: .2 }, a: { a: .22, d: .6, s: .95, r: .6 }, vib: { r: 5, d: 9, w: .4 } }), { rev: .5, formant: 'ah', mod: 'ensemble', fxAmt: .35 }),
  P('choiroo', 'strings', 'Coro "uh"', 'Roland', 'vozes suaves', sub({ osc: saws(5, 13), noise: .05, f: { cut: 1800, q: .2 }, a: { a: .35, d: .6, s: .95, r: .8 }, vib: { r: 4.8, d: 8, w: .5 } }), { rev: .55, formant: 'oo', mod: 'ensemble', fxAmt: .35 }),
  P('brass', 'strings', 'Metais', 'Korg', 'Triton, naipe', sub({ osc: saws(4, 9), f: { cut: 700, q: .8, vel: 1800, env: 2300, a: .05, d: .5, s: .55 }, a: { a: .035, d: .4, s: .9, r: .14 } }), { rev: .24 }),

  P('juno', 'pad', 'Pad analógico', 'Roland', 'Juno-60 com chorus', sub({ osc: [{ w: 'sawtooth', g: .6 }, { w: 'pulse', d: 3, g: .5 }, { w: 'square', o: -12, g: .3 }], f: { cut: 900, q: 1.2, env: 1300, a: .7, d: 1.6, s: .5, p4: 1 }, a: { a: .4, d: 1, s: .9, r: 1.1 } }), { rev: .4, mod: 'chorus', fxAmt: .85 }),
  P('fantasia', 'pad', 'Fantasia digital', 'Roland', 'D-50', [smp('fm', { tauOct: 34, max: 5, ops: [{ c: 1, m: 3.5, i: 1.6, id: .5, d: 1.6, a: .5, vs: .4 }, { c: 4, m: 5.01, i: .8, id: .4, d: .9, a: .25 }] }, { g: .7 }), sub({ g: .6, osc: saws(4, 15), f: { cut: 1500, q: .5 }, a: { a: .45, d: 1, s: .85, r: 1.3 } })], { rev: .5, mod: 'chorus', fxAmt: .6 }),
  P('universe', 'pad', 'Universo', 'Korg', 'M1, coro e sinos', [sub({ osc: saws(4, 18), noise: .06, f: { cut: 2600, q: .3 }, a: { a: .9, d: 1, s: .95, r: 1.8 } }), smp('modal', { tauOct: 40, max: 6, modes: [[1, .5, 1.6], [2.76, .35, 1.1], [5.4, .2, .7], [8.9, .1, .4]] }, { g: .3, o: 12 })], { rev: .65, formant: 'ah', formantMix: .6, mod: 'ensemble', fxAmt: .6 }),
  P('wave', 'pad', 'Pad em movimento', 'Korg', 'Wavestation', sub({ osc: [{ w: 'pulse', d: -8, g: .5, pan: -.6 }, { w: 'glass', d: 8, g: .6, pan: .6 }, { w: 'sawtooth', o: -12, g: .25 }], f: { cut: 1300, q: 3, lfo: { r: .28, d: 1500 } }, a: { a: .6, d: 1, s: .9, r: 1.6 } }), { rev: .5, delay: .28, mod: 'phaser', fxAmt: .5 }),
  P('supersaw', 'pad', 'Supersaw', 'Roland', 'JP-8000, trance', sub({ osc: saws(7, 24), f: { cut: 5200, q: .4, vel: 900 }, a: { a: .012, d: .5, s: .85, r: .35 } }), { rev: .34, delay: .24 }),
  P('sweep', 'pad', 'Varredura', 'Nord', 'Prophet-5', sub({ osc: saws(3, 9), f: { cut: 320, q: 5, env: 3900, a: 1.7, d: 2.6, s: .35, p4: 1 }, a: { a: .3, d: 1, s: .95, r: 1.5 } }), { rev: .45, delay: .15, mod: 'chorus', fxAmt: .4 }),
  P('worship', 'pad', 'Pad de louvor', 'Nord', 'ambiente quente', sub({ osc: [...saws(4, 10, .8), { w: 'triangle', o: -12, g: .5 }, { w: 'triangle', o: 12, d: 5, g: .22 }], f: { cut: 650, q: .3, vel: 700 }, a: { a: 1.2, d: 1, s: 1, r: 2.6 } }), { rev: .75, room: 'church', mod: 'ensemble', fxAmt: .5 }),
  P('cs80', 'pad', 'Metal épico', 'Yamaha', 'CS-80, Blade Runner', sub({ osc: saws(3, 8), f: { cut: 420, q: 1.6, vel: 1500, env: 2700, a: .28, d: 1.4, s: .5, p4: 1 }, a: { a: .1, d: 1, s: .9, r: 1.3 }, vib: { r: 5, d: 9, w: .6 } }), { rev: .65, room: 'church', delay: .14 }),
  P('jump', 'pad', 'Metais de sintetizador', 'Roland', 'OB-Xa, anos 80', sub({ osc: [...saws(4, 12)], f: { cut: 1700, q: .8, vel: 1200, env: 1100, a: .01, d: .35, s: .5 }, a: { a: .008, d: .4, s: .9, r: .16 } }), { rev: .24, mod: 'chorus', fxAmt: .35 }),

  P('mini', 'lead', 'Solo monofônico', 'Nord', 'Minimoog', sub({ mono: true, glide: .06, osc: [{ w: 'sawtooth', g: .6 }, { w: 'sawtooth', d: 7, g: .6 }, { w: 'square', o: -12, g: .35 }], f: { cut: 1100, q: 3, env: 2400, a: .01, d: .6, s: .45, p4: 1 }, a: { a: .006, d: .3, s: .9, r: .12 }, vib: { r: 5.6, d: 12, w: .5 } }), { rev: .16, delay: .24, drive: .18 }),
  P('square', 'lead', 'Solo quadrado', 'Korg', 'portamento, anos 2000', sub({ mono: true, glide: .05, osc: [{ w: 'square', g: .55 }, { w: 'square', d: 6, g: .35 }], f: { cut: 3200, q: 1 }, a: { a: .006, d: .2, s: .95, r: .1 }, vib: { r: 5.5, d: 14, w: .4 } }), { rev: .18, delay: .28 }),
  P('whistle', 'lead', 'Solo assobio', 'Yamaha', 'senoidal, fusion', sub({ mono: true, glide: .07, osc: [{ w: 'triangle', g: 1 }, { w: 'sine', o: 12, g: .15 }], f: { cut: 4000, q: .3 }, a: { a: .02, d: .2, s: .95, r: .12 }, vib: { r: 5.4, d: 18, w: .3 } }), { rev: .28, delay: .26 }),
  P('flute', 'lead', 'Flauta', 'Yamaha', 'transversal', sub({ osc: [{ w: 'flute', g: 1 }], noise: .05, f: { cut: 3200, q: .3, vel: 1200 }, a: { a: .06, d: .2, s: .95, r: .1 }, vib: { r: 5, d: 9, w: .45 } }), { rev: .32 }),
  P('moogbass', 'lead', 'Baixo analógico', 'Nord', 'Minimoog', sub({ mono: true, glide: .02, osc: [{ w: 'sawtooth', o: -12, g: .7 }, { w: 'square', o: -12, d: 6, g: .5 }, { w: 'sine', o: -24, g: .4 }], f: { cut: 260, q: 2.5, vel: 900, env: 2300, a: .004, d: .28, s: .2, p4: 1 }, a: { a: .004, d: .5, s: .8, r: .09 } }), { rev: .02, drive: .2 }),
  P('fmbass', 'lead', 'Baixo FM', 'Yamaha', 'DX7, slap', smp('fm', { tauOct: 30, max: 3, ops: [{ c: .5, m: .5, i: 2.4, id: .16, d: 1.3, a: 1, vs: .35, is: .15 }, { c: 1, m: 2.5, i: 1.4, id: .04, d: .22, a: .4 }] }), { rev: .04, relBase: .05 }),
  P('finger', 'lead', 'Baixo elétrico', 'Korg', 'dedo, uma oitava abaixo', smp('string', { ...PLUCK, hard: 1600, soft: 650, slope: .5, pos: .22, pick: .13, tau: 2.6, tauOct: 24, max: 5, noise: .012, knock: .1 }, { o: -12 }), { rev: .03, drive: .1, relBase: .06 }),
  P('acid', 'lead', 'Baixo ácido', 'Korg', 'MS-20', sub({ mono: true, glide: .04, osc: [{ w: 'sawtooth', o: -12, g: .9 }], f: { cut: 300, q: 13, vel: 1200, env: 3200, a: .003, d: .22, s: .1 }, a: { a: .003, d: .4, s: .75, r: .06 } }), { rev: .06, drive: .45, delay: .1 }),

  P('vibes', 'pluck', 'Vibrafone', 'Nord', 'com motor', smp('modal', { tauOct: 30, max: 7, modes: [[1, 1, 3.2], [4, .22, .8], [10.1, .06, .15]], noise: .01 }), { rev: .28, mod: 'trem', fxAmt: .4, rate: 5 }),
  P('marimba', 'pluck', 'Marimba', 'Yamaha', 'madeira grave', smp('modal', { tauOct: 22, max: 2, modes: [[1, 1, .55], [3.93, .3, .12], [9.6, .12, .04]], noise: .02, thump: .12 }), { rev: .26 }),
  P('celesta', 'pluck', 'Celesta', 'Yamaha', 'orquestral', smp('modal', { tauOct: 30, max: 4, modes: [[1, 1, 1.5], [2, .16, .8], [4.1, .2, .4], [6.9, .08, .15]], noise: .01 }, { o: 12 }), { rev: .36 }),
  P('musicbox', 'pluck', 'Caixinha de música', 'Roland', 'para o quarto do bebê', smp('modal', { tauOct: 40, max: 4, modes: [[1, .9, 1.6], [3.01, .22, .6], [6.27, .3, .35], [11.2, .08, .12]], noise: .03 }, { o: 12 }), { rev: .4 }),
  P('kalimba', 'pluck', 'Kalimba', 'Korg', 'lamelas', smp('modal', { tauOct: 26, max: 3, modes: [[1, 1, 1], [5.6, .16, .1], [8.2, .08, .05]], noise: .03, thump: .2 }), { rev: .3 }),
  P('bell', 'pluck', 'Sinos FM', 'Yamaha', 'DX7, Tubular', smp('fm', { tauOct: 40, max: 8, wide: true, ops: [{ c: 1, m: 3.5, i: 2.2, id: 1.6, d: 2.6, a: .6, vs: .4 }, { c: 2, m: 7.03, i: 1.1, id: .8, d: 1.8, a: .3, det: 4 }] }), { rev: .48, delay: .1 }),
  P('harpsi', 'pluck', 'Cravo', 'Yamaha', 'barroco, dois registros', smp('string', { ...PLUCK, hard: 6500, soft: 6000, slope: .2, pos: .11, tau: 2.6, tauOct: 24, max: 5, noise: .03, courses: [{ r: 1, g: 1 }, { r: 2.002, g: .5 }] }), { rev: .26, relBase: .07 }),
  P('nylon', 'pluck', 'Violão de náilon', 'Korg', 'Triton', smp('string', { ...PLUCK, hard: 2600, soft: 1200, slope: .85, pos: .19, tau: 2.2, tauOct: 24, max: 5, knock: .22, noise: .012, low: 110 }), { rev: .22 }),
  P('harp', 'pluck', 'Harpa', 'Roland', 'concerto', smp('string', { ...PLUCK, hard: 1700, soft: 800, slope: .9, pos: .42, fill: .1, tau: 3.6, tauOct: 22, max: 6, noise: .006 }), { rev: .42, relBase: .8 }),
  P('pizz', 'pluck', 'Pizzicato', 'Korg', 'cordas de orquestra', smp('string', { ...PLUCK, mono: false, hard: 1900, soft: 900, slope: .75, pos: .2, tau: .34, tauOct: 30, max: 1.6, det: 6, knock: .25, noise: .01 }), { rev: .4 }),
];
