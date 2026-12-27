"""How the mouse moves: every clip the game plays, each a function of how far through itself it is.

Who it is, in movement. It is nervous and quick, and brave when it counts. It weighs nothing: it goes in bursts and then
freezes, bolt upright, to listen. Its paws are never apart from one another for long, and its elbows are in. Its tail holds
the keys well away from it so that they cannot ring; when it sneaks, it trusts nobody with them and carries its own tail.

A clip that covers ground says how much in `goes` (metres in one time through), and the game plays it at the pace of the
ground, so that the feet stay where they are put. `loops` goes round.
"""
import math
import friends
import numpy as np
import mouse_shape as F
from acting import Actor, Taking, ease, hold, keys, lifted, repertoire, step, through, wave
from crewkit import A, euler, lerp

CLIPS, clip = repertoire()
m = lambda metres: metres / F.SCALE

# where things are at rest, in the model's units
HIP, SHOULDER = F.RIG.at('hips')[2], F.RIG.at('armL')[2]
WALL = -m(.25)                       # the wall's face, before it
CEILING = m(1.85)
ROPE_END = m(1.65)
cos = lambda t, late=0., n=1: math.cos(2 * math.pi * (t * n - late))


class Mouse(Actor):
    """Heights of its paws are given as on the first drawing of it, whose legs were shorter; `up=0` for those that hold something."""

    def hand(self, s, at, bend, d, palm, of='chest', up=F.LIFT):
        return super().hand(s, (at[0], at[1], at[2] + up), bend, d, palm, of)

    def put(self, s, at, bend, d, palm):
        return self.hand(s, at, bend, d, palm, of='world', up=0)


def paws(a, out=.045, fwd=.165, z=.395, turn=0.):
    """Its paws held together before its chest, which is where they live. turn: one rolls over the other."""
    a.hand('L', (out, -fwd - .010 * turn, z + .014 * turn), (1, .3, -.5), (-.6, -.3, .7), (-.3, .8, 0))
    a.hand('R', (out, -fwd + .010 * turn, z + .005 - .014 * turn), (1, .3, -.5), (-.6, -.3, .7), (-.3, .8, 0))
    return a


def keep_keys(a, t=0., up=0., wag=2., swing=0., n=1):
    """The tail as it is when nothing is wrong: down, out to its left and up again, with the keys held off."""
    a.tail(-52 + up * .4, 34, 24 + up * .12, 14, wag=wag, t=t, n=n, along=.08, tip=-.15)
    return a.hangs((swing * .5, swing, 0))


def own_tail(a, at=(0, -.215, .30), t=0.):
    """Its tail brought round its left side to its own paws, and the keys in them."""
    p = a.p
    o = p.solved['hips'][1]
    x, y, z = at
    p.chain(F.TAIL, [o + A(.02, .095, -.03), (.13, .165, .16), (.262, .05, .16), (.245, -.08, .21), (.12, -.17, z - .01), (.03, y - .03, z + .04), (-.07, y, z + .10)])
    a.hand('L', (x + .062, y + .03, z + .005), (1, .4, -.3), (-.7, -.6, .1), (-.2, .5, -.5), of='world')
    a.hand('R', (-x + .062, y + .015, z + .02), (1, .4, -.3), (-.7, -.6, .1), (-.2, .5, -.5), of='world')
    return a.hangs((8, 0, 0))


def body(at=(0, 0, 0), hips=(0, 0, 0), chest=(0, 0, 0), spine=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), whole=(0, 0, 0)):
    return Mouse(F, at=at, whole=whole, hips=hips, spine=spine, chest=chest, neck=neck, head=head)


def pricked(a, k):
    """The ear that will not stay up, put up by as much as `k`."""
    a.p.rots['tipR'] = euler(-F.FLOP * .85 * k, 0, 0)
    a.p._one('tipR')
    return a


# ---------------------------------------------------------------- on its feet

@clip('stand', 3.2, 32, loops=True)
def stand(t):
    """Small breaths, quickly; the paws go round one another; its weight on its heels, ready to be elsewhere."""
    b = wave(t, 0, 4)
    look = float(keys(t, (0, 0), (.30, 0), (.36, 1), (.62, 1), (.68, 0), (1, 0), loop=True))
    a = body(at=(0, 0, -.006 + .002 * b), hips=(2, 0, -4), spine=(1, 0, 2), chest=(3 - 1.6 * b, 0, 3), neck=(-2, 0, 0), head=(2 + .8 * b, 4 - 7 * look, -3 + 9 * look))
    a.foot('L', .064, -.012, 0, 0, 10).foot('R', .060, .012, 0, 0, 9)
    paws(a, turn=wave(t, 0, 3))
    a.curl(.5)
    a.ears(2 * look, 0, right=-2 * look)
    keep_keys(a, t)
    a.cloth(1 + .6 * b, 0, 0, t)
    return a


@clip('look', 2.8, 48)
def look(t):
    """Up on its toes to listen, all at once: here, there, and behind; still as a post between."""
    up = float(keys(t, (0, 0), (.05, 1.12), (.08, 1), (.84, 1), (.92, -.15), (1, 0)))
    y = float(keys(t, (0, 0), (.10, 0), (.13, 46), (.34, 46), (.38, -44), (.62, -44), (.65, 8), (.84, 8), (.9, 0), (1, 0)))
    body_ = float(keys(t, (0, 0), (.13, 0), (.18, 10), (.36, 10), (.42, -10), (.64, -10), (.69, 0), (1, 0)))
    a = body(at=(0, -.022 * up, .062 * up - .006), hips=(2 - 5 * up, 0, -4 + body_ * .3), spine=(1 - 4 * up, 0, 2 + body_ * .3), chest=(3 - 9 * up, 0, 3 + body_ * .4), neck=(-2, 0, 0), head=(2 - 5 * up, 4 - 6 * up, y - body_))
    a.foot('L', .064, -.012, 0, 50 * max(0, up), 10).foot('R', .060, .012, 0, 50 * max(0, up), 9)
    paws(a, z=.395 + .040 * up, fwd=.150)
    a.curl(.62)
    turn = float(keys(t, (0, 0), (.2, 0), (.24, 1), (.3, 0), (.46, 0), (.5, 1), (.56, 0), (1, 0)))
    a.ears(-12 * up, -8 * up, right=-12 * up + 16 * turn)
    pricked(a, max(0, min(1, up)))
    keep_keys(a, 0, up=44 * up, wag=0)
    a.cloth(1 + 6 * max(0, up))
    return a


@clip('preen', 5.6, 56)
def preen(t):
    """Its own habit: it fetches the keys round with its tail, counts them, one, two, three, looks up in horror, counts again
    quickly, and breathes out: all there."""
    bring = float(keys(t, (0, 0), (.13, 1), (.88, 1), (1, 0)))
    shock = float(keys(t, (0, 0), (.46, 0), (.485, 1), (.60, 1), (.63, 0), (1, 0)))
    relief = float(keys(t, (0, 0), (.76, 0), (.81, 1), (.87, 1), (.95, 0), (1, 0)))
    slow = sum(max(0, math.sin(math.pi * (t - s) / .06)) for s in (.18, .27, .36) if s < t < s + .06)
    fast = sum(max(0, math.sin(math.pi * (t - s) / .025)) for s in (.645, .68, .715) if s < t < s + .025)
    tick = slow + fast
    a = body(at=(0, 0, -.006 - .010 * bring - .008 * relief), hips=(2, 0, -4 * (1 - bring)), spine=(1 + 3 * bring + 4 * relief, 0, 2), chest=(3 + 6 * bring - 11 * shock + 5 * relief, 0, 3), neck=(-2, 0, 0),
             head=(2 + 17 * bring * (1 - shock) - 6 * shock + 3 * tick - 4 * relief, 4 + 3 * tick - 8 * relief, -3 + 6 * bring * (1 - shock)))
    a.foot('L', .064, -.012, 0, 0, 10).foot('R', .060, .012, 0, 0, 9)
    # The left paw has the keys and the right one tells them off.
    paws(a, z=.395)
    x, y, z = .055, -.185, .37
    here = lerp(A(.045, -.165, .395), A(x, y, z), bring)
    a.hand('L', here, (1, .3, -.5), lerp(A(-.6, -.3, .7), A(-.6, -.7, .2), bring), lerp(A(-.3, .8, 0), A(-.1, .2, 1), bring))
    a.hand('R', lerp(A(.045, -.165, .40), A(.000, -.215, z + .055 - .030 * tick), bring), (1, .3, -.3), lerp(A(-.6, -.3, .7), A(-.45, -.6, -.55), bring), lerp(A(-.3, .8, 0), A(-.4, .6, -.4), bring))
    a.curl(.5 + .2 * bring, .5)
    # Each length of the tail swings round to the front.
    a.tail(lerp(-52, -30, bring), lerp(34, 78, bring), lerp(24, 13, bring), lerp(14, 27.5, bring), tip=-.15 * (1 - bring))
    a.hangs((0, 10 * tick * bring, 0))
    a.ears(-14 * shock + 10 * relief, 8 * relief)
    pricked(a, shock)
    a.cloth(1)
    return a


def hips_over(t, front, back, duty, lift, drop, bounce, lean, twist, roll, wide, land, push, toe=6, sway=.010, tuck=42):
    a = body(at=(sway * wave(t, -.03), 0, -drop - bounce * cos(t, .04, 2)), hips=(lean, -roll * wave(t, -.02), -twist * cos(t)))
    p = a.p
    p.rots['spine'] = euler(0, roll * .5 * wave(t, -.02), twist * .5 * cos(t))
    p.rots['chest'] = euler(2, roll * .3 * wave(t, .02), twist * .8 * cos(t))
    p.solved = None
    p.solve()
    for side, ph in (('L', t), ('R', t + .5)):
        y, z, q = step(ph, front, back, duty, lift, land, push, tuck)
        a.foot(side, wide, y, z, q, toe)
    return a


WALK, RUN = m(.52), m(1.04)


@clip('walk', .52 / 1.4, 24, loops=True, goes=.52)
def walk(t):
    """Two steps to anybody else's one, on its toes, with its paws tucked up and its head quite still, except that it is looking."""
    duty = .50
    reach = WALK * duty
    a = hips_over(t, reach * .45, reach * .55, duty, .024, .032, .011, 9, 14, 7, .040, 4, 42)
    # Its head goes from side to side in jerks, a look with every step.
    a.level_head((1 + 3 * cos(t, .16, 2), 4 * wave(t, .1), 13 * max(-1, min(1, 2.2 * wave(t, .1)))), .92)
    b = cos(t, .06, 2)
    paws(a, out=.052, fwd=.160 + .006 * wave(t), z=.385 + .010 * b)
    a.curl(.5)
    a.ears(6 + 5 * cos(t, .22, 2), 2)
    # The keys go along level, whatever the rest of it does.
    a.tail(-24 + 3 * cos(t, .2, 2), 22, 11, 9, wag=5, late=.3, along=.07, t=t, tip=.2).hangs((-10 - 7 * cos(t, .35, 2), 6 * wave(t, .3), 0))
    a.cloth(12 + 3 * cos(t, .2, 2), 5 * wave(t, .16), 3, t, n=2)
    return a


@clip('run', 1.04 / 3.5, 24, loops=True, goes=1.04)
def run(t):
    """Everything at once: long low bounds with its paws out before it, its ears flat, and the keys flying."""
    duty = .25
    reach = RUN * duty
    a = hips_over(t, reach * .42, reach * .58, duty, .034, .040, -.010, 28, 9, 3, .044, 2, 44, 3, tuck=46)
    a.level_head((-4 + 4 * cos(t, .3, 2), 0, 0), .92)
    for side, sg in (('L', 1), ('R', -1)):
        k = -sg * cos(t, .02)
        a.hand(side, (.100, -.150 - .045 * k, .420 + .035 * k), (.9, .3, -.6), (-.05, -1, .35 + .3 * k), (0, -.3, -1))
    a.curl(.05)
    a.ears(48 + 8 * cos(t, .3, 2), 8)
    a.tail(-20 + 4 * cos(t, .22, 2), 0, 3 - 1.5 * cos(t, .42, 2), 0, wag=2, late=.35, along=.09, t=t).hangs((-38 + 5 * cos(t, .5, 2), 4 * wave(t, .4), 0))
    a.cloth(46 + 7 * cos(t, .3, 2), 4 * wave(t, .2), 7, t, n=2)
    return a


def low_down(at=(0, 0, 0), k=1., turn=0.):
    """Bent double over its keys. k: how far."""
    return body(at=(at[0], at[1] + .020 * k, at[2] - .040 * k), hips=(27 * k, 0, turn), spine=(7 * k, 0, 0), chest=(9 * k, 0, 0), neck=(-6 * k, 0, 0))


@clip('crouch', 3.4, 34, loops=True)
def crouch(t):
    """As small as it goes, over its keys, with only its head moving, and that in jumps."""
    b = wave(t, 0, 5)
    y = float(keys(t, (0, 0), (.24, 0), (.27, 24), (.50, 24), (.53, -22), (.78, -22), (.81, 0), (1, 0), loop=True))
    a = body(at=(0, .050, -.098 + .0015 * b), hips=(40, 0, 0), spine=(14, 0, 0), chest=(17, 0, 0), neck=(-10, 0, 0))
    a.foot('L', .088, -.030, 0, 0, 20, 40).foot('R', .084, .030, 0, 22, 16, 40)
    a.level_head((2 + b * .6, 3, y), .95)
    p = a.p.solved['chest'][1]
    own_tail_at(a, p[1] - .165, max(.10, p[2] - .10 - F.LIFT)).hangs((74, 0, 0))
    a.curl(.75)
    a.ears(38 - 30 * abs(y) / 24, 10)
    a.cloth(2, 0, 1, t)
    return a


CREEP = .92           # metres in one time through: a scurry of two strides, and a stop


@clip('creep', CREEP / .9, 40, loops=True, goes=CREEP)
def creep(t):
    """Four quick steps, and a stop, one foot up, to hear whether anybody heard. The game takes it along at one pace, so it
    gets ahead of its place as it scurries and is caught up with as it listens; its feet stay where they are put."""
    G = m(CREEP)
    go = .56          # the share of the time it is on the move
    u = t / go if t < go else 1.
    # It starts and stops dead, but not like a machine.
    gone = float(keys(min(1, u), (0, 0), (.14, .09), (.86, .91), (1, 1)))
    ahead = G * (gone - t) - G * .22
    still = ease((t - go) / .06) * (1 - ease((t - .95) / .05)) if t > go else 0.
    ph = (2 * gone) % 1
    duty, stride = .50, G / 2
    reach = stride * duty
    a = low_down((0, -ahead, -.022 + .084 * still + .008 * cos(ph, 0, 2) * (1 - still)), 1.12 - .99 * still)
    for side, f in (('L', ph), ('R', ph + .5)):
        y, z, q = step(f, reach * .5, reach * .5, duty, .022, 4, 38, 40)
        a.foot(side, .046, y - ahead, z, max(q, 34 * still) if z < .001 else q, 8, 16)
    turn = float(keys(t, (0, 0), (.62, 0), (.655, 30), (.77, 30), (.805, -26), (.93, -26), (.98, 0), (1, 0)))
    a.level_head((-3 - 4 * still, 0, turn), .95)
    p = a.p.solved['chest'][1]
    y0, z0 = p[1] - .205, p[2] - .032 - F.LIFT
    own_tail_at(a, y0, z0).hangs((40 * (1 - still) + 6, 0, 0))
    a.curl(.75)
    a.ears(40 * (1 - still) - 14 * still, 8 * (1 - still) - 9 * still)
    pricked(a, still)
    a.cloth(6 + 8 * (1 - still), 0, 4 * (1 - still), t, n=4)
    return a


def own_tail_at(a, y, z):
    """Its own tail in its paws, wherever its body has got to."""
    o = a.p.solved['hips'][1]
    a.p.chain(F.TAIL, [o + A(.03, .110, -.080), o + A(.15, .190, -.090), o + A(.270, .06, -.070), o + A(.245, -.09, .00), (.12, y + .035, z), (.03, y - .03, z + .04), (-.07, y, z + .10)])
    a.hand('L', (.062, y + .03, z + .005), (1, .4, -.3), (-.7, -.6, .1), (-.2, .5, -.5), of='world')
    a.hand('R', (.062, y + .015, z + .02), (1, .4, -.3), (-.7, -.6, .1), (-.2, .5, -.5), of='world')
    return a.hangs((8, 0, 0))


@clip('set off', .30, 15)
def set_off(t):
    """No thought at all: it is gone, and the rest of it follows."""
    k = float(keys(t, (0, 0), (.38, 1), (.8, 0), (1, 0)))
    go = ease((t - .40) / .60)
    a = body(at=(0, .034 * k - .02 * go, -.066 * k - .008), hips=(16 * k + 26 * go, 0, 0), chest=(14 * k, 0, 0), neck=(-6 * go, 0, 0))
    a.foot('L', .040, -.050 * go - .01, .02 * go, 0, 5).foot('R', .040, .015 + .055 * go, 0, 36 * go + 8 * k, 5)
    a.level_head((-2, 0, 0), .9)
    paws(a, out=.06 + .03 * go, fwd=.165 + .02 * go, z=.395 + .02 * go)
    a.curl(.4 - .3 * go)
    a.ears(14 + 26 * go, 4)
    a.tail(-48 + 30 * go, 34 * (1 - go), 22 - 14 * go, 13 * (1 - go), tip=-.1).hangs((-30 * go, 0, 0))
    a.cloth(5 + 28 * go)
    return a


@clip('pull up', .56, 18)
def pull_up(t):
    """It stops as if it had met a wall: heels in, up on its toes with the rest of it still coming, and round it looks."""
    k = float(keys(t, (0, 0), (.13, 1), (.42, -.35), (.7, 0), (1, 0)))
    up = float(keys(t, (0, 0), (.3, .2), (.46, 1), (.72, .8), (1, 0)))
    late = float(keys(t, (0, 0), (.24, 1), (.55, -.35), (1, 0)))
    a = body(at=(0, .026 * k, -.018 * max(k, 0) + .012 * up - .006), hips=(-17 * k + 2, 0, -4 * ease(t)), chest=(-5 * k + 3, 0, 3), neck=(5 * k, 0, 0))
    a.foot('L', .064, -.012 - .045 * (1 - ease(t * 1.3)), 0, -10 * max(k, 0) + 18 * up, 10).foot('R', .060, .012 - .035 * (1 - ease(t * 1.3)), 0, -10 * max(k, 0) + 18 * up, 9)
    a.level_head((3 * k, 0, 16 * float(keys(t, (0, 0), (.44, 0), (.52, 1), (.8, 1), (1, 0)))), .9)
    paws(a, out=.05 + .06 * max(k, 0), fwd=.165 - .02 * k, z=.395 + .05 * max(k, 0))
    a.curl(.3)
    a.ears(-16 * late, 2)
    a.tail(-52 + 46 * late, 34, 24 + 6 * late, 14, tip=-.15).hangs((40 * late, 0, 0))
    a.cloth(-24 * late)
    return a


def turning(sg):
    def f(t):
        """On the spot: a hop, with the head there already."""
        head = float(keys(t, (0, 0), (.16, 1), (.70, .9), (1, 0)))
        go = float(keys(t, (0, 0), (.45, 1), (1, 0)))
        lag = float(keys(t, (0, 0), (.25, .4), (.6, 1), (1, 0)))
        hop = max(0, math.sin(math.pi * (t - .12) / .5)) if .12 < t < .62 else 0
        a = body(at=(0, 0, .034 * hop - .012 * (1 - hop) * go - .006), hips=(3, 0, 12 * sg * go), chest=(2, 0, 9 * sg * go), head=(0, 3 * sg * head, 24 * sg * head))
        for q in 'LR':
            a.foot(q, .064, .0, .040 * hop, 16 * hop, 10)
        paws(a, z=.395 + .02 * hop)
        a.curl(.5)
        a.ears(12 * hop, 3)
        a.tail(-50, 34 - 26 * sg * lag, 23, 13 - 5 * sg * lag, tip=-.15).hangs((0, 22 * sg * lag, 0))
        a.cloth(4 + 10 * hop, -10 * sg * lag)
        return a
    return f


clip('turn left', .40, 20)(turning(1))
clip('turn right', .40, 20)(turning(-1))


# ---------------------------------------------------------------- off the ground

@clip('jump', .34, 12)
def jump(t):
    """Shot up like a cork, ears last, and then it folds up small."""
    s = float(keys(t, (0, .85), (.18, 1), (.75, 0), (1, 0)))
    tuck = ease((t - .30) / .70)
    a = body(at=(0, 0, .012 * s), hips=(10 - 6 * s + 12 * tuck, 0, 0), chest=(-8 * s + 10 * tuck, 0, 0), neck=(-3, 0, 0))
    a.foot('L', .044, lerp(.035, -.050, tuck), lerp(-.004, .080, tuck), lerp(58, 20, tuck), 6)
    a.foot('R', .044, lerp(.055, -.030, tuck), lerp(-.004, .070, tuck), lerp(60, 26, tuck), 6)
    a.level_head((-9 * s, 0, 0), .85)
    for q in 'LR':
        a.hand(q, (lerp(.15, .075, tuck), -.13, lerp(.535, .40, tuck)), (.9, .3, -.5), (.1, -.5, 1), (-.4, -.6, 0))
    a.curl(.05 + .4 * tuck)
    a.ears(42 * s + 6, 4)
    pricked(a, .5 * tuck)
    a.tail(-20 - 20 * tuck, 0, 3 + 17 * tuck, 0, wag=0).hangs((0, 0, 0))
    a.cloth(-9 * s + 8 * tuck)
    return a


@clip('fall', .40, 16, loops=True)
def fall(t):
    """Every limb it has, all ways at once, and the cape over its head."""
    w, v = wave(t), wave(t, .25)
    a = body(hips=(8, 3 * w, 0), chest=(-3, -3 * w, 0))
    a.foot('L', .080, -.050 + .050 * w, .060 + .022 * v, 18 + 14 * w, 12, 10).foot('R', .080, -.010 - .050 * w, .060 - .022 * v, 24 - 14 * w, 12, 10)
    a.level_head((12, 0, 0), .9)
    a.hand('L', (.262, -.045 - .055 * w, .485 + .055 * v), (.2, .4, -1), (1, -.4, .7), (0, -.4, -1))
    a.hand('R', (.262, -.045 + .055 * w, .485 - .055 * v), (.2, .4, -1), (1, -.4, .7), (0, -.4, -1))
    a.curl(-.05)
    a.ears(-30 + 6 * w, 10)
    pricked(a, .9)
    a.tail(48, 0, 8, 0, wag=14, t=t, along=.12).hangs((-64, 24 * w, 0))
    a.cloth(76, 4 * w, 12, t)
    return a


@clip('land', .46, 16)
def land(t):
    """Flat as a cushion, and up again before anybody can have seen."""
    k = float(keys(t, (0, .3), (.18, 1), (.34, .85), (.70, -.10), (1, 0)))
    late = float(keys(t, (0, 1), (.34, .12), (.62, .30), (1, 0)))
    a = body(at=(0, .024 * k, -.104 * max(k, 0) - .006), hips=(34 * k, 0, 0), chest=(18 * k, 0, 0), neck=(-4 * k, 0, 0))
    a.foot('L', .064 + .014 * max(k, 0), -.012, 0, 0, 14, 26 * max(k, 0)).foot('R', .060 + .014 * max(k, 0), .012, 0, 0, 14, 26 * max(k, 0))
    a.level_head((10 * k * (1 - t), 0, 0), .85)
    for q in 'LR':
        a.hand(q, lerp(A(.05, -.165, .395), A(.215, -.10, .33), max(k, 0)), (1, .5, -.2), lerp(A(-.6, -.6, .55), A(.45, -.85, -.1), max(k, 0)), lerp(A(-.5, .5, -.3), A(-.2, .1, -1), max(k, 0)))
    a.curl(.15)
    a.ears(26 * k - 22 * late, 4)
    a.tail(-52 + 60 * late, 34 * (1 - late), 24 - 6 * late, 14 * (1 - late), tip=-.1).hangs((-50 * late, 0, 0))
    a.cloth(40 * late * (1 - t))
    return a


# ---------------------------------------------------------------- on walls, ceilings and ropes

HIGH = m(.45)         # how much higher than its own feet would have it, so as to be where a taller climber's chest is
UP = .28              # metres climbed in a reach of each paw


def climbing(t, up=0., along=0., still=False):
    """Up a wall like something wound up: a paw flung high, the whole of its back bent after it, a haul, and the next. Its head
    is too big for this, so it leans out and looks aside."""
    duty = .66
    reach, away = m(UP) * duty / 2, m(.28) * duty / 2
    pull = wave(t, .04)
    haul = cos(t, .10, 2)
    a = body(at=(.030 * pull * up + .036 * along * wave(t, .12, 2), -.012 + .005 * haul, .018 * haul * up + .018 * along * haul + HIGH), hips=(-3, 15 * pull * up + 13 * along * haul, 0), spine=(-7, -11 * pull * up - 8 * along * haul, 0),
             chest=(-13, -14 * pull * up - 9 * along * haul, -8 * pull * up), neck=(-4, 0, 14), head=(-2 - 5 * haul, 5 - 6 * pull * up, 56 + 9 * pull))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        off, lift = hold(u, duty), 0 if still else lifted(u, duty)
        sg = 1 if q == 'L' else -1
        a.hand(q, (.140 + sg * along * away * off, WALL + .038 + .050 * lift, .450 + HIGH + up * reach * off + along * .05 * lift), (1, .5, -.6), (.10, 0, 1), (0, -1, 0), of='world')
    for q, ph in (('R', .06), ('L', .56)):
        u = (t + ph) % 1
        off, lift = hold(u, duty), 0 if still else lifted(u, duty)
        sg = 1 if q == 'L' else -1
        a.leg(q, (sg * (.105 + sg * along * away * off * .8), WALL + .1085 + .035 * lift, .108 + HIGH + up * reach * off * .66), (sg * 1, -.35, .35), euler(-58, 0, sg * 22))
    a.curl(.15)
    a.tail(-72, 14 - 22 * pull, 13, 5 - 6 * pull, wag=0 if still else 7, late=.2, t=t).hangs((4, 6 * pull, 0))
    a.ears(18 + 10 * haul, 6)
    a.cloth(15 + 4 * haul, 3 * pull, 1.5, t)
    return a


clip('climb', UP / .7, 24, loops=True, goes=UP)(lambda t: climbing(t, 1))
clip('climb along', .28 / .7, 24, loops=True, goes=.28)(lambda t: climbing(t, 0, 1))


@clip('cling', 2.4, 24, loops=True)
def cling(t):
    """It holds on and shakes a little."""
    a = climbing(.18, .5, 0, True)
    p = a.p
    p.rots['chest'] = p.rots['chest'] @ euler(-1.0 * wave(t, 0, 3), 0, 0)
    p.rots['head'] = p.rots['head'] @ euler(0, 0, float(keys(t, (0, 0), (.5, 0), (.54, -10), (.8, -10), (.84, 0), (1, 0), loop=True)))
    return a


HANG = .30


def under(t, going):
    """Under a ceiling by its paws and its toes, with its head hanging back, trying not to look."""
    duty = .62
    r = m(HANG) * duty / 2 * going
    top = CEILING
    a = body(at=(.008 * wave(t) * going, .10, top - .166 - HIP - .006 * cos(t, .1, 2) * going), whole=(-90, 0, 180), hips=(-4, 5 * wave(t, .05) * going, 0), spine=(4, 0, 0), chest=(-6, -5 * wave(t, .05) * going, 0), neck=(-34, 0, 0),
             head=(-62, 6 * wave(t, .1) * going, 0))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        sg = 1 if q == 'L' else -1
        a.hand(q, (.150, -.080 - r * hold(u, duty), top - .030 - .035 * lifted(u, duty) * going), (1, .2, -.5), (0, -1, .05), (0, 0, 1), of='world', up=0)
        u = (t + ph + .56) % 1
        a.leg(q, (sg * .085, .150 - r * hold(u, duty) * .85, top - .044 - .030 * lifted(u, duty) * going), (sg * .7, -.2, -1), euler(180, 0, 0))
    a.curl(.45)
    a.tail(-70, 0, 3, 0, wag=6 + 5 * going, late=.2, t=t, along=.1)
    a.ears(-24, -4)
    pricked(a, 1)
    a.cloth(58, 5 * wave(t, .2) * going, 2, t)
    return a


clip('hang along', HANG / .6, 24, loops=True, goes=HANG)(lambda t: under(t, 1))


@clip('hang', 2.6, 24, loops=True)
def hang(t):
    a = under(.16, .5)
    a.p.rots['chest'] = a.p.rots['chest'] @ euler(wave(t, 0, 3), 0, 0)
    return a.tail(-78, 0, 3, 0, wag=9, t=t, along=.1)


ROPE = .36
GRIP = m(1.78)        # where the game has it hold the rope


def roping(t, going, pulled=0.):
    """Hugging the rope, paw over paw, and its toes round it; it leans out so that its hood clears."""
    duty = .62
    r = m(ROPE) * duty / 2 * going
    p, kick = wave(t, .05) * going, wave(t, .22, 2) * going
    a = body(at=(.006 * p, .164 + .006 * pulled, GRIP - .455 - F.LIFT), hips=(6 + 16 * pulled, 17 * wave(t, .16) * going, 0), spine=(-6 + 5 * kick, -9 * p, 0), chest=(-15 + 3 * pulled, -5 * p, 4 * p), neck=(-6, 0, 12), head=(-4, 4 + 2 * p, 58))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        lift = lifted(u, duty) * going
        a.hand(q, (.036 + .02 * lift, .010 + .015 * lift, GRIP + (.034 if q == 'L' else -.034) + r * hold(u, duty)), (1, .35, -.45), (-.42, -.95, .30), (-.95, .35, 0), of='world', up=0)
    y = .015 + .15 * pulled
    a.leg('L', (.034, y - .008 * kick, GRIP - .410 + .042 * kick + .03 * pulled), (.9, -1, .2), euler(4 + 46 * pulled, 0, -30))
    a.leg('R', (-.034, y + .012 - .008 * kick, GRIP - .450 + .042 * kick + .01 * pulled), (-.9, -1, .2), euler(4 + 50 * pulled, 0, 30))
    a.curl(.95)
    a.ears(12 + 34 * pulled, 5)
    a.tail(-74 + 44 * pulled, 8 * p, 5 - 3 * pulled, 2 * p, wag=6, late=.2, t=t).hangs((-34 * pulled, 6 * p, 0))
    a.cloth(4 + 48 * pulled, 5 * p, 2 + 5 * pulled, t)
    return a


clip('rope', ROPE / 1.2, 20, loops=True, goes=ROPE)(lambda t: roping(t, 1))


@clip('rope still', 2.6, 24, loops=True)
def rope_still(t):
    return roping(.2, .25).tail(-74, 0, 5, 0, wag=8, t=t).cloth(3, 0, 2, t)


clip('rope pulled', .6, 12, loops=True)(lambda t: roping(.15, .2, 1).tail(-26, 0, 2, 0, wag=9, t=t, along=.12).hangs((-60, 14 * wave(t), 0)).cloth(54, 0, 9, t))


@clip('over the edge', .55, 20)
def over(t):
    """Up over a ledge: chin, elbows, a foot that misses, a foot that does not, and up on its toes as if nothing had happened."""
    k = float(keys(t, (0, 0), (.26, 1), (.52, 1), (.90, -.08), (1, 0)))
    foot = float(keys(t, (0, 0), (.18, .1), (.46, 1), (.66, 1), (1, 0)))
    hang_ = 1 - ease(t / .46)
    round_ = math.sin(math.pi * hang_)
    a = body(at=(0, .016 * k, -.052 * max(k, 0) - .006 + HIGH * hang_), hips=(44 * k, 0, 0), chest=(8 * k + 2, 0, 0), neck=(-8 * k, 0, 0))
    a.foot('L', .064, -.040 * foot + .050 * hang_, .012 * foot + (HIGH - .070) * hang_, 30 * hang_, 10, 26 * max(k, 0))
    a.foot('R', .060, .050 * k, .010 * math.sin(math.pi * t) + (HIGH - .070) * hang_, 26 * max(k, 0) + 10 * hang_, 8, 24 * max(k, 0))
    a.level_head((-3 * k, 0, 0), .85)
    kk = max(max(k, 0), hang_)
    for q in 'LR':
        at = (lerp(.05, .115, kk) + .03 * round_, lerp(-.165, -.170, kk) - .03 * round_, lerp(lerp(.395, .075 - F.LIFT, max(k, 0)), .47 + HIGH, hang_))
        a.hand(q, at, (1, .5, -.3 + .5 * k), (-.6 * (1 - kk), lerp(-.3, -1, kk), lerp(.7, .1, kk)), (-.3 * (1 - kk), .8 * (1 - kk), -kk), of='world')
    a.curl(.2)
    a.ears(20 * k, 4)
    a.tail(-52 + 40 * k, 34 * (1 - k), 24 - 14 * k, 14 * (1 - k), tip=-.1)
    a.cloth(12 * max(k, 0))
    return a


# ---------------------------------------------------------------- with its paws: only the upper body of these is played, over whatever the legs do

def upright(b=0., turn=0., lean=0.):
    a = body(at=(0, 0, -.006), hips=(2, 0, 0), spine=(1 + lean * .5, 0, turn * .4), chest=(3 - 1.4 * b + lean * .5, 0, turn * .6), neck=(-2, 0, 0), head=(0, 0, -turn * .5))
    a.foot('L', .064, -.012, 0, 0, 10).foot('R', .060, .012, 0, 0, 9)
    keep_keys(a)
    a.ears(2, 0)
    a.cloth(1)
    return a


@clip('carry', 2.2, 22, loops=True)
def carry(t):
    """Hugged to its chest with its chin over it: it may be the last thing it is ever trusted with."""
    b = wave(t, 0, 3)
    a = upright(b, 0, -7)
    for q in 'LR':
        a.hand(q, (.066, -.180, .335 + .003 * b), (1, .5, -.4), (-.25, -1, .30), (-1, .10, .25))
    a.curl(.55)
    a.level_head((2, 0, 0), .8)
    return a


@clip('aim', 1.8, 18, loops=True)
def aim(t):
    """It has no crossbow. It points, with both paws and one eye, very seriously."""
    b = wave(t, 0, 2) * .4
    a = upright(b, 0, 8)
    a.foot('L', .075, -.040, 0, 0, 12, 10).foot('R', .070, .040, 0, 0, 18, 10)
    z = SHOULDER - F.LIFT + .030 + .002 * b
    a.hand('R', (.020, -.205, z), (1, .4, -.7), (-.10, -1, 0), (-1, 0, 0), of='world')
    a.hand('L', (.034, -.185, z - .022), (1, .4, -.7), (-.35, -1, .05), (-.8, 0, .5), of='world')
    a.curl(.9, .10)
    a.level_head((4, 9, 3), 1)
    a.ears(8, 0)
    pricked(a, .3)
    return a


@clip('shot', .30, 9)
def shot(t):
    k = float(keys(t, (0, .4), (.2, 1), (1, 0)))
    a = aim(0)
    p = a.p
    p.rots['chest'] = p.rots['chest'] @ euler(-9 * k, 0, 0)
    p.solved = None
    p.solve()
    a.foot('L', .075, -.040, 0, 0, 12, 10).foot('R', .070, .040, 0, 0, 18, 10)
    z = SHOULDER - F.LIFT + .030
    a.hand('R', (.020, -.205 + .020 * k, z + .050 * k), (1, .4, -.7), (-.10, -1, .7 * k), (-1, 0, 0), of='world')
    a.hand('L', (.034, -.185 + .020 * k, z - .022 + .045 * k), (1, .4, -.7), (-.35, -1, .05 + .6 * k), (-.8, 0, .5), of='world')
    a.curl(.9, .10)
    a.ears(8 + 26 * k, 4)
    keep_keys(a, 0, up=20 * k, swing=14 * k)
    return a


@clip('throw', .86, 24)
def throw(t):
    """With all its might, which nearly takes it along: the arm goes, it goes after it on one leg, and waves itself back."""
    out = float(keys(t, (0, 0), (.24, 1), (.48, .9), (.80, 0), (1, 0)))
    tip = float(keys(t, (0, 0), (.24, 1), (.46, .85), (.68, -.25), (1, 0)))
    flap = wave(t, 0, 5) * max(0, tip) * (1 if t > .2 else t / .2)
    a = body(at=(0, -.050 * tip, -.010 * max(0, tip) - .006), hips=(20 * tip + 2, 0, 8 * out), spine=(8 * out, 0, 8 * out), chest=(8 * out + 3, 0, 14 * out), neck=(-6 * out, 0, 0))
    a.foot('L', .050, -.012 - .012 * tip, 0, 22 * max(0, tip), 6)
    a.foot('R', .060, .012 + .105 * max(0, tip), .040 * max(0, tip), 44 * max(0, tip), 9)
    a.level_head((4 * out, 4 * flap, -4 * out), .9)
    a.hand('R', lerp(A(.045, -.165, .40), A(.050, -.218, .455), out), (1, .3, -.5), lerp(A(-.6, -.3, .7), A(.05, -1, .15), out), lerp(A(-.3, .8, 0), A(-.4, 0, -1), out))
    a.hand('L', lerp(A(.045, -.165, .395), A(.235, .040 + .02 * flap, .47 + .035 * flap), out), (1, .5, -.6), lerp(A(-.45, -.9, .4), A(.9, -.5, .2), out), lerp(A(-.5, .5, -.3), A(0, 0, -1), out))
    a.curl(.4 * (1 - out) + .05, .5 * (1 - ease(t / .12)) + .05)
    a.ears(24 * out - 8 * max(0, -tip), 4)
    a.tail(-52 + 54 * max(0, tip), 34 * (1 - out), 24 - 14 * out, 14 * (1 - out), tip=-.1).hangs((-30 * out, 14 * flap, 0))
    a.cloth(1 + 22 * out)
    return a


@clip('pick up', .46, 20)
def pick_up(t):
    """Down, got it, up, and a look behind to see who saw."""
    k = float(keys(t, (0, 0), (.28, 1), (.40, 1), (.74, -.08), (1, 0)))
    done = ease((t - .36) / .5)
    a = body(at=(0, .014 * k, -.056 * max(k, 0) - .006), hips=(34 * k + 2, 0, 0), chest=(14 * k + 3, 0, 0), neck=(-3 * k, 0, 0))
    a.foot('L', .068, -.022, 0, 0, 12, 22 * max(0, k)).foot('R', .064, .020, 0, 14 * max(0, k), 10, 22 * max(0, k))
    a.level_head((14 * k, 0, 22 * float(keys(t, (0, 0), (.6, 0), (.7, 1), (.86, 1), (1, 0)))), .85)
    for q in 'LR':
        at = lerp(lerp(A(.05, -.165, .39), A(.055, -.195, .28), min(1, max(0, k) + done)), A(.066, -.180, .335), done)
        a.hand(q, at, (1, .5, -.4), (-.25, -1, lerp(-.5, .30, done)), (-1, .10, .15))
    a.curl(.1 + .45 * ease((t - .28) / .14))
    a.ears(10 * k, 3)
    keep_keys(a, up=20 * max(0, k))
    a.cloth(6 * max(0, k))
    return a


@clip('sit', 4.4, 44, loops=True)
def sit(t):
    """On anything 0.46 m high, on the very edge, for its feet do not reach the floor. They swing. They stop when it hears something."""
    hush = float(keys(t, (0, 0), (.50, 0), (.53, 1), (.80, 1), (.84, 0), (1, 0), loop=True))
    y = float(keys(t, (0, 0), (.52, 0), (.545, 34), (.66, 34), (.69, -26), (.80, -26), (.84, 0), (1, 0), loop=True))
    b = wave(t, 0, 5)
    kick = wave(t, 0, 8) * (1 - hush)
    seat = m(.46) + .048
    a = body(at=(0, .02, seat - HIP), hips=(-4 - 3 * hush, 0, 0), spine=(3 - 4 * hush, 0, 0), chest=(4 - b - 5 * hush, 0, 0), head=(3 - 7 * hush, 4 * (1 - hush), y))
    for q, sg in (('L', 1), ('R', -1)):
        x = sg * kick
        a.leg(q, (sg * .064, -.115 - .035 * x, seat - .110 + .018 * x), (0, -1, .6), euler(-6 - 26 * x, 0, sg * 8))
    paws(a, z=.385, turn=wave(t, 0, 4) * (1 - hush))
    a.curl(.5)
    a.ears(3 - 14 * hush, -5 * hush)
    pricked(a, hush)
    a.tail(-24, 52, 9, 16, wag=3 * (1 - hush), t=t, along=.08)
    a.cloth(8)
    return a


# ---------------------------------------------------------------- for the scenes of a heist

HELD = (.082, -.195, SHOULDER + .075)


def taking(t, h):
    """Both paws, as fast as anything, up on its toes; for a high table it has to jump, and hangs over the edge with its feet
    off the floor. Then it holds the thing close, and its nose goes all over it."""
    k = Taking(t)
    high = (h - .6) / .3
    hop = float(keys(t, (0, 0), (.10, -.12), (.25, 1), (.36, 1), (.52, 0), (1, 0))) * high
    sniff = max(0, math.sin((t - .62) * 2 * math.pi * 9)) * k.look
    a = body(at=(0, -.020 * k.lean - .055 * max(hop, 0), -.006 + .185 * hop + .012 * k.lean * (1 - high)), hips=(k.lean * (9 + 20 * high) + 2, 0, 0), spine=(3 * k.lean + 1, 0, 0), chest=(6 * k.lean + 3 - 5 * k.up, 0, 0), neck=(-2, 0, 0))
    off = .185 * max(hop, 0)
    kick = .02 * math.sin(t * 60) * max(hop, 0)
    a.foot('L', .068, -.022 + .075 * max(hop, 0) + kick, off * .92, 26 * k.lean + 22 * max(hop, 0), 12).foot('R', .064, .020 + .070 * max(hop, 0) - kick, off * .92, 28 * k.lean + 22 * max(hop, 0), 10)
    a.level_head((-4 * k.lean * high + 17 * k.up + 4 * sniff, 7 * k.look, 0), .9)
    a.take(k, (.045, -.165, .395 + F.LIFT), (.080, -m(.31), m(h + .062)), HELD, rest_d=((-.6, -.3, .7), (-.3, .8, 0)), held_d=((-.25, -1, .30), (-1, .10, .25)))
    a.curl(.2 + .4 * k.grip)
    a.ears(-6 * k.lean + 6 * k.up + 5 * sniff, 3)
    pricked(a, k.lean)
    keep_keys(a, up=26 * k.lean)
    return a.cloth(4 * k.lean + 1)


clip('take', Taking.SECONDS, 38, marks={'taken': Taking.TAKEN})(lambda t: taking(t, .6))
clip('take high', Taking.SECONDS, 38, marks={'taken': Taking.TAKEN})(lambda t: taking(t, .9))


@clip('put away', .9, 30, marks={'gone': .42})
def put_away(t):
    """Up its right sleeve: the left paw pushes it in, and up, and up; then it shakes the arm down, and clasps its paws, and nothing has happened."""
    go = ease(t / .30)
    push = float(keys(t, (0, 0), (.28, 0), (.50, 1), (1, 1)))
    shake = math.sin((t - .56) * 2 * math.pi * 9) * float(keys(t, (0, 0), (.54, 0), (.60, 1), (.76, 0), (1, 0)))
    down = float(keys(t, (0, 0), (.48, 0), (.60, 1), (.72, 1), (.94, 0), (1, 0)))
    end = ease((t - .74) / .24)
    glance = float(keys(t, (0, 0), (.30, 0), (.42, 1), (.62, 1), (.76, 0), (1, 0)))
    a = body(at=(0, 0, -.006), hips=(2, 0, 4 * push * (1 - end)), spine=(1, 0, 4 * push * (1 - end)), chest=(-2 + 5 * go, -5 * push * (1 - end), 8 * push * (1 - end)), neck=(-2, 0, 0))
    a.foot('L', .068, -.022 + .010 * end, 0, 0, 12).foot('R', .064, .020 - .008 * end, 0, 0, 10)
    a.level_head((17 * (1 - go) + 10 * go * (1 - push) + 3, 4, 34 * glance), .9)
    held = {'L': A(*HELD), 'R': A(*HELD)}
    # The right forearm lies across its front, and the left paw goes up along it.
    cross = A(.020, -.200, SHOULDER - .110)
    r = lerp(lerp(held['R'], cross, go), A(.165, -.070, SHOULDER - .185 + .018 * shake), down)
    along = lerp(A(-.030, -.205, SHOULDER - .100), A(-.115, -.150, SHOULDER - .075), push)
    l = lerp(held['L'], along, go)
    rest = A(.045, -.165, .395 + F.LIFT)
    a.put('R', a.spot('R', lerp(r, rest, end)), (1, .5, -.4), a.way('R', lerp(lerp(lerp(A(-.25, -1, .30), A(-1, -.25, .15), go), A(.3, -.4, -1), down), A(-.6, -.3, .7), end)), a.way('R', lerp(lerp(lerp(A(-1, .10, .25), A(.1, .4, -1), go), A(-.6, .9, 0), down), A(-.3, .8, 0), end)))
    a.put('L', a.spot('L', lerp(l, rest, max(end, down * .6))), (1, .3, -.4), a.way('L', lerp(lerp(A(-.25, -1, .30), A(-1, -.10, .05), go), A(-.6, -.3, .7), max(end, down * .6))), a.way('L', lerp(lerp(A(-1, .10, .25), A(0, 1, -.3), go), A(-.3, .8, 0), max(end, down * .6))))
    a.curl(.55, .55 - .3 * down)
    a.ears(6 * (1 - go) - 6 * glance, 0)
    keep_keys(a, up=10 * push * (1 - end), swing=6 * shake)
    return a.cloth(1 + 3 * push * (1 - end))


@clip('wave on', 1.5, 45)
def wave_on(t):
    """Come on, come on, come on: on its toes, a paw over its head going round, and a look the other way to see that nobody comes."""
    k = float(keys(t, (0, 0), (.14, 1), (.84, 1), (1, 0)))
    beat = math.sin(t * 2 * math.pi * 6)
    other = float(keys(t, (0, 0), (.42, 0), (.50, 1), (.62, 1), (.70, 0), (1, 0)))
    a = body(at=(0, 0, -.006 + (.016 + .006 * beat) * k), hips=(2 + 3 * k, 0, -4 + 10 * k), spine=(1, -3 * k, 2 + 6 * k), chest=(3 - 3 * k, -5 * k, 3 + 8 * k), neck=(-2, 0, 0))
    a.foot('L', .064, -.012, 0, 24 * k, 10).foot('R', .060, .012, 0, 24 * k, 9)
    a.level_head((2 - 5 * k, 4 + 3 * k, -3 + 38 * k - 88 * other), .9)
    paws(a)
    # Drawn in towards itself, over and over, as high as it can.
    a.hand('L', lerp(A(.045, -.165, .395), lerp(A(.275, -.080, .600), A(.190, -.205, .510), .5 + .5 * beat), k), (1, .5, -.3), lerp(A(-.6, -.3, .7), lerp(A(.45, -.30, 1), A(-.25, -.75, .55), .5 + .5 * beat), k), lerp(A(-.3, .8, 0), lerp(A(-.4, .5, .5), A(-.3, .5, -.8), .5 + .5 * beat), k))
    a.curl(.5 - .3 * k, .5)
    a.ears(-6 * k, 0, right=6 * k)
    pricked(a, k)
    keep_keys(a, up=22 * k, swing=5 * beat * k)
    return a.cloth(1 + 2 * k)


# ---------------------------------------------------------------- at a lock

LOCK = A(0, -m(.39), m(1.02))        # its middle, on the front of the door, from where it stands (src/minigames/fit/)


def at_lock(t):
    """It is too high for a mouse, so it is up there with it: its feet on the door, both paws at the lock, an ear to the wood. It
    feels, and stops, and listens, and feels again."""
    busy = sum(math.sin(math.pi * (t - s) / .22) ** 2 for s in (.04, .36, .68) if s < t < s + .22)
    turn = busy * math.sin(2 * math.pi * 11 * t)
    b = wave(t)
    a = body(at=(-.010 + .005 * b, -m(.065), m(.315) + .004 * b), hips=(-14, -3, 3), spine=(6, 0, 4), chest=(8 + b, 2, 4), neck=(4, 0, 2))
    door = -m(.42)
    for s, x, z in (('L', .092, .250), ('R', -.084, .205)):
        a.leg(s, (x, door + .046, m(.17) + z - .10 + (.012 * busy if s == 'R' else 0)), (.9 if s == 'L' else -.9, -.4, .5), euler(-84, 0, 14 if s == 'L' else -14))
    # Its left ear goes to the door, and stays there while the paws work.
    a.level_head((-2, 10 - 2 * busy, -62 + 3 * b), .95)
    a.put('L', LOCK + A(.060, .040, .010 + .012 * turn), (1, .4, -.6), (-.38, -1, -.05 + .10 * turn), (-.7, .1, -.7))
    a.put('R', LOCK + A(.060, .040, -.045 - .012 * turn), (1, .4, -.6), (-.38, -1, .16 - .10 * turn), (-.7, .1, .4))
    a.curl(.45 + .15 * turn, .45 - .15 * turn)
    a.ears(24 + 5 * busy, -14, right=-4)
    pricked(a, .55 * (1 - busy))
    a.tail(-40, 10, 19, 6, wag=4, t=t, along=.08).hangs((3 * b, 4 * wave(t, .3), 0))
    return a.cloth(4)


clip('at a lock', 3.0, 48, loops=True)(at_lock)


def it_gives(t):
    """It clicks. Up it goes, ears and all; and then round, to see who else heard."""
    def freed(up=0., turn=0., tilt=0., z=.395, ear=1.):
        a = body(at=(0, .006, up), hips=(-1, 0, turn * .05), spine=(-1, 0, turn * .08), chest=(-4, 0, turn * .12), neck=(-3, 0, turn * .1))
        a.foot('L', .066, -.012, max(0, up - .03), 26 if up > .01 else 0, 10).foot('R', .062, .014, max(0, up - .03), 26 if up > .01 else 0, 9)
        a.level_head((-5, tilt, turn), .92)
        paws(a, z=z)
        a.curl(.7).ears(-9 * ear, 2, right=-9 * ear)
        pricked(a, ear)
        keep_keys(a, up=22 * ear)
        return a.cloth(2)
    return through(t, F.RIG, (0, at_lock(0)), (.10, at_lock(0)), (.26, freed(.075, -20, 0, .440)), (.38, freed(.0, 0)), (.50, freed(0, 52, 5)), (.62, freed(0, 52, 5)), (.78, freed(0, -50, -5)), (.86, freed(0, -50, -5)), (1, freed(0, 0, 0, .395, .7)))


clip('it gives', 1.4, 36, near=3)(it_gives)


# ---------------------------------------------------------------- with another of them

def _dress(a, t, glad, wag, bars=False):
    keep_keys(a, t, up=24 * glad, wag=2 + wag * .5, n=2)
    a.ears(4 - 10 * glad, 2)
    return a.cloth(1 + 2 * max(0, glad))


def _hung(a, t, kick):
    o = a.p.solved['hips'][1]
    a.p.chain(F.TAIL, [o + A(x, y, z) for x, y, z in ((0, .09, -.03), (.02, .07, -.12), (.05, -.06, -.13), (.09, -.22, -.10), (.13, -.30, .03), (.17, -.32, .17), (.24, -.30, .27))])
    a.hangs((3 * wave(t), 5 * wave(t, .1), 0))
    a.ears(22 + 6 * kick, 4)
    return a.cloth(8)


friends.add(clip, friends.Kin(F, body, _dress, wide=.080, snout=(0, -.374, .84), near=-.13, twist=1.8, cheek=-50, pokes=.026, pleads=17, flap=.45, girth=.14, arm=.272, out=.09, squat=.08, held=.62, curls=1.3, hung=_hung), stand)
