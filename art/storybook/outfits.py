"""The crew's outfits, from rags to fine leather armour (Ed: "they're still thieves after all"). There are five of them, and the
second is what they have always worn.

An outfit is the same body on the same bones: other colours for the cloth, more or fewer patches, a torn or a stitched hem, and
pieces of leather added. `dressed(F, 4)` makes an animal's `make` give it that outfit; `python export.py fox fox4.glb --outfit 4` writes it.
"""
import colorsys
import importlib
import math
import numpy as np
import crewkit
from crewkit import *
from guild import *

STEPS = ('rags', 'patched', 'first leathers', 'boiled leather', 'fine leather armour')
CLOTHS = {
    'fox': (TEAL, TEAL_D, TEAL_L, INK, INK_D, '#efe0bd'),
    'mouse': (GOLD, GOLD_D, GOLD_L, INK, INK_D),
    'bat': (PLUM, PLUM_L, '#8549a0', INK, INK_D, '#241932'),
    'dachshund': (BRICK, BRICK_D, INK, INK_D, '#2f3654', TEAL, TEAL_D, '#8a3526', '#8a5b36', '#a9824f', '#86643b'),
}
#            saturation, lightness: of each outfit's cloth, beside the second's
FADE = {1: (.45, .80), 2: (1, 1), 3: (1.0, .94), 4: (1.05, .82), 5: (1.05, .56)}
LEATHERS = {1: ('#8f7a56', '#6f5c40'), 3: (LEATHER, LEATHER_D), 4: ('#6a4330', '#472c24'), 5: ('#2b2220', '#1b1515')}
METALS = {1: '#6b6156', 3: '#b98f45', 4: '#cf9f45', 5: '#8d7450'}
SIGNS = {1: '#b3a483', 3: CREAM, 4: '#ecd9ac', 5: '#a58c5e'}
THREADS = {1: '#a89a7c', 3: THREAD, 4: '#e0c48a', 5: '#94784c'}
# each one's own hide, by outfit: its face, and the darker of its straps and edges
HIDES = {
    'fox': {3: ('#8d5f3c', '#5f3d28'), 4: ('#734a30', '#452b22'), 5: ('#42342e', '#231b19')},
    'mouse': {3: ('#a97a45', '#6f4c2a'), 4: ('#94642f', '#573719'), 5: ('#503a24', '#2b1e12')},
    'bat': {3: ('#76505f', '#4d3342'), 4: ('#6d4963', '#412c42'), 5: ('#3f2e4a', '#21172a')},
    'dachshund': {3: ('#93553a', '#5f3324'), 4: ('#823c2a', '#4c2019'), 5: ('#4d221d', '#29120f')},
}
# what the finest is laced with: its owner's own colour, quietly
PIPING = {'fox': '#1f7b74', 'mouse': '#b98423', 'bat': '#7f539a', 'dachshund': '#a4482f'}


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

    def braid(self, s, row, width=.10, col=THREAD, aspect=1.25, lift=.0035):
        n = s.idx.shape[1] - (0 if s.closed else 1)
        self.M.line(s, [(x + (.02 if x == 0 else -.02 if x == n else 0), row) for x in range(n + 1)], width, col, lift, aspect=aspect, taper=False)

    def hole_in(self, s, c, r, size, aspect=1.25, col='#231d22'):
        """Where a moth has been."""
        a = np.arange(7) * 2 * math.pi / 7
        k = np.array([1, .7, 1.1, .8, 1, .65, .95]) * size / 2
        self.M.decal(s, np.stack([np.cos(a) * k, np.sin(a) * k], 1) / A(1, aspect) + A(c, r), col, .003)

    # -- leather
    def jacket(self, body, r0, r1, off, col, edge, skip=(), w=None):
        """A shell of leather over a body's rows r0 to r1, standing off it, with an edge above and below."""
        M, I = self.M, body.idx
        P, W = [], []
        for r in range(r0, r1 + 1):
            ring = np.array([M.V[i] for i in I[r]])
            c = ring.mean(0)
            d = ring - c
            d[:, 2] = 0
            d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
            P.append(ring + d * off)
            W.append([M.W[i] for i in I[r]])
        s = M.grid(np.array(P), lambda r, c: W[r][c], lambda r, c: edge if r in (0, r1 - r0 - 1) and r1 - r0 > 3 and edge == 'never' else col, True, CLOTH, skip=skip, soft=.35)
        n = I.shape[1]
        for r in (0, r1 - r0):
            self.cord([P[r][c % n] for c in range(n + 1)], [W[r][c % n] for c in range(n + 1)], off * .62, edge)
        return s

    def cord(self, path, w, r, col, n=4):
        if self.step == 5:
            col = PIPING[self.who]
        self.M.tube(path, [r] * len(path), w, col, n=n, mat=CLOTH, soft=.6)

    def shoulder(self, s, size, plates, col, edge, stud=None, drop=.62, up=.0):
        """Plates over a shoulder, one under another down the arm."""
        F, sg = self.F, 1 if s == 'L' else -1
        a, b = F.RIG.at(f'arm{s}'), F.RIG.at(f'fore{s}')
        down = unit(b - a)
        out = unit(A(sg * .62, 0, .78))
        front = A(0, -1, 0)
        third = unit(np.cross(out, front))
        for k in range(plates - 1, -1, -1):
            r = size * (1 - .10 * k)
            c = a + A(-sg * size * .10, 0, up) + down * size * drop * k
            w = {f'arm{s}': .55 + .2 * k, 'chest': .45 - .2 * k}
            P = []
            for v in (-62, -30, 5, 38):
                row = []
                for u in (-74, -38, 0, 38, 74):
                    p = out * math.cos(rad(u)) * math.cos(rad(v)) + front * math.sin(rad(u)) + third * -sg * math.sin(rad(v)) * math.cos(rad(u))
                    row.append(c + p * r)
                P.append(row)
            P = np.array(P)
            self.M.grid(P, w, col, False, CLOTH, soft=.5, flip=sg < 0)
            low = P[3] if (P[3][2][2] < P[0][2][2]) else P[0]
            self.cord(list(low), w, r * .075, edge)
            if stud:
                for i in (1, 3):
                    self.M.ball(low[i] + unit(low[i] - c) * r * .06, r * .085, w, stud, n=5, rows=3, mat=METAL)

    def guard(self, a, b, r0, r1, w, col, edge, straps=2, metal=None, oval=1.0):
        """A tube of leather round a limb between two places, laced or buckled."""
        path = [a, lerp(a, b, .5), b]
        self.M.tube(path, [(r0, r0 * oval), ((r0 + r1) / 2 * 1.02, (r0 + r1) / 2 * oval), (r1, r1 * oval)], w, col, n=7, mat=CLOTH, soft=.4)
        for t, r in ((0, r0), (1, r1)):
            self.M.tube([lerp(a, b, t - .035), lerp(a, b, t + .035)], [r * 1.09, r * 1.09], w, edge, n=7, mat=CLOTH, soft=.4)
        for k in range(straps):
            t = (k + 1) / (straps + 1)
            r = r0 + (r1 - r0) * t
            self.M.tube([lerp(a, b, t - .05), lerp(a, b, t + .05)], [r * 1.07, r * 1.07], w, edge, n=7, mat=CLOTH, soft=.3)
            if metal:
                self.M.box(lerp(a, b, t) + A(0, -r * oval * 1.12, 0), (r * .42, r * .16, r * .42), w, metal, mat=METAL)

    def arms(self, r0, r1, col, edge, straps=2, metal=None, up=.20, to=.74):
        for s in 'LR':
            a, b = self.F.RIG.at(f'fore{s}'), self.F.RIG.at(f'hand{s}')
            self.guard(lerp(a, b, up), lerp(a, b, to), r0, r1, f'fore{s}', col, edge, straps, metal)

    def legs(self, r0, r1, col, edge, straps=1, metal=None, up=.12, to=.74):
        for s in 'LR':
            a, b = self.F.RIG.at(f'shin{s}'), self.F.RIG.at(f'foot{s}')
            self.guard(lerp(a, b, up), lerp(a, b, to), r0, r1, f'shin{s}', col, edge, straps, metal)

    def tassets(self, z, wide, front, back, long, n, col, edge, stud=None, flare=1.25):
        """A skirt of straps from the belt."""
        for k in range(n):
            a = 2 * math.pi * (k + .5) / n
            if abs(a - math.pi) < math.pi / n * 1.2:
                continue            # where a tail comes out
            half = math.pi / n * .82
            x = math.sin(a)
            w = {'hips': .5, 'thighL': .5 * (.5 + .5 * x), 'thighR': .5 * (.5 - .5 * x)}
            P = []
            for t in (0, .5, 1):
                f = 1 + (flare - 1) * t
                P.append([A(math.sin(q) * wide * f, -math.cos(q) * (front if math.cos(q) > 0 else back) * f, z - long * t) for q in (a - half, a, a + half)])
            self.M.grid(np.array(P), [{'hips': 1}, w, w], [col, col], False, CLOTH, soft=.3)
            self.cord(P[2], w, .0075, edge, n=4)
            if stud:
                p = P[2][1]
                self.M.ball(p + A(0, 0, long * .16) + unit(p * A(1, 1, 0)) * .008, .0115, w, stud, n=5, rows=3, mat=METAL)

    def pouch(self, at, size, w, col, flap, metal, normal=(0, -1, 0)):
        n = unit(A(*normal))
        yaw = math.degrees(math.atan2(n[0], -n[1]))
        self.M.box(at, (size, size * .5, size * .9), w, col, rz(yaw), mat=CLOTH, taper=.92)
        self.M.box(A(*at) + n * size * .05 + A(0, 0, size * .26), (size * 1.08, size * .52, size * .44), w, flap, rz(yaw), mat=CLOTH, taper=.9)
        self.M.ball(A(*at) + n * size * .33 + A(0, 0, size * .1), size * .1, w, metal, n=5, rows=3, mat=METAL)

    def seams(self, s, cols, r0, r1, width, col, aspect=1.0):
        for c in cols:
            self.M.line(s, [(c, r0), (c, (r0 + r1) / 2), (c, r1)], width, col, .0025, aspect=aspect, taper=False)

    def tooled(self, s, c, r, size, col, aspect=1.0):
        """What is cut into good leather: a leaf each way from a dot."""
        for x, y, w, h in ((0, -.30, .10, .20), (0, .30, .10, .20), (-.30, 0, .20, .10), (.30, 0, .20, .10), (0, 0, .07, .07)):
            q = np.array([(x - w, y), (x, y - h), (x + w, y), (x, y + h)]) * size
            self.M.decal(s, q / A(1, aspect) + A(c, r), col, .003)


# ---------------------------------------------------------------- each of them
def fox(d):
    M, F, k = d.M, d.F, d.step
    cape, scarf, sock = M.cape, M.scarf, d.sock
    neck = {'chest': .35, 'neck': .65}
    if k == 1:
        d.torn(cape, .62), d.torn(scarf, .7), d.torn(d.skirt, .55)
        M.patch(cape, (2.2, 3.0), 1.35, '#8f8468', 8, aspect=1.25), M.patch(cape, (6.2, 3.7), 1.1, '#6d7f8c', -14, aspect=1.25), M.patch(cape, (7.2, 1.7), .9, '#8b6a52', 9, aspect=1.25)
        d.hole_in(cape, 3.9, 3.7, .85), d.hole_in(cape, 9.0, 2.6, .7), d.hole_in(cape, 1.0, 3.6, .65), d.hole_in(cape, 5.6, 1.1, .5)
        M.patch(sock, (1.2, 7.5), 1.0, '#8b7a92', -8, aspect=.8), M.patch(sock, (5.6, 8.2), .9, '#a06a4c', 10, aspect=.8)
        d.hole_in(sock, 4.3, 7.4, .6, .8)
        return
    hide, edge = HIDES['fox'][k]
    body = next(s for s in M.S if s.closed and s.idx.shape == (9, 12))
    d.arms(.066, .068, hide, edge, 2, d.brass if k > 3 else None)
    d.pouch((-.118, -.098, F.low(.665)), .060, {'hips': 1}, hide, edge, d.brass, (-.55, -.8, 0))
    if k == 3:
        # a jerkin that was somebody else's, and a yoke of leather on the cape
        s = d.jacket(body, 3, 7, .012, hide, edge, skip={(r, c) for r in (2, 3) for c in (2, 3, 8, 9)})
        M.stitches(s, (0, .3), (0, 3.7), 9, THREAD, .10, aspect=1.0)
        d.cells(cape, lambda r, c: r == 0, hide)
    else:
        s = d.jacket(body, 3, 7, .017, hide, edge, skip={(r, c) for r in (2, 3) for c in (2, 3, 8, 9)})
        d.seams(s, (1.5, 10.5, 4.5, 7.5), 0, 4, .07, edge)
        for z in (.77, .84, .91):         # three buckles down the front
            M.box((0, -.128, F.low(z)), (.062, .012, .018), {'spine': .5, 'chest': .5}, edge, mat=CLOTH)
            M.box((.012, -.137, F.low(z)), (.022, .010, .026), {'spine': .5, 'chest': .5}, d.brass, mat=METAL)
        for q in 'LR':
            d.shoulder(q, .100 if k == 4 else .106, 2, hide, edge, d.brass)
        d.tassets(F.low(.70), .168, .146, .160, .20, 7, hide, edge, d.brass)
        d.legs(.056, .050, hide, edge, 1, d.brass)
        d.cells(cape, lambda r, c: r == 4, hide)
        d.braid(cape, 4.06, .10, d.col[THREAD])
    if k == 5:
        for c, r in ((0, .75), (0, 2.6), (3.0, 1.0), (9.0, 1.0)):
            d.tooled(s, c, r, .62, d.brass)
        for c in np.arange(.5, 10, 1):
            d.tooled(cape, c, 4.5, .36, d.brass, 1.25)
        d.braid(sock, 7.5, .14, hide, .8), d.braid(sock, 7.5, .045, d.brass, .8)
        M.disc((0, -.166, F.low(1.045)), .036, 10, neck, d.brass, thick=.014, hole='#1e1414')
        # a hunter's quiver, slung low over the cape so that a paw finds a bolt without looking
        foot, mouth, w = A(-.030, .215, F.low(.735)), A(.128, .190, F.low(1.02)), {'chest': .7, 'spine': .3}
        up = unit(mouth - foot)
        M.tube([foot, lerp(foot, mouth, .5), mouth], [.034, .043, .047], w, hide, n=7, mat=CLOTH, soft=.4)
        for q, z in ((0, .037), (.72, .049), (1, .051)):
            M.tube([lerp(foot, mouth, q) - up * .010, lerp(foot, mouth, q) + up * .010], [z, z], w, PIPING['fox'] if q == .72 else edge, n=7, mat=CLOTH, soft=.4)
        for x, y, z in ((.018, .012, .075), (-.018, .010, .060), (.002, -.018, .068)):
            p = mouth + A(x, y, 0)
            M.box(p + up * z * .5, (.007, .007, z), w, '#8b7455', euler(0, 29, 0), CLOTH), M.box(p + up * z, (.024, .006, .036), w, '#c9bfa4', euler(0, 29, 0), CLOTH)


def mouse(d):
    M, F, k = d.M, d.F, d.step
    cape, H, t = M.cape, F.H + A(0, 0, F.LIFT), F.tall
    hood = d.surf(d.col[GOLD_L.lower()])[0]
    neck = {'chest': .6, 'neck': .4}
    if k == 1:
        d.torn(cape, .62)
        M.patch(cape, (3.0, 3.0), 1.45, '#7b8570', -8, aspect=1.3), M.patch(cape, (6.4, 3.9), 1.1, '#94685a', 10, aspect=1.3), M.patch(cape, (8.6, 1.6), .95, '#7d7488', 8, aspect=1.3)
        d.hole_in(cape, 1.4, 3.6, .85), d.hole_in(cape, 10.8, 2.6, .75), d.hole_in(cape, 7.9, 3.4, .65), d.hole_in(cape, 4.6, 1.3, .55)
        M.patch(hood, (4.6, 3.0), 1.1, '#7d7488', -10, aspect=1.0), M.patch(hood, (7.2, 2.6), .9, '#94685a', 14, aspect=1.0)
        d.hole_in(hood, 5.9, 3.7, .75), d.hole_in(hood, 9.0, 1.7, .55)
        return
    hide, edge = HIDES['mouse'][k]
    body = next(s for s in M.S if s.closed and s.idx.shape == (7, 12))
    gaps = {(r, c) for r in (1, 2) for c in (2, 3, 8, 9)}
    d.arms(.054, .057, hide, edge, 1 if k == 3 else 2, d.brass if k > 3 else None, .22, .80)
    # the hood's edge is bound in leather, and in the end tooled
    d.cells(hood, lambda r, c: r == 0 or r == 1 and k > 3, hide)
    s = d.jacket(body, 2, 5, .011 if k == 3 else .015, hide, edge, skip=gaps)
    # a pocket, and in the end one for everything
    for a in {3: (-38,), 4: (-38, 38), 5: (-62, -34, 34, 62)}[k]:
        q = rad(a)
        d.pouch((math.sin(q) * .150, -math.cos(q) * .140, t(.262)), .046, {'hips': 1}, hide if k < 5 else edge, edge if k < 5 else hide, d.brass, (math.sin(q), -math.cos(q), 0))
    if k == 3:
        M.stitches(s, (0, .3), (0, 2.7), 7, THREAD, .10, aspect=1.0)
        d.cells(cape, lambda r, c: r == 0, hide)
    else:
        d.seams(s, (1.5, 10.5), 0, 3, .08, edge)
        d.tassets(t(.268), .146, .128, .126, .095, 9, hide, edge, d.brass, 1.2)
        for q in 'LR':
            d.shoulder(q, .070 if k == 4 else .075, 2, hide, edge, d.brass)
        d.legs(.038, .034, hide, edge, 1, d.brass, .1, .7)
        d.cells(cape, lambda r, c: r == 4, hide)
        d.braid(cape, 4.06, .10, d.col[THREAD], 1.3)
        # a strap over her shoulder, with a pick in each loop
        way = [A(-.085, -.090, t(.455)), A(-.03, -.123, t(.39)), A(.035, -.130, t(.33)), A(.088, -.108, t(.285))]
        M.tube(way, [(.017, .006)] * 4, {'chest': .5, 'spine': .5}, edge, n=6, up=(0, -1, 0), mat=CLOTH)
        for j in range(4):
            p = lerp(way[0], way[3], .16 + .22 * j) + A(0, -.036 + .010 * abs(j - 1.5), 0)
            M.box(p, (.009, .009, .062), {'chest': .5, 'spine': .5}, '#cfd3da' if j % 2 else d.brass, euler(0, 24, 0), METAL)
    if k == 5:
        for c in np.arange(.7, 14, 1.4):
            d.tooled(hood, c, 1.5, .40, d.brass)
        for c in np.arange(.5, 12, 1):
            d.tooled(cape, c, 4.5, .36, d.brass, 1.3)
        d.tooled(s, 0, 1.5, .6, d.brass)
        M.disc(H + A(0, -.158, -.196), .032, 9, neck, d.brass, thick=.014, hole='#2a1a10')


def bat(d):
    M, F, k = d.M, d.F, d.step
    cape = M.cape
    wings = [s for s in M.S if s.idx.shape == (F.NR, F.NC) and not s.closed][-2:]
    neck = {'chest': .6, 'neck': .4}
    collar = M.S[M.S.index(cape) + 1]
    if k == 1:
        d.torn(cape, .5)
        for i, w in enumerate(wings):
            d.torn(w, .66)
            M.patch(w, (6.6, 2.5 - i * .5), 1.1, '#7c8478', 12, aspect=1.3), M.patch(w, (3.0 + i * 1.9, 1.35), .95, '#8f6a58', -10, aspect=1.3)
            d.hole_in(w, 5.4, 3.0, .8, 1.3), d.hole_in(w, 1.5, 2.4 + i * .4, .85, 1.3), d.hole_in(w, 7.4, 1.5, .6, 1.3), d.hole_in(w, 3.6, 2.7, .55, 1.3)
        M.patch(cape, (8.2, 1.7), 1.0, '#7c8478', 9, aspect=1.35), d.hole_in(cape, 2.4, 1.5, .6, 1.35)
        d.torn(collar, .5)
        return
    hide, edge = HIDES['bat'][k]
    body = next(s for s in M.S if s.closed and s.idx.shape == (7, 12))
    gaps = {(r, c) for r in (2, 3) for c in (2, 3, 8, 9)}
    s = d.jacket(body, 1, 5, .012 if k == 3 else .016, hide, edge, skip=gaps)
    d.recolour({LEATHERS[k][0]: edge})
    # his harness goes over it
    for sd in (1, -1):
        M.line(s, [(x if sd > 0 else 12 - x, y) for x, y in ((2.6, 3.9), (1.6, 3.2), (.6, 2.4), (-.6, 1.5), (-1.9, .7))], .42, edge, .006, aspect=1.0, taper=False)
    M.disc((0, -.186, .474), .042, 10, {'spine': .5, 'chest': .5}, d.brass, hole='#1e1420')
    if k == 3:
        d.cells(collar, lambda r, c: r == 1, hide)
        d.arms(.045, .046, hide, edge, 1, None, .30, .66)
        return
    d.arms(.047, .048, hide, edge, 2, d.brass, .26, .68)
    d.tassets(.325, .200, .182, .176, .110, 10, hide, edge, d.brass, 1.12)
    d.cells(collar, lambda r, c: True, hide)
    d.braid(collar, 1.84, .10, d.brass if k == 5 else edge, .9)
    d.braid(cape, 2.72, .20, edge, 1.35), d.braid(cape, 2.72, .05, d.brass, 1.35)
    # the leading edge of each wing is bound, and the ribs are cased
    for w in wings:
        for c in (2, 4, 6):
            M.line(w, [(c, .02), (c, 1), (c, 2), (c, 3), (c, 3.7)], .22, hide, .0045, taper=True)
        d.braid(w, 3.66, .13, hide, 1.3)
        M.line(w, [(7.72, .05), (7.72, 1.3), (7.72, 2.6), (7.72, 3.6)], .34, hide, .0045, aspect=1.3, taper=False)
    for q in 'LR':
        d.shoulder(q, .078, 2, hide, edge, d.brass, up=.012)
    d.recolour({tone('#241932', k): edge})
    if k == 5:
        for w in wings:
            for c, r in ((1, 1.2), (3, 1.7), (5, 1.1), (3, 2.9), (5, 2.5), (1, 2.7)):
                d.tooled(w, c, r, .40, d.brass, 1.3)
        for c in (1.2, 2.8, 7.2, 8.8):
            d.tooled(cape, c, 1.7, .5, d.brass, 1.35)
        d.tooled(s, 1.7, 2.9, .5, d.brass), d.tooled(s, 10.3, 2.9, .5, d.brass)


def dachshund(d):
    M, F, k = d.M, d.F, d.step
    t = F.tall
    coat = next(s for s in M.S if s.idx.shape == (11, 16))
    H = A(0, -.01, t(1.095))
    on = lambda p: A(0, 0, t(.955)) + (A(*p) + H - A(0, 0, t(.955))) * F.BIG       # on the head
    if k == 1:
        d.torn(coat, .62, row=0)
        for c, r, z, col, a in ((2.1, 6.0, 1.45, '#7d8a7a', 9), (6.4, 3.6, 1.5, '#8d8171', -8), (9.7, 5.3, 1.3, '#70788c', 12), (11.2, 2.2, 1.4, '#927a55', -10), (7.0, 7.4, 1.1, '#7d8a7a', 6), (14.6, 1.7, 1.2, '#8d8171', 10)):
            M.patch(coat, (c, r), z, col, a, aspect=-1.05, lift=.003)
        for c, r, z in ((8.9, 3.0, .95), (5.1, 7.2, .8), (12.2, 5.0, .85), (1.2, 2.6, .8), (6.0, 1.7, .9)):
            d.hole_in(coat, c, r, z, 1.05)
        return
    hide, edge = HIDES['dachshund'][k]
    brick, dark = tone(BRICK, k), tone(BRICK_D, k)
    d.arms(.077, .079, hide, edge, 2, d.brass if k > 3 else None, .46, .90)
    # her cap in leather, with a brass rim to its candle
    d.recolour({tone('#a9824f', k): hide, tone('#86643b', k): edge})
    d.braid(d.cap, 1.06, .10, d.col[THREAD], .8)
    if k == 3:
        # leather where it wears: the hem, the shoulders, and pockets that match
        d.cells(coat, lambda r, c: r <= 1 or r >= 8, hide)
        M.stitches(coat, (0, 2.12), (16, 2.12), 30, THREAD, .08, aspect=1.0)
    else:
        d.cells(coat, lambda r, c: r >= 1, hide)
        d.recolour({tone('#8a3526', k): edge})
        d.braid(coat, .62, .13, d.brass, 1.0)
        for q in 'LR':
            d.shoulder(q, .104 if k == 4 else .110, 2 if k == 4 else 3, hide, edge, d.brass)
        # studs where the quilting crosses
        I = coat.idx
        for r in (3, 5, 7) if k == 5 else (3, 7):
            for c in range(16):
                if (r + c) % 2 and c not in (3, 4, 5, 11, 12, 13):
                    i = I[r, c]
                    p = np.array(M.V[i])
                    M.ball(p + unit(p * A(1, 1, 0)) * .005, .0135, M.W[i], d.brass, n=5, rows=3, mat=METAL)
        # a broad belt, with a buckle, her spade on it as before
        ring = [np.array(M.V[I[4, c % 16]]) for c in range(17)]
        mid = np.mean(ring[:16], 0)
        W = [M.W[I[4, c % 16]] for c in range(17)]
        M.grid(np.array([[p + unit((p - mid) * A(1, 1, 0)) * o + A(0, 0, z) for p in ring[:16]] for o, z in ((.006, .040), (.018, .034), (.018, -.034), (.006, -.040))]), lambda r, c: W[c], edge, True, CLOTH, soft=.3)
        front = ring[0] + unit((ring[0] - mid) * A(1, 1, 0)) * .024
        M.box(front, (.088, .014, .078), W[0], d.brass, mat=METAL), M.box(front + A(0, -.006, 0), (.054, .012, .044), W[0], edge, mat=CLOTH)
        if k == 5:
            # a digger's harness: two straps over the shoulders, and one across
            for c in (1.9, 14.1):
                M.line(coat, [(c, y) for y in (4.2, 5.4, 6.6, 7.8, 8.9)], .60, '#6b4a34', .012, aspect=1.0, taper=False)
            for c in (6.4, 9.6):
                M.line(coat, [(c + (8 - c) * .5 * (y - 4.2) / 4.7, y) for y in (4.2, 5.4, 6.6, 7.8, 8.9)], .60, '#6b4a34', .012, aspect=1.0, taper=False)
            for c in (1.9, 14.1):
                M.box(d.where(coat, 6.0, int(c)) * A(1, 1.10, 1) + A(0, 0, 0), (.036, .012, .030), M.W[coat.idx[6, int(c)]], d.brass, mat=CLOTH)
    new = edge if k > 3 else hide
    d.recolour({tone('#8a5b36', k): new, tone(TEAL, k): new, tone(TEAL_D, k): edge, tone(INK, k) if k > 3 else '#none': new}, cloth=True)
    if k == 5:
        for c, r in ((8, 2.3), (6.2, 8.2), (9.8, 8.2)):
            d.tooled(coat, c, r, .8, d.brass)
        for c in np.arange(1, 12, 2):
            d.tooled(d.cap, c, 2.4, .42, d.brass, .8)
        d.recolour({'#b9bec8': '#dfe3e8', '#a8764a': '#5a2f22'})


WEAR = {'fox': fox, 'mouse': mouse, 'bat': bat, 'dachshund': dachshund}


def dressed(F, step):
    """Has an animal's `make` give it this outfit. The faces go with it, for they are made the same way."""
    if step == 2:
        return
    who = F.__name__.split('_')[0]
    if who in ('fox', 'mouse') and step in (1, 3, 5):
        F.make = importlib.import_module(f'{who}_rogue').make(F, step)
        return
    plain, patch, stitches = F.make, crewkit.Model.patch, crewkit.Model.stitches

    def make(*a, **o):
        if step >= 3:
            crewkit.Model.patch = lambda *a, **o: None
        if step == 1 or step >= 4:      # rags are past sewing, and leather is stitched along its own edges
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
        if step == 5:       # nothing on it shines
            M.T = [(*t[:4], CLOTH, *t[5:]) if t[4] == METAL and t[3] == d.brass else t for t in M.T]
            M.D = [(s, p, c, l, CLOTH if c == d.brass else mat) for s, p, c, l, mat in M.D]
        return M
    F.make = make
