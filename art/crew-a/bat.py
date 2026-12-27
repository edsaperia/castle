"""The bat: the shadow. A plum with a ruff, ears like two sails, and a cloak that turns out to be its wings."""
import math
import numpy as np
from crewkit import *
from guild import *

NAME, TITLE, TALL = 'bat', 'The Bat', 1.12
HEAD, HEADW, ZOOM = 1.02, .92, 1.12
FURC, FURC_D, FURC_L, RUFF = '#8b6285', '#6e4b6b', '#c9a5ba', '#f6e8ee'
SKIN, SKIN_D = '#d79db5', '#b97a98'
WING, WING_IN, BONE = '#8549a0', '#a765b8', '#4f2d60'
MASK = '#241932'

H = A(0, -.01, .895)
RIG = Rig({
    'root': (None, (0, 0, .30)), 'hips': ('root', (0, 0, .30)), 'spine': ('hips', (0, 0, .40)), 'chest': ('spine', (0, 0, .52)),
    'neck': ('chest', (0, 0, .66)), 'head': ('neck', (0, 0, .71)),
    'earL': ('head', (.125, .03, 1.03)), 'tipL': ('earL', (.21, .03, 1.24)), 'earR': ('head', (-.125, .03, 1.03)), 'tipR': ('earR', (-.21, .03, 1.24)),
    'armL': ('chest', (.13, .01, .60)), 'foreL': ('armL', (.27, .03, .49)), 'handL': ('foreL', (.36, -.03, .34)),
    'armR': ('chest', (-.13, .01, .60)), 'foreR': ('armR', (-.27, .03, .49)), 'handR': ('foreR', (-.36, -.03, .34)),
    'thighL': ('hips', (.075, 0, .27)), 'shinL': ('thighL', (.08, -.012, .16)), 'footL': ('shinL', (.08, .01, .045)),
    'thighR': ('hips', (-.075, 0, .27)), 'shinR': ('thighR', (-.08, -.012, .16)), 'footR': ('shinR', (-.08, .01, .045)),
})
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


def head(M, face):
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
    for x, a, L in ((-.028, -26, .06), (.004, 4, .085), (.034, 30, .055)):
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
    lips(M, skull, H, bend, -.11, -.092, .034 * sm, .034 * sm, 76, '#3a1f30', .0036, dip=-.003)
    if f['teeth']:
        gritted(M, skull, H, bend, -.11, -.094, 66, .034, 1.09)
    # the mask: a strip of dark felt over the eyes, winged at the temples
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
    M.grid(bend(rows + H), 'head', MASK, False, CLOTH, flip=False, soft=.5)
    for sd in (1, -1):
        eye(M, sd, H + A(sd * .092, -.140, .030), (sd * .48, -1, .10), (.064, .072, .042), f, '#6b4a86', ('#e9ef8d', '#b9c94c'), brow='#c9a3bd', slant=5,
            lash_tip=.2, lash_w=9, brow_beta=100, brow_out=1.24, brow_thick=.012, brow_len=(-40, 46), iris_r=62, pupil_r=36, white='#fbf7e6', lash='#170e20', skin_at=(skull, H))
    # ears like sails
    for sd, b, t in ((1, 'earL', 'tipL'), (-1, 'earR', 'tipR')):
        o = RIG.at(b) - A(sd * .02, 0, .06)
        rows = [(0, .085, 0), (.07, .125, 0), (.15, .135, .004), (.24, .108, .012), (.32, .062, .024), (.37, .022, .034)]
        ear(M, sd, o, (sd * .42, .02, 1), (sd * .25, -1, .05), rows, [{b: 1}, {b: 1}, {b: .8, t: .2}, {b: .3, t: .7}, {t: 1}, {t: 1}], FURC_D, SKIN, rim=FURC, dish=.8, soft=.5, wide=.6)
        g = M.S[-1]
        for r in (1.0, 1.9, 2.8, 3.6):      # the ribs a bat's ear has
            M.line(g, [(3.75, r + .12), (4.5, r - .1), (5.25, r + .12)], .10, SKIN_D, .003, aspect=.8)
    return s


def make(face='neutral', curl=(.4, .4), wind=(0, 0, 0), hold=None, face_extra=None, feet=0.):
    M = Model(RIG)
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
        paw(M, sg, c, d, (-sg * .8, 0, -.4), w, FURC_D, curl[i], .80, fingers=2, claw='#2a1a2c')
        if hold:
            hold(M, sg, c, d)
    # a harness, crossed on the chest
    for sd in (1, -1):
        M.line(body, [(6 - sd * 6 + sd * x if sd > 0 else 12 - x, y) for x, y in ((2.6, 5.2), (1.6, 4.3), (.6, 3.4), (-.6, 2.5), (-1.9, 1.7))], .42, LEATHER, .006, aspect=1.0, taper=False)
    M.disc((0, -.166, .474), .042, 10, {'spine': .5, 'chest': .5}, BRASS, hole='#3a2418')
    M.grid(rings([(.352, .188, .168, .160), (.348, .197, .177, .168), (.316, .186, .164, .162), (.312, .176, .155, .154)], n), {'hips': .8, 'spine': .2}, LEATHER_D, True, CLOTH, flip=True, soft=.2)
    M.box((.07, -.156, .332), (.052, .012, .046), {'hips': .8, 'spine': .2}, '#cfd3da', rz(24), METAL)
    M.box((.07, -.161, .332), (.032, .012, .026), {'hips': .8, 'spine': .2}, LEATHER_D, rz(24), CLOTH)
    ruff(M)
    head(M, f)
    wings(M, wind)
    capelet(M, wind)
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


NC, NR = 9, 5       # a wing: columns from the spine to its front edge, rows from the arm to the hem


def wings(M, wind):
    """Each wing is one sheet from the spine to the leading finger. The pose says how it is held:
    pose.wings[side] = ('cloak', how far open 0-1, sway) or ('spread', tips: four finger tips in the world, ankle)."""
    rest = np.zeros((NR, NC, 3))
    for r in range(NR):
        for c in range(NC):
            a = rad(c / (NC - 1) * 150)
            k = .12 + .16 * r / (NR - 1)
            rest[r, c] = (math.sin(a) * k, math.cos(a) * k, .66 - .5 * r / (NR - 1))
    for s, sg in (('L', 1), ('R', -1)):
        R = rest * A(sg, 1, 1)
        g = M.grid(R, 'chest', lambda r, c: WING, False, CLOTH, flip=sg < 0, soft=.35)
        g2 = M.grid(R, 'chest', lambda r, c: WING_IN, False, CLOTH, flip=sg > 0, soft=.35)
        for c in (2, 4, 6, 8):
            for q in (g, g2):
                x = min(c, 7.93)
                M.line(q, [(x, .02), (x, 1), (x, 2), (x, 3), (x, 3.96)], .16, BONE, .003, taper=True)
        if sg > 0:
            M.patch(g, (4.95, 2.35), .95, GOLD, 10, aspect=1.3)
            M.patch(g2, (4.95, 2.35), .95, GOLD, 10, aspect=1.3)
        else:
            M.patch(g, (3.0, 2.75), 1.0, BRICK, -12, aspect=1.3)
            M.patch(g2, (3.0, 2.75), 1.0, BRICK, -12, aspect=1.3)

        # the claw of the wing's thumb, standing up at the shoulder
        t = M.tube(np.array([(sg * .2, 0, .66), (sg * .21, 0, .72), (sg * .20, -.01, .77)]), [.020, .016, .009], 'chest', [BONE, '#f0dfd0'], n=5, tip=.03, soft=.4)
        claw = [i for r in t.idx for i in r] + [int(t.idx.max()) + 1]
        rest_claw = np.array([M.V[i] for i in claw])

        def post(out, pose, s=s, sg=sg, g=g, g2=g2, claw=claw, rest_claw=rest_claw):
            kind = getattr(pose, 'wings', {}).get(s, ('cloak', .25, (0, 0, 0)))
            q = np.zeros((NR, NC, 3))
            w = pose.where
            Rc, _ = pose.solve()['chest']
            up = Rc @ A(0, 0, 1)
            nape = w('chest', (0, .125, .645))
            sh = w('arm' + s) + up * .055
            el = w('fore' + s) + up * .03
            wr = w('hand' + s)
            if kind[0] == 'cloak':
                op, sway = kind[1], A(*kind[2])
                top = curve([nape, w('arm' + s) + Rc @ A(sg * .02, .07, .055), sh + Rc @ A(sg * .05, -.0, .0), lerp(sh, wr, .55) + Rc @ A(sg * .06, -.045, .045), wr + Rc @ A(0, -.03, .035)], NC)
                base = w('root')
                Rr = pose.turn
                for c in range(NC):
                    a = rad(-3 + c / (NC - 1) * (175 - 75 * op))
                    ridge = 1.0 if c % 2 == 0 else .90
                    hem = base + Rr @ A(sg * (math.sin(a) * .325 * ridge + .004), math.cos(a) * .30 * ridge, -.30 + .060 + (.105 if c % 2 else 0) + .02 * (1 - math.cos(a)) + (.06 if c == 0 else 0)) + sway
                    for r in range(NR):
                        t = r / (NR - 1)
                        b = top[c] * (1 - t) + hem * t
                        out_ = Rr @ A(sg * math.sin(a), math.cos(a), 0)
                        q[r, c] = b + out_ * (.055 * math.sin(math.pi * t) * ridge)
                q = push(q, [(w('arm' + s), w('fore' + s), .075, .068), (w('fore' + s), w('hand' + s), .066, .045)])
            else:
                tips, ankle = [A(*x) for x in kind[1]], A(*kind[2])
                pc = [nape, lerp(nape, sh, .7), lerp(sh, el, .5), el, lerp(el, wr, .6), wr, wr, wr, wr]
                hem = [ankle, None, tips[0], None, tips[1], None, tips[2], None, tips[3]]
                for c in range(1, NC, 2):
                    m = (hem[c - 1] + hem[c + 1]) / 2
                    hem[c] = lerp(m, wr if c > 2 else lerp(sh, el, .5), .20)
                bow = A(*kind[3]) if len(kind) > 3 else A(0, .05, 0)
                for c in range(NC):
                    for r in range(NR):
                        t = r / (NR - 1)
                        q[r, c] = lerp(pc[c], hem[c], t) + bow * math.sin(math.pi * t) * (1.0 if c % 2 == 0 else 1.7)
                    if c >= 5:
                        q[0, c] = wr + unit(hem[c] - wr) * .012
            # it sits where the wing turns
            k = q[0, 3] if kind[0] == 'cloak' else wr
            u = pose.turn @ A(sg * .25, .1, 1) if kind[0] == 'cloak' else A(sg * .2, -.5, .9)
            if kind[0] == 'cloak':
                rest_claw = rest_claw * 0 + A(sg * .2, 0, .67)      # folded away in the ruff
            out[claw] = (rest_claw - A(sg * .2, 0, .67)) @ turn_to(A(0, 0, 1), unit(u)).T + k
            out[g.idx] = q
            n = np.cross(np.gradient(q, axis=1), np.gradient(q, axis=0))
            n /= np.linalg.norm(n, axis=2)[..., None] + 1e-9
            out[g2.idx] = q - n * .005 * sg
        M.posts.append(post)


def capelet(M, wind):
    """What makes the entrance: a short cape with a tall collar, the guild's keyhole on the back."""
    C, R = 11, 4
    a = np.radians(np.linspace(-100, 100, C))
    P = []
    for r in range(R):
        t = r / (R - 1)
        k = .150 + .135 * t ** .9
        P.append([A(math.sin(x) * k * 1.05, math.cos(x) * k * .98, .70 - .215 * t - .05 * math.cos(x) * t) for x in a])
    P = np.array(P)

    def post(q, pose):
        return q
    W = lambda r, c: 'chest'
    g = strip(M, P, 'chest', lambda r, c: PLUM if r < R - 2 else PLUM, PLUM_D, post)
    M.keyhole(g, (5, 1.72), 1.75, CREAM, aspect=1.35)
    M.stitches(g, (.3, 2.78), (9.7, 2.78), 17, THREAD, .07, aspect=1.35)
    # the collar
    a = np.radians(np.linspace(-112, 112, 9))
    P = []
    for t, k, z in ((0, .125, .665), (.5, .185, .745), (1, .245, .835)):
        P.append([A(math.sin(x) * k * 1.12, math.cos(x) * k * .90, z + t * .05 * (math.sin(x) ** 2) - t * .10 * max(0, -math.cos(x)) * 2) for x in a])
    P = np.array(P)
    M.grid(P, {'chest': .6, 'neck': .4}, PLUM_L, False, CLOTH, flip=True, soft=.4)
    M.grid(P + A(0, .006, 0) * 1, {'chest': .6, 'neck': .4}, PLUM_D, False, CLOTH, flip=False, soft=.4)


def ears(f):
    x, y, z = f.get('ear', (0, 0, 0))
    t = f.get('tip', 0)
    return dict(earL=(x, y, z), earR=(x, -y, -z), tipL=(t, 0, 0), tipR=(t, 0, 0))


def stand(face='neutral'):
    p = Pose(RIG, footL=(0, 0, -16), footR=(0, 0, 16), hips=(0, -5, 0), chest=(-3, 2, 6), head=(0, 7, -4), **ears(FACES[face]))
    p.reach(LEG['L'], (.105, -.045, .055), (-.5, -1, 0), euler(8, 0, -26), rest_bend=(0, -1, 0))
    p.reach(LEG['R'], (-.075, .01, .045), (0, -1, 0), euler(0, 0, 20), rest_bend=(0, -1, 0))
    for s, sg in (('L', 1), ('R', -1)):
        p.reach(ARM[s], (sg * .085, -.205, .565), (sg, .1, -.6), euler(0, 0, 0) if False else None)
    p.wings = {'L': ('cloak', .42, (.05, .02, -.03)), 'R': ('cloak', .24, (0, 0, .02))}
    return p


def P(face, at=(0, 0, 0), turn=(0, 0, 0), wings=None, ear=None, **rots):
    f = {**FACES[face], **({'ear': ear} if ear else {})}
    p = Pose(RIG, at=at, turn=turn, **{**ears(f), **rots})
    p.wings = wings or {'L': ('cloak', .3, (0, 0, 0)), 'R': ('cloak', .3, (0, 0, 0))}
    return p


def pose(name):
    from props import wall, beam
    if name == 'idle':
        # waits to be looked at: one wing swept back, a paw on the clasp
        p = P('sly', turn=(0, 0, 0), chest=(-6, 0, 6), head=(-6, 8, 14), footL=(0, 0, 14), footR=(0, 0, 16), wings={'L': ('cloak', .62, (.10, .05, .02)), 'R': ('cloak', .12, (0, 0, 0))})
        p.reach(ARM['L'], (.33, -.10, .56), (.5, .6, -.6), p.paw('L', (.7, -.5, .45), (0, -.4, 1)))
        p.reach(ARM['R'], (-.05, -.215, .55), (-1, .1, -.6), p.paw('R', (.75, -.1, .5), (0, 1, 0)))
        return make('sly', curl=(.15, .5)), p, -18, []
    if name == 'sneak':
        # behind its own wing, on tiptoe
        p = P('alert', at=(0, .02, -.02), hips=(14, 0, 0), chest=(6, 0, -8), head=(-14, 0, 14), wings={'L': ('cloak', .05, (0, -.05, 0)), 'R': ('cloak', .55, (-.05, .10, 0))})
        p.reach(ARM['L'], (-.06, -.310, .725), (1, -.35, .1), p.paw('L', (-1, 0, .1), (0, 1, 0)))
        p.reach(ARM['R'], (-.33, .06, .48), (-.6, .8, 0), p.paw('R', (-.8, .1, -.5), (0, .3, -1)))
        p.reach(LEG['L'], (.085, -.15, .075), (0, -1, 0), euler(28, 0, 6), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.075, .10, .095), (0, -1, 0), euler(48, 0, -6), rest_bend=(0, -1, 0))
        return make('alert', curl=(.45, .1), face_extra=dict(look=(-.35, 0), up=56, jaw=0, smile=.3)), p, -34, []
    if name == 'run':
        # all elbows, until the air takes it
        p = P('delighted', at=(0, 0, .20), hips=(30, 0, 0), chest=(10, 0, 0), head=(-34, 0, 0), ear=(30, 10, 0))
        p.reach(LEG['L'], (.09, .16, .40), (0, -1, 0), euler(80, 0, 0), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.09, -.10, .22), (0, -1, 0), euler(10, 0, 0), rest_bend=(0, -1, 0))
        for s, sg in (('L', 1), ('R', -1)):
            p.reach(ARM[s], (sg * .37, -.17, 1.0), (sg * .6, .5, -.5), p.paw(s, (sg * .6, -.5, .4), (0, -.6, -1)))
        w = lambda sg: ('spread', [(sg * .42, .42, .46), (sg * .72, .40, .60), (sg * .98, .22, .86), (sg * 1.02, -.10, 1.22)], (sg * .06, .34, .42), (0, .03, .07))
        p.wings = {'L': w(1), 'R': w(-1)}
        return make('delighted', curl=(.2, .2), face_extra=dict(up=70, low=-40, iris=1.05)), p, -30, []
    if name == 'climb':
        # flat against the stone, hooked on by its thumbs
        p = P('straining', at=(0, -.02, .42), hips=(2, 0, 0), chest=(-4, 4, 0), head=(-10, 10, -52), ear=(30, 20, 0))
        p.reach(ARM['L'], (.36, -.215, 1.20), (.6, .3, -.8), p.paw('L', (.3, 0, 1), (0, -1, 0)))
        p.reach(ARM['R'], (-.38, -.215, 1.00), (-.6, .3, -.8), p.paw('R', (-.5, 0, 1), (0, -1, 0)))
        p.reach(LEG['L'], (.17, -.19, .50), (.9, -.4, .2), euler(-70, 0, 14), rest_bend=(0, -1, 0))
        p.reach(LEG['R'], (-.14, -.19, .38), (-.9, -.4, 0), euler(-70, 0, -14), rest_bend=(0, -1, 0))
        p.wings = {'L': ('spread', [(.30, -.10, .46), (.56, -.16, .58), (.72, -.20, .86), (.66, -.22, 1.24)], (.06, .16, .44), (0, .08, 0)),
                   'R': ('spread', [(-.28, -.10, .32), (-.54, -.16, .36), (-.74, -.20, .60), (-.72, -.22, .98)], (-.06, .16, .40), (0, .08, 0))}
        return make('straining', curl=(.55, .55), face_extra=dict(up=20, low=-20)), p, 158, [wall(-.27, 1.7, 1.75)]
    if name == 'own':
        # at home: upside down, wrapped up, and pleased about it
        p = P('sly', at=(0, 0, 1.25), turn=(0, 180, 0), head=(-10, 0, 0), ear=(-8, -8, 0), wings={'L': ('cloak', -.06, (0, 0, 0)), 'R': ('cloak', .10, (0, 0, 0))})
        for s, sg in (('L', 1), ('R', -1)):
            p.reach(ARM[s], (-sg * .05, -.215, 1.31), (-sg, .1, .5), p.paw(s, (sg * .6, 0, -.7), (0, 1, 0)))
            p.reach(LEG[s], (-sg * .07, 0, 1.755), (0, -1, 0), None, rest_bend=(0, -1, 0))
        return make('sly', curl=(.5, .5), face_extra=dict(upL=34, upR=34)), p, -24, [beam(1.86)]
