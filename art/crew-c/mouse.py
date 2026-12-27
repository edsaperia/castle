"""The mouse: the lockpick. A wood mouse up on its haunches, in a hood made for somebody bigger."""
from shared import *
FUR, FUR2, CREAM, PINK, PINK2 = '#b07a48', '#8c5a34', '#f6ead8', '#e79a8c', '#c97a70'
OWN, OWN2 = '#cf9420', '#7d5113'                # its own colour: saffron
HEAD = V(0, -.075, .905)
def fur(p): return lerp(srgb(FUR2), srgb(FUR), float(smooth(.12, -.08, p[1])))
def head(e):
    h = ovals([(-.215, -.040, -.066, .012, -.052, 2.), (-.195, -.024, -.080, .028, -.052, 2.1), (-.155, -.002, -.096, .048, -.050, 2.1), (-.105, .036, -.108, .072, -.044, 2.),
        (-.05, .078, -.118, .102, -.036, 2.), (.01, .106, -.120, .122, -.030, 2.), (.07, .104, -.104, .116, -.014, 2.), (.13, .066, -.050, .078, .004, 2.)],
        [-.215, -.18, -.130, -.080, -.03, .02, .075, .13], c=fur)
    h.bump((.085, -.045, -.070), .07, (.016, -.012, -.006)); h.paint(fur); base = h.copy()
    edge = lambda y: curve([-.24, -.18, -.12, -.06, 0, .07, .2], [-.052, -.046, -.036, -.046, -.050, -.060, -.06], y)
    h.cut(lambda p: edge(p[1]) - p[2], CREAM); parts = [h]
    parts.append(ovals([(-.240, -.034, -.052, .009, -.042, 2.4), (-.226, -.026, -.062, .017, -.042, 2.4), (-.205, -.028, -.062, .016, -.042, 2.2)], [-.240, -.226, -.205], half=(0, 60, 100, 180), c=PINK, m='skin'))
    # a small under-slung jaw, and the two teeth
    a = e['jaw']; hinge = V(0, -.03, -.075); R = rot('x', a * 24)
    j = ovals([(-.178, -.076, -.094, .014, -.086, 2.), (-.14, -.080, -.108, .032, -.092, 2.), (-.07, -.082, -.122, .058, -.096, 2.)], [-.178, -.14, -.07], half=(0, 70, 120, 180), c=CREAM).turn(R, hinge); parts.append(j)
    if a > .02: parts.append(ovals([(-.170, -.070, -.080, .012, -.075, 2), (-.13, -.068, -.082, .028, -.075, 2), (-.06, -.066, -.082, .046, -.075, 2)], [-.170, -.13, -.06], half=(0, 90, 180), c='#7a2030').turn(R, hinge))
    parts.append(box((.0055, -.194, -.083 - .006 * a), (.010, .006, .020), '#fff6e0', 'metal').both()); parts[-1].m = ['fur'] * len(parts[-1].f)
    parts.append(mouthline(base, -.195, -.105, -.074, .006, e['smile'], .026, .005, '#4a261c'))
    for s in (1, -1):
        parts.append(eye(.043, V(s * .074, -.066, .018), look=(s * .74, -.70, .10), iris='#46281a', pupil=(26 + 12 * e['pupil'],) * 2, ring=50, dark='#120c0c', gaze=e['gaze'], lid=FUR, open_=e['open'], lower=e['lower'], tilt=e['tilt'], side=s, rim=58, lidw=1.06, shine=1.25, line='#2a1710'))
        for k, (dz, l) in enumerate(((.012, .15), (-.004, .165), (-.022, .14))):      # whiskers
            p, n = side(base, -.165 + .008 * k, -.050 - .009 * k, s); d = unit(V(s * 1., -.10 + .25 * k - .9 * e['whisk'], dz * 6)); up = V(0, 0, 1)
            parts.append(Mesh([p - up * .0016, p + up * .0016, p + d * l + V(0, 0, -.018)], [(0, 1, 2)], '#fdf4e4'))
    parts.append(brows(base, .030, .076, .070, e['brow'], e['browtilt'], '#6b4022', r=(.003, .007, .006, .001), arch=.010))
    return parts
def ears(e):
    out = []
    for s, k in ((1, 'L'), (-1, 'R')):
        x = ear((.098, .040, .085), (.205, .050, .275), .098, .034, (.014, 0, 0), '#8d5f43', PINK, rows=5, face=(.25, -1, .05), prof=lambda t: [.52, .90, 1.02, .93, .62][min(4, int(round(t * 5)))], rim=.86, m='skin')
        r = e['ears'] if not isinstance(e['ears'][0], tuple) else e['ears'][0 if s > 0 else 1]
        x.v[-1] = V(.196, .050, .262); x.turn(rot('z', r[2]) @ rot('y', r[1]) @ rot('x', r[0]), (.10, .04, .09)); out.append((x if s > 0 else x.mirror(), k))
    return out
NEUTRAL = dict(open=.86, lower=.05, tilt=-6, brow=.2, browtilt=-.7, gaze=(0, 0), pupil=.4, jaw=0, smile=.35, ears=(0, 0, 0), whisk=0)
EXPR = dict(neutral={}, alert=dict(open=1.04, lower=0, brow=1.1, browtilt=-.4, pupil=.7, smile=0, ears=(-12, -10, -12), whisk=.6),
    sly=dict(open=.52, lower=.36, tilt=8, brow=-.2, browtilt=1., gaze=(22, 4), smile=1.2, ears=((0, 0, 0), (10, 14, 22)), whisk=.3),
    afraid=dict(open=1.08, lower=0, tilt=-18, brow=1.2, browtilt=-1.9, pupil=-.4, jaw=.45, smile=-.7, ears=(48, 24, 34), whisk=-.6),
    delighted=dict(open=.80, lower=.55, tilt=-6, brow=1.3, browtilt=-.4, pupil=1., jaw=.75, smile=1.3, ears=(-10, -6, -14), whisk=.4),
    straining=dict(open=.22, lower=.60, tilt=14, brow=-.9, browtilt=1.7, jaw=.12, smile=-.5, ears=(34, 16, 24), whisk=-.3))
def face(name): return {**NEUTRAL, **EXPR[name]}
HC = V(0, 0, .06)
DROP = -.11; HO = .72
def rig():
    r = Rig(); r.bone('hips', None, (0, .09, .32), (0, .06, .48)); r.bone('chest', 'hips', (0, .06, .48), (0, -.02, .72)); r.bone('neck', 'chest', (0, -.02, .72), (0, -.05, .82)); r.bone('head', 'neck', (0, -.05, .83), (0, -.08, 1.02))
    r.pair('ear', 'head', (.10, -.035, .99), (.205, -.02, 1.18)); r.pair('arm', 'chest', (.095, -.02, .665), (.150, .01, .53)); r.pair('fore', 'arm.L', (.150, .01, .53), (.085, -.150, .545)); r.pair('hand', 'fore.L', (.085, -.150, .545), (.045, -.215, .57))
    r.pair('thigh', 'hips', (.095, .10, .34), (.165, -.085, .275)); r.pair('shin', 'thigh.L', (.165, -.085, .275), (.135, .105, .085)); r.pair('foot', 'shin.L', (.135, .105, .085), (.150, -.13, .02))
    r.pair('capeA', 'chest', (.12, .0, .72), (.17, .02, .58))
    T = [(0, .17, .30), (0, .34, .10), (0, .54, .06), (0, .72, .14), (0, .84, .34), (0, .82, .56), (0, .90, .74)]
    for i in range(6): r.bone(f'tail{i}', f'tail{i - 1}' if i else 'hips', T[i], T[i + 1])
    L = [(0, .11, .97), (0, .20, .84), (.02, .23, .68), (.03, .22, .54)]
    for i in range(3): r.bone(f'lir{i}', f'lir{i - 1}' if i else 'head', L[i], L[i + 1])
    return r
def body(r, curl=(35, 35)):
    out = []; add = lambda m, names, power=4.: (bake(m), out.append(r.weigh(m, names, power) if isinstance(names, list) else rigid(m, names)))[1]
    ph = math.pi / 2 + math.pi / 12
    belly = lambda p: srgb(CREAM) if p[1] < -.02 else fur(p + V(0, .05, 0))
    # the pear of a mouse's body, cream before, jerkin over
    b = limb([(0, .12, .13), (0, .10, .24), (0, .07, .40), (0, .03, .55), (0, -.01, .68), (0, -.03, .80)], [(.08, .09), (.165, .165), (.160, .160), (.130, .125), (.098, .09), (.070, .072)], 12, belly, 7, phase=ph); add(b, ['hips', 'chest', 'neck'], 3)
    j = limb([(0, .094, .275), (0, .07, .42), (0, .04, .52), (0, .01, .62), (0, -.012, .71)], [(.180, .180), (.170, .168), (.146, .140), (.124, .114), (.088, .080)], 12, INK, 6, 'cloth', phase=ph, caps=(False, False))
    for i in range(len(j.f)):
        if i < 12: j.c[i] = OWN2
    j.cut(lambda p: (.016 + .11 * max(0, .50 - p[2])) - abs(p[0]) if p[1] < 0 else -1, CREAM); jb = j.copy(); add(j, ['hips', 'chest'], 3)
    for z in (.47, .53, .59):                                  # laced across the front
        for s in (1, -1):
            a, b_ = jb.hit((s * .026, -1, z), (0, 1, 0)), jb.hit((-s * .026, -1, z + .035), (0, 1, 0)); add(ribbon([a, b_], .007, OWN, 'cloth', lift=.006), ['hips', 'chest'], 3)
    # belt, with a ring of keys, a roll of picks and a pouch
    blt = tube([(0, .072, .405), (0, .064, .440)], [(.178, .174), (.172, .168)], 12, LEATHER, 'leather', up=(0, -1, 0), phase=ph); add(blt, 'hips')
    q = blt.hit((0, -1, .42), (0, 1, 0)); add(box(q[0] + V(0, -.004, 0), (.050, .014, .044), BRASS, 'metal'), 'hips')
    for i, (dx, L, c) in enumerate(((-.018, .125, '#6b6a72'), (.0, .145, BRASS), (.022, .11, '#6b6a72'))): add(key(V(-.128 + dx * .6, -.090 - dx * .4, .385), (dx * 4, -.10, -1), (.7, -.7, 0) if i % 2 else (1, .2, 0), L, c, 1.2), 'hips')
    roll = tube([(.085, -.135, .392), (.165, -.055, .392)], .032, 7, '#6e4a35', 'leather')
    for t in (.12, .36, .62, .88):
        p = lerp((.085, -.135, .40), (.165, -.055, .40), t); roll = roll + tube([p + V(.02, -.02, .0), p + V(.018, -.018, .075 + .015 * (t > .5))], [.005, .003], 3, '#b9b8c0', 'metal')
    add(roll, 'hips')
    add(box((-.06, .222, .40), (.075, .05, .075), '#5c3d2c', R=rot('z', -14)) + box((-.06, .224, .432), (.080, .058, .025), '#6e4a35', R=rot('z', -14)), 'hips')
    # limbs: big haunches, long narrow feet, little hands
    for k in (1, -1):
        th = limb([(.075, .13, .36), (.125, .06, .335), (.165, -.055, .285), (.172, -.095, .24)], [(.085, .10), (.092, .118), (.070, .085), (.030, .035)], 8, fur, 6, up=(0, 0, 1))
        sh = limb([(.165, -.075, .27), (.150, .02, .17), (.136, .095, .095), (.136, .100, .035)], [.044, .034, .026, .030], 6, fur, 5)
        ft = loft(np.array([[(.136 + (y0) * -.06 + x * w, y0, max(.003, .025 + z * h)) for x, z in ((-1, -.8), (-.8, .5), (0, 1), (.8, .5), (1, -.8))] for y0, w, h in ((.130, .022, .024), (.02, .030, .026), (-.09, .040, .026))]), PINK, 'skin')
        for i in range(4):
            o = (i - 1.5) / 1.5; ft = ft + tube([(.1415 + o * .030, -.08, .024), (.143 + o * .042, -.125, .030), (.145 + o * .050, -.165 + abs(o) * .02, .010)], [.012, .013, .006], 5, PINK, 'skin', caps=(False, True))
        sl = limb([(.070, -.018, .69), (.108, -.018, .655), (.140, .002, .59), (.152, .008, .525), (.128, -.050, .53)], [.040, .046, .040, .036, .034], 7, INK2, 7, 'cloth')
        fa = limb([(.136, -.030, .528), (.104, -.105, .538), (.084, -.155, .546)], [.028, .022, .017], 6, fur, 4)
        cf = limb([(.134, -.036, .529), (.122, -.064, .533)], [.040, .038], 7, OWN, 2, 'cloth')
        h = paw((.086, -.150, .545), (.040, -.215, .575), (-.6, -.1, -.7), .040, PINK, curl[0 if k > 0 else 1], long=1.15, thumb=-1); h.m = ['skin'] * len(h.f)
        for m, nm in ((th, ['hips', 'thigh.L']), (sh, ['thigh.L', 'shin.L']), (ft, 'foot.L'), (sl, ['chest', 'arm.L', 'fore.L']), (fa, 'fore.L'), (cf, 'fore.L'), (h, 'hand.L')):
            bake(m); m = r.weigh(m, nm, 5) if isinstance(nm, list) else rigid(m, nm); out.append(m if k > 0 else m.mirror())
    P = spline([(0, .15, .30), (0, .34, .10), (0, .54, .055), (0, .72, .14), (0, .84, .34), (0, .82, .56), (0, .92, .76)], 14)
    add(tube(P, list(np.linspace(1, .22, 14) ** 1.0 * .030), 5, lambda p: lerp(srgb(PINK2), srgb(PINK), float(smooth(.1, .7, p[1]))), 'skin', up=(1, 0, 0)), [f'tail{i}' for i in range(6)] + ['hips'], 4)
    # the great key on its back
    add(key((-.150, .235, .80), (.62, .06, -.86), (.80, .05, .55), .50, '#77747c', .95), 'chest'); return out
def hood(r):
    H = HEAD; g = []; ys = [-.040, .025, .10, .160, .20]; W = [.160, .180, .172, .110, .020]; T = [.150, .172, .160, .120, .085]; B = [-.155, -.17, -.185, -.16, -.02]
    for i, y in enumerate(ys):
        row = []
        for a in np.radians(np.linspace(-146, 146, 11)):
            x = W[i] * math.sin(a); z = T[i] * math.cos(a) if abs(a) < math.pi / 2 else -B[i] * math.cos(a) * 1.15; row.append(H + V(x, y + .040 * (1 - math.cos(a)) * max(0, 1 - i * .5), z + .012 * math.cos(3 * a) * (i == 0)))
        g.append(row)
    h = sheet(g, .010, OWN, OWN2, trim=lambda i, j: '#e3ae3e' if i == 0 else None, edge='#e3ae3e', inward=H + V(0, .06, 0), lined=1); out = [rigid(bake(h), 'head')]
    l = limb([H + V(0, .14, .075), H + V(0, .235, .02), (0.005, .235, .80), (.02, .245, .66), (.03, .235, .53)], [.085, .070, .042, .030, .008], 6, OWN, 8, 'cloth'); out.append(r.weigh(bake(l), ['head', 'lir0', 'lir1', 'lir2'], 4))
    # its short cape, cut in points
    n = 16; R = []
    for k, (z, a, b, cy) in enumerate(((.800, .100, .100, -.040), (.770, .140, .135, -.030), (.705, .182, .168, -.010), (.630, .205, .190, .005))):
        R.append([(math.cos(t) * a, cy + math.sin(t) * b, z - (.045 if k == 3 and i % 2 else 0) + (.02 if k == 3 and not i % 2 else 0)) for i, t in enumerate(2 * math.pi * (i + 0) / n + math.pi / 2 for i in range(n))])
    R.append([lerp(p, (0, 0, p[2] + .02), .08) for p in R[-1]]); c = loft(np.array(R), OWN, 'cloth', (False, False))
    for f in range(len(c.f)):
        if f // n >= 3: c.c[f] = OWN2
    out.append(r.weigh(c, ['neck', 'chest', 'capeA.L', 'capeA.R'], 3)); q = c.hit((0, -1, .725), (0, 1, 0)); out.append(rigid(badge(q[0] + V(0, -.008, 0), q[1], .042), 'chest')); return out
@cached
def build(expr='neutral', curl=(35, 35)):
    e = face(expr) if isinstance(expr, str) else {**NEUTRAL, **expr}; r = rig(); out = []
    for m in head(e): m.keep = len(m.f) < 80 or 'eye' in m.m; bake(m).move(HEAD); out.append(rigid(m, 'head'))
    for m, s in ears(e): bake(m).move(HEAD); out.append(rigid(m, 'ear.' + s))
    return r, squash(r, finish(out + body(r, curl) + hood(r)), .05, .27, .50)
