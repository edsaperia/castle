"""The fox: the assassin. Stands on its toes on long black-stockinged hind legs."""
from shared import *
FUR, FUR2, WHITE, SOCK, TIP = '#d4622a', '#b84c1f', '#f4e9d8', '#231a1c', '#fbf4e6'
OWN, OWN2 = '#9c1f38', '#6d1428'                # its own colour: crimson
HEAD = V(0, -.03, 1.50)

def fur(p):
    """Warm on top, deeper towards the back of the neck."""
    return lerp(srgb(FUR2), srgb(FUR), float(smooth(.10, -.10, p[1])))
def head(e):
    ys = [-.262, -.215, -.155, -.108, -.070, -.028, .018, .075, .135]
    h = ovals([  # y, top, bottom, half width, height of widest, squareness
        (-.262, -.040, -.066, .016, -.052, 2.0), (-.245, -.028, -.076, .027, -.052, 2.1), (-.205, -.016, -.082, .034, -.052, 2.2),
        (-.155, -.002, -.088, .043, -.052, 2.3), (-.112, .018, -.094, .060, -.050, 2.2), (-.075, .058, -.100, .085, -.040, 2.1),
        (-.035, .098, -.112, .112, -.016, 1.85), (.01, .120, -.118, .128, -.010, 1.8), (.06, .120, -.112, .128, -.006, 1.85),
        (.11, .104, -.080, .112, -.012, 2.0), (.15, .062, -.040, .070, .006, 2.0)], ys, c=fur)
    # brow ridge, hollow beside the bridge, cheekbones
    h.bump((.062, -.085, .062), .05, (.004, -.012, .008)); h.bump((.040, -.120, .012), .045, (-.012, .006, -.004)); h.bump((.120, -.01, -.065), .07, (.016, -.004, -.004))
    h.paint(fur)
    base = h.copy()
    # the white mask: chin, cheeks and throat, rising to a point below each eye
    edge = lambda y: curve([-.30, -.25, -.16, -.10, -.06, 0, .05, .11, .2], [-.043, -.041, -.034, -.024, -.036, -.022, -.030, -.045, -.05], y)
    h.cut(lambda p: edge(p[1]) - p[2], WHITE)
    # the dark tear line from the eye to the muzzle
    def tear(p):
        t = np.clip((p[1] + .215) / .125, 0, 1); mid = lerp(-.028, .022, t); return (.003 + .013 * t) - abs(p[2] - mid) if -.215 < p[1] < -.088 and abs(p[0]) > .018 else -.01
    parts = [h]
    # lower jaw on a hinge below the ear
    j = ovals([(-.232, -.062, -.092, .018, -.082, 2.2), (-.19, -.070, -.102, .028, -.084, 2.2), (-.12, -.072, -.112, .043, -.088, 2.2), (-.05, -.06, -.118, .07, -.088, 2.)], [-.225, -.19, -.12, -.05], half=(0, 60, 90, 125, 180), c=WHITE)
    a = e['jaw']; hinge = V(0, -.03, -.06); R = rot('x', a * 26)
    j.turn(R, hinge)
    if a > .02:
        i_ = ovals([(-.218, -.060, -.075, .015, -.066, 2), (-.17, -.060, -.075, .024, -.066, 2), (-.05, -.056, -.075, .05, -.066, 2)], [-.218, -.17, -.05], half=(0, 90, 180), c='#5c1420'); parts.append(i_.turn(R, hinge))
        t = ovals([(-.205, -.054, -.068, .011, -.060, 2), (-.16, -.050, -.068, .018, -.060, 2), (-.08, -.052, -.07, .020, -.06, 2)], [-.205, -.16, -.08], half=(0, 90, 180), c='#d9626a'); parts.append(t.turn(R, hinge))
        for s in (1, -1): parts.append(tube([(s * .021, -.222, -.066), (s * .021, -.224, -.088)], [.0055, .0008], 4, '#fffaf0'))
    parts.append(j)
    # nose
    n = ovals([(-.288, -.034, -.052, .011, -.040, 2.4), (-.275, -.026, -.060, .020, -.040, 2.4), (-.252, -.026, -.060, .018, -.040, 2.2)], [-.288, -.275, -.252], half=(0, 55, 90, 130, 180), c='#17100f', m='leather'); parts.append(n)
    # line of the mouth, and its corner, which smiles or tightens
    pts = []
    for t in np.linspace(0, 1, 8):
        y = lerp(-.252, -.075 + .012 * e['smile'], t); z = -.062 - .012 * math.sin(math.pi * t * .8) + e['smile'] * .030 * t ** 2.5
        q = base.hit((.4, y, z), (-1, 0, 0)); pts.append(q or pts[-1])
    m = ribbon(pts, [.004, .005, .006, .006, .006, .006, .005, .002], '#2a1512'); parts += [m, m.mirror()]
    # eyes: amber, slit, lined in black like a real fox's
    for s in (1, -1):
        at = V(s * .064, -.066, .020)
        parts.append(eye(.040, at, look=(s * .52, -.85, .04), iris=lambda t: '#f2a81d' if .5 < t else '#d9861a', pupil=(8 + 10 * e['pupil'], 24), ring=58, gaze=e['gaze'], lid=FUR, open_=e['open'], lower=e['lower'], tilt=e['tilt'] + 10, side=s, rim=54, lidw=1.06))
        # black liner running to a point at both corners
        # brow: a pale mark that lifts and dips
        b = e['brow']; o = e['browtilt']; P = []
        for t in np.linspace(0, 1, 4):
            x = s * lerp(.034, .088, t); z = .074 + .012 * math.sin(math.pi * t) + b * .009 + (o * .014) * (t - .4)
            q = None
            while q is None: q = base.hit((x, -.5, z), (0, 1, 0)); z -= .004
            P.append(q)
        if all(P): parts.append(tube([p + n * .002 for p, n in P], [.003, .008, .007, .001], 4, '#5e1f12', up=(0, -1, 0)))
    # the cheek ruff, one shape with three locks, white below and red above
    q = lambda y, z: base.hit((.4, y, z), (-1, 0, 0))[0] - V(.010, 0, 0)
    t = fan([q(.045, .048), q(.040, .004), q(.020, -.045), q(-.025, -.088)], [(.196, .085, -.004), (.190, .060, -.074), (.130, .020, -.150)], [fur, WHITE, WHITE], .016, .42, out=(.5, -.8, .1)); parts += [t, t.mirror()]
    return parts
def ears(e):
    out = []
    for s, k in ((1, 'L'), (-1, 'R')):
        x = ear((.070, .030, .066), (.128, .045, .310), .068, .046, (.012, 0, 0), fur, '#f0dcc4', rows=5, tipc=SOCK, tipat=.6, face=(.35, -1, 0), prof=lambda t: [1.05, 1.02, .88, .66, .36][min(4, int(round(t * 5)))])
        t = tuft((.076, .012, .10), (.112, .012, .205), .036, WHITE, side=(1, .3, 0)); x = x + t
        r = e['ears'] if not isinstance(e['ears'][0], tuple) else e['ears'][0 if s > 0 else 1]
        x.turn(rot('z', r[2]) @ rot('y', r[1]) @ rot('x', r[0]), (.08, .04, .09))
        out.append((x if s > 0 else x.mirror(), k))
    return out
NEUTRAL = dict(open=.74, lower=.12, tilt=6, brow=0, browtilt=0, gaze=(0, 0), pupil=.35, jaw=0, smile=.35, ears=(0, 0, 0))
EXPR = dict(neutral={}, alert=dict(open=1.02, lower=0, tilt=-4, brow=.9, pupil=.7, smile=.0, ears=(-6, -6, -10)),
    sly=dict(open=.52, lower=.34, tilt=10, brow=-.2, browtilt=1.2, gaze=(24, 0), pupil=.1, smile=1.15, ears=((0, 4, 8), (8, 14, 30))),
    afraid=dict(open=1.12, lower=0, tilt=-16, brow=1., browtilt=-1.6, pupil=1., jaw=.35, smile=-.6, ears=(42, 26, 40)),
    delighted=dict(open=.72, lower=.60, tilt=-4, brow=1., pupil=1.1, jaw=.62, smile=1.2, ears=(-4, -4, -14)),
    straining=dict(open=.34, lower=.50, tilt=16, brow=-1., browtilt=1.8, jaw=.2, smile=-.4, ears=(36, 14, 26)))
def face(name): return {**NEUTRAL, **EXPR[name]}

# ------------------------------------------------------------------ the body
def rig():
    r = Rig(); r.bone('hips', None, (0, .03, .90), (0, .00, 1.02)); r.bone('chest', 'hips', (0, .00, 1.04), (0, .0, 1.28)); r.bone('neck', 'chest', (0, .0, 1.28), (0, -.02, 1.42)); r.bone('head', 'neck', (0, -.01, 1.42), (0, -.03, 1.62))
    for e in ('.L',):
        r.pair('ear', 'head', (.08, .01, 1.59), (.13, .02, 1.80))
        r.pair('arm', 'chest', (.115, .0, 1.235), (.165, .045, 1.01)); r.pair('fore', 'arm.L', (.165, .045, 1.01), (.180, -.045, .80)); r.pair('hand', 'fore.L', (.180, -.045, .80), (.182, -.075, .70))
        r.pair('thigh', 'hips', (.075, .02, .88), (.092, -.105, .565)); r.pair('shin', 'thigh.L', (.092, -.105, .565), (.095, .115, .275)); r.pair('meta', 'shin.L', (.095, .115, .275), (.095, -.01, .045)); r.pair('toes', 'meta.L', (.095, -.01, .045), (.095, -.10, .02))
        r.pair('cloakA', 'chest', (.09, .08, 1.20), (.12, .16, .86)); r.pair('cloakB', 'cloakA.L', (.12, .16, .86), (.15, .22, .44))
    T = [(0, .09, .90), (0, .22, .80), (0, .36, .62), (0, .54, .50), (0, .74, .54), (0, .93, .74)]
    for i in range(5): r.bone(f'tail{i}', f'tail{i - 1}' if i else 'hips', T[i], T[i + 1])
    r.bone('sash', 'chest', (.07, -.10, 1.27), (.09, -.13, .98)); return r
LEG = lambda p: lerp(srgb(SOCK), srgb(FUR), float(smooth(.34, .52, p[2])))
def body(r, curl=(18, 18)):
    out = []; add = lambda m, names, power=4.: (bake(m), out.append(r.weigh(m, names, power) if isinstance(names, list) else rigid(m, names)))[1]
    n = limb([(0, .03, 1.24), (0, .01, 1.34), (0, .015, 1.47)], [.075, .062, .085], 8, fur, 3).cut(lambda p: -p[1] - .010, WHITE); add(n, ['chest', 'neck', 'head'])
    # doublet: a narrow waist, a deep chest, a crimson placket with brass buttons
    d = tube([(0, .034, .87), (0, .02, .97), (0, .005, 1.03), (0, -.004, 1.11), (0, .000, 1.21), (0, .013, 1.30)],
        [(.112, .098), (.100, .086), (.092, .078), (.110, .096), (.124, .098), (.080, .066)], 12, INK, 'cloth', up=(0, -1, 0), phase=math.pi / 2 + math.pi / 12)
    d.cut(lambda p: .016 - abs(p[0]) if p[1] < 0 else -1, OWN); 
    for s in (1, -1): d.cut(lambda p: .0065 - abs(abs(p[0]) - (.030 + (p[2] - .9) * .14)) if p[1] < -.01 and p[2] > .99 else -1, INK2)
    body_ = d.copy(); add(d, ['hips', 'chest'], 3)
    for z in (1.02, 1.065, 1.11, 1.155, 1.20):
        q = body_.hit((0, -1, z), (0, 1, 0)); add(stud(q[0] + V(0, -.001, 0), .010), ['hips', 'chest'], 3)
    # skirts of the doublet, split at the hips, before and behind
    for a0, a1 in ((20, 160), (200, 262), (278, 340)):
        g = []
        for i, z in enumerate((.97, .88, .78, .68)):
            k = i / 3; g.append([(math.cos(t) * (.103 + .050 * k + .010 * k * math.cos(t * 9)), .025 + math.sin(t) * (.090 + .050 * k), z - .05 * k * abs(math.cos(t))) for t in np.radians(np.linspace(a0, a1, 7 if a1 - a0 > 90 else 4))])
        add(sheet(g, .006, INK, OWN2, trim=lambda i, j: OWN if i == 2 else None, edge=OWN, inward=(0, .025, .8)), ['hips', 'thigh.L', 'thigh.R'], 2.5)
    # belt, buckle, pouches, dagger
    add(tube([(0, .021, .955), (0, .019, .985)], [(.108, .094), (.106, .092)], 12, LEATHER, 'leather', up=(0, -1, 0), phase=math.pi / 2 + math.pi / 12), 'hips')
    add(box((0, -.082, .970), (.040, .014, .036), BRASS, 'metal'), 'hips')
    for x, y, a in ((-.090, -.045, -58), (.02, .125, 175)): add(box((x, y, .935), (.052, .034, .058), '#5c3d2c', R=rot('z', a)) + box((x, y, .958), (.056, .040, .022), '#6e4a35', R=rot('z', a)), 'hips')
    dg = joined([loft(np.array([[(x * w, y * t, z) for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))] for z, w, t in ((0, .017, .010), (-.12, .014, .008), (-.19, .002, .002))]), '#33222a', 'leather').flip(), box((0, 0, .006), (.060, .016, .012), BRASS, 'metal'), tube([(0, 0, .01), (0, 0, .07)], [.009, .008], 5, OWN2, 'leather'), ball((0, 0, .078), .012, 5, 4, BRASS, 'metal')])
    add(dg.turn(rot('x', 24) @ rot('y', 8)).move((.128, -.03, .965)), 'hips')
    # arms: fitted sleeves, laced bracers, black paws
    for e, k in (('.L', 1), ('.R', -1)):
        sl = limb([(.085, .0, 1.255), (.125, .005, 1.215), (.150, .030, 1.10), (.166, .044, 1.005), (.172, .012, .935)], [.050, .054, .041, .035, .036], 7, INK, 7, 'cloth')
        br = limb([(.170, .020, .950), (.176, -.015, .87), (.180, -.040, .805)], [.040, .034, .027], 7, LEATHER, 4, 'leather', caps=(True, False))
        for f in range(len(br.f)):
            if f // 7 in (0, 2): br.c[f] = OWN
        h = paw((.180, -.046, .800), (.183, -.078, .70), (-1, 0, 0), .050, SOCK, curl[0 if k > 0 else 1], long=1.05, thumb=1)
        for m, nm in ((sl, ['chest', 'arm.L', 'fore.L']), (br, ['fore.L']), (h, 'hand.L')):
            bake(m); m = r.weigh(m, nm, 5) if isinstance(nm, list) else rigid(m, nm); out.append(m if k > 0 else m.mirror())
        # legs: a strong thigh, a thin black shin, the heel high off the ground
        lg = limb([(.070, .03, .93), (.082, -.02, .75), (.092, -.090, .575), (.094, -.02, .43), (.095, .105, .285), (.095, .06, .17), (.095, .0, .055)], [(.070, .092), (.074, .092), (.052, .056), (.040, .046), (.026, .034), (.023, .026), (.030, .030)], 7, LEG, 12)
        r.weigh(bake(lg), ['hips', 'thigh.L', 'shin.L', 'meta.L'], 5); out.append(lg if k > 0 else lg.mirror())
        ft = rigid(foot((.095, -.035, .0), .082, SOCK, 4), 'toes.L'); out.append(ft if k > 0 else ft.mirror())
        # a crimson thong wound below the knee
        th = rigid(limb([(.093, -.052, .49), (.094, -.040, .455)], [(.050, .055), (.045, .050)], 7, OWN2, 2, 'leather'), 'shin.L'); out.append(th if k > 0 else th.mirror())
    # the brush: what gives it away
    P = spline([(0, .07, .90), (0, .22, .80), (0, .36, .62), (0, .54, .50), (0, .74, .54), (0, .97, .80)], 11); rr = curve([0, .12, .35, .6, .8, .93, 1], [.030, .050, .092, .122, .106, .060, .004], np.linspace(0, 1, 11))
    t = tube(P, rr, 8, lambda p: lerp(srgb(FUR2), srgb(FUR), float(smooth(.10, .45, p[1]))), up=(0, 0, 1), shape=lambda k, q: 1 + .07 * (1 if k % 2 else -1) * math.cos(4 * q) * (k > 2))
    ax = P[-1] - P[6]; L = np.linalg.norm(ax); ax = ax / L
    t.cut(lambda p: ((p - P[6]) @ ax) - L * .36 - .030 * math.sin(5 * math.atan2(p[0], (p - P[8]) @ np.cross((1, 0, 0), ax))), TIP)
    add(t, [f'tail{i}' for i in range(5)] + ['hips'], 4); return out
def cloak(r, up=True, scarf=False):
    out = []
    # hood, worn up, the ears through it
    H = HEAD; g = []; ys = [-.030, .035, .105, .165, .205]; W = [.146, .162, .160, .122, .012]; T = [.150, .162, .156, .128, .06]; B = [-.13, -.15, -.17, -.18, -.15]
    for i, y in enumerate(ys):
        row = []
        for a in np.radians(np.linspace(-138, 138, 11)):
            x = W[i] * math.sin(a) * (1 + .06 * abs(math.sin(a))); z = T[i] * math.cos(a) if abs(a) < math.pi / 2 else -B[i] * math.cos(a) * 1.25
            row.append(H + V(x, y + .045 * (1 - math.cos(a)) * (i < 2) * (1 - i * .5), z + (.018 if i == 0 and abs(a) < .2 else 0)))
        g.append(row)
    h = sheet(g, .008, INK, OWN2, trim=lambda i, j: OWN if i == 0 else None, edge=OWN, inward=H + V(0, .06, 0), lined=1); out.append(r.weigh(h, ['neck', 'head'], 6) if False else rigid(h, 'head'))
    # mantle over the shoulders, to a point before and behind
    n = 14; R = []
    for k, (z, rx, ry, cy, dp) in enumerate(((1.375, .092, .088, .02, 0), (1.335, .128, .112, .02, 0), (1.275, .172, .138, .018, .02), (1.19, .196, .160, .015, .07))):
        R.append([(math.cos(t) * rx * (1 + .03 * (k == 3) * math.cos(8 * t)), cy + math.sin(t) * ry, z - dp * abs(math.sin(t)) ** 3) for t in (2 * math.pi * (i + .5) / n for i in range(n))])
    R.append([lerp(p, (0, .02, p[2] + .01), .06) for p in R[-1]]); m = loft(np.array(R), INK, 'cloth', (False, False))
    for f in range(len(m.f)):
        if f // n >= 3: m.c[f] = OWN
    out.append(r.weigh(m, ['neck', 'chest', 'arm.L', 'arm.R'], 3))
    # the cloak in two halves, which part over the tail; the left is worn forward, the right thrown back
    for k, front in ((1, 128), (-1, 88)):
        g = []; rows = 6; cols = 7
        for i in range(rows):
            v = i / (rows - 1); row = []
            for j in range(cols):
                u = j / (cols - 1); in_ = -9 + 30 * max(0, v - .38) ** 1.1; a = math.radians(in_ + (front - in_ - 10 * v) * u); f = 1 + (.10 * v) * math.cos(j * math.pi)
                rx = (.165 + .095 * v ** .8) * f; ry = (.130 + .165 * v ** .9) * f
                row.append((k * math.sin(a) * rx, .015 + math.cos(a) * ry, 1.255 - .80 * v - .035 * math.cos(a) * (v) + .05 * u * v))
            g.append(row)
        s = sheet(g, .007, INK, OWN, trim=lambda i, j: OWN2 if i == rows - 2 else None, edge=OWN, inward=(0, 0, .9)); e = '.L' if k > 0 else '.R'
        out.append(r.weigh(s, ['chest', 'cloakA' + e, 'cloakB' + e], 3))
    # scarf: two soft turns at the throat and an end that flies
    n = 10; R = []
    for z, a, b, cy in ((1.318, .118, .122, .0), (1.350, .126, .132, -.004), (1.372, .108, .112, -.006), (1.384, .114, .118, -.008), (1.408, .110, .112, -.008), (1.425, .080, .080, -.004)):
        R.append([(math.cos(t) * a * (1 + .05 * math.cos(3 * t + z * 40)), cy + math.sin(t) * b * (1 + .05 * math.cos(4 * t + z * 60)), z + .020 * math.sin(t) + .012 * math.cos(t + 1)) for t in (2 * math.pi * i / n for i in range(n))])
    c = loft(np.array(R), OWN, 'cloth', (False, False)); out.append(r.weigh(c, ['chest', 'neck'], 3))
    e = sheet([[(.052 + .030 * v + x * (.030 + .018 * v), -.128 - .020 * math.sin(v * 3) - .012 * math.cos(x * 3), 1.335 - .30 * v - (.03 * x if v == 1 else 0)) for x in (-1, 0, 1)] for v in np.linspace(0, 1, 5)], .006, OWN, OWN2, trim=lambda i, j: BRASS if i == 3 else None, inward=(0, 0, 1.2)); out.append(r.weigh(e, ['chest', 'sash'], 3))
    q = m.hit((-.0, -1, 1.215), (0, 1, 0)); b = badge(q[0] + V(0, -.008, 0), q[1], .040); out.append(rigid(b, 'chest')); return out
BIG = 1.12
@cached
def build(expr='neutral', curl=(18, 18), **k):
    e = face(expr) if isinstance(expr, str) else {**NEUTRAL, **expr}; r = rig(); out = []
    for m in head(e): m.keep = m.m[0] != 'fur' or len(m.f) < 80; bake(m).move(HEAD); out.append(rigid(m, 'head'))
    for m, s in ears(e): bake(m).move(HEAD); out.append(rigid(m, 'ear.' + s))
    r_ = out; extra = cloak(r); r_ += [extra[0]]
    for m in r_: m.size(BIG, (0, 0, 1.40))
    return r, finish(out + body(r, curl) + extra[1:])
HO = .8; SIZE = (1.02, 1.95)       # half-height for framing, top
