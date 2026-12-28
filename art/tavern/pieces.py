"""The four carved pawns that stand on the plan between two scenes, and the four paws that draw on it, each with its own
pencil: cut out of the crew's own model files, and rendered by themselves as the camera of the slanted table sees them. And
what else is on it: a guard's pawn, a key that is handed on, and a coil of string for a rope let down.

    python art/tavern/pieces.py <folder> [--samples 64] [--only fox,mouse] [--out src/heist/scenes/pictures]

It writes one picture with all of them on it, `pieces.webp`, and `src/heist/scenes/pieces.json`, which says where each is on
it. Lengths are metres of the table; x is to the right, y goes away from the viewer and z is up.
"""
import argparse
import json
import math
import os
import sys

import bpy
import bmesh  # after bpy, which brings it
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument('folder')
parser.add_argument('--samples', type=int, default=64)
parser.add_argument('--only', default='fox,mouse,bat,dachshund')
parser.add_argument('--parts', default='pawn,paw,thing')
parser.add_argument('--made', action='store_true', help='only puts together what has been rendered before')
parser.add_argument('--out')
args = parser.parse_args(sys.argv[1:])
os.makedirs(args.folder, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '../../src')
with open(os.path.join(SRC, 'tavern/places.json')) as file:
    SLANT = json.load(file)['slant']

# Each one's pencil and the ring round its pawn: src/heist/scenes/words.ts has the same four.
INKS = {'fox': 0xff9d52, 'mouse': 0xffd75e, 'bat': 0xc9a2ff, 'dachshund': 0xff8272}
# Where each arm comes from, by its seat at the table: the way it points on the sheet, how steeply down, its roll, and how large it is.
ARMS = {
    'fox': dict(way=(1, -0.32), down=0.5, roll=0, size=1.0),
    'mouse': dict(way=(0.62, -0.8), down=0.55, roll=0, size=1.15),
    'dachshund': dict(way=(-1, -0.3), down=0.5, roll=0, size=1.15),
    'bat': dict(way=(-0.6, -0.8), down=0.75, roll=0, size=1.05),
}
PAWN_HIGH = 0.1
# On the picture: a pawn's cell and a paw's, in pixels, and what each shows of the table, in metres across.
PAWN = dict(wide=208, high=240, across=0.13)
# An arm from the table's side is long across the picture, and one from beyond the table is long up it.
SIDE, FAR = dict(wide=704, high=392, across=0.88), dict(wide=368, high=592, across=0.46)
CELLS = {'fox': SIDE, 'dachshund': SIDE, 'mouse': FAR, 'bat': FAR}
AT = {'fox': (0, 0), 'dachshund': (0, 392), 'mouse': (704, 0), 'bat': (1072, 0)}

# What lies or stands on the sheet besides, in the corner of the picture that the pawns leave: its cell, what it shows of the
# table in metres across, where on the picture it goes, and where the place it is put at is in it, as shares from the lower left.
THINGS = {
    'guard': dict(PAWN, at=(832, 784), foot=(0.5, 0.2)),
    'key': dict(wide=200, high=120, across=0.125, at=(1040, 784), foot=(0.5, 0.5)),
    'coil': dict(wide=200, high=120, across=0.125, at=(1040, 904), foot=(0.5, 0.45)),
}


def linear(colour, dim=1.0):
    channels = [((colour >> shift) & 255) / 255 for shift in (16, 8, 0)]
    return [dim * (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in channels] + [1]


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    world = bpy.data.worlds.new('dark')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.34, 0.36, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    scene.world = world

    def light(kind, at, power, colour, size):
        lamp = bpy.data.lights.new(kind, 'AREA')
        lamp.energy, lamp.color, lamp.size = power, colour, size
        thing = bpy.data.objects.new(kind, lamp)
        thing.location = at
        thing.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(thing)
    # The candle beyond the sheet's top, and the fire off to the right.
    light('candle', (0.12, 0.46, 0.62), 5.2, (1, 0.72, 0.42), 0.06)
    light('fire', (0.9, -0.9, 0.7), 9, (1, 0.62, 0.38), 0.5)
    # The sheet, only for what shadow falls on it.
    bpy.ops.mesh.primitive_plane_add(size=6)
    sheet = bpy.context.object
    sheet.is_shadow_catcher = True
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    pitch = math.radians(SLANT['pitch'])
    camera.location = (0, -SLANT['over'] * math.cos(pitch), SLANT['over'] * math.sin(pitch))
    camera.rotation_euler = (math.pi / 2 - pitch, 0, 0)
    return scene, camera


def cut(name, keep):
    """The part of one of the crew that hangs on some of its bones, as a mesh of its own that nothing moves."""
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f'crew/storybook/{name}.glb'))
    body = next(thing for thing in bpy.context.selected_objects if thing.type == 'MESH')
    groups = {group.index for group in body.vertex_groups if group.name in keep}
    inside = {v.index for v in body.data.vertices if sum(g.weight for g in v.groups if g.group in groups) > 0.5}
    mesh = body.data.copy()
    for group in list(bpy.context.scene.collection.objects):
        if group.type == 'ARMATURE':
            bpy.data.objects.remove(group)
    bpy.data.objects.remove(body)
    form = bmesh.new()
    form.from_mesh(mesh)
    bmesh.ops.delete(form, geom=[v for v in form.verts if v.index not in inside], context='VERTS')
    form.to_mesh(mesh)
    form.free()
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def parts_of(mesh):
    """The pieces it is made of that hang together, each as the numbers of its corners."""
    own = list(range(len(mesh.vertices)))

    def root(i):
        while own[i] != i:
            own[i] = own[own[i]]
            i = own[i]
        return i
    for edge in mesh.edges:
        own[root(edge.vertices[0])] = root(edge.vertices[1])
    # What is at one place is one corner, however many colours meet there.
    at = {}
    for v in mesh.vertices:
        k = tuple(round(c, 4) for c in v.co)
        own[root(v.index)] = root(at.setdefault(k, v.index))
    parts = {}
    for v in mesh.vertices:
        parts.setdefault(root(v.index), []).append(v.index)
    return list(parts.values())


def hood_of(mesh):
    """The corners of a hood: the largest piece about the middle of the head, which its ears are not."""
    def size(part):
        c = np.array([mesh.vertices[i].co for i in part])
        return 0 if abs(c[:, 0].mean()) > 0.02 else float(np.prod(np.ptp(c, 0)))
    return set(max(parts_of(mesh), key=size))


def add(name, vertices, faces, material, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material)
    for face in mesh.polygons:
        face.use_smooth = smooth
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def turned(name, profile, material, sides=20):
    """What a lathe makes of a profile of (radius, height)."""
    vertices = [(r * math.cos(2 * math.pi * k / sides), r * math.sin(2 * math.pi * k / sides), z) for r, z in profile for k in range(sides)]
    faces = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(len(profile) - 1) for k in range(sides)]
    faces += [tuple(range(sides))[::-1], tuple((len(profile) - 1) * sides + k for k in range(sides))]
    return add(name, vertices, faces, material)


def paint(name, colour, rough=0.6):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = colour
    shader.inputs['Roughness'].default_value = rough
    return material


def wood(is_stained=False):
    """Limewood, a little darker along its grain and in what the knife left."""
    material = paint('wood', (0.5, 0.29, 0.13, 1), 0.55)
    nodes, links = material.node_tree.nodes, material.node_tree.links
    place, squeeze, grain, ramp = (nodes.new(kind) for kind in ('ShaderNodeNewGeometry', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB'))
    squeeze.inputs['Scale'].default_value = (62, 62, 7)
    grain.inputs['Detail'].default_value = 3
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.32, (0.4, 0.215, 0.085, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.66, (0.64, 0.4, 0.185, 1)
    links.new(place.outputs['Position'], squeeze.inputs['Vector'])
    links.new(squeeze.outputs['Vector'], grain.inputs['Vector'])
    links.new(grain.outputs['Fac'], ramp.inputs['Fac'])
    # Stained where its own coat is dark, so that its eyes, its nose and its markings are seen.
    coat, both = nodes.new('ShaderNodeAttribute'), nodes.new('ShaderNodeMix')
    coat.attribute_name = 'stain'
    both.data_type, both.blend_type = 'RGBA', 'MULTIPLY'
    both.inputs['Factor'].default_value = 1 if is_stained else 0
    links.new(ramp.outputs['Color'], both.inputs['A'])
    links.new(coat.outputs['Color'], both.inputs['B'])
    # And a coat of its own colour on what it is known by, worn enough for the grain to show.
    paints, over = nodes.new('ShaderNodeAttribute'), nodes.new('ShaderNodeMix')
    paints.attribute_name, over.data_type = 'coat', 'RGBA'
    worn = nodes.new('ShaderNodeMath')
    worn.operation, worn.inputs[1].default_value = 'MULTIPLY', 0.78 if is_stained else 0
    links.new(paints.outputs['Alpha'], worn.inputs[0])
    links.new(worn.outputs[0], over.inputs['Factor'])
    links.new(both.outputs['Result'], over.inputs['A'])
    links.new(paints.outputs['Color'], over.inputs['B'])
    links.new(over.outputs['Result'], nodes['Principled BSDF'].inputs['Base Color'])
    return material


# What each pawn has painted in its own colour: the whole of its hood; and the dachshund, who has none, her ears, by how far a
# place is to a side, from 0 to 1, and how high up.
EARS = lambda aside, high: aside > 0.56 and high < 0.86


def stain(mesh, name):
    """How dark each corner of a mesh is, from its own colours and its picture, as a colour to multiply the wood by."""
    picture = next((node.image for node in mesh.materials[0].node_tree.nodes if node.type == 'TEX_IMAGE'), None)
    pixels = np.array(picture.pixels[:]).reshape(picture.size[1], picture.size[0], 4)[..., :3] if picture else None
    own, uv = mesh.color_attributes[0], mesh.uv_layers[0].data
    made, coat = (mesh.color_attributes.new(kind, 'FLOAT_COLOR', 'CORNER') for kind in ('stain', 'coat'))
    ink = linear(INKS[name])
    heights = [v.co.z for v in mesh.vertices]
    low, tall = min(heights), max(heights) - min(heights)
    hood = hood_of(mesh) if name != 'dachshund' else None
    wide = max(abs(v.co.x) for v in mesh.vertices)
    for polygon in mesh.polygons:
        for loop in polygon.loop_indices:
            colour = np.array(own.data[loop if own.domain == 'CORNER' else mesh.loops[loop].vertex_index].color[:3])
            if pixels is not None:
                u, v = uv[loop].uv
                colour = colour * pixels[min(pixels.shape[0] - 1, int(v % 1 * pixels.shape[0])), min(pixels.shape[1] - 1, int(u % 1 * pixels.shape[1]))]
            light = float(np.clip(colour @ np.array([0.3, 0.55, 0.15]), 0, 1)) ** 0.45
            shade = 0.16 + 1.15 * light
            made.data[loop].color = (shade, shade * (0.9 + 0.1 * light), shade * (0.8 + 0.2 * light), 1)
        middle = sum((mesh.vertices[v].co for v in polygon.vertices), Vector()) / len(polygon.vertices)
        is_on = all(v in hood for v in polygon.vertices) if hood else EARS(abs(middle.x) / wide, (middle.z - low) / tall)
        for loop in polygon.loop_indices:
            coat.data[loop].color = (*[c * (0.55 + 0.6 * light) for c in ink[:3]], 1 if is_on else 0)



def pawn(name):
    ink = paint('ink', linear(INKS[name], 0.85), 0.45)
    lime, face_wood = wood(), wood(True)
    # His hood is on a bone of its own.
    head = cut(name, {'head', 'hood', 'earL', 'earR', 'tipL', 'tipR'})
    stain(head.data, name)
    # Carved: the same cuts as the crew have themselves, all of one wood.
    form = bmesh.new()
    form.from_mesh(head.data)
    bmesh.ops.remove_doubles(form, verts=form.verts, dist=0.002)
    mesh = bpy.data.meshes.new('top')
    form.to_mesh(mesh)
    form.free()
    bpy.data.objects.remove(head)
    corners = [v.co for v in mesh.vertices]
    low, high = min(c.z for c in corners), max(c.z for c in corners)
    middle = Vector((0, (min(c.y for c in corners) + max(c.y for c in corners)) / 2, 0))
    # All as high as each other, on the same foot; the crew's own faces are towards -y or +y as their files have them.
    size = PAWN_HIGH * {'bat': 0.8}.get(name, 0.68) / (high - low)
    for corner in mesh.vertices:
        corner.co = (Vector((corner.co.x, corner.co.y, corner.co.z)) - middle - Vector((0, 0, low))) * size
    mesh.materials.clear()
    mesh.materials.append(face_wood)
    for face in mesh.polygons:
        face.material_index = 0
        face.use_smooth = False
    top = bpy.data.objects.new('top', mesh)
    bpy.context.scene.collection.objects.link(top)
    top.location = (0, 0, PAWN_HIGH * 0.3)
    # Turned a little from the viewer, so that the muzzle shows.
    # It looks up at whoever is over the table.
    top.rotation_euler = (TIPPED, 0, FACES + math.radians({'fox': 32, 'mouse': -28, 'bat': -24, 'dachshund': -42}[name]))
    s = PAWN_HIGH
    turned('foot', [(0.27 * s, 0), (0.3 * s, 0.03 * s), (0.29 * s, 0.09 * s), (0.2 * s, 0.13 * s), (0.13 * s, 0.2 * s), (0.12 * s, 0.27 * s), (0.17 * s, 0.31 * s), (0.17 * s, 0.35 * s), (0.08 * s, 0.4 * s)], lime)
    turned('ring', [(0.295 * s, 0.035 * s), (0.312 * s, 0.045 * s), (0.312 * s, 0.085 * s), (0.292 * s, 0.095 * s)], ink)


def paw(name):
    how = ARMS[name]
    arm = cut(name, {'armR', 'foreR', 'handR', 'fingR'})
    # No plate nor torn edge about the shoulder, or it would go on as a sleeve.
    tops = [v.co.z for v in arm.data.vertices]
    clear = max(tops) - 0.45 * (max(tops) - min(tops))
    gone = {i for part in parts_of(arm.data) if min(arm.data.vertices[i].co.z for i in part) > clear for i in part}
    form = bmesh.new()
    form.from_mesh(arm.data)
    bmesh.ops.delete(form, geom=[v for v in form.verts if v.index in gone], context='VERTS')
    form.to_mesh(arm.data)
    form.free()
    corners = [v.co.copy() for v in arm.data.vertices]
    # Out of the shoulder's end, a sleeve long enough to go off the picture.
    lowest, highest = min(corners, key=lambda c: c.z), max(corners, key=lambda c: c.z)
    hand = sum((c for c in corners if c.z < lowest.z + 0.07), Vector()) / len([c for c in corners if c.z < lowest.z + 0.07])
    elbow = sum((c for c in corners if c.z > highest.z - 0.09), Vector()) / len([c for c in corners if c.z > highest.z - 0.09])
    along = (hand - elbow).normalized()
    form = bmesh.new()
    form.from_mesh(arm.data)
    bmesh.ops.remove_doubles(form, verts=form.verts, dist=0.0015)
    rim = [edge for edge in form.edges if edge.is_boundary and sum((v.co for v in edge.verts), Vector()).z / 2 > highest.z - min(0.12, 0.2 * (highest.z - lowest.z))]
    grown = bmesh.ops.extrude_edge_only(form, edges=rim)['geom']
    for vertex in [one for one in grown if isinstance(one, bmesh.types.BMVert)]:
        vertex.co = elbow + (vertex.co - elbow) * 1.25 - along * 2
    form.to_mesh(arm.data)
    form.free()
    # Pointed along its way over the sheet and down to it.
    way = Vector((how['way'][0], how['way'][1], 0)).normalized()
    ahead = (way * math.cos(how['down']) - Vector((0, 0, math.sin(how['down'])))).normalized()
    turn = Matrix.Rotation(how['roll'], 4, ahead) @ along.rotation_difference(ahead).to_matrix().to_4x4()
    grip = max((c for c in corners), key=lambda c: c.dot(along))
    size = 0.74 * how['size']
    # The pencil's point is on the sheet at the middle; the paw holds it a third of the way up.
    lean = (-way * 0.62 + Vector((0, 0, 0.78))).normalized()
    held = lean * 0.068
    arm.matrix_world = Matrix.Translation(held) @ Matrix.Scale(size, 4) @ turn @ Matrix.Translation(-(hand * 0.45 + grip * 0.55))
    ink, lime, lead = paint('ink', linear(INKS[name], 0.9), 0.4), paint('lime', (0.62, 0.4, 0.2, 1)), paint('lead', linear(INKS[name], 0.6))
    stick = lean.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for part, profile, material in (('lead', [(0.0004, 0), (0.0016, 0.006)], lead), ('cone', [(0.0016, 0.006), (0.0058, 0.021)], lime), ('stick', [(0.0058, 0.021), (0.0058, 0.16)], ink)):
        turned(part, profile, material, 6).matrix_world = stick


def tube(name, path, radius, material, sides=8, is_closed=False):
    """A wire along a path."""
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', radius, sides // 4
    line = curve.splines.new('POLY')
    line.points.add(len(path) - 1)
    for point, place in zip(line.points, path):
        point.co = (*place, 1)
    line.use_cyclic_u = is_closed
    curve.materials.append(material)
    thing = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(thing)
    return thing


def box(low, high, material):
    corners = [(x, y, z) for x in (low[0], high[0]) for y in (low[1], high[1]) for z in (low[2], high[2])]
    return add('box', corners, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], material)


def metal(name, colour, rough):
    material = paint(name, colour, rough)
    material.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.75
    return material


def guard():
    """Nobody's in particular: a plain knob of a head under a tall comb of a helmet, in dark wood."""
    s = PAWN_HIGH
    dark, steel = paint('dark', (0.1, 0.055, 0.035, 1), 0.5), metal('steel', (0.33, 0.35, 0.4, 1), 0.36)
    turned('foot', [(0.27 * s, 0), (0.3 * s, 0.03 * s), (0.29 * s, 0.09 * s), (0.2 * s, 0.13 * s), (0.13 * s, 0.2 * s), (0.12 * s, 0.3 * s), (0.2 * s, 0.35 * s), (0.2 * s, 0.38 * s), (0.1 * s, 0.42 * s)], dark)
    turned('ring', [(0.295 * s, 0.035 * s), (0.312 * s, 0.045 * s), (0.312 * s, 0.085 * s), (0.292 * s, 0.095 * s)], steel)
    turned('head', [(0.1 * s, 0.4 * s), (0.19 * s, 0.47 * s), (0.22 * s, 0.58 * s), (0.2 * s, 0.76 * s)], dark)
    turned('bowl', [(0.235 * s, 0.7 * s), (0.225 * s, 0.82 * s), (0.17 * s, 0.93 * s), (0.08 * s, s)], steel)
    # Its brim, up at the front and at the back; and the comb over the top.
    rounds = [(2 * math.pi * k / 24) for k in range(24)]
    rim = lambda r, up: [(r * 0.86 * math.cos(a) * s, r * 1.25 * math.sin(a) * s, (0.69 + up * abs(math.sin(a)) ** 3) * s) for a in rounds]
    turn = Matrix.Rotation(math.radians(38), 4, 'Z')
    add('brim', rim(0.22, 0) + rim(0.35, 0.17), [(k, (k + 1) % 24, 24 + (k + 1) % 24, 24 + k) for k in range(24)], steel).matrix_world = turn
    arch = [math.pi * k / 12 for k in range(13)]
    side = lambda x, r: [(x * s, -r * 1.02 * math.cos(a) * s, (0.79 + r * 1.3 * math.sin(a)) * s) for a in arch]
    comb = side(-0.022, 0.24) + side(0.022, 0.24)
    add('comb', comb, [tuple(range(13)), tuple(range(25, 12, -1))] + [(k, k + 13, k + 14, k + 1) for k in range(12)], steel).matrix_world = turn


def key():
    """An old one, of brass, lying across the sheet with its bit to the right."""
    brass = metal('brass', (0.78, 0.5, 0.14, 1), 0.3)
    r, z = 0.0032, 0.004
    parts = [tube('shank', [(-0.018, 0, z), (0.043, 0, z)], r, brass), turned('stop', [(0.0052, -0.002), (0.006, 0), (0.0052, 0.002)], brass, 12), turned('collar', [(0.0045, -0.0015), (0.0055, 0), (0.0045, 0.0015)], brass, 12)]
    parts[1].matrix_world, parts[2].matrix_world = (Matrix.Translation((x, 0, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') for x in (-0.017, 0.022))
    # A bow of three rings.
    for x, y in ((-0.025, 0.0095), (-0.025, -0.0095), (-0.037, 0)):
        parts.append(tube('bow', [(x + 0.0082 * math.cos(a), y + 0.0082 * math.sin(a), z) for a in (2 * math.pi * k / 24 for k in range(24))], 0.0024, brass, is_closed=True))
    for low, high in (((0.028, -0.017, 0.002), (0.0325, 0, 0.006)), ((0.036, -0.017, 0.002), (0.0405, 0, 0.006)), ((0.028, -0.0095, 0.002), (0.0405, 0, 0.006))):
        parts.append(box(low, high, brass))
    for part in parts:
        part.matrix_world = Matrix.Rotation(math.radians(-24), 4, 'Z') @ part.matrix_world


def coil():
    """String, wound loosely, its end going off to be drawn by the page."""
    hemp = paint('hemp', (0.62, 0.45, 0.24, 1), 0.9)
    path = []
    for k in range(150):
        a, turn = k * 0.21, k * 0.21 / (2 * math.pi)
        r = 0.0175 + 0.0035 * math.sin(turn * 2.4) + 0.001 * math.sin(a * 3)
        path.append((r * math.cos(a) * 1.12, r * math.sin(a), 0.0022 + 0.0024 * turn * (0.75 + 0.25 * math.sin(a * 0.7))))
    tube('string', path, 0.0019, hemp)


# They look away from the viewer as their files have them.
FACES, TIPPED = math.pi, math.radians(26)


def foot_of(kind, name):
    """Where the place it stands on, or points at, is in its cell, as shares from the lower left."""
    if kind == 'thing':
        return THINGS[name]['foot']
    return (0.5, 0.2) if kind == 'pawn' else {'fox': (0.94, 0.14), 'mouse': (0.84, 0.1), 'dachshund': (0.06, 0.14), 'bat': (0.16, 0.1)}[name]


def cell_of(kind, name):
    return {'pawn': lambda: PAWN, 'paw': lambda: CELLS[name], 'thing': lambda: THINGS[name]}[kind]()


def picture(kind, name):
    scene, camera = start()
    cell, foot = cell_of(kind, name), foot_of(kind, name)
    {'guard': guard, 'key': key, 'coil': coil}[name]() if kind == 'thing' else (pawn if kind == 'pawn' else paw)(name)
    # A window of the slanted camera, with the place on the sheet at a set point in it.
    lens = camera.data
    lens.sensor_fit, lens.sensor_width = 'HORIZONTAL', 36
    lens.lens = 36 * SLANT['over'] / cell['across']
    lens.shift_x, lens.shift_y = 0.5 - foot[0], (0.5 - foot[1]) * cell['high'] / cell['wide']
    scene.render.resolution_x, scene.render.resolution_y = cell['wide'] * 2, cell['high'] * 2
    scene.render.filepath = os.path.join(args.folder, f'{kind}-{name}.png')
    bpy.ops.render.render(write_still=True)
    print('made', kind, name, flush=True)


def faded(drawn):
    """The shadow let go before the edges of its cell: under the point, and at the sides low down, where no arm is."""
    pixels = np.asarray(drawn).astype(float)
    high, wide = pixels.shape[:2]
    down, across = np.mgrid[0:high, 0:wide]
    edge = lambda far, over: np.clip(far / over, 0, 1) ** 2 * (3 - 2 * np.clip(far / over, 0, 1))
    side = edge(np.minimum(across, wide - 1 - across), wide * 0.3)
    low = edge(down - high * 0.5, high * 0.2)
    # What is all but black is shadow, and lighter than Blender has it.
    shade = np.clip(1 - pixels[..., :3].max(-1) / 24, 0, 1)
    pixels[..., 3] *= 1 - shade * (1 - 0.72 * edge(high - 1 - down, high * 0.2) * (1 - low * (1 - side)))
    return Image.fromarray(np.clip(pixels, 0, 255).astype(np.uint8), 'RGBA')


for kind in args.parts.split(',') if not args.made else []:
    for name in THINGS if kind == 'thing' else args.only.split(','):
        picture(kind, name)

if args.out:
    # All on one picture: the paws, and the pawns in a row under them.
    sheet = Image.new('RGBA', (SIDE['wide'] + 2 * FAR['wide'], 2 * SIDE['high'] + PAWN['high']))
    places = {'wide': sheet.width, 'high': sheet.height, 'pawn': {}, 'paw': {}, 'thing': {}}
    every = [one for i, name in enumerate(INKS) for one in (('paw', name, AT[name]), ('pawn', name, (i * PAWN['wide'], 2 * SIDE['high'])))]
    for kind, name, at in every + [('thing', name, thing['at']) for name, thing in THINGS.items()]:
        cell = cell_of(kind, name)
        drawn = Image.open(os.path.join(args.folder, f'{kind}-{name}.png')).convert('RGBA').resize((cell['wide'], cell['high']), Image.LANCZOS)
        # What lies flat has little shadow, and that within its cell.
        sheet.paste(drawn if name in ('key', 'coil') else faded(drawn), at)
        places[kind][name] = {'at': at, 'size': [cell['wide'], cell['high']], 'across': cell['across'], 'foot': [round(foot_of(kind, name)[0] * cell['wide']), round((1 - foot_of(kind, name)[1]) * cell['high'])]}
    sheet.save(os.path.join(args.out, 'pieces.webp'), quality=82, method=6)
    with open(os.path.join(SRC, 'heist/scenes/pieces.json'), 'w') as file:
        json.dump(places, file, indent=2)
        file.write('\n')
    print(f"pieces.webp: {os.path.getsize(os.path.join(args.out, 'pieces.webp')) / 1024:.1f} kB")
