"""A tavern, modelled and rendered by script in Blender (pip install bpy; no window needed).

    python art/tavern/room.py <folder> [--tavern corner] [--wide 2048] [--samples 96] [--crew crew.obj] [--only room,front] [--lights candle,fire,moon]

It writes, for each light by itself and each layer, a picture of light in linear values (EXR), and `shapes.json`: the same
things as plain triangles, for the page to lay the pictures on. `paint.py` makes the page's files from both.

What it is made of is in `kit.py`, and each tavern is a script of its own in `taverns/`.
The two layers are the `room`, and in `front` of the crew: the table, all that is on it, and the empty stool. Each is
rendered as if the other let the eye through, but not the light, so that nothing is missing behind anything.
"""
import argparse
import json
import importlib
import math
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[1:]
parser = argparse.ArgumentParser()
parser.add_argument('folder')
parser.add_argument('--wide', type=int, default=2048)
parser.add_argument('--front-wide', type=int, help='the front layer finer, as if the whole picture were so wide')
parser.add_argument('--samples', type=int, default=96)
parser.add_argument('--tavern', default='corner', help='the name of one of the scripts in taverns/')
parser.add_argument('--crew')
parser.add_argument('--only', default='room,front')
parser.add_argument('--lights', default='candle,fire,moon')
parser.add_argument('--above', action='store_true', help='only the table from straight over the plan, for the plan between the scenes')
parser.add_argument('--slant', action='store_true', help='the same, but aslant, from the viewer’s side')
args = parser.parse_args(argv)
os.makedirs(args.folder, exist_ok=True)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

tavern = importlib.import_module(f'taverns.{args.tavern}')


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
    if hasattr(tavern, 'lights'):
        tavern.lights(made, lamp, aimed)
    return made


tavern.build()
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
    counts = {}
    for layer in ('room', 'front'):
        for thing in collections[layer].objects:
            if not thing['exported']:
                continue
            mesh = thing.data
            mesh.calc_loop_triangles()
            counts[thing.name] = len(mesh.loop_triangles)
            to = 'plan' if thing.get('part') == 'plan' else layer
            for triangle in mesh.loop_triangles:
                for loop in triangle.loops:
                    x, y, z = mesh.vertices[mesh.loops[loop].vertex_index].co
                    out[to] += [round(x, 4), round(z, 4), round(-y, 4)]
                    if to == 'plan':
                        out['planUv'] += [round(c, 4) for c in mesh.uv_layers[0].data[loop].uv]
    # What to make plainer, or to leave to the picture, when the page's shapes are too many.
    print('the most triangles:', ', '.join(f'{name} {count}' for name, count in sorted(counts.items(), key=lambda one: -one[1])[:14]))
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
        # So is a lamp's own brightness that lamp's.
        for thing in bpy.data.objects:
            if thing.get('lit by'):
                thing.hide_render = thing['lit by'] != name
        # The candle's shadows of the crew are the page's own, for they move; the others' are in the pictures.
        if args.crew:
            bpy.data.objects['crew'].hide_render = name == 'candle'
        scene.render.filepath = os.path.join(args.folder, f'{layer}-{name}.exr')
        bpy.ops.render.render(write_still=True)
        print('made', layer, name, flush=True)
