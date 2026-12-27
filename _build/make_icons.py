"""Gera os ícones do app (PNG) sem dependências externas."""
import struct, zlib, pathlib
def draw(n):
    rows = bytearray()
    H = lambda h: bytes(int(h[i:i+2], 16) for i in (0, 2, 4))
    bg, felt, ink = H('17373d'), H('b3282d'), H('15191a')
    cols = [H(c) for c in ('f1ecdf', 'eab13c', 'e2694c', '8fc3d6')]
    for y in range(n):
        rows.append(0); v = y / n
        for x in range(n):
            u = x / n; c = bg
            if .18 <= u < .82:
                if .24 <= v < .28: c = felt
                elif .28 <= v < .76:
                    k = (u - .18) / .16; i = int(k); f = k - i
                    c = cols[i] if .03 < f < .97 else bg
                    if v < .56 and any(abs(k - b) < .29 for b in (1, 2, 3)): c = ink
            rows += c
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', n, n, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(bytes(rows), 9)) + ch(b'IEND', b'')
out = pathlib.Path(__file__).parent.parent / 'app' / 'icons'
for n in (192, 512): (out / f'icon-{n}.png').write_bytes(draw(n))
