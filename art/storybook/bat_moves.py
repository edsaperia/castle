"""How the bat moves: every clip the game plays, each a function of how far through itself it is.

Who it is, in movement. Off the ground it is the most graceful of them, and on it the least: it waddles, toes in, with its hem in
the way, and hopes nobody noticed. So it stands still whenever it can, in a pose, and holds it until somebody looks. Its cloak is
its wings: it wraps itself in them, hides behind one of them, and is carried by both. Its ears turn separately, before its head.

A clip that covers ground says how much in `goes` (metres in one time through), and the game plays it at the pace of the
ground, so that the feet stay where they are put. `loops` goes round.
"""
import math
import friends
import numpy as np
import bat_shape as F
from acting import Actor, Taking, through, ease, hold, keys, lifted, repertoire, step, wave
from crewkit import A, euler, lerp, turn_to, unit

CLIPS, clip = repertoire()
m = lambda metres: metres / F.SCALE

HIP, SHOULDER = F.RIG.at('hips')[2], F.RIG.at('armL')[2]
WALL = -m(.25)                       # the wall's face, before it
CEILING = m(1.85)
ROPE_END = m(1.65)
GRIP = m(1.78)                       # where the game has it hold the rope
cos = lambda t, late=0., n=1: math.cos(2 * math.pi * (t * n - late))


class Bat(Actor):
    def lay(self, b, way):
        """A length of a rib along `way`, turned there from how it hangs on its body, whichever way up that is."""
        R = self.p.solved['chest'][0]
        self.p._one(b, turn_to(R @ A(0, 0, -1), unit(way)) @ R)

    def rib(self, s, i, d, bend=(0, 0, 0)):
        """One rib of a wing along d in the world, its outer half bent on towards `bend`."""
        d = unit(A(*d))
        e = unit(d + A(*bend))
        for b, way in ((f'rib{i}{s}', d), (f'web{i}{s}', e)):
            self.lay(b, way)
        return self

    def off_floor(self, least=.012):
        """Any rib that would go through the floor lies along it."""
        for s in 'LR':
            for i in range(5):
                for b in ('rib', 'web'):
                    R, o = self.p.solved[f'{b}{i}{s}']
                    d, long = R @ A(0, 0, -1), F.RIB_LONG[i] * .5
                    low = (least + (.03 if b == 'rib' else 0) - o[2]) / long
                    if d[2] < low and low < .9:
                        flat = unit(d * A(1, 1, 0) + A(0, 1e-3, 0)) * math.sqrt(max(0, 1 - low * low))
                        self.lay(f'{b}{i}{s}', flat + A(0, 0, low))
        return self

    def cloak(self, left=.3, right=None, sway=(0, 0, 0), hem=.075, full=1., billow=.075, start=(-3, -3)):
        """Both wings let down round it, each open in front by 0 (to its middle) to 1 (to its side). sway: how far the hem is swung.
        The hem is kept off the ground: the lower it is, the wider the cloak lies."""
        p = self.p
        R = p.turn
        o = p.solved['hips'][1]
        up = R @ A(0, 0, 1)
        base = o - up * ((o @ up) - (hem if up[2] > 0 else -(CEILING - hem)))
        for s, open_, first in (('L', left, start[0]), ('R', left if right is None else right, start[1])):
            sg = 1 if s == 'L' else -1
            for i in range(5):
                a = math.radians(first + i / 4 * (175 - first - 92 * open_))
                out = R @ A(sg * math.sin(a), math.cos(a), 0)
                top, long = p.solved[f'rib{i}{s}'][1], F.RIB_LONG[i]
                k = .30 * full
                for _ in range(140):
                    end = base + out * k + A(*sway)
                    if np.linalg.norm(end - top) >= long:
                        break
                    k += .0025
                # Its upper half bows out over the round of its back, and its lower half comes in again to the hem.
                mid = lerp(top, end, .5) + out * billow
                self.lay(f'rib{i}{s}', mid - top)
                self.lay(f'web{i}{s}', end - mid)
        return self

    def fan(self, s, *ways, bend=(0, 0, .0), of='chest'):
        """A wing held out: which way each of its five ribs points, from its back edge to its front one, as its chest has it."""
        sg = 1 if s == 'L' else -1
        R = self.p.solved[of][0]
        for i, d in enumerate(ways):
            self.rib(s, i, R @ A(sg * d[0], d[1], d[2]), R @ A(sg * bend[0], bend[1], bend[2]))
        return self

    def swivel(self, left=(0, 0), right=(0, 0), tip=0.):
        """Each ear by itself: laid back, and turned out."""
        self.ears(0, 0)
        for s, sg, (back, turn) in (('L', 1, left), ('R', -1, right)):
            self.p.rots['ear' + s] = euler(-back, 0, sg * turn)
            self.p.rots['tip' + s] = euler(tip, 0, 0)
            self.p._one('ear' + s)
            self.p._below('ear' + s)
        return self


SPREAD = ((.10, .55, -.95), (.55, .50, -.85), (.85, .42, -.45), (1, .30, .02), (.92, .10, .55))


def body(at=(0, 0, 0), hips=(0, 0, 0), chest=(0, 0, 0), spine=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), whole=(0, 0, 0)):
    return Bat(F, at=at, whole=whole, hips=hips, spine=spine, chest=chest, neck=neck, head=head)


CLASP = {'L': (.085, -.205, .565), 'R': (.085, -.205, .565)}


def clasped(a, s, out=0., fwd=0., up=0.):
    """A paw at its clasp, under its chin, with the wing hanging from it."""
    x, y, z = CLASP[s]
    return a.hand(s, (x + out, y - fwd, z + up), (1, .15, -.6), (-.65, -.45, .35), (-.3, .8, .1))


def feet(a, l=(.075, -.020), r=(.075, .015), yaw=-14):
    return a.foot('L', l[0], l[1], 0, 0, yaw).foot('R', r[0], r[1], 0, 0, yaw)


# ---------------------------------------------------------------- on its feet

@clip('stand', 5.2, 20, loops=True)
def stand(t):
    """A pose: weight back, chin up, one wing swept aside from the lining, a paw at the clasp. It breathes as little as it can."""
    b = wave(t)
    a = body(at=(.006, .006, -.008), hips=(-3, 4, 4), spine=(-1, -3, 0), chest=(-6 - b, -2, -1), neck=(2, 0, 0), head=(-5 + .6 * b, 7, -12))
    feet(a, (.100, -.050), (.070, .020), 14)
    clasped(a, 'R', up=.004 * b)
    a.hand('L', (.270, -.120, .500 + .006 * b), (.5, .7, -.6), (.65, -.6, .30), (0, -.4, 1))
    a.curl(.15, .5)
    ear = float(keys(t, (0, 0), (.30, 0), (.34, 1), (.52, 1), (.56, 0), (1, 0), loop=True))
    a.swivel((2, 4 + 26 * ear), (4, -2))
    return a.cloak(.80, .10, sway=(.030, .02 + .006 * b, 0))


@clip('look', 3.6, 42)
def look(t):
    """An ear goes first, by itself; then the other; and only then, slowly, the head, over the edge of its collar."""
    left = float(keys(t, (0, 0), (.05, 1), (.42, 1), (.50, -.35), (.80, -.35), (.92, 0), (1, 0)))
    right = float(keys(t, (0, 0), (.08, 0), (.14, -.4), (.42, -.4), (.47, 1), (.82, 1), (.94, 0), (1, 0)))
    y = float(keys(t, (0, -12), (.12, -12), (.30, 50), (.46, 50), (.68, -52), (.84, -52), (1, -12)))
    wrap = float(keys(t, (0, 0), (.18, 1), (.86, 1), (1, 0)))
    a = body(at=(.014 * (1 - wrap), .006, -.008), hips=(-3, 4 * (1 - wrap), 4 * (1 - wrap)), spine=(-1, -3 * (1 - wrap), 1), chest=(-6 + 5 * wrap, -3 * (1 - wrap), 3 + (y + 12 * (1 - wrap)) * .10), neck=(2, 0, 0), head=(-5 + 4 * wrap, 7 * (1 - wrap), y))
    feet(a, (.100, -.050), (.070, .020), 14)
    clasped(a, 'R', up=.03 * wrap)
    at = lerp(A(.270, -.120, .500), A(.085, -.205, .600), wrap)
    a.hand('L', at, (.8, .4, -.6), lerp(A(.65, -.6, .30), A(-.65, -.45, .35), wrap), lerp(A(0, -.4, 1), A(-.3, .8, .1), wrap))
    a.curl(.15 + .35 * wrap, .5)
    a.swivel((2, 4 + 48 * left), (4, -2 + 48 * right))
    return a.cloak(.80 - .75 * wrap, .10 - .05 * wrap, sway=(.030 * (1 - wrap), .02, 0))


@clip('preen', 5.4, 48)
def preen(t):
    """It makes an entrance. The wing sweeps out and up, the chin goes after it, and there it stays; one eye goes round to
    see whether anybody is looking; nobody is; the wing comes in with a snap."""
    up = float(keys(t, (0, 0), (.06, -.18), (.20, 1.06), (.25, 1), (.80, 1), (.875, -.08), (.93, 0), (1, 0)))
    peek = float(keys(t, (0, 0), (.44, 0), (.50, 1), (.60, 1), (.66, 0), (1, 0)))
    sigh = float(keys(t, (0, 0), (.72, 0), (.80, 1), (.92, .5), (1, 0)))
    u = max(0, up)
    b = wave(t, 0, 2) * u
    a = body(at=(.014 - .035 * u, .006, -.008 + .006 * u - .012 * sigh), hips=(-3, 4 - 8 * u, 4), spine=(-1 - 2 * u + 5 * sigh, -3, 1), chest=(-6 - 7 * u + 9 * sigh - .6 * b, -3 + 3 * u, 3 - 6 * u), neck=(2, 0, 0),
             head=(-5 - 8 * u + 7 * peek + 9 * sigh, 7 - 10 * u, -12 + 32 * u - 50 * peek))
    feet(a, (.100 + .035 * u, -.050 - .03 * u), (.070, .020), 14)
    clasped(a, 'R', up=.01)
    a.hand('L', lerp(A(.270, -.120, .500), A(.400, -.060, .800 + .008 * b), up), (.5, .7, -.6), lerp(A(.65, -.6, .30), A(.75, -.25, .60), up), lerp(A(0, -.4, 1), A(0, -1, .1), up))
    a.curl(.15 - .1 * u, .5)
    a.swivel((2 - 6 * u, 4), (4 - 6 * u + 16 * sigh, -2 + 40 * peek), 14 * sigh)
    a.cloak(.80, .10, sway=(.030, .02, 0))
    if u > 0:
        blend(a, 'L', u, *SPREAD)
    return a


def between(a, b, k):
    """A direction `k` of the way from one to another, at one pace however far apart they are."""
    a, b = unit(a), unit(b)
    x = math.acos(max(-1, min(1, float(a @ b))))
    return a if x < 1e-3 else (a * math.sin((1 - k) * x) + b * math.sin(k * x)) / max(math.sin(x), 1e-3)


def blend(a, s, k, *ways, bend=(0, .1, 0)):
    """A wing part of the way from how it hangs to how it is spread."""
    sg = 1 if s == 'L' else -1
    R = a.p.solved['chest'][0]
    for i, d in enumerate(ways):
        out = unit(R @ A(sg * d[0], d[1], d[2]))
        # Both lengths of a rib, each from where it is now.
        was = [a.p.solved[f'{b}{i}{s}'][0] @ A(0, 0, -1) for b in ('rib', 'web')]
        for b, now, to in zip(('rib', 'web'), was, (out, unit(out + R @ A(sg * bend[0], bend[1], bend[2])))):
            a.lay(f'{b}{i}{s}', between(now, to, k))
    return a


def waddle(t, reach, duty, lift, drop, bounce, lean, sway, roll, twist, wide, yaw, land, push, tuck=40, held=0.):
    # held: how much it stays over each foot before it goes to the other.
    over = lambda late: (1 + held) * wave(t, late) / math.sqrt(1 + (held * (2 + held)) * wave(t, late) ** 2)
    a = body(at=(sway * over(.02), 0, -drop - bounce * cos(t, .10, 2)), hips=(lean, -roll * over(.02), -twist * cos(t)))
    p = a.p
    p.rots['spine'] = euler(0, -roll * .3 * over(.06), twist * .4 * cos(t))
    p.rots['chest'] = euler(0, roll * .25 * over(.10), twist * .4 * cos(t))
    p.solved = None
    p.solve()
    for side, ph in (('L', t), ('R', t + .5)):
        y, z, q = step(ph, reach * .5, reach * .5, duty, lift, land, push, tuck)
        a.foot(side, wide, y, z, q, yaw)
    return a


WALK, RUN, CREEP = .76, 1.30, .74


@clip('walk', WALK / 1.4, 32, loops=True, goes=WALK)
def walk(t):
    """All side to side: it throws itself from one foot to the other, toes in, hangs there a moment with its cloak filling, and goes over to
    the other. The hem is held out of the way in both paws and the head held high."""
    duty = .38
    a = waddle(t, m(WALK) * duty, duty, .034, .046, -.014, 2, .052, 17, 12, .064, -16, 4, 38, 34, held=.55)
    a.level_head((-7 + 1.5 * cos(t, .15, 2), 5 * wave(t, .06), 0), .85)
    for s, sg in (('L', 1), ('R', -1)):
        clasped(a, s, out=.02, up=.012 * sg * wave(t, .1))
    a.curl(.5)
    a.swivel((6 + 6 * cos(t, .2, 2), 2), (6 + 6 * cos(t, .3, 2), 2), 5 * cos(t, .35, 2))
    return a.cloak(.45, .45, sway=(.075 * wave(t, .14), .035, .02 * cos(t, .30, 2)), hem=.085, full=1.08)


@clip('run', RUN / 3.5, 32, loops=True, goes=RUN)
def run(t):
    """Bad steps that the air keeps taking away from it: the wings beat once for each pair, and between them it is nearly flying."""
    duty = .22
    a = waddle(t, m(RUN) * duty, duty, .024, .040, -.020, 24, .012, 5, 7, .050, -8, 2, 34, 34)
    a.level_head((-3 + 3 * cos(t, .3, 2), 0, 0), .9)
    beat = wave(t, .04)                 # up at 1, down at -1
    late = wave(t, .16)
    for s in 'LR':
        a.hand(s, (.375 - .03 * abs(beat), -.02 - .05 * beat, .640 + .150 * beat), (.4, .7, -.5), (.75, -.35, .35 + .35 * beat), (0, -.7, -.7))
    a.curl(.15)
    for s in 'LR':
        a.fan(s, (.06, .80, -.55), (.42, .80, -.40 + .15 * late), (.70, .70, -.15 + .30 * late), (.92, .50, .12 + .42 * late), (.95, .15, .40 + .48 * late), bend=(-.1, .15, -.40 * late))
    a.swivel((36 + 8 * cos(t, .3, 2), 0), (36 + 8 * cos(t, .36, 2), 0), 8)
    return a


def hiding(a, y=0., look=0.):
    """One wing drawn up before its face, to look over; the other let hang behind."""
    p = a.p
    o = p.solved['chest'][1]
    a.hand('L', (-.060, o[1] - .275 + y, o[2] + .300), (1, -.25, .25), (-1, 0, .1), (0, 1, 0), of='world')
    a.hand('R', (.250, o[1] + .02, o[2] - .02), (.6, .8, 0), (.5, .3, -.8), (0, .3, -1), of='world')
    a.curl(.45, .1)
    return a


def screen(a, sway=0., hem=.075):
    """The cloak as it hangs from those paws: the left wing across its front."""
    a.cloak(.1, .50, sway=(.6 * sway, .05, 0), hem=hem, start=(-3, -58), billow=.19)
    p = a.p
    for i, (x, y) in enumerate(((.20, .24), (.27, .04), (.25, -.17), (.06, -.33), (-.31, -.22))):
        top = p.solved[f'rib{i}L'][1]
        end = p.solved['root'][1] * A(1, 1, 0) + A(x + sway, y, hem)
        while np.linalg.norm(end - top) < F.RIB_LONG[i] * .97:
            end = end + A(x, y, 0) * .06
        # What is behind it goes round its back.
        mid = lerp(top, end, .5) + (unit(A(x, y, 0)) * .11 if i < 2 else 0)
        a.lay(f'rib{i}L', mid - top)
        a.lay(f'web{i}L', end - mid)
    return a


@clip('crouch', 4.6, 28, loops=True)
def crouch(t):
    """Behind its own wing, which hides nothing. The ears stick up over it and go on listening."""
    b = wave(t, 0, 2)
    l = float(keys(t, (0, 0), (.20, 0), (.25, 1), (.50, 1), (.56, 0), (1, 0), loop=True))
    y = float(keys(t, (0, -16), (.34, -16), (.46, 20), (.80, 20), (.92, -16), (1, -16)))
    a = body(at=(0, .020, -.142 + .002 * b), hips=(12, 0, 0), spine=(8, 0, 0), chest=(10, 0, -8), neck=(-6, 0, 0))
    a.foot('L', .100, -.045, 0, 0, 8, 44).foot('R', .095, .035, 0, 20, 8, 44)
    a.level_head((-2 + .6 * b, 5, y), .95)
    hiding(a)
    a.swivel((26 - 22 * l, 30 * l), (4 + 22 * l, 34 * (1 - l) - 8), 8)
    return screen(a)


@clip('creep', CREEP / .9, 24, loops=True, goes=CREEP)
def creep(t):
    """On tiptoe, very tall steps, wing before its face like a villain in a play."""
    duty = .60
    a = waddle(t, m(CREEP) * duty, duty, .072, .066, .014, 10, .030, 8, 8, .056, 2, -6, 40, 34, held=.3)
    a.level_head((-3 + 3 * cos(t, .2, 2), 5 * wave(t, .1), -7), .95)
    hiding(a, .008 * cos(t, .1, 2))
    a.swivel((-2, 22 + 12 * wave(t, .1)), (-2, 22 - 12 * wave(t, .1)))
    return screen(a, .035 * wave(t, .18))


@clip('set off', .42, 18)
def set_off(t):
    """A deep breath, the wings gathered in, and out they go."""
    k = float(keys(t, (0, 0), (.40, 1), (.85, 0), (1, 0)))
    go = ease((t - .42) / .58)
    a = body(at=(0, .030 * k - .02 * go, -.070 * k - .010), hips=(16 * k + 22 * go, 0, 0), chest=(12 * k, 0, 0), neck=(-6 * k - 6 * go, 0, 0))
    a.foot('L', .060, -.060 * go - .02, .02 * go, 0, -6).foot('R', .060, .02 + .070 * go, 0, 34 * go + 8 * k, -6)
    a.level_head((-3, 0, 0), .9)
    for s in 'LR':
        a.hand(s, lerp(A(.085, -.205, .565), A(.375, -.06, .74), go), (.8, .5, -.6), lerp(A(-.35, -.9, .3), A(.75, -.6, .4), go), lerp(A(-.6, .3, -.4), A(0, -.6, -.8), go))
    a.curl(.5 - .35 * go)
    a.swivel((8 + 24 * go, 0), (8 + 24 * go, 0))
    a.cloak(.25 - .2 * k, sway=(0, .03 * go, 0))
    if go > 0:
        for s in 'LR':
            blend(a, s, go, (.06, .80, -.55), (.42, .80, -.35), (.70, .70, .05), (.92, .50, .40), (.95, .15, .70))
    return a.off_floor()


@clip('pull up', .84, 24)
def pull_up(t):
    """It stops as it would on a ledge: wings flung forward against the air, heels in; and then the cloak comes round and it was
    never in a hurry at all."""
    k = float(keys(t, (0, 0), (.24, 1), (.40, .8), (.68, -.10), (1, 0)))
    u = max(0, k)
    a = body(at=(.014 * ease(t), .045 * k + .006, -.040 * u - .008), hips=(-17 * k - 3, 4 * ease(t), 8 * ease(t)), chest=(-7 * k - 6 * ease(t), 0, 7 * ease(t)), neck=(6 * k, 0, 0))
    a.foot('L', .100 - .03 * u, -.050 - .060 * u, 0, -14 * u, 14).foot('R', .070, .020 - .060 * u, 0, -14 * u, 14)
    a.level_head((3 * k - 5 * ease(t), 7 * ease(t), -12 * ease(t)), .9)
    a.hand('L', lerp(A(.270, -.120, .500), A(.340, -.210, .720), u), (.7, .6, -.6), lerp(A(.65, -.6, .30), A(.55, -.45, .7), u), lerp(A(0, -.4, 1), A(0, -1, 0), u))
    a.hand('R', lerp(A(.085, -.205, .565), A(.340, -.210, .720), u), (.7, .6, -.6), lerp(A(-.35, -.9, .3), A(.50, -.7, .5), u), lerp(A(-.7, .1, -.3), A(0, -.6, -.8), u))
    a.curl(.15, .5 - .35 * u)
    a.swivel((-18 * k, 0), (-18 * k, 0), -10 * k)
    late = float(keys(t, (0, 0), (.36, 0), (.58, 1), (1, 0)))
    a.cloak(.80, .10, sway=(.030, -.10 * late + .02, 0))
    if u > 0:
        for s in 'LR':
            blend(a, s, u, (.20, -.05, -1), (.55, -.10, -.80), (.85, -.10, -.35), (.95, -.20, .05), (.85, -.35, .40), bend=(0, -.18, 0))
    return a


def turning(sg):
    def f(t):
        """On the spot, in three small shuffles, with the hem swinging after."""
        head = float(keys(t, (0, 0), (.25, 1), (.75, .8), (1, 0)))
        go = float(keys(t, (0, 0), (.5, 1), (1, 0)))
        lag = float(keys(t, (0, 0), (.30, .4), (.68, 1), (1, 0)))
        a = body(at=(.012 * wave(t, 0, 1.5), 0, -.010 - .010 * go), hips=(0, 6 * wave(t, 0, 1.5), 10 * sg * go), chest=(-4, 0, 9 * sg * go), head=(-3, 3 * sg * head, 26 * sg * head))
        up1, up2 = math.sin(math.pi * min(1, t / .5)), math.sin(math.pi * max(0, (t - .5) / .5))
        first, second = ('L', 'R') if sg > 0 else ('R', 'L')
        a.foot(first, .078, -.01, .030 * up1, 12 * up1, -14 + 14 * up1).foot(second, .078, .0, .030 * up2, 12 * up2, -14)
        for s in 'LR':
            clasped(a, s)
        a.curl(.5)
        ears = [(2, 30 * head), (4, -10 * head)]
        a.swivel(*(ears if sg > 0 else ears[::-1]))
        return a.cloak(.3, sway=(-.07 * sg * lag, .02, 0), full=1 + .15 * lag)
    return f


clip('turn left', .60, 12)(turning(1))
clip('turn right', .60, 12)(turning(-1))


# ---------------------------------------------------------------- off the ground, where it belongs

@clip('jump', .42, 18)
def jump(t):
    """One great beat: the wings are up already, and come down as it goes up."""
    down = float(keys(t, (0, 0), (.10, 0), (.62, 1), (1, .55)))
    tuck = ease((t - .25) / .75)
    a = body(at=(0, 0, .010), hips=(6 + 16 * tuck, 0, 0), chest=(-6 + 8 * tuck, 0, 0), neck=(-4, 0, 0))
    a.foot('L', .055, lerp(.05, .10, tuck), lerp(-.004, .070, tuck), lerp(50, 58, tuck), -6)
    a.foot('R', .055, lerp(.07, .13, tuck), lerp(-.004, .055, tuck), lerp(52, 62, tuck), -6)
    a.level_head((-12 + 8 * tuck, 0, 0), .9)
    for s in 'LR':
        a.hand(s, (.355 + .03 * down, -.03 - .06 * down, .880 - .400 * down), (.4, .7, -.5), (.70, -.3, .85 - 1.1 * down), (0, -.5, -.7))
        a.fan(s, (.08, .60, -.90), (.45, .55, -.75 + .1 * down), (.75, .45, -.20 + .05 * down), (.90, .30, .70 - .75 * down), (.70, .05, 1.05 - 1.0 * down), bend=(-.15, .1, .55 * (1 - 2 * abs(down - .5)) * -1 + .1))
    a.curl(.15)
    a.swivel((26 * (1 - tuck) + 6, 0), (26 * (1 - tuck) + 6, 0), 16 * (1 - tuck))
    return a


@clip('fall', 2.8, 16, loops=True)
def fall(t):
    """It does not fall. It lies on the air with everything it has, tips a little to one side and then to the other, and is happy."""
    w, v = wave(t), wave(t, .18)
    b = wave(t, .1, 2)
    a = body(at=(.030 * w, .04, .130 + .010 * b), hips=(50 + 2 * b, 9 * w, 0), spine=(-6, 2 * w, 0), chest=(-9 - 2 * b, 2 * w, 0), neck=(-14, 0, 0))
    a.level_head((-2, 5 * v, 8 * v), .95)
    for s, sg in (('L', 1), ('R', -1)):
        a.hand(s, (.405, -.06, .665 + .020 * b), (.3, .8, -.3), (.95, -.20, .15), (0, -.4, -1))
        a.fan(s, (.10, .42, -1), (.52, .34, -.92), (.86, .20, -.55), (1, .06, -.02), (.90, .02, .50), bend=(0, .16 + .06 * b, 0))
    for s, sg in (('L', 1), ('R', -1)):
        a.leg(s, a.p.solved['hips'][1] + a.p.solved['hips'][0] @ A(sg * .060, .035 + .010 * sg * v, -.235), (0, -1, -.2), a.p.solved['hips'][0] @ euler(52, 0, 0))
    a.curl(.05)
    a.swivel((26 + 4 * b, -6), (26 - 4 * b, -6), 10 + 4 * b)
    return a


@clip('land', .76, 24)
def land(t):
    """Down on one knee, or nearly, with the wings closing round it like a curtain; and up out of it like the same curtain going up."""
    k = float(keys(t, (0, .4), (.20, 1), (.42, .92), (1, 0)))
    open_ = 1 - ease(t / .58)
    a = body(at=(0, .020 * k, -.110 * k - .008), hips=(24 * k, 0, 0), spine=(8 * k, 0, 0), chest=(12 * k - 4, 0, 0), neck=(-4 * k, 0, 0))
    a.foot('L', .085, -.050 * k - .01, 0, 0, 2, 26 * k).foot('R', .078, .055 * k, 0, 30 * k, 2, 14 * k)
    a.level_head((14 * k - 6 * (1 - k), 0, 0), .85)
    for s in 'LR':
        a.hand(s, lerp(A(.085, -.205, .565), A(.385, -.05, .66), open_), (.8, .5, -.5), lerp(A(-.55, -.65, .35), A(.85, -.55, .2), open_), lerp(A(-.3, .6, -.2), A(0, -.5, -1), open_))
    a.curl(.5 - .35 * open_)
    a.swivel((22 * k - 10 * open_, 0), (22 * k - 10 * open_, 0), 12 * k)
    a.cloak(.25, sway=(0, .02 + .05 * k, 0), full=1 + .35 * open_, billow=.075 + .06 * k)
    if open_ > 0:
        for s in 'LR':
            blend(a, s, open_ ** 1.3, (.10, .55, -.75), (.52, .50, -.60), (.80, .40, -.10), (.92, .25, .45), (.80, .05, .85))
    return a.off_floor()


# ---------------------------------------------------------------- on walls, ceilings and ropes

HIGH = m(.28)         # how much higher than its own feet would have it, so as to be where a taller climber's chest is
UP = .56              # metres climbed in a reach of each paw


def climbing(t, up=0., along=0., still=False):
    """It hates this. Flat against the stone, hooked on by its thumbs, wings hanging out behind like washing; it looks away."""
    duty = .68
    reach, away = m(UP) * duty / 2, m(.44) * duty / 2
    pull, haul = wave(t, .05), cos(t, .10, 2)
    a = body(at=(.026 * pull * up + .032 * along * wave(t, .12, 2), .020 + .008 * haul, .018 * haul * (up + along) + HIGH), hips=(2, 11 * pull * up + 8 * along * haul, 0), spine=(-3, -9 * pull * up - 6 * along * haul, 0),
             chest=(-6, -8 * pull * up - 5 * along * haul, -5 * pull * up), neck=(-3, 0, 12), head=(-6 - 3 * haul, 6 - 4 * pull * up, 52 + 6 * pull))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        off, lift = hold(u, duty), 0 if still else lifted(u, duty)
        sg = 1 if q == 'L' else -1
        a.hand(q, (.235 + sg * along * away * off, WALL + .042 + .050 * lift, .735 + HIGH + up * reach * off + along * .05 * lift), (1, .5, -.5), (.25, 0, 1), (0, -1, 0), of='world')
    for q, ph in (('R', .06), ('L', .56)):
        u = (t + ph) % 1
        off, lift = hold(u, duty), 0 if still else lifted(u, duty)
        sg = 1 if q == 'L' else -1
        a.leg(q, (sg * (.130 + sg * along * away * off * .7), WALL + .100 + .035 * lift, .165 + HIGH + up * reach * off * .62), (sg * 1, -.35, .35), euler(-56, 0, sg * 18))
    a.curl(.15)
    for s, sg in (('L', 1), ('R', -1)):
        f = .10 * pull * sg
        a.fan(s, (.06, .34, -1), (.22, .30, -1), (.42 + f, .26, -1), (.52 + f, .16, -1), (.66 + f, .06, -1), bend=(0, .10 + .05 * haul, 0))
    a.swivel((24, 6), (14 + 10 * haul, 6), 14)
    return a


clip('climb', UP / .7, 24, loops=True, goes=UP)(lambda t: climbing(t, 1))
clip('climb along', .44 / .7, 24, loops=True, goes=.44)(lambda t: climbing(t, 0, 1))


@clip('cling', 3.4, 20, loops=True)
def cling(t):
    a = climbing(.18, .5, 0, True)
    p = a.p
    p.rots['head'] = p.rots['head'] @ euler(1.5 * wave(t), 0, 0)
    a.swivel((24 - 16 * max(0, wave(t)), 6), (14, 6 + 20 * max(0, wave(t, .5))), 12)
    return a


HANG = .46


def under(t, going):
    """At home: by its feet, wrapped up to the chin, the right way up as far as it is concerned. It walks along the ceiling as
    others walk on floors, only better."""
    duty = .62
    reach = m(HANG) * duty / 2 * going
    swing = wave(t, .20) * going
    a = body(at=(.012 * wave(t, -.02) * going, .02 * going, CEILING - HIP * 2 + .010 + .006 * cos(t, .1, 2) * going), whole=(-4 * going, 180, 0), hips=(3 * going, 5 * swing, 0), spine=(-2, 3 * swing, 0), chest=(-4, 2 * swing, 0), neck=(4, 0, 0), head=(-8, -4 * swing, 0))
    for s in 'LR':
        a.hand(s, (.050, -.215, .590 + .01 * swing), (1, .15, -.6), (-.7, -.4, .35), (-.3, .8, .1))
    a.curl(.5)
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        sg = 1 if q == 'L' else -1
        a.leg(q, (-sg * .070, -reach * hold(u, duty), CEILING - .045 - .040 * lifted(u, duty) * going), (0, -1, 0), a.p.turn @ euler(26 * lifted(u, duty) * going, 0, 0))
    a.swivel((-6, 4), (-6, 4), -4)
    # Wrapped as its chest has it, whichever way up that is.
    for s in 'LR':
        a.fan(s, (.12, .40, -1), (.36, .26, -1), (.22, .04, -1), (.10, -.06, -1), (-.22, -.04, -1), bend=(-.55, -.50 if s == 'L' else -.46, 0))
    return a


clip('hang along', HANG / .6, 24, loops=True, goes=HANG)(lambda t: under(t, 1))


@clip('hang', 4.6, 24, loops=True)
def hang(t):
    """Quite still, but for its ears, and one slow look round."""
    a = under(0, 0)
    y = float(keys(t, (0, 0), (.42, 0), (.52, 34), (.66, 34), (.76, 0), (1, 0), loop=True))
    p = a.p
    p.rots['head'] = p.rots['head'] @ euler(0, 0, y)
    p._one('head')
    p._below('head')
    return a.swivel((-6, 4 + 34 * float(keys(t, (0, 0), (.36, 0), (.42, 1), (.60, 1), (.68, 0), (1, 0), loop=True))), (-6, 4 + 34 * float(keys(t, (0, 0), (.1, 0), (.15, 1), (.25, 1), (.3, 0), (1, 0), loop=True))), -4)


ROPE = .56


def roping(t, going, pulled=0.):
    """Paw over paw, elbows out, the cloak in the way and its toes hunting for the rope."""
    duty = .62
    r = m(ROPE) * duty / 2 * going
    p, kick = wave(t, .05) * going, wave(t, .22, 2) * going
    a = body(at=(.008 * p, .180, GRIP - .700), hips=(-4 + 14 * pulled, 11 * wave(t, .16) * going, 0), spine=(1 + 4 * kick, -6 * p, 0), chest=(-6 - 4 * pulled, -7 * p, 6 * p), neck=(-12, 0, 16), head=(-8, 5 + 3 * p, 50))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        lift = lifted(u, duty) * going
        a.hand(q, (.040 + .03 * lift, .012 + .02 * lift, GRIP + (.038 if q == 'L' else -.038) + r * hold(u, duty)), (1, .35, -.35), (-.42, -.95, .30), (-.95, .35, 0), of='world')
    y = .015 + .20 * pulled
    a.leg('L', (.040, y - .012 * kick, GRIP - .790 + .050 * kick + .04 * pulled), (.9, -1, .2), euler(-14 + 60 * pulled, 0, -34))
    a.leg('R', (-.040, y + .014 - .012 * kick, GRIP - .835 + .050 * kick + .01 * pulled), (-.9, -1, .2), euler(-14 + 64 * pulled, 0, 34))
    a.curl(.95)
    back = .30 + 1.5 * pulled
    for s, sg in (('L', 1), ('R', -1)):
        f = .10 * p * sg
        a.fan(s, (.06, back, -1), (.30, back * .9, -1), (.48 + f, back * .8, -1), (.40 + f, back * .7 + .2, -1), (.46 + f, back * .7 + .1, -1), bend=(0, .12 * wave(t, .3), 0))
    a.swivel((16 + 24 * pulled, 6), (10 + 24 * pulled, 6), 10 + 14 * pulled)
    return a


clip('rope', ROPE / 1.2, 24, loops=True, goes=ROPE)(lambda t: roping(t, 1))


@clip('rope still', 3.2, 20, loops=True)
def rope_still(t):
    a = roping(.2, .25)
    return a.swivel((16 + 8 * wave(t), 6), (10, 6 + 14 * max(0, wave(t, .4))), 10)


@clip('rope pulled', .7, 14, loops=True)
def rope_pulled(t):
    a = roping(.15, .2, 1)
    w = wave(t)
    for s, sg in (('L', 1), ('R', -1)):
        a.fan(s, (.10, 1.7, -1), (.50, 1.5 + .2 * w, -1), (.85, 1.3 + .3 * w, -.8), (.80, 1.3, -.6 + .25 * w), (.95, 1.1, -.3 + .3 * w), bend=(0, .1, .35 * wave(t, .2)))
    return a


@clip('over the edge', .55, 24)
def over(t):
    """Up over a ledge, all knees and elbows, and then the cloak is swept back as if it had flown."""
    k = float(keys(t, (0, 0), (.28, 1), (.55, 1), (1, 0)))
    foot = float(keys(t, (0, 0), (.20, .1), (.46, 1), (.66, 1), (1, 0)))
    hang_ = 1 - ease(t / .46)
    round_ = math.sin(math.pi * hang_)
    a = body(at=(0, .025 * k, -.090 * k - .008 + HIGH * hang_), hips=(40 * k, 0, 0), spine=(6 * k, 0, 0), chest=(8 * k - 4, 0, 0), neck=(-8 * k, 0, 0))
    a.foot('L', .080, -.055 * foot + .060 * hang_, .014 * foot + (HIGH - .080) * hang_, 30 * hang_, 0, 26 * k)
    a.foot('R', .072, .085 * k, .014 * math.sin(math.pi * t) + (HIGH - .080) * hang_, 34 * k + 10 * hang_, 0, 16 * k)
    a.level_head((-4 * k, 0, 0), .85)
    kk = max(k, hang_)
    for q in 'LR':
        at = (lerp(.085, .180, kk) + .05 * round_, lerp(-.205, -.210, kk) - .06 * round_, lerp(lerp(.565, .085, k), .735 + HIGH, hang_))
        a.hand(q, at, (1, .6, -.3 + .4 * k), (-.6 * (1 - kk), lerp(-.5, -1, kk), lerp(.4, .1, kk)), (-.3 * (1 - kk), .7 * (1 - kk), -kk), of='world')
    a.curl(.2)
    a.swivel((18 * k, 0), (18 * k, 0), 10 * k)
    back = .25 + .5 * kk
    for s in 'LR':
        a.fan(s, (.06, back, -1), (.35, back, -1), (.55, back, -.9), (.50, back * 1.2, -.9), (.60, back * 1.2, -.9))
    if kk < 1:
        hung = {f'{b}{i}{s}': a.p.solved[f'{b}{i}{s}'][0] @ A(0, 0, -1) for b in ('rib',) for i in range(5) for s in 'LR'}
        a.cloak(.3)
        for s in 'LR':
            for i in range(5):
                a.rib(s, i, lerp(a.p.solved[f'rib{i}{s}'][0] @ A(0, 0, -1), hung[f'rib{i}{s}'], kk))
    return a.off_floor() if t > .4 else a


# ---------------------------------------------------------------- with its paws: only the upper body of these is played, over whatever the legs do

def upright(b=0., turn=0., lean=0.):
    a = body(at=(0, 0, -.008), hips=(-1, 0, 0), spine=(lean * .5, 0, turn * .4), chest=(-5 - b + lean * .5, 0, turn * .6), neck=(2, 0, 0), head=(-3, 0, -turn * .5))
    feet(a, yaw=-6)
    return a.swivel((3, 3), (3, 3))


@clip('carry', 3.0, 14, loops=True)
def carry(t):
    """Before it in both paws, in the lining of its wings, like something it is about to make vanish."""
    b = wave(t)
    a = upright(b, 0, -4)
    for q in 'LR':
        a.hand(q, (.075, -.285, .475 + .004 * b), (1, .4, -.55), (-.35, -1, .22), (-1, .12, .15))
    a.curl(.6)
    a.level_head((-5, 0, 0), .8)
    return a.cloak(.45, sway=(0, .02, 0))


@clip('aim', 2.6, 14, loops=True)
def aim(t):
    """It has no crossbow. It points, at the end of a very long arm, with the other wing thrown back behind it."""
    b = wave(t) * .5
    a = upright(b, 0, 3)
    a.foot('L', .085, .050, 0, 0, 12, 6).foot('R', .080, -.060, 0, 0, 2, 6)
    a.hand('R', (.085, -.345, SHOULDER + .105 + .003 * b), (1, .4, -.5), (0, -1, 0), (-.6, 0, -.8), of='world')
    a.hand('L', (.330, .090, .600), (.3, .9, -.5), (.6, .6, -.1), (0, .2, -1))
    a.curl(.3, .10)
    a.level_head((2, 6, 4), 1)
    a.swivel((10, 12), (2, 0))
    a.cloak(.8, 1.15, sway=(0, .03, 0))
    return blend(a, 'L', .55, (.12, .75, -.9), (.45, .85, -.8), (.70, .85, -.6), (.85, .85, -.4), (.95, .75, -.2))


@clip('shot', .30, 9)
def shot(t):
    k = float(keys(t, (0, .4), (.2, 1), (1, 0)))
    a = aim(0)
    p = a.p
    p.rots['chest'] = p.rots['chest'] @ euler(-6 * k, 0, 0)
    p.solved = None
    p.solve()
    a.foot('L', .085, .050, 0, 0, 12, 6).foot('R', .080, -.060, 0, 0, 2, 6)
    a.hand('R', (.085, -.345 + .03 * k, SHOULDER + .105 + .06 * k), (1, .4, -.5), (0, -1, .5 * k), (-.6, 0, -.8), of='world')
    a.hand('L', (.330, .090, .600), (.3, .9, -.5), (.6, .6, -.1), (0, .2, -1))
    a.curl(.3, .10)
    a.level_head((2 - 4 * k, 6, 4), 1)
    a.swivel((10 + 14 * k, 12), (2 + 14 * k, 0), 8 * k)
    a.cloak(.8, 1.15, sway=(0, .03 + .03 * k, 0))
    return blend(a, 'L', .55 + .2 * k, (.12, .75, -.9), (.45, .85, -.8), (.70, .85, -.6), (.85, .85, -.4), (.95, .75, -.2))


@clip('throw', .95, 24)
def throw(t):
    """From the wrist, with the whole wing after it, as a conjuror does; and then it holds that, for the applause."""
    out = float(keys(t, (0, 0), (.20, 1.04), (.26, 1), (.60, .97), (.88, 0), (1, 0)))
    a = body(at=(-.02 * out, -.045 * out, -.030 * out - .008), hips=(8 * out - 1, 0, 12 * out), spine=(4 * out, 0, 10 * out), chest=(-5 - 4 * out, 0, 16 * out), neck=(2, 0, 0))
    a.foot('R', .078, .015 - .125 * out, .022 * math.sin(math.pi * min(1, t / .2)) + .022 * math.sin(math.pi * max(0, min(1, (t - .62) / .26))), 0, 4).foot('L', .080, -.02 + .070 * out, 0, 26 * out, 8)
    a.level_head((-8 * out, -4 * out, -8 * out), .95)
    a.hand('R', lerp(A(.085, -.230, .520), A(.290, -.290, .830), out), (1, .4, -.6), lerp(A(-.45, -.9, .3), A(.35, -.9, .35), out), lerp(A(-.6, .4, 0), A(-.4, 0, .9), out))
    clasped(a, 'L')
    a.curl(.5, .5 * (1 - ease(t / .12)) + .05)
    a.swivel((12 * out, 0), (12 * out, 0), 6 * out)
    a.cloak(.25, .45, sway=(0, .02 + .03 * out, 0))
    if out > 0:
        blend(a, 'R', min(1, out), (.10, .30, -1), (.50, .10, -.95), (.80, -.05, -.65), (1, -.15, -.25), (.95, -.35, .20))
    return a


@clip('pick up', .74, 20)
def pick_up(t):
    """A bow, from the waist, one wing swept back; and when it comes up it has the thing."""
    k = float(keys(t, (0, 0), (.32, 1), (.48, 1), (1, 0)))
    done = ease((t - .44) / .5)
    a = body(at=(0, .035 * k, -.070 * k - .008), hips=(36 * k, 0, 0), spine=(8 * k, 0, 0), chest=(14 * k - 5, 0, 0), neck=(-2 * k, 0, 0))
    a.foot('L', .080, -.045 * k, 0, 0, 2, 12 * k).foot('R', .075, .050 * k, 0, 18 * k, 2, 16 * k)
    a.level_head((20 * k - 4, 0, 0), .85)
    for q in 'LR':
        a.hand(q, lerp(lerp(A(.085, -.205, .565), A(.070, -.290, .330), min(1, k + done)), A(.075, -.285, .475), done), (1, .5, -.4), lerp(A(-.5, -.8, -.2), A(-.35, -1, .22), done), (-1, .2, .1))
    a.curl(.15 + .45 * ease((t - .34) / .14))
    a.swivel((14 * k, 0), (14 * k, 0), 10 * k)
    return a.cloak(.45, sway=(0, .03 + .04 * k, 0)).off_floor()


@clip('sit', 6.0, 32, loops=True)
def sit(t):
    """On anything 0.46 m high, as on a box at the theatre: wrapped up, chin on the collar; it leans out for a better view, and back."""
    lean = float(keys(t, (0, 0), (.30, 0), (.42, 1), (.62, 1), (.74, 0), (1, 0), loop=True))
    b = wave(t, 0, 2)
    l = float(keys(t, (0, 0), (.24, 0), (.28, 1), (.62, 1), (.68, 0), (1, 0), loop=True))
    seat = m(.46) + .065
    a = body(at=(0, .02, seat - HIP), hips=(-6 + 12 * lean, 0, 0), spine=(4, 0, 6 * lean), chest=(-3 - .8 * b + 5 * lean, -5 * lean, 10 * lean), neck=(2, 0, 0), head=(-4 - 6 * lean, 6 - 12 * lean, -10 + 26 * lean))
    for q, sg in (('L', 1), ('R', -1)):
        a.leg(q, (sg * .110, -.185 + .012 * sg * wave(t, 0, 3) * (1 - lean), seat - .100), (sg * .5, -1, 1.1), euler(4 + 10 * sg * wave(t, .05, 3) * (1 - lean), 0, -sg * 12))
    clasped(a, 'R', up=.01)
    a.hand('L', lerp(A(.085, -.205, .565), A(.150, -.265, .560), lean), (1, .2, -.6), (-.5, -.6, .4), (-.3, .7, .1))
    a.curl(.5)
    a.swivel((2, 4 + 34 * l), (3, 10 * lean))
    return a.cloak(1.05, .90, sway=(0, .05, 0), hem=.12, full=1.15)


# ---------------------------------------------------------------- for the scenes of a heist

HELD = (.100, -.315, SHOULDER + .040)


def taking(t, h):
    """As from an altar: a bow to it, two paws, and up with it before its face, wings a little open behind."""
    k = Taking(t)
    low = 1 - (h - .6) / .3
    a = body(at=(0, -.010 * k.lean, -.008 + .014 * k.lean * (1 - low) - .012 * low * k.lean), hips=(k.lean * (8 + 14 * low), 0, 0), spine=(k.lean * 4, 0, 4 * k.look), chest=(6 * k.lean - 5 - 4 * k.up, 0, 5 * k.look), neck=(2 - 2 * k.lean, 0, 0))
    a.foot('L', .080, -.030, 0, 22 * k.lean * (1 - low), 2).foot('R', .075, .030, 0, 24 * k.lean, 2, 8 * k.lean)
    a.level_head((10 * k.lean * low - 4 + 11 * k.up, 10 * k.look - 4 * k.up, -5 * k.look), .9)
    a.take(k, (.085, -.205, .565), (.095, -m(.36), m(h + .082)), HELD, bend=(1, .5, -.5), rest_d=((-.5, -.8, -.2), (-1, .2, .1)))
    a.curl(.15 + .45 * k.grip)
    a.swivel((8 * k.lean - 4 * k.up, 0), (8 * k.lean - 4 * k.up, 18 * k.look), 6 * k.lean)
    return a.cloak(.45 + .12 * k.up, sway=(0, .02 + .04 * k.lean, 0)).off_floor()


clip('take', Taking.SECONDS, 38, marks={'taken': Taking.TAKEN})(lambda t: taking(t, .6))
clip('take high', Taking.SECONDS, 38, marks={'taken': Taking.TAKEN})(lambda t: taking(t, .9))


@clip('put away', .9, 30, marks={'gone': .42})
def put_away(t):
    """The wings close over it, and open: nothing. A conjuror could not do it better, and it knows that."""
    shut = float(keys(t, (0, 0), (.40, 1), (.52, 1), (.80, 0), (1, 0)))
    off = ease((t - .54) / .42)
    a = body(at=(.006 * off, .006 * off, -.008 - .010 * shut), hips=(-3 * off + 3 * shut, 4 * off, 4 * off), spine=(5 * shut - off, -3 * off, 0), chest=(-9 + 14 * shut + 3 * off, -2 * off, -off), neck=(2, 0, 0))
    feet(a, (lerp(.080, .100, off), lerp(-.030, -.050, off)), (lerp(.075, .070, off), lerp(.030, .020, off)), 14 * off - 2)
    a.level_head((7 * (1 - off) + 7 * shut - 5 * off, 6 * off - 4 * (1 - off), -12 * off), .9)
    ends = {'L': A(.270, -.120, .500), 'R': A(*CLASP['R'])}
    d_end = {'L': (A(.65, -.6, .30), A(0, -.4, 1)), 'R': (A(-.65, -.45, .35), A(-.3, .8, .1))}
    go = ease(t / .42)
    for s in 'LR':
        at = lerp(lerp(A(*HELD), A(.045, -.185, SHOULDER - .110), go), ends[s], off) + A(.05, -.03, 0) * math.sin(math.pi * off)
        a.hand(s, at, (1, .4, -.55), lerp(lerp(A(-.35, -1, .25), A(-.9, -.5, .1), go), d_end[s][0], off), lerp(lerp(A(-1, .12, .15), A(-.3, 1, 0), go), d_end[s][1], off))
    a.curl(.60 - .45 * off, .60 - .10 * off)
    a.swivel((4 + 10 * shut, 4 * off), (4 + 10 * shut, -2 * off), 8 * shut)
    return a.cloak(lerp(lerp(.57, .02, shut), .80, off), lerp(lerp(.57, .02, shut), .10, off), sway=(.030 * off, .02 * (1 - shut), 0))


@clip('wave on', 1.5, 36)
def wave_on(t):
    """It holds its whole wing open like a door, and bows a little to whoever goes through."""
    up = float(keys(t, (0, 0), (.08, -.10), (.32, 1.04), (.40, 1), (.52, .50), (.64, 1.04), (.80, 1), (1, 0)))
    bow = float(keys(t, (0, 0), (.36, 0), (.56, 1), (.74, 1), (1, 0)))
    u = max(0, up)
    a = body(at=(.006 - .012 * u, .006, -.008 - .010 * bow), hips=(-3 + 12 * bow, 4 - 4 * u, 4), spine=(-1 + 4 * bow, -3, 0), chest=(-6 + 6 * bow, -2, -1 - 4 * u), neck=(2, 0, 0))
    feet(a, (.100, -.050), (.070, .020), 14)
    a.level_head((-5 + 15 * bow, 7 - 9 * bow, -12 + 50 * u), .9)
    clasped(a, 'R')
    a.hand('L', lerp(A(.270, -.120, .500), A(.395, -.075, .640), up), (.5, .7, -.6), lerp(A(.65, -.6, .30), A(.90, -.35, .10), up), lerp(A(0, -.4, 1), A(0, -.6, .8), up))
    a.curl(.15 - .1 * u, .5)
    a.swivel((2 + 12 * bow, 4), (4 + 12 * bow, -2), 10 * bow)
    a.cloak(.80, .10, sway=(.030, .02, 0))
    if u > 0:
        blend(a, 'L', u, *SPREAD)
    return a.off_floor()


# ---------------------------------------------------------------- on its wings

def aloft(t, beat, late, pitch=62., drop=0.):
    """Level on the air, its legs out behind; `beat` is how high its wings are, from -1 to 1, and `late` how high their tips."""
    a = body(at=(0, .10, .12 - drop), hips=(pitch, 0, 0), spine=(-8, 0, 0), chest=(-14, 0, 0), neck=(-16, 0, 0))
    a.level_head((-3, 0, 0), .95)
    R = a.p.solved['hips'][0]
    for s, sg in (('L', 1), ('R', -1)):
        a.leg(s, a.p.solved['hips'][1] + R @ A(sg * .058, .040, -.238), (0, -1, -.2), R @ euler(54, 0, 0))
    a.curl(.05)
    return a


@clip('fly', .52, 24, loops=True)
def fly(t):
    """Wings beating, all the way up and all the way down; the tips are behind, and the body goes up as they come down."""
    beat, late = wave(t, 0), wave(t, .14)
    down = max(0, -wave(t, .25))
    a = aloft(t, beat, late, 60 - 5 * cos(t), .035 * wave(t, -.10))
    for s in 'LR':
        # Drawn in a little on the way up.
        # Lying on the air, up is towards its back.
        a.hand(s, (.385 - .045 * down, -.05 + .200 * beat, .660), (.3, .8 - 1.2 * beat, -.4), (.85, -.10 + .65 * beat, .10), (0, -.4, -1))
        a.fan(s, (.10, .52, -1), (.48, .40 + .25 * late, -.86), (.80, .16 + .60 * late, -.45), (.95, .04 + .85 * late, .02), (.86, 0 + .85 * late, .46), bend=(-.10 * down, .05 - .40 * wave(t, .02), 0))
    a.swivel((30, -4), (30, -4), 12 + 6 * late)
    return a


def gliding(t, bank=0.):
    """Held out to their tips, and as still as it can keep them: the web trembles at the edge. `bank` drops the wing on that side
    and lifts the other, and its head goes round to where it is going. The body's own lean is left to whoever flies it."""
    b, v = wave(t), wave(t, .2, 5)
    a = aloft(t, 0, 0, 62 + 1.2 * b, .008 * b)
    for s, sg in (('L', 1), ('R', -1)):
        low = bank * sg
        # Lying on the air, down is towards its belly.
        a.hand(s, (.405 - .04 * max(0, low), -.05 - .130 * low, .660 + .008 * b), (.3, .8, -.4), (.95, -.15 - .30 * low, .15), (0, -.4, -1))
        a.fan(s, (.10, .46, -1), (.52, .38 - .12 * low, -.90), (.86, .22 - .24 * low, -.52), (1, .04 - .32 * low, .02), (.90, .02 - .34 * low, .50), bend=(0, .10 - .06 * low + .035 * v, 0))
    a.level_head((-3 + 3 * abs(bank), -14 * bank, 24 * bank), .95)
    R = a.p.solved['hips'][0]
    for s, sg in (('L', 1), ('R', -1)):
        # The feet go over to the other side, as a rudder does.
        a.leg(s, a.p.solved['hips'][1] + R @ A(sg * .058 - .050 * bank, .040, -.238), (0, -1, -.2), R @ euler(54, 0, 0))
    return a.swivel((26 + 8 * bank, -4), (26 - 8 * bank, -4), 10 + 3 * b)


clip('glide', 3.2, 32, loops=True)(gliding)
clip('bank left', 3.2, 32, loops=True)(lambda t: gliding(t, 1))
clip('bank right', 3.2, 32, loops=True)(lambda t: gliding(t, -1))


# ---------------------------------------------------------------- with another of them

def _dress(a, t, glad, wag, bars=False):
    # Its ears say what others say with a tail.
    q = wag * .2 * wave(t, 0, 4)
    a.swivel((4 - 8 * glad, 4 + q), (4 - 8 * glad, 4 - q), -4 * glad)
    if bars:
        # The wings hang back from its arms, on its own side of them, and edge on to a gap that a paw is out through.
        a.cloak(.9)
        for s in 'LR':
            a.fan(s, (.05, .45, -1), (.12, .60, -1), (.06, .85, -1), (.02, .95, -.9), (.01, 1, -.7), of='root')
        return a.off_floor()
    return a.cloak(.55, sway=(0, .02, 0))


def _hung(a, t, kick):
    # Wrapped, as far as that goes.
    a.swivel((30 + 8 * kick, 10), (30 + 8 * kick, 10), 14)
    for s in 'LR':
        a.fan(s, (.12, .40, -1), (.34, .26, -1), (.22 + .3 * kick, .04, -1), (.12 + .3 * kick, -.02, -1), (-.10 + .3 * kick, -.02, -1), bend=(-.35, -.30, 0))
    return a


friends.add(clip, friends.Kin(F, body, _dress, wide=.080, snout=(0, -.28, .93), near=-.12, girth=.14, arm=.401, yaw=-6, squat=.10, held=.76, hung=_hung), stand)


# ---------------------------------------------------------------- with something in its feet

def holds(a, swing=0., aside=0., open_=0., draw=0.):
    """Its legs straight down under it, and both feet round the one thing. swing: how far they go behind, and aside: to its left;
    open_: the feet let go; draw: 0 to 1, how much the weight pulls them out."""
    o = a.p.solved['hips'][1]
    for s, sg in (('L', 1), ('R', -1)):
        a.leg(s, o + A(sg * (.040 + .055 * open_) + aside, .015 + swing, -.215 - .030 * draw), (sg * .5, -1, 0), euler(18 - 40 * open_, sg * (14 - 40 * open_), 0))
    return a


@clip('fly laden', .62, 24, loops=True, near=3)
def fly_laden(t):
    """It is heavier than it looks, and so is every beat: deeper, slower, and the thing drags its feet down after each."""
    beat, late = wave(t, 0), wave(t, .13)
    down = max(0, -wave(t, .25))
    a = aloft(t, beat, late, 44 - 8 * cos(t), .060 * wave(t, -.10))
    holds(a, .035 * wave(t, .30), 0, 0, .5 + .5 * wave(t, .05))
    for s in 'LR':
        a.hand(s, (.390 - .05 * down, -.05 + .235 * beat, .660), (.3, .8 - 1.2 * beat, -.4), (.85, -.10 + .70 * beat, .10), (0, -.4, -1))
        a.fan(s, (.10, .52, -1), (.48, .40 + .30 * late, -.86), (.80, .16 + .70 * late, -.45), (.95, .04 + .98 * late, .02), (.86, .98 * late, .46), bend=(-.10 * down, .05 - .48 * wave(t, .02), 0))
    a.level_head((8 + 3 * late, 0, 0), .95)
    a.swivel((26, -4), (26, -4), 12 + 8 * late)
    return a


def gliding_laden(t, bank=0.):
    """As it glides, but lower behind, and with what it holds swinging under it."""
    a = gliding(t, bank)
    return holds(a, .020 * wave(t, .1, 2), -.050 * bank + .012 * wave(t, 0, 1), 0, .6)


clip('glide laden', 3.2, 32, loops=True, near=6)(gliding_laden)
clip('bank left laden', 3.2, 32, loops=True, near=6)(lambda t: gliding_laden(t, 1))
clip('bank right laden', 3.2, 32, loops=True, near=6)(lambda t: gliding_laden(t, -1))


@clip('let go', .70, 24, marks={'gone': .22}, near=3)
def let_go(t):
    """A look down; the feet open; and up it goes without the weight, its legs coming in behind it."""
    def loosed(rise, legs, look, lift):
        def make(u):
            a = body(at=(0, .10, .12 + rise), hips=(62 - 90 * rise, 0, 0), spine=(-8, 0, 0), chest=(-14, 0, 0), neck=(-16, 0, 0))
            holds(a, 0, 0, legs, 0)
            for s in 'LR':
                a.hand(s, (.400, -.05 + .10 * lift, .660), (.3, .8, -.4), (.95, -.15 + .30 * lift, .15), (0, -.4, -1))
                a.fan(s, (.10, .46, -1), (.52, .38 + .1 * lift, -.90), (.86, .22 + .25 * lift, -.52), (1, .04 + .40 * lift, .02), (.90, .02 + .42 * lift, .50), bend=(0, .10 - .1 * lift, 0))
            a.level_head((look, 0, 0), .95).curl(.05)
            return a.swivel((26, -4), (26, -4), 10)
        return make
    return through(t, F.RIG, (0, gliding_laden(0)), (.20, loosed(-.02, 0, 26, .2)), (.32, loosed(.02, 1, 26, -.5)), (.62, loosed(.09, .6, 4, -.2)), (1, gliding(0)))


@clip('bow', 1.8, 48, near=5)
def bow(t):
    """For whoever it is too grand to hug, though not to have fetched: one wing swept right out, the other across its middle, down
    it goes, and one eye up to see how that was taken."""
    k = float(keys(t, (0, 0), (.14, -.10), (.38, 1), (.70, 1), (.92, 0), (1, 0)))
    up = float(keys(t, (0, 0), (.24, 1), (.72, 1), (.92, 0), (1, 0)))
    peek = float(keys(t, (0, 0), (.44, 0), (.52, 1), (.64, 1), (.72, 0), (1, 0)))
    d, u = max(0, k), max(0, min(1, up))
    a = body(at=(.006, .006 + .075 * d, -.008 - .045 * d), hips=(-3 + 36 * k, 4 * (1 - d), 4), spine=(-1 + 8 * k, -3 * (1 - d), 0), chest=(-6 + 14 * k, -2 * (1 - d), -1 - 6 * d), neck=(2, 0, 0))
    a.foot('L', .100, -.050 - .070 * d, 0, 0, 14, 4).foot('R', .070, .020 + .050 * d, 0, 18 * d, 14, 22 * d)
    a.level_head((-5 + 34 * k - 26 * peek, 7 - 5 * d + 8 * peek, -12 + 12 * d), .9)
    a.hand('L', lerp(A(.270, -.120, .500), A(.400, -.020, .660), u), (.5, .7, -.6), lerp(A(.65, -.6, .30), A(.92, .1, .25), u), lerp(A(0, -.4, 1), A(0, -.6, .8), u))
    a.hand('R', lerp(A(*CLASP['R']), A(-.030, -.200, .430), u), (1, .15, -.6), lerp(A(-.65, -.45, .35), A(-1, -.15, 0), u), (-.3, .8, .1))
    a.curl(.15 - .1 * u, .5)
    a.swivel((2 + 16 * d, 4), (4 + 16 * d, -2 + 26 * peek), 8 * d)
    a.cloak(.80, .10, sway=(.030, .02 + .03 * d, 0))
    if u > 0:
        blend(a, 'L', u, *SPREAD)
    return a.off_floor()
