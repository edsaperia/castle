"""The barn: where they begin. Boards with the night coming through them, hay, a leak in the roof, a cartwheel on a crate for a
table, the candle in a turnip, and a cow who would like to know what they are planning."""
from kit import *

BOARD = stuff('old boards', 0x1f1a16, 0x7b6c58, 0.9, scale=5, stretch=(9, 9, 1), bump=0.6, accent=0x4c4236)
BOARD_ACROSS = stuff('old boards across', 0x1f1a16, 0x7b6c58, 0.9, scale=5, stretch=(1, 9, 9), bump=0.6, accent=0x4c4236)
POLE = stuff('pole', 0x261a10, 0x7a5c3a, 0.85, scale=5, stretch=(1, 8, 8), bump=0.6, accent=0x4d3820)
POLE_UP = stuff('pole upright', 0x261a10, 0x7a5c3a, 0.85, scale=5, stretch=(8, 8, 1), bump=0.6, accent=0x4d3820)
HAY = stuff('hay', 0x6b4a16, 0xd9ae4c, 0.95, scale=26, stretch=(1, 5, 5), bump=1.0, accent=0xa9802f)
STALK = stuff('stalks', 0xa67c2a, 0xf0cf72, 0.8, scale=9, bump=0.1)
MUD = stuff('trodden earth', 0x1c130b, 0x57401f, 0.95, scale=4, bump=0.5, accent=0x35260f)
TIN = stuff('tin', 0x54575a, 0xa9afb2, 0.45, metallic=0.9, scale=8, bump=0.2)
TURNIP = stuff('turnip', 0xe6d9c0, 0xf6efe0, 0.5, scale=4, bump=0.1)
PURPLE = stuff('turnip top', 0x7c3b6d, 0xb86aa0, 0.5, scale=4, bump=0.1)
LEAF = stuff('leaves', 0x1f3d14, 0x5c8a35, 0.6, scale=8, bump=0.2)
CARROT = stuff('carrot', 0xb5470f, 0xf08a2c, 0.5, scale=9, bump=0.2)
SHELL = stuff('eggs', 0xd8b48c, 0xf3dfc4, 0.5, scale=6, bump=0.03)
HIDE = stuff('cow', 0x4a2715, 0x8d5530, 0.85, scale=7, bump=0.35)
BLAZE = stuff('cow, white', 0xcdbba2, 0xf2e8d8, 0.85, scale=8, bump=0.25)
MUZZLE = stuff('muzzle', 0xb87a6c, 0xe6b1a2, 0.35, scale=8, bump=0.15)
HORN = stuff('horn', 0x8a7656, 0xe8dbbc, 0.4, scale=6, stretch=(1, 1, 5), bump=0.1)
HEN = stuff('hen', 0xb06a2c, 0xe9b878, 0.85, scale=14, bump=0.5)
COMB = stuff('comb', 0x9c1a16, 0xdf4634, 0.5, scale=9, bump=0.1)
EYE_WHITE = stuff('eye', 0xf2ead9, 0xfffaf0, 0.15, scale=3, bump=0, coat=1)
EYE_DARK = stuff('pupil', 0x0a0604, 0x1a0e08, 0.08, scale=3, bump=0, coat=1)
WATER = stuff('water', 0x2b3a44, 0x6b8896, 0.05, scale=2, bump=0.02, coat=1)
SACK = stuff('sacking', 0x6d5636, 0xb79a6a, 0.95, scale=24, bump=0.5)


def walls():
    w = WINDOW
    x0, x1, z0, z1 = w['x'] - w['wide'] / 2, w['x'] + w['wide'] / 2, w['z'] - w['high'] / 2, w['z'] + w['high'] / 2
    # Boards with the night between them, and a hole where one side of the hatch has gone.
    loose = dict(wide=(0.17, 0.27), gap=0.014, thick=0.028, uneven=0.012)
    planks('left of the hatch', LEFT, x0, BACK, 0, CEILING, BOARD, **loose)
    planks('right of the hatch', x1, RIGHT, BACK, 0, CEILING, BOARD, **loose)
    planks('under the hatch', x0, x1, BACK, 0, z0, BOARD, **loose)
    planks('over the hatch', x0, x1, BACK, z1, CEILING, BOARD, **loose)
    for name, a, b, c, d in (('back 1', LEFT, x0, 0, CEILING), ('back 2', x1, RIGHT, 0, CEILING), ('back 3', x0, x1, 0, z0), ('back 4', x0, x1, z1, CEILING)):
        flat(name, [(a, BACK, c), (b, BACK, c), (b, BACK, d), (a, BACK, d)], BOARD)
    pane(0.24)
    # Its frame, and a shutter hanging by one hinge.
    for k, (size, at) in enumerate((((0.09, 0.09, w['high'] + 0.2), (x0 - 0.02, BACK - 0.02, w['z'])), ((0.09, 0.09, w['high'] + 0.2), (x1 + 0.02, BACK - 0.02, w['z'])))):
        put(f'hatch post {k}', box(size, at), POLE_UP, bevel=0.012, wobble=0.015, subdivide=3)
    put('hatch sill', box((w['wide'] + 0.28, 0.16, 0.07), (w['x'], BACK - 0.03, z0 - 0.02)), BOARD_ACROSS, bevel=0.012, wobble=0.014, subdivide=3)
    put('hatch head', box((w['wide'] + 0.28, 0.11, 0.08), (w['x'], BACK - 0.02, z1 + 0.03)), BOARD_ACROSS, bevel=0.012, wobble=0.014, subdivide=3)
    lean = Matrix.Rotation(math.radians(13), 3, 'Y')
    for k in range(2):
        put(f'shutter {k}', box((0.145, 0.025, 0.78), Vector((x0 - 0.33 + k * 0.155, BACK - 0.09, w['z'] - 0.1)) , lean), BOARD, bevel=0.005)
    for dz in (-0.26, 0.24):
        put(f'shutter bar {dz}', box((0.32, 0.02, 0.07), Vector((x0 - 0.25, BACK - 0.112, w['z'] - 0.1)) + lean @ Vector((0, 0, dz)), lean), BOARD_ACROSS, bevel=0.004, exported=False)
    # One bar left across it, tied on with string.
    put('hatch bar', tube([(x0 - 0.04, BACK - 0.03, w['z'] - 0.29), (x1 + 0.04, BACK - 0.03, w['z'] - 0.23)], 0.014, 8), POLE, smooth=True, exported=False)

    put('left wall', shape([(LEFT, -4.6, 0), (LEFT, BACK, 0), (LEFT, BACK, CEILING), (LEFT, -4.6, CEILING)], [(0, 1, 2, 3)]), BOARD, wobble=0.03, subdivide=5)
    for k, (x, y) in enumerate(((LEFT + 0.09, BACK - 0.09), (-0.98, BACK - 0.05), (1.0, BACK - 0.05), (LEFT + 0.05, 0.1))):
        put(f'post {k}', turned([(0.085, 0), (0.08, 0.7), (0.088, 1.5), (0.078, CEILING)], (x, y, 0), 10), POLE_UP, wobble=0.03, subdivide=2)
    put('rail', tube([(LEFT, BACK - 0.06, 1.02), (0.3, BACK - 0.07, 0.99), (RIGHT, BACK - 0.06, 1.05)], 0.055, 9), POLE, wobble=0.02, subdivide=2)
    put('floor', shape([(LEFT, -4.6, 0), (RIGHT, -4.6, 0), (RIGHT, BACK, 0), (LEFT, BACK, 0)], [(0, 1, 2, 3)]), MUD, wobble=0.05, subdivide=6)
    dark_behind()
    # Thatch overhead on poles, and the holes in it.
    put('ceiling', shape([(LEFT, -4.6, CEILING + 0.08), (LEFT, BACK, CEILING + 0.08), (RIGHT, BACK, CEILING + 0.08), (RIGHT, -4.6, CEILING + 0.08)], [(0, 1, 2, 3)]), HAY, wobble=0.1, subdivide=6)
    for k, x in enumerate((-2.15, -1.3, -0.5, 0.35, 1.15, 1.95, 2.8)):
        put(f'rafter {k}', tube([(x, -3.7, CEILING + rng.uniform(-0.03, 0.02)), (x + rng.uniform(-0.05, 0.05), -0.8, CEILING - 0.01), (x + rng.uniform(-0.05, 0.05), BACK, CEILING - 0.02)], [0.05, 0.055, 0.05], 9), POLE, wobble=0.03, subdivide=2)
    # The beam that the bat has: a tree with its bark off.
    middle = (CEILING + BEAM['foot']) / 2
    radius = (CEILING - BEAM['foot']) / 2 - 0.02
    put('beam', tube([(LEFT, BEAM['y'] + 0.02, middle), (-1.2, BEAM['y'], middle + 0.02), (0.3, BEAM['y'], middle), (1.7, BEAM['y'] + 0.02, middle + 0.02), (RIGHT, BEAM['y'], middle)], [radius * 1.02, radius * 0.96, radius, radius * 0.95, radius], 14), POLE, smooth=True, wobble=0.05, subdivide=3)
    straw('straw from the roof', 90, [(x, y, CEILING - 0.03, 0.5, -1.0) for x in (-2, -1.2, 1.4, 2.2) for y in (0.4, 1.3)], STALK, (0.08, 0.26))
    # A cobweb in the corner of the hatch.
    middle = Vector((x1 - 0.03, BACK - 0.09, z1 - 0.02))
    threads = []
    ends = [middle + Vector((-0.24 * math.cos(a), 0, -0.24 * math.sin(a))) for a in (0.05, 0.42, 0.8, 1.2, 1.52)]
    threads += [tube([middle, end], 0.0011, 4) for end in ends]
    for r in (0.3, 0.55, 0.8):
        threads += [tube([middle.lerp(a, r), middle.lerp(a.lerp(b, 0.5), r * 0.9), middle.lerp(b, r)], 0.0009, 4) for a, b in zip(ends, ends[1:])]
    joined('cobweb', threads, BLAZE, exported=False)


def bale(name, size, at, turn, layer='room'):
    put(name, box(size, at, turn), HAY, layer, bevel=0.035, wobble=0.05, subdivide=4)
    for k in (-0.26, 0.26):
        around = [(size[0] * k, sy * (size[1] / 2 + 0.006), sz * (size[2] / 2 + 0.006)) for sy, sz in ((-1, -1), (-1, 1), (1, 1), (1, -1), (-1, -1))]
        put(f'{name} string {k}', tube([Vector(at) + turn @ Vector(p) for p in around], 0.006, 6), CORD, layer, exported=False)


def hay():
    bale('bale 1', (0.86, 0.46, 0.42), (-2.0, 1.52, 0.21), spin(0.08))
    bale('bale 2', (0.86, 0.46, 0.42), (-2.05, 1.55, 0.63), spin(-0.12))
    bale('bale 3', (0.86, 0.46, 0.42), (-0.2, 1.6, 0.21), spin(0.1))
    bale('bale 4', (0.8, 0.46, 0.4), (0.25, 1.62, 0.62), spin(-0.06))
    straw('straw on the floor', 420, [(x, y, 0.01, 0.8, 0.12) for x in (-1.9, -1.1, -0.3, 0.6, 1.5) for y in (-1.6, -0.7, 0.4, 1.2)], STALK)
    straw('straw about the bales', 150, [(-2.0, 1.3, 0.85, 0.5, 0.5), (-1.6, 1.25, 0.2, 0.4, 0.8), (0.1, 1.4, 0.82, 0.5, 0.5), (-2.1, 1.25, 0.45, 0.4, 0.9)], STALK, (0.08, 0.24))
    # A fork stood in it.
    put('fork handle', tube([(-1.3, 1.6, 0.0), (-1.18, 1.7, 1.62)], 0.016, 8), POLE_UP, smooth=True)
    tines = [tube([(-1.18 + d * 0.3, 1.7, 1.6), (-1.17 + d, 1.7, 1.7), (-1.15 + d, 1.68, 1.95)], [0.008, 0.007, 0.002], 6) for d in (-0.07, 0, 0.07)]
    joined('tines', tines, IRON, smooth=True)


def cow():
    """In her stall to the right, with her chin on the rail, and a hen asleep on her head."""
    # The stall.
    for k, (z, dz) in enumerate(((0.5, 0.0), (0.86, 0.02))):
        put(f'stall rail {k}', tube([(1.12, 0.98, z), (2.3, 0.95, z + dz), (RIGHT, 0.98, z)], 0.05, 9), POLE, wobble=0.02, subdivide=2)
    put('stall post', turned([(0.075, 0), (0.07, 0.6), (0.078, 1.22), (0.05, 1.27)], (1.16, 1.02, 0), 10), POLE_UP, wobble=0.02, subdivide=2)
    head = Vector((1.86, 0.82, 1.22))
    # She looks at the plan, a little down and to her right.
    way = (Vector((0.35, -0.9, 0.98)) - head).normalized()
    side = way.cross(Vector((0, 0, 1))).normalized()
    turn = Matrix((side, -way, side.cross(way) * 1.0)).transposed()
    if turn.determinant() < 0:
        turn = Matrix((-side, -way, side.cross(way))).transposed()
    # Of her head: x to the side, -y to the nose, z up.
    at = lambda x, y, z: head + turn @ Vector((x, y, z))
    put('cow body', ball((0.42, 0.75, 0.42), (2.32, 1.55, 1.02), None, 20, 12), HIDE, smooth=True, wobble=0.03, subdivide=1)
    put('cow neck', tube([at(0, 0.62, -0.08), at(0, 0.32, -0.02), at(0, 0.1, 0.0)], [0.27, 0.2, 0.15], 16), HIDE, smooth=True)
    skull = [(0.02, 0.2, 0.06), (0.09, 0.17, 0.05), (0.158, 0.09, 0.02), (0.15, -0.03, 0.0), (0.118, -0.16, -0.035), (0.105, -0.28, -0.06), (0.112, -0.36, -0.075), (0.08, -0.43, -0.085), (0.01, -0.45, -0.088)]
    vertices, faces, sides = [], [], 18
    for r, y, z in skull:
        for i in range(sides):
            a = 2 * math.pi * i / sides
            vertices.append(at(r * math.cos(a), y, z + r * 1.12 * math.sin(a)))
    for ring in range(len(skull) - 1):
        for i in range(sides):
            a, b = ring * sides + i, ring * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    put('cow head', shape(vertices, faces), HIDE, smooth=True, subdivide=1)
    put('cow blaze', ball((0.062, 0.22, 0.03), at(0, -0.08, 0.125), turn @ Matrix.Rotation(math.radians(17), 3, 'X'), 14, 9), BLAZE, smooth=True)
    put('cow muzzle', ball((0.128, 0.1, 0.098), at(0, -0.39, -0.08), turn, 18, 12), MUZZLE, smooth=True)
    for s in (-1, 1):
        put(f'cow nostril {s}', ball((0.022, 0.014, 0.016), at(0.052 * s, -0.476, -0.05), turn, 10, 7), EYE_DARK, smooth=True)
        put(f'cow eye {s}', ball((0.06, 0.046, 0.064), at(0.118 * s, -0.09, 0.056), turn, 14, 10), EYE_WHITE, smooth=True)
        put(f'cow pupil {s}', ball((0.036, 0.02, 0.043), at(0.128 * s - 0.016, -0.127, 0.044), turn, 12, 9), EYE_DARK, smooth=True)
        put(f'cow lid {s}', ball((0.067, 0.053, 0.032), at(0.118 * s, -0.088, 0.102), turn @ Matrix.Rotation(0.25 * s, 3, 'Y'), 14, 9), HIDE, smooth=True)
        put(f'cow ear {s}', ball((0.135, 0.028, 0.06), at(0.265 * s, 0.09, 0.075), turn @ Matrix.Rotation(0.22 * s, 3, 'Y') @ Matrix.Rotation(0.3 * s, 3, 'Z'), 14, 9), HIDE, smooth=True)
        put(f'cow inner ear {s}', ball((0.095, 0.016, 0.036), at(0.268 * s, 0.069, 0.072), turn @ Matrix.Rotation(0.22 * s, 3, 'Y') @ Matrix.Rotation(0.3 * s, 3, 'Z'), 12, 8), MUZZLE, smooth=True, exported=False)
        put(f'cow horn {s}', tube([at(0.1 * s, 0.1, 0.15), at(0.19 * s, 0.09, 0.2), at(0.235 * s, 0.05, 0.29), at(0.215 * s, 0.02, 0.36)], [0.032, 0.028, 0.02, 0.005], 10), HORN, smooth=True)
    # What she is chewing.
    straw('cud', 6, [(*at(0.1, -0.44, -0.12), 0.01, 0.1)], STALK, (0.12, 0.24), thick=0.004)
    # The hen, quite comfortable.
    nest = at(0.0, 0.12, 0.2) + Vector((0, 0, 0.055))
    put('hen', ball((0.125, 0.1, 0.092), nest, spin(0.5), 16, 11), HEN, smooth=True, wobble=0.012, subdivide=1)
    put('hen tail', ball((0.075, 0.03, 0.075), nest + Vector((0.125, 0.045, 0.06)), spin(0.5, 0, -0.5), 12, 8), HEN, smooth=True)
    put('hen head', ball((0.046, 0.044, 0.048), nest + Vector((-0.095, -0.065, 0.062)), None, 12, 9), HEN, smooth=True)
    put('hen beak', turned([(0.014, 0), (0.001, 0.034)], nest + Vector((-0.13, -0.095, 0.05)), 8, spin(0.5) @ Matrix.Rotation(math.radians(-100), 3, 'Y')), CARROT)
    joined('hen comb', [ball((0.012, 0.007, 0.017), nest + Vector((-0.105 + k * 0.02, -0.072 + k * 0.012, 0.112 - 0.006 * k)), None, 8, 6) for k in range(3)], COMB, smooth=True)
    put('hen lid', tube([nest + Vector((-0.118, -0.103, 0.068)), nest + Vector((-0.104, -0.109, 0.062)), nest + Vector((-0.09, -0.107, 0.068))], 0.0028, 5), EYE_DARK, exported=False)


def leak():
    """A bucket under the hole in the roof, and the drop that is just now falling."""
    x, y = 1.34, 0.28
    put('pail', turned([(0.1, 0), (0.135, 0.25), (0.142, 0.255), (0.142, 0.265), (0.128, 0.26), (0.12, 0.2)], (x + 0.55, y - 0.2, 0), 20, closed=False), TIN, smooth=True)
    put('pail water', turned([(0.0, 0.2), (0.122, 0.2)], (x + 0.55, y - 0.2, 0), 20, closed=False), WATER)
    for k, z in enumerate((2.3, 1.72, 0.62)):
        put(f'drop {k}', turned([(0.001, 0.03), (0.007, 0.012), (0.009, 0.004), (0.006, -0.004), (0.001, -0.007)], (x + 0.55, y - 0.2, z), 8, closed=False), WATER, smooth=True, exported=False)


def lantern():
    """One lantern, on a string from a rafter, with a bad wick."""
    x, y, z = 1.2, 0.95, 1.98
    put('lantern foot', turned([(0.06, 0), (0.065, 0.02), (0.05, 0.03)], (x, y, z), 12), IRON)
    put('lantern head', turned([(0.055, 0.17), (0.06, 0.18), (0.028, 0.22), (0.02, 0.25)], (x, y, z), 12), IRON)
    joined('lantern bars', [tube([(x + 0.05 * math.cos(a), y + 0.05 * math.sin(a), z + 0.02), (x + 0.05 * math.cos(a), y + 0.05 * math.sin(a), z + 0.18)], 0.004, 5) for a in (0.4, 1.97, 3.54, 5.11)], IRON, exported=False)
    put('lantern ring', tube([(x + 0.04 * math.sin(a), y, z + 0.28 + 0.04 * math.cos(a)) for a in [k * math.pi / 6 for k in range(13)]], 0.004, 6), IRON, exported=False)
    put('lantern string', tube([(x, y, z + 0.32), (x, y, CEILING)], 0.005, 5), CORD, exported=False)
    flame = put('lantern flame', turned([(0.001, 0.045), (0.013, 0.06), (0.012, 0.08), (0.001, 0.12)], (x, y, z), 10, closed=False), glow('wick', 0xffb050, 40), smooth=True, exported=False)
    flame['lit by'] = 'fire'


def lights(made, lamp, aimed):
    # Little of it: one lantern, and what comes in at the door from the yard.
    for one in made['fire']:
        one.data.energy = 26
        one.data.color = (1.0, 0.5, 0.18)
    made['fire'].append(lamp('lantern light', 'POINT', (1.24, 0.78, 2.04), 26, (1.0, 0.55, 0.2), shadow_soft_size=0.03))
    # More moon than anywhere, for there is more hole than wall.
    made['moon'].append(aimed(lamp('through the roof', 'SPOT', (1.95, 0.6, 5), 900, (0.55, 0.74, 1.0), spot_size=0.16, spot_blend=0.4), (1.9, 0.1, 0)))
    # And through the boards and the thatch, all over: it is a clear night, indoors too.
    made['moon'][1].data.energy = 26
    made['moon'].append(aimed(lamp('through the thatch', 'AREA', (-0.5, 0.9, 2.5), 30, (0.5, 0.7, 1.0), shape='RECTANGLE', size=4.6, size_y=1.4), (0.2, 0.9, 0)))
    made['moon'].append(aimed(lamp('on the cow', 'SPOT', (0.9, -1.4, 2.6), 60, (0.6, 0.78, 1.0), spot_size=0.5, spot_blend=0.8, shadow_soft_size=0.3), (1.9, 0.8, 1.2)))


def seats():
    at, turn = SEATS['fox'][0], spin(math.radians(68))
    bale('fox bale', (0.72, 0.5, 0.48), at + Vector((0, 0, 0.24)), turn)
    straw('straw on the fox bale', 40, [(at.x, at.y, 0.48, 0.4, 0.5)], STALK, (0.08, 0.2))
    # The mouse on two pails; the dachshund on a sack of feed.
    m, high = SEATS['mouse']
    put('mouse pail', turned([(0.17, 0), (0.18, 0.012), (0.145, high - 0.26), (0.14, high - 0.25)], m, 20), TIN, smooth=False, bevel=0.003)
    put('mouse pail 2', turned([(0.18, high - 0.25), (0.19, high - 0.235), (0.15, high - 0.01), (0.14, high)], m + Vector((0.01, 0.01, 0)), 20), TIN, bevel=0.003)
    d, high = SEATS['dachshund']
    put('dachshund sack', pillow((0.56, 0.46, high * 1.5), d + Vector((0, 0, high * 0.5)), spin(0.3)), SACK, smooth=True, wobble=0.02, subdivide=1)
    # Yours: a milking stool.
    stool('empty stool', (0.62, -1.18, 0), 0.42, 0.17, 'front', turn=1.0)


def turnip(x, y, top):
    put('turnip', ball((0.088, 0.088, 0.06), (x, y, top + 0.052), None, 20, 12), TURNIP, 'front', smooth=True)
    put('turnip top', turned([(0.086, 0.052), (0.082, 0.076), (0.062, 0.098), (0.04, 0.104)], (x, y, top + 0.002), 20, closed=False), PURPLE, 'front', smooth=True)
    for k, (a, r) in enumerate(((2.4, 0.14), (2.9, 0.12), (3.5, 0.13))):
        out = Vector((math.cos(a), math.sin(a), 0))
        put(f'turnip leaf {k}', ball((r * 0.5, 0.022, 0.006), Vector((x, y, top + 0.07)) + out * (0.06 + r * 0.5), spin(a, 0, 0.35), 10, 7), LEAF, 'front', smooth=True)


def table():
    top, radius = TABLE['top'], TABLE['radius']
    # A cartwheel, boarded over, on a crate.
    put('table top', turned([(radius - 0.03, top - 0.035), (radius - 0.02, top - 0.03), (radius - 0.02, top - 0.004), (radius - 0.03, top)], (0, 0, 0), 48), TABLE_TOP, 'front', bevel=0.003)
    for k, y in enumerate((-0.56, -0.33, -0.1, 0.12, 0.36, 0.58)):
        half = math.sqrt((radius - 0.03) ** 2 - y ** 2)
        put(f'gap {k}', box((half * 2 - 0.02, 0.006, 0.004), (0, y + rng.uniform(-0.012, 0.012), top)), EYE_DARK, 'front', exported=False)
    put('wheel rim', turned([(radius - 0.075, top - 0.1), (radius, top - 0.1), (radius, top - 0.028), (radius - 0.075, top - 0.028)], (0, 0, 0), 48, closed=False), BOARD_ACROSS, 'front', bevel=0.004)
    put('wheel tyre', turned([(radius + 0.001, top - 0.098), (radius + 0.012, top - 0.096), (radius + 0.012, top - 0.032), (radius + 0.001, top - 0.03)], (0, 0, 0), 48, closed=False), IRON, 'front')
    put('wheel hub', turned([(0.1, top - 0.24), (0.12, top - 0.2), (0.12, top - 0.05)], (0, 0, 0), 16), OAK_UP, 'front')
    joined('wheel spokes', [tube([(0.1 * math.cos(a), 0.1 * math.sin(a), top - 0.1), (0.75 * math.cos(a), 0.75 * math.sin(a), top - 0.066)], 0.024, 7) for a in [k * math.pi / 5 for k in range(10)]], OAK, 'front', smooth=True, exported=False)
    crate, turn = 0.62, spin(0.35)
    for z in (0.09, 0.27, 0.45):
        for k, (dx, dy, wide, deep) in enumerate(((0, -crate / 2, crate, 0.02), (0, crate / 2, crate, 0.02), (-crate / 2, 0, 0.02, crate), (crate / 2, 0, 0.02, crate))):
            put(f'crate {z} {k}', box((wide + 0.02, deep + 0.0, 0.15), turn @ Vector((dx, dy, z)), turn), BOARD_ACROSS, 'front', bevel=0.004)
    put('crate dark', box((crate - 0.03, crate - 0.03, 0.5), (0, 0, 0.25), turn), EYE_DARK, 'front')

    plan()
    candle(turnip)

    # What there was to be had.
    mug("fox's cup", (-0.63, -0.36, top), TIN, turn=2.4, high=0.11, wide=0.048)
    mug("mouse's cup", (-0.2, 0.52, top), BONE, turn=1.9, high=0.07, wide=0.036)
    mug("dachshund's cup", (0.62, -0.1, top), TIN, turn=-0.4, high=0.12, wide=0.05)
    # A bunch of carrots, one of them begun.
    at = Vector((-0.5, 0.36, top))
    for k, (a, length) in enumerate(((0.35, 0.2), (0.12, 0.22), (0.62, 0.17))):
        way = Vector((math.cos(a), math.sin(a), 0))
        put(f'carrot {k}', tube([at + Vector((0, 0, 0.022)), at + way * length * 0.5 + Vector((0, 0, 0.02)), at + way * length + Vector((0, 0, 0.008))], [0.022, 0.017, 0.003], 10), CARROT, 'front', smooth=True)
    for k in range(6):
        a = 3.3 + k * 0.17
        put(f'carrot leaf {k}', tube([at + Vector((0, 0, 0.024)), at + Vector((math.cos(a) * 0.09, math.sin(a) * 0.09, 0.05)), at + Vector((math.cos(a) * 0.17, math.sin(a) * 0.17, 0.02))], [0.004, 0.012, 0.002], 6), LEAF, 'front', smooth=True)
    # Three eggs in a nest of straw, by courtesy of the hen; and a bottle of milk, by courtesy of the cow.
    for k, (dx, dy) in enumerate(((0, 0), (0.062, 0.018), (0.024, 0.06))):
        put(f'egg {k}', ball((0.026, 0.026, 0.034), (0.33 + dx, 0.16 + dy, top + 0.028), spin(k, 1.2, 0.3), 12, 9), SHELL, 'front', smooth=True)
    straw('nest', 46, [(0.36, 0.19, top + 0.004, 0.11, 0.25)], STALK, (0.05, 0.12), 'front', 0.0018)
    put('milk', turned([(0.052, 0), (0.056, 0.01), (0.056, 0.13), (0.03, 0.18), (0.026, 0.2), (0.03, 0.215), (0.024, 0.215)], (0.5, 0.42, top), 20), BLAZE, 'front', smooth=True)
    # The plan's corner is held down by a horseshoe, the wrong way up for luck.
    point = on_table(PLAN['wide'] / 2 - 0.08, PLAN['high'] / 2 - 0.07)
    put('horseshoe', tube([point + Vector((0.05 * math.sin(a) * (1 - 0.16 * (abs(a) > 1.9)), 0.058 * math.cos(a), 0.012)) for a in [-2.5 + k * 0.5 for k in range(11)]], 0.0105, 8), IRON, 'front', smooth=True)
    # All the money they have: two coins and a button. The dice.
    joined('coins', [turned([(0.0125, 0), (0.0138, 0.0008), (0.0138, 0.0022), (0.0125, 0.003)], (x, y, top + 0.002), 12) for x, y in ((0.46, 0.05), (0.5, 0.075))], COPPER, 'front')
    put('button', turned([(0.012, 0), (0.014, 0.002), (0.012, 0.004), (0.008, 0.003)], (0.515, 0.03, top + 0.002), 14), PURSE, 'front')
    joined('dice', [box((0.018, 0.018, 0.018), (0.5, -0.36, top + 0.009), spin(0.4)), box((0.018, 0.018, 0.018), (0.535, -0.33, top + 0.009), spin(1.1))], BONE, 'front', bevel=0.003)


def build():
    walls()
    hay()
    cow()
    leak()
    lantern()
    seats()
    table()
