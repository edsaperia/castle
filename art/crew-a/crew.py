"""The crew together: python crew.py torch | phone0..phone3 | phones"""
import importlib
import math
import os
import sys
import numpy as np
from crewkit import *
from guild import *
from props import R0, done, plan
from sheet import OUT

SP = int(os.environ.get('SP', 48))
STONE = '#e9e2d4'


def blocks(M, x0, x1, z0, z1, y, d, r, hole=None, bh=.34, bw=.62):
    """A wall of smooth pale blocks, told apart by tone more than by joints."""
    z, row = z0, 0
    while z < z1 - .02:
        h = min(bh, z1 - z)
        x = x0 - (bw / 2 if row % 2 else 0)
        while x < x1:
            a, b = max(x, x0), min(x + bw, x1)
            x += bw
            if b - a < .03:
                continue
            m = ((a + b) / 2, z + h / 2)
            if hole and hole(*m):
                continue
            k = hexrgb(STONE) * r.uniform(.86, 1.0) * A(1, r.uniform(.985, 1.0), r.uniform(.95, 1.0))
            M.box((m[0], y + d / 2 + r.uniform(-.012, .012), m[1]), (b - a - .004, d, h - .004), 'o', k, soft=0)
        z += h
        row += 1


def slabs(M, x0, x1, y0, y1, r, k=.7, a='#c9bda8', b='#b3a48e'):
    M.box(((x0 + x1) / 2, (y0 + y1) / 2, -.09), (x1 - x0 + 2, y1 - y0 + 2, .1), 'o', '#857a69')
    for i in range(int((x1 - x0) / k) + 1):
        for j in range(int((y1 - y0) / k) + 1):
            M.box((x0 + (i + .5) * k, y0 + (j + .5) * k, -.05 + r.uniform(-.004, .004)), (k - .008, k - .008, .1), 'o', hexrgb(a if (i + j) % 2 else b) * r.uniform(.9, 1.04), soft=0)


def arch(M, x, w, z, y, d, n=9, rr=.16):
    """A pointed arch of carved stone standing out of the wall."""
    pts = [(x - w / 2, 0), (x - w / 2, z)]
    R = w * .95
    for t in np.linspace(0, 1, n)[1:]:
        a = t * math.acos((R - w / 2) / R)
        pts.append((x - w / 2 + R - R * math.cos(a), z + R * math.sin(a)))
    pts += [(2 * x - p, q) for p, q in pts[-2::-1]]
    P = [(p, y, q) for p, q in pts]
    M.tube(P, [(rr * .8, rr)] * len(P), 'o', lambda i, c: hexrgb('#f0eadd') * (.93 + .07 * ((i + c) % 2)), n=6, up=(0, 1, 0), soft=.2)
    return pts


def torch(M, x, y, z, s=1.0):
    M.tube([(x, y, z - .36 * s), (x, y - .06 * s, z)], [.022 * s, .040 * s], 'o', '#5b4030', n=6, base=True)
    M.tube([(x, y - .055 * s, z - .05 * s), (x, y - .07 * s, z + .05 * s)], [.055 * s, .075 * s], 'o', '#3c3a40', n=8, mat=METAL, base=True)
    M.box((x, y + .03, z - .26 * s), (.09 * s, .06, .16 * s), 'o', '#3c3a40', mat=METAL)
    for k, c in ((1.0, '#ff8a1e'), (.62, '#ffd45a')):
        b = A(x, y - .07 * s - (1 - k) * .05, z + .05 * s)
        M.tube([b, b + A(0, 0, .07 * s * k), b + A(.01, 0, .16 * s * k), b + A(-.006, 0, .26 * s * k)], [.045 * s * k, .070 * s * k, .046 * s * k, .014 * s * k], 'o', c, n=7, tip=.05 * s * k, base=True, mat=GLOW, soft=1)


def scene():
    """What a torchlit night in the castle looks like."""
    from render import world
    world('#8fa3d8', .16)


def group():
    from render import fresh, put, light, camera, shoot, quad, plain
    import fox, mouse, bat, dachshund
    fresh(int(os.environ.get('TH', 4)))
    scene()
    r = np.random.default_rng(4)
    M = Model(R0)
    door = (0.0, 1.55, 1.75)

    def hole(x, z):
        u = abs(x - door[0]) / (door[1] / 2)
        return u < 1.0 and z < door[2] + 1.05 * math.sqrt(max(0, 1 - u ** 1.5))
    blocks(M, -4, 4, 0, 4.4, 1.35, .3, r, hole)
    slabs(M, -4.2, 4.2, -5, 4.5, r)
    arch(M, 0, 1.62, 1.72, 1.34, .3)
    arch(M, 0, 1.98, 1.72, 1.30, .3, rr=.10)
    for x in (-1.72, 1.72):
        torch(M, x, 1.30, 2.02, 1.25)
        for q, w in ((.10, .30), (.22, .24)):
            M.box((x * 1.62, 1.22, q), (w * 1.6, .34, .20), 'o', '#efe8da', soft=0)
        M.tube([(x * 1.62, 1.22, .2), (x * 1.62, 1.22, 4.4)], [.155, .155], 'o', '#efe8da', n=10, soft=.7)
    # an old beam, for the bat
    M.box((-.05, .30, 2.50), (5.6, .19, .19), 'o', '#6d4e38')
    blocks(M, -1.6, 1.6, 0, 3.4, 3.6, .2, r)
    put(done(M))
    # the four
    def show(c, name, at, yaw, **k):
        m, p, y, props = c.pose(name)
        put(m.finish(p), at, yaw if yaw is not None else y)
        return m, props
    dm, dp = show(dachshund, 'idle', (-.06, -.30, 0), 6)
    put(dp[0], (-.06, -.30, 0), 6)
    show(fox, 'idle', (.90, -.10, 0), -20)
    # the mouse, on tiptoe to see the plan
    p = mouse.P('alert', at=(0, 0, .03), hips=(-4, 0, 0), head=(-10, -6, 20), fl=40)
    for s, sg, y in (('L', 1, -.02), ('R', -1, .03)):
        p.reach(mouse.LEG[s], (sg * .055, y, .058), (0, -1, 0), euler(22, 0, sg * 8), rest_bend=(0, -1, 0))
        p.reach(mouse.ARM[s], (sg * .05, -.165, .43), (sg, .3, -.4), p.paw(s, (-sg * .6, -.3, .7), (-sg * .3, .8, 0)))
    mouse.finish_pose(p, None, [(-a, b, c) for a, b, c in mouse.TAIL_REST])
    m = mouse.make('alert', curl=(.55, .55), face_extra=dict(look=(.35, .22), jaw=0, smile=.5))
    put(m.finish(p), (-.86, -.42, 0), 14)
    show(bat, 'own', (-.62, .30, .54), 12)
    # light: two torches, a candle on a cap and one in a paw, and a little moon
    for x in (-1.72, 1.72):
        light('POINT', (x, 1.02, 2.25), power=40, col='#ffa85c', size=.10)
    light('POINT', (.2, -1.3, 2.7), power=34, col='#ffc48c', size=.5)
    light('AREA', (-3.2, -4.6, 3.6), (0, 0, .9), 95, '#ffd0a0', 2.2)
    light('AREA', (3.6, -3.2, 2.6), (0, 0, .9), 26, '#9fb6ff', 2.5)
    light('POINT', (0, 2.6, 1.9), power=22, col='#8fa8ff', size=.6)
    light('POINT', (-.06, -.62, 1.62), power=1.6, col='#ffb45e', size=.03)
    light('POINT', (1.0, -.50, 1.30), power=1.3, col='#ffb45e', size=.03)
    camera((.0, -6.2, 1.50), (.0, 0, 1.13), 66)
    shoot(f'{OUT}/crew-torch.png', 1800, 1500, SP)


def walking(c, name):
    """A step, from behind: the picture the player sees most."""
    f = 'neutral'
    p = c.stand(f)
    hip = c.RIG.at('thighL')[2]
    a, z = hip * .42, c.RIG.at('footL')[2]
    x = c.RIG.at('footL')[0]
    p.move = A(0, 0, -hip * .05)
    p.solved = None
    for s, sg in (('L', 1), ('R', -1)):
        p.reach(c.LEG[s], (sg * x * .8, -sg * a, z + (0 if sg > 0 else hip * .12)), (0, -1, 0), euler(0 if sg > 0 else 42, 0, 0), rest_bend=(0, -1, 0))
        h = c.RIG.at('hand' + s)
        if name != 'bat':
            p.reach(c.ARM[s], (h[0] * .82, sg * hip * .30 - .04, h[2] + .02), (sg, .8, 0), None)
        else:
            p.reach(c.ARM[s], (sg * .085, -.205, .565), (sg, .1, -.6), None)
    if name == 'mouse':
        c.finish_pose(p, None)
    elif name != 'bat':
        p.chain(c.TAIL, c.TAIL_REST)
    return c.make(f, wind=(0, 5, 1)).finish(p)


def phone(i):
    from render import fresh, put, light, camera, shoot
    name = ['fox', 'mouse', 'bat', 'dachshund'][i]
    c = importlib.import_module(name)
    fresh(int(os.environ.get('TH', 1)))
    scene()
    r = np.random.default_rng(9 + i)
    M = Model(R0)
    slabs(M, -2.1, 2.1, -11, 4, r)
    # a passage two cells wide: walls either side, arches across it
    for sg in (1, -1):
        N = Model(R0)
        blocks(N, -4.5, 11, 0, 4.0, 0, .3, r)
        f = done(N)
        q = rz(-90 if sg > 0 else 90)
        f['P'] = f['P'] @ q.T + A(sg * 2.0, 0 if sg > 0 else 0, 0) + (A(0, 0, 0) if sg > 0 else A(0, 0, 0))
        f['N'] = f['N'] @ q.T
        if sg < 0:
            f['P'] = f['P'] - A(0, 6.5, 0)
        put(f)
    for y in (-2.2, -5.2, -8.2):
        arch(M, 0, 3.6, 1.9, y, .3, rr=.2)
    N = Model(R0)
    blocks(N, -2.2, 2.2, 0, 4.4, -11, .3, r)
    put(done(N))
    torch(M, -1.72, -1.2, 1.95), torch(M, 1.72, -4.0, 1.95), torch(M, -1.72, -7.0, 1.95)
    M.box((0, 0, 4.1), (4.4, 24, .2), 'o', '#cfc6b6')
    put(done(M))
    for x, y in ((-1.5, -1.2), (1.5, -4.0), (-1.5, -7.0)):
        light('POINT', (x, y, 2.15), power=42, col='#ffa85c', size=.1)
    light('POINT', (.35, -.9, 1.15), power=5, col='#ffc27a', size=.05)
    light('AREA', (1.4, 3.4, 3.2), (0, 0, .8), 70, '#ffe0c0', 1.4)
    put(walking(c, name), (0, 0, 0), 0)
    # the game's own camera: 2.8 m behind, .4 to the right, 2 m up, looking a little down
    k = dict(fox=1.0, mouse=.80, bat=.9, dachshund=.95)[name]
    camera((-.42, 3.0 * k, 1.46 * k + .45), (-.40, -2.4, .56 * k), 20)
    shoot(f'{OUT}/phone{i}.png', 844, 390, SP)


def phones():
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (1800, 900), '#f6efe0')
    for i in range(4):
        m = Image.open(f'{OUT}/phone{i}.png').convert('RGBA')
        o = Image.new('RGBA', m.size)
        g = ImageDraw.Draw(o)
        g.ellipse((46, 214, 186, 354), outline=(255, 250, 235, 200), width=3)
        g.ellipse((92, 230, 148, 286), fill=(255, 250, 235, 215))
        g.rounded_rectangle((784, 12, 828, 56), 12, fill=(255, 250, 235, 215))
        g.ellipse((796, 24, 816, 44), outline=(60, 55, 60, 255), width=5)
        m = Image.alpha_composite(m, o)
        x, y = 28 + (i % 2) * 888, 28 + (i // 2) * 430
        g = ImageDraw.Draw(im)
        g.rounded_rectangle((x - 14, y - 12, x + 857, y + 401), 44, fill='#23202a')
        k = Image.new('L', m.size, 0)
        ImageDraw.Draw(k).rounded_rectangle((0, 0, 843, 389), 32, fill=255)
        im.paste(m.convert('RGB'), (x, y), k)
    im.save(f'{OUT}/crew-phone.jpg', quality=88)


if __name__ == '__main__':
    a = sys.argv[1]
    group() if a == 'torch' else phones() if a == 'phones' else phone(int(a[-1]))
