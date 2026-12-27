"""Cria um SoundFont mínimo (senoide em loop, Lá 440) para testar o importador."""
import struct, math, sys
def ck(t, d): return t + struct.pack('<I', len(d)) + d + (b'\0' if len(d) & 1 else b'')
def lst(t, *c): return ck(b'LIST', t + b''.join(c))
sr, n = 44100, 4410
smpl = b''.join(struct.pack('<h', int(16000 * math.sin(2 * math.pi * 440 * i / sr))) for i in range(n)) + b'\0' * 92
nm = lambda s: s.encode().ljust(20, b'\0')
g = lambda op, v: struct.pack('<Hh', op, v)
phdr = nm('Seno teste') + struct.pack('<HHHIII', 0, 0, 0, 0, 0, 0) + nm('EOP') + struct.pack('<HHHIII', 0, 0, 1, 0, 0, 0)
bag = struct.pack('<HHHH', 0, 0, 1, 0)
inst = nm('Seno') + struct.pack('<H', 0) + nm('EOI') + struct.pack('<H', 1)
igen = struct.pack('<HBB', 43, 0, 127) + g(38, -2400) + g(54, 1) + g(53, 0)
ibag = struct.pack('<HHHH', 0, 0, 4, 0)
shdr = nm('seno') + struct.pack('<IIIIIBbHH', 0, n, 441, 4410 - 441, sr, 69, 0, 0, 1) + nm('EOS') + struct.pack('<IIIIIBbHH', 0, 0, 0, 0, 0, 0, 0, 0, 0)
pd = lst(b'pdta', ck(b'phdr', phdr), ck(b'pbag', bag), ck(b'pmod', b'\0' * 10), ck(b'pgen', g(41, 0) + g(0, 0)), ck(b'inst', inst), ck(b'ibag', ibag), ck(b'imod', b'\0' * 10), ck(b'igen', igen + g(0, 0)), ck(b'shdr', shdr))
body = b'sfbk' + lst(b'INFO', ck(b'ifil', struct.pack('<HH', 2, 1))) + lst(b'sdta', ck(b'smpl', smpl)) + pd
open(sys.argv[1], 'wb').write(b'RIFF' + struct.pack('<I', len(body)) + body)
