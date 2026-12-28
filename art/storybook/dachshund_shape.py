"""The dachshund's shape: the old hand. A long bolster in a quilted coat, with a candle on its cap and the plan in its pocket."""
import math
import numpy as np
from crewkit import *
from guild import *

SCALE = .97            # metres in a unit
# the sole: the ball it rolls over, the heel it lands on, the ankle, and the tips of its toes, from the point under the ankle
SOLE = A(0, -.130, 0), A(0, .055, 0), A(0, 0, .050), A(0, -.153, .003)
NEAR = .012            # how near its clips' keys keep what trails, in the file
STILL = 2e-4           # metres a corner has to move for a face to say so
HANGS = ()             # what hangs straight down from wherever it is
ELBOW = 0
FLOP = 0
LIFT = .060            # how much longer its legs are than in the first drawing of it, for a stride


def tall(z):
    return z if z < .06 else (.06 + (z - .06) * (1 + LIFT / .17) if z < .23 else z + LIFT)


BIG = 1.34
BIND = '#2f3654'
CAP, CAP_D = '#a9824f', '#86643b'
CHOC, CHOC_D, CHOC_L, TAN, TAN_L, GRIZ = '#5b3a30', '#442a25', '#74503f', '#cf8a49', '#e0a868', '#f1e6d6'

H = A(0, -.01, 1.095)
MOUTH_AT = H + A(0, -.345, -.070)     # what it carries on all fours hangs from here
RIG = Rig({
    'root': (None, (0, 0, .25)), 'hips': ('root', (0, 0, .25)), 'belly': ('hips', (0, 0, .42)), 'spine': ('belly', (0, 0, .58)), 'chest': ('spine', (0, 0, .74)),
    'neck': ('chest', (0, 0, .90)), 'head': ('neck', (0, 0, .96)),
    'earL': ('head', (.182, .045, 1.24)), 'tipL': ('earL', (.265, .045, 1.05)), 'earR': ('head', (-.182, .045, 1.24)), 'tipR': ('earR', (-.265, .045, 1.05)),
    'armL': ('chest', (.13, 0, .83)), 'foreL': ('armL', (.225, .01, .69)), 'handL': ('foreL', (.275, -.03, .55)),
    'armR': ('chest', (-.13, 0, .83)), 'foreR': ('armR', (-.225, .01, .69)), 'handR': ('foreR', (-.275, -.03, .55)),
    'fingL': ('handL', tuple(A(.275, -.03, .55) + unit(A(.05, -.04, -.14)) * .062)), 'fingR': ('handR', tuple(A(-.275, -.03, .55) + unit(A(-.05, -.04, -.14)) * .062)),
    'plan': ('belly', (.150, -.200, .42)),
    'thighL': ('hips', (.085, 0, .23)), 'shinL': ('thighL', (.09, -.012, .14)), 'footL': ('shinL', (.09, .01, .05)),
    'thighR': ('hips', (-.085, 0, .23)), 'shinR': ('thighR', (-.09, -.012, .14)), 'footR': ('shinR', (-.09, .01, .05)),
    **{f'tail{i}': (f'tail{i-1}' if i else 'hips', (0, .155 + .115 * i, .33)) for i in range(5)},
})
RIG0 = Rig(RIG.bones)
RIG.bones = {k: (p, A(x[0], x[1], tall(x[2]))) for k, (p, x) in RIG.bones.items()}
# what is left behind when it moves: which of the game's springs a bone follows, and how much of it, up and aside
TRAILS = {**{f'tail{i}': (f'tail{min(2, i // 2)}', .30, .45) for i in range(5)}, **{f'ear{s}': ('cape', .6, .9) for s in 'LR'}, **{f'tip{s}': ('scarf', .55, .8) for s in 'LR'}}
ARM = {s: (f'arm{s}', f'fore{s}', f'hand{s}') for s in 'LR'}
LEG = {s: (f'thigh{s}', f'shin{s}', f'foot{s}') for s in 'LR'}
TAIL = [f'tail{i}' for i in range(5)]

FACES = {
    'neutral': dict(up=42, low=-42, tilt=-10, brow=2, browtilt=8, smile=.75, ear=(0, 0, 0)),
    'alert': dict(up=84, low=-70, iris=.72, pupil=.9, tilt=-4, brow=34, browtilt=4, browbend=8, jaw=0, smile=-.2, ear=(-6, -34, 0)),
    'sly': dict(upL=62, upR=18, low=-26, tilt=8, look=(-.42, .02), browL=34, browR=-14, browtilt=-8, smile=.9, skew=.7, ear=(2, -4, 0)),
    'afraid': dict(up=74, low=-62, iris=.6, pupil=.7, tilt=-16, brow=22, browtilt=38, jaw=17, smile=-.6, ear=(26, 6, 0)),
    'delighted': dict(up=22, low=21, brow=20, browbend=8, jaw=24, smile=1.0, ear=(-6, -24, 0), puff=1),
    'straining': dict(up=0, low=-2, tilt=16, ltilt=0, brow=-24, browtilt=-13, jaw=15, teeth=1, smile=-.1, ear=(20, -14, 0), puff=2),
}


def head(M, face, big=BIG, bare=False, eyes=(.064, .070, .038), slant=-6):
    f = {**FACE, **face}
    sm, puff = f['smile'], f['puff']
    skull = blend((ell((0, .025, .035), (.158, .165, .150)), 0),
                  (both(ell((.085, -.055, -.035), (.080, .09, .075))), .08),
                  (ell((0, -.20, -.040), (.070, .185, .062), 7), .08),
                  (both(ell((.040, -.27, -.075), (.046, .085, .050))), .04),
                  (ell((0, -.345, -.040), (.052, .045, .042)), .04))

    def bend(p):
        p = np.array(p, float)
        q = p - H
        ax = np.abs(q[..., 0])
        k = np.exp(-((ax - .095) ** 2 + (q[..., 1] + .15) ** 2 + (q[..., 2] + .06) ** 2) / .0045)
        p[..., 2] += k * (.018 * max(sm, 0) + .014 * puff)
        p[..., 0] += np.sign(q[..., 0]) * k * .016 * (puff + max(sm, 0) * .5)
        return p
    n = 16
    start = len(M.V)
    P = rounds(skull, [((0, -.355, -.045), 50), ((0, -.325, -.048), 84), ((0, -.265, -.045), 90), ((0, -.20, -.04), 84), ((0, -.14, -.03), 72), ((0, -.07, .0), 66),
                       ((0, -.02, .02), 80), ((0, .02, .03), 104), ((0, .04, .03), 145)], n)
    # shaggy lips
    pull(P, [(2, 2, (.008, 0, -.020)), (3, 2, (.012, .0, -.026)), (4, 2, (.010, .0, -.010)), (3, 3, (.010, 0, -.006))])
    P = bend(P + H)

    def col(r, c):
        k = min(c, n - 1 - c)
        if 1 <= r <= 3 and k <= 0:
            return GRIZ
        if r <= 2:
            return GRIZ if k <= 3 else (TAN_L if k <= 5 else CHOC_L)
        if r <= 4:
            return (GRIZ if k <= 1 and r == 4 else TAN) if k <= 3 else (CHOC_L if k == 7 and r < 4 else CHOC)
        if r <= 5:
            return TAN if k <= 2 else CHOC
        return TAN if k <= 1 else (CHOC if r < 7 else CHOC_D)
    s = M.grid(P, 'head', col, True, FUR, flip=True, soft=.5)
    M.cap(s.row(0), bend(H + A(0, -.402, -.036)), 'head', lambda i: GRIZ if min(i, 15 - i) <= 5 else TAN_L, FUR)
    M.cap(s.row(-1), H + A(0, .20, .05), 'head', CHOC_D, FUR, flip=True)
    M.ball(H + A(0, -.400, -.012 + f['nose'] * .01), (.044, .034, .033), 'head', '#2a1d1e', n=7, rows=4, soft=.85)
    jaw(M, H + A(0, -.10, -.096), [(-.02, .066, .020, 0), (.06, .056, .026, .000), (.13, .046, .024, .004), (.20, .036, .018, .010), (.235, .020, .010, .016)], f['jaw'] - 2, GRIZ, MOUTH, TONGUE, .010, cols=5)
    gritted(M, skull, H, bend, -.20, -.092, 74, .040, 1.0, shown=bool(f['teeth']))
    lips(M, skull, H, bend, -.17, -.094, .034 * (sm + f.get('skew', 0)), .034 * (sm - f.get('skew', 0)), 76, MOUTH if f['jaw'] > 4 else '#3a1f1a', .0042, gape=0 if f['teeth'] else .0012 * max(0, f['jaw'] - 3))
    for sd in (1, -1):
        # a moustache that has seen a good many winters
        up = f['smile'] + f.get('skew', 0) * sd
        o = [bend(H + A(sd * x, y, z)) for x, y, z in ((.016, -.388, -.044), (.050, -.372, -.048), (.088, -.335, -.066 + .010 * up), (.128 + .010 * puff, -.300, -.084 + .034 * up))]
        if not bare:
            M.tube(o, [(.012, .012), (.022, .020), (.022, .018), (.010, .010)], 'head', GRIZ, n=5, tip=.010, base=True, soft=.3)
        eye(M, sd, H + A(sd * .080, -.112, .052), (sd * .46, -1, .14), eyes, f, CHOC_L, ('#7a4a26', '#a8682f'), brow=TAN_L, slant=slant,
            lash_tip=0, skin_at=(skull, H), brow_low=True, lash_w=12, brow_beta=72, brow_out=1.16, brow_thick=.025, brow_len=(-36, 40), iris_r=64, pupil_r=38, white='#fbf2df', lash='#24110f', thick=1.16, shine=(-.42, .33))
    if not bare:
        cap_(M)
    M.swell(start, (0, 0, .955), big)
    if bare:
        return s
    # long ears, hung low
    for sd, b, t in ((1, 'earL', 'tipL'), (-1, 'earR', 'tipR')):
        o = RIG0.at(b) + A(0, 0, .015)
        rows = [(0, .062, 0), (.065, .098, .004), (.16, .118, .0), (.27, .148, -.004), (.355, .120, .0), (.40, .060, .004)]
        ear(M, sd, o, (sd * .36, .02, -1), (-sd * 1, -.25, -.3), rows, [{b: .8, 'head': .2}, {b: 1}, {b: .7, t: .3}, {b: .2, t: .8}, {t: 1}, {t: 1}], CHOC_D, TAN, rim=CHOC, dish=.5, soft=.55, thick=.018)
    return s


def cap_(M):
    """A digger's cap with a candle on it."""
    n = 12
    c = H + A(0, .01, .06)
    P = []
    R = rx(-8)
    for z, w, d in ((.096, .150, .154), (.112, .164, .172), (.134, .152, .158), (.170, .110, .116)):
        th = np.arange(n) * 2 * math.pi / n
        P.append(np.stack([np.sin(th) * w, -np.cos(th) * d, np.full(n, z)], 1) @ R.T + c)
    s = M.grid(np.array(P), 'head', lambda r, k: CAP_D if r == 0 else (CAP_D if r == 1 else CAP), True, CLOTH, soft=.4)
    M.cap(s.row(-1), c + R @ A(0, 0, .192), 'head', CAP, CLOTH, soft=.4)
    M.patch(s, (3.4, 2.5), .8, TEAL, 10, aspect=.8)
    # its tin holder, a stub of wax and the flame
    o = c + R @ A(0, -.146, .126)
    M.tube([o, o + A(0, -.004, .010), o + A(0, -.006, .026)], [.030, .040, .042], 'head', BRASS, n=6, base=True, mat=METAL, soft=.2)
    M.tube([o + A(0, -.004, .008), o + A(0, -.004, .066)], [.024, .021], 'head', '#fbf0d2', n=6, tip=.0, soft=.4)
    M.tube([o + A(0, -.004, .070), o + A(0, -.004, .086), o + A(0, -.002, .112)], [.006, .016, .009], 'head', '#ffb63d', n=6, tip=.024, base=True, mat=GLOW, soft=1)


def quilt(rows, n=16, puff=.009):
    """Rings whose every other point is pushed out, so that the facets are the diamonds of a quilted coat."""
    P = rings(rows, n)
    for r in range(1, len(rows) - 1):
        c = A(0, 0, rows[r][0])
        for k in range(n):
            d = unit(P[r, k] - c)
            P[r, k] += d * (puff if (r + k) % 2 else -puff * .45)
    return P


def pocket(M, coat, c, r, w, h, col, flap):
    """A pocket with something in it: a panel that stands out from the coat, and its flap."""
    V = np.array(M.V)
    n = coat.idx.shape[1]

    def at(c, r, out):
        c0, r0 = int(math.floor(c)), int(math.floor(r))
        fc, fr = c - c0, r - r0
        I = coat.idx
        i = [(I[r0, c0 % n], (1 - fc) * (1 - fr)), (I[r0, (c0 + 1) % n], fc * (1 - fr)), (I[r0 + 1, c0 % n], (1 - fc) * fr), (I[r0 + 1, (c0 + 1) % n], fc * fr)]
        p = sum(V[k] * x for k, x in i)
        d = unit(p * A(1, 1, 0))
        w = {}
        for k, x in i:
            for b, y in M.W[k].items():
                w[b] = w.get(b, 0) + x * y
        return p + d * out, w
    for part, us, vs, kk in (('bag', (-.5, -.3, .3, .5), (-.5, -.3, .30, .42), col), ('flap', (-.55, -.3, .3, .55), (.16, .34, .56), flap)):
        P, W = [], []
        for v in vs:
            row = [at(c + u * w, r + v * h, (.006 if abs(u) > .4 or v == -.5 else .040) if part == 'bag' else (.050 if v < .2 else .044 if v < .5 else .010) * (.75 if abs(u) > .4 else 1)) for u in us]
            P.append([q[0] for q in row])
            W.append([q[1] for q in row])
        g = M.grid(np.array(P), lambda i, j: W[i][j], kk, False, CLOTH, soft=.4)
        if part == 'flap':
            q = at(c, r + .24 * h, .055)
            M.disc(q[0], .014, 6, q[1], BRASS, normal=q[0] * A(1, 1, 0), thick=.008)


def make(face='neutral', curl=(.35, .35), face_extra=None, folds=None):
    M = Model(RIG0, folds)
    f = dict(FACES[face]) if isinstance(face, str) else dict(face)
    f.update(face_extra or {})
    n = 16
    rows = [(.085, .214, .212, .222), (.160, .204, .208, .206), (.255, .194, .214, .184), (.355, .188, .216, .170), (.455, .180, .206, .160), (.545, .170, .186, .154), (.63, .158, .164, .150),
            (.715, .146, .146, .146), (.79, .136, .130, .138), (.865, .116, .108, .116), (.925, .086, .08, .082)]

    def w(r, c):
        z = rows[r][0]
        x = math.sin(c * 2 * math.pi / n)
        if r <= 1:
            k = (.55, .30)[r]
            return {'hips': 1 - k, 'thighL': k * (.5 + .5 * x), 'thighR': k * (.5 - .5 * x)}
        if z < .30:
            return {'hips': 1}
        ks = [('hips', .30), ('belly', .47), ('spine', .63), ('chest', .79)]
        for (a, za), (b, zb) in zip(ks, ks[1:]):
            if z <= zb:
                t = smooth(za, zb, z)
                return {a: 1 - t, b: t}
        return {'chest': 1} if r < 10 else {'chest': .5, 'neck': .5}
    skip = {(r, c) for r in (7, 8) for c in (3, 4, 11, 12)}
    coat = M.grid(quilt(rows, n), w, lambda r, c: BIND if r == 0 else BRICK, True, CLOTH, skip=skip, soft=.34, diag=lambda r, c: (r + c) % 2 == 0)
    M.cap(coat.row(0), (0, 0, .15), 'hips', INK_D, CLOTH, flip=True)
    # where it buttons, and the pockets: every one from a different old coat
    M.line(coat, [(.0, y) for y in np.linspace(1.1, 8.9, 9)], .16, BRICK_D, .003, taper=False)
    for y in (2, 3.4, 4.8, 6.2, 7.6):
        z = np.interp(y, range(11), [r[0] for r in rows])
        d = np.interp(y, range(11), [r[2] for r in rows])
        ww = w(int(round(y)), 0)
        I = coat.idx
        q = lerp(np.array(M.V[I[int(y), 0]]), np.array(M.V[I[int(y) + 1, 0]]), y - int(y))
        M.disc(q + A(0, -.001, 0), .017, 7, ww, BRASS, thick=.008)
    # the quilting: seams along the diamonds, each seam between two facets
    for k in range(0, n, 2):
        for d in (1, -1):
            M.line(coat, [(k + d * j, 1 + j) for j in range(9)], .085, '#8a3526', .0015, taper=False)
    M.decal(coat, [(7.30, -.02), (8.70, -.02), (8.12, 2.5), (7.88, 2.5)], '#262b45', .003)      # a slit for the tail
    pocket(M, coat, 2.75, 3.1, 2.3, 1.7, INK, INK_D)
    pocket(M, coat, 13.25, 3.1, 2.3, 1.7, '#8a5b36', LEATHER_D)
    pocket(M, coat, 13.6, 6.0, 1.5, 1.15, TEAL, TEAL_D)
    M.patch(coat, (4.9, 5.3), 1.25, GOLD, -6, aspect=-1.05, lift=.003)
    M.keyhole(coat, (8, 6.5), 2.5, CREAM, aspect=1.05, lift=.0035, down=False)
    M.patch(coat, (10.6, 3.6), 1.3, PLUM, 8, aspect=-1.05, lift=.003)
    # what sticks out of a pocket: the plan, rolled
    a = A(.150, -.200, .42)
    W = 'plan'        # it can be taken out
    M.tube([a, a + A(.016, -.008, .15)], [.030, .030], W, '#f4e6c3', n=7, tip=.0, soft=.4)
    M.tube([a + A(.008, -.004, .075), a + A(.0105, -.005, .098)], [.033, .033], W, TEAL, n=7, soft=.3)
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(coat, 7, 9, 3, 5) if sg > 0 else M.hole(coat, 7, 9, 11, 13)
        a, b, c = (RIG0.at(k) for k in ARM[s])
        u, v, hw = ARM[s]
        d = unit(c - b)
        M.tube([a + A(sg * .01, 0, -.01), lerp(a, b, .38), b, lerp(b, c, .5), lerp(b, c, .52), lerp(b, c, .88), lerp(b, c, .9), c], [0, .062, .058, .058, .070, .070, .044, .038],
               [{}, {u: .75, 'chest': .25}, {u: .5, v: .5}, v, v, v, v, {v: .5, hw: .5}], [BRICK, BRICK, BRICK, BIND, BIND, CHOC, CHOC], first=loop, up=(0, -1, 0), tip=.004, mat=CLOTH)
        paw(M, sg, c, d, (-sg * .8, 0, -.4), hw, TAN, curl[i], 1.12, flen=.85, claw='#3a2622', fbone=f'fing{s}')
        a, b, c = (RIG0.at(k) for k in LEG[s])
        t, k, q = LEG[s]
        M.tube([a, b, lerp(b, c, .6), c], [.075, .062, .052, .050], [{t: 1}, {t: .5, k: .5}, {k: 1}, {k: .4, q: .6}], [INK_D, INK_D, TAN], n=8, soft=.5)
        o = A(c[0], 0, 0)
        M.tube([o + A(0, .05, .04), o + A(0, .01, .046), o + A(sg * .006, -.06, .038), o + A(sg * .012, -.115, .028)], [(.032, .034), (.055, .046), (.062, .038), (.050, .026)], q, TAN, n=8, tip=.012, base=True, phase=math.pi / 8)
        for j in (-1, 0, 1):
            M.ball(o + A(sg * .012 + j * .036, -.125 + abs(j) * .010, .025), (.022, .030, .023), q, TAN, n=5, rows=3)
    # collar of the coat, turned up
    M.grid(rings([(.885, .118, .108, .110), (.935, .150, .125, .150), (.985, .172, .140, .175), (.975, .150, .118, .152), (.93, .11, .10, .11)], 12), {'chest': .6, 'neck': .4},
           BIND, True, CLOTH, soft=.4)
    M.cap(M.S[-1].row(-1), (0, 0, .955), {'chest': .4, 'neck': .6}, BIND, CLOTH, soft=.4)
    if True:
        # a short spade, at the hip
        W = {'hips': .6, 'belly': .4}
        R = euler(10, -13, 0)
        o = A(-.222, .03, .43)
        K = 1.45
        k0 = len(M.V)
        M.box(o + R @ A(0, 0, .02), (.022, .022, .30), W, '#a8764a', R)
        M.box(o + R @ A(0, 0, .175), (.020, .085, .022), W, '#a8764a', R)
        P = np.array([[(-.006, -.05, -.12), (.006, -.05, -.12), (.006, .05, -.12), (-.006, .05, -.12)], [(-.005, -.052, -.20), (.005, -.052, -.20), (.005, .052, -.20), (-.005, .052, -.20)],
                      [(-.002, -.012, -.265), (.002, -.012, -.265), (.002, .012, -.265), (-.002, .012, -.265)]])
        M.grid(P @ R.T + o, W, '#b9bec8', True, METAL, flip=True, soft=.2)
        M.tube([o + R @ A(0, 0, .055), o + R @ A(0, 0, .085)], [.026, .026], W, LEATHER_D, n=4)
        M.swell(k0, o, K)
    p = [RIG0.at(b) for b in TAIL]
    M.tube([p[0] - A(0, .03, 0)] + p[1:] + [p[-1] + A(0, .11, 0)], [.040, .036, .030, .024, .017, .009], [TAIL[0]] + [{TAIL[i - 1]: .5, TAIL[i]: .5} for i in range(1, 5)] + [TAIL[4]], CHOC, n=6, tip=.015, soft=.6)
    head(M, f)
    M.cape = None
    for v in M.V:
        v[2] = tall(v[2])
    M.rig = RIG
    return M
