"""Heads for the crew as thieves (Ed, 2026-12-27: "their faces look strange now. Could be closer to the references as well"). A head is
lofted from the tip of the nose to the back of the skull, so that it has a muzzle with a bridge, sides and a jaw; its eyes are set into it,
its fur goes by the bones, and its cheeks stand out over the hood. Each has a character of its own to begin with, and makes its faces from there.
"""
import math
import numpy as np
from crewkit import *


class Head:
    """rings: (how far back, height of the middle, half width, up, down, how narrow at the top, and at the foot), from the nose to the nape."""

    def __init__(self, M, o, rings, col, k=1., n=20, soft=.42, push=None):
        self.M, self.o, self.k = M, A(*o), k
        th = np.arange(n) * 2 * math.pi / n
        P = []
        for y, z, w, up, dn, top, foot in rings:
            v, u = -np.cos(th), np.sin(th)
            narrow = np.where(v > 0, 1 - (1 - top) * v, 1 - (1 - foot) * -v)
            P.append(np.stack([np.sign(u) * np.abs(u) ** .86 * w * narrow, np.full(n, y), z + v * np.where(v > 0, up, dn)], 1))
        self.P = np.array(P)
        if push:
            self.P = push(self.P)
        self.n = n
        self.s = M.grid(self.P * k + self.o, 'head', col, True, FUR, flip=True, soft=soft)

    def cap(self, y, z, col, back=False):
        self.M.cap(self.s.row(-1 if back else 0), A(0, y, z) * self.k + self.o, 'head', col, FUR, .42, flip=back)

    def at(self, r, c, out=0.):
        """The place at ring r and column c (0 under the chin, 5 at its left side, 10 on top), `out` from the skin."""
        def p(r, c):
            r = min(max(r, 0), len(self.P) - 1.001)
            i, j = int(r), int(math.floor(c))
            a, b = r - i, c - j
            Q = lambda i, j: self.P[i, j % self.n]
            return lerp(lerp(Q(i, j), Q(i, j + 1), b), lerp(Q(i + 1, j), Q(i + 1, j + 1), b), a)
        q = p(r, c)
        return (q + self.normal(r, c, p) * out) * self.k + self.o

    def normal(self, r, c, p=None):
        if p is None:
            f = lambda r, c: (self.at(r, c) - self.o) / self.k
        else:
            f = p
        a, b = f(r + .45, c) - f(r - .45, c), f(r, c + .45) - f(r, c - .45)
        n = unit(np.cross(a, b))
        q = f(r, c)
        return n if n @ (q * A(1, .3, 1) + A(0, -.05, 0)) > 0 else -n

    def ribbon(self, way, wide, col, out=.0025, taper=True, w='head'):
        """A dark line laid on the skin, such as a mouth: places as (ring, column), the same number in every face."""
        pts = [self.at(r, c, out) for r, c in way]
        N = [self.normal(r, c) for r, c in way]
        m = len(pts)
        P = []
        for i in range(m):
            d = unit(pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)])
            s = np.cross(d, N[i]) * wide * self.k * ((.35 if i in (0, m - 1) else 1) if taper else 1)
            P.append([pts[i] - s, pts[i] + N[i] * wide * .5 * self.k, pts[i] + s])
        self.M.grid(np.array(P), w, col, False, CLOTH, soft=.2)

    def tuft(self, r, c, way, long, wide, col, w='head', sink=.012):
        """A lock of fur: a flat spike that lies the way it is told."""
        M, o = self.M, self.at(r, c, -sink)
        d = unit(A(*way))
        N = self.normal(r, c)
        s = unit(np.cross(d, N))
        long, wide = long * self.k, wide * self.k
        v = [M.vert(q, w) for q in (o - s * wide, o + s * wide, o + N * wide * .75 + d * long * .25, o + d * long)]
        back = M.vert(o - N * wide * .3 + d * long * .3, w)
        for t in ((0, 2, 3), (2, 1, 3), (1, 0, 2), (1, back - v[0], 3), (back - v[0], 0, 3)):
            a, b, e = (v[0] + x if x > 3 else v[x] for x in t)
            M.tri(a, b, e, col, FUR, .35)


def eyes(M, h, r, c, size, f, lid, iris, facing=.55, up=.1, sink=.5, brow=None, thick=.02, spread=(-50, 54), iris_r=60, pupil_r=30, white='#f3ead6', slant=10, lash='#1d1415', lash_w=9, lash_tip=.0, wing=None):
    """Both eyes, sunk in the skull where ring r and column c are."""
    for sd in (1, -1):
        cc = c if sd > 0 else h.n - c
        N = h.normal(r, cc)
        look = unit(A(sd * facing, -1, up))
        n = unit(N * .45 + look * .55)
        o = h.at(r, cc) - n * size[2] * h.k * sink
        eye(M, sd, o, n, tuple(x * h.k for x in size), f, lid, iris, brow=brow, slant=slant, lash=lash, lash_w=lash_w, lash_tip=lash_tip, brow_low=True, brow_beta=74, brow_thick=thick * h.k,
            brow_len=spread, iris_r=iris_r, pupil_r=pupil_r, white=white, thick=1.12, shine=(-.40, .36), pupil='#120c0e')


def cowl(M, o, k, col, dark, edge=None, tuck=1., peak=0., brim=0., droop=0., n=9, head='head', neck='neck', chest='chest', edge_r=.0062, over=0., open_=0.):
    """A hood that falls: a pointed arch before the face, a fold at the nape, a peak behind, and its weight on the shoulders.
    k: how large, as (wide, long, high). tuck: how far its foot spreads, 1 on the shoulders or less inside a scarf.
    over: how low its edge comes before the brow. open_: how far back it is cut beside the eyes."""
    k = A(1, 1, 1) * k
    # From the foot at the throat, up the cheek and over the crown: the edge, the widest place, the shoulder of it, and the seam behind.
    H = (-.320, -.215, -.110, -.005, .095, .178, .222)
    lines = [
        [(.080 * tuck, -.130), (.140, -.090), (.182, -.058), (.192, -.056), (.172, -.082), (.106, -.120), (0, -.152)],
        [(.094 * tuck, -.138), (.153, -.096), (.198, -.062), (.209, -.058), (.187, -.085), (.114, -.126), (0, -.160)],
        [(.225 * tuck, -.070), (.184, -.025), (.219, -.002), (.231, .000), (.208, -.012), (.130, -.035), (0, -.055)],
        [(.300 * tuck, .050 * tuck), (.178, .058), (.216, .072), (.229, .074), (.208, .066), (.132, .050), (0, .035)],
        [(.215 * tuck, .195 * tuck), (.092, .128), (.150, .172), (.160, .182), (.150, .158), (.094, .135), (0, .112)],
        [(0, .265 * tuck), (0, .138), (0, .222), (0, .262), (0, .240), (0, .200), (0, .160)]]
    lift = [(0, 0, 0, 0, 0, .012, .020), (0, 0, 0, 0, .004, .020, .030), (-.035, .0, 0, 0, .010, .034, .044), (-.052, -.006, 0, 0, .010, .036, .046), (-.060, -.014, 0, 0, .004, .020, .026), (-.075, -.018, 0, 0, -.004, .000, .004)]
    P, W = [], []
    for i, (line, up) in enumerate(zip(lines, lift)):
        back = max(0, i - 2) / 3
        half = []
        for j, ((x, y), z, u) in enumerate(zip(line, H, up)):
            y = y - brim * max(0, 1 - i / 2) * (j / 6) ** 2
            q = A(x, y, z + u)
            if over and i < 3:
                q += A(0, -over * .55 * (j / 6) ** 2 + open_ * (0, .3, .8, 1, .85, .35, 0)[j], -over * (0, 0, 0, .15, .70, 1, 1)[j]) * (1, 1, .35)[i]
            if j >= 5:
                q += A(0, 0, peak * (1 if j == 6 else .4) * (1 - abs(i - 2) / 4))
            if j in (2, 3, 4) and i >= 4:       # the point of it, hanging behind
                q += A(0, droop * (.6 if i == 4 else 1), -droop * .55)
            half.append(q * k + A(*o))
        P.append(half + [A(2 * o[0] - q[0], q[1], q[2]) for q in half[-2::-1]])
        share = [{chest: .8, neck: .2} if tuck > .8 else {neck: .8, chest: .2}, {neck: .75, head: .25}, {head: .85, neck: .15}, head, head, head, head]
        W.append(share + share[-2::-1])
    s = M.grid(np.array(P), lambda r, c: W[r][c], lambda r, c: dark if r == 0 else col, False, CLOTH, soft=.42)
    line = P[1]
    M.tube(line, [edge_r * float(np.mean(k)) / .8] * len(line), W[1], edge or dark, n=4, base=True, tip=.002, mat=CLOTH, soft=.5)
    return s


# ---------------------------------------------------------------- each of them
def fox(M, o, k, f, C, long=1.):
    """Sly: a long muzzle with a bridge, one corner of the mouth up, amber eyes under level brows."""
    sm, sk, puff = f['smile'], f.get('skew', 0), f['puff']
    L = lambda y: y if y > -.12 else -.12 + (y + .12) * long
    rings = [(L(-.352), -.052, .024, .020, .016, .8, .8), (L(-.335), -.053, .036, .031, .025, .75, .8), (L(-.290), -.052, .046, .040, .034, .66, .8), (L(-.240), -.048, .055, .049, .043, .62, .8),
             (L(-.190), -.040, .070, .062, .056, .64, .8), (L(-.150), -.028, .096, .084, .074, .74, .85), (-.112, -.012, .134, .116, .096, .86, .9), (-.072, .000, .164, .146, .114, .92, .92),
             (-.025, .006, .182, .164, .128, .95, .92), (.030, .008, .184, .170, .134, .95, .9), (.085, .006, .164, .158, .128, .95, .9), (.135, .002, .120, .124, .104, .9, .9)]

    def push(P):
        for r in range(3, 8):       # cheeks lift with a smile, and swell with a breath
            for c, sd in ((4, 1), (5, 1), (16, -1), (15, -1)):
                P[r, c] += A(sd * .008 * puff, 0, .010 * max(0, sm + sk * sd) + .006 * puff)
        return P
    white, orange, deep, light = C['white'], C['fur'], C['deep'], C['light']

    def col(r, c):
        q = min(c, 19 - c)          # 0 under the chin, 9 on top
        edge = (5, 5, 5, 5, 4, 4, 5, 5, 4, 2, 1)[r]
        if q < edge:
            return white
        if r <= 4 and q >= 8:
            return deep if r < 2 else light
        return deep if r >= 9 else (light if q == 9 and r < 8 else orange)
    h = Head(M, o, rings, col, k, push=push)
    h.cap(L(-.362), -.052, white)
    h.cap(.178, .0, deep, True)
    M.ball(h.at(0, 9.6) + A(0, -.008, .002 + f['nose'] * .01) * k, A(.030, .024, .023) * k, 'head', '#241a1b', n=8, rows=4, soft=.8)
    jaw(M, A(*o) + A(0, -.095, -.098) * k, [(x * k * (long if x > .05 else 1), w * k, d * k, u * k) for x, w, d, u in ((-.02, .062, .014, 0), (.05, .050, .020, .010), (.12, .039, .018, .024), (.18, .030, .014, .032), (.232, .018, .008, .036))], f['jaw'] - 2, white, '#5c1f28', '#c9686c', .008 * k)
    for sd in (1, -1):
        up = sm + sk * sd
        way = [(.35, .6), (.9, 1.9), (2., 2.55), (3., 2.75), (4., 2.95 + .30 * up), (4.9, 3.15 + .85 * up), (5.5, 3.3 + 1.25 * up)]
        h.ribbon([(r, c if sd > 0 else 20 - c) for r, c in way], .0036, '#2a1718')
        for i, (r, c, l, w, t) in enumerate(((6.2, 4.7, .078, .030, white), (6.6, 3.9, .092, .034, white), (6.5, 5.6, .078, .028, orange), (7.0, 3.0, .088, .034, white), (7.2, 4.6, .078, .030, orange), (6.2, 2.6, .080, .030, white))):
            h.tuft(r, c if sd > 0 else 20 - c, (sd * .86, .02 + .05 * (i > 2), -.34 - .11 * i), l, w, t)
    for x in (-.03, .0, .03):       # a bib of fur under the chin
        h.tuft(7.4, .0 + x * 30, (x * 6, -.25, -1), .085, .032, white)
    eyes(M, h, 5.75, 6.35, (.041, .032, .024), f, orange, ('#d98a1e', '#8f4c10'), facing=.62, up=.05, sink=.42, brow='#5d2412', thick=.0135, spread=(-58, 60), iris_r=58, pupil_r=21, slant=15, lash_w=8, lash_tip=.22)
    return h


def mouse(M, o, k, f, C):
    """Sharp: a wedge of a face, whiskers, and eyes like wet stones that miss nothing."""
    sm, sk, puff = f['smile'], f.get('skew', 0), f['puff']
    rings = [(-.236, -.062, .022, .018, .016, .88, .88), (-.222, -.062, .040, .031, .027, .84, .88), (-.196, -.058, .062, .048, .042, .80, .88), (-.166, -.049, .088, .070, .060, .82, .88), (-.132, -.035, .118, .096, .080, .88, .9),
             (-.092, -.018, .134, .112, .090, .88, .9), (-.045, -.004, .160, .140, .110, .92, .92), (.010, .004, .174, .158, .124, .94, .92), (.065, .004, .166, .154, .122, .94, .9), (.115, .0, .124, .122, .102, .9, .9)]

    def push(P):
        for r in range(2, 6):
            for c, sd in ((4, 1), (5, 1), (16, -1), (15, -1)):
                P[r, c] += A(sd * (.004 + .010 * puff), 0, .006 * max(0, sm))
        return P
    fur, deep, pale, light = C['fur'], C['deep'], C['pale'], C['light']

    def col(r, c):
        q = min(c, 19 - c)
        edge = (6, 6, 5, 4, 3, 3, 2, 1, 1)[r]
        if q < edge or q == edge and r in (1, 3, 5):
            return pale
        return deep if r >= 7 else (light if q in (5, 6) and r < 6 else fur)
    h = Head(M, o, rings, col, k, push=push, soft=.5)
    h.cap(-.243, -.062, pale)
    h.cap(.155, .0, deep, True)
    M.ball(h.at(0, 9) + A(0, -.007, f['nose'] * .01) * k, A(.019, .015, .015) * k, 'head', '#cf7d78', n=7, rows=4, soft=.8)
    jaw(M, A(*o) + A(0, -.085, -.092) * k, [(x * k, w * k, d * k, u * k) for x, w, d, u in ((-.01, .050, .010, 0), (.045, .040, .014, .008), (.08, .032, .012, .016), (.104, .020, .007, .020))], f['jaw'] - 3, pale, '#5c1f28', '#c9686c', .006 * k, cols=5)
    for sd in (1, -1):
        M.box(A(*o) + A(sd * .0065, -.206, -.098) * k, A(.0115, .008, .020) * k, 'head', '#efe3c8', mat=EYE)
        up = sm + sk * sd
        way = [(.3, .5), (.9, 1.7), (1.7, 2.3), (2.5, 2.55 + .3 * up), (3.3, 2.7 + .9 * up)]
        h.ribbon([(r, c if sd > 0 else 20 - c) for r, c in way], .0028, '#3a2222')
        for j, (dz, l) in enumerate(((.10, .19), (-.02, .21), (-.16, .18), (-.32, .15))):
            p = h.at(1.7 + .2 * j, (4.6 - .5 * j) if sd > 0 else 20 - (4.6 - .5 * j))
            d = unit(A(sd, .18, dz))
            v = [M.vert(q, 'head') for q in (p + A(0, 0, .0022) * k, p - A(0, 0, .0022) * k, p + d * l * k)]
            M.tri(*v, '#e9dfcd', CLOTH, 0)
        for r, c, l, w, t in ((6.4, 4.4, .070, .028, fur), (7.0, 3.4, .078, .030, pale), (6.8, 5.4, .064, .026, deep), (7.6, 4.4, .070, .028, fur)):
            h.tuft(r, c if sd > 0 else 20 - c, (sd * .86, .06, -.45), l, w, t)
    eyes(M, h, 4.25, 6.75, (.036, .035, .027), f, light, ('#8c2f1c', '#4a120d'), facing=.50, up=.10, sink=.34, brow=deep, thick=.0105, spread=(-56, 48), iris_r=72, pupil_r=38, white='#2a1512', slant=12, lash='#241716', lash_w=9)
    return h


def bat(M, o, k, f, C):
    """Haughty: a broad flat face, tan below, and great eyes with the lids drawn half across them that look sidelong."""
    sm, puff = f['smile'], f['puff']
    rings = [(-.196, -.058, .034, .024, .030, 1, 1), (-.190, -.056, .074, .050, .054, .95, .9), (-.172, -.046, .116, .086, .078, .92, .9), (-.140, -.030, .156, .122, .100, .94, .9), (-.095, -.014, .186, .150, .118, .95, .92),
             (-.040, -.002, .202, .170, .130, .95, .92), (.020, .002, .202, .174, .134, .95, .9), (.075, .002, .178, .160, .126, .95, .9), (.125, .0, .128, .124, .102, .9, .9)]

    def push(P):
        for r in range(2, 6):
            for c, sd in ((3, 1), (4, 1), (17, -1), (16, -1)):
                P[r, c] += A(sd * (.006 + .012 * puff), 0, .006 * max(0, sm))
        return P
    fur, deep, tan, light = C['fur'], C['deep'], C['tan'], C['light']

    def col(r, c):
        q = min(c, 19 - c)
        edge = (6, 5, 4, 4, 3, 2, 1, 0)[r]
        if q < edge:
            return tan if q > 1 or r > 2 else C['tan_l']
        return light if q == edge and r < 6 else (deep if r >= 6 else fur)
    h = Head(M, o, rings, col, k, push=push, soft=.5)
    h.cap(-.198, -.060, C['tan_l'])
    h.cap(.165, .0, deep, True)
    # A small nose, three-cornered.
    p = A(*o) + A(0, -.205, -.030 + f['nose'] * .01) * k
    M.ball(p, A(.020, .013, .014) * k, 'head', C['nose'], n=6, rows=3, soft=.5)
    M.ball(p + A(0, .002, -.010) * k, A(.009, .010, .012) * k, 'head', C['nose_d'], n=5, rows=3, soft=.5)
    jaw(M, A(*o) + A(0, -.085, -.110) * k, [(x * k, w * k, d * k, u * k) for x, w, d, u in ((-.01, .062, .010, 0), (.04, .054, .016, .006), (.08, .040, .013, .014), (.105, .022, .007, .020))], f['jaw'] - 3, C['tan_l'], '#5c1f28', '#c9686c', .006 * k, cols=5)
    for sd in (1, -1):
        way = [(.55, .5), (1.05, 1.0), (1.5, 1.35 + .20 * sm), (1.95, 1.55 + .75 * sm), (2.3, 1.6 + 1.2 * sm)]
        h.ribbon([(r, c if sd > 0 else 20 - c) for r, c in way], .0034, '#24131a')
        b = h.at(1.45, 1.3 if sd > 0 else 18.7, .001)
        v = [M.vert(b + A(*q) * k, 'head') for q in ((-.0065, 0, .002), (.0065, 0, .002), (0, .010, .002), (sd * .001, -.004, -.021))]
        for t in ((0, 1, 3), (1, 2, 3), (2, 0, 3)):
            M.tri(v[t[0]], v[t[2]], v[t[1]], '#efe6cf', EYE, .2)
        for i, (r, c, l, w, t) in enumerate(((4.2, 3.4, .080, .032, tan), (4.9, 2.4, .088, .034, tan), (4.8, 4.4, .078, .030, fur), (5.6, 3.4, .090, .034, light), (5.6, 5.0, .078, .030, fur), (4.4, 1.4, .070, .032, tan))):
            h.tuft(r, c if sd > 0 else 20 - c, (sd * .88, .02, -.36 - .08 * i), l, w, t)
    for x, l in ((-.6, .070), (.1, .095), (.8, .065)):
        h.tuft(4.6, 10 + x, (x * .4, -.55, 1), l, .022, fur)
    eyes(M, h, 2.75, 6.30, (.060, .050, .030), f, light, ('#e08a26', '#a3541a'), facing=.42, up=.02, sink=.46, brow='#20141a', thick=.0095, spread=(-60, 64), iris_r=44, pupil_r=20, white='#f0e2c8', slant=6, lash='#170e13', lash_w=10, lash_tip=.26)
    return h


def dog(M, o, k, f, C):
    """Glaring: a round brow over a short strong muzzle, a big nose, and tan spots drawn down over her eyes."""
    sm, sk, puff = f['smile'], f.get('skew', 0), f['puff']
    rings = [(-.292, -.064, .038, .032, .026, .9, .85), (-.276, -.065, .054, .045, .036, .82, .85), (-.242, -.062, .066, .054, .047, .76, .85), (-.210, -.055, .080, .066, .057, .74, .85), (-.180, -.042, .096, .084, .068, .78, .88),
             (-.140, -.020, .134, .126, .088, .88, .9), (-.095, .000, .166, .162, .108, .93, .92), (-.040, .010, .186, .186, .124, .95, .92), (.020, .012, .190, .192, .130, .95, .9), (.080, .008, .170, .174, .124, .95, .9), (.130, .002, .124, .134, .100, .9, .9)]

    def push(P):
        for r in range(3, 7):
            for c, sd in ((3, 1), (4, 1), (17, -1), (16, -1)):
                P[r, c] += A(sd * (.004 + .012 * puff), 0, .007 * max(0, sm + sk * sd) - .004 * max(0, -sm))
        return P
    fur, deep, tan, tan_l = C['fur'], C['deep'], C['tan'], C['tan_l']

    def col(r, c):
        q = min(c, 19 - c)
        edge = (6, 7, 7, 6, 5, 4, 3, 2, 1, 1)[r]
        if q < edge:
            return tan_l if q < 2 and r < 5 else tan
        return deep if r >= 8 else (C['light'] if q in (edge, 7) and r in (4, 5, 6) else fur)
    h = Head(M, o, rings, col, k, push=push, soft=.5)
    h.cap(-.300, -.064, tan_l)
    h.cap(.175, .004, deep, True)
    M.ball(h.at(0, 9.6) + A(0, -.004, .006 + f['nose'] * .01) * k, A(.040, .030, .030) * k, 'head', '#191114', n=9, rows=5, soft=.8)
    M.ball(h.at(0, 9.6) + A(.010, -.030, .024 + f['nose'] * .01) * k, A(.010, .004, .005) * k, 'head', '#6d6268', n=5, rows=3, soft=.8)
    jaw(M, A(*o) + A(0, -.10, -.106) * k, [(x * k, w * k, d * k, u * k) for x, w, d, u in ((-.02, .062, .014, 0), (.05, .053, .020, .006), (.10, .046, .018, .014), (.140, .038, .014, .020), (.172, .024, .008, .024))], f['jaw'] - 2, tan_l, '#5c1f28', '#c9686c', .008 * k, cols=5)
    for sd in (1, -1):
        up = sm + sk * sd
        way = [(.4, .6), (1., 1.8), (2., 2.4), (3., 2.65 + .2 * up), (3.9, 2.75 + .8 * up), (4.5, 2.75 + 1.3 * up)]
        h.ribbon([(r, c if sd > 0 else 20 - c) for r, c in way], .0040, '#1f1214')
        for r, c, l, w, t in ((6.6, 3.0, .064, .032, tan), (7.2, 2.2, .070, .034, tan), (7.4, 3.4, .066, .032, fur)):
            h.tuft(r, c if sd > 0 else 20 - c, (sd * .72, .46, -.52), l, w, t)
        for j, dz in enumerate((-.1, -.32)):
            p = h.at(1.6 + .2 * j, 3.6 if sd > 0 else 16.4)
            v = [M.vert(q, 'head') for q in (p + A(0, 0, .002) * k, p - A(0, 0, .002) * k, p + unit(A(sd, .1, dz)) * .085 * k)]
            M.tri(*v, '#d9b27a', CLOTH, 0)
    eyes(M, h, 5.10, 6.75, (.058, .058, .036), f, fur, ('#96501e', '#5a2b12'), facing=.34, up=.06, sink=.44, brow=tan, thick=.0215, spread=(-62, 12), iris_r=56, pupil_r=32, white='#f2e6d0', slant=17, lash='#140c0e', lash_w=11)
    return h


def feelings(F, rest, **own):
    """The six faces, begun from how this one looks when nothing is the matter. What the ears do is the animal's own, as before."""
    ears_ = lambda name: {k: v for k, v in F.FACES[name].items() if k in ('ear', 'flop', 'tip')}
    b = {**rest}
    faces = {
        'neutral': b,
        'alert': {**b, 'up': 64, 'low': -60, 'tilt': b.get('tilt', 0) * .2, 'iris': .86, 'browL': 16, 'browR': 14, 'browtilt': 2, 'smile': -.1, 'skew': 0, 'jaw': 0},
        'sly': {**b, 'up': b['up'] * .62, 'low': b['low'] * .72, 'look': (.42, 0), 'browL': -8, 'browR': 16, 'browtilt': -8, 'smile': .85, 'skew': .55},
        'afraid': {**b, 'up': 72, 'low': -64, 'tilt': -14, 'iris': .66, 'pupil': .7, 'browL': 14, 'browR': 14, 'browtilt': 20, 'jaw': 14, 'smile': -.6, 'skew': 0},
        'delighted': {**b, 'up': 20, 'low': 16, 'tilt': 0, 'browL': 14, 'browR': 14, 'browtilt': 4, 'browbend': 8, 'jaw': 22, 'smile': 1.0, 'skew': 0, 'puff': .8},
        'straining': {**b, 'up': 2, 'low': -4, 'tilt': 16, 'browL': -14, 'browR': -14, 'browtilt': -18, 'jaw': 9, 'smile': -.8, 'skew': 0, 'puff': 1.2}}
    for name, more in own.items():
        faces[name] = {**faces[name], **more}
    return {k: {**v, **ears_(k)} for k, v in faces.items()}
