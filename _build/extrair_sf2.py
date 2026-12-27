"""Tira as notas de um .sf2 e acrescenta à lista do montar_gravados.py. Uso: python -I extrair_sf2.py PASTA_DE_TRABALHO timbre=arquivo.sf2 ... (timbre+=arquivo.sf2 se o som se sustenta: corta a parte solta; timbre~=arquivo.sf2 corrige a afinação medida de cada nota)"""
import json, os, struct, sys, wave
import numpy as np
W = sys.argv[1]; os.makedirs(f'{W}/sf2', exist_ok=True); L = json.load(open(f'{W}/lista.json'))
def held(ch, m, sr):
    """Som sustentado: corta onde a tecla foi solta, para o laço não pegar a queda."""
    w = int(.05 * sr); x = np.stack([c[:m] for c in ch], 1) / 32768; e = np.array([np.sqrt((x[i:i + w] ** 2).mean()) for i in range(0, m - w, w)]); e = np.convolve(e, np.ones(9) / 9, 'same')
    n = len(e); mid = np.median(e[n // 5:n * 3 // 5])
    return min(m, int(np.nonzero(e > mid * .7)[0][-1] - 5) * w)
def cents(x, sr, n):
    """Quanto a nota gravada está acima da afinação, em cents, pelos 6 primeiros harmônicos."""
    a = x[int(.1 * sr):int(1.8 * sr)].astype(float); N = 1 << 20; S = sum(np.abs(np.fft.rfft(a[:, c] * np.hanning(len(a)), N)) ** 2 for c in range(a.shape[1])); f = 440 * 2 ** ((n - 69) / 12); hz = sr / N; num = den = 0
    for h in range(1, 7):
        i, j = int(f * h * 2 ** -.05 / hz), int(f * h * 2 ** .05 / hz)
        if j < len(S): c = 1200 * np.log2(np.arange(i, j) * hz / (f * h)); num += (S[i:j] * c).sum(); den += S[i:j].sum()
    return round(num / den)
for a in sys.argv[2:]:
    k, f = a.split('=', 1); sus, fix = '+' in k, '~' in k; k = k.strip('+~'); b = open(f, 'rb').read(); assert b[:4] == b'RIFF' and b[8:12] == b'sfbk', f
    ck = {}
    def walk(o, end):
        while o + 8 <= end:
            t, n = b[o:o + 4], struct.unpack('<I', b[o + 4:o + 8])[0]
            if t == b'LIST': walk(o + 12, min(end, o + 8 + n))
            else: ck[t.decode('latin1')] = (o + 8, n)
            o += 8 + n + (n & 1)
    walk(12, len(b)); u = lambda f, o: struct.unpack_from('<' + f, b, o)
    pcm = np.frombuffer(b, '<i2', ck['smpl'][1] // 2, ck['smpl'][0]); sh = lambda i: u('IIIIIBbHH', ck['shdr'][0] + i * 46 + 20)
    names = [b[ck['phdr'][0] + i * 38:][:20].split(b'\0')[0].decode('latin1') for i in range(ck['phdr'][1] // 38 - 1)]
    regs = []; ib = ck['ibag'][0]; ig = ck['igen'][0]
    for i in range(ck['ibag'][1] // 4 - 1):
        g = {}
        for j in range(u('H', ib + i * 4)[0], u('H', ib + i * 4 + 4)[0]): op, v = u('Hh', ig + j * 4); g[op] = v
        if 53 not in g: print(k, 'zona global', g); continue
        s = sh(g[53]); vel = g.get(44, 0x7f00) & 0xffff; regs.append({'v': vel & 255, 'root': g.get(58, -1) if g.get(58, -1) >= 0 else s[5], 'tune': g.get(51, 0) * 100 + g.get(52, 0) + s[6], 's': s, 'g': g})
    print(k, names, len(regs), 'zonas; geradores do primeiro:', regs[0]['g'], '; laços:', sum((r['g'].get(54, 0) & 3) in (1, 3) for r in regs))
    vs = sorted({r['v'] for r in regs}); by = {}
    for r in regs: by.setdefault((vs.index(r['v']), r['root']), []).append(r)
    out = []
    for (l, n), rs in sorted(by.items()):
        s = rs[0]['s']; ch = [pcm[r['s'][0]:r['s'][1]] for r in sorted(rs[:2], key=lambda r: r['s'][8] != 4)]; m = min(map(len, ch)); m = held(ch, m, s[4]) if sus else m; f = f'sf2/{k}_{l}_{n}.wav'
        with wave.open(f'{W}/{f}', 'wb') as w: w.setnchannels(len(ch)); w.setsampwidth(2); w.setframerate(s[4]); w.writeframes(np.stack([c[:m] for c in ch], 1).tobytes())
        z = {'src': f, 'layer': l, 'root': n, 'tune': rs[0]['tune'] - (cents(np.stack([c[:m] for c in ch], 1), s[4], n) if fix else 0)}
        if (rs[0]['g'].get(54, 0) & 3) in (1, 3): z['loop'] = [s[2] - s[0], s[3] - s[0]]
        out.append(z)
        if n % 12 == 0:
            x = np.stack([c[:m] for c in ch], 1) / 32768; q = [np.sqrt((x[int(m * p):int(m * p) + 2205] ** 2).mean()) for p in (.05, .2, .4, .6, .8, .95)]; print('  nota', n, f'{m / s[4]:.2f}s pico {np.abs(x).max():.2f} nível', ' '.join(f'{20 * np.log10(v + 1e-9):.0f}' for v in q))
    L[k] = out
json.dump(L, open(f'{W}/lista.json', 'w'))
