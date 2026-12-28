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
