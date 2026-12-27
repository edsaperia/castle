"""The telling poses. Places are metres in the character's own frame: x to its left, f ahead, z above the ground."""
from shared import *
import fox, mouse, bat, dachshund

up, down, fwd = (0, 0, 1), (0, 0, -1), (0, 1, 0)


def legs(l, r, lp=0, rp=0, lt=8, rt=-8, k=.25):
    """Feet: ankles at l and r, pitched by lp and rp (+ toes down), turned out by lt and rt."""
    return dict(ik={'thighL': ('shinL', 'footL', l, (k, 1, 0)), 'thighR': ('shinR', 'footR', r, (-k, 1, 0))}, abs={'footL': rot(lp, 0, lt), 'footR': rot(rp, 0, rt)})


def arms(mod, l=None, r=None, lh=None, rh=None, le=(.7, -1, -.6), re=(-.7, -1, -.6)):
    """Wrists at l and r; lh, rh = (finger direction, palm direction); le, re = where the elbows point."""
    p = dict(ik={}, abs={})
    for L, t, h, e in (('L', l, lh, le), ('R', r, rh, re)):
        if t: p['ik']['arm' + L] = ('fore' + L, 'hand' + L, t, e)
        if h: p['abs']['hand' + L] = paw(mod, L, *h)
    return p


def mix(*ps, **k):
    o = {}
    for p in ps + (k,):
        for a, b in p.items():
            if a in ('ik', 'abs', 'to'): o.setdefault(a, {}).update(b)
            else: o[a] = b
    return o


# --------------------------------------------------------------------------- things to pose against
def wall(m, f, w=1.1, h=2.4, z0=0., x0=0., seed=3):
    rnd = random.Random(seed); z = z0; r = 0
    while z < z0 + h - .01:
        dz = .30; x = -w - (.25 if r % 2 else 0)
        while x < w:
            dx = .42 + rnd.random() * .22; a, b = max(x, -w), min(x + dx, w)
            if b - a > .04:
                d = rnd.random() * .016
                m.box((x0 + (a + b) / 2, f + .06 - d, z + dz / 2), ((b - a) / 2 - .004, .06, dz / 2 - .004), rnd.choice(['stone', 'stone', 'stone2', 'stone3']), 'w')
            x += dx
        z += dz; r += 1


def pillar(m, x, f, r=.2, h=2.3):
    n = 8
    prof = [(r * 1.45, 0), (r * 1.45, .13), (r * 1.15, .2), (r, .25), (r, h)]
    L = [[m.vert((x + q * math.cos(math.pi / n + 2 * math.pi * k / n), f + q * math.sin(math.pi / n + 2 * math.pi * k / n), z), 'w') for k in range(n)] for q, z in prof]
    m.loft(L, lambda i, j: 'stone' if i > 2 else 'stone2')


def candlestick(m, C, U=(1, 0, 0), S=1., b='w'):
    """A tall brass candlestick; C is where it is held."""
    x, f, z = C
    prof = [(0, -.16), (.055, -.16), (.05, -.135), (.018, -.11), (.014, -.02), (.026, .02), (.014, .06), (.016, .12), (.04, .15), (.04, .165), (.02, .165)]
    L = [[m.vert((x + r * S * math.cos(k * math.pi / 3), f + r * S * math.sin(k * math.pi / 3), z + h * S), b) for k in range(6)] for r, h in prof]
    m.loft(L, 'brass')
    L = [[m.vert((x + r * S * math.cos(k * math.pi / 3), f + r * S * math.sin(k * math.pi / 3), z + h * S), b) for k in range(6)] for r, h in ((.018, .165), (.018, .30), (.001, .305))]
    m.loft(L, 'bone')
    L = [[m.vert((x + r * S * math.cos(k * math.pi / 2), f + r * S * math.sin(k * math.pi / 2), z + h * S), b) for k in range(4)] for r, h in ((.001, .305), (.02, .335), (.001, .40))]
    m.loft(L, 'flame')


def door(m, f):
    for i in range(5):
        m.box((-.5 + i * .25, f + .04, .85), (.121, .04, .85), 'door' if i % 2 else 'door2', 'w')
    for z in (.32, 1.35):
        m.box((0, f - .008, z), (.62, .012, .045), 'ink', 'w')
    m.prism([(-.12, -.15), (.12, -.15), (.15, 0), (.12, .15), (-.12, .15), (-.15, 0)], P((0, f - .01, .74)), np.array([1., 0, 0]), np.array([0, 0, 1.]), np.array([0, 1., 0]), -.02, .03, 'brass', 'w')
    m.prism([(-.012, -.06), (.012, -.06), (.02, .01), (0, .045), (-.02, .01)], P((0, f - .044, .75)), np.array([1., 0, 0]), np.array([0, 0, 1.]), np.array([0, 1., 0]), -.002, .002, 'black', 'w')


def rope(m, x, f, z0, z1):
    m.tube([(x, f, z0), (x, f, z1)], [.018, .018], 6, 'rope', 'w', cap0=True)


def beam(m, z, f=0.):
    m.box((0, f, z), (.95, .07, .07), 'wood', 'w')


def earth(m):
    """Flagstones prised up, a spoil heap in front of the hole and another thrown out behind."""
    rnd = random.Random(5); n = 12
    ring = [[(r * math.cos(t) * .40, 1.16 + r * math.sin(t) * .32, max(0, z * (1.25 + .6 * math.sin(t)) * (1 + rnd.random() * .3))) for t in [2 * math.pi * k / n for k in range(n)]] for r, z in ((1.45, 0), (1.12, .13), (.86, .10), (.6, .01), (.01, .01))]
    m.loft([[m.vert(p, 'w') for p in L] for L in ring], lambda i, j: ('earth2', 'earth', 'earth', 'black')[i])
    for x, f, a in ((.56, .78, 14), (-.60, .92, -18)):
        m.box((x, f, .06), (.17, .15, .025), 'stone2', 'w', rot(24, a, a))
    for i in range(20):
        a = rnd.random(); s = .016 + rnd.random() * .03
        m.box((rnd.uniform(-.22, .22), .45 - a * 1.15, .16 + 2.6 * a * (1.12 - a) + rnd.uniform(-.1, .1)), (s, s, s), rnd.choice(['earth', 'earth2']), 'w', rot(rnd.random() * 90, rnd.random() * 90, 0))
    L = [[(r * math.cos(t), -.82 + r * math.sin(t) * .8, z) for t in [2 * math.pi * k / 9 for k in range(9)]] for r, z in ((.34, 0), (.2, .14), (.0001, .24))]
    m.loft([[m.vert(p, 'w') for p in q] for q in L], lambda i, j: ('earth2', 'earth')[i])


# --------------------------------------------------------------------------- FOX: a blade drawn slowly
F = fox
dagger_l = lambda m: dagger(m)
dagger_r = lambda m: dagger(m, 'R', 1)
FOX = {
    'idle': dict(face='sly', yaw=-25, note='admires himself in the blade', held=dagger_r, pose=mix(legs((.10, .04, .11), (-.22, .06, .11), lt=10, rt=-34), arms(F, (.27, .0, .93), (-.30, .34, 1.12), ((-.5, .1, -.7), (-.6, -.5, 0)), ((.6, .75, .1), (.6, -.6, .1)), le=(1, -.7, .1), re=(-1, -.1, -1)),
        root=(.05, 0, -.02, 0, 7, 0), spine=(0, -9, 0), chest=(-4, -7, 0), neck=(0, 3, 0), head=(6, -4, -24), t1=(-10, 0, -44), t2=(0, 0, -14), t4=(4, 0, 10), t5=(8, 0, 10))),
    'sneaking': dict(face='alert', yaw=-62, pose=mix(legs((.12, .40, .11), (-.12, -.34, .17), rp=38), arms(F, (.22, .56, .80), (-.30, .02, .78), ((-.1, .95, .2), (0, .3, -1)), ((-.2, -.4, -.9), (.8, -.2, 0))),
        root=(0, 0, -.30, 26, 0, 0), spine=(14, 0, 0), chest=(10, 0, 8), neck=(-14, 0, 0), head=(-30, 0, -14), ckB=(-22, 0, 0), ckB2=(-14, 0, 0), ckB3=(-8, 0, 0), t1=(-36, 0, 0), t2=(4, 0, 0), t3=(6, 0, 0), t4=(-22, 0, 0), t5=(-26, 0, 0))),
    'running': dict(face='alert', yaw=-72, pose=mix(legs((.09, .50, .47), (-.09, -.50, .42), lp=-14, rp=74), arms(F, (.22, -.34, 1.02), (-.18, .56, 1.08), ((.1, -.8, -.4), (-.6, 0, 0)), ((.2, .9, .3), (.5, 0, -.6)), le=(.3, -1, .6)),
        root=(0, 0, .05, 34, 0, 0), spine=(8, 0, 0), chest=(4, 0, -10), neck=(-10, 0, 0), head=(-30, 0, 8), ckB=(36, 0, 0), ckB2=(-26, 0, 0), ckB3=(40, 0, 0), t1=(-30, 0, 0), t2=(6, 0, 0), t3=(-8, 0, 0), t4=(-26, 0, 0), t5=(-24, 0, 0), ear1L=(-26, 0, 0), ear1R=(-26, 0, 0))),
    'climbing': dict(face='alert', yaw=142, scene=lambda m: wall(m, .40, h=2.7), top=2.75, pose=mix(legs((.24, .26, .86), (-.16, .24, .50), lp=-50, rp=-50, lt=-16, rt=12, k=1.1), arms(F, (.22, .34, 1.98), (-.27, .34, 1.66), ((0, .12, 1), (0, 1, 0)), ((-.1, .12, 1), (0, 1, 0)), le=(1, -.7, -.4), re=(-1, -.6, -.7)),
        root=(0, .10, .30, -8, 0, 0), spine=(4, -6, 0), chest=(4, -6, 0), neck=(-6, 0, 0), head=(-10, 0, -58), ckB=(4, 0, 0), t1=(-50, 0, 0), t2=(-10, 0, 0), t3=(6, 0, 14), t5=(10, 0, 22))),
    'own': dict(label='behind the pillar, all but the tail', face='sly', yaw=-14, scene=lambda m: pillar(m, 0, -.42, r=.235, h=2.35), top=2.3, expr=dict(gaze=(-.42, 0)), pose=mix(legs((.10, -.02, .11), (-.09, -.03, .11), lt=6, rt=-6), arms(F, (.10, .235, 1.16), (-.24, -.12, .84), ((-.35, .1, .9), (-.3, -.9, 0)), ((-.2, -.5, -.8), (0, -1, 0)), le=(1, -.1, -.6)),
        root=(0, -.03, 0, -3, 0, 0), chest=(-3, 0, 0), neck=(4, 0, 0), head=(6, 0, -34), t1=(0, 0, 86), t2=(6, 0, 12), t3=(0, 0, -6), t4=(0, 0, -10), ckB=(-4, 0, 0)), held=dagger_l),
}


def dagger(m, L='L', turn=0):
    """In a paw, across the palm."""
    s = np.array([1 if L == 'L' else -1, 1, 1]); H = F.SK.b['hand' + L][1]; D = P(F.ARM_D * s); N = P(F.ARM_N * s); N = unit(N - D * N.dot(D)); S = np.cross(D, N) * (1 if L == 'L' else -1)
    C = H + D * .105 + N * .045
    V, U = S * (-1 if turn else 1), D
    m.prism([(-.011, -.06), (.011, -.06), (.011, .045), (-.011, .045)], C, U, V, N, -.011, .011, 'strap', 'hand' + L)
    m.prism([(-.045, .045), (.045, .045), (.045, .06), (-.045, .06)], C, U, V, N, -.012, .012, 'brass', 'hand' + L)
    m.prism([(-.02, .06), (.02, .06), (.016, .22), (0, .27), (-.016, .22)], C, U, V, N, -.004, .004, 'steel', 'hand' + L)


# --------------------------------------------------------------------------- MOUSE: a ball that has seen something
M = mouse
MOUSE = {
    'idle': dict(face='neutral', yaw=-22, note='counts his picks', pose=mix(legs((.075, .0, .065), (-.075, .02, .065), lt=-10, rt=14), arms(M, (.075, .235, .40), (-.075, .235, .40), ((-.6, .5, .5), (0, -.5, -.6)), ((.6, .5, .5), (0, -.5, -.6))),
        spine=(6, 0, 0), chest=(6, 0, 0), neck=(4, 0, 0), head=(2, 6, 14), t2=(0, 0, 18), t4=(0, 0, 20), tip2=(6, 0, 0))),
    'sneaking': dict(face='afraid', yaw=-52, expr=dict(jaw=3, smile=-.4), pose=mix(legs((.07, .26, .15), (-.07, -.12, .095), lp=-10, rp=40, k=.1), arms(M, (.11, .33, .50), (-.10, .27, .44), ((.1, .45, .8), (0, .9, -.4)), ((.1, .45, .8), (0, .9, -.4))),
        root=(0, 0, -.02, 26, 0, 0), spine=(8, 0, 0), chest=(4, 0, 0), neck=(-8, 0, 0), head=(-26, 0, 22), ear1L=(-18, 10, 0), ear1R=(10, 6, 0), t1=(44, 0, 0), t2=(18, 0, 0), t3=(-10, 0, 10), t4=(-20, 0, 20))),
    'running': dict(face='alert', yaw=-66, expr=dict(jaw=9, smile=-.5, brow=.9), pose=mix(legs((.07, .22, .20), (-.07, -.22, .19), lp=-22, rp=76), arms(M, (.30, .21, .66), (-.24, -.08, .42), ((-.22, .1, 1), (-.85, -.1, 0)), ((-.5, -.7, .1), (.4, 0, -1)), le=(1, -.2, -.6)),
        root=(0, 0, .09, 28, 0, 0), spine=(4, 0, 0), neck=(-8, 0, 0), head=(-20, 0, 0), ear1L=(-46, 6, 0), ear1R=(-46, -6, 0), tip1=(-26, 0, 0), tip2=(-34, 0, 0), t1=(12, 0, 0), t2=(24, 0, 0), t3=(-14, 0, 0), t4=(-30, 0, 0), t5=(-60, 0, 0))),
    'climbing': dict(face='straining', yaw=140, scene=lambda m: wall(m, .47, w=.9, h=1.8), top=1.75, pose=mix(legs((.13, .30, .40), (-.12, .27, .25), lp=-52, rp=-52, lt=-10, rt=10, k=1.2), arms(M, (.24, .385, .98), (-.27, .385, .76), ((.05, .1, 1), (0, 1, 0)), ((-.1, .1, 1), (0, 1, 0)), le=(1, -.8, -.3), re=(-1, -.8, -.5)),
        root=(0, .17, .20, -4, 0, 0), spine=(2, 0, 0), chest=(0, -6, 0), neck=(-6, 0, 0), head=(-14, 0, -62), t1=(-40, 0, 0), t2=(-20, 0, 0), t3=(20, 0, 20), t4=(20, 0, 30), key=(0, 30, 0))),
    'own': dict(label='listening to a lock', face='sly', yaw=-118, scene=lambda m: door(m, .50), top=1.75, expr=dict(gaze=(.0, .35), lid=.2, low=.1, smile=.5), pose=mix(legs((.08, .06, .115), (-.07, -.02, .105), lp=44, rp=44), arms(M, (.095, .335, .63), (-.10, .33, .60), ((-.45, .8, .3), (-.3, -.1, -1)), ((.45, .8, .35), (.3, -.1, -1)), le=(1, -.4, -.7), re=(-1, -.4, -.7)),
        root=(0, 0, .055, 5, 0, 0), chest=(4, 0, 0), neck=(4, 0, 0), head=(6, 12, 64), ear1R=(20, 16, 0), t1=(26, 0, 0), t3=(20, 0, 20), t4=(10, 0, 30)), held=lambda m: picks(m)),
}


def picks(m):
    for L, s in (('L', 1), ('R', -1)):
        H = M.SK.b['hand' + L][1]; D = P(M.ARM_D * np.array([s, 1, 1])); N = unit(P(M.ARM_N * np.array([s, 1, 1])) - D * P(M.ARM_N * np.array([s, 1, 1])).dot(D)); S_ = np.cross(D, N)
        m.prism([(-.004, .02), (.004, .02), (.003, .22), (-.003, .22)], H + N * .03, S_, D, N, -.003, .003, 'steel', 'hand' + L)


# --------------------------------------------------------------------------- BAT: a kite with nowhere to fly
B = bat


def fan(L, wrist, tips, elbow=None, hand=None):
    s = 1 if L == 'L' else -1; q = lambda t: (t[0] * s, t[1], t[2])
    e = elbow or (.5, -.9, -1.0)
    r = dict(ik={'arm' + L: ('fore' + L, 'hand' + L, q(wrist), q(e))}, to={f'f{k}{L}': (rs(B.TIPS[k], s), q(t)) for k, t in tips.items()}, abs={})
    if hand: r['abs']['hand' + L] = paw(B, L, q(hand[0]), q(hand[1]))
    return r


def rs(t, s):
    return (t[0] * s, t[1], t[2])


SPREAD = {2: (1.30, .0, 1.62), 3: (1.52, .06, 1.12), 4: (1.34, .08, .60), 5: (.92, .06, .24)}
BAT = {
    'idle': dict(face='sly', yaw=-20, note='rewraps himself, one wing after the other', pose=mix(folded_ := bat.folded(dict()), legs((.07, .0, .07), (-.06, .03, .07), lt=26, rt=-26, k=.6), head=(8, 10, -14), chest=(3, -3, 0), ear1L=(0, 6, 0), ear1R=(-20, -14, 0))),
    'sneaking': dict(face='sly', yaw=-30, expr=dict(gaze=(-.3, .0)), pose=mix(fan('L', (-.10, .36, 1.00), {2: (-.26, .40, .16), 3: (-.02, .44, .12), 4: (.16, .34, .12), 5: (.30, .08, .16)}, elbow=(1, .5, -.1), hand=((-.7, .3, .3), (0, -1, 0))), fan('R', (.32, .0, .92), {2: (.12, .0, .12), 3: (.18, -.06, .10), 4: (.18, -.14, .12), 5: (.10, -.24, .16)}, hand=((.1, .6, -.6), (0, -.6, -.7)), elbow=(1, -.5, -.45)),
        legs((.08, .18, .10), (-.07, -.18, .11), lp=30, rp=44, k=.6), root=(0, 0, -.06, 12, 0, 0), chest=(8, 0, 0), neck=(4, 0, 0), head=(-6, 0, 0), ear1L=(-10, 14, 0), ear1R=(-10, -14, 0))),
    'running': dict(face='afraid', yaw=-52, expr=dict(jaw=9), note='', pose=mix(fan('L', (.55, -.06, 1.20), {2: (1.15, -.55, 1.42), 3: (1.10, -.90, 1.10), 4: (.85, -.95, .74), 5: (.50, -.75, .45)}, hand=((.5, .3, .8), (0, 1, 0))), fan('R', (.55, .06, 1.12), {2: (1.20, -.35, 1.30), 3: (1.15, -.75, .98), 4: (.90, -.85, .66), 5: (.52, -.70, .42)}, hand=((.5, .3, .8), (0, 1, 0))),
        legs((.10, .28, .20), (-.10, -.22, .15), lp=-30, rp=60, k=.9), root=(0, 0, .02, 18, 6, 0), chest=(4, 0, 0), head=(-18, -6, 0), ear1L=(-40, 10, 0), ear1R=(-40, -10, 0))),
    'climbing': dict(face='alert', yaw=128, scene=lambda m: wall(m, .42, h=2.7), top=2.7, note='', pose=mix(fan('L', (.26, .30, 1.70), {2: (.52, -.30, 1.02), 3: (.46, -.36, .94), 4: (.38, -.38, .96), 5: (.28, -.36, 1.0)}, elbow=(1, -1.2, -.2), hand=((0, .4, 1), (0, 1, 0))), fan('R', (.34, .30, 1.38), {2: (.58, -.22, .66), 3: (.50, -.30, .58), 4: (.40, -.34, .62), 5: (.26, -.34, .68)}, elbow=(1, -1.2, -.4), hand=((0, .4, 1), (0, 1, 0))),
        legs((.17, .29, .80), (-.16, .28, .52), lp=-55, rp=-55, k=1.4), root=(0, .10, .42, -2, 0, 0), chest=(0, -4, 0), head=(-6, 0, -40), ear1L=(-10, 0, 0), ear1R=(-10, 0, 0))),
    'own': dict(label='and then the floor stops', face='delighted', yaw=-12, wide=2.0, pose=mix(fan('L', (.64, .05, 1.16), SPREAD, hand=((.4, .2, .9), (0, 1, 0)), elbow=(.2, -.5, -1)), fan('R', (.62, .05, 1.26), {2: (1.24, .0, 1.86), 3: (1.52, .06, 1.42), 4: (1.40, .08, .88), 5: (1.02, .06, .44)}, hand=((.4, .2, .9), (0, 1, 0)), elbow=(.2, -.5, -1)),
        root=(0, 0, .30, 26, -8, 0), thighL=(-46, 0, 0), shinL=(74, 0, 0), thighR=(-14, 0, 0), shinR=(66, 0, 0), footL=(40, 0, 10), footR=(44, 0, -10), chest=(-6, 0, 0), neck=(-6, 0, 0), head=(-14, 6, 4))),
    'extra': dict(label='at rest, the right way up', face='sly', yaw=-20, flip=1.95, scene=lambda m: beam(m, 1.99), top=2.1, expr=dict(gaze=(0, -.1)), pose=mix(bat.folded(dict()), legs((.07, .0, .05), (-.07, .0, .05), k=.6), head=(6, 8, 0))),
}

# --------------------------------------------------------------------------- DACHSHUND: a loaf with a plan
D = dachshund
DOG = {
    'idle': dict(face='neutral', yaw=-40, sil=-78, note='pats his pockets', pose=mix(legs((.12, .0, .075), (-.115, .02, .075), lt=18, rt=-18), arms(D, (.30, .13, .72), (-.10, .30, 1.0), ((-.5, .3, -.8), (-.8, -.4, 0)), ((.5, .35, .7), (.3, -.9, .1)), le=(1, -.6, .0), re=(-1, -.2, -.8)),
        root=(0, 0, 0, -4, 0, 0), spine=(-3, 0, 0), neck=(6, 0, 0), head=(10, -6, 12), t1=(0, 0, 14), t3=(0, 0, 18))),
    'sneaking': dict(face='sly', yaw=-74, wide=1.15, note='a loaf on its side', pose=mix(legs((.11, -.10, .075), (-.11, .14, .075), lt=4, rt=-4, k=.4), arms(D, (.15, .96, .30), (-.15, .74, .055), ((0, .5, -.8), (0, -.8, -.6)), ((0, 1, -.05), down), le=(.3, -1, .1), re=(-.3, -1, .1)),
        root=(0, 0, .0, 82, 0, 0), spine=(4, 0, 0), chest=(-2, 0, 0), neck=(-26, 0, 0), head=(-52, 0, 14), t1=(-86, 0, 0), t2=(8, 0, 0), t3=(-20, 0, 0), ear1L=(28, 0, 0), ear1R=(28, 0, 0))),
    'running': dict(face='delighted', yaw=-70, wide=1.25, note='every paw off the floor', expr=dict(jaw=12), pose=mix(legs((.11, -.38, .30), (-.11, -.34, .26), lp=86, rp=80, k=.3), arms(D, (.15, 1.22, .52), (-.14, 1.18, .42), ((0, .9, -.1), (0, -.2, -1)), ((0, .9, -.25), (0, -.2, -1)), le=(.3, -1, .1), re=(-.3, -1, .1)),
        root=(0, 0, .20, 86, 0, 0), spine=(-7, 0, 0), chest=(-5, 0, 0), neck=(-22, 0, 0), head=(-54, 0, 8), t1=(-60, 0, 0), t2=(0, 0, 0), t3=(14, 0, 0), ear1L=(-70, 30, 0), ear1R=(-70, -30, 0), ear2L=(-24, 0, 0), ear2R=(-24, 0, 0))),
    'climbing': dict(face='straining', yaw=126, scene=lambda m: (wall(m, .72, h=2.7), rope(m, 0, .44, .15, 2.7)), top=2.75, note='', pose=mix(legs((.14, .56, .62), (-.13, .57, .44), lp=-62, rp=-62, lt=0, rt=0, k=1.0), arms(D, (.055, .42, 1.62), (-.06, .43, 1.40), ((-.5, .55, .6), (-.6, -.3, 0)), ((.5, .55, .6), (.6, -.3, 0)), le=(1, -.2, -.8), re=(-1, -.2, -.8)),
        root=(0, .10, .34, -6, 0, 0), spine=(4, 0, 0), chest=(3, 0, 0), neck=(-14, 0, 0), head=(-22, 0, -46), t1=(-20, 0, 0), t2=(10, 0, 0))),
    'own': dict(label='gone to ground', face='straining', yaw=-62, expr=dict(teeth=False, jaw=0, smile=.5), scene=earth, pose=mix(legs((.15, -.10, .075), (-.15, .06, .075), lt=10, rt=-10, k=.5), arms(D, (.15, .92, .20), (-.13, .62, .16), ((0, .6, -.8), (0, -.8, -.6)), ((0, -.4, -1), (0, -.9, .3)), le=(.5, -.6, .8), re=(-.5, -.9, .5)),
        root=(0, 0, .12, 92, 0, 0), spine=(8, 0, 0), chest=(2, 0, 0), neck=(-22, 0, 0), head=(-26, 0, -14), t1=(-30, 0, 0), t2=(18, 0, 0), t3=(24, 0, 0), ear1L=(-50, 30, 0), ear1R=(-50, -30, 0))),
}

POSES = {'fox': FOX, 'mouse': MOUSE, 'bat': BAT, 'dachshund': DOG}
MODS = {'fox': fox, 'mouse': mouse, 'bat': bat, 'dachshund': dachshund}


def place(name, key, loc=(0, 0, 0), yaw=None, scene=True, bounds=False):
    """Build an animal in a pose and put it, and whatever it leans on, in the scene."""
    mod, d = MODS[name], POSES[name][key]
    e, ears = face_of(mod, d['face']); e.update(d.get('expr', {}))
    pose = {**ears, **d['pose']}
    m = mod.build(e)
    if 'held' in d: d['held'](m)
    v, R, T = mod.SK.skin(m, pose)
    if 'flip' in d:
        v = v * np.array([-1, 1, -1]) + np.array([0, 0, d['flip']])
    y = d['yaw'] if yaw is None else yaw
    o = to_blender(m, v, name, loc, y)
    if scene and 'scene' in d:
        s = Mesh(); d['scene'](s); to_blender(s, s.v, 'scene', loc, y, jitter=.03)
    B = (rot(0, 0, y) @ v.T).T + P(loc)
    return (m, B) if bounds else (m, T)
