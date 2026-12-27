"""Fox's wardrobe: the swashbuckler. Lean and upright: an open collar, a wide belt and a sash, a half cape off one shoulder, tall boots, a
slim blade at the hip and a quiver across the back. `make(F, step)` gives the shape's `make` for that outfit.
"""
import math
import numpy as np
from crewkit import *
import rogue as R
from rogue import *

OWN = ('#0f5a58', '#1f9c94', '#6fe3d6')       # his teal: dark, itself, and where it catches the light
TEAL, TEAL_D = '#1a7672', '#115452'
ROWS = [(.50, .125, .10, .115), (.56, .142, .115, .13), (.63, .142, .118, .128), (.71, .118, .100, .102), (.79, .110, .094, .094), (.87, .128, .105, .106),
        (.94, .138, .104, .108), (1.02, .112, .086, .091), (1.09, .066, .058, .06)]
WEIGHTS = [{'hips': 1}, {'hips': 1}, {'hips': .8, 'spine': .2}, {'hips': .3, 'spine': .7}, {'spine': .8, 'chest': .2}, {'spine': .25, 'chest': .75}, {'chest': 1}, {'chest': 1},
           {'chest': .4, 'neck': .6}]


def make(F, step):
    def made(face='neutral', curl=(.12, .12), face_extra=None, folds=None):
        M = Model(F.RIG0, folds)
        f = dict(F.FACES[face]) if isinstance(face, str) else dict(face)
        f.update(face_extra or {})
        G = Wardrobe(M, Body(ROWS, WEIGHTS), F.RIG0, OWN)
        body = trunk(F, M, step)
        limbs(F, M, G, step, body, curl)
        {1: rags, 3: leather, 5: mail}[step](F, M, G)
        tail(F, M, G, step, body)
        clothes = len(M.T)
        F.head(M, f)
        earring(F, M, G, step)
        half_cape(F, M, G, step)
        F.bow(M)
        settle(F, M)
        G.weather(broad={M.S.index(M.cape)})
        for v in M.V:
            v[2] = F.low(v[2]) if v[2] > .10 else v[2]
        M.rig = F.RIG
        return M
    return made


def trunk(F, M, step):
    n = 12
    th = np.arange(n) * 2 * math.pi / n
    P = [np.stack([np.sin(th) * w, .01 - np.cos(th) * np.where(np.cos(th) > 0, fr, bk), np.full(n, z)], 1) for z, w, fr, bk in ROWS]
    skip = {(r, c) for r in (5, 6) for c in (2, 3, 8, 9)} | {(r, c) for r in (1, 2) for c in (5, 6)}
    shirt = {1: LINEN, 3: LINEN_D, 5: SOOT}[step]
    # The collar is open, over his own white fur.
    bib = {(5, 0), (5, 11), (6, 0), (6, 11), (7, 0), (7, 1), (7, 10), (7, 11)} if step == 1 else {(6, 0), (6, 11), (7, 0), (7, 1), (7, 10), (7, 11)}
    s = M.grid(P, WEIGHTS, lambda r, c: SOOT if r < 2 else (F.WHITE if (r, c) in bib else (F.ORANGE if r == 7 else shirt)), True, CLOTH, skip=skip)
    # His neck, that a scarf used to hide.
    P = [np.stack([np.sin(th) * w, y - np.cos(th) * d, np.full(n, z)], 1) for z, w, d, y in ((1.060, .088, .078, .012), (1.105, .074, .068, .010), (1.150, .084, .076, .006), (1.190, .100, .092, .0))]
    M.grid(P, [{'chest': .6, 'neck': .4}, 'neck', {'neck': .4, 'head': .6}, 'head'], lambda r, c: F.WHITE if c in (0, 1, 2, 9, 10, 11) else F.ORANGE_D, True, FUR)
    return s


def limbs(F, M, G, step, body, curl):
    rig = F.RIG0
    crotch = M.vert((0, .01, .47), 'hips')
    cloth = {1: SACK_D, 3: SOOT, 5: BLACK}[step]
    for s, sg, loop in (('L', 1, body.row(0)[0:7] + [crotch]), ('R', -1, body.row(0)[6:12] + [body.row(0)[0], crotch])):
        a, b, c = (rig.at(k) for k in F.LEG[s])
        t, k, q = f'thigh{s}', f'shin{s}', f'foot{s}'
        # Breeches, full to the knee.
        path = [(sg * .065, .01, .49), lerp(a, b, .30), lerp(a, b, .70), lerp(a, b, .96), lerp(b, c, .16), lerp(b, c, .30), c, c + A(0, -.01, -.035)]
        M.tube(path, [0, (.083, .090), (.081, .086), (.070, .074), (.056, .060), (.047, .051), (.040, .044), (.042, .05)],
               [{}, {t: .75, 'hips': .25}, {t: .95, k: .05}, {t: .55, k: .45}, {t: .15, k: .85}, k, {k: .5, q: .5}, {q: 1}],
               [cloth, cloth, cloth, cloth, F.ORANGE if step == 1 else cloth, F.SOCKS, F.SOCKS], first=loop, tip=.01, mat=CLOTH)
        if step == 1:
            F.foot(M, c, sg, q)
            G.round(b, c, (-.10, .16, .26 if sg > 0 else .20), (.074, .070, .074), {t: .4, k: .6}, SACK_D)     # torn off at the knee
            G.wraps(b, c, .42, 1.02, .053, .056, {k: .9, q: .1}, LINEN if sg > 0 else SACK, 4, 1.05, seed=3 + sg)
            f = A(c[0], c[1], 0)
            G.wraps(f + A(0, .02, .046), f + A(sg * .006, -.09, .034), .1, .95, .050, .053, q, LINEN_D, 2, .84, seed=9 + sg)
        else:
            boot(M, G, b, c, sg, k, q, t, step)
    for i, (s, sg) in enumerate((('L', 1), ('R', -1))):
        loop = M.hole(body, 5, 7, 2, 4) if sg > 0 else M.hole(body, 5, 7, 8, 10)
        a, b, c = (rig.at(k) for k in F.ARM[s])
        u, v, w = F.ARM[s]
        d = unit(c - b)
        shirt = {1: LINEN, 3: LINEN_D, 5: SOOT}[step]
        bare = step == 1
        path = [a, lerp(a, b, .4), lerp(a, b, .86), lerp(b, c, .10), lerp(b, c, .34), lerp(b, c, .74), c]
        M.tube(path, [0, .060, .060, .056, .046, .040, .034],
               [{}, {u: .8, 'chest': .2}, {u: .72, v: .28}, {u: .25, v: .75}, v, v, {v: .6, w: .4}],
               [shirt, shirt, shirt, F.ORANGE if bare else shirt, F.SOCKS, F.SOCKS], first=loop, up=(0, -1, 0), tip=.005, mat=CLOTH)
        F.paw(M, sg, c, d, (-sg * .8, 0, -.4), w, F.SOCKS, curl[i], 1.04, fbone=f'fing{s}')
        if step == 1:
            G.round(a, b, (.62, .94, 1.10 if sg > 0 else 1.0), (.062, .071, .076), {u: .7, v: .3}, LINEN)       # a sleeve torn short
            G.wraps(b, c, .34, .92, .049, .043, v, LINEN_D if sg > 0 else SACK, 4, seed=5 + sg)
        elif step == 3:
            G.round(b, c, (.24, .50, .86), (.061, .058, .049), v, UMBER, edge=TEAL)
            for t in (.38, .56, .74):
                G.round(b, c, (t - .035, t + .035), (.0625 - .012 * t, .0615 - .012 * t), v, BROWN)
        else:
            # Chain to below the elbow, then a bracer of three bands.
            m = G.round(a, b, (.30, .72, 1.02), (.069, .070, .068), {u: .85, v: .15}, IRON_D, n=10)
            G.chain(m, 0, 2, across=2, down=5)
            m = G.round(b, c, (.02, .24), (.066, .061), v, IRON_D, n=10)
            G.chain(m, 0, 1, across=2, down=4)
            for j, t in enumerate((.70, .48, .26)):
                r = .050 + .0055 * j
                G.round(b, c, (t - .02, t + .19), (r * 1.10, r * 1.02), v, UMBER, n=8)
                G.round(b, c, (t + .175, t + .20), (r * 1.09, r * 1.05), v, STEEL, n=8, mat=METAL)


def boot(M, G, knee, ankle, sg, k, q, t, step):
    """Tall and soft, folded over below the knee, with a sole and a heel."""
    col, fold = (UMBER, BROWN) if step == 3 else (BLACK, UMBER)
    f = A(ankle[0], ankle[1], 0)
    M.tube([lerp(knee, ankle, .10), lerp(knee, ankle, .34), lerp(knee, ankle, .70), lerp(knee, ankle, .98), f + A(0, .006, .046)], [(.070, .074), (.063, .068), (.052, .057), (.050, .058), (.046, .064)],
           [{t: .2, k: .8}, k, k, {k: .4, q: .6}, q], col, n=8, up=(0, -1, 0), mat=CLOTH, soft=.4)
    M.tube([lerp(knee, ankle, .08), lerp(knee, ankle, .16), lerp(knee, ankle, .34)], [(.071, .075), (.083, .088), (.079, .084)], {t: .15, k: .85}, fold, n=9, up=(0, -1, 0), mat=CLOTH, soft=.35)
    M.tube([f + A(0, .046, .050), f + A(0, .0, .050), f + A(sg * .004, -.055, .043), f + A(sg * .008, -.105, .033), f + A(sg * .010, -.140, .026)],
           [(.030, .040), (.047, .048), (.050, .040), (.046, .030), (.026, .020)], q, col, n=8, tip=.014, base=True, phase=math.pi / 8, mat=CLOTH, soft=.4)
    M.box(f + A(0, .030, .009), (.062, .048, .018), q, BLACK, mat=CLOTH)
    M.box(f + A(sg * .007, -.066, .006), (.068, .100, .012), q, BLACK, mat=CLOTH)
    for z in (.62, .82) if step == 3 else (.60,):
        c = lerp(knee, ankle, z)
        M.tube([c + A(0, 0, .010), c - A(0, 0, .010)], [(.0575, .063)] * 2, k, fold, n=8, up=(0, -1, 0), mat=CLOTH, soft=.3)
        G.buckle(c + A(sg * .057, -.012, 0), .024, k, (sg, -.15, 0), IRON)
    if step == 5:
        # A knee, and two bands down the shin, over chain that shows between them.
        G.plates(knee + A(0, -.012, .030), ankle, (sg * .12, -1, .12), .074, 2, {t: .55, k: .45}, {k: 1}, UMBER, drop=.42, spread=66)
        for z, r in ((.70, .058),):
            P = [[lerp(knee, ankle, y) + A(math.sin(rad(u)) * (r + o), -math.cos(rad(u)) * (r + .008 + o), 0) for u in (-62, -31, 0, 31, 62)] for y, o in ((z - .17, .002), (z, .006), (z + .06, .009))]
            M.grid(np.array(P), k, lambda r_, c_: UMBER if r_ == 0 else STEEL, False, CLOTH, soft=.3, flip=True)


def rags(F, M, G):
    hip = {'hips': .6, 'spine': .4}
    # A shirt that was somebody's, open to the belt, its tails out.
    G.band([(.735, .010), (.64, .020), (.545, .034), (.47, .040)], LINEN, -180, 180, 18, w=lambda z, a: G.skirts(.70)(z, a), ragged=.085, folds=.010, seed=4)
    G.band([(1.055, .030), (1.035, .026), (.985, .006)], LINEN, 36, 324, 12, soft=.3, ragged=.02, seed=2)       # what is left of its collar
    s = G.band([(.985, .010), (.90, .013), (.80, .012), (.72, .016)], SACK, 62, 140, 3, ragged=0, seed=6)          # a piece of sack, sewn on
    M.stitches(s, (.1, .3), (.1, 2.8), 6, ROPE, .10), M.stitches(s, (2.85, .3), (2.85, 2.8), 6, ROPE, .10)
    for sg in (1, -1):       # its two fronts, that hang loose either side of the opening
        P = [[G.B.at(z, sg * a, o + .006 * math.cos(a * .2 + z * 30)) for a in np.linspace(a0, 74 if z < .86 else 40, 5)] for z, a0, o in ((1.03, 32, .018), (.96, 24, .020), (.88, 14, .022), (.80, 6, .020), (.73, 1, .014))]
        M.grid(np.array(P), lambda r, c: G.B.on((1.03, .96, .88, .80, .73)[r]), LINEN, False, CLOTH, soft=.35, flip=sg > 0)
    # The sash: the one good thing he has.
    G.band([(.765, .010), (.745, .024), (.695, .026), (.675, .014)], TEAL, -180, 180, 16, w=lambda z, a: hip, soft=.4)
    G.band([(.735, .027), (.715, .031), (.702, .027)], TEAL_D, -180, 180, 16, w=lambda z, a: hip, soft=.4)
    G.tied(G.B.at(.715, -52, .030), {'hips': .75, 'thighR': .25}, TEAL, .25, .062, (-.75, -.66, 0), side=-1, dark=TEAL_D)
    # Rope over it, twice round, and a knife with a cord grip.
    for z in (.700, .682):
        path = [G.B.at(z + .006 * math.sin(rad(a * 2)), a, .032) for a in range(-180, 181, 24)]
        M.tube(path, [.0085] * len(path), hip, ROPE, n=5, mat=CLOTH, soft=.3)
    knife(F, M, G)


def knife(F, M, G):
    e = euler(20, 14, 0)
    o, w = A(.150, -.040, .70), {'hips': .75, 'thighL': .25}
    M.box(o + e @ A(0, 0, -.055), (.010, .034, .13), w, RUST, e @ rx(180), METAL, taper=.35)
    M.box(o + e @ A(0, 0, .040), (.022, .026, .075), w, ROPE, e, CLOTH)
    M.box(o + e @ A(0, 0, .006), (.024, .046, .012), w, IRON_D, e, METAL)


def blade(F, M, G, step):
    """Slim, in its scabbard, with a swept guard."""
    w = {'hips': .85, 'thighL': .15}
    hilt, foot = A(.188, -.075, .735), A(.262, .330, .400)
    d = unit(hilt - foot)
    side = unit(np.cross(d, A(1, 0, 0)))
    M.tube([foot, lerp(foot, hilt, .5), hilt - d * .035], [(.009, .013), (.012, .018), (.014, .022)], w, BLACK if step == 5 else UMBER, n=6, tip=None, base=True, mat=CLOTH, soft=.3)
    M.tube([foot - d * .012, foot + d * .045], [(.010, .014), (.012, .017)], w, IRON, n=6, base=True, mat=METAL, soft=.3)
    M.tube([hilt - d * .060, hilt - d * .028], [(.0155, .024), (.0165, .025)], w, IRON, n=6, mat=METAL, soft=.3)
    M.tube([hilt - d * .028, hilt + d * .095], [.0115, .0115], w, SOOT, n=6, mat=CLOTH, soft=.3)
    M.tube([hilt - side * .058, hilt, hilt + side * .058], [.005, .009, .005], w, IRON_L, n=5, tip=.006, base=True, mat=METAL)
    M.tube([hilt + side * .045 - d * .006, hilt + side * .052 + d * .040, hilt + side * .030 + d * .080, hilt + d * .098], [.005, .0055, .005, .004], w, IRON_L, n=5, mat=METAL)
    out = unit(A(.9, -.2, .1))
    M.ball(hilt + d * .110, .019, w, IRON if step == 3 else R.BRASS, n=7, rows=4, mat=METAL)
    if step == 5:
        G.gem(hilt + d * .122, .012, w, d)
    G.strap([G.B.at(.70, 74, .034), hilt - d * .05 + A(.006, 0, 0)], .020, BROWN, w, normal=out)


def quiver(F, M, G, step):
    """Across the back, its mouth at the right shoulder, and the strap over the chest."""
    w = {'chest': .75, 'spine': .25}
    foot, mouth = A(.045, .190, .755), A(-.120, .165, 1.050)
    up = unit(mouth - foot)
    col, band = (UMBER, BROWN) if step == 3 else (BLACK, UMBER)
    M.tube([foot, lerp(foot, mouth, .5), mouth], [.034, .042, .046], w, col, n=8, base=True, mat=CLOTH, soft=.4)
    for q, z in ((.04, .037), (.48, .0445), (.98, .049)):
        M.tube([lerp(foot, mouth, q) - up * .012, lerp(foot, mouth, q) + up * .012], [z, z], w, band, n=8, mat=CLOTH, soft=.3)
    M.tube([lerp(foot, mouth, .90) - up * .005, lerp(foot, mouth, .90) + up * .005], [.0475, .048], w, TEAL, n=8, mat=CLOTH, soft=.3)
    M.tube([mouth - up * .012, mouth - up * .014], [.044, .001], w, BLACK, n=8, mat=CLOTH)
    for x, y, z in ((.020, .010, .090), (-.018, .014, .070), (.004, -.020, .080), (-.012, -.008, .100)):
        p = mouth + A(x, y, 0)
        M.tube([p, p + up * z], [.0045, .0045], w, ROPE, n=4, mat=CLOTH)
        for t in (0, 1.57):
            v = rz(math.degrees(t) + 20) @ A(.013, 0, 0)
            q = p + up * z
            i = [M.vert(c, w) for c in (q - up * .036 - v, q - up * .036 + v, q + up * .004 + v, q + up * .004 - v)]
            M.tri(i[0], i[1], i[2], LINEN_D, CLOTH), M.tri(i[0], i[2], i[3], LINEN_D, CLOTH)
    line = [(1.045, -150, .024), (1.052, -100, .024), (1.030, -62, .022), (.960, -32, .026), (.880, 0, .028), (.800, 34, .026), (.745, 66, .026)]
    G.strap([G.B.at(*p) for p in line], .034, band, lambda z: G.B.on(z), edge=TEAL if step == 3 else None)
    return line


def belt(F, M, G, step):
    hip = {'hips': .6, 'spine': .4}
    # The sash under it is dark now, with only an edge of his colour.
    G.band([(.785, .017), (.765, .028), (.690, .030), (.670, .018)], SOOT if step == 3 else BLACK, -180, 180, 16, w=lambda z, a: hip, soft=.4)
    G.tied(G.B.at(.700, -60, .034), {'hips': .7, 'thighR': .3}, SOOT if step == 3 else BLACK, .27, .064, (-.82, -.56, 0), side=-1, dark=TEAL_D)
    b = G.band([(.752, .030), (.746, .036), (.704, .037), (.698, .030)], BROWN if step == 3 else UMBER, -180, 180, 16, w=lambda z, a: hip, soft=.2)
    G.buckle(G.B.at(.725, 0, .042), .060 if step == 3 else .066, hip, (0, -1, 0), IRON if step == 3 else R.BRASS, gem=step == 5)
    for a, z in ((-30, .046), (34, .052)):
        G.pouch(G.B.at(.688, a, .030), z, {'hips': .85, f'thigh{"L" if a > 0 else "R"}': .15}, A(math.sin(rad(a)), -math.cos(rad(a)), 0), UMBER if step == 3 else BLACK, BROWN if step == 3 else UMBER)
    G.pouch(G.B.at(.690, -128, .030), .062, {'hips': .85, 'thighR': .15}, A(math.sin(rad(-128)), -math.cos(rad(-128)), 0), UMBER, BROWN)
    return b


def collar(G, col, edge):
    """Open, and standing up behind."""
    s = G.band([(1.115, .050), (1.085, .030), (1.030, .012)], col, 40, 320, 12, soft=.3)
    M = G.M
    top = [G.B.at(1.115, a, .050) for a in np.linspace(40, 320, 13)]
    M.tube(top, [.006] * 13, {'chest': .4, 'neck': .6}, edge, n=4, mat=CLOTH, soft=.5)


def leather(F, M, G):
    # A jerkin, laced down the front, with a skirt in four panels.
    jerkin(F, M, G, UMBER, .014, TEAL)
    for a0, a1 in ((8, 82), (96, 156), (204, 264), (278, 352)):
        s = G.band([(.700, .030), (.60, .046), (.485, .060)], UMBER, a0, a1, 4, w=G.skirts(.70), edge=TEAL, edge_r=.0055, folds=.006, seed=2)
        M.stitches(s, (.25, 1.72), (3.75, 1.72), 7, WORN, .07)
    for z in np.linspace(.80, .93, 4):
        p, q = G.B.at(z, -7, .020), G.B.at(z + .022, 7, .020)
        M.tube([p, q], [.0045] * 2, G.B.on(z), ROPE, n=4, mat=CLOTH), M.tube([q * A(-1, 1, 1), p * A(-1, 1, 1)], [.0045] * 2, G.B.on(z), ROPE, n=4, mat=CLOTH)
    collar(G, UMBER, TEAL)
    belt(F, M, G, 3)
    blade(F, M, G, 3)
    quiver(F, M, G, 3)
    # Leather over the bare shoulder.
    a, b = F.RIG0.at('armR'), F.RIG0.at('foreR')
    G.plates(a + A(.004, 0, .010), b, (-.70, 0, .72), .092, 2, {'armR': .55, 'chest': .45}, {'armR': .85, 'chest': .15}, BROWN, lip=WORN, stud=IRON)


def jerkin(F, M, G, col, off, edge):
    """Leather over the chest, with gaps for the arms, open at the neck."""
    body = M.S[0]
    P, W = [], []
    for r in range(3, 8):
        ring = np.array([M.V[i] for i in body.idx[r]])
        d = ring - ring.mean(0)
        d[:, 2] = 0
        P.append(ring + d / (np.linalg.norm(d, axis=1)[:, None] + 1e-9) * off)
        W.append(WEIGHTS[r])
    skip = {(r, c) for r in (2, 3) for c in (2, 3, 8, 9)} | {(3, 0), (3, 11)}
    s = M.grid(np.array(P), lambda r, c: W[r], col, True, CLOTH, skip=skip, soft=.3)
    way = [P[4][1], P[3][1], P[3][0] * A(1, 1, 1) + A(0, 0, -.02), P[3][11], P[4][11]]
    M.tube(way, [.0065] * 5, {'chest': 1}, edge, n=4, mat=CLOTH, soft=.5)
    for c in (1, 11):
        for r0 in (0, 1, 2):
            pass
    return s


def mail(F, M, G):
    s = jerkin(F, M, G, BLACK, .012, IRON_D)
    G.chain(s, 1.5, 4, across=3, down=4)
    # Four bands about the middle, each over the next, open at the front where they buckle.
    for k, z in enumerate((.752, .812, .872)):
        G.lame(z, .070, .016 + .001 * k, 10 if k < 2 else 20, 350 if k < 2 else 340, UMBER if k % 2 else SOOT, 16)
    for z in (.785, .845):
        w = G.B.on(z)
        G.strap([G.B.at(z, a, .034) for a in (-17, -6, 6, 17)], .022, BROWN, w)
        G.buckle(G.B.at(z, 5, .042), .025, w, (0, -1, 0), R.BRASS)
    # A breast of two plates.
    for sg in (1, -1):
        P = [[G.B.at(z, sg * a, o) for a in np.linspace(9, 56 if z > .95 else 62, 5)] for z, o in ((1.018, .020), (.985, .030), (.935, .032), (.905, .024))]
        M.grid(np.array(P), lambda r, c: G.B.on((1.018, .985, .935, .905)[r]), SOOT, False, CLOTH, soft=.35, flip=sg > 0)
        M.tube(list(P[-1]), [.0055] * 5, {'chest': .8, 'spine': .2}, IRON, n=4, mat=METAL)
        M.tube([p[0] for p in P], [.0055] * 4, 'chest', IRON, n=4, mat=METAL)
    # Under the belt: chain, and over it bands in panels.
    c = G.band([(.700, .024), (.60, .036), (.515, .046), (.440, .052)], IRON_D, -146, 146, 18, w=G.skirts(.70), folds=.004)
    G.chain(c, 1.3, 3, across=2, down=4)
    for a0, a1 in ((14, 78), (92, 142), (218, 268), (282, 346)):
        for j, z in enumerate((.520, .605)):
            G.lame(z, .098, .050 - .010 * j, a0 - 360 * (a0 > 180), a1 - 360 * (a0 > 180), UMBER if j % 2 else SOOT, 4, w=G.skirts(.70))
    collar(G, BLACK, IRON)
    belt(F, M, G, 5)
    blade(F, M, G, 5)
    line = quiver(F, M, G, 5)
    a, b = F.RIG0.at('armR'), F.RIG0.at('foreR')
    G.plates(a + A(.006, 0, .014), b, (-.72, 0, .70), .108, 4, {'armR': .45, 'chest': .55}, {'armR': .92, 'chest': .08}, UMBER, stud=R.BRASS, drop=.44)
    a, b = F.RIG0.at('armL'), F.RIG0.at('foreL')
    G.plates(a + A(-.004, 0, .010), b, (.72, 0, .70), .092, 2, {'armL': .55, 'chest': .45}, {'armL': .85, 'chest': .15}, UMBER)


def earring(F, M, G, step):
    if step == 1:
        return
    up = lambda p: A(0, 0, 1.12) + (A(*p) - A(0, 0, 1.12)) * F.BIG
    c = up(F.RIG0.at('earR') + A(-.076, -.012, .035))
    t = np.linspace(0, 2 * math.pi, 9)
    M.tube([c + A(.004 * math.cos(x), math.cos(x) * .017, math.sin(x) * .019 - .012) for x in t], [.0042] * 9, 'earR', R.BRASS, n=4, mat=METAL)
    if step == 5:
        G.gem(c + A(-.004, -.004, -.036), .0095, 'earR', (-.5, -.85, 0))


def tail(F, M, G, step, body):
    """All his own now, but for a wrap: longer and fatter than he is."""
    rig = F.RIG0
    T = F.TAIL
    loop = M.hole(body, 1, 3, 5, 7)
    p = [rig.at(b) for b in T]
    p.append(p[-1] + A(0, .13, 0))
    path = [A(0, .11, .60), lerp(p[0], p[1], .55), p[1] + A(0, .04, 0), p[2] + A(0, .04, 0), p[3] + A(0, .04, 0), p[4] + A(0, .05, 0), p[5] + A(0, .04, 0), p[6] + A(0, .03, 0), p[7] + A(0, .0, 0), p[7] + A(0, .09, 0)]
    r = [0, .045, .068, .112, .152, .170, .164, .140, .100, .050]
    W = []
    for q in path:
        k = np.clip((q[1] - .10) / .13 - .5, 0, 6.999)
        i = int(k)
        W.append({T[i]: 1 - (k - i), T[i + 1]: k - i})
    W[1] = {'hips': .5, T[0]: .5}
    M.tube(path, r, W, [F.ORANGE_D, F.ORANGE_D, F.ORANGE_D, F.ORANGE, F.ORANGE, F.ORANGE, F.ORANGE, F.WHITE, F.WHITE], first=loop, tip=.045)
    # Wound near the root, where it would catch on things.
    col, edge = {1: (LINEN_D, None), 3: (UMBER, TEAL), 5: (SOOT, IRON)}[step]
    for j in range(3):
        c = lerp(path[1], path[3], .30 + .22 * j)
        rr = np.interp(.30 + .22 * j, [0, .42, 1], [.047, .070, .114])
        M.tube([c - A(0, .017, .003), c + A(0, .017, -.002)], [rr * 1.05, rr * 1.12], W[2], col, n=8, mat=CLOTH, soft=.3)
    if edge:
        c = lerp(path[1], path[3], .84)
        M.tube([c - A(0, .006, 0), c + A(0, .006, 0)], [.106, .108], W[2], edge, n=8, mat=CLOTH, soft=.3)


def half_cape(F, M, G, step):
    """Off the left shoulder, from the back of the neck round to the front of the arm."""
    C, Q = 10, 8
    a = np.radians(np.linspace(-26, 128, C))        # 0 is straight behind
    long = {1: .40, 3: .53, 5: .60}[step]
    rng = np.random.default_rng(5)
    tear = rng.uniform(0, 1, C)
    P = []
    for r in range(Q):
        t = r / (Q - 1)
        k = .124 + .165 * t ** .8
        P.append([A(math.sin(x) * k * 1.16, .012 + math.cos(x) * k * 1.05, 1.050 - long * t - .025 * (1 - math.cos(x)) * (1 - t) + .05 * (1 - math.cos(x)) * t + (tear[j] * (.10 if step == 1 else .028 if step == 3 else .0) if r == Q - 1 else 0)
                    + 0) * A(1 + .035 * t * math.cos(j * 2.6), 1 + .035 * t * math.cos(j * 2.6), 1) for j, x in enumerate(a)])
    P = np.array(P)

    def w(r, c):
        if r == 0:
            return 'chest'
        x = (math.degrees(a[c]) + 118) / 118
        i = int(np.clip(x, 0, 1.999))
        f = smooth(0, 1, min(1, x - i))
        side = 'RML'
        down = np.interp(r / (Q - 1), (0, .2, .4, .6, .8, 1), (0, 0, .15, .55, .9, 1))
        fast = .35 if r == 1 else 0
        out = {}
        for q, share in ((side[i], 1 - f), (side[i + 1], f)):
            for b, v in ((f'cape{q}1', 1 - down), (f'cape{q}2', down)):
                out[b] = out.get(b, 0) + share * v * (1 - fast)
        if fast:
            out['chest'] = fast
        return {b: v for b, v in out.items() if v > .02}
    col = {1: SACK, 3: WOOL, 5: WOOL_D}[step]
    g = M.grid(P, w, col, False, CLOTH, flip=False, soft=.5)
    G.brushed(g, col)
    M.cape_cell = (30, 34)
    if step == 1:
        for c, r, z, k in ((2.4, 4.4, 1.0, LINEN_D), (6.3, 2.6, .9, BROWN)):
            M.patch(g, (c, r), z, k, 9 * (1 if c > 4 else -1), stitch=ROPE)
        for c, r, z in ((4.4, 5.3, .7), (7.6, 4.7, .55), (1.1, 2.9, .4)):
            t = np.arange(7) * 2 * math.pi / 7
            M.decal(g, np.stack([np.cos(t), np.sin(t)], 1) * np.array([1, .7, 1.1, .8, 1, .65, .95])[:, None] * z / 2 + A(c, r), '#1c1718', .003)
    else:
        own = TEAL
        M.line(g, [(x, Q - 1.22) for x in np.linspace(.02, C - 1.02, C)], .16, own, .003, taper=False)
        M.line(g, [(C - 1.10, y) for y in np.linspace(.1, Q - 1.1, Q)], .12, own, .003, taper=False)
        M.line(g, [(.10, y) for y in np.linspace(.1, Q - 1.1, Q)], .12, own, .003, taper=False)
    # Where it is held: over the shoulder and across to the clasp.
    front = G.B.at(1.018, 34, .040)
    M.tube([P[0][-1], lerp(P[0][-1], front, .5) + A(.012, -.010, .012), front], [.016, .018, .014], 'chest', col, n=6, mat=CLOTH, soft=.4)
    roll = [P[0][c] + A(0, 0, .004) for c in range(C)]
    M.tube(roll, [.016 + .006 * math.sin(math.pi * c / (C - 1)) for c in range(C)], 'chest', col, n=6, tip=.01, base=True, mat=CLOTH, soft=.4)
    n = unit(A(.45, -.9, .15))
    if step == 1:
        M.tube([front, front + A(-.05, -.012, -.025), G.B.at(.99, 0, .030)], [.007] * 3, 'chest', ROPE, n=5, mat=CLOTH)
        M.ball(front, .020, 'chest', ROPE, n=6, rows=4, mat=CLOTH)
    elif step == 3:
        M.disc(front + n * .010, .026, 9, 'chest', IRON, n)
    else:
        M.disc(front + n * .010, .031, 10, 'chest', R.BRASS, n)
        G.gem(front + n * .024, .017, 'chest', n)
    M.cape, M.cape_rest = g, P


def settle(F, M):
    p = Pose(F.RIG0)
    p.chain(F.TAIL, [(0, .10, .60), (.05, .27, .46), (.16, .42, .40), (.32, .50, .50), (.44, .48, .70), (.47, .42, .92), (.40, .38, 1.10)])
    for s, sg in (('L', 1), ('R', -1)):
        p.reach(F.ARM[s], (sg * .235, -.03, .64), (sg * .5, .8, 0), None)
    q = np.array(M.V)[M.cape.idx]
    pin = np.zeros(q.shape[:2], bool)
    pin[0] = True
    q = hang(q, q.copy(), pin, F.balls(p, .045), steps=120, stiff=.9, bend=.25)
    for i in np.ndindex(q.shape[:2]):
        M.V[M.cape.idx[i]] = q[i]
