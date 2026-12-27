"""The crew's outfits, from threadbare to finery: five of them, one to go with each tavern. The second is what they have always worn.

An outfit is the same body on the same bones: other colours for the cloth, more or fewer patches, a torn or a braided hem, and
a few pieces added. `dressed(F, 4)` makes an animal's `make` give it that outfit; `python export.py fox fox4.glb --outfit 4` writes it.
"""
import colorsys
import math
import numpy as np
import crewkit
from crewkit import *
from guild import *

STEPS = ('threadbare', 'patched', 'mended', 'prosperous', 'finery')
GOLDEN, GOLDEN_D, PEARL, RUBY, EMERALD, SAPPHIRE = '#ffc93f', '#d99a1f', '#fff6e8', '#e0213f', '#1fc07a', '#3f7bff'
ERMINE, SPOT = '#fffaf0', '#2a2230'
CLOTHS = {
    'fox': (TEAL, TEAL_D, TEAL_L, INK, INK_D, '#efe0bd'),
    'mouse': (GOLD, GOLD_D, GOLD_L, INK, INK_D),
    'bat': (PLUM, PLUM_L, '#8549a0', INK, INK_D, '#241932'),
    'dachshund': (BRICK, BRICK_D, INK, INK_D, '#2f3654', TEAL, TEAL_D, '#8a3526', '#8a5b36', '#a9824f', '#86643b'),
}
#            saturation, lightness: of each outfit's cloth, beside the second's
FADE = {1: (.52, .86), 2: (1, 1), 3: (1.10, 1.02), 4: (1.22, .88), 5: (1.35, .84)}
LEATHERS = {1: ('#a58d62', '#8b754e'), 3: (LEATHER, LEATHER_D), 4: ('#5a2f22', '#3c1f1a'), 5: ('#4a1626', '#35101d')}
METALS = {1: '#75695a', 3: '#e0ab45', 4: '#f2b93f', 5: GOLDEN}
SIGNS = {1: '#cbbd9e', 3: CREAM, 4: '#ffe19a', 5: GOLDEN}
THREADS = {1: '#b7a888', 3: '#f2cf7a', 4: GOLDEN, 5: GOLDEN}


def tone(col, step):
    h, l, s = colorsys.rgb_to_hls(*hexrgb(col))
    k, b = FADE[step]
    r = colorsys.hls_to_rgb(h, min(1, l * b), min(1, s * k))
    return '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in r)


def colours(who, step):
    if step == 2:
        return {}
    out = {c.lower(): tone(c, step) for c in CLOTHS[who]}
    out[LEATHER], out[LEATHER_D] = LEATHERS[step]
    out[BRASS], out[CREAM], out[THREAD] = METALS[step], SIGNS[step], THREADS[step]
    return out


class Dress:
    """A finished model, and what is put on it. Places are the finished model's own."""

    def __init__(self, F, M, who, step):
        self.F, self.M, self.who, self.step = F, M, who, step
        self.V = np.array(M.V)

    def surf(self, *cols):
        """The surfaces that have any cloth of these colours."""
        sids = {t[6] for t in self.M.T if t[3] in cols and t[6] >= 0}
        return [self.M.S[i] for i in sorted(sids)]

    def cells(self, s, pick, col):
        """Other colours for the squares (row, column) of a surface that `pick` says."""
        want = {tuple(v): 1 for (r, c), cell in s.cells.items() if pick(r, c) for v, _ in cell}
        self.M.T = [(*t[:3], col, *t[4:]) if tuple(t[:3]) in want else t for t in self.M.T]

    def drop(self, pick):
        """Leaves out triangles: what the outfit does not have."""
        self.M.T = [t for t in self.M.T if not pick(t)]

    def torn(self, s, by=.42, every=2, row=-1):
        """The hem in rags."""
        I = s.idx
        step = 1 if row == 0 else -2
        for c in range(I.shape[1]):
            k = by * (1 if c % every else .12) * (1 if c % 3 else 1.35)
            self.M.V[I[row, c]] = lerp(np.array(self.M.V[I[row, c]]), np.array(self.M.V[I[step, c]]), k)

    def braid(self, s, row, width=.10, col=GOLDEN, aspect=1.25, lift=.0035):
        n = s.idx.shape[1] - (0 if s.closed else 1)
        self.M.line(s, [(x + (.02 if x == 0 else -.02 if x == n else 0), row) for x in range(n + 1)], width, col, lift, aspect=aspect, taper=False)

    def motif(self, s, c, r, size, col, aspect=1.25):
        """A small lily, for brocade: four diamonds."""
        for x, y, w, h in ((0, -.30, .22, .46), (-.32, -.04, .15, .26), (.32, -.04, .15, .26), (0, .36, .12, .24)):
            q = np.array([(x - w, y), (x, y - h), (x + w, y), (x, y + h)]) * size / 2
            self.M.decal(s, q / A(1, aspect) + A(c, r), col, .003)

    def star(self, s, c, r, size, col, aspect=1.3):
        a = np.arange(8) * math.pi / 4
        k = np.where(np.arange(8) % 2, .30, 1) * size / 2
        self.M.decal(s, np.stack([np.sin(a) * k, np.cos(a) * k], 1) / A(1, aspect) + A(c, r), col, .003)

    def hole_in(self, s, c, r, size, aspect=1.25, col='#231d22'):
        """Where a moth has been."""
        a = np.arange(7) * 2 * math.pi / 7
        k = np.array([1, .7, 1.1, .8, 1, .65, .95]) * size / 2
        self.M.decal(s, np.stack([np.cos(a) * k, np.sin(a) * k], 1) / A(1, aspect) + A(c, r), col, .003)

    def fur(self, at, wide, deep, thick, w, tilt=0., spots=True, n=14, gap=0., col=ERMINE, lift=0.):
        """A roll of fur round something; `gap`, in degrees, is left open in front."""
        a = np.radians(np.linspace(gap, 360 - gap, n + 1 if gap else n, endpoint=bool(gap)))
        m, P = 6, []
        R = rx(tilt)
        for j, t in enumerate(a):
            d = A(math.sin(t), -math.cos(t), 0)
            k = thick * (1.10 if j % 2 else .90)
            P.append([A(*at) + R @ (d * A(wide, deep, 0) + d * math.cos(x) * k + A(0, 0, math.sin(x) * k * .92 + lift * (1 - math.cos(t)) / 2)) for x in np.arange(m) * 2 * math.pi / m])
        P = np.array(P)
        s = self.M.grid(P.transpose(1, 0, 2), w, col, not gap, FUR, soft=.7)
        I = s.idx
        for c in range(I.shape[1] - (1 if gap else 0)):
            q = I[m - 1][c], I[m - 1][(c + 1) % I.shape[1]], I[0][(c + 1) % I.shape[1]], I[0][c]
            self.M.tri(q[0], q[1], q[2], col, FUR, .7), self.M.tri(q[0], q[2], q[3], col, FUR, .7)
        if spots:
            for j in range(0, len(a), 2):
                d = R @ A(math.sin(a[j]), -math.cos(a[j]), 0)
                o = P[j].mean(0) + d * thick * .92 + A(0, 0, thick * .28)
                self.M.ball(o, (thick * .20, thick * .20, thick * .34), w, SPOT, n=4, rows=3)

    def gem(self, at, r, w, col, normal=(0, -1, 0), rim=GOLDEN):
        self.M.disc(at, r, 8, w, rim, normal=normal, thick=r * .35)
        n = unit(A(*normal))
        self.M.ball(A(*at) + n * r * .38, r * .60, w, col, n=6, rows=4, mat=EYE, soft=.05)

    def pearls(self, path, r, w, col=PEARL):
        for p in path:
            self.M.ball(p, r, w, col, n=5, rows=3, mat=EYE, soft=.7)

    def feather(self, at, way, side, L, wide, w, col, tip, n=6):
        """A plume that curls over at its end."""
        way, side = unit(A(*way)), unit(A(*side))
        over = unit(np.cross(side, way))
        P = []
        for i in range(n + 1):
            t = i / n
            mid = A(*at) + way * L * (t - .22 * t ** 3) + over * L * .42 * t ** 2.4
            k = wide * (math.sin(math.pi * min(1, t * .9 + .06)) ** .7) * (1.08 if i % 2 else .92)
            P.append([mid - side * k, mid + over * .006, mid + side * k])
        self.M.grid(np.array(P), w, lambda r, c: tip if r >= n - 2 else col, False, CLOTH, soft=.4)


# ---------------------------------------------------------------- each of them
def fox(d):
    M, F, k = d.M, d.F, d.step
    cape, scarf = M.cape, M.scarf
    sock = d.sock
    neck = {'chest': .35, 'neck': .65}
    front = {'chest': .8, 'neck': .2}
    if k == 1:
        d.torn(cape), d.torn(scarf, .5)
        M.patch(cape, (2.2, 3.2), 1.25, '#8f8468', 8, aspect=1.25), M.patch(cape, (6.2, 3.95), 1.0, '#6d7f8c', -14, aspect=1.25)
        d.hole_in(cape, 3.9, 4.1, .62), d.hole_in(cape, 9.0, 2.6, .5), d.hole_in(cape, 1.0, 4.2, .5)
        M.patch(sock, (1.2, 7.5), 1.0, '#8b7a92', -8, aspect=.8), M.patch(sock, (5.6, 8.2), .9, '#a06a4c', 10, aspect=.8)
    if k >= 3:
        d.braid(cape, 4.72, .11 if k == 3 else .16)
        d.braid(d.skirt, 2.72, .10 if k == 3 else .15, d.brass, 1.2)
        for z in (.80, .87, .94):        # buttons
            M.disc((0, -.125 if z < .9 else -.128, F.low(z)), .015 if k < 5 else .018, 7, {'spine': .5, 'chest': .5}, d.brass, thick=.008)
    if k == 3:
        d.cells(cape, lambda r, c: r == 4, d.col[INK]), d.braid(cape, 4.0, .08, d.brass)
        M.disc((0, -.150, F.low(1.045)), .034, 9, neck, d.brass, thick=.014, hole='#3a2418')
        d.feather((.165, .04, F.low(1.50)), (.25, .45, 1), (0, 1, -.35), .30, .036, 'head', TEAL_L, CREAM)
    if k >= 4:
        d.braid(cape, 4.38, .06)
        d.fur((0, .012, F.low(1.10)), .128, .124, .052 if k == 4 else .062, neck, tilt=-9, spots=k == 5)
        d.gem((0, -.196 if k == 4 else -.204, F.low(1.062)), .036 if k == 4 else .044, neck, EMERALD)
        d.feather((.165, .04, F.low(1.50)), (.25, .45, 1), (0, 1, -.35), .36 if k == 4 else .46, .044 if k == 4 else .058, 'head', TEAL_L if k == 4 else ERMINE, GOLDEN)
        for r, off in ((1.0, 1.0), (2.35, 1.0), (3.6, 0)):
            for c in np.arange(.9 + off * .9, 9.6, 1.8 if k == 5 else 3.6):
                if abs(c - 5) > 1.2 or r > 3:
                    d.motif(cape, c, r, .82, GOLDEN if k == 5 else tone(TEAL_L, 3))
        # a band round the sock, and a bow that nobody could miss
        for r in (7.5,) if k == 4 else (6.7, 7.5, 9.3):
            d.braid(sock, r, .16, GOLDEN, .8)
    if k == 5:
        d.cells(cape, lambda r, c: r == 4, ERMINE)
        d.M.D = [q for q in d.M.D if not (q[0] is cape and q[1][:, 1].min() > 4.0)]
        d.braid(cape, 4.02, .13)
        for c in np.arange(.5, 10, 1):
            M.decal(cape, np.array([(c - .10, 4.4), (c, 4.28), (c + .10, 4.4), (c, 4.76)]), SPOT, .003)
        # a gold chain over its tunic
        P = [A(.115 * math.sin(a), -.112 - .012 * math.cos(a), F.low(.905) + .060 * (1 - math.cos(a * 1.0)) * 1.4) for a in np.linspace(-1.35, 1.35, 11)]
        d.pearls(P, .0125, {'chest': 1}, GOLDEN)
        # the bow lies on the sock, one loop each way round the tail
        t = d.where(sock, 7.5, 3)
        out = unit(t - np.mean([d.where(sock, 7.5, c) for c in range(8)], 0))
        way = unit(d.where(sock, 7.5, 4) - d.where(sock, 7.5, 2))
        t = t + out * .012
        for sd in (1, -1):
            M.tube([t, t + way * sd * .045 + out * .012, t + way * sd * .098 - out * .004], [(.014, .014), (.024, .040), (.020, .052)], d.on(sock, 7.5), RUBY, n=6, up=out, base=True, tip=.004, mat=CLOTH)
        M.ball(t + out * .012, .026, d.on(sock, 7.5), GOLDEN, n=7, rows=4, mat=EYE)


def mouse(d):
    M, F, k = d.M, d.F, d.step
    cape, H = M.cape, F.H + A(0, 0, F.LIFT)
    hood = d.surf(d.col[GOLD_L.lower()] if k != 2 else GOLD_L)[0]
    neck = {'chest': .6, 'neck': .4}
    if k == 1:
        d.torn(cape)
        M.patch(cape, (3.0, 3.3), 1.35, '#7b8570', -8, aspect=1.3), M.patch(cape, (6.4, 4.3), 1.0, '#94685a', 10, aspect=1.3)
        d.hole_in(cape, 1.4, 3.9, .6), d.hole_in(cape, 10.8, 2.6, .55), d.hole_in(cape, 7.9, 3.9, .45)
        M.patch(hood, (4.6, 3.0), 1.1, '#7d7488', -10, aspect=1.0), M.patch(hood, (7.2, 2.6), .9, '#94685a', 14, aspect=1.0)
        d.hole_in(hood, 5.9, 3.7, .55)
    if k == 3:
        # a good red bow, tied by somebody else
        o = H + A(0, -.160, -.200)
        for sd in (1, -1):
            M.tube([o, o + A(sd * .035, -.004, .008), o + A(sd * .075, .010, .006)], [(.012, .012), (.014, .024), (.012, .036)], neck, '#c23a3a', n=6, base=True, tip=.004, mat=CLOTH)
        M.ball(o + A(0, -.010, 0), .016, neck, '#9c2830', n=6, rows=4, mat=CLOTH)
        d.cells(hood, lambda r, c: r == 0, '#fff0cf')
    if k >= 3:
        d.braid(cape, 4.7, .12 if k == 3 else .16, aspect=1.3)
        d.braid(hood, 1.5 if k == 3 else 2.0, .10, aspect=1.0)
    if k >= 4:
        # fur round the hood's edge
        n, m = 16, 5
        a = np.arange(n) * 2 * math.pi / n
        P = []
        for j, t in enumerate(a):
            c = math.cos(t)
            o = A(math.sin(t) * .200, -.108 + .055 * max(0, c) - .045 * max(0, -c) ** 2, .02 - c * (.195 if c > 0 else .181))
            out = unit(A(math.sin(t), 0, -c))
            r = (.026 if k == 4 else .031) * (1.1 if j % 2 else .9)
            P.append([H + o + out * math.cos(x) * r + A(0, -1, 0) * math.sin(x) * r for x in np.arange(m) * 2 * math.pi / m])
        P.append(P[0])
        P = np.array(P)
        s = M.grid(P[:, list(range(m)) + [0]], 'head', ERMINE, False, FUR, soft=.7)
        if k == 5:
            for j in range(1, n, 2):
                M.ball(P[j].mean(0) + A(0, -.026, 0), (.008, .008, .012), 'head', SPOT, n=4, rows=3)
        d.gem(H + A(0, -.160, -.196), .030 if k == 4 else .038, neck, SAPPHIRE)
        for r, off in ((1.25, 1), (2.75, 1), (3.55, 0)):
            for c in np.arange(.9 + off * .9, 11.6, 1.8 if k == 5 else 3.6):
                if abs(c - 6) > 1.5:
                    d.motif(cape, c, r, .86, '#fff0b8' if k == 5 else tone(GOLD_L, 3), 1.3)
    if k == 5:
        # a coronet, which it says was a present
        o = H + A(0, .01, .252)
        n = 10
        a = np.arange(n) * 2 * math.pi / n
        R = rx(-10)
        ring = lambda r, z: np.array([o + R @ A(math.sin(t) * r, -math.cos(t) * r, z + (.034 if z > .03 and j % 2 == 0 else 0)) for j, t in enumerate(a)])
        M.grid(np.array([ring(.088, 0), ring(.094, .012), ring(.094, .042), ring(.086, .040), ring(.080, 0)]), 'head', GOLDEN, True, METAL, soft=.2)
        for j in range(0, n, 2):
            M.ball(o + R @ A(math.sin(a[j]) * .093, -math.cos(a[j]) * .093, .084), .0125, 'head', PEARL, n=6, rows=4, mat=EYE)
        for j, col in ((0, RUBY), (1, EMERALD), (n - 1, SAPPHIRE)):
            M.ball(o + R @ A(math.sin(a[j]) * .095, -math.cos(a[j]) * .095, .024), .0125, 'head', col, n=6, rows=4, mat=EYE)
        c = d.keys
        M.ball(c + A(0, -.012, -.105), .017, 'keys', RUBY, n=6, rows=4, mat=EYE)
        d.recolour({'#cfd3da': GOLDEN, '#c57b45': GOLDEN_D})


def bat(d):
    M, F, k = d.M, d.F, d.step
    cape, H = M.cape, F.H
    wings = [s for s in M.S if s.idx.shape == (F.NR, F.NC) and not s.closed][-2:]
    neck = {'chest': .6, 'neck': .4}
    collar = M.S[M.S.index(cape) + 1]
    if k == 1:
        d.torn(cape, .35)
        for i, w in enumerate(wings):
            d.torn(w, .5)
            M.patch(w, (6.6, 2.6 - i * .5), 1.0, '#7c8478', 12, aspect=1.3), M.patch(w, (3.0 + i * 1.9, 1.35), .85, '#8f6a58', -10, aspect=1.3)
            d.hole_in(w, 5.4, 3.35, .55, 1.3), d.hole_in(w, 1.5, 2.6 + i * .4, .6, 1.3), d.hole_in(w, 7.4, 1.5, .4, 1.3)
        M.patch(cape, (8.2, 1.7), 1.0, '#7c8478', 9, aspect=1.35)
        d.torn(collar, .4)
    if k >= 3:
        # a waistcoat
        body = next(s for s in M.S if s.closed and s.idx.shape == (7, 12))
        d.cells(body, lambda r, c: 1 <= r <= 4 and c in (0, 1, 2, 9, 10, 11), {3: '#c9952e', 4: '#b3263c', 5: '#fff4de'}[k])
        d.cells(body, lambda r, c: r == 1 and c in (0, 11), {3: '#a87a22', 4: '#8c1a30', 5: '#ffe7b0'}[k])
        if k == 5:
            for c in (1.2, 2.2, 9.8, 10.8):
                for r in (2.4, 3.6):
                    d.motif(body, c, r, .6, GOLDEN, 1.0)
        d.braid(cape, 2.78, .10 if k == 3 else .15, aspect=1.35)
        for w in wings:
            d.braid(w, 3.72, .09, d.brass if k == 3 else GOLDEN, 1.3)
    if k >= 4:
        for w in wings:
            for c in (2, 4, 6):
                M.line(w, [(c, .02), (c, 1), (c, 2), (c, 3), (c, 3.7)], .17, GOLDEN if k == 5 else '#d9c5a0', .0045, taper=True)
        d.braid(collar, 1.86, .12, GOLDEN, .9)
        for sd in (1, -1):        # a clasp of two moons
            d.gem(A(sd * .072, -.176, .640), .024, neck, SAPPHIRE if k == 4 else RUBY)
        d.pearls([A(x, -.190, .640 - .020 * (1 - (x / .05) ** 2)) for x in (-.034, 0, .034)], .0095, neck, GOLDEN)
    if k == 5:
        for i, w in enumerate(wings):
            for c, r, z in ((1, .9, .62), (3, 1.4, .72), (5, .8, .6), (7, 1.6, .66), (1, 2.4, .6), (3, 2.9, .62), (5, 2.2, .78), (7, 3.0, .56), (.6, 3.3, .42), (6.1, 1.5, .34), (2.0, 1.9, .3), (4.2, 3.3, .34)):
                d.star(w, c, r, z, GOLDEN)
        for c, r in ((1.2, 1.2), (2.6, 2.1), (8.8, 1.2), (7.4, 2.1), (.8, 2.2), (9.2, 2.2)):
            d.star(cape, c, r, .62, GOLDEN, 1.35)
        # a pleated ruff under its own, as stiff as a plate
        n = 36
        a = np.arange(n) * 2 * math.pi / n
        P = []
        for r, wave in ((.115, .004), (.215, .020), (.250, .026)):
            P.append(np.stack([np.sin(a) * r * 1.05, -np.cos(a) * r * .98, .660 + wave * np.where(np.arange(n) % 2, 1, -1) - .05 * (r - .115) * (1 + np.cos(a)) * 2], 1))
        M.grid(np.array(P), neck, lambda r, c: ERMINE if r == 0 else '#ffffff', True, CLOTH, flip=True, soft=.15)
        # the mask is for the opera now
        for sd in (1, -1):
            o = H + A(sd * .188, -.075, .100)
            for j, (x, z, L) in enumerate(((1.0, .75, .17), (1.0, .25, .15), (.75, 1.2, .16))):
                d.feather(o, (sd * x, .25, z), (0, .5, 1) if j < 2 else (0, 1, 0), L, .022, 'head', (PLUM_L, '#4fc3c0', GOLDEN)[j], GOLDEN, n=4)
            M.ball(o, .017, 'head', RUBY, n=6, rows=4, mat=EYE)
        d.recolour({'#cfd3da': GOLDEN})


def dachshund(d):
    M, F, k = d.M, d.F, d.step
    coat = next(s for s in M.S if s.idx.shape == (11, 16))
    H = A(0, -.01, F.tall(1.095))
    on = lambda p: A(0, 0, F.tall(.955)) + (A(*p) + H - A(0, 0, F.tall(.955))) * F.BIG       # on the head
    neck = {'chest': .6, 'neck': .4}
    if k == 1:
        d.torn(coat, .45, row=0)
        for c, r, z, col, t in ((2.1, 6.0, 1.35, '#7d8a7a', 9), (6.4, 3.6, 1.4, '#8d8171', -8), (9.7, 5.3, 1.2, '#70788c', 12), (11.2, 2.2, 1.3, '#927a55', -10), (7.0, 7.4, 1.0, '#7d8a7a', 6)):
            M.patch(coat, (c, r), z, col, t, aspect=-1.05, lift=.003)
        d.hole_in(coat, 8.9, 3.0, .7, 1.05), d.hole_in(coat, 5.1, 7.2, .6, 1.05), d.hole_in(coat, 12.2, 5.0, .6, 1.05)
    if k >= 3:
        new = tone(INK, k)
        d.recolour({tone('#8a5b36', k): new, tone(TEAL, k): new, tone(TEAL_D, k): tone(INK_D, k), LEATHERS[k][1]: tone(INK_D, k)}, cloth=True)
        d.braid(coat, .62, .16, d.brass if k == 3 else GOLDEN, 1.0)
        d.braid(coat, .30, .08, d.brass, 1.0)
    if k == 3:
        # a cap that was bought, and a feather for it
        new = tone(TEAL, 3)
        d.recolour({tone('#a9824f', 3): new, tone('#86643b', 3): tone(TEAL_D, 3)})
        d.feather(on(A(.150, .02, .175)), (.35, .55, 1), (0, 1, -.4), .30, .042, 'head', RUBY, '#fff0cf')
        o = A(0, -.196, F.tall(.905))
        for sd in (1, -1):
            M.tube([o, o + A(sd * .04, -.004, .010), o + A(sd * .080, .012, .008)], [(.014, .012), (.016, .026), (.014, .038)], neck, '#f0dfb4', n=6, base=True, tip=.004, mat=CLOTH)
        M.ball(o + A(0, -.010, 0), .018, neck, tone(TEAL, 3), n=6, rows=4, mat=CLOTH)
    if k == 4:
        d.fur((0, -.012, F.tall(.945)), .150, .135, .050, neck, spots=False, col='#3a3040')
    if k >= 4:
        d.recolour({tone('#8a3526', k): GOLDEN_D})
        d.recolour({'#b9bec8': '#eef1f5' if k == 4 else GOLDEN, '#a8764a': '#5a2f22'})
        # the plan's ribbon, and a watch chain from button to pocket
        z = F.tall(.47)
        d.pearls([A(.02 + .115 * t, -.226 + .05 * t ** 2, z - .045 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 8)], .0095, {'belly': .6, 'spine': .4}, GOLDEN)
        hat = tone(INK, k) if k == 4 else '#2a2338'
        d.drop(lambda t: t[3] in (tone('#a9824f', k), tone('#86643b', k)))
        d.drop(lambda t: all('head' in M.W[i] for i in t[:3]) and t[3] in (METALS[k], '#fbf0d2', '#ffb63d'))
        M.D = [q for q in M.D if q[0] is not d.cap]
        # The top hat has a bone of its own, by which the game takes it off where there is no room for it.
        hatted = 'hat' if k == 5 else 'head'
        R = rx(-8)
        c = A(0, .01, .06)
        n = 14
        a = np.arange(n) * 2 * math.pi / n
        rows = ((.094, .118), (.104, .196), (.113, .200), (.118, .128), (.140, .124), (.170, .116), (.196, .078)) if k == 4 else \
               ((.094, .112), (.104, .200), (.113, .204), (.118, .120), (.142, .118), (.250, .126), (.292, .136))
        ring = lambda z, w: np.array([on(c + R @ A(math.sin(t) * w, -math.cos(t) * w * 1.03, z + (.018 * abs(math.sin(t)) ** 3 if w > .19 else 0))) for t in a])
        s = M.grid(np.array([ring(*q) for q in rows]), hatted, lambda r, j: (d.brass if k == 4 else RUBY) if r == 3 else hat, True, CLOTH, soft=.45)
        top = rows[-1][0] + (.014 if k == 4 else .002)
        M.cap(s.row(-1), on(c + R @ A(0, 0, top)), hatted, hat, CLOTH, soft=.45)
        M.cap(s.row(0), on(c + R @ A(0, 0, .096)), hatted, hat, CLOTH, flip=True)

        def light(o, r=.0165, high=.056):
            up = R @ A(0, 0, 1)
            M.tube([on(o), on(o + up * .010), on(o + up * .020)], [r * 1.5, r * 2.0, r * 2.1], hatted, GOLDEN, n=6, base=True, mat=METAL, soft=.2)
            M.tube([on(o + up * .012), on(o + up * high)], [r * 1.25, r * 1.1], hatted, '#fbf0d2', n=6, tip=0, soft=.4)
            M.tube([on(o + up * (high + .003)), on(o + up * (high + .016)), on(o + up * (high + .040))], [.006, .017, .009], hatted, '#ffb63d', n=6, tip=.026, base=True, mat=GLOW, soft=1)
        if k == 4:
            light(c + R @ A(0, -.172, .116))
        else:
            # a branch of three, on the crown of the hat
            o = c + R @ A(0, 0, .292)
            M.tube([on(o), on(o + R @ A(0, 0, .03))], [.045, .018], hatted, GOLDEN, n=8, base=True, mat=METAL, soft=.2)
            M.tube([on(o + R @ A(x, 0, z)) for x, z in ((-.105, .046), (-.095, .024), (-.05, .014), (0, .034), (.05, .014), (.095, .024), (.105, .046))], [.0125] * 7, hatted, GOLDEN, n=5, mat=METAL, soft=.2)
            for x, z in ((-.105, .046), (0, .040), (.105, .046)):
                light(o + R @ A(x, 0, z))
    if k == 5:
        I = coat.idx
        for r in (3, 5, 7):
            for c in range(16):
                if (r + c) % 2 and (r < 7 or c not in (3, 4, 5, 11, 12, 13)):
                    i = I[r, c]
                    p = np.array(M.V[i])
                    M.ball(p + unit(p * A(1, 1, 0)) * .006, .0115, M.W[i], PEARL, n=4, rows=3, mat=EYE, soft=.7)
        d.fur((0, -.012, F.tall(.945)), .150, .135, .058, neck)
        # a white bow under the chin
        o = A(0, -.212, F.tall(.905))
        for sd in (1, -1):
            M.tube([o, o + A(sd * .05, -.004, .012), o + A(sd * .098, .012, .010)], [(.016, .014), (.018, .032), (.016, .046)], neck, '#ffffff', n=6, base=True, tip=.004, mat=CLOTH)
        M.ball(o + A(0, -.012, 0), .021, neck, RUBY, n=7, rows=4, mat=EYE)


WEAR = {'fox': fox, 'mouse': mouse, 'bat': bat, 'dachshund': dachshund}


def dressed(F, step):
    """Has an animal's `make` give it this outfit. The faces go with it, for they are made the same way."""
    if step == 2:
        return
    who = F.__name__.split('_')[0]
    if who == 'dachshund' and step == 5:
        # The last of its bones, so that the others keep their numbers, by which the clips know them.
        F.RIG.bones['hat'] = ('head', A(0, -.01, F.tall(1.095) + .15))
    plain, patch, stitches = F.make, crewkit.Model.patch, crewkit.Model.stitches

    def make(*a, **o):
        if step >= 3:
            crewkit.Model.patch = lambda *a, **o: None
            crewkit.Model.stitches = lambda *a, **o: None
        try:
            M = plain(*a, **o)
        finally:
            crewkit.Model.patch, crewkit.Model.stitches = patch, stitches
        d = Dress(F, M, who, step)
        d.col = colours(who, step)
        d.brass = METALS[step]
        # what the pieces are found by, before their colours change
        if who == 'fox':
            d.sock = next(s for s in M.S if s.closed and any(t[3] == '#efe0bd' and M.S[t[6]] is s for t in M.T if t[6] >= 0))
            d.skirt = next(s for s in M.S if s.closed and s.idx.shape == (4, 12) and M.W[s.idx[0, 0]] == {'hips': .5, 'spine': .5})
        if who == 'mouse':
            d.keys = F.RIG.at('keys') + (np.mean([M.V[i] for i, w in enumerate(M.W) if set(w) == {'keys'}], 0) - F.RIG.at('keys')) * 0
        if who == 'dachshund':
            d.cap = next(s for s in M.S if any(t[3] == '#a9824f' and M.S[t[6]] is s for t in M.T if t[6] >= 0))

        def recolour(m, cloth=False):
            m = {k.lower(): v for k, v in m.items()}
            new = lambda c: m.get(c.lower(), c) if isinstance(c, str) else c
            M.T = [(*t[:3], new(t[3]), *t[4:]) if not cloth or t[4] == CLOTH else t for t in M.T]
            M.D = [(s, p, new(c), l, mat) for s, p, c, l, mat in M.D]
        d.recolour = recolour
        d.where = lambda s, r, c: lerp(np.array(M.V[s.idx[int(r), c]]), np.array(M.V[s.idx[int(r) + 1, c]]), r - int(r))
        d.on = lambda s, r: M.W[s.idx[int(r), 0]]
        recolour(d.col)
        WEAR[who](d)
        return M
    F.make = make
