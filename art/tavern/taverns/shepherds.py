"""The shepherds' inn, up on the moor: whitewash, a proper fire, and wool on everything that will hold still. One of the sheep by
the fire has rather long teeth. The dachshund's place is a dog's basket, which waits for whoever will have it."""
from kit import *

# The camera sees further to the right here, where the fire lights the wall.
RIGHT = 4.5

WHITEWASH = stuff('whitewash', 0x9a8f7a, 0xe2d7bd, 0.95, scale=2.6, bump=0.55, accent=0xc4b89e, wear=0.4, grime=0.45)
WARM_STONE = stuff('hearth stone', 0x4d4238, 0x9a8a74, 0.9, scale=3, bump=0.6, accent=0x766857)
SOOT = stuff('soot', 0x0a0706, 0x2a1c14, 1.0, scale=5, bump=0.4)
SLATE = stuff('slate floor', 0x2b2c30, 0x63605a, 0.7, scale=3, bump=0.3, accent=0x46464a)
FLEECE = stuff('fleece', 0xa89c84, 0xefe6d0, 1.0, scale=16, bump=0.9, accent=0xd2c7ae)
WOLF = stuff('wolf', 0x4a4c54, 0x9a9ba0, 0.95, scale=16, bump=0.4, accent=0x70727a)
WOLF_PALE = stuff('wolf muzzle', 0xaaa69c, 0xe6e0d2, 0.95, scale=16, bump=0.3)
TOOTH = stuff('tooth', 0xe0d8c0, 0xfffaf0, 0.25, scale=5, bump=0, coat=0.5)
EYE = stuff('yellow eye', 0xe0a020, 0xffd84a, 0.15, scale=3, bump=0, coat=1)
DARK = stuff('dark', 0x080605, 0x18100c, 0.2, scale=3, bump=0, coat=0.6)
RED_WOOL = stuff('red wool', 0x7d1a18, 0xcf4334, 1.0, scale=30, stretch=(1, 1, 3), bump=0.7)
BLUE_WOOL = stuff('blue wool', 0x1d3f63, 0x4a86b4, 1.0, scale=30, stretch=(1, 1, 3), bump=0.7)
OAT_WOOL = stuff('oat wool', 0xa89468, 0xe8d8b0, 1.0, scale=30, stretch=(1, 1, 3), bump=0.7)
GREEN_WOOL = stuff('green wool', 0x27502c, 0x6d9a4e, 1.0, scale=30, stretch=(1, 1, 3), bump=0.7)
WICKER = stuff('wicker', 0x5a3c1c, 0xb98a4c, 0.8, scale=26, stretch=(1, 1, 4), bump=0.8)
CLOTH = stuff('sampler', 0xb8ab8c, 0xe8deC4, 0.95, scale=22, bump=0.3)
CREAMWARE = stuff('cream jug', 0xb9ab8c, 0xeee3c8, 0.2, scale=4, bump=0.03, coat=0.7)
LOG = stuff('log', 0x1a0f0a, 0x5b3a22, 0.95, scale=7, bump=0.8)

HEARTH = dict(x0=1.3, x1=2.06, foot=0.0, spring=0.72, y=BACK - 0.02)


def walls():
    w = WINDOW
    x0, x1, z0, z1 = w['x'] - w['wide'] / 2, w['x'] + w['wide'] / 2, w['z'] - w['high'] / 2, w['z'] + w['high'] / 2
    h = HEARTH
    # The back wall in pieces, round the window and the arch of the hearth.
    for name, a, b, c, d in (('1', LEFT, x0, 0, CEILING), ('2', x0, x1, 0, z0), ('3', x0, x1, z1, CEILING), ('4', x1, h['x0'], 0, CEILING), ('5', h['x1'], RIGHT, 0, CEILING)):
        put(f'back wall {name}', shape([(a, BACK, c), (b, BACK, c), (b, BACK, d), (a, BACK, d)], [(0, 1, 2, 3)]), WHITEWASH, wobble=0.03, subdivide=4)
    middle, half = (h['x0'] + h['x1']) / 2, (h['x1'] - h['x0']) / 2
    arch = [(middle + half * math.cos(a), h['spring'] + half * 0.72 * math.sin(a)) for a in [math.pi * k / 14 for k in range(15)]]
    over = [(x, BACK, z) for x, z in arch] + [(x, BACK, CEILING) for x, _ in arch]
    put('over the hearth', shape(over, [(i, i + 1, i + 16, i + 15) for i in range(14)]), WHITEWASH)
    # Its stones, and what is inside.
    for k in range(9):
        a = math.pi * (k + 0.5) / 9
        put(f'arch stone {k}', box((0.17, 0.12, 0.155), (middle + (half + 0.06) * math.cos(a), BACK - 0.03, h['spring'] + (half * 0.72 + 0.06) * math.sin(a)), spin(0, 0, -(a - math.pi / 2))), WARM_STONE, bevel=0.018, wobble=0.012, subdivide=1)
    for s, x in ((-1, h['x0'] - 0.07), (1, h['x1'] + 0.07)):
        for k in range(3):
            put(f'jamb {s} {k}', box((0.18 + 0.03 * (k % 2), 0.12, 0.225), (x, BACK - 0.03, 0.12 + k * 0.235)), WARM_STONE, bevel=0.02, wobble=0.012, subdivide=1)
    deep = BACK + 0.5
    put('fire back', shape([(h['x0'], deep, 0), (h['x1'], deep, 0), (h['x1'], deep, 1.1), (h['x0'], deep, 1.1)], [(0, 1, 2, 3)]), SOOT)
    put('fire sides', shape([(h['x0'], BACK, 0), (h['x0'], deep, 0), (h['x0'], deep, 1.1), (h['x0'], BACK, 1.1), (h['x1'], BACK, 0), (h['x1'], deep, 0), (h['x1'], deep, 1.1), (h['x1'], BACK, 1.1)], [(0, 1, 2, 3), (4, 7, 6, 5), (3, 2, 6, 7)]), SOOT)
    put('hearth stone', box((1.05, 0.9, 0.05), (middle, BACK + 0.06, 0.03)), WARM_STONE, bevel=0.014)
    put('mantel', box((1.16, 0.2, 0.07), (middle, BACK - 0.08, 1.2)), OAK, bevel=0.02, wobble=0.02, subdivide=3)

    splay(WHITEWASH, x0, x1, z0, z1)
    pane(0.24)
    y = BACK + 0.22
    wide, high = w['wide'] * 0.8, w['high'] * 0.84
    joined('glazing bars', [box((0.03, 0.03, high), (w['x'] + k * wide / 2, y, w['z'])) for k in (-1, 0, 1)] + [box((wide, 0.03, 0.03), (w['x'], y, w['z'] + k * high / 2)) for k in (-1, 0, 1)], OAK, exported=False)
    put('sill', box((w['wide'] + 0.2, 0.34, 0.05), (w['x'], BACK + 0.02, z0 - 0.02)), OAK, bevel=0.014)
    put('lintel', box((w['wide'] + 0.34, 0.1, 0.13), (w['x'], BACK - 0.01, z1 + 0.07)), OAK, bevel=0.014, wobble=0.02, subdivide=3)
    # Even the window has a scarf.
    drape('window wool', x0 - 0.08, x0 + 0.1, BACK - 0.07, z0 + 0.02, z1 + 0.02, RED_WOOL, pleats=2, deep=0.02, seed=4)

    put('left wall', shape([(LEFT, -4.6, 0), (LEFT, BACK, 0), (LEFT, BACK, CEILING), (LEFT, -4.6, CEILING)], [(0, 1, 2, 3)]), WHITEWASH, wobble=0.03, subdivide=6)
    y, k = -4.2, 0
    while y < BACK:
        deep, x = rng.uniform(0.38, 0.5), LEFT - rng.uniform(0, 0.4)
        while x < RIGHT:
            across = rng.uniform(0.45, 0.8)
            put(f'slate {k}', box((across - 0.012, deep - 0.012, 0.05), (x + across / 2, y + deep / 2, -0.024 + rng.uniform(-0.004, 0.004))), SLATE, bevel=0.007, exported=False)
            x += across
            k += 1
        y += deep
    flat('floor', [(LEFT, -4.6, 0), (RIGHT, -4.6, 0), (RIGHT, BACK, 0), (LEFT, BACK, 0)], SLATE)
    put('earth', shape([(-9, -9, -0.06), (9, -9, -0.06), (9, 9, -0.06), (-9, 9, -0.06)], [(0, 1, 2, 3)]), FLOOR, exported=False)
    put('ceiling', shape([(LEFT, -4.6, CEILING), (LEFT, BACK, CEILING), (RIGHT, BACK, CEILING), (RIGHT, -4.6, CEILING)], [(0, 1, 2, 3)]), WHITEWASH)
    for k, x in enumerate((-2.0, -1.0, 0.1, 1.1, 2.1, 3.1)):
        put(f'joist {k}', box((0.13, 5.6, 0.13), (x, -0.9, CEILING - 0.03)), OAK_DEEP, bevel=0.014)
    middle, high = (CEILING + BEAM['foot']) / 2, CEILING - BEAM['foot']
    put('beam', box((RIGHT - LEFT, 0.25, high), ((RIGHT + LEFT) / 2, BEAM['y'], middle)), OAK, bevel=0.022, wobble=0.03, subdivide=5)
    # Crooks and a row of bells hung along it.
    for k, x in enumerate((-1.5, -1.3, -1.12)):
        put(f'bell {k}', turned([(0.052, 0), (0.05, 0.02), (0.036, 0.075), (0.02, 0.09), (0, 0.094)], (x, BEAM['y'] - 0.14, BEAM['foot'] - 0.02), 14, closed=False), BRASS, smooth=True)
    for k, x in enumerate((1.05, 1.24)):
        crook = [(x, BACK - 0.06, 1.24), (x, BACK - 0.06, 2.1)] + [(x + 0.075 - 0.075 * math.cos(a), BACK - 0.06, 2.1 + 0.095 * math.sin(a)) for a in [j * math.pi / 7 for j in range(1, 9)]]
        put(f'crook {k}', tube(crook, 0.014, 8), WICKER, smooth=True)


def fire():
    middle = (HEARTH['x0'] + HEARTH['x1']) / 2
    y = BACK + 0.16
    for k, (dx, dy, z, long, turn) in enumerate(((0, 0.05, 0.12, 0.54, 0.05), (0.03, -0.07, 0.12, 0.5, -0.12), (-0.02, 0, 0.215, 0.44, 0.25))):
        put(f'log {k}', tube([Vector((middle + dx, y + dy, z)) + spin(turn) @ Vector((s * long / 2, 0, 0)) for s in (-1, 0, 1)], [0.05, 0.056, 0.048], 11), LOG, smooth=True)
    flames = []
    for k in range(6):
        x = middle - 0.18 + k * 0.072 + rng.uniform(-0.012, 0.012)
        high = 0.2 + 0.26 * math.sin(math.pi * (k + 0.5) / 6)
        bend = rng.uniform(-0.05, 0.05)
        flames.append(tube([(x, y, 0.2), (x + bend * 0.4, y, 0.2 + high * 0.35), (x + bend, y, 0.2 + high * 0.7), (x + bend * 0.3, y, 0.2 + high)], [0.028, 0.048, 0.028, 0.001], 9))
    joined('flames', flames, glow('flame', 0xff6a14, 3.4), smooth=True, exported=False)['lit by'] = 'fire'
    embers = [box((0.035, 0.035, 0.03), (middle + rng.uniform(-0.22, 0.22), y + rng.uniform(-0.1, 0.1), 0.075), spin(k)) for k in range(22)]
    joined('embers', embers, glow('ember', 0xff4210, 5), exported=False)['lit by'] = 'fire'
    # On the mantel a jug and two mugs, all of them dressed for the weather.
    z = 1.236
    for k, (x, r, high, wool) in enumerate(((1.36, 0.052, 0.13, BLUE_WOOL), (1.68, 0.075, 0.2, RED_WOOL), (1.98, 0.05, 0.12, GREEN_WOOL))):
        cosy(f'mantel pot {k}', (x, BACK - 0.08, z), r, high, wool, 'room')


def cosy(name, at, r, high, wool, layer='front', pot=None):
    """A pot in a jersey, with a ribbed hem and a bobble if it has a lid."""
    at = Vector(at)
    put(f'{name} pot', turned([(r * 0.8, 0), (r * 0.9, high * 0.08), (r * 0.82, high * 0.94), (r * 0.88, high), (r * 0.74, high)], at, 20, closed=False), pot or CREAMWARE, layer, smooth=True)
    rows = []
    for k in range(9):
        t = k / 8
        rows.append((r * (0.98 + 0.05 * math.sin(math.pi * t) + (0.035 if k % 2 else 0)), high * (0.12 + 0.66 * t)))
    put(f'{name} jersey', turned(rows, at, 24, closed=False), wool, layer, smooth=True)
    put(f'{name} band', turned([(r * 1.07, high * 0.36), (r * 1.1, high * 0.4), (r * 1.1, high * 0.52), (r * 1.07, high * 0.56)], at, 24, closed=False), OAT_WOOL, layer, smooth=True, exported=False)


def wolf():
    """In a fleece, by the fire, with a mug. Nobody has said anything yet."""
    at = Vector((2.2, 0.95, 0))
    # A stout chair, seen from its side.
    put('chair seat', box((0.5, 0.48, 0.06), at + Vector((0, 0, 0.42))), OAK, bevel=0.016)
    put('chair back', box((0.06, 0.46, 0.75), at + Vector((0.27, 0, 0.8)), spin(0, 0, 0.12)), OAK_UP, bevel=0.016)
    for x in (-0.2, 0.2):
        for y in (-0.19, 0.19):
            put(f'chair leg {x} {y}', box((0.05, 0.05, 0.42), at + Vector((x, y, 0.21))), OAK_UP, bevel=0.008)
    curls, own = [], random.Random(3)
    body = at + Vector((0.02, 0, 0.75))
    for k in range(70):
        # Even over a ball, by the golden angle.
        up = 1 - 2 * (k + 0.5) / 70
        a, flat_ = k * 2.39996, math.sqrt(1 - up * up)
        p = body + Vector((0.25 * flat_ * math.cos(a), 0.235 * flat_ * math.sin(a), 0.31 * up))
        curls.append(ball((0.074 * own.uniform(0.85, 1.15),) * 3, p, None, 8, 6))
    joined('fleece curls', curls, FLEECE, smooth=True, exported=False)
    put('fleece', ball((0.29, 0.275, 0.35), body, None, 16, 11), FLEECE, smooth=True)
    # Its head turned a little to us, for it is listening.
    head = at + Vector((-0.09, -0.12, 1.21))
    turn = spin(-0.62)     # its nose, along -y, goes to the left and to us
    p = lambda x, y, z: head + turn @ Vector((x, y, z))
    put('wolf head', ball((0.115, 0.13, 0.12), head, turn, 16, 11), WOLF, smooth=True)
    put('wolf muzzle', tube([p(0, -0.06, -0.02), p(0, -0.15, -0.035), p(0, -0.24, -0.048), p(0, -0.272, -0.05)], [0.08, 0.062, 0.05, 0.03], 14), WOLF, smooth=True)
    put('wolf jaw', tube([p(0, -0.05, -0.07), p(0, -0.14, -0.088), p(0, -0.225, -0.088)], [0.06, 0.048, 0.03], 12), WOLF_PALE, smooth=True)
    put('wolf nose', ball((0.028, 0.02, 0.022), p(0, -0.288, -0.034), turn, 10, 8), DARK, smooth=True)
    for s in (-1, 1):
        put(f'wolf cheek {s}', ball((0.05, 0.06, 0.05), p(0.07 * s, -0.045, -0.06), turn, 10, 8), WOLF_PALE, smooth=True)
        put(f'wolf eye {s}', ball((0.021, 0.012, 0.019), p(0.052 * s, -0.112, 0.042), turn, 10, 8), EYE, smooth=True)
        put(f'wolf pupil {s}', ball((0.0085, 0.006, 0.013), p(0.054 * s, -0.123, 0.042), turn, 8, 6), DARK, smooth=True, exported=False)
        put(f'wolf brow {s}', tube([p(0.024 * s, -0.115, 0.062), p(0.062 * s, -0.112, 0.074), p(0.092 * s, -0.085, 0.066)], [0.008, 0.011, 0.006], 7), DARK, smooth=True, exported=False)
        # A ewe's ears, tied on, and its own, which will not stay under them.
        put(f'ewe ear {s}', ball((0.09, 0.022, 0.036), p(0.175 * s, 0.03, 0.05), turn @ Matrix.Rotation(0.35 * s, 3, 'Y'), 12, 8), FLEECE, smooth=True)
        ear = [p(0.05 * s, 0.02, 0.12), p(0.075 * s, 0.03, 0.2), p(0.082 * s, 0.03, 0.255)]
        put(f'wolf ear {s}', tube(ear, [0.045, 0.028, 0.003], 9), WOLF, smooth=True)
    teeth = []
    for s in (-1, 1):
        for y in (-0.13, -0.165, -0.2, -0.232):
            o = p((0.052 - (0.2 + y) * -0.16) * s * (0.95 if y > -0.2 else 0.78), y, -0.056)
            teeth.append(tube([o, o + turn @ Vector((0.002 * s, 0, -0.034))], [0.0095, 0.001], 6))
    joined('wolf teeth', teeth, TOOTH, smooth=True, exported=False)
    wig = [ball((0.044 * own.uniform(0.85, 1.1),) * 3, p(0.082 * math.cos(a) * r, 0.03 + 0.075 * math.sin(a) * r, 0.115 + 0.03 * (1 - r)), None, 8, 6) for r in (1.0, 0.45) for a in [k * math.pi / 4 for k in range(8)]]
    joined('wig', wig, FLEECE, smooth=True, exported=False)
    put('wig flat', ball((0.12, 0.115, 0.05), p(0, 0.03, 0.125), turn, 10, 7), FLEECE, smooth=True)
    put('chin string', tube([p(-0.105, -0.01, 0.05), p(-0.09, -0.06, -0.09), p(0, -0.08, -0.142), p(0.09, -0.06, -0.09), p(0.105, -0.01, 0.05)], 0.005, 6), RED_WOOL, smooth=True, exported=False)
    # An arm out of the wool, and its ale.
    hold = at + Vector((-0.4, -0.16, 0.86))
    put('wolf arm', tube([body + Vector((-0.16, -0.17, 0.05)), body + Vector((-0.3, -0.24, -0.06)), hold + Vector((0.055, 0, 0.0))], [0.06, 0.05, 0.038], 11), WOLF, smooth=True)
    joined('wolf paw', [tube([hold + Vector((0.06, -0.035, z)), hold + Vector((0.0, -0.068, z)), hold + Vector((-0.045, -0.05, z))], [0.018, 0.017, 0.007], 8) for z in (-0.034, 0.0, 0.034)], WOLF, smooth=True)
    mug("wolf's mug", hold + Vector((0, 0, -0.075)), PEWTER, layer='room', turn=2.6, high=0.15, wide=0.052)
    # A lamb asleep against its foot, quite safe, it seems.
    lamb = at + Vector((-0.42, -0.35, 0.13))
    joined('lamb curls', [ball((0.055,) * 3, lamb + Vector((0.15 * math.sqrt(1 - u * u) * math.cos(a), 0.1 * math.sqrt(1 - u * u) * math.sin(a), 0.1 * u)), None, 7, 5) for u, a in [(1 - 2 * (k + 0.5) / 30, k * 2.39996) for k in range(30)]], FLEECE, smooth=True, exported=False)
    put('lamb', ball((0.19, 0.14, 0.145), lamb, None, 12, 8), FLEECE, smooth=True)
    put('lamb head', ball((0.066, 0.05, 0.052), lamb + Vector((-0.2, -0.05, 0.0)), spin(0.2), 12, 9), DARK, smooth=True)
    for s in (-1, 1):
        put(f'lamb ear {s}', ball((0.02, 0.045, 0.012), lamb + Vector((-0.17, -0.05 + 0.055 * s, 0.03)), spin(0.2, 0.3 * s), 8, 6), DARK, smooth=True)


def fittings():
    # A sampler. It took somebody all winter.
    at = Vector((-0.55, BACK - 0.04, 2.0))
    put('sampler', box((0.44, 0.012, 0.28), at), CLOTH)
    joined('sampler frame', [box((0.52, 0.035, 0.04), at + Vector((0, -0.01, s * 0.15))) for s in (-1, 1)] + [box((0.04, 0.035, 0.3), at + Vector((s * 0.24, -0.01, 0))) for s in (-1, 1)], OAK, bevel=0.006)
    bars = {'B': ((-0.5, 0, 0.2, 1), (0, 0.42, 0.8, 0.16), (0, 0, 0.8, 0.16), (0, -0.42, 0.8, 0.16), (0.42, 0.22, 0.2, 0.32), (0.42, -0.22, 0.2, 0.32)),
            'A': ((-0.42, -0.08, 0.2, 0.84), (0.42, -0.08, 0.2, 0.84), (0, 0.42, 0.72, 0.16), (0, -0.06, 0.72, 0.16))}
    letters = []
    for k, letter in enumerate('BAA'):
        for x, z, wide, high in bars[letter]:
            letters.append(box((wide * 0.09, 0.006, high * 0.13), at + Vector((-0.122 + k * 0.122 + x * 0.09, -0.012, 0.012 + z * 0.13))))
    joined('sampler words', letters, RED_WOOL, exported=False)
    joined('sampler stitches', [box((0.012, 0.004, 0.012), at + Vector((-0.18 + k * 0.03, -0.009, s * 0.108)), spin(0, 0, 0.78)) for k in range(13) for s in (-1, 1)], BLUE_WOOL, exported=False)
    # A settle under it with a sheepskin thrown over.
    x0, x1, y = -0.95, 0.95, BACK - 0.2
    put('settle back', box((x1 - x0, 0.05, 0.9), ((x0 + x1) / 2, y + 0.1, 0.8)), OAK_UP, bevel=0.012)
    put('settle top', box((x1 - x0 + 0.08, 0.1, 0.06), ((x0 + x1) / 2, y + 0.09, 1.27)), OAK, bevel=0.02)
    put('settle seat', box((x1 - x0, 0.44, 0.06), ((x0 + x1) / 2, y - 0.12, 0.46)), OAK, bevel=0.012)
    skin = random.Random(8)
    joined('sheepskin', [ball((0.06 * skin.uniform(0.8, 1.2),) * 3, (0.42 + 0.07 * i + skin.uniform(-0.01, 0.01), y + 0.05 - 0.05 * abs(j - 5) / 5, 1.3 - 0.07 * j), None, 7, 5) for i in range(6) for j in range(10)], FLEECE, smooth=True, exported=False)
    put('sheepskin flat', box((0.42, 0.07, 0.72), (0.6, y + 0.03, 0.98)), FLEECE, bevel=0.03)


def lights(made, lamp, aimed):
    for one in made['fire']:
        one.data.energy = 60
        one.data.color = (1.0, 0.46, 0.17)
    middle = (HEARTH['x0'] + HEARTH['x1']) / 2
    made['fire'].append(lamp('hearth', 'POINT', (middle, BACK + 0.08, 0.5), 26, (1.0, 0.42, 0.13), shadow_soft_size=0.12))
    made['fire'].append(aimed(lamp('hearth, out', 'AREA', (middle, BACK - 0.12, 0.5), 20, (1.0, 0.44, 0.16), shape='RECTANGLE', size=0.7, size_y=0.6), (middle - 0.3, -1.5, 0.7)))
    made['fire'].append(aimed(lamp('warm all over', 'AREA', (0.6, -2.6, 2.4), 22, (1.0, 0.68, 0.38), size=2.2), (0.6, 1.6, 1.2)))
    made['fire'].append(aimed(lamp('on the wolf', 'SPOT', (1.1, -1.7, 1.7), 60, (1.0, 0.66, 0.36), spot_size=0.42, spot_blend=0.8, shadow_soft_size=0.1), (2.12, 0.85, 1.1)))
    made['fire'].append(aimed(lamp('on the basket', 'SPOT', (1.5, -1.6, 1.9), 22, (1.0, 0.6, 0.3), spot_size=0.5, spot_blend=0.9), (1.09, 0.12, 0.25)))


def seats():
    # A sack of wool for the fox, a pile of fleeces for the mouse.
    at, turn = SEATS['fox'][0], spin(math.radians(68))
    put('wool sack', pillow((0.66, 0.58, 0.72), at + Vector((0, 0, 0.26)), turn), CLOTH, smooth=True, wobble=0.02, subdivide=1)
    put('wool sack tie', tube([at + turn @ Vector((-0.33, -0.05, 0.36)), at + turn @ Vector((-0.39, 0, 0.42)), at + turn @ Vector((-0.33, 0.06, 0.36))], 0.03, 7), FLEECE, smooth=True)
    m, high = SEATS['mouse']
    for k in range(4):
        put(f'fleece {k}', pillow((0.46 - 0.02 * k, 0.42 - 0.02 * k, high / 4 * 1.4), m + Vector((0.012 * (-1) ** k, 0, high * (k + 0.5) / 4)), spin(0.3 * k), across=8), FLEECE, smooth=True, wobble=0.012, subdivide=1)
    # A basket, with a blanket and a bone in it.
    d, high = SEATS['dachshund']
    for k in range(5):
        r = 0.27 + 0.012 * k
        put(f'basket {k}', tube([d + Vector((r * 1.12 * math.cos(a), r * math.sin(a), 0.04 + k * 0.052 + (0.05 * max(0, math.cos(a + 0.6)) if k == 4 else 0))) for a in [j * math.pi / 14 for j in range(29)]], 0.031, 8), WICKER, smooth=True)
    put('basket blanket', pillow((0.52, 0.46, 0.2), d + Vector((0, 0, high - 0.07)), spin(0.3), across=8), RED_WOOL, smooth=True)
    bone = d + Vector((-0.05, -0.1, high + 0.05))
    put('bone', tube([bone, bone + spin(0.5) @ Vector((0.15, 0, 0))], 0.013, 8), BONE, smooth=True)
    joined('bone ends', [ball((0.021,) * 3, bone + spin(0.5) @ Vector((x, 0.017 * s, 0)), None, 9, 7) for x in (-0.004, 0.154) for s in (-1, 1)], BONE, smooth=True)
    stool('empty stool', (0.62, -1.18, 0), 0.44, 0.18, 'front', turn=1.0)


def table():
    top, radius = TABLE['top'], TABLE['radius']
    put('table top', turned([(radius - 0.02, top - 0.06), (radius, top - 0.05), (radius, top - 0.01), (radius - 0.012, top)], (0, 0, 0), 48), TABLE_TOP, 'front', bevel=0.004)
    for k in range(-3, 4):
        y = k * 0.21 + 0.02
        half = math.sqrt((radius - 0.01) ** 2 - y ** 2)
        put(f'gap {k}', box((half * 2 - 0.02, 0.005, 0.003), (0, y, top)), IRON, 'front', exported=False)
    for k in range(4):
        out = Vector((math.cos(0.6 + k * math.pi / 2), math.sin(0.6 + k * math.pi / 2), 0))
        put(f'table leg {k}', tube([out * 0.5 + Vector((0, 0, top - 0.05)), out * 0.58], [0.05, 0.042], 10), OAK_UP, 'front', smooth=True)
    plan()

    def cheese(x, y, z):
        # A small whole cheese, which has had to be moved for nobody.
        put('candle cheese', turned([(0, 0), (0.092, 0), (0.1, 0.012), (0.1, 0.052), (0.092, 0.064), (0, 0.064)], (x, y, z + 0.002), 28, closed=False), CHEESE, 'front', smooth=False, bevel=0.004)
        put('cheese rind', turned([(0.101, 0.018), (0.103, 0.022), (0.103, 0.044), (0.101, 0.048)], (x, y, z + 0.002), 28, closed=False), PURSE, 'front', smooth=True, exported=False)
    candle(cheese, raised=0.056)

    # The plan is held by a ball of wool with its needles through the corner, and its end has wandered off over the table.
    hold = on_table(PLAN['wide'] / 2 - 0.05, PLAN['high'] / 2 - 0.045)
    put('wool ball', ball((0.058, 0.058, 0.054), hold + Vector((0, 0, 0.056)), None, 18, 12), RED_WOOL, 'front', smooth=True)
    wound = []
    for k in range(9):
        n = Vector((math.sin(k * 1.9), math.cos(k * 2.3), math.sin(k * 3.1 + 1))).normalized()
        a, b = n.orthogonal().normalized(), n.cross(n.orthogonal().normalized())
        wound.append(tube([hold + Vector((0, 0, 0.056)) + (a * math.cos(t) + b * math.sin(t)) * 0.059 for t in [j * math.pi / 9 for j in range(19)]], 0.0042, 5))
    joined('wool turns', wound, RED_WOOL, 'front', smooth=True, exported=False)
    joined('needles', [tube([hold + Vector((-0.07, -0.02 * s, 0.03)), hold + Vector((0.12, 0.05 * s, 0.14))], 0.0036, 6) for s in (-1, 1)], STEEL, 'front', smooth=True)
    joined('needle ends', [ball((0.0095,) * 3, hold + Vector((0.12, 0.05 * s, 0.14)), None, 8, 6) for s in (-1, 1)], BLUE_WOOL, 'front', smooth=True)
    stray = [hold + Vector((0.05, -0.02, 0.006)), Vector((0.56, 0.2, top + 0.005)), Vector((0.62, 0.05, top + 0.005)), Vector((0.5, -0.08, top + 0.005)), Vector((0.6, -0.22, top + 0.005)), Vector((0.71, -0.26, top + 0.005)), Vector((0.79, -0.24, top - 0.01)), Vector((0.815, -0.24, top - 0.14))]
    put('stray wool', tube(stray, 0.0042, 5), RED_WOOL, 'front', smooth=True, exported=False)

    cosy("fox's mug", (-0.63, -0.36, top), 0.056, 0.13, BLUE_WOOL, pot=PEWTER)
    cosy("mouse's mug", (-0.2, 0.52, top), 0.038, 0.075, GREEN_WOOL, pot=PEWTER)
    cosy('jug', (0.5, 0.46, top), 0.076, 0.21, BLUE_WOOL)
    put('jug lip', ball((0.03, 0.016, 0.014), (0.435, 0.44, top + 0.2), spin(0.3), 9, 7), CREAMWARE, 'front', smooth=True)
    # Bread, and what is left of another cheese.
    at = Vector((-0.5, 0.36, top))
    put('bread', ball((0.12, 0.1, 0.07), at + Vector((0, 0, 0.055)), None, 20, 12), BREAD, 'front', smooth=True, wobble=0.012, subdivide=1)
    joined('bread cuts', [tube([at + Vector((dx - 0.02, -0.05, 0.112)), at + Vector((dx + 0.01, 0, 0.124)), at + Vector((dx + 0.03, 0.05, 0.112))], 0.008, 6) for dx in (-0.05, 0.0, 0.05)], CRUMB, 'front', smooth=True, exported=False)
    wedge = Vector((-0.3, 0.42, top))
    corners = [wedge + spin(0.5) @ Vector(c) for c in ((0, 0, 0), (0.1, 0.028, 0), (0.1, -0.028, 0), (0, 0, 0.045), (0.1, 0.028, 0.045), (0.1, -0.028, 0.045))]
    put('cheese wedge', shape(corners, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]), CHEESE, 'front', bevel=0.003)
    joined('coins', [turned([(0.0125, 0), (0.0138, 0.0008), (0.0138, 0.0022), (0.0125, 0.003)], (x, y, top + 0.002 + z), 12) for x, y, z in ((0.44, 0.06, 0), (0.442, 0.062, 0.003), (0.47, 0.03, 0), (0.41, 0.02, 0))], COPPER, 'front')
    joined('dice', [box((0.018, 0.018, 0.018), (0.5, -0.36, top + 0.009), spin(0.4)), box((0.018, 0.018, 0.018), (0.535, -0.33, top + 0.009), spin(1.1))], BONE, 'front', bevel=0.003)


def build():
    walls()
    fire()
    fittings()
    wolf()
    seats()
    table()
