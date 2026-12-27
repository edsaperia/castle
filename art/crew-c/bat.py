"""The bat: the shadow. A long-eared bat, whose folded wings are its cloak: wrists at the shoulders, fingers down to the hem."""
from shared import *
FUR, FUR2, PALE, SKIN = '#a99cab', '#7f7186', '#ddd0cf', '#5d3a4d'
WING, WING2, RIB = '#4b2f49', '#93557f', '#2e1c2d'
OWN, OWN2 = '#6a45ad', '#432a75'                # its own colour: violet
MASK = '#2b2042'
HEAD = V(0, -.110, 1.070)
def fur(p): return lerp(srgb(FUR2), srgb(FUR), float(smooth(.10, -.08, p[1])))
def head(e):
    h = ovals([(-.140, .000, -.060, .036, -.034, 2.3), (-.128, .012, -.084, .060, -.038, 2.3), (-.106, .030, -.100, .080, -.038, 2.2), (-.076, .064, -.106, .094, -.028, 2.),
        (-.03, .102, -.112, .122, -.016, 2.), (.03, .116, -.108, .132, -.006, 2.), (.085, .098, -.082, .112, .002, 2.), (.13, .056, -.036, .070, .01, 2.)],
        [-.140, -.126, -.104, -.074, -.030, .025, .08, .13], c=fur)
    h.bump((.095, -.03, -.05), .07, (.014, -.008, -.004)); h.bump((.0, -.14, .0), .04, (0, 0, -.010)); h.paint(fur); base = h.copy()
    h.cut(lambda p: curve([-.2, -.12, -.06, 0, .06, .2], [-.026, -.020, -.040, -.040, -.060, -.07], p[1]) - p[2], PALE)
    # the half mask: a raised skin of violet leather over eyes and brow, swept up at the corners
    mk = base.copy(); fm = lambda p: min(.040 - .30 * abs(p[0]) * 0 + .028 * math.cos(p[0] * 26) * 0 + (.034 + .42 * max(0, abs(p[0]) - .03)) - p[2], p[2] + .030 - .16 * abs(p[0]) - .02 * (abs(p[0]) < .02), -.004 - p[1], p[1] + .118)
    mk.cut(lambda p: fm(p) + .005, BRASS, 'metal', snap=.12); mk.cut(fm, MASK, 'leather', snap=.12); keep = [i for i, f in enumerate(mk.f) if isinstance(mk.c[i], str) and mk.c[i] in (MASK, BRASS)]
    mk.f = [mk.f[i] for i in keep]; mk.c = [mk.c[i] for i in keep]; mk.m = [mk.m[i] for i in keep]; mk.v = mk.v + np.array([unit(p - V(0, .02, -.01)) for p in mk.v]) * .007
    parts = [h, mk]; mk.keep = True
    for s in (1, -1):
        q = base.hit((s * .5, -.02, .045), (-s, 0, 0))[0]; r_ = base.hit((s * .5, -.035, .008), (-s, 0, 0))[0]; o = V(s * .006, 0, 0)
        w = Mesh([q + o + V(0, -.02, .02), q + o, r_ + o, q + V(s * .026, .035, .030), q * .95], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 4)], MASK, 'leather'); parts.append(w)
    # a snub nose, jaw, and two small fangs that always show
    parts.append(ovals([(-.153, .000, -.026, .014, -.012, 2.4), (-.146, .008, -.032, .024, -.012, 2.4), (-.126, .010, -.032, .022, -.012, 2.)], [-.153, -.146, -.126], half=(0, 60, 100, 180), c='#7d4a58', m='skin'))
    parts.append(tuft((0, -.140, .000), (0, -.146, .058), .040, '#94586a', side=(1, 0, 0), lift=.22, m='skin'))
    a = e['jaw']; hinge = V(0, -.03, -.065); R = rot('x', a * 26)
    j = ovals([(-.122, -.070, -.092, .034, -.080, 2.1), (-.10, -.072, -.102, .042, -.086, 2.), (-.05, -.074, -.112, .066, -.088, 2.)], [-.122, -.10, -.05], half=(0, 70, 120, 180), c=PALE).turn(R, hinge); parts.append(j)
    if a > .02:
        parts.append(ovals([(-.116, -.062, -.078, .030, -.070, 2), (-.09, -.058, -.076, .036, -.068, 2), (-.04, -.056, -.076, .054, -.068, 2)], [-.116, -.09, -.04], half=(0, 90, 180), c='#5a1626').turn(R, hinge))
        parts.append(ovals([(-.108, -.056, -.070, .017, -.062, 2), (-.08, -.05, -.068, .022, -.06, 2), (-.04, -.05, -.068, .022, -.06, 2)], [-.108, -.08, -.04], half=(0, 90, 180), c='#d9707a', m='skin').turn(R, hinge))
    for s in (1, -1): parts.append(tube([(s * .030, -.120, -.072), (s * .029, -.123, -.095)], [.0065, .001], 4, '#fffaf0'))
    parts.append(mouthline(base, -.128, -.045, -.072, .005, e['smile'], .030, .006, '#4a2430'))
    if e['grit']: parts.append(teeth(base, -.122, -.060, -.074, .005, .017, 4))
    for s in (1, -1):
        parts.append(eye(.051, V(s * .070, -.054, .020), look=(s * .50, -.86, .06), iris=lambda t: '#a98be0' if t < .5 else '#d3c2fa', pupil=(21 + 13 * e['pupil'],) * 2, ring=54, gaze=e['gaze'], lid='#3d2d60', open_=e['open'], lower=e['lower'], tilt=e['tilt'], side=s, rim=58, lidw=1.07, shine=1.25, line='#150c18', white='#1a1226'))
    parts.append(brows(base, .026, .084, .066, e['brow'], e['browtilt'], '#8c68d8', r=(.003, .008, .008, .002), arch=.010, out=.008)); return parts
def ears(e):
    """Nearly as long as the body, and they furl like a ram's horns, as a real long-eared bat's do."""
    out = []; N = 7; pr = [.70, .98, 1.06, .98, .78, .50, .24]
    for s, k in ((1, 'L'), (-1, 'R')):
        fu = e['furl'] if not isinstance(e['furl'], tuple) else e['furl'][0 if s > 0 else 1]; r = e['ears'] if not isinstance(e['ears'][0], tuple) else e['ears'][0 if s > 0 else 1]
        p = V(.066, -.012, .078); d = unit(V(.46, .02, 1)); L = .365 / N; ax = unit(V(1, .0, -.45)); f0 = unit(V(.42, -1, 0)); v = []
        for i in range(N + 1):
            w = .102 * (pr[i] if i < N else 0); sd = unit(np.cross(d, f0)); fc = np.cross(sd, d); dp = .062 * (1 - i / N * .7)
            if i < N: v += [p + sd * w, p - sd * w, p - fc * dp + sd * w * .5, p - fc * dp - sd * w * .5, p + sd * w * .84 + fc * .002, p - sd * w * .84 + fc * .002, p - fc * dp * .5]
            else: v.append(p)
            g = rot(ax, -(fu * (10 if i < 2 else 58) + 3 - (i > 3) * 9 * (1 - fu))); d = g @ d; f0 = g @ f0; p = p + d * L * (1 - .12 * fu)
        T = len(v) - 1; x = Mesh(v, [], FUR2, 'skin')
        for i in range(N):
            a, b = i * 7, i * 7 + 7
            for q, t, col in ((0, 2, SKIN), (2, 3, SKIN), (3, 1, SKIN), (4, 0, SKIN), (1, 5, SKIN), (6, 4, lerp(srgb('#b87486'), srgb('#7d465c'), i / 6)), (5, 6, lerp(srgb('#a4647a'), srgb('#6e3c52'), i / 6))):
                x.f.append((a + q, a + t, T) if i == N - 1 else (a + q, a + t, b + t, b + q)); x.c.append(col); x.m.append('skin')
        x = x + tuft((.080, -.032, .080), tuple(lerp((.150, -.048, .200), (.105, -.045, .135), fu)), .044 - .014 * fu, '#c98f9a', side=(1, .3, 0), m='skin')      # the tragus, the little blade in the ear
        x.turn(rot('z', r[2]) @ rot('y', r[1]) @ rot('x', r[0]), (.065, .0, .085)); out.append((x if s > 0 else x.mirror(), k))
    return out
NEUTRAL = dict(open=.80, lower=.10, tilt=2, brow=.3, browtilt=0, gaze=(0, 0), pupil=.3, jaw=0, smile=.4, ears=(0, 0, 0), furl=0, grit=0, hp=(0, 0, 0))
EXPR = dict(neutral={}, alert=dict(open=1.12, lower=0, tilt=-6, brow=1.5, pupil=.9, smile=-.2, ears=(-20, -16, -24), hp=(-10, 0, 0)),
    sly=dict(open=.62, lower=.32, tilt=-1, brow=(1.7, .3), browtilt=(-.4, .3), gaze=(24, 0), smile=1.2, ears=((0, 0, 0), (0, 12, 10)), furl=(0, .55), hp=(4, -8, 0)),
    afraid=dict(open=1.08, lower=0, tilt=-18, brow=1.1, browtilt=-1.9, pupil=-.3, jaw=.8, smile=-.8, ears=(38, 34, 24), furl=.28, hp=(8, 0, -10)),
    delighted=dict(open=1.0, lower=.92, tilt=-6, brow=1.6, browtilt=-.4, pupil=1., jaw=1.7, smile=1.6, ears=(0, 14, -10), hp=(-8, 10, 0)),
    straining=dict(open=.40, lower=.58, tilt=14, brow=-.9, browtilt=1.7, jaw=.10, smile=-.2, ears=(34, 10, 16), furl=.2, grit=1, hp=(12, 0, 0)))
def face(name): return {**NEUTRAL, **EXPR[name]}
HC = V(0, 0, .16)
HO = .85
def rig():
    r = Rig(); r.bone('hips', None, (0, .05, .34), (0, .04, .50)); r.bone('chest', 'hips', (0, .04, .52), (0, .02, .84)); r.bone('neck', 'chest', (0, .02, .86), (0, -.05, .98)); r.bone('head', 'neck', (0, -.06, 1.0), (0, -.10, 1.2))
    r.pair('ear', 'head', (.07, -.11, 1.15), (.22, -.10, 1.5)); r.pair('arm', 'chest', (.105, .03, .85), (.172, .055, .50)); r.pair('fore', 'arm.L', (.172, .055, .50), (.200, -.070, .925))
    for n, t in (('d3', (.045, -.265, .150)), ('d4', (.285, -.120, .10)), ('d5', (.275, .185, .110))):
        m = lerp((.200, -.070, .925), t, .52); r.pair(n + 'a', 'fore.L', (.200, -.070, .925), m); r.pair(n + 'b', n + 'a.L', m, t)
    r.pair('thigh', 'hips', (.065, .04, .36), (.095, -.065, .235)); r.pair('shin', 'thigh.L', (.095, -.065, .235), (.080, .045, .070)); r.pair('foot', 'shin.L', (.080, .045, .070), (.085, -.07, .02)); return r
def body(r, curl=(20, 20)):
    out = []; add = lambda m, names, power=4.: (bake(m), out.append(r.weigh(m, names, power) if isinstance(names, list) else rigid(m, names)))[1]
    ph = math.pi / 2 + math.pi / 12
    b = limb([(0, .06, .245), (0, .05, .32), (0, .045, .44), (0, .025, .62), (0, .015, .77), (0, .01, .90), (0, -.05, 1.0)], [(.05, .05), (.118, .112), (.126, .122), (.136, .132), (.128, .112), (.075, .072), (.07, .07)], 12, lambda p: srgb(PALE) if p[1] < -.03 and p[2] < .5 else fur(p), 8, phase=ph); add(b, ['hips', 'chest', 'neck'], 3)
    # a short waistcoat, and the straps it hangs its trade on
    j = limb([(0, .046, .44), (0, .036, .54), (0, .025, .65), (0, .015, .77), (0, .012, .86)], [(.140, .136), (.139, .134), (.146, .142), (.142, .122), (.105, .090)], 12, INK, 5, 'cloth', phase=ph, caps=(False, False))
    for i in range(12): j.c[i] = OWN2
    for i in range(len(j.f)):                               # points at the front of its hem
        pass
    for k in range(12):
        if j.v[k][1] < -.02 and .02 < abs(j.v[k][0]) < .10: j.v[k] = j.v[k] + V(0, 0, -.055)
    j.cut(lambda p: .013 + max(0, p[2] - .60) * .22 - abs(p[0]) if p[1] < 0 and p[2] > .40 else -1, OWN); jb = j.copy(); add(j, ['hips', 'chest'], 3)
    for z in (.47, .53, .59): q = jb.hit((0, -1, z), (0, 1, 0)); add(stud(q[0], .010), ['hips', 'chest'], 3)
    for s in (1, -1):
        pts = []
        for t in np.linspace(0, 1, 7):
            a = lerp(-62, 60, t); d = V(s * math.sin(math.radians(a)), -math.cos(math.radians(a)), 0); q = jb.hit(V(0, .02, lerp(.52, .84, t)), d, far=True)
            if q: pts.append((q[0], d))
        add(strap(pts, .026, .006, LEATHER), ['hips', 'chest'], 3); m = pts[1]; add(box((0, 0, 0), (.036, .012, .036), BRASS, 'metal', R=rot('z', s * -40)).move(m[0] + m[1] * .004), ['hips', 'chest'], 3)
    q = jb.hit((.072, -1, .755), (0, 1, 0)); add(badge(q[0] + V(0, -.012, 0), q[1], .036), 'chest')
    # the ruff: deep silver fur at the throat
    n = 14; R = [[(math.cos(t) * a, cy + math.sin(t) * bb, z + dz * (1 if i % 2 else 0) - .03 * (k > 0) * max(0, -math.sin(t))) for i, t in enumerate(2 * math.pi * i / n + math.pi / 2 for i in range(n))] for k, (z, a, bb, cy, dz) in enumerate(((1.020, .085, .085, -.06, 0), (.985, .130, .130, -.045, 0), (.930, .165, .170, -.012, -.010), (.905, .180, .188, -.006, -.060), (.94, .11, .11, 0, 0)))]
    add(loft(np.array(R), lambda p: srgb(PALE) if p[1] < .02 else srgb('#cfc3cc'), 'fur', (False, False)), ['neck', 'chest'], 3)
    for k in (1, -1):
        lg = limb([(.060, .05, .37), (.095, -.040, .27), (.098, -.055, .215), (.085, .01, .12), (.080, .040, .030)], [(.060, .068), (.050, .054), (.036, .04), (.022, .024), (.020, .022)], 7, fur, 7)
        an = limb([(.083, .02, .108), (.080, .038, .070)], [.032, .030], 7, OWN2, 2, 'leather')
        ft = loft(np.array([[(.082 + x * w, y, .020 + z * h) for x, z in ((-1, -.7), (-.8, .6), (.8, .6), (1, -.7))] for y, w, h in ((.060, .016, .018), (.0, .028, .018))]), SKIN, 'skin')
        for i in range(4): o = (i - 1.5) / 1.5; ft = ft + tube([(.082 + o * .022, .005, .022), (.083 + o * .040, -.045, .030), (.084 + o * .050, -.090 + abs(o) * .012, .004)], [.011, .010, .002], 4, SKIN, 'skin', caps=(False, True))
        ua = limb([(.080, .03, .87), (.122, .030, .77), (.150, .042, .64), (.172, .055, .50)], [.056, .050, .034, .026], 6, fur, 5); fa = limb([(.172, .058, .485), (.196, .030, .62), (.212, -.005, .78), (.200, -.070, .927)], [.028, .030, .023, .022], 6, SKIN, 5, 'skin')
        cf = limb([(.214, .010, .72), (.206, -.040, .850)], [.033, .030], 6, OWN, 2, 'leather'); th = tube([(.200, -.070, .920), (.196, -.095, .975), (.176, -.128, .985)], [.016, .013, .010], 5, SKIN, 'skin') + tube([(.180, -.122, .985), (.160, -.150, .975), (.148, -.166, .945)], [.010, .007, .001], 4, '#efe2cc')
        for m, nm in ((lg, ['hips', 'thigh.L', 'shin.L']), (an, 'shin.L'), (ft, 'foot.L'), (ua, ['chest', 'arm.L']), (fa, 'fore.L'), (cf, 'fore.L'), (th, 'fore.L')):
            bake(m); m = r.weigh(m, nm, 5) if isinstance(nm, list) else rigid(m, nm); out.append(m if k > 0 else m.mirror())
    return out
def wings(p, fold=1., billow=0.):
    """The wings, laid between the joints of a posed skeleton. Every point is a fixed mix of joints, so in the game it is ordinary skinning.
    fold: 1 folded like a cloak, 0 spread. billow: how far the open sail fills."""
    out = []; T = 5
    for e, s in (('.L', 1), ('.R', -1)):
        W = p.at('fore' + e, tail=True); S = p.at('chest', (0, .134, .800)); H = p.at('hips', (0, .215, .33)); A = p.at('hips', (0, .235, .085))
        dig = {n: (W, p.at(n + 'a' + e, tail=True), p.at(n + 'b' + e, tail=True)) for n in ('d3', 'd4', 'd5')}
        def on_d(n, t): a, b, c = dig[n]; return lerp(a, b, t / .52) if t < .52 else lerp(b, c, (t - .52) / .48)
        bk = p.world('chest')[0] @ V(0, .040, 0)
        def flank(t): return lerp(S, H, t / .6) + bk * math.sin(math.pi * t / .6) if t < .6 else lerp(H, A, (t - .6) / .4)
        E = p.at('fore' + e); Sh = p.at('arm' + e) + p.world('chest')[0] @ V(0, .03, .02)
        ctr = lambda t: p.at('hips', (0, .03, .41)) * t + p.at('chest', (0, .03, .71)) * (1 - t)
        cols = []; ts = np.linspace(0, 1, T + 1)
        nrm = unit(np.cross(dig['d3'][2] - W, dig['d5'][2] - W)) * s          # points to the wing's back
        for nm0, nm1 in (('d3', 'd4'), ('d4', 'd5')):
            a = [on_d(nm0, t) for t in ts]; b = [on_d(nm1, t) for t in ts]; m = []
            for t, x, y in zip(ts, a, b):
                q = (x + y) / 2; c = V(ctr(t)); inn = c - q; inn[2] *= .2
                if t == 1: q = lerp(q, W, .10 + .05 * (1 - fold))
                m.append(q + unit(inn) * .030 * fold * min(1, t * 3) + nrm * billow * math.sin(math.pi * min(1, t * .9 + .1)) * .5)
            cols += [a, m]
        a = [on_d('d5', t) for t in ts]; b = [flank(t) for t in ts]; cols.append(a)
        for u in (.33, .67):
            m = []
            for t, x, y in zip(ts, a, b):
                q = lerp(x, y, u) + ((E if u < .5 else Sh) - lerp(W, S, u)) * (1 - fold) * (1 - t) ** 1.3; c = V(ctr(t)); o = q - c; o[2] = 0
                if t == 1: q = lerp(q, lerp(W, S, u), .07)
                if t == 0: q = q - V(0, 0, .045 * fold * math.sin(math.pi * u))
                m.append(q + unit(o) * (.035 + .025 * fold) * math.sin(math.pi * u) * (1 - .3 * t) * min(1, t * 3.5) + nrm * billow * math.sin(math.pi * u) * (.4 + .6 * t))
            cols.append(m)
        cols.append(b); G = np.array(cols).transpose(1, 0, 2)
        w = sheet(G, .006, WING, WING2, 'wing', trim=lambda i, j: '#3d263c' if i == T - 1 else None, edge=RIB, inward=ctr(.5) if fold > .5 else V(ctr(.5)) - nrm * 5); out.append(w)
        for n in ('d3', 'd4', 'd5'):
            a, b, c = dig[n]; q = [a, b, c]; o = [unit((x - V(ctr(.5))) * [1, 1, 0]) * .006 * fold for x in q]; out.append(tube([x + y for x, y in zip(q, o)], [.015, .013, .004], 4, RIB, 'skin', up=(0, 1, 0), caps=(False, True)))
    return [bake(w) for w in out]
DROP = -.09
def after(p, how=None): return wings(p, **(how or {}))
@cached
def build(expr='neutral', curl=(20, 20)):
    e = face(expr) if isinstance(expr, str) else {**NEUTRAL, **expr}; r = rig(); out = []
    for m in head(e): m.keep = len(m.f) < 80 or 'eye' in m.m or getattr(m, 'keep', False); bake(m).move(HEAD); out.append(rigid(m, 'head'))
    for m, s in ears(e): bake(m).move(HEAD); out.append(rigid(m, 'ear.' + s))
    return r, squash(r, finish(out + body(r, curl)), .12, .32, .55)

# ------------------------------------------------------------------ poses
def digits(p, e, spread=(0, 0, 0), swing=0, bend=0):
    pass
def foot_(p, e, at, x=0, out=0, pole=None):
    k = 1 if e == '.L' else -1; plant(p, e, V(at) + V(0, 0, .01), rot('z', out * k) @ rot('x', x), pole=pole if pole is not None else (k * .5, -1, 0))
def finger(p, e, n, tip, bend=.0):
    """Point one long finger from the wrist to a place."""
    k = 1 if e == '.L' else -1; _, h, m = p.rig.b[n + 'a' + e]; _, _, t = p.rig.b[n + 'b' + e]; W = p.at('fore' + e, tail=True); d = unit(V(tip) - W); ref = V(0, 1, .01)
    R = aim(t - h, (k, 0, 0), d, (k, 0, .001) if abs(d[0]) < .9 else (0, 0, 1)); p.face(n + 'a' + e, R)
def wrist(p, e, at, pole): p.reach('arm' + e, 'fore' + e, at, p.at('arm' + e) + V(pole))
def stand(p): p.set('head', -2)
def idle(p):
    p.set('hips', 7, 0, 0); p.set('chest', 6, 0, -8); p.set('neck', 4); p.set('head', 6, 0, 22); foot_(p, '.L', (.075, -.07, 0), out=14); foot_(p, '.R', (-.075, -.07, 0), out=14)
    for e, k in (('.L', 1), ('.R', -1)):
        wrist(p, e, (k * (.15 - .02 * k), -.165 - .02 * k, .80), (k * .1, .3, -1)); finger(p, e, 'd3', (-.11 if k > 0 else .02, -.27 - .03 * k, .06)); finger(p, e, 'd4', (.13 if k > 0 else -.20, -.22, .05)); finger(p, e, 'd5', (k * .25, .11, .055))
def sneak(p):
    """As a vampire bat walks: on its wrists and feet, the fingers folded up along its back."""
    p.root = V(0, .16, -.03); p.set('hips', 52); p.set('chest', 14); p.set('neck', -12); p.set('head', -44, 0, 12)
    foot_(p, '.L', (.12, .10, 0), out=20); foot_(p, '.R', (-.12, .26, 0), out=20, x=20)
    for e, k, y in (('.L', 1, -.36), ('.R', -1, -.60)):
        wrist(p, e, (k * .20, y, .035), (k * 1, .8, .8))
        for n, t in (('d3', (k * .27, y + .60, .50)), ('d4', (k * .23, y + .78, .42)), ('d5', (k * .16, y + .80, .26))): finger(p, e, n, t)
    return dict(wings=dict(fold=.35))
def run(p):
    """The bound: thrown forward off the wrists, hind feet tucked."""
    p.root = V(0, .10, .22); p.set('hips', 62); p.set('chest', 8); p.set('neck', -16); p.set('head', -46)
    for e, k in (('.L', 1), ('.R', -1)):
        foot_(p, e, (k * .10, -.02, .30), x=30, pole=(k * .5, -1, .3)); wrist(p, e, (k * .30, -.62, .30), (k * 1, .5, .8))
        for n, t in (('d3', (k * .56, .16, .78)), ('d4', (k * .44, .28, .60)), ('d5', (k * .30, .30, .42))): finger(p, e, n, t)
    return dict(wings=dict(fold=.15, billow=.05))
def climb(p):
    p.root = V(0, -.02, .42); p.set('hips', 6, 5, 0); p.set('chest', 4, -6, 0); p.set('neck', -10); p.set('head', -24, 0, -28)
    for e, k, z in (('.L', 1, 1.68), ('.R', -1, 1.42)):
        wrist(p, e, (k * .48, -.27, z), (k * 1, .3, -.2)); foot_(p, e, (k * .13, -.315, .50 + .10 * k), x=-70, pole=(k, -.6, 0))
        for n, t in (('d3', (k * .82, -.20, z - .80)), ('d4', (k * .60, -.12, z - .92)), ('d5', (k * .36, .0, z - .92))): finger(p, e, n, t)
    return dict(wings=dict(fold=.3), props=[wall(-.33, -.7, .7, 0, 2.1)])
def hang(p):
    """At home: by its toes, wrapped up."""
    p.turn = rot('x', 180) @ np.eye(3); p.pivot = V(0, 0, 0); p.root = V(0, 0, 1.72); p.turn = rot('y', 180) @ np.eye(3)
    p.set('chest', -4); p.set('neck', -8); p.set('head', 6, 0, 8)
    for e, k in (('.L', 1), ('.R', -1)):
        # the feet hold the beam above; in the world the bat is upside down, so its left is at -X
        plant(p, e, (-k * .07, -.03, 1.70), rot('y', 180) @ rot('x', -60), pole=(-k * .4, -1, 0)); wrist(p, e, (-k * .185, -.13, .92), (-k * .1, .3, 1))
        finger(p, e, 'd3', (k * .02 - .015, -.27 - .01 * k, 1.66)); finger(p, e, 'd4', (-k * .20, -.17, 1.66)); finger(p, e, 'd5', (-k * .24, .13, 1.64))
    return dict(props=[box((0, -.02, 1.785), (1.0, .14, .13), WOOD, 'stone')])
def glide(p):
    p.root = V(0, .1, 1.6); p.set('hips', 74); p.set('chest', 4); p.set('neck', -20); p.set('head', -52)
    for e, k in (('.L', 1), ('.R', -1)):
        wrist(p, e, (k * .72, -.40, 2.52), (k * .3, 1.2, 0)); plant(p, e, (k * .14, .78, 2.07), rot('x', 100), pole=(k, 0, -.6))
        finger(p, e, 'd3', (k * 1.50, -.12, 2.36)); finger(p, e, 'd4', (k * 1.28, .30, 2.20)); finger(p, e, 'd5', (k * .78, .44, 2.05))
    return dict(wings=dict(fold=0, billow=.12))
POSES = dict(idle=('sly', (20, 20), idle, dict(ang=22, h=1.62)), sneak=('neutral', (20, 20), sneak, dict(ang=58, h=1.35)), run=('alert', (20, 20), run, dict(ang=62, h=1.6)), climb=('neutral', (20, 20), climb, dict(ang=152, h=2.2)),
    only=('neutral', (20, 20), hang, dict(ang=14, h=1.75, see=1, el=2)), extra=('delighted', (20, 20), glide, dict(ang=30, h=1.9, el=3)))
def flourish(p):
    """For company: one wing swept open like a stage cloak."""
    p.set('hips', 5, 0, 6); p.set('chest', 5, -4, 4); p.set('neck', 2); p.set('head', 0, 5, -12); foot_(p, '.L', (.10, -.10, 0), out=22); foot_(p, '.R', (-.075, -.03, 0), out=10)
    wrist(p, '.R', (-.13, -.185, .80), (-.1, .3, -1)); finger(p, '.R', 'd3', (.06, -.29, .06)); finger(p, '.R', 'd4', (-.20, -.20, .05)); finger(p, '.R', 'd5', (-.25, .11, .055))
    wrist(p, '.L', (.60, -.20, 1.14), (.5, .5, -1)); finger(p, '.L', 'd3', (1.12, -.26, .62)); finger(p, '.L', 'd4', (.86, -.12, .30)); finger(p, '.L', 'd5', (.52, .02, .16)); return dict(wings=dict(fold=.25, billow=.05))
POSES['flourish'] = ('sly2', (20, 20), flourish, dict(ang=10, h=1.6)); EXPR['sly2'] = {**EXPR['sly'], 'furl': 0, 'ears': (0, 0, 0)}
NAMES = dict(idle='Idle: wrapped, one ear furled', sneak='Sneaking: on its wrists', run='Running: bounds off its wrists', climb='Climbing: thumbs and toes', only='Only the bat: hangs and waits', extra='Off its feet at last')
def gait(p, t):
    """On the ground, a stilt-walker in a long coat: wrist, wrist, shuffle."""
    s, c = math.sin(2 * math.pi * t), math.cos(2 * math.pi * t); p.root = V(.02 * s, .16, -.03 + .02 * abs(c)); p.set('hips', 52, 7 * s, 4 * s); p.set('chest', 14, 4 * s, -6 * s); p.set('neck', -12); p.set('head', -44 + 5 * abs(s), -6 * s, 0)
    for e, k, o in (('.L', 1, 0), ('.R', -1, .5)):
        y, z, a = cycle(t + o, .36, .14); wrist(p, e, (k * .20, -.48 + y, .035 + z), (k, .8, .8)); Y = -.48 + y
        for n, q in (('d3', (k * .27, Y + .60, .50 + z)), ('d4', (k * .23, Y + .78, .42 + z)), ('d5', (k * .16, Y + .80, .26 + z))): finger(p, e, n, q)
        y, z, a = cycle(t + o + .5, .20, .05); foot_(p, e, (k * .12, .20 + y, z), out=20, x=a * .5)
    return dict(wings=dict(fold=.35))
