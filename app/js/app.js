import { Engine } from './engine.js';
import { FAMILIES, PRESETS as SYNTH } from './presets.js';
import { RECORDED } from './recorded.js';
import { LEVELS } from './levels.js';
import { parseSF2 } from './sf2.js';

const $ = s => document.querySelector(s), el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const press = (b, on) => b.setAttribute('aria-pressed', on);
const PRESETS = [...SYNTH, ...RECORDED];
for (const p of PRESETS) p.trim = LEVELS[p.id] ?? 1;

/* ---------- estado salvo ---------- */
const KEY = 'timbres-np11';
const S = Object.assign({ l: [{ id: 'grand', on: true, zone: 'all', oct: 0 }, { id: 'strings', on: false, zone: 'all', oct: 0 }], cur: 0, edits: {}, favs: ['grand', 'tine', 'gospel', 'worship'], map: {}, curve: 'normal', tr: 0, master: .8, delay: .36, split: 60, fam: 'rec', brand: '', sf: [], lite: matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches }, JSON.parse(localStorage.getItem(KEY) || '{}'));
let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(S)), 200); };
addEventListener('pagehide', () => localStorage.setItem(KEY, JSON.stringify(S)));

/* ---------- arquivos importados ---------- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('sf'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('sf', mode), r = fn(t.objectStore('sf')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
let sfOpen = null;
async function openSF(file) { if (sfOpen?.file !== file) { const b = await tx('readonly', s => s.get(file)); if (!b) throw new Error('O arquivo não está mais neste aparelho. Importe de novo.'); sfOpen = { file, sf: parseSF2(await b.arrayBuffer()) }; } return sfOpen.sf; }
const mine = () => S.sf.flatMap(f => f.presets.map((n, i) => ({ id: `sf:${f.file}:${i}`, fam: 'mine', name: n, brand: '', ref: f.file.replace(/\.sf2$/i, ''), file: f.file, idx: i, gen: [], fx: { rev: .15 } })));
const find = id => PRESETS.find(p => p.id === id) || mine().find(p => p.id === id);
const imported = new Map();

/* ---------- som ---------- */
const ctx = new AudioContext({ latencyHint: 'interactive' });
const eng = new Engine(ctx, null, S.lite); window.eng = eng;
eng.rec.onerror = () => toast('Não consegui baixar este timbre. Confira a internet e toque nele de novo.');
const defaults = p => ({ vol: .75, bright: .5, atk: 0, rel: .5, fxAmt: 0, drive: 0, delay: 0, rev: .2, ...Object.fromEntries(['bright', 'fxAmt', 'drive', 'delay', 'rev'].filter(k => p.fx[k] !== undefined).map(k => [k, p.fx[k]])), bars: p.gen[0]?.t === 'organ' ? p.gen[0].bars : undefined });
const settings = p => ({ ...defaults(p), ...S.edits[p.id] });
let loadSeq = [0, 0];
async function setSound(i, id) {
  let p = find(id); if (!p) p = PRESETS[0]; const seq = ++loadSeq[i];
  S.l[i].id = p.id; draw();
  if (p.fam === 'mine') {
    try {
      if (!imported.has(p.id)) { const sf = await openSF(p.file); imported.set(p.id, sf.load(ctx, sf.presets[p.idx])); if (imported.size > 6) imported.delete(imported.keys().next().value); }
      p = { ...p, trim: .9, gen: [{ t: 'sf2', zones: imported.get(p.id) }] };
    } catch (e) { toast(e.message); return; }
    if (seq !== loadSeq[i]) return;
  }
  eng.setPart(i, p, settings(p)); applyLayers(); watchLoad(); draw(); save();
}
function applyLayers() { S.l.forEach((l, i) => Object.assign(eng.layer[i], { on: l.on, zone: l.zone, oct: l.oct })); eng.split = S.split; eng.transpose = S.tr; }
let loadRaf; function watchLoad() { cancelAnimationFrame(loadRaf); const f = () => { const v = Math.min(...eng.loading()); $('#load').hidden = v >= 1; $('#load').value = v; if (v < 1) loadRaf = requestAnimationFrame(f); }; f(); }
const CURVES = { soft: v => Math.pow(v, .6), normal: v => v, hard: v => Math.pow(v, 1.6), fixed: () => .8 };

const lit = new Map();
function noteOn(n, v) { if (ctx.state !== 'running') ctx.resume(); eng.noteOn(n, CURVES[S.curve](v)); paint(n, true); if (picking) { S.split = n; eng.split = n; picking = false; toast('Divisão em ' + noteName(n)); draw(); buildKeys(); save(); } }
function noteOff(n) { eng.noteOff(n); paint(n, false); }
function paint(n, on) { const k = keyEls.get(n); if (!k) return; k.classList.toggle('on', on); if (on) { const L = S.l[1].on && S.l[1].zone !== 'all' && ((S.l[1].zone === 'low') === (n < S.split)) ? 1 : 0; k.style.setProperty('--lit', `var(--${famOf(L) === 'piano' ? 'ep' : famOf(L)})`); } }

/* ---------- MIDI ---------- */
let access, learning = false, picking = false, bank = [0, 0], hitT;
function onMidi({ data }) {
  const [st, a, b] = data, c = st & 0xf0; if (st >= 0xf0) return;
  if (c === 0x90 && b) { const m = $('#midi'); m.classList.add('hit'); clearTimeout(hitT); hitT = setTimeout(() => m.classList.remove('hit'), 90); noteOn(a, b / 127); }
  else if (c === 0x80 || c === 0x90) noteOff(a);
  else if (c === 0xe0) eng.bend(((b << 7 | a) - 8192) / 8192);
  else if (c === 0xb0) {
    if (a === 64) eng.sustain(b >= 64); else if (a === 1) eng.modwheel(b / 127); else if (a === 0) bank[0] = b; else if (a === 32) bank[1] = b;
    else if (a === 120 || a === 123) { eng.panic(); keyEls.forEach(k => k.classList.remove('on')); }
  } else if (c === 0xc0) {
    const k = `${bank[0]}.${bank[1]}.${a}`;
    if (learning) { S.map[k] = S.l[S.cur].id; learning = false; press($('#learn'), false); toast(`Esse botão do teclado agora chama “${find(S.l[S.cur].id).name}”.`); save(); }
    else if (S.map[k] && find(S.map[k])) setSound(S.cur, S.map[k]);
  }
}
async function connect(ask) {
  if (!navigator.requestMIDIAccess) { midiState('off', 'Sem MIDI neste navegador'); if (ask) toast(isSecureContext ? 'Este navegador não recebe MIDI. Use o Chrome ou o Edge, no computador ou no Android. No iPhone o Safari não oferece MIDI.' : 'O MIDI só funciona em endereço https ou em localhost.'); return; }
  try { access = await navigator.requestMIDIAccess(); } catch { midiState('off', 'MIDI bloqueado'); if (ask) toast('Permita o acesso a MIDI no cadeado ao lado do endereço e tente de novo.'); return; }
  access.onstatechange = ports; ports(); if (ask && $('#midi').dataset.state !== 'on') toast('Nenhum teclado encontrado. Ligue o NP-11, confira o cabo USB-MIDI e aperte de novo.');
}
let portCount = 0;
function ports() {
  const ins = [...access.inputs.values()].filter(p => p.state === 'connected' && !/through/i.test(p.name)); ins.forEach(p => p.onmidimessage = onMidi);
  if (ins.length < portCount) eng.panic(); portCount = ins.length;
  ins.length ? midiState('on', ins.map(p => p.name).join(', ')) : midiState('off', 'Conectar');
}
function midiState(s, t) { $('#midi').dataset.state = s; $('#midi span').textContent = t; }

/* ---------- desenho ---------- */
const famOf = i => find(S.l[i].id)?.fam || 'piano', curP = () => find(S.l[S.cur].id) || PRESETS[0];
function draw() {
  document.querySelectorAll('.layer').forEach((b, i) => {
    const l = S.l[i], p = find(l.id) || PRESETS[0]; b.style.setProperty('--fam', `var(--${p.fam})`); b.classList.toggle('off', !l.on); press(b, S.cur === i);
    b.replaceChildren(el('small', { textContent: l.on ? (i ? 'Camada B' : 'Camada A') + ({ all: '', low: ', mão esquerda', high: ', mão direita' })[l.zone] : (i ? 'Camada B desligada' : 'Camada A desligada') }), el('b', { textContent: p.name }), el('small', { textContent: S.cur === i ? [p.brand && !p.rec && 'Estilo ' + p.brand, p.ref].filter(Boolean).join(', ') : '' }));
  });
  $('.layers').classList.toggle('second', S.cur === 1);
  drawTabs(); drawShape();
}
const inFam = () => S.fam === 'fav' ? S.favs.map(find).filter(Boolean) : S.fam === 'mine' ? mine() : S.fam === 'rec' ? RECORDED : [...RECORDED, ...SYNTH].filter(p => p.fam === S.fam);
const brandsOf = () => { const b = [...new Set(inFam().map(p => p.brand).filter(Boolean))]; if (S.brand && !b.includes(S.brand)) S.brand = ''; return ['', ...b]; };
function drawFams() {
  $('#fams').replaceChildren(...[{ id: 'fav', name: 'Favoritos' }, { id: 'rec', name: 'Gravados' }, ...FAMILIES].map(f => { const b = el('button', { textContent: f.name, onclick: () => { S.fam = f.id; drawFams(); drawTabs(); $('#tabs').scrollTop = 0; save(); } }); press(b, S.fam === f.id); b.style.setProperty('--fam', `var(--${f.id === 'fav' || f.id === 'rec' ? 'ivory' : f.id})`); return b; }));
  $('#fams [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  $('#brands').replaceChildren(...brandsOf().map(n => { const b = el('button', { textContent: n || 'Todas as marcas', onclick: () => { S.brand = n; drawFams(); drawTabs(); save(); } }); press(b, S.brand === n); return b; }));
  $('#brands').hidden = S.fam === 'mine';
}
function drawTabs() {
  let list = inFam();
  if (S.brand && S.fam !== 'mine') list = list.filter(p => p.brand === S.brand);
  const box = $('#tabs'), y = box.scrollTop;
  box.replaceChildren(...list.map(p => { const b = el('button', { className: 'tab', onclick: () => { if (!S.l[S.cur].on) S.l[S.cur].on = true; setSound(S.cur, p.id); } }, el('b', { textContent: p.name }), el('small', { textContent: p.ref })); b.style.setProperty('--fam', `var(--${p.fam})`); press(b, S.l[S.cur].id === p.id); return b; }));
  if (!list.length) box.append(S.fam === 'mine'
    ? el('div', { className: 'empty' }, 'Importe um arquivo .sf2 para tocar instrumentos gravados de verdade. O arquivo fica guardado neste aparelho.', el('br'), el('button', { className: 'solid', textContent: 'Importar .sf2', onclick: () => $('#file').click() }))
    : el('div', { className: 'empty', textContent: S.fam === 'fav' && !S.brand ? 'Abra um timbre e toque em “Guardar nos favoritos”.' : `Nenhum timbre ${S.brand} aqui. Escolha “Todas as marcas”.` }));
  box.scrollTop = y;
}
const MODNAME = { chorus: 'Chorus', ensemble: 'Ensemble', phaser: 'Phaser', trem: 'Trêmolo', wah: 'Auto-wah', rotary: 'Caixa Leslie' };
const seg = (opts, val, fn) => { const s = el('div', { className: 'seg' }); for (const [v, t] of opts) { const b = el('button', { textContent: t, onclick: () => fn(v) }); press(b, v === val); s.append(b); } return s; };
const opt = (t, c) => el('div', { className: 'opt' }, el('span', { textContent: t }), c);
function drawShape() {
  const p = curP(), set = settings(p), l = S.l[S.cur], i = S.cur; $('.shape').style.setProperty('--fam', `var(--${p.fam})`);
  const ch = o => { Object.assign(l, o); applyLayers(); watchLoad(); draw(); buildKeys(); save(); };
  $('#layeropts').replaceChildren(
    opt(`Camada ${i ? 'B' : 'A'}`, seg([[true, 'Ligada'], [false, 'Desligada']], l.on, v => ch({ on: v }))),
    opt('Teclas', seg([['all', 'Todas'], ['low', 'Esquerda'], ['high', 'Direita']], l.zone, v => ch({ zone: v }))),
    opt('Oitava', seg([[-2, '−2'], [-1, '−1'], [0, '0'], [1, '+1'], [2, '+2']], l.oct, v => ch({ oct: v }))),
    ...(S.l.some(x => x.zone !== 'all') ? [opt('Divisão em ' + noteName(S.split), el('button', { className: 'plain', textContent: 'Mudar', onclick: () => { picking = true; toast('Toque a tecla onde começa a mão direita.'); } }))] : []));
  const edit = (k, v) => { (S.edits[p.id] ||= {})[k] = v; S.l.forEach((x, j) => x.id === p.id && eng.parts[j]?.param(k, v)); save(); };
  const defs = [['vol', 'Volume'], ['bright', 'Brilho'], ...(p.fx.mod ? [['fxAmt', MODNAME[p.fx.mod]]] : []), ['drive', 'Saturação'], ['delay', 'Eco'], ['rev', 'Reverb'], ['atk', 'Ataque lento'], ['rel', 'Duração ao soltar']];
  $('#sliders').replaceChildren(...defs.map(([k, name]) => {
    const o = el('output'), r = el('input', { type: 'range', min: 0, max: 1, step: .01 }); r.value = set[k];
    const show = () => { o.textContent = Math.round(r.value * 100); r.style.setProperty('--p', r.value * 100 + '%'); }; show();
    r.oninput = () => { show(); edit(k, +r.value); }; return el('label', { className: 'sl' }, name, o, r);
  }));
  const org = p.gen[0]?.t === 'organ'; $('#bars').hidden = !org; $('#rot').hidden = p.fx.mod !== 'rotary'; press($('#rotbtn'), eng.fast);
  if (org) {
    const vals = [...set.bars], C = ['#8a4a34', '#8a4a34', '#f1ecdf', '#f1ecdf', '#20292a', '#f1ecdf', '#20292a', '#20292a', '#f1ecdf'], F = ["16", "5⅓", "8", "4", "2⅔", "2", "1⅗", "1⅓", "1"];
    $('#bars').replaceChildren(...vals.map((v, n) => {
      const num = el('b', { textContent: v }), b = el('div', { className: 'bar', tabIndex: 0, title: `Registro ${F[n]} pés` }, el('span', {}, num, F[n]));
      b.setAttribute('role', 'slider'); b.setAttribute('aria-label', `Registro ${F[n]} pés`); b.setAttribute('aria-valuemin', 0); b.setAttribute('aria-valuemax', 8);
      b.style.cssText = `--v:${v};--c:${C[n]};--t:${C[n] === '#f1ecdf' ? '#1c2526' : '#f1ecdf'}`;
      const put = x => { x = Math.max(0, Math.min(8, x)); if (x === vals[n]) return; vals[n] = x; num.textContent = x; b.style.setProperty('--v', x); b.setAttribute('aria-valuenow', x); edit('bars', [...vals]); };
      b.setAttribute('aria-valuenow', v); let y0, v0;
      b.onpointerdown = e => { b.setPointerCapture(e.pointerId); y0 = e.clientY; v0 = vals[n]; }; b.onpointermove = e => { if (y0 !== undefined) put(Math.round(v0 + (e.clientY - y0) / 16.5)); }; b.onpointerup = b.onpointercancel = () => y0 = undefined;
      b.onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); put(vals[n] + d); } }; return b;
    }));
  }
  $('#fav').textContent = S.favs.includes(p.id) ? 'Tirar dos favoritos' : 'Guardar nos favoritos'; $('#reset').hidden = !S.edits[p.id];
}

/* ---------- teclado na tela ---------- */
const keyEls = new Map(), NAMES = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
const noteName = n => NAMES[n % 12] + ' ' + (Math.floor(n / 12) - 1), black = n => [1, 3, 6, 8, 10].includes(n % 12);
let base = 48;
function buildKeys() {
  const box = $('#keys'), W = box.clientWidth; if (!W) return; const whites = Math.max(8, Math.min(36, Math.floor(W / 33)));
  if (whites >= 36) base = 36; const w = W / whites; keyEls.clear(); box.replaceChildren(); let x = 0;
  for (let n = base; x < whites; n++) { const b = black(n), k = el('div', { className: `k ${b ? 'b' : 'w'}${S.l.some(l => l.on && l.zone !== 'all') && n < S.split ? ' low' : ''}` }); k.dataset.n = n; k.style.left = (b ? x * w - w * .3 : x * w) + 'px'; k.style.width = (b ? w * .6 : w) + 'px'; if (n % 12 === 0) k.append(el('em', { textContent: 'Dó ' + (n / 12 - 1) })); if (!b) x++; if (eng.held.has(n)) k.classList.add('on'); keyEls.set(n, k); box.append(k); }
  $('#octd').hidden = $('#octu').hidden = whites >= 36;
}
const touch = new Map();
const at = e => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.k'); if (!k) return null; const r = k.getBoundingClientRect(); return [+k.dataset.n, .4 + .55 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
$('#keys').addEventListener('pointerdown', e => { e.preventDefault(); $('#keys').setPointerCapture(e.pointerId); const k = at(e); if (k) { touch.set(e.pointerId, k[0]); noteOn(...k); } });
$('#keys').addEventListener('pointermove', e => { if (!touch.has(e.pointerId)) return; const k = at(e), o = touch.get(e.pointerId); if (k && k[0] !== o) { if (o !== null) noteOff(o); touch.set(e.pointerId, k[0]); noteOn(...k); } });
for (const t of ['pointerup', 'pointercancel']) $('#keys').addEventListener(t, e => { const o = touch.get(e.pointerId); if (touch.delete(e.pointerId) && o !== null) noteOff(o); });
$('#keys').oncontextmenu = e => e.preventDefault();
const shift = d => { base = Math.max(24, Math.min(84, base + d)); buildKeys(); }; $('#octd').onclick = () => shift(-12); $('#octu').onclick = () => shift(12);
const PC = 'KeyA KeyW KeyS KeyE KeyD KeyF KeyT KeyG KeyY KeyH KeyU KeyJ KeyK KeyO KeyL KeyP'.split(' '), down = new Map();
addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || $('#settings').open || e.target.matches('select')) return; const i = PC.indexOf(e.code); if (i < 0 || down.has(e.code)) return; down.set(e.code, 60 + i); noteOn(60 + i, .75); });
addEventListener('keyup', e => { const n = down.get(e.code); if (n !== undefined) { down.delete(e.code); noteOff(n); } });
addEventListener('blur', () => { down.forEach(n => noteOff(n)); down.clear(); });

/* ---------- botões ---------- */
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), Math.max(3000, m.length * 60)); }
document.querySelectorAll('.layer').forEach((b, i) => b.onclick = () => { S.cur = i; draw(); save(); });
document.querySelectorAll('.views button').forEach(b => b.onclick = () => { $('.app').dataset.view = b.dataset.v; document.querySelectorAll('.views button').forEach(x => press(x, x === b)); });
$('#midi').onclick = () => connect(true);
$('#panic').onclick = () => { eng.panic(); keyEls.forEach(k => k.classList.remove('on')); };
$('#rotbtn').onclick = () => { eng.rotary(!eng.fast); press($('#rotbtn'), eng.fast); };
$('#fav').onclick = () => { const id = curP().id; S.favs = S.favs.includes(id) ? S.favs.filter(x => x !== id) : [...S.favs, id]; draw(); save(); };
$('#reset').onclick = () => { delete S.edits[curP().id]; const id = curP().id; S.l.forEach((l, i) => l.id === id && setSound(i, id)); };
$('#learn').onclick = () => { learning = !learning; press($('#learn'), learning); if (learning) toast('Aperte no NP-11 o botão de timbre que deve chamar este som.'); };
$('#openset').onclick = () => { $('#s-lat').textContent = `Atraso de áudio deste aparelho: cerca de ${Math.round(((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1000)} ms. Com caixa ou fone Bluetooth o atraso aumenta muito; prefira cabo.`; $('#settings').showModal(); };
$('#settings').addEventListener('click', e => { if (e.target === $('#settings')) $('#settings').close(); });
const range = (id, k, fn) => { const r = $(id); r.value = S[k]; const f = () => { r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); fn(+r.value); }; f(); r.oninput = () => { S[k] = +r.value; f(); save(); }; };
range('#s-master', 'master', v => eng.master.gain.setTargetAtTime(v * v * 1.25, ctx.currentTime, .02)); range('#s-delay', 'delay', v => eng.setDelay(v));
$('#s-curve').value = S.curve; $('#s-curve').onchange = e => { S.curve = e.target.value; save(); };
$('#s-lite').checked = S.lite; $('#s-lite').onchange = e => { S.lite = eng.lite = e.target.checked; save(); };
const trShow = () => $('#s-tr').textContent = (S.tr > 0 ? '+' : '') + S.tr; trShow();
document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { S.tr = Math.max(-12, Math.min(12, S.tr + +b.dataset.t)); eng.panic(); applyLayers(); trShow(); save(); });
$('#import').onclick = () => $('#file').click();
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; toast(`Lendo ${f.name}…`);
  try { const sf = parseSF2(await f.arrayBuffer()); await tx('readwrite', s => s.put(f, f.name)); navigator.storage?.persist?.(); sfOpen = { file: f.name, sf };
    for (const k of [...imported.keys()]) if (k.startsWith(`sf:${f.name}:`)) imported.delete(k);
    S.sf = [...S.sf.filter(x => x.file !== f.name), { file: f.name, presets: sf.presets.map(p => p.name) }]; S.fam = 'mine'; drawFams(); draw(); sfList(); save(); $('#settings').close(); toast(`${sf.presets.length} ${sf.presets.length === 1 ? 'timbre importado' : 'timbres importados'}.`);
  } catch (err) { toast(err.name === 'QuotaExceededError' ? 'Não há espaço livre neste aparelho para guardar o arquivo.' : err.message); }
};
$('#credits').replaceChildren(...[...new Set(RECORDED.map(p => p.rec.url))].map(u => { const ps = RECORDED.filter(p => p.rec.url === u), r = ps[0].rec; return el('p', { className: 'note' }, ps.map(p => p.name).join(', ') + ': ', el('a', { href: u, target: '_blank', rel: 'noopener', textContent: [...new Set(ps.map(p => p.rec.author))].join('; ') }), `, licença ${r.lic}.`); }));
function sfList() { $('#sflist').replaceChildren(...S.sf.map(f => el('div', { className: 'sf' }, `${f.file} (${f.presets.length})`, el('button', { type: 'button', className: 'plain', textContent: 'Remover', onclick: async () => { await tx('readwrite', s => s.delete(f.file)); S.sf = S.sf.filter(x => x !== f); if (sfOpen?.file === f.file) sfOpen = null; S.l.forEach((l, i) => { if (!find(l.id)) setSound(i, 'grand'); }); sfList(); draw(); save(); } })))); }

/* gravação do que está tocando */
let mr; $('#rec').onclick = () => {
  if (mr) { mr.stop(); return; } const d = ctx.createMediaStreamDestination(); eng.out.connect(d); const chunks = [];
  mr = new MediaRecorder(d.stream, { audioBitsPerSecond: 256000 }); mr.ondataavailable = e => chunks.push(e.data);
  mr.onstop = () => { eng.out.disconnect(d); const type = mr.mimeType, b = new Blob(chunks, { type }), a = el('a', { href: URL.createObjectURL(b), download: `NP-11 ${new Date().toLocaleString('pt-BR').replace(/[/:,]/g, '-')}.${type.includes('mp4') ? 'm4a' : 'webm'}` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); mr = null; press($('#rec'), false); $('#rec').textContent = 'Gravar'; toast('Gravação salva em Downloads.'); };
  mr.start(); press($('#rec'), true); $('#rec').textContent = 'Parar gravação';
};

/* ---------- partida ---------- */
const wake = () => { $('#wake').hidden = ctx.state === 'running'; }; ctx.onstatechange = wake; wake();
let lock; const keepOn = async () => { try { if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch { } };
for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => { if (ctx.state !== 'running') ctx.resume(); if (!lock || lock.released) keepOn(); }, { capture: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { keepOn(); if (ctx.state !== 'running') ctx.resume().catch(() => { }); } });
drawFams(); buildKeys(); new ResizeObserver(buildKeys).observe($('#keys')); sfList();
setSound(0, S.l[0].id); if (S.l[1].on) setSound(1, S.l[1].id); else { const p = find(S.l[1].id); if (p && p.fam !== 'mine') eng.setPart(1, p, settings(p)); }
navigator.permissions?.query({ name: 'midi' }).then(p => p.state === 'granted' && connect(false)).catch(() => { });
if ('serviceWorker' in navigator && !location.search.includes('nosw')) navigator.serviceWorker.register('sw.js');
