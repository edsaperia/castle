"""FOX, the assassin. One shape: a BLADE. Point-down from the shoulders, cut by a cloak like a dagger's leaf."""
from shared import *

NAME, SUIT, HEIGHT = 'fox', 'spade', 1.86
S = 1.30
HO = (0, .025, 1.44)         # the head's joint

HEAD = dict(
    nt=(0, .37, .0), nl=(0, .352, -.045), br=(0, .235, .055), st=(0, .15, .105), fh=(0, .085, .205), cr=(0, -.03, .24),
    bk=(0, -.16, .15), nb=(0, -.11, -.05),
    mt=(.03, .35, -.004), ml=(.032, .328, -.05), mb=(.05, .212, .04), lm=(.056, .215, -.066), mc=(.078, .135, -.062),
    ei=(.03, .16, .08), eo=(.165, .055, .15), bi=(.036, .118, .175), bo=(.145, .042, .205), ue=(.1, .125, .008),
    ck=(.262, -.045, .10), cl=(.135, .01, -.095), sk=(.16, -.06, .17), sb=(.11, -.13, .05), jb=(.06, .02, -.09), jawd=(0, 0, .036))
COL = dict(top='fox', side='fox', cheek='cream', cheek2='cream', muzzle='cream', back='fox', chin='cream', socket='fox', socket2='fox', ruffback='fox2', bridge='fox', tear='cream')

BONES = [('root', None, (0, 0, .86)), ('spine', 'root', (0, 0, .95)), ('chest', 'spine', (0, .0, 1.12)), ('neck', 'chest', (0, .0, 1.37)), ('head', 'neck', HO),
         ('ear1L', 'head', (.12, .0, 1.71)), ('ear2L', 'ear1L', (.16, -.02, 1.86)),
         ('armL', 'chest', (.165, 0, 1.28)), ('foreL', 'armL', (.262, -.03, 1.05)), ('handL', 'foreL', (.335, .02, .83)),
         ('thighL', 'root', (.085, 0, .84)), ('shinL', 'thighL', (.105, .045, .50)), ('footL', 'shinL', (.115, -.05, .11)),
         ('t1', 'root', (0, -.09, .88)), ('t2', 't1', (0, -.27, .80)), ('t3', 't2', (0, -.58, .72)), ('t4', 't3', (0, -.83, .89)), ('t5', 't4', (0, -.97, 1.25)),
         ('ckB', 'chest', (0, -.1, 1.30)), ('ckB2', 'ckB', (0, -.21, .92)), ('ckB3', 'ckB2', (0, -.24, .56)),
         ('scarf', 'chest', (.05, -.15, 1.3)), ('scarf2', 'scarf', (.1, -.3, 1.2))]
SK = Skeleton(BONES)
FACES_OWN = {'sly': dict(tilt=.22), 'afraid': dict(tall=1.45, tilt=-.15, btilt=-46, brow=.5, pupil=.5, jaw=9), 'alert': dict(tall=1.35, browR=1.25), 'delighted': dict(browR=None), 'straining': dict(browR=None)}
ARM_D, ARM_N = unit(np.array([.335 - .262, .05, .83 - 1.05])), np.array([-1, 0, -.3])


def build(e=None):
    e = {**EXPR0, 'lid': .27, 'tilt': .08, 'smile': .12, 'browR': .3, **(e or {})}
    m = Mesh()
    # ---- trunk: broad at the shoulder, a wasp waist
    rings = [(.80, .115, .085, .0), (.88, .118, .088, .0), (.99, .092, .072, .0), (1.12, .125, .09, .005), (1.22, .165, .098, .01), (1.33, .135, .08, .0), (1.40, .062, .06, .005), (1.47, .06, .06, .02)]
    W = ['root', 'root', {'root': .5, 'spine': .5}, {'spine': .5, 'chest': .5}, 'chest', 'chest', {'chest': .5, 'neck': .5}, 'neck']
    loops, holes = trunk(m, rings, 12, lambda r, s: 'ink', W, 4)
    belt(m, .93, .128, .098, .022, 0, 'strap', 'root')
    # ---- limbs, grown out of the trunk's holes
    for s, L in ((1, 'L'), (-1, 'R')):
        g = lambda x, f, z: (x * s, f, z)
        a = m.tube([g(.225, -.012, 1.15), g(.258, -.03, 1.06), g(.268, -.026, 1.03), g(.315, .0, .90)], [.05, .042, .04, (.046, .044)], 6, 'ink2',
                   [{'arm' + L: .9, 'chest': .1}, {'arm' + L: .6, 'fore' + L: .4}, {'arm' + L: .3, 'fore' + L: .7}, 'fore' + L], start=holes['arm' + L], cap1=False)
        # bracer and paw
        b = m.tube([g(.318, .004, .895), g(.336, .02, .845)], [(.06, .056), (.05, .046)], 6, 'teal', 'fore' + L, start=a[-1], cap1=False)
        paw_hand(m, b[-1], g(.336, .02, .84), (ARM_D[0] * s, ARM_D[1], ARM_D[2]), (0, 1, 0), (-s, 0, -.3), .19, .05, .034, 'ink', 'hand' + L, tip='ink2')
        k = m.tube([g(.09, .008, .74), g(.10, .035, .56), g(.108, .035, .47), g(.114, -.02, .28), g(.115, -.045, .14)], [(.092, .08), (.064, .058), (.056, .05), (.042, .037), (.027, .026)], 8,
                   lambda r, q: 'ink' if r < 3 else 'ink2', [{'thigh' + L: .85, 'root': .15}, {'thigh' + L: .7, 'shin' + L: .3}, {'thigh' + L: .25, 'shin' + L: .75}, 'shin' + L, {'shin' + L: .6, 'foot' + L: .4}],
                   start=holes['leg' + L], cap1=False)
        paw_foot(m, k[-1], g(.115, -.05, .11), .21, .042, .07, 'ink', 'foot' + L)
        cu = [[m.vert(g(.107 + r * math.sin(a), .036 + r * math.cos(a), z - (.05 if i == 2 and j == 0 else 0)), {'thigh' + L: .4, 'shin' + L: .6}) for j in range(6) for a in [2 * math.pi * j / 6]] for i, (r, z) in enumerate(((.05, .455), (.068, .46), (.082, .53), (.056, .53)))]
        m.loft(cu, 'teal')
        m.box(g(.135, .02, .86), (.012, .05, .05), 'strap2', 'thigh' + L)
    # ---- tail: a scimitar
    def tail_col(r, q):
        return 'fox' if r < 5 else 'cream'
    m.tube([(0, -.06, .90), (0, -.18, .82), (0, -.36, .72), (0, -.58, .71), (0, -.79, .83), (0, -.93, 1.06), (0, -.98, 1.33), (0, -.88, 1.74)],
           [.032, (.065, .07), (.11, .135), (.14, .185), (.15, .20), (.135, .175), (.09, .115), 0], 6, tail_col, ['root', 't1', {'t1': .4, 't2': .6}, {'t2': .5, 't3': .5}, {'t3': .6, 't4': .4}, 't4', 't5', 't5'], ref=(1, 0, 0), phase=0)
    # ---- head
    p = head(m, HEAD, COL, S, 'head', HO, e['jaw'], e['smile'], e['teeth'], smirk=e['smirk'])
    nose(m, tuple(p['nt'] + np.array([0, .004, .004])), (.034, .028, .036))
    at = lambda x, f, z: tuple(np.array([x, f, z]) * S + np.array(HO))
    for s in (1, -1):
        eye(m, s, at(.1, .126, .128), (.5, .82, .2), (0, 0, 1), ALMOND, (.078 * S, .05 * S), e, dict(ball='gold'), dome=.012, pupil_r=(.27, .62), slit=True,
            lid_col='fox2', low_col='fox', liner=1.13, brow=dict(len=.74, thick=.24, off=1.1, rest=10, col='ink', gain=.26, lift=.012, u=.1))
    # ears through the hood: tall blades with ink tips
    def ears(m):
        ear(m, (.125, .005, 1.70), (.9, -.12, -.36), (.23, -.08, .96), (.3, .94, .05), [(-.085, -.03), (-.098, .13), (.025, .43), (.098, .17), (.085, -.03)], .06, .075,
            dict(out='fox', inn='ink', rim='fox'), ('ear1L', 'ear2L'), rim=.7)
    m.mirror(ears)
    # ---- the hood: a peak that points down the brow, a point behind
    hood(m)
    cloak(m)
    # ---- scarf wound at the throat, one tail flying behind: the assassin's mask, pulled up for work
    n = 10
    for z, rr, h in ((1.425, .122, .036),):
        ids = [[m.vert((r * math.sin(2 * math.pi * k / n), .015 + r * 1.0 * math.cos(2 * math.pi * k / n), z + dz - .02 * math.cos(2 * math.pi * k / n)), {'chest': .5, 'neck': .5}) for k in range(n)]
               for r, dz in ((rr * .7, -h), (rr, -h * .5), (rr * 1.04, h * .5), (rr * .72, h * 1.2))]
        m.loft(ids, 'bone')
    # guild pin
    pin(m, (0, .176, 1.255), 'chest', 'spade', .058, N=(0, 1, .3))
    # the blade again in front: a narrow tabard to the knee
    rows = [(.915, .05, .108), (.80, .07, .13), (.62, .056, .142), (.42, .0, .135)]
    m.sheet([[(x, f - .012, z), (0, f + .012, z - .008), (-x, f - .012, z)] for z, x, f in rows], lambda i, j: 'teal', 'teal2', .01, lambda i, j: {'root': 1 - .25 * i, ('thighL', 'root', 'thighR')[j]: .25 * i} if j != 1 else {'root': 1 - .16 * i, 'thighL': .08 * i, 'thighR': .08 * i}, trim='brass')
    back_mark(m, (0, -.236, 1.03), (0, -1, .18), (0, .17, 1), 'spade', .115, {'ckB': .67, 'ckB2': .18, 'chest': .15})
    # daggers at the small of the back
    for s in (1, -1):
        R = rot(0, s * 58, 0)
        m.box((s * .03, -.125, .955), (.013, .012, .05), 'strap', 'root', R); m.box((s * .078, -.125, .985), (.03, .014, .008), 'brass', 'root', R @ rot(0, 90, 0))
    return m


def hood(m):
    # half rows from the top centre round to the throat: rim, brow, crown, back
    rim = [(0, .135, .19), (.085, .098, .245), (.165, .045, .235), (.208, -.045, .15), (.185, -.06, .02), (.13, -.02, -.12)]
    mid = [(0, .055, .275), (.085, .03, .29), (.165, -.04, .255), (.205, -.10, .14), (.185, -.10, .0), (.14, -.06, -.14)]
    bck = [(0, -.08, .31), (.06, -.095, .29), (.12, -.14, .22), (.15, -.17, .10), (.145, -.165, -.02), (.12, -.13, -.15)]
    pk = [(0, -.30, .345), (.018, -.27, .27), (.045, -.24, .16), (.06, -.215, .06), (.06, -.195, -.04), (.05, -.165, -.15)]
    inn = [(0, .11, .18), (.075, .075, .225), (.145, .02, .215), (.18, -.065, .14), (.165, -.08, .03), (.115, -.04, -.10)]
    def w(i):
        return {'head': 1} if i < 4 else ({'head': .8, 'chest': .2} if i == 4 else {'head': .4, 'chest': .6})
    hood_shell(m, (inn, rim, mid, bck, pk), S, HO, w, ('teal2', 'teal', 'teal', 'teal'))


def cloak(m):
    """A pointed mantle over the shoulders, and one long blade behind with a ridge down its middle and a brass tip."""
    A = [0, 24, 52, 80, 104, 128, 152, 180, 208, 232, 256, 280, 308, 336]
    top, sh, hem = [], [], []
    for a in A:
        t = math.radians(a); sx, cf = math.sin(t), math.cos(t)
        k = abs(sx)
        top.append((sx * .10, .02 + cf * .095, 1.425))
        sh.append((sx * (.175 + .05 * k), .01 + cf * .135, 1.335 - .02 * k))
        z = {0: 1.115, 24: 1.20, 52: 1.215, 80: 1.13, 104: 1.13, 128: 1.20, 152: 1.19, 180: 1.13}[a if a <= 180 else 360 - a]
        r = 1.0 if a else 1.0
        hem.append((sx * .262, .005 + cf * .185, z))
    def w(v, u):
        if v == 0:
            return {'chest': .6, 'neck': .4}
        s = math.sin(math.radians(A[u]))
        q = abs(s) ** 2 * (.25 if v == 1 else .5)
        return {'chest': 1 - q, 'armL' if s > 0 else 'armR': q}
    m.sheet([top, sh, hem], 'teal', 'teal2', .012, w, trim='teal2', closed=True)
    rows = [(1.335, .15, -.075, .02), (1.10, .205, -.165, .045), (.84, .20, -.205, .055), (.52, .135, -.24, .05), (.30, .06, -.255, .035), (.16, .004, -.265, .0)]
    grid = [[(-x, f + .03, z + (.02 if i < 4 else 0)), (-x * .55, f, z), (0, f - rg, z - .01), (x * .55, f, z), (x, f + .03, z + (.02 if i < 4 else 0))] for i, (z, x, f, rg) in enumerate(rows)]
    ws = [{'chest': 1}, {'ckB': .8, 'chest': .2}, {'ckB': .3, 'ckB2': .7}, {'ckB2': .5, 'ckB3': .5}, {'ckB3': 1}, {'ckB3': 1}]
    m.sheet(grid, lambda i, j: 'brass' if i == 4 else 'teal3', 'teal2', .012, lambda i, j: ws[i], trim='teal2')


IDLE = dict(root=(0, 0, -.015, 0, 2, 0), spine=(0, -4, 0), chest=(-3, -2, -4), neck=(2, 0, 4), head=(3, 4, 10), t1=(0, 0, 34), t2=(0, 0, 12), t3=(0, 0, 6),
            armL=(4, 8, 0), foreL=(-14, 8, 0), armR=(4, -8, 0), foreR=(-14, -8, 0), ik={'thighL': ('shinL', 'footL', (.13, .0, .11), (.25, 1, 0)), 'thighR': ('shinR', 'footR', (-.13, .03, .11), (-.25, 1, 0))}, abs={'footL': rot(0, 0, 18), 'footR': rot(0, 0, -18)})
