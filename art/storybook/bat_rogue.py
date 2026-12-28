"""Bat's wardrobe: the assassin, after the drawing that Ed gave for him (2026-12-27): great round ears through a plum hood, heavy lids over
amber eyes, a burgundy scarf held by a ring, a mantle and a cloak cut in a wing's points, crossed straps, and knives in pairs. The cloak is
his wings. `make(F, step)` gives the shape's `make` for that outfit.
"""
import math
import os
import numpy as np
from crewkit import *
import faces
import painted
import rogue as R
from rogue import *

OWN = ('#4a1f7a', '#8b46cf', '#d9a8ff')       # his purple, as a cut stone
WINE, WINE_D, WINE_L = '#742a40', '#541d2f', '#93405a'
PLUMS = ByStep({1: ('#5d5360', '#433b48'), 3: ('#3a2a40', '#261b2b'), 5: ('#2b2130', '#1c161f')})
WINGS = ByStep({1: '#625064', 3: '#46304a', 5: '#33263a'})
EDGE = '#b98438'
STUFFS.update({WINE, WINE_D, WINE_L, EDGE, *WINGS.values(), *(c for p in PLUMS.values() for c in p)})
FUR_ = dict(FURC='#5a404c', FURC_D='#42303a', FURC_L='#b4713f', SKIN='#d4797a', SKIN_D='#a9565c')
GLOVE = '#3a2c31'
HEAD = .92
EYES = os.environ.get('BAT_EYES', 'sleepy')
REST = dict(up={'sleepy': 8, 'dozing': 2}[EYES], low=-38, tilt=1, browL=17, browR=-2, browtilt=-3, cock=4, browbend=6, look=(.46, 0), smile=-.05, skew=-.3)     # bored: he has seen better castles
SKIN = dict(fur='#523c49', deep='#332530', light='#604752', tan='#c06a28', tan_l='#c98745', nose='#d9807c', nose_d='#8f4a48', lid='#3f2d39')
ROWS = [(.255, .108, .092, .100), (.31, .136, .120, .124), (.38, .140, .120, .122), (.46, .132, .112, .114), (.54, .142, .114, .118), (.62, .120, .100, .104), (.70, .080, .070, .075)]
WEIGHTS = [{'hips': 1}, {'hips': 1}, {'hips': .6, 'spine': .4}, {'spine': .7, 'chest': .3}, {'spine': .1, 'chest': .9}, {'chest': 1}, {'chest': .4, 'neck': .6}]
WAIST = {'hips': .75, 'spine': .25}


def make(F, step):
    F.FACES = faces.feelings(F, REST, sly=dict(up=-2, look=(-.46, 0), smile=.5, skew=-.5), alert=dict(look=(0, 0)), afraid=dict(look=(0, 0)), delighted=dict(look=(0, 0)))
    def made(face='neutral', curl=(.4, .4), face_extra=None, folds=None):
        M = Model(F.RIG, folds)
        f = {**FACE, **(F.FACES[face] if isinstance(face, str) else face)}
        f.update(face_extra or {})
        G = Wardrobe(M, Body(ROWS, WEIGHTS, 0.), F.RIG, OWN, .8)
        kept = {k: getattr(F, k) for k in FUR_}
        for k, v in FUR_.items():
            setattr(F, k, v)
        try:
            body = trunk(F, M, step)
            limbs(F, M, G, step, body, curl)
            dress(F, M, G, step)
            if step == 4:
                hard(F, M, G)
            mid = A(0, -.012, .71 + .148 * HEAD)
            skull = painted.bat(M, mid, HEAD, f, SKIN, EYES)
            ears(F, M, mid, HEAD)
        finally:
            for k, v in kept.items():
                setattr(F, k, v)
        covered(F, M, G, step, mid, HEAD, skull)
        wings(F, M, G, step)
        G.weather()
        return M
    return made


def trunk(F, M, step):
    skip = {(r, c) for r in (3, 4) for c in (2, 3, 8, 9)}
    shirt = ByStep({1: LINEN_D, 3: PLUMS[3][1], 5: BLACK})[step]
    return M.grid(rings(ROWS, 12), WEIGHTS, lambda r, c: SOOT if r < 1 else shirt, True, CLOTH, skip=skip, soft=.45)


def limbs(F, M, G, step, body, curl):
    rig = F.RIG
    legs = ByStep({1: SACK_D, 3: SOOT, 5: BLACK})[step]
    wrap = ByStep({1: LINEN_D, 3: UMBER, 5: SOOT})[step]
    for s, sg, loop in zip('LR', (1, -1), leg_loops(M, body, 12, .245, 0)):
        a, b, c = (rig.at(k) for k in F.LEG[s])
        t, k, q = F.LEG[s]
        M.tube([(sg * .055, 0, .25), lerp(a, b, .4), lerp(a, b, .95), lerp(b, c, .25), lerp(b, c, .6), c], [0, (.064, .070), (.058, .064), (.042, .046), .028, .024],
               [{}, {t: .7, 'hips': .3}, {t: .5, k: .5}, k, k, {k: .4, q: .6}], [legs, legs, legs, FUR_['FURC_D'], FUR_['FURC_D']], first=loop, tip=.004, mat=CLOTH)
        G.wraps(b, c, .22, .98, .040, .034, k, wrap, 3, 1.08, seed=3 + sg)
        if step == 5:
            G.plates(b + A(0, -.006, .014), c, (sg * .1, -1, .1), .054, 2, {t: .5, k: .5}, {k: 1}, SOOT, lip=IRON, drop=.40, spread=64)
        o = A(c[0], 0, 0)
        for j in (-1, 0, 1):
            d = unit(A(j * .5 - sg * .10, -1, 0))
            M.tube([o + A(0, .015, .030), o + d * .045 + A(0, 0, .026), o + d * .095 + A(0, 0, .012)], [.022, .019, .013], q, FUR_['FURC_D'], n=5, tip=.02, soft=.5, tipcol='#1d1318')
        M.ball(o + A(0, .014, .031), (.026, .027, .026), q, wrap, n=6, rows=3, mat=CLOTH)
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(body, 3, 5, 2, 4) if sg > 0 else M.hole(body, 3, 5, 8, 10)
        a, b, c = (rig.at(k) for k in F.ARM[s])
        u, v, w = F.ARM[s]
        d = unit(c - b)
        sleeve = ByStep({1: LINEN_D, 3: PLUMS[3][1], 5: SOOT})[step]
        low = FUR_['FURC'] if step == 1 else sleeve
        M.tube([a, lerp(a, b, .4), lerp(a, b, .95), lerp(b, c, .4), lerp(b, c, .8), c], [0, .054, .048, .042, .032, .027],
               [{}, {u: .8, 'chest': .2}, {u: .5, v: .5}, v, v, {v: .5, w: .5}], [sleeve, sleeve, low, GLOVE, GLOVE], first=loop, up=(0, -1, 0), tip=.004, mat=CLOTH)
        paw(M, sg, c, d, (-sg * .8, 0, -.4), w, GLOVE, curl[i], .86, fingers=2, claw='#1d1318', fbone=f'fing{s}')
        G.wraps(b, c, .30, .98, .046, .036, v, BROWN if step in (2, 3, 4) else (LINEN_D if step == 1 else UMBER), 4, seed=5 + sg)
        if step == 1:
            G.round(a, b, (.55, 1.0), (.056, .066), {u: .7, v: .3}, LINEN_D)
        if step == 5:
            m = G.round(a, b, (.35, .70, 1.0), (.059, .058, .056), {u: .85, v: .15}, IRON_D, n=8)
            G.chain(m, 0, 2, across=2, down=4)
            for t in (.34, .56, .78):
                G.round(b, c, (t - .07, t + .07), (.052 - .012 * t, .049 - .012 * t), v, IRON_D if t != .56 else STEEL, n=8, mat=METAL)


def dress(F, M, G, step):
    def legs(z, a):
        k = .55 * float(np.clip((.36 - z) / .16, 0, 1))
        x = math.sin(rad(a))
        return {b: v for b, v in {'hips': 1 - k, 'thighL': k * (.5 + .5 * x), 'thighR': k * (.5 - .5 * x)}.items() if v > .02}
    plum, dark = PLUMS[step]
    if step == 1:
        s = G.band([(.545, .008), (.46, .012), (.36, .014)], LINEN_D, -180, 180, 14, folds=.004, seed=4)
        M.stitches(s, (.6, .3), (1.3, 1.7), 5, ROPE, .10)
        G.band([(.365, .016), (.29, .030), (.205, .042)], SACK, -152, 152, 14, w=legs, ragged=.060, folds=.008, seed=9)
        for z in (.352, .336):
            M.tube([G.B.at(z + .005 * math.sin(rad(a * 2)), a, .024) for a in range(-180, 181, 24)], [.0075] * 16, WAIST, ROPE, n=5, mat=CLOTH, soft=.3)
    else:
        col = plum if step in (2, 3, 4) else SOOT
        s = G.band([(.560, .009), (.46, .011), (.36, .012)], col, -180, 180, 14)
        # A long coat, in panels that end in points.
        for a0, a1, low in ((-24, 24, .215), (32, 88, .150), (-88, -32, .150), (96, 158, .165), (-158, -96, .165)):
            n = 4
            ang = np.linspace(a0, a1, n + 1)
            P = [[G.B.at(z + (.045 * abs(j / n * 2 - 1) if r == 3 else 0), a, o) for j, a in enumerate(ang)] for r, (z, o) in enumerate(((.362, .014), (.300, .030), (.230, .044), (low, .054)))]
            W = [[legs((.362, .300, .230, low)[r], a) for a in ang] for r in range(4)]
            M.grid(np.array(P), lambda r, c: W[r][c], col, False, CLOTH, soft=.35, flip=True)
            way = [P[r][0] for r in range(4)] + P[3][1:] + [P[r][-1] for r in (2, 1, 0)]
            M.tube(way, [.0045] * len(way), [W[r][0] for r in range(4)] + W[3][1:] + [W[r][-1] for r in (2, 1, 0)], EDGE if step in (2, 3, 4) else IRON_D, n=3, mat=CLOTH, soft=.5)
        G.band([(.372, .022), (.366, .028), (.322, .029), (.316, .023)], BROWN if step in (2, 3, 4) else UMBER, -180, 180, 16, w=lambda z, a: WAIST, soft=.2)
        G.buckle(G.B.at(.344, 6, .036), .062, WAIST, (.05, -1, 0), EDGE if step in (2, 3, 4) else R.BRASS, gem=step == 5)
    if step == 5:
        G.chain(s, 0, 1.2, across=2, down=4)
        for k, z in enumerate((.385, .440)):
            G.lame(z, .058, .016 + .002 * k, 9, 351, UMBER if k else SOOT, 14, lip=IRON)
        for a0, a1 in ((34, 86), (-86, -34), (98, 150), (-150, -98)):
            G.lame(.250, .100, .040, a0, a1, SOOT, 4, lip=IRON, w=legs)
    # Straps, crossed.
    strap = ByStep({1: ROPE, 3: BROWN, 5: UMBER})[step]
    for sg in (1, -1) if step > 1 else (1,):
        line = [(.655, sg * 122, .024), (.660, sg * 82, .030), (.610, sg * 46, .030), (.540, sg * 18, .026), (.465, sg * -16, .024), (.400, sg * -50, .026), (.356, sg * -82, .030)]
        G.strap([G.B.at(*p) for p in line], .030 if step > 1 else .012, strap, lambda z: G.B.on(z), thick=.007)
        G.strap([G.B.at(*p) for p in ((.655, sg * 122, .024), (.60, sg * 168, .022), (.49, sg * 214, .022), (.36, sg * 262, .030))], .026 if step > 1 else .011, strap, lambda z: G.B.on(z), thick=.006)
        if step > 1:
            G.buckle(G.B.at(.575, sg * 32, .038), .034, 'chest', (sg * .5, -.85, .1), EDGE if step in (2, 3, 4) else R.BRASS)
    # Knives, in pairs.
    w = {'hips': .85, 'thighL': .15}
    metal, grip = (RUST, ROPE) if step == 1 else (IRON_L, '#4a3a57')
    for i, a in enumerate((44, 62) if step > 1 else (52,)):
        o = G.B.at(.375, a, .040)
        n = unit(o * A(1, 1, 0))
        d = unit(A(n[0] * .16 + (.10 if i else -.02), n[1] * .16, -1))
        side = unit(np.cross(d, n))
        M.tube([o, o + d * .070, o + d * .150], [(.021, .007), (.017, .006), (.003, .003)], w, RUST if step == 1 else BROWN, n=5, up=n, base=True, mat=METAL if step == 1 else CLOTH, soft=.2)
        M.box(o - d * .004, (.052, .013, .013), w, metal if step < 5 else R.BRASS, np.stack([side, n, d], 1), METAL)
        M.tube([o - d * .008, o - d * .062], [.0100, .0095], w, grip, n=5, mat=CLOTH, soft=.3)
        M.ball(o - d * .070, .0135, w, metal if step < 5 else R.BRASS, n=6, rows=3, mat=METAL)
        if step == 5:
            G.gem(o - d * .080, .009, w, -d)
    if step > 1:
        a = -70
        n = A(math.sin(rad(a)), -math.cos(rad(a)), 0)
        G.pouch(G.B.at(.292, a, .040), .092, {'hips': .85, 'thighR': .15}, n, BROWN if step in (2, 3, 4) else UMBER, TAN if step in (2, 3, 4) else BROWN, deep=.42)


def hard(F, M, G):
    G.hardened(lambda s: [(F.RIG.at('shin' + s) + A(0, -.006, .014), {'thigh' + s: .5, 'shin' + s: .5}, .054)], None, [(.395, .062, .018)], .092)


def ears(F, M, mid, k):
    """Vast, and round as plates, with the ribs a bat's ear has, and dark fur at the root."""
    for sd, b in ((1, 'earL'), (-1, 'earR')):
        o, t = mid + A(sd * .140, .045, .085) * k, 'tip' + b[-1]
        rows = [(a * k, w * k, c * k) for a, w, c in ((0, .070, 0), (.055, .128, 0), (.130, .172, 0), (.205, .180, .004), (.275, .158, .008), (.330, .112, .012), (.365, .056, .016))]
        ear(M, sd, o, (sd * .62, .04, 1), (sd * .30, -1, .05), rows, [{b: 1}, {b: 1}, {b: 1}, {b: .8, t: .2}, {b: .6, t: .4}, {b: .4, t: .6}, {b: .3, t: .7}], SKIN['deep'], '#c76a66', rim=SKIN['fur'], dish=.7, soft=.5, wide=.62)
        g = M.S[-1]
        for r in (1.6, 2.5, 3.4, 4.3):
            M.line(g, [(3.6, r + .14), (4.5, r - .12), (5.4, r + .14)], .06, '#a24f50', .003, aspect=.8)
        along = unit(A(sd * .62, .04, 1))
        side = unit(np.cross(along, A(0, 1, 0)))
        for j, x in enumerate((-.055, -.02, .02, .055)):
            q = o + along * .05 * k + side * x * k + A(0, -.012, 0) * k
            v = [M.vert(z, b) for z in (q - side * .016 * k, q + side * .016 * k, q + A(0, -.012, 0) * k, q + along * (.12 - .5 * abs(x)) * k + A(0, -.008, 0) * k)]
            M.tri(v[0], v[2], v[3], SKIN['deep'], FUR), M.tri(v[2], v[1], v[3], SKIN['deep'], FUR)


def covered(F, M, G, step, mid, k, skull):
    plum, dark = PLUMS[step]
    s = faces.cowl(M, mid, k * A(1.02, 1, .98), plum, dark, edge=ByStep({1: dark, 3: EDGE, 5: IRON})[step], tuck=.66, peak=.020, brim=.022, droop=.060, over=.095, open_=.045, edge_r=.0085 if step > 1 else .006)
    painted.hollow(M, s, skull)
    G.brushed(s, plum, 60, seed=35)
    G.wide.add(M.S.index(s))
    for sd in (1, -1):
        o, d = mid + A(sd * .140, .045, .085) * k, unit(A(sd * .62, .04, 1))
        M.tube([o + d * .012 * k, o + d * .046 * k], [(.104 * k, .056 * k), (.100 * k, .050 * k)], 'head', dark, n=8, up=(0, -1, 0), mat=CLOTH, soft=.4)
    a, b, l = (WINE, WINE_D, WINE_L)
    G.loop((0, .004, .655), .104, .096, .038, .038, .040, {'chest': .8, 'neck': .2}, (a, b, l, a, b, a, l), n=16, m=6)
    G.loop((0, .002, .710), .092, .084, .034, .034, .026, {'chest': .35, 'neck': .65}, (l, a, a, b, l, a), n=16, m=6, seed=2.)
    P = [[G.B.at(z, x + 14, o) for x in np.linspace(-w, w, 6)] for z, w, o in ((.640, 62, .058), (.585, 52, .060), (.535, 34, .046), (.492, 10, .034))]
    M.grid(np.array(P), 'chest', lambda r, c: (a, l, b, a, l)[(c + r) % 5], False, CLOTH, soft=.45, flip=True)
    if step > 1:        # the ring that holds it
        nn = unit(A(.45, -.88, .12))
        c = G.B.at(.612, 30, .076)
        x = unit(np.cross(A(0, 0, 1), nn))
        z = np.cross(nn, x)
        M.tube([c + (x * math.cos(t) + z * math.sin(t)) * .032 for t in np.linspace(0, 2 * math.pi, 11)], [.0070] * 11, 'chest', EDGE if step in (2, 3, 4) else R.BRASS, n=5, mat=METAL)
        if step == 5:
            G.gem(c, .018, 'chest', nn)
    # The mantle: over his shoulders, its foot cut in points like a wing's.
    C, rows = 13, 4
    ang = np.linspace(38, 322, C)
    P = []
    for r in range(rows):
        t = r / (rows - 1)
        row = []
        for j, x in enumerate(ang):
            wide = abs(math.sin(rad(x)))
            k = .118 + .135 * t ** .8
            z = .690 - (.150 + .035 * (j % 2 == 0)) * t - .012 * wide * t
            row.append(A(math.sin(rad(x)) * k * (1.08 + .16 * t), -math.cos(rad(x)) * k * .98 + .004, z - (.030 if step == 1 and j % 4 == 0 else 0) * (r == 3)))
        P.append(row)
    P = np.array(P)
    wm = lambda r, c: {b: v for b, v in {'chest': 1 - .30 * r / 3 * abs(math.sin(rad(ang[c]))), ('armL' if ang[c] < 180 else 'armR'): .30 * r / 3 * abs(math.sin(rad(ang[c])))}.items() if v > .02}
    g = M.grid(P, wm, plum, False, CLOTH, soft=.4, flip=True)
    G.brushed(g, plum, 36, seed=14)
    G.wide.add(M.S.index(g))
    if step > 1:
        M.tube(list(P[-1]), [.0060] * C, [wm(3, c) for c in range(C)], EDGE if step in (2, 3, 4) else IRON_D, n=4, base=True, tip=.003, mat=CLOTH, soft=.5)
    M.cape, M.cape_cell = g, (26, 30)
    if step == 5:
        for s, sg in (('L', 1), ('R', -1)):
            p, q = F.RIG.at('arm' + s), F.RIG.at('fore' + s)
            G.plates(p + A(sg * .030, 0, .040), q + A(sg * .03, 0, .03), (sg * .74, 0, .68), .098, 3, {'arm' + s: .35, 'chest': .65}, {'arm' + s: .85, 'chest': .15}, SOOT, lip=IRON, drop=.40)


def wings(F, M, G, step):
    """The cloak, dark without and wine within: spread, it is his wings."""
    col = WINGS[step]
    for s, sg in (('L', 1), ('R', -1)):
        P, W = np.zeros((F.NR, F.NC, 3)), {}
        for c in range(F.NC):
            for r in range(F.NR):
                t = r / (F.NR - 1)
                on = [(c // 2, 1.)] if c % 2 == 0 else [(c // 2, .5), (c // 2 + 1, .5)]
                w = {}
                for i, k in on:
                    P[r, c] += k * (F.rib_top(i, s) - A(0, 0, F.RIB_LONG[i] * t * (1 if c % 2 == 0 else .80)))
                    low = float(np.interp(t, (.3, .7), (0, 1)))
                    top = F.RIB_ON[i] + ('' if F.RIB_ON[i] == 'chest' else s)
                    for b, v in ((f'rib{i}{s}', (1 - low) * (0 if r == 0 else 1)), (f'web{i}{s}', low), (top, 1 - low if r == 0 else 0)):
                        if v > 0:
                            w[b] = w.get(b, 0) + v * k
                W[r, c] = w
        g = M.grid(P, lambda r, c: W[r, c], col, False, CLOTH, flip=sg < 0, soft=.35)
        G.brushed(g, col, 40, seed=17 + sg)
        G.wide.add(M.S.index(g))
        for c in (2, 4, 6):
            M.line(g, [(c, .02), (c, 1), (c, 2), (c, 3), (c, 3.96)], .14, PLUMS[step][1], .003, taper=True)
        if step == 1:
            for c, r, z in ((5.4, 3.0, .75), (1.5, 2.4, .7), (3.5, 1.6, .45)):
                t = np.arange(7) * 2 * math.pi / 7
                M.decal(g, np.stack([np.cos(t), np.sin(t)], 1) * np.array([1, .7, 1.1, .8, 1, .65, .95])[:, None] * z / 2 + A(c, r), '#191316', .003)
            M.patch(g, (6.5, 2.4), .95, SACK_D, 10, aspect=1.3, stitch=ROPE)
        # Within: the same sheet, a hair nearer to him.
        inner = P - unit_xy(P) * .008
        M.grid(inner, lambda r, c: W[r, c], lambda r, c: (WINE_D, WINE)[c % 2] if step > 1 else PLUMS[1][1], False, CLOTH, flip=sg < 0, soft=.35)
        o = F.RIG.at('hand' + s)
        M.tube([o + A(0, .01, .01), o + A(sg * .012, .02, .045), o + A(sg * .004, .015, .075)], [.018, .014, .007], 'hand' + s, ['#33262c', '#cdb9a6'], n=5, tip=.026, soft=.4)


def unit_xy(P):
    q = P * A(1, 1, 0)
    return q / (np.linalg.norm(q, axis=2)[..., None] + 1e-9)
