"""Dog's wardrobe: the brawler, after the drawing that Ed gave for her (2026-12-27): black and tan, low and broad, with a scowl; a red scarf
torn into a cape, one big studded shoulder, bandages round her forearms, a wide belt with a wider buckle, and knuckledusters hanging from it.
`make(F, step)` gives the shape's `make` for that outfit.
"""
import math
import numpy as np
from crewkit import *
import faces
import painted
import rogue as R
from rogue import *

OWN = ('#7a1218', '#d23a34', '#ff9a86')       # her red, as a cut stone
RED, RED_D, RED_L = '#9a322d', '#702322', '#b94c40'
HIDE, HIDE_L, EDGE = '#46282a', '#5a3432', '#b07a38'
BAND, BAND_D = '#cbbfa8', '#a89b84'
STUFFS.update({RED, RED_D, RED_L, HIDE, HIDE_L, EDGE, BAND, BAND_D})
FUR_ = dict(CHOC='#3b2b30', CHOC_D='#2c2025', CHOC_L='#4d383a', TAN='#c67f3c', TAN_L='#d8944a', GRIZ='#d59a58')
HEAD = 1.05
REST = dict(up=33, low=-46, tilt=2, browL=4, browR=11, browtilt=1, browbend=5, look=(.42, .04), smile=.32, skew=-.55)      # game for it, whatever it is
SKIN = dict(fur='#43313a', deep='#2c2025', light='#523c3d', tan='#d0822f', tan_l='#d99a52', lid='#33242b')
ROWS = [(.150, .146, .136, .146), (.220, .178, .164, .170), (.320, .176, .164, .160), (.420, .160, .150, .148), (.520, .154, .146, .142), (.620, .158, .146, .144), (.715, .160, .144, .146),
        (.790, .148, .130, .138), (.865, .118, .108, .116), (.925, .086, .080, .082)]
WEIGHTS = [{'hips': 1}, {'hips': 1}, {'hips': .8, 'belly': .2}, {'hips': .2, 'belly': .8}, {'belly': .55, 'spine': .45}, {'spine': .8, 'chest': .2}, {'spine': .35, 'chest': .65}, {'chest': 1}, {'chest': 1}, {'chest': .5, 'neck': .5}]
WAIST = {'hips': .35, 'belly': .65}


def make(F, step):
    F.FACES = faces.feelings(F, REST, sly=dict(skew=-.7))
    def made(face='neutral', curl=(.35, .35), face_extra=None, folds=None):
        M = Model(F.RIG0, folds)
        f = {**FACE, **(F.FACES[face] if isinstance(face, str) else face)}
        f.update(face_extra or {})
        G = Wardrobe(M, Body(ROWS, WEIGHTS, 0.), F.RIG0, OWN, 1.)
        kept = {k: getattr(F, k) for k in FUR_}
        for k, v in FUR_.items():
            setattr(F, k, v)
        try:
            body = trunk(F, M, step)
            limbs(F, M, G, step, body, curl)
            dress(F, M, G, step)
            if step == 4:
                G.hardened(lambda s: [(F.RIG0.at('shin' + s) + A(0, -.012, .024), {'thigh' + s: .5, 'shin' + s: .5}, .088)], None, [(.500, .080, .021), (.575, .080, .022)], .132)
            mid = A(0, -.010, .955 + .140 * HEAD)
            painted.dog(M, mid, HEAD, f, SKIN)
            ears(F, M)
            tail(F, M)
        finally:
            for k, v in kept.items():
                setattr(F, k, v)
        scarf(F, M, G, step)
        M.cape = None
        G.weather()
        for v in M.V:
            v[2] = F.tall(v[2])
        M.rig = F.RIG
        return M
    return made


def trunk(F, M, step):
    n = 16
    skip = {(r, c) for r in (6, 7) for c in (3, 4, 11, 12)}
    fur, tan = FUR_['CHOC'], FUR_['TAN']
    s = M.grid(rings(ROWS, n), WEIGHTS, lambda r, c: (tan if min(c, 15 - c) < 2 and r < 3 or r == 8 and min(c, 15 - c) < 3 else fur), True, FUR, skip=skip, soft=.5)
    M.cap(s.row(0), (0, 0, .105), 'hips', tan, FUR, flip=True)
    return s


def limbs(F, M, G, step, body, curl):
    rig = F.RIG0
    fur, dark, tan = FUR_['CHOC'], FUR_['CHOC_D'], FUR_['TAN']
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(body, 6, 8, 3, 5) if sg > 0 else M.hole(body, 6, 8, 11, 13)
        a, b, c = (rig.at(k) for k in F.ARM[s])
        u, v, hw = F.ARM[s]
        d = unit(c - b)
        # Bare arms, and thick ones.
        M.tube([a + A(sg * .01, 0, -.01), lerp(a, b, .38), b, lerp(b, c, .35), lerp(b, c, .75), c], [0, .074, .064, .066, .056, .046],
               [{}, {u: .75, 'chest': .25}, {u: .5, v: .5}, v, v, {v: .5, hw: .5}], [fur, fur, tan, tan, tan], first=loop, up=(0, -1, 0), tip=.004)
        F_paw(M, sg, c, d, hw, tan, curl[i], s)
        first, second = ByStep({1: (LINEN, SACK), 3: (BAND, BAND), 5: (BAND_D, BAND_D)})[step]
        G.wraps(b, c, .16, 1.02, .073, .057, v, first if sg > 0 else second, 5, seed=5 + sg)
        G.wraps(c, c + d * .10, .15, .75, .045, .047, hw, first if sg > 0 else second, 2, .72, seed=11 + sg)       # and round the knuckles
        if step == 5:
            for t in (.24, .50, .76):
                G.round(b, c, (t - .085, t + .085), (.086 - .016 * t, .082 - .016 * t), v, UMBER, n=9)
                G.round(b, c, (t + .055, t + .085), (.085 - .016 * t, .083 - .016 * t), v, IRON, n=9, mat=METAL)
            m = G.round(a, b, (.45, .75, 1.0), (.080, .078, .073), {u: .85, v: .15}, IRON_D, n=9)
            G.chain(m, 0, 2, across=2, down=4)
        a, b, c = (rig.at(k) for k in F.LEG[s])
        t, k, q = F.LEG[s]
        M.tube([a + A(sg * .004, 0, .02), lerp(a, b, .6), lerp(b, c, .2), lerp(b, c, .65), c], [(.086, .100), (.092, .104), (.074, .082), (.056, .060), .052], [{t: .85, 'hips': .15}, {t: .8, k: .2}, {t: .3, k: .7}, k, {k: .4, q: .6}],
               [fur, fur, tan, tan], n=9, base=True, soft=.5)
        if step == 1:
            G.wraps(b, c, .35, 1.0, .068, .060, k, SACK, 2, 1.06, seed=21 + sg)
        if step == 5:
            G.plates(b + A(0, -.012, .024), c, (sg * .1, -1, .1), .088, 2, {t: .5, k: .5}, {k: 1}, UMBER, lip=IRON, drop=.36, spread=62)
        o = A(c[0], 0, 0)
        M.tube([o + A(0, .05, .04), o + A(0, .01, .048), o + A(sg * .006, -.06, .042), o + A(sg * .012, -.115, .031)], [(.034, .036), (.060, .050), (.068, .042), (.056, .029)], q, tan, n=8, tip=.012, base=True, phase=math.pi / 8)
        for j in (-1, 0, 1):
            M.ball(o + A(sg * .012 + j * .039, -.125 + abs(j) * .010, .027), (.024, .031, .025), q, FUR_['TAN_L'], n=5, rows=3)


def F_paw(M, sg, c, d, w, col, curl, s):
    paw(M, sg, c, d, (-sg * .8, 0, -.4), w, col, curl, 1.16, flen=.85, claw='#241a1c', fbone=f'fing{s}')


def dress(F, M, G, step):
    def legs(z, a):
        k = .50 * float(np.clip((.38 - z) / .18, 0, 1))
        h = float(np.clip((.44 - z) / .10, 0, 1))
        x = math.sin(rad(a))
        return {b: v for b, v in {'belly': (1 - k) * (1 - h), 'hips': (1 - k) * h, 'thighL': k * (.5 + .5 * x), 'thighR': k * (.5 - .5 * x)}.items() if v > .02}
    if step == 1:
        s = vest(M, G, LINEN_D, .012)
        M.stitches(s, (1.1, .5), (2.2, 2.4), 6, ROPE, .10)
        G.band([(.450, .018), (.36, .030), (.275, .040)], SACK, -158, 158, 16, w=legs, ragged=.075, folds=.008, seed=9)
        for z in (.438, .418, .400):
            M.tube([G.B.at(z + .006 * math.sin(rad(a * 2 + z * 700)), a, .030) for a in range(-180, 181, 24)], [.0105] * 16, WAIST, ROPE, n=5, mat=CLOTH, soft=.3)
        G.tied(G.B.at(.420, 14, .036), {'hips': .5, 'belly': .5}, ROPE, .15, .026, (.25, -.97, 0))
    else:
        col = HIDE if step in (2, 3, 4) else SOOT
        s = vest(M, G, col, .014)
        edge = EDGE if step in (2, 3, 4) else IRON_D
        # Flaps of leather, one over the next, each to a corner.
        for a0, a1, low, o in ((-50, 6, .265, .036), (2, 54, .240, .044), (62, 118, .270, .036), (-118, -58, .270, .036), (124, 160, .285, .034), (-160, -124, .285, .034)):
            n = 3
            ang = np.linspace(a0, a1, n + 1)
            hang_ = [0, -.004, -.012, -.034] if a0 >= 0 else [-.034, -.012, -.004, 0]
            zs = (.450, .360, low + .02)
            P = [[G.B.at(z + (hang_[j] if r == 2 else 0), a, off + .010 * (r > 0)) for j, a in enumerate(ang)] for r, (z, off) in enumerate(zip(zs, (.018, o, o + .012)))]
            W = [[legs(z, a) for a in ang] for z in zs]
            M.grid(np.array(P), lambda r, c: W[r][c], col if step in (2, 3, 4) else UMBER, False, CLOTH, soft=.35, flip=True)
            way = [P[r][0] for r in range(3)] + P[2][1:] + [P[1][-1], P[0][-1]]
            M.tube(way, [.0065] * len(way), [W[r][0] for r in range(3)] + W[2][1:] + [W[1][-1], W[0][-1]], edge, n=4, mat=CLOTH, soft=.5)
            M.ball(lerp(P[1][1], P[2][1], .5) + unit(P[1][1] * A(1, 1, 0)) * .006, .012, W[2][1], edge, n=5, rows=3, mat=METAL)
        G.band([(.470, .026), (.462, .036), (.394, .038), (.386, .028)], BROWN if step in (2, 3, 4) else UMBER, -180, 180, 18, w=lambda z, a: WAIST, soft=.2)
        G.buckle(G.B.at(.428, 8, .048), .104, WAIST, (.12, -1, 0), EDGE if step in (2, 3, 4) else R.BRASS, gem=step == 5)
        for a, z in ((-64, .100), (74, .088)):
            G.pouch(G.B.at(.375, a, .040), z, {'hips': .6, 'belly': .4}, A(math.sin(rad(a)), -math.cos(rad(a)), 0), BROWN if step in (2, 3, 4) else UMBER, TAN if step in (2, 3, 4) else BROWN, deep=.5)
        # What she says hello with.
        c = G.B.at(.330, -34, .066)
        G.strap([G.B.at(.400, -34, .046), c + A(0, 0, .045)], .020, UMBER, WAIST, normal=A(-.55, -.83, 0))
        G.duster(c - A(0, 0, .015), .062, {'hips': .8, 'thighR': .2}, (-.55, -.83, .1), EDGE if step in (2, 3, 4) else IRON_L)
        line = [(.880, 120, .030), (.885, 84, .034), (.835, 50, .030), (.750, 22, .026), (.650, -10, .026), (.560, -40, .028), (.470, -68, .034)]
        G.strap([G.B.at(*p) for p in line], .040, BROWN if step in (2, 3, 4) else UMBER, lambda z: G.B.on(z), thick=.009)
        G.strap([G.B.at(*p) for p in ((.880, 120, .030), (.80, 170, .024), (.65, 216, .024), (.470, 262, .034))], .036, BROWN if step in (2, 3, 4) else UMBER, lambda z: G.B.on(z), thick=.008)
    if step == 5:
        G.chain(s, 2.2, 4, across=2, down=4)
        for k, z in enumerate((.482, .552, .622)):
            G.lame(z, .076, .020 + .001 * k, 8, 352, (SOOT, UMBER, SOOT)[k], 16, lip=IRON)
        for z in (.520, .590):
            G.buckle(G.B.at(z, 2, .046), .032, G.B.on(z), (0, -1, 0), R.BRASS)
        c = G.band([(.440, .014), (.35, .030), (.245, .044)], IRON_D, -150, 150, 18, w=legs, folds=.004)
        G.chain(c, .5, 2, across=2, down=4)
    # One big shoulder, and on the finest day two.
    a, b = F.RIG0.at('armR'), F.RIG0.at('foreR')
    if step == 1:
        G.plates(a + A(0, 0, .010), b, (-.74, 0, .68), .100, 1, {'armR': .5, 'chest': .5}, {'armR': .5, 'chest': .5}, SACK_D, lip=ROPE)
    else:
        G.plates(a + A(.004, 0, .016), b, (-.74, 0, .68), .132, 2 if step in (2, 3, 4) else 4, {'armR': .45, 'chest': .55}, {'armR': .9, 'chest': .1}, HIDE_L if step in (2, 3, 4) else UMBER, lip=EDGE if step in (2, 3, 4) else IRON, stud=EDGE if step in (2, 3, 4) else R.BRASS, drop=.40)
        a, b = F.RIG0.at('armL'), F.RIG0.at('foreL')
        G.plates(a + A(-.004, 0, .012), b, (.74, 0, .68), .110, 1 if step in (2, 3, 4) else 3, {'armL': .5, 'chest': .5}, {'armL': .9, 'chest': .1}, HIDE if step in (2, 3, 4) else UMBER, lip=EDGE if step in (2, 3, 4) else IRON, drop=.40)
    # The plan, rolled, in her belt: it can be taken out.
    a = F.RIG0.at('plan')
    M.tube([a, a + A(.016, -.008, .15)], [.028, .028], 'plan', '#d8c79c', n=7, tip=.0, base=True, soft=.4)
    M.tube([a + A(.008, -.004, .070), a + A(.0105, -.005, .092)], [.031, .031], 'plan', RED, n=7, mat=CLOTH, soft=.3)


def vest(M, G, col, off):
    """No sleeves to it: they went long ago."""
    body = M.S[0]
    P, W = [], []
    for r in range(4, 9):
        ring = np.array([M.V[i] for i in body.idx[r]])
        d = ring * A(1, 1, 0)
        P.append(ring + d / (np.linalg.norm(d, axis=1)[:, None] + 1e-9) * off)
        W.append(WEIGHTS[r])
    P[0] = P[0] - A(0, 0, .075)
    skip = {(r, c) for r in (2, 3) for c in (3, 4, 11, 12)} | {(3, 0), (3, 15)}
    s = M.grid(np.array(P), lambda r, c: W[r], col, True, CLOTH, skip=skip, soft=.35)
    M.line(s, [(0, .1), (0, 1.5), (0, 2.9)], .10, BLACK, .003, taper=False)
    return s


def ears(F, M):
    """Soft, and heavy at the tips: from high on her head, over in a fold and down beside her face, tan round the edge."""
    for sd, b, t in ((1, 'earL', 'tipL'), (-1, 'earR', 'tipR')):
        o = F.RIG0.at(b) + A(-sd * .040, -.004, .016)
        rows = [(0, .020, .0), (.040, .040, .006), (.10, .052, .010), (.175, .066, .010), (.25, .080, .008), (.310, .076, .004), (.350, .044, .0)]
        n = len(M.V)
        # Flat to the side of her face, their outsides to be seen from before her as well as from beside.
        ear(M, sd, o, (sd * .22, .0, -1), (-sd * .52, .85, -.05), rows, [{b: .8, 'head': .2}, {b: 1}, {b: .7, t: .3}, {b: .4, t: .6}, {b: .15, t: .85}, {t: 1}, {t: 1}], FUR_['CHOC_D'], FUR_['CHOC_L'], rim=SKIN['fur'], dish=.6, soft=1, thick=.022)
        # They do not hang straight: out over the side of her head, and in again under her cheek, where the weight is.
        for i in range(n, len(M.V)):
            d = max(0., o[2] - M.V[i][2]) / .36
            M.V[i] = A(*M.V[i]) + A(sd * (.046 * math.sin(min(1., d * 1.6) * math.pi) - .034 * d * d), -.030 * d * d, 0)


def tail(F, M):
    p = [F.RIG0.at(b) for b in F.TAIL]
    M.tube([p[0] - A(0, .03, 0)] + p[1:] + [p[-1] + A(0, .11, 0)], [.044, .040, .036, .031, .024, .012], [F.TAIL[0]] + [{F.TAIL[i - 1]: .5, F.TAIL[i]: .5} for i in range(1, 5)] + [F.TAIL[4]],
           [FUR_['CHOC'], FUR_['CHOC'], FUR_['CHOC'], FUR_['CHOC'], FUR_['TAN']], n=6, tip=.018, soft=.6)


def scarf(F, M, G, step):
    """Red: round her neck, and torn off down her back."""
    a, b, l = RED, RED_D, RED_L
    G.loop((0, .004, .885), .124, .116, .046, .046, .046, {'chest': .8, 'neck': .2}, (a, b, l, a, b, a, l), n=16, m=6)
    G.loop((0, .002, .945), .108, .100, .040, .040, .026, {'chest': .35, 'neck': .65}, (l, a, a, b, l, a), n=16, m=6, seed=2.)
    P = [[G.B.at(z, x - 10, o) for x in np.linspace(-w, w, 6)] for z, w, o in ((.875, 56, .070), (.815, 46, .066), (.760, 28, .050), (.715, 8, .036))]
    M.grid(np.array(P), 'chest', lambda r, c: (a, l, b, a, l)[(c + r) % 5], False, CLOTH, soft=.45, flip=True)
    if step == 5:
        n = unit(A(-.35, -.9, .2))
        c = G.B.at(.868, -26, .090)
        M.disc(c, .036, 10, 'chest', R.BRASS, n)
        G.gem(c + n * .014, .020, 'chest', n)
    # The cape it has been torn into.
    long, C, rows = ByStep({1: .30, 3: .46, 5: .46})[step], 9, 6
    ang = np.linspace(112, 248, C)
    tear = (.02, .15, .0, .12, .05, .19, -.02, .13, .03)
    P = []
    for r in range(rows):
        t = r / (rows - 1)
        P.append([G.B.at(max(.45, .900 - long * t), x, .054 + .070 * t + .012 * t * math.cos(j * 2.6)) * A(1, 1, 0) + A(0, 0, .900 - long * t + (tear[j] if r == rows - 1 else 0)) for j, x in enumerate(ang)])

    def w(r, c):
        k = r / (rows - 1)
        return {q: v for q, v in {'chest': 1 - .75 * k, 'spine': .75 * k}.items() if v > .02}
    g = M.grid(np.array(P), w, a, False, CLOTH, soft=.45, flip=True)
    G.brushed(g, a, 50, seed=23)
    G.wide.add(M.S.index(g))
