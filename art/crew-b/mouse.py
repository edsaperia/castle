"""MOUSE, the lockpick. One shape: a BALL. A hood far too big, two thin legs, and a key as long as its back."""
import sys
from shared import *

NAME, SUIT, HEIGHT = 'mouse', 'club', 1.25
S = 1.22
HO = (0, .03, .60)
FACEW, FACEZ = 1.16, .80

HEAD = dict(
    nt=(0, .262, .004), nl=(0, .248, -.045), br=(0, .208, .045), st=(0, .175, .085), fh=(0, .14, .175), cr=(0, .0, .24),
    bk=(0, -.16, .14), nb=(0, -.12, -.09),
    mt=(.048, .243, .002), ml=(.048, .23, -.048), mb=(.07, .195, .03), lm=(.062, .205, -.058), mc=(.085, .16, -.06),
    ei=(.04, .175, .075), eo=(.195, .06, .085), bi=(.05, .15, .16), bo=(.17, .06, .18), ue=(.13, .145, -.005),
    ck=(.225, .01, -.015), cl=(.15, .06, -.105), sk=(.19, -.05, .13), sb=(.15, -.13, .02), jb=(.07, .03, -.12), jawd=(0, 0, .04))
COL = dict(top='mouse', side='mouse', cheek='mousel', cheek2='mouse', muzzle='mousel', back='mouse2', chin='mousel', socket='mouse', socket2='mouse', ruffback='mouse', tear='mousel')

BONES = [('root', None, (0, 0, .30)), ('spine', 'root', (0, 0, .36)), ('chest', 'spine', (0, 0, .44)), ('neck', 'chest', (0, .0, .56)), ('head', 'neck', HO),
         ('ear1L', 'head', (.30, -.03, .82)), ('ear2L', 'ear1L', (.44, -.05, .90)), ('tip1', 'head', (0, -.24, 1.0)), ('tip2', 'tip1', (-.17, -.46, 1.02)),
         ('armL', 'chest', (.10, 0, .52)), ('foreL', 'armL', (.195, -.02, .375)), ('handL', 'foreL', (.265, .03, .235)),
         ('thighL', 'root', (.06, 0, .29)), ('shinL', 'thighL', (.075, .03, .175)), ('footL', 'shinL', (.08, -.015, .065)),
         ('t1', 'root', (0, -.08, .28)), ('t2', 't1', (0, -.24, .17)), ('t3', 't2', (0, -.42, .16)), ('t4', 't3', (0, -.58, .26)), ('t5', 't4', (0, -.64, .42)),
         ('key', 'root', (0, -.2, .335))]
SK = Skeleton(BONES)
FACES_OWN = {'sly': dict(lid=.2, low=.3, tilt=.1, btilt=8, pupil=.95, smile=1.5), 'alert': dict(tall=1.12), 'straining': dict(lid=.62, low=.8, tilt=.16, btilt=22, brow=-1.1, jaw=16), 'afraid': dict(pupil=.3, tall=1.12), 'delighted': dict(tall=1.05)}
EAR_GAIN = (.7, 1., 1)
ARM_D, ARM_N = unit(np.array([.07, .05, -.14])), np.array([-1, 0, -.35])


def build(e=None):
    e = {**EXPR0, 'lid': .0, 'smile': .05, **(e or {})}
    m = Mesh()
    rings = [(.26, .085, .075, 0), (.30, .115, .10, 0), (.36, .125, .108, .005), (.43, .115, .095, .005), (.475, .115, .085, .0), (.545, .09, .07, .0), (.58, .05, .05, .01), (.63, .05, .05, .02)]
    W = ['root', 'root', {'root': .5, 'spine': .5}, {'spine': .5, 'chest': .5}, 'chest', 'chest', {'chest': .5, 'neck': .5}, 'neck']
    loops, holes = trunk(m, rings, 12, lambda r, s: 'ink', W, 4)
    # a smock that flares: ink, with a bone hem
    sk = [[(r * math.sin(a), r * .86 * math.cos(a), z + (dz if k % 2 else 0)) for k in range(12) for a in [2 * math.pi * k / 12]] for z, r, dz in ((.40, .125, 0), (.315, .165, 0), (.245, .20, 0), (.215, .208, 0))]
    def ws(v, u):
        a = 2 * math.pi * u / 12; q = min(1, abs(math.sin(a)) * 1.1) * [0, .3, .55, .6][v]
        return {'root': 1 - q, 'thighL' if math.sin(a) > 0 else 'thighR': q}
    m.sheet(sk, lambda i, j: 'bone' if i == 2 else 'ink2', 'ink', .01, ws, trim='bone', closed=True)
    belt(m, .375, .14, .12, .017, 0, 'strap2', {'root': .6, 'spine': .4})
    for s, L in ((1, 'L'), (-1, 'R')):
        g = lambda x, f, z: (x * s, f, z)
        a = m.tube([g(.15, -.01, .445), g(.19, -.02, .385), g(.20, -.018, .36), g(.242, .01, .285)], [.036, .033, .033, .042], 6, 'ink2',
                   [{'arm' + L: .9, 'chest': .1}, {'arm' + L: .6, 'fore' + L: .4}, {'arm' + L: .3, 'fore' + L: .7}, 'fore' + L], start=holes['arm' + L], cap1=False)
        b = m.tube([g(.244, .012, .28), g(.262, .027, .24)], [.024, .024], 6, 'mouse', 'fore' + L, start=a[-1], cap1=False)
        paw_hand(m, b[-1], g(.265, .03, .235), (ARM_D[0] * s, ARM_D[1], ARM_D[2]), (0, 1, 0), (-s, 0, -.35), .15, .044, .027, 'pink', 'hand' + L, grip=.2)
        k = m.tube([g(.068, .01, .235), g(.075, .024, .18), g(.079, .0, .11)], [.042, .031, .025], 8, 'ink',
                   [{'thigh' + L: .9, 'root': .1}, {'thigh' + L: .5, 'shin' + L: .5}, {'shin' + L: .9, 'foot' + L: .1}], start=holes['leg' + L], cap1=False)
        paw_foot(m, k[-1], g(.08, -.015, .065), .17, .042, .055, 'pink', 'foot' + L)
    m.tube([(0, -.07, .29), (0, -.15, .215), (0, -.27, .15), (0, -.41, .15), (0, -.53, .20), (0, -.61, .30), (0, -.63, .42), (0, -.57, .51), (0, -.49, .50), (0, -.47, .44)],
           [.022, .021, .02, .019, .018, .016, .014, .012, .010, 0], 5, 'pink', ['root', 't1', {'t1': .3, 't2': .7}, {'t2': .5, 't3': .5}, 't3', {'t3': .3, 't4': .7}, {'t4': .5, 't5': .5}, 't5', 't5', 't5'], ref=(1, 0, 0))
    p = head(m, HEAD, COL, S, 'head', HO, e['jaw'], e['smile'], e['teeth'], smirk=e['smirk'])
    nose(m, tuple(p['nt'] + np.array([0, .006, .006])), (.04, .028, .036), 'pink')
    at = lambda x, f, z: tuple(np.array([x, f, z]) * S + np.array(HO))
    # two front teeth, always
    for s in (1, -1):
        c = p['nl'] + np.array([s * .013, -.010, -.016])
        m.box(tuple(c), (.012, .006, .023), 'teeth', 'head')
    for s in (1, -1):
        eye(m, s, at(.118, .138, .078), (.50, .86, .10), (0, 0, 1), ROUND, (.082 * S, .092 * S), e, dict(ball='white'), dome=.02, pupil_r=(.56, .58), lid_col='mouse2', low_col='mouse', liner=1.09,
            brow=dict(len=.46, thick=.19, off=1.26, rest=-16, col='ink', gain=.16, lift=.010, u=.0))
        # whiskers: two thin facets a side
        for dz, dx in ((.012, .0), (-.022, .012)):
            q = np.array(at(.066 * s, .212, -.018 + dz * .5)); t = q + np.array([.165 * s, -.05, dz * 2.2])
            m.face([m.vert(q + np.array([0, 0, .004]), 'head'), m.vert(q - np.array([0, 0, .004]), 'head'), m.vert(t, 'head')], 'ink')
    # dishes, not discs: broad leaves carried low at the sides; the left has a bite out of it
    leaf = [(-.08, -.02), (-.19, .11), (-.215, .26), (-.14, .39), (.0, .44), (.13, .37), (.175, .22), (.14, .07), (.065, -.02)]
    bite = leaf[:4] + [(-.06, .42), (-.055, .30), (.04, .28), (.05, .415)] + leaf[5:]
    def ears(m, o):
        ear(m, (.27, -.05, .835), (-.60, .16, .78), (.74, -.24, .62), (.20, .96, .06), [(-u, v) for u, v in o], .04, .06, dict(out='mouse', inn='pink', rim='mouse'), ('ear1L', 'ear2L'), rim=.8)
    m.mirror(ears, bite, keep='L'); m.mirror(ears, leaf, keep='R')
    hood(m)
    back_mark(m, (0, -.347, .70), (0, -1, -.08), (0, -.08, 1), 'club', .145, 'head')
    # the key across its back, on a strap
    key(m)
    # picks in the belt, a ring of keys at the hip
    for i, h in enumerate((.05, .068, .056)):
        m.box((-.10 + i * .026, .098 + i * .006, .39 + h * .4), (.005, .005, h), 'steel', {'root': .6, 'spine': .4})
    m.box((-.074, .098, .365), (.045, .014, .026), 'strap', {'root': .6, 'spine': .4})
    ring = [[m.vert((.145 + (.034 + r) * math.cos(a) * .3, .055 + (.034 + r) * math.cos(a), .33 + (.034 + r) * math.sin(a)), 'root') for a in [2 * math.pi * k / 8 for k in range(8)]] for r in (0, .009)]
    m.loft(ring, 'brass')
    for i, a in enumerate((-30, 0, 28)):
        R = rot(a, 0, 0); m.box((.155 + i * .008, .055 + a * .0008, .255), (.004, .009, .04), 'brass' if i != 1 else 'steel', 'root', R)
    pin(m, (0, .165, .515), 'chest', 'club', .05, N=(0, 1, .45))
    return m


def hood(m):
    """The ball itself: drawn round, open in front, with a tip that flops behind."""
    rim = [(0, .155, .285), (.11, .13, .30), (.215, .075, .245), (.272, .02, .11), (.265, -.0, -.03), (.17, .055, -.155)]
    mid = [(0, .03, .375), (.13, .02, .35), (.25, -.03, .245), (.315, -.08, .10), (.30, -.08, -.05), (.20, -.02, -.185)]
    bck = [(0, -.15, .43), (.10, -.14, .375), (.215, -.17, .235), (.27, -.20, .10), (.255, -.19, -.05), (.17, -.13, -.185)]
    pk = [(0, -.31, .37), (.07, -.30, .29), (.11, -.29, .175), (.13, -.295, .08), (.125, -.27, -.04), (.09, -.20, -.17)]
    inn = [(0, .125, .27), (.095, .10, .28), (.185, .045, .225), (.24, -.0, .10), (.23, -.02, -.02), (.14, .03, -.14)]
    def w(i):
        return {'head': 1} if i < 4 else ({'head': .85, 'chest': .15} if i == 4 else {'head': .4, 'chest': .6})
    hood_shell(m, (inn, rim, mid, bck, pk), S, HO, w, ('mustard2', 'mustard', 'mustard', 'mustard'))
    # the tip
    m.tube([(0, -.20, .96), (-.01, -.32, 1.06), (-.10, -.43, 1.06), (-.23, -.47, .96), (-.29, -.46, .83), (-.30, -.45, .73)], [(.15, .13), (.10, .095), (.075, .072), (.055, .055), (.075, .075), 0], 6, lambda r, q: 'mustard2' if r == 4 else 'mustard', ['head', 'tip1', 'tip1', 'tip2', 'tip2', 'tip2'], ref=(1, 0, 0))
    cowl(m, 0, [(.575, .10, .10, .01), (.525, .165, .15, .01), (.462, .205, .185, .01)], lambda v, s: {'chest': 1 - s * s * [0, .3, .5][v], 'armL' if s > 0 else 'armR': s * s * [0, .3, .5][v]}, 'mustard', 'mustard2', .05)


def key(m):
    R = rot(0, 66, 0); C = P((0, -.20, .335)); ax = lambda v: R @ np.array(v, float)
    U, V, N = ax([1, 0, 0]), ax([0, 0, 1]), ax([0, 1, 0])
    b = 'key'
    m.prism([(-.012, -.26), (.012, -.26), (.012, .16), (-.012, .16)], C, U, V, N, -.012, .012, 'brass', b)
    for v in (-.235, -.185):
        m.prism([(.012, v - .017), (.062, v - .017), (.062, v + .017), (.012, v + .017)], C, U, V, N, -.009, .009, 'brass', b)
    # a club-shaped bow: three rings
    for cu, cv in ((-.05, .185), (.05, .185), (0, .265)):
        for r0, r1 in ((.02, .047),):
            a = [2 * math.pi * k / 7 for k in range(7)]
            L = [[m.raw(C + U * (cu + r * math.cos(t)) + V * (cv + r * math.sin(t)) + N * d, b) for t in a] for r, d in ((r0, -.011), (r1, -.011), (r1, .011), (r0, .011))]
            m.loft(L + [L[0]], 'brass')
    # strap over the shoulder
    m.box((-.06, .115, .47), (.013, .008, .10), 'strap2', 'chest', rot(0, 32, 0))


IDLE = dict(root=(0, 0, 0, 0, 0, 0), spine=(6, 0, 0), chest=(4, 0, 0), head=(-4, 4, 6), t1=(0, 0, 38), t2=(0, 0, 18), t4=(0, 0, 20),
            ik={'thighL': ('shinL', 'footL', (.08, .0, .065), (.2, 1, 0)), 'thighR': ('shinR', 'footR', (-.075, .02, .065), (-.1, 1, 0)), 'armL': ('foreL', 'handL', (.13, .20, .375), (.8, -.8, -.4)), 'armR': ('foreR', 'handR', (-.12, .205, .35), (-.8, -.8, -.4))},
            abs={'footL': rot(0, 0, 14), 'footR': rot(0, 0, -6)})
for _L, _d, _n in (('L', (-.75, .45, .0), (0, -.6, -.7)), ('R', (.75, .45, .1), (0, -.6, -.7))):
    IDLE['abs']['hand' + _L] = paw(sys.modules[__name__], _L, _d, _n)
