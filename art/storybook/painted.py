"""Faces of flat painted shapes (Ed, 2026-12-28, on the faces before: "I don't love the faces to be honest! Maybe the group art can be
inspiration."). The skull is smooth, its markings are cut out with a ragged edge, and each eye is a few flat pieces that lie on the skin: a
white, an iris in its corner, a heavy lid that cuts straight across them, and one thick brow that touches the lid. A face is only where
those pieces are, so every one of them is read from across a courtyard; and round it all the hood is dark within.

An eye is measured in its own halves: u from -1 at the nose to 1 at the cheek, v from -1 to 1 upwards.
"""
import math
import numpy as np
from crewkit import *
from faces import Head

INK, HOLLOW = '#150d10', '#120b0e'


def blend(a, b, t):
    """Between two colours, as a colour in words, which a face can be sorted by."""
    return '#' + ''.join(f'{round(min(1, max(0, v)) * 255):02x}' for v in mix(a, b, t))


class Skull(Head):
    """A head that things can be laid on, from before it."""

    def faces_of(self):
        if not hasattr(self, '_t'):
            Q = self.P * self.k + self.o
            a, b, c, d = Q[:-1], np.roll(Q, -1, 1)[:-1], np.roll(Q, -1, 1)[1:], Q[1:]
            self._t = np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3, 3), np.stack([a, c, d], 2).reshape(-1, 3, 3)])
        return self._t

    def under(self, p, d):
        """Where the skin is from p along d, the nearest of it, or None."""
        t = self.faces_of()
        e1, e2 = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
        h = np.cross(d, e2)
        det = (e1 * h).sum(1)
        ok = np.abs(det) > 1e-12
        f = np.where(ok, 1 / np.where(ok, det, 1), 0)
        s = p - t[:, 0]
        u = f * (s * h).sum(1)
        q = np.cross(s, e1)
        v = f * (q @ d)
        far = f * (e2 * q).sum(1)
        ok &= (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
        return p + d * far[ok].min() if ok.any() else None

    def mark(self, side, edge, col, teeth=0., n=5, lift=.0018):
        """A marking from under the chin up to `edge`: (ring, column) places, from the nose back, with a ragged side of `teeth` columns."""
        e = [A(c, r) for r, c in edge]
        way = []
        for i in range(len(e) - 1):
            for j in range(n if teeth else 1):
                t = j / (n if teeth else 1)
                way.append(lerp(e[i], e[i + 1], t) + A(teeth * ((j % 2) * 2 - 1) * (.3 if i == 0 else 1), 0))
        way.append(e[-1])
        poly = [A(-.01, e[0][1])] + way + [A(-.01, e[-1][1])]
        if side < 0:
            poly = [A(self.n - p[0], p[1]) for p in poly][::-1]
        self.M.decal(self.s, np.array(poly), col, lift, FUR)


def shade(h, col, r0=5.2, low=7.2):
    """The shadow of the hood on the brow, with a ragged edge."""
    top = h.n / 2
    way = [A(low, len(h.P) - 1.01)]
    for i in range(13):
        t = i / 12
        way.append(A(lerp(low, h.n - low, t), r0 + (.55 if i % 2 else 0) + 1.1 * abs(2 * t - 1) ** 2))
    way.append(A(h.n - low, len(h.P) - 1.01))
    h.M.decal(h.s, np.array(way), col, .0016, FUR)


def tufts(M, o, d, sd, k, bone, col, dark):
    """Fur in the mouth of an ear."""
    front = unit(A(sd * .34, -1, .05))
    side = unit(np.cross(d, front))
    for x, l, c in ((-.030, .105, col), (.028, .085, col), (-.004, .135, col), (-.040, .150, dark), (.040, .130, dark)):
        b = o + side * x * k + front * (.026 if c == col else .016) * k + d * .03 * k
        v = [M.vert(q, bone) for q in (b - side * .016 * k, b + side * .016 * k, b + d * l * k + side * x * .5 * k)]
        M.tri(*v, c, CLOTH, 0)


class Eye:
    """One eye of flat pieces. at: its middle as seen from before (across, up), in the head's own measure; size: its half width and height;
    aside: how far it looks to its side, and so how it lies on the skull."""

    def __init__(self, h, side, at, size, aside=.35, up=.0, bulge=.15, roll=0., ball=.34):
        self.h, self.side, self.k = h, side, h.k
        self.n = unit(A(side * aside, -1, up))
        self.out = unit(np.cross(A(0, 0, 1), self.n) * -side)
        if self.out[0] * side < 0:
            self.out = -self.out
        self.up = np.cross(self.out, self.n) * side
        if self.up[2] < 0:
            self.up = -self.up
        a = rad(roll)
        self.out, self.up = self.out * math.cos(a) + self.up * math.sin(a), self.up * math.cos(a) - self.out * math.sin(a)
        self.w, self.t = size
        c = h.under(A(side * at[0], -1, at[1]) * h.k + h.o, A(0, 1., 0))
        self.c = c
        # One smooth bowed plate for all of its pieces, fitted to the skin that it lies on: over the skin itself, with its hollows, each piece would bend in its own way and come through the next.
        spots = [(u, v) for u in np.linspace(-1.1, 1.1, 9) for v in np.linspace(-1, 1, 7)]
        found = [(u, v, self._deep(u, v)) for u, v in spots]
        found = [(u, v, d) for u, v, d in found if d is not None]
        A_ = np.array([self._terms(u, v) for u, v, _ in found])
        D = np.array([d for *_, d in found])
        self.fit = np.linalg.lstsq(A_, D, rcond=None)[0]
        self.fit[3:] *= 1 - bulge
        # A ball and not a plate: it stands out in its middle, and is back at the skin at its rim, so that the light goes round it.
        out = ball * min(size) * self.k
        self.fit += A(out, 0, 0, -out, 0, -out)
        # And far enough out that hardly any of the skin comes through it.
        self.clear = float(np.clip(np.percentile(D - A_ @ self.fit, 92), 0, .02 * self.k))

    @staticmethod
    def _terms(u, v):
        return [1., u, v, u * u, u * v, v * v]

    def _at(self, u, v):
        return self.c + (self.out * u * self.w + self.up * v * self.t) * self.k

    def _deep(self, u, v):
        p = self._at(u, v)
        q = self.h.under(p + self.n * .3 * self.k, -self.n)
        return None if q is None else float((q - self.c) @ self.n)

    def on(self, u, v, out):
        """That place of the eye, `out` before the plate it is painted on."""
        return self._at(u, v) + self.n * (float(np.dot(self._terms(u, v), self.fit)) + self.clear + out * self.k)

    def piece(self, us, lo, hi, out, col, rows=2, mat=EYE):
        """Everything between two curves; where they meet there is nothing of it."""
        P = np.array([[self.on(u, lerp(a, b, r / (rows - 1)), out) for u, a, b in zip(us, lo, hi)] for r in range(rows)])
        a = np.cross(P[0][-1] - P[0][0], self.up)
        self.h.M.grid(P, 'head', col, False, mat, soft=1, flip=a @ self.n < 0, diag=lambda r, c: True)


def eyes(h, f, at, size, *, aside=.35, bulge=.15, iris=('#b8691c', '#5a2b10'), lid='#8f3f1c', brow=INK, white='#fbf3df', iris_r=.44, pupil_r=.24, low=.9, high=.95,
         brow_t=.34, brow_gap=.0, brow_long=(-1.22, .98), lash=.15, wing=.16, spikes=0, tall=1., roll=0., skew=.18, crease=INK, peep=.22, droop=0.):
    """Both of them, as the face `f` has them: `up` and `low` are the lids, `tilt` how far the lid comes down to the nose, `look` where the iris is."""
    for side, S in ((1, 'L'), (-1, 'R')):
        e = Eye(h, side, at, size, aside, bulge=bulge, roll=roll)
        pick = lambda k: f[k + S] if f.get(k + S) is not None else f[k]
        up, lo_, tilt = pick('up') / 60, pick('low') / 50, f['tilt'] / 30
        ratio = size[1] / size[0]
        U = np.linspace(-1, 1, 13)
        round_ = lambda u, p=.62: np.maximum(0, 1 - np.abs(u) ** 2.1) ** p
        top = lambda u: high * round_(u, .55)
        foot = lambda u: (-low * max(-lo_, 0) * round_(np.clip(u - skew * (1 - u * u), -1, 1), .55)) if lo_ <= 0 else .5 * (1 - u * u)
        shut = pick('up') <= pick('low') + 4 or lo_ > 0
        cut = (lambda u: foot(u)) if shut else (lambda u: np.maximum(np.minimum(up + tilt * u + droop * (.3 - u * u), top(u)), foot(u)))
        lo, hi = foot(U), cut(U)
        # Below it only a warm shadow, and no line. The white goes to a warm grey towards its corners, and is in the shade of the lid.
        soft, shade_ = blend(lid, INK, .20), '#8d7468'
        e.piece(U * 1.05, np.minimum(lo, 0 if lo_ <= 0 else lo) - .075 * round_(U), np.maximum(top(U), hi) + .03, .0018, soft, 4)
        mid = (U[:-1] + U[1:]) / 2
        corner = np.clip((np.abs(mid) - .45) / .55, 0, 1) ** 1.6 * .42
        # Enough rows that it bends as what lies on it does, or its flat faces come through the iris.
        under = (0, .02, .05, .12, .26, .50)
        e.piece(U, lo, hi, .0032, lambda r, c: blend(white, shade_, max(corner[c], under[r])), 7)
        e.piece(U, hi, np.maximum(top(U), hi), .0072, lid, 3, FUR)
        # The iris goes to its corner, up under the lid, and is cut off by both.
        lx, lz = f['look']
        cx = float(np.clip(lx * side, -.62, .62))
        reach = max(.1, .95 - iris_r * f['iris'] * 1.13)
        cx = float(np.clip(cx, -reach, reach))        # all of it within the eye, across
        line = float(up + tilt * cx + droop * (.3 - cx * cx)) if not shut else float(foot(np.array(cx)))
        r = iris_r * f['iris'] * (.55 + .45 * min(1, f['iris']))
        # As far under the lid on both sides, however the lid slants, so that the two are of a size from straight before it.
        cy = max(line - r * peep / ratio, -low * max(-lo_, .3) + r * .5 / ratio) + lz
        # Dark at its edge and under the lid, and lit from within below; and a deep pupil.
        edge, light = blend(iris[1], INK, .55), blend(iris[0], '#ffb84a', .22)
        glow = lambda r_, c: blend(iris[1], light, (1, .80, .50, .18, 0)[r_])
        for rr, out, col, m, rows, low_ in ((r * 1.07, .0076, edge, 17, 6, 0), (r * .96, .0092, glow, 17, 6, 0), (pupil_r * f['iris'] * f['pupil'] / max(f['iris'], .1) ** .5, .0106, '#0b0607', 13, 3, 0)):
            t = np.linspace(math.pi, 0, m)
            x = np.clip(cx + rr * np.cos(t), -.97, .97)
            y0, y1 = cy - rr / ratio * np.sin(t), cy + rr / ratio * np.sin(t)
            a, b = foot(x), cut(x)
            e.piece(x, np.clip(y0, a, b), np.clip(y1, a, b), out, col, rows)
        # One large soft light, always on the one side, which goes only some of the way with the iris, as a light does on a ball that turns, and over against it one that is hardly there.
        for gx, gy, gr, col, out in ((-.30, .26, .31, blend(iris[1], '#ffffff', .22), .0116), (-.30, .28, .23, '#fffdf6', .0124), (.36, -.44, .13, blend(light, '#ffffff', .22), .0116)):
            t = np.linspace(math.pi, 0, 9)
            x = np.clip(cx * .8 + gx * side * r + gr * r * np.cos(t), -.97, .97)
            y = min(cy + gy * r / ratio, line - .20)
            a, b = foot(x), cut(x)
            e.piece(x, np.clip(y - gr * r / ratio * np.sin(t), a, b), np.clip(y + gr * r / ratio * np.sin(t), a, b), out, col)
        # The lid's edge: heavy in its middle, and nothing at its ends.
        V = np.linspace(-1.10, 1.10 + wing, 14)
        base = cut(np.clip(V, -1, 1)) + np.maximum(0, V - 1) * (.9 + tilt)
        thick = lash * np.interp(V, (-1.1, -.75, .1, .7, 1.05, 1.1 + wing), (.0, .45, 1, 1, .55, .0))
        e.piece(V, base - thick * .25, base + thick, .0136, INK)
        for j in range(spikes):
            u = .62 + .22 * j
            b = float(cut(np.array(min(u, 1.))))
            x = np.array([u, u + .13, u + .26])
            e.piece(x, np.array([b, b + .12, b + .27]), np.array([b + .12, b + .22, b + .29]), .0138, INK)
        # The brow: one stroke, thick by the nose, where it touches the lid.
        by, bt = pick('brow') / 40, (f['browtilt'] + (f.get('cock') or 0) * side) / 30
        B = np.linspace(*brow_long, 9)
        t = (B - B[0]) / (B[-1] - B[0])
        rest = np.minimum(up, high) if not shut else .25
        y = rest * .55 + .50 * high + brow_gap + by - bt * (B - .1) * 1.15 + f['browbend'] / 40 * (1 - B * B) + .10 * np.sin(t * math.pi)
        y = np.maximum(y, cut(np.clip(B, -1, 1)) + lash * .8)
        w = brow_t * np.interp(t, (0, .10, .35, .75, 1), (.30, .92, 1, .70, .06))
        e.piece(B, y, y + w, .0150, brow, 2, CLOTH)


def hollow(M, s, h, ring=8.2, col=HOLLOW, near=.93, bone='head'):
    """The dark within a hood, from its edge in to the head: s is what `cowl` gave."""
    line = np.array([M.V[i] for i in s.idx[0]])
    mid = np.array([h.o[0], line[:, 1].mean(), h.o[2]])
    n = len(line)
    first = mid + (line - mid) * A(near, 1, near) + A(0, .004, 0)
    rows = [first]
    for y, k in ((.03, 1.03), (.10, .95)):
        ringed = []
        for q in line:
            a = math.atan2(q[0] - h.o[0], -(q[2] - h.o[2]))           # round from the chin
            c = a / (2 * math.pi) * h.n
            p = h.at(6.5 if y < .05 else 8.0, c % h.n)
            ringed.append(h.o + (p - h.o) * A(k, 1, k) + A(0, y * .3 * h.k, 0))
        rows.append(np.array(ringed))
    w = [M.W[i] for i in s.idx[0]]
    M.grid(np.array(rows), lambda r, c: w[c] if r == 0 else bone, col, False, CLOTH, soft=.8)


def fox(M, o, k, f, C, long=.66):
    """Sly: a short slim wedge of a muzzle, white below, and long eyes half shut."""
    sm, sk, puff = f['smile'], f.get('skew', 0), f['puff']
    L = lambda y: y if y > -.12 else -.12 + (y + .12) * long
    rings = [(L(-.365), -.052, .014, .013, .011, .85, .85), (L(-.340), -.056, .025, .022, .018, .8, .8), (L(-.285), -.060, .041, .034, .028, .72, .8), (L(-.225), -.056, .058, .052, .041, .70, .8),
             (L(-.170), -.044, .080, .072, .053, .74, .82), (-.125, -.026, .118, .106, .074, .84, .84), (-.085, -.008, .150, .138, .096, .90, .88), (-.030, .004, .176, .162, .118, .95, .9),
             (.030, .008, .184, .170, .130, .95, .9), (.085, .006, .164, .158, .126, .95, .9), (.135, .002, .120, .124, .104, .9, .9)]

    def push(P):
        for r in range(3, 8):
            for c, sd in ((4, 1), (5, 1), (16, -1), (15, -1)):
                P[r, c] += A(sd * .008 * puff, 0, .010 * max(0, sm + sk * sd) + .006 * puff)
        return P
    white, orange, deep = C['white'], C['fur'], C['deep']
    h = Skull(M, o, rings, orange, k, push=push, soft=1)
    h.cap(L(-.372), -.052, white)
    h.cap(.178, .0, deep, True)
    for sd in (1, -1):
        h.mark(sd, [(0, 5.2), (1, 5.4), (2.4, 5.0), (3.6, 5.2), (4.6, 5.9), (5.6, 6.1), (6.6, 5.6), (7.6, 4.8)], white, .30)
    M.ball(h.at(0, 9.6) + A(0, -.006, .001 + f['nose'] * .01) * k, A(.020, .017, .0155) * k, 'head', '#1a1113', n=9, rows=5, soft=1)
    M.ball(h.at(0, 9.6) + A(.006, -.016, .008 + f['nose'] * .01) * k, A(.008, .004, .004) * k, 'head', '#8d8288', n=5, rows=3, soft=1)
    jaw(M, A(*o) + A(0, -.095, -.098) * k, [(x * k * (long + .08 if x > .05 else 1), w * k, d * k, u * k) for x, w, d, u in ((-.02, .052, .012, 0), (.05, .042, .016, .010), (.12, .033, .015, .020), (.18, .025, .012, .026), (.222, .015, .007, .028))],
        f['jaw'] - 2, white, '#5c1f28', '#c9686c', .008 * k)
    for sd in (1, -1):
        # A long line that hooks up into one cheek; the other end of it is short.
        up = sm + sk * sd
        way = [(.5, .5), (1.2, 1.6), (2.1, 2.3), (2.9, 2.75 + .15 * up), (3.7, 3.1 + .75 * up), (4.35, 3.25 + 1.15 * up), (4.6, 3.3 + 1.55 * up)]
        h.ribbon([(r, c if sd > 0 else 20 - c) for r, c in way], .0052, INK, taper=False)
    shade(h, C['deep'])
    eyes(h, f, (.083, .030), (.072, .040), aside=.42, iris=('#c47a22', '#6d3a12'), iris_r=.34, pupil_r=.19, lid=C['lid'], roll=9)
    return h


def mouse(M, o, k, f, C):
    """Fierce: a wide short face like a heart, huge eyes near its middle, a tiny nose, and brows in a V."""
    sm, sk, puff = f['smile'], f.get('skew', 0), f['puff']
    rings = [(-.226, -.060, .020, .016, .014, .95, .9), (-.216, -.060, .044, .034, .028, .92, .9), (-.194, -.052, .088, .070, .050, .92, .86), (-.166, -.040, .124, .104, .070, .92, .84), (-.128, -.024, .154, .134, .088, .93, .86),
             (-.080, -.010, .174, .156, .104, .94, .88), (-.030, .000, .182, .166, .116, .95, .9), (.020, .004, .180, .164, .124, .95, .92), (.070, .004, .164, .154, .122, .94, .9), (.115, .0, .124, .122, .102, .9, .9)]

    def push(P):
        for r in range(2, 6):
            for c, sd in ((4, 1), (5, 1), (16, -1), (15, -1)):
                P[r, c] += A(sd * (.004 + .010 * puff), 0, .006 * max(0, sm))
        return P
    fur, deep, pale = C['fur'], C['deep'], C['pale']
    h = Skull(M, o, rings, fur, k, push=push, soft=1)
    h.cap(-.230, -.060, pale)
    h.cap(.155, .0, deep, True)
    for sd in (1, -1):
        h.mark(sd, [(0, 9.0), (1, 6.8), (2.2, 5.0), (3.4, 4.6), (4.6, 4.8), (6.2, 4.4)], pale, .20)
    M.ball(h.at(0, 9) + A(0, -.004, .004 + f['nose'] * .01) * k, A(.0165, .012, .0125) * k, 'head', '#d9807c', n=8, rows=4, soft=1)
    jaw(M, A(*o) + A(0, -.085, -.092) * k, [(x * k, w * k, d * k, u * k) for x, w, d, u in ((-.01, .046, .008, 0), (.045, .036, .010, .010), (.08, .028, .009, .018), (.100, .016, .005, .022))], f['jaw'] - 3, pale, '#5c1f28', '#c9686c', .006 * k, cols=5)
    for sd in (1, -1):
        up = sm + sk * sd
        way = [(.80, .05), (.92, .8), (1.08, 1.35), (1.25, 1.75 + .4 * up), (1.42, 2.0 + 1.0 * up)]
        h.ribbon([(r, c if sd > 0 else 20 - c) for r, c in way], .0036, INK)
        for j, (dz, l) in enumerate(((.12, .21), (-.03, .24), (-.18, .21))):
            p = h.at(2.2 + .25 * j, (4.4 - .5 * j) if sd > 0 else 20 - (4.4 - .5 * j))
            d = unit(A(sd, -.02, dz))
            v = [M.vert(q, 'head') for q in (p + A(0, 0, .0034) * k, p - A(0, 0, .0034) * k, p + d * l * k)]
            M.tri(*v, '#f6efe2', EYE, 0)
    shade(h, C['deep'])
    eyes(h, f, (.086, .012), (.070, .054), aside=.34, iris=('#5e2d15', '#1d0d09'), iris_r=.66, pupil_r=.42, lid=C['lid'], roll=8, spikes=1, lash=.18, brow_t=.25, brow_long=(-.86, .92))
    return h


def dog(M, o, k, f, C):
    """Game for it: a high round brow, great round-cornered eyes under tan flames, a strong tan muzzle and a crooked grin."""
    sm, sk, puff = f['smile'], f.get('skew', 0), f['puff']
    rings = [(-.286, -.060, .040, .032, .028, .9, .85), (-.270, -.062, .058, .046, .040, .84, .85), (-.236, -.062, .072, .056, .052, .78, .85), (-.200, -.055, .086, .068, .062, .76, .85), (-.166, -.040, .106, .092, .072, .80, .88),
             (-.128, -.016, .140, .134, .090, .88, .9), (-.086, .004, .168, .170, .108, .93, .92), (-.036, .012, .186, .194, .124, .95, .92), (.020, .012, .190, .198, .130, .95, .9), (.080, .008, .170, .178, .124, .95, .9), (.130, .002, .124, .136, .100, .9, .9)]

    def push(P):
        for r in range(3, 7):
            for c, sd in ((3, 1), (4, 1), (17, -1), (16, -1)):
                P[r, c] += A(sd * (.004 + .012 * puff), 0, .007 * max(0, sm + sk * sd))
        return P
    fur, deep, tan = C['fur'], C['deep'], C['tan']
    h = Skull(M, o, rings, fur, k, push=push, soft=1)
    h.cap(-.294, -.060, tan)
    h.cap(.175, .004, deep, True)
    for sd in (1, -1):
        h.mark(sd, [(0, 9.2), (1, 7.6), (2.2, 6.6), (3.4, 5.9), (4.6, 5.2), (5.8, 4.6), (7.2, 3.4)], tan, .18)
    nose = h.at(0, 9.6) + A(0, -.006, .008 + f['nose'] * .01) * k
    M.ball(nose, A(.040, .030, .029) * k, 'head', '#191114', n=10, rows=6, soft=1)
    M.ball(nose + A(.012, -.026, .013) * k, A(.011, .005, .005) * k, 'head', '#8d8288', n=6, rows=4, soft=1)
    jaw(M, A(*o) + A(0, -.10, -.106) * k, [(x * k, w * k, d * k, u * k) for x, w, d, u in ((-.02, .062, .014, 0), (.05, .053, .018, .006), (.10, .046, .016, .014), (.140, .038, .012, .020), (.166, .024, .007, .024))], f['jaw'] - 2, tan, '#5c1f28', '#c9686c', .008 * k, cols=5)
    for sd in (1, -1):
        up = sm + sk * sd
        way = [(.4, .6), (1.1, 1.7), (2., 2.35), (2.9, 2.7 + .15 * up), (3.7, 2.95 + .7 * up), (4.3, 3.1 + 1.35 * up), (4.55, 3.15 + 1.8 * up)]
        h.ribbon([(r, c if sd > 0 else 20 - c) for r, c in way], .0052, INK, taper=False)
    eyes(h, f, (.082, .040), (.060, .058), aside=.34, iris=('#7d431b', '#2b120a'), iris_r=.60, pupil_r=.38, peep=.62, lid=C['lid'], roll=4, brow=tan, brow_t=.42, brow_gap=.10, brow_long=(-.98, .80), lash=.17)
    return h


def locks(h, each, tones):
    """Locks of hair over the brow, each through places as seen from before it (across, up, and how far it stands off the skin), and so wide at
    its root. Each has a ridge and a back to it, so that it is hair from the side too. They are the same in every face."""
    M = h.M
    for i, (way, wide) in enumerate(each):
        n = len(way)
        light, dark = tones[i % len(tones)]
        P = []
        for j, (x, z, off) in enumerate(way):
            # Where there is no more skull before it, it goes from the edge of that.
            in_ = next(q for q in np.linspace(1, .5, 26) if h.under(A(x * q, -1, z * q) * h.k + h.o, A(0, 1., 0)) is not None)
            p = h.under(A(x * in_, -1, z * in_) * h.k + h.o, A(0, 1., 0)) + A(x, 0, z) * (1 - in_) * h.k
            t = j / (n - 1)
            a, b = A(*way[max(0, j - 1)][:2]), A(*way[min(n - 1, j + 1)][:2])
            d = unit(b - a)
            side = A(d[1], 0, -d[0]) * wide * h.k * (1.02 - t ** 2.2)
            mid = p - A(0, off, 0) * h.k
            P.append([mid - side, mid - A(0, wide * .75 * (1.05 - t), 0) * h.k, mid + side, mid + A(0, off * .85, 0) * h.k])
        s = M.grid(np.array(P), 'head', lambda r, c: (light, dark, dark, dark)[c], True, FUR, soft=.12, flip=True)
        M.cap(s.row(-1), np.mean(P[-1], 0) + (np.mean(P[-1], 0) - np.mean(P[-2], 0)) * .22, 'head', dark, FUR, .1, flip=True)


FRINGE = (                                                                        # his right is where x is less than nothing
    (((-.092, .165, .050), (-.126, .112, .050), (-.146, .046, .024)), .036), (((-.054, .182, .066), (-.092, .118, .070), (-.106, .074, .034)), .040),
    (((.078, .172, .062), (.120, .122, .068), (.142, .066, .048), (.138, .012, .022)), .040), (((.002, .188, .070), (-.034, .118, .080), (-.060, .058, .036)), .044),
    (((.052, .182, .070), (.078, .124, .078), (.092, .066, .038)), .040), (((.026, .188, .072), (.024, .120, .084), (.000, .040, .040)), .042))


def bat(M, o, k, f, C):
    """Half asleep, and missing nothing: a fruit bat's round head and short pale muzzle, great amber eyes under heavy lids, a fang, and a
    fringe that falls over his brow to the corner of one eye."""
    sm, sk, puff = f['smile'], f.get('skew', 0), f['puff']
    rings = [(-.226, -.056, .030, .026, .022, .92, .86), (-.215, -.057, .048, .039, .032, .86, .86), (-.190, -.054, .060, .048, .044, .80, .86), (-.164, -.045, .071, .060, .053, .78, .86), (-.138, -.030, .096, .086, .068, .83, .87),
             (-.104, -.010, .136, .126, .092, .90, .9), (-.060, .004, .160, .154, .110, .95, .92), (.000, .010, .172, .170, .122, .95, .92), (.060, .008, .162, .162, .120, .95, .9), (.115, .002, .118, .124, .098, .9, .9)]

    def push(P):
        for r in range(3, 6):
            for c, sd in ((3, 1), (4, 1), (17, -1), (16, -1)):
                P[r, c] += A(sd * (.004 + .010 * puff), 0, .007 * max(0, sm + sk * sd))
        return P
    fur, deep, pale = C['fur'], C['deep'], C['pale']
    h = Skull(M, o, rings, fur, k, push=push, soft=1)
    h.cap(-.233, -.056, pale)
    h.cap(.158, .002, deep, True)
    for sd in (1, -1):
        h.mark(sd, [(0, 9.4), (1, 8.6), (2.2, 7.8), (3.2, 6.8), (4.2, 5.4), (5.4, 4.4), (6.6, 3.2)], pale, .22)
    nose = h.at(0, 9.4) + A(0, -.004, .004 + f['nose'] * .01) * k
    M.ball(nose, A(.031, .022, .023) * k, 'head', '#1d1418', n=9, rows=5, soft=1)
    M.ball(nose + A(.008, -.018, .009) * k, A(.008, .004, .004) * k, 'head', '#8d8288', n=5, rows=3, soft=1)
    jaw(M, A(*o) + A(0, -.095, -.094) * k, [(x * k, w * k, d * k, u * k) for x, w, d, u in ((-.02, .050, .012, 0), (.035, .044, .015, .008), (.07, .038, .013, .014), (.098, .030, .010, .018), (.116, .018, .006, .021))], f['jaw'] - 2, pale, '#5c1f28', '#c9686c', .007 * k, cols=5)
    for sd in (1, -1):
        up = sm + sk * sd
        way = [(.4, .6), (1.1, 1.7), (2., 2.35), (2.9, 2.7 + .15 * up), (3.7, 2.95 + .7 * up), (4.3, 3.1 + 1.25 * up), (4.55, 3.15 + 1.6 * up)]
        h.ribbon([(r, c if sd > 0 else 20 - c) for r, c in way], .0050, INK, taper=False)
    # One fang shows whatever he does.
    p = h.at(1.7, 2.1, -.004)
    M.tube([p + A(0, 0, .010) * k, p - A(0, .002, .010) * k], [.0085 * k, .0062 * k], 'head', '#f6efe0', n=5, tip=.018 * k, mat=METAL)
    eyes(h, f, (.086, .010), (.063, .064), aside=.38, white='#e09a2e', iris=('#45230f', '#160a08'), iris_r=.62, pupil_r=.42, peep=.55, lid=C['lid'], roll=5, brow='#2a1a30', brow_t=.24, brow_gap=.0, brow_long=(-1.02, .92), lash=.15)
    # The rest of his hair, for when his hood is down: it lies back between his ears.
    for r, c, l, t in ((5.4, 10, .100, 0), (6.0, 11.2, .105, 1), (6.0, 8.8, .105, 1), (6.9, 10, .115, 0), (7.4, 11.6, .110, 0), (7.4, 8.4, .110, 1), (8.2, 10, .10, 1)):
        h.tuft(r, c, (.10 * (c - 10), .95, .16 - .11 * (r - 5)), l, .040, ('#33263f', '#271c32')[t], sink=.012)
    locks(h, FRINGE, (('#33263f', '#1f1629'), ('#3d2e4a', '#271c32')))
    return h
