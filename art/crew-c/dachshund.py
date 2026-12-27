"""The dachshund: the old hand. Goes on four short legs, twice as long as high, and sits up to work."""
from shared import *
COAT, TAN, GREY, CLAW = '#2e1d18', '#b8713a', '#d8cbb8', '#1a1311'
OWN, OWN2, OWN3 = '#6b8a4a', '#41592f', '#d0a565'   # its own colour: moss green, with a corduroy collar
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
    if e['grit']: parts.append(teeth(base, -.262, -.120, -.088, .009, .022, 6))
    for s in (1, -1):
        parts.append(eye(.040, V(s * .064, -.064, .020), look=(s * .56, -.82, .04), iris=lambda t: '#8a4a1c' if t < .5 else '#a8622a', pupil=(26 + 10 * e['pupil'],) * 2, ring=54, gaze=e['gaze'], lid='#3a241c', open_=e['open'], lower=e['lower'], tilt=e['tilt'], side=s, rim=54, flat=.66, lidw=1.05, white='#efe4d2', shine=1.1, line='#120b0a'))
    parts.append(brows(base, .030, .074, .060, e['brow'], e['browtilt'], '#c98d58', r=(.005, .012, .011, .004), arch=.007, out=-.002)); return parts
def ears(e):
    out = []
    for s, k in ((1, 'L'), (-1, 'R')):
        # a leaf of soft leather, folded where it leaves the skull
        g = []; pr = [(.058, .045, .094, .038), (.104, .034, .070, .066), (.128, .022, .0, .080), (.138, .008, -.085, .092), (.138, -.004, -.165, .078), (.130, -.008, -.212, .036)]
        for i, (x, y, z, w) in enumerate(pr): g.append([(x - (.034 if t < 0 else .016) * abs(t) * (i > 1), y + t * w, z + .012 * (1 - abs(t)) * (i == 1)) for t in (-1, 0, 1)])
        x = sheet(g, .012, lambda p: srgb('#3a231b') if p[2] > -.12 else srgb('#2a1814'), '#8a5a48', 'fur', edge='#2a1814', inward=(0, 0, -.05))
        r = e['ears'] if not isinstance(e['ears'][0], tuple) else e['ears'][0 if s > 0 else 1]; x.turn(rot('z', r[2]) @ rot('y', r[1]) @ rot('x', r[0]), (.085, .035, .080)); out.append((x if s > 0 else x.mirror(), k))
    return out
NEUTRAL = dict(open=.66, lower=.16, tilt=-10, brow=0, browtilt=-.3, gaze=(0, 0), pupil=.3, jaw=0, smile=.15, ears=(0, 0, 0), grit=0, hp=(0, 0, 0))
EXPR = dict(neutral={}, alert=dict(open=1.10, lower=0, tilt=-6, brow=1.7, browtilt=0, pupil=.8, ears=(-4, -24, 6), hp=(-10, 0, 0)),
    sly=dict(open=.62, lower=.34, tilt=0, brow=(2.4, -.3), browtilt=(-.2, .6), gaze=(26, 0), smile=1.25, ears=((0, -4, 0), (0, 0, 0)), hp=(5, -9, 0)),
    afraid=dict(open=1.06, lower=0, tilt=-20, brow=1.2, browtilt=-2.1, pupil=-.3, jaw=.5, smile=-1., ears=(30, 10, 26), hp=(6, 0, -10)),
    delighted=dict(open=.98, lower=.90, tilt=-8, brow=1.7, browtilt=-.5, pupil=1., jaw=1.1, smile=1.4, ears=(-6, -32, -4), hp=(-9, 10, 0)),
    straining=dict(open=.40, lower=.55, tilt=12, brow=-.9, browtilt=1.7, jaw=.08, smile=-.2, ears=(24, 6, 16), grit=1, hp=(12, 0, 0)))
EXPR['dig'] = dict(open=.72, lower=.25, tilt=10, brow=-.3, browtilt=1.4, grit=1, ears=(16, -10, 10))
def face(name): return {**NEUTRAL, **EXPR[name]}
HC = V(0, -.04, -.04)
DROP = -.11; HO = .66; WIDTHS = (460, 660, 840, 440)
def rig():
    r = Rig(); r.bone('hips', None, (0, .46, .50), (0, .24, .53)); r.bone('loin', 'hips', (0, .24, .53), (0, -.02, .53)); r.bone('back', 'loin', (0, -.02, .53), (0, -.27, .53)); r.bone('chest', 'back', (0, -.27, .53), (0, -.47, .54))
    r.bone('neck', 'chest', (0, -.47, .56), (0, -.60, .72)); r.bone('head', 'neck', (0, -.62, .75), (0, -.72, .90))
    r.pair('ear', 'head', (.085, -.665, .88), (.14, -.69, .60)); r.pair('arm', 'chest', (.115, -.40, .47), (.150, -.345, .30)); r.pair('fore', 'arm.L', (.150, -.345, .30), (.135, -.385, .11)); r.pair('hand', 'fore.L', (.135, -.385, .11), (.145, -.46, .03))
    r.pair('thigh', 'hips', (.10, .45, .46), (.150, .36, .27)); r.pair('shin', 'thigh.L', (.150, .36, .27), (.145, .53, .15)); r.pair('foot', 'shin.L', (.145, .53, .15), (.145, .44, .03))
    r.pair('skirt', 'hips', (.14, .40, .50), (.19, .46, .24))
    T = [(0, .57, .58), (0, .70, .625), (0, .82, .72), (0, .91, .92)]
    for i in range(3): r.bone(f'tail{i}', f'tail{i - 1}' if i else 'hips', T[i], T[i + 1])
    return r
SP = ['hips', 'loin', 'back', 'chest']
def body(r, curl=(10, 10)):
    out = []; add = lambda m, names, power=4.: (bake(m), out.append(r.weigh(m, names, power) if isinstance(names, list) else rigid(m, names)))[1]
    # neck: long and proud
    n = limb([(0, -.40, .52), (0, -.50, .61), (0, -.575, .70), (0, -.625, .775)], [(.12, .13), (.105, .115), (.088, .096), (.086, .092)], 10, lambda p: srgb(TAN) if False else fur(p), 5, up=(0, 0, 1)); n.cut(lambda p: (-.13 * .0 + ((p[2] - .60) * .8 - (p[1] + .50) * .8 * -1) * 0 - .0) + (-(p[1] + .50) - .72 * (p[2] - .60) * 0 - .085 - (p[2] - .61) * .84), TAN); add(n, ['chest', 'neck', 'head'], 4)
    # belly and rump under the coat
    b = ovals([(-.565, .60, .47, .05, .53, 2), (-.52, .64, .37, .12, .50, 2), (-.42, .675, .315, .152, .48, 2.), (-.25, .665, .325, .145, .49, 2.), (.05, .655, .365, .130, .51, 2.), (.30, .655, .36, .134, .51, 2.), (.48, .655, .36, .138, .50, 2.), (.58, .60, .42, .085, .51, 2.), (.61, .55, .46, .04, .51, 2)], [-.565, -.52, -.42, -.25, .0, .25, .45, .56, .61], half=(0, 40, 75, 105, 140, 180), c=lambda p: srgb(TAN) if p[1] < -.28 and p[2] < .50 else fur(p)); trunk = b.copy(); add(b, SP, 4)
    # the quilted coat: each diamond stands up from its seams
    L = [(-.50, .118, .672, .0), (-.40, .170, .712, .0), (-.25, .172, .706, .0), (-.08, .165, .700, .0), (.09, .162, .698, .0), (.26, .166, .700, .0), (.43, .200, .700, .0), (.585, .196, .690, .0)]
    ys = np.linspace(-.50, .585, 9); hw = curve([l[0] for l in L], [l[1] for l in L], ys); tp = curve([l[0] for l in L], [l[2] for l in L], ys); hem = curve([-.5, -.35, 0, .4, .585], [.38, .36, .35, .345, .335], ys)
    def P(i, u, puff=0.):
        """i along the ring stations (may be half way), u from -1 (right hem) over the back to 1 (left hem)."""
        k = np.arange(9); w, t, h, y = (float(np.interp(i, k, q)) for q in (hw, tp, hem, ys)); c = .50; a = abs(u) * 1.55; s = 1 if u > 0 else -1; rr = 1 + puff
        if a <= 1: q = a * math.pi / 2; x, z = w * math.sin(q) ** .9 * rr, c + (t - c) * math.cos(q) * rr + 0.
        else: v = (a - 1) / .55; x, z = (w + .022 * v) * rr, c - (c - h) * v
        return V(s * x if abs(u) > 1e-9 else 0, y + .03 * abs(u) ** 3 * (i > 6), z)
    NI, NU = 14, 14; U = np.linspace(-1, 1, NU + 1); v, f, c, sh = [], [], [], []; idx = {}
    def pt(i, j, puff):
        """Seams run where i + j is even; the middle of each diamond, where it is odd, stands up."""
        if (i, j) not in idx: idx[i, j] = len(v); v.append(P(i / NI * 8, U[j], .040 if puff else 0.)); sh.append(1.16 if puff else .58)
        return idx[i, j]
    for i in range(NI + 1):
        for j in range(NU + 1):
            if (i + j) % 2 == 0: continue
            m = pt(i, j, True); q = [(i - 1, j), (i, j + 1), (i + 1, j), (i, j - 1)]
            for k in range(4):
                x, y = q[k], q[(k + 1) % 4]
                if all(0 <= t[0] <= NI and 0 <= t[1] <= NU for t in (x, y)): f.append((m, pt(*x, False), pt(*y, False))); c.append(OWN)
    q = Mesh(v, f, OWN, 'cloth'); q.c = c; q.shade = np.array(sh); q.w = [{} for _ in v]
    ring = [P(i, -1) for i in range(9)] + [P(8, u) for u in np.linspace(-1, 1, 11)[1:]] + [P(i, 1) for i in range(7, -1, -1)]
    def inn(p, d, up): t = p - V(0, p[1], .50); return p - unit(t * [1, 0, 1]) * d + V(0, 0, up * (p[2] < .47)) - V(0, up * .7 * (p[1] > .56), 0)
    e = loft(np.array([[inn(k, -.010, .050) for k in ring], [inn(k, -.012, -.004) for k in ring], [inn(k, .012, .002) for k in ring]]), OWN3, 'cloth', (False, False), closed=False)
    qb = q.copy(); add(q, SP + ['skirt.L', 'skirt.R'], 3); add(e, SP + ['skirt.L', 'skirt.R'], 3)
    # two flaps behind, with the tail between them
    for s in (1, -1):
        g = [[lerp(P(8, s * u), V(s * x, .612 + .012 * v, .700 - .02 * abs(x) / .1 - .33 * v), min(1, v * 1.0) if v else 0) for u, x in zip((.04, .20, .40, .62), (.030, .070, .115, .160))] for v in (0, .33, .68, 1)]
        add(sheet(g, .008, OWN, OWN3, trim=lambda i, j: OWN3 if i == 2 else None, edge=OWN3, inward=(0, .4, .5)), ['hips', 'skirt.L', 'skirt.R'], 4)
    # corduroy collar, standing up behind the neck
    g = []
    for k, (o, l) in enumerate(((0, 0), (.022, .075), (.055, .055), (.075, -.02))):
        g.append([V(math.sin(a) * (.108 + o), -.505 - .055 * math.cos(a) * -1 * .6 - l * .45 + .02 * abs(a) * 0 - .085 * (1 - math.cos(a)) * .6, .600 + math.cos(a) * (.090 + o * .6) + l * .75 - .03) for a in np.radians(np.linspace(-150, 150, 11))])
    add(sheet(g, .010, OWN3, '#8a683a', inward=(0, -.56, .62)), ['chest', 'neck'], 4)
    # pockets, far too many
    for s in (1, -1):
        for i, (y, z, w, h, d, c1) in enumerate(((-.23, .455, .15, .12, .046, OWN2), (.04, .475, .19, .17, .060, OWN2), (.29, .455, .14, .125, .050, OWN2)) if s > 0 else ((-.20, .47, .19, .16, .058, OWN2), (.08, .455, .13, .12, .046, OWN2), (.30, .47, .15, .15, .052, OWN2))):
            t = side(qb, y, z, s); 
            if not t: continue
            nn = unit(t[1] * [1, .3, 1]); x = unit(np.cross((0, 0, 1), nn)); zz = np.cross(nn, x); R = np.stack([x, -nn, zz], 1)
            add(box((0, 0, 0), (w, d, h), c1, 'cloth', R=R, taper=.90).move(t[0]) + box((0, 0, 0), (w * 1.07, d * 1.25, h * .34), OWN3, 'cloth', R=R).move(t[0] + zz * h * .40), SP, 6); o = t[0] + nn * d * .64 + zz * h * .30; add(stud(o, .010, BRASS, nn), SP, 6)
            if s > 0 and i == 1: add(tube([t[0] + zz * .03 + x * .03, t[0] + zz * .145 + x * .045], .019, 6, '#e8dbbd', 'cloth') + tube([t[0] + zz * .03 - x * .03, t[0] + zz * .125 - x * .035], .014, 6, '#e8dbbd', 'cloth'), SP, 6)     # rolled plans
            if s < 0 and i == 2: add(tube([t[0] + zz * .03, t[0] + zz * .135 + x * .01], .015, 5, '#f3ead4', 'fur') + tube([t[0] + zz * .135 + x * .01, t[0] + zz * .155 + x * .01], [.003, .001], 3, '#1a1311'), SP, 6)
    # straps under the belly, buckled like a horse's rug
    for y in (-.13, .235):
        q = []
        for a in np.radians(np.linspace(-78, 78, 7)): d = V(math.sin(a), 0, -math.cos(a)); h_ = trunk.hit((0, y, .50), d, far=True); q.append((h_[0] + d * .004, d))
        add(strap(q, .034, .006, LEATHER), SP, 6)
        add(box((0, 0, 0), (.044, .044, .014), BRASS, 'metal').move(q[3][0] + q[3][1] * .004), SP, 6)
    # belt round the coat's middle, and the short spade along the back
    pts = [];
    for u in np.linspace(-.95, .95, 13): p = P(3.0, u, .02); pts.append((p, unit(V(p[0], 0, p[2] - .5))))
    add(strap(pts, .036, .009, LEATHER), SP, 6)
    sp = tube([(.045, -.30, .722), (.045, .16, .722)], .012, 5, '#8a5f38', 'leather') + tube([(.045 - .035, -.30, .722), (.045 + .035, -.30, .722)], .011, 5, '#8a5f38', 'leather')
    bl = loft(np.array([[(.045 + x * w, y, .714 + z * .012 + .016 * abs(x)) for x, z in ((-1, 0), (0, -1), (1, 0), (0, 1))] for y, w in ((.14, .030), (.17, .055), (.30, .058), (.36, .008))]), '#8f9099', 'metal'); sp = sp + bl; sp.turn(rot('y', 3) @ rot('z', 13), (.045, .0, .72)).move((-.01, 0, .004)); add(sp, SP, 5)
    # legs: short, bent, with great digging paws
    for k in (1, -1):
        up = limb([(.095, -.42, .50), (.135, -.375, .39), (.152, -.345, .30), (.145, -.365, .20), (.137, -.400, .06)], [(.075, .095), (.066, .075), (.050, .054), (.040, .042), (.042, .044)], 8, lambda p: lerp(srgb(TAN), srgb(COAT), float(smooth(.27, .30, p[2]))), 7)
        cf = limb([(.150, -.352, .325), (.151, -.345, .270)], [(.066, .070), (.064, .068)], 8, OWN3, 2, 'cloth'); sl = limb([(.075, -.40, .575), (.112, -.395, .49), (.138, -.375, .39), (.150, -.35, .315)], [(.085, .118), (.092, .112), (.078, .088), (.064, .068)], 8, OWN, 5, 'cloth')
        ft = foot((.139, -.415, .0), .088, TAN, 4, splay=9, claw=CLAW)
        hl = limb([(.085, .47, .48), (.128, .41, .38), (.148, .37, .27), (.150, .455, .195), (.145, .525, .13), (.145, .485, .05)], [(.080, .100), (.072, .094), (.056, .064), (.042, .050), (.034, .038), (.038, .04)], 8, lambda p: lerp(srgb(TAN), srgb(COAT), float(smooth(.20, .24, p[2]))), 8); fb = foot((.145, .465, .0), .080, TAN, 4, splay=6, claw=CLAW)
        for m, nm in ((up, ['chest', 'arm.L', 'fore.L', 'hand.L']), (cf, ['arm.L', 'fore.L']), (sl, ['chest', 'arm.L']), (ft, 'hand.L'), (hl, ['hips', 'thigh.L', 'shin.L', 'foot.L']), (fb, 'foot.L')):
            bake(m); m = r.weigh(m, nm, 5) if isinstance(nm, list) else rigid(m, nm); out.append(m if k > 0 else m.mirror())
    add(limb([(0, .56, .58), (0, .70, .625), (0, .83, .73), (0, .91, .94)], [.044, .032, .021, .005], 5, fur, 6), ['hips', 'tail0', 'tail1', 'tail2'], 4)
    add(badge((0, -.628, .560), (0, -1, .1), .046), 'chest'); return out
@cached
def build(expr='neutral', curl=(10, 10)):
    e = face(expr) if isinstance(expr, str) else {**NEUTRAL, **expr}; r = rig(); out = []
    for m in head(e): m.keep = len(m.f) < 80 or 'eye' in m.m; bake(m).move(HEAD); out.append(rigid(m, 'head'))
    for m, s in ears(e): bake(m).move(HEAD); out.append(rigid(m, 'ear.' + s))
    return r, squash(r, finish(out + body(r, curl)), .10, .33, .52)

# ------------------------------------------------------------------ poses
FORE = ('arm', 'fore', 'hand')
def fp(p, e, at, x=0, out=6, pole=None):
    k = 1 if e == '.L' else -1; plant(p, e, V(at) + V(0, 0, .03), rot('z', out * k) @ rot('x', x), pole=pole if pole is not None else (k * .35, 1, 0), chain=FORE)
def hp(p, e, at, x=0, out=4, pole=None):
    k = 1 if e == '.L' else -1; plant(p, e, V(at) + V(0, 0, .03), rot('z', out * k) @ rot('x', x), pole=pole if pole is not None else (k * .3, -1, 0))
TL = ['tail0', 'tail1', 'tail2']
def stand(p): p.set('neck', -4); p.set('head', 2); chainpose(p, TL, [8, 6, 6], 0, [6, 8, 8])
def idle(p):
    p.set('back', 0, 0, 3); p.set('chest', -2, 0, 5); p.set('neck', -6, 0, 10); p.set('head', 2, -6, 18); fp(p, '.R', (-.14, -.47, 0)); fp(p, '.L', (.13, -.56, .12), x=46, pole=(.3, 1, .3)); hp(p, '.L', (.145, .47, 0)); hp(p, '.R', (-.145, .40, 0))
    chainpose(p, TL, [4, 6, 8], 0, [8, 10, 10])
def sneak(p):
    p.root = V(0, 0, -.165); p.set('hips', -3); p.set('back', 2); p.set('chest', 5); p.set('neck', 30, 0, 8); p.set('head', -26, 0, 18)
    fp(p, '.L', (.21, -.62, 0), pole=(1.4, .5, .1), out=14); fp(p, '.R', (-.22, -.32, 0), pole=(-1.4, .5, .1), out=14); hp(p, '.L', (.185, .36, 0), pole=(.45, -1, -.9), out=14); hp(p, '.R', (-.185, .64, 0), x=24, pole=(-.45, -1, -.9)); chainpose(p, TL, [-34, -14, -8], 0, [10, 8, 8]); p.pair('skirt', 0, -30, 0)
def run(p):
    p.root = V(0, 0, .13); p.set('hips', 6); p.set('loin', -4); p.set('back', -5); p.set('chest', -5); p.set('neck', 26); p.set('head', -20)
    fp(p, '.L', (.12, -.80, .30), x=30, pole=(.2, 1, 1)); fp(p, '.R', (-.12, -.74, .22), x=30, pole=(-.2, 1, 1)); hp(p, '.L', (.13, .90, .24), x=110, pole=(.2, -.3, -1)); hp(p, '.R', (-.13, .84, .16), x=110, pole=(-.2, -.3, -1))
    chainpose(p, TL, [-26, -10, 0]); p.pair('skirt', 18)
def climb(p):
    U = -78; p.pivot = V(0, .40, .40); p.turn = rot('x', U); p.root = V(0, -.36, .27); p.set('chest', 4, 0, 0); p.set('back', 0, 0, 8); p.set('neck', 18, 0, -16); p.set('head', 22, 0, -40)
    W = rot('x', -84); fp(p, '.L', (.17, -.445, 1.66), pole=(1, .4, -.6)); p.face('hand.L', W); fp(p, '.R', (-.18, -.445, 1.38), pole=(-1, .4, -.8)); p.face('hand.R', W)
    hp(p, '.L', (.20, -.43, .66), x=-60, pole=(1, -.4, .4)); hp(p, '.R', (-.17, -.30, .26), x=-10, pole=(-.8, -1, 0)); chainpose(p, TL, [-20, 20, 24], 0, [10, 10, 10]); return dict(props=[wall(-.47, -.62, .62, 0, 2.1)])
def dig(p):
    """Goes to ground: chest down, rump up, earth flying out behind."""
    p.root = V(0, .02, .0); p.set('hips', 15); p.set('loin', 3); p.set('back', 3); p.set('chest', 2); p.set('neck', 4, 0, 8); p.set('head', -10, -4, 34)
    p.pair('skirt', 0, -18, 0); fp(p, '.L', (.20, -.66, .10), x=20, pole=(1, .8, .6), out=10); fp(p, '.R', (-.16, -.52, .02), x=50, pole=(-.6, .9, .5)); hp(p, '.L', (.19, .42, 0), out=12); hp(p, '.R', (-.19, .36, 0), out=12); chainpose(p, TL, [-6, 10, 16])
    m = Mesh(); import random; q = random.Random(4)
    for i in range(18): a = q.random(); m = m + ball((q.uniform(-.24, .24) * (1 + a), -.30 + a * 1.1, .10 + 1.5 * a * (1 - a) + q.uniform(-.05, .05)), q.uniform(.014, .034), 5, 3, q.choice(['#6b4a33', '#5a3d2a', '#7d5a40']))
    n = 12; rg = [[(math.cos(t) * a * (1 + .1 * math.sin(3 * t)), -.62 + math.sin(t) * b, z * (1 + .5 * math.sin(2.3 * t + 1))) for t in (2 * math.pi * i / n for i in range(n))] for a, b, z in ((.44, .36, 0.001), (.33, .27, .055), (.24, .19, .035), (.17, .13, .004))]
    e = loft(np.array(rg), '#6b4a33', 'stone', (False, True)); 
    for i in range(len(e.f)): e.c[i] = '#6b4a33' if i < n else ('#5a3d2a' if i < 2 * n else '#2b1c15')
    return dict(props=[m, e])
def work(p):
    """Sat up, as dachshunds will: the forepaws are free."""
    p.pivot = V(0, .46, .40); p.turn = rot('x', -72); p.root = V(0, -.30, -.10); p.set('loin', 4); p.set('back', 4); p.set('chest', 6, 0, -4); p.set('neck', 32); p.set('head', 28, 0, 18)
    hp(p, '.L', (.17, -.12, 0), out=16, pole=(.6, -1, .5)); hp(p, '.R', (-.17, -.12, 0), out=16, pole=(-.6, -1, .5)); c = V(.26, -.44, .98)
    hold(p, '.L', (.20, -.34, .93), (.3, -1, .1), (-.3, 0, -1), (.9, .4, -.8), palm0=(0, 0, -1)); hold(p, '.R', (-.15, -.41, .765), (.3, -1, .1), (.5, .2, 1), (-.9, .3, -.8), palm0=(0, 0, -1))
    p.pair('skirt', 38, 0, 0); chainpose(p, TL, [44, 10, 8], 0, [20, 16, 16]); g = [[V(-.23 + .32 * j / 4, -.46 - .03 * math.sin(j * .9), .74 + .24 * i) + V(0, -.05 * i, 0) for j in range(5)] for i in range(2)]
    mp = sheet(g, .003, '#e8dbbd', '#d9caa6', edge='#c9b88f'); tp = tube([g[1][0], g[1][4]], .013, 6, '#e8dbbd', 'cloth')
    f = lambda u, v, o: lerp(lerp(g[0][0], g[0][4], u), lerp(g[1][0], g[1][4], u), v) + V(0, o - .035 * math.sin(math.pi * u), 0)
    ink = Mesh()
    for o in (-.012, .012):                       # the plan: a keep, a passage and where to dig
        for a, b in (((.12, .2), (.12, .8)), ((.12, .8), (.5, .8)), ((.5, .8), (.5, .2)), ((.12, .2), (.5, .2)), ((.31, .2), (.31, .5)), ((.5, .5), (.86, .5)), ((.86, .5), (.86, .75))):
            d = unit(V(b[0] - a[0], b[1] - a[1], 0))[:2] * .012; n = V(-d[1], d[0], 0); ink = ink + Mesh([f(a[0] + n[0], a[1] + n[1], o), f(b[0] + n[0], b[1] + n[1], o), f(b[0] - n[0], b[1] - n[1], o), f(a[0] - n[0], a[1] - n[1], o)], [(0, 1, 2, 3)], '#6b3a2a', 'cloth')
        ink = ink + Mesh([f(.82, .74, o), f(.90, .82, o), f(.88, .84, o), f(.80, .76, o), f(.90, .74, o), f(.82, .84, o)], [(0, 1, 2, 3)], '#a0202c', 'cloth')
    return dict(props=[candle(c + V(0, 0, .03)), mp, tp, ink])
POSES = dict(idle=('neutral', (10, 10), idle, dict(ang=42, h=1.45)), sneak=('sly', (10, 10), sneak, dict(ang=62, h=1.45)), run=('delighted', (10, 10), run, dict(ang=74, h=1.5)), climb=('straining', (25, 25), climb, dict(ang=222, h=2.1)),
    only=('dig', (20, 20), dig, dict(ang=62, h=1.55)), extra=('neutral', (40, 40), work, dict(ang=30, h=1.75)))
NAMES = dict(idle='Idle: one paw up, thinking', sneak='Sneaking: belly to the floor', run='Running: ears first', climb='Climbing: slow, and sure', only='Only the dachshund: goes to ground', extra='Sits up to work')
def gait(p, t):
    """A trot that never hurries: legs in diagonal pairs, the back level, the ears a beat late."""
    s, c = math.sin(2 * math.pi * t), math.cos(2 * math.pi * t); d = math.sin(4 * math.pi * t - 1.2); p.root = V(0, 0, -.005 + .012 * math.cos(4 * math.pi * t)); p.set('hips', 0, 2 * s, 4 * s); p.set('loin', 0, 0, -4 * s); p.set('back', 0, 0, -4 * s); p.set('chest', 0, -2 * s, 4 * s); p.set('neck', 4 + 2 * d); p.set('head', -4 - 2 * d)
    for e, k, o in (('.L', 1, 0), ('.R', -1, .5)):
        y, z, a = cycle(t + o, .27, .09, .55); fp(p, e, (k * .135, -.47 + y, z), x=a if z else a * .6); y, z, a = cycle(t + o + .5, .27, .07, .55); hp(p, e, (k * .14, .43 + y, z), x=a); p.set('ear' + e, 6 * d, -k * (6 + 7 * d), 0)
    chainpose(p, TL, [6, 4, 4], 0, [16 * s, 12 * s, 12 * math.sin(2 * math.pi * t - .8)])
