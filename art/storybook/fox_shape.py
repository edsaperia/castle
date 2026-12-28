"""The fox's shape: the assassin. A long pear with a tail bigger than its body, and a sock on the tail to hide it."""
import math
import os
import numpy as np
from crewkit import *
from guild import *

# How he is built, beside the first drawing of him: how long his legs, his trunk and his arms are, how wide his shoulders and how narrow his
# waist, and how large his head. A is about five heads tall and B about six; A is what he has.
BUILDS = {'': dict(legs=1.03, trunk=1., arms=1., shoulders=1., waist=1., head=.95, scale=1.13),
          'A': dict(legs=1.20, trunk=.90, arms=1.10, shoulders=1.14, waist=.95, head=.86, scale=1.155),
          'B': dict(legs=1.36, trunk=.82, arms=1.20, shoulders=1.24, waist=.94, head=.735, scale=1.175)}
BUILD = BUILDS[os.environ.get('FOX_BUILD', 'A')]
HEAD = BUILD['head']
SCALE = BUILD['scale']           # metres in a unit
# the sole: the ball it rolls over, the heel it lands on, the ankle, and the tips of its toes, from the point under the ankle
SOLE = A(0, -.122, 0), A(0, .042, 0), A(0, 0, .075), A(0, -.152, .006)
NEAR = .0022           # how near its clips' keys keep what trails, in the file
STILL = 2e-5           # metres a corner has to move for a face to say so
HANGS = ()             # what hangs straight down from wherever it is
ELBOW = .095           # how thick an arm the cape has to clear
ORANGE, ORANGE_D, ORANGE_L, WHITE, SOCKS = '#e2712b', '#c4551f', '#ee8c42', '#fbeed6', '#46302f'

KNIT = '#efe0bd'
H = A(0, -.01, 1.27)
BIG = 1.19


def low(z):
    """How high what was at z in the first drawing is now: up the legs, up the trunk, and over the shoulders."""
    top = .47 * BUILD['legs']
    return z * BUILD['legs'] if z < .47 else top + (z - .47) * BUILD['trunk'] if z < 1.13 else top + .66 * BUILD['trunk'] + z - 1.13


RIG = Rig({
    'root': (None, (0, 0, .56)), 'hips': ('root', (0, 0, .56)), 'spine': ('hips', (0, .01, .70)), 'chest': ('spine', (0, .01, .86)),
    'neck': ('chest', (0, .01, 1.04)), 'head': ('neck', (0, 0, 1.13)),
    'earL': ('head', (.160, .02, 1.475)), 'earR': ('head', (-.160, .02, 1.475)),
    'armL': ('chest', (.125, .01, .985)), 'foreL': ('armL', (.245, .015, .82)), 'handL': ('foreL', (.335, -.02, .665)),
    'armR': ('chest', (-.125, .01, .985)), 'foreR': ('armR', (-.245, .015, .82)), 'handR': ('foreR', (-.335, -.02, .665)),
    'thighL': ('hips', (.085, 0, .52)), 'shinL': ('thighL', (.095, -.015, .30)), 'footL': ('shinL', (.10, .015, .075)),
    'thighR': ('hips', (-.085, 0, .52)), 'shinR': ('thighR', (-.095, -.015, .30)), 'footR': ('shinR', (-.10, .015, .075)),
    'fingL': ('handL', tuple(A(.335, -.02, .665) + unit(A(.09, -.035, -.155)) * .064)), 'fingR': ('handR', tuple(A(-.335, -.02, .665) + unit(A(-.09, -.035, -.155)) * .064)),
    **{f'cape{s}1': ('chest', (x, y, 1.035)) for s, x, y in (('L', .115, .04), ('M', 0, .115), ('R', -.115, .04))},
    **{f'cape{s}2': (f'cape{s}1', (x, y, .82)) for s, x, y in (('L', .215, .06), ('M', 0, .20), ('R', -.215, .06))},
    'scarf1': ('chest', (.115, .125, 1.06)), 'scarf2': ('scarf1', (.135, .185, .88)),
    'bow': ('handR', (-.335, -.02, .665)),
    **{f'tail{i}': (f'tail{i-1}' if i else 'hips', (0, .10 + .13 * i, .60)) for i in range(8)},
})
RIG0 = Rig(dict(RIG.bones))


def wide(z):
    """How much wider the trunk is than it was drawn."""
    return float(np.interp(z, (.56, .74, .96, 1.05, 1.14), (1, BUILD['waist'], BUILD['shoulders'], BUILD['shoulders'], 1)))


LIMB = ('arm', 'fore', 'hand', 'fing', 'bow')


def moved(bone, p):
    """Where a place on a bone goes, from the first drawing to how he is built."""
    p = A(*p)
    if bone.startswith(LIMB):       # an arm grows from its shoulder
        o = RIG0.at('arm' + (bone[-1] if bone != 'bow' else 'R'))
        return A(o[0] * BUILD['shoulders'], o[1], low(o[2])) + (p - o) * BUILD['arms']
    if bone == 'head' or bone.startswith('ear'):
        return p + A(0, 0, low(1.13) - 1.13)
    if bone.startswith('tail'):
        return p + A(0, 0, low(.60) - .60)
    if bone.startswith(('cape', 'scarf')):
        o = RIG0.at(bone[:-1] + '1')
        return A(o[0] * BUILD['shoulders'], o[1] * 1.04, low(o[2])) + p - o
    if bone.startswith('foot') or p[2] < .10 and bone.startswith('shin'):
        return p
    return A(p[0] * wide(p[2]), p[1] * (.5 + .5 * wide(p[2])), low(p[2]))


def place_of(bone, p):
    if bone.startswith('ear'):
        # Where its root is, on a head of this size.
        return moved('head', A(math.copysign(.112, p[0]) * HEAD, -.012 + .030 * HEAD, 1.12 + .258 * HEAD))
    return moved(bone, p)


RIG.bones = {k: (p, place_of(k, x)) for k, (p, x) in RIG0.bones.items()}


def build(M):
    """The finished model, from the first drawing to how he is built."""
    M.V = [sum((moved(b, v) * w for b, w in M.W[i].items()), np.zeros(3)) / sum(M.W[i].values()) for i, v in enumerate(M.V)]
    M.rig = RIG


ARM = {s: (f'arm{s}', f'fore{s}', f'hand{s}') for s in 'LR'}
LEG = {s: (f'thigh{s}', f'shin{s}', f'foot{s}') for s in 'LR'}
TAIL = [f'tail{i}' for i in range(8)]
# what is left behind when it moves: which of the game's springs a bone follows, and how much of it, up and aside
TRAILS = {**{b: (f'tail{min(2, i // 3)}', (.42, .36, .42)[min(2, i // 3)], (.42, .36, .42)[min(2, i // 3)]) for i, b in enumerate(TAIL)},
          **{f'cape{s}1': ('cape', 1, 1) for s in 'LMR'}, **{f'cape{s}2': ('cape', .6, .5) for s in 'LMR'}, 'scarf1': ('scarf', 1, 1), 'scarf2': ('scarf', .7, .7)}

FACES = {
    'neutral': dict(up=30, low=-50, tilt=2, browL=16, browR=3, browtilt=0, browbend=6, smile=.6, skew=.6),
    'alert': dict(up=70, low=-62, iris=.80, brow=22, browtilt=8, browbend=8, jaw=0, smile=-.25, ear=(-14, 0, 0)),
    'sly': dict(upL=8, upR=24, low=-20, ltilt=-4, tilt=7, look=(.42, .0), browL=-9, browR=19, browtilt=-2, browbend=6, smile=.85, skew=.55, ear=(-4, 6, 0)),
    'afraid': dict(up=72, low=-64, iris=.62, pupil=.7, tilt=-14, brow=18, browtilt=20, jaw=15, smile=-.5, ear=(62, 24, 0)),
    'delighted': dict(up=22, low=21, brow=16, browbend=8, jaw=26, smile=1.0, ear=(-10, -6, 0), puff=1),
    'straining': dict(up=3, low=-3, tilt=16, ltilt=0, brow=-34, browtilt=-24, jaw=15, teeth=1, smile=-1.0, ear=(46, 14, 0), puff=1.6),
}


def head(M, face, big=BIG, eyes=(.066, .072, .040), lash=.42, brow=.013, slant=9, ears=1.):
    f = {**FACE, **face}
    sm, puff = f['smile'], f['puff']
    start = len(M.V)
    skull = blend((ell((0, .02, .03), (.205, .18, .185)), 0),
                  (both(ell((.135, -.025, -.055), (.105, .11, .09))), .09),
                  (ell((0, -.165, -.066), (.066, .15, .050), -10), .10),
                  (both(ell((.085, -.20, .03), (.05, .06, .05))), -.07))

    def bend(p):
        """What the face does to the skin: cheeks lift with a smile."""
        p = np.array(p, float)
        q = p - H
        ax = np.abs(q[..., 0])
        k = np.exp(-((ax - .125) ** 2 + (q[..., 1] + .13) ** 2 + (q[..., 2] + .065) ** 2) / .004)
        p[..., 2] += k * (.022 * max(sm, 0) + .018 * puff)
        p[..., 0] += np.sign(q[..., 0]) * k * .016 * (puff + max(sm, 0) * .5)
        return p
    n = 16
    th = np.arange(n) * 2 * math.pi / n
    rings = [((0, -.268, -.040), 52), ((0, -.240, -.046), 86), ((0, -.195, -.056), 86), ((0, -.145, -.05), 74), ((0, -.09, -.02), 64),
             ((0, -.04, .0), 72), ((0, .0, .01), 92), ((0, .03, .02), 120), ((0, .04, .03), 152)]
    P = []
    for o, a in rings:
        d = np.stack([np.sin(th) * math.sin(rad(a)), np.full(n, -math.cos(rad(a))), -np.cos(th) * math.sin(rad(a))], 1)
        P.append(cast(skull, A(*o), d))
    P = np.array(P)
    # the ruffs: two points of fur on each cheek
    for r, j, d in ((6, 4, (.032, .028, -.034)), (6, 3, (.022, .024, -.018)), (5, 4, (.008, .0, -.012)), (6, 5, (.004, .01, .0)),
                    (7, 4, (.024, .036, -.018)), (7, 3, (.034, .034, -.034)), (0, 8, (0, -.004, .004))):
        P[r, j] += A(*d)
        if j != 8:
            P[r, n - j] += A(*d) * A(-1, 1, 1)
    P = bend(P + H)

    def col(r, c):
        k = min(c, n - 1 - c)      # 0 under the chin, 7 on top
        if r == 1 and k <= 1 or r == 2 and k < 1:
            return WHITE
        if r <= 2:
            return WHITE if k <= 3 else ORANGE
        if r <= 5:
            return WHITE if k <= 3 - (r == 5) else (ORANGE if k < 7 else ORANGE_L)
        return WHITE if k <= 1 and r < 7 else ORANGE
    s = M.grid(P, 'head', col, True, FUR, flip=True)
    M.cap(s.row(0), bend(H + A(0, -.312, -.036)), 'head', lambda i: WHITE if min(i, 15 - i) <= 5 else ORANGE, FUR, flip=False)
    M.cap(s.row(-1), H + A(0, .20, .04), 'head', ORANGE, FUR, flip=True)
    nz = f['nose'] * .01
    M.ball(H + A(0, -.318, -.016 + nz), (.034, .028, .026), 'head', '#2e2022', n=8, rows=4, soft=.85)
    jaw(M, H + A(0, -.075, -.100), [(-.02, .07, .016, 0), (.05, .062, .026, .002), (.11, .046, .022, .010), (.165, .033, .016, .020), (.196, .020, .009, .030)], f['jaw'] - 2, WHITE, MOUTH, TONGUE, .012)
    gritted(M, skull, H, bend, -.15, -.074, 72, .036, shown=bool(f['teeth']))
    k = f.get('skew', 0)
    lips(M, skull, H, bend, -.15, -.074, .021 * (sm + k), .021 * (sm - k), 84, col=MOUTH if f['jaw'] > 2 else '#4a2323', gape=0 if f['teeth'] else .0021 * max(0, f['jaw']))
    for sd in (1, -1):
        eye(M, sd, H + A(sd * .096, -.118, .030), (sd * .46, -1, .12), eyes, f, ORANGE, ('#f0bb3c', '#cf8420'), brow='#7c3218', slant=slant,
            lash_tip=lash, skin_at=(skull, H), brow_beta=90, brow_out=1.20, brow_thick=brow, iris_r=60, pupil_r=36, white='#fdf6e6', thick=1.17, shine=(-.42, .33))
    M.swell(start, (0, 0, 1.12), big)
    for sd, b in ((1, 'earL'), (-1, 'earR')):
        o = RIG0.at(b) - A(0, 0, .04)
        if np.ndim(big):        # on a head of another shape they stand where that has them
            o = A(0, 0, 1.12) + (o - A(0, 0, 1.12)) * big
        ear(M, sd, o, (sd * .36, .05, 1), (sd * .30, -1, .05), [(a * ears, w * ears, c) for a, w, c in ((0, .082, 0), (.075, .112, .0), (.175, .085, .004), (.26, .042, .006), (.305, .016, .004))],
            b, ORANGE_D, '#f3d3b4', rim=ORANGE, tipcol=SOCKS, tipn=1, dish=.9)
    return s


def make(face='neutral', curl=(.12, .12), face_extra=None, folds=None):
    M = Model(RIG0, folds)
    f = dict(FACES[face]) if isinstance(face, str) else dict(face)
    f.update(face_extra or {})
    n = 12
    th = np.arange(n) * 2 * math.pi / n
    rows = [(.50, .125, .10, .115), (.56, .142, .115, .13), (.63, .146, .120, .130), (.71, .122, .102, .104), (.79, .110, .094, .094), (.87, .127, .104, .104),
            (.94, .135, .102, .106), (1.02, .110, .085, .09), (1.09, .066, .058, .06)]
    P = [np.stack([np.sin(th) * w, .01 - np.cos(th) * np.where(np.cos(th) > 0, fr, bk), np.full(n, z)], 1) for z, w, fr, bk in rows]
    W = [{'hips': 1}, {'hips': 1}, {'hips': .8, 'spine': .2}, {'hips': .3, 'spine': .7}, {'spine': .8, 'chest': .2}, {'spine': .25, 'chest': .75}, {'chest': 1}, {'chest': 1},
         {'chest': .4, 'neck': .6}]
    skip = {(r, c) for r in (5, 6) for c in (2, 3, 8, 9)} | {(r, c) for r in (1, 2) for c in (5, 6)}
    body = M.grid(P, W, lambda r, c: INK_D if r < 2 else (INK if r < 8 else WHITE), True, CLOTH, skip=skip)
    crotch = M.vert((0, .01, .47), 'hips')
    # legs: breeches, then the black stockings a fox is born with
    for s, sg, loop in (('L', 1, body.row(0)[0:7] + [crotch]), ('R', -1, body.row(0)[6:12] + [body.row(0)[0], crotch])):
        a, b, c = (RIG0.at(k) for k in LEG[s])
        path = [(sg * .065, .01, .49), lerp(a, b, .32), lerp(a, b, .72), b, lerp(b, c, .22), c + A(0, 0, .0), c + A(0, -.01, -.035)]
        t = f'thigh{s}'
        k = f'shin{s}'
        q = f'foot{s}'
        M.tube(path, [0, (.078, .085), (.066, .07), (.054, .058), (.047, .05), (.040, .044), (.042, .05)],
               [{}, {t: .75, 'hips': .25}, {t: .95, k: .05}, {t: .5, k: .5}, {t: .1, k: .9}, {k: .5, q: .5}, {q: 1}],
               [INK_D, INK_D, INK_D, ORANGE, SOCKS, SOCKS], first=loop, tip=.01)
        foot(M, c, sg, q)
    # sleeves and paws
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(body, 5, 7, 2, 4) if sg > 0 else M.hole(body, 5, 7, 8, 10)
        a, b, c = (RIG0.at(k) for k in ARM[s])
        u, v, w = ARM[s]
        d = unit(c - b)
        path = [a, lerp(a, b, .4), b, lerp(b, c, .3), lerp(b, c, .72), lerp(b, c, .74), lerp(b, c, 1.0)]
        M.tube(path, [0, .057, .050, .050, .056, .040, .034],
               [{}, {u: .8, 'chest': .2}, {u: .5, v: .5}, {u: .05, v: .95}, v, v, {v: .6, w: .4}],
               [INK, INK, INK, TEAL_D, INK_D, SOCKS], first=loop, up=(0, -1, 0), tip=.005, mat=CLOTH)
        paw(M, sg, c, d, (-sg * .8, 0, -.4), w, SOCKS, curl[i], 1.04, fbone=f'fing{s}')
    # the skirt of the tunic, and the belt
    rr = [(.715, .131, .108, .112), (.655, .156, .128, .140), (.56, .190, .158, .175), (.475, .212, .178, .192)]
    P = [np.stack([np.sin(th) * w, .01 - np.cos(th) * np.where(np.cos(th) > 0, fr, bk), np.full(n, z) - .012 * (np.arange(n) % 2) * (i == 3)], 1) for i, (z, w, fr, bk) in enumerate(rr)]

    def sw(r, c):
        k = (0, .05, .3, .5)[r]
        x = math.sin(th[c])
        return {'hips': 1 - k, 'thighL': k * (.5 + .5 * x), 'thighR': k * (.5 - .5 * x)}
    sk = M.grid(P, lambda r, c: {'hips': .5, 'spine': .5} if r == 0 else sw(r, c), lambda r, c: None if c in (5, 6) and r > 0 else INK, True, CLOTH, flip=True)
    M.stitches(sk, (-4.9, 2.72), (4.9, 2.72), 18, THREAD, .08, aspect=1.2)
    bz = [(.735, .134, .112, .115), (.728, .141, .119, .122), (.69, .145, .122, .127), (.683, .138, .115, .12)]
    P = [np.stack([np.sin(th) * w, .01 - np.cos(th) * np.where(np.cos(th) > 0, fr, bk), np.full(n, z) + .012 * np.sin(th)], 1) for z, w, fr, bk in bz]
    M.grid(P, {'hips': .45, 'spine': .55}, LEATHER, True, CLOTH, flip=True, soft=.2)
    M.disc((0, -.116, .709), .036, 10, {'hips': .45, 'spine': .55}, BRASS, hole='#3a2418')
    if True:
        R = euler(18, 16, 0)
        o = A(.158, .0, .69)
        M.box(o + R @ A(0, 0, -.075), (.022, .036, .16), {'hips': .7, 'thighL': .3}, LEATHER_D, R @ rx(180), taper=.5)
        M.box(o + R @ A(0, 0, .012), (.02, .075, .016), {'hips': .7, 'thighL': .3}, BRASS, R, METAL)
        M.box(o + R @ A(0, 0, .055), (.02, .022, .075), {'hips': .7, 'thighL': .3}, TEAL_D, R)
        M.ball(o + R @ A(0, 0, .103), .016, {'hips': .7, 'thighL': .3}, BRASS, 6, 3, METAL)
    tail_(M, body)
    head(M, f)
    cape(M)
    scarf(M)
    bow(M)
    settle(M)
    build(M)
    return M


def foot(M, c, sg, q):
    f = A(c[0], c[1], 0)
    M.tube([f + A(0, .035, .05), f + A(0, .005, .045), f + A(sg * .004, -.05, .036), f + A(sg * .008, -.095, .030), f + A(sg * .01, -.125, .027)],
           [(.03, .036), (.042, .044), (.047, .036), (.050, .030), (.034, .022)], q, SOCKS, n=8, tip=.012, base=True, phase=math.pi / 8)
    for t in (-1, 0, 1):
        M.ball(f + A(sg * .01 + t * .030, -.128 + abs(t) * .010, .023), (.019, .025, .022), q, SOCKS, n=4, rows=3)


def tail_(M, body):
    """Longer and fatter than its body, with a knitted sock buttoned over the tip."""
    loop = M.hole(body, 1, 3, 5, 7)
    p = [RIG0.at(b) for b in TAIL]
    p.append(p[-1] + A(0, .13, 0))
    path = [A(0, .11, .60), lerp(p[0], p[1], .55), p[1] + A(0, .04, 0), p[2] + A(0, .04, 0), p[3] + A(0, .04, 0), p[4] + A(0, .05, 0), p[5] + A(0, .0, 0), p[5] + A(0, .035, 0), p[6], p[6] + A(0, .095, 0), p[7] + A(0, .07, 0)]
    r = [0, .045, .070, .125, .172, .190, .178, .190, .168, .130, .080]
    W = []
    for q in path:
        k = np.clip((q[1] - .10) / .13 - .5, 0, 6.999)
        i = int(k)
        W.append({TAIL[i]: 1 - (k - i), TAIL[i + 1]: k - i})
    W[1] = {'hips': .5, TAIL[0]: .5}
    s = M.tube(path, r, W, [ORANGE_D, ORANGE_D, ORANGE, ORANGE, ORANGE, ORANGE, KNIT, TEAL_L, TEAL_L, TEAL_L], first=loop)
    M.line(s, [(x, 8.55) for x in np.linspace(0, 8, 9)], .30, KNIT, .002, aspect=.8, taper=False)
    M.patch(s, (3.0, 7.75), .95, GOLD, 8, aspect=.8)
    # the sock is a little short: the white tip gives it away all the same
    e = path[-1]
    M.tube([e - A(0, .02, 0), e + A(0, .035, 0), e + A(0, .10, .01), e + A(0, .15, .025)], [.066, .086, .062, .028], TAIL[7], '#fffaf0', n=8, tip=.03)
    M.tube([e - A(0, .035, 0), e - A(0, .01, 0), e + A(0, .012, 0)], [.078, .094, .078], TAIL[7], TEAL_D, n=8)


def scarf(M):
    """Fat, soft and too long. Down, to be admired."""
    n, m = 12, 6
    th = np.arange(n) * 2 * math.pi / n
    P = []
    for j, t in enumerate(th):
        d = A(math.sin(t), -math.cos(t), 0)
        fr = .5 + .5 * math.cos(t)
        c = A(0, .005, 1.085 - .028 * fr) + d * A(.112, .108 + .02 * fr, 0)
        rr = (.042 + .012 * fr) * (1 + .10 * math.sin(3 * t + 1))
        hh = .052 * (1 + .10 * math.cos(2 * t + 2))
        a = np.arange(m) * 2 * math.pi / m + .3
        P.append([c + d * math.cos(x) * rr + A(0, 0, 1) * math.sin(x) * hh for x in a])
    P.append(P[0])
    M.grid(np.array(P)[:-1].transpose(1, 0, 2)[::1], {'chest': .35, 'neck': .65}, lambda r, c: TEAL_L if c % 7 < 6 else TEAL, True, CLOTH, last=None)
    idx = M.S[-1].idx
    for c in range(n):
        a, b, d, e = idx[m - 1][c], idx[m - 1][(c + 1) % n], idx[0][(c + 1) % n], idx[0][c]
        M.tri(a, b, d, TEAL_L, CLOTH)
        M.tri(a, d, e, TEAL_L, CLOTH)
    # its end, over the left shoulder and down the back
    x, L, rows, w = .135, .40, 6, .044
    P = np.array([[A(x * (.75 if r == 0 else 1) + sx * w * (.5 if r == 0 else 1 + .3 * r / rows), .095 + .03 * min(r, 2) + .01 * r, 1.085 - L * r / (rows - 1)) for sx in (-1, 0, 1)] for r in range(rows)])
    M.scarf = M.grid(P, lambda r, c: ({'chest': 1}, {'scarf1': 1}, {'scarf1': .7, 'scarf2': .3}, {'scarf1': .2, 'scarf2': .8}, 'scarf2', 'scarf2')[r], lambda r, c: TEAL_L if r != 3 else CREAM, False, CLOTH, flip=False)


def settle(M):
    """Hangs the cape and the scarf's end once, on the body at rest: from there their bones move them."""
    p = Pose(RIG0)
    p.chain(TAIL, [(0, .10, .60), (.05, .27, .46), (.16, .42, .40), (.32, .50, .50), (.44, .48, .70), (.47, .42, .92), (.40, .38, 1.10)])
    for s, sg in (('L', 1), ('R', -1)):
        p.reach(ARM[s], (sg * .235, -.03, .64), (sg * .5, .8, 0), None)
    V = np.array(M.V)

    def lay(g, under, wide):
        q = V[g.idx]
        pin = np.zeros(q.shape[:2], bool)
        pin[0] = True
        q = hang(q, q.copy(), pin, balls(p, under), steps=120, stiff=.9, bend=wide)
        for i in np.ndindex(q.shape[:2]):
            M.V[g.idx[i]] = q[i]
        return q
    q = lay(M.cape, .02, .25)
    n = np.cross(np.gradient(q, axis=1), np.gradient(q, axis=0))
    n = (n / (np.linalg.norm(n, axis=2)[..., None] + 1e-9)).reshape(-1, 3)
    c = q.reshape(-1, 3)
    e = lay(M.scarf, .065, .35)
    for i in np.ndindex(e.shape[:2]):       # the end lies over the cape
        k = np.argmin(((c - e[i]) ** 2).sum(1))
        h = (e[i] - c[k]) @ n[k]
        if h < .018 and np.linalg.norm(e[i] - c[k]) < .2:
            M.V[M.scarf.idx[i]] = e[i] + n[k] * (.018 - h)


def balls(pose, m=.02):
    """What cloth lies over."""
    w = pose.where
    o = [(w('hips', (0, .01, .56)), w('chest', (0, .01, .90)), .135 + m, .118 + m), (w('chest', (.07, .012, .985)), w('chest', (-.07, .012, .985)), .075 + m, .075 + m)]
    for s in 'LR':
        o += [(w('arm' + s), w('fore' + s), .066 + m, .078 + m), (w('fore' + s), w('hand' + s), .078 + m, .050 + m),
              (w('thigh' + s), w('shin' + s), .085 + m, .06 + m)]
    o += [(w('tail0'), w('tail1'), .05 + m, .085 + m), (w('tail1'), w('tail2'), .085 + m, .125 + m), (w('tail2'), w('tail3'), .125 + m, .155 + m)]
    return o


def cape(M):
    """One sheet, seen from both sides, hung from the shoulders on three pairs of bones: left, middle and right."""
    C, R = 11, 6
    a = np.radians(np.linspace(-118, 118, C))      # 0 is straight behind
    P = []
    for r in range(R):
        t = r / (R - 1)
        z = 1.045 - .47 * t
        k = (.118 + .175 * t ** .85)
        P.append([A(math.sin(x) * k * 1.12, .01 + math.cos(x) * k * 1.0, z - .03 * (1 - math.cos(x)) * (1 - t) + .06 * (1 - math.cos(x)) * t) for x in a])
    P = np.array(P)

    def w(r, c):
        if r == 0:
            return 'chest'
        x = c / (C - 1) * 2        # 0 is the right edge, 2 the left
        side = {0: 'R', 1: 'M', 2: 'L'}
        i = min(int(x), 1)
        f = smooth(0, 1, x - i)
        down = (0, .0, .15, .55, .9, 1)[r]
        fast = .35 if r == 1 else 0
        out = {}
        for q, share in ((side[i], 1 - f), (side[i + 1], f)):
            for b, v in ((f'cape{q}1', 1 - down), (f'cape{q}2', down)):
                out[b] = out.get(b, 0) + share * v * (1 - fast)
        if fast:
            out['chest'] = fast
        return {b: v for b, v in out.items() if v > .02}
    g = M.grid(P, w, lambda r, c: TEAL_D if r == 0 else TEAL, False, CLOTH, flip=False)
    M.stitches(g, (.3, 4.72), (9.7, 4.72), 20, THREAD, .075, aspect=1.25)
    M.keyhole(g, (5, 2.35), 2.1, CREAM, aspect=1.25)
    M.patch(g, (8.0, 3.7), 1.1, BRICK, -10, aspect=1.25)
    M.cape = g
    M.cape_rest = P


def bow(M):
    """The crossbow, which is folded away to nothing on a bone of its own unless it is wanted. It points along -y."""
    o = RIG0.at('bow')
    W = 'bow'
    start = len(M.V)
    M.box(o + A(0, .010, -.012), (.030, .22, .036), W, '#6b4530', taper=.8)
    M.box(o + A(0, .100, -.030), (.026, .05, .056), W, '#54352a', taper=.8)
    for s in (1, -1):
        M.tube([o + A(0, -.075, .005), o + A(s * .075, -.070, .008), o + A(s * .145, -.030, .008)], [.013, .011, .006], W, '#4d5260', n=4, tip=.01, mat=METAL)
        q = [o + A(s * .145, -.030, .012), o + A(s * .145, -.030, .006), o + A(0, .055, .008), o + A(0, .055, .014)]
        v = [M.vert(x, W) for x in q]
        M.tri(v[0], v[1], v[2], '#e9dcbc'), M.tri(v[0], v[2], v[3], '#e9dcbc')
    M.box(o + A(0, -.03, .014), (.010, .17, .010), W, '#cfd3da', mat=METAL)
    # Turned to lie along the paw, so that a paw that points ahead with its palm in holds it level.
    R = Pose(RIG0).paw('R', (0, -1, 0), (1, 0, 0)).T
    for i in range(start, len(M.V)):
        M.V[i] = R @ (M.V[i] - o) * 1.55 + o + unit(A(-.09, -.035, -.155)) * .06
