"""Bat, the shadow with the climber's rope (Ed, 2026-12-28, issue #165: "The shadow, but with the rope across his body, and looks more like the
climber when standing"), posed, and cut to flat facets as the game's models are: `python shade.py stand|walk|crouch|glide|bare|fine <folder> <samples>`."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bat_teen import *
import bat_teen as teen
COL.update(hood=(.040, .018, .050), vest=(.060, .032, .042), pants=(.034, .034, .052), sash=(.20, .030, .055), strap=(.110, .055, .030))
KEEP = ('eye', 'iris', 'glint', 'lid', 'brow', 'mouth', 'nose', 'fang', 'claw', 'glass')
def facets():
    dg = bpy.context.evaluated_depsgraph_get()
    for o in list(bpy.context.scene.collection.objects):
        if o.type != 'MESH' or o.name.split('.')[0] in KEEP: continue
        e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e); size = max(e.dimensions)
        mats = [m for m in o.data.materials]; o.modifiers.clear(); o.data = me; me.materials.clear(); [me.materials.append(m) for m in mats]
        want = {'fringe': 260, 'head': 340, 'ruff': 420, 'hood': 260, 'pants': 300, 'wing': 420, 'pleats': 700, 'torso': 160, 'muzzle': 110, 'hand': 190, 'foot': 170, 'vest': 220, 'rope': 420}.get(o.name.split('.')[0], 40 + 260 * size)
        tris = sum(len(p.vertices) - 2 for p in me.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, want / max(1, tris))
        for p in me.polygons: p.use_smooth = False
def made(f, M):
    """What f makes, upright, and then put as the trunk is."""
    before = set(bpy.data.objects); f()
    for o in set(bpy.data.objects) - before: o.matrix_world = M @ o.matrix_world
HIP = V((0, .02, .70))
def figure(hips, turn, headat, headturn, arms, legs, hood=True, wings='folded', ruffs='fur', lid=.40, brow=0, tilt=0, smirk=1., hand_=(.6, .6), full_=.84):
    M = Matrix.Translation(V(hips)) @ Euler([math.radians(a) for a in turn]).to_matrix().to_4x4() @ Matrix.Translation(-HIP); J = lambda *p: tuple(M @ V(p))
    head(headat, headturn, lid, tilt, hair=not hood, hood=C('hood') if hood else None, brow=brow, smirk=smirk, k=1.10)
    def trunk():
        torso((0, -.020, 1.155), (0, 0, 1.02), (0, .010, .84), HIP, wide=1.10)
        loft([(0, -.004, 1.125), (0, 0, 1.00), (0, .010, .86), (0, .015, .70)], [(.160, .108), (.190, .128), (.120, .100), (.146, .126)], C('vest'), 26, 0, 0, -.07, 'vest', .011)
        for x in (-1, 1): link(tube([(x * .010, -.128, 1.06), (-x * .010, -.128, 1.02)], [.004, .004], 6), 'lace', C('tan')); link(tube([(x * .010, -.124, 1.01), (-x * .010, -.120, .97)], [.004, .004], 6), 'lace', C('tan'))
        if ruffs == 'fur': furruff((0, -.012, 1.135), .132, .082)
        else: pleats((0, -.018, 1.150), r1=.200)
        hoop((0, .015, .775), .122, .024, C('sash'), (5, 4, 0), .86); hoop((0, .015, .748), .128, .021, C('sash'), (-4, -5, 0), .86)
        for x, z in ((-.085, .55), (-.110, .60)): loft([(x, -.085, .755), (x - .010, -.118, .66), (x - .012, -.112, z)], [(.022, .009), (.032, .009), (.042, .009)], C('sash'), 14, 0, 0, .04, 'end', .005)
        # The rope, wound and slung: over his left shoulder, across his chest and under his right arm to the hip, and up over his back.
        g = random.Random(6)
        for i in range(5):
            w = (i - 2) * .021; q = V((.78, 0, -.62)); P = [(.128, .000, 1.150), (.098, -.108, 1.085), (.040, -.143, 1.000), (-.035, -.134, .905), (-.105, -.098, .820), (-.150, -.010, .775), (-.120, .085, .810), (-.030, .128, .910), (.055, .130, 1.020), (.115, .080, 1.115), (.128, .000, 1.150), (.098, -.108, 1.085)]
            link(tube([V(p) + q * (w + g.uniform(-.004, .004)) + V((0, -.004 if p[1] < 0 else .004, 0)) * (i % 2) for p in P], [.0118] * len(P), 9), 'rope', C('rope'))
        link(tube([(-.075, -.122, .905), (-.045, -.152, .900), (-.012, -.146, .862), (-.020, -.128, .845)], [.013] * 4, 9), 'rope', C('rope')); link(tube([(-.060, -.130, .872), (-.028, -.156, .890), (.006, -.146, .905)], [.013] * 3, 9), 'rope', C('rope'))
        hook((.135, -.128, .735), (.05, -.10, -1), 1.0); link(tube([(.130, -.120, .790), (.138, -.135, .765), (.135, -.128, .735)], [.007] * 3, 8), 'line', C('rope'))
        if not hood: melt([ball((0, .115, 1.150), (.125, .070, .055)), *[ball((s * .105, .060, 1.155), (.060, .075, .040)) for s in (1, -1)], ball((0, .150, 1.095), (.085, .050, .060))], 'cowl', C('hood'), .007, 5); link(tube([(-.130, .010, 1.180), (-.100, .100, 1.215), (0, .150, 1.220), (.100, .100, 1.215), (.130, .010, 1.180)], [.0085] * 5, 8), 'hem', C('brass', .5))
        for s in (1, -1):
            if wings == 'folded': backwing(s, (s * .075, .085, 1.06), (s * .175, .165, .98), (s * .190, .150, 1.235), [(s * .018, .175, .50), (s * .110, .222, .375), (s * .215, .232, .350), (s * .300, .190, .430), (s * .338, .085, .590)], .13, .032, 1.1)
            else: backwing(s, (s * .075, .085, 1.06), (s * .36, .135, 1.02), (s * .66, .120, 1.25), [(s * .055, .100, .52), (s * .40, .150, .47), (s * .78, .155, .56), (s * 1.08, .140, .82), (s * 1.24, .110, 1.16)], .13, .045, 1.25)
    made(trunk, M); seat(J(0, .02, .69), C('pants'))
    for i, s in enumerate((1, -1)):
        e, h, d, p = arms[i]; e, h = V(e), V(h); a = V(J(s * .176, 0, 1.085)); limb([a, a.lerp(e, .5) + V((0, 0, .006)), e, e.lerp(h, .45), h], [.052, .049, .038, .042, .029], C('fur')); hand(h, d, p, s, hand_[i], 1.28)
        w = (h - e); bands((e.lerp(h, .52), e.lerp(h, .93)), .044, 4, C('strap')); bands((e.lerp(h, .58), e.lerp(h, .86)), .046, 2, C('linen'))
        k, c, an, f = legs[i]; k, c, an = V(k), V(c), V(an); pants(J(s * .075, .02, .66), k, c, C('pants'), full_); hoop(c, .044, .012, C('strap'), (0, 0, 0))
        limb([c + V((0, 0, .04)), c.lerp(an, .55) + V((0, .012, 0)), an], [.038, .031, .028], C('fur')); paw(an + V((0, 0, -.020)) + V(f).normalized() * .030, f, 1.9)
def stand(**k):
    # As the climber: his weight on one leg and that hip out, a hand on the other hip, the other arm hanging, and his feet well apart.
    figure((-.034, .02, .735), (2, 6, 0), (.022, -.074, 1.290), (5, -8, 14), [((.360, .050, .960), (.190, -.060, .815), (-.70, -.45, -.55), (-.3, .6, -.5)), ((-.270, .015, .885), (-.285, -.075, .745), (-.05, -.30, -1), (.9, -.1, 0))],
           [((.150, -.095, .455), (.185, .000, .255), (.200, .012, .055), (.55, -1, 0)), ((-.120, -.010, .450), (-.098, .040, .250), (-.102, .022, .055), (-.22, -1, 0))], hand_=(.7, .55), brow=1, **k)
def walk():
    figure((0, .0, .725), (9, 0, 10), (.0, -.155, 1.270), (4, 0, -8), [((.300, .115, .925), (.315, .010, .780), (.0, -.75, -.65), (-1, 0, 0)), ((-.270, -.120, .940), (-.150, -.300, .920), (.35, -1, .15), (.6, .2, -.6))],
           [((.100, -.200, .475), (.110, -.270, .285), (.115, -.330, .088), (.10, -1, .28)), ((-.090, .040, .430), (-.085, .200, .300), (-.090, .320, .125), (-.05, -.75, -.60))], brow=0, lid=.42)
def crouch():
    t = .30
    figure((0, .130, t + .215), (38, 0, 0), (0, -.255, t + .600), (6, 5, -16), [((.215, -.150, t + .330), (.085, -.255, t + .085), (.10, -.45, -.9), (0, .8, -.4)), ((-.215, -.150, t + .330), (-.085, -.255, t + .085), (-.10, -.45, -.9), (0, .8, -.4))],
           [((.300, -.110, t + .330), (.245, .020, t + .125), (.235, -.010, t + .050), (.30, -1, 0)), ((-.300, -.110, t + .330), (-.245, .020, t + .125), (-.235, -.010, t + .050), (-.30, -1, 0))], brow=0, lid=.38, smirk=.6, full_=.96)
    block((0, -.02, t / 2 - .004), (.38, .27, t / 2), 0)
def glide():
    figure((0, .24, 1.03), (72, 0, 0), (0, -.310, 1.215), (-6, 0, 0), [((.320, -.110, 1.030), (.270, -.300, .985), (-.20, -1, -.10), (0, 0, -1)), ((-.320, -.110, 1.030), (-.270, -.300, .985), (.20, -1, -.10), (0, 0, -1))],
           [((.120, .530, .985), (.135, .730, 1.010), (.145, .920, 1.030), (.10, .9, -.35)), ((-.125, .510, .945), (-.135, .690, .900), (-.140, .870, .870), (-.10, .9, -.35))], wings='spread', lid=.26, brow=1, hand_=(.35, .35), full_=.78)
POSES = dict(stand=stand, walk=walk, crouch=crouch, glide=glide, bare=lambda: stand(hood=False), fine=lambda: stand(hood=False, ruffs='pleats'))
if __name__ == '__main__':
    p, out, sm = sys.argv[1], sys.argv[2], int(sys.argv[3]); fresh(); POSES[p](); facets()
    w = 2.9 if p == 'glide' else 1.85; z = (1100, 760) if p == 'glide' else (840, 1000)
    if sm < 20: z = tuple(q // 2 for q in z)
    tall = 760 / 1000 * 1.85
    for n, t, up in (('front', 0, .06), ('three', 36 if p != 'crouch' else -36, .10), ('back', 180, .30)):
        shot(f'{out}/{p}-{n}.png', (0, .10 if p == 'glide' else 0, 1.02 if p == 'glide' else .82), t + (22 if p == 'glide' and n != 'back' else 0), wide=1.85 if p != 'glide' else 2.0, size=z, samples=sm, high=up if p != 'glide' else (-.05 if n != 'back' else .45))
