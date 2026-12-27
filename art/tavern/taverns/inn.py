"""The coaching inn: a real fire, a settle, copper, a pie, travellers' trunks, and somebody's socks drying over the hearth."""
from kit import *

RIGHT = 4.5     # the wall goes on past the picture's edge, for the table stands aside at home

CREAM = stuff('limewash', 0xa98e63, 0xe3cda0, 0.92, scale=2.2, bump=0.3, accent=0xcbb183, wear=0.7, grime=0.35)
RED = stuff('ox-blood panels', 0x3d0f0b, 0x7d2a1c, 0.55, scale=5, stretch=(9, 9, 1), bump=0.3, coat=0.15, accent=0x5c1b12)
RED_ACROSS = stuff('ox-blood rails', 0x3d0f0b, 0x7d2a1c, 0.55, scale=5, stretch=(1, 9, 9), bump=0.3, coat=0.15, accent=0x5c1b12)
STONE = stuff('hearth stone', 0x59503f, 0xa89a7f, 0.85, scale=3, bump=0.5, accent=0x7f735d)
SOOT = stuff('soot', 0x090706, 0x2a211a, 0.95, scale=4, bump=0.5)
BRICK = stuff('brick', 0x5a2415, 0xa14c2c, 0.9, scale=6, bump=0.5, accent=0x7a3520)
LOG = stuff('log', 0x1a100a, 0x5a3c22, 0.9, scale=7, stretch=(1, 7, 7), bump=0.8)
GINGHAM = stuff('red cotton', 0x7c1c1a, 0xc4473a, 0.95, scale=30, bump=0.2)
CUSHION = stuff('green cushion', 0x1d3a22, 0x4d7a45, 0.9, scale=20, bump=0.3)
CRUST = stuff('pie crust', 0x9a5a1e, 0xe8b25e, 0.6, scale=9, bump=0.4, accent=0xc98a3c)
FILLING = stuff('filling', 0x4a130f, 0x9a2c20, 0.25, scale=14, bump=0.5, coat=0.6)
PEAR = stuff('pear', 0x7d8a24, 0xd6cf5a, 0.4, scale=6, bump=0.1, accent=0xb0ac3c)
TRUNK = stuff('trunk leather', 0x2c1509, 0x6d3f1c, 0.45, scale=6, bump=0.25, coat=0.2)
TRUNK_2 = stuff('trunk, blue', 0x101e2e, 0x2c4a6a, 0.5, scale=6, bump=0.25, coat=0.2)
FELT = stuff('hat felt', 0x2a201c, 0x5c4a40, 0.95, scale=14, bump=0.2)
CROSSED = stuff('dartboard red', 0x6d1512, 0xb93327, 0.9, scale=18, bump=0.3)
COACH_RED = stuff('waistcoat', 0x6d1214, 0xbf302a, 0.9, scale=14, bump=0.2)
COACH_HAT = stuff('coach hat', 0x7d5020, 0xd29c54, 0.9, scale=14, bump=0.2)
COACH_CAPE = stuff('box coat', 0x2c5a78, 0x6ea2be, 0.95, scale=14, bump=0.3, accent=0x457b98)
WHITEWARE = stuff('white china', 0xcfc6b2, 0xf4eee0, 0.15, scale=4, bump=0.02, coat=0.8)
SOCKS = [stuff(f'sock {k}', dark, light, 0.98, scale=26, bump=0.5) for k, (dark, light) in enumerate(((0x0f5f5a, 0x2aa89c), (0x9a6410, 0xe9ad2c), (0x4a1f6d, 0x8c4fc0), (0x7d1f14, 0xc9482f)))]
STRIPE = stuff('sock stripe', 0xc8bba2, 0xf0e6d0, 0.98, scale=26, bump=0.5)

HEARTH = dict(x0=1.18, x1=2.62, front=BACK - 0.42, open0=1.42, open1=2.38, top=1.02)


def walls():
    x0, x1, z0, z1 = window_hole(CREAM, wobble=0.03, right=RIGHT)
    splay(CREAM, x0, x1, z0, z1)
    w = WINDOW
    pane(0.24)
    # Square panes, clean ones, and a cushion on the sill.
    y = BACK + 0.22
    wide, high = w['wide'] * 0.8, w['high'] * 0.84
    bars = [box((0.028, 0.03, high), (w['x'] + k * wide / 3, y, w['z'])) for k in (-1.5, -0.5, 0.5, 1.5)] + [box((wide, 0.03, 0.028), (w['x'], y, w['z'] + k * high / 4)) for k in (-2, -1, 0, 1, 2)]
    joined('glazing bars', bars, WHITEWARE, bevel=0.004, exported=False)
    put('sill', box((w['wide'] + 0.36, 0.36, 0.05), (w['x'], BACK - 0.02, z0 - 0.03)), RED_ACROSS, bevel=0.014)
    rod = z1 + 0.12
    put('curtain rod', tube([(x0 - 0.22, BACK - 0.1, rod), (x1 + 0.22, BACK - 0.1, rod)], 0.013, 10), BRASS, smooth=True)
    drape('curtain left', x0 - 0.2, x0 + 0.24, BACK - 0.1, z0 - 0.02, rod, GINGHAM, pleats=5, deep=0.028, gathered=0.75, seed=2, exported=False)
    drape('curtain right', x1 - 0.24, x1 + 0.2, BACK - 0.1, z0 - 0.02, rod, GINGHAM, pleats=5, deep=0.028, gathered=-0.75, seed=3, exported=False)
    drape('pelmet', x0 - 0.21, x1 + 0.21, BACK - 0.13, rod - 0.13, rod + 0.02, GINGHAM, pleats=9, deep=0.018, seed=4, exported=False)

    put('left wall', shape([(LEFT, -4.6, 0), (LEFT, BACK, 0), (LEFT, BACK, CEILING), (LEFT, -4.6, CEILING)], [(0, 1, 2, 3)]), CREAM, wobble=0.03, subdivide=6)
    # Panelled to the waist, and black timbers over it.
    for k in range(11):
        x = LEFT + 0.18 + k * 0.36
        if HEARTH['x0'] - 0.1 < x < HEARTH['x1'] + 0.1:
            continue
        put(f'panel {k}', box((0.27, 0.03, 0.62), (x, BACK - 0.035, 0.48)), RED, bevel=0.012, exported=False)
    flat('panels', [(LEFT, BACK - 0.03, 0), (HEARTH['x0'], BACK - 0.03, 0), (HEARTH['x0'], BACK - 0.03, 0.96), (LEFT, BACK - 0.03, 0.96)], RED)
    put('panel back', box((HEARTH['x0'] - LEFT, 0.02, 0.96), ((HEARTH['x0'] + LEFT) / 2, BACK - 0.012, 0.48)), RED, exported=False)
    put('panel rail', box((HEARTH['x0'] - LEFT, 0.07, 0.07), ((HEARTH['x0'] + LEFT) / 2, BACK - 0.04, 0.98)), RED_ACROSS, bevel=0.016)
    put('left panels', box((0.04, 6, 0.96), (LEFT + 0.02, -1.1, 0.48)), RED, bevel=0.01)
    put('left rail', box((0.09, 6, 0.07), (LEFT + 0.03, -1.1, 0.98)), RED_ACROSS, bevel=0.014)
    for name, x in (('post 1', -0.98), ('post 2', 1.08)):
        put(name, box((0.15, 0.12, CEILING - 1), (x, BACK, 1 + (CEILING - 1) / 2)), OAK_UP, bevel=0.014, wobble=0.02, subdivide=4)
    put('corner post', box((0.18, 0.18, CEILING), (LEFT + 0.05, BACK - 0.05, CEILING / 2)), OAK_UP, bevel=0.016, wobble=0.02, subdivide=4)
    put('wall plate', box((RIGHT - LEFT, 0.15, 0.17), ((RIGHT + LEFT) / 2, BACK - 0.02, CEILING - 0.06)), OAK, bevel=0.014, wobble=0.02, subdivide=5)

    # Flags underfoot.
    y, k = -4.2, 0
    while y < BACK:
        x = LEFT - rng.uniform(0, 0.3)
        deep = rng.uniform(0.42, 0.55)
        while x < RIGHT:
            wide_ = rng.uniform(0.45, 0.75)
            put(f'flag {k}', box((wide_ - 0.02, deep - 0.02, 0.05), (x + wide_ / 2, y + deep / 2, -0.025 + rng.uniform(-0.004, 0.004))), STONE, bevel=0.012, exported=False)
            x += wide_
            k += 1
        y += deep
    flat('floor', [(LEFT, -4.6, 0), (RIGHT, -4.6, 0), (RIGHT, BACK, 0), (LEFT, BACK, 0)], STONE)
    dark_behind()
    put('ceiling', shape([(LEFT, -4.6, CEILING + 0.035), (LEFT, BACK, CEILING + 0.035), (RIGHT, BACK, CEILING + 0.035), (RIGHT, -4.6, CEILING + 0.035)], [(0, 1, 2, 3)]), CREAM)
    for k, x in enumerate((-2.1, -1.35, -0.6, 0.15, 0.9, 1.65, 2.4, 3.15)):
        put(f'joist {k}', box((0.11, 5.6, 0.14), (x, -0.9, CEILING - 0.035)), OAK_DEEP, bevel=0.014, wobble=0.012, subdivide=5)
    put('beam', box((RIGHT - LEFT, 0.24, CEILING - BEAM['foot']), ((LEFT + RIGHT) / 2, BEAM['y'], (CEILING + BEAM['foot']) / 2)), OAK, bevel=0.03, wobble=0.03, subdivide=6)
    # Horse brasses along it.
    front = BEAM['y'] - 0.13
    for k, x in enumerate((-1.75, -1.3, -0.85, 1.25, 1.7, 2.15)):
        put(f'strap {k}', box((0.05, 0.012, 0.27), (x, front, BEAM['foot'] + 0.12)), LEATHER, bevel=0.003, exported=False)
        put(f'brass {k}', turned([(0.0, 0.008), (0.018, 0.01), (0.022, 0.004), (0.05, 0.004), (0.056, 0.01), (0.062, 0.004), (0.062, 0)], (x, front - 0.008, BEAM['foot'] + 0.08), 18, Matrix.Rotation(math.radians(90), 3, 'X'), closed=False), BRASS, smooth=True, exported=False)


def hearth():
    h = HEARTH
    y0, y1 = h['front'], BACK
    middle, across = (h['x0'] + h['x1']) / 2, h['x1'] - h['x0']
    # Two jambs of dressed stones, a great oak over them, and the breast going up.
    for side, (a, b) in enumerate(((h['x0'], h['open0']), (h['open1'], h['x1']))):
        z = 0.0
        for k in range(4):
            high = (0.24, 0.28, 0.24, 0.26)[k]
            put(f'jamb {side} {k}', box((b - a - rng.uniform(0, 0.012), y1 - y0, high - 0.012), ((a + b) / 2, (y0 + y1) / 2, z + high / 2)), STONE, bevel=0.018, wobble=0.012, subdivide=2)
            z += high
    put('bressummer', box((across + 0.2, 0.3, 0.22), (middle, y0 + 0.1, h['top'] + 0.11)), OAK, bevel=0.03, wobble=0.04, subdivide=5)
    put('mantel', box((across + 0.3, 0.32, 0.045), (middle, y0 + 0.06, h['top'] + 0.245)), OAK, bevel=0.012)
    put('breast', shape([(h['x0'], y0 + 0.08, h['top'] + 0.25), (h['x1'], y0 + 0.08, h['top'] + 0.25), (h['x1'] - 0.1, y0 + 0.2, CEILING), (h['x0'] + 0.1, y0 + 0.2, CEILING), (h['x0'], y1, h['top'] + 0.25), (h['x0'] + 0.1, y1, CEILING)], [(0, 1, 2, 3), (4, 0, 3, 5)]), CREAM, wobble=0.015, subdivide=4)
    # Within: brick, black with smoke.
    put('fire back', shape([(h['open0'], y1 - 0.01, 0), (h['open1'], y1 - 0.01, 0), (h['open1'], y1 - 0.01, h['top']), (h['open0'], y1 - 0.01, h['top'])], [(0, 1, 2, 3)]), SOOT)
    put('hearth stone', box((across + 0.1, 0.75, 0.05), (middle, y0 + 0.02, 0.025)), STONE, bevel=0.014)
    for k, (dx, y, z, long, turn) in enumerate(((0, 1.68, 0.15, 0.62, 0.06), (0.03, 1.56, 0.15, 0.56, -0.1), (-0.02, 1.62, 0.26, 0.5, 0.2))):
        put(f'log {k}', tube([Vector((middle + dx, y, z)) + spin(turn) @ Vector((s * long / 2, 0, 0)) for s in (-1, 0, 1)], [0.055, 0.06, 0.052], 11), LOG, smooth=True)
    for s in (-1, 1):
        put(f'fire dog {s}', tube([(middle + s * 0.24, 1.42, 0.06), (middle + s * 0.24, 1.44, 0.3), (middle + s * 0.24, 1.42, 0.36)], 0.014, 8), IRON, smooth=True)
        put(f'fire dog knob {s}', ball((0.028, 0.028, 0.028), (middle + s * 0.24, 1.42, 0.38), None, 10, 7), BRASS, smooth=True)
    flames = []
    for k in range(6):
        x = middle - 0.2 + k * 0.08 + rng.uniform(-0.015, 0.015)
        high = 0.22 + 0.26 * math.sin(math.pi * (k + 0.5) / 6) * rng.uniform(0.75, 1.15)
        bend = rng.uniform(-0.03, 0.03)
        flames.append(tube([(x, 1.63, 0.2), (x + bend * 0.4, 1.63, 0.2 + high * 0.35), (x + bend, 1.63, 0.2 + high * 0.7), (x + bend * 0.3, 1.63, 0.2 + high)], [0.03, 0.052, 0.03, 0.001], 9))
    joined('flames', flames, glow('flame', 0xff6a14, 3.2), smooth=True, exported=False)['lit by'] = 'fire'
    embers = [ball((0.03, 0.024, 0.018), (middle + rng.uniform(-0.28, 0.28), rng.uniform(1.5, 1.72), 0.07), None, 7, 5) for _ in range(26)]
    joined('embers', embers, glow('ember', 0xff4210, 5), exported=False)['lit by'] = 'fire'

    # Four socks over it, one for each: it was a wet road.
    y = y0 - 0.07
    left, right = h['x0'] + 0.02, h['x1'] - 0.02
    line = lambda t: Vector((left + (right - left) * t, y, h['top'] + 0.2 - 0.075 * math.sin(math.pi * t)))
    put('sock line', tube([line(k / 12) for k in range(13)], 0.0045, 5), CORD, exported=False)
    for k, (t, long, foot, wide) in enumerate(((0.13, 0.2, 0.13, 0.036), (0.36, 0.12, 0.08, 0.026), (0.58, 0.13, 0.1, 0.028), (0.82, 0.13, 0.12, 0.04))):
        top = line(t)
        points = [top + Vector((0, 0, 0.012)), top + Vector((0, 0, -long * 0.6)), top + Vector((0.004, 0, -long)), top + Vector((foot * 0.45, 0, -long - 0.022)), top + Vector((foot, 0, -long - 0.018))]
        put(f'sock {k}', tube(points, [wide, wide * 0.96, wide * 1.05, wide * 0.95, wide * 0.6], 12), SOCKS[k], smooth=True, subdivide=1)
        for s in range(2):
            z = top.z - 0.02 - s * long * 0.4
            put(f'sock stripe {k} {s}', turned([(wide + 0.002, -0.011), (wide + 0.004, 0), (wide + 0.002, 0.011)], (top.x, y, z), 14, closed=False), STRIPE, smooth=True, exported=False)
        put(f'peg {k}', box((0.012, 0.03, 0.05), top + Vector((0, -wide * 0.2, 0.012))), OAK_UP, exported=False)

    # On the mantel: two jugs, a clock, and a candlestick nobody has lit.
    z = h['top'] + 0.268
    put('clock case', box((0.2, 0.12, 0.27), (middle, y0 + 0.04, z + 0.135)), OAK_UP, bevel=0.012)
    put('clock hood', shape([(middle - 0.12, y0 - 0.03, z + 0.27), (middle + 0.12, y0 - 0.03, z + 0.27), (middle, y0 - 0.03, z + 0.36), (middle - 0.12, y0 + 0.1, z + 0.27), (middle + 0.12, y0 + 0.1, z + 0.27), (middle, y0 + 0.1, z + 0.36)], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)]), OAK)
    put('clock face', turned([(0, 0.006), (0.066, 0.006), (0.072, 0.012), (0.078, 0.0)], (middle, y0 - 0.02, z + 0.16), 24, Matrix.Rotation(math.radians(90), 3, 'X'), closed=False), WHITEWARE, smooth=False)
    joined('clock hands', [box((0.007, 0.004, 0.05), (middle, y0 - 0.032, z + 0.182)), box((0.034, 0.004, 0.007), (middle + 0.014, y0 - 0.032, z + 0.16))], IRON, exported=False)
    jug = [(0.05, 0), (0.068, 0.02), (0.078, 0.08), (0.068, 0.13), (0.045, 0.17), (0.052, 0.2)]
    put('mantel jug', turned(jug, (h['x0'] + 0.2, y0 + 0.02, z), 18), DELFT, smooth=True)
    put('mantel jug 2', turned([(r * 0.85, a * 0.8) for r, a in jug], (h['x1'] - 0.18, y0 + 0.02, z), 18), COPPER, smooth=True)
    for k, size in enumerate((1.0, 1.2)):
        lean = Matrix.Rotation(math.radians(78), 3, 'X')
        put(f'mantel plate {k}', turned([(r * size, q * size) for r, q in ((0, 0), (0.07, 0), (0.08, 0.01), (0.112, 0.018), (0.08, 0.016), (0, 0.006))], (h['x0'] + 0.42 + k * 0.58, y0 + 0.13, z + 0.115 * size), 24, lean, closed=False), WHITEWARE if k else PEWTER, smooth=True)


def settle():
    """A high-backed bench along the wall, and what the regulars do of an evening."""
    x0, x1, y = -0.95, 1.0, BACK - 0.2
    put('settle back', box((x1 - x0, 0.04, 1.02), ((x0 + x1) / 2, y + 0.1, 0.9)), OAK_UP, bevel=0.01)
    for k in range(6):
        put(f'settle panel {k}', box((0.26, 0.03, 0.72), (x0 + 0.2 + k * 0.31, y + 0.075, 0.96)), OAK_UP, bevel=0.012, exported=False)
    put('settle top', box((x1 - x0 + 0.08, 0.1, 0.06), ((x0 + x1) / 2, y + 0.09, 1.43)), OAK, bevel=0.02)
    put('settle seat', box((x1 - x0, 0.44, 0.05), ((x0 + x1) / 2, y - 0.12, 0.46)), OAK, bevel=0.012)
    for x in (x0, x1):
        put(f'settle end {x}', box((0.05, 0.46, 1.1), (x, y - 0.1, 0.55)), OAK_UP, bevel=0.014)
    for k, x in enumerate((-0.55, 0.45)):
        put(f'settle cushion {k}', pillow((0.42, 0.4, 0.15), (x, y - 0.05, 0.68), spin(0.1 - k * 0.2, 1.2), across=8), CUSHION if k else GINGHAM, smooth=True)

    # On the wall over it a dartboard, which nobody has hit yet.
    at = Vector((-0.55, BACK - 0.03, 2.02))
    facing = Matrix.Rotation(math.radians(90), 3, 'X')
    for k, (r, material) in enumerate(((0.235, OAK), (0.2, CROSSED), (0.158, WHITEWARE), (0.112, CROSSED), (0.066, WHITEWARE), (0.03, IRON))):
        put(f'dartboard {k}', turned([(0, 0), (r, 0), (r, 0.012), (0, 0.012)], at + Vector((0, -0.012 * k, 0)), 30, facing, closed=False), material, bevel=0)
    for k, (x, z, tilt) in enumerate(((0.28, 0.13, 0.25), (-0.27, 0.17, -0.3), (0.25, -0.15, -0.15), (-0.2, -0.2, 0.2), (0.31, -0.02, 0.1))):
        point = at + Vector((x, 0, z))
        way = Vector((0.45 * math.sin(tilt * 3), -1, 0.32)).normalized()
        put(f'dart {k}', tube([point, point + way * 0.05, point + way * 0.13], [0.004, 0.0095, 0.007], 7), BRASS, smooth=True)
        joined(f'dart flight {k}', [box((0.05, 0.05, 0.003), point + way * 0.15, spin(tilt, math.radians(70)) @ Matrix.Rotation(turn, 3, 'Y')) for turn in (0.0, 1.57)], SOCKS[k % 4])


def luggage():
    """For the next coach: a trunk with a box coat thrown over it, a hatbox with the hat on it, and the whip. Whose they are is not there."""
    at = Vector((2.13, 0.72, 0))
    turn = spin(-0.2)
    p = lambda x, y, z: at + turn @ Vector((x, y, z))
    put('trunk', box((0.66, 0.46, 0.4), p(0, 0, 0.2), turn), TRUNK, bevel=0.02)
    for x in (-0.198, 0.198):
        put(f'trunk strap {x}', box((0.04, 0.466, 0.406), p(x, 0, 0.2), turn), LEATHER, bevel=0.006, exported=False)
    # The coat, flat over the lid and down in front, in soft folds.
    across, along, vertices, faces = 26, 16, [], []
    way = [(0.25, 0.3), (0.245, 0.39), (0.2, 0.425), (0.0, 0.43), (-0.2, 0.425), (-0.255, 0.39), (-0.27, 0.27), (-0.28, 0.13)]
    for j in range(along + 1):
        t = j / along * (len(way) - 1)
        k = min(int(t), len(way) - 2)
        (y0, z0), (y1, z1) = way[k], way[k + 1]
        y, z = y0 + (y1 - y0) * (t - k), z0 + (z1 - z0) * (t - k)
        for i in range(across + 1):
            u = i / across
            fold = 0.013 * math.sin(u * 17 + j * 0.22) + 0.007 * math.sin(u * 41 + j * 0.5)
            hang = max(0, (j - 9) / 7)
            vertices.append(p(-0.26 + 0.47 * u + 0.05 * hang * (u - 0.5), y - fold * hang * 1.6, z + (fold * (1 - hang) + 0.012 if j < 11 else 0) + 0.035 * hang * math.sin(u * 5)))
    for j in range(along):
        for i in range(across):
            q = j * (across + 1) + i
            faces.append((q, q + 1, q + across + 2, q + across + 1))
    put('coat', shape(vertices, faces), COACH_CAPE, smooth=True)
    put('coat collar', tube([p(-0.2, 0.05, 0.462), p(-0.05, 0.1, 0.475), p(0.12, 0.07, 0.465)], [(0.02, 0.03), (0.024, 0.045), (0.02, 0.03)], 10), COACH_RED, smooth=True)
    joined('coat buttons', [ball((0.0125,) * 3, p(-0.17 + 0.012 * k, -0.287 - 0.004 * k, 0.35 - 0.06 * k), None, 8, 6) for k in range(3)], BRASS, smooth=True, exported=False)
    box_ = at + Vector((0.56, -0.02, 0))
    put('hatbox', turned([(0.15, 0), (0.15, 0.17), (0.156, 0.17), (0.156, 0.22), (0, 0.225)], box_, 22, closed=False), TRUNK_2, smooth=False)
    hat = box_ + Vector((0, 0, 0.226))
    put('hat brim', turned([(0.09, 0.0), (0.2, 0.004), (0.206, 0.016), (0.09, 0.018)], hat, 26, closed=False), COACH_HAT, smooth=True)
    put('hat crown', turned([(0.108, 0.0), (0.103, 0.06), (0.114, 0.14), (0.102, 0.15), (0, 0.15)], hat, 24, closed=False), COACH_HAT, smooth=True)
    put('hat band', turned([(0.111, 0.014), (0.108, 0.044)], hat, 24, closed=False), COACH_RED, smooth=True, exported=False)
    # The whip leans on the chimney.
    put('whip', tube([(2.62, 1.12, 0.02), (2.66, 1.3, 0.8), (2.69, 1.42, 1.5)], [0.014, 0.011, 0.005], 7), OAK_UP, smooth=True)
    put('whip lash', tube([(2.69, 1.42, 1.5), (2.73, 1.4, 1.54), (2.76, 1.4, 1.4), (2.72, 1.38, 1.24), (2.76, 1.38, 1.1)], 0.004, 5), LEATHER, smooth=True, exported=False)


def coppers():
    # Copper along the beam's far side.
    for k, (x, size) in enumerate(((1.36, 0.11), (1.72, 0.135), (2.1, 0.16))):
        z = 2.16 - size
        put(f'pan {k}', turned([(0.0, 0.0), (size * 0.92, 0.003), (size, 0.045), (size * 0.97, 0.045), (size * 0.88, 0.01), (0, 0.008)], (x, 1.02, z), 24, Matrix.Rotation(math.radians(82), 3, 'X'), closed=False), COPPER, smooth=True)
        put(f'pan handle {k}', tube([(x, 1.02, z + size * 0.95), (x, 1.03, z + size + 0.2)], 0.009, 6), IRON, smooth=True, exported=False)


def lights(made, lamp, aimed):
    # The hearth's own light, besides what comes from nearer: there is another fire behind the viewer.
    for one in made['fire']:
        one.data.energy = 75
        one.data.color = (1.0, 0.42, 0.14)
    middle = (HEARTH['x0'] + HEARTH['x1']) / 2
    made['fire'].append(lamp('hearth', 'POINT', (middle, 1.45, 0.42), 26, (1.0, 0.4, 0.12), shadow_soft_size=0.12))
    made['fire'].append(aimed(lamp('hearth, out', 'AREA', (middle, 1.3, 0.55), 17, (1.0, 0.42, 0.14), shape='RECTANGLE', size=0.8, size_y=0.6), (middle - 0.8, -1.5, 0.6)))
    made['fire'].append(aimed(lamp('warm all over', 'AREA', (0.4, -2.6, 2.4), 22, (1.0, 0.62, 0.32), size=2.2), (0.2, 1.6, 1.2)))

    made['fire'].append(aimed(lamp('on the luggage', 'SPOT', (2.75, -1.8, 1.9), 28, (1.0, 0.72, 0.45), spot_size=0.42, spot_blend=0.85, shadow_soft_size=0.1), (2.2, 0.6, 0.4)))

def seats():
    # A Windsor chair for the fox.
    at, turn = SEATS['fox'][0], spin(math.radians(68))
    place = lambda x, y, z: at + turn @ Vector((x, y, z))
    put('chair seat', turned([(0.245, 0.43), (0.27, 0.45), (0.265, 0.475), (0.2, 0.468)], at, 24), OAK, bevel=0.006)
    hoop = [place(0.25 * math.cos(a), 0.17 + 0.09 * math.sin(a), 0.47 + 0.66 * math.sin(a)) for a in [k * math.pi / 12 for k in range(13)]]
    put('chair hoop', tube(hoop, 0.017, 9), OAK_UP, smooth=True)
    for k in range(1, 6):
        a = math.acos((k - 3) / 3)
        put(f'chair stick {k}', tube([place((k - 3) * 0.06, 0.2, 0.47), place(0.25 * math.cos(a), 0.17 + 0.09 * math.sin(a), 0.47 + 0.66 * math.sin(a))], 0.008, 7), OAK_UP, smooth=True)
    for x, y in ((-0.17, -0.15), (0.17, -0.15), (-0.17, 0.15), (0.17, 0.15)):
        put(f'chair leg {x} {y}', tube([place(x * 0.8, y * 0.8, 0.44), place(x * 1.1, y * 1.1, 0.22), place(x * 1.3, y * 1.3, 0)], [0.016, 0.023, 0.014], 9), OAK_UP, smooth=True)
    # Two of the smaller trunks for the mouse; a footstool with a cushion for the dachshund.
    m, high = SEATS['mouse']
    put('mouse trunk', box((0.46, 0.34, high - 0.22), m + Vector((0, 0, (high - 0.22) / 2)), spin(0.2)), TRUNK_2, bevel=0.016)
    put('mouse trunk 2', box((0.4, 0.3, 0.17), m + Vector((0, 0, high - 0.135)), spin(-0.1)), TRUNK, bevel=0.014)
    put('mouse cushion', pillow((0.36, 0.3, 0.09), m + Vector((0, 0, high - 0.03)), spin(0.1), across=8), GINGHAM, smooth=True)
    d, high = SEATS['dachshund']
    stool('dachshund stool', d, high - 0.06, 0.2, turn=0.7)
    put('dachshund cushion', pillow((0.44, 0.42, 0.13), d + Vector((0, 0, high - 0.02)), spin(0.3), across=8), CUSHION, smooth=True)
    stool('empty stool', (0.62, -1.18, 0), 0.46, 0.2, 'front', turn=1.0)
    put('empty cushion', pillow((0.4, 0.4, 0.1), (0.62, -1.18, 0.49), spin(0.4), across=8), GINGHAM, 'front', smooth=True)


def table():
    top, radius = TABLE['top'], TABLE['radius']
    put('table top', turned([(radius - 0.03, top - 0.05), (radius, top - 0.04), (radius, top - 0.014), (radius - 0.014, top)], (0, 0, 0), 48), TABLE_TOP, 'front', bevel=0.005)
    put('table drum', turned([(0.62, top - 0.13), (0.62, top - 0.05)], (0, 0, 0), 32), OAK, 'front')
    for k in range(4):
        a = 0.6 + k * math.pi / 2
        out = Vector((math.cos(a), math.sin(a), 0))
        put(f'table leg {k}', turned([(0.045, 0), (0.05, 0.06), (0.03, 0.1), (0.055, 0.24), (0.034, 0.42), (0.05, 0.5), (0.05, top - 0.06)], out * 0.5, 12), OAK_UP, 'front', smooth=True)
    plan()
    candle()

    for name, at, turn, high in (("fox's tankard", (-0.63, -0.36, top), 2.4, 0.16), ("dachshund's tankard", (0.62, -0.1, top), -0.4, 0.165)):
        mug(name, at, PEWTER, turn=turn, high=high, wide=0.056)
        put(f'{name} head', ball((0.045, 0.045, 0.022), (at[0], at[1], top + high - 0.004), None, 14, 8), WHITEWARE, 'front', smooth=True, wobble=0.008, subdivide=1)
    mug("mouse's mug", (-0.2, 0.52, top), PEWTER, turn=1.9, high=0.09, wide=0.04)
    # The pie, with a wedge gone, and the wedge.
    at = Vector((-0.5, 0.35, top))
    plate('pie dish', at, WHITEWARE, 0.15)
    sides, start, end = 26, 0.5, 2 * math.pi - 0.35
    rim, lid = [], []
    vertices = [at + Vector((0, 0, 0.018)), at + Vector((0, 0, 0.085))]
    for k in range(sides + 1):
        a = start + (end - start) * k / sides
        flute = 1 + 0.03 * math.cos(k * math.pi)
        c, q = math.cos(a), math.sin(a)
        vertices += [at + Vector((0.098 * c, 0.098 * q, 0.018)), at + Vector((0.124 * c * flute, 0.124 * q * flute, 0.062)), at + Vector((0.1 * c, 0.1 * q, 0.074))]
    faces = []
    for k in range(sides):
        a, b = 2 + k * 3, 5 + k * 3
        faces += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2), (a + 2, b + 2, 1)]
    put('pie', shape(vertices, faces), CRUST, 'front', smooth=True)
    last = 2 + sides * 3
    put('pie inside', shape([vertices[0], vertices[1], vertices[2], vertices[3], vertices[4], vertices[last], vertices[last + 1], vertices[last + 2]], [(0, 2, 3, 4, 1), (0, 1, 7, 6, 5)]), FILLING, 'front')
    joined('pie leaves', [ball((0.022, 0.009, 0.005), at + Vector((0.045 * math.cos(a), 0.045 * math.sin(a), 0.084)), spin(a), 8, 6) for a in (1.4, 2.4, 3.4, 4.4)], CRUST, 'front', smooth=True)
    # Pears, a dagger through the corner of the plan, a better purse.
    for k, (x, y, turn) in enumerate(((0.44, 0.42, 0.2), (0.53, 0.45, -0.3), (0.5, 0.36, 1.4))):
        pear = [(0.012, 0), (0.036, 0.008), (0.044, 0.034), (0.034, 0.066), (0.019, 0.09), (0.014, 0.1), (0.002, 0.104)]
        put(f'pear {k}', turned(pear, (x, y, top + (0.0 if k < 2 else 0.028)), 14, spin(turn, 0.1 if k < 2 else 1.35)), PEAR, 'front', smooth=True)
    point = on_table(PLAN['wide'] / 2 - 0.055, PLAN['high'] / 2 - 0.05)
    lean = spin(0, math.radians(-9), math.radians(17))
    put('blade', shape([point + lean @ Vector(c) for c in ((-0.0135, 0, 0.15), (0, -0.0035, 0.15), (0.0135, 0, 0.15), (0, 0.0035, 0.15), (0, 0, -0.012))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)]), STEEL, 'front')
    put('guard', tube([point + lean @ Vector((x, 0, 0.152)) for x in (-0.05, 0, 0.05)], [0.007, 0.0065, 0.007], 8), BRASS, 'front', smooth=True)
    put('grip', tube([point + lean @ Vector((0, 0, z)) for z in (0.157, 0.18, 0.21, 0.24)], [0.009, 0.0115, 0.0115, 0.009], 10), LEATHER, 'front', smooth=True)
    put('pommel', ball((0.0145, 0.0145, 0.0145), point + lean @ Vector((0, 0, 0.252)), None, 10, 7), BRASS, 'front', smooth=True)
    coins = [turned([(0.0135, 0), (0.0145, 0.0008), (0.0145, 0.0026), (0.0135, 0.0034)], (x + rng.uniform(-0.002, 0.002), y + rng.uniform(-0.002, 0.002), top + k * 0.0035), 14) for x, y, count in ((0.42, 0.12, 7), (0.465, 0.075, 5), (0.4, 0.06, 4)) for k in range(count)]
    joined('coins', coins, GOLD, 'front', exported=False)
    joined('dice', [box((0.018, 0.018, 0.018), (0.5, -0.36, top + 0.009), spin(0.4)), box((0.018, 0.018, 0.018), (0.535, -0.33, top + 0.009), spin(1.1))], BONE, 'front', bevel=0.003)


def build():
    walls()
    hearth()
    settle()
    luggage()
    coppers()
    seats()
    table()
