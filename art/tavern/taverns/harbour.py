"""The fishermen's inn, on posts over the water: a room to themselves behind a curtain. Painted boards, a porthole, nets, a surprised
fish on the wall, a little anchor on the plan, and a hatch in the floor for the catch, which is shut."""
from kit import *

RIGHT = 4.5     # the wall goes on past the picture's edge, for the table stands aside at home
HATCH = dict(x=1.93, y=0.46, wide=0.66, deep=0.62)

TEAL = stuff('sea-green boards', 0x0f4a52, 0x35a39a, 0.6, scale=5, stretch=(1, 9, 9), bump=0.35, coat=0.15, accent=0x1f7277)
TEAL_UP = stuff('sea-green posts', 0x0f4a52, 0x35a39a, 0.6, scale=5, stretch=(9, 9, 1), bump=0.35, coat=0.15, accent=0x1f7277)
WHITE_PAINT = stuff('white paint', 0x8f8a78, 0xe3dcc6, 0.6, scale=5, stretch=(1, 9, 9), bump=0.3, accent=0xc4bca4)
WHITE_DEEP = stuff('white paint, along the depth', 0x8f8a78, 0xe3dcc6, 0.6, scale=5, stretch=(9, 1, 9), bump=0.3, accent=0xc4bca4)
WHITE_UP = stuff('white paint, upright', 0x8f8a78, 0xe3dcc6, 0.6, scale=5, stretch=(9, 9, 1), bump=0.3, accent=0xc4bca4)
DECK = stuff('deck', 0x3a2a1a, 0x9c7a50, 0.65, scale=5, stretch=(9, 1, 9), bump=0.35, accent=0x6d5232)
VELVET = stuff('red curtain', 0x5d0d14, 0xb52a2c, 0.95, scale=12, bump=0.15, accent=0x8c1a20)
ROPE = stuff('rope', 0x7a6038, 0xcbae74, 0.95, scale=34, stretch=(1, 1, 3), bump=0.7)
NET = stuff('net', 0x8a744a, 0xd2b980, 0.95, scale=20, bump=0.3)
FLOAT_GREEN = stuff('glass float', 0x1d6a5c, 0x7ed0b4, 0.06, scale=2, bump=0.02, coat=1)
FLOAT_AMBER = stuff('amber float', 0x8a4c12, 0xf0a83c, 0.06, scale=2, bump=0.02, coat=1)
FISH = stuff('fish', 0x35566e, 0xa9c4cc, 0.3, scale=18, stretch=(1, 1, 3), bump=0.25, coat=0.5, accent=0x6d93a4)
FISH_PALE = stuff('fish belly', 0xc4bda6, 0xf0ead8, 0.4, scale=10, bump=0.1, coat=0.4)
FIN = stuff('fin', 0x8a3a1c, 0xd87a3c, 0.5, scale=14, bump=0.2)
EYE_WHITE = stuff('eye', 0xf2ead9, 0xfffaf0, 0.15, scale=3, bump=0, coat=1)
EYE_DARK = stuff('pupil', 0x0a0604, 0x1a0e08, 0.08, scale=3, bump=0, coat=1)
LIFEBUOY = stuff('lifebuoy', 0xbfb7a4, 0xefe8d6, 0.7, scale=9, bump=0.15)
LIFE_RED = stuff('lifebuoy red', 0x8c1a16, 0xc93a2c, 0.7, scale=9, bump=0.15)
RUM = stuff('rum bottle', 0x2c1206, 0x7d3a12, 0.08, scale=3, bump=0.02, coat=1)
LABEL = stuff('label', 0xb8a272, 0xe6d6a8, 0.9, scale=8, bump=0.1)
LEMON = stuff('lemon', 0xc79a14, 0xf5d644, 0.45, scale=20, bump=0.25)
WATER = stuff('water', 0x04181e, 0x1f6a72, 0.05, scale=3, bump=0.5, coat=1)
SAIL = stuff('sails', 0xcdc3a6, 0xf4ecd6, 0.9, scale=9, bump=0.1)


def walls():
    w = WINDOW
    # Boards from side to side, as on a ship.
    x0, x1, z0, z1 = w['x'] - w['wide'] / 2, w['x'] + w['wide'] / 2, w['z'] - w['high'] / 2, w['z'] + w['high'] / 2
    z, k = 0.0, 0
    while z < CEILING:
        high = rng.uniform(0.15, 0.19)
        for a, b in ((LEFT, x0), (x1, RIGHT)) if z + high > z0 and z < z1 else ((LEFT, RIGHT),):
            put(f'board {k} {a:.1f}', box((b - a, 0.03, high + 0.004), ((a + b) / 2, BACK + 0.012 + rng.uniform(-0.003, 0.003), z + high / 2)), TEAL, bevel=0.006, exported=False)
        z += high
        k += 1
    for name, a, b, c, d in (('back 1', LEFT, x0, 0, CEILING), ('back 2', x1, RIGHT, 0, CEILING), ('back 3', x0, x1, 0, z0), ('back 4', x0, x1, z1, CEILING)):
        flat(name, [(a, BACK, c), (b, BACK, c), (b, BACK, d), (a, BACK, d)], TEAL)
    put('behind the boards', shape([(LEFT, BACK + 0.026, 0), (x0, BACK + 0.026, 0), (x0, BACK + 0.026, CEILING), (LEFT, BACK + 0.026, CEILING), (x1, BACK + 0.026, 0), (RIGHT, BACK + 0.026, 0), (RIGHT, BACK + 0.026, CEILING), (x1, BACK + 0.026, CEILING), (x0, BACK + 0.026, z0), (x1, BACK + 0.026, z0), (x0, BACK + 0.026, z1), (x1, BACK + 0.026, z1)], [(0, 1, 2, 3), (4, 5, 6, 7), (1, 4, 9, 8), (10, 11, 7, 2)]), TEAL, exported=False)
    # The porthole: a plate over the hole, a ring of brass, its bolts, and its cover hooked up out of the way.
    pane(0.24)
    middle, radius, sides = Vector((w['x'], BACK - 0.012, w['z'])), 0.335, 40
    corners, faces = [], []
    for i in range(sides):
        a = 2 * math.pi * i / sides
        c, s = math.cos(a), math.sin(a)
        reach = min(0.4 / max(abs(c), 1e-6), 0.47 / max(abs(s), 1e-6))
        corners += [middle + Vector((radius * c, 0, radius * s)), middle + Vector((reach * c, 0, reach * s)), middle + Vector((radius * 0.96 * c, 0.24, radius * 0.96 * s))]
    for i in range(sides):
        a, b = i * 3, (i + 1) % sides * 3
        faces += [(a, b, b + 1, a + 1), (a, a + 2, b + 2, b)]
    put('porthole plate', shape(corners, faces), TEAL)
    ring = [middle + Vector(((radius + 0.03) * math.cos(a), -0.02, (radius + 0.03) * math.sin(a))) for a in [2 * math.pi * k / 40 for k in range(41)]]
    put('porthole ring', tube(ring, 0.036, 7), BRASS, smooth=True)
    joined('porthole bolts', [ball((0.013, 0.012, 0.013), middle + Vector(((radius + 0.03) * math.cos(a), -0.055, (radius + 0.03) * math.sin(a))), None, 8, 6) for a in [0.26 + k * math.pi / 6 for k in range(12)]], BRASS, smooth=True, exported=False)
    # Two bars across the glass.
    joined('porthole bars', [tube([middle + Vector((-radius, 0.1, 0)), middle + Vector((radius, 0.1, 0))], 0.008, 6), tube([middle + Vector((0, 0.1, -radius)), middle + Vector((0, 0.1, radius))], 0.008, 6)], BRASS, smooth=True, exported=False)

    put('left wall', shape([(LEFT, -4.6, 0), (LEFT, BACK, 0), (LEFT, BACK, CEILING), (LEFT, -4.6, CEILING)], [(0, 1, 2, 3)]), TEAL_UP, wobble=0.012, subdivide=5)
    for name, x in (('rib 1', -1.02), ('rib 2', 0.98)):
        put(name, box((0.13, 0.1, CEILING), (x, BACK - 0.03, CEILING / 2)), WHITE_UP, bevel=0.016)
    put('corner rib', box((0.16, 0.16, CEILING), (LEFT + 0.05, BACK - 0.05, CEILING / 2)), WHITE_UP, bevel=0.016)
    put('rail', box((RIGHT - LEFT, 0.06, 0.09), ((RIGHT + LEFT) / 2, BACK - 0.03, 0.98)), WHITE_PAINT, bevel=0.018)
    put('left rail', box((0.06, 6, 0.09), (LEFT + 0.03, -1.1, 0.98)), WHITE_DEEP, bevel=0.018)
    x, k = LEFT, 0
    while x < RIGHT:
        up = -0.025 + rng.uniform(-0.002, 0.002)
        h = HATCH
        if abs(x + 0.08 - h['x']) < h['wide'] / 2 + 0.07:
            # Cut off at the hatch.
            near, far = h['y'] - h['deep'] / 2, h['y'] + h['deep'] / 2
            put(f'deck {k}', box((0.152, near + 4.7, 0.05), (x + 0.08, (near - 4.7) / 2, up)), DECK, bevel=0.004, exported=False)
            put(f'deck {k} beyond', box((0.152, 2.3 - far, 0.05), (x + 0.08, (far + 2.3) / 2, up)), DECK, bevel=0.004, exported=False)
        else:
            put(f'deck {k}', box((0.152, 7, 0.05), (x + 0.08, -1.2, up)), DECK, bevel=0.004, exported=False)
        x += 0.16
        k += 1
    flat('floor', [(LEFT, -4.6, 0), (RIGHT, -4.6, 0), (RIGHT, BACK, 0), (LEFT, BACK, 0)], DECK)
    put('water below', shape([(-9, -9, -0.34), (9, -9, -0.34), (9, 9, -0.34), (-9, 9, -0.34)], [(0, 1, 2, 3)]), WATER, exported=False)
    put('dark behind', shape([(-9, BACK + 0.04, -1), (9, BACK + 0.04, -1), (9, BACK + 0.04, 0.9), (-9, BACK + 0.04, 0.9)], [(0, 1, 2, 3)]), FLOOR, exported=False)
    put('ceiling', shape([(LEFT, -4.6, CEILING + 0.035), (LEFT, BACK, CEILING + 0.035), (RIGHT, BACK, CEILING + 0.035), (RIGHT, -4.6, CEILING + 0.035)], [(0, 1, 2, 3)]), WHITE_PAINT)
    for k, x in enumerate((-2.1, -1.35, -0.6, 0.15, 0.9, 1.65, 2.4, 3.15)):
        put(f'deck beam {k}', box((0.11, 5.6, 0.13), (x, -0.9, CEILING - 0.03)), WHITE_DEEP, bevel=0.016)
    # The beam is a spar, with a rope made fast to it.
    middle, radius = (CEILING + BEAM['foot']) / 2, (CEILING - BEAM['foot']) / 2
    put('beam', tube([(LEFT, BEAM['y'], middle), (0, BEAM['y'], middle), (RIGHT, BEAM['y'], middle)], [radius, radius, radius * 0.96], 20), OAK, smooth=True, wobble=0.012, subdivide=3)
    for name, x, turns in (('left', -1.15, 5), ('right', 1.2, 7)):
        coil = [(x + 0.04 * a / (2 * math.pi), BEAM['y'] + (radius + 0.016) * math.sin(a), middle + (radius + 0.016) * math.cos(a)) for a in [k * math.pi / 8 for k in range(turns * 16 + 1)]]
        put(f'lashing {name}', tube(coil, 0.019, 7), ROPE, smooth=True, exported=False)


def curtain():
    """What makes the room private."""
    x0, x1, y, rod = 1.04, 2.95, 1.12, 2.13
    put('curtain rod', tube([(x0 - 0.06, y, rod), (RIGHT, y, rod)], 0.02, 10), BRASS, smooth=True)
    joined('curtain rings', [tube([(x0 + 0.02 + k * 0.132, y + 0.032 * math.cos(a), rod - 0.012 + 0.04 * math.sin(a)) for a in [j * math.pi / 6 for j in range(13)]], 0.006, 6) for k in range(15)], BRASS, smooth=True, exported=False)
    # Two of them, drawn right across.
    gap = 1.93
    drape('curtain 1', x0, gap + 0.02, y, 0.09, rod - 0.04, VELVET, pleats=7, deep=0.055, seed=5, exported=False)
    drape('curtain 2', gap - 0.0, x1, y + 0.05, 0.09, rod - 0.04, VELVET, pleats=8, deep=0.055, seed=6, exported=False)
    flat('curtain flat', [(x0, y, 0.09), (x1, y, 0.09), (x1, y, rod - 0.04), (x0, y, rod - 0.04)], VELVET)
    put('dark beyond', shape([(x0 - 0.02, y + 0.16, 0), (RIGHT, y + 0.16, 0), (RIGHT, y + 0.16, rod), (x0 - 0.02, y + 0.16, rod)], [(0, 1, 2, 3)]), TEAL, exported=False)


def fittings():
    # A fish on a board, no less surprised than when it was caught.
    at = Vector((-0.56, BACK - 0.03, 2.04))
    put('fish board', turned([(0.0, 0), (0.98, 0), (1, 0.01), (0.96, 0.03), (0, 0.03)], (0, 0, 0), 28, closed=False), OAK)
    board = bpy.data.objects['fish board']
    for v in board.data.vertices:
        x, y, z = v.co
        v.co = at + Vector((x * 0.3, -z, y * 0.16))
    spine = [(-0.25, 0.0, 0.012), (-0.2, 0.004, 0.03), (-0.1, 0.012, 0.062), (0.02, 0.016, 0.082), (0.12, 0.012, 0.075), (0.18, 0.006, 0.05), (0.205, 0.002, 0.036)]
    vertices, faces, sides = [], [], 14
    for x, z, r in spine:
        for i in range(sides):
            a = 2 * math.pi * i / sides
            vertices.append(at + Vector((x, -0.055 + r * 0.55 * math.sin(a), z + r * math.cos(a))))
    for ring in range(len(spine) - 1):
        for i in range(sides):
            a, b = ring * sides + i, ring * sides + (i + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    put('fish', shape(vertices, faces), FISH, smooth=True, subdivide=1)
    put('fish belly', ball((0.13, 0.03, 0.034), at + Vector((0.04, -0.068, -0.042)), None, 12, 8), FISH_PALE, smooth=True)
    fan = lambda name, points: put(name, shape([at + Vector((x, -0.055 + d, z)) for x, z, d in points], [tuple(range(len(points)))]), FIN)
    fan('fish tail', [(-0.235, 0.0, 0), (-0.33, 0.085, 0), (-0.295, 0.0, 0), (-0.33, -0.08, 0)])
    fan('fish back fin', [(-0.09, 0.068, 0), (-0.05, 0.13, 0), (0.05, 0.135, 0), (0.09, 0.085, 0)])
    fan('fish side fin', [(0.08, -0.01, -0.05), (0.0, -0.05, -0.075), (0.02, 0.012, -0.06)])
    put('fish eye', ball((0.034, 0.02, 0.034), at + Vector((0.135, -0.09, 0.036)), None, 14, 10), EYE_WHITE, smooth=True)
    put('fish pupil', ball((0.013, 0.008, 0.013), at + Vector((0.139, -0.108, 0.036)), None, 10, 8), EYE_DARK, smooth=True)
    put('fish mouth', tube([at + Vector((0.208 + 0.002 * math.cos(a), -0.055 + 0.022 * math.sin(a), 0.002 + 0.03 * math.cos(a))) for a in [k * math.pi / 8 for k in range(17)]], 0.01, 7), FIN, smooth=True)

    # A net slung in the corner, with its glass floats in it.
    net = []
    corner = lambda u, v: Vector((LEFT + 0.12 + u * 0.95, BACK - 0.16 - 0.1 * math.sin(math.pi * u), 2.44 - v * 0.42 - 0.2 * math.sin(math.pi * u) * (0.3 + v)))
    for k in range(-6, 13):
        for slope in (1, -1):
            points = [corner(u, v) for u, v in (((j / 14), (k / 6 + slope * (j / 14) * 1.5) if slope > 0 else (k / 6 + 1.5 - (j / 14) * 1.5 - 0.5)) for j in range(15)) if 0 <= v <= 1]
            if len(points) > 1:
                net.append(tube(points, 0.0055, 4))
    joined('net', net, NET, exported=False)
    for k, (u, r, stuff_) in enumerate(((0.33, 0.085, FLOAT_GREEN), (0.56, 0.105, FLOAT_AMBER), (0.76, 0.07, FLOAT_GREEN))):
        put(f'float {k}', ball((r, r, r), corner(u, 0.95) + Vector((0, 0.02, r * 0.45)), None, 16, 11), stuff_, smooth=True)
    # A lifebuoy under the porthole, whose ship must be managing without it.
    middle = Vector((-2.06, BACK - 0.08, 0.72))
    for k in range(8):
        a0 = k * math.pi / 4 + 0.2
        put(f'lifebuoy {k}', tube([middle + Vector((0.2 * math.cos(a), 0, 0.2 * math.sin(a))) for a in [a0 + j * math.pi / 32 for j in range(9)]], 0.055, 12), LIFE_RED if k % 2 else LIFEBUOY, smooth=True, exported=False)
    flat('lifebuoy flat', [middle + Vector((x, -0.02, z)) for x, z in ((-0.25, -0.25), (0.25, -0.25), (0.25, 0.25), (-0.25, 0.25))], TEAL)
    # A ship in a bottle, on a bracket.
    at = Vector((0.6, BACK - 0.13, 1.62))
    put('bracket', box((0.5, 0.2, 0.03), at + Vector((0, 0, -0.095))), WHITE_PAINT, bevel=0.008)
    put('bottled hull', shape([at + Vector(c) for c in ((-0.1, 0, -0.01), (0.1, 0, -0.005), (0.07, 0.022, -0.045), (-0.07, 0.022, -0.045), (0.07, -0.022, -0.045), (-0.07, -0.022, -0.045))], [(0, 1, 2, 3), (1, 0, 5, 4), (2, 4, 5, 3), (0, 3, 5), (1, 4, 2)]), OAK)
    for k, (x, high) in enumerate(((-0.045, 0.06), (0.01, 0.075), (0.055, 0.055))):
        put(f'bottled sail {k}', shape([at + Vector(c) for c in ((x - 0.026, -0.004, 0.0), (x + 0.026, -0.004, 0.0), (x + 0.018, 0.006, high), (x - 0.018, 0.006, high))], [(0, 1, 2, 3)]), SAIL)
    rings = [tube([at + Vector((x, 0.078 * r * math.sin(a), 0.078 * r * math.cos(a))) for a in [k * math.pi / 12 for k in range(25)]], 0.0035, 5) for x, r in ((-0.17, 0.9), (-0.06, 1.0), (0.08, 1.0), (0.145, 0.62), (0.2, 0.32))]
    glint = tube([at + Vector((-0.17, -0.05, 0.055)), at + Vector((0.08, -0.055, 0.06))], 0.004, 5)
    joined('bottle', rings + [glint], FLOAT_GREEN, smooth=True, exported=False)
    put('cork', tube([at + Vector((0.2, 0, 0)), at + Vector((0.235, 0, 0))], 0.022, 9), OAK, smooth=True)
    # A ship's lamp, lit, swinging from the deck above.
    x, y, z = 1.3, 0.92, 1.74
    put('lamp foot', turned([(0.05, 0), (0.075, 0.01), (0.075, 0.035), (0.055, 0.045)], (x, y, z), 14), BRASS, smooth=True)
    put('lamp head', turned([(0.055, 0.19), (0.082, 0.2), (0.05, 0.25), (0.03, 0.27), (0.034, 0.3), (0.0, 0.31)], (x, y, z), 14, closed=False), BRASS, smooth=True)
    joined('lamp cage', [tube([(x + 0.055 * math.cos(a), y + 0.055 * math.sin(a), z + 0.03), (x + 0.074 * math.cos(a), y + 0.074 * math.sin(a), z + 0.115), (x + 0.055 * math.cos(a), y + 0.055 * math.sin(a), z + 0.2)], 0.0045, 5) for a in [k * math.pi / 3 for k in range(6)]], BRASS, exported=False)
    put('lamp chain', tube([(x, y, z + 0.3), (x, y, CEILING)], 0.007, 5), BRASS, exported=False)
    put('lamp glass', ball((0.046, 0.046, 0.066), (x, y, z + 0.115), None, 12, 9), glow('lamp glass', 0xffc46a, 14), smooth=True)['lit by'] = 'fire'


def hatch():
    """In the floor, for the catch: shut, with a ring to lift it by. Behind it, on a crate, a lobster pot, empty, with its rope."""
    h = HATCH
    at = Vector((h['x'], h['y'], 0))
    edge = [box((h['wide'] + 0.12, 0.06, 0.05), at + Vector((0, s * (h['deep'] / 2 + 0.03), 0.02))) for s in (-1, 1)] + [box((0.06, h['deep'], 0.05), at + Vector((s * (h['wide'] / 2 + 0.03), 0, 0.02))) for s in (-1, 1)]
    joined('hatch edge', edge, WHITE_PAINT, bevel=0.01)
    for k in range(4):
        put(f'hatch board {k}', box((h['wide'] / 4 - 0.006, h['deep'], 0.03), at + Vector((h['wide'] * (k - 1.5) / 4, 0, 0.008))), DECK, bevel=0.005)
    put('hatch ring', tube([at + Vector((-0.2 + 0.045 * math.cos(a), -0.2 + 0.045 * math.sin(a), 0.032)) for a in [k * math.pi / 8 for k in range(17)]], 0.008, 7), BRASS, smooth=True)
    # The pot: a floor of laths, four hoops, laths along them, and net between.
    turn = spin(-0.35)
    p = lambda x, y, z: at + Vector((0.12, 0.42, 0.36)) + turn @ Vector((x, y, z))
    for z in (0.06, 0.175, 0.29):
        for k, (dx, dy, broad, thick) in enumerate(((0, -0.19, 0.62, 0.02), (0, 0.19, 0.62, 0.02), (-0.3, 0, 0.02, 0.38), (0.3, 0, 0.02, 0.38))):
            put(f'pot crate {z} {k}', box((broad, thick, 0.1), p(dx, dy, z - 0.36), turn), WHITE_PAINT if z > 0.1 else DECK, bevel=0.005)
    put('pot crate lid', box((0.64, 0.42, 0.022), p(0, 0, -0.011), turn), DECK, bevel=0.005)
    long, wide, high = 0.29, 0.18, 0.3
    hoop = lambda x, a, less=1.0: p(x, -wide * less * math.cos(a), high * less * math.sin(a) + 0.02)
    wood = [tube([hoop(x, k * math.pi / 10) for k in range(11)], 0.0105, 7) for x in (-long, -long / 3, long / 3, long)]
    wood += [tube([hoop(-long, a), hoop(long, a)], 0.0085, 6) for a in (0.0, 0.62, 1.2, 1.94, 2.52, math.pi)]
    joined('lobster pot', wood, OAK_UP, smooth=True)
    joined('lobster pot floor', [box((long * 2 + 0.03, 0.03, 0.012), p(0, y, 0.01), turn) for y in (-0.13, -0.065, 0.0, 0.065, 0.13)], OAK_UP, exported=False)
    net = [tube([hoop(-long + 0.045 * k + 0.09 * s * j / 6, math.pi * (0.03 + 0.94 * j / 6), 0.97) for j in range(7)], 0.0028, 4) for k in range(13) for s in (-1, 1) if abs(-long + 0.045 * k + 0.09 * s) <= long]
    net += [tube([hoop(e, a, 0.97), hoop(e, math.pi - a, 0.97)], 0.0028, 4) for e in (-long, long) for a in (0.3, 0.6, 0.95, 1.25)]
    net += [tube([p(e, y, 0.02), p(e, y, 0.02 + high * math.sqrt(max(0, 1 - (y / wide) ** 2)))], 0.0028, 4) for e in (-long, long) for y in (-0.12, -0.06, 0.0, 0.06, 0.12)]
    joined('lobster pot net', net, NET, exported=False)
    # Its rope hangs down before the crate, in a hank.
    hank = [p(0.12 + 0.05 * math.sin(k * math.pi / 6) + 0.004 * (k // 12), -0.225, -0.13 + 0.12 * math.cos(k * math.pi / 6)) for k in range(49)]
    put('lobster pot rope', tube([p(long / 3, -wide, 0.03), p(0.12, -0.2, 0.01)] + hank, 0.0105, 7), ROPE, smooth=True, exported=False)


def lights(made, lamp, aimed):
    for one in made['fire']:
        one.data.energy = 60
        one.data.color = (1.0, 0.6, 0.27)
    made['fire'].append(lamp('ship lamp', 'POINT', (1.3, 0.78, 1.84), 30, (1.0, 0.66, 0.32), shadow_soft_size=0.05))
    made['fire'].append(aimed(lamp('lamplight all over', 'AREA', (0.2, -2.4, 2.4), 26, (1.0, 0.76, 0.48), size=2.4), (0.2, 1.7, 1.3)))
    made['fire'].append(aimed(lamp('on the hatch', 'SPOT', (1.3, -1.7, 1.9), 22, (1.0, 0.74, 0.46), spot_size=0.4, spot_blend=0.9, shadow_soft_size=0.1), (HATCH['x'], HATCH['y'], 0.45)))
    # The moon comes up off the water too.
    made['moon'][1].data.energy = 9
    made['moon'].append(aimed(lamp('off the water', 'SPOT', (WINDOW['x'], BACK + 0.6, 1.3), 90, (0.45, 0.85, 0.95), spot_size=1.1, spot_blend=0.7), (-0.9, -0.4, 2.3)))


def seats():
    # A captain's chair for the fox, that some captain has done without.
    at, turn = SEATS['fox'][0], spin(math.radians(68))
    place = lambda x, y, z: at + turn @ Vector((x, y, z))
    put('chair seat', turned([(0.25, 0.43), (0.275, 0.45), (0.27, 0.478), (0.2, 0.47)], at, 24), OAK, bevel=0.006)
    put('chair arms', tube([place(0.27 * math.cos(a), 0.02 + 0.27 * math.sin(a), 0.74 + 0.05 * math.sin(a)) for a in [-0.45 + k * (math.pi + 0.9) / 12 for k in range(13)]], 0.028, 10), OAK, smooth=True)
    put('chair comb', tube([place(0.27 * math.cos(a), 0.03 + 0.27 * math.sin(a), 0.86 + 0.02 * math.sin((a - 0.6) * 1.6)) for a in [0.6 + k * 0.194 for k in range(11)]], 0.032, 10), OAK, smooth=True)
    for k in range(9):
        a = -0.3 + k * (math.pi + 0.6) / 8
        put(f'chair spindle {k}', tube([place(0.22 * math.cos(a), 0.22 * math.sin(a), 0.47), place(0.27 * math.cos(a), 0.02 + 0.27 * math.sin(a), 0.75)], 0.012, 8), OAK_UP, smooth=True)
    for x, y in ((-0.17, -0.15), (0.17, -0.15), (-0.17, 0.15), (0.17, 0.15)):
        put(f'chair leg {x} {y}', tube([place(x * 0.8, y * 0.8, 0.44), place(x * 1.3, y * 1.3, 0)], [0.024, 0.02], 9), OAK_UP, smooth=True)
    # A coil of rope for the mouse, and a crate of fish for the dachshund: shut, it hopes.
    m, high = SEATS['mouse']
    for k in range(9):
        z = 0.03 + k * (high - 0.05) / 8
        r = 0.22 + 0.012 * math.sin(k * 2.1)
        put(f'rope coil {k}', tube([m + Vector((r * math.cos(a), r * math.sin(a), z)) for a in [j * math.pi / 10 for j in range(21)]], 0.032, 8), ROPE, smooth=True, exported=False)
    put('rope coil heart', turned([(0.2, 0), (0.2, high - 0.02)], m, 16), ROPE)
    d, high = SEATS['dachshund']
    turn = spin(0.5)
    for z in (0.05, 0.13, 0.21):
        for k, (dx, dy, wide, deep) in enumerate(((0, -0.17, 0.46, 0.02), (0, 0.17, 0.46, 0.02), (-0.22, 0, 0.02, 0.34), (0.22, 0, 0.02, 0.34))):
            put(f'fish crate {z} {k}', box((wide, deep, 0.066), d + turn @ Vector((dx, dy, z)), turn), WHITE_PAINT, bevel=0.004)
    put('fish crate lid', box((0.48, 0.37, 0.024), d + Vector((0, 0, high - 0.012)), turn), WHITE_PAINT, bevel=0.005)
    # Yours: a small cask.
    profile = [(0.18 * r, 0.44 * h) for r, h in ((0.8, 0), (0.94, 0.2), (1, 0.5), (0.94, 0.8), (0.8, 1))]
    put('empty cask', turned(profile, (0.62, -1.18, 0), 20), OAK_UP, 'front', bevel=0.004)
    for h, r in ((0.08, 0.86), (0.28, 0.965), (0.72, 0.965), (0.92, 0.86)):
        put(f'empty cask hoop {h}', turned([(0.18 * r + 0.003, 0.44 * h - 0.014), (0.18 * r + 0.009, 0.44 * h - 0.014), (0.18 * r + 0.009, 0.44 * h + 0.014), (0.18 * r + 0.003, 0.44 * h + 0.014)], (0.62, -1.18, 0), 22, closed=False), BRASS, 'front', exported=False)


def anchor():
    """A small iron anchor holds down the far corner of the plan, and leaves rust on it."""
    hold = on_table(PLAN['wide'] / 2 - 0.045, PLAN['high'] / 2 - 0.05) + Vector((0, 0, 0.017))
    turn = spin(-0.75)      # its crown on the paper, its shank away from it to the far right
    p = lambda x, y, z=0.0: hold + turn @ Vector((x, y, z))
    iron = [tube([p(0, -0.012), p(0, 0.17)], [0.0115, 0.0085], 9)]
    iron.append(tube([p(0.085 * math.sin(a), 0.072 - 0.088 * math.cos(a)) for a in [-1.25 + k * 0.25 for k in range(11)]], [0.005, 0.0075, 0.009, 0.0105, 0.0115, 0.012, 0.0115, 0.0105, 0.009, 0.0075, 0.005], 9))
    for s in (-1, 1):
        o = p(0.077 * s, 0.03)
        iron.append(shape([o + turn @ Vector(c) for c in ((0.017 * s, 0.034, 0), (-0.03 * s, -0.002, 0.006), (0.021 * s, -0.012, 0.006), (-0.03 * s, -0.002, -0.006), (0.021 * s, -0.012, -0.006))], [(0, 1, 2), (0, 4, 3), (1, 3, 4, 2), (0, 3, 1), (0, 2, 4)]))
    iron.append(tube([p(0.026 * math.cos(a), 0.196 + 0.026 * math.sin(a)) for a in [k * math.pi / 8 for k in range(17)]], 0.0055, 7))
    joined('anchor', iron, IRON, 'front', smooth=True)
    put('anchor stock', tube([p(-0.07, 0.145), p(0, 0.145), p(0.07, 0.145)], [0.0075, 0.0105, 0.0075], 9), OAK, 'front', smooth=True)
    put('anchor rope', tube([p(0.0, 0.215, -0.004), p(0.045, 0.25, -0.008), p(0.1, 0.23, -0.009), p(0.11, 0.18, -0.009), p(0.075, 0.165, -0.004)], 0.0065, 7), ROPE, 'front', smooth=True)


def table():
    top, radius = TABLE['top'], TABLE['radius']
    # A hatch cover, bound in brass, on a barrel.
    put('table top', turned([(radius - 0.02, top - 0.05), (radius - 0.012, top - 0.046), (radius - 0.012, top - 0.008), (radius - 0.02, top)], (0, 0, 0), 48), TABLE_TOP, 'front', bevel=0.003)
    put('table band', turned([(radius - 0.014, top - 0.052), (radius, top - 0.05), (radius, top - 0.006), (radius - 0.014, top - 0.003)], (0, 0, 0), 48, closed=False), BRASS, 'front')
    joined('table studs', [ball((0.006, 0.006, 0.006), (radius * math.cos(a), radius * math.sin(a), top - 0.028), None, 7, 5) for a in [k * math.pi / 14 for k in range(28)]], BRASS, 'front', smooth=True, exported=False)
    for k in range(-5, 6):
        x = k * 0.142
        half = math.sqrt((radius - 0.02) ** 2 - x ** 2)
        put(f'gap {k}', box((0.004, half * 2 - 0.02, 0.004), (x, 0, top)), IRON, 'front', exported=False)
    profile = [(0.36 * r, (top - 0.05) * h) for r, h in ((0.8, 0), (0.93, 0.2), (1, 0.5), (0.93, 0.8), (0.8, 1))]
    put('table barrel', turned(profile, (0, 0, 0), 26), OAK_UP, 'front', bevel=0.004)
    for h, r in ((0.08, 0.86), (0.28, 0.968), (0.72, 0.968)):
        put(f'table hoop {h}', turned([(0.36 * r + 0.003, (top - 0.05) * h - 0.02), (0.36 * r + 0.012, (top - 0.05) * h - 0.02), (0.36 * r + 0.012, (top - 0.05) * h + 0.02), (0.36 * r + 0.003, (top - 0.05) * h + 0.02)], (0, 0, 0), 28, closed=False), BRASS, 'front', exported=False)
    plan()

    def holder(x, y, z):
        # A bottle's foot, sawn off, in a saucer.
        put('candle saucer', turned([(0.0, 0.0), (0.07, 0.0), (0.1, 0.014), (0.108, 0.024), (0.098, 0.018), (0.0, 0.008)], (x, y, z + 0.002), 26, closed=False), PEWTER, 'front', smooth=True)
        put('candle bottle', turned([(0.052, 0.008), (0.056, 0.02), (0.056, 0.075), (0.05, 0.082), (0.044, 0.075)], (x, y, z + 0.002), 22, closed=False), FLOAT_GREEN, 'front', smooth=True)
    candle(holder)
    anchor()

    mug("fox's mug", (-0.63, -0.36, top), COPPER, turn=2.4, high=0.13, wide=0.054)
    mug("mouse's mug", (-0.2, 0.52, top), BRASS, turn=1.9, high=0.075, wide=0.038)
    mug("dachshund's mug", (0.62, -0.1, top), COPPER, turn=-0.4, high=0.135, wide=0.058)
    put('rum', turned([(0.052, 0), (0.056, 0.01), (0.056, 0.14), (0.04, 0.18), (0.018, 0.2), (0.018, 0.255), (0.022, 0.26), (0.022, 0.272), (0.016, 0.272)], (0.5, 0.48, top), 20), RUM, 'front', smooth=True)
    put('rum label', turned([(0.0572, 0.04), (0.0572, 0.11)], (0.5, 0.48, top), 20, closed=False), LABEL, 'front', smooth=True)
    # A fish pie with the fish still looking out of it; half a lemon.
    at = Vector((-0.5, 0.35, top))
    put('pie dish', turned([(0.1, 0), (0.125, 0.045), (0.132, 0.047), (0.12, 0.03)], at, 24, closed=False), DELFT, 'front', smooth=True)
    put('pie crust', ball((0.12, 0.12, 0.036), at + Vector((0, 0, 0.042)), None, 22, 11), CHEESE, 'front', smooth=True, wobble=0.012, subdivide=1)
    for k, a in enumerate((0.6, 2.6, 4.5)):
        out = Vector((math.cos(a), math.sin(a), 0))
        neck = at + out * 0.05 + Vector((0, 0, 0.066))
        put(f'pie fish {k}', tube([neck, neck + out * 0.014 + Vector((0, 0, 0.034)), neck + out * 0.024 + Vector((0, 0, 0.06))], [0.017, 0.0165, 0.006], 9), FISH, 'front', smooth=True)
        side = Vector((-out.y, out.x, 0))
        joined(f'pie fish eyes {k}', [ball((0.0062, 0.0062, 0.0062), neck + out * 0.014 + Vector((0, 0, 0.04)) + side * 0.0145 * s, None, 8, 6) for s in (-1, 1)], EYE_WHITE, 'front', smooth=True)
    put('lemon', ball((0.03, 0.03, 0.026), (-0.33, 0.44, top + 0.02), None, 12, 8), LEMON, 'front', smooth=True)
    # A compass, and enough money to be taken seriously.
    c = Vector((0.36, 0.06, top))
    put('compass', turned([(0.036, 0), (0.04, 0.004), (0.04, 0.016), (0.036, 0.02), (0.033, 0.016), (0, 0.015)], c, 22, closed=False), BRASS, 'front', smooth=True)
    put('compass card', turned([(0, 0.0165), (0.032, 0.0165)], c, 22, closed=False), LABEL, 'front')
    put('compass needle', shape([c + spin(0.9) @ Vector(q) for q in ((0.026, 0, 0.019), (0, 0.0055, 0.019), (-0.026, 0, 0.019), (0, -0.0055, 0.019))], [(0, 1, 2, 3)]), LIFE_RED, 'front', exported=False)
    coins = [turned([(0.0135, 0), (0.0145, 0.0008), (0.0145, 0.0026), (0.0135, 0.0034)], (x + rng.uniform(-0.002, 0.002), y + rng.uniform(-0.002, 0.002), top + k * 0.0035), 14) for x, y, count in ((0.47, 0.09, 9), (0.515, 0.055, 6), (0.46, 0.035, 7), (0.5, 0.0, 3)) for k in range(count)]
    joined('coins', coins, GOLD, 'front', exported=False)
    joined('dice', [box((0.018, 0.018, 0.018), (0.5, -0.36, top + 0.009), spin(0.4)), box((0.018, 0.018, 0.018), (0.535, -0.33, top + 0.009), spin(1.1))], BONE, 'front', bevel=0.003)


def build():
    walls()
    curtain()
    fittings()
    hatch()
    seats()
    table()
