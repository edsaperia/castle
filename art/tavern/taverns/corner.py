"""The smoky corner: plaster and black oak, barrels, a ham, and a shelf of pewter."""
from kit import *


def walls():
    w = WINDOW
    x0, x1, z0, z1 = w['x'] - w['wide'] / 2, w['x'] + w['wide'] / 2, w['z'] - w['high'] / 2, w['z'] + w['high'] / 2
    # The back wall, round the window.
    pieces = [((LEFT, x0), (0, CEILING)), ((x1, RIGHT), (0, CEILING)), ((x0, x1), (0, z0)), ((x0, x1), (z1, CEILING))]
    for k, ((a, b), (low, high)) in enumerate(pieces):
        mesh = shape([(a, BACK, low), (b, BACK, low), (b, BACK, high), (a, BACK, high)], [(0, 1, 2, 3)])
        put(f'back wall {k}', mesh, PLASTER, wobble=0.035, subdivide=6)
    # The window's deep splay, its sill, bars and leads.
    deep = 0.26
    inner = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    vertices = [(x, BACK, z) for x, z in inner] + [(w['x'] + (x - w['x']) * 0.8, BACK + deep, w['z'] + (z - w['z']) * 0.84) for x, z in inner]
    put('splay', shape(vertices, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), PLASTER)
    put('sill', box((w['wide'] + 0.2, 0.3, 0.05), (w['x'], BACK + 0.06, z0 - 0.02)), OAK, bevel=0.012, wobble=0.008, subdivide=3)
    put('lintel', box((w['wide'] + 0.34, 0.12, 0.13), (w['x'], BACK - 0.02, z1 + 0.06)), OAK, bevel=0.015, wobble=0.015, subdivide=3)
    wide, high, y = w['wide'] * 0.8, w['high'] * 0.84, BACK + deep - 0.03
    for side in (-1, 1):
        put(f'frame {side}', box((0.045, 0.05, high), (w['x'] + side * (wide / 2 - 0.01), y, w['z'])), OAK_UP, bevel=0.006)
        put(f'frame up {side}', box((wide, 0.05, 0.045), (w['x'], y, w['z'] + side * (high / 2 - 0.01))), OAK, bevel=0.006)
    put('pane', shape([(w['x'] - wide / 2, y + 0.01, w['z'] - high / 2), (w['x'] + wide / 2, y + 0.01, w['z'] - high / 2), (w['x'] + wide / 2, y + 0.01, w['z'] + high / 2), (w['x'] - wide / 2, y + 0.01, w['z'] + high / 2)], [(0, 1, 2, 3)]), IRON).hide_render = True
    leads = []
    for middle, across, up in ((w['x'], wide, high),):
        step = 0.118
        for k in range(-8, 9):
            for way in (-1, 1):
                # Each lead of the lozenges, cut to its own light.
                points = []
                for t in range(121):
                    x = -across / 2 + across * t / 120
                    z = way * x * 1.45 + k * step * 1.45
                    if abs(z) <= up / 2:
                        points.append((middle + x, y, w['z'] + z))
                if len(points) > 4:
                    leads.append(tube([points[0], points[-1]], 0.0042, 5))
    joined('leads', leads, IRON, exported=False)

    # The left wall.
    put('left wall', shape([(LEFT, -4.6, 0), (LEFT, BACK, 0), (LEFT, BACK, CEILING), (LEFT, -4.6, CEILING)], [(0, 1, 2, 3)]), PLASTER, wobble=0.035, subdivide=6)
    # Timbers in the walls: posts, a rail and braces, as such houses have.
    post = lambda name, x, y, size=0.19: put(name, box((size, size, CEILING), (x, y, CEILING / 2)), OAK_UP, bevel=0.018, wobble=0.03, subdivide=4)
    post('corner post', LEFT + 0.05, BACK - 0.05, 0.24)
    post('post 1', -0.92, BACK + 0.02)
    post('post 2', 1.42, BACK + 0.02)
    post('left post', LEFT - 0.02, 0.15)
    post('left post 2', LEFT - 0.02, -1.7)
    put('rail', box((RIGHT - LEFT, 0.13, 0.16), ((RIGHT + LEFT) / 2, BACK + 0.0, 0.98)), OAK, bevel=0.014, wobble=0.03, subdivide=5)
    put('left rail', box((0.13, 6, 0.16), (LEFT, -1.1, 0.98)), OAK_DEEP, bevel=0.014, wobble=0.03, subdivide=5)
    put('wall plate', box((RIGHT - LEFT, 0.17, 0.2), ((RIGHT + LEFT) / 2, BACK - 0.02, CEILING - 0.08)), OAK, bevel=0.014, wobble=0.03, subdivide=5)
    for name, foot, head in (('brace 1', (1.42, 1.06), (0.72, 2.4)), ('brace 2', (-2.4, 1.06), (-2.05, 2.4))):
        along = Vector((head[0] - foot[0], 0, head[1] - foot[1]))
        turn = Matrix.Rotation(math.atan2(along.x, along.z), 3, 'Y')
        if name == 'brace 2':
            put(name, box((0.13, 0.11, along.length), ((foot[0] + head[0]) / 2, BACK + 0.0, (foot[1] + head[1]) / 2), turn), OAK_UP, bevel=0.012, wobble=0.025, subdivide=4)
    # Boards below the rail.
    x = LEFT
    k = 0
    while x < RIGHT:
        wide_ = rng.uniform(0.16, 0.24)
        put(f'board {k}', box((wide_ - 0.008, 0.03, 0.92), (x + wide_ / 2, BACK - 0.015 + rng.uniform(-0.004, 0.004), 0.46)), OAK_UP, bevel=0.005, exported=False)
        x += wide_
        k += 1
    put('boards', shape([(LEFT, BACK - 0.035, 0), (RIGHT, BACK - 0.035, 0), (RIGHT, BACK - 0.035, 0.94), (LEFT, BACK - 0.035, 0.94)], [(0, 1, 2, 3)]), OAK_UP).hide_render = True

    # The floor's boards, and the ceiling's, with its joists.
    x = LEFT
    k = 0
    while x < RIGHT:
        wide_ = rng.uniform(0.2, 0.3)
        put(f'floor {k}', box((wide_ - 0.01, 7, 0.05), (x + wide_ / 2, -1.2, -0.025 + rng.uniform(-0.004, 0.004))), FLOOR, bevel=0.006, exported=False)
        x += wide_
        k += 1
    put('floor', shape([(LEFT, -4.6, 0), (RIGHT, -4.6, 0), (RIGHT, BACK, 0), (LEFT, BACK, 0)], [(0, 1, 2, 3)]), FLOOR).hide_render = True
    put('earth', shape([(-9, -9, -0.06), (9, -9, -0.06), (9, 9, -0.06), (-9, 9, -0.06)], [(0, 1, 2, 3)]), FLOOR, exported=False)
    put('dark behind', shape([(-9, BACK + 0.012, -1), (9, BACK + 0.012, -1), (9, BACK + 0.012, 0.9), (-9, BACK + 0.012, 0.9)], [(0, 1, 2, 3)]), FLOOR, exported=False)
    y = -4.0
    k = 0
    while y < BACK:
        deep_ = rng.uniform(0.2, 0.28)
        put(f'ceiling board {k}', box((RIGHT - LEFT, deep_ - 0.012, 0.03), ((LEFT + RIGHT) / 2, y + deep_ / 2, CEILING + 0.05 + rng.uniform(-0.004, 0.004))), OAK, bevel=0.005, exported=False)
        y += deep_
        k += 1
    put('ceiling', shape([(LEFT, -4.6, CEILING + 0.035), (LEFT, BACK, CEILING + 0.035), (RIGHT, BACK, CEILING + 0.035), (RIGHT, -4.6, CEILING + 0.035)], [(0, 1, 2, 3)]), OAK).hide_render = True
    for k, x in enumerate((-2.1, -1.35, -0.6, 0.15, 0.9, 1.65, 2.4, 3.15)):
        put(f'joist {k}', box((0.12, 5.6, 0.15), (x + rng.uniform(-0.03, 0.03), -0.9, CEILING - 0.035)), OAK_DEEP, bevel=0.012, wobble=0.025, subdivide=5)
    put('beam', box((RIGHT - LEFT, 0.26, CEILING - BEAM['foot']), ((LEFT + RIGHT) / 2, BEAM['y'], (CEILING + BEAM['foot']) / 2)), OAK, bevel=0.035, wobble=0.075, subdivide=6)


def shelf():
    z, y = 1.79, BACK - 0.17
    put('shelf', box((0.94, 0.26, 0.04), (0.94, y, z)), OAK, bevel=0.008, wobble=0.012, subdivide=4)
    put('shelf rail', box((0.94, 0.02, 0.03), (0.94, y - 0.09, z + 0.13)), OAK, bevel=0.005)
    for x in (0.54, 1.33):
        put(f'bracket {x}', box((0.05, 0.2, 0.17), (x, y + 0.03, z - 0.1)), OAK_UP, bevel=0.008)
    # Pewter and pots, some leaning back on the wall.
    plate = [(0.0, 0.0), (0.09, 0.0), (0.105, 0.012), (0.142, 0.02), (0.146, 0.026), (0.104, 0.02), (0.088, 0.008), (0, 0.008)]
    for k, (x, size, metal) in enumerate(((0.63, 1.0, PEWTER), (0.9, 1.14, PEWTER))):
        lean = Matrix.Rotation(math.radians(76), 3, 'X') @ Matrix.Rotation(rng.uniform(0, 6), 3, 'Z')
        put(f'plate {k}', turned([(r * size, h * size) for r, h in plate], (x, y + 0.035, z + 0.02 + 0.146 * size), 28, lean, closed=False), metal, smooth=True)
    jug = [(0.05, 0), (0.075, 0.02), (0.088, 0.08), (0.078, 0.14), (0.045, 0.19), (0.042, 0.215), (0.052, 0.235)]
    put('jug', turned(jug, (1.22, y - 0.01, z + 0.02), 20), DELFT, smooth=True)
    put('jug handle', tube([(1.22 + 0.04, y - 0.01, z + 0.235), (1.22 + 0.105, y - 0.01, z + 0.22), (1.22 + 0.115, y - 0.01, z + 0.15), (1.22 + 0.08, y - 0.01, z + 0.1)], 0.009), DELFT, smooth=True, exported=False)
    # Mugs on hooks under it.
    for k, x in enumerate((0.66, 0.88, 1.12)):
        lean = spin(rng.uniform(-0.6, 0.6), 0, 0.25)
        mug(f'hung mug {k}', (x, y - 0.05, z - 0.16), PEWTER if k % 2 else STONEWARE, 'room', lean, high=0.105)


def corner():
    """Along the back and at the sides: barrels, a settle, and what hangs from the beams."""
    barrel('barrel 1', (2.05, 1.42, 0), 0.92, 0.36)
    barrel('barrel 2', (2.78, 1.3, 0), 0.92, 0.36)
    barrel('barrel 3', (2.42, 1.45, 0.93), 0.62, 0.26)
    mug('mug on a barrel', (2.02, 1.24, 0.92), PEWTER, 'room', high=0.15, wide=0.055, turn=2.5)
    # A lantern, unlit, on the other.
    put('lantern', turned([(0.075, 0), (0.08, 0.015), (0.07, 0.03), (0.07, 0.2), (0.08, 0.21), (0.03, 0.28), (0.02, 0.3)], (2.8, 1.1, 0.92), 10), IRON, bevel=0.003)
    # A ham, onions and a pan hang from the joists.
    ham = [(0.012, 0), (0.05, -0.0), (0.085, 0.07), (0.1, 0.16), (0.08, 0.27), (0.035, 0.36), (0.022, 0.44), (0.026, 0.46)]
    put('ham', turned(ham, (1.78, 0.98, 1.78), 14, spin(0, 0.06, 0.1)), HAM, smooth=True)
    put('ham cord', tube([(1.82, 0.95, 2.23), (1.80, 0.96, 2.5)], 0.006), CORD, exported=False)
    onions = []
    for k in range(9):
        angle = k * 2.4
        onions.append(ball((0.042, 0.042, 0.038), (1.98 + 0.036 * math.cos(angle), 0.86 + 0.036 * math.sin(angle), 1.8 + k * 0.042), None, 10, 7))
    joined('onions', onions, ONION, smooth=True)
    put('onion cord', tube([(1.98, 0.86, 1.8), (1.98, 0.86, 2.5)], 0.007), CORD, exported=False)
    put('pan', turned([(0.0, 0.0), (0.12, 0.004), (0.15, 0.03), (0.152, 0.03), (0.125, -0.004), (0, -0.008)], (-1.32, 1.72, 1.02 + 0.55), 24, Matrix.Rotation(math.radians(90), 3, 'X'), closed=False), COPPER, smooth=True).hide_render = True


def seats():
    # The fox's chair: a high back, slatted, with turned posts, half turned to the table.
    at, turn = SEATS['fox'][0], spin(math.radians(68))
    place = lambda x, y, z: at + turn @ Vector((x, y, z))
    chair = []
    put('chair seat', box((0.52, 0.48, 0.05), place(0, 0, 0.46), turn), OAK, bevel=0.012)
    for x in (-0.235, 0.235):
        put(f'chair post {x}', tube([place(x, 0.22, 0), place(x, 0.225, 0.5), place(x * 1.02, 0.3, 1.24)], [0.026, 0.026, 0.021], 10), OAK_UP, smooth=True)
        put(f'chair knob {x}', ball((0.032, 0.032, 0.038), place(x * 1.02, 0.305, 1.27), None, 10, 7), OAK_UP, smooth=True)
        put(f'chair leg {x}', tube([place(x, -0.2, 0), place(x, -0.2, 0.46)], 0.025, 10), OAK_UP, smooth=True)
        put(f'chair arm {x}', tube([place(x, -0.22, 0.7), place(x, 0.0, 0.71), place(x, 0.24, 0.72)], [0.024, 0.02, 0.022], 10), OAK, smooth=True)
        put(f'chair arm post {x}', tube([place(x, -0.2, 0.46), place(x, -0.2, 0.7)], 0.018, 8), OAK_UP, smooth=True)
    for k, z in enumerate((0.66, 0.84, 1.02, 1.17)):
        put(f'chair slat {k}', box((0.46, 0.018, 0.085), place(0, 0.228 + (z - 0.5) * 0.1, z), turn @ Matrix.Rotation(-0.1, 3, 'X')), OAK, bevel=0.006)
    # The mouse's: a cask to stand up on; the dachshund's stool.
    barrel('mouse cask', SEATS['mouse'][0], SEATS['mouse'][1], 0.24)
    stool('dachshund stool', SEATS['dachshund'][0], SEATS['dachshund'][1], 0.21, turn=0.7)
    # The empty stool at the front: yours.
    stool('empty stool', (0.62, -1.18, 0), 0.5, 0.2, 'front', turn=1.0)


def table():
    top, radius = TABLE['top'], TABLE['radius']
    # The top: planks cut to a round, with gaps between them.
    whole = turned([(radius - 0.015, top - 0.055), (radius, top - 0.045), (radius, top - 0.012), (radius - 0.012, top)], (0, 0, 0), 48)
    put('table top', whole, TABLE_TOP, 'front', bevel=0.004)
    for k, y in enumerate((-0.5, -0.24, 0.03, 0.29, 0.54)):
        half = math.sqrt(radius ** 2 - y ** 2)
        put(f'gap {k}', box((half * 2 - 0.02, 0.0035, 0.004), (0, y + rng.uniform(-0.01, 0.01), top)), IRON, 'front', exported=False)
    put('table drum', turned([(0.3, top - 0.12), (0.3, top - 0.05)], (0, 0, 0), 20), OAK, 'front')
    put('table leg', turned([(0.2, 0), (0.2, 0.05), (0.1, 0.1), (0.075, 0.2), (0.11, 0.33), (0.12, 0.42), (0.08, 0.55), (0.1, 0.64)], (0, 0, 0), 18), OAK_UP, 'front', smooth=True)

    plan()

    candle()

    # Four mugs, one for each, and one of them down on its side.
    mug("fox's mug", (-0.63, -0.36, top), PEWTER, turn=2.4, high=0.15, wide=0.054)
    mug("mouse's mug", (-0.2, 0.52, top), STONEWARE, turn=1.9, high=0.095, wide=0.042)
    mug("dachshund's mug", (0.62, -0.1, top), STONEWARE, turn=-0.4, high=0.155, wide=0.058)
    # A wine jug with a round belly.
    jug = [(0.05, 0), (0.07, 0.012), (0.094, 0.07), (0.09, 0.125), (0.055, 0.185), (0.036, 0.215), (0.036, 0.25), (0.044, 0.262), (0.034, 0.262), (0.03, 0.24)]
    put('jug on table', turned(jug, (0.46, 0.42, top), 24), DELFT, 'front', smooth=True)
    put('jug handle on table', tube([(0.46 + r, 0.42 - r * 0.5, top + h) for r, h in ((0.032, 0.245), (0.085, 0.24), (0.112, 0.18), (0.098, 0.125), (0.078, 0.1))], 0.0095), DELFT, 'front', smooth=True)
    # Bread, cut, and cheese on a board.
    turn = spin(0.5)
    at = Vector((-0.5, 0.34, top))
    put('board', box((0.34, 0.2, 0.016), at + Vector((0, 0, 0.008)), turn), OAK, 'front', bevel=0.005)
    put('loaf', ball((0.105, 0.07, 0.055), at + turn @ Vector((-0.045, 0.01, 0.062)), turn, 18, 11), BREAD, 'front', smooth=True)
    put('slice', turned([(0.0, 0), (0.052, 0), (0.055, 0.008), (0.052, 0.016), (0, 0.016)], at + turn @ Vector((0.085, -0.03, 0.02)), 16, closed=False), CRUMB, 'front', smooth=True)
    wedge = [(0, 0, 0), (0.1, 0.028, 0), (0.1, -0.028, 0), (0, 0, 0.045), (0.1, 0.028, 0.045), (0.1, -0.028, 0.045)]
    put('cheese', shape([at + turn @ (spin(1.2) @ Vector(c) + Vector((0.07, 0.03, 0.017))) for c in wedge], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]), CHEESE, 'front', bevel=0.003)

    # A dagger through the plan's far right corner.
    point = on_table(PLAN['wide'] / 2 - 0.055, PLAN['high'] / 2 - 0.05)
    lean = spin(0, math.radians(-9), math.radians(17))
    blade = [(-0.0135, 0, 0.15), (0, -0.0035, 0.15), (0.0135, 0, 0.15), (0, 0.0035, 0.15), (0, 0, -0.012)]
    put('blade', shape([point + lean @ Vector(c) for c in blade], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)]), STEEL, 'front')
    put('guard', tube([point + lean @ Vector((x, 0, 0.152 + 0.05 * x * x * 8)) for x in (-0.055, -0.03, 0, 0.03, 0.055)], [0.007, 0.0055, 0.0065, 0.0055, 0.007], 8), BRASS, 'front', smooth=True)
    put('grip', tube([point + lean @ Vector((0, 0, z)) for z in (0.157, 0.18, 0.21, 0.24)], [0.009, 0.0115, 0.0115, 0.009], 10), LEATHER, 'front', smooth=True)
    put('pommel', ball((0.0145, 0.0145, 0.0145), point + lean @ Vector((0, 0, 0.252)), None, 10, 7), BRASS, 'front', smooth=True)

    # A purse, open, and what fell out of it.
    at = Vector((0.36, 0.13, top))
    purse = [(0.02, 0.0), (0.05, 0.004), (0.062, 0.03), (0.05, 0.062), (0.026, 0.08), (0.022, 0.09), (0.036, 0.108), (0.03, 0.106), (0.016, 0.09)]
    put('purse', turned(purse, at, 18, spin(0.4, 0.12, 0.3)), PURSE, 'front', smooth=True)
    coins = []
    for k in range(17):
        angle, far = rng.uniform(-2.9, -0.4), rng.uniform(0.07, 0.17)
        flat = spin(rng.uniform(0, 6), rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12))
        coins.append(turned([(0.0125, 0), (0.0138, 0.0008), (0.0138, 0.0022), (0.0125, 0.003)], at + Vector((math.cos(angle) * far, math.sin(angle) * far * 0.8, 0.002 + (k % 3) * 0.0012)), 12, flat))
    for stack, (x, y, count) in enumerate(((0.52, 0.1, 5), (0.485, 0.155, 3))):
        for k in range(count):
            coins.append(turned([(0.0135, 0), (0.0145, 0.0008), (0.0145, 0.0026), (0.0135, 0.0034)], (x + rng.uniform(-0.002, 0.002), y + rng.uniform(-0.002, 0.002), top + k * 0.0035), 14))
    joined('coins', coins, GOLD, 'front')
    # A ring of picks and keys, and two dice.
    ring = [Vector((-0.29 + 0.036 * math.cos(a), -0.565 + 0.03 * math.sin(a), top + 0.004)) for a in [k * math.pi / 6 for k in range(13)]]
    keys = [tube(ring, 0.0028, 6)]
    for k, angle in enumerate((-2.7, -2.25, -1.8, 0.2)):
        way = Vector((math.cos(angle), math.sin(angle), 0))
        foot = Vector((-0.29, -0.565, top + 0.005)) + way * 0.034
        keys.append(tube([foot, foot + way * 0.095], 0.0032, 6))
        side = Vector((-way.y, way.x, 0))
        keys.append(box((0.02, 0.012, 0.003), foot + way * 0.085 + side * 0.009, Matrix.Rotation(angle + math.pi / 2, 3, 'Z')))
    joined('keys', keys, STEEL, 'front', bevel=0.0005)
    joined('dice', [box((0.018, 0.018, 0.018), (0.5, -0.36, top + 0.009), spin(0.4)), box((0.018, 0.018, 0.018), (0.535, -0.33, top + 0.009), spin(1.1))], BONE, 'front', bevel=0.003)


def build():
    walls()
    shelf()
    corner()
    seats()
    table()
