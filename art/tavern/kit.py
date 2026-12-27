"""What every tavern is made with: where things are, surfaces, shapes, and the few things that are the same in all of them.

Lengths are metres. Here x is to the right, y goes away from the viewer and z is up; the page's own are (x, z, -y).
"""
import json
import math
import os
import random

import bpy
import bmesh  # after bpy, which brings it
from mathutils import Matrix, Vector, noise

# ---------------------------------------------------------------- where things are: the page reads the same file
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/tavern/places.json')) as file:
    PLACES = json.load(file)
from_page = lambda place: Vector((place[0], -place[2], place[1]))
CAMERA, LOOK_AT, CANDLE = (from_page(PLACES[name]) for name in ('camera', 'lookAt', 'candle'))
FIELD, ASPECT, TABLE = PLACES['field'], PLACES['aspect'], PLACES['table']
BEAM = dict(y=-PLACES['beam']['z'], foot=PLACES['beam']['foot'])
WINDOW = dict(x=PLACES['window']['x'], z=PLACES['window']['y'], wide=PLACES['window']['wide'], high=PLACES['window']['high'])
BACK, LEFT, RIGHT, CEILING = -PLACES['back'], -2.5, 3.6, 2.52
SEATS = {name: (Vector((seat['at'][0], -seat['at'][1], 0)), seat['high']) for name, seat in PLACES['seats'].items()}

rng = random.Random(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
collections = {}
for layer in ('room', 'front', 'crew'):
    collections[layer] = bpy.data.collections.new(layer)
    scene.collection.children.link(collections[layer])


# ---------------------------------------------------------------- materials
def hexed(colour):
    channels = [((colour >> shift) & 255) / 255 for shift in (16, 8, 0)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1]


def stuff(name, dark, light, roughness=0.7, metallic=0.0, scale=3.0, stretch=(1, 1, 1), bump=0.3, detail=8.0, accent=None, coat=0.0, wear=0.5, grime=0.0):
    """A surface whose colour wanders from `dark` to `light` in noise, stretched along the grain, with bumps to match."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    nodes, links = tree.nodes, tree.links
    shade = nodes['Principled BSDF']
    shade.inputs['Metallic'].default_value = metallic
    shade.inputs['Coat Weight'].default_value = coat
    where = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = stretch
    links.new(where.outputs['Object'], mapping.inputs['Vector'])
    fine = nodes.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = scale
    fine.inputs['Detail'].default_value = detail
    fine.inputs['Roughness'].default_value = 0.65
    fine.inputs['Distortion'].default_value = 0.6
    links.new(mapping.outputs['Vector'], fine.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.5 - wear * 0.4
    ramp.color_ramp.elements[1].position = 0.5 + wear * 0.4
    ramp.color_ramp.elements[0].color = hexed(dark)
    ramp.color_ramp.elements[1].color = hexed(light)
    if accent is not None:
        middle = ramp.color_ramp.elements.new(0.52)
        middle.color = hexed(accent)
    links.new(fine.outputs['Fac'], ramp.inputs['Fac'])
    colour = ramp.outputs['Color']
    # Large slow stains over it all, so that no two places are alike.
    broad = nodes.new('ShaderNodeTexNoise')
    broad.inputs['Scale'].default_value = 1.1
    broad.inputs['Detail'].default_value = 5
    links.new(where.outputs['Object'], broad.inputs['Vector'])
    stain = nodes.new('ShaderNodeMapRange')
    stain.inputs['From Min'].default_value = 0.3
    stain.inputs['From Max'].default_value = 0.7
    stain.inputs['To Min'].default_value = 0.55 - grime * 0.35
    stain.inputs['To Max'].default_value = 1.15
    links.new(broad.outputs['Fac'], stain.inputs['Value'])
    mix = nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1
    links.new(colour, mix.inputs['A'])
    links.new(stain.outputs['Result'], mix.inputs['B'])
    links.new(mix.outputs['Result'], shade.inputs['Base Color'])
    rough = nodes.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value = max(0.05, roughness - 0.15)
    rough.inputs['To Max'].default_value = min(1, roughness + 0.15)
    links.new(fine.outputs['Fac'], rough.inputs['Value'])
    links.new(rough.outputs['Result'], shade.inputs['Roughness'])
    if bump:
        raised = nodes.new('ShaderNodeBump')
        raised.inputs['Strength'].default_value = bump
        raised.inputs['Distance'].default_value = 0.02
        links.new(fine.outputs['Fac'], raised.inputs['Height'])
        links.new(raised.outputs['Normal'], shade.inputs['Normal'])
    return material


OAK = stuff('oak', 0x1d110a, 0x6b4526, 0.55, scale=5, stretch=(1, 9, 9), bump=0.5, coat=0.05, accent=0x3d2514)
OAK_UP = stuff('oak upright', 0x1d110a, 0x6b4526, 0.6, scale=5, stretch=(9, 9, 1), bump=0.5, accent=0x3d2514)
OAK_DEEP = stuff('oak, along the depth', 0x170e08, 0x563720, 0.65, scale=5, stretch=(9, 1, 9), bump=0.5, accent=0x301d10)
TABLE_TOP = stuff('table top', 0x2a170b, 0x8a5a30, 0.62, scale=4, stretch=(1, 11, 4), bump=0.25, accent=0x55331a)
TABLE_TOP.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.0  # or the candle's glare hides it
PLASTER = stuff('plaster', 0x6d5a40, 0xb39c74, 0.92, scale=2.2, bump=0.35, accent=0x937c58, wear=0.7, grime=0.7)
FLOOR = stuff('floor', 0x1e140d, 0x5a412a, 0.7, scale=5, stretch=(9, 1, 9), bump=0.5, accent=0x38261a)
PEWTER = stuff('pewter', 0x5b5a57, 0xb9b6ad, 0.32, metallic=1, scale=6, bump=0.08)
BRASS = stuff('brass', 0x7a5420, 0xd9a848, 0.3, metallic=1, scale=7, bump=0.08)
COPPER = stuff('copper', 0x5e2a16, 0xc9713f, 0.32, metallic=1, scale=5, bump=0.1)
IRON = stuff('iron', 0x1a1816, 0x4a4642, 0.5, metallic=0.9, scale=9, bump=0.3)
STEEL = stuff('steel', 0x8d9296, 0xdde0e2, 0.18, metallic=1, scale=6, bump=0.03)
GOLD = stuff('gold', 0xa87418, 0xffd061, 0.25, metallic=1, scale=20, bump=0.1)
STONEWARE = stuff('stoneware', 0x5b3a22, 0xa9794a, 0.28, scale=5, bump=0.1, coat=0.5, accent=0x7e5531)
DELFT = stuff('glazed jug', 0x274a4a, 0x55857c, 0.2, scale=4, bump=0.08, coat=0.6, accent=0x3a6660)
BREAD = stuff('bread', 0x6f3f18, 0xd49a52, 0.85, scale=5, bump=0.5, accent=0xa8682c)
CRUMB = stuff('crumb', 0xc9a870, 0xefdcae, 0.95, scale=22, bump=0.5)
CHEESE = stuff('cheese', 0xd99a34, 0xf1c465, 0.5, scale=6, bump=0.1)
LEATHER = stuff('leather', 0x2f1a10, 0x7a4a2a, 0.55, scale=8, bump=0.3)
PURSE = stuff('purse', 0x3c1216, 0x7d2b2a, 0.75, scale=9, bump=0.3)
CLOAK = stuff('cloak', 0x231a24, 0x4a3344, 0.95, scale=9, bump=0.4)
HAM = stuff('ham', 0x2c150d, 0x7a4526, 0.5, scale=7, bump=0.5, accent=0x4d2917)
ONION = stuff('onion', 0x8a5320, 0xd8a256, 0.35, scale=6, stretch=(6, 6, 1), bump=0.1)
GREEN = stuff('bottle', 0x0f1f14, 0x2f5a38, 0.12, scale=3, bump=0.02, coat=1)
BONE = stuff('bone', 0xc9b58c, 0xf2e6c6, 0.5, scale=8, bump=0.1)
PAPER = stuff('paper', 0xc9c4ba, 0xe6e2da, 0.9, scale=3, bump=0.12, wear=0.9)
PARCHMENT = stuff('parchment', 0xa88a5a, 0xe0c894, 0.9, scale=4, bump=0.2)
CORD = stuff('cord', 0x5a4326, 0xa98a55, 0.9, scale=20, bump=0.4)

WAX = stuff('wax', 0xe8d6a8, 0xf8ecc9, 0.45, scale=6, bump=0.05)
WAX.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = 1
WAX.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (0.05, 0.022, 0.009)
WAX.node_tree.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value = 0.9


# ---------------------------------------------------------------- making things
def put(name, mesh, material, layer='room', smooth=False, bevel=0.0, wobble=0.0, subdivide=0, exported=True, export_mesh=None, part=None):
    """Adds a thing: `mesh` is what the page gets; the bevels, bumps and wobbles are only in the picture."""
    thing = bpy.data.objects.new(name, mesh)
    mesh.materials.append(material)
    collections[layer].objects.link(thing)
    thing['exported'] = exported
    if part:
        thing['part'] = part
    if export_mesh:
        thing['export mesh'] = export_mesh.name
    if smooth:
        for polygon in mesh.polygons:
            polygon.use_smooth = True
    if bevel:
        rounded = thing.modifiers.new('bevel', 'BEVEL')
        rounded.width = bevel
        rounded.segments = 3
        rounded.limit_method = 'ANGLE'
    if subdivide:
        finer = thing.modifiers.new('finer', 'SUBSURF')
        finer.levels = finer.render_levels = subdivide
        finer.subdivision_type = 'SIMPLE' if wobble else 'CATMULL_CLARK'
    if wobble:
        texture = bpy.data.textures.new(name, 'CLOUDS')
        texture.noise_scale = 0.35
        texture.noise_depth = 3
        moved = thing.modifiers.new('wobble', 'DISPLACE')
        moved.texture = texture
        moved.texture_coords = 'GLOBAL'
        moved.strength = wobble
        moved.mid_level = 0.5
    return thing


def shape(vertices, faces):
    mesh = bpy.data.meshes.new('shape')
    mesh.from_pydata([tuple(v) for v in vertices], [], faces)
    mesh.update()
    return mesh


def box(size, at, turn=None):
    x, y, z = (s / 2 for s in size)
    corners = [Vector((sx * x, sy * y, sz * z)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    if turn is not None:
        corners = [turn @ c for c in corners]
    corners = [c + Vector(at) for c in corners]
    return shape(corners, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])


def turned(profile, at, sides=20, lean=None, closed=True):
    """A thing turned on a lathe: radius and height, from the foot up."""
    vertices, faces = [], []
    for radius, height in profile:
        for i in range(sides):
            angle = 2 * math.pi * i / sides
            corner = Vector((radius * math.cos(angle), radius * math.sin(angle), height))
            vertices.append((lean @ corner if lean is not None else corner) + Vector(at))
    for ring in range(len(profile) - 1):
        for i in range(sides):
            a, b = ring * sides + i, ring * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    if closed:
        faces.append(tuple(reversed(range(sides))))
        faces.append(tuple(range((len(profile) - 1) * sides, len(profile) * sides)))
    return shape(vertices, faces)


def tube(points, radius, sides=8):
    """A bent rod through some points; `radius` a number, or one for each point."""
    points = [Vector(p) for p in points]
    radii = radius if isinstance(radius, (list, tuple)) else [radius] * len(points)
    vertices, faces = [], []
    side = None
    for i, point in enumerate(points):
        along = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        if side is None:
            side = along.orthogonal().normalized()
        side = (side - along * side.dot(along)).normalized()
        other = along.cross(side)
        for k in range(sides):
            angle = 2 * math.pi * k / sides
            # Round, or so wide across and so thick.
            wide, thick = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
            vertices.append(point + side * math.cos(angle) * wide + other * math.sin(angle) * thick)
    for i in range(len(points) - 1):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range((len(points) - 1) * sides, len(points) * sides)))
    return shape(vertices, faces)


def ball(size, at, turn=None, across=14, down=9):
    vertices, faces = [], []
    for j in range(down + 1):
        up = math.pi * j / down
        for i in range(across):
            angle = 2 * math.pi * i / across
            corner = Vector((size[0] * math.sin(up) * math.cos(angle), size[1] * math.sin(up) * math.sin(angle), -size[2] * math.cos(up)))
            vertices.append((turn @ corner if turn is not None else corner) + Vector(at))
    for j in range(down):
        for i in range(across):
            a, b = j * across + i, j * across + (i + 1) % across
            faces.append((a, b, b + across, a + across))
    return shape(vertices, faces)


def spin(z=0.0, x=0.0, y=0.0):
    return Matrix.Rotation(z, 3, 'Z') @ Matrix.Rotation(x, 3, 'X') @ Matrix.Rotation(y, 3, 'Y')


def joined(name, meshes, material, layer='room', **more):
    whole = bmesh.new()
    for mesh in meshes:
        whole.from_mesh(mesh)
    mesh = bpy.data.meshes.new(name)
    whole.to_mesh(mesh)
    whole.free()
    return put(name, mesh, material, layer, **more)


def barrel(name, at, high=0.86, wide=0.33, lying=None):
    profile = [(wide * r, high * h) for r, h in ((0.78, 0), (0.9, 0.16), (0.985, 0.36), (1, 0.5), (0.985, 0.64), (0.9, 0.84), (0.78, 1))]
    put(name, turned(profile, at, 24, lying), OAK_UP, smooth=False, bevel=0.004)
    for h, r in ((0.05, 0.815), (0.2, 0.93), (0.8, 0.93), (0.95, 0.815)):
        ring = [(wide * r + 0.004, high * h - 0.018), (wide * r + 0.012, high * h - 0.018), (wide * r + 0.012, high * h + 0.018), (wide * r + 0.004, high * h + 0.018)]
        put(f'{name} hoop {h}', turned(ring, at, 28, lying, closed=False), IRON, smooth=False, exported=False)


def mug(name, at, material, layer='front', lean=None, high=0.135, wide=0.05, turn=0.0):
    lean = lean if lean is not None else spin(turn)
    outside = [(wide * 1.12, 0), (wide * 1.15, high * 0.05), (wide * 1.02, high * 0.12), (wide * 0.95, high * 0.6), (wide * 0.9, high * 0.97), (wide * 0.93, high)]
    inside = [(wide * 0.82, high), (wide * 0.82, high * 0.72)]
    put(name, turned(outside + inside, at, 20, lean), material, layer, smooth=True, bevel=0.0)
    reach = [(0.9, 0.86), (1.45, 0.84), (1.72, 0.62), (1.66, 0.36), (1.3, 0.2), (0.96, 0.2)]
    put(f'{name} handle', tube([Vector(at) + lean @ Vector((wide * r, 0, high * h)) for r, h in reach], 0.0085), material, layer, smooth=True)


def stool(name, at, high, wide=0.19, layer='room', turn=0.3):
    put(f'{name} seat', turned([(wide * 0.97, high - 0.05), (wide, high - 0.035), (wide, high - 0.01), (wide * 0.96, high)], at, 20), OAK, layer, bevel=0.006)
    for k in range(3):
        angle = turn + k * 2 * math.pi / 3
        out = Vector((math.cos(angle), math.sin(angle), 0))
        put(f'{name} leg {k}', tube([Vector(at) + out * wide * 0.62 + Vector((0, 0, high - 0.045)), Vector(at) + out * wide * 1.22], [0.019, 0.024], 9), OAK_UP, layer, smooth=True)


# ---------------------------------------------------------------- the table and what is on it
PLAN = {**PLACES['plan'], 'at': (PLACES['plan']['at'][0], -PLACES['plan']['at'][1]), 'turn': math.radians(PLACES['plan']['turn'])}


def on_table(u, v):
    """A place on the plan, in its own metres, on the table."""
    turn = Matrix.Rotation(PLAN['turn'], 2)
    place = turn @ Vector((u, v))
    return Vector((PLAN['at'][0] + place.x, PLAN['at'][1] + place.y, TABLE['top']))


def plan():
    """The sheet with the castle's plan: the same, and in the same place, in every tavern."""
    # The plan: a sheet that will not lie flat, one corner curling up.
    across, up = 40, 28
    vertices, faces, places = [], [], []
    for j in range(up + 1):
        for i in range(across + 1):
            u, v = i / across - 0.5, j / up - 0.5
            corner = max(0, (u + 0.5) + (0.5 - v) - 1.72) / 0.28  # the near right corner
            other = max(0, (0.5 - u) + (v + 0.5) - 1.8) / 0.2  # the far left
            lift = 0.003 + 0.026 * corner ** 1.7 + 0.03 * other ** 1.6
            # The folds it was carried in, and a little life in the paper.
            lift += 0.0035 * abs(math.sin(math.pi * (u + 0.5) * 3)) * (1 - corner) + 0.003 * (noise.noise((u * 4, v * 4, 1)) + 0.4)
            place = on_table((u - 0.05 * corner ** 2) * PLAN['wide'], (v + 0.05 * corner ** 2) * PLAN['high'])
            vertices.append((place.x, place.y, place.z + lift))
            places.append((u + 0.5, v + 0.5))
    for j in range(up):
        for i in range(across):
            a = j * (across + 1) + i
            faces.append((a, a + 1, a + across + 2, a + across + 1))
    mesh = shape(vertices, faces)
    layer = mesh.uv_layers.new(name='sheet')
    for loop in mesh.loops:
        layer.data[loop.index].uv = places[loop.vertex_index]
    put('plan', mesh, PAPER, 'front', smooth=True, part='plan')


def candle(holder=None, raised=0.0):
    """The candle that the scene is lit by, its flame always in one place. `holder` makes what it stands in, `raised` over the table."""
    top = TABLE['top']
    # The candle, thick and half burnt, its wax run down over an iron dish.
    x, y = CANDLE.x, CANDLE.y
    if holder:
        holder(x, y, top)
    else:
        dish = [(0.0, 0.0), (0.085, 0.0), (0.1, 0.012), (0.112, 0.03), (0.108, 0.031), (0.094, 0.016), (0.0, 0.01)]
        put('candle dish', turned(dish, (x, y, top + 0.002), 26, closed=False), BRASS, 'front', smooth=True)
        put('dish ring', tube([(x + 0.1 + 0.03 * math.sin(a), y, top + 0.03 + 0.024 * math.cos(a)) for a in [k * math.pi / 5 for k in range(11)]], 0.0045), BRASS, 'front', smooth=True)
    foot = top + 0.012 + raised
    high = CANDLE.z - 0.052 - foot
    candle = [(0.036, 0), (0.034, high * 0.3), (0.033, high * 0.7), (0.0335, high * 0.95), (0.0315, high), (0.026, high - 0.002), (0.018, high - 0.012), (0.002, high - 0.014)]
    put('candle', turned(candle, (x, y, foot), 22), WAX, 'front', smooth=True)
    drips = []
    for k in range(9):
        angle = k * 0.72 + rng.uniform(-0.2, 0.2)
        length = high * rng.uniform(0.25, 0.95)
        out = Vector((math.cos(angle), math.sin(angle), 0))
        head = Vector((x, y, foot + high - 0.004))
        steps = [head + out * 0.031, head + out * 0.0345 + Vector((0, 0, -length * 0.3)), head + out * 0.036 + Vector((0, 0, -length * 0.8)), head + out * 0.0365 + Vector((0, 0, -length))]
        width = rng.uniform(0.005, 0.0085)
        drips.append(tube(steps, [width * 0.7, width * 0.8, width, width * 1.35], 8))
    joined('drips', drips, WAX, 'front', smooth=True, subdivide=1, exported=False)
    put('wax pool', turned([(0.062, 0), (0.06, 0.007), (0.046, 0.013), (0.034, 0.02)], (x + 0.004, y, foot), 22), WAX, 'front', smooth=True)
    put('wick', tube([(x, y, CANDLE.z - 0.066), (x, y, CANDLE.z - 0.045), (x + 0.003, y, CANDLE.z - 0.034)], 0.0016, 6), IRON, 'front', exported=False)


# ---------------------------------------------------------------- outside the window
def outside():
    """The night, painted on a sheet beyond the glass: a sky with a full moon, and the hill that the castle stands on."""
    glow = bpy.data.materials.new('night')
    glow.use_nodes = True
    nodes, links = glow.node_tree.nodes, glow.node_tree.links
    nodes.clear()
    out, light = nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeEmission')
    where = nodes.new('ShaderNodeTexCoord')
    ramp = nodes.new('ShaderNodeValToRGB')
    clouds = nodes.new('ShaderNodeTexNoise')
    clouds.inputs['Scale'].default_value = 0.55
    clouds.inputs['Detail'].default_value = 7
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (1, 1, 2.6)
    links.new(where.outputs['Object'], mapping.inputs['Vector'])
    links.new(mapping.outputs['Vector'], clouds.inputs['Vector'])
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.35, 0.72
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = hexed(0x1b3352), hexed(0xa7c4dc)
    links.new(clouds.outputs['Fac'], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], light.inputs['Color'])
    light.inputs['Strength'].default_value = 1.3
    links.new(light.outputs['Emission'], out.inputs['Surface'])
    far = 14
    put('sky', shape([(-22, far, -6), (8, far, -6), (8, far, 14), (-22, far, 14)], [(0, 1, 2, 3)]), glow, exported=False)

    def dark(colour, strength):
        material = bpy.data.materials.new('far')
        material.use_nodes = True
        nodes = material.node_tree.nodes
        nodes.clear()
        out, light = nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeEmission')
        light.inputs['Color'].default_value, light.inputs['Strength'].default_value = hexed(colour), strength
        material.node_tree.links.new(light.outputs['Emission'], out.inputs['Surface'])
        return material

    # Seen from the camera through the window's middle, at 11 m from the wall.
    eye = CAMERA
    middle = Vector((WINDOW['x'], BACK + 0.23, WINDOW['z']))
    reach = (12.5 - eye.y) / (middle.y - eye.y)
    centre = eye + (middle - eye) * reach
    size = reach * WINDOW['wide'] * 0.8  # the window's width, out there
    at = lambda u, v, depth=0.0: (centre.x + u * size, 12.5 + depth, centre.z + v * size)
    hill = [at(-0.8, -0.8)] + [at(u, -0.36 + 0.3 * math.exp(-((u - 0.06) / 0.26) ** 2) + 0.02 * math.sin(u * 23)) for u in [k / 20 - 0.8 for k in range(33)]] + [at(0.8, -0.8)]
    put('hill', shape(hill, [tuple(range(len(hill)))]), dark(0x0d1a2a, 1), exported=False)
    # The castle itself is the page's to draw, for it is the one on the plan.
    disc = [at(-0.27 + 0.052 * math.cos(a), 0.36 + 0.052 * math.sin(a), 0.2) for a in [k * math.pi / 12 for k in range(24)]]
    put('full moon', shape(disc, [tuple(range(24))]), dark(0xfff4d8, 5), exported=False)


# ---------------------------------------------------------------- cloth, straw and round things, for whoever wants them
def drape(name, x0, x1, y, z0, z1, material, layer='room', pleats=9, deep=0.05, gathered=0.0, sway=0.0, along='x', exported=True, seed=1):
    """A curtain from z1 down to z0, in pleats. `gathered` draws its foot in towards x0 (or x1 if it is less than 0); `along` 'y' hangs it from front to back."""
    across, down = pleats * 8, 18
    vertices, faces = [], []
    own = random.Random(seed)
    phases = [own.uniform(0, 6.28) for _ in range(3)]
    for j in range(down + 1):
        t = j / down
        for i in range(across + 1):
            u = i / across
            x = x0 + (x1 - x0) * u
            if gathered:
                # Tied back at a third of the way up, and free under that.
                tie = math.exp(-((t - 0.62) / 0.2) ** 2) * abs(gathered) + max(0, t - 0.62) * abs(gathered) * 0.9
                to = x0 if gathered > 0 else x1
                x += (to - x) * min(0.86, tie)
            fold = math.sin(u * pleats * 2 * math.pi + phases[0] + 0.5 * math.sin(t * 2 + phases[1]))
            y_ = y + fold * deep * (0.55 + 0.45 * t) + 0.02 * math.sin(u * 5 + phases[2]) + sway * t
            z = z1 + (z0 - z1) * t - 0.012 * abs(fold) * t
            vertices.append((x, y_, z) if along == 'x' else (y_, x, z))
    for j in range(down):
        for i in range(across):
            a = j * (across + 1) + i
            faces.append((a, a + across + 1, a + across + 2, a + 1))
    return put(name, shape(vertices, faces), material, layer, smooth=True, exported=exported)


def straw(name, count, spots, material, long=(0.1, 0.3), layer='room', thick=0.0025):
    """Stalks lying about: `spots` are (x, y, z, how far they stray, how much they stand up)."""
    stalks = []
    for k in range(count):
        x, y, z, wide, up = spots[k % len(spots)]
        at = Vector((x + rng.gauss(0, wide * 0.5), y + rng.gauss(0, wide * 0.5), z + abs(rng.gauss(0, 0.008))))
        turn = rng.uniform(0, 6.28)
        length = rng.uniform(*long)
        way = Vector((math.cos(turn), math.sin(turn), rng.uniform(0, 1) * up))
        bend = Vector((rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), 0)) * length
        stalks.append(tube([at, at + way * length * 0.5 + bend * 0.5, at + way * length], thick, 4))
    joined(name, stalks, material, layer, exported=False)


def pillow(size, at, turn=None, plump=1.0, across=14):
    """A cushion: flat at its seam, plump in the middle, with its corners drawn out."""
    vertices, faces = [], []
    for side in (1, -1):
        for j in range(across + 1):
            for i in range(across + 1):
                u, v = i / across * 2 - 1, j / across * 2 - 1
                high = (max(0, (1 - u ** 4)) * max(0, (1 - v ** 4))) ** 0.55 * plump
                pinch = 1 - 0.07 * (1 - abs(u) ** 2) * abs(v) ** 3 - 0.07 * (1 - abs(v) ** 2) * abs(u) ** 3
                corner = Vector((u * size[0] / 2 * pinch, v * size[1] / 2 * pinch, side * high * size[2] / 2))
                vertices.append((turn @ corner if turn is not None else corner) + Vector(at))
    n = (across + 1) ** 2
    for j in range(across):
        for i in range(across):
            a = j * (across + 1) + i
            faces.append((a, a + 1, a + across + 2, a + across + 1))
            faces.append((n + a, n + a + across + 1, n + a + across + 2, n + a + 1))
    return shape(vertices, faces)


def plate(name, at, material, size=0.11, layer='front'):
    profile = [(0.0, 0.0), (0.62, 0.0), (0.72, 0.05), (0.98, 0.11), (1, 0.14), (0.71, 0.09), (0.6, 0.05), (0, 0.05)]
    return put(name, turned([(r * size, h * size) for r, h in profile], at, 28, closed=False), material, layer, smooth=True)


def planks(name, x0, x1, y, z0, z1, material, wide=(0.16, 0.24), gap=0.008, thick=0.03, uneven=0.004, bevel=0.005, skip=()):
    """Upright boards side by side, facing the viewer."""
    x, k = x0, 0
    while x < x1:
        w = min(rng.uniform(*wide), x1 - x)
        if k not in skip and w > 0.02:
            put(f'{name} {k}', box((w - gap, thick, z1 - z0), (x + w / 2, y + rng.uniform(-uneven, uneven), (z0 + z1) / 2)), material, bevel=bevel, exported=False)
        x += w
        k += 1


def flat(name, corners, material, layer='room'):
    """A plain surface that the page lays the picture on, behind things too fine to give it."""
    put(name, shape(corners, [tuple(range(len(corners)))]), material, layer).hide_render = True


def glow(name, colour, strength):
    """Something that is bright by itself, such as embers."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    nodes.clear()
    out, light = nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeEmission')
    light.inputs['Color'].default_value, light.inputs['Strength'].default_value = hexed(colour), strength
    material.node_tree.links.new(light.outputs['Emission'], out.inputs['Surface'])
    return material


def window_hole(material, y=None, wobble=0.0, low=0.0, high=None, left=None, right=None, name='back wall'):
    """The back wall as four pieces round the window."""
    w, y = WINDOW, BACK if y is None else y
    high, left, right = high or CEILING, LEFT if left is None else left, RIGHT if right is None else right
    x0, x1, z0, z1 = w['x'] - w['wide'] / 2, w['x'] + w['wide'] / 2, w['z'] - w['high'] / 2, w['z'] + w['high'] / 2
    for k, ((a, b), (c, d)) in enumerate([((left, x0), (low, high)), ((x1, right), (low, high)), ((x0, x1), (low, z0)), ((x0, x1), (z1, high))]):
        put(f'{name} {k}', shape([(a, y, c), (b, y, c), (b, y, d), (a, y, d)], [(0, 1, 2, 3)]), material, wobble=wobble, subdivide=6 if wobble else 0)
    return x0, x1, z0, z1


def splay(material, x0, x1, z0, z1, deep=0.26, narrow=0.8):
    """The window's sides, through the thickness of the wall."""
    w = WINDOW
    inner = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    vertices = [(x, BACK, z) for x, z in inner] + [(w['x'] + (x - w['x']) * narrow, BACK + deep, w['z'] + (z - w['z']) * (narrow + 0.04)) for x, z in inner]
    put('splay', shape(vertices, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), material)


def dark_behind(high=0.9):
    put('earth', shape([(-9, -9, -0.06), (9, -9, -0.06), (9, 9, -0.06), (-9, 9, -0.06)], [(0, 1, 2, 3)]), FLOOR, exported=False)
    put('dark behind', shape([(-9, BACK + 0.012, -1), (9, BACK + 0.012, -1), (9, BACK + 0.012, high), (-9, BACK + 0.012, high)], [(0, 1, 2, 3)]), FLOOR, exported=False)


def pane(deep=0.0):
    """Where the night is seen: nothing in the picture, but the page needs something to lay the sky on."""
    w = WINDOW
    a, b, c, d, y = w['x'] - w['wide'] / 2, w['x'] + w['wide'] / 2, w['z'] - w['high'] / 2, w['z'] + w['high'] / 2, BACK + deep
    flat('pane', [(a, y, c), (b, y, c), (b, y, d), (a, y, d)], IRON)
