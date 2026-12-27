"""The mountain lodge: round logs, carved and painted beams, and furs on everything, with snow at the window. The head on the wall
has the rest of the moose behind it, outside, for it only came in to be warm; and the bearskin on the floor is asleep."""
from kit import *

RIGHT = 4.5     # the wall goes on past the picture's edge, for the table stands aside at home
PINE = stuff('pine logs', 0x3a1f0f, 0xa86a34, 0.62, scale=4, stretch=(1, 7, 7), bump=0.45, coat=0.08, accent=0x74441f)
PINE_DEEP = stuff('pine, along the depth', 0x3a1f0f, 0xa86a34, 0.62, scale=4, stretch=(7, 1, 7), bump=0.45, accent=0x74441f)
PINE_UP = stuff('pine upright', 0x3a1f0f, 0xa86a34, 0.62, scale=4, stretch=(7, 7, 1), bump=0.45, accent=0x74441f)
LOG_END = stuff('log ends', 0x7a5228, 0xd0a062, 0.8, scale=9, bump=0.3)
MOSS = stuff('moss between', 0x2c2a18, 0x5c5a34, 1.0, scale=16, bump=0.8)
PAINT_RED = stuff('painted red', 0x6d1712, 0xb43a2a, 0.6, scale=6, bump=0.2)
PAINT_CREAM = stuff('painted cream', 0xb5a884, 0xeee2c4, 0.6, scale=6, bump=0.15)
PAINT_BLUE = stuff('painted blue', 0x1c3a52, 0x4179a0, 0.6, scale=6, bump=0.15)
PAINT_GREEN = stuff('painted green', 0x20401f, 0x568a4a, 0.6, scale=6, bump=0.15)
FUR_PALE = stuff('pale fur', 0xa79c8a, 0xefe8d8, 1.0, scale=22, bump=0.9, accent=0xcdc2ae)
FUR_BROWN = stuff('brown fur', 0x2f1c10, 0x7e5633, 1.0, scale=22, bump=0.9, accent=0x553620)
FUR_GREY = stuff('grey fur', 0x3c3c40, 0x90908e, 1.0, scale=22, bump=0.9, accent=0x646464)
MOOSE = stuff('moose', 0x6e4628, 0xc08e5a, 0.95, scale=18, bump=0.5, accent=0x966a40)
MOOSE_NOSE = stuff('moose nose', 0x9a7a58, 0xe2c8a4, 0.8, scale=14, bump=0.3)
ANTLER = stuff('antler', 0x8a6a42, 0xdcc296, 0.6, scale=8, bump=0.3)
BEAR = stuff('bear', 0x54341f, 0xa87448, 1.0, scale=22, bump=0.8, accent=0x7c5232)
BEAR_NOSE = stuff('bear muzzle', 0xa88460, 0xe6c8a0, 0.95, scale=18, bump=0.4)
DARK = stuff('dark', 0x080605, 0x18100c, 0.2, scale=3, bump=0, coat=0.7)
EYE_WHITE = stuff('eye', 0xf2ead9, 0xfffaf0, 0.15, scale=3, bump=0, coat=1)
HOLE = stuff('the night in the hole', 0x070808, 0x14161a, 1.0, scale=6, bump=0.1)
SNOW = stuff('snow', 0xb8c6d8, 0xf6faff, 0.9, scale=6, bump=0.2)
ICE = stuff('ice', 0x9fc0d6, 0xeaf6ff, 0.05, scale=4, bump=0.05, coat=1)
WOOL_RED = stuff('red wool', 0x7d1a18, 0xcf4334, 1.0, scale=30, stretch=(1, 1, 3), bump=0.7)
WOOL_CREAM = stuff('cream wool', 0xa89c80, 0xefe4c8, 1.0, scale=30, stretch=(1, 1, 3), bump=0.7)
TILE = stuff('stove tile', 0x1d4a3c, 0x4f9a78, 0.16, scale=4, bump=0.05, coat=0.9, accent=0x336f58)
FONDUE = stuff('fondue', 0xe0a83a, 0xffdc7c, 0.25, scale=6, bump=0.15, coat=0.5)
ENAMEL = stuff('red enamel', 0x7a120e, 0xd03826, 0.15, scale=4, bump=0.03, coat=0.9)
COCOA = stuff('cocoa', 0x3a1c0e, 0x7a4526, 0.35, scale=6, bump=0.1)
SAUSAGE = stuff('sausage', 0x4d1a10, 0xa0482a, 0.4, scale=8, bump=0.3, coat=0.3)


def walls():
    w = WINDOW
    x0, x1, z0, z1 = w['x'] - w['wide'] / 2, w['x'] + w['wide'] / 2, w['z'] - w['high'] / 2, w['z'] + w['high'] / 2
    r, z, k = 0.12, 0.1, 0
    while z < CEILING + 0.1:
        for a, b in ((LEFT, x0), (x1, RIGHT)) if z + r > z0 + 0.03 and z - r < z1 - 0.03 else ((LEFT, RIGHT),):
            put(f'log {k} {a:.1f}', tube([(a, BACK + 0.09, z), ((a + b) / 2, BACK + 0.09, z + rng.uniform(-0.006, 0.006)), (b, BACK + 0.09, z)], [r * rng.uniform(0.97, 1.04) for _ in range(3)], 16), PINE, smooth=True, exported=False)
        put(f'left log {k}', tube([(LEFT - 0.05, -4.6, z + 0.1), (LEFT - 0.05, BACK + 0.2, z + 0.1)], r, 16), PINE_DEEP, smooth=True, exported=False)
        z += r * 1.9
        k += 1
    put('moss', shape([(LEFT, BACK + 0.05, 0), (x0, BACK + 0.05, 0), (x0, BACK + 0.05, CEILING), (LEFT, BACK + 0.05, CEILING), (x1, BACK + 0.05, 0), (RIGHT, BACK + 0.05, 0), (RIGHT, BACK + 0.05, CEILING), (x1, BACK + 0.05, CEILING), (x0, BACK + 0.05, z0), (x1, BACK + 0.05, z0), (x0, BACK + 0.05, z1), (x1, BACK + 0.05, z1)], [(0, 1, 2, 3), (4, 5, 6, 7), (1, 4, 9, 8), (10, 11, 7, 2)]), MOSS, exported=False)
    for name, a, b, c, d in (('back 1', LEFT, x0, 0, CEILING), ('back 2', x1, RIGHT, 0, CEILING), ('back 3', x0, x1, 0, z0), ('back 4', x0, x1, z1, CEILING)):
        flat(name, [(a, BACK, c), (b, BACK, c), (b, BACK, d), (a, BACK, d)], PINE)
    flat('left wall', [(LEFT + 0.05, -4.6, 0), (LEFT + 0.05, BACK, 0), (LEFT + 0.05, BACK, CEILING), (LEFT + 0.05, -4.6, CEILING)], PINE)
    pane(0.24)
    y = BACK + 0.2
    put('window sides', shape([(x0, BACK - 0.02, z0), (x1, BACK - 0.02, z0), (x1, BACK - 0.02, z1), (x0, BACK - 0.02, z1), (x0, y + 0.06, z0), (x1, y + 0.06, z0), (x1, y + 0.06, z1), (x0, y + 0.06, z1)], [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]), PINE_UP)
    joined('glazing bars', [box((0.034, 0.04, z1 - z0), (w['x'] + k * w['wide'] / 2, y, w['z'])) for k in (-1, 0, 1)] + [box((w['wide'], 0.04, 0.034), (w['x'], y, w['z'] + k * w['high'] / 2)) for k in (-1, 0, 1)], PAINT_RED, exported=False)
    # Painted shutters, a heart cut in each, folded back; snow in the panes' corners, and icicles.
    for s, x in ((-1, x0 - 0.17), (1, x1 + 0.17)):
        put(f'shutter {s}', box((0.3, 0.035, w['high'] + 0.06), (x, BACK - 0.07, w['z'])), PAINT_GREEN, bevel=0.01)
        put(f'shutter board {s}', box((0.23, 0.012, w['high'] - 0.06), (x, BACK - 0.092, w['z'])), PAINT_CREAM, bevel=0.004, exported=False)
        heart = [(0, -0.05), (0.052, 0.012), (0.05, 0.036), (0.028, 0.047), (0, 0.026), (-0.028, 0.047), (-0.05, 0.036), (-0.052, 0.012)]
        put(f'heart {s}', shape([(x + a, BACK - 0.1, w['z'] + 0.16 + b) for a, b in heart], [tuple(range(len(heart)))]), PAINT_RED, exported=False)
    joined('drift', [ball((0.13, 0.03, 0.06), (x0 + 0.1, y - 0.02, z0 + 0.02), None, 12, 8), ball((0.16, 0.03, 0.045), (x1 - 0.1, y - 0.02, z0 + 0.015), None, 12, 8), ball((0.1, 0.03, 0.05), (w['x'] + 0.05, y - 0.02, w['z'] + 0.03), None, 12, 8)], SNOW, smooth=True, exported=False)
    joined('icicles', [tube([(x0 + 0.05 + k * 0.058, y - 0.03, z1 + 0.01), (x0 + 0.05 + k * 0.058, y - 0.03, z1 - 0.05 - 0.09 * ((k * 5) % 4) / 3)], [0.013, 0.001], 7) for k in range(11)], ICE, smooth=True, exported=False)

    x, k = LEFT, 0
    while x < RIGHT:
        wide = rng.uniform(0.2, 0.28)
        put(f'floor {k}', box((wide - 0.007, 7, 0.05), (x + wide / 2, -1.2, -0.025 + rng.uniform(-0.002, 0.002))), PINE_DEEP, bevel=0.005, exported=False)
        x += wide
        k += 1
    flat('floor', [(LEFT, -4.6, 0), (RIGHT, -4.6, 0), (RIGHT, BACK, 0), (LEFT, BACK, 0)], PINE)
    put('earth', shape([(-9, -9, -0.06), (9, -9, -0.06), (9, 9, -0.06), (-9, 9, -0.06)], [(0, 1, 2, 3)]), FLOOR, exported=False)
    put('dark behind', shape([(-9, BACK + 0.26, -1), (9, BACK + 0.26, -1), (9, BACK + 0.26, 1.1), (-9, BACK + 0.26, 1.1)], [(0, 1, 2, 3)]), FLOOR, exported=False)
    put('ceiling', shape([(LEFT, -4.6, CEILING + 0.03), (LEFT, BACK, CEILING + 0.03), (RIGHT, BACK, CEILING + 0.03), (RIGHT, -4.6, CEILING + 0.03)], [(0, 1, 2, 3)]), PINE)
    for k, x in enumerate((-1.95, -0.95, 0.15, 1.2, 2.2, 3.2)):
        put(f'joist {k}', box((0.16, 5.6, 0.12), (x, -0.9, CEILING - 0.02)), PINE_DEEP, bevel=0.02)
    # The beam, carved and painted along its face: points, a row of beads, and hearts.
    middle, high, front = (CEILING + BEAM['foot']) / 2, CEILING - BEAM['foot'], BEAM['y'] - 0.135
    put('beam', box((RIGHT - LEFT, 0.26, high), ((RIGHT + LEFT) / 2, BEAM['y'], middle)), PINE, bevel=0.024, wobble=0.02, subdivide=5)
    points, beads = [], []
    x, k = LEFT + 0.06, 0
    while x < RIGHT:
        points.append(shape([(x, front, BEAM['foot'] + 0.03), (x + 0.11, front, BEAM['foot'] + 0.03), (x + 0.055, front, BEAM['foot'] + 0.105)], [(0, 1, 2)]))
        beads.append(ball((0.017, 0.012, 0.017), (x + 0.055, front, BEAM['foot'] + 0.135), None, 8, 6))
        x += 0.13
        k += 1
    joined('beam points', points, PAINT_CREAM, exported=False)
    joined('beam beads', beads, PAINT_RED, smooth=True, exported=False)
    put('beam line', box((RIGHT - LEFT, 0.008, 0.014), ((RIGHT + LEFT) / 2, front + 0.002, BEAM['foot'] + 0.016)), PAINT_BLUE, exported=False)
    for name, x in (('post 1', -1.0), ('post 2', 1.05)):
        put(name, box((0.18, 0.14, CEILING), (x, BACK - 0.03, CEILING / 2)), PINE_UP, bevel=0.02)
        joined(f'{name} carving', [shape([(x - 0.05, BACK - 0.103, 0.5 + j * 0.16), (x, BACK - 0.103, 0.44 + j * 0.16), (x + 0.05, BACK - 0.103, 0.5 + j * 0.16), (x, BACK - 0.103, 0.56 + j * 0.16)], [(0, 1, 2, 3)]) for j in range(12)], PAINT_RED, exported=False)


def clock():
    """It keeps an owl where others have a cuckoo. The owl is out, and has seen everything."""
    at = Vector((-0.56, BACK - 0.1, 1.95))
    put('clock case', box((0.3, 0.13, 0.26), at), PINE_UP, bevel=0.01)
    roof = [(-0.23, 0.1), (0, 0.29), (0.23, 0.1), (0.23, 0.06), (0, 0.24), (-0.23, 0.06)]
    n = len(roof)
    put('clock roof', shape([at + Vector((x, y, z)) for y in (-0.11, 0.07) for x, z in roof], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]), PAINT_RED, bevel=0.004)
    joined('clock snow', [ball((0.036, 0.09, 0.022), at + Vector((x, -0.02, 0.305 - 0.83 * abs(x))), None, 9, 6) for x in (-0.16, -0.1, -0.05, 0.0, 0.05, 0.1, 0.16)], PAINT_CREAM, smooth=True, exported=False)
    facing = Matrix.Rotation(math.radians(90), 3, 'X')
    put('clock face', turned([(0, 0), (0.085, 0), (0.085, 0.012), (0, 0.012)], at + Vector((0, -0.064, -0.045)), 24, facing, closed=False), PAINT_CREAM)
    joined('clock hands', [box((0.011, 0.004, 0.066), at + Vector((0.02, -0.081, -0.022)), spin(0, 0, 0.8)), box((0.012, 0.004, 0.046), at + Vector((-0.012, -0.081, -0.062)), spin(0, 0, 0.6))], DARK, exported=False)
    # The owl on its sill.
    o = at + Vector((0, -0.12, 0.15))
    put('owl', ball((0.081, 0.072, 0.104), o, None, 14, 10), FUR_BROWN, smooth=True)
    put('owl face', ball((0.075, 0.043, 0.058), o + Vector((0, -0.03, 0.026)) * 1.45, None, 12, 9), FUR_PALE, smooth=True)
    for s in (-1, 1):
        put(f'owl eye {s}', ball((0.030, 0.016, 0.030), o + Vector((0.022 * s, -0.055, 0.032)) * 1.45, None, 11, 8), EYE_WHITE, smooth=True, exported=False)
        put(f'owl pupil {s}', ball((0.014, 0.009, 0.015), o + Vector((0.021 * s, -0.066, 0.032)) * 1.45, None, 8, 6), DARK, smooth=True, exported=False)
        put(f'owl tuft {s}', tube([o + Vector((0.03 * s, -0.01, 0.056)) * 1.45, o + Vector((0.052 * s, -0.01, 0.1)) * 1.45], [0.016, 0.002], 7), FUR_BROWN, smooth=True, exported=False)
    put('owl beak', tube([o + Vector((0, -0.055, 0.018)) * 1.45, o + Vector((0, -0.072, 0.004)) * 1.45], [0.0085, 0.001], 6), BRASS, smooth=True, exported=False)
    for x, down in ((-0.06, 0.42), (0.06, 0.3)):
        put(f'clock chain {x}', tube([at + Vector((x, -0.03, -0.13)), at + Vector((x, -0.03, -down))], 0.004, 5), BRASS, exported=False)
        put(f'clock weight {x}', ball((0.022, 0.022, 0.046), at + Vector((x, -0.03, -down - 0.03)), None, 9, 7), FUR_BROWN, smooth=True, exported=False)


def moose():
    """Its neck fills the hole that it came in by."""
    at = Vector((2.2, BACK - 0.02, 1.5))
    # The hole's broken ends of logs, and the snow it let in.
    put('hole', turned([(0, 0), (0.46, 0)], at + Vector((0.02, -0.045, -0.06)), 14, Matrix.Rotation(math.radians(90), 3, 'X'), closed=False), HOLE, exported=False)
    joined('hole snow', [ball((0.1 + 0.02 * (k % 3), 0.05, 0.055 + 0.012 * (k % 2)), at + Vector((0.02 + 0.46 * math.cos(a), -0.05, -0.06 + 0.45 * math.sin(a))), spin(0, 0, -(a + math.pi / 2)), 10, 7) for k, a in enumerate([j * math.pi / 9 for j in range(18)])], SNOW, smooth=True, exported=False)
    ends = []
    for k in range(9):
        a = math.pi * (0.06 + 1.88 * k / 8)
        ends.append(tube([at + Vector((0.33 * math.sin(a), 0.08, -0.36 * math.cos(a))), at + Vector((0.29 * math.sin(a), -0.05, -0.32 * math.cos(a)))], [0.06, 0.045], 7))
    joined('broken logs', ends, LOG_END, smooth=False)
    turn = spin(-0.5)
    p = lambda x, y, z: at + turn @ Vector((x, y, z))
    put('moose neck', tube([at + Vector((0.02, 0.24, -0.12)), at + Vector((0, 0.0, -0.05)), p(0, -0.2, 0.05), p(0, -0.34, 0.13)], [0.3, 0.27, 0.19, 0.14], 18), MOOSE, smooth=True)
    put('moose head', tube([p(0, -0.24, 0.16), p(0, -0.36, 0.13), p(0, -0.52, 0.03), p(0, -0.66, -0.09), p(0, -0.755, -0.16)], [0.1, 0.135, 0.112, 0.108, 0.075], 16), MOOSE, smooth=True)
    put('moose muzzle', ball((0.115, 0.115, 0.1), p(0, -0.7, -0.13), turn @ Matrix.Rotation(0.6, 3, 'X'), 16, 11), MOOSE_NOSE, smooth=True)
    put('moose lip', ball((0.08, 0.075, 0.05), p(0, -0.72, -0.225), turn, 12, 9), MOOSE_NOSE, smooth=True)
    put('moose bell', tube([p(0, -0.34, -0.06), p(0.0, -0.36, -0.19), p(0.01, -0.35, -0.29)], [0.05, 0.036, 0.006], 9), MOOSE, smooth=True)
    for s in (-1, 1):
        put(f'moose nostril {s}', ball((0.022, 0.016, 0.028), p(0.054 * s, -0.795, -0.13), turn, 9, 7), DARK, smooth=True)
        put(f'moose eye {s}', ball((0.05, 0.036, 0.05), p(0.088 * s, -0.455, 0.158), turn, 13, 10), EYE_WHITE, smooth=True)
        # It looks at the table, along its nose.
        put(f'moose pupil {s}', ball((0.027, 0.018, 0.029), p(0.09 * s - 0.012, -0.492, 0.16), turn, 10, 8), DARK, smooth=True)
        put(f'moose lid {s}', ball((0.055, 0.042, 0.024), p(0.088 * s, -0.447, 0.196), turn @ Matrix.Rotation(0.3 * s, 3, 'Y'), 11, 8), MOOSE, smooth=True, exported=False)
        put(f'moose ear {s}', ball((0.092, 0.024, 0.042), p(0.19 * s, -0.26, 0.21), turn @ Matrix.Rotation(-0.3 * s, 3, 'Y'), 11, 8), MOOSE, smooth=True)
        # Antlers like two dishes, with their points; there is snow on them still, and the wall's own mugs.
        root = p(0.075 * s, -0.27, 0.25)
        put(f'antler stem {s}', tube([root, p(0.19 * s, -0.25, 0.33), p(0.3 * s, -0.25, 0.38)], [0.03, 0.028, 0.034], 9), ANTLER, smooth=True)
        palm_ = [(0.27, 0.33), (0.4, 0.33), (0.51, 0.4), (0.53, 0.5), (0.45, 0.58), (0.36, 0.56), (0.28, 0.45)]
        n = len(palm_)
        put(f'antler {s}', shape([p(x * s, y, z) for y in (-0.275, -0.235) for x, z in palm_], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]), ANTLER, bevel=0.012)
        tines = [((0.5, 0.41), (0.6, 0.44)), ((0.53, 0.48), (0.62, 0.55)), ((0.5, 0.55), (0.56, 0.66)), ((0.43, 0.58), (0.45, 0.69)), ((0.35, 0.55), (0.34, 0.66))]
        joined(f'antler points {s}', [tube([p(a * s, -0.255, b), p((a + c) / 2 * s, -0.27, (b + d) / 2), p(c * s, -0.27, d)], [0.022, 0.017, 0.003], 7) for (a, b), (c, d) in tines], ANTLER, smooth=True)
        joined(f'antler snow {s}', [ball((0.055, 0.03, 0.022), p(x * s, -0.255, z), turn, 9, 6) for x, z in ((0.4, 0.585), (0.47, 0.57), (0.3, 0.41))], SNOW, smooth=True, exported=False)
    put('hung mug', turned([(0.036, 0), (0.038, 0.004), (0.034, 0.08), (0.028, 0.08), (0.028, 0.02)], p(-0.4, -0.29, 0.21), 14, closed=False), ENAMEL, smooth=True)
    put('hung mug handle', tube([p(-0.4, -0.29, 0.285), p(-0.4, -0.3, 0.33), p(-0.405, -0.27, 0.34)], 0.006, 6), ENAMEL, smooth=True, exported=False)
    # A scarf, which somebody kind has lent it.
    ring = lambda k, r: at + turn @ Vector((0, -0.12, 0.02)) + turn @ Matrix.Rotation(math.radians(24), 3, 'X') @ Vector((r * math.cos(k * math.pi / 10), 0, r * 1.02 * math.sin(k * math.pi / 10)))
    put('scarf', tube([ring(k, 0.235) for k in range(21)], 0.05, 9), WOOL_RED, smooth=True)
    put('scarf end', tube([p(-0.13, -0.22, -0.12), p(-0.16, -0.27, -0.3), p(-0.15, -0.27, -0.52)], [(0.05, 0.03), (0.075, 0.022), (0.08, 0.018)], 10), WOOL_RED, smooth=True)
    for k in range(3):
        put(f'scarf stripe {k}', tube([p(-0.158, -0.272, -0.34 - 0.07 * k), p(-0.156, -0.273, -0.365 - 0.07 * k)], [(0.079, 0.024), (0.08, 0.023)], 10), WOOL_CREAM, smooth=True, exported=False)
    put('blown in', ball((0.3, 0.1, 0.04), (at.x + 0.25, BACK - 0.05, 0.01), None, 16, 8), SNOW, smooth=True)


def bear():
    """Flat out on the boards, its chin on a cushion, in a nightcap."""
    at = Vector((1.86, 0.78, 0))
    turn = spin(-0.5)
    p = lambda x, y, z: at + turn @ Vector((x, y, z))
    put('bearskin', ball((0.62, 0.72, 0.12), p(0.15, 0.55, 0.05), turn, 22, 10), BEAR, smooth=True, wobble=0.03, subdivide=1)
    for s in (-1, 1):
        put(f'bear arm {s}', tube([p(0.34 * s, 0.2, 0.08), p(0.44 * s, -0.08, 0.07), p(0.4 * s, -0.27, 0.05)], [0.15, 0.125, 0.09], 11), BEAR, smooth=True)
        joined(f'bear claws {s}', [tube([p(0.4 * s + dx, -0.33, 0.05), p(0.4 * s + dx, -0.39, 0.015)], [0.014, 0.002], 6) for dx in (-0.05, -0.017, 0.017, 0.05)], BONE, smooth=True, exported=False)
    put('bear cushion', pillow((0.52, 0.42, 0.14), p(0, -0.16, 0.07), turn, across=9), WOOL_RED, smooth=True)
    head = p(0, -0.1, 0.27)
    q = lambda x, y, z: head + turn @ Vector((x, y, z))
    put('bear head', ball((0.19, 0.185, 0.155), head, turn, 18, 13), BEAR, smooth=True)
    put('bear muzzle', ball((0.095, 0.11, 0.075), q(0, -0.17, -0.045), turn, 14, 10), BEAR_NOSE, smooth=True)
    put('bear nose', ball((0.04, 0.026, 0.028), q(0, -0.272, -0.02), turn, 11, 8), DARK, smooth=True)
    for s in (-1, 1):
        put(f'bear eye {s}', tube([q(0.05 * s, -0.172, 0.036), q(0.08 * s, -0.168, 0.022), q(0.11 * s, -0.146, 0.036)], 0.0075, 6), DARK, smooth=True)
        put(f'bear ear {s}', ball((0.056, 0.03, 0.056), q(0.14 * s, 0.0, 0.125), turn, 11, 8), BEAR, smooth=True)
    put('nightcap', tube([q(0, 0.02, 0.07), q(0.0, 0.02, 0.14), q(0.03, 0.02, 0.22), q(0.13, -0.02, 0.27), q(0.22, -0.05, 0.2)], [0.135, 0.128, 0.085, 0.05, 0.02], 14), WOOL_CREAM, smooth=True)
    put('nightcap hem', tube([q(0.137 * math.cos(a), 0.02 + 0.137 * math.sin(a), 0.085) for a in [k * math.pi / 9 for k in range(19)]], 0.024, 7), WOOL_RED, smooth=True, exported=False)
    put('nightcap bobble', ball((0.042,) * 3, q(0.235, -0.052, 0.165), None, 11, 8), WOOL_RED, smooth=True)


def fittings():
    # Skis and a pair of snowshoes in the corner under the window.
    for k, x in enumerate((-2.28, -2.16)):
        put(f'ski {k}', tube([(x, BACK - 0.08, 0.0), (x + 0.02, BACK - 0.06, 1.0), (x + 0.03, BACK - 0.1, 1.16), (x + 0.03, BACK - 0.17, 1.24)], [(0.012, 0.045), (0.012, 0.045), (0.011, 0.04), (0.008, 0.012)], 8), PAINT_BLUE, smooth=True)
    at = Vector((-1.78, BACK - 0.1, 0.78))
    put('snowshoe', tube([at + Vector((0.13 * math.sin(a), 0, 0.22 * math.cos(a) * (1.25 if math.cos(a) < 0 else 1))) for a in [k * math.pi / 12 for k in range(25)]], 0.014, 7), LOG_END, smooth=True)
    joined('snowshoe web', [tube([at + Vector((-0.11, 0, z)), at + Vector((0.11, 0, z + d))], 0.004, 4) for z in (-0.16, -0.08, 0.0, 0.08) for d in (0.07, -0.07)], CORD, exported=False)
    # A settle along the wall under furs.
    x0, x1, y = -0.88, 0.94, BACK - 0.26
    put('settle back', box((x1 - x0, 0.06, 0.72), ((x0 + x1) / 2, y + 0.2, 0.86)), PINE, bevel=0.02)
    put('settle seat', box((x1 - x0, 0.46, 0.07), ((x0 + x1) / 2, y, 0.46)), PINE, bevel=0.018)
    for k, (x, fur) in enumerate(((-0.42, FUR_GREY), (0.5, FUR_BROWN))):
        put(f'thrown fur {k}', ball((0.4, 0.09, 0.42), (x, y + 0.15, 0.94), None, 18, 12), fur, smooth=True, wobble=0.03, subdivide=1)
    # Two lanterns, on the posts.
    for name, x in (('left', -1.0), ('right', 1.05)):
        put(f'lantern {name}', turned([(0.05, 0), (0.055, 0.012), (0.045, 0.02)], (x, BACK - 0.17, 1.62), 12, closed=False), IRON, smooth=True)
        put(f'lantern top {name}', turned([(0.055, 0.15), (0.03, 0.19), (0, 0.2)], (x, BACK - 0.17, 1.62), 12, closed=False), IRON, smooth=True)
        put(f'lantern glass {name}', ball((0.036, 0.036, 0.055), (x, BACK - 0.17, 1.705), None, 11, 9), glow('lantern glass', 0xffb858, 10), smooth=True)['lit by'] = 'fire'


def lights(made, lamp, aimed):
    for one in made['fire']:
        one.data.energy = 62
        one.data.color = (1.0, 0.52, 0.21)
    for x in (-1.0, 1.05):
        made['fire'].append(lamp(f'lantern {x}', 'POINT', (x, BACK - 0.32, 1.7), 9, (1.0, 0.66, 0.34), shadow_soft_size=0.05))
    made['fire'].append(aimed(lamp('warm all over', 'AREA', (0.6, -2.6, 2.4), 26, (1.0, 0.72, 0.44), size=2.3), (0.6, 1.6, 1.2)))
    made['fire'].append(aimed(lamp('on the moose', 'SPOT', (2.5, -1.9, 1.8), 130, (1.0, 0.74, 0.48), spot_size=0.5, spot_blend=0.8, shadow_soft_size=0.1), (2.0, 1.3, 1.5)))
    made['fire'].append(aimed(lamp('on the bear', 'SPOT', (2.6, -1.8, 1.8), 80, (1.0, 0.68, 0.4), spot_size=0.45, spot_blend=0.9, shadow_soft_size=0.1), (1.86, 0.65, 0.25)))
    made['fire'].append(aimed(lamp('on the owl', 'SPOT', (-0.2, -1.2, 1.6), 30, (1.0, 0.76, 0.5), spot_size=0.35, spot_blend=0.9), (-0.56, BACK, 2.05)))
    made['moon'][1].data.energy = 7


def seats():
    at, turn = SEATS['fox'][0], spin(math.radians(68))
    p = lambda x, y, z: at + turn @ Vector((x, y, z))
    put('chair seat', box((0.5, 0.46, 0.07), p(0, 0, 0.42), turn), PINE, bevel=0.02)
    put('chair fur', pillow((0.56, 0.52, 0.16), p(0, 0, 0.5), turn, across=9), FUR_PALE, smooth=True)
    back = [(-0.2, 0.46), (-0.25, 0.8), (-0.14, 1.02), (0, 0.95), (0.14, 1.02), (0.25, 0.8), (0.2, 0.46)]
    n = len(back)
    put('chair back', shape([p(x, y, z) for y in (0.22, 0.27) for x, z in back], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]), PINE_UP, bevel=0.012)
    for x, y in ((-0.18, -0.16), (0.18, -0.16), (-0.18, 0.18), (0.18, 0.18)):
        put(f'chair leg {x} {y}', tube([p(x, y, 0.42), p(x * 1.25, y * 1.25, 0)], [0.032, 0.026], 9), PINE_UP, smooth=True)
    m, high = SEATS['mouse']
    put('mouse log', turned([(0.2, 0), (0.205, high - 0.08), (0.19, high - 0.06)], m, 20), PINE_UP, bevel=0.006)
    put('mouse fur', pillow((0.46, 0.44, 0.15), m + Vector((0, 0, high - 0.04)), spin(0.2), across=9), FUR_GREY, smooth=True)
    d, high = SEATS['dachshund']
    put('dachshund log', turned([(0.24, 0), (0.245, high - 0.07), (0.23, high - 0.05)], d, 22), PINE_UP, bevel=0.006)
    put('dachshund fur', pillow((0.56, 0.52, 0.13), d + Vector((0, 0, high - 0.03)), spin(0.3), across=9), FUR_PALE, smooth=True)
    you = Vector((0.62, -1.18, 0))
    put('empty log', turned([(0.19, 0), (0.195, 0.4), (0.18, 0.42)], you, 20), PINE_UP, 'front', bevel=0.006)
    put('empty fur', pillow((0.44, 0.42, 0.13), you + Vector((0, 0, 0.45)), spin(0.4), across=9), FUR_BROWN, 'front', smooth=True)


def table():
    top, radius = TABLE['top'], TABLE['radius']
    # One slice of a very old tree.
    put('table top', turned([(radius - 0.03, top - 0.09), (radius - 0.004, top - 0.07), (radius, top - 0.02), (radius - 0.02, top)], (0, 0, 0), 48), TABLE_TOP, 'front', bevel=0.004)
    put('table bark', turned([(radius - 0.012, top - 0.088), (radius + 0.012, top - 0.07), (radius + 0.012, top - 0.025), (radius - 0.004, top - 0.008)], (0, 0, 0), 48, closed=False), PINE_DEEP, 'front', wobble=0.006, subdivide=1, exported=False)
    joined('rings', [tube([(r * math.cos(a) + 0.03, r * math.sin(a) * 0.98, top + 0.0005) for a in [k * math.pi / 32 for k in range(65)]], 0.0017, 4) for r in (0.2, 0.31, 0.4, 0.48, 0.55, 0.615, 0.67, 0.72)], OAK, 'front', exported=False)
    put('table foot', turned([(0.34, 0), (0.3, 0.08), (0.2, 0.2), (0.2, top - 0.2), (0.32, top - 0.08)], (0, 0, 0), 22, closed=False), PINE_UP, 'front', smooth=True)
    plan()

    def birch(x, y, z):
        put('candle log', turned([(0.086, 0), (0.09, 0.006), (0.088, 0.056), (0.082, 0.062), (0, 0.062)], (x, y, z + 0.002), 24, closed=False), PAINT_CREAM, 'front', smooth=True)
        joined('birch marks', [box((0.03, 0.004, 0.006), (x + 0.0885 * math.sin(a), y - 0.0885 * math.cos(a), z + h), spin(a)) for a, h in ((-0.9, 0.02), (-0.35, 0.045), (0.2, 0.018), (0.7, 0.04), (1.2, 0.022))], DARK, 'front', exported=False)
        for k, a in enumerate((2.6, 3.3, -2.2)):
            put(f'fir {k}', tube([(x + 0.08 * math.cos(a), y + 0.08 * math.sin(a), z + 0.02), (x + 0.2 * math.cos(a), y + 0.2 * math.sin(a), z + 0.02)], [0.024, 0.004], 7), PAINT_GREEN, 'front', smooth=True)
        joined('berries', [ball((0.0115,) * 3, (x + dx, y + dy, z + 0.02), None, 8, 6) for dx, dy in ((-0.1, 0.0), (-0.115, -0.03), (0.02, -0.105))], WOOL_RED, 'front', smooth=True)
    candle(birch, raised=0.054)

    # A pot of cheese by the plan, whose corner is on one of its forks, dipped already.
    hold = on_table(PLAN['wide'] / 2 - 0.05, PLAN['high'] / 2 - 0.045)
    pot = Vector((0.47, 0.42, top))
    put('pot stand', turned([(0.1, 0), (0.105, 0.01), (0.07, 0.03)], pot, 20, closed=False), IRON, 'front', smooth=True)
    put('pot', turned([(0.06, 0.03), (0.115, 0.05), (0.132, 0.1), (0.126, 0.15), (0.134, 0.156), (0.118, 0.156), (0.11, 0.13)], pot, 26, closed=False), ENAMEL, 'front', smooth=True)
    put('fondue', turned([(0, 0.142), (0.116, 0.14)], pot, 24, closed=False), FONDUE, 'front', smooth=True)
    joined('fondue runs', [tube([pot + Vector((0.13 * math.cos(a), 0.13 * math.sin(a), 0.158)), pot + Vector((0.137 * math.cos(a), 0.137 * math.sin(a), 0.12)), pot + Vector((0.135 * math.cos(a), 0.135 * math.sin(a), 0.158 - long))], [0.013, 0.0115, 0.014], 7) for a, long in ((-1.9, 0.075), (-1.5, 0.05), (-2.5, 0.06))], FONDUE, 'front', smooth=True)
    for k, a in enumerate((0.7, 2.2)):
        put(f'dipped fork {k}', tube([pot + Vector((0.05 * math.cos(a), 0.05 * math.sin(a), 0.14)), pot + Vector((0.2 * math.cos(a), 0.2 * math.sin(a), 0.29))], [0.004, 0.006], 6), (PAINT_BLUE, WOOL_RED)[k], 'front', smooth=True)
    way = Vector((0.28, 0.2, 1)).normalized()
    side = way.cross(Vector((0.2, 1, 0))).normalized()
    joined('fork', [tube([hold + way * 0.05, hold + way * 0.18], [0.0036, 0.0036], 6)] + [tube([hold + side * 0.012 * s, hold + side * 0.012 * s + way * 0.045, hold + way * 0.058], 0.0028, 5) for s in (-1, 1)], STEEL, 'front', smooth=True)
    put('fork handle', tube([hold + way * 0.16, hold + way * 0.25], [0.008, 0.0095], 8), PAINT_GREEN, 'front', smooth=True)
    put('bread on it', box((0.04, 0.036, 0.034), hold + way * 0.05, spin(0.4)), CRUMB, 'front', bevel=0.006)
    put('cheese on that', ball((0.027, 0.025, 0.016), hold + way * 0.062, None, 10, 7), FONDUE, 'front', smooth=True)

    for name, x, y, scale in (("fox's", -0.63, -0.36, 1.0), ("mouse's", -0.2, 0.52, 0.62), ("dachshund's", 0.62, -0.1, 1.0)):
        mug(f'{name} mug', (x, y, top), PAINT_CREAM, turn={'f': 2.4, 'm': 1.9, 'd': -0.4}[name[0]], high=0.105 * scale, wide=0.056 * scale)
        put(f'{name} band', turned([(0.0565 * scale, 0.036 * scale), (0.0555 * scale, 0.062 * scale)], (x, y, top), 20, closed=False), PAINT_RED, 'front', smooth=True, exported=False)
        put(f'{name} cocoa', turned([(0, 0.088 * scale), (0.047 * scale, 0.088 * scale)], (x, y, top), 18, closed=False), COCOA, 'front', smooth=True)
        joined(f'{name} marshmallows', [ball((0.013 * scale, 0.013 * scale, 0.01 * scale), (x + 0.02 * scale * math.cos(a), y + 0.02 * scale * math.sin(a), top + 0.094 * scale), None, 8, 6) for a in (0.3, 2.4, 4.4)], SNOW, 'front', smooth=True)
    # Bread in cubes on a board, and sausages.
    at = Vector((-0.5, 0.36, top))
    put('board', box((0.3, 0.19, 0.016), at + Vector((0, 0, 0.01)), spin(0.25)), LOG_END, 'front', bevel=0.005)
    joined('cubes', [box((0.036, 0.036, 0.034), at + spin(0.25) @ Vector((-0.09 + 0.045 * (k % 4), -0.045 + 0.047 * (k // 4 % 2), 0.036 + 0.034 * (k // 8))), spin(k * 1.3)) for k in range(12)], CRUMB, 'front', bevel=0.005)
    for k in range(3):
        put(f'sausage {k}', tube([at + spin(0.25) @ Vector((0.085 + 0.02 * k, -0.08, 0.034)), at + spin(0.25) @ Vector((0.1 + 0.02 * k, 0, 0.037)), at + spin(0.25) @ Vector((0.085 + 0.02 * k, 0.08, 0.034))], [0.008, 0.0145, 0.008], 9), SAUSAGE, 'front', smooth=True)
    joined('coins', [turned([(0.0135, 0), (0.0145, 0.0008), (0.0145, 0.0026), (0.0135, 0.0034)], (x + rng.uniform(-0.002, 0.002), y + rng.uniform(-0.002, 0.002), top + k * 0.0035), 14) for x, y, count in ((0.44, 0.07, 10), (0.48, 0.03, 8), (0.425, 0.02, 6), (0.52, 0.075, 5)) for k in range(count)], GOLD, 'front', exported=False)
    joined('dice', [box((0.018, 0.018, 0.018), (0.5, -0.36, top + 0.009), spin(0.4)), box((0.018, 0.018, 0.018), (0.535, -0.33, top + 0.009), spin(1.1))], BONE, 'front', bevel=0.003)


def build():
    walls()
    clock()
    moose()
    bear()
    fittings()
    seats()
    table()
