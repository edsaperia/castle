"""Fox's wardrobe: the swashbuckler, after the drawing that Ed gave for him (2026-12-27): a hood that his ears come through, a great
teal scarf with one end flying, a long leather coat split before and behind, a sash, a satchel, a broad sword, and laced boots under
bare fur. The rags come before it and the banded mail after it, on the same outline. `make(F, step)` gives the shape's `make` for that outfit.
"""
import math
import numpy as np
from crewkit import *
import faces
import painted
import os
import rogue as R
from rogue import *

OWN = ('#0f5a58', '#1f9c94', '#6fe3d6')       # his teal, as a cut stone: dark, itself, and where it catches the light
SCARF, SCARF_D, SCARF_L = '#2e7472', '#205556', '#44908b'
HOOD, HOOD_D = '#32343c', '#22242b'       # blue-black: each of them has a dark cloth of their own (Ed, 2026-12-28)
COAT, COAT_L, EDGE = '#43352c', '#53423a', '#80633f'
GOLD = '#b98438'
FURRY, PAWS = '#b9521f', '#8a4322'       # his thighs, and his paws
HOODS = ByStep({1: (SACK, SACK_D), 3: (HOOD, HOOD_D), 5: ('#26272e', '#1a1b21')})
COATS = ByStep({1: (SACK, SACK_D), 3: (COAT, COAT_L), 5: (SOOT, UMBER)})
STUFFS.update({HOOD, HOOD_D, COAT, COAT_L, EDGE, SCARF, SCARF_D, SCARF_L, *HOODS[5]})
ROWS = [(.50, .118, .098, .110), (.56, .134, .112, .124), (.63, .136, .114, .124), (.71, .114, .098, .100), (.79, .108, .092, .092), (.87, .130, .105, .106),
        (.94, .142, .106, .108), (1.02, .116, .088, .092), (1.09, .066, .058, .06)]
WEIGHTS = [{'hips': 1}, {'hips': 1}, {'hips': .8, 'spine': .2}, {'hips': .3, 'spine': .7}, {'spine': .8, 'chest': .2}, {'spine': .25, 'chest': .75}, {'chest': 1}, {'chest': 1},
           {'chest': .4, 'neck': .6}]
WAIST = {'hips': .6, 'spine': .4}


LONG = float(os.environ.get('FOX_MUZZLE', '.72'))
REST = dict(up=-5, low=-44, tilt=6, look=(.58, 0), browL=15, browR=-1, browtilt=-7, cock=9, browbend=0, smile=.38, skew=-.62)       # sly, when nothing is the matter
SKIN = dict(white='#f2e4c9', fur='#d0641f', deep='#8f3f1c', light='#d5742f', lid='#9c4618')


def make(F, step):
    F.FACES = faces.feelings(F, REST, sly=dict(skew=-.6))
    def made(face='neutral', curl=(.12, .12), face_extra=None, folds=None):
        M = Model(F.RIG0, folds)
        f = {**FACE, **(F.FACES[face] if isinstance(face, str) else face)}
        f.update(face_extra or {})
        G = Wardrobe(M, Body(ROWS, WEIGHTS), F.RIG0, OWN)
        body = trunk(F, M, step)
        limbs(F, M, G, step, body, curl)
        coat(F, M, G, step)
        ByStep({1: rags, 3: leather, 4: hard, 5: mail})[step](F, M, G)
        tail(F, M, G, step, body)
        k = F.HEAD
        mid = A(0, -.012, 1.12 + .150 * k)
        skull = painted.fox(M, mid, k, f, SKIN, LONG)
        ears(F, M, mid, k)
        hood(F, M, G, step, mid, k, skull)
        scarf(F, M, G, step)
        F.bow(M)
        settle(F, M)
        G.weather(broad={M.S.index(M.cape), M.S.index(M.scarf)})
        F.build(M)
        return M
    return made


def trunk(F, M, step):
    n = 12
    th = np.arange(n) * 2 * math.pi / n
    P = [np.stack([np.sin(th) * w, .01 - np.cos(th) * np.where(np.cos(th) > 0, fr, bk), np.full(n, z)], 1) for z, w, fr, bk in ROWS]
    skip = {(r, c) for r in (5, 6) for c in (2, 3, 8, 9)} | {(r, c) for r in (1, 2) for c in (5, 6)}
    shirt = ByStep({1: LINEN, 3: COAT, 5: SOOT})[step]
    bib = {(6, 0), (6, 11), (7, 0), (7, 1), (7, 10), (7, 11)}
    s = M.grid(P, WEIGHTS, lambda r, c: FURRY if r < 2 else (F.WHITE if (r, c) in bib else shirt), True, CLOTH, skip=skip)
    P = [np.stack([np.sin(th) * w, y - np.cos(th) * d, np.full(n, z)], 1) for z, w, d, y in ((1.060, .088, .078, .012), (1.105, .080, .072, .010), (1.150, .092, .084, .004), (1.190, .110, .100, -.004))]
    M.grid(P, [{'chest': .6, 'neck': .4}, 'neck', {'neck': .4, 'head': .6}, 'head'], lambda r, c: F.WHITE if c in (0, 1, 2, 9, 10, 11) else F.ORANGE_D, True, FUR)
    return s


def limbs(F, M, G, step, body, curl):
    rig = F.RIG0
    crotch = M.vert((0, .01, .47), 'hips')
    for s, sg, loop in (('L', 1, body.row(0)[0:7] + [crotch]), ('R', -1, body.row(0)[6:12] + [body.row(0)[0], crotch])):
        a, b, c = (rig.at(k) for k in F.LEG[s])
        t, k, q = f'thigh{s}', f'shin{s}', f'foot{s}'
        # Bare fur: a full thigh, and a lean knee.
        path = [(sg * .065, .01, .49), lerp(a, b, .26), lerp(a, b, .62), lerp(a, b, .95), lerp(b, c, .22), lerp(b, c, .40), c, c + A(0, -.01, -.035)]
        M.tube(path, [0, (.074, .088), (.066, .078), (.052, .058), (.045, .050), (.042, .047), (.038, .042), (.04, .048)],
               [{}, {t: .75, 'hips': .25}, {t: .95, k: .05}, {t: .55, k: .45}, {t: .10, k: .90}, k, {k: .5, q: .5}, {q: 1}],
               [FURRY, FURRY, F.ORANGE, FURRY, FURRY, PAWS, PAWS], first=loop, tip=.01, mat=FUR)
        if step == 1:
            keep, F.SOCKS = F.SOCKS, PAWS
            F.foot(M, c, sg, q)
            F.SOCKS = keep
            G.wraps(b, c, .30, 1.02, .055, .056, {k: .9, q: .1}, LINEN if sg > 0 else SACK, 5, 1.05, seed=3 + sg)
            f = A(c[0], c[1], 0)
            G.wraps(f + A(0, .02, .046), f + A(sg * .006, -.09, .034), .1, .95, .050, .053, q, LINEN_D, 2, .84, seed=9 + sg)
        else:
            boot(M, G, b, c, sg, k, q, t, step)
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(body, 5, 7, 2, 4) if sg > 0 else M.hole(body, 5, 7, 8, 10)
        a, b, c = (rig.at(k) for k in F.ARM[s])
        u, v, w = F.ARM[s]
        d = unit(c - b)
        sleeve = ByStep({1: LINEN, 3: COAT_L, 5: SOOT})[step]
        bare = step == 1
        path = [a, lerp(a, b, .30), lerp(a, b, .62), lerp(a, b, .92), lerp(b, c, .14), lerp(b, c, .34), lerp(b, c, .74), c]
        M.tube(path, [0, .068, .060, .066, .058, .047, .039, .033],
               [{}, {u: .75, 'chest': .25}, u, {u: .62, v: .38}, {u: .2, v: .8}, v, v, {v: .6, w: .4}],
               [sleeve, sleeve, sleeve, F.ORANGE if bare else sleeve, F.ORANGE if bare else sleeve, PAWS, PAWS], first=loop, up=(0, -1, 0), tip=.005, mat=CLOTH)
        F.paw(M, sg, c, d, (-sg * .8, 0, -.4), w, PAWS, curl[i], 1.04 / F.BUILD['arms'], fbone=f'fing{s}')
        if step == 1:
            G.round(a, b, (.55, .94, 1.10 if sg > 0 else 1.0), (.064, .073, .078), {u: .7, v: .3}, LINEN)
            G.wraps(b, c, .34, .92, .049, .043, v, LINEN_D if sg > 0 else SACK, 4, seed=5 + sg)
        else:
            bracer(M, G, b, c, v, sg, step)
            if step == 5:
                m = G.round(a, b, (.40, .74, 1.02), (.071, .072, .070), {u: .85, v: .15}, IRON_D, n=10)
                G.chain(m, 0, 2, across=2, down=5)


def bracer(M, G, elbow, wrist, bone, sg, step):
    """Straps round the forearm, and over them one long plate that flares at the elbow."""
    for t in (.30, .52, .74):
        G.round(elbow, wrist, (t - .055, t + .055), (.058 - .014 * t, .056 - .014 * t), bone, BROWN if step in (2, 3, 4) else UMBER)
    d = unit(wrist - elbow)
    out = unit(A(sg * .92, -.40, .10) - d * A(sg * .92, -.40, .10).dot(d))
    side = unit(np.cross(d, out))
    col, lip = ('#3d2925', WORN) if step in (2, 3, 4) else (IRON_D, IRON)
    rows = ((-.02, .078, .030), (.10, .068, .044), (.45, .057, .046), (.86, .050, .040), (.94, .053, .030))
    P = np.array([[lerp(elbow, wrist, t) + out * math.cos(rad(u)) * r + side * math.sin(rad(u)) * r for u in (-78, -40, 0, 40, 78)] for t, r, _ in rows])
    flip = np.dot(np.cross(P[1][3] - P[1][2], P[2][2] - P[1][2]), out) < 0
    M.grid(P, bone, lambda r, c: lip if r in (0, 3) else col, False, CLOTH if step in (2, 3, 4) else METAL, soft=.3, flip=flip)
    for c in (0, -1):
        M.tube([p[c] for p in P], [.0045] * 5, bone, lip, n=4, mat=CLOTH, soft=.4)


def boot(M, G, knee, ankle, sg, k, q, t, step):
    """Laced up the front, its top folded down, with a sole and a heel."""
    col, fold, lace = (BROWN, TAN, '#2b211b') if step in (2, 3, 4) else (UMBER, BROWN, IRON)
    f = A(ankle[0], ankle[1], 0)
    leg = [lerp(knee, ankle, x) for x in (.26, .45, .72, .98)] + [f + A(0, .006, .046)]
    M.tube(leg, [(.062, .067), (.059, .064), (.052, .058), (.051, .060), (.048, .066)], [k, k, k, {k: .4, q: .6}, q], col, n=8, up=(0, -1, 0), mat=CLOTH, soft=.4)
    M.tube([lerp(knee, ankle, .24), lerp(knee, ankle, .27), lerp(knee, ankle, .47)], [(.063, .068), (.076, .082), (.088, .094)], k, fold, n=9, up=(0, -1, 0), mat=CLOTH, soft=.3)
    M.tube([f + A(0, .046, .050), f + A(0, .0, .052), f + A(sg * .004, -.055, .046), f + A(sg * .008, -.108, .036), f + A(sg * .010, -.146, .027)],
           [(.030, .040), (.047, .050), (.051, .043), (.050, .033), (.032, .022)], q, col, n=8, tip=.012, base=True, phase=math.pi / 8, mat=CLOTH, soft=.4)
    M.tube([f + A(sg * .008, -.112, .037), f + A(sg * .010, -.148, .028)], [(.052, .035), (.034, .0235)], q, fold, n=8, tip=.012, phase=math.pi / 8, mat=CLOTH, soft=.4)
    M.box(f + A(0, .016, .009), (.064, .050, .018), q, BLACK, mat=CLOTH)
    M.box(f + A(sg * .007, -.068, .006), (.074, .106, .012), q, BLACK, mat=CLOTH)
    # The laces cross four times.
    for j in range(4):
        z0, z1 = .50 + .125 * j, .50 + .125 * (j + 1)
        for w in (1, -1):
            p, e = lerp(knee, ankle, z0) + A(w * .020, -.0665 + .010 * j * .3, 0), lerp(knee, ankle, z1) + A(-w * .020, -.0665 + .010 * j * .3, 0)
            M.tube([p, e], [.0036, .0036], k if j < 3 else {k: .6, q: .4}, lace, n=3, mat=CLOTH)
    if step == 5:
        G.plates(knee + A(0, -.010, .034), ankle, (sg * .12, -1, .12), .068, 2, {t: .55, k: .45}, {k: 1}, UMBER, lip=IRON, drop=.44, spread=66)


def coat(F, M, G, step):
    """Split before and behind, each side going with its own leg."""
    col, light = COATS[step]
    low = ByStep({1: .40, 3: .205, 5: .215})[step]
    hem = [low + (.07 if step == 1 else .035) * v for v in ((0, .9, .3, 1.0, .2, .8, .1) if step == 1 else (-.8, .3, .8, 1.0, .9, .4, -.5))]
    for sg, s in ((1, 'L'), (-1, 'R')):
        ang = np.linspace(26, 157, 7)
        rows = [(.730, .016), (.655, .040), (.560, .054), (.440, .064), (.320, .076), (low, .088)]
        P = []
        for i, (z, off) in enumerate(rows):
            P.append([G.B.at(hem[j] if i == len(rows) - 1 else max(z, low + .03 * (len(rows) - 1 - i)), sg * a, off + (.004 + .010 * i / 5) * math.cos(j * 2.5)) for j, a in enumerate(ang)])

        def w(r, c):
            z = rows[r][0]
            k = float(np.clip((.70 - z) / .30, 0, 1)) * (.86 if c < 5 else .62)
            n = k * float(np.clip((.36 - z) / .16, 0, 1)) * .30
            return {b: v for b, v in {'hips': 1 - k, f'thigh{s}': k - n, f'shin{s}': n}.items() if v > .02} if r else WAIST
        P = np.array(P)
        g = M.grid(P, w, col, False, CLOTH, soft=.42, flip=sg > 0)
        edge = ByStep({1: None, 3: EDGE, 5: IRON_D})[step]
        if edge:
            way = [P[r][0] for r in range(6)] + [P[5][c] for c in range(1, 7)] + [P[r][6] for r in (4, 3, 2, 1, 0)]
            ww = [w(r, 0) for r in range(6)] + [w(5, c) for c in range(1, 7)] + [w(r, 6) for r in (4, 3, 2, 1, 0)]
            M.tube(way, [.0068] * len(way), ww, edge, n=4, mat=CLOTH, soft=.5)
        G.brushed(g, col, 34, seed=8 + sg)
        if sg > 0:
            M.cape, M.cape_cell, M.cape_rest = g, (27, 34), P
        if step == 1:
            hole = np.arange(7) * 2 * math.pi / 7
            M.decal(g, np.stack([np.cos(hole), np.sin(hole)], 1) * np.array([1, .7, 1.1, .8, 1, .65, .95])[:, None] * .34 + A(2.6, 3.4), '#1c1718', .003)
            M.patch(g, (4.2, 2.4), .85, LINEN_D, 9 * sg, stitch=ROPE)


def jerkin(M, G, col, off, rows=(3, 8), open_at=6):
    """The body of the coat, open at the neck."""
    body = M.S[0]
    P, W = [], []
    for r in range(*rows):
        ring = np.array([M.V[i] for i in body.idx[r]])
        d = ring - ring.mean(0)
        d[:, 2] = 0
        P.append(ring + d / (np.linalg.norm(d, axis=1)[:, None] + 1e-9) * off)
        W.append(WEIGHTS[r])
    skip = {(r - rows[0], c) for r in (5, 6) for c in (2, 3, 8, 9)} | {(r - rows[0], c) for r in range(open_at, 8) for c in (0, 11)}
    return M.grid(np.array(P), lambda r, c: W[r], col, True, CLOTH, skip=skip, soft=.35), np.array(P)


def yoke(M, G, col, edge, wide=.028):
    """A broad collar of leather that lies over both shoulders."""
    ang = np.linspace(24, 336, 15)
    P = []
    for z, o in ((1.070, .012), (1.030, .028), (.975, wide + .012)):
        P.append([G.B.at(z - .010 * abs(math.cos(rad(a))) * (o > .05), a, o * (1 + .22 * abs(math.sin(rad(a))))) for a in ang])
    P = np.array(P)

    def w(r, c):
        k = (0, .10, .30)[r] * abs(math.sin(rad(ang[c]))) ** 2
        return {b: v for b, v in {'chest': 1 - k, 'armL' if ang[c] < 180 else 'armR': k}.items() if v > .02}
    M.grid(P, w, col, False, CLOTH, soft=.35, flip=True)
    M.tube(list(P[-1]), [.0068] * 15, [w(2, c) for c in range(15)], edge, n=4, base=True, tip=.004, mat=CLOTH, soft=.5)


def hard(F, M, G):
    leather(F, M, G)
    G.hardened(lambda s: [(F.RIG0.at('shin' + s) + A(0, -.010, .034), {'thigh' + s: .5, 'shin' + s: .5}, .070)], None, [(.806, .070, .018)], .108)


def rags(F, M, G):
    G.band([(.985, .010), (.90, .013), (.80, .012), (.715, .018)], LINEN, -180, 180, 16, ragged=0, folds=.004, seed=4)
    s = G.band([(.985, .016), (.90, .019), (.80, .018), (.735, .022)], SACK, 55, 140, 3, seed=6)        # a piece of sack, sewn on
    M.stitches(s, (.1, .3), (.1, 2.8), 6, ROPE, .10), M.stitches(s, (2.85, .3), (2.85, 2.8), 6, ROPE, .10)
    G.band([(.735, .022), (.66, .030), (.585, .036)], LINEN, -40, 40, 6, w=G.skirts(.70), ragged=.07, seed=7)
    for z, o in ((.728, .026), (.708, .030), (.690, .028)):
        path = [G.B.at(z + .006 * math.sin(rad(a * 2)), a, o) for a in range(-180, 181, 24)]
        M.tube(path, [.0095] * len(path), WAIST, ROPE, n=5, mat=CLOTH, soft=.3)
    G.tied(G.B.at(.70, 18, .036), {'hips': .8, 'thighL': .2}, ROPE, .13, .022, (.3, -.95, 0))
    satchel(M, G, SACK, SACK_D, ROPE, None)
    sword(M, G, 1)


def leather(F, M, G):
    s, P = jerkin(M, G, COAT, .013)
    for c in (1, 11):
        M.tube([P[r][c] + A(0, -.003, 0) for r in (3, 4)], [.0055] * 2, 'chest', EDGE, n=4, mat=CLOTH, soft=.5)
    M.line(s, [(0, .1), (0, 1.5), (0, 2.9)], .10, '#2a211c', .003, taper=False)
    yoke(M, G, COAT_L, EDGE)
    sash(M, G, 3)
    satchel(M, G, BROWN, TAN, BROWN, IRON_L)
    sword(M, G, 3)


def sash(M, G, step):
    G.band([(.790, .018), (.772, .030), (.700, .033), (.668, .034), (.650, .022)], SCARF, -180, 180, 16, w=lambda z, a: WAIST, soft=.45, folds=.002)
    for z, o in ((.780, .031), (.672, .036)):
        path = [G.B.at(z + .007 * math.sin(rad(a * 2 + z * 900)), a, o) for a in range(-180, 181, 24)]
        M.tube(path, [.008] * len(path), WAIST, SCARF_D if z > .7 else SCARF_L, n=5, mat=CLOTH, soft=.5)
    # Its end, before him, torn.
    rows = [(.690, .042, .046), (.600, .056, .050), (.500, .064, .062), (.400, .070, .070), (.300, .070, .078)]
    tear = (.0, .055, -.02, .03, .0, .05)
    P = np.array([[A(x * w + .008, .01 - .098 - o - .010 * math.cos(j * 2.4 + i * .5), z + (tear[j] if i == 4 else 0)) for j, x in enumerate(np.linspace(-1, 1, 6))] for i, (z, w, o) in enumerate(rows)])

    def w(r, c):
        k = (0, .10, .28, .40, .46)[r]
        x = c / 5
        return {b: v for b, v in {'hips': 1 - k, 'thighL': k * x, 'thighR': k * (1 - x)}.items() if v > .02}
    M.grid(P, w, lambda r, c: (SCARF, SCARF_D, SCARF, SCARF_L, SCARF)[c], False, CLOTH, soft=.4, flip=False)
    # The belt over it.
    G.band([(.752, .036), (.746, .042), (.706, .043), (.700, .036)], BROWN if step in (2, 3, 4) else UMBER, -180, 180, 16, w=lambda z, a: WAIST, soft=.2)
    G.buckle(G.B.at(.726, 4, .049), .058, WAIST, (0, -1, 0), IRON_L if step in (2, 3, 4) else R.BRASS, gem=step == 5)


def satchel(M, G, col, flap, strap, metal):
    w = {'hips': .82, 'thighR': .18}
    a = -76
    n = A(math.sin(rad(a)), -math.cos(rad(a)), 0)
    c = G.B.at(.600, a, .036)
    G.pouch(c, .114, w, n, col, flap, metal or ROPE, deep=.36)
    if metal:
        G.strap([c + n * .054 + A(0, 0, .050), c + n * .059 + A(0, 0, -.011)], .018, col, w, normal=n)
        G.buckle(c + n * .062 + A(0, 0, -.005), .020, w, n, metal)
    front = [(1.062, 128, .030), (1.060, 92, .046), (1.030, 58, .050), (.965, 34, .034), (.890, 8, .028), (.810, -22, .034), (.735, -50, .050), (.665, -70, .064)]
    back = [(1.062, 128, .030), (1.030, 160, .040), (.950, 184, .032), (.860, 208, .028), (.770, 236, .040), (.690, 266, .058), (.660, 284, .064)]
    on = lambda z: w if z < .70 else G.B.on(z)
    for line in (front, back):
        G.strap([G.B.at(*p) for p in line], .030, strap, on, thick=.008)
    if metal:
        G.buckle(G.B.at(.905, 13, .040), .042, G.B.on(.9), (.2, -1, .1), metal)


def sword(M, G, step):
    """Broad and plain, at the left hip, its point behind his knee."""
    w = {'hips': .78, 'thighL': .22}
    hilt, foot = A(.122, -.136, .745), A(.190, .085, .350)
    d = unit(hilt - foot)
    flat = unit(np.cross(d, A(.85, -.52, .0)))
    out = np.cross(flat, d)

    def slab(p, q, r0, r1, thick, col, mat):
        return M.tube([p, q], [(r0, thick), (r1, thick)], w, col, n=6, up=out, base=True, tip=.001, mat=mat, soft=.2)
    if step == 1:
        slab(foot + d * .05, hilt - d * .03, .017, .023, .005, RUST, METAL)
        M.tube([foot + d * .05, foot], [(.017, .005), (.002, .002)], w, RUST, n=6, up=out, mat=METAL, soft=.2)
    else:
        slab(foot + d * .02, hilt - d * .030, .021, .030, .012, BROWN if step in (2, 3, 4) else BLACK, CLOTH)
        slab(foot - d * .025, foot + d * .040, .010, .0235, .013, IRON_L if step in (2, 3, 4) else R.BRASS, METAL)
        slab(hilt - d * .085, hilt - d * .040, .033, .034, .015, UMBER, CLOTH)
    guard, grip, end = (RUST, ROPE, RUST) if step == 1 else (IRON_L, UMBER, IRON_L)
    M.box(hilt - d * .012, (.110, .020, .020), w, guard, np.stack([flat, out, d], 1), METAL, taper=.9)
    M.tube([hilt, hilt + d * .080], [.0125, .0115], w, grip, n=6, mat=CLOTH, soft=.3)
    M.ball(hilt + d * .096, .0195, w, end if step < 5 else R.BRASS, n=7, rows=4, mat=METAL)
    if step == 5:
        G.gem(hilt + d * .110, .012, w, d)
    G.strap([G.B.at(.722, 44, .044), hilt - d * .05 + out * .012], .022, UMBER, w, normal=(.5, -.85, 0))


def mail(F, M, G):
    s, P = jerkin(M, G, BLACK, .012)
    G.chain(s, 1.5, 4, across=3, down=4)
    for k, z in enumerate((.800, .858)):
        G.lame(z, .070, .016 + .002 * k, 9, 351, UMBER if k % 2 else SOOT, 16, lip=IRON)
    w = G.B.on(.84)
    for z in (.822, .880):
        G.strap([G.B.at(z, a, .036) for a in (-16, -6, 6, 16)], .022, BROWN, w)
        G.buckle(G.B.at(z, -4, .044), .024, w, (0, -1, 0), R.BRASS)
    # Chain under the coat, and bands over its hips.
    c = G.band([(.700, .024), (.60, .036), (.515, .044), (.440, .050)], IRON_D, -128, 128, 18, w=G.skirts(.70), folds=.004)
    G.chain(c, .8, 3, across=2, down=4)
    for sg, s in ((1, 'L'), (-1, 'R')):
        for j, (z, o) in enumerate(((.540, .070), (.612, .058))):
            G.lame(z, .078, o, *sorted((sg * 34, sg * 146)), UMBER if j else SOOT, 6, lip=IRON, w=lambda zz, a, s=s: {'hips': 1 - .5 * float(np.clip((.70 - zz) / .2, 0, 1)), f'thigh{s}': .5 * float(np.clip((.70 - zz) / .2, 0, 1)) + .001})
    yoke(M, G, UMBER, IRON)
    sash(M, G, 5)
    satchel(M, G, UMBER, BROWN, UMBER, R.BRASS)
    sword(M, G, 5)
    for s, sg, n in (('R', -1, 4), ('L', 1, 3)):
        a, b = F.RIG0.at('arm' + s), F.RIG0.at('fore' + s)
        G.plates(a + A(-sg * .002, 0, .010), b, (sg * .74, 0, .68), .106, n, {'arm' + s: .45, 'chest': .55}, {'arm' + s: .92, 'chest': .08}, UMBER, lip=IRON, stud=R.BRASS, drop=.44)


def ears(F, M, mid, k):
    for sd, b in ((1, 'earL'), (-1, 'earR')):
        o = mid + A(sd * .112, .030, .108) * k
        rows = [(a * k, w * k, c * k) for a, w, c in ((0, .066, 0), (.060, .088, .0), (.150, .076, .003), (.235, .044, .006), (.290, .014, .004))]
        ear(M, sd, o, (sd * .34, .06, 1), (sd * .34, -1, .05), rows, b, '#c25a1c', '#f0dfc2', rim='#5b2a16', tipcol='#3a2119', tipn=1, dish=.9)
        painted.tufts(M, o, unit(A(sd * .34, .06, 1)), sd, k, b, '#fbf1dc', '#3a2119')


def hood(F, M, G, step, mid, k, skull):
    """Deep, and cut for his ears; its foot goes into the scarf."""
    col, dark = HOODS[step]
    s = faces.cowl(M, mid, k, col, dark, tuck=.62, peak=.012, brim=.010, droop=.055, over=.080, open_=.050, edge=GOLD if step > 2 else None, edge_r=.0085)
    painted.hollow(M, s, skull)
    G.brushed(s, col, 60, seed=31)
    G.wide.add(M.S.index(s))
    if step == 1:
        M.patch(s, (3.6, 2.9), .9, LINEN_D, 14, stitch=ROPE), M.patch(s, (8.6, 3.2), .8, BROWN, -10, stitch=ROPE)
    for sd in (1, -1):
        o, d = mid + A(sd * .112, .030, .108) * k, unit(A(sd * .34, .06, 1))
        M.tube([o + d * .034 * k, o + d * .064 * k], [(.098 * k, .056 * k), (.094 * k, .052 * k)], 'head', dark, n=9, up=(0, -1, 0), mat=CLOTH, soft=.4)


def scarf(F, M, G, step):
    """Wound twice, fat and soft, one end tucked into his belt and the other flying."""
    a, b, l = (SCARF, SCARF_D, SCARF_L) if step != 1 else (SCARF_D, '#1b4647', SCARF)
    G.loop((0, .006, 1.045), .122, .112, .046, .048, .042, {'chest': .75, 'neck': .25}, (a, b, l, a, b, a, l))
    G.loop((0, .004, 1.108), .108, .100, .042, .044, .030, {'chest': .30, 'neck': .70}, (l, a, a, b, l, a, b), seed=2.)
    # What hangs on his chest.
    P = [[G.B.at(z, x, o) for x in np.linspace(-w, w, 6)] for z, w, o in ((1.030, 52, .062), (.975, 42, .062), (.925, 26, .046), (.885, 9, .030))]
    M.grid(np.array(P), lambda r, c: 'chest', lambda r, c: (a, l, b, a, l)[(c + r) % 5], False, CLOTH, soft=.45, flip=True)
    if step != 1:
        G.strap([G.B.at(z, x, o) for z, x, o in ((.950, -10, .038), (.880, -5, .032), (.810, 0, .032), (.750, 3, .034))], .062, a, lambda z: G.B.on(z), edge=b)
    if step == 5:
        n = unit(A(.35, -.9, .2))
        at = G.B.at(1.030, 28, .080)
        M.disc(at, .031, 10, 'chest', R.BRASS, n)
        G.gem(at + n * .014, .017, 'chest', n)
    # Its other end, over the left shoulder, down his back.
    rows, long = 10, ByStep({1: .34, 3: .60, 5: .60})[step]
    tear = (.0, .06, .015, .075, -.01)
    P = []
    for r in range(rows):
        t = r / (rows - 1)
        half = .030 + .058 * min(1, t * 1.6)
        P.append([A(.095 + .045 * t + x * half, .130 + .055 * min(1, t * 3) + .012 * math.sin(c * 2.2 + r * .5), 1.085 - long * t + (tear[c] * 1.0 if r == rows - 1 else 0)) for c, x in enumerate(np.linspace(-1, 1, 5))])

    def w(r, c):
        t = r / (rows - 1)
        if r == 0:
            return 'chest'
        k = float(np.interp(t, (0, .28, .60, 1), (0, .0, .85, 1)))
        return {q: v for q, v in {'scarf1': 1 - k, 'scarf2': k}.items() if v > .02}
    M.scarf = M.grid(np.array(P), w, a, False, CLOTH, soft=.5, flip=False)
    G.brushed(M.scarf, a, 40, seed=21)


def tail(F, M, G, step, body):
    """All his own: longer and fatter than he is, and ragged at the edge of its white."""
    rig = F.RIG0
    T = F.TAIL
    lp = M.hole(body, 1, 3, 5, 7)
    p = [rig.at(b) for b in T]
    p.append(p[-1] + A(0, .13, 0))
    path = [A(0, .11, .60), lerp(p[0], p[1], .55), p[1] + A(0, .04, 0), p[2] + A(0, .04, 0), p[3] + A(0, .04, 0), p[4] + A(0, .05, 0), p[5] + A(0, .01, 0), p[5] + A(0, .09, 0), p[6] + A(0, .08, 0), p[7] + A(0, .06, 0), p[7] + A(0, .13, 0)]
    r = [0, .045, .068, .110, .148, .166, .162, .146, .116, .070, .030]
    W = []
    for q in path:
        k = np.clip((q[1] - .10) / .13 - .5, 0, 6.999)
        i = int(k)
        W.append({T[i]: 1 - (k - i), T[i + 1]: k - i})
    W[1] = {'hips': .5, T[0]: .5}

    def col(r_, c):
        if r_ >= 7 or r_ == 6 and c % 2:
            return F.WHITE
        return F.ORANGE_D if r_ < 3 else (FURRY if (r_ * 3 + c) % 4 == 0 else F.ORANGE)
    M.tube(path, r, W, col, first=lp, tip=.045)


def settle(F, M):
    """Lays the flying end over what he wears, on the body at rest: from there its bones move it."""
    p = Pose(F.RIG0)
    p.chain(F.TAIL, [(0, .10, .60), (.05, .27, .46), (.16, .42, .40), (.32, .50, .50), (.44, .48, .70), (.47, .42, .92), (.40, .38, 1.10)])
    for s, sg in (('L', 1), ('R', -1)):
        p.reach(F.ARM[s], (sg * .235, -.03, .64), (sg * .5, .8, 0), None)
    q = np.array(M.V)[M.scarf.idx]
    pin = np.zeros(q.shape[:2], bool)
    pin[0] = True
    q = hang(q, q.copy(), pin, F.balls(p, .055), steps=120, stiff=.9, bend=.35)
    for i in np.ndindex(q.shape[:2]):
        M.V[M.scarf.idx[i]] = q[i]
