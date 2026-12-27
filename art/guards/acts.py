"""What each house's guard is known by, and how he looks when he has been knocked out."""
from houses import *

Z0 = A(0, 0, 0)


def star(at, r=.055, turn=0, col='#ffc933'):
    M = Model(PROP); q = [(math.cos(rad(90 + 36 * i)) * r * (1 if i % 2 == 0 else .45), math.sin(rad(90 + 36 * i)) * r * (1 if i % 2 == 0 else .45)) for i in range(10)]
    slab(M, q, .016, col, GLOW); return moved(M.finish(Pose(PROP)), rz(turn) @ rx(10), at)


def stars(c, r=.24, n=5, tilt=12, face=0):
    out = []
    for i in range(n): t = 2 * math.pi * i / n + .4; p = rx(tilt) @ A(math.cos(t) * r, math.sin(t) * r, .02 * math.sin(3 * t)); out.append(star(A(*c) + p, .075 if i % 2 else .058, (i % 3 - 1) * 14 + face))
    return out


def zed(at, k=.10, turn=0, col='#ffffff'):
    M = Model(PROP); w = k * .26
    for q in ([(-k / 2, k / 2), (k / 2, k / 2), (k / 2, k / 2 - w), (-k / 2, k / 2 - w)], [(-k / 2, -k / 2 + w), (k / 2, -k / 2 + w), (k / 2, -k / 2), (-k / 2, -k / 2)], [(k / 2 - w * .1, k / 2 - w * .6), (k / 2 - w * 1.5, k / 2 - w * .6), (-k / 2 + w * .1, -k / 2 + w * .6), (-k / 2 + w * 1.5, -k / 2 + w * .6)]):
        M.box((np.mean([p[0] for p in q]), 0, np.mean([p[1] for p in q])), (.001, .001, .001), 'root', col); slab(M, q, .010, col, GLOW)
    return moved(M.finish(Pose(PROP)), rz(turn) @ ry(12), at)


def zeds(at, d=(.10, -.02, .13), col='#ffffff'): return [zed(A(*at) + A(*d) * i, .075 + .035 * i, 8 * i, col) for i in range(3)]


def lay(hs, at, yaw, z=.03): return (rz(yaw) @ rx(-90), A(at[0], at[1], z))       # a halberd on the floor


# ---------------------------------------------------------------- habits
def nibbling(B, hs, tail=None):
    p, at = attention(B, hs, chin=16, lean=8, tail=tail); m = A(0, -.33, B.H0[2] + .02)
    for S, g in (('L', 1), ('R', -1)): grip(p, S, m + A(g * .05, 0, 0), (-g * .25, -.4, .9), (-g, 0, 0), (g, .3, -.5))
    M = Model(PROP); M.disc((0, 0, 0), .075, 9, 'root', '#c98a45', thick=.03, mat=FUR); M.disc((0, .002, 0), .075, 9, 'root', '#c98a45', normal=(0, 1, 0), thick=.02, mat=FUR)
    for x, z in ((.02, .03), (-.03, .01), (.015, -.03)): M.ball((x, -.032, z), .010, 'root', '#5b3420', n=4, rows=3)
    crumbs = Model(PROP)
    for i, (x, y) in enumerate(((-.12, -.42), (.05, -.50), (.16, -.38), (-.02, -.36), (.24, -.52))): crumbs.ball((x, y, .010), .013 + .004 * (i % 2), 'root', '#c98a45', n=4, rows=3)
    q = Pose(PROP); at.update(pole=(rz(150) @ ry(5), A(-.52, .02, 0)), lamp=(np.eye(3), A(.46, -.20, .30)), more=[moved(M.finish(q), rx(-14), m), crumbs.finish(q)]); return p, at


def hanging(B, hs, tail=None, out=False):
    """Upside down from a beam: turned over sideways, so that he still faces us. Out cold, he holds on by one foot."""
    top = 1.95; lean = 15 if out else 0; h = top - .02 - B.b['leg']; p = Pose(B.rig, at=(-.10 if out else 0, 0, h - B.b['leg']), turn=(0, 180 + lean, 0), head=(-24 if out else 10, 0, 0), chest=(-4, 0, 0)); p.solve()
    if out:
        p.reach(('thighR', 'shinR', 'footR'), A(.06, 0, top - .07), (0, -1, 0), ry(180)); p.reach(('thighL', 'shinL', 'footL'), p.where('thighL') + A(-.13, -.10, .10), (0, -.3, 1), ry(120))
        for S, g in (('L', 1), ('R', -1)): s = p.where(f'arm{S}'); p.reach((f'arm{S}', f'fore{S}', f'hand{S}'), s + A(-g * .10, -.05, -.32), (-g, .2, 0), p.paw(S, (0, 0, -1), (g, 0, 0)))
    else:
        for S, g in (('L', 1), ('R', -1)): grip(p, S, A(-g * .055, -.27, p.where('chest')[2] + .02), (g * .9, -.2, .1), (0, 1, 0), (-g, .2, -.4))
    M = Model(PROP); M.box((0, 0, top + .06), (2.6, .14, .13), 'root', '#6b4630'); more = [M.finish(Pose(PROP))]
    if out: more += stars(p.where('head') + A(.02, 0, -.40), .24)
    return p, dict(pole=None if out else (rz(160), A(-.66, .22, 0)), lamp=(np.eye(3), A(.58, -.02, top)), more=more)


def marching(B, hs, tail=None):
    """In step, with his nose to the back before him."""
    p, at = attention(B, hs, chin=2, lean=6, tail=tail); L = B.b['leg']; p.reach(('thighL', 'shinL', 'footL'), A(B.x, -.17, .075), (0, -1, .2), rx(-16)); p.reach(('thighR', 'shinR', 'footR'), A(-B.x, .16, .095), (0, -1, .1), rx(36)); return p, at


def sniffing(B, hs, tail=None):
    p = Pose(B.rig, at=(0, .10, -.04), turn=(46, 0, 0), spine=(24, 0, 0), chest=(18, 0, 0), neck=(16, 0, 0), head=(-52, 0, 8)); p.solve(); L = B.b['leg']
    for S, g in (('L', 1), ('R', -1)): p.reach((f'thigh{S}', f'shin{S}', f'foot{S}'), A(g * .13, -.10 + .30 * (g < 0), .05), (g * .2, -1, 0), np.eye(3))
    x = B.b['w'] + .16; grip(p, 'R', A(-x - .10, -.34, .56), (.3, -1, 0), (-1, -.2, 0), (-1, .4, 0)); l = A(x + .06, -.42, .42); grip(p, 'L', l, (0, -1, -.2), (-.2, 0, -1), (1, .6, 0))
    M = Model(PROP)
    for i in range(4): c = A(-.06 + .10 * (i % 2), -.80 - .22 * i, .004); M.disc(c, .040, 7, 'root', '#8a7a68', normal=(0, 0, 1), up=(0, -1, 0), thick=.003, mat=FUR); [M.disc(c + A(dx, -.050 + abs(dx) * .4, 0), .015, 5, 'root', '#8a7a68', normal=(0, 0, 1), up=(0, -1, 0), thick=.003, mat=FUR) for dx in (-.032, 0, .032)]
    return p, dict(pole=(rz(180) @ rx(-6), A(-x - .10, -.30, 0)), lamp=(np.eye(3), l), more=[M.finish(Pose(PROP))])


def honking(B, hs, tail=None):
    def shout(c):
        M = Model(PROP)
        for a in (-32, 0, 32): d = rx(a) @ A(0, -1, 0); M.tube([c + d * .10, c + d * .22], [.010, .026], 'root', '#b3202f', n=5, base=True, tip=.01, mat=CLOTH)
        return M.finish(Pose(PROP))
    p = Pose(B.rig, at=(0, .04, 0), chest=(14, 0, 0), spine=(8, 0, 0), neck=(34, 0, 0), neck2=(16, 0, 0), head=(-52, 0, 0)); p.solve(); x = B.b['w'] + B.b['arm']
    grip(p, 'R', A(-x - .06, -.10, B.sh - .08), (.35, -1, 0), (-1, -.3, 0), (-1, .6, -.4)); l = A(x * .95, -.22, B.sh - .10); grip(p, 'L', l, (0, -1, -.25), (-.2, 0, -1), (1, .6, -.3))
    return p, dict(pole=(rz(180), A(-x - .06, -.10, 0)), lamp=(np.eye(3), l), more=[shout(p.where('head', B.H0 + A(0, -.36, .02)))])


def dozing(B, hs, tail=None):
    x = B.b['w'] * .55; p = Pose(B.rig, turn=(4, -7, 0), at=(-.03, 0, 0), chest=(8, -4, 0), neck=(14, -6, 0), head=(18, -14, 0)); p.solve(); P0 = A(-.36, -.24, 0)
    grip(p, 'R', P0 + A(0, 0, B.sh - .02), (.8, -.6, 0), (-.6, -.8, 0), (-1, .1, -.6)); grip(p, 'L', P0 + A(0, 0, B.sh - .13), (-.9, -.4, 0), (.4, -.9, 0), (1, .1, -.6))
    if tail: p.chain([f'tail{i}' for i in range(5)], tail)
    return p, dict(pole=(rz(180) @ ry(2), P0), lamp=(np.eye(3), A(.44, -.16, .30)), more=zeds(p.where('head') + A(.24, -.10, .40), col='#7a5c9e'))


def swivelled(B, hs, tail=None):
    p, at = attention(B, hs, turn=148, chin=0, lean=-2, look=192); c = p.where('head') + A(0, 0, .52); M = Model(PROP); a = np.linspace(math.radians(40), math.radians(-215), 15)
    P = [(math.cos(t) * .27, math.sin(t) * .27, 0) for t in a]; M.tube(P, [.014] * 15, 'root', '#7b5a86', n=5, base=True, tip=.01, mat=CLOTH); e, d_ = A(*P[-1]), unit(A(*P[-1]) - A(*P[-2])); M.tube([e, e + d_ * .10], [.045, .004], 'root', '#7b5a86', n=6, base=True, tip=.004, mat=CLOTH)
    at['more'] = [moved(M.finish(Pose(PROP)), rx(14), c)]; return p, at


RUBS = .34      # how far behind his place the wall, the pillar or the door-post is


def scratching(B, hs, tail=None):
    """Against a door-post, eyes shut."""
    p = Pose(B.rig, at=(.02, RUBS - B.b['d'] * 1.12, -.07), turn=(-5, 0, 4), chest=(-6, 5, 0), neck=(-6, 0, 0), head=(-16, 8, -8)); p.solve()
    for S, g in (('L', 1), ('R', -1)): p.reach((f'thigh{S}', f'shin{S}', f'foot{S}'), A(g * B.x * 1.25, -.14, .05), (g * .35, -1, .1), rz(g * 14))
    x = B.b['w'] + B.b['arm']; grip(p, 'R', p.where('spine') + A(-.07, -B.b['d'] * 1.36, .02), (-1, -.2, -.4), (.9, -.1, .2), (0, 1, 0)); l = A(x * 1.02, -.10, B.sh - B.b['arm'] * 1.35); grip(p, 'L', l, (.2, .8, 0), (0, 0, -1), (-1, 0, -.2))
    M = Model(PROP); M.box((0, RUBS + .10, 1.10), (.20, .20, 2.2), 'root', '#d9d4c6'); M.box((0, RUBS + .10, 2.26), (.30, .30, .14), 'root', '#e6e1d4')
    return p, dict(pole=(rz(180), A(-x - .12, -.05, 0)), lamp=(np.eye(3), l), more=[M.finish(Pose(PROP))])


def swaggering(B, hs, tail=None):
    p, at = attention(B, hs, chin=-26, lean=-8, tail=tail); x = B.b['w'] + B.b['arm']
    p.reach(('thighL', 'shinL', 'footL'), A(B.x, -.44, .36), (0, -.4, 1), rx(-52)); p.reach(('thighR', 'shinR', 'footR'), A(-B.x, .06, .05), (0, -1, 0), np.eye(3)); return p, at


# ---------------------------------------------------------------- knocked out
def on_back(B, hs, tail=None, legs=70, head=(-14, 0, 14), knee=26):
    d = B.b['d']; p = Pose(B.rig, at=(0, 0, d * 1.02 - B.b['leg']), turn=(-88, 0, 0), head=head, thighL=(-legs, 0, 0), thighR=(-legs - 12, 0, 0), shinL=(knee - 6, 0, 0), shinR=(knee + 6, 0, 0)); p.solve(); c = p.where('chest')
    for S, g in (('L', 1), ('R', -1)): p.reach((f'arm{S}', f'fore{S}', f'hand{S}'), c + A(g * (B.b['w'] + B.b['arm'] * 1.25), .10 + .10 * (g > 0), -.06), (g, .4, .5), p.paw(S, (g, .5, 0), (0, 0, 1)))
    return p, dict(pole=None, lamp=(rz(20) @ ry(90), A(.70, -.10, .10)), more=stars(p.where('head') + A(0, .34, .16), .24, tilt=70, face=-95))


def on_front(B, hs, tail=None):
    d = B.b['d']; p = Pose(B.rig, at=(0, 0, d * 1.1 - B.b['leg']), turn=(87, 0, 0), neck=(-12, 0, 0), head=(-58, 0, 0), thighL=(6, 0, 4), thighR=(-2, 0, -6)); p.solve(); c = p.where('chest')
    for S, g in (('L', 1), ('R', -1)): p.reach((f'arm{S}', f'fore{S}', f'hand{S}'), c + A(g * (B.b['w'] + B.b['arm'] * .9), -.30, -.08), (g, .2, .3), p.paw(S, (g * .3, -1, 0), (0, 0, -1)))
    return p, dict(pole=None, lamp=(rz(-20) @ ry(-90), A(.66, -.30, .10)), more=stars(p.where('head') + A(0, -.04, .46), .25))


def as_a_rug(B, hs, tail=None):
    """Flat on his front with everything out to the sides, as in front of a fire."""
    p, at = on_front(B, hs); p.solved = None; p.rots['head'] = euler(-70, 0, 0)
    for S, g in (('L', 1), ('R', -1)): p.rots[f'thigh{S}'] = euler(0, -g * 34, 0); p.rots[f'shin{S}'] = euler(0, g * 6, 0); p.rots[f'foot{S}'] = euler(50, 0, g * 20)
    p.solve(); c = p.where('chest')
    for S, g in (('L', 1), ('R', -1)): p.reach((f'arm{S}', f'fore{S}', f'hand{S}'), c + A(g * (B.b['w'] + B.b['arm'] * 1.3), -.20, -.10), (g * .3, .6, .3), p.paw(S, (g, -.5, 0), (0, 0, -1)))
    return p, at


def sat_down(B, hs, tail=None, neck=(0, 0, 0), neck2=(0, 0, 0), head=(16, 14, 0), lean=-10, ring=(0, 0, .42)):
    p = Pose(B.rig, at=(0, 0, .13 - B.b['leg']), turn=(lean, 0, 0), chest=(8, 0, 0), neck=neck, neck2=neck2, head=head, thighL=(-86 - lean, 0, 14), thighR=(-86 - lean, 0, -14), footL=(-10, 0, 10), footR=(-10, 0, -10)); p.solve(); c = p.where('chest')
    for S, g in (('L', 1), ('R', -1)): p.reach((f'arm{S}', f'fore{S}', f'hand{S}'), A(g * (B.b['w'] + B.b['arm'] * 1.05), -.10, .06), (g, .5, 0), p.paw(S, (g * .4, -1, 0), (0, 0, -1)))
    return p, dict(pole=None, lamp=(rz(20) @ ry(90), A(.66, -.28, .10)), more=stars(p.where('head') + A(*ring), .24))


def curled(B, hs, tail=None):
    p, at = sat_down(B, hs, lean=6, head=(38, 10, 0)); at['more'] = zeds(p.where('head') + A(.26, -.12, .34)); at['lamp'] = (np.eye(3), A(.58, -.10, .30)); return p, at


def rung(B, hs, tail=None):
    """The helmet still sounding."""
    p, at = on_back(B, hs, tail, legs=62); c = p.where('head', B.H0 + A(0, .0, .40)); M = Model(PROP)
    for i, r in enumerate((.17, .24, .31)):
        M.tube([c + A(0, math.cos(t) * r * .55 + .02, math.sin(t) * r + .02) for t in np.linspace(.55, 1.45, 7)], [.004, .008, .010, .011, .010, .008, .004], 'root', '#ffe9b0', n=4, mat=GLOW)
    at['more'] = at['more'] + [M.finish(Pose(PROP))]; return p, at


# house: (habit's pose, face, extra), (knock-out's pose, face, extra); the camera's height and width for each
ACTS = {
    'crumb': (dict(pose=nibbling, face='pleased'), dict(pose=rung, face='dazed')),
    'dangle': (dict(pose=hanging, face='proud'), dict(pose=lambda B, hs, tail=None: hanging(B, hs, tail, True), face={**heads.FACES['asleep'], 'jaw': 24})),
    'drool': (dict(pose=sniffing, face='proud'), dict(pose=on_front, face='asleep')),
    'honk': (dict(pose=honking, face={**heads.FACES['awake'], 'jaw': 34}), dict(pose=lambda B, hs, tail=None: sat_down(B, hs, tail, neck=(30, 40, 0), neck2=(34, 58, 0), head=(20, 40, 0), ring=(.10, 0, .30)), face='dazed')),
    'nod': (dict(pose=dozing, face='asleep'), dict(pose=curled, face='asleep')),
    'fleece': (dict(pose=marching, face='proud'), dict(pose=lambda B, hs, tail=None: on_back(B, hs, tail, legs=92, knee=0), face='asleep')),
    'hoot': (dict(pose=swivelled, face='awake'), dict(pose=lambda B, hs, tail=None: sat_down(B, hs, tail, head=(0, 34, 0), ring=(.06, 0, .40)), face='dazed')),
    'scratch': (dict(pose=scratching, face='pleased'), dict(pose=as_a_rug, face='asleep')),
    'swank': (dict(pose=swaggering, face={**heads.FACES['proud'], 'up': 4, 'low': -20}), dict(pose=sat_down, face='dazed')),
}


def act(key, which): return figure(key, **ACTS[key][which])
