"""The few things the poses need: stone to climb, a rope, a beam, a lock, a plan, some earth."""
import math
import numpy as np
from crewkit import *
from guild import *

STONE = '#e6dfd2'
R0 = Rig({'o': (None, (0, 0, 0))})


def done(M):
    return M.finish(Pose(R0))


def wall(y, w, h, seed=3):
    """Pale blocks whose front is at y."""
    M = Model(R0)
    r = np.random.default_rng(seed)
    z = 0
    row = 0
    while z < h - .05:
        hh = min(.26, h - z)
        x = -w / 2
        first = .28 if row % 2 else .46
        while x < w / 2 - .02:
            ww = min(first, w / 2 - x)
            first = .46
            k = hexrgb(STONE) * r.uniform(.90, 1.03)
            M.box((x + ww / 2, y - .10 + r.uniform(-.008, .008), z + hh / 2), (ww - .006, .20, hh - .006), 'o', k)
            x += ww
        z += hh
        row += 1
    return done(M)


def rope(a, b, r):
    M = Model(R0)
    n = 34
    P = [lerp(A(*a), A(*b), t) for t in np.linspace(0, 1, n)]
    M.tube(P, [r * (1.08 if i % 2 else .9) for i in range(n)], 'o', lambda i, c: '#c9a56b' if (i + c) % 3 else '#a9854f', n=6, up=(0, 1, 0), base=True, tip=.0, soft=.2)
    return done(M)


def beam(z):
    M = Model(R0)
    M.box((0, .01, z), (1.15, .30, .15), 'o', '#8a6748')
    return done(M)


def padlock(c):
    """A lock too large for anybody's comfort."""
    M = Model(R0)
    c = A(*c)
    t = np.arange(12) * 2 * math.pi / 12 + math.pi / 12
    o = np.stack([np.sign(np.cos(t)) * np.abs(np.cos(t)) ** .6 * .125, 0 * t, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .6 * .125], 1) + c
    P = [o * 1 + A(0, -.052, 0), o + A(0, -.052, 0)]
    P = np.array([c + (o - c) * k + A(0, y, 0) for k, y in ((.86, -.056), (1, -.044), (1, .044), (.86, .056))])
    s = M.grid(P, 'o', '#6a7086', True, METAL, soft=.25)
    M.cap(s.row(0), c + A(0, -.058, 0), 'o', '#767d94', METAL, flip=True, soft=.1)
    M.cap(s.row(-1), c + A(0, .058, 0), 'o', '#767d94', METAL, soft=.1)
    M.disc(c + A(0, -.056, -.005), .070, 12, 'o', BRASS, hole='#20181a')
    for x in (-.085, .085):
        M.ball(c + A(x, -.056, .075), .010, 'o', BRASS, n=6, rows=3, mat=METAL)
    a = np.linspace(0, math.pi, 7)
    M.tube([c + A(.075, 0, .11)] + [c + A(math.cos(x) * .075, 0, .15 + math.sin(x) * .075) for x in a] + [c + A(-.075, 0, .11)], [.019] * 9, 'o', '#a9afbf', n=6, up=(0, 1, 0), mat=METAL, soft=.6)
    return done(M)


def plan(c, tip=-28):
    """The plan: a sheet with a castle on it, and the way in."""
    M = Model(R0)
    c = A(*c)
    R = rx(tip)
    P = []
    for z in np.linspace(-.17, .17, 5):
        P.append([R @ A(x, -.035 * math.cos(x * 9) + .02 * (abs(z) / .17) ** 3, z) + c for x in np.linspace(-.22, .22, 7)])
    for lift, fl in ((0, False), (.004, True)):
        g = M.grid(np.array(P) + R @ A(0, lift, 0), 'o', '#f3e5c2', False, CLOTH, flip=fl, soft=.6)
        s = 1
        ink = '#7a4f3a'
        M.line(g, [(1, .8), (1, 2.4), (1.6, 2.4), (1.6, 1.9), (2.6, 1.9), (2.6, 3), (3.4, 3), (3.4, 1.9), (4.4, 1.9), (4.4, 2.4), (5, 2.4), (5, .8), (1, .8)], .09, ink, .002, aspect=1.15, taper=False)
        M.line(g, [(1.6, 3.5), (2.2, 3.2), (2.4, 2.5), (3, 2.3), (3, 1.3)], .10, BRICK, .003, aspect=1.15, taper=False)
        M.line(g, [(2.85, 1.12), (3.15, 1.42)], .12, BRICK, .003, taper=False), M.line(g, [(2.85, 1.42), (3.15, 1.12)], .12, BRICK, .003, taper=False)
    return done(M)


def dirt(seed=5):
    M = Model(R0)
    r = np.random.default_rng(seed)
    E, E2 = '#8a6a4c', '#6d5039'
    # the hole's rim, and a heap behind
    for i in range(9):
        a = i / 9 * 2 * math.pi
        M.ball((math.cos(a) * .23, -.52 + math.sin(a) * .16, .0), (.085, .07, .045 + r.uniform(0, .03)), 'o', E if i % 2 else E2, n=6, rows=3, soft=.1)
    t = np.arange(9) * 2 * math.pi / 9
    M.cap([M.vert((math.cos(a) * .20, -.52 + math.sin(a) * .14, .012), 'o') for a in t], (0, -.52, .010), 'o', '#33241c')
    M.ball((.02, .66, .0), (.22, .16, .13), 'o', E, n=8, rows=4, soft=.1)
    M.ball((-.16, .60, .0), (.13, .11, .08), 'o', E2, n=7, rows=4, soft=.1)
    for i in range(14):
        q = r.uniform(0, 1)
        p = (r.uniform(-.16, .16), .30 + .42 * q, .20 + 1.5 * q * (1 - q) + r.uniform(-.06, .10))
        s = r.uniform(.012, .030)
        M.ball(p, (s, s * .8, s * .9), 'o', E if i % 3 else E2, n=5, rows=3, R=rz(r.uniform(0, 90)), soft=0)
    return done(M)


# -- things held in a paw: called with the model, which side, the wrist, and which way the fingers point

def _grip(sg, w, d):
    p = unit(A(-sg * .8, 0, -.4) - d * A(-sg * .8, 0, -.4).dot(d))
    x = np.cross(d, p)
    if x.dot(A(0, -1, 0)) < 0:
        x = -x
    return w + d * .085 + p * .040, d, p, x


def candlestick(side):
    def f(M, sg, w, d):
        if (side == 'L') != (sg > 0):
            return
        c, d, p, x = _grip(sg, w, d)
        b = 'hand' + side
        S = '#dfe3ea'
        prof = [(-.105, .058), (-.095, .056), (-.080, .026), (-.05, .014), (-.01, .019), (.03, .013), (.075, .013), (.095, .026), (.105, .038), (.112, .034)]
        M.tube([c + x * t for t, _ in prof], [r for _, r in prof], b, S, n=8, base=True, tip=.0, mat=METAL, soft=.5)
        M.tube([c + x * .11, c + x * .20], [.017, .015], b, '#fbf0d2', n=6, tip=.004)
        M.tube([c + x * .206, c + x * .222, c + x * .245], [.005, .014, .008], b, '#ffb63d', n=6, tip=.022, mat=GLOW, soft=1)
    return f


def pick(M, sg, w, d):
    c, d, p, x = _grip(sg, w, d)
    b = 'handL' if sg > 0 else 'handR'
    k = '#cfd3da' if sg > 0 else BRASS
    a = c - d * .045 - p * .012
    M.tube([a - d * .02, a + d * .115, a + d * .13 + x * .012], [.005, .004, .003], b, k, n=4, mat=METAL)


def clutch(M, sg, w, d):
    if sg < 0:
        return
    c, d, p, x = _grip(sg, w, d)
    for a, L, k in ((-20, .17, BRASS), (14, .14, '#cfd3da'), (44, .12, '#c57b45')):
        # hanging down out of the paws
        M.key(M.rig.at('keys') + A(a * .0007, 0, 0), L * 1.1, 'keys', euler(0, a, 0), k)
