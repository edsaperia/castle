"""The tavern's corner, modelled and rendered by script in Blender (pip install bpy; no window needed).

    python art/tavern/room.py <folder> [--wide 2048] [--samples 96] [--crew crew.obj] [--only room,front] [--lights candle,fire,moon]

It writes, for each light by itself and each layer, a picture of light in linear values (EXR), and `shapes.json`: the same
things as plain triangles, for the page to lay the pictures on. `paint.py` makes the page's files from both.

Lengths are metres. Here x is to the right, y goes away from the viewer and z is up; the page's own are (x, z, -y).
The two layers are the `room`, and in `front` of the crew: the table, all that is on it, and the empty stool. Each is
rendered as if the other let the eye through, but not the light, so that nothing is missing behind anything.
"""
import argparse
import json
import math
import os
import random
import sys

import bpy
import bmesh  # after bpy, which brings it
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector, noise

argv = sys.argv[1:]
parser = argparse.ArgumentParser()
parser.add_argument('folder')
parser.add_argument('--wide', type=int, default=2048)
parser.add_argument('--front-wide', type=int, help='the front layer finer, as if the whole picture were so wide')
parser.add_argument('--samples', type=int, default=96)
parser.add_argument('--crew')
parser.add_argument('--only', default='room,front')
parser.add_argument('--lights', default='candle,fire,moon')
parser.add_argument('--above', action='store_true', help='only the table from straight over the plan, for the plan between the scenes')
parser.add_argument('--slant', action='store_true', help='the same, but aslant, from the viewer’s side')
args = parser.parse_args(argv)
os.makedirs(args.folder, exist_ok=True)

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
            vertices.append(point + (side * math.cos(angle) + other * math.sin(angle)) * radii[i])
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


# ---------------------------------------------------------------- the room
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


def mug(name, at, material, layer='front', lean=None, high=0.135, wide=0.05, turn=0.0):
    lean = lean if lean is not None else spin(turn)
    outside = [(wide * 1.12, 0), (wide * 1.15, high * 0.05), (wide * 1.02, high * 0.12), (wide * 0.95, high * 0.6), (wide * 0.9, high * 0.97), (wide * 0.93, high)]
    inside = [(wide * 0.82, high), (wide * 0.82, high * 0.72)]
    put(name, turned(outside + inside, at, 20, lean), material, layer, smooth=True, bevel=0.0)
    reach = [(0.9, 0.86), (1.45, 0.84), (1.72, 0.62), (1.66, 0.36), (1.3, 0.2), (0.96, 0.2)]
    put(f'{name} handle', tube([Vector(at) + lean @ Vector((wide * r, 0, high * h)) for r, h in reach], 0.0085), material, layer, smooth=True)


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


def stool(name, at, high, wide=0.19, layer='room', turn=0.3):
    put(f'{name} seat', turned([(wide * 0.97, high - 0.05), (wide, high - 0.035), (wide, high - 0.01), (wide * 0.96, high)], at, 20), OAK, layer, bevel=0.006)
    for k in range(3):
        angle = turn + k * 2 * math.pi / 3
        out = Vector((math.cos(angle), math.sin(angle), 0))
        put(f'{name} leg {k}', tube([Vector(at) + out * wide * 0.62 + Vector((0, 0, high - 0.045)), Vector(at) + out * wide * 1.22], [0.019, 0.024], 9), OAK_UP, layer, smooth=True)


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


# ---------------------------------------------------------------- the table and what is on it
PLAN = {**PLACES['plan'], 'at': (PLACES['plan']['at'][0], -PLACES['plan']['at'][1]), 'turn': math.radians(PLACES['plan']['turn'])}


def on_table(u, v):
    """A place on the plan, in its own metres, on the table."""
    turn = Matrix.Rotation(PLAN['turn'], 2)
    place = turn @ Vector((u, v))
    return Vector((PLAN['at'][0] + place.x, PLAN['at'][1] + place.y, TABLE['top']))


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

    # The candle, thick and half burnt, its wax run down over an iron dish.
    x, y = CANDLE.x, CANDLE.y
    dish = [(0.0, 0.0), (0.085, 0.0), (0.1, 0.012), (0.112, 0.03), (0.108, 0.031), (0.094, 0.016), (0.0, 0.01)]
    put('candle dish', turned(dish, (x, y, top + 0.002), 26, closed=False), BRASS, 'front', smooth=True)
    put('dish ring', tube([(x + 0.1 + 0.03 * math.sin(a), y, top + 0.03 + 0.024 * math.cos(a)) for a in [k * math.pi / 5 for k in range(11)]], 0.0045), BRASS, 'front', smooth=True)
    foot = top + 0.012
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


# ---------------------------------------------------------------- the lights, each by itself
def lights():
    made = {}

    def lamp(name, kind, at, power, colour, **more):
        data = bpy.data.lights.new(name, kind)
        data.energy, data.color = power, colour
        for key, value in more.items():
            setattr(data, key, value)
        thing = bpy.data.objects.new(name, data)
        thing.location = at
        scene.collection.objects.link(thing)
        return thing

    def aimed(thing, target):
        thing.rotation_euler = (Vector(target) - thing.location).to_track_quat('-Z', 'Y').to_euler()
        return thing

    made['candle'] = [lamp('candle light', 'POINT', CANDLE, 17, (1.0, 0.6, 0.27), shadow_soft_size=0.02)]
    # The fire is out of the picture, to the right and nearer than the table, low.
    made['fire'] = [aimed(lamp('fire light', 'AREA', from_page(PLACES['fire']), 95, (1.0, 0.36, 0.1), shape='RECTANGLE', size=0.9, size_y=0.6), (0, 0.6, 1.0))]
    # The moon, through the window; and the faint cool light that lets the darkest corners be seen.
    moon = lamp('moon light', 'SUN', (0, 0, 4), 5.5, (0.5, 0.7, 1.0), angle=0.02)
    aimed(moon, moon.location + from_page(PLACES['moonGoes']))
    made['moon'] = [moon, aimed(lamp('dim', 'AREA', (-0.6, -3.6, 2.4), 3.2, (0.5, 0.62, 0.95), size=2.5), (0, 1, 1))]
    return made


walls()
shelf()
corner()
seats()
table()
outside()
lamps = lights()

# The crew, as shapes the eye does not see, for the shadows they throw.
if args.crew:
    vertices, faces = [], []
    with open(args.crew) as lines:
        for line in lines:
            words = line.split()
            if words[:1] == ['v']:
                x, y, z = map(float, words[1:4])
                vertices.append((x, -z, y))
            elif words[:1] == ['f']:
                faces.append(tuple(int(w) - 1 for w in words[1:]))
    cloth = stuff('crew', 0x3a2a1e, 0x6b4c34, 0.9)
    crew = put('crew', shape(vertices, faces), cloth, 'crew', exported=False)
    crew.visible_camera = False

# ---------------------------------------------------------------- the camera and the pictures
lens = bpy.data.cameras.new('camera')
lens.sensor_fit = 'VERTICAL'
lens.angle_y = math.radians(FIELD)
camera = bpy.data.objects.new('camera', lens)
camera.location = CAMERA
camera.rotation_euler = (LOOK_AT - CAMERA).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(camera)
scene.camera = camera
scene.render.engine = 'CYCLES'
cycles = scene.cycles
cycles.samples = args.samples
cycles.use_adaptive_sampling = True
cycles.adaptive_threshold = 0.02
cycles.use_denoising = True
cycles.denoiser = 'OPENIMAGEDENOISE'
cycles.max_bounces = 6
cycles.sample_clamp_indirect = 3
cycles.caustics_reflective = cycles.caustics_refractive = False
scene.render.resolution_x = args.wide
scene.render.resolution_y = round(args.wide / ASPECT)
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'OPEN_EXR'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.color_depth = '16'
scene.view_settings.view_transform = 'Raw'
scene.render.use_persistent_data = True


def seen(layer):
    for name in ('room', 'front'):
        for thing in collections[name].objects:
            thing.visible_camera = name == layer


def shapes():
    """Everything the page draws, as triangles, in the page's coordinates, a list for each layer, and the plan by itself."""
    out = {'room': [], 'front': [], 'plan': [], 'planUv': []}
    for layer in ('room', 'front'):
        for thing in collections[layer].objects:
            if not thing['exported']:
                continue
            mesh = thing.data
            mesh.calc_loop_triangles()
            to = 'plan' if thing.get('part') == 'plan' else layer
            for triangle in mesh.loop_triangles:
                for loop in triangle.loops:
                    x, y, z = mesh.vertices[mesh.loops[loop].vertex_index].co
                    out[to] += [round(x, 4), round(z, 4), round(-y, 4)]
                    if to == 'plan':
                        out['planUv'] += [round(c, 4) for c in mesh.uv_layers[0].data[loop].uv]
    return out




def front_box():
    """The part of the picture that the front layer takes up, as shares of it from its lower left, with a little over."""
    bpy.context.view_layer.update()
    seen = [world_to_camera_view(scene, camera, vertex.co) for thing in collections['front'].objects for vertex in thing.data.vertices]
    xs, ys = [place.x for place in seen], [place.y for place in seen]
    return [max(0, min(xs) - 0.008), max(0, min(ys) - 0.012), min(1, max(xs) + 0.008), min(1, max(ys) + 0.012)]


if args.above or args.slant:
    # The same way up as the sheet lies, for the page to draw on it: `tall` metres of the table from the picture's foot to its top.
    kind = 'slant' if args.slant else 'above'
    above = PLACES[kind]
    blue = bpy.data.materials.new('blueprint')
    blue.use_nodes = True
    blue.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.032, 0.13, 0.35, 1)
    blue.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.85
    for thing in collections['front'].objects:
        if thing.get('part') == 'plan':
            thing.data.materials.clear()
            thing.data.materials.append(blue)
    # Round the sheet's middle, as far off whether from straight above or aslant.
    pitch = math.radians(above.get('pitch', 90))
    camera.location = Vector((*PLAN['at'], TABLE['top'])) + Matrix.Rotation(PLAN['turn'], 3, 'Z') @ Vector((0, -math.cos(pitch), math.sin(pitch))) * above['over']
    camera.rotation_euler = (math.pi / 2 - pitch, 0, PLAN['turn'])
    lens.sensor_fit = 'VERTICAL'
    lens.angle = 2 * math.atan(above['tall'] / 2 / above['over'])
    render = scene.render
    render.resolution_x, render.resolution_y = args.wide, round(args.wide / above['aspect'])
    for layer in ('room', 'front'):
        for thing in collections[layer].objects:
            thing.visible_camera = True
    for name in args.lights.split(','):
        for other, group in lamps.items():
            for lamp in group:
                lamp.hide_render = other != name
        render.filepath = os.path.join(args.folder, f'{kind}-{name}.exr')
        bpy.ops.render.render(write_still=True)
        print('made', kind, name, flush=True)
    sys.exit()

FRONT = front_box()
with open(os.path.join(args.folder, 'shapes.json'), 'w') as file:
    json.dump({'camera': [CAMERA.x, CAMERA.z, -CAMERA.y], 'lookAt': [LOOK_AT.x, LOOK_AT.z, -LOOK_AT.y], 'field': FIELD, 'aspect': ASPECT, 'frontBox': FRONT, **shapes()}, file)

for layer in args.only.split(','):
    seen(layer)
    render = scene.render
    wide = args.front_wide or args.wide if layer == 'front' else args.wide
    render.resolution_x, render.resolution_y = wide, round(wide / ASPECT)
    render.use_border = render.use_crop_to_border = layer == 'front'
    if layer == 'front':
        render.border_min_x, render.border_min_y, render.border_max_x, render.border_max_y = FRONT
    for name in args.lights.split(','):
        for other, group in lamps.items():
            for lamp in group:
                lamp.hide_render = other != name
        # The night outside is the moon's.
        for thing in ('sky', 'hill', 'full moon'):
            bpy.data.objects[thing].hide_render = name != 'moon'
        # The candle's shadows of the crew are the page's own, for they move; the others' are in the pictures.
        if args.crew:
            bpy.data.objects['crew'].hide_render = name == 'candle'
        scene.render.filepath = os.path.join(args.folder, f'{layer}-{name}.exr')
        bpy.ops.render.render(write_still=True)
        print('made', layer, name, flush=True)
