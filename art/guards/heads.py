"""The nine heads, with their hats, and what hangs behind each beast."""
from guard import *

# How a guard's face is set: lids half down, brows up, mouth turned down. He is important.
PROUD = dict(up=30, low=-46, tilt=0, brow=10, browtilt=0, browbend=8, smile=-.7)
FACES = {
    'proud': PROUD,
    'awake': dict(up=74, low=-66, iris=.70, pupil=.8, brow=26, browbend=8, browtilt=6, jaw=14, smile=-.3),
    'asleep': dict(up=-14, low=-16, brow=6, browtilt=10, jaw=9, smile=.5),
    'dazed': dict(upL=30, upR=-6, lowL=-50, lowR=-10, iris=.5, look=(.3, .3), brow=16, browtilt=24, jaw=16, smile=.9),
    'pleased': dict(up=26, low=16, brow=20, browbend=10, jaw=4, smile=1.1),
}


def face_of(f, over=None):
    d = {**FACE, **(FACES[f] if isinstance(f, str) else f)}; d.update(over or {}); return d


def cheeks(H, f, x, y, z, k=.0045, up=.016, out=.016):
    sm, puff = f['smile'], f['puff']

    def bend(p):
        p = np.array(p, float); q = p - H; ax = np.abs(q[..., 0]); e = np.exp(-((ax - x) ** 2 + (q[..., 1] - y) ** 2 + (q[..., 2] - z) ** 2) / k)
        p[..., 2] += e * (up * max(sm, 0) + up * puff); p[..., 0] += np.sign(q[..., 0]) * e * out * (puff + max(sm, 0) * .5); return p
    return bend


def ball_head(M, H, skull, axis, col, n, nose, back, bend=lambda p: p, moves=(), soft=.6, w='head'):
    P = rounds(skull, axis, n)
    if moves: P = pull(P, moves)
    P = bend(P + H); s = M.grid(P, w, col, True, FUR, flip=True, soft=soft)
    M.cap(s.row(0), bend(H + A(*nose)), w, lambda i: col(0, i), FUR, soft=soft); M.cap(s.row(-1), H + A(*back), w, lambda i: col(len(axis) - 2, i), FUR, flip=True, soft=soft); return s


def moustache(M, H, pts, r, col, w='head'):
    for g in (1, -1): M.tube([H + A(g * x, y, z) for x, y, z in pts], r, w, col, n=6, base=True, tip=.012, soft=.6)


def tail(M, B, r, col, L=None, n=7, tip=.03, y0=None, tipcol=None):
    """A tail on the five tail bones."""
    p = [B.rig.at(f'tail{i}') for i in range(5)]; p = [p[0] - A(0, .06, 0)] + p + [p[-1] + A(0, .11, 0)]
    W = ['tail0', 'tail0', {'tail0': .5, 'tail1': .5}, {'tail1': .5, 'tail2': .5}, {'tail2': .5, 'tail3': .5}, {'tail3': .4, 'tail4': .6}, 'tail4']
    M.tube(p, r, W, col, n=n, tip=tip, soft=.7, tipcol=tipcol)


# ---------------------------------------------------------------- mice: white, stout, moustached
def mouse(M, B, hs, f):
    neck(M, B, '#f7f1ea', .085); H = B.H0 + A(0, 0, .145); st = len(M.V); W1, W2, PK = '#f7f1ea', '#e4dad4', '#f0a79f'; bend = cheeks(H, f, .115, -.13, -.068)
    skull = blend((ell((0, .02, .02), (.205, .18, .175)), 0), (both(ell((.115, -.075, -.070), (.108, .10, .092))), .08), (ell((0, -.165, -.055), (.070, .085, .055)), .09))
    ball_head(M, H, skull, [((0, -.215, -.045), 55), ((0, -.190, -.048), 86), ((0, -.150, -.045), 72), ((0, -.085, -.02), 62), ((0, -.04, 0), 74), ((0, .0, 0), 95), ((0, .02, 0), 140)], lambda r, c: W1, 14, (0, -.252, -.045), (0, .20, .03), bend)
    M.ball(H + A(0, -.262, -.024), (.027, .022, .021), 'head', '#d9736e', n=7, rows=4, soft=.9)
    jaw(M, H + A(0, -.09, -.108), [(-.01, .062, .012, 0), (.05, .054, .020, .004), (.10, .040, .016, .010), (.125, .022, .008, .014)], f['jaw'] - 3, W2, '#6e2430', '#e0787a', .008, cols=5)
    lips(M, skull, H, bend, -.12, -.090, .03 * f['smile'], .03 * f['smile'], 66, '#6b3a35', .0034)
    for g in (1, -1): M.box(H + A(g * .0095, -.232, -.098), (.017, .012, .034), 'head', '#fff6e4', mat=EYE)
    moustache(M, H, [(.008, -.248, -.052), (.060, -.236, -.070), (.118, -.200, -.075), (.165, -.165, -.038), (.172, -.155, .005)], [.014, .026, .022, .013, .006], '#a99c9c')
    for g in (1, -1):
        eye(M, g, H + A(g * .094, -.128, .026), (g * .46, -1, .10), (.052, .060, .042), f, W1, ('#7e2f3c', '#c05a62'), brow='#b3a59f', skin_at=(skull, H), brow_beta=92, brow_thick=.015, brow_len=(-40, 46), lash_w=8, iris_r=62, pupil_r=38, white='#fffaf4', lash='#6a4a4a', lash_tip=.05)
        ear(M, g, H + A(g * .135, .03, .085), (g * 1.0, .05, .62), (g * .2, -1, .1), [(0, .060, 0), (.05, .100, 0), (.11, .115, 0), (.165, .100, 0), (.20, .062, .004)], f'ear{"L" if g > 0 else "R"}', W2, PK, rim=W1, dish=.75, soft=.6, wide=.68)
    morion(M, H + A(0, .010, .120), .135, hs, (-6, 0, 0), .85)
    M.swell(st, H - A(0, 0, .16), hs['big'])


def mouse_behind(M, B, hs): tail(M, B, [.0, .030, .026, .022, .018, .014, .010], '#f0a79f', n=6, tip=.03)


# ---------------------------------------------------------------- bats: a flying fox, with a ginger mane and its wings folded for a coat
def bat(M, B, hs, f):
    neck(M, B, '#c98242', .085); H = B.H0 + A(0, -.02, .140); st = len(M.V); C, D, G = '#96664c', '#4a3230', '#f0b25e'; bend = cheeks(H, f, .10, -.12, -.05)
    skull = blend((ell((0, .02, .02), (.182, .165, .160)), 0), (ell((0, -.125, -.050), (.080, .085, .060)), .09), (both(ell((.10, -.05, -.05), (.09, .10, .085))), .07))
    ball_head(M, H, skull, [((0, -.190, -.045), 55), ((0, -.165, -.046), 86), ((0, -.125, -.042), 78), ((0, -.08, -.02), 64), ((0, -.04, 0), 74), ((0, 0, 0), 95), ((0, .02, 0), 140)], lambda r, c: G if min(c, 13 - c) <= (2 if r < 5 else 4) else C, 14, (0, -.214, -.050), (0, .185, .03), bend)
    M.ball(H + A(0, -.206, -.030), (.030, .018, .018), 'head', D, n=6, rows=3, soft=.8)
    M.tube([H + A(0, -.200, -.022), H + A(0, -.205, .015), H + A(0, -.190, .055)], [(.020, .010), (.030, .012), (.008, .006)], 'head', D, n=6, tip=.012, base=True, soft=.5)
    jaw(M, H + A(0, -.06, -.090), [(-.01, .060, .012, 0), (.05, .054, .020, .004), (.09, .040, .016, .010), (.115, .024, .008, .014)], f['jaw'] - 2, G, '#6e2430', '#e0787a', .008, cols=5)
    lips(M, skull, H, bend, -.09, -.082, .026 * f['smile'], .026 * f['smile'], 74, '#3a1f20', .0036)
    for g in (1, -1):
        M.tube([H + A(g * .034, -.182, -.078), H + A(g * .033, -.185, -.108)], [.010, .003], 'head', '#fff6e4', n=4, base=True, mat=EYE)
        eye(M, g, H + A(g * .092, -.108, .030), (g * .50, -1, .12), (.056, .062, .044), f, C, ('#e8a43a', '#a8641c'), brow=D, skin_at=(skull, H), brow_beta=92, brow_thick=.015, lash_w=9, iris_r=62, pupil_r=34, white='#fff4e0')
        ear(M, g, H + A(g * .125, .035, .060), (g * .80, .08, .88), (g * .25, -1, .1), [(0, .066, 0), (.07, .100, 0), (.155, .098, .0), (.235, .064, .004), (.300, .022, .006)], f'ear{"L" if g > 0 else "R"}', D, '#ef9350', rim=C, dish=.8, soft=.5)
    morion(M, H + A(0, .012, .108), .140, hs, (-6, 0, 0), .85)
    M.grid(np.array([[H + A(math.sin(a) * .186, y, -math.cos(a) * .172) for a in np.linspace(-1.95, 1.95, 13)] for y in (-.012, .020)]), 'head', LEATHER, False, CLOTH)      # its strap, which it needs
    M.swell(st, H - A(0, 0, .15), hs['big'])


def bat_behind(M, B, hs):
    """Two wings let down his back, black outside."""
    z1, z0 = B.sh + .02, .10; C, R = 9, 6
    P = []
    for r in range(R):
        t = r / (R - 1); row = []
        for c in range(C):
            u = c / (C - 1) * 2 - 1; a = math.pi - u * (1.95 + .25 * t); h = lerp(z1, z0 + (.075 if c % 2 else 0) * (1), t); p = B.on(a, min(max(h, B.rows[0][0]), B.sh), .045 + .10 * t + (.018 if c % 2 == 0 else -.004)); row.append(A(p[0], p[1], h + (.26 if r == 0 and c in (1, 7) else (.04 if r == 0 and c in (3, 5) else 0))))
        P.append(row)
    g = M.grid(np.array(P), lambda r, c: 'chest' if r == 0 else ('cape' + ('R' if c < 3 else ('M' if c < 6 else 'L')) + ('1' if r < 3 else '2')), lambda r, c: hs['colours'][0] if r == R - 2 or c in (0, 3, 4, C - 2) else ('#352a33' if c % 2 else '#40333d'), False, FUR, soft=.35, flip=True)
    M.grid(np.array(P) * A(.97, .97, 1), lambda r, c: 'chest' if r == 0 else ('cape' + ('R' if c < 3 else ('M' if c < 6 else 'L')) + ('1' if r < 3 else '2')), lambda r, c: hs['colours'][c % 2], False, FUR, soft=.35)
    P = np.array(P)
    for c in range(0, C, 2): M.tube([P[r, c] * A(1.02, 1.02, 1) for r in range(R)], [.013, .012, .011, .010, .008, .004], ['chest'] + ['cape' + ('R' if c < 3 else ('M' if c < 6 else 'L')) + ('1' if r < 3 else '2') for r in range(1, R)], '#241c22', n=4)


# ---------------------------------------------------------------- hounds: bloodhounds, mostly jowl
def hound(M, B, hs, f):
    neck(M, B, '#d3a873'); H = B.H0 + A(0, -.01, .165); st = len(M.V); C, L, D = '#d3a873', '#ecd2a6', '#7c5236'; bend = cheeks(H, f, .10, -.17, -.05, .006)
    skull = blend((ell((0, .02, .03), (.172, .175, .175)), 0), (ell((0, -.18, -.025), (.080, .165, .072), 4), .10), (both(ell((.062, -.20, -.085), (.052, .115, .090))), .05), (both(ell((.09, -.02, -.07), (.09, .10, .11))), .07))
    ball_head(M, H, skull, [((0, -.285, -.040), 55), ((0, -.255, -.050), 86), ((0, -.200, -.055), 84), ((0, -.130, -.045), 74), ((0, -.075, -.01), 66), ((0, -.02, .01), 82), ((0, .02, .02), 108), ((0, .03, .03), 146)],
              lambda r, c: L if min(c, 15 - c) <= 3 and r < 5 else (D if r >= 5 and min(c, 15 - c) >= 5 else C), 16, (0, -.345, -.035), (0, .19, .04), bend)
    M.ball(H + A(0, -.345, .005), (.042, .032, .032), 'head', '#2b2022', n=8, rows=4, soft=.85)
    jaw(M, H + A(0, -.07, -.120), [(-.02, .056, .016, 0), (.06, .048, .022, .002), (.13, .038, .018, .008), (.185, .022, .010, .014)], f['jaw'] - 2, L, '#6e2430', '#e0787a', .012)
    lips(M, skull, H, bend, -.17, -.118, .026 * f['smile'], .026 * f['smile'], 84, '#4a2a26', .0045)
    for r, z in ((.105, .115), (.100, .150)):             # a brow that has worried for years
        M.tube([H + A(x, -.128 - .02 * math.cos(x * 14), z + .012 * math.cos(x * 22)) for x in np.linspace(-r, r, 7)], [.004, .011, .013, .014, .013, .011, .004], 'head', C, n=5, soft=.7)
    for g in (1, -1):
        eye(M, g, H + A(g * .078, -.128, .050), (g * .46, -1, .10), (.047, .054, .036), {**f, 'low': min(f['low'], -50) if f['up'] > 0 else f['low']}, C, ('#7a4a20', '#4e2c14'), brow=D, skin_at=(skull, H), brow_beta=96, brow_thick=.014, lash_w=8, iris_r=62, pupil_r=36, white='#f6e2d0', lowskin='#c76a5a')
        S = 'L' if g > 0 else 'R'; o = H + A(g * .148, .030, .100)
        P = []
        for i, (dx, z, w) in enumerate(((0, 0, .050), (.040, -.045, .074), (.058, -.15, .092), (.062, -.27, .098), (.052, -.38, .080), (.040, -.45, .040))): P.append([o + A(g * (dx + .012 * (1 - abs(t)) - .014 * abs(t)), t * w - .012 * i, z) for t in (-1, 0, 1)] + [o + A(g * (dx - .018), t * w * .9 - .012 * i, z) for t in (1, 0, -1)])
        gg = M.grid(np.array(P), [f'ear{S}'] * 3 + [{f'ear{S}': .4, f'tip{S}': .6}] + [f'tip{S}'] * 2, D, True, FUR, soft=.6, flip=g < 0); M.cap(gg.row(-1), np.mean(P[-1], 0) - A(0, 0, .02), f'tip{S}', D, FUR, flip=g < 0)
    morion(M, H + A(0, .015, .142), .150, hs, (-4, 0, 0), .95)
    M.swell(st, H - A(0, 0, .17), hs['big'])


def hound_behind(M, B, hs): tail(M, B, [0, .036, .032, .028, .022, .016, .010], '#a9764a', tip=.03)


# ---------------------------------------------------------------- foxes: the white branch of the family
def fox(M, B, hs, f):
    K, K2, W1, GR = '#3b3846', '#2a2833', '#fbf8f3', '#8f90a4'; neck(M, B, K, .066); H = B.H0 + A(0, -.01, .155); st = len(M.V); bend = cheeks(H, f, .125, -.13, -.065, .004, .020)
    skull = blend((ell((0, .02, .03), (.172, .165, .165)), 0), (both(ell((.125, -.02, -.045), (.088, .10, .078))), .08), (ell((0, -.205, -.040), (.040, .190, .036), -5), .07), (both(ell((.075, -.205, .03), (.045, .06, .05))), -.06))
    ball_head(M, H, skull, [((0, -.310, -.035), 52), ((0, -.275, -.038), 86), ((0, -.215, -.045), 86), ((0, -.150, -.045), 74), ((0, -.09, -.02), 64), ((0, -.04, .0), 72), ((0, .0, .01), 92), ((0, .03, .02), 120), ((0, .04, .03), 152)],
              lambda r, c: W1 if min(c, 15 - c) <= (3 if r <= 5 else 1) else (GR if r == 4 and min(c, 15 - c) == 5 else K), 16, (0, -.390, -.024), (0, .20, .04), bend, [(6, 4, (.060, .028, -.030)), (6, 3, (.044, .022, -.055)), (5, 4, (.010, .0, -.010)), (7, 4, (.044, .050, -.012)), (7, 3, (.046, .044, -.055))])
    M.ball(H + A(0, -.392, -.010), (.028, .024, .023), 'head', '#17151c', n=8, rows=4, soft=.85)
    jaw(M, H + A(0, -.075, -.084), [(-.02, .058, .016, 0), (.06, .046, .020, .002), (.14, .032, .015, .010), (.205, .020, .010, .018), (.245, .013, .006, .024)], f['jaw'] - 2, W1, '#6e2430', '#e0787a', .012)
    lips(M, skull, H, bend, -.17, -.062, .020 * f['smile'], .020 * f['smile'], 84, '#3a2c38', .0036)
    for g in (1, -1):
        eye(M, g, H + A(g * .086, -.112, .034), (g * .48, -1, .12), (.056, .054, .036), f, K, ('#ffd05a', '#e09a24'), brow=GR, slant=11, skin_at=(skull, H), brow_beta=92, brow_thick=.009, lash_w=8, lash_tip=.35, iris_r=60, pupil_r=28, white='#fff8e6', lash='#14121a')
        ear(M, g, H + A(g * .110, .02, .098), (g * .52, .05, 1), (g * .34, -1, .05), [(0, .084, 0), (.055, .096, 0), (.125, .066, .004), (.180, .030, .006), (.205, .012, .004)], f'ear{"L" if g > 0 else "R"}', K2, '#d9cdd2', rim=K, tipcol=K2, tipn=1, dish=.9)
    morion(M, H + A(0, .020, .128), .105, hs, (-6, 0, 0), 1.45, col='#ecc863')      # gilded, with the largest plume of all
    M.swell(st, H - A(0, 0, .17), hs['big'])


def fox_behind(M, B, hs): tail(M, B, [0, .050, .105, .160, .178, .140, .075], ['#3b3846', '#3b3846', '#3b3846', '#3b3846', '#fbf8f3', '#fbf8f3'], n=8, tip=.06, tipcol='#fbf8f3')


# ---------------------------------------------------------------- geese: all neck, under a bearskin
def goose(M, B, hs, f):
    W1, OR = '#fdfbf4', '#f2901f'; z = B.neck; H = B.H0 + A(0, -.03, .05); st0 = len(M.V)
    M.tube([(0, 0, z - .06), (0, .015, z + .02), (0, .030, lerp(z, H[2], .38)), (0, .012, lerp(z, H[2], .72)), H + A(0, .02, -.02), H + A(0, .02, .03)], [.128, .104, .074, .066, .072, .06], ['chest', {'chest': .5, 'neck': .5}, 'neck', 'neck2', 'head', 'head'], W1, n=10, soft=.75)
    st = len(M.V); skull = blend((ell((0, .0, .03), (.108, .128, .110)), 0), (ell((0, -.07, .005), (.078, .085, .070)), .06))
    ball_head(M, H, skull, [((0, -.115, .0), 60), ((0, -.09, .005), 80), ((0, -.04, .02), 76), ((0, .0, .03), 96), ((0, .02, .03), 140)], lambda r, c: W1, 12, (0, -.148, .004), (0, .12, .03), soft=.8)
    J = f['jaw']; low = H + A(0, -.105, -.018)       # a bill in two halves, that says HONK
    M.grid(np.array([[H + A(x * w, -y, .002 + h * math.sqrt(max(0, 1 - x * x))) for x in np.linspace(-1, 1, 6)] for y, w, h in ((.105, .064, .062), (.150, .058, .050), (.205, .052, .028), (.250, .046, .018), (.268, .030, .010))]), 'head', OR, False, FUR, soft=.6)
    M.grid(np.array([[H + A(x * w, -y, .000) for x in np.linspace(1, -1, 6)] for y, w in ((.105, .064), (.205, .052), (.268, .030))]), 'head', '#b5561c', False, FUR, soft=.2)
    R = rx(J * 1.1)
    for col, up, fl in ((OR, -1, 1), ('#c9484a', 0, 0)): M.grid(np.array([[low + R @ A(x * w, -(y - .105), .010 - .5 * h * math.sqrt(max(0, 1 - x * x)) * (up != 0)) for x in (np.linspace(1, -1, 6) if fl else np.linspace(-1, 1, 6))] for y, w, h in ((.105, .056, .05), (.150, .052, .042), (.205, .046, .028), (.245, .034, .014))]), 'head', col, False, FUR, soft=.5)
    for g in (1, -1): eye(M, g, H + A(g * .070, -.055, .058), (g * .85, -1, .1), (.036, .042, .030), f, '#efe9dc', ('#5b86c4', '#2f5590'), brow='#c9bda6', skin_at=(skull, H), brow_beta=94, brow_thick=.012, lash_w=11, iris_r=66, pupil_r=38, white='#ffffff', lash=OR)
    morion(M, H + A(0, .012, .085), .108, hs, (-5, 0, 0), 1.0, comb=1.5)
    a = np.linspace(-1.9, 1.9, 13); M.grid(np.array([[H + A(math.sin(x) * .118, y - .03 * math.cos(x), .06 - math.cos(x) * .125) for x in a] for y in (.0, .022)]), 'head', BRASS, False, METAL)
    M.swell(st, H, hs['big'])


def wings(M, B, col, tipc, long=.42, out=.03):
    """Folded wings at the back of the coat, under the sleeves."""
    for g in (1, -1):
        z = B.sh; q = [B.on(g * 2.05, z, out), B.on(g * 2.25, z - long * .35, out + .03), B.on(g * 2.55, z - long * .72, out + .05), B.on(g * 2.85, z - long, out + .07)]
        M.tube(q, [(.03, .05), (.040, .105), (.030, .085), (.012, .030)], ['chest', 'chest', 'spine', 'hips'], [col, col, tipc], n=7, up=(g, .6, 0), tip=.03, base=True, soft=.5)


def goose_behind(M, B, hs):
    wings(M, B, '#fdfbf4', '#dfe1e8'); p = B.rig.at('tail0')
    for x in (-.5, 0, .5): M.tube([p + A(x * .10, -.05, .02), p + A(x * .16, .10, .06), p + A(x * .24, .20, .13)], [(.05, .03), (.06, .022), (.02, .010)], 'tail0', '#fdfbf4', n=6, tip=.02, soft=.5)


# ---------------------------------------------------------------- cats: very soft, nearly awake
def cat(M, B, hs, f):
    neck(M, B, '#8f8a99', .090); H = B.H0 + A(0, -.01, .140); st = len(M.V); C, D, L = '#8f8a99', '#68637a', '#f4ecec'; bend = cheeks(H, f, .10, -.13, -.06)
    skull = blend((ell((0, .02, .01), (.205, .170, .160)), 0), (both(ell((.118, -.05, -.065), (.118, .105, .090))), .08), (both(ell((.038, -.150, -.058), (.050, .050, .042))), .04), (ell((0, -.13, -.105), (.045, .04, .03)), .05))
    ball_head(M, H, skull, [((0, -.150, -.045), 58), ((0, -.130, -.046), 84), ((0, -.095, -.03), 72), ((0, -.05, -.01), 72), ((0, .0, 0), 92), ((0, .02, 0), 138)], lambda r, c: L if min(c, 15 - c) <= (4 if r < 2 else 2) else (D if min(c, 15 - c) >= 6 and r in (3,) and c % 2 else C), 16, (0, -.200, -.048), (0, .19, .02), bend, [(4, 4, (.052, .02, -.030)), (4, 3, (.040, .01, -.050)), (4, 5, (.026, .02, .0)), (3, 3, (.018, .0, -.02))])
    M.ball(H + A(0, -.196, -.026), (.018, .013, .012), 'head', '#d97f88', n=6, rows=3, soft=.8)
    jaw(M, H + A(0, -.05, -.090), [(-.01, .060, .010, 0), (.05, .050, .016, .002), (.09, .036, .012, .004), (.115, .020, .006, .008)], f['jaw'] - 2, L, '#6e2430', '#e0787a', .006, cols=5)
    lips(M, skull, H, bend, -.10, -.080, .020 * f['smile'], .020 * f['smile'], 58, '#4a3440', .0034, dip=-.010)
    for g in (1, -1):
        for dz, a in ((.008, 10), (-.010, -6)):
            o = bend(H + A(g * .070, -.178, -.050 + dz)); d = unit(A(g, .15, math.tan(rad(a)))); v = [M.vert(o + A(0, 0, .0035), 'head'), M.vert(o - A(0, 0, .0035), 'head'), M.vert(o + d * .16, 'head')]; M.tri(*v, '#ffffff', CLOTH, 0)
        eye(M, g, H + A(g * .092, -.118, .018), (g * .42, -1, .08), (.058, .058, .040), f, C, ('#c8d45a', '#8fa02e'), brow=D, skin_at=(skull, H), brow_beta=90, brow_thick=.012, lash_w=10, lash_tip=.15, iris_r=64, pupil_r=26, white='#fbfbe8', slant=5)
        ear(M, g, H + A(g * .122, .02, .100), (g * .55, .05, 1), (g * .30, -1, .05), [(0, .066, 0), (.05, .062, 0), (.095, .036, .004), (.125, .012, .006)], f'ear{"L" if g > 0 else "R"}', D, '#e9a9ae', rim=C, dish=.85)
    # a morion, over the nightcap he has not taken off
    b = hs['plume']; at = H + A(0, .01, .110); morion(M, at, .145, hs, (-6, 0, 0), 0)
    q = curve([at + A(.02, .13, .04), at + A(.06, .20, .05), at + A(.12, .24, -.02), at + A(.15, .25, -.13)], 6); M.tube(q, [.075, .062, .050, .038, .026, .016], 'head', [hs['colours'][0], b] * 3, n=8, mat=CLOTH, soft=.5, tip=.01); M.ball(q[-1] - A(0, 0, .03), .042, 'head', b, n=6, rows=4, mat=CLOTH)
    M.swell(st, H - A(0, 0, .14), hs['big'])


def cat_behind(M, B, hs): tail(M, B, [0, .055, .075, .085, .085, .075, .045], ['#8f8a99', '#68637a'] * 3, n=8, tip=.05)


# ---------------------------------------------------------------- sheep: rams, in a good deal of wool
def ram(M, B, hs, f):
    H = B.H0 + A(0, -.02, .150); st = len(M.V); K, WL, HN = '#4a4048', '#fbf5e8', '#c9a878'; bend = cheeks(H, f, .07, -.17, -.07)
    skull = blend((ell((0, .02, .03), (.150, .150, .160)), 0), (ell((0, -.13, -.045), (.082, .150, .080), 10), .10))
    ball_head(M, H, skull, [((0, -.215, -.075), 58), ((0, -.185, -.072), 86), ((0, -.130, -.055), 78), ((0, -.07, -.01), 68), ((0, .0, .02), 94), ((0, .02, .03), 140)], lambda r, c: K, 14, (0, -.285, -.075), (0, .17, .04), bend)
    for g in (1, -1): M.ball(H + A(g * .028, -.262, -.050), (.012, .008, .010), 'head', '#2a2228', n=5, rows=3)
    jaw(M, H + A(0, -.07, -.105), [(-.01, .050, .012, 0), (.06, .046, .020, .0), (.12, .040, .016, .0), (.165, .026, .008, .002)], f['jaw'] - 2, K, '#6e2430', '#e0787a', .008, cols=5)
    lips(M, skull, H, bend, -.17, -.112, .018 * f['smile'], .018 * f['smile'], 74, '#221a20', .004)
    # wool: a cap of it, and a scarf of it that is all his own
    for x, y, z_, r in ((0, .03, .15, .125), (.09, .04, .11, .10), (-.09, .04, .11, .10), (0, -.075, .135, .075), (0, .12, .06, .125), (.09, .11, -.02, .10), (-.09, .11, -.02, .10)): M.ball(H + A(x, y, z_), r, 'head', WL, n=6, rows=3, soft=.7)
    for g in (1, -1):
        eye(M, g, H + A(g * .082, -.098, .030), (g * .62, -1, .12), (.046, .050, .036), f, K, ('#e8c65a', '#b98d28'), brow='#2f262e', skin_at=(skull, H), brow_beta=92, brow_thick=.012, lash_w=10, iris_r=62, pupil_r=26, white='#fbf3d8', lash='#1e161c')
        S = 'L' if g > 0 else 'R'; q = [H + A(g * (.11 + .185 * t ** .55), .055 - math.cos(rad(a)) * r * .9 + .03, .045 + math.sin(rad(a)) * r) for t, a, r in zip(np.linspace(0, 1, 12), np.linspace(108, -330, 12), np.linspace(.135, .038, 12))]
        M.tube(q, np.linspace(.062, .018, 12), 'head', [HN, '#a88655'] * 6, n=5, base=True, tip=.02, soft=.3)
        ear(M, g, H + A(g * .10, .0, -.030), (g * 1, .1, -.45), (0, -1, .1), [(0, .026, 0), (.05, .036, 0), (.10, .024, .0), (.13, .010, .0)], f'ear{S}', K, '#8a6a70', dish=.8)
    morion(M, H + A(0, .010, .205), .100, hs, (-8, 0, 4), .8)
    M.swell(st, H - A(0, 0, .15), hs['big'])


def ram_behind(M, B, hs):
    p = B.rig.at('tail0'); 
    for i, r in enumerate((.075, .062, .045)): M.ball(p + A(0, .02 + .045 * i, -.03 - .055 * i), r, 'tail0', '#fbf5e8', n=6, rows=3, soft=.7)


# ---------------------------------------------------------------- owls: a head that goes all the way round
def owl(M, B, hs, f):
    H = B.H0 + A(0, 0, .120); st = len(M.V); C, D, L = '#a87b52', '#6f4c34', '#f3e2c2'
    skull = blend((ell((0, .01, .01), (.225, .190, .180)), 0), (both(ell((.085, -.115, .0), (.100, .062, .110))), .05))
    ball_head(M, H, skull, [((0, -.135, 0), 58), ((0, -.115, 0), 84), ((0, -.07, 0), 76), ((0, -.03, 0), 80), ((0, .02, 0), 104), ((0, .03, 0), 142)], lambda r, c: L if r < 2 or r == 4 else (D if r == 2 or (r + c) % 3 == 0 else C), 16, (0, -.178, .0), (0, .205, .0), soft=.5)
    J = f['jaw']; M.tube([H + A(0, -.175, .020), H + A(0, -.215, .000), H + A(0, -.222, -.045)], [(.026, .020), (.024, .020), (.006, .006)], 'head', '#e8a93a', n=6, tip=.012, base=True, soft=.4)
    M.tube([H + A(0, -.178, -.030), H + A(0, -.190, -.052 - J * .001)], [(.018, .010), (.006, .005)], 'head', '#b97a24', n=5, tip=.006, base=True)
    for g in (1, -1):
        for r0 in ((.108,)): M.tube([H + A(g * (.086 + math.cos(t) * r0 * .90), -.158 + .05 * abs(math.cos(t)) * (1 if math.cos(t) * g * g > 0 else .2), math.sin(t) * r0 + .006) for t in np.linspace(0, 2 * math.pi, 13)], [.012] * 13, 'head', D, n=4, soft=.4)
        eye(M, g, H + A(g * .086, -.148, .008), (g * .22, -1, .04), (.074, .078, .050), {**f, 'up': f['up'] + 8}, L, ('#f6a01c', '#d97a10'), brow=D, brow_beta=88, brow_thick=.022, brow_len=(-58, 74), brow_out=1.30, lash_w=8, iris_r=70, pupil_r=34, white='#fff6dc')
        ear(M, g, H + A(g * .130, .0, .125), (g * .62, .05, 1), (g * .2, -1, .05), [(0, .055, 0), (.06, .046, 0), (.12, .026, .0), (.165, .008, .0)], f'ear{"L" if g > 0 else "R"}', D, C, dish=.5)
    morion(M, H + A(0, .015, .132), .125, hs, (-3, 0, 0), .9)
    M.swell(st, H - A(0, 0, .13), hs['big'])


def owl_behind(M, B, hs):
    wings(M, B, '#a87b52', '#f7e9cc', .46, .025); p = B.rig.at('tail0')
    for x in (-1, 0, 1): M.tube([p + A(x * .05, -.06, .0), p + A(x * .07, .05, -.10), p + A(x * .08, .08, -.19)], [(.045, .02), (.046, .016), (.03, .012)], 'tail0', ['#6f4c34' if x else '#a87b52', '#f7e9cc'], n=5, tip=.02, soft=.4)


# ---------------------------------------------------------------- peacocks: mostly train
def peacock(M, B, hs, f):
    C, D = '#2456c8', '#173a92'; z = B.neck; H = B.H0 + A(0, -.03, .04)
    M.tube([(0, 0, z - .06), (0, .010, z + .02), (0, .024, lerp(z, H[2], .4)), (0, .008, lerp(z, H[2], .75)), H + A(0, .02, -.02), H + A(0, .02, .03)], [.120, .092, .062, .054, .062, .055], ['chest', {'chest': .5, 'neck': .5}, 'neck', 'neck2', 'head', 'head'], [D, C, C, C, C], n=10, soft=.75)
    st = len(M.V); skull = blend((ell((0, .0, .03), (.100, .118, .105)), 0), (ell((0, -.065, .012), (.064, .070, .060)), .06))
    ball_head(M, H, skull, [((0, -.100, .010), 60), ((0, -.08, .012), 80), ((0, -.035, .02), 76), ((0, .0, .03), 96), ((0, .02, .03), 140)], lambda r, c: '#fbf7ee' if r in (1, 2) and min(c, 11 - c) in (3, 4) else C, 12, (0, -.132, .012), (0, .112, .03), soft=.8)
    J = f['jaw']; M.tube([H + A(0, -.105, .024), H + A(0, -.180, .026), H + A(0, -.240, -.012)], [(.042, .036), (.030, .026), (.007, .007)], 'head', '#e6d9b8', n=6, tip=.012, base=True, soft=.5)
    M.tube([H + A(0, -.100, -.010), H + A(0, -.190, -.012 - J * .0022)], [(.032, .012), (.010, .006)], 'head', '#a89e8c', n=5, tip=.008, base=True)
    for g in (1, -1): eye(M, g, H + A(g * .066, -.058, .055), (g * .80, -1, .1), (.040, .044, .032), f, C, ('#6b3f1c', '#4a2a12'), brow=D, skin_at=(skull, H), brow_beta=96, brow_thick=.010, lash_w=10, lash_tip=.5, iris_r=66, pupil_r=38, white='#ffffff')
    for x in (-2, -1, 0, 1, 2):         # its crown
        q = H + A(x * .014, .030, .15); e = H + A(x * .062, .05 + abs(x) * .008, .33 - abs(x) * .020); M.tube([q, lerp(q, e, .5) + A(0, -.01, 0), e], [.006, .005, .005], 'head', D, n=4); M.ball(e, (.022, .010, .026), 'head', '#2fb7a8', n=6, rows=4)
    morion(M, H + A(0, .012, .082), .092, hs, (-8, 0, 0), 0, comb=.6)      # his own crown will do for a plume
    M.swell(st, H, hs['big'])


def peacock_behind(M, B, hs, fan=False):
    """The train, let down behind him like a gown, with its eyes on it."""
    p = B.rig.at('tail0'); R, C = 6, (17 if fan else 9); P = []
    for r in range(R):
        t = r / (R - 1); w = lerp(.10, .36, t ** .8); row = []
        for c in range(C):
            u = c / (C - 1) * 2 - 1
            if fan: a = u * 1.95; k = lerp(.06, 1.02 - (.06 if c % 2 else 0) * (r == R - 1), t); row.append(A(math.sin(a) * k, p[1] + .02 + .10 * t + (.012 if c % 2 else 0), p[2] + .16 + math.cos(a) * k))
            else: row.append(A(u * w, p[1] - .03 + .62 * t ** 1.25 - .05 * u * u * (1 - t), lerp(B.belt + .10, .035, min(1, t * 1.25) ** .75) - .05 * abs(u) * (1 - t) + (.035 if c % 2 else 0) * t))
        P.append(row)
    if fan: P = [r[::-1] for r in P]
    col = lambda r, c: ('#2f9e5a', '#5cc24a')[(c + r) % 2]
    ws = lambda r, c: ('hips' if fan is True else fan) if fan else ('hips', 'tail0', 'tail1', 'tail2', 'tail3', 'tail4')[r]
    g = M.grid(np.array(P), ws, col, False, FUR, soft=.4, flip=True)
    g2 = M.grid(np.array(P) + (A(0, .012, 0) if fan else A(0, 0, -.010)), ws, col if fan else '#1d6a48', False, FUR, soft=.4)
    for r in range(1, R):
        for c in range(1 if r % 2 else 0, C, 2):
            for s, k, up in ((1.0, '#f2c230', .004), (.66, '#1f49b5', .006), (.32, '#101c50', .008)): a = np.arange(9) * 2 * math.pi / 9; [M.decal(x, np.stack([np.cos(a) * .42 * s + min(max(c, .45), C - 1.45), np.sin(a) * .34 * s + r - .32], 1), k, up) for x in ((g, g2) if fan else (g,))]
