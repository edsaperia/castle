"""BAT, the shadow. One shape: a KITE. Ears up, wrists wide, everything folding down to a point; and the kite opens."""
from shared import *

NAME, SUIT, HEIGHT = 'bat', 'diamond', 1.80
S = 1.22
HO = (0, .03, 1.085)
FACEW, FACEZ = 1.12, 1.36

HEAD = dict(
    nt=(0, .225, .012), nl=(0, .215, -.035), br=(0, .20, .045), st=(0, .165, .075), fh=(0, .11, .175), cr=(0, -.02, .235),
    bk=(0, -.15, .14), nb=(0, -.11, -.07),
    mt=(.042, .21, .008), ml=(.044, .20, -.04), mb=(.062, .18, .035), lm=(.078, .165, -.052), mc=(.108, .12, -.045),
    ei=(.034, .165, .062), eo=(.195, .045, .12), bi=(.045, .135, .165), bo=(.165, .04, .195), ue=(.135, .13, -.012),
    ck=(.25, -.03, .03), cl=(.13, .03, -.12), sk=(.175, -.06, .145), sb=(.13, -.13, .04), jb=(.06, .04, -.115), jawd=(0, 0, .042))
COL = dict(top='bat', side='bat', cheek='batl', cheek2='bat', muzzle='batl', back='bat', chin='batl', socket='bone', socket2='bone', ruffback='bat2', tear='bat', blaze='bone', bridge='bat')

SH, EL, WR = (.125, -.01, .94), (.37, -.03, .86), (.62, .0, 1.04)
TIPS = {2: (1.30, .0, 1.50), 3: (1.50, -.02, 1.10), 4: (1.36, -.03, .62), 5: (.98, -.03, .26)}
MID = {k: tuple(np.array(WR) * .52 + np.array(v) * .48 + np.array([.02, .02, .03 if k < 5 else .0])) for k, v in TIPS.items()}

BONES = [('root', None, (0, 0, .46)), ('spine', 'root', (0, 0, .56)), ('chest', 'spine', (0, 0, .72)), ('neck', 'chest', (0, .0, .95)), ('head', 'neck', HO),
         ('ear1L', 'head', (.12, -.01, 1.355)), ('ear2L', 'ear1L', (.21, -.03, 1.525)),
         ('armL', 'chest', SH), ('foreL', 'armL', EL), ('handL', 'foreL', WR), ('thL', 'foreL', WR),
         ('thighL', 'root', (.06, 0, .44)), ('shinL', 'thighL', (.085, .035, .26)), ('footL', 'shinL', (.075, -.01, .07))]
for k in TIPS:
    BONES += [(f'f{k}L', 'foreL', WR), (f'g{k}L', f'f{k}L', MID[k])]
SK = Skeleton(BONES)
FACES_OWN = {'neutral': dict(lid=.24), 'afraid': dict(pupil=.36, tall=1.12), 'alert': dict(tall=1.12), 'delighted': dict(tall=1.05, jaw=15)}
ARM_D, ARM_N = unit(np.array([.25, .03, .18])), np.array([0, 1, 0])


def wing(m):
    """The left wing, spread. Its bones fold like an umbrella's ribs, so the skin between them folds too."""
    Y = np.array([0, 1, 0]) * .006
    V = {}
    def v(name, p, w):
        V[name] = (m.vert(np.array(p) + Y, w), m.vert(np.array(p) - Y, w))
    v('S', (.07, -.05, .965), {'chest': .6, 'armL': .4}); v('E', EL, {'armL': .5, 'foreL': .5}); v('W', WR, 'foreL')
    v('P', (.45, .0, 1.06), {'armL': .5, 'foreL': .5})                       # the leading edge between shoulder and wrist
    v('B1', (.03, -.095, .74), 'chest'); v('B2', (.025, -.09, .50), 'root'); v('B3', (.02, -.085, .30), {'root': .8, 'thighL': .2})
    for k in TIPS:
        v(f'M{k}', MID[k], {f'f{k}L': .5, f'g{k}L': .5}); v(f'T{k}', TIPS[k], f'g{k}L')
    def scal(a, b, k, pull):
        q = (np.array(TIPS[a]) + np.array(TIPS[b])) / 2; q = q + (np.array(WR) - q) * pull
        v(k, q, {f'g{a}L': .5, f'g{b}L': .5})
    scal(2, 3, 'S23', .10); scal(3, 4, 'S34', .16); scal(4, 5, 'S45', .16)
    q = (np.array(TIPS[5]) + np.array((.09, -.05, .30))) / 2 + np.array([-.02, 0, .13]); v('S5B', q, {'g5L': .4, 'root': .35, 'foreL': .25})
    v('M5B', (.42, -.05, .60), {'f5L': .3, 'armL': .25, 'foreL': .2, 'root': .25})
    F = [('S', 'P', 'E'), ('P', 'W', 'E'), ('S', 'E', 'B1'), ('B1', 'E', 'M5B'), ('B1', 'M5B', 'B2'), ('B2', 'M5B', 'S5B', 'B3'), ('E', 'M5', 'M5B'), ('E', 'W', 'M5'), ('M5B', 'M5', 'S5B'), ('M5', 'T5', 'S5B')]
    for a, b in ((2, 3), (3, 4), (4, 5)):
        s = f'S{a}{b}'; F += [('W', f'M{a}', f'M{b}'), (f'M{a}', s, f'M{b}'), (f'M{a}', f'T{a}', s), (f'M{b}', s, f'T{b}')]
    F = [t for f in F for t in ([f] if len(f) == 3 else [(f[0], f[1], f[2]), (f[0], f[2], f[3])])]
    for f in F:
        m.face([V[n][0] for n in f], 'lilac'); m.face([V[n][1] for n in f][::-1], 'violet')
    for k in TIPS:      # the ribs
        m.tube([WR, MID[k], TIPS[k]], [.016, .012, .003], 4, 'violet2', [f'f{k}L', {f'f{k}L': .5, f'g{k}L': .5}, f'g{k}L'], ref=(0, 1, 0), phase=0)
    m.tube([SH, EL], [.034, .024], 6, 'ink', ['armL', {'armL': .5, 'foreL': .5}], cap0=True)
    m.tube([EL, WR], [.027, .022], 6, 'ink', [{'armL': .5, 'foreL': .5}, 'foreL'], cap0=True)
    m.tube([tuple(np.array(EL) + (np.array(WR) - np.array(EL)) * t) for t in (.62, .92)], [.036, .034], 6, 'violet2', 'foreL', cap0=True)
    lp = [m.vert(np.array(WR) + np.array([.02 * math.cos(a), .02 * math.sin(a), .0]), 'handL') for a in [2 * math.pi * i / 6 for i in range(6)]]
    paw_hand(m, lp, WR, ARM_D, (0, .3, 1), ARM_N, .125, .032, .02, 'bat2', 'handL', fingers=2, tip='bone', grip=.35)


def build(e=None):
    e = {**EXPR0, **(e or {})}
    m = Mesh()
    rings = [(.40, .08, .07, 0), (.45, .095, .08, 0), (.56, .09, .075, 0), (.70, .115, .09, .005), (.84, .135, .10, .01), (.93, .12, .085, .005), (.99, .06, .06, .01), (1.11, .055, .055, .02)]
    W = ['root', 'root', {'root': .5, 'spine': .5}, {'spine': .5, 'chest': .5}, 'chest', 'chest', {'chest': .5, 'neck': .5}, 'neck']
    loops, holes = trunk(m, rings, 12, lambda r, s: 'ink', W, 4)
    for L in 'LR':
        m.face(holes['arm' + L], 'ink')
    # chest fur, cut as a kite
    C = [(0, .02, 1.0), (.115, .075, .93), (0, .125, .70), (-.115, .075, .93)]
    c = [m.vert(q, 'chest') for q in C]; f = m.vert((0, .145, .90), 'chest')
    for i in range(4):
        m.face((c[i], c[(i + 1) % 4], f), 'batl')
    # straps and buckles
    belt(m, .575, .104, .088, .017, 0, 'strap2', {'root': .4, 'spine': .6}); m.box((0, .092, .575), (.026, .008, .026), 'brass', {'root': .4, 'spine': .6})
    belt(m, .66, .115, .096, .012, 0, 'strap', {'spine': .7, 'chest': .3}); m.box((.03, .098, .66), (.018, .008, .019), 'brass', {'spine': .7, 'chest': .3})
    for s, L in ((1, 'L'), (-1, 'R')):
        g = lambda x, f, z: (x * s, f, z)
        k = m.tube([g(.072, .01, .36), g(.084, .03, .265), g(.078, .0, .13)], [.045, .032, .022], 8, 'ink', [{'thigh' + L: .9, 'root': .1}, {'thigh' + L: .5, 'shin' + L: .5}, {'shin' + L: .9, 'foot' + L: .1}],
                   start=holes['leg' + L], cap1=False)
        paw_foot(m, k[-1], g(.075, -.01, .07), .15, .036, .05, 'bat2', 'foot' + L, toe='bone')
        belt_ = [m.vert(g(.08 + r * math.sin(a), .012 + r * math.cos(a), .19 + dz), 'shin' + L) for r, dz in ((.036, -.014), (.036, .014)) for a in [2 * math.pi * i / 6 for i in range(6)]]
        m.loft([belt_[:6], belt_[6:]], 'strap2')
    m.mirror(wing)
    p = head(m, HEAD, COL, S, 'head', HO, e['jaw'], e['smile'], e['teeth'], smirk=e['smirk'])
    at = lambda x, f, z: tuple(np.array([x, f, z]) * S + np.array(HO))
    nose(m, tuple(p['nt'] + np.array([0, .004, .006])), (.036, .02, .034), 'ink')
    for s in (1, -1):                                   # two small fangs, always
        q = p['ml'] * np.array([s * .8, 1, 1]) + np.array([0, .004, .002])
        a, b, c, d = [m.vert(q + np.array(o), 'head') for o in ((-.009, 0, 0), (.009, 0, 0), (0, -.01, 0), (0, -.001, -.034))]
        m.face((a, b, d), 'teeth'); m.face((b, c, d), 'teeth'); m.face((c, a, d), 'teeth')
    for s in (1, -1):
        eye(m, s, at(.118, .125, .09), (.52, .84, .12), (0, 0, 1), [(-.95, -.28), (-.55, -.85), (.1, -.92), (.72, -.52), (1.02, .22), (.62, .82), (-.05, .92), (-.7, .55)], (.088 * S, .083 * S), e, dict(ball='amber'), dome=.018, pupil_r=(.42, .5),
            lid_col='ink', low_col='bone', liner=1.14, brow=dict(len=.72, thick=.2, off=1.2, rest=10, col='ink', gain=.07, lift=.012, u=.1))
        # the mask's own wing-tip, beyond the temple
        a, b, c, d = [m.vert(np.array(at(x * s, f, z)), 'head') for x, f, z in ((.150, .055, .20), (.20, .05, .10), (.262, -.03, .245), (.19, .0, .16))]
        m.face((a, b, c), 'bone'); m.face((a, c, d), 'bone'); m.face((b, d, c), 'bone')
    def ears(m):
        ear(m, (.125, -.01, 1.35), (.86, -.1, -.48), (.42, -.08, .92), (.12, .98, .06), [(-.10, -.04), (-.17, .13), (-.12, .30), (.07, .55), (.17, .33), (.215, .15), (.15, .06), (.11, -.05)], .05, .085,
            dict(out='bat', inn='lilac2', rim='bat'), ('ear1L', 'ear2L'), rim=.76)
    m.mirror(ears)
    cowl(m, 0, [(1.03, .085, .085, .01), (.97, .165, .14, .005), (.90, .21, .175, .005)], lambda v, s: {'chest': 1 - abs(s) * .35 * v, 'armL' if s > 0 else 'armR': abs(s) * .35 * v}, 'violet', 'violet2', .06)
    pin(m, (0, .176, .905), 'chest', 'diamond', .052, N=(0, 1, .3))
    back_mark(m, (0, -.152, .70), (0, -1, 0), (0, 0, 1), 'diamond', .11, 'chest')
    return m


def wrap(L, w=(.30, .12, .93), front=.03, low=.12, root=(0, 0)):
    """A wing folded round the body like a cloak: the wrist out at the shoulder, the ribs gathering to a point below."""
    s = 1 if L == 'L' else -1; ox, of = root
    q = lambda x, f, z: (x * s + ox, f + of, z)
    ik = {'arm' + L: ('fore' + L, 'hand' + L, q(*w), (1.0 * s, -.5, -.45))}
    to = {f'f2{L}': (rs(TIPS[2], s), q(front, .20, low + .03)), f'f3{L}': (rs(TIPS[3], s), q(.075, .16, low)), f'f4{L}': (rs(TIPS[4], s), q(.10, .06, low + .02)), f'f5{L}': (rs(TIPS[5], s), q(.05, -.12, low + .05))}
    return ik, to


def rs(t, s):
    return (t[0] * s, t[1], t[2])


def folded(pose, sides='LR', **k):
    for L in sides:
        i, t = wrap(L, **k); pose.setdefault('ik', {}).update(i); pose.setdefault('to', {}).update(t)
        s = 1 if L == 'L' else -1
        pose.setdefault('abs', {}).setdefault('hand' + L, aim((-.25 * s, .75, -.6), (0, -.6, -.75), (ARM_D[0] * s, ARM_D[1], ARM_D[2]), ARM_N))
    return pose


IDLE = folded(dict(root=(0, 0, 0, 0, 0, 0), chest=(4, 0, 0), head=(4, 6, 8), ear1L=(0, 4, 0), 
            ik={'thighL': ('shinL', 'footL', (.07, .0, .07), (.5, 1, 0)), 'thighR': ('shinR', 'footR', (-.07, .0, .07), (-.5, 1, 0))}, abs={'footL': rot(0, 0, 24), 'footR': rot(0, 0, -24)}))
