"""What the crew's clothes are made from (Ed, 2026-12-27: "They should all look like cool thief assassins, not too cartoony"): worn
leather, undyed linen, dull iron, and one small thing in each one's own colour. Each animal has a wardrobe of its own on top of
these: `fox_rogue.py`. Places are those of the animal's first drawing, before its legs are shortened.
"""
import colorsys
import math
import numpy as np
from crewkit import *

BLACK, SOOT, UMBER, BROWN, TAN, WORN = '#211d1e', '#2f2929', '#3b2b24', '#523a2b', '#6e503a', '#8d6b4d'
LINEN, LINEN_D, SACK, SACK_D, ROPE = '#a3967c', '#7d725d', '#7f6c4d', '#5d4e39', '#9a8560'
WOOL, WOOL_D = '#3d3d43', '#323238'
IRON, IRON_L, IRON_D, RUST = '#6f7379', '#9ea3a8', '#43464c', '#6d4a38'
HIDE_ = '#4a382e'
STEEL = '#595d63'       # iron along an edge, rubbed and oiled
BRASS = '#8f7444'
STUFFS = {BLACK, SOOT, UMBER, BROWN, TAN, WORN, LINEN, LINEN_D, SACK, SACK_D, ROPE, WOOL, WOOL_D, IRON, IRON_D, STEEL, RUST, BRASS, HIDE_}


NEAREST = {2: 1, 4: 3}


class ByStep(dict):
    """What goes by the outfit. The second and the fourth are made from the one before, where they have nothing of their own."""

    def __missing__(self, step):
        return self[NEAREST[step]]


def shade(col, k, warm=0.):
    r, g, b = hexrgb(col)
    return '#%02x%02x%02x' % tuple(int(round(255 * min(1, max(0, v)))) for v in (r * k * (1 + warm), g * k, b * k * (1 - warm)))


class Body:
    """A trunk to dress: how wide, and how deep in front and behind, it is at each height."""

    def __init__(self, rows, weights, cy=.01):
        self.z = np.array([r[0] for r in rows])
        self.r = np.array([r[1:] for r in rows])
        self.w, self.cy = weights, cy

    def at(self, z, a, off=0.):
        """The place at height z, a degrees round from the front to its left, `off` out from the body."""
        w, fr, bk = (np.interp(z, self.z, self.r[:, i]) + off for i in range(3))
        s, c = math.sin(rad(a)), math.cos(rad(a))
        return A(s * w, self.cy - c * (fr if c > 0 else bk), z)

    def on(self, z):
        i = int(np.clip(np.searchsorted(self.z, z) - 1, 0, len(self.z) - 2))
        t = float(np.clip((z - self.z[i]) / (self.z[i + 1] - self.z[i]), 0, 1))
        out = {}
        for w, k in ((self.w[i], 1 - t), (self.w[i + 1], t)):
            for b, v in w.items():
                out[b] = out.get(b, 0) + v * k
        return {b: v for b, v in out.items() if v > .02}


class Wardrobe:
    def __init__(self, M, body, rig, own, k=1.):
        self.wide = set()   # the sheets that are brushed all over
        self.k = k          # how large its leathers are cut, beside a fox's
        self.M, self.B, self.R, self.own = M, body, rig, own      # own: its colour, light and dark

    # -- sheets round the trunk
    def band(self, rows, col, a0=-180, a1=180, n=16, w=None, mat=CLOTH, soft=.35, ragged=0., folds=0., edge=None, edge_r=.006, seed=1, flip=True):
        """A sheet round the body: rows of (height, out from the body), from the top down. ragged: how torn its foot is."""
        whole = a1 - a0 >= 359
        ang = np.linspace(a0, a1, n + 1)[:n] if whole else np.linspace(a0, a1, n + 1)
        rng = np.random.default_rng(seed)
        tear = rng.uniform(0, 1, len(ang)) * ragged
        P = []
        for i, (z, off) in enumerate(rows):
            t = i / max(1, len(rows) - 1)
            P.append([self.B.at(z, a, off + folds * t * math.cos(rad(a * 5 + seed * 40))) + A(0, 0, tear[j] if i == len(rows) - 1 else 0) for j, a in enumerate(ang)])
        P = np.array(P)
        ww = (lambda r, c: self.B.on(rows[r][0])) if w is None else (lambda r, c: w(rows[r][0], ang[c]))
        s = self.M.grid(P, ww, col, whole, mat, soft=soft, flip=flip)
        if edge:
            m = len(rows) - 1
            path = [P[m][c] for c in range(len(ang))] + ([P[m][0]] if whole else [])
            self.M.tube(path, [edge_r] * len(path), [ww(m, c % len(ang)) for c in range(len(path))], edge, n=4, mat=CLOTH, soft=.5)
        return s

    def skirts(self, z):
        """What hangs from the hips goes with the legs, more the lower it is."""
        def w(zz, a):
            k = float(np.clip((z - zz) / .22, 0, 1)) * .55
            x = math.sin(rad(a))
            return {b: v for b, v in {'hips': 1 - k, 'thighL': k * (.5 + .5 * x), 'thighR': k * (.5 - .5 * x)}.items() if v > .02}
        return w

    # -- round a limb
    def round(self, a, b, at, radii, w, col, n=8, oval=1., edge=None, mat=CLOTH, soft=.35, up=(0, -1, 0)):
        path = [lerp(a, b, t) for t in at]
        ww = w if isinstance(w, (str, dict)) else [w(t) for t in at]
        s = self.M.tube(path, [(r, r * oval) for r in radii], ww, col, n=n, mat=mat, soft=soft, up=up)
        if edge:
            for k in (0, -1):
                d = unit(b - a) * .007 * self.k
                r = radii[k] * 1.05
                self.M.tube([path[k] - d, path[k] + d], [(r, r * oval)] * 2, ww if isinstance(ww, (str, dict)) else ww[k], edge, n=n, mat=mat, soft=soft, up=up)
        return s

    def wraps(self, a, b, t0, t1, r0, r1, w, col, turns=4, oval=1., seed=3):
        """Strips wound round a limb, each a little askew over the last."""
        rng = np.random.default_rng(seed)
        d = unit(b - a)
        for k in range(turns):
            t = lerp(t0, t1, (k + .5) / turns)
            h = (t1 - t0) / turns * np.linalg.norm(b - a) * .62
            r = lerp(r0, r1, (k + .5) / turns) * (1 + rng.uniform(-.03, .05))
            lean = A(*rng.uniform(-.25, .25, 3))
            c = lerp(a, b, t)
            e = unit(d + lean)
            since = len(self.M.V)
            self.M.tube([c - e * h, c + e * h], [(r * 1.03, r * 1.03 * oval), (r * .97, r * .97 * oval)], w, shade(col, 1 + rng.uniform(-.14, .10)), n=7, mat=CLOTH, soft=.25, up=(0, -1, 0))
            for i in range(since, len(self.M.V)):        # nothing wound round a foot is under its sole
                self.M.V[i][2] = max(self.M.V[i][2], .006)

    def strap(self, pts, wide, col, w, thick=.007, normal=None, edge=None):
        """A flat strap through places, its flat side to the body's middle."""
        pts = np.array([A(*p) for p in pts])
        P, n = [], len(pts)
        for i, p in enumerate(pts):
            d = unit(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
            o = unit(p - A(0, self.B.cy, p[2])) if normal is None else unit(A(*normal))
            s = unit(np.cross(d, o))
            P.append([p - s * wide / 2, p - s * wide / 2 + o * thick, p + s * wide / 2 + o * thick, p + s * wide / 2])
        return self.M.grid(np.array(P), w if isinstance(w, (str, dict)) else [w(p[2]) for p in pts], lambda r, c: col if c == 1 or edge is None else edge, False, CLOTH, soft=.2, flip=True)

    # -- iron
    def lame(self, z, high, off, a0, a1, col, n=12, lip=STEEL, w=None, seed=1):
        """One band of banded mail: it stands off at the foot, over the next one down, and has a worn iron lip."""
        s = self.band([(z + high, off), (z + high * .45, off + .009 * self.k), (z, off + .013 * self.k)], col, a0, a1, n, w=w, soft=.3)
        self.band([(z + .008 * self.k, off + .0145 * self.k), (z - .002, off + .016 * self.k)], lip, a0, a1, n, w=w, mat=METAL, soft=.25)
        return s

    def chain(self, s, r0, r1, c0=0, c1=None, across=3, down=3, aspect=1.):
        """Rings, painted: rows of small bright strokes, each row between the strokes of the last."""
        c1 = s.idx.shape[1] - (0 if s.closed else 1) if c1 is None else c1
        rows = int((r1 - r0) * down)
        for j in range(rows):
            v = r0 + (j + .5) / down
            for i in range(int((c1 - c0) * across)):
                u = c0 + (i + (.25 if j % 2 else .75)) / across
                x, y = .33 / across, .30 / down
                self.M.decal(s, np.array([(u - x, v - y * .3), (u, v - y), (u + x, v - y * .3), (u, v + y * .35)]), IRON_L if (i * 7 + j * 3) % 5 else '#c4c8cc', .0025)

    def plates(self, a, b, out, size, count, w0, w1, col, lip=STEEL, drop=.55, stud=None, spread=74, back=None):
        """Plates over a joint, from a to b along the limb, each under the last."""
        down, out = unit(b - a), unit(A(*out))
        third = unit(np.cross(out, down))
        for k in range(count - 1, -1, -1):
            r = size * (1 - .09 * k)
            c = a + down * size * drop * k
            w = {x: lerp(w0.get(x, 0), w1.get(x, 0), k / max(1, count - 1)) for x in {*w0, *w1}}
            P = []
            for v in (-64, -34, 0, 26):
                P.append([c + r * (out * math.cos(rad(u)) * math.cos(rad(v)) + third * math.sin(rad(u)) * (1 if v > -60 else .8) + down * math.sin(rad(v)) * (.55 + .45 * math.cos(rad(u)))) for u in np.linspace(-spread, spread, 7)])
            P = np.array(P)
            flip = np.dot(np.cross(P[1][4] - P[1][3], P[2][3] - P[1][3]), out) < 0
            self.M.grid(P, w, col, False, CLOTH, soft=.4, flip=flip)
            low = P[-1]
            q = low + (low - c) * .035
            self.M.grid(np.array([lerp(P[-2], P[-1], .76) + unit(out) * .005, q + unit(out) * .003]), w, lip, False, METAL, soft=.3, flip=flip)
            if stud:
                for i in (1, 5):
                    p = lerp(P[-2][i], P[-1][i], .3)
                    self.M.ball(p + unit(p - c) * .002, r * .07, w, stud, n=5, rows=3, mat=METAL)

    def hardened(self, legs, waist, chest, size, col=HIDE_, stud=IRON):
        """What the fourth outfit has over the third: boiled leather, studded, at the shoulders, about the ribs and down the shins."""
        for s, sg in (('L', 1), ('R', -1)):
            a, b = self.R.at('arm' + s), self.R.at('fore' + s)
            self.plates(a + A(0, 0, .10 * size), b, (sg * .74, 0, .68), size, 3, {'arm' + s: .45, 'chest': .55}, {'arm' + s: .92, 'chest': .08}, col, lip=WORN, stud=stud, drop=.42)
            for z, w, r in legs(s):
                self.plates(z, z - A(0, 0, .1), (sg * .10, -1, .1), r, 2, w, w, col, lip=WORN, stud=stud, drop=.40, spread=62)
        for z, high, off in chest:
            self.lame(z, high, off, 9, 351, col, 14, lip=WORN, w=waist)

    # -- small things
    def buckle(self, c, size, w, normal=(0, -1, 0), col=BRASS, gem=None):
        n = unit(A(*normal))
        x = unit(np.cross(A(0, 0, 1), n))
        R = np.stack([x, -n, A(0, 0, 1)], 1)
        for q, s in (((-.5, 0, 0), (.16, .16, 1)), ((.5, 0, 0), (.16, .16, 1)), ((0, 0, .45), (1.1, .16, .16)), ((0, 0, -.45), (1.1, .16, .16))):
            self.M.box(A(*c) + R @ (A(*q) * size), A(*s) * size, w, col, R, METAL)
        if gem:
            self.gem(A(*c) + n * size * .05, size * .36, w, n)

    def gem(self, c, r, w, normal, set_in=BRASS):
        """A cut stone in a setting: it glints because its facets are not alike."""
        n = unit(A(*normal))
        u = unit(np.cross(n, A(0, 0, 1)) if abs(n[2]) < .9 else A(1, 0, 0))
        v = np.cross(n, u)
        ring = lambda k, d, m=6: [A(*c) + (u * math.cos(t) + v * math.sin(t)) * r * k + n * r * d for t in np.arange(m) * 2 * math.pi / m]
        M = self.M
        M.grid(np.array([ring(1.42, 0), ring(1.25, .30), ring(1.0, .30)]), w, set_in, True, METAL, soft=.2)
        a, b = [M.vert(p, w) for p in ring(1.0, .28)], [M.vert(p, w) for p in ring(.55, .85)]
        dark, mid, light = self.own
        tones = (mid, dark, mid, light, mid, dark)
        for i in range(6):
            j = (i + 1) % 6
            M.tri(a[i], a[j], b[j], tones[i], METAL, .05), M.tri(a[i], b[j], b[i], tones[i], METAL, .05)
        for i in range(1, 5):
            M.tri(b[0], b[i], b[i + 1], (light, mid, '#d8fff8', mid)[i - 1], METAL, .05)

    def pouch(self, c, size, w, normal, col=UMBER, flap=BROWN, metal=BRASS, deep=.55):
        n = unit(A(*normal))
        x = unit(np.cross(A(0, 0, 1), n))
        R = np.stack([x, -n, A(0, 0, 1)], 1)
        c = A(*c)
        self.M.box(c + n * size * deep / 2, (size, size * deep, size * .95), w, col, R, CLOTH, taper=.88)
        self.M.box(c + n * size * deep * .56 + A(0, 0, size * .27), (size * 1.06, size * deep * 1.05, size * .46), w, flap, R, CLOTH, taper=.86)
        self.M.ball(c + n * size * deep * 1.10 + A(0, 0, size * .12), size * .085, w, metal, n=5, rows=3, mat=METAL)

    def tied(self, c, w, col, long=.20, wide=.05, normal=(0, -1, 0), side=1, dark=None):
        """A knot, and its two ends hanging."""
        n = unit(A(*normal))
        x = unit(np.cross(A(0, 0, 1), n)) * side
        c = A(*c)
        self.M.ball(c + n * .010, (wide * .62, wide * .55, wide * .62), w, col, n=7, rows=4, mat=CLOTH, soft=.4)
        for k, (l, lean) in enumerate(((long, .30), (long * .72, -.12))):
            P = []
            for i in range(5):
                t = i / 4
                mid = c + n * (.008 + .022 * math.sin(t * math.pi) + .006 * k) + x * (lean * l * t) - A(0, 0, l * t)
                half = wide * (.30 + .34 * t) * (1 if i < 4 else .92)
                P.append([mid - x * half - A(0, 0, .018 * (i == 4)), mid + n * .006, mid + x * half + A(0, 0, .012 * (i == 4))])
            self.M.grid(np.array(P), w, lambda r, q: col if (q + k) % 2 else (dark or shade(col, .82)), False, CLOTH, soft=.3, flip=side > 0)

    # -- round the head and the neck
    def hood(self, c, size, col, dark, n=16, deep=0., head='head', neck='neck'):
        """A deep hood about the middle of a head `size` as large as a fox's: peaked, wide at the cheeks, and drawn in under the chin.
        deep: how much further forward its brim comes."""
        M = self.M
        th = np.arange(n) * 2 * math.pi / n       # 0 under the chin, half way round at the crown
        # How far forward each ring is at the crown and at the foot, how wide, how high, how deep; and how pointed it is at the top.
        rows = [(-.130 - deep, -.075, .240, .222, .215, .5), (-.150 - deep, -.090, .250, .240, .225, .6), (-.120, -.070, .282, .266, .240, .6), (-.030, -.005, .304, .290, .250, .5), (.070, .080, .284, .292, .245, .4),
                (.160, .155, .222, .258, .235, .3), (.245, .215, .142, .186, .200, .2), (.300, .245, .060, .100, .140, 0)]
        P, W = [], []
        for y1, y0, w, up, dn, point in rows:
            ring, ww = [], []
            for t in th:
                v, u = -math.cos(t), math.sin(t)
                h = .5 + .5 * v
                x = math.copysign(abs(u) ** .82, u) * w * (1 - point * .34 * max(0, v) ** 1.5) * (1 - .46 * max(0, -v - .42) ** 1.1)
                ring.append(A(*c) + A(x, y0 + (y1 - y0) * h, v * (up if v > 0 else dn) + .022 * max(0, v) ** 12) * size)
                k = float(np.clip((-v - .1) / .9, 0, 1)) * (.55 if y0 > -.05 else .25)
                ww.append({b: q for b, q in {head: 1 - k, neck: k}.items() if q > .02})
            P.append(ring), W.append(ww)
        s = M.grid(np.array(P), lambda r, c: W[r][c], lambda r, c: dark if r == 0 else col, True, CLOTH, soft=.45, flip=False)
        self.brushed(s, col, 60, seed=31)
        self.wide.add(M.S.index(s))
        M.cap(s.row(-1), A(*c) + A(0, .300, .010) * size, head, col, CLOTH, .45)
        M.tube([P[1][i % n] for i in range(n + 1)], [.0065 * float(np.mean(size))] * (n + 1), [W[1][i % n] for i in range(n + 1)], dark, n=4, mat=CLOTH, soft=.5)
        for a in (-.32, .32):       # a seam over the crown
            M.line(s, [(n / 2 + a, r) for r in (1.1, 2, 3, 4, 5, 6)], .07, dark, .003, taper=False)
        return s

    def loop(self, about, wide, deep, thick, high, lean, w, tones, n=16, m=7, seed=0.):
        """One turn of a scarf, with its folds."""
        P = []
        for j in range(n):
            t = 2 * math.pi * j / n
            d = A(math.sin(t), -math.cos(t), 0)
            fr = .5 + .5 * math.cos(t)
            c = A(*about) + d * A(wide, deep, 0) - A(0, 0, lean * fr)
            ring = []
            for i in range(m):
                x = 2 * math.pi * i / m + .4
                fold = 1 + .15 * math.sin(3 * x + 2.0 * t + seed)
                ring.append(c + d * math.cos(x) * thick * fold * (1 + .35 * fr) + A(0, 0, 1) * math.sin(x) * high * fold)
            P.append(ring)
        P = np.array(P).transpose(1, 0, 2)
        return self.M.grid(np.concatenate([P, P[:1]]), w, lambda r, c: tones[(r + c // 5) % len(tones)], True, CLOTH, soft=.5)

    def flask(self, top, size, w, glass, light, cork=TAN):
        """A small stoppered bottle that hangs from its neck; the glass has one bright side."""
        t = A(*top)
        rings = [(0, .20), (-.24, .19), (-.40, .46), (-.72, .50), (-.98, .34)]
        th = np.arange(6) * math.pi / 3 + .3
        P = np.array([[t + A(math.cos(a) * r, math.sin(a) * r, z) * size for a in th] for z, r in rings])
        s = self.M.grid(P, w, lambda r, c: light if c in (3, 4) and r > 0 else glass, True, METAL, soft=.3, flip=True)
        self.M.cap(s.row(-1), t + A(0, 0, -1.02) * size, w, glass, METAL, .3, flip=True)
        self.M.tube([t - A(0, 0, .03) * size, t + A(0, 0, .22) * size], [.16 * size, .19 * size], w, cork, n=5, tip=.002, mat=CLOTH)

    def lantern(self, top, size, w):
        """Iron, and shuttered but for a line of light on each side."""
        t = A(*top)
        self.M.tube([t + A(math.sin(a) * .30, 0, -.30 + math.cos(a) * .30) * size for a in np.linspace(-1.9, 1.9, 7)], [.035 * size] * 7, w, IRON, n=4, mat=METAL)
        self.M.tube([t + A(0, 0, -.30) * size, t + A(0, 0, -.52) * size], [.10 * size, .42 * size], w, IRON_D, n=6, base=True, mat=METAL, soft=.2)
        self.M.tube([t + A(0, 0, -.52) * size, t + A(0, 0, -1.15) * size], [.30 * size, .33 * size], w, '#f0b04a', n=6, mat=GLOW, soft=.2)
        for i in range(6):
            a = i * math.pi / 3
            self.M.box(t + A(math.cos(a) * .33, math.sin(a) * .33, -.83) * size, A(.15, .05, .64) * size, w, IRON_D if i % 3 else IRON, rz(math.degrees(a) + 90), METAL)
        self.M.tube([t + A(0, 0, -1.14) * size, t + A(0, 0, -1.28) * size], [.42 * size, .40 * size], w, IRON_D, n=6, tip=.001, base=True, mat=METAL, soft=.2)

    def duster(self, c, size, w, normal, col=BRASS):
        """Four rings and a bar, for the knuckles."""
        n = unit(A(*normal))
        x = unit(np.cross(A(0, 0, 1), n))
        for i in range(4):
            o = A(*c) + A(0, 0, (1.5 - i) * .52 * size) + x * (.10 if i in (1, 2) else 0) * size
            self.M.tube([o + (x * math.cos(a) + A(0, 0, 1) * math.sin(a)) * .27 * size for a in np.linspace(0, 2 * math.pi, 8)], [.075 * size] * 8, w, col, n=4, mat=METAL)
        self.M.tube([A(*c) - x * .42 * size + A(0, 0, z) * size for z in (.80, 0, -.80)], [.09 * size, .12 * size, .09 * size], w, col, n=5, tip=.03 * size, base=True, mat=METAL)

    # -- the brush
    def brushed(self, s, col, count=70, seed=8):
        """Long strokes down a sheet of cloth, a little lighter and darker, as folds and wear."""
        rng = np.random.default_rng(seed)
        R, C = s.idx.shape
        for _ in range(count):
            u, v, long, wide = rng.uniform(.2, C - 1.2), rng.uniform(-.3, R - 1.6), rng.uniform(.8, 2.6), rng.uniform(.10, .34)
            tone = shade(col, rng.choice([.78, .86, .92, 1.10, 1.20, 1.32], p=[.18, .24, .2, .2, .12, .06]))
            lean = rng.uniform(-.12, .12)
            self.M.decal(s, np.array([(u, v), (u + wide / 2, v + long * .3), (u + lean + wide * .3, v + long), (u + lean - wide * .2, v + long * .95), (u - wide / 2, v + long * .35)]), tone, .0026)

    def weather(self, since=0, rough=.13, seed=(.7, 1.9, 3.1), broad=()):
        """Goes over the plain stuffs with a rougher brush: uneven, lighter where it is turned up, darker where it is turned under."""
        V = np.array(self.M.V)
        for i in range(since, len(self.M.T)):
            a, b, c, col, mat, soft, sid = self.M.T[i]
            if col not in STUFFS:
                continue
            p = (V[a] + V[b] + V[c]) / 3
            n = np.cross(V[b] - V[a], V[c] - V[a])
            n = n / (np.linalg.norm(n) + 1e-12)
            q = p * 1000
            spot = math.sin(q[0] * .031 + seed[0]) * math.sin(q[1] * .037 + seed[1]) * math.sin(q[2] * .029 + seed[2]) + .55 * math.sin(q[0] * .083 + q[2] * .071 + seed[0])
            k = 1 + rough * spot + .13 * n[2]
            if sid in broad or sid in self.wide:
                # A wide sheet is brushed all over instead, or its squares would show.
                self.M.T[i] = (a, b, c, shade(col, 1 + .04 * spot), mat, soft, sid)
                continue
            if (int(abs(q[0] * 7 + q[1] * 13 + q[2] * 5)) % 11) == 0:
                k += .16 if mat == CLOTH else .3         # a worn place
            self.M.T[i] = (a, b, c, shade(col, k, .03 * spot), mat, soft, sid)
