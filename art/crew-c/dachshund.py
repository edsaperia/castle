"""The dachshund: the old hand. Goes on four short legs, twice as long as high, and sits up to work."""
from shared import *
COAT, TAN, GREY, CLAW = '#2e1d18', '#b8713a', '#d8cbb8', '#1a1311'
OWN, OWN2, OWN3 = '#4d6b3a', '#33492a', '#c49a5c'   # its own colour: moss green, with a corduroy collar
HEAD = V(0, -.70, .80)
def fur(p): return lerp(srgb(COAT), srgb('#43291f'), float(smooth(.10, -.15, p[1])))
def head(e):
    h = ovals([(-.300, -.050, -.082, .020, -.064, 2.2), (-.275, -.034, -.096, .036, -.064, 2.3), (-.22, -.016, -.106, .046, -.062, 2.3), (-.15, .010, -.112, .058, -.058, 2.2),
        (-.085, .052, -.116, .080, -.046, 2.1), (-.03, .088, -.116, .102, -.030, 2.), (.03, .104, -.112, .114, -.018, 2.), (.09, .092, -.096, .106, -.008, 2.), (.14, .054, -.05, .072, 0, 2.)],
        [-.300, -.265, -.205, -.145, -.090, -.035, .025, .085, .14], c=fur)
    h.bump((.058, -.085, .058), .045, (.002, -.008, .010)); h.paint(fur); base = h.copy()
    edge = lambda y: curve([-.32, -.24, -.16, -.10, -.05, .02, .08, .2], [-.044, -.034, -.030, -.040, -.062, -.068, -.085, -.12], y)
    h.cut(lambda p: edge(p[1]) - p[2], TAN); h.cut(lambda p: -.225 + .035 * math.sin(p[2] * 60) - p[1] - .4 * max(0, p[2] + .04), GREY, only=(TAN,)); parts = [h]
    a = e['jaw']; hinge = V(0, -.03, -.07); R = rot('x', a * 24)
    j = ovals([(-.268, -.086, -.110, .022, -.098, 2.2), (-.21, -.088, -.120, .036, -.102, 2.2), (-.10, -.086, -.128, .056, -.102, 2.)], [-.268, -.21, -.10], half=(0, 62, 100, 140, 180), c=lambda p: GREY if p[1] < -.15 else TAN).turn(R, hinge); parts.append(bake(j))
    if a > .02:
        parts.append(ovals([(-.255, -.078, -.092, .018, -.085, 2), (-.18, -.076, -.092, .032, -.085, 2), (-.07, -.074, -.092, .050, -.085, 2)], [-.255, -.18, -.07], half=(0, 90, 180), c='#5c1a20').turn(R, hinge))
        parts.append(ovals([(-.250 - .02 * a, -.074, -.086, .014, -.08, 2), (-.18, -.070, -.086, .024, -.08, 2), (-.09, -.07, -.086, .026, -.08, 2)], [-.250 - .02 * a, -.18, -.09], half=(0, 90, 180), c='#dd7078', m='skin').turn(R, hinge))
    parts.append(ovals([(-.332, -.040, -.070, .016, -.052, 2.5), (-.314, -.026, -.080, .029, -.050, 2.5), (-.280, -.026, -.076, .026, -.050, 2.2)], [-.332, -.314, -.280], half=(0, 55, 90, 130, 180), c='#120d0d', m='leather'))
    parts.append(mouthline(base, -.285, -.085, -.086, .008, e['smile'], .032, .007, '#160c0a'))
    for s in (1, -1):
        parts.append(eye(.036, V(s * .064, -.076, .022), look=(s * .56, -.82, .04), iris=lambda t: '#8a4a1c' if t < .5 else '#a8622a', pupil=(26 + 10 * e['pupil'],) * 2, ring=54, gaze=e['gaze'], lid='#4a2d21', open_=e['open'], lower=e['lower'], tilt=e['tilt'], side=s, rim=54, lidw=1.06, white='#efe4d2', shine=1.1, line='#120b0a'))
    parts.append(brows(base, .028, .076, .072, e['brow'], e['browtilt'], TAN, r=(.006, .013, .012, .004), arch=.008, out=.002)); return parts
def ears(e):
    out = []
    for s, k in ((1, 'L'), (-1, 'R')):
        # a leaf of soft leather, folded where it leaves the skull
        g = []; pr = [(.078, .045, .086, .035), (.122, .030, .066, .062), (.142, .020, -.010, .070), (.148, .008, -.095, .078), (.142, -.002, -.170, .064), (.132, -.006, -.215, .024)]
        for i, (x, y, z, w) in enumerate(pr): g.append([(x + .010 * abs(t) * (i > 1) - .012 * (t < 0) * (i > 1), y + t * w, z + .012 * (1 - abs(t)) * (i == 1)) for t in (-1, 0, 1)])
        x = sheet(g, .012, lambda p: srgb('#3a231b') if p[2] > -.12 else srgb('#2a1814'), '#8a5a48', 'fur', edge='#2a1814', inward=(0, 0, -.05))
        r = e['ears'] if not isinstance(e['ears'][0], tuple) else e['ears'][0 if s > 0 else 1]; x.turn(rot('z', r[2]) @ rot('y', r[1]) @ rot('x', r[0]), (.085, .035, .080)); out.append((x if s > 0 else x.mirror(), k))
    return out
NEUTRAL = dict(open=.66, lower=.16, tilt=-10, brow=0, browtilt=-.3, gaze=(0, 0), pupil=.3, jaw=0, smile=.15, ears=(0, 0, 0))
EXPR = dict(neutral={}, alert=dict(open=1., lower=0, tilt=-4, brow=1.3, browtilt=0, pupil=.6, ears=(-10, -16, -14)),
    sly=dict(open=.50, lower=.40, tilt=4, brow=.5, browtilt=.8, gaze=(26, 0), smile=1.15, ears=((0, -4, 0), (0, 0, 0))),
    afraid=dict(open=1.06, lower=0, tilt=-20, brow=1.2, browtilt=-2.1, pupil=-.3, jaw=.22, smile=-.9, ears=(30, 10, 26)),
    delighted=dict(open=.74, lower=.58, tilt=-6, brow=1.3, browtilt=-.4, pupil=1., jaw=.75, smile=1.25, ears=(-10, -24, -8)),
    straining=dict(open=.20, lower=.55, tilt=12, brow=-.9, browtilt=1.7, jaw=.14, smile=-.5, ears=(24, 6, 16)))
def face(name): return {**NEUTRAL, **EXPR[name]}
HC = V(0, -.04, -.04)
DROP = -.11
def rig():
    r = Rig(); r.bone('hips', None, (0, .46, .50), (0, .24, .53)); r.bone('loin', 'hips', (0, .24, .53), (0, -.02, .53)); r.bone('back', 'loin', (0, -.02, .53), (0, -.27, .53)); r.bone('chest', 'back', (0, -.27, .53), (0, -.47, .54))
    r.bone('neck', 'chest', (0, -.47, .56), (0, -.60, .72)); r.bone('head', 'neck', (0, -.62, .75), (0, -.72, .90))
    r.pair('ear', 'head', (.085, -.665, .88), (.14, -.69, .60)); r.pair('arm', 'chest', (.115, -.40, .47), (.150, -.345, .30)); r.pair('fore', 'arm.L', (.150, -.345, .30), (.135, -.385, .11)); r.pair('hand', 'fore.L', (.135, -.385, .11), (.145, -.46, .03))
    r.pair('thigh', 'hips', (.10, .45, .46), (.150, .36, .27)); r.pair('shin', 'thigh.L', (.150, .36, .27), (.145, .53, .15)); r.pair('foot', 'shin.L', (.145, .53, .15), (.145, .44, .03))
    r.pair('skirt', 'hips', (.14, .40, .50), (.19, .46, .24))
    T = [(0, .60, .56), (0, .72, .64), (0, .82, .75), (0, .89, .90)]
    for i in range(3): r.bone(f'tail{i}', f'tail{i - 1}' if i else 'hips', T[i], T[i + 1])
    return r
SP = ['hips', 'loin', 'back', 'chest']
def body(r, curl=(10, 10)):
    out = []; add = lambda m, names, power=4.: (bake(m), out.append(r.weigh(m, names, power) if isinstance(names, list) else rigid(m, names)))[1]
    # neck: long and proud
    n = limb([(0, -.40, .52), (0, -.50, .61), (0, -.575, .70), (0, -.625, .775)], [(.12, .13), (.105, .115), (.088, .096), (.086, .092)], 10, lambda p: srgb(TAN) if False else fur(p), 5, up=(0, 0, 1)); n.cut(lambda p: (-.13 * .0 + ((p[2] - .60) * .8 - (p[1] + .50) * .8 * -1) * 0 - .0) + (-(p[1] + .50) - .72 * (p[2] - .60) * 0 - .085 - (p[2] - .61) * .84), TAN); add(n, ['chest', 'neck', 'head'], 4)
    # belly and rump under the coat
    b = ovals([(-.565, .60, .47, .05, .53, 2), (-.52, .64, .37, .12, .50, 2), (-.42, .675, .315, .152, .48, 2.), (-.25, .665, .325, .145, .49, 2.), (.05, .655, .365, .130, .51, 2.), (.30, .655, .36, .134, .51, 2.), (.48, .655, .36, .138, .50, 2.), (.58, .60, .42, .085, .51, 2.), (.61, .55, .46, .04, .51, 2)], [-.565, -.52, -.42, -.25, .0, .25, .45, .56, .61], half=(0, 40, 75, 105, 140, 180), c=lambda p: srgb(TAN) if p[1] < -.36 and p[2] < .50 else fur(p)); add(b, SP, 4)
    # the quilted coat: each diamond stands up from its seams
    L = [(-.50, .118, .672, .0), (-.40, .170, .712, .0), (-.25, .172, .706, .0), (-.08, .165, .700, .0), (.09, .162, .698, .0), (.26, .166, .700, .0), (.43, .184, .700, .0), (.585, .180, .690, .0)]
    ys = np.linspace(-.50, .585, 9); hw = curve([l[0] for l in L], [l[1] for l in L], ys); tp = curve([l[0] for l in L], [l[2] for l in L], ys); hem = curve([-.5, -.35, 0, .4, .585], [.38, .36, .35, .345, .335], ys)
    def P(i, u, puff=0.):
        """i along the ring stations (may be half way), u from -1 (right hem) over the back to 1 (left hem)."""
        k = np.arange(9); w, t, h, y = (float(np.interp(i, k, q)) for q in (hw, tp, hem, ys)); c = .50; a = abs(u) * 1.55; s = 1 if u > 0 else -1; rr = 1 + puff
        if a <= 1: q = a * math.pi / 2; x, z = w * math.sin(q) ** .9 * rr, c + (t - c) * math.cos(q) * rr + 0.
        else: v = (a - 1) / .55; x, z = (w + .022 * v) * rr, c - (c - h) * v
        return V(s * x if abs(u) > 1e-9 else 0, y + .03 * abs(u) ** 3 * (i > 6), z)
    U = np.linspace(-1, 1, 11); v, f, c = [], [], []; idx = {}
    def pt(i, u, p=0.):
        k = (round(i, 3), round(u, 3), p)
        if k not in idx: idx[k] = len(v); v.append(P(i, u, p))
        return idx[k]
    du = U[1] - U[0]
    for i in range(8):
        for j in range(10):
            u0, u1 = U[j], U[j + 1]; a, b_, c_, d = pt(i, u0), pt(i + 1, u0), pt(i + 1, u1), pt(i, u1); m = pt(i + .5, (u0 + u1) / 2, .085)
            for t in ((a, b_, m), (b_, c_, m), (c_, d, m), (d, a, m)): f.append(t); c.append(OWN2 if i == 7 or j in (0, 9) else OWN)
    q = Mesh(v, f, OWN, 'cloth'); q.c = c
    n0 = len(q.v); ring = [pt(i, U[0]) for i in range(9)] + [pt(8, u) for u in U[1:]] + [pt(i, U[-1]) for i in range(7, -1, -1)]; q.v = np.array(v); q.w = [{} for _ in v]
    def inn(p, d, up): t = p - V(0, p[1], .50); return p - unit(t * [1, 0, 1]) * d + V(0, 0, up * (p[2] < .45)) - V(0, up * .7 * (p[1] > .56), 0)
    e = loft(np.array([[q.v[k] for k in ring], [inn(q.v[k], .012, .002) for k in ring], [inn(q.v[k], .020, .045) for k in ring]]), OWN3, 'cloth', (False, False), closed=False); 
    qb = q.copy(); add(q, SP + ['skirt.L', 'skirt.R'], 3); add(e, SP + ['skirt.L', 'skirt.R'], 3)
    # corduroy collar, standing up behind the neck
    g = []
    for k, (o, l) in enumerate(((0, 0), (.022, .075), (.055, .055), (.075, -.02))):
        g.append([V(math.sin(a) * (.108 + o), -.505 - .055 * math.cos(a) * -1 * .6 - l * .45 + .02 * abs(a) * 0 - .085 * (1 - math.cos(a)) * .6, .600 + math.cos(a) * (.090 + o * .6) + l * .75 - .03) for a in np.radians(np.linspace(-150, 150, 11))])
    add(sheet(g, .010, OWN3, '#8a683a', inward=(0, -.56, .62)), ['chest', 'neck'], 4)
    # pockets, far too many
    for s in (1, -1):
        for i, (y, z, w, h, d, c1) in enumerate(((-.27, .435, .13, .115, .040, OWN2), (-.05, .455, .15, .13, .055, OWN2), (.20, .44, .16, .135, .050, OWN2), (-.13, .60, .085, .075, .026, OWN2), (.10, .605, .085, .075, .030, OWN2))):
            t = side(qb, y, z, s); 
            if not t: continue
            nn = unit(t[1] * [1, .3, 1]); x = unit(np.cross((0, 0, 1), nn)); zz = np.cross(nn, x); R = np.stack([x, -nn, zz], 1)
            add(box((0, 0, 0), (w, d, h), c1, 'cloth', R=R, taper=.90).move(t[0]) + box((0, 0, 0), (w * 1.06, d * 1.25, h * .36), OWN3 if i == 1 else OWN, 'cloth', R=R).move(t[0] + zz * h * .40), SP, 6); o = t[0] + nn * d * .64 + zz * h * .30; add(stud(o, .010, BRASS, nn), SP, 6)
            if s > 0 and i == 1: add(tube([t[0] + zz * .03 + x * .03, t[0] + zz * .145 + x * .045], .019, 6, '#e8dbbd', 'cloth') + tube([t[0] + zz * .03 - x * .03, t[0] + zz * .125 - x * .035], .014, 6, '#e8dbbd', 'cloth'), SP, 6)     # rolled plans
            if s < 0 and i == 2: add(tube([t[0] + zz * .03, t[0] + zz * .135 + x * .01], .015, 5, '#f3ead4', 'fur') + tube([t[0] + zz * .135 + x * .01, t[0] + zz * .155 + x * .01], [.003, .001], 3, '#1a1311'), SP, 6)
    # belt round the coat's middle, and the short spade along the back
    pts = [];
    for u in np.linspace(-1, 1, 13): p = P(3.0, u, .02); pts.append((p, unit(V(p[0], 0, p[2] - .5))))
    add(strap(pts, .036, .007, LEATHER), SP, 6)
    sp = tube([(.045, -.30, .735), (.045, .16, .735)], .012, 5, '#8a5f38', 'leather') + tube([(.045 - .035, -.30, .735), (.045 + .035, -.30, .735)], .011, 5, '#8a5f38', 'leather')
    bl = loft(np.array([[(.045 + x * w, y, .735 + z * .01 + .012 * abs(x)) for x, z in ((-1, 0), (0, -1), (1, 0), (0, 1))] for y, w in ((.14, .030), (.17, .055), (.30, .058), (.36, .008))]), '#8f9099', 'metal'); add(sp + bl, SP, 5)
    # legs: short, bent, with great digging paws
    for k in (1, -1):
        up = limb([(.095, -.42, .50), (.135, -.375, .39), (.152, -.345, .30), (.145, -.365, .20), (.135, -.392, .09)], [(.075, .095), (.066, .075), (.050, .054), (.040, .042), (.042, .044)], 8, lambda p: lerp(srgb(TAN), srgb(COAT), float(smooth(.27, .30, p[2]))), 7)
        cf = limb([(.150, -.352, .325), (.151, -.345, .270)], [(.066, .070), (.064, .068)], 8, OWN3, 2, 'cloth'); sl = limb([(.100, -.41, .50), (.138, -.375, .39), (.150, -.35, .315)], [(.082, .10), (.074, .084), (.062, .066)], 8, OWN, 4, 'cloth')
        ft = foot((.139, -.415, .0), .088, TAN, 4, splay=9, claw=CLAW)
        hl = limb([(.085, .47, .48), (.135, .41, .38), (.152, .37, .27), (.150, .455, .195), (.145, .525, .13), (.145, .495, .06)], [(.085, .115), (.080, .110), (.058, .066), (.042, .050), (.034, .038), (.038, .04)], 8, lambda p: lerp(srgb(TAN), srgb(COAT), float(smooth(.20, .24, p[2]))), 9); fb = foot((.145, .465, .0), .080, TAN, 4, splay=6, claw=CLAW)
        for m, nm in ((up, ['chest', 'arm.L', 'fore.L']), (cf, ['arm.L', 'fore.L']), (sl, ['chest', 'arm.L']), (ft, 'hand.L'), (hl, ['hips', 'thigh.L', 'shin.L', 'foot.L']), (fb, 'foot.L')):
            bake(m); m = r.weigh(m, nm, 5) if isinstance(nm, list) else rigid(m, nm); out.append(m if k > 0 else m.mirror())
    add(limb([(0, .56, .56), (0, .70, .625), (0, .82, .75), (0, .90, .93)], [.050, .042, .028, .006], 6, fur, 7), ['hips', 'tail0', 'tail1', 'tail2'], 4)
    add(badge((0, -.628, .560), (0, -1, .1), .046), 'chest'); return out
@cached
def build(expr='neutral', curl=(10, 10)):
    e = face(expr) if isinstance(expr, str) else {**NEUTRAL, **expr}; r = rig(); out = []
    for m in head(e): m.keep = len(m.f) < 80 or 'eye' in m.m; bake(m).move(HEAD); out.append(rigid(m, 'head'))
    for m, s in ears(e): bake(m).move(HEAD); out.append(rigid(m, 'ear.' + s))
    return r, squash(r, finish(out + body(r, curl)), .10, .33, .52)
