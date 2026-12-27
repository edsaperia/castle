"""What clips are made with: curves through keys, feet that stay where they are put, paws put where they are wanted, and a tail
that follows. A clip is a function of how far through itself it is, 0 to 1, that gives a `Pose`; `fox_moves.py` has the fox's.

Everything is in the model's own units and axes: it faces -y, its left is +x, up is +z. Each shape has its own `SCALE`, the metres in a unit.
"""
import importlib
import math
import numpy as np
from crewkit import A, Pose, euler, lerp, rad, rx, rz, unit


def load(name):
    """An animal by name: its shape and its moves (`fox_shape.py`, `fox_moves.py`)."""
    return importlib.import_module(f'{name}_shape'), importlib.import_module(f'{name}_moves')


def repertoire():
    """An animal's clips by name, and what puts one there. `goes`: metres of ground, wall or rope in one time through.
    `marks`: moments of it by name, in seconds. `near`: how many times further from each bone's true turn its keys may be left, which makes
    the file smaller: for what nothing is held to within a centimetre in."""
    clips = {}

    def clip(name, seconds, frames, loops=False, goes=0., marks=None, near=1.):
        def keep(f):
            clips[name] = dict(name=name, seconds=seconds, frames=frames, loops=loops, goes=goes, pose=f, marks=marks or {}, near=near)
            return f
        return keep
    return clips, clip


def ease(u):
    u = min(1, max(0, u))
    return u * u * (3 - 2 * u)


def keys(t, *points, loop=False):
    """A smooth curve through (time, value) points: it stops at the ends, or goes round. Two points alike hold still between them."""
    T = np.array([p[0] for p in points], float)
    V = np.array([np.asarray(p[1], float) for p in points])
    if loop:
        t = t % 1
        T = np.r_[T[-1] - 1, T, T[0] + 1]
        V = np.concatenate([V[-1:], V, V[:1]])
    if t <= T[0]:
        return V[0]
    if t >= T[-1]:
        return V[-1]
    i = int(np.searchsorted(T, t, 'right')) - 1
    h = T[i + 1] - T[i]
    s = (np.diff(V, axis=0).T / np.diff(T)).T

    def slope(k):
        # Level at the ends, at a hold and at a peak, so that nothing overshoots what was asked for.
        if loop and k == 0:
            return slope(len(T) - 2)
        if loop and k == len(T) - 1:
            return slope(1)
        if k == 0 or k == len(T) - 1:
            return V[0] * 0
        a, b = s[k - 1], s[k]
        same = a * b > 0
        return np.where(same, 2 * a * b / np.where(same, a + b, 1), 0)
    u = (t - T[i]) / h
    return V[i] * (1 + 2 * u) * (1 - u) ** 2 + V[i + 1] * u * u * (3 - 2 * u) + h * (slope(i) * u * (1 - u) ** 2 - slope(i + 1) * u * u * (1 - u))


def wave(t, late=0., n=1):
    return math.sin(2 * math.pi * (t * n - late))


def hold(u, duty):
    """From 1 down to -1 at one pace while it holds, and back up while it reaches."""
    return 1 - 2 * u / duty if u < duty else -1 + 2 * ease((u - duty) / (1 - duty))


def lifted(u, duty):
    """How far off its hold a paw is on its way to the next: 0 while it holds, 1 at most."""
    return max(0, math.sin(math.pi * (u - duty) / (1 - duty))) if u > duty else 0


class Between:
    """A pose between two others, bone by bone, for whatever draws or writes one."""

    def __init__(self, a, b, k, rig):
        a, b = (getattr(x, 'p', x).solve() for x in (a, b))
        self.solved = {}
        for bone, (par, rest) in rig.bones.items():
            if par is None:
                R, o = np.eye(3), A(0, 0, 0)
                o = lerp(a[bone][1], b[bone][1], k)
                (Ra, Rb) = a[bone][0], b[bone][0]
                self.solved[bone] = (Ra @ _part(Ra.T @ Rb, k), o)
                continue
            own = a[par][0].T @ a[bone][0]
            to = b[par][0].T @ b[bone][0]
            R, o = self.solved[par]
            self.solved[bone] = (R @ own @ _part(own.T @ to, k), o + R @ (rest - rig.at(par)))

    def solve(self):
        return self.solved


def through(t, rig, *keys):
    """From one pose to the next at the times given, each pose an actor or a function of `t`; it slows down into each and out of it."""
    make = lambda pose: pose(t) if callable(pose) else pose
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1:
            return Between(make(a), make(b), ease((t - t0) / (t1 - t0)), rig)
    return make(keys[-1][1])


class Taking:
    """How far through taking a thing from a table it is, at `t`: `out` to it, `up` with it, and then a `look` at it."""
    SECONDS, TAKEN = 1.9, .55

    def __init__(self, t):
        self.out = float(keys(t, (0, 0), (.27, 1), (1, 1)))
        self.up = float(keys(t, (0, 0), (.33, 0), (.60, 1), (1, 1)))
        self.grip = ease((t - .24) / .07)
        self.look = float(keys(t, (0, 0), (.58, 0), (.70, 1), (.86, -.8), (.98, 0), (1, 0)))
        self.lean = self.out * (1 - self.up)


class Actor:
    """Builds one pose. Turns are in degrees; `lean` forward, `side` to its left, `turn` to its left."""

    def __init__(self, shape, at=(0, 0, 0), whole=(0, 0, 0), hips=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0)):
        self.f = shape
        self.p = Pose(shape.RIG, at=at, turn=whole, hips=hips, spine=spine, chest=chest, neck=neck, head=head)
        self.p.solve()

    def level_head(self, look=(0, 0, 0), keep=1.0):
        """The head turned as the world has it, whatever the body does: `keep` of the way."""
        p = self.p
        R, _ = p.solved['neck']
        want = p.turn @ euler(*look)
        own = R.T @ want
        p.rots['head'] = _part(own, keep)
        p._one('head')
        p._below('head')
        return self

    def foot(self, s, x, y, z=0., pitch=0., yaw=0., knee=0., roll=0.):
        """A sole put on the ground at (x, y), or z over it; pitch lifts the heel (+) or the toes (-); knee turns the knee out."""
        sg = 1 if s == 'L' else -1
        Y = rz(sg * yaw)
        o = A(sg * x, y, z)
        BALL, HEEL, ANKLE, TOES = self.f.SOLE
        pivot = BALL if pitch > 0 else HEEL
        R = Y @ rx(pitch) @ euler(0, sg * roll, 0)
        # Rolled up on to its toes, they are the lowest of it, and stay on the ground.
        under = min(0, (R @ (TOES - pivot))[2]) if pitch > 0 else 0
        ankle = o + Y @ pivot + R @ (ANKLE - pivot) - A(0, 0, under)
        k = rad(knee + yaw * .6)
        self.p.reach(self.f.LEG[s], ankle, (sg * math.sin(k), -math.cos(k), .15), R, rest_bend=(0, -1, 0))
        return self

    def leg(self, s, ankle, bend, end):
        self.p.reach(self.f.LEG[s], ankle, bend, end, rest_bend=(0, -1, 0))
        return self

    def hand(self, s, at, bend, d, palm, of='chest'):
        """A paw put at a place: given as in the body at rest (of the chest, so that it goes with it), or in the world."""
        sg = 1 if s == 'L' else -1
        p = self.p
        q = lambda v: A(sg * v[0], v[1], v[2])
        at, bend, d, palm = q(at), q(bend), q(d), q(palm)
        if of == 'world':
            p.reach(self.f.ARM[s], at, bend, p.paw(s, d, palm))
        else:
            R, o = p.solved[of]
            rest = self.f.RIG.at(of)
            p.reach(self.f.ARM[s], R @ (at - rest) + o, R @ bend, R @ p.paw(s, d, palm))
        return self

    def curl(self, left, right=None):
        """The fingers: 0 as they are at rest, 1 closed round something."""
        for s, c in (('L', left), ('R', left if right is None else right)):
            sg = 1 if s == 'L' else -1
            rest = self.f.RIG
            d = unit(rest.at('hand' + s) - rest.at('fore' + s))
            pm = A(-sg * .8, 0, -.4)
            pm = unit(pm - d * pm.dot(d))
            self.p.rots['fing' + s] = _about(np.cross(d, pm), 78 * c)
            self.p._one('fing' + s)
        return self

    def tail(self, up, left, lift, swing, wag=0., late=0., along=.09, t=0., n=1, tip=0.):
        """The tail: the first joint goes `up` and `left`, and each after it `lift` more and `swing` more to the left.
        wag: a wave along it, each joint `along` of a turn later than the one before."""
        for i, b in enumerate(self.f.TAIL):
            v = wag * wave(t, late + along * i, n) * (.5 + .12 * i)
            a, y = (up, left) if i == 0 else (lift * (1 + tip * (i - 4) / 4), swing)
            self.p.rots[b] = rz(-(y + v)) @ rx(a)
        self.p.solved.update({})
        self.p._one('tail0')
        self.p._below('tail0')
        return self.hangs()

    def hangs(self, swing=(0, 0, 0)):
        """What the tail carries hangs straight down, but for its swing."""
        if 'keys' in self.f.RIG.bones:
            self.p._one('keys')
            self.p.solved['keys'] = (euler(*swing), self.p.solved['keys'][1])
        return self

    def ears(self, back=0., out=0., right=None):
        """Degrees laid back, and out to the sides."""
        for s, b in (('L', back), ('R', back if right is None else right)):
            sg = 1 if s == 'L' else -1
            self.p.rots['ear' + s] = euler(-b, sg * out, 0)
            self.p._one('ear' + s)
        return self

    def elbow_out(self, s):
        """How many degrees that side of the cape has to lift for the elbow to stay under it."""
        rest, (R, o) = self.f.RIG, self.p.solved['chest']
        elbow = R.T @ (self.p.solved['fore' + s][1] - o) + rest.at('chest')
        top, low = rest.at(f'cape{s}1'), rest.at(f'cape{s}2')
        down = max(.10, top[2] - elbow[2])
        cape = math.degrees(math.atan2(low[1] - top[1], top[2] - low[2]))
        return math.degrees(math.atan2(elbow[1] + self.f.ELBOW - top[1], down)) - cape

    def cloth(self, lift=0., side=0., ripple=0., t=0., scarf=None, spread=0., n=1):
        """The cape lifted out behind by its middle; `side` swings it to its left; `spread` opens its edges."""
        for s, sg, late in (('L', 1, .10), ('M', 0, 0), ('R', -1, .16)):
            a = lift * (1 if s == 'M' else .75) + ripple * wave(t, late, n)
            b = lift * .25 + ripple * 1.3 * wave(t, late + .18, n)
            if sg:
                a = max(a, self.elbow_out(s))
            o = -sg * spread - side
            self.p.rots[f'cape{s}1'] = euler(a, o, 0)
            self.p.rots[f'cape{s}2'] = euler(b, o * .4, 0)
            self.p._one(f'cape{s}1')
            self.p._below(f'cape{s}1')
        k = lift * 1.15 if scarf is None else scarf
        if 'hoodtip' in self.f.RIG.bones:
            self.p.rots['hoodtip'] = euler(k * .6 + ripple * wave(t, .22, n), -side, 0)
            self.p._one('hoodtip')
        if 'scarf1' not in self.f.RIG.bones:
            return self
        self.p.rots['scarf1'] = euler(k + ripple * wave(t, .22, n), -side * 1.2 - 2 * ripple * .4 * wave(t, .1, n), 0)
        self.p.rots['scarf2'] = euler(k * .3 + ripple * 1.8 * wave(t, .42, n), -ripple * wave(t, .35, n), 0)
        self.p._one('scarf1')
        self.p._below('scarf1')
        return self

    def spot(self, s, at, of='chest'):
        """Where a place of the body at rest is now, as `hand` takes it for `of='world'`."""
        sg = A(1 if s == 'L' else -1, 1, 1)
        R, o = self.p.solved[of]
        return (R @ (A(*at) * sg - self.f.RIG.at(of)) + o) * sg

    def way(self, s, d, of='chest'):
        """Likewise a direction."""
        sg = A(1 if s == 'L' else -1, 1, 1)
        return (self.p.solved[of][0] @ (A(*d) * sg)) * sg

    def take(self, k, rest, table, held, bend=(1, .5, -.4), rest_d=((-.1, -.6, -.8), (-.8, .2, -.2)), held_d=((-.35, -1, .25), (-1, .12, .15))):
        """Both paws from `rest` (of the chest) to a thing on a table (in the world), and with it to `held` (of the chest)."""
        for s in 'LR':
            # Turned a little between the paws, as it is looked at.
            sg = 1 if s == 'L' else -1
            r, h = self.spot(s, rest), self.spot(s, A(*held) + A(0, .050 * sg, .014 * sg) * k.look)
            # Out and over the edge of the table, not through it.
            at = lerp(lerp(r, A(*table), k.out) + A(.03, .02, .05) * math.sin(math.pi * k.out), h, k.up) + A(0, .02, 0) * math.sin(math.pi * k.up)
            d = lerp(lerp(self.way(s, rest_d[0]), A(-.18, -1, -.22), k.out), self.way(s, held_d[0]), k.up)
            palm = lerp(lerp(self.way(s, rest_d[1]), A(-1, .1, .05), k.out), self.way(s, held_d[1]), k.up)
            self.put(s, at, bend, d, palm)
        return self

    def put(self, s, at, bend, d, palm):
        """A paw at a place in the world, exactly."""
        return self.hand(s, at, bend, d, palm, of='world')


def _about(axis, deg):
    k = unit(axis)
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    a = rad(deg)
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def _part(R, k):
    """k of a turn."""
    c = np.clip((np.trace(R) - 1) / 2, -1, 1)
    a = math.degrees(math.acos(c))
    if a < 1e-4:
        return R
    v = A(R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1])
    return _about(v, a * k)


def step(phase, front, back, duty, lift, land=20, push=48, tuck=62, hold=.14):
    """One foot through a stride: (y, z, pitch) of its sole. It is down for `duty` of it, from `front` ahead to `back` behind,
    going back over the ground at one pace, so that it stays where it was put; then it comes through."""
    u = phase % 1
    if u < duty:
        k = u / duty
        y = lerp(-front, back, k)
        pitch = keys(k, (0, -land), (hold, 0), (.55, 0), (1, push))
        return y, 0., float(pitch)
    k = (u - duty) / (1 - duty)
    # It leaves and lands at the ground's own pace.
    pace = (front + back) / duty * (1 - duty)
    h00, h10, h01, h11 = 2 * k ** 3 - 3 * k ** 2 + 1, k ** 3 - 2 * k ** 2 + k, -2 * k ** 3 + 3 * k ** 2, k ** 3 - k ** 2
    y = h00 * back + h10 * pace * .8 - h01 * front + h11 * pace * .8
    z = lift * math.sin(math.pi * k ** .62) ** .9
    pitch = keys(k, (0, push), (.25, tuck), (.72, 4), (1, -land))
    return y, z, float(pitch)
