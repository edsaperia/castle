"""How a guard moves, whatever his house, and what only one house does: a habit to learn, and a way of falling asleep on duty.

Clips are made with the storybook's own tools (acting.py). Metres, facing -y, his left +x. What he holds is on bones of its own; where a
clip puts something down, `puts` says from when to when, and where it is meanwhile."""
import types
from acting import Actor, Between, _part, ease, keys, repertoire, step, wave
import acts
from guard import *

HALF = math.pi * 2
# A treadwheel's floor, from its middle, and how high that is over the ground at its lowest: src/props/treadwheel.ts.
WHEEL, WHEEL_LIP = 1.42, .22


class Blend(Between):
    """Between two poses, with what he holds turning as the world sees it, and not round and round with his wrist."""

    def __init__(self, a, b, k, rig):
        super().__init__(a, b, k, rig); a, b = (getattr(x, 'p', x).solve() for x in (a, b))
        for n in ('halberd', 'lantern', 'treat', 'keys'): self.solved[n] = (a[n][0] @ _part(a[n][0].T @ b[n][0], k), self.solved[n][1])
        # The foot of the halberd stays out of the floor: it comes up only as fast as his hand does.
        R, o = self.solved['halberd']; u = R[:, 2]; most = max(0, o[2]) / rig.hold
        if u[2] > most and np.hypot(u[0], u[1]) > 1e-3:
            flat = unit(A(u[0], u[1], 0)); self.solved['halberd'] = (turn_to(u, flat * math.sqrt(1 - most ** 2) + A(0, 0, most)) @ R, o)


def through(t, rig, *stops):
    """From one pose to the next at the times given, each a pose or a function of `t`; it slows down into each and out of it."""
    made = lambda pose: pose(t) if callable(pose) else pose
    for (t0, a), (t1, b) in zip(stops, stops[1:]):
        if t <= t1: return Blend(made(a), made(b), ease((t - t0) / (t1 - t0)), rig)
    return made(stops[-1][1])


def of(F):
    B, hs, key = F.B, F.HS, F.KEY; CLIPS, clip_ = repertoire(); b = B.b; L, s, w = b['leg'], B.sh, b['w']; tall = B.kind == 'tall'
    X = w + b['arm'] * .95; POLE = A(-X - .035, -.13, F.HOLD); LAMP = A(X * .98, -.20, s - b['arm'] * .95); FX = B.x * 1.08; HEAD = B.H0; UP = np.eye(3)
    TAIL = hs.get('tail') and [A(*p) for p in hs['tail']]

    def clip(name, seconds, frames, puts=None, face=None, shows=None, **k):
        def keep(f):
            clip_(name, seconds, frames, **k)(f); CLIPS[name].update(puts=puts, face=face, shows=shows); return f
        return keep

    class G(Actor):
        """One pose of him. `grip`s are in the world, and what he holds is as the world has it too."""

        def __init__(self, **k): super().__init__(F, **k)

        def on(self, at, of='chest'):
            R, o = self.p.solved[of]; return R @ (A(*at) - B.rig.at(of)) + o

        def pole(self, at=POLE, R=UP, bend=(.35, -1, 0), d=(-1, -.3, 0), palm=(-1, .6, -.4)):
            grip(self.p, 'R', at, d, palm, bend); self.p._one('halberd', np.asarray(R)); return self

        def lamp(self, at=LAMP, swing=(0, 0, 0), bend=(.0, -1, -.25), d=(-.2, 0, -1), palm=(1, .6, -.3)):
            grip(self.p, 'L', at, d, palm, bend); self.p._one('lantern', euler(*swing)); return self

        def free(self, S, at, bend, d, palm): grip(self.p, S, at, d, palm, bend); return self

        def feet(self, l=(0, 0, 0), r=(0, 0, 0), wide=0., yaw=8):
            for S, (y, z, p) in (('L', l), ('R', r)): self.foot(S, FX + wide, y, z, p, yaw, 6)
            return self

        def tail_(self, wag=0., up=0.):
            if TAIL: self.p.chain(F.TAIL, [TAIL[0]] + [p + A(wag * i * .022, 0, up * i * .02) for i, p in enumerate(TAIL[1:], 1)])
            else: self.p.rots['tail0'] = rz(wag * 2); self.p._one('tail0'); self.p._below('tail0')
            return self

        def wings(self, back=0., out=0.):
            for S, g in (('L', 1), ('M', 0), ('R', -1)): self.p.rots[f'cape{S}1'] = euler(back, -g * out, 0); self.p.rots[f'cape{S}2'] = euler(back * .4, -g * out * .5, 0); self.p._one(f'cape{S}1'); self.p._below(f'cape{S}1')
            return self

    def post(t=0., chin=-6, lean=-4, down=0., swing=0., **k):
        """At his post: chest out, chin up, halberd upright, lantern held out."""
        q = wave(t); a = G(at=(0, 0, -.006 + .004 * q - down), chest=(lean - 1.4 * q, 0, 0), spine=(lean * .5, 0, 0), neck=(-lean + q, 0, 0), head=(chin, 0, 0), **k)
        return a.feet().pole(POLE).lamp(a.on(LAMP), (swing + 1.5 * wave(t, .2), 1.5 * wave(t, .4), 0)).tail_(wave(t, .3)).wings()

    @clip('stand', 3.6, 24, loops=True)
    def stand(t): return post(t)

    # ---- on his feet. Short legs go quickly: the reach is what the leg gives with the hips a little down.
    leg = L - .05; drop = .045 * leg / .25; far = math.sqrt(leg ** 2 - (leg - drop) ** 2)

    def gait(t, duty, front, back, lift, bob, sway, turn, lean, down, n=2):
        a = G(at=(sway * wave(t, .05), 0, -down + bob * math.cos(HALF * (t * 2 - .1))), hips=(lean * .3, 5 * wave(t, .05) if not tall else 2.5 * wave(t, .05), turn * math.cos(HALF * t)),
              spine=(lean * .4, 0, -turn * .6 * math.cos(HALF * t)), chest=(lean * .3, -3 * wave(t, .05), -turn * .8 * math.cos(HALF * t)), neck=(-lean * .5, 0, 0))
        a.level_head((-5 + 2 * math.cos(HALF * (2 * t - .2)), 2 * wave(t, .1), 0), .95)
        for S, ph in (('L', t), ('R', t + .5)): y, z, p = step(ph, front, back, duty, lift, 14, 34, 40); a.foot(S, FX * .94, y, z, p, 6, 6)
        return a

    W = (far * .92, far * 1.25, .60); WGOES = (W[0] + W[1]) / W[2]

    @clip('walk', WGOES / 1.1, 24, loops=True, goes=WGOES)
    def walk(t):
        a = gait(t, W[2], W[0], W[1], .045 if not tall else .07, .008 if not tall else .012, .022 if not tall else .012, 9, 3, drop * .8); c = math.cos(HALF * t)
        return a.pole(A(POLE[0], POLE[1] + .035 * c, F.HOLD + .045 + .010 * math.cos(HALF * (2 * t - .2))), rx(3 * wave(t, .1))).lamp(a.on(LAMP) + A(0, -.02 * c, 0), (7 * wave(t, .15), 4 * wave(t, .3), 0)).tail_(1.4 * wave(t, .2)).wings(9 + 2 * math.cos(HALF * (2 * t - .3)))

    # What the legs do to hold somebody by the scruff: the halberd is on his back meanwhile.
    SLUNG = (A(-.10, .06 + b['d'] * 1.35, F.HOLD + .12), ry(38) @ rx(-4))
    SCRUFF = A(-X * (.84 if key == 'scratch' else .62), -b['arm'] * 1.62, s + b['arm'] * .55)

    @clip('lead', WGOES / .9, 24, loops=True, goes=WGOES, puts={'halberd': (0, WGOES / .9, *SLUNG)})
    def lead(t):
        """Marching somebody off by the scruff, at arm's length."""
        a = gait(t, W[2], W[0], W[1], .045 if not tall else .07, .008, .022 if not tall else .012, 8, -4, drop * .8)
        return a.free('R', a.on(SCRUFF), (-.7, .2, -.6), (.1, -1, .15), (0, 0, -1)).lamp(a.on(LAMP), (6 * wave(t, .15), 4 * wave(t, .3), 0)).tail_(1.4 * wave(t, .2)).wings(5)

    @clip('treads', WGOES / 1.0, 24, loops=True, goes=WGOES, puts={'halberd': (0, WGOES / 1.0, A(.2, 2.02, .05 - WHEEL_LIP), ry(-90)), 'lantern': (0, WGOES / 1.0, A(-.25, 1.78, .305 - WHEEL_LIP), np.eye(3))})
    def treads(t):
        """In a treadwheel: always uphill, and never there. The floor curves up before him and behind."""
        a = gait(t, W[2], W[0], W[1], .05 if not tall else .08, .010, .022 if not tall else .014, 11, 11, drop * .9); c = math.cos(HALF * t); rise = lambda y: WHEEL - math.sqrt(WHEEL ** 2 - min(abs(y), WHEEL * .9) ** 2)
        for S, ph in (('L', t), ('R', t + .5)): y, z, p = step(ph, W[0], W[1], W[2], .05 if not tall else .08, 14, 34, 40); a.foot(S, FX * .94, y, z + rise(y), p - math.degrees(math.asin(max(-.9, min(.9, y / WHEEL)))), 6, 6)
        a.level_head((14 + 3 * math.cos(HALF * (2 * t - .2)), 3 * wave(t, .1), 0), .95)
        for S, g in (('L', 1), ('R', -1)): a.free(S, a.on(A(g * X * .80, -.10 - g * .15 * c, s - b['arm'] * 1.05)), (g * .6, .8, -.3), (-g * .1, -.8, -.5), (-g, 0, -.2))
        return a.tail_(.6 * wave(t, .2)).wings(6)

    # What he tends has stopped: his things down on the floor beside him, for he means it; and his whole weight against it.
    LAID = {'halberd': (A(-X - .30, .10, .03), rz(12) @ rx(-90)), 'lantern': (A(X * .98 + .10, -.34, .305), UP)}
    LAYS = .9

    def empty(t=0.):
        """At his post, with nothing in his paws."""
        a = G(at=(0, 0, -.006 + .004 * wave(t)), chest=(-2, 0, 0), neck=(2, 0, 0), head=(2, 0, 0)); a.feet()
        for S, g in (('L', 1), ('R', -1)): a.free(S, a.on(A(g * X * .98, -.03, s - b['arm'] * 1.55)), (g * .6, .8, 0), (0, -.25, -1), (-g, 0, 0))
        return a.tail_(wave(t, .3)).wings()

    def lays(t=0.):
        a = G(at=(.01, .05, -L * .36), hips=(26, 0, 0), chest=(20, 0, 0), head=(-6, 0, 0)); a.feet((-.04, 0, 0), (.04, 0, 0), .03)
        a.lamp(LAID['lantern'][0], bend=(.6, .3, .2)); a.free('R', A(-X - .22, -.16, .16), (-.6, .5, .2), (-.4, -.3, -1), (0, 0, -1)); return a.tail_().wings()

    @clip('lays down', LAYS, 27, puts={'halberd': (LAYS * .42, LAYS, *LAID['halberd']), 'lantern': (LAYS * .50, LAYS, *LAID['lantern'])})
    def lays_down(t): return through(t, B.rig, (0, post(0)), (.50, lays()), (1, empty(0)))

    @clip('heaves', 1.1, 26, loops=True, face='awake')
    def heaves(t):
        """In a wheel that will not go: all he has, his feet sliding back from under him."""
        q = wave(t); rise = lambda y: WHEEL - math.sqrt(WHEEL ** 2 - min(abs(y), WHEEL * .9) ** 2)
        a = G(at=(0, -.10 - .012 * q, -.075 - .010 * q), hips=(17, 0, 0), spine=(8, 0, 2 * q), chest=(13 + 1.5 * q, 0, 0), neck=(-6, 0, 0), head=(8 + 3 * q, 0, 5 * wave(t, .2)))
        slides = .05 * (t % 1)
        for S, y, lift in (('L', -.13, 0), ('R', .19 + slides, 0)): a.foot(S, FX * 1.05, y, rise(y), -math.degrees(math.asin(max(-.9, min(.9, y / WHEEL)))) + (14 if S == 'R' else 0), 6, 6)
        for S, g in (('L', 1), ('R', -1)): a.free(S, a.on(A(g * w * .72, -b['arm'] * 1.95 - .03, s - .02)), (g * .7, .3, -.7), (0, -.45, 1), (0, -1, 0))
        return a.tail_(2 * q, 3).wings(8)

    # A rope before him, straight down. What he does to it, and what it does to him.
    ROPE = -.20; HOLDS = s + b['arm'] * 1.35

    def on_rope(a, by=0.):
        """Both paws round it, one over the other."""
        for S, g, z in (('L', 1, .07), ('R', -1, -.07)): a.free(S, A(g * .035, ROPE, HOLDS + z + by), (g * .8, .5, -.4), (-g * .35, -.35, .85), (-g, -.1, 0))
        return a

    @clip('hauls', 1.0, 24, loops=True, face='awake')
    def hauls(t):
        """All his weight on a rope that will not come: he sinks at the knees, and bounces."""
        q = wave(t); a = G(at=(0, .035, -L * .20 - .030 * q), hips=(-7, 0, 0), spine=(-3, 0, 2 * q), chest=(-3, 0, 0), neck=(4, 0, 0), head=(-20 - 3 * q, 0, 4 * wave(t, .2)))
        a.feet((-.10, 0, 0), (.07, 0, 0), .04)
        return on_rope(a).tail_(1.5 * q, 2).wings(6)

    @clip('holds tight', 1.6, 24, loops=True, face='awake')
    def holds_tight(t):
        """Up with it, and not at all sure: knees and all wrapped round it, his eyes on the top."""
        q = wave(t); a = G(at=(0, -.03, -b['arm'] * .20 + .008 * q), hips=(-14, 0, 3 * q), spine=(4, 0, 0), chest=(4, 0, 0), neck=(2, 0, 0), head=(-16 + 2 * q, 0, 3 * wave(t, .2)))
        for S, g in (('L', 1), ('R', -1)): a.foot(S, FX * .62, ROPE * .95, L * .52 + .012 * q + g * .02, 16, 4, 6)
        return on_rope(a).tail_(q, 3).wings(3)

    # He hangs as far back from it as his arms are long, so that his paws are before his face and not in his hat.
    HANGS = b['arm'] * .25; BACK = max(0, min(.13, math.sqrt(max(0, (b['arm'] * 1.94 + .04) ** 2 - (HOLDS + HANGS - s) ** 2)) + ROPE))

    @clip('dangles', 2.4, 26, loops=True, face='awake')
    def dangles(t):
        """The rope has him: he hangs by his paws, looks to one side and the other for somebody, and his feet run on nothing."""
        q = wave(2 * t); a = G(at=(.012 * wave(2 * t, .3), BACK, -HANGS), hips=(-4, 0, 5 * q), spine=(-2, 0, 2 * q), chest=(-2, 0, 0), neck=(4, 0, 6 * wave(t)), head=(4, 5 * q, 24 * wave(t)))
        for S, k in (('L', 2 * t), ('R', 2 * t + .5)): a.foot(S, FX * .9, BACK * .5 - .05 - .15 * wave(k), .10 + .06 * wave(k, .25) - b['arm'] * .1, 24 * wave(k, .1), 6, 6)
        return on_rope(a).tail_(3 * q, 4).wings(4 + 6 * q, 10)

    R_ = (far * 1.0, far * 1.45, .36); RGOES = (R_[0] + R_[1]) / R_[2]

    @clip('run', RGOES / 2.9, 24, loops=True, goes=RGOES, face='awake')
    def run(t):
        a = gait(t, R_[2], R_[0], R_[1], .09 if not tall else .15, .022, .012, 13, 15, drop * .75); c = math.cos(HALF * t)
        return a.pole(a.on(A(POLE[0], POLE[1] - .02 + .02 * c, F.HOLD - .10)), rx(64 + 4 * wave(2 * t))).lamp(a.on(LAMP + A(.03, -.03 - .03 * c, .05)), (-24 + 16 * wave(t, .15), 14 * wave(t, .3), 0)).tail_(2 * wave(t, .2), 2).wings(38 + 6 * wave(2 * t), 8)

    @clip('turn', .72, 18, loops=True)
    def turn(t):
        """Shuffling round on the spot."""
        a = G(at=(.018 * wave(t), 0, -drop * .5), hips=(0, 3 * wave(t), 0), chest=(-3, -2 * wave(t), 0), head=(-4, 0, 0)); up = lambda k: .035 * max(0, wave(k)) ** 1.3
        return a.feet((0, up(t + .5), 0), (0, up(t), 0)).pole(POLE + A(0, 0, .03)).lamp(a.on(LAMP), (4 * wave(t, .1), 5 * wave(t, .25), 0)).tail_(wave(t)).wings(3)

    # ---- somebody there?
    def peering(t=0., k=1.):
        a = G(at=(0, -.02 * k, -drop * .5 * k), hips=(4 * k, 0, 0), spine=(6 * k, 0, 0), chest=(5 * k - .8 * wave(t), 0, 0), neck=(4 * k, 0, 0), head=(-10 * k, (9 + 2 * wave(t, .1)) * k, 3 * wave(t, .3) * k))
        return a.feet((-.05 * k, 0, 0), (.04 * k, 0, 0)).pole().lamp(a.on(lerp(LAMP, A(w * .95, -.26, s + b['arm'] * .55), k)), (2 * wave(t, .2), 3 * wave(t), 0)).tail_(.4 * wave(t)).wings(4 * k)

    @clip('wonder', 2.4, 24, loops=True, face='awake')
    def wonder(t): return peering(t)

    def charge(t=0.):
        a = G(at=(0, .03, -drop), hips=(6, 0, 0), spine=(6, 0, 0), chest=(6, 0, 14), neck=(-6, 0, -6), head=(-6, 0, -8))
        return a.feet((-.10, 0, 0), (.09, 0, 0), .02).pole(a.on(A(POLE[0], POLE[1] - .06, F.HOLD - .02)), rx(48)).lamp(a.on(LAMP + A(.04, 0, .08))).tail_(0, 3).wings(26)

    @clip('alarm', .6, 18, face='awake')
    def alarm(t):
        def hop(t):
            a = G(at=(0, 0, .13), chest=(-12, 0, 0), neck=(-8, 0, 0), head=(-8, 0, 0)); a.feet((-.03, .10, 30), (.03, .13, 36), .03)
            return a.pole(POLE + A(-.02, 0, .17), rx(-8)).lamp(a.on(LAMP + A(.05, 0, .20)), (0, 22, 0)).tail_(0, 6).wings(30, 24)
        return through(t, B.rig, (0, post(0)), (.14, post(0, down=drop)), (.44, hop), (.78, charge(0)), (1, charge(0)))

    # ---- caught!
    STANDS = (POLE + A(0, .02, 0), UP)

    def holding(t=0., k=1.):
        a = G(at=(0, 0, -.004), chest=(-9 * k, 0, 0), spine=(-3 * k, 0, 0), neck=(6 * k, 0, 0), head=(-4 * k, 5 * k, -6 * k))
        a.feet(); a.free('R', a.on(SCRUFF + A(0, 0, .035 + .012 * wave(t, 0, 2))), (-.7, .2, -.6), (.1, -1, .25), (0, 0, -1)); return a.lamp(a.on(LAMP + A(0, -.03, .06)), (0, 3 * wave(t), 0)).tail_(1.2 * wave(t)).wings()

    @clip('hold up', .45, 12, puts={'halberd': (.05, .45, *STANDS)}, face='pleased')
    def hold_up(t): return through(t, B.rig, (0, post(0)), (1, holding(0)))

    @clip('holding', 1.6, 24, loops=True, puts={'halberd': (0, 1.6, *STANDS)}, face='pleased')
    def hold_on(t): return holding(t)

    # ---- down. The lantern lands on its feet and the halberd beside him.
    floor = lambda x, y, yaw: (A(x, y, .03), rz(yaw) @ rx(-90))
    LIT = lambda x, y: (A(x, y, .305), UP)

    def on_floor(t=0.):
        """How each sleeps it off: on his back, unless his nose was in the way."""
        q = wave(t)
        if key == 'drool':
            p, _ = acts.on_front(B, hs); p.move = p.move + A(0, 0, .055 + .010 * q); p.solved = None; p.rots['head'] = euler(-58 + 1.5 * q, 0, 0); p.solve(); return _again(p, acts.on_front, .012 + .010 * q)
        if key == 'scratch':      # a rug, with somebody in it
            p, _ = acts.as_a_rug(B, hs); p.move = p.move + A(0, 0, .085 + .012 * q); p.solved = None; p.solve(); return p
        if key in SITS: return sits(q=q)
        p, _ = acts.on_back(B, hs, legs=62 if key == 'crumb' else 92, knee=26 if key == 'crumb' else 6); return _again(p, None, 0, q)

    SITS = {'honk': dict(neck=(30, 40, 0), neck2=(34, 58, 0), head=(20, 40, 0)), 'hoot': dict(head=(0, 34, 0)), 'swank': dict()}

    def sits(spin=0., q=0.):
        """Down on his behind, legs out before him; `spin` turns his head on its own."""
        p = acts.sat_down(B, hs, **SITS[key])[0]; p.solved = {b: (R, o + A(0, 0, .045 if key == 'honk' else .03)) for b, (R, o) in p.solved.items()}; R = p.solved['head'][0]; p._one('head', R @ rz(spin) @ rx(-2 * q)); p._below('head'); p._one('chest', p.solved['chest'][0] @ rx(1.6 * q))
        if TAIL: p.chain(F.TAIL, [(0, .2, .1), (.15, .33, .13), (.35, .35, .15), (.52, .24, .16), (.58, .04, .16), (.52, -.12, .16)])
        else: p._one('tail0', p.solved['hips'][0] @ rx(50)); p._below('tail0')
        return p

    def _again(p, _f, lift, q=0.):
        if TAIL and key == 'crumb': p.chain(F.TAIL, [(0, .19, .24), (.05, .20, .10), (.14, .19, -.04), (.27, .19, -.12), (.40, .19, -.06), (.44, .19, .08)])
        if key == 'dangle':        # his wings flat under him, and out to the sides
            p.move = p.move + A(0, 0, .045); p.solved = {b: (R, o + A(0, 0, .045)) for b, (R, o) in p.solved.items()}
            for S, g in (('L', 1), ('M', 0), ('R', -1)): p.rots[f'cape{S}1'] = euler(-17, -g * 34, 0); p.rots[f'cape{S}2'] = euler(-14, -g * 16, 0); p._one(f'cape{S}1'); p._below(f'cape{S}1')
        if q:
            for n, k in (('chest', 2.2), ('head', -2.0)): p._one(n, p.solved[n][0] @ rx(k * q)); (p._below(n) if n == 'head' else None)
        return p

    def swoon(t):
        """He goes round and round before he goes down."""
        k = keys(t, (0, 0), (.3, 1), (1, .6)); r = 14 * float(k); a = G(at=(.05 * wave(t, 0, 2) * float(k), 0, -.01), hips=(r * .3 * math.cos(HALF * 2 * t), r * .4 * wave(t, 0, 2), 0), chest=(-4, r * .5 * wave(t, .1, 2), 0), neck=(0, 0, 0), head=(r * math.cos(HALF * 2 * t), r * wave(t, .1, 2), 0))
        a.feet((.02 * wave(t), 0, 0), (-.02 * wave(t), 0, 0), .02); a.free('R', a.on(A(-X * 1.05, -.05, s - .10)), (-.5, .6, 0), (-.7, -.5, .3), (0, 0, -1)); a.free('L', a.on(A(X * 1.05, -.05, s - .08)), (.5, .6, 0), (.7, -.5, .3), (0, 0, -1)); return a.tail_(2 * wave(t, 0, 2)).wings(6, 10)

    KEEPS = ('drool', 'scratch', *SITS)       # whose helmet stays on
    HEADFIRST = acts.on_back(B, hs)[0].solve()['head'][1][1]
    DOWN = {'halberd': (floor(-X - .28, -.35, 8)), 'lantern': LIT(X + .20, -.30), **({} if key in KEEPS else {'helmet': (A(-.16, HEADFIRST + .52, -F.LOW), rz(35))})}      # and his helmet beyond him
    FALL = 1.3
    fallen = {k: (.12 if k != 'helmet' else .56 * FALL, FALL, *v) for k, v in DOWN.items()}; lying = lambda n: {k: (0, n, *v) for k, v in DOWN.items()}

    @clip('fall', FALL, 39, puts=fallen, face='dazed')
    def fall(t): return _clear(goes_down(t))

    def goes_down(t):
        end = on_floor(0)
        if key in SITS:            # an owl's head runs down like a clock
            turns = lambda t: sits(720 * (1 - ease((t - .55) / .45)) if key == 'hoot' else 0)
            return through(t, B.rig, (0, post(0)), (.10, swoon), (.50, swoon), (.68, turns), (.76, lambda t: _raised(turns(t), .05)), (.85, turns), (1, turns))
        if key in ('drool', 'scratch'):       # like a tree
            tip = lambda t: _plank(ease((t - .52) / .24) * 80)
            return through(t, B.rig, (0, post(0)), (.10, swoon), (.52, lambda t: _plank(0)), (.53, tip), (.76, tip), (.86, end), (1, end))
        hop = acts.on_back(B, hs, legs=86, knee=8)[0]; hop.move = hop.move + A(0, 0, .11); hop.solved = None; hop.solve()
        return through(t, B.rig, (0, post(0)), (.10, swoon), (.55, swoon), (.74, end), (.83, _raised(end, .07)), (.93, end), (1, end))

    def _raised(p, z):
        q = types.SimpleNamespace(); o = {k: (R, c + A(0, 0, z)) for k, (R, c) in p.solve().items()}; q.solve = lambda: o; return q

    def _clear(p):
        """Up as far as keeps his feet and knees out of the floor."""
        o = p.solve(); low = min(min((o[f'foot{s}'][1] + o[f'foot{s}'][0] @ (A(0, y, z)))[2] for s in 'LR' for y in (-.15, .04) for z in (-.05, .02)), min(o[f'shin{s}'][1][2] - .055 for s in 'LR'))
        return _raised(p, -low) if low < 0 else p

    def _plank(deg):
        """Stiff from his toes, forwards."""
        a = G(chest=(-3, 0, 0), head=(-8, 0, 0)); a.feet()
        for S, g in (('L', 1), ('R', -1)): a.free(S, a.on(A(g * X * .92, -.02, s - b['arm'] * 1.35)), (g, .4, 0), (0, -.2, -1), (-g, 0, 0))
        a.tail_(0, 3).wings(); toe = A(0, -.10, 0); T = rx(deg); q = types.SimpleNamespace(); o = {k: (T @ R, T @ (c - toe) + toe) for k, (R, c) in a.p.solve().items()}; q.solve = lambda: o; return q

    @clip('asleep', 3.0, 24, loops=True, puts=lying(3.0), face='asleep')
    def asleep(t): return on_floor(t)

    UPS = 1.2

    @clip('get up', UPS, 36, puts={'halberd': (0, UPS * .62, *DOWN['halberd']), 'lantern': (0, UPS * .66, *DOWN['lantern']), **({'helmet': (0, UPS * .34, *DOWN['helmet'])} if 'helmet' in DOWN else {})}, face='dazed')
    def get_up(t):
        sit = acts.sat_down(B, hs, head=(6, 0, 0), lean=4)[0]
        crouch = G(at=(0, .03, -L * .42), hips=(24, 0, 0), chest=(16, 0, 0), head=(-22, 0, 0)); crouch.feet((-.04, 0, 0), (.05, 0, 14), .03)
        crouch.free('R', A(DOWN['halberd'][0][0] * .85, -.30, .10), (-.6, .5, .3), (-.4, -.6, -.7), (0, 0, -1)).free('L', DOWN['lantern'][0] * A(.9, 1, 1), (.6, .5, .3), (.2, -.8, -.5), (0, 0, -1)); crouch.tail_()
        if key in KEEPS: return _clear(through(t, B.rig, (0, on_floor(0)), (.14, on_floor(0)), (.62, crouch), (1, post(0))))
        return _clear(through(t, B.rig, (0, on_floor(0)), (.12, on_floor(0)), (.38, sit), (.66, crouch), (1, post(0))))

    # A cup of something: what he holds put down, and it goes up in both paws until his head is right back (src/heist/draught.ts).
    DRINKS = 2.4; CUP = DOWN['lantern']

    def sips(t=0., back=0.):
        n = wave(t, 0, 3); a = G(at=(0, .01 * back, -.010 + .004 * n), hips=(-2 * back, 0, 0), spine=(-3 * back, 0, 0), chest=(4 - 12 * back, 0, 0), neck=(2 - 8 * back, 0, 0), head=(8 - 30 * back + 1.5 * n, 0, 0)); a.feet((-.03 * back, 0, 0), (.02 * back, 0, 0))
        m = a.on(HEAD + A(0, -.30, -.055), 'head')
        for S, g in (('L', 1), ('R', -1)): a.free(S, m + A(g * .055, 0, -.02), (g, .3, -.5), (-g * .25, -.4, .9), (-g, 0, 0))
        a.p._one('treat', rx(-14 - 62 * back)); return a.tail_(1.2 * n, 1).wings(4 * back)

    def puts_by(t=0.):
        a = G(at=(.02, .02, -L * .34), hips=(22, 8, 0), chest=(16, 8, 0), head=(-10, 0, 10)); a.feet((-.03, 0, 0), (.03, 0, 6), .02)
        a.lamp(CUP[0], bend=(.6, .3, .2)); a.free('R', STANDS[0] + A(0, 0, -.06), (-.3, .8, -.2), (-1, -.3, 0), (-1, .6, -.4)); return a.tail_().wings()

    @clip('drinks', DRINKS, 40, puts={'halberd': (.12, DRINKS, *STANDS), 'lantern': (.40, DRINKS, *CUP)}, face='pleased', shows=.75)
    def drinks(t): return through(t, B.rig, (0, post(0)), (.18, puts_by()), (.40, lambda t: sips(t)), (.52, lambda t: sips(t)), (.68, lambda t: sips(t, 1)), (.92, lambda t: sips(t, 1)), (1, lambda t: sips(t, .4)))

    if key == 'honk': honks(F, G, clip, post)
    if key == 'scratch': rubs(F, G, clip, post, STANDS)
    if key == 'hoot': swivels(F, G, clip, post, LAMP)
    if key == 'swank': swaggers(F, G, clip, post, gait, POLE, LAMP, far, drop)
    if key == 'crumb': biscuit(F, G, clip, post, STANDS, LIT)
    if key == 'dangle': beam(F, G, clip, post, STANDS)
    if key == 'drool': nose(F, G, clip, post, far)
    at_table(F, G, clip, post, STANDS, LIT, CLIPS)
    M = types.ModuleType(f'{key}_moves'); M.CLIPS, M.WALL, M.CEILING, M.ROPE_END = CLIPS, -.25, 1.85, 1.65; return M


def biscuit(F, G, clip, post, STANDS, LIT):
    """Crumb: lantern down, halberd left to stand by itself, eyes shut, and a biscuit."""
    B = F.B; w = B.b['w']; X = w + B.b['arm'] * .95; ON = LIT(X * .98, -.24); T0 = .7

    def eats(t=0.):
        n = math.cos(HALF * 5 * t); a = G(at=(0, 0, -.012 + .004 * wave(t)), chest=(6, 0, 0), spine=(3, 0, 0), neck=(4, 0, 0), head=(10 + 2.2 * n, 3 * wave(t), 0)); a.feet(); m = a.on(B.H0 + A(0, -.285 + .004 * n, -.055), 'head')
        for S, g in (('L', 1), ('R', -1)): a.free(S, m + A(g * .050, 0, 0), (g, .3, -.5), (-g * .25, -.4, .9), (-g, 0, 0))
        a.p._one('treat', rx(-14)); return a.tail_(1.5 * wave(t), 1).wings()

    def stoops(t=0.):
        a = G(at=(.02, .02, -F.B.b['leg'] * .34), hips=(22, 8, 0), chest=(16, 8, 0), head=(-10, 0, 10)); a.feet((-.03, 0, 0), (.03, 0, 6), .02); a.lamp(ON[0], bend=(.6, .3, .2)); a.free('R', STANDS[0] + A(0, 0, -.06), (-.3, .8, -.2), (-1, -.3, 0), (-1, .6, -.4)); return a.tail_().wings()

    @clip('habit begins', T0, 21, puts={'halberd': (.10, T0, *STANDS), 'lantern': (.32, T0, *ON)}, shows=.46)
    def begins(t): return through(t, B.rig, (0, post(0)), (.46, stoops()), (1, eats(0)))

    @clip('habit', 1.0, 30, loops=True, puts={'halberd': (0, 1.0, *STANDS), 'lantern': (0, 1.0, *ON)}, face='pleased', shows=0.)
    def habit(t): return eats(t)

    @clip('habit ends', T0, 21, puts={'halberd': (0, .58, *STANDS), 'lantern': (0, .38, *ON)})
    def ends(t): return through(t, B.rig, (0, eats(0)), (.54, stoops()), (1, post(0)))

    # His dinner is before him: eyes shut, head back, and a paw out for it, that beckons.
    def begs(t=0.):
        n = wave(t, 0, 2); a = G(at=(0, -.030, .004 * n), hips=(3, 0, 0), chest=(-5, 0, 10), spine=(-2, 0, 0), neck=(-3, 0, 0), head=(-13 + 1.5 * n, 0, 0)); a.feet((.02, 0, 0), (-.03, 0, 0))
        a.free('R', a.on(A(-w * .55, -B.b['arm'] * 2.02 - .06, B.sh - .035 + .022 * max(0, n))), (-.4, .3, -1), (.12, -1, .22 + .30 * n), (.1, .2, 1)); return a.lamp().tail_(3 * n, 2).wings(3)

    @clip('begs', .35, 10, puts={'halberd': (.04, .35, *STANDS)}, face='pleased')
    def reaches(t): return through(t, B.rig, (0, post(0)), (1, begs(0)))

    @clip('begging', .9, 24, loops=True, puts={'halberd': (0, .9, *STANDS)}, face='pleased')
    def begging(t): return begs(t)


BAR = 2.6


def beam(F, G, clip, post, STANDS):
    """Dangle: up, over, and off duty for as long as nobody says so."""
    B, hs = F.B, F.HS; L = B.b['leg']; HOOK = (A(.42, 0, BAR - .02), np.eye(3)); T0 = .9

    def hangs(t=0., out=False):
        lean = (13 if out else 0) + (3 if not out else 5) * wave(t); a = G(at=(0, 0, BAR - .02 - 2 * L), whole=(0, 180 + lean, 0), chest=(-4 + 1.5 * wave(t, .2), 0, 0), head=((-24 if out else 8), 0, 0)); p = a.p
        for S, g in (('L', 1), ('R', -1)):
            if out and S == 'L': p.reach(F.LEG[S], p.where('thighL') + A(-.13, -.10, .10), (0, -.3, 1), ry(120))
            else: p.reach(F.LEG[S], A(-g * .10, 0, BAR - .07), (0, -1, 0), ry(180))
        for S, g in (('L', 1), ('R', -1)):
            if out: q = p.where(f'arm{S}'); p.reach(F.ARM[S], q + A(-g * .10, -.05, -.32), (-g, .2, 0), p.paw(S, (0, 0, -1), (g, 0, 0)))
            else: grip(p, S, a.on(A(g * .055, -.27, B.sh - .10)), (0, 1, 0), (-g, .2, -.4), (g * .9, -.2, .1))
        return a.wings(4 * wave(t, .3) + (10 if out else 0), 14 if out else 0)

    def leaps(t=0.):
        a = G(at=(0, 0, .75), whole=(0, 60, 0), chest=(-10, 0, 0)); a.feet((0, 0, 0), (0, 0, 0)); p = a.p
        for S, g in (('L', 1), ('R', -1)): p.reach(F.LEG[S], p.where(f'thigh{S}') + a.p.turn @ A(g * .03, -.06, -.16), a.p.turn @ A(0, -1, 0), a.p.turn); grip(p, S, a.on(A(g * .42, -.02, B.sh + .10)), a.p.turn @ A(g, 0, .3), a.p.turn @ A(0, -1, 0), a.p.turn @ A(0, .5, -1))
        return a.wings(40, 60)
    dip = lambda: post(0, down=.05)

    @clip('habit begins', T0, 27, puts={'halberd': (.12, T0, *STANDS), 'lantern': (.40, T0, *HOOK)})
    def begins(t): return through(t, B.rig, (0, post(0)), (.25, dip()), (.62, leaps()), (1, hangs(0)))

    @clip('habit', 3.2, 24, loops=True, puts={'halberd': (0, 3.2, *STANDS), 'lantern': (0, 3.2, *HOOK)})
    def habit(t): return hangs(t)

    @clip('habit ends', T0, 27, puts={'halberd': (0, .78, *STANDS), 'lantern': (0, .42, *HOOK)})
    def ends(t): return through(t, B.rig, (0, hangs(0)), (.40, leaps()), (.78, dip()), (1, post(0)))

    @clip('asleep hanging', 3.2, 24, loops=True, puts={'halberd': (0, 3.2, *STANDS), 'lantern': (0, 3.2, *HOOK)}, face='asleep')
    def out(t): return hangs(t, True)


def nose(F, G, clip, post, far):
    """Drool: nose to the floor, and never a look up."""
    B = F.B; x = B.b['w'] + .16; duty = .62; front, back = far * .95, far * 1.05; goes = (front + back) / duty

    def sniffs(t=0., still=0.):
        k = 1 - still; a = G(at=(.02 * wave(t) * k, .16, -.14), hips=(58, 0, 0), spine=(30, 0, 0), chest=(22, 0, 6 * wave(t) * k), neck=(8, 0, 10 * wave(t, .1) * k), head=(-62 + 5 * math.cos(HALF * 4 * t), 0, 12 * wave(t, .15) * k))
        for S, ph in (('L', t), ('R', t + .5)): y, z, p = step(ph, front, back, duty, .05, 12, 30, 36); a.foot(S, B.x * 1.2, y * k + (.05 if S == 'R' else -.05) * still, z * k, p * k, 8, 10)
        a.free('R', A(-x + .02, -.50 + .03 * wave(t), .16), (-.4, .8, .3), (0, -.6, -.8), (0, .5, -1)); return a.lamp(A(x + .04, -.42, .38), (4 * wave(t, .1), 4 * wave(t, .3), 0)).tail_(3.5 * wave(t, 0, 2), 1)

    BACK = (A(0, .20, .98), rx(-80))        # the halberd along his back, blade behind

    @clip('habit begins', .5, 15, puts={'halberd': (.12, .5, *BACK)})
    def begins(t): return through(t, B.rig, (0, post(0)), (1, sniffs(0, 1)))

    @clip('habit', goes / .55, 36, loops=True, goes=goes, puts={'halberd': (0, goes / .55, *BACK)})
    def habit(t): return sniffs(t)

    @clip('habit ends', .5, 15, puts={'halberd': (0, .3, *BACK)})
    def ends(t): return through(t, B.rig, (0, sniffs(0, 1)), (1, post(0)))


def honks(F, G, clip, post):
    """Honk: he calls the next one."""
    B = F.B; x = B.b['w'] + B.b['arm']

    def calls(t=0.):
        k = .5 + .5 * math.cos(HALF * 2 * t)
        a = G(at=(0, .03, -.012), hips=(4, 0, 0), spine=(7, 0, 0), chest=(12 + 3 * k, 0, 0), neck=(26 + 10 * k, 0, 0), head=(-46 - 8 * k, 0, 0)); a.p.rots['neck2'] = euler(14 + 4 * k, 0, 0); a.p._one('neck2'); a.p._below('neck2')
        return a.feet((-.04, 0, 0), (.04, 0, 0)).pole().lamp(a.on(A(x * .95, -.12, B.sh - .14)), (3 * k, 0, 0)).tail_(2 * wave(t, 0, 4)).wings()

    @clip('habit begins', .4, 12)
    def begins(t): return through(t, B.rig, (0, post(0)), (1, calls(0)))

    @clip('habit', 1.5, 30, loops=True, face='honking')
    def habit(t): return calls(t)

    @clip('habit ends', .4, 12)
    def ends(t): return through(t, B.rig, (0, calls(0)), (1, post(0)))


def rubs(F, G, clip, post, STANDS):
    """Scratch: his back to whatever is upright behind him, and nothing else in the world. A wall, a pillar or a door-post, `acts.RUBS` behind his place."""
    B = F.B; w, d, arm = B.b['w'], B.b['d'], B.b['arm']; X = w + arm

    def bliss(t=0.):
        """Down and up, twice, and from side to side once."""
        q = wave(t, 0, 2); s = wave(t); a = G(at=(.035 * s, acts.RUBS - d * 1.12, -.085 + .055 * q), hips=(-5, 3 * s, 5 * s), spine=(-2, 4 * s, 4 * s), chest=(-6, 5 * s, 5 * s), neck=(-6, 0, 0), head=(-14 + 3 * q, 9 * s, -7 * wave(t, .1)))
        for S, g in (('L', 1), ('R', -1)): a.foot(S, B.x * 1.25, -.14, 0, 0, 14, 10)
        a.free('R', a.on(A(-.07 + .03 * wave(t, .2, 2), -d * 1.42, B.belt + .19), 'spine'), (-1, -.2, -.4), (.9, -.1, .2), (0, 1, 0)); return a.lamp(a.on(A(X * 1.02, -.10, B.sh - arm * 1.35)), (4 * wave(t, .1, 2), 6 * wave(t, .2), 0)).tail_(2 * s).wings()

    @clip('habit begins', .9, 27, puts={'halberd': (.12, .9, *STANDS)}, face='pleased')
    def begins(t): return through(t, B.rig, (0, post(0)), (.72, bliss(0)), (1, bliss(0)))

    @clip('habit', 2.4, 48, loops=True, puts={'halberd': (0, 2.4, *STANDS)}, face='pleased')
    def habit(t): return bliss(t)

    @clip('habit ends', .6, 18, puts={'halberd': (0, .46, *STANDS)})
    def ends(t): return through(t, B.rig, (0, bliss(0)), (1, post(0)))


def swivels(F, G, clip, post, LAMP):
    """Hoot: only his head goes round, to his left, and all the way. The light in his hand stays put."""
    B = F.B

    def looks(t=0., deg=0.):
        a = post(t); a.p._one('head', a.p.solved['neck2'][0] @ rz(deg) @ rx(-4)); a.p._below('head'); return a

    @clip('habit begins', .3, 9)
    def begins(t): return through(t, B.rig, (0, post(0)), (1, looks(0)))

    @clip('habit', 7.0, 48, loops=True, face='awake')
    def habit(t): return looks(t, 360 * ease((t - .10) / .80))

    @clip('habit ends', .3, 9)
    def ends(t): return through(t, B.rig, (0, looks(0)), (1, post(0)))


def swaggers(F, G, clip, post, gait, POLE, LAMP, far, drop):
    """Swank: drill to the inch, and his nose too high to see what is under it."""
    B = F.B; duty, front, back = .56, far * 1.0, far * .95; goes = (front + back) / duty

    def drills(t):
        a = gait(t, duty, front, back, .20, .016, .008, 6, -9, drop * .7); a.level_head((-26 + 2 * math.cos(HALF * (2 * t - .2)), 0, 0), .95); c = math.cos(HALF * t)
        return a.pole(A(POLE[0], POLE[1], F.HOLD + .06), rx(0)).lamp(a.on(LAMP + A(.02, -.05 * c, .02)), (9 * wave(t, .15), 0, 0)).tail_(1.6 * wave(t, .2), 2)

    @clip('habit begins', .4, 12)
    def begins(t): return through(t, B.rig, (0, post(0)), (1, drills(0)))

    @clip('habit', goes / .9, 36, loops=True, goes=goes)
    def habit(t): return drills(t)

    @clip('habit ends', .4, 12)
    def ends(t): return through(t, B.rig, (0, drills(0)), (1, post(0)))


# The gaoler's stool from where he stands behind it (castle.dungeon.gaoler), and his table: src/props/dungeon.ts.
STOOL, SEAT, TABLE, EDGE = A(-.06, -.51, 0), .45, .74, -.64


def at_table(F, G, clip, post, STANDS, LIT, CLIPS):
    """The gaoler, whatever his house: on his stool, and mostly asleep on his table. He is placed where he will stand when he gets up."""
    B = F.B; L = B.b['leg']; tall = B.kind == 'tall'; size = F.HS['big']; long = B.b.get('neckup', 0) > 0; hipz = SEAT + (.10 if not tall else .085); hung = L - .05
    PUT = {'halberd': STANDS, 'lantern': LIT(.34, .10)}; puts = lambda n: {k: (0, n, *v) for k, v in PUT.items()}

    def sat(lean, head, hands, look=0., sway=0., lift=0., bob=0.):
        """On the stool, leaning so far over the table; `head` is how the world has his head turned, `hands` where they are."""
        k = lean; a = G(at=(STOOL[0] + sway, STOOL[1] + .055, hipz + bob - L), hips=(k * .22, 0, 0), spine=(k * .36, 0, 0), chest=(k * .42, 0, 0), neck=(k * (.62 if long else .2), 0, 0)); p = a.p
        if long: p.rots['neck2'] = euler(k * .5, 0, 0); p._one('neck2'); p._below('neck2')
        d = unit(A(0, -.62, -.80) if tall else A(0, -.86, -.50)) * hung * .97
        for S, g in (('L', 1), ('R', -1)): t = p.where(f'thigh{S}'); p.reach(F.LEG[S], t + d + A(g * .02, 0, 0), (g * .1, -1, .5), rx(14))
        p._one('head', head); p._below('head')
        for S, g in (('L', 1), ('R', -1)): x, y, z = hands[0 if g > 0 else 1]; a.free(S, A(STOOL[0] + x, EDGE + y, TABLE + z), (g, .5, .1), (-g * .75, -.65, 0), (0, 0, -1))
        a.wings(4); return a.tail_()

    DOWN = rx(34) @ ry(20) @ rz(14)       # his cheek on his arms

    def chin(lean, head):
        p = sat(lean, head, ARMS).p; R, o = p.solved['head']; return (o + R @ A(0, -.01, .13 * size))[2] - .150 * size
    ARMS = ((.05, -.13, .045), (-.07, -.17, .040)); lo, hi = 0., 95.
    for _ in range(18): mid = (lo + hi) / 2; lo, hi = (mid, hi) if chin(mid, DOWN) > TABLE + .035 else (lo, mid)
    LOW = lo

    def sleeps(t=0.): q = wave(t); return sat(LOW - 1.6 * q, DOWN @ rx(-1.6 * q), ARMS)

    def bored(t=0., turn=0., up=0.):
        q = wave(t); return sat(9 - 1.2 * q - up, euler(4 - up, 5, turn), ((.13, -.07, .045), (-.13, -.07, .045)))

    def jail(name, seconds, frames, **k):
        keep = clip(name, seconds, frames, puts=puts(seconds), **k)

        def on(f): keep(f); CLIPS[name]['jail'] = True; return f
        return on

    @jail('seated asleep', 3.4, 24, loops=True, face='asleep')
    def seated_asleep(t): return sleeps(t)

    @jail('seated', 3.6, 24, loops=True)
    def seated(t): return bored(t)

    @jail('stirs', 2.4, 48, face='dazed')
    def stirs(t):
        half = lambda turn: sat(LOW * .52, euler(10, 8, turn), ARMS); return through(t, B.rig, (0, sleeps(0)), (.24, half(0)), (.42, half(26)), (.62, half(-18)), (.70, half(-14)), (1, sleeps(0)))

    @jail('snorts', 1.5, 45, face='awake')
    def snorts(t):
        jolt = sat(-9, euler(-16, 0, 0), ((.24, -.02, .20), (-.24, -.02, .22)), bob=.05); return through(t, B.rig, (0, sleeps(0)), (.10, sat(LOW + 2, DOWN, ARMS)), (.24, jolt), (.36, bored(0, 0, 6)), (.52, bored(0, 48, 4)), (.62, bored(0, 48, 4)), (.80, bored(0, -48, 4)), (.88, bored(0, -44, 4)), (1, bored(0)))

    @jail('nods off', 2.6, 52)
    def nods(t):
        droop = lambda k: sat(lerp(9, LOW, k), euler(lerp(4, 40, k), 8 * k, 0), ((.10, -.10, .045), (-.10, -.12, .045))); return through(t, B.rig, (0, bored(0)), (.26, droop(.34)), (.34, droop(.10)), (.60, droop(.55)), (.68, droop(.36)), (1, sleeps(0)))

    @jail('slumps', .5, 15, face='dazed')
    def slumps(t): return through(t, B.rig, (0, bored(0)), (.60, sat(LOW + 1, DOWN, ARMS)), (.78, sat(LOW * .93, DOWN, ARMS)), (1, sleeps(0)))

    @clip('rises', 1.0, 30, puts={'halberd': (0, .80, *PUT['halberd']), 'lantern': (0, .72, *PUT['lantern'])})
    def rises(t):
        half = G(at=(-.04, -.24, -L * .16 + (.10 if not tall else 0)), hips=(20, 0, 0), chest=(12, 0, 0), head=(-20, 0, 0)); half.feet((-.17, .10 if not tall else 0, 0), (-.08, .10 if not tall else 0, 10), .02)
        for S, g in (('L', 1), ('R', -1)): half.free(S, A(STOOL[0] + g * .17, EDGE - .02, TABLE + .05), (g, .5, 0), (0, -1, -.1), (0, 0, -1))
        return through(t, B.rig, (0, bored(0)), (.45, half.tail_()), (1, post(0)))
    CLIPS['rises']['jail'] = True
