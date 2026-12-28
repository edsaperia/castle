"""The grandest hotel's velvet snug. Damask, gilt, a chandelier, a duke in a frame; they are plainly out of place, and the bill is
on the table, and reaches the floor."""
from kit import *

RIGHT = 4.5     # the wall goes on past the picture's edge, for the table stands aside at home

DAMASK = stuff('damask', 0x4a1230, 0x7c2549, 0.85, scale=7, bump=0.12, accent=0x631b3c)
MOTIF = stuff('damask gold', 0x8a5c24, 0xc9964a, 0.45, metallic=0.6, scale=12, bump=0.05)
DADO = stuff('white panelling', 0xa89e8c, 0xe9e0cc, 0.45, scale=3, bump=0.04, coat=0.2, accent=0xd2c8b4)
GILT = stuff('gilding', 0x8f5f16, 0xf0bf55, 0.28, metallic=1, scale=14, bump=0.12)
ROSE = stuff('rose velvet', 0x7a1a35, 0xd0567a, 0.9, scale=10, bump=0.12, accent=0xa83557)
PLUM = stuff('plum velvet', 0x2c0f3a, 0x6c2f7d, 0.9, scale=10, bump=0.12, accent=0x4a1d5b)
TEAL_SILK = stuff('teal silk', 0x0f4a4c, 0x2f9a92, 0.5, scale=10, bump=0.1, coat=0.2)
PINK_SILK = stuff('pink silk', 0xa85a68, 0xf0a8ae, 0.5, scale=10, bump=0.1, coat=0.2)
CARPET = stuff('carpet', 0x2f0f22, 0x6d2440, 1.0, scale=16, bump=0.4)
LINEN = stuff('table linen', 0x988f82, 0xd6cdbd, 0.85, scale=8, bump=0.1)
SILVER = stuff('silver', 0x9a9c9e, 0xf0f0ec, 0.14, metallic=1, scale=5, bump=0.02)
TRAY = stuff('silver tray', 0xa9a9a6, 0xf4f2ea, 0.3, metallic=0.25, scale=5, bump=0.02, coat=0.6)
CHINA = stuff('china', 0xd6cdbd, 0xfaf4e8, 0.12, scale=4, bump=0.02, coat=0.8)
CRYSTAL = stuff('crystal', 0xb8c4c8, 0xffffff, 0.05, scale=4, bump=0.02, coat=1)
CHAMPAGNE = stuff('champagne', 0xc98f34, 0xf6d885, 0.1, scale=4, bump=0.02, coat=1)
LEAF = stuff('palm', 0x143a1c, 0x4f9a48, 0.5, scale=8, bump=0.1, coat=0.2)
BILL = stuff('the bill', 0xd6cdb4, 0xf8f1da, 0.9, scale=4, bump=0.05)
INK = stuff('ink', 0x1a1420, 0x3a2c3c, 0.9, scale=4, bump=0)
CANVAS = stuff('old canvas', 0x2f5a4c, 0x86a878, 0.6, scale=4, bump=0.1, coat=0.3)
DUCK_WHITE = stuff('duck', 0xc9c0aa, 0xf6f0e0, 0.8, scale=12, bump=0.1)
DUCK_BILL = stuff('duck bill', 0xb85a10, 0xf59a2c, 0.4, scale=10, bump=0.05)
DUCK_COAT = stuff('duke coat', 0x101c4a, 0x2f4a9a, 0.7, scale=10, bump=0.1)
FOX_FUR = stuff('fox', 0xa8400c, 0xf0792a, 0.8, scale=12, bump=0.1)
DARK_CANVAS = stuff('dark canvas', 0x1c2a26, 0x46604e, 0.6, scale=4, bump=0.1, coat=0.3)
ICING = [stuff(f'icing {k}', a, b, 0.4, scale=10, bump=0.05, coat=0.3) for k, (a, b) in enumerate(((0xc96a7c, 0xf7aab4), (0x7ab08c, 0xbfe6c4), (0xd6b04a, 0xf9e08a), (0x8a6ab0, 0xc9a8e6)))]
CHERRY = stuff('cherry', 0x7a0a12, 0xd6222c, 0.12, scale=5, bump=0.02, coat=1)


def walls():
    x0, x1, z0, z1 = window_hole(DAMASK, right=RIGHT)
    splay(DADO, x0, x1, z0, z1)
    pane(0.24)
    # A pattern in gold on the silk, larger than it needs to be.
    motifs = []
    row, z = 0, 1.16
    while z < CEILING - 0.16:
        x = LEFT + 0.14 + (0.16 if row % 2 else 0)
        while x < RIGHT:
            if not (x0 - 0.12 < x < x1 + 0.12 and z0 - 0.1 < z < z1 + 0.1):
                y = BACK - 0.003
                for dx, dz, wide, high in ((0, 0.03, 0.026, 0.052), (-0.036, 0.004, 0.019, 0.03), (0.036, 0.004, 0.019, 0.03), (0, -0.044, 0.013, 0.026)):
                    motifs.append(shape([(x + dx - wide, y, z + dz), (x + dx, y, z + dz - high), (x + dx + wide, y, z + dz), (x + dx, y, z + dz + high)], [(0, 1, 2, 3)]))
            x += 0.32
        z += 0.19
        row += 1
    joined('damask pattern', motifs, MOTIF, exported=False)
    # The window: white bars, a gilt frame, plum velvet, and a pelmet with a fringe.
    w, y = WINDOW, BACK + 0.22
    wide, high = w['wide'] * 0.8, w['high'] * 0.84
    joined('glazing bars', [box((0.022, 0.03, high), (w['x'] + k * wide / 2, y, w['z'])) for k in (-1, 0, 1)] + [box((wide, 0.03, 0.022), (w['x'], y, w['z'] + k * high / 3)) for k in (-1.5, 0.5, 1.5)], DADO, exported=False)
    joined('window frame', [box((0.05, 0.05, z1 - z0 + 0.1), (x, BACK - 0.02, w['z'])) for x in (x0 - 0.025, x1 + 0.025)] + [box((x1 - x0 + 0.1, 0.05, 0.05), (w['x'], BACK - 0.02, z)) for z in (z0 - 0.025, z1 + 0.025)], GILT, bevel=0.012)
    top = 2.3
    drape('curtain left', x0 - 0.28, x0 + 0.24, BACK - 0.12, 0.05, top, PLUM, pleats=6, deep=0.035, gathered=0.7, seed=2, exported=False)
    drape('curtain right', x1 - 0.2, x1 + 0.26, BACK - 0.12, 0.05, top, PLUM, pleats=6, deep=0.035, gathered=-0.7, seed=3, exported=False)
    for k in range(3):
        a, b = x0 - 0.28 + k * (x1 - x0 + 0.56) / 3, x0 - 0.28 + (k + 1) * (x1 - x0 + 0.56) / 3
        across, down, vertices, faces = 14, 8, [], []
        for j in range(down + 1):
            for i in range(across + 1):
                u, t = i / across, j / down
                sag = math.sin(math.pi * u)
                vertices.append((a + (b - a) * u, BACK - 0.19 - 0.05 * sag * t + 0.014 * math.cos(t * 16), top + 0.03 - t * (0.05 + 0.13 * sag)))
        for j in range(down):
            for i in range(across):
                q = j * (across + 1) + i
                faces.append((q, q + across + 1, q + across + 2, q + 1))
        put(f'swag {k}', shape(vertices, faces), PLUM, smooth=True)
        put(f'swag cord {k}', tube([Vector(vertices[down * (across + 1) + i]) for i in range(across + 1)], 0.01, 6), GILT, smooth=True, exported=False)
        put(f'tassel {k}', turned([(0.0, 0.05), (0.014, 0.04), (0.009, 0.025), (0.022, 0.0), (0.024, -0.05), (0, -0.05)], (b if k < 2 else a, BACK - 0.22, top - 0.07), 10, closed=False), GILT, smooth=True, exported=False)
    put('pelmet', box((x1 - x0 + 0.66, 0.16, 0.07), (w['x'], BACK - 0.14, top + 0.05)), GILT, bevel=0.02)

    put('left wall', shape([(LEFT, -4.6, 0), (LEFT, BACK, 0), (LEFT, BACK, CEILING), (LEFT, -4.6, CEILING)], [(0, 1, 2, 3)]), DAMASK)
    joined('left pattern', [shape([(LEFT + 0.004, y - 0.03, z), (LEFT + 0.004, y, z - 0.055), (LEFT + 0.004, y + 0.03, z), (LEFT + 0.004, y, z + 0.055)], [(0, 1, 2, 3)]) for r, z in enumerate((1.2, 1.4, 1.6, 1.8, 2.0, 2.2)) for y in [-1.5 + k * 0.4 + (0.2 if r % 2 else 0) for k in range(9)]], MOTIF, exported=False)
    put('dado', box((RIGHT - LEFT, 0.03, 0.96), ((RIGHT + LEFT) / 2, BACK - 0.012, 0.48)), DADO)
    put('left dado', box((0.03, 6, 0.96), (LEFT + 0.012, -1.1, 0.48)), DADO)
    joined('gilt rails', [box((RIGHT - LEFT, 0.06, 0.05), ((RIGHT + LEFT) / 2, BACK - 0.03, 0.98)), box((0.06, 6, 0.05), (LEFT + 0.03, -1.1, 0.98))], GILT, bevel=0.014)
    joined('skirting', [box((RIGHT - LEFT, 0.05, 0.15), ((RIGHT + LEFT) / 2, BACK - 0.03, 0.075)), box((0.05, 6, 0.15), (LEFT + 0.03, -1.1, 0.075))], DADO, bevel=0.014)
    joined('left mouldings', [box((0.02, 0.016, 0.62), (LEFT + 0.034, y + s * 0.3, 0.55)) for y in (-1.2, -0.4, 0.4, 1.2) for s in (-1, 1)] + [box((0.02, 0.6, 0.016), (LEFT + 0.034, y, z)) for y in (-1.2, -0.4, 0.4, 1.2) for z in (0.24, 0.86)], GILT, exported=False)
    flat('floor', [(LEFT, -4.6, 0), (RIGHT, -4.6, 0), (RIGHT, BACK, 0), (LEFT, BACK, 0)], CARPET)
    put('carpet', shape([(LEFT, -4.6, 0), (RIGHT, -4.6, 0), (RIGHT, BACK, 0), (LEFT, BACK, 0)], [(0, 1, 2, 3)]), CARPET, exported=False)
    dark_behind()
    put('ceiling', shape([(LEFT, -4.6, CEILING + 0.02), (LEFT, BACK, CEILING + 0.02), (RIGHT, BACK, CEILING + 0.02), (RIGHT, -4.6, CEILING + 0.02)], [(0, 1, 2, 3)]), DADO)
    put('cornice', box((RIGHT - LEFT, 0.12, 0.1), ((RIGHT + LEFT) / 2, BACK - 0.05, CEILING - 0.03)), GILT, bevel=0.03)
    # The beam, which here is plaster, with a gilt edge and a row of beads.
    middle, high = (CEILING + BEAM['foot']) / 2, CEILING - BEAM['foot']
    put('beam', box((RIGHT - LEFT, 0.26, high - 0.05), ((RIGHT + LEFT) / 2, BEAM['y'], middle + 0.025)), DADO, bevel=0.02)
    put('beam edge', box((RIGHT - LEFT, 0.3, 0.06), ((RIGHT + LEFT) / 2, BEAM['y'], BEAM['foot'] + 0.03)), GILT, bevel=0.02)
    joined('beam beads', [ball((0.02, 0.02, 0.02), (LEFT + 0.05 + k * 0.075, BEAM['y'] - 0.14, BEAM['foot'] + 0.09), None, 8, 6) for k in range(81)], GILT, smooth=True, exported=False)


def banquette():
    """Buttoned rose velvet from the window to the palm."""
    x0, x1, y = -1.02, 1.3, BACK - 0.16
    across, up, vertices, faces = 116, 40, [], []
    step, z0, z1 = 0.2, 0.5, 1.26
    buttons = []
    for j in range(up + 1):
        for i in range(across + 1):
            x, z = x0 + (x1 - x0) * i / across, z0 + (z1 - z0) * j / up
            # Diamonds, deep where their lines cross.
            a, b = (x - x0) / step + (z - z0) / step, (x - x0) / step - (z - z0) / step
            puff = (abs(math.sin(math.pi * a)) * abs(math.sin(math.pi * b))) ** 0.45
            edge = min(1, (z1 - z) / 0.05)
            vertices.append((x, y - 0.075 * puff * edge - 0.02, z))
    for j in range(up):
        for i in range(across):
            q = j * (across + 1) + i
            faces.append((q, q + 1, q + across + 2, q + across + 1))
    for m in range(24):
        for n in range(8):
            if (m + n) % 2 == 0:
                x, z = x0 + m * step / 2, z0 + n * step / 2
                if x < x1 and z < z1 - 0.02:
                    buttons.append(ball((0.013, 0.01, 0.013), (x, y - 0.028, z), None, 8, 6))
    put('banquette back', shape(vertices, faces), ROSE, smooth=True, exported=False)
    joined('buttons', buttons, GILT, smooth=True, exported=False)
    flat('banquette flat', [(x0, y - 0.06, z0), (x1, y - 0.06, z0), (x1, y - 0.06, z1), (x0, y - 0.06, z1)], ROSE)
    put('banquette rail', tube([(x0 - 0.03, y - 0.03, z1 + 0.01), (0, y - 0.03, z1 + 0.05), (x1 + 0.03, y - 0.03, z1 + 0.01)], 0.032, 10), GILT, smooth=True)
    put('banquette seat', box((x1 - x0, 0.5, 0.18), ((x0 + x1) / 2, y - 0.24, 0.42)), ROSE, bevel=0.05)
    put('banquette foot', box((x1 - x0, 0.42, 0.32), ((x0 + x1) / 2, y - 0.2, 0.17)), PLUM)


def portrait():
    """His Grace, who is a duck."""
    at = Vector((-0.55, BACK - 0.05, 1.98))
    wide, high = 0.36, 0.42
    put('canvas', box((wide, 0.02, high), at), CANVAS)
    frame = [box((0.05, 0.05, high + 0.1), at + Vector((s * (wide / 2 + 0.02), -0.012, 0))) for s in (-1, 1)] + [box((wide + 0.1, 0.05, 0.05), at + Vector((0, -0.012, s * (high / 2 + 0.02)))) for s in (-1, 1)]
    joined('portrait frame', frame, GILT, bevel=0.014)
    joined('frame corners', [ball((0.042, 0.03, 0.042), at + Vector((s * (wide / 2 + 0.02), -0.03, t * (high / 2 + 0.02))), None, 10, 8) for s in (-1, 1) for t in (-1, 1)], GILT, smooth=True, exported=False)
    p = lambda x, z, out=0.02: at + Vector((x, -out, z))
    put('duke coat', ball((0.125, 0.03, 0.115), p(0, -0.145), None, 18, 10), DUCK_COAT, smooth=True)
    put('duke neck', tube([p(0.0, -0.1, 0.035), p(0.004, -0.02, 0.038), p(0.0, 0.05, 0.038)], [0.05, 0.036, 0.04], 12), DUCK_WHITE, smooth=True)
    joined('duke ruff', [ball((0.022, 0.014, 0.018), p(0.068 * math.cos(a), -0.068 + 0.016 * math.sin(a), 0.062), None, 8, 6) for a in [k * math.pi / 5 for k in range(11)]], CHINA, smooth=True, exported=False)
    put('duke head', ball((0.056, 0.032, 0.054), p(0.0, 0.066, 0.045), None, 14, 10), DUCK_WHITE, smooth=True)
    put('duke bill', ball((0.05, 0.018, 0.018), p(0.075, 0.052, 0.055), None, 12, 8), DUCK_BILL, smooth=True)
    put('duke eye', ball((0.0095, 0.006, 0.0115), p(0.016, 0.08, 0.08), None, 8, 6), INK, smooth=True)
    put('duke lid', box((0.028, 0.006, 0.007), p(0.016, 0.092, 0.082), spin(0, 0, 0.2)), DUCK_BILL)
    crown = [turned([(0.036, 0), (0.04, 0.0), (0.042, 0.022), (0.036, 0.022)], p(-0.006, 0.108, 0.045), 14, closed=False)]
    crown += [ball((0.009, 0.009, 0.013), p(-0.006 + 0.038 * math.cos(a), 0.14, 0.045 + 0.02 * math.sin(a)), None, 7, 5) for a in [0.2 + k * math.pi / 4.4 for k in range(5)]]
    joined('duke coronet', crown, GILT, smooth=True)
    joined('duke sash', [tube([p(-0.09, -0.09, 0.046), p(0.0, -0.13, 0.06), p(0.08, -0.19, 0.05)], 0.013, 6)], CHERRY, smooth=True, exported=False)
    put('duke star', turned([(0, 0), (0.022, 0), (0, 0.006)], p(0.045, -0.115, 0.056), 8, Matrix.Rotation(math.radians(90), 3, 'X'), closed=False), GILT)
    # As large as the frame allows, which is how he asked for it.
    for thing in bpy.data.objects:
        if thing.name.startswith('duke'):
            for v in thing.data.vertices:
                v.co = at + Vector(((v.co.x - at.x) * 1.3, v.co.y - at.y, max(-high / 2, (v.co.z - at.z) * 1.3 + 0.01)))


def other_portrait():
    """A smaller one, that somebody has drawn the curtain over. The end of a tail is all that shows. Nobody mentions it."""
    at, turn = Vector((WINDOW['x'] + WINDOW['wide'] / 2 + 0.29, BACK - 0.03, 1.99)), Matrix.Rotation(math.radians(-5), 3, 'Y')
    wide, high, less = 0.29, 0.31, 0.86
    p = lambda x, z, out=0.012: at + turn @ Vector((x, -out, z))
    put('other canvas', box((wide, 0.014, high), at, turn), DARK_CANVAS, exported=False)
    frame = [box((0.036, 0.034, high + 0.07), p(s * (wide / 2 + 0.016), 0), turn) for s in (-1, 1)] + [box((wide + 0.07, 0.034, 0.036), p(0, s * (high / 2 + 0.016)), turn) for s in (-1, 1)]
    joined('other frame', frame, GILT, bevel=0.01, exported=False)
    # A brush of a tail, that comes round from whoever is behind the curtain, and turns up at its end.
    way = [(-0.05, -0.13), (0.02, -0.125), (0.075, -0.09), (0.104, -0.035), (0.106, 0.02), (0.092, 0.066), (0.072, 0.104)]
    thick = [0.022, 0.034, 0.043, 0.047, 0.043, 0.03, 0.006]
    put('other tail', tube([p(x * less, z * less, 0.02) for x, z in way[:5]], [r * less for r in thick[:5]], 12), FOX_FUR, smooth=True, exported=False)
    put('other tail end', tube([p(x * less, z * less, 0.021) for x, z in way[4:]], [r * less for r in thick[4:]], 12), DUCK_WHITE, smooth=True, exported=False)


def palm():
    at = Vector((1.66, 1.42, 0))
    put('palm pot', turned([(0.12, 0.42), (0.16, 0.5), (0.19, 0.64), (0.18, 0.7), (0.2, 0.72), (0.17, 0.72), (0.15, 0.68)], at, 22, closed=False), BRASS, smooth=True)
    put('palm stand', turned([(0.16, 0), (0.13, 0.05), (0.06, 0.1), (0.05, 0.3), (0.13, 0.42), (0, 0.42)], at, 18, closed=False), GILT, smooth=True)
    put('palm stem', tube([at + Vector((0, 0, 0.68)), at + Vector((0.02, 0, 0.95)), at + Vector((0, 0, 1.2))], [0.04, 0.032, 0.026], 9), OAK_UP, smooth=True)
    head = at + Vector((0, 0, 1.18))
    for k in range(11):
        a = k * 2.4 + 0.3
        out, long, rise = Vector((math.cos(a), 0.55 * math.sin(a), 0)), 0.44 + 0.12 * (k % 3) / 2, 0.42 + 0.3 * ((k * 7) % 5) / 5
        spine = [head + out * long * t + Vector((0, 0, rise * (t - 0.95 * t * t) * 1.6)) for t in [j / 9 for j in range(10)]]
        leaves = [tube(spine, 0.006, 5)]
        side = Vector((-out.y, out.x, 0)).normalized()
        for j in range(1, 10):
            for s in (-1, 1):
                size = 0.19 * math.sin(math.pi * (j / 10) ** 0.7) + 0.03
                foot, way = spine[j], (spine[j] - spine[j - 1]).normalized()
                tip = foot + (side * s * 0.75 + way * 0.7 + Vector((0, 0, -0.42))) * size
                broad = way * 0.017
                leaves.append(shape([foot, foot.lerp(tip, 0.4) + broad, tip, foot.lerp(tip, 0.4) - broad], [(0, 1, 2, 3)]))
        joined(f'palm leaf {k}', leaves, LEAF, exported=False)


def chandelier():
    at = Vector((1.3, 0.9, 1.92))
    put('chandelier chain', tube([at + Vector((0, 0, 0.3)), Vector((at.x, at.y, CEILING))], 0.012, 6), GILT, exported=False)
    put('chandelier stem', turned([(0, -0.06), (0.03, -0.04), (0.02, 0.0), (0.05, 0.05), (0.024, 0.1), (0.018, 0.2), (0.04, 0.26), (0.01, 0.32)], at, 14, closed=False), GILT, smooth=True)
    arms, drops, candles, flames = [], [], [], []
    for k in range(8):
        a = 0.2 + k * math.pi / 4
        out = Vector((math.cos(a), math.sin(a), 0))
        cup = at + out * 0.3 + Vector((0, 0, 0.1))
        arms.append(tube([at + out * 0.03 + Vector((0, 0, 0.05)), at + out * 0.14 + Vector((0, 0, -0.03)), at + out * 0.27 + Vector((0, 0, 0.0)), cup], 0.0085, 7))
        arms.append(turned([(0.01, 0), (0.035, 0.012), (0.03, 0.014), (0, 0.01)], cup, 12, closed=False))
        candles.append(tube([cup + Vector((0, 0, 0.01)), cup + Vector((0, 0, 0.085))], 0.0105, 8))
        flames.append(ball((0.0095, 0.0095, 0.022), cup + Vector((0, 0, 0.112)), None, 8, 7))
        for r, z in ((0.3, 0.05), (0.22, -0.065), (0.1, -0.09)):
            drops.append(ball((0.0095, 0.0095, 0.021), at + out * r + Vector((0, 0, z)), None, 6, 5))
        for j in range(1, 6):
            t = j / 6
            drops.append(ball((0.007, 0.007, 0.007), at + out * (0.03 + 0.27 * t) + Vector((0, 0, 0.27 - 0.17 * t - 0.09 * math.sin(math.pi * t))), None, 6, 5))
    joined('chandelier arms', arms, GILT, smooth=True, exported=False)
    joined('chandelier drops', drops, CRYSTAL, exported=False)
    joined('chandelier candles', candles, WAX, smooth=True, exported=False)
    joined('chandelier flames', flames, glow('chandelier flame', 0xffc872, 16), smooth=True, exported=False)['lit by'] = 'fire'


def doorway():
    """The curtain over the door, hanging straight."""
    drape('door curtain', 2.22, 3.3, 0.86, 0.0, 2.3, PLUM, pleats=8, deep=0.055, seed=8, exported=False)
    flat('door curtain flat', [(2.22, 0.86, 0), (3.3, 0.86, 0), (3.3, 0.86, 2.3), (2.22, 0.86, 2.3)], PLUM)
    put('door curtain cord', tube([(2.2, 0.8, 2.29), (3.3, 0.8, 2.29)], 0.022, 8), GILT, smooth=True)


def bill():
    """On a silver tray on the table, over the edge, down to the floor, and along that to the door it came in by."""
    top, radius = TABLE['top'], TABLE['radius']
    x, y, wide = -0.2, -0.635, 0.068
    put('tray', turned([(0, 0.004), (0.085, 0.004), (0.103, 0.012), (0.107, 0.012), (0.09, 0.0)], (x, y, top + 0.001), 30, closed=False), TRAY, 'front', smooth=True)
    edge, z = -math.sqrt((radius + 0.03) ** 2 - x ** 2) - 0.012, top + 0.017
    line = [(y + 0.065, z), (y - 0.02, z + 0.004), (y - 0.075, z + 0.003), (edge + 0.03, top + 0.012), (edge + 0.004, top + 0.004), (edge - 0.012, top - 0.03), (edge - 0.022, top - 0.18), (edge - 0.012, top - 0.36), (edge - 0.03, top - 0.54), (edge - 0.03, 0.05), (edge - 0.07, 0.01), (edge - 0.3, 0.008)]
    fine = [tuple(a + (b - a) * j / 5 for a, b in zip(line[k], line[k + 1])) for k in range(len(line) - 1) for j in range(5)] + [line[-1]]
    vertices = [(x + s * wide, a, b) for a, b in fine for s in (-1, 1)]
    put('bill', shape(vertices, [(k * 2, k * 2 + 1, k * 2 + 3, k * 2 + 2) for k in range(len(fine) - 1)]), BILL, 'front', smooth=True)
    # Its lines, as far apart round the edge as down the front.
    entries, gone, due = [], 0.0, 0.05
    for (a, b), (c, d) in zip(fine, fine[1:]):
        long, way = math.hypot(c - a, d - b), Vector((0, c - a, d - b)).normalized()
        out = Vector((0, way.z, -way.y))        # off the paper, to whoever is to pay
        while due < gone + long:
            k, o = len(entries) // 2, Vector((x, a, b)) + way * (due - gone) + out * 0.0024
            for left, right in ((-0.052, -0.012 + 0.024 * ((k * 5) % 3) / 2), (0.026, 0.052)):
                entries.append(shape([o + Vector((left, 0, 0)), o + Vector((right, 0, 0)), o + Vector((right, 0, 0)) + way * 0.009, o + Vector((left, 0, 0)) + way * 0.009], [(0, 1, 2, 3)]))
            due += 0.034
        gone += long
    joined('bill entries', entries, INK, 'front', exported=False)
    # Beyond the dachshund it comes out again, not lying flat, for there is too much of it.
    way, broad = [(0.7, 0.3, 0.006), (1.1, 0.6, 0.008), (1.36, 0.86, 0.02), (1.58, 1.02, 0.1), (1.8, 0.98, 0.012), (2.05, 0.8, 0.008), (2.28, 0.72, 0.11), (2.48, 0.78, 0.012), (2.7, 0.9, 0.02), (2.95, 0.98, 0.02)], 0.115
    run = []
    for k in range(len(way) - 1):
        a, b, c, d = (Vector(way[min(max(i, 0), len(way) - 1)]) for i in (k - 1, k, k + 1, k + 2))
        for j in range(6):      # a curve through all of them
            t = j / 6
            run.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    corners, marks = [], []
    for k, o in enumerate(run):
        along = (run[min(k + 1, len(run) - 1)] - run[max(k - 1, 0)]).normalized()
        side = along.cross(Vector((0, 0, 1))).normalized()
        o = Vector((o.x, o.y, max(0.006, o.z)))
        corners += [o - side * broad, o + side * broad]
        up = side.cross(along).normalized() * 0.003
        for left, right in ((-0.085, -0.01 + 0.04 * ((k * 5) % 3) / 2), (0.045, 0.088)):
            marks.append(shape([o + up + side * left, o + up + side * right, o + up + side * right + along * 0.018, o + up + side * left + along * 0.018], [(0, 1, 2, 3)]))
    put('rest of the bill', shape(corners, [(k * 2, k * 2 + 1, k * 2 + 3, k * 2 + 2) for k in range(len(run) - 1)]), BILL, smooth=True)
    joined('more entries', marks, INK, exported=False)


def lights(made, lamp, aimed):
    for one in made['fire']:
        one.data.energy = 45
        one.data.color = (1.0, 0.74, 0.46)
    made['fire'].append(lamp('chandelier', 'POINT', (1.3, 0.9, 2.12), 34, (1.0, 0.76, 0.46), shadow_soft_size=0.25))
    made['fire'].append(aimed(lamp('rooms full of candles', 'AREA', (0.2, -2.5, 2.3), 44, (1.0, 0.78, 0.55), size=2.6), (0.2, 1.7, 1.3)))
    made['fire'].append(aimed(lamp('on the bill', 'SPOT', (1.2, -1.4, 2.3), 16, (1.0, 0.84, 0.62), spot_size=0.55, spot_blend=0.9), (2.0, 0.95, 0.05)))


def seats():
    # A gilt chair for the fox, with a round back.
    at, turn = SEATS['fox'][0], spin(math.radians(68))
    place = lambda x, y, z: at + turn @ Vector((x, y, z))
    put('chair seat', pillow((0.44, 0.44, 0.12), place(0, 0, 0.46), turn, across=8), ROSE, smooth=True)
    put('chair rail', box((0.42, 0.42, 0.05), place(0, 0, 0.41), turn), GILT, bevel=0.012)
    put('chair back', turned([(0, 0), (0.17, 0), (0.17, 0.03), (0, 0.045)], place(0, 0.23, 0.84), 26, turn @ Matrix.Rotation(math.radians(90), 3, 'X'), closed=False), ROSE, smooth=True)
    put('chair hoop', tube([place(0.19 * math.cos(a), 0.225, 0.84 + 0.19 * math.sin(a)) for a in [k * math.pi / 14 for k in range(29)]], 0.022, 9), GILT, smooth=True)
    for x, y in ((-0.18, -0.18), (0.18, -0.18), (-0.18, 0.18), (0.18, 0.18)):
        put(f'chair leg {x} {y}', tube([place(x, y, 0.42), place(x * 1.12, y * 1.12, 0.26), place(x, y, 0.08), place(x * 1.12, y * 1.12, 0)], [0.028, 0.02, 0.014, 0.02], 9), GILT, smooth=True)
    # Cushions, until the mouse can see over the table.
    m, high = SEATS['mouse']
    for k, material in enumerate((PLUM, TEAL_SILK, PINK_SILK, ROSE)):
        z = high * (k + 0.5) / 4
        put(f'cushion {k}', pillow((0.46 - 0.02 * k, 0.44 - 0.02 * k, high / 4 * 1.35), m + Vector((0.012 * (-1) ** k, 0, z)), spin(0.2 * (-1) ** k + 0.1 * k), across=8), material, smooth=True)
    d, high = SEATS['dachshund']
    put('ottoman', turned([(0.24, 0.05), (0.27, 0.08), (0.28, 0.16), (0.26, high - 0.03), (0.2, high), (0, high)], d, 28, closed=False), TEAL_SILK, smooth=True)
    put('ottoman cord', tube([d + Vector((0.275 * math.cos(a), 0.275 * math.sin(a), 0.07)) for a in [k * math.pi / 16 for k in range(33)]], 0.016, 7), GILT, smooth=True)
    # Yours: a little gilt stool.
    you = Vector((0.62, -1.18, 0))
    put('empty stool', turned([(0.2, 0.36), (0.21, 0.4), (0.19, 0.44), (0, 0.45)], you, 24, closed=False), ROSE, 'front', smooth=True)
    put('empty stool rail', turned([(0.2, 0.33), (0.215, 0.35), (0.2, 0.37)], you, 24, closed=False), GILT, 'front')
    for k in range(4):
        out = Vector((math.cos(0.5 + k * math.pi / 2), math.sin(0.5 + k * math.pi / 2), 0))
        put(f'empty stool leg {k}', tube([you + out * 0.17 + Vector((0, 0, 0.35)), you + out * 0.2 + Vector((0, 0, 0.2)), you + out * 0.17], [0.022, 0.016, 0.013], 8), GILT, 'front', smooth=True)


def table():
    top, radius = TABLE['top'], TABLE['radius']
    put('table top', turned([(radius - 0.03, top - 0.03), (radius - 0.006, top - 0.018), (radius - 0.012, top - 0.003), (radius - 0.03, top)], (0, 0, 0), 60), LINEN, 'front')
    # The cloth, hanging in folds to where knees would be.
    around, down, vertices, faces = 190, 10, [], []
    for j in range(down + 1):
        t = j / down
        for i in range(around):
            a = 2 * math.pi * i / around
            r = radius - 0.006 + t * (0.012 + 0.032 * math.sin(a * 19 + 0.6 * math.sin(a * 3)))
            vertices.append((r * math.cos(a), r * math.sin(a), top - 0.014 - 0.3 * t))
    for j in range(down):
        for i in range(around):
            b = (i + 1) % around
            faces.append((j * around + i, j * around + b, (j + 1) * around + b, (j + 1) * around + i))
    put('cloth', shape(vertices, faces), LINEN, 'front', smooth=True, exported=False)
    hem = [Vector(vertices[(down - 1) * around + i % around]) * 1.0 for i in range(around + 1)]
    put('cloth hem', tube([Vector((v.x * 1.003, v.y * 1.003, v.z)) for v in hem], 0.0055, 5), GILT, 'front', exported=False)
    sides = 44
    ring = [((radius + 0.008) * math.cos(2 * math.pi * i / sides), (radius + 0.008) * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    skirt = put('cloth flat', shape([(x, y, top - 0.01) for x, y in ring] + [(x * 1.02, y * 1.02, top - 0.314) for x, y in ring], [(i, (i + 1) % sides, (i + 1) % sides + sides, i + sides) for i in range(sides)]), LINEN, 'front')
    skirt.hide_render = True
    put('table foot', turned([(0.36, 0), (0.33, 0.05), (0.12, 0.1), (0.07, 0.25), (0.1, 0.5), (0.3, top - 0.05)], (0, 0, 0), 28, closed=False), GILT, 'front', smooth=True)
    plan()

    def holder(x, y, z):
        put('candlestick', turned([(0, 0), (0.085, 0), (0.09, 0.008), (0.06, 0.02), (0.03, 0.034), (0.026, 0.05), (0.04, 0.06), (0.028, 0.07), (0.058, 0.082), (0.062, 0.09), (0.034, 0.09), (0, 0.088)], (x, y, z + 0.002), 26, closed=False), SILVER, 'front', smooth=True)
    candle(holder, raised=0.07)

    bill()

    # A silver fork, through the corner of the plan and a very good cloth.
    hold = on_table(PLAN['wide'] / 2 - 0.05, PLAN['high'] / 2 - 0.045)
    way = Vector((0.3, 0.22, 1)).normalized()
    side = way.cross(Vector((0.2, 1, 0))).normalized()
    fork = [tube([hold + way * 0.075, hold + way * 0.12, hold + way * 0.19, hold + way * 0.225], [0.006, 0.005, 0.008, 0.005], 8), tube([hold + way * 0.05 - side * 0.018, hold + way * 0.068, hold + way * 0.05 + side * 0.018], [0.004, 0.0075, 0.004], 7)]
    fork += [tube([hold + side * 0.018 * k + Vector((0, 0, 0.001)), hold + way * 0.052 + side * 0.018 * k], [0.0012, 0.0036], 6) for k in (-1, 0, 1)]
    joined('fork', fork, SILVER, 'front', smooth=True)

    # Cakes, in three storeys, each the size of a thimble. The mouse has begun.
    at = Vector((-0.5, 0.36, top))
    put('cake stand', tube([at, at + Vector((0, 0, 0.3))], 0.0065, 8), SILVER, 'front', smooth=True)
    put('cake stand ring', tube([at + Vector((0.02 * math.cos(a), 0, 0.318 + 0.02 * math.sin(a))) for a in [k * math.pi / 8 for k in range(17)]], 0.004, 6), SILVER, 'front', smooth=True)
    for t, (z, r, count) in enumerate(((0.02, 0.135, 8), (0.12, 0.1, 6), (0.21, 0.065, 4))):
        put(f'cake plate {t}', turned([(0, 0), (r * 0.8, 0), (r, 0.012), (r * 0.78, 0.005), (0, 0.005)], at + Vector((0, 0, z)), 26, closed=False), CHINA, 'front', smooth=True)
        for k in range(count):
            if t == 0 and k in (6,):
                continue
            a = k * 2 * math.pi / count + t
            cake = at + Vector((r * 0.68 * math.cos(a), r * 0.68 * math.sin(a), z + 0.005))
            put(f'cake {t} {k}', turned([(0.02, 0), (0.024, 0.022), (0.022, 0.031), (0, 0.037)], cake, 12, closed=False), ICING[(k + t) % 4], 'front', smooth=True)
            put(f'cherry {t} {k}', ball((0.0075, 0.0075, 0.0075), cake + Vector((0, 0, 0.041)), None, 8, 6), CHERRY, 'front', smooth=True, exported=False)
    # Champagne: a coupe each, a bucket, and the cork wherever it went.
    for name, x, y, scale in (("fox's", -0.63, -0.36, 1.0), ("mouse's", -0.2, 0.52, 0.62), ("dachshund's", 0.62, -0.1, 1.0)):
        profile = [(0.036, 0), (0.034, 0.004), (0.006, 0.01), (0.005, 0.075), (0.012, 0.085), (0.046, 0.1), (0.054, 0.125), (0.051, 0.125), (0.042, 0.105)]
        put(f'{name} glass', turned([(r * scale, h * scale) for r, h in profile], (x, y, top), 22, closed=False), CRYSTAL, 'front', smooth=True)
        put(f'{name} champagne', turned([(0, 0.114 * scale), (0.049 * scale, 0.114 * scale), (0.044 * scale, 0.106 * scale)], (x, y, top), 20, closed=False), CHAMPAGNE, 'front', smooth=True)
    at = Vector((0.46, 0.47, top))
    put('bucket', turned([(0.07, 0), (0.075, 0.01), (0.1, 0.15), (0.108, 0.155), (0.104, 0.165), (0.09, 0.15), (0, 0.14)], at, 24, closed=False), SILVER, 'front', smooth=True)
    joined('ice', [box((0.03, 0.03, 0.03), at + Vector((0.055 * math.cos(k * 2.1), 0.055 * math.sin(k * 2.1), 0.155 + 0.006 * (k % 3))), spin(k * 1.1, 0.4 * k)) for k in range(9)], CRYSTAL, 'front', bevel=0.004, exported=False)
    lean = spin(0.4, 0.28, 0.32)
    put('champagne bottle', turned([(0.044, 0), (0.044, 0.1), (0.036, 0.15), (0.017, 0.2)], at + Vector((-0.02, 0, 0.06)), 18, lean, closed=False), GREEN, 'front', smooth=True)
    put('champagne foil', turned([(0.018, 0.195), (0.017, 0.26), (0.021, 0.265), (0.02, 0.28), (0, 0.282)], at + Vector((-0.02, 0, 0.06)), 16, lean, closed=False), GOLD, 'front', smooth=True)
    # A bell, and the spoons, of which there were six.
    at = Vector((0.4, 0.08, top))
    put('bell', turned([(0.035, 0.0), (0.037, 0.006), (0.026, 0.022), (0.02, 0.042), (0.01, 0.052), (0.005, 0.056), (0.008, 0.066), (0.012, 0.078), (0.006, 0.09), (0, 0.092)], at, 20, closed=False), GOLD, 'front', smooth=True)
    joined('dice', [box((0.018, 0.018, 0.018), (0.5, -0.36, top + 0.009), spin(0.4)), box((0.018, 0.018, 0.018), (0.535, -0.33, top + 0.009), spin(1.1))], BONE, 'front', bevel=0.003)


def build():
    walls()
    banquette()
    portrait()
    other_portrait()
    palm()
    chandelier()
    doorway()
    seats()
    table()
