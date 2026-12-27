"""DACHSHUND, the old hand. One shape: a LOAF, on its end when he thinks and on its side when he hurries."""
from shared import *

NAME, SUIT, HEIGHT = 'dachshund', 'heart', 1.72
S = 1.3
HO = (0, .05, 1.17)
FACEW, FACEZ = 1.1, 1.40

HEAD = dict(
    nt=(0, .47, .0), nl=(0, .45, -.06), br=(0, .29, .048), st=(0, .165, .085), fh=(0, .105, .185), cr=(0, -.03, .215),
    bk=(0, -.165, .13), nb=(0, -.13, -.07),
    mt=(.05, .445, -.004), ml=(.052, .425, -.066), mb=(.064, .245, .036), lm=(.074, .26, -.09), mc=(.098, .13, -.08),
    ei=(.045, .165, .07), eo=(.17, .06, .10), bi=(.05, .13, .155), bo=(.145, .05, .175), ue=(.115, .135, .0),
    ck=(.185, .0, -.01), cl=(.125, .025, -.125), sk=(.165, -.05, .13), sb=(.12, -.14, .03), jb=(.065, .02, -.13), jawd=(0, 0, .058))
COL = dict(top='dog', side='dog', cheek='tan', cheek2='dog', muzzle='tan', back='dog', chin='grey', socket='dog', socket2='dog', ruffback='dog', bridge='dog', tear='dog')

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
FACES_OWN = {'neutral': dict(), 'alert': dict(lid=.02), 'sly': dict(lid=.55, tilt=.08, low=.24), 'afraid': dict(lid=.0, tilt=-.3), 'delighted': dict(lid=.05), 'straining': dict(lid=.55, tilt=.18)}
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
    e = {**EXPR0, 'lid': .36, **(e or {})}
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
    p = head(m, HEAD, COL, S, 'head', st(HO), e['jaw'], e['smile'], e['teeth'])
    at = lambda x, f, z: tuple(np.array([x, f, z]) * S + np.array(st(HO)))
    nose(m, tuple(p['nt'] + np.array([0, .004, .0])), (.05, .036, .05))
    for s in (1, -1):
        eye(m, s, at(.108, .138, .082), (.52, .84, .14), (0, 0, 1), DROOP, (.064 * S, .058 * S), e, dict(ball='white', iris='hazel', iris_r=(.62, .68)), dome=.014, pupil_r=(.38, .42), lid_col='dog2', low_col='dog', liner=1.14,
            brow=dict(len=.52, thick=.4, off=1.36, rest=-10, col='tan', gain=.34, lift=.03, lean=.016, u=-.1))
    def ears(m):
        ear(m, (.178, .005, 1.535), (.12, 1, .06), (.28, .04, -.96), (-.95, .08, -.28), [(-.075, -.02), (-.135, .17), (-.13, .33), (-.06, .44), (.045, .45), (.11, .35), (.115, .18), (.065, -.02)], .015, .05,
            dict(out='dog2', inn='tan', rim='dog2'), ('ear1L', 'ear2L'), rim=.8)
    m.mirror(ears)
    # a pencil behind the ear
    m.tube([(.206, .16, 1.525), (.222, -.07, 1.548), (.224, -.10, 1.551)], [.009, .009, .001], 5, lambda r, q: 'mustard' if r == 0 else 'bone', 'head')
    m.done = False
    spade(m)
    pin(m, (0, .195, 1.035), 'chest', 'heart', .044, N=(0, 1, .35))
    return m


def coat(m):
    """Quilted: every other corner stands out, so the padding is the facets themselves."""
    U = 16
    Z = [1.085, 1.03, .95, .87, .79, .71, .63, .56, .515, .47, .42, .37, .30, .235]
    RX = [.11, .16, .195, .20, .20, .20, .20, .205, .205, .21, .218, .225, .235, .24]
    RF = [.10, .14, .175, .185, .19, .19, .19, .19, .19, .19, .193, .197, .20, .205]
    def pt(v, u):
        a = 2 * math.pi * u / U; q = 1.0 + (.085 if (u + v) % 2 else -.03) * (1 if 0 < v < 12 else 0)
        s, c = math.sin(a), math.cos(a)
        return (RX[v] * q * math.copysign(abs(s) ** .85, s), .015 + RF[v] * q * math.copysign(abs(c) ** .85, c), Z[v])
    def w(v, u):
        s = math.sin(2 * math.pi * u / U); z = Z[v]
        if z > .9: r = {'chest': 1}
        elif z > .5: t = (z - .5) / .4; r = {'chest': t, 'spine': 1 - t}
        else: t = max(0, min(1, (z - .36) / .14)); r = {'spine': t, 'root': 1 - t}
        q = abs(s) * max(0, (.42 - z) / .2) * .45
        r = {k: x * (1 - q) for k, x in r.items()}; r['thighL' if s > 0 else 'thighR'] = q
        if .85 < z < 1.06:
            q = abs(s) ** 4 * .25; r = {k: x * (1 - q) for k, x in r.items()}; r['armL' if s > 0 else 'armR'] = r.get('armL' if s > 0 else 'armR', 0) + q
        return r
    # the arms come out through the coat: leave no holes, the sleeve covers the join
    m.sheet([[pt(v, u) for u in range(U)] for v in range(len(Z))], lambda i, j: 'red2' if i == 12 else 'red', 'ink', .012, w, trim='red2', closed=True, quilt=True)
    # collar
    n = 12
    L = [[m.vert((r * math.sin(2 * math.pi * k / n), .02 + r * .95 * math.cos(2 * math.pi * k / n), z - .03 * math.cos(2 * math.pi * k / n)), {'chest': .6, 'neck': .4}) for k in range(n)] for r, z in ((.115, 1.06), (.155, 1.075), (.165, 1.13), (.125, 1.135))]
    m.loft(L, 'red2')
    # a row of brass buttons, and too many pockets
    for z, b in ((.93, 'chest'), (.82, {'chest': .75, 'spine': .25}), (.71, {'chest': .5, 'spine': .5}), (.50, 'spine'), (.43, 'spine')):
        C = P((0, .213, z)); m.prism([(.02 * math.cos(a), .02 * math.sin(a)) for a in [math.pi / 6 + math.pi * i / 3 for i in range(6)]], C, np.array([1., 0, 0]), np.array([0, 0, 1.]), np.array([0, -1., 0]), -.01, .014, 'brass', b)
    def pocket(a, z, w, h, b, c='red2'):
        t = math.radians(a); N = np.array([math.sin(t), math.cos(t), 0]); r = 1 / math.sqrt((N[0] / .218) ** 2 + (N[1] / .205) ** 2)
        C = P((N[0] * r, .015 + N[1] * r, z)); n = P(N); Ux = np.array([math.cos(t), math.sin(t), 0]); V = np.array([0, 0, 1.])
        m.prism([(-w, -h), (w, -h), (w, h), (-w, h)], C, Ux, V, n, -.02, .022, c, b)
        m.prism([(-w * 1.12, h * .25), (0, -h * .1), (w * 1.12, h * .25), (w * 1.12, h * 1.15), (-w * 1.12, h * 1.15)], C, Ux, V, n, .0, .033, 'red', b)
    for s in (1, -1):
        pocket(s * 48, .47, .06, .038, 'spine'); pocket(s * 44, .74, .046, .046, {'chest': .4, 'spine': .6}); pocket(s * 104, .45, .062, .042, {'spine': .7, 'root': .3})
    pocket(40, .90, .036, .036, {'chest': .85, 'spine': .15})
    # a rolled plan in the hip pocket
    m.tube([(.215, .05, .42), (.245, .07, .62)], [.024, .024], 6, 'bone', 'spine', cap0=True)


def spade(m):
    """His spade, worn blade up: it crowns the loaf from behind."""
    R = rot(0, -16, 0); C = P((0, -.232, .80)); U, V, N = R @ np.array([1., 0, 0]), R @ np.array([0, 0, 1.]), R @ np.array([0, 1., 0])
    b = 'chest'
    m.prism([(-.015, -.36), (.015, -.36), (.015, .16), (-.015, .16)], C, U, V, N, -.014, .014, 'wood', b)
    m.prism([(-.06, -.385), (.06, -.385), (.06, -.355), (-.06, -.355)], C, U, V, N, -.014, .014, 'wood', b)
    m.prism([(-.085, .15), (.085, .15), (.09, .30), (.055, .375), (0, .41), (-.055, .375), (-.09, .30)], C, U, V, N, -.008, .008, 'steel', b)
    belt(m, .60, .222, .218, .02, .015, 'strap', 'spine', 16, .85)
    m.box((0, .235, .60), (.032, .008, .022), 'brass', 'spine')


IDLE = dict(root=(0, 0, 0, -3, 0, 0), spine=(-2, 0, 0), chest=(0, 0, 0), neck=(4, 0, 0), head=(5, -5, -10), armL=(-8, 6, 0), foreL=(-30, 4, 14), armR=(-8, -6, 0), foreR=(-30, -4, -14), t1=(0, 0, 12), t3=(0, 0, 16),
            ik={'thighL': ('shinL', 'footL', (.115, .0, .075), (.3, 1, 0)), 'thighR': ('shinR', 'footR', (-.115, .0, .075), (-.3, 1, 0))}, abs={'footL': rot(0, 0, 16), 'footR': rot(0, 0, -16)})
