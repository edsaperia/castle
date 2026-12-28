"""Mouse's wardrobe: potions and traps, after the pictures that Ed gave for her (2026-12-27): a deep hood that her ears come through, a
long ragged cloak, her own fur at the thighs, strips wound round shins and forearms, a bandolier of stoppered flasks, a dagger, and a small
lantern. `make(F, step)` gives the shape's `make` for that outfit.
"""
import math
import os
import numpy as np
from crewkit import *
import rogue as R
from rogue import *
import faces
import painted

OWN = ('#8a5a12', '#d99a28', '#ffd879')       # her yellow, as a cut stone
YELLOW, YELLOW_D, YELLOW_L = '#b98426', '#8a601b', '#d5a040'
CLOAKS = ByStep({1: ('#91866c', '#6f654f'), 3: ('#4a382e', '#32251e'), 5: ('#352822', '#241b17')})
STUFFS.update({YELLOW, YELLOW_D, YELLOW_L, *(c for pair in CLOAKS.values() for c in pair)})
HEAD = .80
# At rest she is sharp and busy, and not cross (Ed, 2026-12-28: "Mouse eyebrows make her look angry, is that intentional?"). Three to choose from.
RESTS = {
    'intent': dict(up=16, low=-46, tilt=0, look=(.44, 0), browL=-6, browR=-6, browtilt=3, browbend=0, smile=.15, skew=.3),
    'sceptical': dict(up=14, low=-46, tilt=0, look=(.44, 0), browL=16, browR=-5, browtilt=1, cock=4, browbend=3, smile=.05, skew=-.5),
    'careful': dict(up=26, low=-46, tilt=-5, look=(.44, 0), browL=2, browR=2, browtilt=12, browbend=2, smile=.1, skew=.2),
}
REST = RESTS[os.environ.get('MOUSE_REST', 'sceptical')]
SKIN = dict(fur='#a59a96', deep='#6b5a54', light='#a48a78', pale='#efe7dc', lid='#7d706c')
ROWS = [(.175, .095, .080, .090), (.215, .120, .104, .110), (.27, .118, .105, .104), (.33, .104, .094, .092), (.385, .102, .088, .086), (.445, .088, .074, .074), (.50, .062, .055, .055)]
WEIGHTS = [{'hips': 1}, {'hips': 1}, {'hips': .6, 'spine': .4}, {'spine': .7, 'chest': .3}, {'spine': .1, 'chest': .9}, {'chest': 1}, {'chest': .4, 'neck': .6}]
WAIST = {'hips': .6, 'spine': .4}
FURRY, FURRY_D = '#94796a', '#7d6457'


def make(F, step):
    F.FACES = faces.feelings(F, REST, sly=dict(up=15, tilt=0, browL=13, browR=-4, browtilt=1, smile=.3, skew=-.6), straining=dict(up=7, tilt=13, browL=-2, browR=2, browtilt=-18))
    def made(face='neutral', curl=(.3, .3), face_extra=None, folds=None):
        M = Model(F.RIG0, folds)
        f = {**FACE, **(F.FACES[face] if isinstance(face, str) else face)}
        f.update(face_extra or {})
        G = Wardrobe(M, Body(ROWS, WEIGHTS, 0.), F.RIG0, OWN, .62)
        body = trunk(F, M, step)
        limbs(F, M, G, step, body, curl)
        torso(F, M, G, step)
        gear(F, M, G, step)
        first = len(M.T)
        F.tail_(M)
        c = F.RIG0.at('keys')
        for i, w in enumerate(M.W):
            if set(w) == {'keys'}:
                M.V[i] = c + (M.V[i] - c) * .62
        dull = {'#d9a441': IRON, '#cfd3da': IRON_L, '#c57b45': RUST}
        M.T = M.T[:first] + [(*t[:3], dull.get(t[3], t[3]), *t[4:]) for t in M.T[first:]]
        mid = A(0, -.010, .50 + .140 * HEAD)
        skull = painted.mouse(M, mid, HEAD, f, SKIN)
        ears(F, M, mid, HEAD)
        covered(F, M, G, step, mid, HEAD, skull)
        cloak(F, M, G, step)
        F.settle(M)
        G.weather(broad={M.S.index(M.cape)})
        for v in M.V:
            v[2] = F.tall(v[2])
        M.rig = F.RIG
        return M
    return made


def trunk(F, M, step):
    n = 12
    skip = {(r, c) for r in (3, 4) for c in (2, 3, 8, 9)}
    shirt = ByStep({1: LINEN_D, 3: UMBER, 5: BLACK})[step]
    return M.grid(rings(ROWS, n), WEIGHTS, lambda r, c: FURRY if r < 1 else (SKIN['fur'] if r == 5 and c in (0, 1, 10, 11) else shirt), True, CLOTH, skip=skip)


def limbs(F, M, G, step, body, curl):
    rig = F.RIG0
    wrap = ByStep({1: (LINEN, SACK), 3: (BROWN, UMBER), 5: (UMBER, SOOT)})[step]
    for s, sg, loop in zip('LR', (1, -1), leg_loops(M, body, 12, .165, 0)):
        a, b, c = (rig.at(k) for k in F.LEG[s])
        t, k, q = F.LEG[s]
        # Great furry thighs, and thin shins.
        M.tube([(sg * .050, 0, .17), lerp(a, b, .30), lerp(a, b, .75), lerp(b, c, .12), lerp(b, c, .5), c], [0, (.064, .072), (.062, .070), (.040, .044), (.026, .028), .023],
               [{}, {t: .7, 'hips': .3}, {t: .85, k: .15}, {t: .3, k: .7}, k, {k: .4, q: .6}], [FURRY, F.GREY, FURRY, FURRY_D, F.PINK], first=loop, tip=.004)
        G.wraps(b, c, .22, 1.05, .037, .031, {k: .8, q: .2}, wrap[0] if sg > 0 else wrap[1], 4, 1.08, seed=3 + sg)
        if step == 5:
            G.plates(b + A(0, -.004, .012), c, (sg * .1, -1, .1), .044, 2, {t: .5, k: .5}, {k: 1}, UMBER, lip=IRON, drop=.40, spread=64)
        o = A(c[0], 0, 0)
        M.tube([o + A(0, .035, .026), o + A(0, .0, .026), o + A(sg * .006, -.06, .020), o + A(sg * .012, -.105, .016)], [(.018, .022), (.028, .026), (.034, .018), (.030, .013)], q, F.PINK, n=6, tip=.01, base=True, soft=.6)
        G.wraps(o + A(0, .012, .025), o + A(sg * .005, -.055, .021), .1, 1., .031, .036, q, wrap[1], 2, .62, seed=8 + sg)
        for j in (-1, 0, 1):
            M.ball(o + A(sg * .012 + j * .020, -.118 + abs(j) * .008, .014), (.0115, .020, .013), q, F.PINK, n=4, rows=3, soft=.7)
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(body, 3, 5, 2, 4) if sg > 0 else M.hole(body, 3, 5, 8, 10)
        a, b, c = (rig.at(k) for k in F.ARM[s])
        u, v, w = F.ARM[s]
        d = unit(c - b)
        sleeve = ByStep({1: LINEN_D, 3: FURRY, 5: SOOT})[step]
        M.tube([a, lerp(a, b, .4), lerp(a, b, .92), lerp(b, c, .30), lerp(b, c, .80), c], [0, .044, .042, .036, .027, .021],
               [{}, {u: .8, 'chest': .2}, {u: .5, v: .5}, v, v, {v: .5, w: .5}], [sleeve, sleeve, FURRY, FURRY, FURRY_D], first=loop, up=(0, -1, 0), tip=.004, mat=CLOTH if step != 3 else FUR)
        paw(M, sg, c, d, (-sg * .8, 0, -.4), w, F.PINK, curl[i], .74, fbone=f'fing{s}')
        G.wraps(b, c, .18, .92, .039, .031, v, wrap[1] if sg > 0 else wrap[0], 4, seed=5 + sg)
        if step == 1:
            G.round(a, b, (.55, 1.02), (.048, .055), {u: .7, v: .3}, LINEN_D)
        else:
            # A guard on the outer side, strapped on.
            out = unit(A(sg * .9, -.42, .1) - d * A(sg * .9, -.42, .1).dot(d))
            side = unit(np.cross(d, out))
            P = np.array([[lerp(b, c, t) + (out * math.cos(rad(x)) + side * math.sin(rad(x))) * r for x in (-70, -35, 0, 35, 70)] for t, r in ((.08, .048), (.18, .044), (.80, .036), (.90, .037))])
            flip = np.dot(np.cross(P[1][3] - P[1][2], P[2][2] - P[1][2]), out) < 0
            M.grid(P, v, lambda r, c_: BROWN if step in (2, 3, 4) else IRON_D, False, CLOTH if step in (2, 3, 4) else METAL, soft=.3, flip=flip)
            for e in (P[0], P[-1]):
                M.tube(list(e), [.0032] * 5, v, WORN if step in (2, 3, 4) else IRON_L, n=4, mat=CLOTH if step in (2, 3, 4) else METAL)
        if step == 5:
            m = G.round(a, b, (.35, .70, 1.0), (.049, .049, .047), {u: .85, v: .15}, IRON_D, n=8)
            G.chain(m, 0, 2, across=2, down=4)
        if step > 1:
            G.plates(a + A(0, 0, .006), b, (sg * .72, 0, .70), .053, 2 if step in (2, 3, 4) else 3, {u: .5, 'chest': .5}, {u: .85, 'chest': .15}, BROWN if step in (2, 3, 4) else UMBER, lip=WORN if step in (2, 3, 4) else IRON, drop=.44)


def torso(F, M, G, step):
    legs = lambda z, a: {b: v for b, v in {'hips': 1 - .5 * float(np.clip((.29 - z) / .10, 0, 1)), 'thighL': .5 * float(np.clip((.29 - z) / .10, 0, 1)) * (.5 + .5 * math.sin(rad(a))),
                                           'thighR': .5 * float(np.clip((.29 - z) / .10, 0, 1)) * (.5 - .5 * math.sin(rad(a)))}.items() if v > .02}
    if step == 1:
        s = G.band([(.385, .008), (.33, .010), (.28, .012)], LINEN, -180, 180, 14, folds=.003, seed=4)
        M.stitches(s, (.6, .2), (1.2, 1.8), 4, ROPE, .10)
        G.band([(.290, .014), (.235, .022), (.175, .030)], LINEN, -150, 150, 13, w=legs, ragged=.045, folds=.006, seed=9)
    elif step < 5:
        s = G.band([(.392, .010), (.335, .012), (.285, .013)], BROWN, -180, 180, 14)
        M.line(s, [(0, .1), (0, 1), (0, 1.9)], .10, BLACK, .003, taper=False)
        for z in (.310, .338, .366):
            for w in (1, -1):
                M.tube([G.B.at(z, -7 * w, .016), G.B.at(z + .018, 7 * w, .016)], [.0028] * 2, G.B.on(z), ROPE, n=3, mat=CLOTH)
        for a0, a1 in ((-34, 34), (42, 100), (-100, -42)):
            G.band([(.292, .014), (.235, .025), (.178, .034)], UMBER, a0, a1, 4, w=legs, edge=YELLOW, edge_r=.0034, ragged=.012, seed=3)
    else:
        s = G.band([(.400, .008), (.335, .009), (.285, .010)], IRON_D, -180, 180, 14)
        G.chain(s, 0, 2, across=2, down=4)
        for k, z in enumerate((.300, .345)):
            G.lame(z, .046, .012 + .001 * k, 8, 352, UMBER if k else SOOT, 14, lip=IRON)
        for z in (.318, .362):
            G.buckle(G.B.at(z, 0, .030), .017, G.B.on(z))
        c = G.band([(.292, .014), (.235, .025), (.165, .033)], IRON_D, -140, 140, 14, w=legs, folds=.003)
        G.chain(c, .3, 2, across=2, down=4)
        for a0, a1 in ((14, 60), (66, 118), (-60, -14), (-118, -66)):
            G.lame(.192, .090, .024, a0, a1, UMBER if abs(a0) < 40 else SOOT, 4, lip=IRON, w=legs)


def gear(F, M, G, step):
    if step == 4:
        G.hardened(lambda s: [(F.RIG0.at('shin' + s) + A(0, -.004, .012), {'thigh' + s: .5, 'shin' + s: .5}, .044)], None, [(.325, .048, .014)], .054)
    """Everything has a place, and there is a place for everything."""
    belt, strap = ByStep({1: (ROPE, ROPE), 3: (BROWN, BROWN), 5: (UMBER, UMBER)})[step]
    # Her one colour: a sash, under the belt.
    G.band([(.322, .013), (.312, .022), (.274, .024), (.262, .015)], YELLOW, -180, 180, 14, w=lambda z, a: WAIST, soft=.4)
    G.tied(G.B.at(.285, 40, .026), {'hips': .8, 'thighL': .2}, YELLOW, .135, .038, (.62, -.78, 0), dark=YELLOW_D)
    if step == 1:
        for z in (.300, .288):
            M.tube([G.B.at(z + .004 * math.sin(rad(a * 2)), a, .027) for a in range(-180, 181, 24)], [.0062] * 16, WAIST, ROPE, n=5, mat=CLOTH, soft=.3)
    else:
        G.band([(.306, .025), (.302, .029), (.278, .030), (.274, .025)], belt, -180, 180, 14, w=lambda z, a: WAIST, soft=.2)
        # A ring for a buckle.
        c = G.B.at(.290, 0, .034)
        M.tube([c + A(math.cos(a), 0, math.sin(a)) * .026 for a in np.linspace(0, 2 * math.pi, 11)], [.0048] * 11, WAIST, IRON_L if step in (2, 3, 4) else R.BRASS, n=4, mat=METAL)
        if step == 5:
            G.gem(c, .013, WAIST, (0, -1, 0))
        for a, z in ((-42, .036), (72, .040), (-128, .046), (128, .046)):
            G.pouch(G.B.at(.262, a, .024), z, {'hips': 1}, A(math.sin(rad(a)), -math.cos(rad(a)), 0), UMBER if step in (2, 3, 4) else BLACK, BROWN if step in (2, 3, 4) else UMBER)
    # Across her chest: flasks, and tools in loops.
    line = [(.452, 118, .016), (.455, 78, .020), (.432, 46, .020), (.398, 20, .020), (.358, -8, .022), (.322, -36, .026), (.292, -62, .030)]
    pts = [G.B.at(*p) for p in line]
    G.strap(pts, .024 if step > 1 else .012, strap, lambda z: G.B.on(z), thick=.006)
    G.strap([G.B.at(*p) for p in ((.452, 118, .016), (.415, 165, .016), (.350, 212, .020), (.292, 262, .030))], .020 if step > 1 else .011, strap, lambda z: G.B.on(z), thick=.005)
    path = lambda t: np.array([np.interp(t * (len(pts) - 1), range(len(pts)), [p[i] for p in pts]) for i in range(3)])
    glass = (('#7a3f86', '#c98ad2'), ('#3f7a4c', '#8fd09a'), ('#a86a1c', '#f3c263'), ('#8a2f2c', '#e07a6a'))
    for i, t in enumerate(ByStep({1: (.52,), 3: (.40, .56, .72), 5: (.36, .50, .64, .78)})[step]):
        p = path(t)
        n = unit(p * A(1, 1, 0))
        w = G.B.on(p[2])
        G.flask(p + n * .018 + A(0, 0, .008), .040, w, *glass[(i + 2) % 4])
        M.box(p + n * .017 - A(0, 0, .006), (.026, .026, .012), w, strap, rz(math.degrees(math.atan2(n[1], n[0]))), mat=CLOTH)
    for i, a in enumerate(ByStep({1: (), 3: (24,), 5: (-24, 24)})[step]):
        G.flask(G.B.at(.284, a, .040), .038, WAIST, *glass[i + 1])
    # A dagger at her left hip, and a coil of wire.
    w = {'hips': .85, 'thighL': .15}
    hilt, tip = G.B.at(.302, 54, .044), G.B.at(.302, 54, .044) + A(.050, .035, -.125)
    d, out = unit(hilt - tip), unit(A(.8, -.6, 0))
    M.tube([tip, lerp(tip, hilt, .55), hilt], [(.003, .003), (.011, .005), (.013, .006)], w, RUST if step == 1 else UMBER, n=5, up=out, base=True, mat=METAL if step == 1 else CLOTH, soft=.2)
    M.box(hilt + d * .003, (.040, .011, .010), w, RUST if step == 1 else IRON_L, np.stack([unit(np.cross(out, d)), out, d], 1), METAL)
    M.tube([hilt, hilt + d * .046], [.0085, .0080], w, ROPE if step == 1 else SOOT, n=5, mat=CLOTH, soft=.3)
    M.ball(hilt + d * .052, .0110, w, RUST if step == 1 else (IRON_L if step in (2, 3, 4) else R.BRASS), n=6, rows=3, mat=METAL)
    if step == 5:
        G.gem(hilt + d * .060, .0075, w, d)
    if step > 1:
        o = G.B.at(.262, -86, .040)
        n = unit(o * A(1, 1, 0))
        x = np.cross(A(0, 0, 1), n)
        for r in (.026, .022, .018):
            M.tube([o + (x * math.cos(a) + A(0, 0, 1) * math.sin(a)) * r + n * (.026 - r) for a in np.linspace(0, 2 * math.pi, 10)], [.0030] * 10, {'hips': .9, 'thighR': .1}, '#94643c' if r != .022 else TAN, n=3, mat=METAL)
    # The lantern hangs by her right knee.
    G.lantern(G.B.at(.268, -58, .038), .062, {'hips': .8, 'thighR': .2})


def ears(F, M, mid, k):
    """Round, thin and set wide."""
    for sd, b in ((1, 'earL'), (-1, 'earR')):
        o = mid + A(sd * .128, .040, .098) * k
        rows = [(a * k * 1.16, w * k * 1.2, c * k) for a, w, c in ((0, .046, 0), (.040, .084, 0), (.090, .104, 0), (.140, .100, .002), (.180, .076, .004), (.206, .044, .005))]
        ear(M, sd, o, (sd * .78, .05, 1), (sd * .30, -1, .05), rows, b, SKIN['deep'], '#d58a80', rim=SKIN['fur'], dish=.75, soft=.6, wide=.62)


def covered(F, M, G, step, mid, k, skull):
    """The hood, whose foot lies on her shoulders, and the cloth about her neck."""
    col, dark = CLOAKS[step]
    tones = (col, dark, col, shade(col, 1.12), dark, col, col)
    STUFFS.update(tones)
    G.loop((0, .002, .480), .070, .064, .026, .026, .016, {'chest': .6, 'neck': .4}, tones, n=14, m=6)
    s = faces.cowl(M, mid, k * A(1, 1, .92), col, dark, tuck=.92, peak=.040, brim=.050, droop=.075, over=.105, open_=.045, edge='#b98438' if step > 1 else None, edge_r=.0075)
    painted.hollow(M, s, skull)
    G.brushed(s, col, 60, seed=33)
    G.wide.add(M.S.index(s))
    if step == 1:
        M.patch(s, (3.4, 2.8), .9, SACK_D, 14, stitch=ROPE), M.patch(s, (8.5, 3.3), .8, BROWN, -10, stitch=ROPE)
    for sd in (1, -1):
        o, d = mid + A(sd * .128, .040, .098) * k, unit(A(sd * .78, .05, 1))
        M.tube([o + d * .010 * k, o + d * .042 * k], [(.072 * k, .040 * k), (.070 * k, .036 * k)], 'head', dark, n=8, up=(0, -1, 0), mat=CLOTH, soft=.4)
    if step > 1:
        n = unit(A(.20, -.95, .2))
        c = G.B.at(.440, 6, .062)
        M.disc(c, .019, 9, 'chest', IRON_L if step in (2, 3, 4) else R.BRASS, n, thick=.008)
        if step == 5:
            G.gem(c + n * .009, .0105, 'chest', n)


def cloak(F, M, G, step):
    """Long, and torn all along its foot. It hangs as the old one did, on the same bones."""
    F.cape(M)       # for its bones
    g, first = M.cape, None
    old = g.idx
    keep = {i for row in old for i in row}
    M.T = [t for t in M.T if t[0] not in keep]
    M.D = [x for x in M.D if x[0] is not g]
    P0, W0 = np.array([[M.V[i] for i in row] for row in old]), [[M.W[i] for i in row] for row in old]
    col, dark = CLOAKS[step]
    rows, C = 8, P0.shape[1]
    rng = np.random.default_rng(6)
    tear = rng.uniform(0, 1, C) * ByStep({1: .075, 3: .035, 5: .022})[step]
    P, W = [], []
    for r in range(rows):
        t = r / (rows - 1) * (len(old) - 1)
        i = min(int(t), len(old) - 2)
        k = t - i
        row = lerp(P0[i], P0[i + 1], k)
        fold = 1.10 - .06 * r / (rows - 1) + .055 * (r / (rows - 1)) * np.cos(np.arange(C) * 2.7)
        P.append(np.array([A(p[0] * f, p[1] * f, p[2] + (tear[c] if r == rows - 1 else 0)) for c, (p, f) in enumerate(zip(row, fold))]))
        W.append([{b: w for b, w in {q: W0[i][c].get(q, 0) * (1 - k) + W0[i + 1][c].get(q, 0) * k for q in {*W0[i][c], *W0[i + 1][c]}}.items() if w > .02} for c in range(C)])
    s = M.grid(np.array(P), lambda r, c: W[r][c], col, False, CLOTH, flip=False, soft=.5)
    G.brushed(s, col, 80)
    if step == 1:
        for c, r, z, k in ((3.2, 4.4, 1.0, SACK_D), (8.7, 5.0, 1.15, BROWN), (6.2, 2.8, .8, LINEN_D)):
            M.patch(s, (c, r), z, k, 9 * (1 if c > 5 else -1), stitch=ROPE)
        a = np.arange(7) * 2 * math.pi / 7
        for c, r, z in ((5.4, 5.4, .5), (10.4, 4.0, .4), (1.7, 5.6, .45)):
            M.decal(s, np.stack([np.cos(a), np.sin(a)], 1) * np.array([1, .7, 1.1, .8, 1, .65, .95])[:, None] * z + A(c, r), '#1c1718', .003)
    else:
        trim = YELLOW_D if step in (2, 3, 4) else YELLOW
        M.line(s, [(x, rows - 1.35) for x in np.linspace(.02, C - 1.02, C)], .13 if step in (2, 3, 4) else .08, trim, .003, taper=False)
        for e in (.12, C - 1.12):
            M.line(s, [(e, y) for y in np.linspace(.1, rows - 1.35, rows)], .12 if step in (2, 3, 4) else .08, trim, .003, taper=False)
    M.cape, M.cape_cell = s, (28, 32)
