"""Transforma as notas baixadas em um arquivo por timbre. Uso: python montar_gravados.py PASTA_DE_TRABALHO PASTA_SONS [timbre...]
Formato .np11: 4 bytes (tamanho do cabeçalho) + JSON + MP3s em sequência. Precisa de numpy e ffmpeg."""
import json, os, struct, subprocess, sys, concurrent.futures as cf
import numpy as np
W, OUT, only = sys.argv[1], os.path.abspath(sys.argv[2]), sys.argv[3:]
sys.stdout.reconfigure(encoding='utf8'); os.chdir(W); os.makedirs(OUT, exist_ok=True); SR = 44100
SUST = {'unitra', 'dxbrass', 'hohner', 'draw', 'perc', 'rock', 'junostring', 'junoaxel', 'junojump'}
NOMES = {'steinb', 'kawai', 'knight', 'yamup', 'txfm', 'txclav', 'txpiano'}
NAT = lambda f: int(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', f]).split()[0].strip(b','))
def read(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
def pitch_err(x, root):
    """Diferença em semitons entre a nota medida e a esperada, pelo espectro harmônico."""
    a = x[int(.08 * SR):int(.08 * SR) + 32768].mean(1)
    if len(a) < 8192: return None
    S = np.abs(np.fft.rfft(a * np.hanning(len(a)), 1 << 17)); S /= S.max() + 1e-12; hz = SR / (1 << 17); best = None
    for d in np.arange(-24.6, 24.6, .1):
        f = 440 * 2 ** ((root + d - 69) / 12)
        if f < 20 or f > 5000: continue
        s = 0
        for h in range(1, 9):
            i = int(f * h / hz)
            if i + 3 < len(S): s += S[max(0, i - 2):i + 4].max() ** .5 / h ** .5
            j = int(f * (h - .5) / hz)
            if j + 3 < len(S): s -= S[max(0, j - 2):j + 4].max() ** .5 / h ** .5 * .8
        if best is None or s > best[0]: best = (s, d)
    return best and round(float(best[1]), 1)
def autoloop(x):
    n = len(x); m = x.mean(1); w = int(.06 * SR); ls = int(min(n * .35, 1.2 * SR)); ref = m[ls:ls + w]; best = (-2, 0)
    for le in range(int(n * .6), n - w - int(.08 * SR), 7):
        b = m[le:le + w]; c = float(ref @ b / (np.sqrt(ref @ ref) * np.sqrt(b @ b) + 1e-9))
        if c > best[0]: best = (c, le)
    le = best[1]; c0 = best[0]
    for q in range(max(ls + w, le - 7), le + 8):
        b = m[q:q + w]
        if len(b) == w and (c := float(ref @ b / (np.sqrt(ref @ ref) * np.sqrt(b @ b) + 1e-9))) > c0: c0, le = c, q
    return [ls, le], c0
def prep(k, zs):
    """Uma nota: corta o silêncio, ajusta duração ou laço e devolve áudio."""
    z = zs[0]; x = read(z['src']); k_rate = SR / NAT(z['src'])
    if len(zs) == 2:
        L, R = (zs if zs[0]['side'] == 'L' else zs[::-1]); a, b = read(L['src']), read(R['src']); n = min(len(a), len(b)); x = np.stack([a[:n, 0], b[:n, 0]], 1)
    pk = np.abs(x).max(); env = np.abs(x).max(1); on = int(np.argmax(env > pk * (.02 if k not in SUST else .04))); on = max(0, on - int(.002 * SR)); x = x[on:]
    note = z['root']; loop = None; corr = None
    if k in SUST:
        if 'loop' in z:
            loop = [int(v * k_rate) - on for v in z['loop']]
            if len(zs) == 2: loop[0] = max(loop[0], int(max(q['loop'][0] for q in zs) * k_rate) - on)
        if not loop or loop[0] < 100 or len(zs) == 2 or loop[1] > len(x) + 2: loop, corr = autoloop(x[:int(9 * SR)])
        ls, le = loop; X = min(int(.12 * SR), ls - 10, (le - ls) // 2); t = np.linspace(0, 1, X)[:, None]
        # emenda gravada no próprio áudio, com sobra depois do fim: o laço continua certo mesmo se o navegador atrasar o MP3
        body = x[:le].copy(); body[le - X:le] = x[le - X:le] * (1 - t) + x[ls - X:ls] * t
        x = np.concatenate([body, x[ls:ls + 6000]])
    else:
        d = 11 if note < 48 else 9 if note < 60 else 7 if note < 72 else 5 if note < 84 else 3
        n = min(len(x), int(d * SR)); x = x[:n].copy(); e = np.abs(x).max(1); live = np.nonzero(e > np.abs(x).max() * 10 ** (-58 / 20))[0]; x = x[:min(n, live[-1] + 2000)]
        f = int(len(x) * .4); x[-f:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, f)))[:, None]
    r = int(.0015 * SR); x[:r] *= np.linspace(0, 1, r)[:, None]
    mono = np.abs(x[:, 0] - x[:, 1]).max() < 1e-4 * np.abs(x).max()
    return {**{a: z[a] for a in ('layer', 'root')}, 'tune': z.get('tune', 0), 'x': x, 'loop': loop, 'mono': mono, 'corr': corr, 'err': pitch_err(x, note), 'rms': float(np.sqrt((x[:int(.6 * SR)] ** 2).mean()))}
def enc(z):
    pk = np.abs(z['x']).max(); y = (z['x'] / pk * .89).astype(np.float32); y = y[:, :1] if z['mono'] else y
    return pk / .89, subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(y.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-q:a', '2', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', '-'], input=y.tobytes(), capture_output=True, check=True).stdout
def build(k, zones):
    g = {}
    for z in zones: g.setdefault((z['layer'], z['root']), []).append(z)
    with cf.ThreadPoolExecutor(6) as ex: Z = list(ex.map(lambda a: prep(k, a), g.values()))
    errs = [z['err'] for z in Z if z['err'] is not None and 40 <= z['root'] <= 80]; med = float(np.median(errs)); off = int(round(med / 12) * 12) if k in NOMES else 0  # só os nomes de arquivo da VCSL usam outra oitava
    for z in Z: z['root'] += off
    layers = sorted({z['layer'] for z in Z}); gain = {}
    for L in layers:
        c = [z['rms'] for z in Z if z['layer'] == L and 40 <= z['root'] <= 84] or [z['rms'] for z in Z if z['layer'] == L]; gain[L] = .1 / float(np.median(c))
    # camada sem nota em uma região: usa a da camada vizinha
    for L in layers:
        mine = [z['root'] for z in Z if z['layer'] == L]
        for z in sorted((z for z in Z if z['layer'] != L), key=lambda z: abs(z['layer'] - L)):
            if min(abs(z['root'] - m) for m in mine) > 6: Z.append({**z, 'layer': L, 'src_layer': z.get('src_layer', z['layer'])}); mine.append(z['root'])
    blobs, table, cache = [], [], {}; pos = 0
    with cf.ThreadPoolExecutor(6) as ex: E = list(ex.map(lambda z: None if 'src_layer' in z else enc(z), Z))
    for z, e in zip(Z, E):
        key = (z.get('src_layer', z['layer']), z['root'])
        if e: cache[key] = (pos, len(e[1]), e[0]); blobs.append(e[1]); pos += len(e[1])
        o, n, pk = cache[key]; q = {'l': layers.index(z['layer']), 'n': z['root'], 'o': o, 'b': n, 'g': round(pk * gain[key[0]], 4), 's': round(len(z['x']) / SR, 5)}
        if z['tune']: q['t'] = z['tune']
        if z['loop']: q['loop'] = [round(v / SR, 6) for v in z['loop']]
        table.append(q)
    h = json.dumps({'layers': len(layers), 'zones': table}, separators=(',', ':')).encode()
    open(f'{OUT}/{k}.np11', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blobs))
    bad = [(z['root'], z['layer'], round(z['err'] - off, 1)) for z in Z if z['err'] is not None and 40 <= z['root'] - off <= 84 and .6 < abs(z['err'] - off)]
    dec = sum(q['s'] for q in table if True) * 48000 * 8 / 1e6
    print(f"{k}: {pos / 1e6:.1f} MB, {len(table)} notas, {len(layers)} camadas, oitava {off:+d} (medido {med:+.1f}), memória {dec:.0f} MB, pico máx {max(q['g'] for q in table):.2f}, laço mín {min([z['corr'] for z in Z if z['corr']] or [1]):.2f}, suspeitas {bad[:8]}", flush=True)
S = json.load(open('lista.json')); S.pop('dxep2', None)
for k in only or S: build(k, S[k])
