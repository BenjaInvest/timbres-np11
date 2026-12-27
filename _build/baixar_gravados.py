"""Baixa as notas usadas pelos timbres gravados. Uso: python baixar_gravados.py PASTA_DE_TRABALHO
Fontes e licenças: ver CREDITOS.md. Escreve lista.json, lida por montar_gravados.py."""
import json, os, re, sys, tarfile, urllib.parse, urllib.request, concurrent.futures as cf
W = sys.argv[1]; os.chdir(W)
SFZ = 'https://raw.githubusercontent.com/sfzinstruments/'; VC = 'https://raw.githubusercontent.com/sgossner/VCSL/master/'
N = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
def note(s):
    m = re.fullmatch(r'([A-Ga-g])([#b]?)(-?\d+)', s); return N[m[1].lower()] + {'#': 1, 'b': -1, '': 0}[m[2]] + (int(m[3]) + 1) * 12
def num(s): return int(s) if re.fullmatch(r'-?\d+', s) else note(s)
sets = {}
def add(k, layer, root, src, **x): sets.setdefault(k, []).append({'layer': layer, 'root': root, 'src': src, **x})
def thin(k, gap):
    out = []
    for L in sorted({z['layer'] for z in sets[k]}):
        last = -99
        for z in sorted((z for z in sets[k] if z['layer'] == L), key=lambda z: z['root']):
            if z['root'] - last >= gap: out.append(z); last = z['root']
    sets[k] = out
url = lambda base, p: base + urllib.parse.quote(p)

vc = [t['path'] for t in json.load(open('vcsl.json'))['tree'] if t['path'].endswith('.wav')]
def vcsl(k, d, rx, layers, gap):
    for p in vc:
        if d in p and (m := re.search(rx, p)) and m['v'] in layers and m.groupdict().get('r', '1') == '1': add(k, layers.index(m['v']), note(m['n']), url(VC, p))
    thin(k, gap)
vcsl('steinb', 'Steinway B/Sus', r'_(?P<n>[A-G]#?-?\d)_vl(?P<v>\d)_rr(?P<r>\d)', '234', 5)
vcsl('kawai', 'Grand Piano, Kawai/Sustains', r'_(?P<n>[A-G]#?-?\d)_v(?P<v>\d)_rr(?P<r>\d)', '234', 5)
vcsl('knight', 'Knight/Sustains', r'vl(?P<v>\d)_rr(?P<r>\d)_(?P<n>[A-G]#?-?\d)', '12', 5)
vcsl('yamup', 'Upright Piano, Yamaha/Sustains', r'_(?P<n>[A-G]#?-?\d)_vl(?P<v>\d)_rr(?P<r>\d)', '123', 5)
for k, d in (('txfm', 'FM Piano'), ('txclav', 'Clavisynth'), ('txpiano', 'TX81Z/Piano 1')): vcsl(k, d, r'_(?P<n>[A-G]#?-?\d)_vl(?P<v>\d)', '123', 8)
for t in json.load(open('t_SalamanderGrandPiano.json'))['tree']:
    if (m := re.fullmatch(r'Samples/([A-G]#?\d)v(\d+)\.flac', t['path'])) and m[2] in ('4', '9', '14'): add('c5', ['4', '9', '14'].index(m[2]), note(m[1]), url(SFZ + 'SalamanderGrandPiano/HEAD/', t['path']))
thin('c5', 5)
for t in json.load(open('t_BengtNilsson.HeadroomPiano.json'))['tree']:
    if (m := re.search(r'LEVEL([135]) CLOSE (\d+)\.flac', t['path'])): add('c3', '135'.index(m[1]), int(m[2]), url(SFZ + 'BengtNilsson.HeadroomPiano/HEAD/', t['path']))
thin('c3', 5)

def sfz(k, f, base, gap=1, maxl=3, one=False):
    """Leitor simples de .sfz: herda global/master/group; base é URL ou pasta."""
    s = re.sub(r'//.*', '', open(f, encoding='utf8', errors='ignore').read()); defs = dict(re.findall(r'#define\s+(\$\w+)\s+(\S+)', s)); s = re.sub(r'#define.*', '', s)
    for a in sorted(defs, key=len, reverse=True): s = s.replace(a, defs[a])
    st, regs = {}, []
    for h, body in re.findall(r'<(\w+)>([^<]*)', s):
        o = dict((a, b.strip()) for a, b in re.findall(r'(\w+)=(.*?)(?=\s+\w+=|\s*$)', body.replace('\n', ' ')))
        if h == 'control': st['control'] = o; continue
        if h == 'global': st.update(g=o, m={}, r={})
        elif h == 'master': st.update(m=o, r={})
        elif h == 'group': st['r'] = o
        elif h == 'region': regs.append({**st.get('g', {}), **st.get('m', {}), **st.get('r', {}), **o})
    regs = [r for r in regs if 'sample' in r and r.get('trigger', 'attack') == 'attack']
    vl = sorted({int(r.get('hivel', 127)) for r in regs}); keep = vl if len(vl) <= maxl else [vl[round(i * (len(vl) - 1) / (maxl - 1))] for i in range(maxl)]
    seen = set()
    for r in regs:
        v = int(r.get('hivel', 127))
        if v not in keep: continue
        p = (st.get('control', {}).get('default_path', '') + r['sample']).replace('\\', '/'); key = (v, p)
        if key in seen: continue
        seen.add(key); root = num(r.get('pitch_keycenter') or r.get('key') or r['lokey'])
        x = {'tune': int(float(r.get('tune', 0)))}
        if 'loop_start' in r: x['loop'] = [int(r['loop_start']), int(r['loop_end'])]
        if abs(float(r.get('pan', 0))) == 100: x['side'] = 'L' if float(r['pan']) < 0 else 'R'
        src = urllib.parse.urljoin(base, urllib.parse.quote(p)) if base.startswith('http') else os.path.join(base, p)
        add(k, keep.index(v), root, src, **x)
    if gap > 1: thin(k, gap)
G = SFZ + 'GregSullivan.E-Pianos/HEAD/'
sfz('cp80', 'sfz/cp80.sfz', G + 'CP80/', 4); sfz('pianet', 'sfz/pianet.sfz', G + 'Pianet%20T/', 4); sfz('wurli', 'sfz/wurli.sfz', G + 'Wurlitzer%20EP200/', 4)
sfz('rhodes', 'sfz/rhodes.sfz', SFZ + 'jlearman.jRhodes3d/HEAD/jRhodes3d-st/', 4)
sfz('unitra', 'sfz/unitra.sfz', SFZ + 'karoryfer.caveman-cosmonaut/HEAD/Programs/', 4)
for k, d in (('kwup', 'x_kw'), ('dxep', 'x_dx1'), ('dxep2', 'x_dx2'), ('dxbass', 'x_dxbass'), ('dxbrass', 'x_dxbrass'), ('lately', 'x_lately'), ('hohner', 'x_hohner'), ('draw', 'x_draw'), ('perc', 'x_perc'), ('rock', 'x_rock')):
    for r, _, fs in os.walk(d):
        for f in fs:
            if f.endswith('.sfz'): sfz(k, os.path.join(r, f), r, 5 if k == 'kwup' else 1)

# de WAVs longos baixa só o começo que será usado (até 48 kHz, 24 bits, estéreo)
SEG = lambda n: int((12 if n < 48 else 10 if n < 60 else 8 if n < 72 else 6 if n < 84 else 4) * 288000)
os.makedirs('som', exist_ok=True); jobs = []
for k, zs in sets.items():
    for z in zs:
        if z['src'].startswith('http'):
            f = f"som/{k}_{z['layer']}_{z['root']}{os.path.splitext(z['src'])[1]}"; jobs.append((z['src'], f, SEG(z['root']) if f.endswith('.wav') and k != 'unitra' else 0)); z['src'] = f
json.dump(sets, open('lista.json', 'w'), indent=0)
def get(j):
    u, f, n = j
    if os.path.exists(f): return 0
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'Range': f'bytes=0-{n}'} if n else {}), timeout=60) as r: b = r.read()
            open(f + '.tmp', 'wb').write(b); os.replace(f + '.tmp', f); return len(b)
        except Exception as e: err = e
    print('FALHOU', u, err); return 0
for k, zs in sets.items(): print(k, len(zs), 'camadas', len({z['layer'] for z in zs}), 'notas', min(z['root'] for z in zs), max(z['root'] for z in zs))
if '--lista' not in sys.argv:
    with cf.ThreadPoolExecutor(8) as ex: print('MB', sum(ex.map(get, jobs)) / 1e6, 'arquivos', len(jobs))
