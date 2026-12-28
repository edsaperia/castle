"""How the bat moves: every clip the game plays, each a function of how far through itself he is.

Who he is, in movement. A lanky youth who has all the time there is: he stands with one hip out and a hand on it, walks from the shoulders with
his arms loose, and waits folded up on a ledge with his hands between his feet. Nothing of him hurries but his ears. His wings are on his back
and hang there like a cloak until he wants them, and in the air he is at home.

What he does as any of them does, on walls and ropes and with things in his hands, he does as the fox does it: `fox_moves.py` is played here
on his own bones. What is his alone is written over that below. A clip that covers ground says how much in `goes`.
"""
import importlib.util
import math
import os
import sys
import numpy as np
import bat_shape as F
import friends
from acting import Actor, ease, hold, keys, lifted, step, through, wave
from crewkit import A, euler, lerp, rad, rx, rz, turn_to, unit

m = lambda metres: metres / F.SCALE
cos = lambda t, late=0., n=1: math.cos(2 * math.pi * (t * n - late))


def between(a, b, k):
    """A direction `k` of the way from one to another, at one pace however far apart they are."""
    a, b = unit(a), unit(b)
    x = math.acos(max(-1, min(1, float(a @ b))))
    return a if x < 1e-3 else (a * math.sin((1 - k) * x) + b * math.sin(k * x)) / max(math.sin(x), 1e-3)


class Bat(Actor):
    """Has a pair of wings, and no tail or cape: what the fox's clips ask of those, his wings and his sash answer."""

    out = 0.         # how much further off his feet are put than the fox's, for his shoes

    def __init__(self, shape=F, **turns):
        super().__init__(shape, **turns)
        self.wings()

    def wing(self, s, spread=0., beat=0., late=None, open_=0., sway=(0, 0, 0), lift=0., sweep=0.):
        """One wing. spread: 0 folded, 1 all the way out. beat, late: degrees its arm and its fingers are up towards his back. open_: how far
        its fingers part as it hangs. lift, sway: as it hangs, how far back its hem is, in degrees, and which way it is swung.
        sweep: degrees its fingers go back towards his feet."""
        p, sg = self.p, 1 if s == 'L' else -1
        R = p.solved['chest'][0]
        late = beat if late is None else late
        for i, (bone, was, to) in enumerate(zip(F.WING, F.FOLDED, F.SPREAD)):
            a = was
            if i >= 2:
                j = i - 2
                a = unit(euler(lift, 0, 0) @ (a + A(open_ * (.10 + .22 * j), 0, open_ * .05 * j)) + A(sway[0] * sg, sway[1], sway[2]))
                to = euler(0, sweep * (.2 + .2 * j), 0) @ to
            to = rz(beat if i == 0 else lerp(beat, late, .45) if i == 1 else late) @ to
            d = between(a, to, min(1, max(0, spread * (1.12 if i < 2 else 1))))
            m = A(sg, 1, 1)
            p._one(bone + s, R @ turn_to(was * m, d * m))
        return self

    def wings(self, **k):
        for s in 'LR':
            self.wing(s, **k)
        return self

    def sash(self, back=0., side=0.):
        """Hangs straight down, but for how far it is swung."""
        self.p._one('sash', euler(back, side, 0))
        return self

    def foot(self, s, *a, **k):
        super().foot(s, *a, **k)
        self.p._one('cuff' + s)
        return self

    def leg(self, s, ankle, *a):
        super().leg(s, A(*ankle) + A(0, self.out, 0), *a)
        self.p._one('cuff' + s)
        return self

    def tail(self, *_, **__):
        return self

    def hangs(self, *_):
        return self

    def elbow_out(self, _):
        return 0

    def cloth(self, lift=0., side=0., ripple=0., t=0., scarf=None, spread=0., n=1):
        k = lift + ripple * wave(t, 0, n)
        self.wings(lift=float(np.clip(k * .45, -6, 26)), sway=(rad(side) * .8, 0, 0), open_=float(np.clip(k / 90, 0, .5)))
        return self.sash(-lift * .5, -side)

    def swivel(self, left=(0, 0), right=(0, 0)):
        """Each ear by itself: laid back, and turned out."""
        for s, sg, (back, turn) in (('L', 1, left), ('R', -1, right)):
            self.p.rots['ear' + s] = euler(-back, 0, sg * turn)
            self.p._one('ear' + s)
        return self


def by_way(u, a, b, c):
    """From one direction to another by way of a third, for two that are nearly against each other."""
    return lerp(lerp(A(*a), A(*b), min(1, 2 * u)), lerp(A(*b), A(*c), max(0, 2 * u - 1)), min(1, max(0, 2 * u - .5)))


def as_the_fox():
    """The fox's clips, on these bones."""
    keep = sys.modules.get('fox_shape')
    sys.modules['fox_shape'] = F
    try:
        spec = importlib.util.spec_from_file_location('fox_moves_on_a_bat', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fox_moves.py'))
        moves = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(moves)
    finally:
        sys.modules.pop('fox_shape')
        if keep is not None:
            sys.modules['fox_shape'] = keep
    moves.Actor = Bat
    return moves


FOX = as_the_fox()
CLIPS, clip = FOX.CLIPS, FOX.clip
WALL, CEILING, ROPE_END = FOX.WALL, FOX.CEILING, FOX.ROPE_END



def on_the_wall(name):
    """As the fox climbs, but with his fingers flat to the stone, for they are longer."""
    was = CLIPS[name]['pose']

    def pose(t):
        Bat.out = m(.018)
        try:
            return was(t).curl(.02)
        finally:
            Bat.out = 0.
    CLIPS[name]['pose'] = pose


for name in ('climb', 'climb along', 'cling'):
    on_the_wall(name)


# ---------------------------------------------------------------- on his feet

def idle(t, weight=1., b=0.):
    """His weight on his right leg and that hip out, his feet well apart."""
    a = Bat(at=(m(-.036) * weight, m(.004), m(-.016) + .002 * b), hips=(0, 6 * weight, -3), spine=(1, -4 * weight, 0), chest=(1 - 1.2 * b, -6 * weight, 5), neck=(4, 0, 0), head=(0, 4, 8))
    a.foot('L', m(.200), m(-.020), 0, 0, 26, 8).foot('R', m(.098), m(.014), 0, 0, 12)
    return a


def on_hip(a, s, b=0.):
    return a.hand(s, (m(.196), m(-.062), m(.812) + .002 * b), (1, .55, .12), (-.70, -.45, -.55), (-.3, .6, -.5))


def loose(a, s, fwd=0., out=0., up=0., wrist=.2):
    """An arm that just hangs, a little bent, the hand after it."""
    return a.hand(s, (m(.268) + out, m(-.050) - fwd, m(.705) + up), (.75, .8, -.1), (.02 + wrist * .2, -.22 - wrist * .6 - fwd * .8, -1 + wrist * .5), (-1, -.05, -.2 * wrist))


@clip('stand', 5.2, 26, loops=True)
def stand(t):
    b = wave(t, 0, 2)
    ear = float(keys(t, (0, 0), (.30, 0), (.34, 1), (.52, 1), (.56, 0), (1, 0), loop=True))
    a = idle(t, 1 + .06 * wave(t), b)
    on_hip(a, 'L', b)
    loose(a, 'R', .008 * b, .006, .004 * b, .25)
    a.curl(.45, .35)
    a.level_head((2 + .8 * b, -7, 10 + 3 * wave(t, .1)), .9)
    a.swivel((3, 4 + 24 * ear), (4, 2))
    return a.wings(lift=1.2 * b + 1, open_=.05 + .03 * b).sash(1.5 * b)


@clip('preen', 5.2, 48, near=4)
def preen(t):
    """A stretch, as of somebody who has been waiting since supper: both arms up behind his head, his wings half out and trembling, up on his
    toes; and then all of it let go at once, and a shake of his ears."""
    k = float(keys(t, (0, 0), (.10, -.10), (.34, 1), (.56, 1.04), (.66, -.14), (.76, 0), (1, 0)))
    late = float(keys(t, (0, 0), (.14, 0), (.40, 1), (.58, 1.05), (.72, -.10), (.82, 0), (1, 0)))
    u, v = max(0, k), max(0, late)
    q = v * .8 * math.sin(2 * math.pi * 15 * t)
    a = Bat(at=(m(-.036) * (1 - u), m(.004), m(-.016) + m(.030) * u - m(.03) * max(0, -k)), hips=(-3 * u, 6 * (1 - u), -3), spine=(1 - 5 * u, -4 * (1 - u), 0), chest=(1 - 10 * k, -6 * (1 - u), 5 - 5 * u), neck=(4, 0, 0))
    a.foot('L', lerp(m(.200), m(.130), 0), m(-.020), 0, 0, 26, 8).foot('R', m(.098), m(.014), 0, 0, 12)
    a.level_head((2 - 20 * k, -7 + 7 * u, 10 - 10 * u), .9)
    for s, at, d, pm in (('L', (.196, -.062, .812), (-.70, -.45, -.55), (-.3, .6, -.5)), ('R', (.268, -.050, .705), (.07, -.37, -.87), (-1, -.05, -.05))):
        # Out to the side and up, not through his head.
        x = A(*(m(w) for w in at))
        to = A(m(.255), m(.02), m(1.43 + (.03 if s == 'L' else 0)))
        side = A(m(.42), m(-.14), m(1.04))
        w = lerp(lerp(x, side, u), lerp(side, to, u), u)
        a.hand(s, w, (1, .5, -.2), by_way(u, d, (.25, -1, .05), (-.35, .1, 1)), by_way(u, pm, (-.8, -.2, -.6), (-.2, -1, 0)))
    a.curl(.45 - .2 * u, .35 - .1 * u)
    shake = math.sin(min(1, max(0, (t - .72) / .16)) * math.pi) * math.sin(2 * math.pi * 24 * t)
    a.swivel((3 + 22 * v, 4 + 26 * shake), (4 + 22 * v, 2 + 26 * shake))
    return a.wings(spread=.78 * v, beat=22 * v + q, late=30 * v + 2 * q, lift=1 + 5 * max(0, -late), open_=.05).sash(4 * k)


@clip('walk', .90 / 1.35, 24, loops=True, goes=.90)
def walk(t):
    """From the shoulders, which roll; his arms swing as if they were somebody else's, and his head nods a little to a tune."""
    front, back, duty = .205, .270, .58
    c = cos(t)
    a = Bat(at=(.026 * wave(t, -.03), m(.004), -.034 - .016 * cos(t, .04, 2)), hips=(3, -5.5 * wave(t, -.02), -10 * c), spine=(4, 6 * wave(t, 0), 6 * c), chest=(5, 5 * wave(t, .03), 13 * c), neck=(2, 0, 0))
    for side, ph in (('L', t), ('R', t + .5)):
        y, z, q = step(ph, front, back, duty, .078, 16, 46)
        a.foot(side, .050, y, z, q, 12)
    a.level_head((4 + 3 * cos(t, .16, 2), 4 * wave(t, .1), -2 * cos(t, .1)), .9)
    k = lambda late: cos(t, late)
    loose(a, 'L', -.135 * k(.05), .012, .020 + .020 * abs(k(.05)) - .012 * k(.05), .42 - .36 * k(.17))
    loose(a, 'R', .135 * k(.05), .012, .020 + .020 * abs(k(.05)) + .012 * k(.05), .42 + .36 * k(.17))
    a.curl(.30)
    a.swivel((8 + 4 * cos(t, .24, 2), 4), (8 + 4 * cos(t, .30, 2), 4))
    return a.wings(lift=7 + 3 * cos(t, .22, 2), sway=(.075 * wave(t, .16), 0, 0), open_=.10 + .04 * cos(t, .3, 2)).sash(-7 * cos(t, .1), 3 * wave(t, .2))


@clip('crouch', 5.0, 30, loops=True)
def crouch(t):
    """The shadow on a ledge: folded right down, his knees by his ears and his hands between his feet, and only his head going round."""
    b = wave(t, 0, 2)
    y = float(keys(t, (0, -18), (.34, -18), (.46, 22), (.80, 22), (.92, -18), (1, -18)))
    l = float(keys(t, (0, 0), (.20, 0), (.25, 1), (.50, 1), (.56, 0), (1, 0), loop=True))
    a = Bat(at=(0, m(.125), m(-.490) + .002 * b), hips=(30, 0, 0), spine=(8, 0, 0), chest=(6 - b, 0, y * .15), neck=(-8, 0, 0))
    a.foot('L', m(.205), m(-.030), 0, 0, 24, 34).foot('R', m(.205), m(-.010), 0, 0, 24, 34)
    a.level_head((4 + .8 * b, -5, y), .95)
    for s in 'LR':
        a.hand(s, (m(.082), m(-.255), m(.078)), (.9, .55, .2), (.12, -1, -.28), (0, .28, -1), of='world')
    a.curl(.10)
    a.swivel((12 - 12 * l, 4 + 28 * l), (2 + 12 * l, 26 * (1 - l) - 4))
    return a.wings(lift=2 + b, open_=.16).sash(-32)


SEAT, RAIL = .455, (-.262, .858)       # the chair at the tavern (src/tavern/chair.ts): how high its seat is, and where its back's top rail is, in metres


@clip('astride', 14.0, 112, loops=True, marks={'yawns': 10.4}, near=5)
def astride(t):
    """On a chair turned back to front, his arms folded along its back. Now and then he lifts a finger to something on the plan; tips the chair
    up on two legs, and lets it down; and yawns. The chair goes with his root."""
    b = wave(t, 0, 4)
    point = float(keys(t, (0, 0), (.16, 0), (.215, 1), (.315, 1), (.37, 0), (1, 0)))
    tap = max(0, math.sin(2 * math.pi * (t - .23) / .028)) * (1 if .23 < t < .30 else 0)
    tip = float(keys(t, (0, 0), (.42, 0), (.49, 1), (.60, .86), (.655, -.04), (.675, 0), (1, 0)))
    yawn = float(keys(t, (0, 0), (.735, 0), (.775, 1), (.815, 1), (.87, 0), (1, 0)))
    # Up on the two legs that are nearest the table.
    lean = 9.5 * tip
    foot, hip = A(0, m(RAIL[0] + .01), 0), F.RIG.at('root')
    seat = A(0, m(.02), m(SEAT + .095))
    at = foot + rx(lean) @ (seat - foot) - hip
    a = Bat(at=at, whole=(lean, 0, 0), hips=(17 - 12 * yawn, 0, 0), spine=(10 - 7 * yawn + 2 * point, 0, -3 * point), chest=(9 + b * .8 - 12 * yawn, 0, -5 * point), neck=(-14 + 4 * yawn, 0, 0), head=(-14 - lean * .7, 0, 0))
    for s, sg, y in (('L', 1, -.030), ('R', -1, -.070)):
        a.foot(s, m(.315), m(y), 0, 20 * tip, 28, 52)
    chair = lambda x, y, z: foot + rx(lean) @ (A(m(x), m(y), m(z)) - foot)
    up = .012 + .004 * b
    # The left forearm lies along the rail, and the right one over it; the hands hang over the ends of it.
    l = chair(.105, RAIL[0] - .035, RAIL[1] + .030 + up)
    l[0] *= -1
    a.hand('L', l + A(0, 0, .06 * yawn), (1, .1, -.25), (-1, -.22, -.12), (0, .25, -1), of='world')
    r = chair(.120, RAIL[0] - .040, RAIL[1] + .078 + up)
    r[0] *= -1
    out = A(m(.075), m(-.600), m(.880 - .022 * tap))
    a.hand('R', lerp(r, out, point) + A(0, 0, .05 * yawn), (1, .1, -.25), by_way(point, (-1, -.22, -.12), (-.6, -1, -.1), (-.10, -1, -.30)), (0, .25, -1), of='world')
    a.curl(.30, .25 + .45 * point)
    ear = float(keys(t, (0, 0), (.10, 0), (.115, 1), (.15, 1), (.165, 0), (.68, 0), (.695, 1), (.73, 0), (1, 0)))
    a.swivel((6 + 16 * yawn, 4 + 26 * ear), (6 + 16 * yawn, 4))
    return a.wings(lift=5 - 6 * tip + b, open_=.08).sash(-34)


# ---------------------------------------------------------------- on his wings

def aloft(t, pitch=70., rise=0.):
    """Level on the air, his legs out behind him, one a little lower than the other, and his middle 0.7 m over his place, as the games have it."""
    a = Bat(at=(0, m(.16), m(-.13) + rise), hips=(pitch, 0, 0), spine=(-6, 0, 0), chest=(-8, 0, 0), neck=(-18, 0, 0))
    a.level_head((-2, 0, 0), .95)
    trail(a)
    return a


def trail(a, aside=0., kick=0.):
    R, o = a.p.solved['hips']
    for s, sg, low in (('L', 1, 0), ('R', -1, .05)):
        a.leg(s, o + R @ A(sg * m(.125) + aside, m(-.035 - low) + kick * sg, m(-.585 + low)), R @ A(sg * .25, -1, 0), R @ euler(58, 0, sg * 6))


def gliding(t, bank=0.):
    """Held out to their tips, and as still as he can keep them. `bank` drops the wing on that side and lifts the other, and his head goes round
    to where he is going; the body's own lean is left to whoever flies him."""
    b, v = wave(t), wave(t, .2, 3)
    a = aloft(t, 72 + 1.2 * b, .006 * b)
    for s, sg in (('L', 1), ('R', -1)):
        low = bank * sg
        a.wing(s, 1, 12 - 16 * low + 1.5 * b, 5 - 26 * low + 2 * v, sweep=6 * max(0, low))
        # His hands feel the air before him.
        a.hand(s, (m(.275 - .03 * low), m(-.150 + .02 * b), m(1.255 + .04 * low)), (.9, .2, -.5), (.18, -.25, 1), (0, -1, -.25))
    a.curl(.08)
    a.level_head((-3 + 3 * abs(bank), -12 * bank, 22 * bank), .95)
    trail(a, -.05 * bank, .012 * v)
    return a.swivel((24 + 8 * bank, -4), (24 - 8 * bank, -4)).sash(68 + 5 * v)


clip('glide', 3.2, 32, loops=True, near=3)(gliding)
clip('bank left', 3.2, 32, loops=True, near=3)(lambda t: gliding(t, 1))
clip('bank right', 3.2, 32, loops=True, near=3)(lambda t: gliding(t, -1))


@clip('fly', .62, 24, loops=True)
def fly(t):
    """All the way up and all the way down; the tips are behind, and he goes up as they come down."""
    beat, late = wave(t), wave(t, .13)
    a = aloft(t, 66 - 4 * cos(t), .040 * wave(t, -.10))
    a.wings(spread=1 - .16 * max(0, -wave(t, .25)), beat=10 + 40 * beat, late=6 + 58 * late, sweep=8 * max(0, late))
    for s in 'LR':
        a.hand(s, (m(.265), m(-.165 - .02 * beat), m(1.20)), (.9, .2, -.5), (.15, -.3, 1), (0, -1, -.25))
    a.curl(.2)
    trail(a, 0, .02 * wave(t, .2))
    return a.swivel((28, -4), (28, -4)).sash(64 + 8 * late)


# ---------------------------------------------------------------- off the ground

@clip('jump', .42, 18)
def jump(t):
    """One great beat: his wings are up already, and come down as he goes up."""
    down = float(keys(t, (0, 0), (.10, 0), (.62, 1), (1, .55)))
    out = ease(t / .22)
    tuck = ease((t - .30) / .70)
    a = Bat(at=(0, 0, .015), hips=(8 + 14 * tuck, 0, 0), spine=(-2 + 5 * tuck, 0, 0), chest=(-6 + 8 * tuck, 0, 0), neck=(-4, 0, 0))
    a.foot('L', .070, lerp(.10, -.10, tuck), lerp(-.01, .20, tuck), lerp(60, 30, tuck), 8).foot('R', .070, lerp(.15, .12, tuck), lerp(-.01, .12, tuck), lerp(64, 54, tuck), 8)
    a.level_head((-12 + 8 * tuck, 0, 0), .85)
    for s in 'LR':
        a.hand(s, (m(.300), m(-.10), m(.80 + .10 * down)), (.8, .6, -.3), (.35, -.5, -.6 + .4 * down), (-.4, -.2, -.8))
    a.curl(.2)
    a.swivel((26 * (1 - tuck) + 6, 4), (26 * (1 - tuck) + 6, 4))
    return a.wings(spread=.55 + .45 * out, beat=52 - 92 * down, late=66 - 118 * float(keys(t, (0, 0), (.20, 0), (.74, 1), (1, .7)))).sash(-20 + 34 * tuck)


@clip('fall', 2.8, 16, loops=True, near=3)
def fall(t):
    """He does not fall. He lies on the air with everything he has, tips a little to one side and then to the other, and is happy."""
    w, v, b = wave(t), wave(t, .18), wave(t, .1, 2)
    a = Bat(at=(m(.030) * w, m(.10), m(-.02) + .010 * b), hips=(48 + 2 * b, 8 * w, 0), spine=(-5, 2 * w, 0), chest=(-8 - 2 * b, 2 * w, 0), neck=(-14, 0, 0))
    a.level_head((-2, 5 * v, 8 * v), .95)
    trail(a, 0, .02 * v)
    for s, sg in (('L', 1), ('R', -1)):
        a.wing(s, 1, 20 + 4 * b - 6 * sg * w, 14 + 7 * wave(t, .22, 2) - 8 * sg * w)
        a.hand(s, (m(.360), m(-.120), m(1.10 + .02 * b)), (.6, .6, -.6), (.8, -.4, .4), (0, -.8, -.6))
    a.curl(0)
    return a.swivel((24 + 4 * b, -6), (24 - 4 * b, -6)).sash(44 + 6 * v)


@clip('land', .70, 24)
def land(t):
    """Right down over his knees with one hand to the floor, his wings closing after him; and up out of it."""
    k = float(keys(t, (0, .35), (.20, 1), (.38, .94), (1, 0)))
    open_ = 1 - ease(t / .55)
    end = ease((t - .45) / .55)
    a = Bat(at=(m(-.036) * end, m(.05) * k + m(.004) * end, m(-.34) * k - m(.016)), hips=(26 * k, 6 * end, -3 * end), spine=(10 * k + end, -4 * end, 0), chest=(8 * k + end, -6 * end, 5 * end), neck=(4 - 10 * k, 0, 0))
    a.foot('L', lerp(m(.13), m(.200), end), m(-.05), 0, 0, 24, 8 + 26 * k).foot('R', m(.12), m(.05) - m(.036) * end, 0, 22 * k, 14, 24 * k)
    a.level_head((10 * k * (1 - t), -7 * end, 10 * end), .9)
    floor = A(m(.12), m(-.34), m(.16))
    for s, to in (('L', a.spot('L', (m(.196), m(-.062), m(.812)))), ('R', a.spot('R', (m(.268), m(-.050), m(.705))))):
        reach = a.spot(s, (m(.33), m(-.16), m(.86)))
        low = lerp(reach, floor, 1 if s == 'R' else .12)
        at = lerp(low, to, ease((t - .30) / .70))
        at = lerp(reach, at, ease(t / .18))
        q = ease((t - .30) / .70)
        d, pm = ((-.70, -.45, -.55), (-.3, .6, -.5)) if s == 'L' else ((.07, -.37, -.87), (-1, -.05, -.05))
        a.hand(s, at, (1, .55, .1), lerp(A(.35, -.7, -.5), a.way(s, d), q), lerp(A(0, -.2, -1), a.way(s, pm), q), of='world')
    a.curl(.1 + .35 * end)
    a.swivel((20 * k - 10 * open_, 4), (20 * k - 10 * open_, 4))
    return a.wings(spread=.92 * open_ ** 1.2, beat=30 * open_, late=48 * open_, lift=16 * k * (1 - open_), open_=.25 * k).sash(-14 * k)


# ---------------------------------------------------------------- at home

HANG = .56


def under(t, going, drawn=.10):
    """By his feet, his arms folded, the right way up as far as he is concerned. He walks along a ceiling as others walk on floors.
    drawn: metres his knees are drawn up by, as he waits there."""
    duty = .62
    reach = m(HANG) * duty / 2 * going
    swing = wave(t, .20) * going
    hip = F.RIG.at('hips')[2]
    a = Bat(at=(.012 * wave(t, -.02) * going, .02 * going + m(drawn * .55), CEILING - hip * 2 + .022 + m(drawn) + .008 * cos(t, .1, 2) * going), whole=(-3 * going, 180, 0), hips=(3 * going, 4 * swing, 0), spine=(-2, 3 * swing, 0), chest=(-2, 2 * swing, 0), neck=(4, 0, 0), head=(-8, -4 * swing, 0))
    a.hand('L', (m(-.030), m(-.175), m(.985) + .006 * swing), (1, .1, -.7), (-1, -.05, .22), (0, 1, .2))
    a.hand('R', (m(-.045), m(-.215), m(.955) + .006 * swing), (1, .1, -.7), (-1, -.05, .30), (0, 1, .2))
    a.curl(.35)
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        sg = 1 if q == 'L' else -1
        up = lifted(u, duty) * going
        a.leg(q, (-sg * m(.095 + drawn * .22), -reach * hold(u, duty), CEILING - F.SOLE[2][2] - .050 * up), (-sg * drawn * 2.2, -1, 0), a.p.turn @ euler(26 * up, 0, 0))
    a.swivel((-4, 6), (-4, 6))
    return a.wings(sway=(-.05, -.03, 0), lift=3 * abs(swing)).sash(0, 180)


clip('hang along', HANG / .6, 24, loops=True, goes=HANG)(lambda t: under(t, 1))


@clip('hang', 4.6, 24, loops=True)
def hang(t):
    """Quite still, but for his ears, and one slow look round."""
    a = under(0, 0, .30)
    y = float(keys(t, (0, 0), (.42, 0), (.52, 34), (.66, 34), (.76, 0), (1, 0), loop=True))
    p = a.p
    p.rots['head'] = p.rots['head'] @ euler(0, 0, y)
    p._one('head')
    p._below('head')
    return a.swivel((-4, 6 + 30 * float(keys(t, (0, 0), (.36, 0), (.42, 1), (.60, 1), (.68, 0), (1, 0), loop=True))), (-4, 6 + 30 * float(keys(t, (0, 0), (.1, 0), (.15, 1), (.25, 1), (.3, 0), (1, 0), loop=True))))


# ---------------------------------------------------------------- with something in his feet

def holds(a, swing=0., aside=0., open_=0., draw=0.):
    """His legs down under him, and both feet round the one thing. swing: how far they go behind, and aside: to his left;
    open_: the feet let go; draw: 0 to 1, how much the weight pulls them out."""
    o = a.p.solved['hips'][1]
    for s, sg in (('L', 1), ('R', -1)):
        a.leg(s, o + A(sg * m(.050 + .06 * open_) + aside, m(.02) + swing, m(-.50 - .06 * draw)), (sg * .5, -1, 0), euler(18 - 40 * open_, sg * (14 - 40 * open_), 0))
    return a


@clip('fly laden', .72, 24, loops=True, near=3)
def fly_laden(t):
    """It is heavier than it looks, and so is every beat: deeper, slower, and the thing drags his feet down after each."""
    beat, late = wave(t), wave(t, .13)
    a = aloft(t, 48 - 8 * cos(t), .060 * wave(t, -.10))
    holds(a, .035 * wave(t, .30), 0, 0, .5 + .5 * wave(t, .05))
    a.wings(spread=1 - .18 * max(0, -wave(t, .25)), beat=14 + 46 * beat, late=8 + 66 * late, sweep=8 * max(0, late))
    for s in 'LR':
        a.hand(s, (m(.290), m(-.14 - .02 * beat), m(1.10)), (.9, .3, -.5), (.3, -.5, .8), (0, -1, -.4))
    a.curl(.5)
    a.level_head((8 + 3 * late, 0, 0), .95)
    return a.swivel((26, -4), (26, -4)).sash(46 + 8 * late)


def gliding_laden(t, bank=0.):
    """As he glides, but lower behind, and with what he holds swinging under him."""
    return holds(gliding(t, bank), .020 * wave(t, .1, 2), -.050 * bank + .012 * wave(t, 0, 1), 0, .6)


clip('glide laden', 3.2, 32, loops=True, near=6)(gliding_laden)
clip('bank left laden', 3.2, 32, loops=True, near=6)(lambda t: gliding_laden(t, 1))
clip('bank right laden', 3.2, 32, loops=True, near=6)(lambda t: gliding_laden(t, -1))


@clip('let go', .70, 24, marks={'gone': .22}, near=3)
def let_go(t):
    """A look down; the feet open; and up he goes without the weight, his legs coming in behind him."""
    def loosed(rise, legs, look, lift):
        def make(_):
            a = holds(aloft(0, 70 - 40 * rise, rise), 0, 0, legs, 0)
            a.wings(spread=1, beat=12 + 22 * lift, late=5 + 34 * lift)
            for s in 'LR':
                a.hand(s, (m(.275), m(-.150), m(1.22)), (.9, .2, -.5), (.2, -.3, .9), (0, -1, -.25))
            a.level_head((look, 0, 0), .95).curl(.05)
            return a.swivel((26, -4), (26, -4)).sash(66)
        return make
    return through(t, F.RIG, (0, gliding_laden(0)), (.20, loosed(-.02, 0, 26, .2)), (.32, loosed(.02, 1, 26, -.5)), (.62, loosed(.09, .6, 4, -.2)), (1, gliding(0)))


# ---------------------------------------------------------------- with another of them

def _dress(a, t, glad, wag, bars=False):
    # His ears say what others say with a tail.
    q = wag * .2 * wave(t, 0, 4)
    a.swivel((4 - 8 * glad, 4 + q), (4 - 8 * glad, 4 - q))
    return a.wings(lift=2 + 3 * max(0, glad), open_=.05).sash(0)


def _hung(a, t, kick):
    a.swivel((30 + 8 * kick, 10), (30 + 8 * kick, 10))
    return a.wings(sway=(-.04, .05 * kick, 0)).sash(4 * kick)


friends.add(clip, friends.Kin(F, lambda **k: Bat(F, **k), _dress, wide=.105, snout=(0, -.302, 1.257), girth=.14, arm=.425, yaw=14, squat=.34, held=.86, curls=1.4, hung=_hung), stand)


@clip('bow', 1.8, 48, near=5)
def bow(t):
    """For whoever he is too shy to hug, though not to have fetched: one wing swept right out, a hand across his middle, down
    he goes, and one eye up to see how that was taken."""
    k = float(keys(t, (0, 0), (.14, -.10), (.38, 1), (.70, 1), (.92, 0), (1, 0)))
    up = float(keys(t, (0, 0), (.24, 1), (.72, 1), (.92, 0), (1, 0)))
    peek = float(keys(t, (0, 0), (.44, 0), (.52, 1), (.64, 1), (.72, 0), (1, 0)))
    d, u = max(0, k), max(0, min(1, up))
    a = Bat(at=(m(-.036), m(.004 + .10 * d), m(-.016 - .07 * d)), hips=(38 * k, 6 * (1 - d), -3), spine=(1 + 8 * k, -4 * (1 - d), 0), chest=(1 + 12 * k, -6 * (1 - d), 5 - 5 * d), neck=(4, 0, 0))
    a.foot('L', m(.200), m(-.020 - .10 * d), 0, 0, 26, 8).foot('R', m(.098), m(.014 + .06 * d), 0, 16 * d, 12, 18 * d)
    a.level_head((2 + 32 * k - 26 * peek, -7, 10 + 10 * peek), .9)
    a.hand('L', lerp(A(m(.196), m(-.062), m(.812)), A(m(.46), m(-.05), m(1.02)), u), (1, .6, -.1), by_way(u, (-.70, -.45, -.55), (.1, -1, -.1), (1, -.1, .15)), by_way(u, (-.3, .6, -.5), (-.9, 0, .2), (0, -.8, .6)))
    a.hand('R', lerp(A(m(.268), m(-.050), m(.705)), A(m(-.02), m(-.190), m(.93)), u), (1, .3, -.5), lerp(A(.07, -.37, -.87), A(-1, -.1, .1), u), lerp(A(-1, -.05, -.05), A(-.1, 1, 0), u))
    a.curl(.45 - .35 * u, .35)
    a.swivel((2 + 14 * d, 4), (4 + 14 * d, -2 + 26 * peek))
    a.wing('L', .86 * u, 16 * u, 10 * u, open_=.05).wing('R', open_=.05 + .1 * u, lift=2 + 4 * u)
    return a.sash(-30 * d)


for name in ('out over the sill', 'on to the sill'):       # the fox's alone
    del CLIPS[name]
