"""Bat's wardrobe: the shadow with the climber's rope across his body (Ed, 2026-12-28): a hood whose edge is brass, with his fringe out from
under it in every outfit, a ruff of his own fur, a ragged vest, a wine-red sash, his rope and his hook, wrapped wrists, great baggy trousers
gathered at the calf, and hi-tops a size too big (Ed: "And hitops!"). His wings hang behind him like a cloak. Everything here is in metres.
"""
import math
import numpy as np
from crewkit import *
import faces
import painted
import rogue as R
from rogue import *

OWN = ('#4a1526', '#a02c48', '#f08aa0')       # his wine red, as a cut stone
FURRY, FUR_D, FUR_L = '#5d3f66', '#402b48', '#6d4c74'
PALE, PALE_D, PALE_L = '#ab7c60', '#87604a', '#c2967a'
HOOD, HOOD_D = '#3f2f4a', '#231829'
VEST, VEST_D = '#4a363d', '#33252b'
PANTS, PANTS_D, PANTS_L = '#3c3d49', '#2e2f3a', '#4a4b58'
WINE, WINE_D, WINE_L = '#8f2c42', '#6a1f32', '#a63e54'
SKINS, BONY = ('#8a4159', '#7c384f', '#94485f', '#7c384f'), '#563a5c'
CLAW, CORD, CORD_L, CORD_D = '#ece4d2', '#a8925c', '#bda86f', '#8a7647'
GOLD = '#b98438'
# By the outfit: his hood and its shade, his vest and its torn edge, his trousers (itself, dark, light), his sash (itself, dark, light).
HOODS = ByStep({1: ('#6b5c4a', '#473b2f'), 2: (HOOD, HOOD_D), 3: (HOOD, HOOD_D), 5: ('#2f2438', '#1b1420')})
VESTS = ByStep({1: (SACK, SACK_D), 3: (VEST, VEST_D), 5: ('#2f2429', '#211a1e')})
TROUSERS = ByStep({1: ('#575048', '#463f38', '#676055'), 3: (PANTS, PANTS_D, PANTS_L), 5: ('#2c2c37', '#212129', '#393a47')})
SASHES = ByStep({1: ('#7c5148', '#5f3d37', '#8d6258'), 2: (WINE, WINE_D, WINE_L), 3: (WINE, WINE_D, WINE_L)})
SASHES[5] = SASHES[3]
STUFFS.update({*sum(map(list, [*HOODS.values(), *VESTS.values(), *TROUSERS.values(), *SASHES.values()]), []), VEST, VEST_D, PANTS, PANTS_D, PANTS_L, WINE, WINE_D, WINE_L, CORD, CORD_L, CORD_D})
ROWS = [(.66, .130, .092, .108), (.72, .136, .098, .110), (.78, .118, .090, .096), (.84, .106, .084, .088), (.92, .128, .097, .100), (1.00, .158, .112, .106), (1.07, .160, .102, .102),
        (1.12, .118, .082, .088), (1.17, .062, .058, .060)]
WEIGHTS = [{'hips': 1}, {'hips': 1}, {'hips': .7, 'spine': .3}, {'hips': .2, 'spine': .8}, {'spine': .6, 'chest': .4}, {'chest': 1}, {'chest': 1}, {'chest': .8, 'neck': .2}, {'chest': .3, 'neck': .7}]
WAIST = {'hips': .75, 'spine': .25}

REST = dict(up=24, low=-48, tilt=-2, look=(.24, 0), browL=13, browR=1, browtilt=5, cock=4, browbend=6, smile=.35, skew=.55)       # half asleep, and one brow up
SKIN = dict(fur=FURRY, deep=FUR_D, pale=PALE, lid='#4a3152')


def make(F, step):
    F.FACES = faces.feelings(F, REST, sly=dict(up=12, skew=.6), alert=dict(up=70))

    def made(face='neutral', curl=(.25, .25), face_extra=None, folds=None):
        M = Model(F.RIG0, folds)
        f = {**FACE, **(F.FACES[face] if isinstance(face, str) else face)}
        f.update(face_extra or {})
        G = Wardrobe(M, Body(ROWS, WEIGHTS), F.RIG0, OWN)
        trunk(M, step)
        for s, sg in (('L', 1), ('R', -1)):
            leg(F, M, s, sg, step)
            arm(F, M, G, s, sg, curl[sg < 0], step)
            wing(F, M, s, sg)
        ByStep({1: rags, 2: patched, 3: lambda *_: None, 4: hard, 5: mail})[step](F, M, G)
        sash(M, G, step)
        rope(M, G, .020 if step > 3 else 0)
        hook(M, step)
        (pleats if step == 5 else ruff)(M, G)          # "I like the ruff for his fancy outfit" (Ed)
        skull = painted.bat(M, F.MID, F.HEAD, f, SKIN)
        ears(F, M)
        hood(F, M, G, skull, step)
        hood_down(M, G, step)
        M.cape = M.scarf = None
        G.weather()
        F.build(M)
        return M
    return made


def trunk(M, step):
    n = 12
    th = np.arange(n) * 2 * math.pi / n
    P = [np.stack([np.sin(th) * w, .01 - np.cos(th) * np.where(np.cos(th) > 0, fr, bk), np.full(n, z)], 1) for z, w, fr, bk in ROWS]
    s = M.grid(P, WEIGHTS, lambda r, c: FURRY if r >= 7 or r == 6 and c in (0, 11) else VESTS[step][0], True, CLOTH, soft=.35)
    for z in (.955, 1.005, 1.055) if step < 4 else ():       # laced
        for w in (1, -1):
            M.tube([A(w * .014, -.104 - .02 * (z - .95) / .1, z), A(-w * .014, -.104 - .02 * (z - .92) / .1, z + .034)], [.0036] * 2, 'chest', TAN, n=3, mat=CLOTH)
    return s


def leg(F, M, s, sg, step):
    """Baggy to the calf, where a strap gathers it, and a thin bare shin below."""
    PANTS, PANTS_D, PANTS_L = TROUSERS[step]
    t, k, q = f'thigh{s}', f'shin{s}', f'foot{s}'
    if sg > 0:
        M.ball((0, .012, .705), (.134, .110, .084), 'hips', PANTS_D, n=8, rows=4, mat=CLOTH)
    path = [A(sg * x, y, z) for x, y, z in ((.058, .012, .745), (.078, .010, .672), (.102, .002, .570), (.114, -.008, .462), (.113, -.006, .365), (.106, .000, .296), (.101, .004, .262))]
    g = M.tube(path, [(.080, .096), (.108, .116), (.127, .130), (.134, .136), (.126, .128), (.088, .090), (.044, .046)],
               [{'hips': .85, t: .15}, {t: .65, 'hips': .35}, {t: .97, k: .03}, {t: .70, k: .30}, {t: .28, k: .72}, k, k], lambda r, c: (PANTS, PANTS_L, PANTS, PANTS_D, PANTS)[(c + r // 3) % 5], n=11, mat=CLOTH, soft=.25)
    rng = np.random.default_rng(5 + sg)
    for r in range(1, 6):          # its folds
        for c in range(11):
            v = M.V[g.idx[r][c]]
            v[:2] = path[r][:2] + (v[:2] - path[r][:2]) * (1 - (.10 if c % 2 else -.02) + rng.uniform(-.03, .03))
            v[2] += rng.uniform(-.012, .012)
    if step < 3:         # let out with whatever there was
        M.patch(g, (2.6 if sg > 0 else 7.6, 3.4), 1.1, SACK if step == 1 else WINE_D, 8 * sg, stitch=ROPE), M.patch(g, (4.4 if sg > 0 else 6.0, 2.1), .8, LINEN_D, -10, stitch=ROPE)
    b, c = path[-1], F.RIG0.at(q)
    M.tube([b + A(0, 0, .012), b - A(0, 0, .010)], [.051, .051], k, BROWN, n=9, base=True, mat=CLOTH, soft=.3)
    M.tube([b + A(0, 0, .02), lerp(b, c, .45), c + A(0, 0, .010), c - A(0, 0, .030)], [.038, .034, .030, .036], [k, k, {k: .5, q: .5}, q], [FURRY, FUR_D, FUR_D], n=8, tip=.01)
    f = A(c[0], c[1], 0)
    since = len(M.V)
    M.tube([f + A(0, .048, .032), f + A(0, .010, .044), f + A(sg * .004, -.055, .036), f + A(sg * .006, -.100, .027)], [(.022, .020), (.030, .030), (.033, .025), (.035, .019)], q, FUR_D, n=6, tip=.008, phase=math.pi / 6)
    for i in range(4):
        x = (i - 1.5) / 1.5
        o = f + A(sg * .006 + x * .026, -.096 + abs(x) * .010, .023)
        d = unit(A(x * .28 + sg * .04, -1, -.06))
        M.tube([o, o + d * .044], [.0155, .0125], q, FURRY, n=4, tip=.003)
        M.tube([o + d * .040 + A(0, 0, .003), o + d * .054 + A(0, 0, .004)], [.0085, .0055], q, CLAW, n=3, tip=.022, mat=METAL)
    for v in M.V[since:]:       # a sole to stand on
        v[2] = 0 if v[2] < .016 else v[2]
    shoe(M, step, sg, lambda p: p + f, 'shoe' + s, 'cuff' + s)
    # The same pair hung round his neck, toes to the floor as he hangs: his head is down there.
    o = A(sg * .262, -.020, 1.255)
    lean = rz(sg * 24) @ rx(-38) @ rz(180) @ rx(180)
    shoe(M, step, sg, lambda p: o + lean @ (p - A(0, -.05, .17)) * .96, 'pair', 'pair', worn=False)
    M.tube([A(sg * .060, -.085, 1.140), A(sg * .175, -.100, 1.170), o], [.0052] * 3, 'pair', LACE, n=3, mat=CLOTH)


LACE, PALE_SOLE = '#d9cdb2', '#cfc2a4'
# The left and the right (its cloth, and darker), the toe's cap, the tongue, and what is along its top.
SHOES = ByStep({1: (('#7d6c4f', '#5c4f39'), ('#5f6652', '#474d3d'), '#9a8d70', SACK_D, None), 2: (('#6b4a3a', '#4f372b'), ('#6b4a3a', '#4f372b'), '#b5a785', SACK, None),
                3: ((WINE_D, '#4d1725'), (WINE_D, '#4d1725'), PALE_SOLE, WINE, None), 4: (('#4a3428', '#35251d'), ('#4a3428', '#35251d'), PALE_SOLE, WINE_D, WORN), 5: (('#2a2127', '#1c161a'), ('#2a2127', '#1c161a'), '#3a2c34', WINE_D, GOLD)})
STUFFS.update({LACE, PALE_SOLE})
# Half of the way round his sole, from the toe to the heel.
LAST = ((0, -.212), (.034, -.200), (.054, -.166), (.060, -.112), (.047, -.040), (.041, .022), (.033, .062), (0, .076))


def shoe(M, step, sg, put, low, high, worn=True):
    """A hi-top such as anybody's elder brother has, but of leather and canvas: a thick pale sole, a round cap at the toe, its tongue out, and one
    lace come undone. put: takes a place on the shoe, whose ankle is over nothing, to where it is. low, high: its bones, at the foot and over the ankle."""
    left, right, cap, tongue, edge = SHOES[step]
    col, dark = left if sg > 0 else right
    way = [A(x, y, 0) for x, y in LAST] + [A(-x, y, 0) for x, y in LAST[-2:0:-1]]
    spring = lambda q: A(0, 0, .010 * float(smooth(-.150, -.212, q[1])))
    s = M.grid(np.array([[put((q - A(0, -.06, 0)) * A(k, k, 1) + A(0, -.06, z) + spring(q)) for q in way] for z, k in ((0, .97), (.015, 1.02), (.032, 1.0), (.034, .90))]), low, PALE_SOLE, True, CLOTH, soft=.25)
    if worn:
        M.cap(s.row(0), put(A(0, -.06, 0)), low, '#8f8266', CLOTH, .1, flip=True)
    mid = {low: .5, high: .5} if low != high else low
    M.tube([put(A(0, y, z)) for y, z in ((-.196, .044), (-.160, .052), (-.108, .060), (-.052, .072), (.004, .078))], [(.022, .012), (.047, .026), (.052, .036), (.044, .046), (.040, .046)], low, lambda r, c: col if c % 3 else dark, n=8, up=put(A(0, 0, 1)) - put(A(0, 0, 0)), tip=.03, mat=CLOTH, soft=.3)
    M.ball(put(A(0, -.164, .042)), (.054, .050, .034), low, cap, n=8, rows=4, mat=CLOTH, soft=.5, R=np.stack([put(e) - put(A(0, 0, 0)) for e in np.eye(3)], 1))
    top = M.tube([put(A(0, y, z)) for y, z in ((.026, .036), (.018, .080), (.010, .124), (.008, .166), (.008, .158))], [(.039, .050), (.042, .052), (.044, .050), (.051, .057), (.040, .046)], [low, low, mid, high, high], lambda r, c: dark if r == 3 or c in (0, 4) else col, n=9, up=put(A(0, 1, 0)) - put(A(0, 0, 0)), mat=CLOTH, soft=.3)
    if edge:
        ring = [M.V[i] for i in top.row(3)]
        M.tube(ring + ring[:1], [.0052] * 10, high, edge, n=3, mat=CLOTH, soft=.4)
    P = [[put(A(x * w, y, z)) for x, y in ((-1, y0 + .008), (0, y0), (1, y0 + .008))] for w, y0, z in ((.020, -.052, .112), (.026, -.056, .150), (.028, -.080, .194), (.016, -.092, .206))]
    M.grid(np.array(P), high, tongue, False, CLOTH, soft=.3)
    if not worn:
        return
    # Laced over the tongue; the last lace is not.
    for i, (y, z, w) in enumerate(((-.112, .098, .022), (-.084, .110, .024), (-.062, .128, .026), (-.052, .150, .027))):
        q = low if i < 2 else mid
        for k in (1, -1):
            M.tube([put(A(k * w, y + .012, z - .012)), put(A(-k * w * .9, y - .006, z + .010))], [.0050] * 2, q, LACE, n=3, mat=CLOTH)
    o = A(0, -.066, .160)
    for line in ((o, A(.030, -.086, .168), A(.040, -.080, .150), o), (o, A(-.034, -.084, .150), A(-.046, -.090, .104), A(-.056, -.106, .050), A(-.066, -.130, .012))) if sg > 0 else ((o, A(.030, -.086, .168), A(.040, -.080, .150), o), (o, A(-.030, -.086, .168), A(-.040, -.080, .150), o)):
        M.tube([put(p) for p in line], [.0048] * len(line), high if len(line) == 4 else [high, high, mid, low, low], LACE, n=3, tip=.004, mat=CLOTH)
    if step == 1 and sg > 0:         # worn out at the toe
        for x in (-.026, 0, .026):
            M.tube([put(A(x, -.186 + abs(x) * .3, .044)), put(A(x * 1.1, -.214 + abs(x) * .3, .042))], [.0105, .0075], low, CLAW, n=4, tip=.026, mat=METAL)


def arm(F, M, G, s, sg, curl, step):
    u, v, w = F.ARM[s]
    a, b, c = (F.RIG0.at(k) for k in (u, v, w))
    d = unit(c - b)
    M.tube([a + A(-sg * .050, 0, -.012), a, lerp(a, b, .45), b, lerp(b, c, .30), lerp(b, c, .72), c], [.048, .054, .045, .039, .042, .034, .029],
           ['chest', {u: .7, 'chest': .3}, u, {u: .5, v: .5}, v, v, {v: .6, w: .4}], [FURRY, FURRY, FURRY, FUR_L, FURRY, FUR_D], n=8, up=(0, -1, 0), tip=.005, base=True)
    # The edge of the vest, torn off at the shoulder.
    M.tube([lerp(a, b, -.12), lerp(a, b, .06), lerp(a, b, .13)], [.066, .064, .058], {u: .55, 'chest': .45}, VESTS[step][1], n=8, up=(0, -1, 0), mat=CLOTH, soft=.3)
    since = len(M.T)
    paw(M, sg, c, d, (-sg * .8, 0, -.4), w, FUR_D, curl, 1.16, claw=CLAW, fbone=f'fing{s}', fingers=4, flen=1.12)
    M.T[since:] = [(*t[:4], METAL if t[3] == CLAW else t[4], *t[5:]) for t in M.T[since:]]
    if step > 3:         # a plate over the wraps, from his elbow to his wrist
        d = unit(c - b)
        out = unit(A(sg * .92, -.40, .10) - d * A(sg * .92, -.40, .10).dot(d))
        side = unit(np.cross(d, out))
        P = np.array([[lerp(b, c, t) + out * math.cos(rad(a)) * r + side * math.sin(rad(a)) * r for a in (-78, -40, 0, 40, 78)] for t, r in ((.06, .070), (.18, .062), (.52, .058), (.88, .053), (.96, .056))])
        flip = np.dot(np.cross(P[1][3] - P[1][2], P[2][2] - P[1][2]), out) < 0
        M.grid(P, v, lambda r, _: (WORN if step == 4 else IRON) if r in (0, 3) else HIDE_ if step == 4 else IRON_D, False, CLOTH if step == 4 else METAL, soft=.3, flip=flip)
    if step == 5:
        G.chain(G.round(a, b, (.16, .55, .98), (.062, .055, .049), {u: .85, v: .15}, IRON_D, n=9), 0, 2, across=2, down=4)
    G.wraps(b, c, .42, .98, .046, .040, v, BROWN if step > 1 else SACK_D, 4, seed=5 + sg)
    G.wraps(b, c, .52, .84, .050, .045, v, LINEN if sg > 0 else SACK, 2, seed=8 + sg)


def wing(F, M, s, sg):
    """Folded, as it hangs behind him: from there its bones spread it."""
    m = A(sg, 1, 1)
    ray = [f'ray{i}{s}' for i in range(5)]
    root, elbow, wrist = (F.RIG0.at(b + s) for b in ('wing', 'span', 'ray0'))
    D = [d * m for d in F.FOLDED[2:]]
    L = F.LONG[2:]
    M.tube([root - unit(elbow - root) * .03, root, lerp(root, elbow, .6), elbow, lerp(elbow, wrist, .4), wrist], [.020, .026, .021, .019, .016, .015], ['chest', {'wing' + s: .6, 'chest': .4}, 'wing' + s, {'wing' + s: .5, 'span' + s: .5}, 'span' + s, 'span' + s], BONY, n=6, tip=.012)
    M.tube([wrist, wrist + A(sg * .006, .004, .030), wrist + A(sg * .010, -.014, .052)], [.012, .010, .006], 'span' + s, CLAW, n=4, tip=.020, mat=METAL)
    for i in range(5):
        M.tube([wrist, wrist + D[i] * L[i] * .36, wrist + D[i] * L[i]], [.0125, .0095, .0045], ray[i], BONY, n=4, tip=.010)
    # The skin: one sheet over all five, which sags a little between them, and is cut up into a bow at its hem.
    T = (.03, .22, .44, .66, .84, 1)
    mid = (.03, .22, .43, .62, .76, .84)
    back = A(0, 1, 0)
    P, W = [], []
    for r in range(6):
        row, ww = [], []
        for i in range(5):
            row.append(wrist + D[i] * L[i] * T[r]), ww.append(ray[i])
            if i < 4:
                q = (D[i] * L[i] + D[i + 1] * L[i + 1]) / 2 * mid[r]
                row.append(wrist + q - back * .034 * math.sin(math.pi * min(1, T[r] * 1.1) * .8)), ww.append({ray[i]: .5, ray[i + 1]: .5})
        P.append(row), W.append(ww)
    M.grid(np.array(P), lambda r, c: W[r][c], lambda r, c: SKINS[c // 2] if r else BONY, False, CLOTH, soft=.5, flip=sg < 0)
    # And from the first of them to his back.
    P, W = [], []
    for r, u in enumerate((.02, .30, .58, .80, 1)):
        k = min(1, u / .58)
        on = lerp(wrist, elbow, k) if u <= .58 else lerp(elbow, root, (u - .58) / .42)
        own = 'span' + s if u < .5 else {'span' + s: .5, 'wing' + s: .5} if u < .6 else 'wing' + s if u < .9 else {'wing' + s: .5, 'chest': .5}
        out = wrist + D[0] * L[0] * u
        half = lerp(on, out, .5) + A(0, 0, .10 * u ** 3)
        P.append([on, half, out])
        o = own if isinstance(own, dict) else {own: 1}
        W.append([own, {**{b: v * .5 for b, v in o.items()}, ray[0]: .5}, ray[0]])
    M.grid(np.array(P), lambda r, c: W[r][c], SKINS[1], False, CLOTH, soft=.5, flip=sg > 0)


def sash(M, G, step):
    WINE, WINE_D, WINE_L = SASHES[step]
    G.band([(.812, .014), (.796, .026), (.752, .030), (.722, .030), (.706, .018)], lambda r, c: (WINE, WINE_L, WINE, WINE_D)[(r + c // 5) % 4], -180, 180, 16, w=lambda z, a: WAIST, soft=.4, folds=.003)
    for z, o, l in ((.783, .031, 5), (.742, .034, -7)):
        path = [G.B.at(z + .010 * math.sin(rad(a + l * 20)), a, o) for a in range(-180, 181, 24)]
        M.tube(path, [.0085] * len(path), WAIST, WINE_D if z > .76 else WINE_L, n=5, mat=CLOTH, soft=.5)
    o = A(-.092, -.112, .765)
    M.ball(o, (.030, .024, .028), WAIST, WINE_L, n=8, rows=4, mat=CLOTH, soft=.4)
    for w0, w1, l, dy, col in ((.018, .046, .235, -.020, WINE), (.014, .034, .165, -.030, WINE_D)):
        P = [[o + A(x * lerp(w0, w1, t) - .022 * t * (1 if col == WINE else -1.4), dy * math.sin(math.pi * min(1, t * .8 + .1)) - .006 * math.cos(x * 5), -l * t + (.022 * (x + 1) / 2 if t == 1 else 0)) for x in (-1, -.35, .35, 1)] for t in (0, .3, .6, 1)]
        M.grid(np.array(P), 'sash', lambda r, c: col if c != 1 else (WINE_L if col == WINE else WINE), False, CLOTH, soft=.35)


def rope(M, G, out=0.):
    """Wound and slung: over his left shoulder, across his chest to his right hip, and up over his back."""
    way = [(.118, .005, 1.142), (.092, -.092, 1.090), (.040, -.126, 1.010), (-.030, -.120, .925), (-.098, -.088, .850), (-.140, -.005, .812), (-.108, .080, .842), (-.030, .122, .925), (.050, .128, 1.020), (.104, .086, 1.105)]
    way = [tuple(A(*p) + unit(A(p[0], p[1] - .01, 0)) * out + A(0, 0, out if p[2] > 1.08 else 0)) for p in way]
    q = unit(A(.78, 0, -.62))
    rng = np.random.default_rng(6)
    for i in range(5):
        P = [A(*p) + q * ((i - 2) * .0205 + rng.uniform(-.004, .004)) + A(0, -.005 if p[1] < 0 else .005, 0) * (i % 2) for p in way]
        P.append(P[0])
        M.tube(P, [.0118] * len(P), [G.B.on(p[2]) for p in P], (CORD, CORD_L, CORD, CORD_D, CORD)[i], n=4, mat=CLOTH, soft=.4)
    on = G.B.on(.9)
    for line in ([(-.078, -.112, .920), (-.046, -.146, .918), (-.010, -.142, .880), (-.024, -.120, .858)], [(-.064, -.122, .884), (-.028, -.150, .904), (.008, -.138, .926)]):
        M.tube([A(*p) - A(0, out, 0) for p in line], [.0125] * len(line), on, CORD_L, n=5, tip=.004, base=True, mat=CLOTH, soft=.4)


def hook(M, step):
    IRON, IRON_L = (RUST, '#8a6350') if step == 1 else (R.IRON, R.IRON_L)
    """Three iron claws, at his left hip."""
    w = {'hips': .8, 'thighL': .2}
    t = A(.128, -.122, .760)
    M.tube([t + A(0, .012, .045), t + A(.006, -.008, .015), t], [.0065] * 3, w, CORD, n=4, mat=CLOTH)
    f = A(.140, -.150, .640)
    M.tube([t, lerp(t, f, .5), f], [.0085, .0095, .0100], w, IRON, n=5, tip=.008, base=True, mat=METAL)
    d = unit(f - t)
    x = unit(np.cross(d, A(0, 1, 0)))
    y = np.cross(d, x)
    for a in (90, 210, 330):
        o = x * math.cos(rad(a)) + y * math.sin(rad(a)) * .55
        M.tube([f - d * .010, f + o * .026 + d * .008, f + o * .050 - d * .012, f + o * .056 - d * .042], [.0075, .0075, .0065, .0045], w, IRON_L if a == 330 else IRON, n=4, tip=.014, mat=METAL)


def ruff(M, G):
    """The thick collar of his own fur: four rings of locks, each over the last."""
    rng = np.random.default_rng(4)
    for ring, (z, wide, long, n, out) in enumerate(((1.116, .150, .084, 15, .62), (1.142, .138, .084, 14, .78), (1.166, .124, .076, 13, .98), (1.182, .098, .068, 11, 1.3))):
        for i in range(n):
            a = 2 * math.pi * (i + .5 * (ring % 2) + rng.uniform(-.12, .12)) / n
            o = A(math.sin(a), -math.cos(a), 0)
            c = A(0, -.002, z) + o * A(wide, wide * .84, 0) - A(0, 0, .014 * (o[1] < 0) * -o[1])
            d = unit(o * out + A(0, 0, -.85))
            side = unit(np.cross(d, o))
            up = unit(np.cross(side, d))
            up = up if up @ o > 0 else -up
            l, h = long * rng.uniform(.85, 1.2), wide * .235
            w = {'chest': .62, 'neck': .38}
            v = [M.vert(q, w) for q in (c - side * h - d * .022, c + side * h - d * .022, c + up * .020, c + d * l * .45 - side * h * .8, c + d * l * .45 + side * h * .8, c + d * l * .5 + up * .018, c + d * l)]
            col = (PALE_D, PALE, PALE_L, PALE)[ring] if rng.random() < .7 else PALE
            for t in ((0, 2, 3), (2, 5, 3), (2, 1, 4), (2, 4, 5), (3, 5, 6), (5, 4, 6)):
                q = [v[j] for j in t]
                n_ = np.cross(M.V[q[1]] - M.V[q[0]], M.V[q[2]] - M.V[q[0]])
                M.tri(*(q if n_ @ up > 0 else q[::-1]), col, FUR, .3)


def hood_down(M, G, step):
    """The same hood on his shoulders: it is on a bone of its own that is folded away to nothing, as the one on his head is when this is not."""
    col, dark = HOODS[step]
    G.loop((0, .024, 1.158), .132, .118, .030, .044, .022, 'cowl', (col, dark, col, col, dark, col, col), n=14, m=6, seed=1.)
    M.ball((0, .158, 1.098), (.104, .052, .078), 'cowl', lambda r, c: (col, dark)[(r + c) % 3 == 0], n=9, rows=5, mat=CLOTH, soft=.4)
    ring = [A(math.sin(a) * .128, .030 - math.cos(a) * .112, 1.196 - .022 * (.5 + .5 * math.cos(a)) + .010 * math.sin(a * 3)) for a in np.linspace(0, 2 * math.pi, 15)]
    M.tube(ring, [.0085] * 15, 'cowl', GOLD if step > 2 else dark, n=4, mat=CLOTH, soft=.5)


def pleats(M, G):
    """A ruff such as people wear, of starched linen in one long fold."""
    n = 40
    w = {'chest': .5, 'neck': .5}
    P = []
    for r, (wide, k) in enumerate(((.084, .35), (.165, .85), (.246, 1))):
        P.append([A(math.sin(a) * wide, -math.cos(a) * wide * .92 - .006, 1.176 - .004 * r - .020 * math.cos(a) * (r + 1) / 2 + (.033 if i % 2 else -.033) * k) for i, a in enumerate(np.arange(n) * 2 * math.pi / n)])
    P = np.array(P)
    M.grid(P, w, lambda r, c: ('#efe6d2', '#cdc1a8')[c % 2], True, CLOTH, soft=.1, flip=True)
    M.grid(np.array([P[2], P[2] * A(1.028, 1.028, 1) - A(0, 0, .003)]), w, WINE, True, CLOTH, soft=.1, flip=True)


def rags(F, M, G):
    G.band([(1.055, .008), (.96, .012), (.86, .012), (.80, .020)], LINEN_D, 60, 200, 9, ragged=.03, seed=6)
    G.band([(.745, .024), (.68, .034), (.62, .040)], SACK, -46, 46, 7, w=G.skirts(.74), ragged=.06, seed=7)


def patched(F, M, G):
    G.band([(1.055, .008), (.96, .012), (.86, .012), (.80, .018)], BROWN, 70, 170, 6, seed=6)


def hard(F, M, G):
    G.hardened(lambda s: [], None, [(.865, .070, .008), (.930, .072, .009)], .118)


def mail(F, M, G):
    s = G.band([(1.085, .006), (1.02, .010), (.94, .010), (.85, .012)], IRON_D, -180, 180, 16)
    G.chain(s, .2, 2.2, across=2, down=4)
    for k, z in enumerate((.828, .884, .940)):
        G.lame(z, .066, .010 + .001 * k, 9, 351, UMBER if k % 2 else SOOT, 16, lip=IRON)
    for sg in (1, -1):
        for j, (z, o) in enumerate(((.585, .068), (.650, .054))):
            G.lame(z, .076, o, *sorted((sg * 40, sg * 140)), UMBER if j else SOOT, 6, lip=IRON, w=G.skirts(.74))
    for s, sg in (('L', 1), ('R', -1)):
        a, b = F.RIG0.at('arm' + s), F.RIG0.at('fore' + s)
        G.plates(a + A(-sg * .002, 0, .012), b, (sg * .74, 0, .68), .114, 3, {'arm' + s: .45, 'chest': .55}, {'arm' + s: .92, 'chest': .08}, UMBER, lip=IRON, stud=R.BRASS, drop=.44)


EAR = [(a, w, c) for a, w, c in ((0, .058, 0), (.060, .084, .0), (.145, .086, .004), (.225, .056, .010), (.285, .016, .010))]


def ears(F, M):
    for sd, b in ((1, 'earL'), (-1, 'earR')):
        o = F.RIG0.at(b)
        ear(M, sd, o, (sd * .40, .05, 1), (sd * .30, -1, .05), [(a * F.HEAD, w * F.HEAD, c * F.HEAD) for a, w, c in EAR], b, FURRY, '#bd7378', rim=FUR_D, tipcol=FUR_D, tipn=1, dish=.95)


def hood(F, M, G, skull, step):
    """Deep, and cut for his ears; its foot goes into his ruff. It is on a bone of its own, so that it can be let down."""
    HOOD, HOOD_D = HOODS[step]
    k = F.HEAD * A(.915, .915, .72)       # no lower than his jaw, or it would be over the ruff
    s = faces.cowl(M, F.MID + A(0, .004, .046), k, HOOD, HOOD_D, tuck=.60, peak=.010, brim=.006, droop=.030, over=.030, open_=.040, edge=GOLD if step > 2 else None, edge_r=.0085, head='hood', neck='hood', chest='hood')
    painted.hollow(M, s, skull, bone='hood')
    G.brushed(s, HOOD, 60, seed=31)
    if step < 3:
        M.patch(s, (3.6, 2.9), .9, LINEN_D if step == 1 else VEST, 14, stitch=ROPE), M.patch(s, (8.6, 3.2), .8, BROWN, -10, stitch=ROPE)
    G.wide.add(M.S.index(s))
    for sd, b in ((1, 'earL'), (-1, 'earR')):
        o, d = F.RIG0.at(b), unit(A(sd * .40, .05, 1))
        M.tube([o + d * .030, o + d * .060], [(.090, .050), (.086, .046)], 'hood', HOOD_D, n=9, up=(0, -1, 0), mat=CLOTH, soft=.4)
