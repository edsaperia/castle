"""DACHSHUND, the old hand. One shape: a LOAF, on its end when he thinks and on its side when he hurries."""
from shared import *

NAME, SUIT, HEIGHT = 'dachshund', 'heart', 1.72
S = 1.3
HO = (0, .05, 1.17)
FACEW, FACEZ = .95, 1.36

HEAD = dict(
    nt=(0, .47, .0), nl=(0, .45, -.06), br=(0, .29, .048), st=(0, .165, .085), fh=(0, .105, .185), cr=(0, -.03, .215),
    bk=(0, -.165, .13), nb=(0, -.13, -.07),
    mt=(.05, .445, -.004), ml=(.052, .425, -.066), mb=(.064, .245, .036), lm=(.074, .26, -.09), mc=(.098, .13, -.08),
    ei=(.045, .165, .07), eo=(.17, .06, .10), bi=(.05, .13, .155), bo=(.145, .05, .175), ue=(.115, .135, .0),
    ck=(.185, .0, -.01), cl=(.125, .025, -.125), sk=(.165, -.05, .13), sb=(.12, -.14, .03), jb=(.065, .02, -.13), jawd=(0, 0, .058))
COL = dict(top='dog', side='dog', cheek='tan', cheek2='dog', muzzle='tan', back='dog', chin='grey', tip='grey', socket='dog', socket2='dog', ruffback='dog', bridge='dog', tear='dog')

BONES = [('root', None, (0, 0, .36)), ('spine', 'root', (0, 0, .52)), ('chest', 'spine', (0, .0, .80)), ('neck', 'chest', (0, .0, 1.10)), ('head', 'neck', HO),
         ('ear1L', 'head', (.185, .0, 1.35)), ('ear2L', 'ear1L', (.25, .0, 1.20)),
         ('armL', 'chest', (.165, .02, 1.00)), ('foreL', 'armL', (.235, .0, .83)), ('handL', 'foreL', (.275, .05, .69)),
         ('thighL', 'root', (.09, 0, .32)), ('shinL', 'thighL', (.105, .035, .20)), ('footL', 'shinL', (.105, -.015, .075)),
         ('t1', 'root', (0, -.13, .36)), ('t2', 't1', (0, -.27, .33)), ('t3', 't2', (0, -.41, .38))]


def st(p):
    """The loaf is baked longer: everything between hip and paw is stretched."""
    z = p[2]; z = z if z < .38 else (.38 + (z - .38) * 1.75 if z < .56 else z + .135)
    return (p[0], p[1], z)


BONES = [(n, p, st(h)) for n, p, h in BONES]
SK = Skeleton(BONES)
FACES_OWN = {'neutral': dict(), 'alert': dict(lid=-.05, tall=1.25), 'sly': dict(lid=.5, tilt=.05), 'afraid': dict(tilt=-.12, tall=1.25), 'delighted': dict(lid=.0), 'straining': dict()}
EAR_GAIN = (-.5, -.55, 1)
ARM_D, ARM_N = unit(np.array([.04, .05, -.14])), np.array([-1, 0, -.3])


class Loaf(Mesh):
    def raw(self, p, w):
        q = st(p) if not self.done else p
        return Mesh.raw(self, q, w)

    def vert(self, p, w):
        return Mesh.vert(self, p if self.done else st(p), w)

    done = False


def build(e=None):
    e = {**EXPR0, 'lid': .42, 'low': .1, **(e or {})}
    m = Loaf()
    rings = [(.28, .11, .10, 0), (.36, .15, .14, 0), (.52, .155, .15, .01), (.72, .16, .155, .02), (.90, .165, .15, .025), (1.03, .145, .125, .015), (1.10, .085, .08, .01), (1.19, .08, .08, .03)]
    W = ['root', 'root', {'root': .5, 'spine': .5}, {'spine': .6, 'chest': .4}, 'chest', 'chest', {'chest': .5, 'neck': .5}, 'neck']
    loops, holes = trunk(m, rings, 12, lambda r, s: 'ink' if r < 5 else 'tan', W, 4)
    coat(m)
    for s, L in ((1, 'L'), (-1, 'R')):
        g = lambda x, f, z: (x * s, f, z)
        a = m.tube([g(.205, .012, .91), g(.232, .0, .845), g(.238, .003, .82), g(.264, .032, .74), g(.268, .036, .725)], [.066, .06, .06, .066, .07], 6, lambda r, q: 'red' if r < 4 else 'red2',
                   [{'arm' + L: .9, 'chest': .1}, {'arm' + L: .6, 'fore' + L: .4}, {'arm' + L: .3, 'fore' + L: .7}, 'fore' + L, 'fore' + L], start=holes['arm' + L], cap1=False)
        b = m.tube([g(.268, .038, .72), g(.274, .048, .695)], [.045, .042], 6, 'tan', 'fore' + L, start=a[-1], cap1=False)
        paw_hand(m, b[-1], g(.275, .05, .69), (ARM_D[0] * s, ARM_D[1], ARM_D[2]), (0, 1, 0), (-s, 0, -.3), .185, .062, .04, 'tan', 'hand' + L, tip='dog2', grip=.18)
        k = m.tube([g(.098, .01, .255), g(.105, .025, .20), g(.106, .0, .13)], [.07, .058, .048], 8, 'ink', [{'thigh' + L: .9, 'root': .1}, {'thigh' + L: .5, 'shin' + L: .5}, {'shin' + L: .9, 'foot' + L: .1}],
                   start=holes['leg' + L], cap1=False)
        paw_foot(m, k[-1], g(.105, -.015, .075), .22, .062, .075, 'tan', 'foot' + L, toe='dog2')
    m.tube([(0, -.10, .37), (0, -.19, .335), (0, -.31, .335), (0, -.42, .39), (0, -.52, .50)], [.04, .038, .032, .024, 0], 6, 'dog', ['root', 't1', {'t1': .3, 't2': .7}, {'t2': .4, 't3': .6}, 't3'], ref=(1, 0, 0))
    m.done = True
    p = head(m, HEAD, COL, S, 'head', st(HO), e['jaw'], e['smile'], e['teeth'], smirk=e['smirk'])
    at = lambda x, f, z: tuple(np.array([x, f, z]) * S + np.array(st(HO)))
    nose(m, tuple(p['nt'] + np.array([0, .004, .0])), (.05, .036, .05))
    for s in (1, -1):
        eye(m, s, at(.108, .138, .082), (.52, .84, .14), (0, 0, 1), DROOP, (.064 * S, .058 * S), e, dict(ball='white', iris='hazel', iris_r=(.62, .68)), dome=.014, pupil_r=(.38, .42), lid_col='dog2', low_col='dog', liner=1.14,
            brow=dict(len=.62, thick=.44, off=1.42, rest=-8, col='grey', gain=.16, lift=.02, u=-.05))
    def ears(m):
        ear(m, (.175, -.005, 1.55), (.34, .93, .06), (.26, -.04, -.96), (-.92, .30, -.26), [(-.085, .015), (-.175, .14), (-.20, .32), (-.13, .46), (.02, .50), (.125, .43), (.15, .28), (.125, .13), (.07, .015)], .02, .075,
            dict(out='dog2', inn='tan', rim='dog2'), ('ear1L', 'ear2L'), rim=.8)
    m.mirror(ears)
    m.done = False
    spade(m)
    pin(m, (0, .262, .955), 'chest', 'heart', .055, N=(0, 1, .3))
    return m


def coat(m):
    """Padded in broad slices, like the loaf it is: chest out, belted in, wide at the hem."""
    U = 12
    #        z, half width, half depth, centre
    R = [(1.085, .11, .10, .015), (1.02, .185, .15, .02), (.90, .225, .205, .045), (.885, .205, .19, .04), (.77, .225, .21, .045), (.755, .20, .185, .035), (.645, .205, .19, .03),
         (.60, .18, .165, .02), (.555, .205, .185, .015), (.47, .225, .205, .01), (.458, .205, .19, .005), (.36, .24, .215, .0), (.35, .222, .20, -.005), (.262, .262, .232, -.01), (.225, .265, .235, -.01)]
    def pt(v, u):
        a = 2 * math.pi * (u + .5) / U; z, rx, rf, cf = R[v]
        s, c = math.sin(a), math.cos(a)
        return (rx * math.copysign(abs(s) ** .8, s), cf + rf * math.copysign(abs(c) ** .8, c), z)
    def w(v, u):
        s = math.sin(2 * math.pi * (u + .5) / U); z = R[v][0]
        if z > .9: r = {'chest': 1}
        elif z > .5: t = (z - .5) / .4; r = {'chest': t, 'spine': 1 - t}
        else: t = max(0, min(1, (z - .36) / .14)); r = {'spine': t, 'root': 1 - t}
        q = abs(s) * max(0, (.42 - z) / .2) * .45
        r = {k: x * (1 - q) for k, x in r.items()}; r['thighL' if s > 0 else 'thighR'] = q
        if .87 < z < 1.06:
            q = abs(s) ** 4 * .25; r = {k: x * (1 - q) for k, x in r.items()}; r['armL' if s > 0 else 'armR'] = q
        return r
    m.sheet([[pt(v, u) for u in range(U)] for v in range(len(R))], lambda i, j: 'red2' if i in (2, 4, 9, 11, 13) else 'red', 'ink', .012, w, trim='red2', closed=True)
    # the guild's cowl, with the collar turned up
    cowl(m, 0, [(1.10, .115, .105, .025), (1.045, .20, .165, .025), (.965, .25, .225, .035)], lambda v, s: {'chest': 1 - s * s * [0, .25, .45][v], 'armL' if s > 0 else 'armR': s * s * [0, .25, .45][v]}, 'red', 'red2', .06)
    n = 12
    L = [[m.vert((r * math.sin(2 * math.pi * k / n), .02 + r * .95 * math.cos(2 * math.pi * k / n), z - (.015 if i else .0) * math.cos(2 * math.pi * k / n)), {'chest': .6, 'neck': .4}) for k in range(n)] for i, (r, z) in enumerate(((.115, 1.07), (.15, 1.085), (.178, 1.15), (.145, 1.145)))]
    m.loft(L, 'red2')
    for z, f, b in ((.835, .25, {'chest': .8, 'spine': .2}), (.70, .235, {'chest': .5, 'spine': .5}), (.51, .213, 'spine'), (.405, .212, {'spine': .4, 'root': .6})):
        C = P((0, f, z)); m.prism([(.026 * math.cos(a), .026 * math.sin(a) * (.6 if .38 < z < .56 else 1)) for a in [math.pi / 6 + math.pi * i / 3 for i in range(6)]], C, np.array([1., 0, 0]), np.array([0, 0, 1.]), np.array([0, -1., 0]), -.03, .012, 'brass', b)
    def pocket(a, z, w, h, b, rx, rf):
        t = math.radians(a); N = np.array([math.sin(t), math.cos(t), 0]); r = 1 / math.sqrt((N[0] / rx) ** 2 + (N[1] / rf) ** 2)
        C = P((N[0] * r, .01 + N[1] * r, z)); n = P(N); Ux = np.array([math.cos(t), math.sin(t), 0]); V = np.array([0, 0, 1.])
        m.prism([(-w, -h), (w, -h), (w, h), (-w, h)], C, Ux, V, n, -.03, .026, 'red2', b)
        m.prism([(-w * 1.12, h * .3), (0, -h * .15), (w * 1.12, h * .3), (w * 1.12, h * 1.2), (-w * 1.12, h * 1.2)], C, Ux, V, n, .0, .038, 'red', b)
    for s in (1, -1):
        pocket(s * 50, .455, .07, .042, {'spine': .7, 'root': .3}, .235, .215); pocket(s * 46, .72, .052, .045, {'chest': .5, 'spine': .5}, .222, .205)


def spade(m):
    """His spade, carried at the right hip like a sword."""
    R = rot(-8, 0, 0); C = P((-.268, -.03, .60)); U, V, N = R @ np.array([0., 1, 0]), R @ np.array([0, 0, 1.]), R @ np.array([-1., 0, 0])
    b = {'spine': .8, 'chest': .2}
    m.prism([(-.016, -.12), (.016, -.12), (.016, .26), (-.016, .26)], C, U, V, N, -.016, .016, 'wood', b)
    m.prism([(-.06, .25), (.06, .25), (.06, .28), (-.06, .28)], C, U, V, N, -.016, .016, 'wood', b)
    m.prism([(-.085, -.12), (.085, -.12), (.09, -.21), (.055, -.27), (0, -.30), (-.055, -.27), (-.09, -.21)], C, U, V, N, -.008, .008, 'steel', b)
    m.box((-.262, -.02, .60), (.04, .04, .028), 'strap', b)
    belt(m, .60, .20, .185, .022, .02, 'strap', 'spine', 12, .8)
    m.box((0, .208, .60), (.034, .008, .024), 'brass', 'spine')
    back_mark(m, (0, -.176, .83), (0, -1, .06), (0, .06, 1), 'heart', .10, {'chest': .75, 'spine': .25})


IDLE = dict(root=(0, 0, 0, -5, 0, 0), spine=(-3, 0, 0), chest=(0, 0, 0), neck=(4, 0, 0), head=(5, -5, -10), armL=(-8, 6, 0), foreL=(-30, 4, 14), armR=(-8, -6, 0), foreR=(-30, -4, -14), t1=(0, 0, 12), t3=(0, 0, 16),
            ik={'thighL': ('shinL', 'footL', (.115, .0, .075), (.3, 1, 0)), 'thighR': ('shinR', 'footR', (-.115, .0, .075), (-.3, 1, 0))}, abs={'footL': rot(0, 0, 16), 'footR': rot(0, 0, -16)})
