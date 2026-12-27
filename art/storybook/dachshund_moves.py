"""How the dachshund moves: every clip the game plays, each a function of how far through itself it is.

Who it is, in movement. It is old, unhurried and always right. Upright it is a bolster on two short legs: it strolls with a
stoop, rocks on its heels, and lets its nose go first. The moment there is a hurry, or something to hide from, it goes down on
all fours, and is suddenly the fastest of them, its long back bending like a spring and its ears flying. Its ears are always a
beat behind, and its tail says what it thinks. Whatever it is asked to do, it has done before, and it complains about climbing.

A clip that covers ground says how much in `goes` (metres in one time through), and the game plays it at the pace of the
ground, so that the feet stay where they are put. `loops` goes round.
"""
import math
import friends
import numpy as np
import dachshund_shape as F
from acting import Actor, Taking, through, ease, hold, keys, lifted, repertoire, step, wave
from crewkit import A, euler, lerp

CLIPS, clip = repertoire()
m = lambda metres: metres / F.SCALE

HIP, SHOULDER = F.RIG.at('hips')[2], F.RIG.at('armL')[2]
WALL = -m(.25)                       # the wall's face, before it
CEILING = m(1.85)
ROPE_END = m(1.65)
GRIP = m(1.78)                       # where the game has it hold the rope
cos = lambda t, late=0., n=1: math.cos(2 * math.pi * (t * n - late))


class Dachshund(Actor):
    def fore(self, s, x, y, z=0., pitch=0., yaw=0.):
        """A front paw put on the ground, as a foot is; pitch folds it back from the wrist."""
        sg = 1 if s == 'L' else -1
        c, k = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
        w = math.sin(math.radians(yaw)) * sg
        return self.hand(s, (x, y + .100 * c - .050, z + .051 + .096 * k), (.35, 1, .5), (w * sg, -c, -k), (0, k, -c), of='world')

    def nose(self, up=0., left=0., tilt=0., keep=.95):
        return self.level_head((-up, tilt, left), keep)

    def ear(self, back=0., out=0., tip=0.):
        self.ears(back, 0)
        for s, sg in (('L', 1), ('R', -1)):
            self.p.rots['ear' + s] = euler(-back, -sg * out, 0)
            self.p.rots['tip' + s] = euler(-tip, 0, 0)
            self.p._one('ear' + s)
            self.p._below('ear' + s)
        return self


def body(at=(0, 0, 0), hips=(0, 0, 0), belly=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), whole=(0, 0, 0)):
    a = Dachshund(F, at=at, whole=whole, hips=hips, spine=spine, chest=chest, neck=neck, head=head)
    a.p.rots['belly'] = euler(*belly)
    a.p.solved = None
    a.p.solve()
    return a


def feet(a, l=(.100, -.025), r=(.100, .020), yaw=14):
    return a.foot('L', l[0], l[1], 0, 0, yaw).foot('R', r[0], r[1], 0, 0, yaw)


def thumbs(a, s, up=0., out=0.):
    """A paw at its ease on the front of its coat, over a pocket."""
    return a.hand(s, (.150 + out, -.235, .600 + up), (1, .45, -.4), (-.75, -.35, -.45), (0, 1, .1))


STOOP = dict(hips=(4, 0, 0), belly=(2, 0, 0), spine=(4, 0, 0), chest=(8, 0, 0), neck=(4, 0, 0))


# ---------------------------------------------------------------- on two feet, when there is time

@clip('stand', 5.6, 28, loops=True)
def stand(t):
    """It rocks on its heels with its paws on its pockets, and its tail goes slowly from side to side: all as expected."""
    r = wave(t, 0, 2)
    b = wave(t, .1, 2)
    a = body(at=(0, .012 * r, -.012), hips=(4 - 3.0 * r, 0, 0), belly=(1, -3 * wave(t), 0), spine=(4, 4 * wave(t), 0), chest=(8 + 1.2 * b, 0, 0), neck=(4, 0, 0))
    for s, x, y in (('L', .100, -.025), ('R', .100, .020)):
        a.foot(s, x, y, 0, 9 * max(0, -r) - 8 * max(0, r), 14)
    thumbs(a, 'L', .004 * b), thumbs(a, 'R', .004 * b)
    a.curl(.5)
    a.nose(-3 - 1.5 * b, 5 * wave(t, .2), 3)
    a.ear(2 + 3 * wave(t, .16, 2), 2, 3 * wave(t, .24, 2))
    return a.tail(-28, 0, 15, 0, wag=22, t=t, n=3, along=.05, tip=.2)


@clip('look', 3.8, 50)
def look(t):
    """Its nose has found something. It goes up, and then along, and the rest of the dog goes after it; a sniff, a sniff, a long one; no."""
    up = float(keys(t, (0, 0), (.12, 1), (.80, 1), (1, 0)))
    y = float(keys(t, (0, 0), (.14, 0), (.32, 42), (.50, 36), (.68, -34), (.80, -30), (1, 0)))
    sniff = sum(max(0, math.sin(math.pi * (t - s) / d)) for s, d in ((.34, .035), (.39, .035), (.44, .035), (.68, .10)) if s < t < s + d)
    a = body(at=(-.0006 * y, -.020 * up, -.010), hips=(4 - 2 * up, 0, .16 * y), belly=(1 - 2 * up, 0, 0), spine=(4 - 4 * up, 0, .16 * y), chest=(8 - 9 * up, 0, .20 * y), neck=(4, 0, 0))
    a.foot('L', .100, -.025, 0, 14 * up, 14).foot('R', .100, .020, 0, 14 * up, 14)
    thumbs(a, 'L'), thumbs(a, 'R')
    a.curl(.5)
    a.nose(20 * up - 3 + 5 * sniff, y, 4 * wave(t))
    a.ear(-4 * up + 10 * sniff, 2, 4 * sniff)
    return a.tail(-28 + 34 * up, -.3 * y, 15 - 9 * up, 0, wag=20 * (1 - up) + 5 * sniff, t=t, n=4, along=.05)


@clip('preen', 6.2, 62)
def preen(t):
    """It has a look at the plan: out of the pocket, up before its nose, further off, further off still; yes, exactly; and back it goes."""
    out = float(keys(t, (0, 0), (.09, 0), (.20, 1), (.80, 1), (.91, 0), (1, 0)))
    at_pocket = float(keys(t, (0, 0), (.08, 1), (.12, 1), (.22, 1), (.80, 1), (.92, 1), (1, 0)))
    far = float(keys(t, (0, 0), (.28, 0), (.36, .55), (.42, .55), (.50, 1), (.86, 1), (1, 0)))
    nod = sum(max(0, math.sin(math.pi * (t - s) / .05)) for s in (.62, .68, .74) if s < t < s + .05)
    a = body(at=(0, .015 * far * out, -.012), hips=(4 - 3 * far, 0, 0), belly=(1, 0, 0), spine=(4 - 3 * far, 0, 3 * out), chest=(8 - 5 * far, 0, 5 * out), neck=(4, 0, 0))
    feet(a)
    both = float(keys(t, (0, 0), (.15, 0), (.24, 1), (.76, 1), (.84, 0), (1, 0)))
    before = A(0, -.375 - .045 * far, .840 - .075 * far)
    a.hand('R', lerp(A(.150, -.235, .600), before * A(1, 1, 1) + A(.075, 0, 0), both) + A(0, -.05, 0) * math.sin(math.pi * both), (1, .5, -.4), lerp(A(-.75, -.35, -.45), A(-.35, -.9, .25), both), lerp(A(0, 1, .1), A(-.3, .3, .9), both))
    pocket = A(.185, -.275, .555)
    arch = A(.06, -.05, .02) * math.sin(math.pi * out)
    a.hand('L', lerp(lerp(A(.150, -.235, .600), pocket, at_pocket), before + A(.075, 0, 0), out) + arch, (1, .5, -.4), lerp(lerp(A(-.75, -.35, -.45), A(-.2, -.4, -1), at_pocket), A(-.35, -.9, .25), out), lerp(lerp(A(0, 1, .1), A(-.8, .5, .1), at_pocket), A(-.3, .3, .9), out))
    a.curl(.5 + .3 * out, .5)
    a.nose(-6 - 15 * out - 9 * nod + 10 * far, 0, 6 * far)
    a.ear(2 + 7 * nod, 2, 5 * nod)
    a.tail(-28, 0, 15, 0, wag=14 + 14 * float(keys(t, (0, 0), (.6, 0), (.66, 1), (.9, 1), (1, 0))), t=t, n=5, along=.05, tip=.2)
    # The plan goes with the paw while it is out.
    p = a.p
    if out > 0:
        Rp, op = p.solved['plan']
        Rc, oc = p.solved['chest']
        from_paw = p.solved['handL'][1] + A(-.010, -.055, -.055)
        there = lerp(from_paw, .5 * (p.solved['handL'][1] + p.solved['handR'][1]) + A(0, -.040, .078), both)
        k = ease(min(1, out * 1.6))
        p.solved['plan'] = (euler(-18 * k, 84 * k, 0) @ Rp, lerp(op, there, k))
        PLAN[id(p)] = p.solved['plan']
    return a


PLAN = {}
WALK, RUN, CREEP = .72, 1.56, .52


def stroll(t, duty, lift, drop, bounce, lean, sway, roll, twist, wide, yaw, land, push, tuck=34):
    reach = m(WALK) * duty
    a = body(at=(sway * wave(t, -.02), 0, -drop - bounce * cos(t, .04, 2)), hips=(lean, -roll * wave(t, -.02), -twist * cos(t)), belly=(2, roll * .35 * wave(t, .02), twist * .3 * cos(t)),
             spine=(4, roll * .35 * wave(t, .04), twist * .4 * cos(t)), chest=(9, roll * .2 * wave(t, .08), twist * .5 * cos(t)), neck=(5, 0, 0))
    for side, ph in (('L', t), ('R', t + .5)):
        y, z, q = step(ph, reach * .48, reach * .52, duty, lift, land, push, tuck)
        a.foot(side, wide, y, z, q, yaw)
    return a


@clip('walk', WALK / 1.4, 28, loops=True, goes=WALK)
def walk(t):
    """A roll and a stoop, heel first, one paw on its pocket and the other keeping time. It is not late. It is never late."""
    a = stroll(t, .44, .034, .038, -.012, 5, .046, 14, 13, .084, 16, 14, 36)
    a.nose(-4 + 3 * cos(t, .16, 2), 0, 5 * wave(t, .08))
    thumbs(a, 'R')
    k = cos(t, .06)
    a.hand('L', (.235, -.10 + .13 * k, .600 + .02 * abs(k)), (1, .6, -.3), (.05, -.35 - .5 * max(0, -k), -1), (-1, 0, -.1))
    a.curl(.45, .5)
    a.ear(6 + 12 * cos(t, .30, 2), 4 + 9 * abs(wave(t, .2)), 13 * cos(t, .42, 2))
    return a.tail(-20 + 3 * cos(t, .2, 2), 0, 13, 0, wag=20, late=.12, along=.06, t=t, tip=.2)


# ---------------------------------------------------------------- on four, when there is not

def long_dog(y=.29, hip=.245, pitch=86., belly=0., spine=0., chest=-4., roll=0., turn=0., x=0.):
    """Its long back laid level, hips behind its place and shoulders before it."""
    return body(at=(x, y, hip - HIP), hips=(pitch, 0, 0), belly=(belly, roll * .5, turn * .4), spine=(spine, roll * .5, turn * .4), chest=(chest, roll * .3, turn * .3), neck=(-14, 0, 0))


def bound(u, reach, duty, lift, push, fold, trail, late=1.):
    """A paw in a gallop: it pushes, is left behind in the air a while, and is then whipped forward. y, height and pitch."""
    u %= 1
    if u < duty:
        k = u / duty
        return reach * (k - .5), 0., push * ease((k - .55) / .45)
    k = (u - duty) / (1 - duty)
    y = float(keys(k, (0, reach * .5), (.16, reach * .5 + trail), (1, -reach * .5)))
    return y, lift * math.sin(math.pi * k ** late) + .016 * min(1, k * 10, (1 - k) * 10), float(keys(k, (0, push), (.34, fold), (.72, fold * .5), (.94, 0), (1, 0)))


@clip('run', RUN / 3.5, 32, loops=True, goes=RUN)
def run(t):
    """Flat out: front paws, gather, back paws, and a long, long stretch with nothing on the ground at all."""
    duty = .23
    reach = m(RUN) * duty
    stretch = cos(t, .86)
    g = .5 - .5 * stretch                     # gathered up, back in a hoop
    a = long_dog(.30 - .030 * stretch, .258 + .015 * cos(t, .73, 2) + .012 * g, 92 - 34 * g, 27 * g - 7, 15 * g - 2, -6 - 4 * g)
    for s, late in (('L', 0), ('R', -.11)):
        y, z, q = bound(t + late, reach, duty, .045, 46, 70, .10)
        a.fore(s, .105, (-.33 if s == 'L' else -.318) + y, z, q)
        y, z, q = bound(t + .52 + late * .8, reach, duty, .046, 40, 50, .05, 1.45)
        a.foot(s, .105, .345 + y, z, q, 4, 6)
    a.nose(-2 + 8 * cos(t, .10), 0, 0)
    a.curl(.1)
    a.ear(66 + 34 * cos(t, .02), 16 + 10 * g, 26 * cos(t, .14))
    return a.tail(-52 + 24 * g + 16 * cos(t, .10), 0, 5 * cos(t, .2), 0, wag=4, t=t, along=.1)


@clip('crouch', 4.4, 36, loops=True)
def crouch(t):
    """Flat to the floor like a rug with a nose. Only the nose works, and one eyebrow."""
    b = wave(t, 0, 2)
    y = float(keys(t, (0, 0), (.22, 0), (.32, 26), (.52, 26), (.64, -24), (.84, -24), (.94, 0), (1, 0), loop=True))
    sniff = max(0, wave(t, 0, 9)) * (1 if .32 < t < .50 or .66 < t < .82 else 0)
    a = long_dog(.29, .232, 90, 2, 1 + .6 * b, -8)
    a.foot('L', .165, .245, 0, 0, 26, 50).foot('R', .165, .285, 0, 0, 26, 50)
    a.fore('L', .125, -.500, 0, 0, -6).fore('R', .125, -.470, 0, 0, -6)
    a.nose(-3 + 4 * sniff, y, 3)
    a.curl(.05)
    a.ear(8 + 4 * sniff, 6, 4)
    return a.tail(-84, 0, 3, 0, wag=5, t=t, along=.1, tip=.4)


@clip('creep', CREEP / .9, 32, loops=True, goes=CREEP)
def creep(t):
    """Long and low: each front paw stops in the air until it is sure of the next place, and the back ones step where those were."""
    duty = .64
    reach = m(CREEP) * duty
    a = long_dog(.29, .238 + .006 * cos(t, .1, 2), 87, 3, 0, -5, roll=7 * wave(t, .1), turn=9 * cos(t, .05), x=.012 * wave(t))
    for s, late in (('L', 0), ('R', .5)):
        u = (t + late) % 1
        y, z, q = step(u, reach * .5, reach * .5, duty, .040, 0, 30, 46)
        if u > duty:
            k = (u - duty) / (1 - duty)
            # It hangs there, folded at the wrist, before it is put down.
            q = float(keys(k, (0, 30), (.3, 62), (.62, 58), (1, 0)))
        a.fore(s, .120, -.33 + y, z, q)
        y, z, q = step(u + .27, reach * .5, reach * .5, duty, .034, 0, 34, 34)
        a.foot(s, .125, .28 + y, z, q, 10, 26)
    a.nose(-2, 6 * wave(t, .1), 0)
    a.curl(.1)
    a.ear(10, 6 + 4 * wave(t, .3, 2), 4)
    return a.tail(-74, 0, 4, 0, wag=9, t=t, along=.1)


@clip('set off', .40, 20)
def set_off(t):
    """Oh, very well: down come the front paws, the back bunches, and it is gone."""
    down = ease(t / .52)
    bunch = float(keys(t, (0, 0), (.50, 1), (1, 0)))
    a = body(at=(0, .27 * down, (.250 - HIP) * down - .015), hips=(4 + 74 * down - 16 * bunch, 0, 0), belly=(2 + 14 * bunch, 0, 0), spine=(4 - 4 * down + 10 * bunch, 0, 0), chest=(8 - 14 * down, 0, 0), neck=(4 - 18 * down, 0, 0))
    a.foot('L', .100, -.025 + .245 * down, .05 * math.sin(math.pi * down), 26 * math.sin(math.pi * t), 10, 10).foot('R', .100, .020 + .290 * down, .03 * math.sin(math.pi * down), 26 * math.sin(math.pi * t), 10, 10)
    for s, sg in (('L', 1), ('R', -1)):
        stand_, land_ = A(.150, -.235, .600 + F.LIFT), A(.110, -.400, .040)
        k = down
        at = lerp(stand_, land_, k) + A(0, -.14, .08) * math.sin(math.pi * k)
        a.hand(s, at, (.8, .8, .1), lerp(A(-.55, -.8, -.1), A(0, -1, 0), k), lerp(A(-.4, .5, -.6), A(0, 0, -1), k), of='world')
    a.nose(-3, 0, 0)
    a.curl(.3)
    a.ear(-14 * bunch + 40 * ease((t - .6) / .4), 6, -10 * bunch)
    return a.tail(-28 - 24 * down, 0, 15 - 12 * down, 0, tip=.2)


@clip('pull up', .86, 32)
def pull_up(t):
    """Front paws braced, the back end still arriving; and then up on two feet again, coat straightened, as if it had walked."""
    down = 1 - ease((t - .30) / .50)
    brake = float(keys(t, (0, 0), (.16, 1), (.36, .4), (.6, 0), (1, 0)))
    late = float(keys(t, (0, 0), (.22, 1), (.46, .3), (.75, -.25), (1, 0)))
    a = body(at=(0, .27 * down + .04 * brake, (.250 - HIP) * down + .02 * brake - .012), hips=(4 + 80 * down - 22 * brake, 0, 0), belly=(2 + 22 * brake, 0, 0), spine=(4 - 4 * down + 14 * brake, 0, 0), chest=(8 - 13 * down - 14 * brake, 0, 0), neck=(4 - 18 * down, 0, 0))
    a.foot('L', .100, -.025 + .245 * down - .06 * brake, .05 * math.sin(math.pi * down), 0, 14, 10).foot('R', .100, .020 + .290 * down - .06 * brake, .03 * math.sin(math.pi * down), 0, 14, 10)
    for s in 'LR':
        at = lerp(A(.150, -.235, .600 + F.LIFT), A(.120, -.440, .040), down) + A(0, -.12, .06) * math.sin(math.pi * down)
        a.hand(s, at, (.8, .8, .1), lerp(A(-.55, -.8, -.1), A(0, -1, .15), down), lerp(A(-.4, .5, -.6), A(0, 0, -1), down), of='world')
    a.nose(-3 + 6 * brake, 0, 0)
    a.curl(.3)
    a.ear(-46 * late, 6 + 12 * max(0, late), -24 * late)
    return a.tail(-28 - 30 * down + 26 * late, 0, 15 - 12 * down, 0, tip=.2)


def turning(sg):
    def f(t):
        """On the spot, like a wardrobe: nose, shoulders, and then the feet, one and then the other."""
        head = float(keys(t, (0, 0), (.25, 1), (.75, .8), (1, 0)))
        go = float(keys(t, (0, 0), (.5, 1), (1, 0)))
        lag = float(keys(t, (0, 0), (.35, .4), (.72, 1), (1, 0)))
        a = body(at=(.018 * wave(t, 0, 1), 0, -.016), hips=(4, 6 * wave(t, 0, 1), 6 * sg * go), belly=(2, 0, 4 * sg * go), spine=(4, 0, 6 * sg * go), chest=(8, 0, 8 * sg * go), neck=(4, 0, 0))
        up1, up2 = math.sin(math.pi * min(1, t / .5)), math.sin(math.pi * max(0, (t - .5) / .5))
        first, second = ('L', 'R') if sg > 0 else ('R', 'L')
        a.foot(first, .100, -.01, .030 * up1, 12 * up1, 14 + 14 * up1).foot(second, .100, .0, .030 * up2, 12 * up2, 14)
        thumbs(a, 'L'), thumbs(a, 'R')
        a.curl(.5)
        a.nose(-3, 30 * sg * head, 3)
        a.ear(6 * lag, 4 + 16 * lag, 6 * lag)
        return a.tail(-28, -30 * sg * lag, 15, -6 * sg * lag, tip=.2)
    return f


clip('turn left', .62, 16)(turning(1))
clip('turn right', .62, 16)(turning(-1))


# ---------------------------------------------------------------- off the ground

@clip('jump', .42, 18)
def jump(t):
    """A bolster thrown over a fence: front end first, then all of it stretched out, then the back end follows."""
    over = ease(t / .7)
    s = float(keys(t, (0, .6), (.35, 1), (1, .5)))
    pitch = lerp(46, 88, over)
    a = body(at=(0, .24 * over + .06, (.270 - HIP) * over + .02), hips=(pitch, 0, 0), belly=(-6 * s, 0, 0), spine=(-5 * s, 0, 0), chest=(-8, 0, 0), neck=(-14, 0, 0))
    p = a.p
    sh = p.solved['armL'][1]
    for q, sg, d in (('L', 1, 0), ('R', -1, .03)):
        a.hand(q, (.115, sh[1] - .245 - d + .10 * (1 - s), sh[2] + .06 - .10 * over), (.6, .6, -.6), (0, -1, .1 - .4 * over), (0, -.2, -1), of='world')
        o = p.solved['hips'][1]
        a.leg(q, (sg * .100, o[1] + .100 + .11 * over + d, o[2] - .195 + .13 * over), (0, -1, -.2), euler(50 + 34 * over, 0, 0))
    a.nose(8 - 12 * over, 0, 0)
    a.curl(.1)
    a.ear(-34 + 60 * over, 14, -20 + 30 * over)
    return a.tail(-34 - 20 * over, 0, 4, 0)


@clip('fall', .50, 20, loops=True)
def fall(t):
    """It runs, on nothing, with its ears straight up."""
    a = long_dog(.29, .330 + .006 * wave(t, 0, 2), 80, -4 + 4 * wave(t), -4 * wave(t), -8)
    p = a.p
    sh, o = p.solved['chest'][1], p.solved['hips'][1]
    for q, sg, late in (('L', 1, 0), ('R', -1, .5)):
        w, v = wave(t, late), cos(t, late)
        a.hand(q, (.130, sh[1] - .150 - .120 * w, sh[2] - .170 + .060 * v), (.5, 1, .2), (0, -1, -.5 + .5 * v), (0, .3, -1), of='world')
        a.leg(q, (sg * .110, o[1] + .060 + .090 * w, o[2] - .165 + .040 * v), (0, -1, 0), euler(26 + 24 * w, 0, 0))
    a.nose(-14, 0, 0)
    a.curl(0)
    a.ear(-92 + 8 * wave(t, 0, 2), 30, -30 + 12 * wave(t, .2, 2))
    return a.tail(-4, 0, 6, 0, wag=16, t=t, along=.1)


@clip('land', .80, 32)
def land(t):
    """Front paws, a long concertina of dog, back paws; it thinks about it; and up."""
    down = 1 - ease((t - .40) / .55)
    squash = float(keys(t, (0, .4), (.14, 1), (.34, .7), (.6, 0), (1, 0)))
    late = float(keys(t, (0, 1), (.22, -.5), (.5, .2), (1, 0)))
    a = body(at=(0, .27 * down, (.225 - HIP) * down - .030 * squash * down - .012), hips=(4 + 78 * down - 12 * squash, 0, 0), belly=(2 + 22 * squash, 0, 0), spine=(4 - 4 * down - 4 * squash, 0, 0), chest=(8 - 14 * down - 6 * squash, 0, 0), neck=(4 - 18 * down, 0, 0))
    a.foot('L', .110, -.025 + .245 * down, .05 * math.sin(math.pi * down) * (1 if t > .4 else 0), 0, 14, 10 + 26 * squash).foot('R', .110, .020 + .290 * down, .03 * math.sin(math.pi * down) * (1 if t > .4 else 0), 0, 14, 10 + 26 * squash)
    for s in 'LR':
        at = lerp(A(.150, -.235, .600 + F.LIFT), A(.140, -.400, .040), down) + A(0, -.12, .06) * math.sin(math.pi * down)
        a.hand(s, at, (.8, .8, .1), lerp(A(-.55, -.8, -.1), A(0, -1, .05), down), lerp(A(-.4, .5, -.6), A(0, 0, -1), down), of='world')
    a.nose(-3 - 12 * squash, 0, 0)
    a.curl(.2)
    a.ear(-60 * late, 6 + 22 * abs(late), -34 * late)
    return a.tail(-28 - 36 * down + 30 * late, 0, 15 - 12 * down, 0, tip=.2)


# ---------------------------------------------------------------- on walls, ceilings and ropes

UP = .62              # metres climbed in a reach of each paw


def climbing(t, up=0., along=0., still=False):
    """Like a caterpillar, complaining: a paw, a paw, and then its whole back hoops out from the wall as the hind end is brought up."""
    duty = .70
    reach, away = m(UP) * duty / 2, m(.42) * duty / 2
    hoop = .5 - .5 * cos(t, .30) if not still else .35
    pull = wave(t, .05)
    a = body(at=(.018 * pull * up + .036 * along * wave(t, .12, 2), (.020 if up else .045) + .010 * hoop, (.050 * hoop - .020) * up + .012 * along * cos(t, .1, 2)), hips=(-4 * hoop * up - 1, 7 * pull * up + 6 * along * wave(t, .12, 2), 0), belly=(-7 * hoop * up, 0, 0), spine=(11 * hoop * up, -5 * pull * up - 6 * along * wave(t, .12, 2), 0),
             chest=(6 * hoop * up - 1, -5 * pull * (up + along), -4 * pull * up), neck=(-6, 0, 14), head=(-14 - 5 * hoop, 6 - 4 * pull * up, 62 + 6 * pull))
    for q, ph in (('L', 0), ('R', .34)):
        u = (t + ph) % 1
        off, lift = hold(u, duty), 0 if still else lifted(u, duty)
        sg = 1 if q == 'L' else -1
        a.hand(q, (.185 + sg * along * away * off, WALL + .048 + .060 * lift, .965 + up * reach * off + along * .05 * lift), (1, .5, -.5), (.12, 0, 1), (0, -1, 0), of='world')
    for q, ph in (('R', .62), ('L', .76)):
        u = (t + ph) % 1
        off, lift = hold(u, duty), 0 if still else lifted(u, duty)
        sg = 1 if q == 'L' else -1
        a.leg(q, (sg * (.150 + sg * along * away * off * .7), WALL + .118 + .045 * lift, .165 + up * reach * off * .52), (sg * 1, -.35, .35), euler(-56, 0, sg * 20))
    a.curl(.2)
    a.ear(6 + 10 * hoop, 8, 6 * pull)
    # The ear next to the wall is flattened to its head.
    a.p.rots['earR'] = euler(0, -20, 0)
    a.p._one('earR')
    a.p._below('earR')
    return a.tail(-50 - 14 * hoop, 0, 9, 0, wag=0 if still else 8, late=.2, t=t)


clip('climb', UP / .7, 28, loops=True, goes=UP)(lambda t: climbing(t, 1))
clip('climb along', .42 / .7, 24, loops=True, goes=.42)(lambda t: climbing(t, 0, 1))


@clip('cling', 3.6, 24, loops=True)
def cling(t):
    """It holds on, and sighs."""
    a = climbing(.18, .4, 0, True)
    p = a.p
    sigh = float(keys(t, (0, 0), (.30, 1), (.42, 1), (.66, -.3), (1, 0), loop=True))
    p.rots['head'] = p.rots['head'] @ euler(-5 * sigh, 0, 0)
    p._one('head')
    p._below('head')
    return a


HANG = .56


def under(t, going):
    """Under a ceiling by all four paws, with the whole of its middle hanging down like a hammock, looking at where it is going."""
    duty = .66
    r = m(HANG) * duty / 2 * going
    sag = 1 + .25 * cos(t, .1, 2) * going
    a = body(at=(.030 * wave(t) * going, .315, CEILING - .262 - HIP), whole=(-90, 0, 180), hips=(-13 * sag, 8 * wave(t, .05) * going, 0), belly=(8 * sag, 0, 0), spine=(12 * sag, 0, 0), chest=(4, -4 * wave(t, .05) * going, 0), neck=(-26, 0, 0), head=(-52, 6 * wave(t, .1) * going, 0))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        sg = 1 if q == 'L' else -1
        a.hand(q, (.140, -.290 - r * hold(u, duty), CEILING - .050 - .050 * lifted(u, duty) * going), (.9, .1, -.5), (0, -1, .05), (0, 0, 1), of='world')
        u = (t + ph + .56) % 1
        a.leg(q, (sg * .115, .345 - r * hold(u, duty) * .8, CEILING - .040 - .035 * lifted(u, duty) * going), (sg * .7, -.2, -1), euler(180, 0, 0))
    a.curl(.45)
    # The ears hang down, which is up.
    a.ear(0, 0, 0)
    for s, sg in (('L', 1), ('R', -1)):
        a.p.rots['ear' + s] = euler(86, 0, 0)
        a.p._one('ear' + s)
        a.p._below('ear' + s)
    return a.tail(-66, 0, 4, 0, wag=6 + 4 * going, late=.2, t=t, along=.1)


clip('hang along', HANG / .6, 28, loops=True, goes=HANG)(lambda t: under(t, 1))


@clip('hang', 3.6, 24, loops=True)
def hang(t):
    a = under(.16, .4)
    p = a.p
    p.rots['head'] = p.rots['head'] @ euler(3 * wave(t), 0, 5 * wave(t, .2))
    p._one('head')
    p._below('head')
    return a.tail(-66, 0, 4, 0, wag=10, t=t, along=.1)


ROPE = .56


def roping(t, going, pulled=0.):
    """Paw over paw, the rest of it hanging a long way below and swinging after, with the rope between its back feet."""
    duty = .62
    r = m(ROPE) * duty / 2 * going
    p, kick = wave(t, .05) * going, wave(t, .22, 2) * going
    a = body(at=(.012 * wave(t, .24) * going, .205, GRIP - 1.020), hips=(-6 + 14 * pulled + 5 * kick, 8 * wave(t, .24) * going, 0), belly=(4 * kick, -4 * p, 0), spine=(2 - 3 * kick, -5 * p, 0), chest=(4, -6 * p, 6 * p), neck=(-12, 0, 16), head=(-10, 5 + 3 * p, 56))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        lift = lifted(u, duty) * going
        a.hand(q, (.044 + .03 * lift, .010 + .02 * lift, GRIP + (.042 if q == 'L' else -.042) + r * hold(u, duty)), (1, .1, -.9), (-.3, -.4, .9), (-.9, .1, 0), of='world')
    y = .030 + .22 * pulled
    a.leg('L', (.046, y - .010 * kick, GRIP - 1.175 + .045 * kick + .03 * pulled), (.9, -1, .2), euler(-10 + 60 * pulled, 0, -30))
    a.leg('R', (-.046, y + .014 - .010 * kick, GRIP - 1.225 + .045 * kick), (-.9, -1, .2), euler(-10 + 64 * pulled, 0, 30))
    a.curl(.95)
    a.ear(6 + 40 * pulled, 8 + 5 * p, 4 + 20 * pulled)
    return a.tail(-58 + 40 * pulled, 6 * p, 6 - 3 * pulled, 0, wag=7, late=.2, t=t)


clip('rope', ROPE / 1.2, 24, loops=True, goes=ROPE)(lambda t: roping(t, 1))


@clip('rope still', 3.2, 16, loops=True)
def rope_still(t):
    return roping(.2, .25).tail(-58, 0, 6, 0, wag=9, t=t)


@clip('rope pulled', .8, 14, loops=True)
def rope_pulled(t):
    return roping(.15, .2, 1).ear(56 + 14 * wave(t), 12, 20 * wave(t, .15)).tail(-14, 0, 2, 0, wag=9, t=t, along=.12)


@clip('over the edge', .55, 24)
def over(t):
    """Up over a ledge a length at a time: chin, elbows, a great deal of middle; and then it stands up and pats its pockets."""
    k = float(keys(t, (0, 0), (.30, 1), (.56, 1), (1, 0)))
    hang_ = 1 - ease(t / .46)
    round_ = math.sin(math.pi * hang_)
    a = body(at=(0, .15 * k, -.110 * k - .012), hips=(4 + 48 * k, 0, 0), belly=(2 + 6 * k, 0, 0), spine=(4 + 6 * k, 0, 0), chest=(8 + 4 * k, 0, 0), neck=(4 - 14 * k, 0, 0))
    a.foot('L', .100, -.025 + .120 * k + .04 * hang_, .014 * math.sin(math.pi * t) - .10 * hang_, 24 * hang_, 14, 24 * k)
    a.foot('R', .100, .020 + .200 * k, .010 * math.sin(math.pi * t) - .10 * hang_, 30 * k + 10 * hang_, 14, 14 * k)
    kk = max(k, hang_)
    for q in 'LR':
        at = (lerp(.150, .165, kk) + .04 * round_, lerp(-.235, -.285, kk) - .19 * round_, lerp(lerp(.600 + F.LIFT, .055, k), 1.010, hang_))
        a.hand(q, at, (1, .7, -.3 + .4 * k), (-.5 * (1 - kk), lerp(-.6, -1, kk), lerp(-.3, .1, kk)), (-.3 * (1 - kk), .5 * (1 - kk), -1), of='world')
    a.nose(-3 * k - 3, 0, 0)
    a.curl(.25)
    a.ear(-16 * k, 8 * k, -10 * k)
    return a.tail(-28 + 6 * k, 0, 15 - 9 * k, 0, tip=.2)


# ---------------------------------------------------------------- with its paws: only the upper body of these is played, over whatever the legs do

def upright(b=0., turn=0., lean=0.):
    a = body(at=(0, 0, -.012), hips=(4, 0, 0), belly=(1, 0, 0), spine=(4 + lean * .5, 0, turn * .4), chest=(8 - b + lean * .5, 0, turn * .6), neck=(4, 0, 0))
    feet(a)
    a.nose(-3, 0, 2)
    a.ear(2, 2)
    return a.tail(-28, 0, 15, 0, tip=.2)


@clip('carry', 3.2, 16, loops=True)
def carry(t):
    """Under its chin in both paws, like a tray it has carried for years."""
    b = wave(t)
    a = upright(b, 0, -5)
    for q in 'LR':
        a.hand(q, (.105, -.290, .690 + .004 * b), (1, .1, .15), (-.45, -1, .18), (-1, .12, .15))
    a.curl(.55)
    a.nose(-6, 0, 0)
    return a


@clip('aim', 2.8, 16, loops=True)
def aim(t):
    """It has no crossbow. It points, as its family has always pointed: nose, paw and tail in one line, and not a hair moving."""
    b = wave(t) * .4
    a = body(at=(0, -.020, -.020), hips=(12, 0, 0), belly=(4, 0, 0), spine=(6, 0, 0), chest=(8 - b, 0, 0), neck=(4, 0, 0))
    a.foot('L', .095, .060, 0, 18, 10).foot('R', .095, -.050, 0, 0, 10)
    z = SHOULDER - .035
    a.hand('R', (.175, -.430, z + .003 * b), (1, .4, -.5), (0, -1, .05), (-.3, 0, -1), of='world')
    a.hand('L', (.150, -.330, z - .150), (1, .5, -.3), (-.2, -.5, -1), (0, .8, -.4), of='world')
    a.curl(.6, .15)
    a.nose(-5, -5, 5, 1)
    a.ear(-10, 8, -4)
    return a.tail(12, 0, 0, 0)


@clip('shot', .30, 9)
def shot(t):
    k = float(keys(t, (0, .4), (.2, 1), (1, 0)))
    b = aim(0)
    p = b.p
    a = body(at=(0, -.020 + .02 * k, -.020), hips=(12 - 5 * k, 0, 0), belly=(4, 0, 0), spine=(6, 0, 0), chest=(8 - 5 * k, 0, 0), neck=(4, 0, 0))
    a.foot('L', .095, .060, 0, 18, 10).foot('R', .095, -.050, 0, 0, 10)
    z = SHOULDER - .035
    a.hand('R', (.175, -.430 + .03 * k, z + .05 * k), (1, .4, -.5), (0, -1, .05 + .4 * k), (-.3, 0, -1), of='world')
    a.hand('L', (.150, -.330, z - .150), (1, .5, -.3), (-.2, -.5, -1), (0, .8, -.4), of='world')
    a.curl(.6, .15)
    a.nose(-5 + 6 * k, -5, 5, 1)
    a.ear(-10 - 16 * k, 8 + 8 * k, -4 - 10 * k)
    return a.tail(12 + 10 * k, 0, 0, 0)


@clip('throw', 1.0, 32)
def throw(t):
    """As one bowls: a long step, the arm through and up after it, down on one knee to watch it go; and a nod."""
    out = float(keys(t, (0, 0), (.18, 1), (.56, .95), (.86, 0), (1, 0)))
    step_ = float(keys(t, (0, 0), (.20, 1), (.56, 1), (.88, 0), (1, 0)))
    nod = max(0, math.sin(math.pi * (t - .46) / .12)) if .46 < t < .58 else 0
    a = body(at=(0, -.050 * step_, -.075 * step_ - .012), hips=(4 + 16 * step_, 0, 8 * out), belly=(1 + 3 * step_, 0, 0), spine=(4 + 5 * out, 0, 8 * out), chest=(8 + 2 * out, 0, 12 * out), neck=(4, 0, 0))
    lift = max(0, math.sin(math.pi * min(1, t / .2))) if t < .2 else max(0, math.sin(math.pi * ease((t - .56) / .32)))
    a.foot('L', .100, -.025 - .130 * step_, .030 * lift, 0, 10, 14 * step_).foot('R', .100, .020 + .110 * step_, 0, 40 * step_, 10, 6 * step_)
    a.hand('R', lerp(A(.120, -.270, .640), A(.060, -.320, 1.060), out) + A(0, -.05, -.10) * math.sin(math.pi * out), (1, .5, -.5), lerp(A(-.35, -.9, -.2), A(.05, -.75, .75), out), lerp(A(-.6, .3, -.6), A(-.2, .6, .7), out))
    a.hand('L', lerp(A(.150, -.235, .600), A(.300, .060, .690), out), (1, .6, -.5), lerp(lerp(A(-.6, -.75, -.4), A(.1, -.5, -1), min(1, out * 2)), A(.6, .3, -.5), max(0, out * 2 - 1)), lerp(A(-.3, .6, -.5), A(0, 0, -1), out))
    a.curl(.3, .5 * (1 - ease(t / .12)) + .05)
    a.nose(2 * out - 3 - 10 * nod, 0, 0)
    a.ear(18 * out + 10 * nod, 6 * out + 2, 12 * out)
    return a.tail(-28 + 44 * step_, 0, 15 - 10 * step_, 0, tip=.2)


@clip('pick up', .72, 40)
def pick_up(t):
    """It does not pick a thing up; it digs it up. Down, four quick strokes, dirt or no dirt, and there it is."""
    k = float(keys(t, (0, 0), (.24, 1), (.62, 1), (1, 0)))
    done = ease((t - .58) / .38)
    dig = math.sin((t - .22) * 2 * math.pi * 7.2) if .22 < t < .60 else 0
    a = body(at=(0, .10 * k, -.075 * k - .012), hips=(4 + 50 * k, 0, 0), belly=(1 + 10 * k, 0, 0), spine=(4 + 8 * k, 0, 0), chest=(8 + 2 * k, 0, 4 * dig), neck=(4 - 6 * k, 0, 0))
    a.foot('L', .120, -.025 + .07 * k, 0, 0, 18, 24 * k).foot('R', .120, .020 + .07 * k, 0, 0, 18, 24 * k)
    p = a.p.solved['chest'][1]
    for s, sg in (('L', 1), ('R', -1)):
        low = A(.085, -.330 + .060 * dig * sg, .105 + .045 * max(0, dig * sg))
        up = A(.150, -.235, .600 + F.LIFT)
        a.hand(s, lerp(lerp(up, low, min(1, k + done)), A(.090, -.300, .700 + F.LIFT), done), (1, .7, .1), lerp(lerp(A(-.6, -.7, -.3), A(0, -.6, -1), min(1, k + done)), A(-.30, -1, .18), done), lerp(lerp(A(-.3, .6, -.5), A(0, .9, -.4), min(1, k + done)), A(-1, .12, .15), done), of='world')
    a.nose(-3 - 20 * k, 0, 0)
    a.curl(.3)
    a.ear(10 * k + 14 * dig, 10 * k, 14 * dig)
    return a.tail(-28 + 24 * k, 0, 15 - 13 * k, 0, wag=14 * k, t=t, n=6, tip=.2)


@clip('sit', 6.4, 52, loops=True)
def sit(t):
    """On anything 0.46 m high, feet straight out before it. It nods off, a little further each time, and is awake, and was all along."""
    drop = float(keys(t, (0, 0), (.16, 0), (.30, .45), (.34, .30), (.50, .80), (.54, .62), (.70, 1.1), (.725, -.35), (.80, 0), (1, 0), loop=True))
    wake = float(keys(t, (0, 0), (.70, 0), (.725, 1), (.86, 0), (1, 0), loop=True))
    b = wave(t, 0, 2)
    seat = m(.46) + .110
    a = body(at=(0, .03, seat - HIP), hips=(-6, 0, 0), belly=(4, 0, 0), spine=(6 + 4 * drop, 0, 0), chest=(9 + 1.2 * b + 7 * drop, 3 * drop, 0), neck=(4 + 8 * drop, 0, 0))
    for q, sg in (('L', 1), ('R', -1)):
        a.leg(q, (sg * .115, -.215, seat - .060 + .010 * sg * wave(t, .2, 2)), (sg * .3, -.3, 1), euler(-62, 0, sg * 16))
    thumbs(a, 'L', -.02 * drop), thumbs(a, 'R', -.02 * drop)
    a.curl(.5)
    a.nose(-4 - 34 * drop + 6 * wake, 10 * wake, 9 * drop)
    a.ear(2 - 12 * drop + 14 * wake, 3 + 16 * wake, 8 * wake)
    return a.tail(-8, 40, 6, 12, wag=5 + 14 * wake, t=t, n=4, along=.08)


# ---------------------------------------------------------------- for the scenes of a heist

HELD = (.100, -.300, SHOULDER - .050)


def taking(t, h):
    """Nose first: it smells the thing over before it touches it. Then up with it, out to where it can see it, and yes, that is the one."""
    k = Taking(t)
    low = 1 - (h - .6) / .3
    nod = sum(max(0, math.sin(math.pi * (t - s) / .07)) for s in (.78, .86) if s < t < s + .07)
    a = body(at=(0, .030 * k.lean, -.012 - .030 * low * k.lean), hips=(4 + k.lean * (9 + 10 * low), 0, 0), belly=(1 + k.lean * (5 + 6 * low), 0, 0), spine=(4 + k.lean * (4 + 6 * low) - 4 * k.up, 0, 0), chest=(8 + 2 * k.lean - 9 * k.up, 0, 0), neck=(4, 0, 0))
    a.foot('L', .100, -.045, 0, 0, 14, 12 * low * k.lean).foot('R', .100, .035, 0, 0, 14, 12 * low * k.lean)
    a.take(k, (.150, -.235, .600 + F.LIFT), (.095, -m(.44), m(h + .082)), HELD, bend=(1, .5, -.4), rest_d=((-.75, -.35, -.45), (0, 1, .1)))
    a.curl(.4 + .2 * k.grip)
    a.nose(-3 + 5 * k.lean - 5 * k.up - 8 * nod, 0, 6 * k.look)
    a.ear(2 - 6 * k.lean + 7 * nod, 2, 5 * nod - 4 * k.lean)
    return a.tail(-28 + 14 * k.lean, 0, 15, 0, wag=6 + 12 * k.up, t=t, n=4, along=.05, tip=.2)


clip('take', Taking.SECONDS, 38, marks={'taken': Taking.TAKEN})(lambda t: taking(t, .6))
clip('take high', Taking.SECONDS, 38, marks={'taken': Taking.TAKEN})(lambda t: taking(t, .9))


@clip('put away', .9, 30, marks={'gone': .42})
def put_away(t):
    """Down into the deep pocket at its right side, well down; and two pats, to be sure of it."""
    go = ease(t / .36)
    deep = float(keys(t, (0, 0), (.34, 0), (.47, 1), (.60, 0), (1, 0)))
    pat = sum(max(0, math.sin(math.pi * (t - s) / .10)) for s in (.66, .79) if s < t < s + .10)
    end = ease((t - .86) / .14)
    side = go * (1 - ease((t - .78) / .22))
    a = body(at=(0, 0, -.012 - .012 * deep), hips=(4, 0, -5 * side), belly=(1 + 2 * deep, -2 * side, -4 * side), spine=(4 * go, -2 * side, -5 * side), chest=(-1 + 9 * go, -3 * side - 4 * deep, -6 * side), neck=(4, 0, 0))
    a.foot('L', .100, -.045 + .020 * end, 0, 0, 14).foot('R', .100, .035 - .015 * end, 0, 0, 14)
    # Of its body, not of its chest: that is where the pocket is.
    pocket = A(.150, -.255, .600 - .055 * deep + .035 * pat)
    left = A(-.045, -.300, .625 - .020 * deep)
    rest = A(.150, -.235, .600 + F.LIFT)
    r = lerp(lerp(a.spot('R', HELD), a.spot('R', pocket, 'belly'), go), a.spot('R', rest), end)
    l = lerp(lerp(a.spot('L', HELD), a.spot('L', left, 'belly'), go), a.spot('L', rest), ease((t - .52) / .30))
    a.put('R', r + A(0, -.04, 0) * math.sin(math.pi * go), (1, .5, -.3), lerp(lerp(A(-.35, -1, .25), A(-.2, -.1, -1), go), A(-.75, -.35, -.45), max(end, .6 * (t > .62) * ease((t - .62) / .1))), lerp(lerp(A(-1, .12, .15), A(-.3, 1, 0), go), A(0, 1, .1), end))
    a.put('L', l + A(0, -.05, 0) * math.sin(math.pi * go), (1, .5, -.4), lerp(lerp(A(-.35, -1, .25), A(-.8, -.3, -.7), go), A(-.75, -.35, -.45), ease((t - .52) / .30)), lerp(lerp(A(-1, .12, .15), A(0, 1, -.3), go), A(0, 1, .1), ease((t - .52) / .30)))
    a.curl(.5)
    a.nose(-8 - 10 * side + 5 * end - 3 * pat, -26 * side, 0)
    a.ear(2 + 4 * pat, 2, 4 * pat)
    return a.tail(-28, 0, 15, 0, wag=18, t=t, n=2, along=.05, tip=.2)


@clip('wave on', 1.5, 36)
def wave_on(t):
    """A nod to one side, and the paw goes twice, low and slow, as one brings on a cart. In your own time."""
    k = float(keys(t, (0, 0), (.18, 1), (.84, 1), (1, 0)))
    scoop = .5 - .5 * math.cos(2 * math.pi * float(keys(t, (0, 0), (.20, 0), (.50, 1), (.80, 2), (1, 2))))
    nod = float(keys(t, (0, 0), (.10, 1), (.24, 0), (.44, 0), (.56, 1), (.72, 0), (1, 0)))
    a = body(at=(0, 0, -.012), hips=(4, 0, 4 * k), belly=(1, 0, 4 * k), spine=(4, 0, 5 * k), chest=(8 - 3 * k, 0, 7 * k), neck=(4, 0, 0))
    feet(a)
    thumbs(a, 'R')
    a.hand('L', lerp(A(.150, -.235, .600 + F.LIFT), lerp(A(.300, -.180, SHOULDER - .180), A(.215, -.235, SHOULDER + .075), scoop), k), (1, .6, -.4), lerp(A(-.75, -.35, -.45), lerp(A(.55, -.70, -.35), A(-.35, -.30, 1), scoop), k), lerp(A(0, 1, .1), lerp(A(-.6, .1, .8), A(-.6, .9, .1), scoop), k))
    a.curl(.4, .5)
    a.nose(-3 - 9 * nod * k, 40 * k, 5 * k)
    a.ear(2 + 6 * nod, 3, 5 * nod)
    return a.tail(-28, 0, 15, 0, wag=20, t=t, n=2, along=.05, tip=.2)


def out_of_hole(t):
    """A cap comes up out of the ground, and a candle, and looks both ways. Then paws; then a great deal of dachshund; and it
    shakes the earth off, from the nose to the tail, and stands up and is respectable."""
    hole = m(.60)

    def below(deep, head=(0, 0, 0), ear=0.):
        """Upright in the hole, so far down."""
        a = body(at=(0, hole, -deep), hips=(2, 0, 0), chest=(4, 0, 0), neck=(4, 0, 0))
        a.leg('L', (.09, hole + .01, .05 - deep), (0, -1, 0), euler(0, 0, 0)).leg('R', (-.09, hole + .01, .05 - deep), (0, -1, 0), euler(0, 0, 0))
        for s in 'LR':
            a.hand(s, (.150, -.180, SHOULDER - .08), (1, .5, -.3), (-.1, -.7, .7), (-.2, .3, -1))
        a.curl(.3).nose(*head)
        a.ear(ear, 3)
        return a.tail(-60, 0, 4, 0, tip=.2)
    a0 = below(1.72)
    a1, a2, a3 = below(.93, (6, 0, 0)), below(.90, (4, 48, 4)), below(.89, (4, -46, -4))

    def paws_on(a, y, x=.135):
        for s in 'LR':
            a.fore(s, x, y)
        return a.curl(.2)
    a4 = body(at=(0, hole, -.720), hips=(14, 0, 0), belly=(2, 0, 0), spine=(4, 0, 0), chest=(4, 0, 0), neck=(-4, 0, 0))
    a4.leg('L', (.10, hole + .06, -.67), (0, -1, 0), euler(20, 0, 0)).leg('R', (-.10, hole - .02, -.64), (0, -1, 0), euler(20, 0, 0))
    paws_on(a4, hole - m(.30) - .100).nose(4, 0, 0).ear(4, 5).tail(-60, 0, 4, 0, tip=.2)
    # Hauled out as far as the middle, and stuck there a moment, its hind legs hard at work.
    a5 = body(at=(0, hole + .02, -.400), hips=(52, 0, 0), belly=(16, 0, 0), spine=(14, 0, 0), chest=(-2, 0, 0), neck=(-14, 0, 0))
    a5.leg('L', (.10, hole + .10, -.31), (0, -1, 0), euler(40, 0, 0)).leg('R', (-.10, hole + .03, -.26), (0, -1, 0), euler(40, 0, 0))
    paws_on(a5, hole - .78).nose(6, 0, 0).ear(8, 8, 6).tail(-40, 0, 8, 0, tip=.2)

    def stuck(t):
        """The same, kicking."""
        k = math.sin(t * 2 * math.pi * 21)
        a = body(at=(0, hole + .010 + .012 * k, -.385 + .012 * k), hips=(54 + 3 * k, 5 * k, 0), belly=(16, 0, 0), spine=(14, 0, 0), chest=(-2, -3 * k, 0), neck=(-14, 0, 0))
        a.leg('L', (.10, hole + .10 + .036 * k, -.29 + .036 * k), (0, -1, 0), euler(40 + 12 * k, 0, 0)).leg('R', (-.10, hole + .04 - .036 * k, -.26 - .036 * k), (0, -1, 0), euler(40 - 12 * k, 0, 0))
        paws_on(a, hole - .78).nose(6, 0, 4 * k).ear(8 + 6 * k, 8, 6)
        return a.tail(-30, 0, 8, 0, tip=.2)

    # And out it comes, all at once.
    out = body(at=(0, hole - .14, -.130), hips=(74, 0, 0), belly=(8, 0, 0), spine=(6, 0, 0), chest=(-3, 0, 0), neck=(-14, 0, 0))
    out.leg('L', (.11, hole - .05, .02), (0, -1, 0), euler(30, 0, 0)).leg('R', (-.11, hole - .01, .0), (0, -1, 0), euler(30, 0, 0))
    paws_on(out, -.18, .130).nose(3, 0, 0).ear(20, 8).tail(-40, 0, 7, 0, tip=.2)

    def fours(t):
        """Out, and shaking: the head begins it, and the tail has it last."""
        on = float(keys(t, (0, 0), (.73, 0), (.76, 1), (.88, 1), (.92, 0), (1, 0)))
        w = lambda late: on * math.sin((t - .74 - late) * 2 * math.pi * 21)
        a = body(at=(0, .29, .245 - HIP + .010 * abs(w(0))), hips=(86, 13 * w(.020), 0), belly=(2, 9 * w(.014), 0), spine=(0, 9 * w(.008), 0), chest=(-4, 13 * w(.003), 0), neck=(-14, 0, 0))
        a.foot('L', .115, .245, 0, 0, 12, 10).foot('R', .115, .285, 0, 0, 12, 10)
        a.fore('L', .125, -.330).fore('R', .125, -.300)
        a.nose(-2, 0, 24 * w(0)).curl(.1)
        a.ear(10 + 32 * abs(w(.010)), 10 + 24 * w(.010), 12 * w(.016))
        return a.tail(-50, 0, 6, 0, wag=0, tip=.2)
    return through(t, F.RIG, (0, a0), (.10, a1), (.13, a1), (.18, a2), (.22, a2), (.28, a3), (.32, a3), (.42, a4), (.47, a4), (.54, a5), (.56, stuck), (.62, stuck), (.68, out), (.75, fours), (.90, fours), (1, stand(0)))


clip('out of the hole', 2.9, 87)(out_of_hole)


# ---------------------------------------------------------------- moving crates

CRATE = -m(.59)                      # a crate's near face, before it (src/minigames/push/): 0.82 m each way
SHOVE = .50                          # metres in one time through, pushing or pulling: two to a square


def shoving(t, moving=1., strain=0.):
    """Its chest to it and its chin over the top, and all of a long dog behind that. The back legs do the work."""
    duty = .62
    reach = m(SHOVE) * duty
    heave = cos(t, .1, 2)
    a = body(at=(.018, .118 - .010 * heave * moving - .008 * strain, .330 - HIP + .008 * cos(t, .3, 2)), hips=(36 + 2 * heave, 0, 5 * wave(t) * moving), belly=(3 + 2 * heave, 0, 0), spine=(1, 0, -2), chest=(-3, -3, -3), neck=(-10, 0, 0))
    for s, late in (('L', 0), ('R', .5)):
        y, z, q = step(t + late, reach * .40, reach * .60, duty, .050, 0, 44, 46) if moving else (-.03 if s == 'L' else .13, 0, 34)
        slip = .035 * max(0, wave(t, late)) ** 2 * (1 - moving)
        a.foot(s, .120, .250 + y + slip, z, q, 8, 16)
    for s, z in (('L', .560), ('R', .500)):
        a.put(s, (.205, CRATE + .040, z), (1, .6, -.5), (.10, -.10, 1), (0, -1, -.1))
    a.curl(.05)
    a.level_head((-8 + 4 * heave, 4, 5), .95)
    a.ear(8 + 6 * heave, 10, 5)
    return a.tail(-30 + 5 * heave, 0, 9, 0, wag=5, t=t, along=.08, tip=.2)


clip('push', SHOVE / 3.1, 24, loops=True, goes=SHOVE)(shoving)
clip('lean on it', 1.3, 24, loops=True)(lambda t: shoving(t, 0., wave(t, 0, 2)))


@clip('pull', SHOVE / 2.8, 24, loops=True, goes=SHOVE)
def pull(t):
    """Teeth in its top edge, a paw either side of them, haunches down, and backwards, like any dog with a rope."""
    duty = .54
    reach = m(SHOVE) * duty
    tug = cos(t, .15, 2)
    a = body(at=(.010 * wave(t), .225 + .012 * tug, .275 - HIP), hips=(22 - 2 * tug, 0, 0), belly=(6, 3 * wave(t), 0), spine=(8, 0, 0), chest=(6, -3 * wave(t), 0), neck=(4, 0, 0))
    for s, late in (('L', 0), ('R', .5)):
        # It goes backwards, so its paws do too.
        y, z, q = step(-(t + late), reach * .5, reach * .5, duty, .034, 0, 14, 24)
        a.foot(s, .135, .170 + y, z, q, 16, 34)
        a.put(s, (.175, CRATE + .055, m(.82) + .012), (1, .5, -.4), (-.1, -1, -.1), (-.2, -.1, -1))
    a.level_head((6 + 4 * tug, 7 * wave(t), 0), .95)
    a.curl(.7)
    a.ear(-4 + 7 * tug, 6, 6)
    return a.tail(-40, 0, 12, 0, wag=22, t=t, n=2, along=.07, tip=.2)


@clip('proud', 2.5, 48, near=3)
def proud(t):
    """Up; dusts one paw on its coat; chest out, nose in the air, and the tail says the rest."""
    up = float(keys(t, (0, 0), (.22, 1), (1, 1)))
    dust = sum(max(0, math.sin(math.pi * (t - s) / .11)) for s in (.26, .38) if s < t < s + .11)
    rock = wave(t, 0, 2) * up
    a = body(at=(0, -.006 * up, -.012 + .012 * up), hips=(4 - 6 * up, 0, 0), belly=(2 - 4 * up, 0, 0), spine=(4 - 7 * up, 0, 3 * up), chest=(8 - 17 * up, 0, 4 * up), neck=(4 - 8 * up, 0, 0))
    feet(a)
    a.hand('L', A(.150, -.235, .600) + A(.090 * up, .175 * up, -.045 * up), (1, .6, -.3), lerp(A(-.75, -.35, -.45), A(-.8, -.35, -.3), up), lerp(A(0, 1, .1), A(-.2, 1, 0), up))
    a.hand('R', A(.150, -.235, .600) + A(-.030, -.025, .085 + .030 * dust) * up, (1, .45, -.4), (-.75, -.35, -.10), (0, 1, .1))
    a.curl(.6, .4)
    a.nose(20 * up + 2 * rock, 14 * up, 3 * rock)
    a.ear(14 * up, 4, 4 * up)
    return a.tail(-28 + 34 * up, 0, 15 - 4 * up, 0, wag=10 + 24 * up, t=t, n=5, along=.05, tip=.2)


# ---------------------------------------------------------------- with another of them

def _dress(a, t, glad, wag, bars=False):
    a.ear(4 - 6 * glad, 4, 3)
    return a.tail(-28 + 24 * glad, 0, 15, 0, wag=wag, t=t, n=4, along=.05, tip=.2)


def _hung(a, t, kick):
    a.ear(2, 3 + 8 * kick, 4)
    return a.tail(-92, 0, -16, 0, wag=2 + 5 * kick, t=t, along=.06)


friends.add(clip, friends.Kin(F, body, _dress, wide=.097, snout=(0, -.576, 1.15), near=-.10, twist=1.2, turned=-72, lean=4, flap=.55, girth=.15, arm=.314, yaw=14, out=.10, cheek=-72, squat=.06, held=.76, curls=1.5, hung=_hung), stand)
