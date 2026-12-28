"""The mouse's shape: the lockpick. A bun of a head in a hood cut for somebody else, and keys held still by its tail."""
import math
import numpy as np
from crewkit import *
from guild import *

SCALE = 1.30           # metres in a unit
# the sole: the ball it rolls over, the heel it lands on, the ankle, and the tips of its toes, from the point under the ankle
SOLE = A(0, -.120, 0), A(0, .036, 0), A(0, 0, .042), A(0, -.134, .002)
NEAR = .009           # how near its clips' keys keep what trails, in the file
STILL = 2e-4           # metres a corner has to move for a face to say so
ELBOW = .072           # how thick an arm the cape has to clear
HANGS = ('keys',)       # what hangs straight down from wherever it is: the file has only its swing
FLOP = 78              # how far the right ear's pocket, cut too long, folds over at rest
GREY, GREY_D, GREY_L, CREAMF, PINK, PINK_D = '#a98f80', '#8a7063', '#bfa794', '#f8ead6', '#f0a59b', '#d97f78'

H = A(0, -.01, .665)
RIG = Rig({
    'root': (None, (0, 0, .21)), 'hips': ('root', (0, 0, .21)), 'spine': ('hips', (0, 0, .28)), 'chest': ('spine', (0, 0, .36)),
    'neck': ('chest', (0, 0, .46)), 'head': ('neck', (0, 0, .50)),
    'earL': ('head', (.102, .022, .690)), 'tipL': ('earL', (.200, .030, .800)), 'earR': ('head', (-.102, .022, .690)), 'tipR': ('earR', (-.200, .030, .800)),
    'hoodtip': ('head', (.02, .235, .675)),
    'armL': ('chest', (.085, 0, .425)), 'foreL': ('armL', (.165, .005, .345)), 'handL': ('foreL', (.215, -.03, .26)),
    'armR': ('chest', (-.085, 0, .425)), 'foreR': ('armR', (-.165, .005, .345)), 'handR': ('foreR', (-.215, -.03, .26)),
    'thighL': ('hips', (.062, 0, .19)), 'shinL': ('thighL', (.068, -.012, .115)), 'footL': ('shinL', (.070, .01, .042)),
    'thighR': ('hips', (-.062, 0, .19)), 'shinR': ('thighR', (-.068, -.012, .115)), 'footR': ('shinR', (-.070, .01, .042)),
    **{f'tail{i}': (f'tail{i-1}' if i else 'hips', (0, .10 + .09 * i, .19)) for i in range(9)},
    'fingL': ('handL', tuple(A(.215, -.03, .26) + unit(A(.05, -.035, -.085)) * .046)), 'fingR': ('handR', tuple(A(-.215, -.03, .26) + unit(A(-.05, -.035, -.085)) * .046)),
    **{f'cape{s}1': ('chest', (x, y, .49)) for s, x, y in (('L', .100, .01), ('M', 0, .098), ('R', -.100, .01))},
    **{f'cape{s}2': (f'cape{s}1', (x, y, .31)) for s, x, y in (('L', .195, .02), ('M', 0, .200), ('R', -.195, .02))},
    'keys': ('tail7', (0, .73, .19)),
})
LIFT = .078            # how much longer its legs are than in the first drawing of it, for a stride


def tall(z):
    return z if z < .06 else (.06 + (z - .06) * (1 + LIFT / .10) if z < .16 else z + LIFT)


RIG0 = Rig(RIG.bones)
RIG.bones = {k: (p, A(x[0], x[1], tall(x[2]))) for k, (p, x) in RIG.bones.items()}
ARM = {s: (f'arm{s}', f'fore{s}', f'hand{s}') for s in 'LR'}
LEG = {s: (f'thigh{s}', f'shin{s}', f'foot{s}') for s in 'LR'}
TAIL = [f'tail{i}' for i in range(9)]
# what is left behind when it moves: which of the game's springs a bone follows, and how much of it, up and aside
TRAILS = {**{b: (f'tail{i // 3}', .24, .24) for i, b in enumerate(TAIL)}, 'keys': ('scarf', 1.1, 1.1), 'hoodtip': ('cape', .8, .8), 'tipL': ('cape', .18, .3), 'tipR': ('cape', .6, .6),
          **{f'cape{s}1': ('cape', 1, 1) for s in 'LMR'}, **{f'cape{s}2': ('cape', .6, .5) for s in 'LMR'}}

FACES = {
    'neutral': dict(up=46, low=-54, tilt=-8, brow=0, browtilt=12, smile=.55, ear=(0, 0, 0)),
    'alert': dict(up=84, low=-76, iris=.74, pupil=.9, brow=22, browtilt=6, browbend=8, jaw=12, smile=-.1, ear=(-14, -8, 0), flop=12, look=(.12, .1)),
    'sly': dict(upL=20, upR=30, low=-26, tilt=8, look=(-.4, .06), browL=-8, browR=16, browtilt=-2, smile=.9, skew=.7, ear=(4, 6, 0)),
    'afraid': dict(up=84, low=-78, iris=.46, pupil=.72, tilt=-16, brow=14, browtilt=38, jaw=20, smile=-1.3, ear=(50, 26, 0), flop=110),
    'delighted': dict(up=80, low=-34, iris=1.12, pupil=1.1, brow=18, browbend=8, browtilt=6, jaw=34, smile=1.0, ear=(-12, -10, 0), flop=12, puff=1),
    'straining': dict(upL=20, upR=-2, lowL=-14, lowR=-4, tilt=16, brow=-34, browtilt=-24, jaw=8, smile=-.1, ear=(30, 14, 0), puff=2.0, teeth=1),
}


def head(M, face, eyes=(.063, .076, .046), bare=False, brow=.010, slant=0):
    f = {**FACE, 'flop': FLOP, **face}
    sm, puff = f['smile'], f['puff']
    skull = blend((ell((0, .02, .03), (.200, .18, .180)), 0),
                  (both(ell((.10, -.075, -.062), (.098, .095, .082))), .08),
                  (ell((0, -.175, -.052), (.064, .085, .052)), .09))

    def bend(p):
        p = np.array(p, float)
        q = p - H
        ax = np.abs(q[..., 0])
        k = np.exp(-((ax - .115) ** 2 + (q[..., 1] + .13) ** 2 + (q[..., 2] + .068) ** 2) / .0045)
        p[..., 2] += k * (.016 * max(sm, 0) + .014 * puff)
        p[..., 0] += np.sign(q[..., 0]) * k * .020 * (puff + max(sm, 0) * .5)
        p[..., 1] -= k * .010 * puff
        return p
    n = 14
    P = rounds(skull, [((0, -.215, -.045), 55), ((0, -.190, -.048), 86), ((0, -.150, -.045), 72), ((0, -.085, -.02), 62), ((0, -.04, 0), 74), ((0, .0, 0), 95), ((0, .02, 0), 140)], n)
    P = bend(P + H)

    def col(r, c):
        k = min(c, n - 1 - c)
        if r == 1 and k <= 0:
            return CREAMF
        if r <= 2:
            return CREAMF if k <= 3 else GREY
        if r == 3:
            return CREAMF if k <= 2 else GREY
        return CREAMF if k <= 1 else GREY
    s = M.grid(P, 'head', col, True, FUR, flip=True, soft=.6)
    M.cap(s.row(0), bend(H + A(0, -.262, -.040)), 'head', lambda i: CREAMF if min(i, 13 - i) <= 4 else GREY, FUR, soft=.6)
    M.cap(s.row(-1), H + A(0, .20, .04), 'head', GREY_D, FUR, flip=True)
    M.ball(H + A(0, -.268, -.022 + f['nose'] * .01), (.026, .022, .020), 'head', PINK_D, n=7, rows=4, soft=.9)
    jaw(M, H + A(0, -.09, -.105), [(-.01, .062, .012, 0), (.05, .054, .020, .004), (.10, .040, .016, .010), (.125, .022, .008, .014)], f['jaw'] - 3, CREAMF, MOUTH, TONGUE, .008, cols=5)
    gritted(M, skull, H, bend, -.12, -.086, 62, .024, 1.0, 7, shown=bool(f['teeth']))
    lips(M, skull, H, bend, -.12, -.086, .034 * (sm + f.get('skew', 0)), .034 * (sm - f.get('skew', 0)), 72, MOUTH if f['jaw'] > 4 else '#6b3a35', .0034, dip=-.004, gape=0 if f['teeth'] else .0010 * max(0, f['jaw'] - 3))
    # the two front teeth, always out
    for sd in (1, -1):
        M.box(H + A(sd * .0095, -.238, -.102 + .012), (.017, .012, .036), 'head', TOOTH, mat=EYE, taper=1.0)
    for sd in (1, -1):
        # blush, and whiskers
        for i, (dz, a) in enumerate(((.010, 16), (-.006, 0), (-.020, -16))):
            o = bend(H + A(sd * .062, -.225, -.052 + dz))
            d = unit(A(sd * 1, .22, math.tan(rad(a)) - .06 * puff))
            v = [M.vert(o + A(0, 0, .0035), 'head'), M.vert(o - A(0, 0, .0035), 'head'), M.vert(o + d * .15, 'head')]
            M.tri(*v, '#fff4e2', CLOTH, 0)
        eye(M, sd, H + A(sd * .096, -.128, .022), (sd * .50, -1, .10), eyes, f, GREY, ('#3b2320', '#8a5436'), brow='#6d5046', slant=slant,
            lash_tip=.1, skin_at=(skull, H), lash_w=9, brow_beta=96, brow_out=1.16, brow_thick=brow, brow_len=(-34, 40), iris_r=68, pupil_r=40, white='#fffaf0', lash='#3a2524', thick=1.16, shine=(-.42, .33))
    if bare:
        return s
    hood(M, f)
    for sd, b, t in ((1, 'earL', 'tipL'), (-1, 'earR', 'tipR')):
        o = RIG0.at(b) - A(sd * .02, 0, .05)
        rows = [(0, .080, 0), (.055, .125, 0), (.12, .148, .0), (.16, .146, .0), (.205, .125, .0), (.25, .080, .004)]
        ear(M, sd, o, (sd * .48, .05, 1), (sd * .22, -1, .1), rows, [{b: 1}, {b: 1}, {b: .85, t: .15}, {b: .5, t: .5}, {b: .15, t: .85}, {t: 1}],
            GOLD, PINK, rim=GOLD_D, dish=.75, soft=.6, wide=.68)
        g = M.S[-1]
        M.stitches(g, (1.5, .6), (1.5, 4.8), 7, THREAD, .09, aspect=1)
    return s


def hood(M, f):
    """Cut for a bigger head: it stands off all round and droops at the back."""
    n = 14
    th = np.arange(n) * 2 * math.pi / n          # 0 under the chin
    P = []
    #       y,    half width, up, down, how the top leans forward
    for y, w, u, d in ((-.092, .190, .168, .185), (-.125, .212, .196, .205), (-.085, .232, .232, .212), (.02, .252, .248, .205), (.12, .222, .220, .175), (.200, .150, .150, .125)):
        c = np.cos(th)
        q = np.stack([np.sin(th) * w, np.full(n, y) + .055 * (c > 0) * c, .02 - c * np.where(c > 0, d, u)], 1)
        q[:, 1] -= .045 * np.clip(-c, 0, 1) ** 2 * (y < 0)
        P.append(q + H)
    P = np.array(P)
    s = M.grid(P, 'head', lambda r, c: GOLD_D if r == 0 else (GOLD_L if r == 1 else GOLD), True, CLOTH, flip=True, soft=.5)
    # what is left over at the back is gathered up and tied with a cord
    M.tube([H + A(0, .200, .0), H + A(0, .262, -.028), H + A(0, .284, -.046), H + A(0, .300, -.060), H + A(0, .338, -.096), H + A(0, .350, -.110)],
           [0, (.088, .080), (.040, .038), (.038, .036), (.078, .070), (.050, .046)], [{}, {'head': .6, 'hoodtip': .4}, 'hoodtip', 'hoodtip', 'hoodtip', 'hoodtip'],
           [GOLD, GOLD, LEATHER_D, GOLD_L, GOLD_D], first=s.row(-1), tip=-.02, mat=CLOTH, soft=.35)
    # and a roll of it round the neck
    th = np.arange(8) * 2 * math.pi / 8
    P = [np.stack([np.sin(th) * k * 1.05, -np.cos(th) * k * .95, np.full(8, z) - .012 * np.cos(th)], 1) for k, z in ((.075, .540), (.135, .538), (.155, .505), (.125, .468), (.07, .455))]
    M.grid(np.array(P), {'chest': .6, 'neck': .4}, lambda r, c: GOLD_D if r == 0 else GOLD_L, True, CLOTH, flip=True, soft=.5)
    M.cap(M.S[-1].row(0), (0, -.01, .535), {'chest': .6, 'neck': .4}, GOLD_D, CLOTH)
    M.stitches(s, (.5, 2.35), (13.5, 2.35), 26, THREAD, .06, aspect=1)
    M.patch(s, (9.6, 3.35), .95, TEAL, 12, aspect=1.0)


def make(face='neutral', curl=(.3, .3), face_extra=None, folds=None):
    M = Model(RIG0, folds)
    f = dict(FACES[face]) if isinstance(face, str) else dict(face)
    f.update(face_extra or {})
    n = 12
    rows = [(.175, .095, .08, .09), (.215, .122, .105, .112), (.27, .126, .112, .110), (.33, .112, .100, .098), (.385, .100, .088, .086), (.445, .085, .072, .072), (.50, .062, .055, .055)]
    W = ['hips', 'hips', {'hips': .6, 'spine': .4}, {'spine': .7, 'chest': .3}, {'spine': .1, 'chest': .9}, 'chest', {'chest': .4, 'neck': .6}]
    skip = {(r, c) for r in (3, 4) for c in (2, 3, 8, 9)}
    body = M.grid(rings(rows, n), W, lambda r, c: INK_D if r < 1 else INK, True, CLOTH, skip=skip)
    la, lb = leg_loops(M, body, n, .165, 0)
    for s, sg, loop in (('L', 1, la), ('R', -1, lb)):
        a, b, c = (RIG0.at(k) for k in LEG[s])
        t, k, q = LEG[s]
        path = [(sg * .045, 0, .17), lerp(a, b, .45), b, lerp(b, c, .5), c]
        M.tube(path, [0, .052, .040, .028, .024], [{}, {t: .7, 'hips': .3}, {t: .5, k: .5}, {k: 1}, {k: .4, q: .6}], [INK_D, INK_D, GREY, PINK], first=loop, tip=.004)
        o = A(c[0], 0, 0)
        # long pink feet
        M.tube([o + A(0, .035, .026), o + A(0, .0, .026), o + A(sg * .006, -.06, .020), o + A(sg * .012, -.105, .016)], [(.018, .022), (.028, .026), (.034, .018), (.030, .013)], q, PINK, n=6, tip=.01, base=True, soft=.6)
        for j in (-1, 0, 1):
            M.ball(o + A(sg * .012 + j * .020, -.118 + abs(j) * .008, .014), (.0115, .020, .013), q, PINK, n=4, rows=3, soft=.7)
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(body, 3, 5, 2, 4) if sg > 0 else M.hole(body, 3, 5, 8, 10)
        a, b, c = (RIG0.at(k) for k in ARM[s])
        u, v, w = ARM[s]
        d = unit(c - b)
        M.tube([a, lerp(a, b, .4), b, lerp(b, c, .45), lerp(b, c, .85), lerp(b, c, .87), c], [0, .046, .042, .046, .052, .028, .022],
               [{}, {u: .8, 'chest': .2}, {u: .5, v: .5}, v, v, v, {v: .5, w: .5}], [INK, INK, INK, CREAM, INK_D, GREY], first=loop, up=(0, -1, 0), tip=.004, mat=CLOTH)
        paw(M, sg, c, d, (-sg * .8, 0, -.4), w, PINK, curl[i], .74, fbone=f'fing{s}')
    # belt, with its picks in a row
    bw = {'hips': .6, 'spine': .4}
    M.grid(rings([(.305, .121, .108, .106), (.300, .130, .117, .115), (.268, .134, .121, .118), (.262, .127, .114, .111)], n), bw, LEATHER, True, CLOTH, flip=True, soft=.2)
    M.disc((0, -.116, .284), .030, 9, bw, BRASS, hole='#3a2418')
    for x, h, c in ((.058, .100, '#cfd3da'), (.092, .078, BRASS), (-.068, .092, '#cfd3da')):
        y = -math.sqrt(max(0, 1 - (x / .132) ** 2)) * .121
        M.box((x, y, .285 + h * .28), (.014, .010, h), bw, c, rz(math.degrees(math.atan2(x, .12))), METAL, taper=.6)
        M.box((x, y, .285 + h * .78), (.034, .010, .016), bw, c, rz(math.degrees(math.atan2(x, .12))), METAL)
    tail_(M)
    head(M, f)
    cape(M)
    settle(M)
    for v in M.V:
        v[2] = tall(v[2])
    M.rig = RIG
    return M


def tail_(M):
    p = [RIG0.at(b) for b in TAIL]
    path = [p[0] - A(0, .02, 0)] + p[1:] + [p[-1] + A(0, .09, 0)]
    M.tube(path, [.026, .024, .021, .0185, .0165, .015, .013, .012, .010, .008], [TAIL[0]] + [{TAIL[i - 1]: .5, TAIL[i]: .5} for i in range(1, 9)] + [TAIL[8]], PINK, n=4, tip=.012, soft=.9)
    c = RIG0.at('keys')
    t = np.arange(9) * 2 * math.pi / 9
    ring = np.stack([np.sin(t) * .038, np.zeros(9), -.030 + np.cos(t) * .038], 1) + c
    P = [ring + (ring - c - A(0, 0, -.030)) * k + A(0, y, 0) for k, y in ((-.12, 0), (0, .005), (.12, 0), (0, -.005))]
    P.append(P[0])
    M.grid(np.array(P), 'keys', BRASS, True, METAL)
    M.key(c + A(0, 0, -.060), .20, 'keys', euler(0, 9, 12), BRASS)
    M.key(c + A(-.018, .012, -.055), .14, 'keys', euler(0, 28, -20), '#cfd3da')
    M.key(c + A(.018, -.012, -.055), .12, 'keys', euler(0, -24, 40), '#c57b45')


def balls(pose, m=.016):
    w = pose.where
    o = [(w('hips', (0, 0, .22)), w('chest', (0, 0, .40)), .138 + m, .095 + m), (w('chest', (.05, 0, .425)), w('chest', (-.05, 0, .425)), .055 + m, .055 + m)]
    for s in 'LR':
        o += [(w('arm' + s), w('fore' + s), .052 + m, .064 + m), (w('fore' + s), w('hand' + s), .064 + m, .054 + m), (w('thigh' + s), w('shin' + s), .055 + m, .045 + m)]
    o += [(w('tail0'), w('tail1'), .03 + m, .02 + m)]
    return o


def cape(M):
    """So long that it has to be watched on stairs. One sheet, on three pairs of bones: left, middle and right."""
    C, R = 13, 6
    a = np.radians(np.linspace(-138, 138, C))
    P = []
    for r in range(R):
        t = r / (R - 1)
        k = .098 + .165 * t ** .8
        P.append([A(math.sin(x) * k * 1.06, math.cos(x) * k, .495 - .375 * t + (.05 * (1 - math.cos(x)) - .03 * math.cos(x)) * t) for x in a])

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
    g = M.grid(np.array(P), w, lambda r, c: GOLD_D if r == 0 else (INK if r == R - 2 else GOLD), False, CLOTH, flip=False)
    M.stitches(g, (.3, 4.7), (11.7, 4.7), 22, THREAD, .075, aspect=1.3)
    M.keyhole(g, (6, 2.75), 2.5, CREAM, aspect=1.3)
    M.patch(g, (9.3, 3.5), 1.2, PLUM, 14, aspect=1.3)
    M.cape = g


def settle(M):
    """Hangs the cape once, on the body at rest, and folds the long ear over: from there their bones move them."""
    p = Pose(RIG0)
    p.chain(TAIL, [(0, .10, .19), (.05, .25, .08), (.18, .31, .06), (.34, .25, .16), (.43, .18, .33), (.43, .15, .48), (.36, .15, .60)])
    for s, sg in (('L', 1), ('R', -1)):
        p.reach(ARM[s], (sg * .165, -.045, .27), (sg, .5, 0), None)
    q = np.array(M.V)[M.cape.idx]
    pin = np.zeros(q.shape[:2], bool)
    pin[0] = True
    q = hang(q, q.copy(), pin, balls(p), steps=110, stiff=.9, bend=.25)
    for i in np.ndindex(q.shape[:2]):
        M.V[M.cape.idx[i]] = q[i]
    o = RIG0.at('tipR')
    for i, w in enumerate(M.W):
        k = w.get('tipR', 0)
        if k:
            M.V[i] = lerp(M.V[i], euler(FLOP, 0, 0) @ (M.V[i] - o) + o, k)
