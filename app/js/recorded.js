// Timbres gravados: marca e modelo do instrumento, autor e licença de cada gravação.
// Os arquivos ficam em sons/ e são baixados na primeira vez que o timbre é aberto.
const V = 'https://github.com/sgossner/VCSL', F = 'https://freepats.zenvoid.org/', SFZ = 'https://github.com/sfzinstruments/';
const VCSL = ['Versilian Studios (VCSL)', 'CC0', V], FP = (page, who = 'FreePats') => [who, 'CC0', F + page];
const GREG = ['Greg Sullivan', 'CC BY 3.0', SFZ + 'GregSullivan.E-Pianos'];
const SSS = page => ['Soundsource Studios', 'CC BY-SA 4.0', 'https://www.polyphone.io/en/soundfonts/synthesizers/' + page];
const R = (id, fam, brand, model, ref, [author, lic, url], fx = {}, g = {}) =>
  ({ id: 'r-' + id, fam, name: `${brand} ${model}`, brand, ref, rec: { file: id, author, lic, url }, gen: [{ t: 'rec', file: id, rel: .25, ...g }], fx: { rev: .16, ...fx } });

export const RECORDED = [
  R('c5', 'piano', 'Yamaha', 'C5', 'piano de cauda', ['Alexander Holm (Salamander Grand Piano)', 'CC BY 3.0', SFZ + 'SalamanderGrandPiano']),
  R('c3', 'piano', 'Yamaha', 'C3', 'piano de cauda, Headroom Piano', ['Bengt Nilsson (Headroom Piano)', 'CC BY 4.0', SFZ + 'BengtNilsson.HeadroomPiano']),
  R('steinb', 'piano', 'Steinway & Sons', 'Model B', 'piano de cauda', VCSL),
  R('kawai', 'piano', 'Kawai', 'de cauda', 'modelo não informado', VCSL),
  R('yamup', 'piano', 'Yamaha', 'vertical', 'modelo não informado', VCSL),
  R('kwup', 'piano', 'Kawai', 'vertical', 'modelo não informado', FP('Piano/acoustic-grand-piano.html', 'Gonzalo e Roberto (FreePats)')),
  R('knight', 'piano', 'Knight', 'vertical', 'piano inglês de armário', VCSL),
  R('txpiano', 'piano', 'Yamaha', 'TX81Z Piano 1', 'módulo FM, 1987', VCSL),
  R('rhodes', 'ep', 'Rhodes', 'Mark I Stage 73', 'elétrico, 1977', ['Jeff Learman (jRhodes3d)', 'CC BY 4.0', SFZ + 'jlearman.jRhodes3d'], { mod: 'trem', fxAmt: 0, rate: 4.6 }),
  R('wurli', 'ep', 'Wurlitzer', 'EP200', 'elétrico de palhetas', GREG, { mod: 'trem', fxAmt: .25, rate: 5.6 }),
  R('pianet', 'ep', 'Hohner', 'Pianet T', 'piano elétrico', GREG, { mod: 'phaser', fxAmt: 0 }),
  R('cp80', 'ep', 'Yamaha', 'CP80', 'cauda elétrico', GREG, { mod: 'chorus', fxAmt: .15 }),
  R('dxep', 'ep', 'Yamaha', 'DX7 E.Piano 1', 'gravado do emulador Hexter', FP('ElectricPiano/synthesized-piano.html'), { mod: 'chorus', fxAmt: .3 }),
  R('txfm', 'ep', 'Yamaha', 'TX81Z FM Piano', 'módulo FM, 1987', VCSL, { mod: 'chorus', fxAmt: .25 }),
  R('txclav', 'ep', 'Yamaha', 'TX81Z Clavisynth', 'módulo FM, 1987', VCSL, { mod: 'wah', fxAmt: 0 }, { rel: .1 }),
  R('draw', 'organ', 'Hammond', 'tonewheel, drawbar', 'gravado do emulador setBfree', FP('Organ/electric-organ.html'), {}, { rel: .06, flat: 1 }),
  R('perc', 'organ', 'Hammond', 'tonewheel, percussão', 'gravado do emulador setBfree', FP('Organ/electric-organ.html', 'Strix SoundFont Team (FreePats)'), {}, { rel: .06, flat: 1 }),
  R('rock', 'organ', 'Hammond', 'tonewheel, rock', 'gravado do emulador setBfree', FP('Organ/electric-organ.html', 'Strix SoundFont Team (FreePats)'), {}, { rel: .06, flat: 1 }),
  R('unitra', 'organ', 'Unitra', 'B-11', 'órgão transistorizado polonês, 1983', ['Karoryfer Samples (Caveman Cosmonaut)', 'CC0', SFZ + 'karoryfer.caveman-cosmonaut'], { mod: 'chorus', fxAmt: 0 }, { rel: .06, flat: 1 }),
  R('hohner', 'organ', 'Hohner', 'acordeão de botões', 'modelo não informado', FP('Organ/accordion.html', 'Jeff Stauffer e michael02022 (FreePats)'), {}, { rel: .12, flat: 1 }),
  R('dxbrass', 'pad', 'Yamaha', 'DX7 Brass 7', 'gravado do emulador Dexed', FP('Synthesizer/synth-brass.html', 'Strix SoundFont Team (FreePats)'), { mod: 'chorus', fxAmt: .2 }, { rel: .35 }),
  R('dxbass', 'lead', 'Yamaha', 'DX7 Bass 1', 'gravado do emulador Hexter', FP('Synthesizer/synth-bass.html'), { rev: .04 }, { rel: .12 }),
  R('lately', 'lead', 'Yamaha', 'TX81Z Lately Bass', 'gravado do emulador Dexed', FP('Synthesizer/synth-bass.html', 'Yingchun Soul (FreePats)'), { rev: .04 }, { rel: .12 }),
  R('dw8000', 'pluck', 'Korg', 'DW-8000 Digital Wire', 'sintetizador híbrido, 1985', SSS('494-korg-dw-8000-digital-wire'), { mod: 'chorus', fxAmt: .15, rev: .2 }, { rel: .3 }),
  R('junosaturn', 'pluck', 'Roland', 'Alpha Juno-2 Saturn', 'sintetizador analógico, 1986', SSS('491-roland-alpha-juno-2-saturn'), { mod: 'chorus', fxAmt: 0, rev: .2 }, { rel: .3 }),
  R('junostring', 'strings', 'Roland', 'Alpha Juno-2 A-String', 'sintetizador analógico, 1986', SSS('495-roland-alpha-juno-2-a-string'), { mod: 'chorus', fxAmt: 0, rev: .24 }, { rel: .5 }),
  R('junojump', 'pad', 'Roland', 'Alpha Juno-2 Jump', 'sintetizador analógico, 1986', SSS('493-roland-alpha-juno-2-jump'), { mod: 'chorus', fxAmt: 0 }, { rel: .25 }),
  R('junoaxel', 'lead', 'Roland', 'Alpha Juno-2 Axel-F', 'sintetizador analógico, 1986', SSS('492-roland-alpha-juno-2-axel-f'), { mod: 'chorus', fxAmt: 0 }, { rel: .2 }),
];
