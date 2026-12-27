"""The mouse: the lockpick. A bun of a head in a hood cut for somebody else, and keys held still by its tail."""
import math
import numpy as np
from crewkit import *
from guild import *

NAME, TITLE, TALL = 'mouse', 'The Mouse', .98
HEAD, HEADW, ZOOM = .74, .86, 1.45
GREY, GREY_D, GREY_L, CREAMF, PINK, PINK_D = '#a98f80', '#8a7063', '#bfa794', '#f8ead6', '#f0a59b', '#d97f78'

H = A(0, -.01, .665)
RIG = Rig({
    'root': (None, (0, 0, .21)), 'hips': ('root', (0, 0, .21)), 'spine': ('hips', (0, 0, .28)), 'chest': ('spine', (0, 0, .36)),
    'neck': ('chest', (0, 0, .46)), 'head': ('neck', (0, 0, .50)),
    'earL': ('head', (.150, .045, .83)), 'tipL': ('earL', (.225, .045, .97)), 'earR': ('head', (-.150, .045, .83)), 'tipR': ('earR', (-.225, .045, .97)),
    'armL': ('chest', (.085, 0, .425)), 'foreL': ('armL', (.165, .005, .345)), 'handL': ('foreL', (.215, -.03, .26)),
    'armR': ('chest', (-.085, 0, .425)), 'foreR': ('armR', (-.165, .005, .345)), 'handR': ('foreR', (-.215, -.03, .26)),
    'thighL': ('hips', (.062, 0, .19)), 'shinL': ('thighL', (.068, -.012, .115)), 'footL': ('shinL', (.070, .01, .042)),
    'thighR': ('hips', (-.062, 0, .19)), 'shinR': ('thighR', (-.068, -.012, .115)), 'footR': ('shinR', (-.070, .01, .042)),
    **{f'tail{i}': (f'tail{i-1}' if i else 'hips', (0, .10 + .09 * i, .19)) for i in range(9)},
    'keys': ('tail7', (0, .73, .19)),
})
ARM = {s: (f'arm{s}', f'fore{s}', f'hand{s}') for s in 'LR'}
LEG = {s: (f'thigh{s}', f'shin{s}', f'foot{s}') for s in 'LR'}
TAIL = [f'tail{i}' for i in range(9)]

FACES = {
    'neutral': dict(up=52, low=-58, tilt=-6, brow=2, browtilt=12, smile=.25, ear=(0, 0, 0)),
    'alert': dict(up=74, low=-70, iris=.9, brow=16, browtilt=4, jaw=3, smile=0, ear=(-14, -8, 0), flop=12, look=(.12, .1)),
    'sly': dict(upL=20, upR=30, low=-26, tilt=8, look=(-.4, .06), browL=-8, browR=16, browtilt=-10, smile=1.0, ear=(4, 6, 0)),
    'afraid': dict(up=80, low=-74, iris=.66, pupil=.8, tilt=-12, brow=16, browtilt=26, jaw=13, smile=-.8, ear=(50, 26, 0), flop=110),
    'delighted': dict(up=80, low=-34, iris=1.12, pupil=1.1, brow=18, browbend=8, browtilt=6, jaw=20, smile=1.0, ear=(-12, -10, 0), flop=12, puff=1),
    'straining': dict(up=0, low=-3, tilt=12, ltilt=0, brow=-16, browtilt=-18, jaw=6, smile=-.5, ear=(24, 14, 0), puff=1.3, tonguetip=1),
}


def head(M, face):
    f = {**FACE, 'flop': 78, 'tonguetip': 0, **face}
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
            return MOUTH
        if r <= 2:
            return CREAMF if k <= 3 else GREY
        if r == 3:
            return CREAMF if k <= 2 else GREY
        return CREAMF if k <= 1 else GREY
    s = M.grid(P, 'head', col, True, FUR, flip=True, soft=.6)
    M.cap(s.row(0), bend(H + A(0, -.262, -.040)), 'head', lambda i: CREAMF if min(i, 13 - i) <= 4 else GREY, FUR, soft=.6)
    M.cap(s.row(-1), H + A(0, .20, .04), 'head', GREY_D, FUR, flip=True)
    M.ball(H + A(0, -.268, -.022 + f['nose'] * .01), (.026, .022, .020), 'head', PINK_D, n=7, rows=4, soft=.9)
    jaw(M, H + A(0, -.09, -.105), [(-.01, .055, .012, 0), (.05, .045, .018, .004), (.10, .032, .014, .010), (.125, .017, .006, .014)], f['jaw'] - 3, CREAMF, MOUTH, TONGUE, .008, cols=5)
    if f['tonguetip']:
        M.ball(H + A(.036, -.232, -.108), (.016, .024, .010), 'head', TONGUE, n=6, rows=3, soft=.8)
    # the two front teeth, always out
    for sd in (1, -1):
        M.box(H + A(sd * .0095, -.238, -.102 + .012), (.017, .012, .036), 'head', TOOTH, mat=EYE, taper=1.0)
    for sd in (1, -1):
        u = lambda c: c if sd > 0 else n - c
        up = .8 * sm
        M.line(s, [(u(.35), .55), (u(1.0), .95), (u(1.35 + up * .1), 1.45), (u(1.55 + up * .45), 1.95), (u(1.7 + up * .95), 2.35)], .13, '#6b3a35', .003, aspect=1.4)
        # blush, and whiskers
        for i, (dz, a) in enumerate(((.010, 16), (-.006, 0), (-.020, -16))):
            o = bend(H + A(sd * .062, -.225, -.052 + dz))
            d = unit(A(sd * 1, .22, math.tan(rad(a)) - .06 * puff))
            v = [M.vert(o + A(0, 0, .0035), 'head'), M.vert(o - A(0, 0, .0035), 'head'), M.vert(o + d * .15, 'head')]
            M.tri(*v, '#fff4e2', CLOTH, 0)
        eye(M, sd, H + A(sd * .096, -.128, .022), (sd * .50, -1, .10), (.063, .076, .046), f, GREY, ('#3b2320', '#8a5436'), brow='#6d5046', slant=0,
            lash_tip=.1, lash_w=9, brow_beta=96, brow_out=1.16, brow_thick=.010, brow_len=(-34, 40), iris_r=68, pupil_r=40, white='#fffaf0', lash='#3a2524')
    hood(M, f)
    for sd, b, t in ((1, 'earL', 'tipL'), (-1, 'earR', 'tipR')):
        o = RIG.at(b) - A(sd * .02, 0, .05)
        rows = [(0, .080, 0), (.055, .125, 0), (.12, .148, .0), (.16, .146, .0), (.205, .125, .0), (.25, .080, .004)]
        ear(M, sd, o, (sd * .48, .05, 1), (sd * .22, -1, .1), rows, [{b: 1}, {b: 1}, {b: .9, t: .1}, {b: .3, t: .7}, {t: 1}, {t: 1}],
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
    for y, w, u, d in ((-.085, .190, .185, .185), (-.108, .212, .212, .205), (-.085, .232, .232, .212), (.02, .252, .248, .205), (.12, .222, .220, .175), (.195, .135, .140, .115)):
        c = np.cos(th)
        q = np.stack([np.sin(th) * w, np.full(n, y) + .055 * (c > 0) * c, .02 - c * np.where(c > 0, d, u)], 1)
        q[:, 1] -= .030 * np.clip(-c, 0, 1) ** 2 * (y < 0)
        P.append(q + H)
    P = np.array(P)
    s = M.grid(P, 'head', lambda r, c: GOLD_D if r == 0 else (GOLD_L if r == 1 else GOLD), True, CLOTH, flip=True, soft=.5)
    M.cap(s.row(-1), H + A(0, .275, -.015), 'head', GOLD_D, CLOTH, flip=True)
    M.stitches(s, (.5, 2.35), (13.5, 2.35), 26, THREAD, .06, aspect=1)
    M.patch(s, (9.6, 3.35), .95, TEAL, 12, aspect=1.0)


def make(face='neutral', curl=(.3, .3), wind=(0, 0, 0), keys=True, hold=None, face_extra=None):
    M = Model(RIG)
    f = dict(FACES[face]) if isinstance(face, str) else dict(face)
    f.update(face_extra or {})
    n = 12
    rows = [(.175, .095, .08, .09), (.215, .122, .105, .112), (.27, .126, .112, .110), (.33, .112, .100, .098), (.385, .100, .088, .086), (.445, .085, .072, .072), (.50, .062, .055, .055)]
    W = ['hips', 'hips', {'hips': .6, 'spine': .4}, {'spine': .7, 'chest': .3}, {'spine': .1, 'chest': .9}, 'chest', {'chest': .4, 'neck': .6}]
    skip = {(r, c) for r in (3, 4) for c in (2, 3, 8, 9)}
    body = M.grid(rings(rows, n), W, lambda r, c: INK_D if r < 1 else INK, True, CLOTH, skip=skip)
    la, lb = leg_loops(M, body, n, .165, 0)
    for s, sg, loop in (('L', 1, la), ('R', -1, lb)):
        a, b, c = (RIG.at(k) for k in LEG[s])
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
        a, b, c = (RIG.at(k) for k in ARM[s])
        u, v, w = ARM[s]
        d = unit(c - b)
        M.tube([a, lerp(a, b, .4), b, lerp(b, c, .45), lerp(b, c, .85), lerp(b, c, .87), c], [0, .046, .042, .046, .052, .028, .022],
               [{}, {u: .8, 'chest': .2}, {u: .5, v: .5}, v, v, v, {v: .5, w: .5}], [INK, INK, INK, CREAM, INK_D, GREY], first=loop, up=(0, -1, 0), tip=.004, mat=CLOTH)
        paw(M, sg, c, d, (-sg * .8, 0, -.4), w, PINK, curl[i], .74)
        if hold:
            hold(M, sg, c, d)
    # belt, with its picks in a row
    bw = {'hips': .6, 'spine': .4}
    M.grid(rings([(.305, .121, .108, .106), (.300, .130, .117, .115), (.268, .134, .121, .118), (.262, .127, .114, .111)], n), bw, LEATHER, True, CLOTH, flip=True, soft=.2)
    M.disc((0, -.116, .284), .030, 9, bw, BRASS, hole='#3a2418')
    for x, h, c in ((.045, .070, '#cfd3da'), (.066, .055, BRASS), (.086, .078, '#cfd3da'), (-.05, .060, '#cfd3da'), (-.072, .074, BRASS)):
        y = -math.sqrt(max(0, 1 - (x / .132) ** 2)) * .121
        M.box((x, y, .285 + h * .28), (.010, .008, h), bw, c, rz(math.degrees(math.atan2(x, .12))), METAL, taper=.6)
        M.box((x, y, .285 + h * .78), (.022, .008, .012), bw, c, rz(math.degrees(math.atan2(x, .12))), METAL)
    tail_(M, keys)
    head(M, f)
    cape(M, wind)
    M.face = {**FACE, 'flop': 78, **f}
    return M


def tail_(M, keys):
    p = [RIG.at(b) for b in TAIL]
    path = [p[0] - A(0, .02, 0)] + p[1:] + [p[-1] + A(0, .09, 0)]
    M.tube(path, [.026, .024, .021, .0185, .0165, .015, .013, .012, .010, .008], [TAIL[0]] + [{TAIL[i - 1]: .5, TAIL[i]: .5} for i in range(1, 9)] + [TAIL[8]], PINK, n=5, tip=.012, soft=.7)
    if keys:
        c = RIG.at('keys')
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
    o = [(w('hips', (0, 0, .22)), w('chest', (0, 0, .40)), .122 + m, .095 + m), (w('chest', (.05, 0, .425)), w('chest', (-.05, 0, .425)), .055 + m, .055 + m)]
    for s in 'LR':
        o += [(w('arm' + s), w('fore' + s), .046 + m, .044 + m), (w('fore' + s), w('hand' + s), .046 + m, .046 + m), (w('thigh' + s), w('shin' + s), .055 + m, .045 + m)]
    o += [(w('tail0'), w('tail1'), .03 + m, .02 + m)]
    return o


def cape(M, wind):
    """So long that it has to be watched on stairs."""
    C, R = 13, 6
    a = np.radians(np.linspace(-138, 138, C))
    P = []
    for r in range(R):
        t = r / (R - 1)
        k = .098 + .165 * t ** .8
        P.append([A(math.sin(x) * k * 1.06, math.cos(x) * k, .495 - .375 * t + (.05 * (1 - math.cos(x)) - .03 * math.cos(x)) * t) for x in a])
    P = np.array(P)

    def post(q, pose):
        pin = np.zeros((R, C), bool)
        pin[0] = True
        return hang(q, P, pin, balls(pose), wind, steps=110, stiff=.9, bend=.25)
    g = strip(M, P, 'chest', lambda r, c: GOLD_D if r == 0 else GOLD, GOLD_D, post)
    M.stitches(g, (.3, 4.7), (11.7, 4.7), 22, THREAD, .075, aspect=1.3)
    M.keyhole(g, (6, 2.75), 2.5, CREAM, aspect=1.3)
    M.patch(g, (9.3, 3.5), 1.2, PLUM, 14, aspect=1.3)


TAIL_REST = [(0, .10, .19), (.05, .25, .08), (.18, .31, .06), (.34, .25, .16), (.42, .17, .34), (.40, .14, .52), (.31, .15, .58)]


def finish_pose(p, M_face, tail=TAIL_REST, keys=None):
    """Tail, keys hanging straight down, and the ear that will not stay up."""
    p.chain(TAIL, tail)
    p._one('keys', np.eye(3) if keys is None else keys)
    return p


def flop(f, L=0):
    """The pocket for the right ear was cut too long, so it folds over."""
    a = f.get('flop', 78)
    return dict(tipR=(a, 0, 0), tipL=(a * .1 + L, 0, 0))


def stand(face='neutral'):
    f = {**FACES[face]}
    e = f.get('ear', (0, 0, 0))
    p = Pose(RIG, earL=(e[0], e[1], e[2]), earR=(e[0], -e[1], -e[2]), **flop(f))
    for s, sg in (('L', 1), ('R', -1)):
        p.reach(ARM[s], (sg * .165, -.045, .27), (sg, .5, 0), None)
    return finish_pose(p, f)


def P(face, at=(0, 0, 0), turn=(0, 0, 0), ear=None, fl=None, **rots):
    f = {**FACES[face]}
    e = ear or f.get('ear', (0, 0, 0))
    if fl is not None:
        f['flop'] = fl
    return Pose(RIG, at=at, turn=turn, **{**dict(earL=e, earR=(e[0], -e[1], -e[2])), **flop(f), **rots})


def pose(name):
    from props import wall, rope, padlock, pick, clutch
    if name == 'idle':
        # counts its keys again, to be sure
        p = P('neutral', hips=(0, 0, -6), chest=(4, 0, 6), head=(10, -8, 10))
        p.reach(LEG['R'], (-.045, -.045, .042), (0, -1, 0), euler(0, 0, 10), rest_bend=(0, -1, 0))
        p.reach(ARM['L'], (.045, -.165, .40), (1, .3, -.4), p.paw('L', (-.6, -.3, .7), (-.3, .8, 0)))
        p.reach(ARM['R'], (-.045, -.165, .405), (-1, .3, -.4), p.paw('R', (.6, -.3, .7), (.3, .8, 0)))
        return make('neutral', curl=(.55, .55), face_extra=dict(look=(.2, -.12), up=46)), finish_pose(p, None), -20, []
    if name == 'sneak':
        # keys hugged tight, so that they cannot ring
        p = P('alert', at=(0, 0, .02), hips=(10, 0, 0), chest=(8, 0, 0), head=(-14, 0, 26), fl=30)
        p.reach(LEG['L'], (.055, -.13, .065), (0, -1, 0), euler(30, 0, 0), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.055, .07, .085), (0, -1, 0), euler(50, 0, 0), rest_bend=(0, -1, 0))
        p.reach(ARM['L'], (.055, -.185, .37), (1, .3, -.4), p.paw('L', (-.8, -.3, .3), (0, 1, 0)))
        p.reach(ARM['R'], (-.055, -.185, .33), (-1, .3, -.4), p.paw('R', (.8, -.3, .3), (0, 1, 0)))
        finish_pose(p, None, [(0, .10, .19), (.0, .22, .12), (.02, .36, .20), (.02, .42, .40), (.0, .50, .56), (.0, .62, .60)])
        return make('alert', curl=(.6, .6), keys=False, hold=clutch, face_extra=dict(look=(.45, 0))), p, -50, []
    if name == 'run':
        p = P('afraid', at=(0, 0, .09), hips=(26, 0, 0), chest=(10, 0, 0), head=(-34, 0, 0), ear=(56, 10, 0), fl=60)
        p.reach(LEG['L'], (.06, -.17, .19), (0, -1, .3), euler(-20, 0, 0), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.06, .17, .20), (0, -1, 0), euler(75, 0, 0), rest_bend=(0, -1, 0))
        p.reach(ARM['L'], (.15, -.31, .50), (.8, .3, -.6), p.paw('L', (.1, -1, .5), (0, -.3, -1)))
        p.reach(ARM['R'], (-.15, -.30, .54), (-.8, .3, -.6), p.paw('R', (-.1, -1, .5), (0, -.3, -1)))
        finish_pose(p, None, [(0, .10, .19), (0, .28, .24), (.02, .46, .36), (.0, .66, .38), (.0, .86, .46)], euler(62, 0, 14))
        return make('afraid', curl=(.05, .05), wind=(0, 26, 8)), p, -62, []
    if name == 'climb':
        p = P('straining', at=(0, .0, .46), hips=(4, 0, 0), chest=(-2, 0, 0), head=(-20, 10, 8), fl=70)
        p.reach(ARM['L'], (.018, -.225, 1.02), (1, .2, -.2), p.paw('L', (-.9, -.25, .3), (-.2, 1, 0)))
        p.reach(ARM['R'], (-.018, -.225, .90), (-1, .2, -.4), p.paw('R', (.9, -.25, .3), (.2, 1, 0)))
        p.reach(LEG['L'], (.035, -.205, .52), (1, -.4, .3), euler(-20, 0, -46), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.035, -.205, .44), (-1, -.4, .3), euler(-20, 0, 46), rest_bend=(0, -1, 0))
        finish_pose(p, None, [(0, .10, .19), (.05, .24, .08), (.14, .28, -.02), (.26, .24, -.04), (.34, .16, .10), (.30, .12, .26)])
        return make('straining', curl=(.95, .95)), p, -38, [rope((0, -.27, 1.75), (0, -.27, .02), .017)]
    if name == 'own':
        # brave when it counts: listening to a lock as big as itself, tongue out
        p = P('straining', at=(.0, .08, -.095), hips=(6, 0, 0), chest=(10, 0, 0), head=(2, 15, -14), ear=(-14, -6, 0), fl=24)
        p.reach(LEG['L'], (.175, -.17, .042), (.6, -1, .5), euler(-24, 0, 26), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.175, -.17, .042), (-.6, -1, .5), euler(-24, 0, -26), rest_bend=(0, -1, 0))
        p.reach(ARM['L'], (.135, -.245, .245), (1, .3, .3), p.paw('L', (-.62, -.8, -.1), (-.6, .6, 0)))
        p.reach(ARM['R'], (-.135, -.22, .30), (-1, .3, .3), p.paw('R', (.55, -.5, .2), (.3, .6, -.6)))
        finish_pose(p, None, [(0, .10, .19), (.04, .26, .10), (.18, .32, .10), (.30, .26, .26), (.34, .20, .46), (.26, .18, .56)])
        return make('straining', curl=(.55, .3), hold=pick, face_extra=dict(upL=46, upR=6, low=-40, iris=.95, look=(.25, -.45), browL=14, browR=-8, tonguetip=1, jaw=6)), p, -34, [padlock((0, -.235, .15))]
