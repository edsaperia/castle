"""What any of the crew does with another: holding on to the bars of a cell, a wave out between them, a hug, and looking up for
something that is dropped to it and catching it; and with a guard: led off by the scruff, and the bonk that
puts an end to that. Each animal's moves say how it is built and how it is dressed (`Kin`), and the
movements are the same for all, in metres, from where it stands: it faces -y, and the paws are put in the world.

Numbers the game must keep to are in docs/CREW.md, *Movements for the scenes*.
"""
import math
import numpy as np
from acting import ease, keys, through, wave
from crewkit import A, euler, lerp

BARS, APART = .40, .1286          # the bars' middle, before it, and one from the next (src/props/dungeon.ts); it stands before a gap
HUGGED = 1.00                     # from its place to the other's
SHORTEST, TALLEST = .67, 1.  # shoulders, in metres, that nobody's are under and over
MOST = .54                        # how much taller one of them is than another at most, at the shoulder
STRIKES = (1.2, 1.75)             # how high the helmets are that `bonk` and `bonk high` come down on, and how far before it:
STRUCK_AT = 1.00
LONG = .24                        # from its paws to the end that does it
LANDS = .36                       # when: how far through
CATCH = .15                       # when it lands, in `caught it`: how far through


class Kin:
    """body: makes the actor. dress(a, t, glad, wag, bars): tail, ears and cloth, once the paws are placed; bars: it is at the bars. shoulder, arm: metres.
    snout: the tip of its nose at rest. near, twist: where its shoulder is as
    it waves, and how far its body is turned for that. girth: from its middle to its front. squat: how far down
    its hips can go. turned: which way its head is at the bars, for a nose too long to go between them. lean: degrees it leans to them. pokes: metres
    its nose is out. pleads: degrees it looks up, which lets short arms reach them. flap: how wide it waves.
    held: how high its scruff is over the lowest of it, held up by that. curls: how much of a ball it
    is then. hung(a, t, kick): its tail, ears and cloth then."""

    def __init__(self, shape, body, dress, wide, snout, girth, arm, yaw=8, near=-.05, twist=1., out=.13, cheek=-55, squat=.10, turned=0., lean=0., pokes=.008, pleads=0., flap=1., held=.70, curls=1., hung=None):
        self.F, self.body, self.dress, self.wide, self.snout, self.girth, self.arm, self.yaw = shape, body, dress, wide, snout, girth, arm, yaw
        self.near, self.twist, self.out, self.cheek, self.squat = near, twist, out, cheek, squat
        self.turned, self.lean, self.pokes, self.pleads, self.flap = turned, lean, pokes, pleads, flap
        self.held, self.curls, self.hung = held, curls, hung
        self.shoulder = shape.RIG.at('armL')[2] * shape.SCALE
        self.m = lambda metres: metres / shape.SCALE

    def feet(self, a, x, y, up=0., l=(0, 0), r=(0, 0), knee=0., lift=(0, 0)):
        """Both feet under a body at (x, y); up: on tiptoe, 0 to 1; l, r: metres ahead and out from there; lift: metres off the ground."""
        m = self.m
        for s, sg, (fwd, out), z in (('L', 1, l, lift[0]), ('R', -1, r, lift[1])):
            a.foot(s, m(self.wide + out + sg * x), m(y - fwd), m(z), 42 * up + 150 * z, self.yaw, knee)
        return a


def placed(kin, make, want):
    """An actor made again where a part of it, `want[0]` of a bone at rest, is over the place wanted; None leaves an axis be."""
    (bone, rest), to = want
    a = make((0, 0))
    R, o = a.p.solved[bone]
    now = (R @ (A(*rest) / kin.F.SCALE - kin.F.RIG.at(bone)) + o) * kin.F.SCALE
    return make(tuple(0 if w is None else w - n for w, n in zip(to, now)))


def grip(kin, a, s, bar, z, y=BARS):
    """A paw round a bar, `bar` metres to that side."""
    m = kin.m
    return a.put(s, (m(bar) + .036, -m(y) + .020, m(z)), (1, .5, -.6), (-.42, -.95, .30), (-.95, .35, 0))


def add(clip, kin, stand):
    F, m, SH = kin.F, kin.m, kin.shoulder
    RIG = F.RIG

    # ------------------------------------------------------------ behind bars

    def at_bars(t, back=0., yaw=0., pitch=0., tilt=0., over=0., sink=0.):
        """back: metres off the bars; over: its weight to its left."""
        def make(at):
            a = kin.body(at=(m(at[0]), m(at[1]), -m(.012 + sink)), hips=(3 + kin.lean - 25 * back, 3 * over, 0), spine=(2 + kin.lean * .5, -2 * over, 0), chest=(2 - 40 * back, 0, yaw * .10), neck=(0, 0, 0))
            kin.feet(a, 0, at[1] + .01 - back, l=(.03, .01), r=(-.02, .01), knee=6 + 60 * sink)
            return a.level_head((pitch - kin.pleads, tilt, yaw), .95)
        # The tip of its nose just out between two bars; one too long to stand so has its nose along them.
        a = placed(kin, make, (('armL', kin.F.RIG.at('armL') * kin.F.SCALE), (None, -.075 + back)) if kin.turned else
                   (('head', kin.snout), (.4 * math.sin(math.radians(yaw)) * min(1, back / .05), -BARS - kin.pokes + back)))
        for s, z in (('L', .03), ('R', -.05)):
            grip(kin, a, s, APART * 1.5, SH + z)
        return a.curl(.9)

    @clip('behind bars', 4., 48, loops=True, near=3)
    def behind_bars(t):
        """Its nose out between two of them, and a paw round the one on either side; back a little, to look one way along the passage and
        the other; and its nose out again, with a sigh."""
        back = float(keys(t, (0, 0), (.16, 0), (.26, 1), (.72, 1), (.84, 0), (1, 0), loop=True))
        yaw = float(keys(t, (0, 0), (.20, 0), (.32, 26), (.46, 26), (.56, -26), (.70, -26), (.80, 0), (1, 0), loop=True))
        sigh = float(keys(t, (0, 0), (.84, 0), (.92, 1), (1, 0), loop=True))
        if kin.turned:
            yaw, back = kin.turned + yaw * .22, back * .3
        a = at_bars(t, .055 * back, yaw, 3 * sigh - 3 * back, yaw * .12, wave(t, .1), .012 * sigh)
        return kin.dress(a, t, -.4 + .3 * back - .4 * sigh, 2, True)

    def reaching(t):
        """An arm out as far as it goes, its cheek to the bars."""
        flap = math.sin(2 * math.pi * 3.5 * t)
        k = kin.twist

        def make(at):
            a = kin.body(at=(m(at[0]), m(at[1]), -m(.012)), hips=(5, 0, -8 * k), spine=(4, 0, -10 * k), chest=(6, 0, -16 * k), neck=(0, 0, 34 * (k - 1)))
            kin.feet(a, 0, at[1] + .01, l=(.05, .01), r=(-.06, .01))
            return a.level_head((-6, 4 * flap, kin.cheek), .95)
        a = placed(kin, make, (('armL', kin.F.RIG.at('armL') * kin.F.SCALE), (APART - .02, kin.near)))
        grip(kin, a, 'R', APART * 1.5, SH - .06)
        a.put('L', (m(APART), -m(BARS + kin.out), m(SH + .03)), (-.1, .3, -1), (.55 * kin.flap * flap, -.45, 1), (0, -1, -.3))
        a.curl(.05, .9)
        return kin.dress(a, t, .5, 12, True)

    @clip('waves through', 1.8, 48, near=3)
    def waves_through(t):
        """Somebody it knows! A paw goes out, and waves until it is seen."""
        gone = lambda y: _drawn(kin, at_bars(t, .03, kin.turned), t, y)
        return through(t, RIG, (0, behind_bars(0)), (.12, gone(BARS - .10)), (.26, reaching), (.78, reaching), (.90, gone(BARS - .10)), (1, behind_bars(0)))

    # ------------------------------------------------------------ two of them

    def hugging(taller):
        """taller: metres the other is taller than it. The taller goes down for most of it, and the shorter up on its toes."""
        stoop = .74 * max(0, -taller)
        sinks = min(stoop * .80, kin.squat)
        tip = min(1, max(0, taller) / .20)

        def hug(t):
            # Its head is out of the way of the other's before they meet, and until they have parted.
            aside = float(keys(t, (0, 0), (.20, 1), (.86, 1), (1, 0)))
            come = float(keys(t, (0, 0), (.14, 0), (.38, 1), (.72, 1), (.94, 0), (1, 0)))
            wide = float(keys(t, (0, 0), (.16, 1), (.28, .9), (.40, 0), (.70, 0), (.80, .7), (1, 0)))
            low = float(keys(t, (0, 0), (.12, 0), (.36, 1), (.74, 1), (.96, 0), (1, 0)))
            tight = float(keys(t, (0, 0), (.38, 0), (.48, 1), (.64, 1), (.74, 0), (1, 0)))
            rock = wave(t, .40, 3) * float(keys(t, (0, 0), (.40, 0), (.48, 1), (.64, 1), (.72, 0), (1, 0)))
            far = -(HUGGED / 2 - kin.girth)
            y, x = far * come, -.055 * aside
            down = sinks * low
            bend = min(1, stoop / .30) * low
            fold = 1 + 9 * max(0, stoop * .80 - sinks)      # what its legs can't do, its back does
            a = kin.body(at=(m(x + .012 * rock), m(y + .10 * bend * fold), m(-.010 + .035 * tip * low - down)), hips=(3 + 24 * bend * fold, 3 * rock, 0),
                         spine=(2 + 3 * bend * fold, -5 * aside, 0), chest=(3 + 5 * bend * fold + 3 * tight - 4 * wide - 5 * tip * low, -9 * aside + 2 * rock, 0), neck=(-4 * bend, -6 * aside, 0))
            # A step with each foot, there and back, and each stays where it is put.
            for s, out, back in (('L', .15, .72), ('R', .26, .83)):
                go, home = ease((t - out) / .13), ease((t - back) / .13)
                fwd = (.05 + .10 * bend) if s == 'L' else -(.03 + .11 * bend)
                z = .045 * (math.sin(math.pi * go) + math.sin(math.pi * home))
                sg = 1 if s == 'L' else -1
                a.foot(s, m(kin.wide + .03 * bend + sg * x * .5), m(far * (go - home) - fwd), m(z), 42 * tip * low + 300 * z, kin.yaw, 8 + 14 * bend)
            a.level_head((6 * tight + 10 * bend - 16 * tip * low, -14 * aside + 3 * rock, -10 * aside), .92)
            top = SH - stoop * low * .80 + .03 * tip * low
            rest = {s: a.spot(s, _home(kin)) for s in 'LR'}
            for s, over in (('L', 1), ('R', -1)):
                sg = 1 if over > 0 else -1
                open_ = A(m(.14 + .72 * kin.arm + sg * x), m(y - .55 * kin.arm), m(top + .02 + .04 * over))
                shut = A(m(.11 - .04 * tight + sg * x * .3), m(y - min(kin.girth * 2 + .10, .75 * kin.arm + .08) - .02 * tight), m(top + (.02 if over > 0 else -.13)))
                k = min(1, come * 1.05)
                at = lerp(shut, open_, min(1, wide)) if t > .16 else open_
                at = lerp(rest[s], at, float(keys(t, (0, 0), (.16, 1), (.80, 1), (1, 0))))
                w = min(1, wide)
                a.put(s, at, (1, .3, -.3), lerp(A(-.9, -.6, .15), A(.45, -.9, .25), w), lerp(A(-.3, 1, 0), A(-.7, -.6, .2), w))
            a.curl(.25)
            return kin.dress(a, t, low, 26 * low)
        ends = lambda t: through(t, RIG, (0, stand(0)), (.10, hug), (.92, hug), (1, stand(0)))
        return ends

    clip('hug', 2.2, 48, near=4)(hugging(0))
    # The tallest has nobody to reach up to, nor the shortest anybody to stoop to.
    if SH > SHORTEST:
        clip('hug low', 2.2, 48, near=4)(hugging(-MOST))
    if SH < TALLEST:
        clip('hug high', 2.2, 48, near=5)(hugging(MOST))

    # ------------------------------------------------------------ what Bat drops

    CUP = (.075, -(.10 + .56 * kin.arm), SH + .02)

    def cupped(t, up=0., dip=0., sway=0., look=1., close=0.):
        """Both paws held out for something, and its nose to the ceiling. up: metres they go to meet it; dip: metres it goes down with it."""
        a = kin.body(at=(m(.022 * sway), m(.012), m(-.014 - dip)), hips=(-3 + 90 * dip, 4 * sway, 0), spine=(-2, -2 * sway, 0), chest=(-6 * look + 60 * dip, -2 * sway, 0), neck=(-5 * look, 0, 0))
        kin.feet(a, 0, 0, l=(.02, .025), r=(-.02, .025), knee=8 + 90 * dip, lift=(.020 * max(0, -sway) ** 2, .020 * max(0, sway) ** 2))
        a.level_head((-30 * look + 10 * dip / .1, 4 * sway, 4 * sway), .95)
        x, y, z = CUP
        for s in 'LR':
            sg = 1 if s == 'L' else -1
            a.put(s, (m(x - .010 * close + sg * .022 * sway), m(y), m(z + up - dip * 1.5 - .08 * close)), (1, .4, -.7), (-.15, -1, .25 + .2 * up), lerp(A(-.45, .15, 1), A(-1, .12, .25), close))
        return a.curl(.15 + .4 * close)

    @clip('look up for it', 2., 24, loops=True, near=3)
    def look_up(t):
        """Where is it? It goes from one foot to the other under it, with its paws out."""
        a = cupped(t, .012 * wave(t, 0, 2), 0, wave(t))
        return kin.dress(a, t, .6, 10)

    @clip('caught it', 1., 24, marks={'caught': CATCH}, near=3)
    def caught(t):
        """The paws go up to meet it, down with it, and there it is."""
        meet = float(keys(t, (0, 0), (CATCH, 1), (.24, 0), (1, 0)))
        dip = float(keys(t, (0, 0), (CATCH, 0), (.36, 1), (.66, -.12), (1, 0)))
        look = float(keys(t, (0, 1), (CATCH, 1), (.40, -.35), (.70, -.25), (1, .12)))
        close = ease((t - CATCH) / .12)
        a = cupped(t, .06 * meet, min(.10, kin.squat) * dip, 0, look, close)
        return kin.dress(a, t, .6 + .4 * ease((t - .5) / .3), 24 * close)


    @clip('missed it', 1.3, 24, marks={'fell': CATCH}, near=3)
    def missed(t):
        """It went by. A start back, the paws where it should have been, a look down at where it is; and the paws come down."""
        u = t * 1.3
        start = float(keys(u, (0, 0), (CATCH, 0), (.30, 1), (.60, .35), (1.3, 0)))
        look = float(keys(u, (0, 1), (CATCH, 1), (.42, -.9), (1.3, -.8)))
        drop = ease((u - .75) / .5)
        a = kin.body(at=(0, m(.012 + .05 * start), m(-.014)), hips=(-3 - 5 * start, 0, 0), spine=(-2 + 6 * drop, 0, 0), chest=(-6 * max(look, 0) - 6 * start + 10 * drop, 0, 0), neck=(4 * drop, 0, 0))
        kin.feet(a, 0, 0, l=(.02, .025), r=(-.02 - .07 * ease((u - CATCH) / .15), .025), knee=8, lift=(0, .03 * math.sin(math.pi * ease((u - CATCH) / .15))))
        a.level_head((-30 * look if look > 0 else -26 * look, 0, -8 * ease((u - .5) / .3)), .95)
        x, y, z = CUP
        for s in 'LR':
            at = A(m(x + .10 * start), m(y + .04 * start), m(z + .05 * start))
            a.put(s, lerp(at, a.spot(s, _home(kin)), drop), (1, .4, -.7), lerp(A(-.15 + .5 * start, -1, .25 + .5 * start), A(-.1, -.5, -1), drop), lerp(A(-.45, .15, 1), A(-1, 0, 0), drop))
        return kin.dress(a.curl(.10), t, .6 - 1.2 * ease((u - CATCH) / .3), 4)


    # ------------------------------------------------------------ with a guard

    @clip('held by the scruff', 2.4, 24, loops=True, near=6)
    def held(t):
        """As a kitten is: curled up, its feet well off the ground, turning a little one way and the other. A kick; it does no good."""
        kick = math.sin(math.pi * min(1, max(0, (t - .50) / .30))) ** 2
        run = kick * math.sin(2 * math.pi * 4 * t)
        swing = wave(t)
        scruff = A(0, .075, kin.F.RIG.at('neck')[2] * kin.F.SCALE + .02)

        def make(at, z=0.):
            return kin.body(at=(m(at[0]), m(at[1]), z), whole=(2 * wave(t, .2, 2), 3 * swing, 7 * wave(t, .1)), hips=(-34 * kin.curls - 5 * kick, 0, -4 * swing), spine=(16 * kin.curls, 0, 0), chest=(16 * kin.curls, 0, 0), neck=(8, 0, 0), head=(10 - 16 * kick, 5 * swing, 0))
        a = placed(kin, make, (('neck', scruff), (0, 0)))
        R, o = a.p.solved['neck']
        up = kin.held - (R @ (scruff / F.SCALE - RIG.at('neck')) + o)[2] * F.SCALE
        x, y = (a.p.solved['root'][1] - RIG.at('root'))[:2]
        a = make((x * F.SCALE, y * F.SCALE), m(up))
        H, o = a.p.solved['hips']
        long = np.linalg.norm(RIG.at('shinL') - RIG.at('thighL')) + np.linalg.norm(RIG.at('footL') - RIG.at('shinL'))
        for s, sg in (('L', 1), ('R', -1)):
            # Knees up to its middle, feet hanging in from them.
            to = a.p.solved['thigh' + s][1] + A(sg * .012, -.62 * long - .10 * long * sg * run, -.42 * long + .16 * long * sg * run)
            a.leg(s, to, (sg * .35, -1, .55), euler(34 + 22 * sg * run, 0, 0))
        for s, sg in (('L', 1), ('R', -1)):
            a.put(s, a.spot(s, (m(.060), -m(.18), m(SH - .42 * kin.arm + .05 * sg * run))), a.way(s, (1, .3, -.7)), a.way(s, (-.25, -.75, -.75)), a.way(s, (-.2, .9, -.4)))
        a.curl(.35)
        return kin.hung(a, t, kick)

    def bonking(high):
        """high: how high the helmet is. One it can't reach, it goes up to."""
        rises = max(0, high + .05 - (SH + .62 * kin.arm))
        stoops = max(0, min(.10, SH + .10 * kin.arm - high))

        def bonk(t):
            back = float(keys(t, (0, 0), (.24, 1), (.28, 1), (LANDS, 0), (1, 0)))
            hit = float(keys(t, (0, 0), (.28, 0), (LANDS, 1), (.44, .80), (.52, .92), (.72, 0), (1, 0)))
            gather = float(keys(t, (0, 0), (.14, 1), (.24, .2), (.30, 0), (.62, 0), (.74, 1), (.90, 0), (1, 0)))
            air = float(keys(t, (0, 0), (.16, 0), (.32, 1), (LANDS, 1), (.48, .85), (.70, 0), (1, 0)))
            after = ease((t - .70) / .22)
            tip = 1 - ease((t - .60) / .15) if t > .3 else ease(t / .22)
            z = rises * air - .06 * gather * min(1, rises / .25 + .4) - stoops * hit
            off = rises * air > .02
            a = kin.body(at=(0, m(-.44 * hit), m(z + .03 * tip * (1 - gather)) - m(.012)), hips=(-5 * back + 10 * hit + 5 * after, 0, 0), spine=(-6 * back + 8 * hit, 0, 0), chest=(-10 * back + 10 * hit + 5 * after, 0, 0), neck=(4 * back - 4 * hit, 0, 0))
            for s, sg in (('L', 1), ('R', -1)):
                fwd = (.05 if s == 'L' else -.05)
                lift = max(0, z, .05 * math.sin(math.pi * hit) if hit < 1 else 0)
                a.foot(s, m(kin.wide), m(-fwd - .40 * hit), m(lift + (.05 * lift if s == 'L' else 0)), 40 * tip, kin.yaw, 10 + 30 * gather)
            a.level_head((-12 * back + (10 if high < SH + .3 else -6) * hit + 14 * after, 0, 0), .92)
            # The paws: over its head and behind, then out and down on to the helmet, then to its chest with it.
            top = SH + z
            behind = A(.028, .02 + .04 * kin.arm, top + .95 * kin.arm)
            struck = A(.028, -(STRUCK_AT - LONG) , high + .06)
            chest = A(.028, -(.10 + .42 * kin.arm), top - .30 * kin.arm)
            rest = kin.F.SCALE * a.spot('L', _home(kin)) * A(1, 1, 1)
            begin = lerp(chest, behind, ease(t / .22))
            at = lerp(begin, struck, hit) if t < .55 else lerp(chest, struck, hit)
            # Which way the thing in them points: up and back, over, and down on it.
            tilt = lerp(lerp(20, -50, ease(t / .22)), 104, hit) if t < .55 else lerp(20, 104, hit)
            c, k = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
            for s, d in (('L', .030), ('R', -.030)):
                sg = 1 if s == 'L' else -1
                # The left paw above the right one on it.
                p = at + A(0, -k, c) * d
                a.put(s, A(m(p[0]), m(p[1]), m(p[2])), (1, .4, -.35), (-.35, -c, -k), (-1, .3 * c, .3 * k))
            a.curl(.85)
            return kin.dress(a, t, .2 + .5 * hit + .3 * after, 10 * after)
        return bonk

    clip('bonk', .95, 24, marks={'lands': LANDS * .95}, near=5)(bonking(STRIKES[0]))
    clip('bonk high', .95, 24, marks={'lands': LANDS * .95}, near=5)(bonking(STRIKES[1]))


def _home(kin):
    """Where its paws are when it has no use for them, of the chest at rest, near enough: they come from there and go back."""
    m = kin.m
    return (m(.12 + .3 * kin.arm), -m(.10), m(kin.shoulder - .70 * kin.arm))


def _drawn(kin, a, t, y):
    """At the bars, with its left paw drawn back to go out through the gap, or come in."""
    m = kin.m
    a.put('L', (m(APART), -m(y), m(kin.shoulder - .02)), (0, .5, -1), (0, -1, .5), (0, -.4, -1))
    a.curl(.05, .9)
    return kin.dress(a, t, 0, 4, True)
