"""The fox: the assassin. Stands on its toes on long black-stockinged hind legs."""
from shared import *
FUR, FUR2, WHITE, SOCK, TIP = '#d4622a', '#b84c1f', '#f4e9d8', '#231a1c', '#fbf4e6'
CLOAK = '#36425f'; OWN, OWN2 = '#b02440', '#771730'                # its own colour: crimson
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
    if e['grit']: parts.append(teeth(base, -.235, -.105, -.066, .012))
    # eyes: amber, slit, lined in black like a real fox's
    for s in (1, -1):
        at = V(s * .064, -.066, .020)
        parts.append(eye(.044, at, look=(s * .52, -.85, .04), iris=lambda t: '#f2a81d' if .5 < t else '#d9861a', pupil=(12 + 11 * e['pupil'], 28), ring=58, gaze=e['gaze'], lid=FUR, open_=e['open'], lower=e['lower'], tilt=e['tilt'] + 5, side=s, rim=54, lidw=1.06))
        # black liner running to a point at both corners
        # brow: a pale mark that lifts and dips
        b, o = (x[0 if s > 0 else 1] if isinstance(x, tuple) else x for x in (e['brow'], e['browtilt'])); P = []
        for t in np.linspace(0, 1, 4):
            x = s * lerp(.034, .088, t); z = .068 + .010 * math.sin(math.pi * t) + b * .009 + (o * .014) * (t - .4)
            q = None
            while q is None: q = base.hit((x, -.5, z), (0, 1, 0)); z -= .004
            P.append(q)
        if all(P): parts.append(tube([p + n * .002 for p, n in P], [.002, .006, .005, .001], 4, '#7a2c16', up=(0, -1, 0)))
    # the cheek ruff, one shape with three locks, white below and red above
    q = lambda y, z: base.hit((.4, y, z), (-1, 0, 0))[0] - V(.010, 0, 0)
    t = fan([q(.030, .022), q(.016, -.022), q(-.004, -.060), q(-.040, -.092)], [(.206, .030, -.046), (.182, .014, -.112), (.112, -.018, -.166)], [WHITE] * 3, .020, .55, out=(.4, -.9, .1)); parts += [t, t.mirror()]
    return parts
def ears(e):
    out = []
    for s, k in ((1, 'L'), (-1, 'R')):
        x = ear((.086, .034, .108), (.132, .045, .315), .068, .046, (.012, 0, 0), fur, '#f0dcc4', rows=5, tipc=SOCK, tipat=.6, face=(.35, -1, 0), prof=lambda t: [1.05, 1.02, .88, .66, .36][min(4, int(round(t * 5)))])
        t = tuft((.088, .010, .128), (.114, .010, .215), .036, WHITE, side=(1, .3, 0)); x = x + t
        r = e['ears'] if not isinstance(e['ears'][0], tuple) else e['ears'][0 if s > 0 else 1]
        x.turn(rot('z', r[2]) @ rot('y', r[1]) @ rot('x', r[0]), (.08, .04, .09))
        out.append((x if s > 0 else x.mirror(), k))
    return out
NEUTRAL = dict(open=.82, lower=.10, tilt=2, brow=.5, browtilt=-.3, gaze=(0, 0), pupil=.45, jaw=0, smile=.45, ears=(0, 0, 0), grit=0, hp=(0, 0, 0))
EXPR = dict(neutral={}, alert=dict(open=1.10, lower=0, tilt=-6, brow=1.3, pupil=.9, smile=-.15, ears=(-14, -10, -16), hp=(-9, 0, 0)),
    sly=dict(open=.58, lower=.32, tilt=-3, brow=(1.7, .3), browtilt=(-.4, .3), gaze=(24, 0), pupil=.1, smile=1.25, hp=(4, -7, 0), ears=((0, 4, 8), (8, 14, 30))),
    afraid=dict(open=1.12, lower=0, tilt=-16, brow=1., browtilt=-1.6, pupil=1., jaw=.6, smile=-.8, ears=(42, 26, 40), hp=(-4, 0, -8)),
    delighted=dict(open=.96, lower=.98, tilt=-6, brow=1.5, browtilt=-.6, pupil=1.1, jaw=.9, smile=1.5, ears=(6, 12, -6), hp=(-7, 9, 0)),
    straining=dict(open=.40, lower=.56, tilt=14, brow=-1., browtilt=1.8, jaw=.10, smile=-.2, ears=(36, 14, 26), grit=1, hp=(10, 0, 0)))
EXPR['vain'] = {**EXPR['sly'], 'gaze': (-26, -6), 'open': .66}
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
LEG = lambda p: lerp(srgb(SOCK), srgb(FUR), float(smooth(.44, .72, p[2])))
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
        for i, z in enumerate((.97, .83, .68)):
            k = i / 2; g.append([(math.cos(t) * (.103 + .050 * k + .010 * k * math.cos(t * 9)), .025 + math.sin(t) * (.090 + .050 * k), z - .05 * k * abs(math.cos(t))) for t in np.radians(np.linspace(a0, a1, 7 if a1 - a0 > 90 else 4))])
        add(sheet(g, .006, INK, OWN2, trim=lambda i, j: OWN if i == 9 else None, edge=OWN, inward=(0, .025, .8)), ['hips', 'thigh.L', 'thigh.R'], 2.5)
    # belt, buckle, pouches, dagger
    add(tube([(0, .021, .955), (0, .019, .985)], [(.108, .094), (.106, .092)], 12, LEATHER, 'leather', up=(0, -1, 0), phase=math.pi / 2 + math.pi / 12), 'hips')
    add(box((0, -.082, .970), (.040, .014, .036), BRASS, 'metal'), 'hips')
    for x, y, a in ((-.090, -.045, -58), (.02, .125, 175)): add(box((x, y, .935), (.052, .034, .058), '#5c3d2c', R=rot('z', a)) + box((x, y, .958), (.056, .040, .022), '#6e4a35', R=rot('z', a)), 'hips')
    dg = joined([loft(np.array([[(x * w, y * t, z) for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1))] for z, w, t in ((0, .017, .010), (-.12, .014, .008), (-.19, .002, .002))]), '#33222a', 'leather').flip(), box((0, 0, .006), (.060, .016, .012), BRASS, 'metal'), tube([(0, 0, .01), (0, 0, .07)], [.009, .008], 5, OWN2, 'leather'), ball((0, 0, .078), .012, 5, 4, BRASS, 'metal')])
    add(dg.turn(rot('x', 24) @ rot('y', 8)).move((.128, -.03, .965)), 'hips')
    # arms: fitted sleeves, laced bracers, black paws
    for e, k in (('.L', 1), ('.R', -1)):
        sl = limb([(.085, .0, 1.255), (.125, .005, 1.215), (.150, .030, 1.10), (.166, .044, 1.005), (.172, .012, .935)], [.050, .054, .041, .035, .036], 6, INK, 6, 'cloth')
        br = limb([(.170, .020, .950), (.176, -.015, .87), (.180, -.040, .805)], [.041, .035, .028], 6, LEATHER, 4, 'leather', caps=(True, False))
        for f in range(len(br.f)):
            if f // 6 in (0, 2): br.c[f] = OWN
        h = paw((.180, -.046, .800), (.183, -.078, .70), (-1, 0, 0), .050, SOCK, curl[0 if k > 0 else 1], long=1.05, thumb=1)
        for m, nm in ((sl, ['chest', 'arm.L', 'fore.L']), (br, ['fore.L']), (h, 'hand.L')):
            bake(m); m = r.weigh(m, nm, 5) if isinstance(nm, list) else rigid(m, nm); out.append(m if k > 0 else m.mirror())
        # legs: a strong thigh, a thin black shin, the heel high off the ground
        lg = limb([(.070, .03, .93), (.082, -.02, .75), (.092, -.090, .575), (.094, -.02, .43), (.095, .105, .285), (.095, .06, .17), (.095, .0, .055)], [(.070, .092), (.074, .092), (.052, .056), (.040, .046), (.034, .040), (.029, .033), (.036, .038)], 7, LEG, 9)
        r.weigh(bake(lg), ['hips', 'thigh.L', 'shin.L', 'meta.L'], 5); out.append(lg if k > 0 else lg.mirror())
        ft = rigid(foot((.095, -.035, .0), .100, SOCK, 4), 'toes.L'); out.append(ft if k > 0 else ft.mirror())
    # the brush: what gives it away
    P = spline([(0, .07, .90), (0, .22, .80), (0, .36, .62), (0, .54, .50), (0, .74, .54), (0, .97, .80)], 11); rr = curve([0, .12, .35, .6, .8, .93, 1], [.030, .050, .092, .122, .106, .060, .004], np.linspace(0, 1, 11))
    t = tube(P, rr, 8, lambda p: lerp(srgb(FUR2), srgb(FUR), float(smooth(.10, .45, p[1]))), up=(0, 0, 1), shape=lambda k, q: 1 + .07 * (1 if k % 2 else -1) * math.cos(4 * q) * (k > 2))
    ax = P[-1] - P[6]; L = np.linalg.norm(ax); ax = ax / L
    t.cut(lambda p: ((p - P[6]) @ ax) - L * .36 - .030 * math.sin(5 * math.atan2(p[0], (p - P[8]) @ np.cross((1, 0, 0), ax))), TIP)
    add(t, [f'tail{i}' for i in range(5)] + ['hips'], 4); return out
def cloak(r, up=True, scarf=False):
    out = []
    # hood, worn up, the ears through it
    H = HEAD; g = []; ys = [-.030, .035, .105, .165, .205]; W = [.146, .162, .160, .122, .0004]; T = [.150, .162, .156, .128, .06]; B = [-.13, -.15, -.17, -.18, -.15]
    for i, y in enumerate(ys):
        row = []
        for a in np.radians(np.linspace(-138, 138, 11)):
            x = W[i] * math.sin(a) * (1 + .06 * abs(math.sin(a))); z = T[i] * math.cos(a) if abs(a) < math.pi / 2 else -B[i] * math.cos(a) * 1.25
            row.append(H + V(x, y + .045 * (1 - math.cos(a)) * (i < 2) * (1 - i * .5), z + (.018 if i == 0 and abs(a) < .2 else 0)))
        g.append(row)
    h = sheet(g, .008, CLOAK, OWN2, trim=lambda i, j: OWN if i == 0 else None, edge=OWN, inward=H + V(0, .06, 0), lined=1); out.append(r.weigh(h, ['neck', 'head'], 6) if False else rigid(h, 'head'))
    # mantle over the shoulders, to a point before and behind
    n = 14; R = []
    for k, (z, rx, ry, cy, dp) in enumerate(((1.375, .092, .088, .02, 0), (1.335, .128, .112, .02, 0), (1.275, .172, .138, .018, .02), (1.19, .196, .160, .015, .07))):
        R.append([(math.cos(t) * rx * (1 + .03 * (k == 3) * math.cos(8 * t)), cy + math.sin(t) * ry, z - dp * abs(math.sin(t)) ** 3) for t in (2 * math.pi * (i + .5) / n for i in range(n))])
    R.append([lerp(p, (0, .02, p[2] + .01), .06) for p in R[-1]]); m = loft(np.array(R), CLOAK, 'cloth', (False, False))
    for f in range(len(m.f)):
        if f // n >= 3: m.c[f] = OWN
    out.append(r.weigh(m, ['neck', 'chest', 'arm.L', 'arm.R'], 3))
    # the cloak in two halves, which part over the tail; the left is worn forward, the right thrown back
    for k, front in ((1, 128), (-1, 88)):
        g = []; rows = 5; cols = 7
        for i in range(rows):
            v = i / (rows - 1); row = []
            for j in range(cols):
                u = j / (cols - 1); in_ = -9 + 30 * max(0, v - .38) ** 1.1; a = math.radians(in_ + (front - in_ - 10 * v) * u); f = 1 + (.10 * v) * math.cos(j * math.pi)
                rx = (.184 + .080 * v ** .8) * f; ry = (.130 + .165 * v ** .9) * f
                row.append((k * math.sin(a) * rx, .015 + math.cos(a) * ry, 1.255 - .80 * v - .035 * math.cos(a) * (v) + .05 * u * v))
            g.append(row)
        s = sheet(g, .007, CLOAK, OWN2, trim=lambda i, j: OWN if i == rows - 2 else None, edge=OWN, inward=(0, 0, .9)); e = '.L' if k > 0 else '.R'
        out.append(r.weigh(s, ['chest', 'cloakA' + e, 'cloakB' + e], 3))
    # scarf: two soft turns at the throat and an end that flies
    n = 10; R = []
    for z, a, b, cy in ((1.318, .118, .122, .0), (1.350, .126, .132, -.004), (1.372, .108, .112, -.006), (1.384, .114, .118, -.008), (1.408, .110, .112, -.008), (1.425, .080, .080, -.004)):
        R.append([(math.cos(t) * a * (1 + .05 * math.cos(3 * t + z * 40)), cy + math.sin(t) * b * (1 + .05 * math.cos(4 * t + z * 60)), z + .020 * math.sin(t) + .012 * math.cos(t + 1)) for t in (2 * math.pi * i / n for i in range(n))])
    c = loft(np.array(R), OWN, 'cloth', (False, False)); out.append(r.weigh(c, ['chest', 'neck'], 3))
    e = sheet([[(.052 + .030 * v + x * (.030 + .018 * v), -.128 - .020 * math.sin(v * 3) - .012 * math.cos(x * 3), 1.335 - .30 * v - (.03 * x if v == 1 else 0)) for x in (-1, 0, 1)] for v in np.linspace(0, 1, 5)], .006, OWN, OWN2, trim=lambda i, j: BRASS if i == 3 else None, inward=(0, 0, 1.2)); out.append(r.weigh(e, ['chest', 'sash'], 3))
    q = m.hit((-.0, -1, 1.215), (0, 1, 0)); b = badge(q[0] + V(0, -.008, 0), q[1], .040); out.append(rigid(b, 'chest')); return out
BIG = 1.24
@cached
def build(expr='neutral', curl=(18, 18), **k):
    e = face(expr) if isinstance(expr, str) else {**NEUTRAL, **expr}; r = rig(); out = []
    for m in head(e): m.keep = m.m[0] != 'fur' or len(m.f) < 80; bake(m).move(HEAD); out.append(rigid(m, 'head'))
    for m, s in ears(e): bake(m).move(HEAD); out.append(rigid(m, 'ear.' + s))
    r_ = out; extra = cloak(r); r_ += [extra[0]]
    for m in r_: m.size(BIG, (0, 0, 1.40))
    return r, squash(r, finish(out + body(r, curl) + extra[1:]), .07, .52, .80)
DROP = -.05; HC = V(0, -.02, .06); HO = .86; SIZE = (1.02, 1.95)       # half-height for framing, top

# ------------------------------------------------------------------ poses
M0 = V(0, -.125, -.23)
def step(p, e, ball, lift=0, toe=None, out=0, pole=None):
    """One hind foot: the ball on a place, the heel lifted by so many degrees."""
    k = 1 if e == '.L' else -1; Z = rot('z', out * k); plant(p, e, V(ball) + V(0, 0, .045), Z @ rot('x', lift), pole=pole, chain=('thigh', 'shin', 'meta'), toes='toes', toeR=Z @ rot('x', toe if toe is not None else 0))
TAIL = [f'tail{i}' for i in range(5)]
def cape(p, a=(0, 0, 0), b=(0, 0, 0), l=None):
    for e in ('.L', '.R'):
        k = 1 if e == '.L' else -1; p.set('cloakA' + e, a[0], a[1] * k, a[2] * k); p.set('cloakB' + e, b[0], b[1] * k, b[2] * k)
def stand(p):
    """At ease: weight on one leg, the brush out to one side."""
    p.set('hips', 0, -3, 0); p.set('chest', 0, 4, 0); p.set('neck', 0, -1, 0); p.root = V(-.02, 0, 0); step(p, '.R', (-.085, -.02, 0), out=5); step(p, '.L', (.125, -.07, 0), 8, out=12)
    chainpose(p, TAIL, [0, 0, 4, 4, 4], 0, [-16, -20, -20, -12, 6])
def idle(p):
    p.root = V(-.03, 0, -.015); p.set('hips', 2, -4, -8); p.set('chest', -4, 7, 10); p.set('neck', 4, -3, -4); p.set('head', 5, 5, -6)
    step(p, '.R', (-.075, .02, 0), 0, out=8); step(p, '.L', (.13, -.10, 0), 14, out=16)
    hold(p, '.R', (-.31, -.26, 1.12), (.15, -.3, 1), (.5, .8, .3), (-.5, .2, -.6)); hold(p, '.L', (.175, -.02, .84), (-.5, -.5, -.6), (-.8, .3, 0), (1, .5, .1))
    chainpose(p, TAIL, [-8, -4, 4, 14, 16], 0, [24, 26, 24, 14, 0]); cape(p, (-4, -4, 0), (-4, 0, 0)); p.set('cloakA.R', -16, 6, 0)
def sneak(p):
    p.root = V(0, .16, -.43); p.set('hips', 88); p.set('chest', 6, 0, 5); p.set('neck', -30); p.set('head', -50, 0, 6)
    step(p, '.L', (.13, -.08, 0), 8, pole=(.45, -1, -.9)); step(p, '.R', (-.12, .52, 0), 40, toe=8, pole=(-.35, -1, -.9))
    hold(p, '.R', (-.12, -.56, .10), (0, -.9, -.45), (0, .3, -1), (-.5, .9, .2)); hold(p, '.L', (.13, -.32, .10), (0, -.8, -.5), (0, .3, -1), (.6, .9, .2))
    chainpose(p, TAIL, [-84, -6, 4, 8, 8], 0, [0, 6, 8, 8, 8]); cape(p, (2, -8, 0), (-8, 10, 0)); p.set('sash', -70)
def run(p):
    p.root = V(0, .05, -.10); p.set('hips', 80); p.set('chest', 4); p.set('neck', -22); p.set('head', -52)
    for e, k in (('.L', 1), ('.R', -1)):
        hold(p, e, (k * .10, -.98 - .12 * k, .56 + .08 * k), (0, -1, -.25), (0, .3, -1), (k * .3, .5, 1)); plant(p, e, (k * .10, .86 + .10 * k, .34 - .06 * k), rot('x', 84), pole=(k * .1, 0, -1), chain=('thigh', 'shin', 'meta'), toes='toes', toeR=rot('x', 110))
    chainpose(p, TAIL, [-46, 14, 14, 0, -14], 0, 0); cape(p, (12, -8, 0), (22, 12, 0)); p.set('sash', 60)
def climb(p):
    p.set('hips', 4, 4, 0); p.set('chest', -4, -6, 0); p.set('neck', -8, 0, -14); p.set('head', -14, 0, -34); p.root = V(0, .02, .22)
    hold(p, '.L', (.20, -.285, 1.74), (0, -.1, 1), (0, -1, 0), (.7, .5, -.4)); hold(p, '.R', (-.23, -.285, 1.36), (0, -.1, 1), (0, -1, 0), (-.8, .5, -.6))
    for e, b, k in (('.L', (.19, -.33, .42), 1), ('.R', (-.17, -.33, .72), -1)): plant(p, e, b, rot('x', -20), pole=(k * .9, -.55, .2), chain=('thigh', 'shin', 'meta'), toes='toes', toeR=rot('x', -78))
    chainpose(p, TAIL, [-46, -6, 10, 24, 20], 0, [8, 14, 14, 10, 4]); cape(p, (0, 0, 0), (-4, 0, 0)); return dict(props=[wall(-.35, -.62, .62, 0, 2.4)])
def pounce(p):
    p.root = V(0, .10, .40); p.set('hips', 80); p.set('chest', 22); p.set('neck', -8); p.set('head', -40)
    for e, k in (('.L', 1), ('.R', -1)):
        hold(p, e, (k * .075, -.80, .74 + .03 * k), (0, -.4, -1), (0, 1, -.3), (k * .4, -.4, 1)); plant(p, e, (k * .13, .74 + .08 * k, .86 - .14 * k), rot('x', 104), pole=(k * .1, -.8, -.3), chain=('thigh', 'shin', 'meta'), toes='toes', toeR=rot('x', 150))
    chainpose(p, TAIL, [-34, 26, 26, -4, -22], 0, [0, -6, -8, -6, 0]); cape(p, (4, -10, 0), (8, 12, 0)); p.set('sash', 90)
def watch(p):
    """Sat as a fox sits, the brush round its feet."""
    p.root = V(0, .06, -.42); p.set('hips', 14); p.set('chest', 2, 0, 4); p.set('neck', -4); p.set('head', -8, 0, -22)
    for e, k in (('.L', 1), ('.R', -1)):
        plant(p, e, (k * .13, -.20, .05), rot('x', -52), pole=(k * .5, -1, .7), chain=('thigh', 'shin', 'meta'), toes='toes'); hold(p, e, (k * .055, -.25, .14), (0, -.35, -1), (0, 1, -.3), (k * .5, .6, 0))
    chainpose(p, TAIL, [-22, 16, 8, 8, -6], 0, [46, 50, 46, 40, 24]); cape(p, (-10, 4, 0), (-2, 6, 0))
POSES = dict(idle=('vain', (45, 25), idle, dict(ang=8, h=1.95)), sneak=('neutral', (15, 15), sneak, dict(ang=62, h=1.6)), run=('alert', (12, 12), run, dict(ang=74, h=1.9)),
    climb=('alert', (35, 35), climb, dict(ang=218, h=2.3)), only=('alert', (30, 30), pounce, dict(ang=60, h=1.9, el=2)), extra=('sly', (15, 15), watch, dict(ang=30, h=1.6)))
NAMES = dict(idle='Idle: inspects its claws', sneak='Sneaking: stalks low and level', run='Running: a full gallop', climb='Climbing', only='Only the fox: the mousing pounce', extra='Watching, its brush round its feet')
def gait(p, t):
    """A cat-burglar's walk: feet on one line, hips swinging, the head quite still."""
    s = math.sin(2 * math.pi * t); p.root = V(0, 0, -.03 + .014 * math.cos(4 * math.pi * t)); p.set('hips', 6, 5 * s, -9 * s); p.set('chest', 2, -6 * s, 14 * s); p.set('neck', 0, s, -4 * s); p.set('head', -7)
    for e, k, o in (('.L', 1, 0), ('.R', -1, .5)):
        y, z, a = cycle(t + o, .62, .13); step(p, e, (k * .045, y - .02, z), a, toe=a * .5 if z else 0, out=2); w = -math.cos(2 * math.pi * (t + o)) * .16
        hold(p, e, (k * .20, -.05 - w, .80 + abs(w) * .25), (0, -.25, -1), (-k, 0, 0), (k * .4, 1, -.3))
    chainpose(p, TAIL, [2, 2, 6, 6, 4], 0, [-9 * s, -10 * s, -9 * math.sin(2 * math.pi * t - .8), -9 * math.sin(2 * math.pi * t - 1.5), -8 * math.sin(2 * math.pi * t - 2.1)]); cape(p, (4, 0, 0), (6 + 3 * s, 0, 0))
