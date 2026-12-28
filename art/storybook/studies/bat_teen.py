"""Four sketches of Bat as a lanky, athletic teenager (Ed, 2026-12-28, issue #165), posed, in rough colours: `python teen.py A|B|C|D <folder> <samples>`."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *
import clay as kit
from bats import round_
import bats
COL = dict(fur=(.092, .043, .088), light=(.33, .165, .115), hair=(.040, .018, .042), wing=(.235, .070, .125), bone=(.10, .045, .085), ear=(.42, .17, .17), claw=(.62, .55, .45), nose=(.035, .02, .025),
           dark=(.045, .045, .070), brown=(.150, .078, .040), tan=(.36, .22, .11), ochre=(.62, .33, .06), wine=(.24, .035, .055), white=(.78, .73, .62), grey=(.165, .160, .185), rope=(.48, .36, .19), iron=(.22, .22, .24), brass=(.62, .38, .10),
           olive=(.150, .130, .060), plum=(.050, .022, .058), linen=(.50, .43, .31), stone=(.50, .48, .43), glass=(.03, .10, .11), red=(.45, .06, .04))
C = lambda n, r=.8: mat('c_' + n, COL[n], r)
def loft(P, R, m, n=28, lobes=0, deep=.0, jag=0., name='loft', thick=.008, flat=1., side=(1, 0, 0), cap=False, alt=None, sub=1):
    """Cloth round a line: P its places, R how far out there; `lobes` folds, `deep` of that radius; `jag` a ragged end."""
    P = [V(p) for p in P]; K = 4; Q, S = [], []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(K + (i == len(P) - 2)):
            t = k / K; Q.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); S.append(np.array(R[i]) * (1 - t) + np.array(R[i + 1]) * t)
    rows = []; x0 = V(side); rj = random.Random(5); jags = [rj.uniform(0, 1) for _ in range(n)]
    for i, q in enumerate(Q):
        d = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); y = d.cross(x0).normalized(); x = y.cross(d).normalized(); r = S[i]; rx, ry = (r, r * flat) if np.isscalar(r) or r.ndim == 0 else r
        rows.append([q + (x * math.cos(a) * float(rx) + y * math.sin(a) * float(ry)) * (1 + deep * math.cos(lobes * a) if lobes else 1) + (d * jag * jags[j % n] if i == len(Q) - 1 else V((0, 0, 0))) for j, a in enumerate(np.linspace(0, 2 * math.pi, n, endpoint=False))])
    me = bpy.data.meshes.new(name); L = len(rows); me.from_pydata([tuple(v) for r in rows for v in r], [], [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(L - 1) for j in range(n)])
    o = link(me, name, m); 
    if alt:
        me.materials.append(alt)
        for f in me.polygons: f.material_index = (f.index % n) // max(1, n // (2 * (lobes or 6))) % 2
    s = o.modifiers.new('k', 'SOLIDIFY'); s.thickness = thick; s.offset = 1
    if sub: q = o.modifiers.new('q', 'SUBSURF'); q.levels = q.render_levels = sub
    return o
def hoop(c, r, w, m, rot=(0, 0, 0), flat=1., n=40):
    c = V(c); E_ = Euler([math.radians(a) for a in rot]).to_matrix(); P = [c + E_ @ V((math.cos(a) * r, math.sin(a) * r * flat, 0)) for a in np.linspace(0, 2 * math.pi, 14)]
    return link(tube(P, [w] * len(P), 10), 'hoop', m)
def hand(c, d, palm, sd, curl=.3, k=1., m=None):
    """A big hand, three fingers and a thumb, clawed. d: the way it points; palm: the way the palm faces."""
    m = m or C('fur'); c, d, p = V(c), V(d).normalized(), V(palm); p = (p - d * p.dot(d)).normalized(); s = d.cross(p) * sd
    parts = [ball(c + d * .028 * k, (.038 * k, .030 * k, .034 * k))]
    for i in (-1, 0, 1):
        w = (d + s * i * .30).normalized(); a = c + d * .040 * k + s * i * .023 * k; L = (.078 if i == 0 else .068) * k
        b = a + w * L * .5 + p * curl * .012 * k; e = b + (w * (1 - curl * .8) + p * curl * 1.1).normalized() * L * .55
        parts.append(tube([a, b, e], [.0160 * k, .0145 * k, .0115 * k], 9)); f = (e - b).normalized(); link(tube([e - f * .004, e + f * .014 * k, e + f * .028 * k + p * .004], [.0085 * k, .006 * k, .0008], 7), 'claw', C('claw', .4))
    a = c + d * .012 * k - s * .026 * k; b = a + (d * .6 - s * .9 + p * .3).normalized() * .036 * k; e = b + (d * .9 - s * .2 + p * .5 * curl).normalized() * .030 * k
    parts.append(tube([a, b, e], [.0165 * k, .0145 * k, .0110 * k], 9)); link(tube([e, e + (e - b).normalized() * .022 * k], [.008 * k, .0008], 7), 'claw', C('claw', .4))
    melt(parts, 'hand', m, .0045, 3)
def paw(c, d, k=1.75):
    foot(c, 1, d, .062 * k * .8, C('fur'), k=k)
def limb(P, R, m, name='limb'): return melt([tube(P, R, 14)], name, m, .006, 3)
def head(at, turn=(0, 0, 0), lid=.42, tilt=0, hair=True, tall=1., brow=0., smirk=1, hood=None, goggles=False, k=1.22):
    """The fruit bat's own head, younger: made at the origin and then put where it is, looking where it looks."""
    before = set(bpy.data.objects); h = lambda x, y, z: (x, y, z); fur_ = C('fur')
    kit.CLAY = lambda: fur_
    both_ = lambda sp: [((s * x, y, z), (s * a, b, c)) for (x, y, z), (a, b, c) in sp for s in (1, -1)]
    fur([ball((0, .03, .020), (.142, .146, .140)), ball((0, -.045, -.004), (.116, .108, .094)), *[ball((s * .084, -.012, -.045), (.062, .085, .060)) for s in (1, -1)]],
        both_([((.136, -.01, -.045), (.9, .3, -.6)), ((.146, .02, -.005), (.9, .5, -.25)), ((.116, -.03, -.082), (.75, .1, -.8))]), 'head', .050, .024, smooth=6, vox=.0055, m=fur_)
    melt([ball((0, -.126, -.044), (.056, .070, .046)), ball((0, -.176, -.056), (.034, .036, .030)), *[ball((s * .046, -.082, -.060), (.050, .060, .042)) for s in (1, -1)], ball((0, -.112, -.076), (.040, .070, .021))], 'muzzle', C('light'), .005, 9)
    melt([ball((0, -.208, -.044), (.023, .016, .015))] + [ball((s * .013, -.215, -.045), (.011, .010, .011)) for s in (1, -1)], 'nose', C('nose', .3), .003, 3)
    up = .020 * smirk
    link(tube([(-.050, -.130, -.080), (-.022, -.180, -.084), (0, -.200, -.073), (.026, -.176, -.084), (.060, -.122, -.080 + up)], [.001, .0034, .0038, .0036, .0015], 7), 'mouth', C('nose', .4))
    link(tube([(.030, -.176, -.078), (.031, -.180, -.090), (.031, -.178, -.101)], [.0075, .0055, .0008], 8), 'fang', C('white', .4))
    for s in (1, -1):
        eye((s * .071, -.094, .010), .052, (s * .22 + .10, -1, .0), lid=lid, tilt=s * (tilt + 7), lidk=1.06, iris=(.78, .30, .03), pupil=.66)
        link(ball((s * .071 + .008, -.1455, .024), (.0085, .004, .0085)), 'glint', C('white', .2))
        o = ear(s, (s * .078, .020, .110), (s * .172, .055, .315 * tall), .066, .55, (s * .35, -1, .1), [(0, .62), (.18, .92), (.4, 1), (.65, .82), (.85, .50), (1, .06)], thick=.013)
        sheet([[tuple(V((s * .080, .008, .125)) + (V((s * .164, .040, .300 * tall)) - V((s * .080, .008, .125))) * t + V((s * .94, .3, -.3)) * w * c * .044 + V((0, .026 * (1 - c * c) * w, 0))) for c in (-1, -.5, 0, .5, 1)] for t, w in ((0, .5), (.2, .85), (.45, 1), (.7, .72), (.9, .32))], 'inner', C('ear'), .004)
        link(tube([(s * .034, -.130, .074 + brow * .014 * s), (s * .068, -.140, .092 + brow * .018 * s), (s * .112, -.104, .078 + brow * .006 * s)], [.004, .0085, .002], 8), 'brow', C('hair'))
    if hair:
        # A fringe that falls over one eye.
        fur([ball((0, -.018, .122), (.070, .070, .036))], [((x, y, z), d) for (x, y, z), d in (((-.040, -.078, .122), (-.5, -.8, -.25)), ((-.012, -.090, .124), (-.15, -1, -.45)), ((.018, -.090, .126), (.30, -1, -.55)), ((.045, -.074, .122), (.75, -.7, -.45)), ((.0, -.040, .150), (.2, -.6, .75)), ((-.03, -.01, .150), (-.5, -.1, .8)), ((.035, .0, .150), (.55, .1, .75)), ((.0, .05, .150), (0, .8, .6)))], 'hair', .085, .022, m=C('hair'), smooth=3, vox=.0045)
    if goggles:
        for s in (1, -1):
            hoop((s * .047, -.150, .105), .036, .010, C('brass', .35), (62, 0, s * 14)); link(ball((s * .047, -.146, .103), (.033, .010, .031), (-20, 0, s * 14)), 'glass', C('glass', .05))
        hoop((0, .012, .100), .150, .012, C('brown'), (-14, 0, 0), .98)
    if hood:
        c, R = V((0, .040, .012)), (.186, .200, .192); P = []
        for f in np.radians(np.linspace(62, 176, 11)):
            row = []
            for a in np.radians(np.linspace(-128, 128, 21)):
                pk = .030 * math.exp(-(a / .5) ** 2) * (1 - (f - 1.08) / 2); low = 1 + .12 * max(0, abs(a) - 1.5)
                row.append(tuple(c + V((R[0] * math.sin(f) * math.sin(a) * low, -R[1] * math.cos(f) - .035 * math.exp(-(a / .7) ** 2) * max(0, math.cos(f)), (R[2] + pk) * math.sin(f) * math.cos(a)))))
            P.append(row)
        sheet(P, 'hood', hood, .010, 1); link(tube([V(p) for p in P[0]][::2], [.0085] * 11, 8), 'hem', C('brass', .5))
    kit.CLAY = OLD
    M = Matrix.Translation(V(at)) @ Euler([math.radians(a) for a in turn], 'XYZ').to_matrix().to_4x4() @ Matrix.Scale(k, 4)
    for o in set(bpy.data.objects) - before: o.matrix_world = M @ o.matrix_world
OLD = kit.CLAY
def backwing(sd, root, elbow, wrist, tips, hem=.10, sag=.03, big=1.):
    """A wing folded on his back: bones from the wrist to each tip, the skin slack between, its hem cut up."""
    W = V(wrist); T = [V(t) for t in tips]; rows = []; out = V((0, 1, 0))
    n = 7; cols = [(j, k / n) for j in range(len(T) - 1) for k in range(n)] + [(len(T) - 2, 1.)]
    for v in np.linspace(0.02, 1, 16):
        row = []
        for j, k in cols:
            a, b = T[j], T[j + 1]; e = a.lerp(b, k); s = math.sin(math.pi * k); q = W.lerp(e, v * (1 - hem * s)) ; row.append(tuple(q - out * sag * s * v + V((0, 0, 0))))
        rows.append(row)
    sheet(rows, 'wing', C('wing', .6), .006, 1)
    melt([tube([W, W.lerp(t, .5) + out * .012, t], [.014 * big, .010 * big, .006 * big], 8) for t in T] + [tube([root, elbow, wrist], [.026 * big, .021 * big, .019 * big], 10), ball(wrist, .024 * big)], 'bones', C('bone'), .0045, 3)
    # The skin before the arm, from the shoulder.
    sheet([[tuple(V(root).lerp(V(elbow), t).lerp(V(root).lerp(W, t), k)) for t in np.linspace(0, 1, 5)] for k in np.linspace(0, 1, 4)], 'fore', C('wing', .6), .006, 1)
    u = V((sd * .15, -.35, .9)).normalized(); link(tube([W, W + u * .035, W + u * .060 + V((0, -.012, 0)), W + u * .072 + V((0, -.034, -.006))], [.013, .010, .007, .001], 9), 'thumb', C('claw', .4))
def torso(neck, chest, waist, hips, m=None, wide=1.):
    n, c, w, h = map(V, (neck, chest, waist, hips))
    return melt([ball(c + (n - c) * .25, (.168 * wide, .100, .085)), ball(c, (.150 * wide, .104, .105)), ball(c.lerp(w, .55), (.122 * wide, .090, .09)), ball(w, (.100, .080, .08)), ball(h, (.118, .092, .080)), tube([c, n], [.075, .058], 12)], 'torso', m or C('fur'), .007, 9)
def furruff(at, r=.125, long=.080, m=None, tilt=0., n=13, layers=3):
    x, y, z = at; bats.rnd.seed(4)
    spots = [q for i in range(layers) for q in round_((x, y), (r * (.86 + .14 * i), r * (.78 + .13 * i)), z + .038 - .032 * i, n + i, .9, -.62, .5 * i, long=.85 + .1 * i)]
    fur([ball((x, y, z + .01), (r * .95, r * .88, .055))], [((px, py, pz - tilt * (py - y)), d) for (px, py, pz), d in spots], 'ruff', long, .032, m=m or C('light'))
def pleats(at, r0=.070, r1=.185, n=15, h=.030, tilt=8, m=None):
    """A ruff of starched linen, that has been slept in."""
    x, y, z = at; e = Euler((math.radians(tilt), 0, 0)).to_matrix(); g = random.Random(3); w = [g.uniform(.82, 1.12) for _ in range(n * 6 + 1)]; w[-1] = w[0]
    P = [[tuple(V((x, y, z)) + e @ V((math.sin(a) * (r0 + (r1 * w[i] - r0) * t), -math.cos(a) * (r0 + (r1 * w[i] - r0) * t) * .95, h * (.35 + .65 * t) * math.cos(n * a) - .016 * t * t))) for i, a in enumerate(np.linspace(0, 2 * math.pi, n * 6 + 1))] for t in np.linspace(0, 1, 6)]
    sheet(P, 'pleats', m or C('white'), .006, 1)
def pants(hip, knee, calf, m, wide=1., n=30, alt=None, lobes=9, full=(.098, .135, .150, .125, .050), jag=0.):
    """One leg of very baggy trousers, gathered at the calf, hanging over where they are tied."""
    h, k, c = V(hip), V(knee), V(calf); drop = V((0, .006, -.050))
    loft([h + V((0, 0, .03)), h.lerp(k, .45) + drop * .4, k + drop * .9, k.lerp(c, .62) + drop * .8, c], [r * wide for r in full], m, n, lobes, .095 if not alt else .06, jag, 'pants', .008, alt=alt)
def seat(hips, m, r=(.132, .112, .095)): melt([ball(hips, r)], 'seat', m, .007, 4)
def coil(c, r, rot, loops=4, m=None):
    g = random.Random(2)
    for i in range(loops): hoop(V(c) + V((g.uniform(-.008, .008), g.uniform(-.008, .008), g.uniform(-.008, .008))), r * g.uniform(.94, 1.05), .0095, m or C('rope'), [a + g.uniform(-5, 5) for a in rot], .80)
def hook(c, d, k=1.):
    c, d = V(c), V(d).normalized(); s = d.cross(V((.3, 1, .1))).normalized(); t = d.cross(s); link(tube([c, c + d * .10 * k], [.010 * k, .010 * k], 10), 'shank', C('iron', .35))
    for a in (0, 2.09, 4.19):
        o = s * math.cos(a) + t * math.sin(a); e = c + d * .10 * k; link(tube([e, e + (d * .030 + o * .020) * k, e + (d * .024 + o * .055) * k, e + (-d * .018 + o * .066) * k], [.009 * k, .009 * k, .007 * k, .001], 8), 'prong', C('iron', .35))
def block(c, r, rot=0): 
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bm.transform(Matrix.Translation(V(c)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Diagonal((*r, 1))); bmesh.ops.bevel(bm, geom=bm.edges, offset=.012, segments=2, affect='EDGES'); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); link(me, 'block', C('stone', .9), False)
def bands(P, r, n, m): 
    P = [V(p) for p in P]; w = .0075
    for i in range(n): 
        t = i / max(1, n - 1); q = P[0].lerp(P[1], t); d = (P[1] - P[0]).normalized(); a = d.to_track_quat('Z', 'Y').to_euler(); hoop(q, r * (1 - .15 * t), w, m, [math.degrees(x) + (4 if i % 2 else -5) for x in a])

def climber():
    """A: one foot up on a stone, the rope over his shoulder, the hook in his hand."""
    H, W, Ch, N = (0, .02, .69), (.004, .010, .83), (.012, .0, 1.02), (.010, -.020, 1.155)
    head((.012, -.075, 1.275), (4, -7, 10), .42, 2, brow=1)
    torso(N, Ch, W, H)
    loft([(.012, .0, 1.12), (.012, .0, 1.00), (.004, .010, .86), (0, .015, .74)], [(.140, .100), (.172, .124), (.128, .104), (.142, .118)], C('brown'), 28, 0, 0, -.05, 'vest', .010)
    furruff((.010, -.010, 1.135), .128, .080)
    # His right arm hangs with the hook in it; his left lies on his knee.
    limb([(-.165, .0, 1.085), (-.215, .02, .955), (-.245, .015, .845), (-.250, -.055, .725)], [.050, .046, .036, .029], C('fur')); hand((-.250, -.062, .712), (0, -.35, -1), (.9, -.1, 0), -1, .9, 1.22)
    limb([(.180, .0, 1.085), (.265, -.045, .985), (.300, -.120, .880), (.225, -.235, .835)], [.050, .046, .036, .029], C('fur')); hand((.215, -.245, .832), (-.75, -.55, -.35), (-.1, .1, -1), 1, .55, 1.22)
    for a, b in (((-.232, .017, .905), (-.243, .016, .862)), ((-.249, -.030, .760), (-.250, -.050, .735)), ((.262, -.190, .858), (.240, -.220, .842))): bands((a, b), .046, 3, C('linen'))
    seat(H, C('dark'))
    pants((-.070, .02, .66), (-.115, -.045, .400), (-.105, .040, .195), C('dark')); pants((.080, .01, .67), (.175, -.215, .620), (.165, -.170, .375), C('dark'))
    limb([(-.105, .035, .24), (-.108, .055, .13), (-.112, .025, .050)], [.034, .027, .025], C('fur')); paw((-.114, -.005, .030), (-.20, -1, 0))
    limb([(.165, -.165, .42), (.166, -.160, .33), (.168, -.195, .262)], [.034, .027, .025], C('fur')); paw((.170, -.225, .242), (.22, -1, 0))
    block((.175, -.235, .105), (.125, .135, .105), 14)
    hoop((0, .015, .765), .128, .024, C('ochre'), (6, 5, 0), .86); hoop((0, .015, .738), .132, .021, C('ochre'), (-4, 6, 0), .86); loft([(-.095, -.070, .745), (-.105, -.100, .62), (-.100, -.095, .50)], [(.026, .010), (.036, .010), (.046, .010)], C('ochre'), 14, 0, 0, .04, 'end', .005)
    for x, r in ((.050, 12), (.085, 24)): link(tube([(x, -.112, .70), (x + .03 * r / 12, -.118, .85)], [.017, .017], 12), 'scroll', C('linen'))
    coil((-.005, .0, .955), .235, (68, 40, 0), 4); hook((-.225, -.095, .665), (-.1, -.15, -1), .95); link(tube([(-.245, -.075, .72), (-.235, -.09, .69), (-.225, -.095, .665)], [.007] * 3, 8), 'line', C('rope'))
    link(tube([(-.05, -.125, 1.07), (-.01, -.158, 1.015), (.04, -.128, 1.06)], [.004] * 3, 7), 'cord', C('hair')); link(ball((-.008, -.163, .995), (.012, .007, .020)), 'charm', C('brass', .3))
    for s in (1, -1): backwing(s, (s * .075, .085, 1.06), (s * .165, .165, .98), (s * .185, .150, 1.225), [(s * .030, .175, .62), (s * .120, .215, .53), (s * .215, .215, .57), (s * .290, .165, .72)])

def tumbler():
    """B: a hand on his hip and an apple in the air; the ruff is not his size, nor clean."""
    H, W, Ch, N = (-.020, .02, .70), (-.008, .0, .84), (.018, -.005, 1.02), (.028, -.020, 1.155)
    head((.042, -.070, 1.285), (6, 9, -16), .40, 1, brow=-1)
    torso(N, Ch, W, H)
    loft([(.022, -.005, 1.125), (.018, -.005, 1.00), (-.008, .0, .86), (-.018, .012, .735)], [(.148, .108), (.176, .128), (.130, .104), (.160, .135)], C('wine'), 30, 5, .02, -.02, 'doublet', .011, alt=None)
    for z in (1.02, .965, .91): link(ball((.012 - (1.02 - z) * .15, -.137 + (1.02 - z) * .16, z), .011), 'button', C('brass', .3))
    link(ball((.085, -.108, .915), (.036, .012, .034), (0, 20, 30)), 'patch', C('ochre')); link(ball((-.090, -.090, 1.00), (.030, .014, .028), (0, -10, -35)), 'patch', C('tan'))
    pleats((.030, -.018, 1.150))
    # Puffed at the shoulder, and tight below.
    limb([(-.150, .0, 1.075), (-.262, .030, .985), (-.300, .010, .880), (-.175, -.030, .775)], [.050, .046, .036, .029], C('fur')); hand((-.165, -.036, .768), (.85, -.25, -.45), (.2, .2, -.6), -1, .7, 1.22)
    limb([(.195, .0, 1.080), (.305, -.030, .990), (.400, -.090, .985), (.440, -.190, 1.090)], [.050, .046, .036, .029], C('fur')); hand((.443, -.200, 1.105), (.1, -.35, 1), (0, -1, -.3), 1, .45, 1.22)
    for a, b, c_ in (((-.145, .0, 1.09), (-.215, .015, 1.045), (-.262, .030, .985)), ((.185, .0, 1.095), (.250, -.012, 1.045), (.300, -.028, .995))): loft([a, b, c_], [.066, .092, .056], C('ochre'), 28, 7, .07, 0, 'puff', .008, alt=C('wine'))
    link(ball((.430, -.250, 1.375), .040), 'apple', C('red', .3)); link(tube([(.430, -.250, 1.410), (.436, -.250, 1.432)], [.004, .003], 6), 'stalk', C('brown'))
    seat(H, C('plum'))
    pants((-.090, .02, .68), (-.140, -.055, .415), (-.120, .030, .215), C('ochre'), 1.02, 36, C('plum')); pants((.055, .02, .68), (.165, -.040, .430), (.215, .030, .225), C('ochre'), 1.02, 36, C('plum'))
    limb([(-.120, .025, .25), (-.122, .045, .13), (-.126, .015, .050)], [.034, .027, .025], C('fur')); paw((-.128, -.015, .030), (-.30, -1, 0)); limb([(.215, .025, .26), (.228, .045, .13), (.236, .015, .050)], [.034, .027, .025], C('fur')); paw((.240, -.015, .030), (.55, -1, 0))
    for c_ in ((-.120, .030, .215), (.215, .030, .225)): hoop(c_, .046, .013, C('wine'), (0, 0, 0))
    hoop((-.012, .010, .775), .134, .016, C('brown'), (4, -6, 0), .85)
    for s in (1, -1): backwing(s, (s * .075 + .01, .085, 1.06), (s * .165 + .01, .165, .97), (s * .175 + .01, .150, 1.180), [(s * .030, .175, .62), (s * .115, .215, .55), (s * .205, .215, .59), (s * .280, .165, .73)])

def lookout():
    """C: hands in his pockets, hips first, in somebody else's coat."""
    H, W, Ch, N = (.010, -.040, .70), (.008, -.015, .84), (-.004, .020, 1.01), (-.008, -.005, 1.140)
    head((-.010, -.070, 1.262), (9, 8, 14), .50, 3, brow=0, goggles=True, smirk=.6)
    torso(N, Ch, W, H)
    loft([(-.004, .010, 1.05), (.006, -.012, .84), (.010, -.036, .72)], [(.150, .108), (.118, .096), (.134, .112)], C('linen'), 24, 0, 0, .02, 'shirt', .008)
    # The coat: an open front, a collar turned up, and the sleeves pushed to the elbow.
    P = []
    for z, rx, ry, cy, op in ((1.165, .105, .090, .010, 40), (1.120, .175, .118, .012, 34), (1.02, .205, .142, .018, 30), (.90, .200, .150, .010, 30), (.78, .205, .165, .0, 34), (.66, .222, .180, -.004, 40), (.575, .236, .188, -.004, 46)):
        P.append([(-.002 + math.sin(a) * rx, -math.cos(a) * ry + cy, z + .012 * math.cos(a * 3)) for a in np.radians(np.linspace(op, 360 - op, 27))])
    sheet(P, 'coat', C('brown'), .013, 1)
    sheet([[(-.002 + math.sin(a) * r, -math.cos(a) * r * .86 + .008, z) for a in np.radians(np.linspace(38, 322, 19))] for r, z in ((.100, 1.135), (.135, 1.185), (.165, 1.225))], 'collar', C('tan'), .012, 1)
    for s, e, w in ((-1, (-.275, .055, .930), (-.205, -.100, .775)), (1, (.272, .060, .930), (.215, -.095, .775))):
        a = (s * .165 - .004, .015, 1.075); limb([a, (s * .235, .035, 1.00), e, w], [.050, .046, .036, .029], C('fur')); f = V(e).lerp(V(w), .18); loft([a, V(a).lerp(V(e), .3), V(a).lerp(V(e), .5), V(a).lerp(V(e), .68), V(a).lerp(V(e), .84), V(e), f], [.074, .078, .067, .078, .066, .076, .064], C('brown'), 26, 0, 0, 0, 'sleeve', .011); loft([V(e).lerp(V(w), .10), V(e).lerp(V(w), .34)], [.070, .066], C('tan'), 26, 0, 0, 0, 'cuff', .012); hand((w[0], w[1] - .004, w[2] - .004), (-s * .35, -.15, -1), (0, 1, 0), s, .5, 1.10)
        # The pocket that the hand is in.
        sheet([[(s * (.118 + .092 * u), -.168 + .050 * u + .012 * v - .010 * math.sin(math.pi * u), .755 - .105 * v - .012 * u) for u in np.linspace(0, 1, 6)] for v in np.linspace(0, 1, 5)], 'pocket', C('tan'), .014, 1)
    seat(H, C('grey'))
    for s, k_, c_ in ((-1, (-.105, -.090, .455), (-.115, -.040, .335)), (1, (.120, -.055, .455), (.145, .0, .335))): pants((s * .068 + .01, -.030, .68), k_, c_, C('grey'), .84, 24, None, 5, (.105, .118, .118, .112, .104), .05)
    limb([(-.105, -.075, .46), (-.116, -.030, .30), (-.120, .020, .14), (-.124, -.010, .050)], [.044, .038, .028, .026], C('fur')); paw((-.126, -.040, .030), (-.22, -1, 0), 1.85); limb([(.120, -.045, .46), (.148, .0, .30), (.165, .050, .14), (.172, .020, .050)], [.044, .038, .028, .026], C('fur')); paw((.175, -.010, .030), (.45, -1, 0), 1.85)
    loft([(-.117, -.026, .290), (-.120, .000, .19), (-.122, .016, .095)], [.041, .036, .032], C('linen'), 22, 0, 0, 0, 'wrap', .005); loft([(.150, .006, .285), (.160, .034, .19), (.167, .046, .105)], [.041, .036, .032], C('linen'), 22, 0, 0, 0, 'wrap', .005); bands(((-.117, -.018, .270), (-.121, .012, .110)), .040, 6, C('white')); bands(((.153, .015, .262), (.168, .042, .125)), .040, 5, C('white'))
    link(tube([(-.055, -.118, 1.10), (-.005, -.150, .985), (.045, -.118, 1.10)], [.004] * 3, 7), 'cord', C('hair')); link(tube([(-.006, -.156, .985), (-.006, -.168, .930)], [.017, .020], 12), 'glass', C('brass', .3))
    for s in (1, -1): backwing(s, (s * .075, .130, 1.05), (s * .175, .215, .96), (s * .195, .205, 1.200), [(s * .030, .225, .56), (s * .125, .262, .47), (s * .225, .258, .52), (s * .305, .205, .68)])

def shadow():
    """D: as a gargoyle crouches, on the edge of something high."""
    top = .30; H, W, Ch, N = (0, .115, top + .235), (0, .085, top + .345), (0, -.010, top + .490), (0, -.090, top + .580)
    head((0, -.185, top + .675), (4, 5, -14), .40, -4, hair=False, hood=C('plum'), brow=0, smirk=.6)
    torso(N, Ch, W, H, C('plum')); furruff((0, -.090, top + .555), .145, .092, tilt=.35)
    for s in (1, -1):
        limb([(s * .150, -.040, top + .520), (s * .175, -.110, top + .390), (s * .140, -.165, top + .250), (s * .075, -.235, top + .085)], [.050, .046, .037, .030], C('fur')); bands(((s * .118, -.190, top + .190), (s * .088, -.222, top + .115)), .044, 5, C('brown')); hand((s * .072, -.238, top + .070), (s * .10, -.45, -.9), (0, .8, -.4), s, .75, 1.25)
        pants((s * .085, .10, top + .240), (s * .290, -.120, top + .330), (s * .235, .010, top + .110), C('dark'), .98)
        limb([(s * .240, .005, top + .15), (s * .232, .010, top + .09), (s * .225, -.030, top + .045)], [.034, .028, .026], C('fur')); paw((s * .228, -.080, top + .030), (s * .28, -1, 0), 1.85)
        # His wings are down over him and past the edge, split up the back.
        backwing(s, (s * .080, .045, top + .570), (s * .235, .060, top + .500), (s * .225, -.020, top + .640), [(s * .020, .270, top + .020), (s * .130, .330, top - .110), (s * .270, .300, top - .150), (s * .400, .190, top - .060), (s * .420, .040, top + .070)], .12, .035, 1.1)
    seat(H, C('dark'))
    block((0, .03, top / 2 - .004), (.36, .30, top / 2), 0)
    hook((.165, -.262, top - .020), (.05, -.12, -1), .9); link(tube([(.080, -.265, top + .035), (.130, -.300, top + .012), (.160, -.285, top - .010), (.165, -.262, top - .020)], [.007] * 4, 8), 'line', C('rope'))
WHO = dict(A=climber, B=tumbler, C=lookout, D=shadow)
if __name__ == '__main__':
    k, out, sm = sys.argv[1], sys.argv[2], int(sys.argv[3]); fresh(); WHO[k](); z = (840, 1000) if sm > 20 else (504, 600)
    for n, t, up in (('front', 0, .06), ('three', -36 if k in 'BD' else 36, .10), ('back', 180, .30)):
        for black in ((False, True) if sm > 20 and n == 'front' else (False,)): shot(f'{out}/{k}-{n}{"-black" * black}.png', (0, 0, .82), t, wide=1.85, size=z, samples=sm, black=black, high=up)
