"""The fox: the assassin. A long pear with a tail bigger than its body, and a sock on the tail to hide it."""
import math
import numpy as np
from crewkit import *
from guild import *

NAME, TITLE, TALL = 'fox', 'The Fox', 1.46
HEAD, HEADW, ZOOM = 1.29, .96, 1.0
ORANGE, ORANGE_D, ORANGE_L, WHITE, SOCKS = '#e2712b', '#c4551f', '#ee8c42', '#fbeed6', '#46302f'

KNIT = '#efe0bd'
H = A(0, -.01, 1.27)
BIG = 1.19
LEGS = .80          # how long its legs are, against the first drawing of it
DROP = .47 * (1 - LEGS)


def low(z):
    """Shorter legs, and everything above them let down by as much."""
    return z * LEGS if z < .47 else z - DROP


RIG = Rig({
    'root': (None, (0, 0, .56)), 'hips': ('root', (0, 0, .56)), 'spine': ('hips', (0, .01, .70)), 'chest': ('spine', (0, .01, .86)),
    'neck': ('chest', (0, .01, 1.04)), 'head': ('neck', (0, 0, 1.13)),
    'earL': ('head', (.160, .02, 1.475)), 'earR': ('head', (-.160, .02, 1.475)),
    'armL': ('chest', (.125, .01, .985)), 'foreL': ('armL', (.245, .015, .82)), 'handL': ('foreL', (.335, -.02, .665)),
    'armR': ('chest', (-.125, .01, .985)), 'foreR': ('armR', (-.245, .015, .82)), 'handR': ('foreR', (-.335, -.02, .665)),
    'thighL': ('hips', (.085, 0, .52)), 'shinL': ('thighL', (.095, -.015, .30)), 'footL': ('shinL', (.10, .015, .075)),
    'thighR': ('hips', (-.085, 0, .52)), 'shinR': ('thighR', (-.095, -.015, .30)), 'footR': ('shinR', (-.10, .015, .075)),
    **{f'tail{i}': (f'tail{i-1}' if i else 'hips', (0, .10 + .13 * i, .60)) for i in range(8)},
})
RIG0 = Rig(RIG.bones)
RIG.bones = {k: (p, A(x[0], x[1], .075 if 'foot' in k else low(x[2]))) for k, (p, x) in RIG.bones.items()}
ARM = {s: (f'arm{s}', f'fore{s}', f'hand{s}') for s in 'LR'}
LEG = {s: (f'thigh{s}', f'shin{s}', f'foot{s}') for s in 'LR'}
TAIL = [f'tail{i}' for i in range(8)]

FACES = {
    'neutral': dict(up=30, low=-50, tilt=2, browL=16, browR=3, browtilt=0, browbend=6, smile=.6, skew=.45),
    'alert': dict(up=70, low=-62, iris=.80, brow=22, browtilt=8, browbend=8, jaw=7, smile=.0, ear=(-14, 0, 0)),
    'sly': dict(upL=8, upR=24, low=-20, ltilt=-4, tilt=7, look=(.42, .0), browL=-9, browR=19, browtilt=-2, browbend=6, smile=.9, skew=.35, ear=(-4, 6, 0)),
    'afraid': dict(up=72, low=-64, iris=.62, pupil=.7, tilt=-14, brow=18, browtilt=20, jaw=9, smile=-.7, ear=(62, 24, 0)),
    'delighted': dict(up=22, low=21, brow=16, browbend=8, jaw=26, smile=1.0, ear=(-10, -6, 0), puff=1),
    'straining': dict(up=4, low=-2, tilt=16, ltilt=0, brow=-34, browtilt=-24, jaw=15, teeth=1, smile=-.1, ear=(46, 14, 0), puff=1.6),
}


def head(M, face):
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
    for r, j, d in ((6, 4, (.048, .036, -.046)), (6, 3, (.028, .028, -.026)), (5, 4, (.008, .0, -.012)), (6, 5, (.004, .01, .0)),
                    (7, 4, (.028, .05, -.020)), (7, 3, (.05, .045, -.05)), (0, 8, (0, -.004, .004))):
        P[r, j] += A(*d)
        if j != 8:
            P[r, n - j] += A(*d) * A(-1, 1, 1)
    P = bend(P + H)

    def col(r, c):
        k = min(c, n - 1 - c)      # 0 under the chin, 7 on top
        if r == 1 and k <= 1 or r == 2 and k < 1:
            return MOUTH if f['jaw'] > 3 else WHITE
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
    if f['teeth']:
        for sx in (1, -1):
            q = [A(0, -.292, -.072), A(sx * .038, -.262, -.076), A(sx * .056, -.19, -.084), A(sx * .06, -.14, -.084)]
            P = np.array([q, [x + A(0, 0, -.040) for x in q]]) + H
            M.grid(P, 'head', TOOTH, False, EYE, soft=.2, flip=sx > 0)
    # the line of the mouth, on up the cheek
    for sd in (1, -1):
        u = lambda c: c if sd > 0 else 16 - c
        up = .8 * (sm + f.get('skew', 0) * sd)
        M.line(s, [(u(.0), .95), (u(.7), .90), (u(1.35), .90), (u(1.8), 1.3), (u(1.75), 2.0), (u(1.75), 2.5), (u(2.0 + up * .35), 2.95), (u(2.3 + up * 1.1), 3.35)], .17, '#4a2323', .003, aspect=1.6)
    for sd in (1, -1):
        eye(M, sd, H + A(sd * .096, -.118, .030), (sd * .46, -1, .12), (.066, .072, .040), f, ORANGE, ('#f0bb3c', '#cf8420'), brow='#7c3218', slant=9,
            lash_tip=.42, skin_at=(skull, H), brow_beta=90, brow_out=1.20, brow_thick=.013, iris_r=60, pupil_r=36, white='#fdf6e6')
    M.swell(start, (0, 0, 1.12), BIG)
    for sd, b in ((1, 'earL'), (-1, 'earR')):
        o = RIG0.at(b) - A(0, 0, .04)
        ear(M, sd, o, (sd * .36, .05, 1), (sd * .30, -1, .05), [(0, .112, 0), (.08, .115, .0), (.175, .085, .004), (.26, .042, .006), (.305, .016, .004)],
            b, ORANGE_D, '#f3d3b4', rim=ORANGE, tipcol=SOCKS, tipn=1, dish=.9)
    return s


def make(face='neutral', curl=(.35, .35), scarf_up=False, wind=(0, 0, 0), tail=None, dagger=True, hold=None, face_extra=None):
    M = Model(RIG0)
    f = dict(FACES[face]) if isinstance(face, str) else dict(face)
    f.update(face_extra or {})
    n = 12
    th = np.arange(n) * 2 * math.pi / n
    rows = [(.50, .125, .10, .115), (.56, .142, .115, .13), (.63, .146, .120, .130), (.71, .122, .102, .104), (.79, .110, .094, .094), (.87, .127, .104, .104),
            (.94, .135, .102, .106), (1.02, .110, .085, .09), (1.07, .068, .06, .062), (1.13, .06, .055, .055)]
    P = [np.stack([np.sin(th) * w, .01 - np.cos(th) * np.where(np.cos(th) > 0, fr, bk), np.full(n, z)], 1) for z, w, fr, bk in rows]
    W = [{'hips': 1}, {'hips': 1}, {'hips': .8, 'spine': .2}, {'hips': .3, 'spine': .7}, {'spine': .8, 'chest': .2}, {'spine': .25, 'chest': .75}, {'chest': 1}, {'chest': 1},
         {'chest': .5, 'neck': .5}, {'neck': .8, 'head': .2}]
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
        paw(M, sg, c, d, (-sg * .8, 0, -.4), w, SOCKS, curl[i], .92)
        if hold:
            hold(M, sg, c, d)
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
    if dagger:
        R = euler(18, 16, 0)
        o = A(.158, .0, .69)
        M.box(o + R @ A(0, 0, -.075), (.022, .036, .16), {'hips': .7, 'thighL': .3}, LEATHER_D, R @ rx(180), taper=.5)
        M.box(o + R @ A(0, 0, .012), (.02, .075, .016), {'hips': .7, 'thighL': .3}, BRASS, R, METAL)
        M.box(o + R @ A(0, 0, .055), (.02, .022, .075), {'hips': .7, 'thighL': .3}, TEAL_D, R)
        M.ball(o + R @ A(0, 0, .103), .016, {'hips': .7, 'thighL': .3}, BRASS, 6, 3, METAL)
    tail_(M, body)
    head(M, f)
    cape(M, wind)
    scarf(M, scarf_up, wind)
    for v in M.V:
        v[2] = low(v[2]) if v[2] > .10 else v[2]
    M.rig = RIG
    return M


def foot(M, c, sg, q):
    f = A(c[0], c[1], 0)
    M.tube([f + A(0, .035, .05), f + A(0, .005, .045), f + A(sg * .004, -.05, .036), f + A(sg * .008, -.095, .030), f + A(sg * .01, -.125, .027)],
           [(.03, .036), (.042, .044), (.047, .036), (.050, .030), (.034, .022)], q, SOCKS, n=8, tip=.012, base=True, phase=math.pi / 8)
    for t in (-1, 0, 1):
        M.ball(f + A(sg * .01 + t * .030, -.128 + abs(t) * .010, .023), (.018, .024, .021), q, SOCKS, n=5, rows=3)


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
    s = M.tube(path, r, W, [ORANGE_D, ORANGE_D, ORANGE, ORANGE, ORANGE, ORANGE, TEAL_D, KNIT, TEAL, KNIT], first=loop)
    M.patch(s, (3.0, 8.35), 1.05, GOLD, 8, aspect=.8)
    # the sock is a little short: the white tip gives it away all the same
    e = path[-1]
    M.tube([e - A(0, .02, 0), e + A(0, .035, 0), e + A(0, .10, .01), e + A(0, .15, .025)], [.066, .086, .062, .028], TAIL[7], '#fffaf0', n=8, tip=.03)
    M.tube([e - A(0, .035, 0), e - A(0, .01, 0), e + A(0, .012, 0)], [.078, .094, .078], TAIL[7], TEAL_D, n=8)


def scarf(M, up, wind):
    """Fat, soft and too long. Up over the nose for work; down to be admired."""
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
    if up:
        # drawn up over the muzzle, moving with the head
        k = 9
        a = np.linspace(-115, 115, k)
        P = []
        for z, w, l, dz in ((-.028, .115, .30, 0), (-.045, .16, .325, 0), (-.10, .165, .30, 0), (-.15, .13, .20, 0)):
            row = []
            for x in np.radians(a):
                c = math.cos(x)
                q = A(math.sin(x) * w * (1 - .42 * max(c, 0) ** .8), .0 - max(c, 0) ** 1.6 * l - (c if c < 0 else c * .02) * .1, z - .03 * (1 - max(c, 0)) + .02 * max(c, 0) ** 4 * (z > -.05))
                row.append(q + H)
            P.append(row)
        M.grid(np.array(P), 'head', TEAL_L, False, CLOTH, flip=False)
    # its two ends, over the left shoulder and down the back
    for i, (x, L, tw) in enumerate(((.135, .40, 4),)):
        rows = 6
        w = .044
        rest = np.array([[A(x * (.75 if r == 0 else 1) + sx * w * (.5 if r == 0 else 1 + .3 * r / rows), .095 + .03 * min(r, 2) + .01 * r, 1.085 - L * r / (rows - 1)) for sx in (-1, 0, 1)] for r in range(rows)])
        g = M.grid(rest, 'chest', lambda r, c: TEAL_L if r != 3 else CREAM, False, CLOTH, flip=False)
        g2 = M.grid(rest, 'chest', TEAL, False, CLOTH, flip=True)

        def post(out, pose, g=g, g2=g2, rest=rest, i=i):
            pin = np.zeros(rest.shape[:2], bool)
            pin[0] = True
            Q = out[g.idx]
            q = hang(Q, rest, pin, balls(pose, .065), A(*wind) * 1.6, steps=110, bend=.35)
            k = np.linalg.norm(wind) / 26
            if k > .5:
                t = np.arange(rows)[:, None]
                q = q + (np.sin(t * 1.35 + .4) * t / rows * .11)[..., None] * A(.25, 0, 1) + (np.cos(t * 1.2) * t / rows * .07)[..., None] * A(1, 0, 0)
                turnw = np.array([-1, 0, 1])[None, :, None] * w * 1.1 * np.r_[.4, np.ones(rows - 1)][:, None, None]
                q = q.mean(1, keepdims=True) + turnw * (A(.35, 0, .94) + 0 * q)
            c, n = pose.cape
            for v in np.ndindex(q.shape[:2]):       # and over the cape
                k = np.argmin(((c - q[v]) ** 2).sum(1))
                h = (q[v] - c[k]) @ n[k]
                if h < .022 and np.linalg.norm(q[v] - c[k]) < .2:
                    q[v] += n[k] * (.022 - h)
            out[g.idx] = q
            m = np.cross(np.gradient(q, axis=1), np.gradient(q, axis=0))
            m /= np.linalg.norm(m, axis=2)[..., None] + 1e-9
            q2 = q + 0
            q2[:, 1] -= m[:, 1] * .022
            out[g.idx[:, 1]] = q[:, 1] + m[:, 1] * .012
            out[g2.idx] = q2
        M.posts.append(post)


def balls(pose, m=.02):
    """What cloth lies over."""
    w = pose.where
    o = [(w('hips', (0, .01, .56)), w('chest', (0, .01, .90)), .135 + m, .118 + m), (w('chest', (.07, .012, .985)), w('chest', (-.07, .012, .985)), .075 + m, .075 + m)]
    for s in 'LR':
        o += [(w('arm' + s), w('fore' + s), .058 + m, .050 + m), (w('fore' + s), w('hand' + s), .052 + m, .045 + m),
              (w('thigh' + s), w('shin' + s), .085 + m, .06 + m)]
    o += [(w('tail0'), w('tail1'), .05 + m, .085 + m), (w('tail1'), w('tail2'), .085 + m, .125 + m), (w('tail2'), w('tail3'), .125 + m, .155 + m)]
    return o


def cape(M, wind):
    C, R = 11, 6
    a = np.radians(np.linspace(-118, 118, C))      # 0 is straight behind
    P = []
    for r in range(R):
        t = r / (R - 1)
        z = 1.045 - .47 * t
        k = (.118 + .175 * t ** .85)
        P.append([A(math.sin(x) * k * 1.12, .01 + math.cos(x) * k * 1.0, z - .03 * (1 - math.cos(x)) * (1 - t) + .06 * (1 - math.cos(x)) * t) for x in a])
    P = np.array(P)
    g = M.grid(P, 'chest', lambda r, c: TEAL_D if r == 0 else TEAL, False, CLOTH, flip=False)
    g2 = M.grid(P, 'chest', '#15484f', False, CLOTH, flip=True)
    M.stitches(g, (.3, 4.72), (9.7, 4.72), 20, THREAD, .075, aspect=1.25)
    M.keyhole(g, (5, 2.35), 2.1, CREAM, aspect=1.25)
    M.patch(g, (8.0, 3.7), 1.1, BRICK, -10, aspect=1.25)

    def post(out, pose):
        pin = np.zeros((R, C), bool)
        pin[0] = True
        q = hang(out[g.idx], P, pin, balls(pose), wind, steps=120, stiff=.9, bend=.25)
        out[g.idx] = q
        n = np.cross(np.gradient(q, axis=1), np.gradient(q, axis=0))
        n /= np.linalg.norm(n, axis=2)[..., None] + 1e-9
        c = pose.where('chest')
        if ((q - c) * n).sum() < 0:
            n = -n
        out[g2.idx] = q - n * .006
        pose.cape = (q.reshape(-1, 3), n.reshape(-1, 3))
    M.posts.append(post)


TAIL_UP = [(0, .10, .60), (0, .30, .52), (.02, .50, .56), (.06, .62, .78), (.10, .60, 1.02), (.16, .50, 1.20)]
TAIL_REST = [(0, .10, .60), (.05, .27, .46), (.16, .42, .40), (.32, .50, .50), (.44, .48, .70), (.47, .42, .92), (.40, .38, 1.10)]


def rest_pose(**k):
    p = Pose(RIG, **k)
    p.chain(TAIL, TAIL_REST)
    return p


def ears(f):
    x, y, z = f.get('ear', (0, 0, 0))
    return dict(earL=(x, y, z), earR=(x, -y, -z))


def stand(face='neutral'):
    p = Pose(RIG, at=(-.022, 0, -.012), hips=(0, -5, -4), spine=(0, 5, 0), chest=(-3, 3, 6), head=(0, -3, -2), **ears(FACES[face]))
    p.reach(LEG['L'], (.125, -.055, .075), (.2, -1, 0), euler(0, 0, 18), rest_bend=(0, -1, 0))
    p.reach(LEG['R'], (-.095, .02, .075), (0, -1, 0), euler(0, 0, -10), rest_bend=(0, -1, 0))
    for s, sg in (('L', 1), ('R', -1)):
        p.reach(ARM[s], (sg * .245, -.03 - .03 * sg, .57), (sg * .5, .8, 0), None)
    p.chain(TAIL, TAIL_REST)
    return p


def P(face, at=(0, 0, 0), turn=(0, 0, 0), ear=None, **rots):
    f = {**FACES[face], **({'ear': ear} if ear else {})}
    return Pose(RIG, at=at, turn=turn, **{**ears(f), **rots})


def pose(name):
    from props import wall, candlestick
    if name == 'idle':
        # there is always something silver to look into
        p = P('sly', at=(-.030, 0, -.014), hips=(0, -5, -8), spine=(0, 5, 0), chest=(-5, 3, 10), head=(2, 8, 30))
        p.reach(LEG['L'], (.15, -.10, .075), (.3, -1, 0), euler(0, 0, 24), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.09, .03, .075), (0, -1, 0), euler(0, 0, -8), rest_bend=(0, -1, 0))
        p.reach(ARM['L'], (.335, -.20, .895), (.6, .6, -.8), p.paw('L', (-.1, -1, .1), (-1, .2, 0)))
        p.reach(ARM['R'], (-.170, -.02, .61), (-1, .5, 0), p.paw('R', (.6, -.5, -.6), (1, .3, 0)))
        p.chain(TAIL, TAIL_REST)
        return make('sly', curl=(.85, .5), hold=candlestick('L'), face_extra=dict(look=(.30, -.05))), p, -12, []
    if name == 'sneak':
        p = P('sly', at=(0, .02, -.105), hips=(30, 0, 0), chest=(14, 0, -8), head=(-42, 0, 8))
        p.reach(LEG['L'], (.10, -.30, .075), (.35, -1, 0), euler(0, 0, 8), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.10, .30, .115), (-.35, -1, 0), euler(38, 0, -8), rest_bend=(0, -1, 0))
        p.reach(ARM['L'], (.21, -.42, .50), (.7, .6, .2), p.paw('L', (.2, -1, -.1), (0, 0, -1)))
        p.reach(ARM['R'], (-.27, -.24, .44), (-.8, .7, .2), p.paw('R', (-.3, -1, -.3), (0, 0, -1)))
        p.chain(TAIL, [(0, .1, .5), (0, .28, .36), (.03, .52, .20), (.05, .80, .17), (.03, 1.05, .24)])
        return make('sly', curl=(.12, .12), scarf_up=True), p, -62, []
    if name == 'run':
        p = P('neutral', at=(0, 0, .13), hips=(34, 0, 0), chest=(10, 0, 0), head=(-38, 0, 0), ear=(30, 8, 0))
        p.reach(LEG['L'], (.08, -.36, .36), (0, -1, .3), euler(-14, 0, 0), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.08, .40, .36), (0, -1, 0), euler(78, 0, 0), rest_bend=(0, -1, 0))
        p.reach(ARM['L'], (.24, .10, .76), (.5, 1, .3), None)
        p.reach(ARM['R'], (-.19, -.52, .86), (-.6, .4, -.6), None)
        p.chain(TAIL, [(0, .10, .60), (0, .36, .66), (.0, .66, .78), (.0, .92, .76), (0, 1.12, .66)])
        return make('neutral', curl=(.6, .6), wind=(0, 26, 7), face_extra=dict(up=40, look=(0, .1))), p, -68, []
    if name == 'climb':
        p = P('alert', at=(0, -.13, .37), hips=(0, 6, 0), chest=(2, -6, 0), head=(-14, 0, -48))
        p.reach(ARM['L'], (.16, -.300, 1.60), (.8, .6, -.2), p.paw('L', (0, 0, 1), (0, -1, 0)))
        p.reach(ARM['R'], (-.25, -.300, 1.30), (-.8, .6, -.4), p.paw('R', (-.1, 0, 1), (0, -1, 0)))
        p.reach(LEG['L'], (.21, -.27, .76), (1, -.25, .3), euler(-68, 0, 14), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.13, -.27, .44), (-.9, -.4, 0), euler(-68, 0, -10), rest_bend=(0, -1, 0))
        p.chain(TAIL, [(0, .10, .60), (-.03, .30, .44), (-.10, .42, .22), (-.24, .44, .04), (-.42, .40, .02)])
        return make('neutral', curl=(.45, .45), face_extra=dict(look=(-.2, 0))), p, 140, [wall(-.335, 1.15, 2.05)]
    if name == 'own':
        # folds itself into its own tail and waits
        p = P('sly', at=(0, .06, -.275), hips=(20, 0, 0), chest=(16, 0, 0), head=(-24, 9, 0))
        p.reach(LEG['L'], (.13, -.10, .075), (.5, -1, .4), euler(0, 0, 16), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.13, -.10, .075), (-.5, -1, .4), euler(0, 0, -16), rest_bend=(0, -1, 0))
        p.reach(ARM['L'], (.17, -.30, .52), (.8, .4, -.3), p.paw('L', (-.6, -.7, -.2), (0, 0, -1)))
        p.reach(ARM['R'], (-.10, -.38, .585), (-.8, .4, -.3), p.paw('R', (.5, -.7, -.3), (0, 0, -1)))
        p.chain(TAIL, [(0, .16, .20), (.22, .26, .13), (.42, .06, .17), (.38, -.24, .20), (.12, -.42, .27), (-.18, -.36, .36), (-.30, -.20, .46)])
        return make('sly', curl=(.35, .35), face_extra=dict(upL=26, upR=26, low=-46, look=(.1, .05), browL=4, browR=14)), p, -14, []
