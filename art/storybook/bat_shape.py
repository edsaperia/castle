"""The bat's shape: the shadow. A plum with a ruff, ears like two sails, and a cloak that turns out to be its wings."""
import math
import numpy as np
from crewkit import *
from guild import *

SCALE = 1.10           # metres in a unit
# the sole: the ball it rolls over, the heel it lands on, the ankle, and the tips of its toes, from the point under the ankle
SOLE = A(0, -.108, 0), A(0, .042, 0), A(0, 0, .045), A(0, -.114, .001)
NEAR = .014            # how near its clips' keys keep what trails, in the file
STILL = 2e-4           # metres a corner has to move for a face to say so
HANGS = ()             # what hangs straight down from wherever it is
ELBOW = 0
FLOP = 0               # its ears stand up straight at rest
FURC, FURC_D, FURC_L, RUFF = '#8b6285', '#6e4b6b', '#c9a5ba', '#f6e8ee'
SKIN, SKIN_D = '#d79db5', '#b97a98'
WING, BONE = '#8549a0', '#4f2d60'
MASK = '#241932'

H = A(0, -.01, .895)
RIG = Rig({
    'root': (None, (0, 0, .30)), 'hips': ('root', (0, 0, .30)), 'spine': ('hips', (0, 0, .40)), 'chest': ('spine', (0, 0, .52)),
    'neck': ('chest', (0, 0, .66)), 'head': ('neck', (0, 0, .71)),
    'earL': ('head', (.129, .030, .924)), 'tipL': ('earL', (.23, .03, 1.10)), 'earR': ('head', (-.129, .030, .924)), 'tipR': ('earR', (-.23, .03, 1.10)),
    'armL': ('chest', (.13, .01, .60)), 'foreL': ('armL', (.27, .03, .49)), 'handL': ('foreL', (.36, -.03, .34)),
    'armR': ('chest', (-.13, .01, .60)), 'foreR': ('armR', (-.27, .03, .49)), 'handR': ('foreR', (-.36, -.03, .34)),
    'fingL': ('handL', tuple(A(.36, -.03, .34) + unit(A(.09, -.06, -.15)) * .05)), 'fingR': ('handR', tuple(A(-.36, -.03, .34) + unit(A(-.09, -.06, -.15)) * .05)),
    'thighL': ('hips', (.075, 0, .27)), 'shinL': ('thighL', (.08, -.012, .16)), 'footL': ('shinL', (.08, .01, .045)),
    'thighR': ('hips', (-.075, 0, .27)), 'shinR': ('thighR', (-.08, -.012, .16)), 'footR': ('shinR', (-.08, .01, .045)),
})
# A wing is one sheet on five ribs, each of two lengths. They hang where a bat's do, along the arm: the first from its nape, the
# next from its upper arm and its elbow, and two from the wrist. Let down they are a cloak, and spread they are a wing.
RIBS = ('nape', 'arm', 'fore', 'lead', 'edge')
RIB_ON = ('chest', 'arm', 'fore', 'fore', 'fore')      # at the wrist, but not on the paw, which turns over more than a wing should
RIB_LONG = (.50, .47, .44, .43, .43)


def rib_top(i, s):
    sg = 1 if s == 'L' else -1
    a, b, c = (np.array(BONES[f'{k}{s}'][1]) for k in ('arm', 'fore', 'hand'))
    return (A(sg * .012, .150, .630), lerp(a, b, .45) + A(0, .03, .03), lerp(b, c, .06) + A(0, .02, .02), c + A(sg * .012, -.005, .012), c + A(sg * .004, -.022, .010))[i]


BONES = dict(RIG.bones)
for s in 'LR':
    for i, (on, long) in enumerate(zip(RIB_ON, RIB_LONG)):
        o = rib_top(i, s)
        BONES[f'rib{i}{s}'] = (on if on == 'chest' else on + s, tuple(o))
        BONES[f'web{i}{s}'] = (f'rib{i}{s}', tuple(o - A(0, 0, long * .5)))
RIG = Rig(BONES)
# what is left behind when it moves: which of the game's springs a bone follows, and how much of it, up and aside
TRAILS = {**{f'rib{i}{s}': ('cape', .55, .5) for i in range(5) for s in 'LR'}, **{f'web{i}{s}': ('scarf', .5, .5) for i in range(5) for s in 'LR'},
          'tipL': ('scarf', .35, .3), 'tipR': ('scarf', .35, .3)}
ARM = {s: (f'arm{s}', f'fore{s}', f'hand{s}') for s in 'LR'}
LEG = {s: (f'thigh{s}', f'shin{s}', f'foot{s}') for s in 'LR'}

FACES = {
    'neutral': dict(up=44, low=-54, tilt=0, brow=8, browtilt=4, browbend=4, smile=.7, ear=(4, 4, 0)),
    'alert': dict(up=84, low=-74, iris=.76, brow=26, browbend=8, browtilt=6, jaw=13, smile=-.1, ear=(-16, -14, 0), tip=-8),
    'sly': dict(upL=30, upR=8, low=-24, tilt=14, look=(-.4, .0), browL=20, browR=-12, browtilt=-10, smile=1.0, ear=(6, 10, 0), tip=10),
    'afraid': dict(up=82, low=-74, iris=.6, pupil=.7, tilt=-12, brow=18, browtilt=24, jaw=15, smile=-.8, ear=(44, 30, 0), tip=40),
    'delighted': dict(up=25, low=24, brow=20, browbend=8, jaw=36, smile=1.0, ear=(-10, -12, 0), tip=-8, puff=1),
    'straining': dict(up=4, low=-4, tilt=16, ltilt=0, brow=-34, browtilt=-24, jaw=17, teeth=1, smile=-1.0, ear=(30, 16, 0), tip=24, puff=1.8),
}


def head(M, face, eyes=(.064, .072, .042), bare=False, brow=.012, slant=5, iris=('#e9ef8d', '#b9c94c'), browed='#c9a3bd'):
    f = {**FACE, **face}
    sm, puff = f['smile'], f['puff']
    skull = blend((ell((0, .01, .01), (.205, .180, .178)), 0),
                  (both(ell((.105, -.07, -.065), (.10, .09, .080))), .08),
                  (ell((0, -.165, -.055), (.082, .062, .056)), .07))

    def bend(p):
        p = np.array(p, float)
        q = p - H
        ax = np.abs(q[..., 0])
        k = np.exp(-((ax - .125) ** 2 + (q[..., 1] + .13) ** 2 + (q[..., 2] + .06) ** 2) / .0045)
        p[..., 2] += k * (.018 * max(sm, 0) + .014 * puff)
        p[..., 0] += np.sign(q[..., 0]) * k * .018 * (puff + max(sm, 0) * .5)
        return p
    n = 14
    P = rounds(skull, [((0, -.18, -.050), 50), ((0, -.165, -.052), 84), ((0, -.135, -.045), 68), ((0, -.07, -.02), 60), ((0, -.03, 0), 76), ((0, .0, 0), 98), ((0, .02, 0), 140)], n)
    # tufts on the cheeks
    pull(P, [(4, 3, (.045, .01, -.03)), (5, 3, (.03, .02, -.035)), (5, 4, (.025, .02, -.02))])
    P = bend(P + H)

    def col(r, c):
        k = min(c, n - 1 - c)
        if r == 1 and k == 0:
            return FURC_L
        if r <= 1:
            return FURC_L if k <= 3 else FURC
        if r <= 3:
            return FURC_L if k <= 2 else FURC
        return FURC if r < 5 else FURC_D
    s = M.grid(P, 'head', col, True, FUR, flip=True, soft=.6)
    M.cap(s.row(0), bend(H + A(0, -.228, -.048)), 'head', lambda i: FURC_L, FUR, soft=.6)
    M.cap(s.row(-1), H + A(0, .19, .02), 'head', FURC_D, FUR, flip=True)
    # a tuft that will not lie down
    for x, a, L in () if bare else ((-.028, -26, .06), (.004, 4, .085), (.034, 30, .055)):
        b = H + A(x, -.035, .168)
        d = A(math.sin(rad(a)), -.25, math.cos(rad(a)))
        v = [M.vert(b + A(*q), 'head') for q in ((-.02, 0, 0), (.02, 0, 0), (0, .03, 0))] + [M.vert(b + d * L, 'head')]
        for t in ((0, 1, 3), (1, 2, 3), (2, 0, 3)):
            M.tri(v[t[0]], v[t[1]], v[t[2]], FURC_L, FUR, .3)
    # a turned-up nose, like a leaf
    o = H + A(0, -.226, -.022 + f['nose'] * .01)
    M.ball(o, (.036, .018, .022), 'head', SKIN, n=8, rows=4, soft=.7)
    M.ball(o + A(0, .004, .022), (.016, .014, .026), 'head', SKIN, n=6, rows=3, soft=.6)
    for sd in (1, -1):
        M.ball(o + A(sd * .015, -.0145, -.002), (.0075, .005, .009), 'head', SKIN_D, n=5, rows=3, soft=.6)
    jaw(M, H + A(0, -.08, -.112), [(-.01, .070, .012, 0), (.05, .066, .022, .004), (.105, .050, .018, .010), (.134, .028, .010, .015)], f['jaw'] - 3, FURC_L, MOUTH, TONGUE, .008, cols=5)
    for sd in (1, -1):
        # two small fangs, worn outside
        b = H + A(sd * .034, -.196, -.094)
        v = [M.vert(b + A(*q), 'head') for q in ((-.010, 0, .006), (.010, 0, .006), (0, .014, .004), (sd * .002, -.004, -.026))]
        for t in ((0, 1, 3), (1, 2, 3), (2, 0, 3)):
            M.tri(v[t[0]], v[t[2]], v[t[1]], TOOTH, EYE, .2)
    lips(M, skull, H, bend, -.11, -.092, .034 * sm, .034 * sm, 40 if bare else 76, MOUTH if f['jaw'] > 4 else '#3a1f30', .0036, dip=-.003, gape=0 if f['teeth'] else .0012 * max(0, f['jaw'] - 3))
    gritted(M, skull, H, bend, -.11, -.094, 66, .032, 1.05, shown=bool(f['teeth']))
    # the mask, which a hood does without: a strip of dark felt over the eyes, winged at the temples
    az = np.radians([-88, -64, -40, -18, 0, 18, 40, 64, 88])
    top = np.array([.128, .130, .122, .098, .072, .098, .122, .130, .128])
    bot = np.array([.050, -.030, -.055, -.040, -.012, -.040, -.055, -.030, .050])
    rows = []
    for t in (0, .5, 1):
        z = lerp(top, bot, t)
        d = np.stack([np.sin(az), -np.cos(az), np.zeros(9)], 1)
        q = cast(skull, np.stack([np.zeros(9), np.full(9, .0), z], 1), d)
        q += d * .010
        rows.append(q)
    rows = np.array(rows)
    for e, sx in ((0, -1), (8, 1)):
        rows[:, e] = rows[:, e].mean(0) * .4 + rows[:, e] * .6 + A(sx * .035, .01, .035)
    if not bare:
        M.grid(bend(rows + H), 'head', MASK, False, CLOTH, flip=False, soft=.5)
    for sd in (1, -1):
        eye(M, sd, H + A(sd * .092, -.140, .030), (sd * .48, -1, .10), eyes, f, FURC_D if bare else '#6b4a86', iris, brow=browed, slant=slant,
            lash_tip=.2, lash_w=9, brow_beta=100, brow_out=1.24, brow_thick=brow, brow_len=(-40, 46), iris_r=62, pupil_r=36, white='#fbf7e6', lash='#170e20', skin_at=(skull, H), thick=1.16, shine=(-.42, .33))
    if bare:
        return s
    # ears like sails
    for sd, b, t in ((1, 'earL', 'tipL'), (-1, 'earR', 'tipR')):
        o = RIG.at(b) - A(sd * .02, 0, .06)
        rows = [(0, .085, 0), (.07, .125, 0), (.15, .135, .004), (.24, .108, .012), (.32, .062, .024), (.37, .022, .034)]
        ear(M, sd, o, (sd * .42, .02, 1), (sd * .25, -1, .05), rows, [{b: 1}, {b: 1}, {b: .8, t: .2}, {b: .3, t: .7}, {t: 1}, {t: 1}], FURC_D, SKIN, rim=FURC, dish=.8, soft=.5, wide=.6)
        g = M.S[-1]
        for r in (1.0, 1.9, 2.8, 3.6):      # the ribs a bat's ear has
            M.line(g, [(3.75, r + .12), (4.5, r - .1), (5.25, r + .12)], .10, SKIN_D, .003, aspect=.8)
    return s


def make(face='neutral', curl=(.4, .4), face_extra=None, folds=None):
    M = Model(RIG, folds)
    f = dict(FACES[face]) if isinstance(face, str) else dict(face)
    f.update(face_extra or {})
    n = 12
    rows = [(.255, .115, .095, .105), (.31, .165, .145, .145), (.38, .190, .170, .160), (.46, .186, .166, .155), (.54, .165, .145, .138), (.62, .125, .110, .11), (.70, .09, .08, .085)]
    W = ['hips', 'hips', {'hips': .6, 'spine': .4}, {'spine': .7, 'chest': .3}, {'spine': .1, 'chest': .9}, 'chest', {'chest': .4, 'neck': .6}]
    skip = {(r, c) for r in (3, 4) for c in (2, 3, 8, 9)}
    body = M.grid(rings(rows, n), W, lambda r, c: INK_D if r < 1 else (INK if r < 5 else RUFF), True, CLOTH, skip=skip, soft=.55)
    la, lb = leg_loops(M, body, n, .245, 0)
    for s, sg, loop in (('L', 1, la), ('R', -1, lb)):
        a, b, c = (RIG.at(k) for k in LEG[s])
        t, k, q = LEG[s]
        M.tube([(sg * .055, 0, .25), lerp(a, b, .5), b, lerp(b, c, .15), lerp(b, c, .6), c], [0, .055, .046, .034, .026, .022],
               [{}, {t: .7, 'hips': .3}, {t: .5, k: .5}, {k: 1}, {k: 1}, {k: .4, q: .6}], [INK_D, INK_D, INK_D, FURC_D, FURC_D], first=loop, tip=.004)
        o = A(c[0], 0, 0)
        for j in (-1, 0, 1):       # three long toes, turned in
            d = unit(A(j * .5 - sg * .10, -1, 0))
            M.tube([o + A(0, .015, .030), o + d * .045 + A(0, 0, .026), o + d * .095 + A(0, 0, .012)], [.022, .019, .013], q, FURC_D, n=5, tip=.02, base=False, soft=.5, tipcol='#2a1a2c')
        M.ball(o + A(0, .022, .024), (.024, .030, .024), q, FURC_D, n=6, rows=3)
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(body, 3, 5, 2, 4) if sg > 0 else M.hole(body, 3, 5, 8, 10)
        a, b, c = (RIG.at(k) for k in ARM[s])
        u, v, w = ARM[s]
        d = unit(c - b)
        M.tube([a, lerp(a, b, .45), b, lerp(b, c, .35), lerp(b, c, .37), lerp(b, c, .62), lerp(b, c, .64), c], [0, .052, .040, .034, .041, .040, .031, .026],
               [{}, {u: .8, 'chest': .2}, {u: .5, v: .5}, v, v, v, v, {v: .5, w: .5}], [FURC, FURC, FURC, LEATHER, LEATHER, LEATHER, FURC], first=loop, up=(0, -1, 0), tip=.004)
        paw(M, sg, c, d, (-sg * .8, 0, -.4), w, FURC_D, curl[i], .80, fingers=2, claw='#2a1a2c', fbone=f'fing{s}')
    # a harness, crossed on the chest
    for sd in (1, -1):
        M.line(body, [(6 - sd * 6 + sd * x if sd > 0 else 12 - x, y) for x, y in ((2.6, 5.2), (1.6, 4.3), (.6, 3.4), (-.6, 2.5), (-1.9, 1.7))], .42, LEATHER, .006, aspect=1.0, taper=False)
    M.disc((0, -.166, .474), .042, 10, {'spine': .5, 'chest': .5}, BRASS, hole='#3a2418')
    M.grid(rings([(.352, .188, .168, .160), (.348, .197, .177, .168), (.316, .186, .164, .162), (.312, .176, .155, .154)], n), {'hips': .8, 'spine': .2}, LEATHER_D, True, CLOTH, flip=True, soft=.2)
    M.box((.07, -.156, .332), (.052, .012, .046), {'hips': .8, 'spine': .2}, '#cfd3da', rz(24), METAL)
    M.box((.07, -.161, .332), (.032, .012, .026), {'hips': .8, 'spine': .2}, LEATHER_D, rz(24), CLOTH)
    ruff(M)
    head(M, f)
    wings(M)
    capelet(M)
    return M


def ruff(M):
    """A collar of pale fur, in points."""
    n = 16
    P = []
    for r, (z, k) in enumerate(((.770, .080), (.735, .150), (.655, .178), (.655, .10))):
        th = np.arange(n) * 2 * math.pi / n
        w = k * (1 + (.16 * (np.arange(n) % 2) if r == 2 else 0))
        P.append(np.stack([np.sin(th) * w * 1.08, -np.cos(th) * w * .98, z - .030 * (np.arange(n) % 2) * (r == 2) - .012 * np.cos(th)], 1))
    M.grid(np.array(P), {'chest': .5, 'neck': .5}, RUFF, True, FUR, flip=True, soft=.35)


NC, NR = 9, 5       # a wing: columns from the spine to its front edge, a rib to every other one, and rows from the arm to the hem


def wings(M):
    """Each wing is one sheet from the spine to the leading finger. At rest it is let down from the arm; the clips spread it."""
    for s, sg in (('L', 1), ('R', -1)):
        P, W = np.zeros((NR, NC, 3)), {}
        for c in range(NC):
            for r in range(NR):
                t = r / (NR - 1)
                on = [(c // 2, 1.)] if c % 2 == 0 else [(c // 2, .5), (c // 2 + 1, .5)]
                w = {}
                for i, k in on:
                    # Between two ribs the hem is cut back, in points.
                    P[r, c] += k * (rib_top(i, s) - A(0, 0, RIB_LONG[i] * t * (1 if c % 2 == 0 else .84)))
                    low = float(np.interp(t, (.3, .7), (0, 1)))
                    top = f'{RIB_ON[i]}' + ('' if RIB_ON[i] == 'chest' else s)
                    for b, v in ((f'rib{i}{s}', (1 - low) * (0 if r == 0 else 1)), (f'web{i}{s}', low), (top, 1 - low if r == 0 else 0)):
                        if v > 0:
                            w[b] = w.get(b, 0) + v * k
                W[r, c] = w
        g = M.grid(P, lambda r, c: W[r, c], lambda r, c: WING, False, CLOTH, flip=sg < 0, soft=.35)
        for c in (2, 4, 6):
            M.line(g, [(c, .02), (c, 1), (c, 2), (c, 3), (c, 3.96)], .16, BONE, .003, taper=True)
        M.patch(g, *(((4.95, 2.35), .95, GOLD, 10) if sg > 0 else ((3.0, 2.75), 1.0, BRICK, -12)), aspect=1.3)
        # the claw of the wing's thumb, on its wrist
        o = RIG.at('hand' + s)
        M.tube([o + A(0, .01, .01), o + A(sg * .012, .02, .045), o + A(sg * .004, .015, .075)], [.018, .014, .007], 'hand' + s, [BONE, '#f0dfd0'], n=5, tip=.026, soft=.4)


def capelet(M):
    """What makes the entrance: a short cape with a tall collar, the guild's keyhole on the back."""
    C, R = 11, 4
    a = np.radians(np.linspace(-100, 100, C))
    P = []
    for r in range(R):
        t = r / (R - 1)
        k = .150 + .150 * t ** .9
        P.append([A(math.sin(x) * k * 1.05, math.cos(x) * k * .98, .70 - .215 * t - .05 * math.cos(x) * t) for x in a])
    g = M.grid(np.array(P), 'chest', lambda r, c: PLUM, False, CLOTH, flip=False, soft=.45)
    M.keyhole(g, (5, 1.72), 1.75, CREAM, aspect=1.35)
    M.stitches(g, (.3, 2.78), (9.7, 2.78), 17, THREAD, .07, aspect=1.35)
    M.cape = g
    # the collar
    a = np.radians(np.linspace(-112, 112, 9))
    P = []
    for t, k, z in ((0, .125, .665), (.5, .185, .745), (1, .245, .835)):
        P.append([A(math.sin(x) * k * 1.12, math.cos(x) * k * .90, z + t * .05 * (math.sin(x) ** 2) - t * .10 * max(0, -math.cos(x)) * 2) for x in a])
    M.grid(np.array(P), {'chest': .6, 'neck': .4}, PLUM_L, False, CLOTH, flip=True, soft=.4)
