"""A castle guard, whatever its house: one skeleton, two bodies (stout and tall), the full dress of the Pope's Swiss Guard in the
house's colours (Ed, 2026-12-27): broad stripes, puffed sleeves and breeches, a white ruff, gaiters, a plumed morion; a halberd and a lantern.
The head, the feet and what hangs behind are the house's own (heads.py). Made with the storybook crew's kit, in metres, facing -y."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'storybook'))
from crewkit import *

STEEL, STEEL_D, BRASS, WOOD, LEATHER = '#aab4c4', '#76819a', '#d9a441', '#8a5a36', '#5b3b2c'
CREAM, BLACK = '#f6ecd6', '#2a2730'

# leg: hip height; torso: hip to neck; w, d: half width and depth at the belt; belly: how far it goes before him
BODIES = {
    'stout': dict(leg=.27, torso=.44, w=.205, d=.17, belly=1.22, arm=.155, head=.05, foot=1.0),
    'tall': dict(leg=.56, torso=.55, w=.165, d=.125, belly=1.05, arm=.205, head=.06, foot=1.12),
}
N = 16


class Body:
    def __init__(self, kind, **over):
        self.kind = kind
        b = self.b = {**BODIES[kind], **over}
        leg, tor, w, d = b['leg'], b['torso'], b['w'], b['d']
        z = lambda t: leg + tor * t
        self.neck, self.sh, self.belt = z(1), z(.86), z(.10)
        #            height, half width, before, behind: a doublet, with a short skirt to it
        self.rows = [(z(-.05), w * 1.20, d * 1.26, d * 1.24), (z(.07), w * 1.03, d * 1.10, d * 1.04), (z(.13), w * 1.02, d * (b['belly'] * .6 + .46), d * 1.02), (z(.34), w * 1.05, d * b['belly'], d * 1.0),
                     (z(.56), w * 1.01, d * (b['belly'] * .5 + .58), d * .98), (z(.74), w * .95, d * 1.06, d * .95), (z(.88), w * .78, d * .82, d * .80), (z(1), w * .42, d * .50, d * .50)]
        a, x, s = b['arm'], w * .74, self.sh
        self.x = w * .60
        self.headz = self.neck + b['head']
        L = b.get('neckup', 0)
        nk = [(0, 0, self.neck), (0, 0, self.neck + L * .5)]
        self.H0 = A(0, -.01, self.headz + L)
        B = {'root': (None, (0, 0, leg)), 'hips': ('root', (0, 0, leg)), 'spine': ('hips', (0, 0, z(.3))), 'chest': ('spine', (0, 0, z(.6))), 'neck': ('chest', nk[0]), 'neck2': ('neck', nk[1]), 'head': ('neck2', tuple(self.H0))}
        for S, g in (('L', 1), ('R', -1)):
            e, h = A(g * (x + a * .72), .01, s - a * .70), A(g * (x + a * 1.24), -.03, s - a * 1.55)
            B.update({f'arm{S}': ('chest', (g * x, 0, s)), f'fore{S}': (f'arm{S}', tuple(e)), f'hand{S}': (f'fore{S}', tuple(h)),
                      f'thigh{S}': ('hips', (g * self.x, 0, leg)), f'shin{S}': (f'thigh{S}', (g * self.x * 1.04, -.012, leg * .56)), f'foot{S}': (f'shin{S}', (g * self.x * 1.08, .01, .05)),
                      f'ear{S}': ('head', (g * .13, .02, self.H0[2] + .30)), f'tip{S}': (f'ear{S}', (g * .2, .02, self.H0[2] + .45))})
        for i in range(5):
            B[f'tail{i}'] = (f'tail{i - 1}' if i else 'hips', (0, d * 1.1 + .11 * i, z(.02)))
        for S, x_ in (('L', w * .8), ('M', 0), ('R', -w * .8)):
            B[f'cape{S}1'] = ('chest', (x_, d * .8, s)); B[f'cape{S}2'] = (f'cape{S}1', (x_ * 1.3, d * 1.5, z(.35)))
        # What comes off him has a bone of its own: his helmet, and what each hand holds, with the bone where the hand has hold of it.
        B['helmet'] = ('head', tuple(self.H0))
        for S, g, name in (('R', -1, 'halberd'), ('L', 1, 'lantern'), ('L', 1, 'treat')):
            h, d = A(*B[f'hand{S}'][1]), unit(A(*B[f'hand{S}'][1]) - A(*B[f'fore{S}'][1])); palm = A(-g * .8, 0, -.4)
            B[name] = (f'hand{S}', tuple(h + d * .052 + unit(palm - d * palm.dot(d)) * .030))
        self.keys = self.on(-1.15, self.belt - .01, .035); B['keys'] = ('hips', tuple(self.keys))      # a gaoler's, at his right
        if 'treat' in b: B['treat'] = (b['treat'], B['tail0'][1])
        self.rig = Rig(B)

    def on(self, a, h, out=0.):
        """A place on the coat: a in radians from straight before him to his left, at a height."""
        zs = [r[0] for r in self.rows]; w, f, b = (np.interp(h, zs, [r[k] for r in self.rows]) for k in (1, 2, 3)); c = math.cos(a)
        p = A(math.sin(a) * w, -c * (f if c > 0 else b), h); n = unit(A(math.sin(a) / w, -c / (f if c > 0 else b), 0)); return p + n * out

    def weights(self, h):
        leg, tor = self.b['leg'], self.b['torso']; t = (h - leg) / tor
        if t < .15: return {'hips': 1}
        if t < .45: return {'hips': 1 - (t - .15) / .3, 'spine': (t - .15) / .3}
        if t < .75: return {'spine': 1 - (t - .45) / .3, 'chest': (t - .45) / .3}
        return {'chest': 1} if t < .95 else {'chest': .5, 'neck': .5}


def stripe(hs, i):
    """The colour of a stripe, counted from the middle: painted on, so that they cost nothing."""
    return hs['colours'][i % 2]


def coat(M, B, hs):
    """The doublet, in broad stripes, with a belt and the house's beast on its buckle."""
    P = rings(B.rows, N); W = [B.weights(r[0]) for r in B.rows]; c3 = hs['third']

    def w(r, c):
        if r > 0: return W[r]
        x = math.sin(2 * math.pi * c / N); return {'hips': .70, 'thighL': .30 * (.5 + .5 * x), 'thighR': .30 * (.5 - .5 * x)}
    s = M.grid(P, w, lambda r, c: LEATHER if r == 1 else stripe(hs, (c + 1) // 2), True, CLOTH, soft=.5)
    M.cap(s.row(0), (0, 0, B.rows[0][0] + .03), 'hips', stripe(hs, 1), CLOTH, flip=True); return s


def buckle(M, B, hs):
    """A brass plate as large as pride allows, with the beast on it."""
    from arms import FIGURES
    h, a, z = .080 * B.b.get('plate', 1), .080 / (B.b['w'] * .95), B.belt + .012; n = 4
    P = np.array([[B.on(x, z + y, .022) for x in np.linspace(-a, a, n + 1)] for y in np.linspace(-h, h, n + 1)]); s = M.grid(P, B.weights(B.belt), BRASS, False, METAL, soft=.3)
    P2 = np.array([P[0], P[0] * A(1, 1, 1) + A(0, .03, 0)]); M.grid(P2[::-1], B.weights(B.belt), '#a87a2c', False, METAL); M.grid(np.array([P[-1], P[-1] + A(0, .03, 0)]), B.weights(B.belt), '#a87a2c', False, METAL)
    for g in (0, -1): M.grid(np.array([P[:, g], P[:, g] + A(0, .03, 0)] if g else [P[:, g] + A(0, .03, 0), P[:, g]]), B.weights(B.belt), '#a87a2c', False, METAL)
    for poly, tone in FIGURES[hs['figure']]: M.decal(s, np.array(poly) * 1.62 + A(n / 2, n / 2), '#2b2230' if tone else BRASS, .003 + .001 * (tone == 0))


def keyring(M, B):
    """A gaoler's keys, hanging from his belt: a ring as large as his responsibilities."""
    c = B.keys; t = np.linspace(0, 2 * math.pi, 9); M.tube([c + A(0, math.sin(x) * .062, -.055 + math.cos(x) * .062) for x in t], [.007] * 9, 'keys', STEEL_D, n=4, mat=METAL)
    for y, turn, L, col in ((-.022, -14, .17, BRASS), (.020, 16, .14, STEEL)): M.key(c + A(-.004, y, -.110), L, 'keys', rx(turn) @ rz(90), col)


def neck(M, B, col, r=.080, up=.10):
    """What the head stands on."""
    z = B.neck; h = B.H0[2] + up
    M.tube([(0, 0, z - .05), (0, 0, lerp(z, h, .5)), (0, -.005, h)], [r * 1.12, r, r * .95], [{'chest': .7, 'neck': .3}, 'neck', 'head'], col, n=9)


def limbs(M, B, hs, curl=(.75, .75), hand=None, feather=False):
    """Sleeves in two puffs and a tight cuff; breeches like two striped pumpkins; and gaiters, or whatever legs he was born with."""
    R = B.rig; col = hand or hs['fur']; k = B.b['foot']; c3 = hs['third']; st = lambda off=0: (lambda r, c: stripe(hs, c // 2 + off))
    for S, g, cu in (('L', 1, curl[0]), ('R', -1, curl[1])):
        p, q, h = (R.at(f'{n}{S}') for n in ('arm', 'fore', 'hand')); u, v, w = f'arm{S}', f'fore{S}', f'hand{S}'; d = unit(h - q); j = 1.0 * k; o = 0 if g > 0 else 1
        band = lambda f: (lambda r, c: c3 if f.get(r) else stripe(hs, c // 2 + o))
        M.tube([p - A(g * .035, 0, -.01), lerp(p, q, .16), lerp(p, q, .46), lerp(p, q, .78), lerp(p, q, .86), lerp(q, h, .02), lerp(q, h, .30), lerp(q, h, .62), lerp(q, h, .64), lerp(q, h, .88), lerp(q, h, .90), h],
               [.050 * j, .092 * j, .104 * j, .070 * j, .048 * j, .070 * j, .066 * j, .042 * j, .058 * j, .060 * j, .034 * j, .030 * j],
               [{'chest': .6, u: .4}, {u: .85, 'chest': .15}, u, u, {u: .75, v: .25}, {u: .4, v: .6}, v, v, v, v, v, {v: .6, w: .4}], lambda r, c: c3 if r == 3 else ('#fffaf0' if r in (7, 8) else (col if r >= 9 else stripe(hs, c // 2 + o))), n=8, up=(0, -1, 0), mat=CLOTH, soft=.45)
        paw(M, g, h, d, (-g * .8, 0, -.4), w, col, cu, 1.0 * k, flen=1.25 if feather else 1.0, spread=1.3 if feather else 1)
        t, sh, f = (R.at(f'{n}{S}') for n in ('thigh', 'shin', 'foot')); T, H_, F = f'thigh{S}', f'shin{S}', f'foot{S}'; L = B.b['leg']; fat = (.122 if B.kind == 'tall' else .128) * B.b.get('breeches', 1); kn = lerp(t, sh, .98)
        M.tube([t + A(0, 0, .055), lerp(t, kn, .06), lerp(t, kn, .44), lerp(t, kn, .82), kn, lerp(sh, f, .16)], [.075, fat * .96, fat * 1.12, fat * .98, fat * .52, fat * .56],
               [{'hips': .6, T: .4}, {'hips': .25, T: .75}, T, {T: .92, H_: .08}, {T: .5, H_: .5}, {T: .2, H_: .8}], lambda r, c: c3 if r == 4 else stripe(hs, c // 2 + o), n=12, up=(0, -1, 0), mat=CLOTH, soft=.45, tip=.0)
        if hs.get('bird'):
            M.tube([lerp(sh, f, .10), lerp(sh, f, .5), f], [.024, .020, .022], [H_, H_, {H_: .5, F: .5}], hs['foot'], n=7, tip=.004)
            o_ = A(f[0], f[1], 0)      # webbed, or clawed
            for i in (-1, 0, 1):
                e = o_ + A(g * .008 + i * .062, -.135 + abs(i) * .025, .012)
                M.tube([o_ + A(0, .02, .035), lerp(o_, e, .55) + A(0, 0, .024), e], [.022, .020, .012], F, hs['foot'], n=5, tip=.012, base=True)
                if hs['bird'] == 'web' and i < 1:
                    e2 = o_ + A(g * .008 + (i + 1) * .062, -.135 + abs(i + 1) * .025, .012); v3 = [M.vert(x, F) for x in (o_ + A(0, -.01, .030), e + A(0, .012, .004), e2 + A(0, .012, .004))]; M.tri(*v3, hs['foot'], FUR, .2); M.tri(*v3[::-1], hs['foot'], FUR, .2)
            M.tube([o_ + A(0, .01, .03), o_ + A(0, .062, .010)], [.018, .010], F, hs['foot'], n=5, tip=.01)
        else:
            M.tube([lerp(sh, f, .12), lerp(sh, f, .45), lerp(sh, f, .85), f + A(0, -.004, -.004)], [.052 * k, .053 * k, .042 * k, .056 * k], [H_, H_, {H_: .6, F: .4}, F], st(o), n=8, tip=.004, mat=CLOTH)
            o_ = A(f[0], f[1], 0); sc = hs.get('shoe', BLACK)
            M.tube([o_ + A(0, .045, .040) * k, o_ + A(0, .005, .042) * k, o_ + A(g * .006, -.055, .038) * k, o_ + A(g * .012, -.110, .032) * k, o_ + A(g * .016, -.145, .036) * k],
                   [(.036 * k, .038 * k), (.048 * k, .042 * k), (.050 * k, .038 * k), (.047 * k, .032 * k), (.026 * k, .022 * k)], F, sc, n=8, tip=.014, base=True, phase=math.pi / 8, soft=.35)


def ruff(M, B, r=.17, z=0., th=.034, col='#fffaf0', n=20, at='neck'):
    """A pleated collar, for those who think much of themselves."""
    a = np.arange(n) * 2 * math.pi / n; zz = B.neck + z + th * .5
    out = [np.stack([np.sin(a) * q, -np.cos(a) * q * .95, zz + (th * (np.arange(n) % 2 * 2 - 1)) * k + e], 1) for q, k, e in ((.07, .2, .012), (r, 1, 0), (r * .96, 1, -.026), (.07, .2, -.030))]
    M.grid(np.array(out), at if at != 'neck' else {'chest': .5, 'neck': .5}, col, True, CLOTH, flip=False, soft=.15)


# ---------------------------------------------------------------- hats
def dome(M, at, rows, col, n=12, w='head', tilt=(0, 0, 0), mat=METAL, tip=None, soft=.4):
    """A hat turned on a wheel: rows of (radius, height), from the brim's under side up."""
    R = euler(*tilt); a = np.arange(n) * 2 * math.pi / n + math.pi / n; P = []
    for q in rows:
        r, h = q[:2]; dy = q[2] if len(q) > 2 else 0; P.append(np.stack([np.sin(a) * r, -np.cos(a) * r + dy, np.full(n, float(h))], 1) @ R.T + A(*at))
    s = M.grid(np.array(P), w, col, True, mat, soft=soft)
    M.cap(s.row(-1), A(*at) + R @ A(0, rows[-1][2] if len(rows[-1]) > 2 else 0, tip if tip is not None else rows[-1][1] + rows[-1][0] * .3), w, col(len(rows) - 2, 0) if callable(col) else col, mat, soft); return s


def morion(M, at, r, hs, tilt=(-4, 0, 0), plume=1.0, comb=1.0, flat=1.0, w='helmet', col=STEEL):
    """A morion: a steel boat upside down, a comb along the top of it, and a plume."""
    R = euler(*tilt); at = A(*at); n = 14; a = np.arange(n) * 2 * math.pi / n; c, s = np.cos(a), np.sin(a); T = lambda p: np.asarray(p) @ R.T + at; up = np.abs(c) ** 1.6
    rows = [(r * .94, r * .96, -.02 * np.ones(n)), (r * 1.22, r * 1.72, r * (.52 * up - .13)), (r * 1.20, r * 1.68, r * (.52 * up - .07)), (r * 1.03, r * 1.05, r * (.06 + .05 * up)), (r * 1.02, r * 1.04, r * (.24 + .02 * up)), (r * .93, r * .97, np.full(n, r * .58 * flat)), (r * .58, r * .64, np.full(n, r * .90 * flat))]
    g = M.grid(np.array([T(np.stack([s * x, -c * y, z], 1)) for x, y, z in rows]), w, lambda i, j: hs['third'] if i == 3 else (STEEL_D if i == 0 else col), True, METAL, soft=.4); M.cap(g.row(-1), T(A(0, 0, r * 1.02 * flat)), w, col, METAL, .4)
    t = np.radians(np.linspace(12, 168, 8)); lo = [A(0, -math.cos(x) * r * .98, r * (.10 + .86 * flat * math.sin(x))) for x in t]; hi = [A(0, -math.cos(x) * r * 1.22, r * (.10 + (.92 * flat + .50 * comb) * math.sin(x))) for x in t]
    for g_ in (1, -1): M.grid(np.array([[T(p + A(g_ * .016, 0, 0)) for p in lo], [T(p + A(g_ * .005, 0, 0)) for p in hi]]), w, col, False, METAL, soft=.3, flip=g_ > 0)
    if plume:
        b = A(0, r * 1.02, r * .20); q = curve([b, b + A(0, .045, .10) * plume, b + A(0, .020, .24) * plume, b + A(0, .10, .33) * plume, b + A(0, .23, .27) * plume, b + A(0, .27, .13) * plume], 9)
        M.tube([T(x) for x in q], [x * (.5 + .5 * plume) for x in (.012, .030, .044, .052, .056, .054, .046, .034, .016)], w, [hs['third']] * 5 + [hs['plume']] * 3, n=6, tip=.03, mat=CLOTH, soft=.3)


# ---------------------------------------------------------------- what he carries, as models of their own
PROP = Rig({'root': (None, (0, 0, 0))})


def slab(M, pts, y, col, mat=METAL):
    """A flat plate cut to an outline in x and z, y thick, thinner at its edges."""
    pts = np.array(pts, float); n = len(pts); c = pts.mean(0)
    a = [M.vert((p[0], -y * .2, p[1]), 'root') for p in pts]; b = [M.vert((p[0], y * .2, p[1]), 'root') for p in pts]
    f, k = M.vert((c[0], -y, c[1]), 'root'), M.vert((c[0], y, c[1]), 'root')
    for i in range(n):
        j = (i + 1) % n; M.tri(a[i], a[j], f, col, mat, .1); M.tri(b[j], b[i], k, col, mat, .1); M.tri(a[j], a[i], b[i], col, mat, .1); M.tri(a[j], b[i], b[j], col, mat, .1)


def halberd(hs, long=1.95):
    M = Model(PROP); a, b = hs['colours']; L = long; kind = hs.get('blade', 'axe')
    M.tube([(0, 0, 0), (0, 0, L * .5), (0, 0, L)], [.016, .015, .014], 'root', WOOD, n=6, base=True)
    M.tube([(0, 0, -.03), (0, 0, .05)], [.012, .021], 'root', STEEL_D, n=6, base=True, tip=.01, mat=METAL)
    z = L - .10
    if kind == 'fork':                              # the mice's toasting fork, with a cheese on it
        M.tube([(-.085, 0, z + .20), (-.080, 0, z + .06), (0, 0, z + .01), (.080, 0, z + .06), (.085, 0, z + .20)], [.008, .013, .015, .013, .008], 'root', STEEL, n=5, mat=METAL, tip=.02, base=True)
        M.tube([(0, 0, z), (0, 0, z + .26)], [.013, .008], 'root', STEEL, n=5, mat=METAL, tip=.025)
        q = [(-.075, .10), (.095, .10), (.095, .17), (-.075, .22)]
        g = M.grid(np.array([[(x, y, z + h) for x, h in q] for y in (-.045, .045)]), 'root', '#f4c542', True, FUR, soft=.1)
        for r, fl in ((0, 1), (1, 0)):
            v = g.row(r); t = [(v[0], v[1], v[2]), (v[0], v[2], v[3])]
            for x in t: M.tri(*(x if fl else x[::-1]), '#f7d565', FUR, .1)
    else:
        blade = {'axe': [(.012, -.10), (.06, -.115), (.155, -.15), (.185, -.03), (.155, .10), (.06, .055), (.012, .05)], 'moon': [(.012, -.06), (.05, -.09), (.13, -.20), (.20, -.05), (.13, .13), (.10, -.03), (.012, .0)],
                 'wing': [(.012, -.05), (.07, -.13), (.09, -.06), (.15, -.10), (.16, -.01), (.21, .02), (.12, .09), (.012, .06)]}[kind]
        slab(M, [(x, z + h) for x, h in blade], .014, STEEL)
        slab(M, [(-.012, z - .05), (-.012, z + .035), (-.07, z + .02), (-.13, z - .045), (-.065, z - .03)], .012, STEEL)
        slab(M, [(-.022, z + .06), (.022, z + .06), (.030, z + .13), (0, z + .33), (-.030, z + .13)], .014, STEEL)
        M.tube([(0, 0, z - .16), (0, 0, z + .08)], [.022, .022], 'root', STEEL_D, n=6, base=True, tip=.01, mat=METAL)
    # a tassel in the house's colours
    M.tube([(0, 0, z - .17), (0, 0, z - .20), (0, 0, z - .30)], [.022, .034, .046], 'root', [b, a], n=8, tip=-.02, base=True, mat=CLOTH, soft=.2)
    return M


def lantern(hs):
    M = Model(PROP); a, b = hs['colours']; t = np.arange(6) * math.pi / 3
    M.tube([(.032 * math.cos(x), 0, -.03 + .034 * math.sin(x)) for x in np.linspace(0, 2 * math.pi, 8)], [.006] * 8, 'root', BRASS, n=4, mat=METAL)
    dome(M, (0, 0, -.13), [(.058, 0), (.078, .002), (.05, .040), (.016, .066)], STEEL_D, 6, 'root')
    P = [np.stack([np.cos(t) * r, np.sin(t) * r, np.full(6, z)], 1) for r, z in ((.058, -.255), (.062, -.245), (.062, -.13), (.056, -.125))]
    M.grid(np.array(P), 'root', lambda r, c: '#ffc65a' if r == 1 else BRASS, True, GLOW)
    for x in t: M.box((math.cos(x) * .062, math.sin(x) * .062, -.188), (.012, .012, .125), 'root', BRASS, rz(math.degrees(x)), METAL)
    dome(M, (0, 0, -.285), [(.050, 0), (.074, .006), (.070, .036)], BRASS, 6, 'root'); return M


def moved(f, R=np.eye(3), t=(0, 0, 0)):
    """A finished model somewhere else."""
    R = np.asarray(R); return {**f, 'P': f['P'] @ R.T + A(*t), 'N': f['N'] @ R.T}


def grip(p, S, at, d, palm, bend):
    """A hand round something at `at`: its fingers point along d, its palm looks along `palm`."""
    at, d, palm = A(*at), unit(A(*d)), unit(A(*palm)); p.reach((f'arm{S}', f'fore{S}', f'hand{S}'), at - d * .052 - palm * .030, bend, p.paw(S, d, palm)); return p


def attention(B, hs, turn=0, chin=-6, lean=-4, look=0, pole=None, lamp=None, tail=None):
    """At his post: chest out, chin up, halberd upright, lantern held out."""
    w, s = B.b['w'], B.sh; x = w + B.b['arm'] * .95
    pole = pole or (-x - .035, -.13); p = Pose(B.rig, turn=(0, 0, turn), chest=(lean, 0, 0), spine=(lean * .5, 0, 0), neck=(-lean, 0, 0), head=(chin, 0, look))
    p.solve(); Rt = rz(turn); h = s - B.b['arm'] * .42
    grip(p, 'R', Rt @ A(pole[0], pole[1], h), Rt @ A(.35, -1, 0), Rt @ A(-1, -.3, 0), Rt @ A(-1, .6, -.4))
    l = A(*(lamp or (x * .98, -.20, s - B.b['arm'] * .95))); grip(p, 'L', Rt @ l, Rt @ A(.0, -1, -.25), Rt @ A(-.2, 0, -1), Rt @ A(1, .6, -.3))
    if tail: p.chain([f'tail{i}' for i in range(5)], tail)
    return p, dict(pole=(Rt @ rz(180), Rt @ A(pole[0], pole[1], 0)), lamp=(Rt, Rt @ (l + A(0, 0, -.01))))
