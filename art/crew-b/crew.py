"""python crew.py together|game [--draft]: the crew by torchlight, and each from behind as on a phone."""
import sys, os
from poses import *
from PIL import Image, ImageDraw
OUT = os.environ.get('CREW_OUT', '/tmp/crew-b'); DRAFT = '--draft' in sys.argv


def slabs(m, x0, x1, f0, f1, s=.55, seed=2):
    rnd = random.Random(seed); f = f0; r = 0
    while f < f1:
        x = x0 - (s / 2 if r % 2 else 0)
        while x < x1:
            m.box((x + s / 2, f + s / 2, -.05 - rnd.random() * .008), (s / 2 - .005, s / 2 - .005, .05), rnd.choice(['stone', 'stone2', 'stone3', 'stone2']), 'w'); x += s
        f += s; r += 1


def torch(m, x, f, z):
    """An iron ring on the wall, a wooden shaft, and a cut flame."""
    m.tube([(x, f, z - .1), (x, f + .13, z - .06)], [.02, .02], 5, 'ink', 'w', cap0=True)
    m.tube([(x, f + .10, z - .28), (x, f + .15, z + .1)], [.02, .034], 6, 'wood', 'w', cap0=True)
    L = [[m.vert((x + r * math.cos(k * math.pi / 3 + t), f + .16 + r * math.sin(k * math.pi / 3 + t), z + h), 'w') for k in range(6)] for r, h, t in ((.03, .09, 0), (.07, .17, .2), (.045, .28, .5), (.001, .42, .5))]
    m.loft(L, 'flame')


def crown(m, C, r=.16, tilt=0):
    """What they came for."""
    x, f, z = C; n = 12
    R = rot(-tilt, 0, 0)
    def ring(q, h, zig=0): return [m.raw(P(C) + R @ np.array([q * math.cos(2 * math.pi * k / n), q * math.sin(2 * math.pi * k / n), h + (zig if k % 2 == 0 else 0)]), 'w') for k in range(n)]
    m.loft([ring(r * .96, 0), ring(r, 0), ring(r * 1.0, .05), ring(r * 1.16, .10, .10), ring(r * 1.10, .10, .09), ring(r * .94, .05), ring(r * .96, 0)], 'crown')
    for k in range(6):
        a = 2 * math.pi * (k + .25) / 6
        p = P(C) + R @ np.array([r * 1.03 * math.cos(a), r * 1.03 * math.sin(a), .045]); m.box((p[0], -p[1], p[2]), (.018, .018, .018), 'red', 'w', rot(45, 45, 0))


def hand_at(name, pose, L, loc, yaw, reach=.08):
    mod = MODS[name]; R, T = mod.SK.solve(pose); s = 1 if L == 'L' else -1
    p = T['hand' + L] + R['hand' + L] @ P(mod.ARM_D * np.array([s, 1, 1]) * reach) + R['hand' + L] @ P(unit(mod.ARM_N) * np.array([s, 1, 1])) * .03
    p = rot(0, 0, yaw) @ p + P(loc); return (p[0], -p[1], p[2])


POSES['fox']['crew'] = dict(face='sly', yaw=0, expr=dict(gaze=(.40, -.28)), pose=mix(legs((.17, .04, .11), (-.09, .0, .11), lt=26, rt=-10), arms(F, (.28, -.02, .92), (-.30, .32, 1.08), ((-.5, .1, -.7), (-.6, -.5, 0)), ((.6, .75, .1), (.6, -.6, .1)), le=(1, -.7, .1), re=(-1, -.1, -1)),
    root=(-.03, 0, -.02, 0, -6, 0), spine=(0, 7, 0), chest=(-3, 5, 0), head=(12, 5, 18), t1=(-6, 0, 50), t2=(0, 0, 14), t3=(0, 0, 8), t5=(12, 0, 14)), held=dagger_r)
POSES['mouse']['crew'] = dict(face='delighted', yaw=0, pose=mix(legs((.095, .02, .08), (-.095, .0, .08), lp=12, rp=12, lt=16, rt=-16), arms(M, (.175, .28, .345), (-.175, .28, .345), ((-.25, .8, .4), (-.8, 0, .5)), ((.25, .8, .4), (.8, 0, .5)), le=(1, -.2, -.7), re=(-1, -.2, -.7)),
    root=(0, 0, .02, -6, 0, 0), chest=(-4, 0, 0), head=(-2, -5, 0), t1=(30, 0, 40), t2=(16, 0, 20), t4=(0, 0, 20)))
POSES['bat']['crew'] = dict(face='delighted', yaw=0, expr=dict(jaw=12, gaze=(-.05, -.25)), pose=mix(fan('L', (.56, .10, 1.36), {2: (1.02, .06, 2.05), 3: (1.52, .14, 1.52), 5: (1.05, .20, .62)}, hand=((.2, .5, .9), (0, 1, -.3)), elbow=(.3, -.3, -1)), fan('R', (.58, .16, 1.02), {2: (1.28, .14, 1.42), 3: (1.42, .26, .86), 5: (.86, .26, .30)}, hand=((.6, .6, .3), (0, .7, -.7)), elbow=(.5, -.3, -1)),
    legs((.10, .06, .07), (-.10, -.02, .07), lt=30, rt=-24, k=.8), root=(.02, 0, -.05, 6, -5, 0), spine=(4, -4, 0), chest=(6, -5, 0), neck=(4, 4, 0), head=(12, 12, 0)))
POSES['dachshund']['crew'] = dict(face='neutral', yaw=0, expr=dict(gaze=(-.2, -.3), smile=.45, lid=.34), pose=mix(legs((.12, .0, .075), (-.115, .02, .075), lt=18, rt=-18), arms(D, (.28, .10, .74), (-.45, .30, .90), ((-.6, .3, -.5), (-.4, -.8, 0)), ((.5, .8, .2), (.4, -.5, 0)), le=(1, -.6, 0), re=(-1, -.4, -.7)),
    root=(0, 0, 0, -4, 0, 0), spine=(-3, 0, 0), neck=(8, 0, 0), head=(12, 4, 12), t1=(0, 0, -20), t3=(0, 0, -18)))


def stone_scene(m):
    to_blender(m, m.v, 'stone', jitter=.05)


def together():
    reset(); s = Mesh()
    wall(s, -1.25, w=3.6, h=3.9, seed=8); slabs(s, -3.6, 3.6, -1.3, 2.6)
    m = s                                       # the plinth the bat has found
    m.box((0, -.86, .36), (.52, .30, .36), 'stone3', 'w'); m.box((0, -.84, .75), (.60, .35, .035), 'stone', 'w'); m.box((0, -.84, .05), (.60, .36, .05), 'stone2', 'w')
    for x in (-1.98, 1.98): torch(m, x, -1.12, 2.02)
    place('bat', 'crew', (0, -.80, .785), 0)
    place('fox', 'crew', (-.84, -.02, 0), 26); place('dachshund', 'crew', (.88, .06, 0), -34)
    place('mouse', 'crew', (.0, .55, 0), 0)
    crown(s, (.0, .55 + .40, .335), .128, 24)
    c = hand_at('dachshund', POSES['dachshund']['crew']['pose'], 'R', (.88, .06, 0), -34)
    candlestick(s, c)
    stone_scene(s)
    for x in (-1.98, 1.98): light('POINT', (x, -.86, 2.32), 34, (1, .58, .24), .07)
    light('POINT', (c[0], c[1] + .03, c[2] + .42), 5, (1, .7, .36), .03)
    light('AREA', (-1.6, 3.6, 3.0), 62, (1, .72, .46), 1.4, (0, 0, .9)); light('AREA', (3.2, 2.6, 2.4), 24, (.45, .58, 1), 2., (0, 0, .9))
    world((.08, .11, .26), .5)
    camera((0, 6.6, 1.40), (0, 0, 1.17), lens=54)
    w, h = (1200, 800) if DRAFT else (2400, 1600)
    render(f'{OUT}/crew.png', w, h, 24 if DRAFT else 90, transparent=False)
    Image.open(f'{OUT}/crew.png').save(f'{OUT}/crew.jpg', quality=92)


GAME = dict(
    fox=(mix(legs((.10, .20, .12), (-.10, -.22, .17), lp=-10, rp=36), arms(F, (.27, -.16, .86), (-.25, .14, .86)), root=(0, 0, -.01, 6, 0, 0), head=(-4, 0, -26), t1=(0, 0, 34), t2=(0, 0, 12), t3=(0, 0, 8), ckB=(8, 0, 0)), 'neutral'),
    mouse=(mix(MOUSE['sneaking']['pose'], t1=(30, 0, 52), t2=(12, 0, 20)), 'afraid'), bat=(mix(fan('L', (.42, -.04, 1.00), {2: (.98, -.35, .74), 3: (.84, -.52, .42), 5: (.30, -.34, .16)}), fan('R', (.42, -.04, 1.00), {2: (.98, -.35, .74), 3: (.84, -.52, .42), 5: (.30, -.34, .16)}), legs((.08, .14, .09), (-.07, -.10, .10), lp=-8, rp=30, k=.6), root=(0, 0, 0, 5, 5, 0), head=(0, 6, 20)), 'neutral'), dachshund=(mix(DOG['running']['pose'], t1=(-34, 0, 0), t2=(10, 0, 0), t3=(16, 0, 0)), 'delighted'))


def game():
    """The game's own camera (docs/FOX.md): 2.8 m behind, 0.4 m to the right, a little above; the picture as large as a phone's."""
    W, H = 844, 390; k = 1 if DRAFT else 2; ims = []
    for n in ('fox', 'mouse', 'bat', 'dachshund'):
        reset(); s = Mesh(); slabs(s, -1.7, 1.7, -3.4, 7.5)
        rnd = random.Random(4)
        for sx in (-1, 1):                      # the passage's sides, course by course
            z = 0; r = 0
            while z < 3.2:
                f = -3.4 - (.4 if r % 2 else 0)
                while f < 7.5:
                    d = .6 + rnd.random() * .3; s.box((sx * (1.72 + rnd.random() * .012), f + d / 2, z + .16), (.1, d / 2 - .005, .155), rnd.choice(['stone', 'stone2', 'stone3']), 'w'); f += d
                z += .32; r += 1
        wall(s, 7.5, w=1.7, h=3.2, seed=6); door(s, 7.3)
        t = Mesh()
        torch(t, 0, 0, 0); tv = [rot(0, 0, -90) @ v + P((1.62, 2.4, 1.95)) for v in t.v]; to_blender(t, tv, 'torch')
        tv = [rot(0, 0, 90) @ v + P((-1.62, 5.6, 1.95)) for v in t.v]; to_blender(t, tv, 'torch')
        s.box((0, 2, 3.3), (1.9, 5.8, .1), 'wood', 'w')
        for f in range(-2, 8, 2): s.box((0, f, 3.1), (1.75, .12, .12), 'wood', 'w')
        stone_scene(s)
        mod = MODS[n]; pose, face = GAME[n]; e, ears = face_of(mod, face); m = mod.build(e); v, R, T = mod.SK.skin(m, {**ears, **pose}); to_blender(m, v, n)
        light('POINT', (1.36, 2.4, 2.2), 34, (1, .62, .3), .06); light('POINT', (-1.36, 5.6, 2.2), 34, (1, .62, .3), .06)
        light('POINT', (.3, .5, 1.3), 5, (1, .75, .45), .1)            # the carried light
        light('AREA', (0, -3.0, 3.0), 26, (.62, .72, 1), 1.5, (0, 0, .8)); world((.12, .15, .28), .8)
        piv = np.array([.0, 0, 1.55]); cam = piv + np.array([.4, -2.8, .45]); camera(tuple(cam), tuple(cam + np.array([0, 1, -.12]) * 3), lens=36 / (2 * math.tan(math.radians(65) / 2) * W / H))
        p = f'{OUT}/_game_{n}.png'; render(p, W * k, H * k, 16 if DRAFT else 40, transparent=False); ims.append(Image.open(p).convert('RGB'))
    g = 40 * k; b = 16 * k; o = Image.new('RGB', (2 * W * k + 3 * g + 4 * b, 2 * H * k + 3 * g + 4 * b), (240, 232, 216)); d = ImageDraw.Draw(o)
    for i, im in enumerate(ims):
        x = g + (i % 2) * (W * k + 2 * b + g); y = g + (i // 2) * (H * k + 2 * b + g)
        d.rounded_rectangle((x, y, x + W * k + 2 * b, y + H * k + 2 * b), 52 * k, fill=(20, 20, 28))
        mk = Image.new('L', im.size, 0); ImageDraw.Draw(mk).rounded_rectangle((0, 0, im.width - 1, im.height - 1), 40 * k, fill=255); o.paste(im, (x + b, y + b), mk)
    o.save(f'{OUT}/game.jpg', quality=90)


if __name__ == '__main__':
    {'together': together, 'game': game}[sys.argv[1]]()
