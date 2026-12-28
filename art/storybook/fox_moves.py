"""How the fox moves: every clip the game plays, each a function of how far through itself it is.

Who it is, in movement. It is vain, smooth and patient. It walks from the hips with its chin up and one wrist loose, and
never hurries a step; the chest is proud and the head stays level, as if it carried something on it. It runs in one long
line. Its tail always arrives half a beat after the rest of it. What it holds, it holds a moment longer than it needs to.

A clip that covers ground says how much in `goes` (metres in one time through), and the game plays it at the pace of the
ground, so that the feet stay where they are put. `loops` goes round.
"""
import math
import friends
import numpy as np
import fox_shape as F
from acting import Actor, Taking, through, ease, hold as _hold, keys, lifted, repertoire, step, wave
from crewkit import A, euler, lerp, rx

CLIPS, clip = repertoire()
m = lambda metres: metres / F.SCALE


# where things are at rest, in the model's units
HIP = F.RIG.at('hips')[2]
HAND_REST = (.235 + .5 * (F.RIG.at('handL')[0] - F.RIG0.at('handL')[0]), -.03, F.RIG.at('handL')[2] - .02)
DOWN, IN = (.12, -.25, -1), (-1, -.15, 0)
WALL = -m(.25)                       # the wall's face, before it
CEILING = m(1.85)
ROPE_END = m(1.65)


def hang_arm(a, s, fwd=0., out=0., up=0., wrist=0.):
    """An arm at its ease: forward, out and up from where it hangs. wrist: how much the paw is bent back, from the wrist."""
    x, y, z = HAND_REST
    a.hand(s, (x + out, y - fwd, z + up), (.7, .8, -.1), (.12 + wrist * .5, -.25 - wrist * .75 - fwd * .8, -1 + wrist * .85), (-1, -.1, -.35 * wrist))
    return a


# ---------------------------------------------------------------- on its feet

def stance(t, weight=1., breath=0., t_tail=0.):
    """Its weight on its right leg, left hip loose, and its right paw on its hip."""
    b = breath
    a = Actor(F, at=(-.030 * weight, .004, -.012 + .003 * b), hips=(-2, -6 * weight, -7), spine=(-1, 5 * weight, 3),
              chest=(-5 - 1.2 * b, 3 * weight, 7), neck=(3, 0, 0), head=(-1 + .8 * b, -3, -3))
    a.foot('L', .125, -.075, 0, 0, 22, 12)
    a.foot('R', .080, .020, 0, 0, 10)
    return a


@clip('stand', 4.8, 24, loops=True)
def stand(t):
    b = wave(t, 0, 2)
    a = stance(t, 1, b)
    x = .5 - .5 * math.cos(2 * math.pi * t)
    a.hand('R', (.168, -.018, F.RIG.at('hips')[2] + .125), (1, .55, -.05), (-.55, -.55, -.6), (-1, .35, 0))
    hang_arm(a, 'L', .012 * b, .010, .008 * b + .01, .35)
    a.curl(.25, .5)
    a.tail(-46, 20, 19, 7, wag=5, t=t, along=.07, tip=.35)
    a.ears(3 + 2 * x, 2)
    a.cloth(1.5 * b + 1, 0, 0, t)
    return a


@clip('look', 3.6, 24)
def look(t):
    """Slowly over one shoulder, a hold, and over the other: never quickly."""
    y = keys(t, (0, 0), (.16, 46), (.40, 46), (.62, -40), (.84, -40), (1, 0))
    lead = keys(t, (0, 0), (.12, 14), (.40, 16), (.56, -14), (.84, -16), (1, 0))
    tip = keys(t, (0, 0), (.2, -5), (.4, -5), (.66, 6), (.84, 6), (1, 0))
    b = wave(t, 0, 1.5)
    a = Actor(F, at=(-.030, .004, -.012), hips=(-2, -6, -7 + lead * .15), spine=(-1, 5, 3 + lead * .3), chest=(-5 - b, 3, 7 + lead * .5),
              neck=(3, 0, lead * .3), head=(-3, -3 + tip, y - lead * .95 - 3))
    a.foot('L', .125, -.075, 0, 0, 22, 12).foot('R', .080, .020, 0, 0, 10)
    a.hand('R', (.168, -.018, HIP + .125), (1, .55, -.05), (-.55, -.55, -.6), (-1, .35, 0))
    hang_arm(a, 'L', .01, .01, .01, .35)
    a.curl(.25, .5)
    a.tail(-46, 20 - lead * .5, 19, 7 - lead * .12, wag=4, t=t, tip=.35)
    a.ears(-3 - 5 * keys(t, (0, 0), (.1, 1), (.9, 1), (1, 0)), 3, right=3)
    a.cloth(1, lead * .15)
    return a


@clip('preen', 6.4, 72)
def preen(t):
    """Its own habit: it finds its paw worth looking at, turns it over to see the other side, breathes on the claws,
    rubs them on its chest, looks again, and is satisfied."""
    up = float(keys(t, (0, 0), (.13, 1), (.86, 1), (1, 0)))
    turn = float(keys(t, (0, 0), (.24, 0), (.34, 1), (.42, 1), (.50, 0), (1, 0)))      # the paw over, to see its back
    near = float(keys(t, (0, 0), (.42, 0), (.50, 1), (.56, 1), (.62, .3), (.74, .3), (.80, 0), (1, 0)))     # to the muzzle
    rub = float(keys(t, (0, 0), (.58, 0), (.62, 1), (.73, 1), (.78, 0), (1, 0)))
    r = rub * math.sin(t * 2 * math.pi * 21) * .028
    puff = float(keys(t, (0, 0), (.49, 0), (.53, 1), (.57, 0), (1, 0)))
    proud = float(keys(t, (0, 0), (.80, 0), (.86, 1), (.93, 1), (1, 0)))
    b = wave(t, 0, 2.5)
    a = Actor(F, at=(-.030, .004, -.012), hips=(-2, -6, -7), spine=(-1 - proud, 5, 3), chest=(-5 - b + 4 * puff - 5 * proud, 3, 7 - 4 * up),
              neck=(3, 0, 0), head=(-1 + 8 * up - 9 * proud + 6 * near, -3 + 7 * up * (1 - near) - 6 * proud, -3 + 13 * up - 8 * proud))
    a.foot('L', .125, -.075, 0, 0, 22, 12).foot('R', .080, .020, 0, 0, 10)
    a.hand('R', (.168, -.018, HIP + .125), (1, .55, -.05), (-.55, -.55, -.6), (-1, .35, 0))
    x, y, z = HAND_REST
    look_at = A(.215, -.29, F.RIG.at('armL')[2] + .055)
    muzzle = A(.075, -.345, F.RIG.at('armL')[2] + .075)
    chest = A(.055 + r * .6, -.175, F.RIG.at('armL')[2] - .075 + r)
    at = lerp(A(x + .01, y - .01, z + .01), look_at, up)
    at = lerp(at, muzzle, near * (1 - rub))
    at = lerp(at, chest, rub)
    d = lerp(A(.29, -.6, -.7), A(-.18, -.42, 1), up)
    d = lerp(d, A(-1, -.1, .25), max(near, rub))
    over = math.radians(109 + 180 * turn)       # by way of facing its chest, as a wrist goes
    pal = lerp(A(-1, -.1, -.1), A(math.cos(over), math.sin(over), .1), up)
    pal = lerp(pal, A(.1, 1, 0), rub)
    a.hand('L', at, (1, .35, -.75), d, pal)
    a.curl(.25 + .25 * up - .2 * turn + .25 * rub, .5)
    a.tail(-46 + 4 * proud, 20, 19 + 2 * proud, 7, wag=5 + 3 * proud, t=t, n=2, along=.07, tip=.35)
    a.ears(3 + 4 * proud, 2 + 3 * up)
    a.cloth(1)
    return a


def gait(t, sway, dip, bounce, front, back, duty, lift, lean, twist, roll, low=0., land=20, push=48, wide=.055, knee=0., late=.0, toe=6):
    """What every pace shares: the hips over the feet. The left foot lands at 0 and the right half way."""
    drop = -low - dip - bounce * math.cos(4 * math.pi * (t - .02))
    s = wave(t, -.02 + late)
    a = Actor(F, at=(sway * wave(t, -.03), 0, drop), hips=(lean, -roll * wave(t, -.02), -twist * math.cos(2 * math.pi * t)))
    for side, ph in (('L', t), ('R', t + .5)):
        y, z, p = step(ph, front, back, duty, lift, land, push)
        a.foot(side, wide, y, z, p, toe, knee)
    return a


@clip('walk', 1 / 1.53, 24, loops=True, goes=1.4 / 1.53)
def walk(t):
    front, back, duty = .195, .275, .58
    c, s = math.cos(2 * math.pi * t), math.sin(2 * math.pi * t)
    a = gait(t, .034, .030, .013, front, back, duty, .070, -1, 11, 7.5, wide=.026, toe=9)
    p = a.p
    # The shoulders go against the hips; the chest is up and the head does not notice.
    p.rots['spine'] = euler(-2, 8 * wave(t, -.02), 6 * c)
    p.rots['chest'] = euler(-8, 5 * wave(t, .02), 11 * c)
    p.rots['neck'] = euler(3, 0, 0)
    p.solved = None
    p.solve()
    for side, ph in (('L', t), ('R', t + .5)):
        y, z, q = step(ph, front, back, duty, .070)
        a.foot(side, .024, y, z, q, 9)
    a.level_head((-9 + 1.5 * math.cos(4 * math.pi * (t - .08)), 3 * wave(t, .1), 0), .92)
    # The left arm goes forward with the right leg; the wrists trail a little behind.
    k = lambda late: math.cos(2 * math.pi * (t - late))
    # The left swings wide with a loose wrist, as if there were a cane in it.
    hang_arm(a, 'L', -.15 * k(.03) + .035, .035, .030 + .022 * abs(k(.03)) - .020 * k(.03), .62 - .34 * k(.14))
    hang_arm(a, 'R', .10 * k(.03) + .015, .0, .012 + .012 * abs(k(.03)), .32 + .22 * k(.12))
    a.curl(.22)
    a.tail(-34 + 3 * math.cos(4 * math.pi * (t - .15)), 0, 14.5, 0, wag=14, late=.30, along=.075, t=t, tip=.5)
    a.ears(8 + 3 * math.cos(4 * math.pi * (t - .12)), 1)
    a.cloth(10, 5 * wave(t, .16), 3, t, n=2)
    return a


@clip('run', 1 / 2.02, 20, loops=True, goes=3.5 / 2.02)
def run(t):
    front, back, duty = .185, .335, .34
    c = math.cos(2 * math.pi * t)
    a = Actor(F)
    p = a.p
    # Lowest over the foot, highest between.
    high = -.040 + .030 * math.cos(4 * math.pi * (t - .17 - .25))
    p.move = A(.010 * wave(t, -.05), .02, high)
    p.rots.update(hips=euler(25, -4 * wave(t, -.02), -13 * c), spine=euler(5, 2 * wave(t), 8 * c), chest=euler(4, 2 * wave(t, .03), 14 * c), neck=euler(-10, 0, 0))
    p.solved = None
    p.solve()
    for side, ph in (('L', t), ('R', t + .5)):
        y, z, q = step(ph, front, back, duty, .185, 8, 62, hold=.1)
        a.foot(side, .042, y, z, q, 3)
    a.level_head((-2 + 2.5 * math.cos(4 * math.pi * (t - .30)), 0, 0), .94)
    # Elbows bent and close, the paws slicing past the hips.
    z0 = F.RIG.at('armL')[2]
    for side, sg in (('L', 1), ('R', -1)):
        k = -sg * math.cos(2 * math.pi * (t - .02))
        a.hand(side, (.150 - .055 * max(k, 0), -.10 - .185 * k, z0 - .195 + .085 * k + .03 * abs(k)), (.45, .9, -.25), (-.12, -.85 - .2 * k, .10 + .55 * k), (-1, 0, .1))
    a.curl(.7)
    a.tail(-9 + 6 * math.cos(4 * math.pi * (t - .22)), 0, 1.5 - 3 * math.cos(4 * math.pi * (t - .42)), 0, wag=6, late=.35, along=.09, t=t)
    a.ears(34 + 6 * math.cos(4 * math.pi * (t - .3)), 4)
    a.cloth(38 + 5 * math.cos(4 * math.pi * (t - .3)), 4 * wave(t, .2), 7, t, scarf=42, n=2)
    return a


@clip('crouch', 4.2, 20, loops=True)
def crouch(t):
    """Folded down small, one paw to the floor, quite comfortable."""
    b = wave(t, 0, 2)
    a = Actor(F, at=(0, .045, -.205 + .004 * b), hips=(27, 0, 6), spine=(9, 0, 3), chest=(9 - b, 0, 5), neck=(-8, 0, 0))
    a.foot('L', .105, -.135, 0, 0, 12, 24).foot('R', .095, .115, 0, 30, 8, 26)
    a.level_head((-2 + b, 4, 3), .9)
    a.hand('L', (.150, -.295, .355), (.9, .6, .2), (-.2, -1, -.5), (0, .3, -1), of='world')
    a.hand('R', (.150, -.330, .165), (.9, .75, .3), (.25, -1, -.55), (0, .2, -1), of='world')
    a.curl(.1, .1)
    a.tail(-30, 5, 9, 4, wag=7, t=t, along=.1, tip=.4)
    a.ears(12, 4)
    a.cloth(-8, 0, 1.5, t)
    return a


@clip('creep', 1 / 1.12, 24, loops=True, goes=.9 / 1.12)
def creep(t):
    """Belly low, each foot tried before it is trusted: it reaches, hangs, and is laid down toe first."""
    front, back, duty = .235, .205, .62
    c = math.cos(2 * math.pi * t)
    a = Actor(F, at=(.018 * wave(t, -.02), .03, -.165 + .010 * math.cos(4 * math.pi * (t - .2))), hips=(31, -4 * wave(t), -9 * c), spine=(9, 0, 6 * c), chest=(10, 2 * wave(t), 8 * c), neck=(-10, 0, 0))
    for side, ph in (('L', t), ('R', t + .5)):
        u = ph % 1
        y, z, q = step(ph, front, back, duty, .085, 0, 42, 46)
        if u > duty:
            q = float(keys((u - duty) / (1 - duty), (0, 42), (.3, 46), (.8, 18), (1, 0)))
        a.foot(side, .062, y, z, q, 8, 20)
    a.level_head((0, 0, 3 * wave(t, .1)), .95)
    z0 = .47
    for side, sg in (('L', 1), ('R', -1)):
        k = -sg * math.cos(2 * math.pi * (t - .05))
        up = max(0, -sg * wave(t, .05))
        a.hand(side, (.165, -.265 - .115 * k, z0 + .055 * up), (.9, .6, .15), (.05, -1, .15 - .35 * up), (0, 0, -1), of='world')
    a.curl(.05 + 0 * c)
    a.tail(-34, 0, 9.5, 0, wag=8, late=.25, along=.09, t=t, tip=.5)
    a.ears(-4, 6)
    a.cloth(-6, 4 * wave(t, .2), 2, t)
    return a


@clip('set off', .34, 12)
def set_off(t):
    """Before a run: down and back a little, and then all of it goes."""
    k = float(keys(t, (0, 0), (.42, 1), (1, 0)))
    go = ease((t - .35) / .65)
    a = Actor(F, at=(0, .028 * k - .015 * go, -.075 * k - .02), hips=(10 * k + 20 * go, 0, 0), spine=(6 * k, 0, 0), chest=(5 * k, 0, 0), neck=(-8 * k - 8 * go, 0, 0))
    a.foot('L', .055, -.09 * go - .03, .04 * go, 0, 5).foot('R', .055, .03 + .12 * go, 0, 34 * go + 10 * k, 5)
    a.level_head((-2, 0, 0), .9)
    hang_arm(a, 'L', -.10 * k, .02, .04 * k)
    hang_arm(a, 'R', -.12 * k + .12 * go, .02, .05 * k + .05 * go)
    a.curl(.5)
    a.tail(-40 + 20 * go - 12 * k, 0, 12 - 8 * go, 0, tip=.4)
    a.ears(10 + 16 * go, 3)
    a.cloth(4 + 18 * go - 6 * k)
    return a


@clip('pull up', .62, 18)
def pull_up(t):
    """It stops from a run: the feet are there first, the chest comes back over them, and the tail and the cape arrive last."""
    k = float(keys(t, (0, 0), (.16, 1), (.55, -.18), (1, 0)))
    settle = ease(t)
    a = Actor(F, at=(-.030 * settle, .050 * k + .004, -.055 * max(k, 0) - .012), hips=(-15 * k - 2, -6 * settle, -7 * settle), spine=(-4 * k, 5 * settle, 3 * settle), chest=(-3 * k - 5, 3 * settle, 7 * settle), neck=(6 * k, 0, 0))
    a.foot('L', .125 * settle + .06 * (1 - settle), -.075 - .11 * (1 - settle), 0, -14 * max(k, 0), 22 * settle, 12).foot('R', .080, .020, 0, 0, 10)
    a.level_head((2 * k - 2, 0, -2 * settle), .85)
    hang_arm(a, 'L', .11 * k, .06 * max(k, 0) + .01, .07 * max(k, 0) + .01, .35)
    hang_arm(a, 'R', .09 * k, .06 * max(k, 0) + .01, .07 * max(k, 0) + .01, .35)
    a.curl(.15)
    late = float(keys(t, (0, 0), (.30, 1), (.68, -.25), (1, 0)))
    a.tail(-43 + 26 * late, 20 * settle, 19 * settle + 6 * (1 - settle) + 9 * late, 7 * settle, tip=.35)
    a.ears(-14 * late + 3, 3)
    a.cloth(-22 * late, 0, scarf=-14 * late)
    return a


def turning(side):
    def f(t):
        """On the spot: the head goes first, then the shoulders, then a foot, and the tail last of all."""
        sg = side
        head = float(keys(t, (0, 0), (.30, 1), (.75, .8), (1, 0)))
        body = float(keys(t, (0, 0), (.45, 1), (1, 0)))
        lag = float(keys(t, (0, 0), (.25, .4), (.65, 1), (1, 0)))
        a = Actor(F, at=(-.02 * sg * body, 0, -.02 - .012 * body), hips=(2, 0, 8 * sg * body), spine=(0, 0, 6 * sg * body), chest=(-3, 0, 9 * sg * body), neck=(2, 0, 0), head=(-2, 4 * sg * head, 22 * sg * head))
        up1, up2 = math.sin(math.pi * min(1, t / .5)), math.sin(math.pi * max(0, (t - .5) / .5))
        first, second = ('L', 'R') if sg > 0 else ('R', 'L')
        a.foot(first, .09, .02 - .03 * up1, .055 * up1, 22 * up1, 10 + 14 * up1).foot(second, .09, .0, .045 * up2, 28 * up2, 10)
        hang_arm(a, 'L', .03 * body, .03 * body, .02)
        hang_arm(a, 'R', .03 * body, .03 * body, .02)
        a.curl(.25)
        a.tail(-44, -26 * sg * lag, 15, -6 * sg * lag, tip=.35)
        a.ears(3, 2)
        a.cloth(3, -9 * sg * lag)
        return a
    return f


clip('turn left', .56, 16)(turning(1))
clip('turn right', .56, 16)(turning(-1))


# ---------------------------------------------------------------- off the ground

@clip('jump', .34, 12)
def jump(t):
    """The ground is already gone: one long stretch from toe to ear, and then the knees come up."""
    s = float(keys(t, (0, .85), (.18, 1), (.75, 0), (1, 0)))
    tuck = ease((t - .36) / .64)
    a = Actor(F, at=(0, 0, .02 * s), hips=(12 - 4 * s + 6 * tuck, 0, 0), spine=(4 * tuck - 4 * s, 0, 0), chest=(-6 * s + 5 * tuck, 0, 0), neck=(-4, 0, 0))
    a.foot('L', .055, lerp(.10, -.12, tuck), lerp(-.01, .20, tuck), lerp(62, 26, tuck), 4)
    a.foot('R', .055, lerp(.16, .10, tuck), lerp(-.01, .13, tuck), lerp(66, 52, tuck), 4)
    a.level_head((-10 * s - 2, 0, 0), .85)
    z = F.RIG.at('armL')[2]
    for q, d in (('L', 0), ('R', .02)):
        a.hand(q, (.20 + .05 * tuck, lerp(-.12, -.23, tuck) - d, lerp(z + .06, z - .10, tuck)), (.8, .5, -.4), (0, -.6, lerp(.9, .15, tuck)), (-.6, -.4, -.5))
    a.curl(.2)
    a.tail(-20 * s - 34, 0, 5 + 9 * tuck, 0, tip=.5)
    a.ears(30 * s + 12, 4)
    a.cloth(-14 * s + 10 * tuck, 0, scarf=-20 * s + 10 * tuck)
    return a


@clip('fall', .72, 12, loops=True)
def fall(t):
    """Arms and tail out for balance, the cape up behind, and its feet looking for the floor."""
    w = wave(t)
    a = Actor(F, at=(0, 0, 0), hips=(6, 2 * w, 0), spine=(-3, 0, 0), chest=(-4, -2 * w, 0), neck=(4, 0, 0))
    a.foot('L', .075, -.10 + .02 * w, .10, 18, 8, 10).foot('R', .070, .09 - .02 * w, .045, 38, 8, 10)
    a.level_head((13, 0, 0), .9)
    z = F.RIG.at('armL')[2]
    a.hand('L', (.40, -.04 - .03 * w, z + .13 + .03 * w), (.3, .5, -1), (1, -.25, .55), (0, -.25, -1))
    a.hand('R', (.40, -.07 + .03 * w, z + .10 - .03 * w), (.3, .5, -1), (1, -.25, .55), (0, -.25, -1))
    a.curl(-.05)
    a.tail(38, 0, 7, 0, wag=9, t=t, along=.12, tip=.3)
    a.ears(-24 + 4 * w, 10)
    a.cloth(62, 3 * w, 9, t, scarf=80)
    return a


@clip('land', .52, 18)
def land(t):
    """Down through the toes, the knees and the back, in that order, and up again in no hurry."""
    k = float(keys(t, (0, .25), (.20, 1), (.36, .92), (1, 0)))
    late = float(keys(t, (0, 1), (.34, .12), (.62, .32), (1, 0)))
    a = Actor(F, at=(0, .035 * k, -.215 * k - .01), hips=(27 * k, 0, 0), spine=(9 * k, 0, 0), chest=(8 * k - 4, 0, 0), neck=(-6 * k, 0, 0))
    a.foot('L', .085, -.055, 0, 0, 12, 18 * k).foot('R', .085, .045, 0, 16 * k, 12, 18 * k)
    a.level_head((8 * k * (1 - t) - 2, 0, 0), .85)
    z = F.RIG.at('armL')[2]
    for q in 'LR':
        x = lerp(HAND_REST[0], .27, k)
        a.hand(q, (x, lerp(HAND_REST[1], -.17, k), lerp(HAND_REST[2], z - .20, k)), (.8, .7, 0), (.2, -.7 * k - .2, lerp(-1, -.3, k)), (-.5, 0, -.6 * k))
    a.curl(.1)
    a.tail(-44 + 60 * late * (1 - t * .5), 0, 14 + 5 * late, 0, tip=.35)
    a.ears(-12 * late + 6, 4)
    a.cloth(34 * late * (1 - t), 0, scarf=50 * late * (1 - t))
    return a


# ---------------------------------------------------------------- on walls, ceilings and ropes

UP_CYCLE = .80          # metres climbed in a reach of each paw


def climbing(t, up=0., along=0., still=False):
    """Held to the wall by its paws and toes: three hold and one reaches. The nose is turned aside, for the wall is too near for it."""
    duty = .66
    reach = m(UP_CYCLE) * duty / 2
    away = m(.60) * duty / 2
    pull = wave(t, .08)
    a = Actor(F, at=(.022 * pull * up + .040 * along * wave(t, .1, 2), .062 + .012 * along * wave(t, .3, 2), .026 * math.cos(4 * math.pi * (t - .04)) * up + .016 * along * math.cos(4 * math.pi * t)), hips=(1, 9 * pull * (up + along), 0), spine=(-2, -7 * pull * (up + along), 0),
              chest=(1, -8 * pull * (up + along), -5 * pull * up), neck=(-4, 0, 14), head=(-13, 5, 50 + 5 * pull))
    z = F.RIG.at('armL')[2]
    # left paw, right foot, right paw, left foot
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        off = _hold(u, duty)
        lift = 0 if still else lifted(u, duty)
        sg = 1 if q == 'L' else -1
        a.hand(q, (.190 + sg * along * away * off * 1.0, WALL + .0415 + .055 * lift, z + .150 + up * reach * off + along * .05 * lift), (.9, .55, -.45), (.10, .0, 1), (0, -1, 0), of='world')
    for q, ph in (('R', .06), ('L', .56)):
        u = (t + ph) % 1
        off = _hold(u, duty)
        lift = 0 if still else lifted(u, duty)
        sg = 1 if q == 'L' else -1
        # On its toes against the stone, the knees out like a frog's.
        a.leg(q, (sg * (.150 + sg * along * away * off * .8), WALL + .1205 + .03 * lift, .235 + up * reach * off * .8), (sg * 1, -.35, .35), euler(-62, 0, sg * 22))
    a.curl(.18)
    a.tail(-58, -10 * pull, 11, -4 * pull, wag=0 if still else 7, late=.2, t=t, tip=.5)
    a.ears(16, 8)
    a.cloth(5, 5 * pull, 1.5, t)
    return a


@clip('climb', UP_CYCLE / .7, 24, loops=True, goes=UP_CYCLE)
def climb(t):
    return climbing(t, 1)


@clip('climb along', .60 / .7, 20, loops=True, goes=.60)
def climb_along(t):
    """To its left; played backwards, to its right."""
    return climbing(t, 0, 1)


@clip('cling', 3.2, 12, loops=True)
def cling(t):
    b = wave(t)
    a = climbing(.18, .55, 0, True)
    p = a.p
    p.rots['chest'] = p.rots['chest'] @ euler(-1.2 * b, 0, 0)
    return a


HANG_CYCLE = .72


def under(t, going):
    """Under a ceiling like something out of a hammock: on its back in the air, by all four paws, and looking where it goes."""
    duty = .64
    r = m(HANG_CYCLE) * duty / 2 * going
    sag = .012 * math.cos(4 * math.pi * (t - .1)) * going
    top = CEILING
    a = Actor(F, at=(.014 * wave(t) * going, .235, top - .355 - HIP - sag), whole=(-90, 0, 180), hips=(-4, 5 * wave(t, .05) * going, 0), spine=(10, 0, 0), chest=(8, -5 * wave(t, .05) * going, 0), neck=(-22, 0, 0), head=(-46, 6 * wave(t, .1) * going, 0))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        off = _hold(u, duty)
        lift = lifted(u, duty) * going
        # Turned over and about, its left is still +x.
        sg = 1 if q == 'L' else -1
        a.hand(q, (.155, -.215 - r * off, top - .050 - .05 * lift), (.9, .1, -.5), (0, -1, .05), (0, 0, 1), of='world')
        u = (t + ph + .5 + .06) % 1
        off = _hold(u, duty)
        lift = lifted(u, duty) * going
        a.leg(q, (sg * .115, .165 - r * off * .85, top - .080 - .045 * lift), (sg * .55, -.2, -1), euler(180, 0, 0) @ euler(0, 0, 0))
    a.curl(.45)
    a.tail(-64, 0, 6, 0, wag=6 + 5 * going, late=.2, t=t, along=.1)
    a.ears(-6, 6)
    a.cloth(78, 3 * wave(t, .2) * going, 2, t, scarf=80)
    return a


@clip('hang along', HANG_CYCLE / .6, 24, loops=True, goes=HANG_CYCLE)
def hang_along(t):
    return under(t, 1)


@clip('hang', 3.4, 12, loops=True)
def hang(t):
    a = under(.16, .5)
    b = wave(t)
    a.tail(-64, 0, 6, 0, wag=9, t=t, along=.1)
    a.p.rots['chest'] = a.p.rots['chest'] @ euler(b, 0, 0)
    return a


ROPE_CYCLE = .70


def roping(t, going, pulled=0.):
    """On a rope that hangs before it: one paw over the other, the legs crossed below, leaning back to look up it."""
    duty = .62
    r = m(ROPE_CYCLE) * duty / 2 * going
    p = wave(t, .05) * going
    base = ROPE_END + .115
    a = Actor(F, at=(.010 * p, .185, ROPE_END - .69 - .02 * pulled), hips=(-7 + 12 * pulled, 9 * wave(t, .16) * going, 0), spine=(2, -5 * p, 0), chest=(9, -8 * p, 7 * p), neck=(-14, 0, 16), head=(-14, 6 + 3 * p, 38))
    for q, ph in (('L', 0), ('R', .5)):
        u = (t + ph) % 1
        off = _hold(u, duty)
        lift = lifted(u, duty) * going
        s = 1 if q == 'L' else -1
        # The palm to the rope from its own side.
        a.hand(q, (.050 + .03 * lift, .012 + .02 * lift, base + (.045 if q == 'L' else -.045) + r * off), (1, .35, -.35), (-.42, -.95, .30), (-.95, .35, 0), of='world')
    kick = wave(t, .22, 2) * going      # the knees come up after each pull
    y = .02 + .16 * pulled - .02 * kick
    a.leg('L', (.035, y - .02, ROPE_END - 1.085 + .07 * pulled + .035 * kick), (.8, -1, .1), euler(28 + 26 * pulled, 0, -24))
    a.leg('R', (-.030, y + .05, ROPE_END - 1.120 + .03 * pulled + .035 * kick), (-.8, -1, .1), euler(34 + 26 * pulled, 0, 26))
    a.curl(.95)
    a.tail(-62 + 30 * pulled, 6 * p, 7 - 3 * pulled, 2 * p, wag=6, late=.2, t=t, tip=.4)
    a.ears(14 + 18 * pulled, 4)
    a.cloth(5 + 34 * pulled, 5 * p, 2 + 4 * pulled, t)
    return a


clip('rope', ROPE_CYCLE / 1.2, 20, loops=True, goes=ROPE_CYCLE)(lambda t: roping(t, 1))


@clip('rope still', 3.0, 12, loops=True)
def rope_still(t):
    a = roping(.2, .25)
    a.tail(-62, 0, 7, 0, wag=8, t=t, tip=.4)
    a.cloth(4, 0, 2, t)
    return a


clip('rope pulled', .9, 12, loops=True)(lambda t: roping(.15 + .0 * t, .2, 1).tail(-26, 0, 3, 0, wag=7, t=t, along=.12).cloth(44, 0, 8, t, scarf=70))


@clip('over the edge', .55, 24)
def over(t):
    """Up over a ledge. The game brings the whole of it up and over; here are the paws pressing down, a knee and the rise."""
    k = float(keys(t, (0, 0), (.28, 1), (.55, 1), (1, 0)))
    knee = float(keys(t, (0, 0), (.22, .1), (.48, 1), (.66, 1), (1, 0)))
    hang_ = 1 - ease(t / .46)
    a = Actor(F, at=(0, .05 * k, -.175 * k - .01), hips=(42 * k, 0, 0), spine=(10 * k, 0, 0), chest=(4 * k - 3, 0, 0), neck=(-9 * k, 0, 0))
    a.foot('L', .085, -.10 * knee + .10 * hang_, .02 * knee - .16 * hang_, 30 * hang_, 10, 22 * k)
    a.foot('R', .080, .19 * k, .03 * math.sin(math.pi * t) - .16 * hang_, 46 * k + 10 * hang_, 8, 14 * k)
    a.level_head((-4 * k, 0, 0), .8)
    z = F.RIG.at('armL')[2]
    down = lerp(HAND_REST[2], .115, k)
    # From over its head to under its shoulders, the paws go round in front, out of the shoulders' way.
    round_ = math.sin(math.pi * hang_)
    for q in 'LR':
        at = (lerp(HAND_REST[0], .165, k) + .03 * round_, lerp(HAND_REST[1], -.225, max(k, hang_)) - .13 * round_, lerp(down, z + .16, hang_))
        a.hand(q, at, (.9, .6, -.5 + .6 * k), (0, -.4 - .6 * k, lerp(-1, 0, max(k, hang_))), (-.4 * (1 - k), 0, -1), of='world')
    a.curl(.1)
    a.tail(-44 + 46 * k, 0, 13 - 7 * k, 0, tip=.35)
    a.ears(12 * k, 4)
    a.cloth(8 * k)
    return a


# ---------------------------------------------------------------- with its paws: only the upper body of these is played, over whatever the legs do

def upright(b=0., turn=0., lean=0.):
    a = Actor(F, at=(0, 0, -.012), hips=(-1, 0, 0), spine=(lean * .5, 0, turn * .4), chest=(-4 - b + lean * .5, 0, turn * .6), neck=(3 - lean * .3, 0, 0), head=(-1, 0, -turn * .5))
    a.foot('L', .085, -.045, 0, 0, 12).foot('R', .085, .03, 0, 0, 10)
    a.tail(-44, 12, 17, 5, tip=.35)
    a.ears(3, 2)
    a.cloth(1)
    return a


@clip('carry', 2.8, 12, loops=True)
def carry(t):
    """In both paws, held out before it a little, for it may leave a mark."""
    b = wave(t)
    a = upright(b, 0, -5)
    z = F.RIG.at('armL')[2] - .175 + .006 * b
    for q in 'LR':
        a.hand(q, (.085, -.285, z), (1, .45, -.55), (-.35, -1, .22), (-1, .12, .15))
    a.curl(.62)
    a.level_head((-5, 0, 0), .8)
    return a


@clip('aim', 2.6, 12, loops=True)
def aim(t):
    """The crossbow at its right shoulder, level: the game turns it up and down. The bow lies along the right paw."""
    b = wave(t) * .4
    a = upright(b, 0, 3)
    a.p.rots.update(chest=euler(0, 0, -24), spine=euler(2, 0, -14))
    a.p.solved = None
    a.p.solve()
    a.foot('L', .10, -.12, 0, 0, 8).foot('R', .11, .09, 0, 0, 26)
    z = F.RIG.at('armL')[2] + .045 + .003 * b
    a.hand('R', (.095, -.235, z), (.9, .5, -.6), (0, -1, 0), (-1, 0, 0), of='world')
    a.hand('L', (.030, -.365, z - .045), (.6, .2, -1), (-.85, -.45, .15), (-.1, .1, 1), of='world')
    a.curl(.6, .8)
    a.level_head((3, 8, 2), 1)
    a.tail(-40, 10, 14, 4, tip=.35)
    return a


@clip('shot', .30, 9)
def shot(t):
    k = float(keys(t, (0, .4), (.2, 1), (1, 0)))
    a = aim(0)
    p = a.p
    p.rots['chest'] = p.rots['chest'] @ euler(-7 * k, 0, -4 * k)
    p.solved = None
    p.solve()
    z = F.RIG.at('armL')[2] + .045
    a.foot('L', .10, -.12, 0, 0, 8).foot('R', .11, .09, 0, 0, 26)
    a.hand('R', (.095, -.235 + .045 * k, z + .030 * k), (.9, .5, -.6), (0, -1, .16 * k), (-1, 0, 0), of='world')
    a.hand('L', (.030, -.365 + .045 * k, z - .045 + .035 * k), (.6, .2, -1), (-.85, -.45, .15), (-.1, .1, 1), of='world')
    a.curl(.6, .9)
    a.level_head((3 - 5 * k, 8, 2), 1)
    a.ears(20 * k, 4)
    a.tail(-40, 10, 14, 4, tip=.35)
    return a


@clip('throw', .95, 28)
def throw(t):
    """The game lets the thing go as this begins, so there is no drawing back: the arm is whipped out from the chest with a step after it, the other
    flung back; it is held to see the thing land; then it comes back up with its chin in the air."""
    out = float(keys(t, (0, 0), (.16, 1), (.46, .96), (.80, 0), (1, 0)))
    step_ = float(keys(t, (0, 0), (.20, 1), (.48, 1), (.84, 0), (1, 0)))
    smug = float(keys(t, (0, 0), (.44, 0), (.66, 1), (.80, 1), (1, 0)))
    a = Actor(F, at=(-.02 * step_, -.085 * step_, -.075 * step_ - .012), hips=(12 * step_ - 1, 0, 10 * out), spine=(9 * out - 2 * smug, 0, 14 * out), chest=(5 * out - 4 - 7 * smug, 5 * out, 20 * out),
              neck=(-6 * out + 3, 0, 0))
    up = max(0, math.sin(math.pi * min(1, t / .18))) if t < .18 else max(0, math.sin(math.pi * ease((t - .48) / .36)))
    a.foot('R', .080, .03 - .235 * step_, .035 * up, -10 * up, 8, 6 * step_)
    a.foot('L', .085, -.045 + .115 * step_, 0, 34 * step_, 14, 6 * step_)
    a.level_head((4 * out - 11 * smug - 1, -5 * smug, -6 * out), .95)
    z = F.RIG.at('armL')[2]
    near, far = A(*HAND_REST), A(.085, -.390, z + .045)
    at = lerp(near, far, out) + A(0, -.02, .09) * math.sin(math.pi * out)
    a.hand('R', at, (.9, .4, -.5), (.05 + .1 * out, lerp(-.35, -1, out), lerp(-.9, .12, out)), (-1, 0, -.35 * out))
    a.hand('L', (HAND_REST[0] + .13 * out, HAND_REST[1] + .17 * out, HAND_REST[2] + .17 * out), (.8, .8, -.2), (.7 * out + .1, .55 * out - .15, lerp(-.95, -.2, out)), (-1, 0, -.3 * out))
    a.curl(.12, .75 * (1 - ease(t / .12)) + .08)
    a.tail(-44 + 22 * step_, 12 - 20 * out, 17 - 5 * step_, 5, tip=.35)
    a.ears(16 * out - 6 * smug, 4)
    a.cloth(1 + 22 * out, scarf=1 + 24 * out)
    return a


@clip('pick up', .62, 18)
def pick_up(t):
    """Between two fingers, to begin with."""
    k = float(keys(t, (0, 0), (.34, 1), (.52, 1), (1, 0)))
    done = ease((t - .45) / .55)
    a = Actor(F, at=(0, .05 * k, -.14 * k - .012), hips=(30 * k, 0, 0), spine=(10 * k - 2, 0, 0), chest=(10 * k - 4, 0, 0), neck=(-5 * k, 0, 0))
    a.foot('L', .085, -.09, 0, 0, 12, 10 * k).foot('R', .085, .06, 0, 16 * k, 10, 10 * k)
    a.level_head((16 * k - 2, 0, 0), .8)
    z = F.RIG.at('armL')[2] - .175
    for q in 'LR':
        far = A(.095, -.33, z - .10)
        near = A(.085, -.285, z)
        at = lerp(lerp(A(*HAND_REST), far, min(1, k + done)), near, done)
        a.hand(q, at, (1, .45, -.5), (-.35, -1, lerp(-.5, .22, done)), (-1, .1, .1))
    a.curl(.1 + .5 * ease((t - .34) / .2))
    a.tail(-42 + 16 * k, 0, 14 - 4 * k, 0, tip=.35)
    a.ears(-8 * k + 3, 4)
    a.cloth(4 * k)
    return a


@clip('sit', 5.0, 48, loops=True)
def sit(t):
    """On anything 0.46 m high as if it were a throne: one knee over the other, an elbow back, a foot that keeps time."""
    b = wave(t, 0, 2)
    seat = m(.46) + .075
    glance = float(keys(t, (0, 0), (.10, 1), (.26, 1), (.36, 0), (1, 0)))      # who is looking?
    flick = float(keys(t, (0, 0), (.76, 0), (.84, 1), (.96, 0), (1, 0)))
    a = Actor(F, at=(0, .02, seat - HIP + .002 * b), hips=(-9, 3, 8), spine=(-2, -2, 2), chest=(-1 - b, -3, -2), neck=(4, 0, 0), head=(4, 4 + 2 * wave(t, .1), -10 + 24 * glance))
    tap = max(0, math.sin(2 * math.pi * t * 5)) * (1 if .35 < t < .75 else 0)
    a.foot('R', .070, -.245, 0, 0, 6)
    a.leg('L', (.020, -.345, .300 + .024 * tap), (.25, -1, .9), euler(-14 - 24 * tap, 0, -8))
    z = F.RIG.at('armL')[2]
    a.hand('L', (.055, -.255, HIP + .075), (1, .35, -.3), (-.55, -.8, -.25), (.1, 0, -1))
    a.hand('R', (.215, -.055, HIP + .070), (1, .7, .1), (-.15, -.9, -.45), (-.4, 0, -1))
    a.curl(.3, .2)
    a.tail(-18, 34, 5 + 5 * flick, 17, wag=5 + 7 * flick, t=t, along=.08, tip=.2)
    a.ears(3, 3)
    a.cloth(12)
    return a


# ---------------------------------------------------------------- for the scenes of a heist

HELD = (.100, -.345, F.RIG.at('armL')[2] - .060)


def taking(t, h):
    """Unhurried: a lean, two paws, and up into the light with it, to see whether it is as good as they said."""
    k = Taking(t)
    low = 1 - (h - .6) / .3
    a = Actor(F, at=(0, .035 * k.lean, -(.012 + .055 * low * k.lean)), hips=(k.lean * (15 + 17 * low), 0, 0), spine=(k.lean * (5 + 4 * low) - 1, 0, 3 * k.look), chest=(k.lean * 8 - 4 - 3 * k.up, 0, 5 * k.look), neck=(2 - 5 * k.lean, 0, 0))
    a.foot('L', .085, -.085, 0, 0, 14, 10 * k.lean).foot('R', .085, .055, 0, 12 * k.lean, 10, 8 * k.lean)
    a.level_head((13 * k.lean * (1 + low * .5) + 15 * k.up, -12 * k.look, 7 * k.look), .9)
    a.take(k, (.150, -.150, F.RIG.at('armL')[2] - .26), (.095, -m(.46), m(h + .082)), HELD)
    a.curl(.12 + .5 * k.grip)
    a.tail(-44 + 14 * k.lean, 10, 16, 5, wag=4 * k.look, t=t, tip=.35)
    a.ears(3 + 5 * k.up - 4 * k.lean, 3)
    return a.cloth(4 * k.lean + 1)


clip('take', Taking.SECONDS, 38, marks={'taken': Taking.TAKEN})(lambda t: taking(t, .6))
clip('take high', Taking.SECONDS, 38, marks={'taken': Taking.TAKEN})(lambda t: taking(t, .9))


@clip('put away', .9, 27, marks={'gone': .42})
def put_away(t):
    """A turn of the shoulder, and it is under the cape as if it had never been anywhere else; the paw comes out empty and goes to its hip."""
    k = float(keys(t, (0, 0), (.42, 1), (.52, 1), (1, 0)))
    off = ease((t - .50) / .45)
    a = Actor(F, at=(-.030 * off, .004, -.012), hips=(-2 * off, -6 * off, -7 * off - 6 * k), spine=(-1, 5 * off, 3 * off - 8 * k), chest=(-7 + 2 * off, 3 * off, 7 * off - 13 * k), neck=(2, 0, 0))
    a.foot('L', lerp(.085, .125, off), lerp(-.085, -.075, off), .012 * math.sin(math.pi * off), 0, 14 + 8 * off, 12 * off).foot('R', .082, lerp(.055, .020, off), 0, 0, 10)
    a.level_head((15 - 17 * off, -3 * off, 24 * k - 3 * off), .9)
    # Both paws, with what is between them, to its left side under the cape's edge; then the left lingers and the right goes to its hip.
    z = F.RIG.at('armL')[2]
    away = {'L': A(.215, -.060, z - .190), 'R': A(-.120, -.150, z - .180)}
    ends = {'L': A(HAND_REST[0] + .010, HAND_REST[1], HAND_REST[2] + .01), 'R': A(.168, -.018, HIP + .125)}
    end_d = {'L': (A(.30, -.51, -.70), A(-1, -.1, -.12)), 'R': (A(-.55, -.55, -.6), A(-1, .35, 0))}
    mid_d = {'L': (A(.10, -.25, -1), A(-1, -.3, 0)), 'R': (A(-1, .1, -.25), A(0, .8, -.6))}
    go = ease(t / .42)
    for s in 'LR':
        at = lerp(lerp(A(*HELD), away[s], go), ends[s], off) + A(0, -.05, 0) * (math.sin(math.pi * go) if t < .42 else 0) + A(0, -.07, 0) * math.sin(math.pi * off)
        d = lerp(lerp(A(-.35, -1, .25), mid_d[s][0], go), end_d[s][0], off)
        palm = lerp(lerp(A(-1, .12, .15), mid_d[s][1], go), end_d[s][1], off)
        a.hand(s, at, (1, .6, -.2), d, palm)
    a.curl(.62 - .37 * off, .62 - .12 * off)
    a.tail(-44, 10 + 10 * off, 16 + 3 * off, 5 + 2 * off, wag=5 * k, t=t, tip=.35)
    a.ears(8 - 5 * off, 3)
    return a.cloth(1 + 9 * k, 0, 5 * k, t)


@clip('wave on', 1.5, 36)
def wave_on(t):
    """After you: to its left, two turns of the wrist, and a small bow with the last of them."""
    k = float(keys(t, (0, 0), (.22, 1), (.80, 1), (1, 0)))
    flick = sum(max(0, math.sin(math.pi * (t - s) / .20)) for s in (.26, .52) if s < t < s + .20)
    bow = float(keys(t, (0, 0), (.50, 0), (.66, 1), (.80, .6), (1, 0)))
    b = 1 - k
    a = Actor(F, at=(-.030, .004, -.012 - .01 * bow), hips=(-2 + 6 * bow, -6, -7 + 10 * k), spine=(-1 + 3 * bow, 5, 3 + 8 * k), chest=(-5 + 5 * bow, 3, 7 + 10 * k), neck=(3, 0, 4 * k))
    a.foot('L', .125, -.075, 0, 0, 22, 12).foot('R', .080, .020, 0, 0, 10)
    a.level_head((-1 + 7 * bow, -3 - 5 * k, -3 + 48 * k), .9)
    a.hand('R', (.168, -.018, HIP + .125), (1, .55, -.05), (-.55, -.55, -.6), (-1, .35, 0))
    z = F.RIG.at('armL')[2]
    x, y, zz = HAND_REST
    # The paw goes out, palm up, and draws the air in after it.
    out = lerp(A(.310, -.220, z + .030), A(.262, -.270, z + .080), flick)
    a.hand('L', lerp(A(x + .01, y, zz + .01), out, k) + A(.04, -.06, 0) * math.sin(math.pi * k), (.8, .7, -.5), lerp(A(.30, -.51, -.70), lerp(A(.75, -.65, .15), A(-.35, -.50, .80), flick), k), lerp(A(-1, -.1, -.12), lerp(A(-.25, .1, 1), A(-.75, .6, .3), flick), k))
    a.curl(.25 * b + .15 + .35 * flick, .5)
    a.tail(-46, 20, 19, 7, wag=8 * k, t=t, n=2, along=.07, tip=.35)
    a.ears(3 + 6 * k, 2)
    return a.cloth(1.5 + 3 * bow)


def legs(a, l, r):
    """Its feet, given as from its hips when it stands: forward, knees and all, whichever way up it is."""
    R = a.p.solved['hips'][0]
    for s, (at, pitch) in (('L', l), ('R', r)):
        x, y, z = at
        a.leg(s, a.spot(s, at, 'hips') * A(1 if s == 'L' else -1, 1, 1), R @ A(0, -1, .1), R @ euler(pitch, 0, 0))
    return a


SILL, NEAR, FAR = m(.90), -m(.35), -m(.70)


def over_sill(t):
    z = F.RIG.at('armL')[2]
    a0 = upright()
    hang_arm(a0, 'L', 0, 0, 0, .3), hang_arm(a0, 'R')
    a0.curl(.2)

    def grip(a, y=NEAR - .06, x=.17, turned=1):
        for s in 'LR':
            a.put(s, (x * turned, y, SILL + .050), (.9 * turned, .5 * turned, -.2), (0, -turned, .05), (0, 0, -1))
        return a.curl(.25)
    a1 = Actor(F, at=(0, -.02, -.050), hips=(16, 0, 0), spine=(4, 0, 0), chest=(4, 0, 0))
    a1.foot('L', .085, -.06, 0, 10, 10, 10).foot('R', .085, .07, 0, 24, 10, 10)
    grip(a1).level_head((2, 0, 0)).tail(-34, 0, 12, 0, tip=.35).cloth(4)
    # Up, on its arms, with its knees to its chest.
    a2 = Actor(F, at=(0, NEAR - .04, SILL - .33), hips=(26, 0, 26), spine=(6, 0, 0), chest=(2, 0, -10))
    legs(a2, ((.10, -.22, .28), 20), ((.10, -.10, .20), 40))
    grip(a2).level_head((-2, 0, 10)).tail(-64, 0, 10, 0, tip=.35).cloth(14)
    # Sat sideways on it, one leg out already, looking out at the night.
    a3 = Actor(F, at=(.02, (NEAR + FAR) / 2, SILL + .105 - HIP), whole=(0, 0, 78), hips=(-6, 0, 0), spine=(-2, 0, 0), chest=(-4, 0, -14))
    legs(a3, ((.10, -.34, .40), -20), ((.12, -.27, .30), 10))
    a3.hand('L', (.235, .06, .62), (1, .5, .1), (.25, .1, -1), (-.3, -1, -.2)).hand('R', (.150, -.25, .64), (1, .4, -.2), (-.3, -1, -.3), (-.4, .1, -1)).curl(.2)
    a3.level_head((-4, 0, -40)).tail(-30, 60, 14, 9, tip=.35).cloth(2)

    def hung(dip=0., look=(0, 0, 0), ears=0., tail=0.):
        """Outside, by its paws, with no more than its face over the edge."""
        a = Actor(F, at=(0, FAR - .165, SILL - (z + .02) - dip), whole=(0, 0, 180), hips=(-4, 0, 0), spine=(2, 0, 0), chest=(2, 0, 0))
        legs(a, ((.09, -.06, .06), 40), ((.09, .02, .03), 50))
        grip(a, FAR + .075, .19, -1)
        a.p.rots['head'] = euler(*look)
        a.p._one('head'), a.p._below('head')
        return a.ears(ears, 4).tail(-60 + tail, 0, 6, 0, tip=.35).cloth(2)
    a4 = hung(0, (-4, 0, 0))
    a5 = hung(.0, (-2, 9, 24), 4, 6)
    a6 = hung(.05, (6, 0, 0), 10, 10)
    gone = Actor(F, at=(0, FAR - .22, SILL - (z + .02) - 1.35), whole=(0, 0, 180), hips=(4, 0, 0), chest=(2, 0, 0))
    legs(gone, ((.10, -.12, .12), 30), ((.10, .02, .08), 40))
    for s in 'LR':
        gone.hand(s, (.230, -.16, z + .22), (1, .4, .2), (.2, -.3, 1), (-.4, -1, 0))
    gone.curl(.05).level_head((-10, 0, 0)).ears(-16, 6).tail(40, 0, -6, 0, tip=.35).cloth(40)
    fall = max(0, (t - .88) / .12) ** 2
    if t > .88:
        # Let go of, it falls faster and faster.
        from acting import Between
        return Between(a6, gone, fall, F.RIG)
    return through(t, F.RIG, (0, a0), (.13, a1), (.17, a1), (.29, a2), (.40, a3), (.50, a3), (.63, a4), (.67, a4), (.74, a5), (.80, a5), (.88, a6))


clip('out over the sill', 2.6, 52)(over_sill)


@clip('on to the sill', 1.4, 35)
def on_to_sill(t):
    """From its paws: a swing, a pull, a knee, and there it is, down on the sill with its tail coming after."""
    z = F.RIG.at('armL')[2]
    edge = m(.25)

    def grip(a, y=edge - .070, x=.17):
        for s in 'LR':
            a.put(s, (x, y, .050), (1, .5, .2 if a.p.solved['armL'][1][2] > .1 else -.5), (0, -1, .05), (0, 0, -1))
        return a.curl(.25)
    hang_ = Actor(F, at=(0, edge + .200, -(z + .100)), hips=(4, 0, 0), chest=(2, 0, 0))
    legs(hang_, ((.10, -.04, .07), 40), ((.10, .04, .05), 48))
    grip(hang_).level_head((-26, 0, 0)).tail(-62, 0, 6, 0, tip=.35).cloth(2)
    dip = Actor(F, at=(0, edge + .235, -(z + .150)), hips=(-8, 0, 0), chest=(4, 0, 0))
    legs(dip, ((.10, -.20, .20), 30), ((.10, -.12, .14), 40))
    grip(dip).level_head((-20, 0, 0)).tail(-50, 0, 8, 0, tip=.35).cloth(6)
    up = Actor(F, at=(0, edge + .130, -.560), hips=(30, 0, 0), spine=(8, 0, 0), chest=(6, 0, 0))
    legs(up, ((.10, .02, .05), 50), ((.10, -.10, .12), 40))
    grip(up).level_head((-4, 0, 0)).tail(-80, 0, 6, 0, tip=.35).cloth(12)
    # Half way up, the elbows out and the paws still flat on it.
    half = Actor(F, at=(0, edge + .185, -.800), hips=(14, 0, 0), spine=(4, 0, 0), chest=(6, 0, 0))
    legs(half, ((.10, -.08, .12), 40), ((.10, -.10, .13), 40))
    grip(half).level_head((-10, 0, 0)).tail(-66, 0, 7, 0, tip=.35).cloth(9)
    knee = Actor(F, at=(0, edge + .010, -.270), hips=(52, 0, 6), spine=(6, 0, 0), chest=(4, 0, 0))
    legs(knee, ((.13, -.33, .42), 30), ((.10, .06, .07), 60))
    grip(knee, edge - .200, .19).level_head((-4, 0, 0)).tail(-70, 0, 8, 0, tip=.35).cloth(14)
    end = crouch(0)
    return through(t, F.RIG, (0, hang_), (.16, dip), (.30, half), (.44, up), (.66, knee), (.94, end), (1, end))


# ---------------------------------------------------------------- with another of them

def _dress(a, t, glad, wag, bars=False):
    a.tail(-44 + 26 * glad, 8, 17 + 4 * glad, 4, wag=wag, t=t, n=2, along=.07, tip=.35)
    a.ears(8 - 8 * glad, 4)
    return a.cloth(2 + 3 * max(0, glad), 0, .8, t)


def _hung(a, t, kick):
    # Its tail up between its legs.
    o = a.p.solved['hips'][1]
    a.p.chain(F.TAIL, [o + A(0, y, z) for y, z in ((.09, -.04), (.05, -.17), (-.10, -.20), (-.27, -.13), (-.36, .05), (-.36, .24 + .02 * kick), (-.30, .42 + .04 * kick))])
    a.ears(26 + 8 * kick, 8)
    return a.cloth(9, 0, 1.5, t)


friends.add(clip, friends.Kin(F, lambda **k: Actor(F, **k), _dress, wide=.10, snout=(0, -.479, 1.40), girth=.15, arm=.437, squat=.36, held=.86, curls=1.5, hung=_hung), stand)
