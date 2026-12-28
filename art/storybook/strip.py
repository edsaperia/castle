"""Film strips of clips, drawn quickly and roughly, for looking at movement while making it.

  python strip.py fox out.png [--yaw 60] [--frames 8] [--set wall] clip [clip ...]
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from acting import load
from crewkit import A, hexrgb, rz

F, MOVES = load(sys.argv[1])
CEILING, CLIPS, ROPE_END, WALL = MOVES.CEILING, MOVES.CLIPS, MOVES.ROPE_END, MOVES.WALL

BASE = F.make('neutral')
V0 = np.array(BASE.V)
T = np.array([t[:3] for t in BASE.T])
K = np.array([hexrgb(t[3]) if isinstance(t[3], str) else t[3] for t in BASE.T])
BONES = list(F.RIG.bones)
WT = np.array([[w.get(b, 0) for b in BONES] for w in BASE.W])
WT /= WT.sum(1, keepdims=True)
HIDE = np.array([max(BASE.W[a], key=BASE.W[a].get) == 'bow' for a in T[:, 0]])
SUN = A(-.45, -.55, .7) / np.linalg.norm(A(-.45, -.55, .7))


def bent(pose):
    S = getattr(pose, "p", pose).solve()
    M = np.zeros((len(BONES), 3, 4))
    for i, b in enumerate(BONES):
        R, p = S[b]
        M[i, :, :3], M[i, :, 3] = R, p - R @ F.RIG.at(b)
    X = np.einsum('vb,bij->vij', WT, M)
    return np.einsum('vij,vj->vi', X[:, :, :3], V0) + X[:, :, 3]


def draw(d, P, yaw, x, y, size, bow=False, extra=()):
    tris = [(P[T[~HIDE | bow]], K[~HIDE | bow])] + list(extra)
    R = rz(yaw)
    out = []
    for q, k in tris:
        q = q @ R.T
        n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
        n = np.where(n[:, 1:2] > 0, -n, n)      # seen from both sides
        light = .52 + .55 * np.clip(n @ SUN, 0, 1)
        out.append((q, np.clip(k * light[:, None], 0, 1), q[:, :, 1].mean(1)))
    q, c, z = (np.concatenate([o[i] for o in out]) for i in range(3))
    for i in np.argsort(-z):
        a = q[i]
        d.polygon([(x + p[0] * size, y - (p[2] + p[1] * .10) * size) for p in a], fill=tuple(int(v * 255) for v in c[i]))


def slab(lo, hi, col):
    (a, b, c), (e, f, g) = lo, hi
    p = np.array([[a, b, c], [e, b, c], [e, f, c], [a, f, c], [a, b, g], [e, b, g], [e, f, g], [a, f, g]])
    q = [(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7), (4, 5, 6), (4, 6, 7), (0, 2, 1), (0, 3, 2)]
    return p[np.array(q)], np.tile(hexrgb(col), (12, 1))


def sets(name):
    if name.startswith('cl'):
        return [slab((-.5, WALL - .03, -.1), (.5, WALL, 1.9), '#cfc7b6')]
    if name.startswith('hang'):
        return [slab((-.45, -.8, CEILING), (.45, .7, CEILING + .03), '#cfc7b6')]
    if name == 'astride':
        return [slab((-.17, -.24, .37), (.17, .17, .395), '#6b4a2e'), slab((-.17, -.242, .70), (.17, -.215, .745), '#6b4a2e'), slab((-.5, -1.0, .60), (.5, -.29, .64), '#8d6a44')]
    if name.startswith('take'):
        h = (.9 if 'high' in name else .6) / F.SCALE
        near = {'fox': .34, 'mouse': .20, 'bat': .24, 'dachshund': .32}[sys.argv[1]] / F.SCALE
        return [slab((-.35, -near - .4, h - .03), (.35, -near, h), '#8d6a44')]
    if name in ('push', 'pull', 'lean on it'):
        return [slab((-.42, -1.41 / F.SCALE, 0), (.42, -.59 / F.SCALE, .82 / F.SCALE), '#b98d5a')]
    if name.startswith('bonk'):
        h = 1.75 if 'high' in name else 1.2
        return [slab((-.12, -.72 / F.SCALE, (h - .25) / F.SCALE), (.12, -.48 / F.SCALE, h / F.SCALE), '#9aa0a8')]
    if name in ('behind bars', 'waves through'):
        return [slab(((x - .5) * .1286 / F.SCALE - .016, -.418 / F.SCALE, 0), ((x - .5) * .1286 / F.SCALE + .016, -.382 / F.SCALE, 1.9 / F.SCALE), '#5a5a62') for x in range(-2, 4)]
    if name in ('at a lock', 'it gives'):
        y, z = -.39 / F.SCALE, 1.02 / F.SCALE
        return [slab((-.20, y - .02, z - .16), (.20, y, z + .16), '#b9b09c')]
    if name == 'out over the sill':
        return [slab((-.55, -.70 / F.SCALE, -1.2), (.55, -.35 / F.SCALE, .9 / F.SCALE), '#cfc7b6')]
    if name == 'on to the sill':
        return [slab((-.55, -.10 / F.SCALE, -1.2), (.55, .25 / F.SCALE, 0), '#cfc7b6')]
    if name.startswith('rope'):
        return [slab((-.014, -.014, ROPE_END), (.014, .014, 2.1), '#b08d55')]
    return []


def strip(names, yaw=60, frames=8, cell=190, high=1.95):
    size = cell / 1.25
    im = Image.new('RGB', (cell * frames, int(cell * high / 1.25 + 30) * len(names)), '#e9e2d2')
    d = ImageDraw.Draw(im)
    H = im.height // len(names)
    for r, n in enumerate(names):
        c = CLIPS[n]
        for i in range(frames):
            t = i / frames if c['loops'] else i / (frames - 1)
            P = bent(c['pose'](t))
            y = H * (r + 1) - 34
            d.line((cell * i, y, cell * (i + 1), y), fill='#b9b09c')
            draw(d, P, yaw, cell * (i + .5), y, size, n in ('aim', 'shot'), sets(n))
        d.text((6, H * r + 4), f"{n}  {c['seconds']:.2f} s", fill='#40382c')
    return im


if __name__ == '__main__':
    a = sys.argv[2:]
    o = {}
    while '--yaw' in a or '--frames' in a:
        for k in ('--yaw', '--frames'):
            if k in a:
                i = a.index(k)
                o[k[2:]] = int(a[i + 1])
                del a[i:i + 2]
    strip(a[1:], **o).save(a[0])
