"""Draws the crew with Blender's Cycles, from the plain triangles that crewkit makes."""
import math
import os
import numpy as np
import bpy
from mathutils import Vector
from crewkit import FUR, METAL, EYE, GLOW, CLOTH, A, hexrgb, rz


def lin(c):
    c = np.asarray(c, float)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def fresh(threads=4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.cycles.diffuse_bounces = 3
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = .03
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = threads
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    return sc


MATS = {}


def material(kind, black=False):
    key = f'm{kind}{black}'
    m = bpy.data.materials.get(key)
    if m:
        return m
    m = bpy.data.materials.new(key)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    if black:
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs['Color'].default_value = (.012, .010, .014, 1)
        nt.links.new(e.outputs[0], out.inputs['Surface'])
        return m
    at = nt.nodes.new('ShaderNodeVertexColor')
    at.layer_name = 'Col'
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
    s = lambda k, v: b.inputs[k].__setattr__('default_value', v) if k in b.inputs else None
    if kind in (FUR, CLOTH):
        s('Roughness', .82), s('Specular IOR Level', .18), s('Sheen Weight', .07), s('Sheen Roughness', .5)
    elif kind == METAL:
        s('Roughness', .38), s('Metallic', .75), s('Specular IOR Level', .5)
    elif kind == EYE:
        s('Roughness', .16), s('Specular IOR Level', .4)
    elif kind == GLOW:
        s('Emission Strength', .85)
        nt.links.new(at.outputs['Color'], b.inputs['Emission Color'])
    nt.links.new(b.outputs[0], out.inputs['Surface'])
    return m


def put(f, at=(0, 0, 0), yaw=0, black=False, scale=1.0, name='crew'):
    """Puts a finished model in the scene, turned `yaw` degrees."""
    P, N = f['P'], f['N']
    n = len(P)
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.reshape(-1, 3).tolist(), [], np.arange(n * 3).reshape(-1, 3).tolist())
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    col = np.repeat(np.c_[lin(f['K']), np.ones(n)], 3, axis=0)
    ca.data.foreach_set('color', col.astype(np.float32).ravel())
    for k in range(5):
        me.materials.append(material(k, black))
    me.polygons.foreach_set('material_index', f['M'].astype(np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    me.normals_split_custom_set(N.reshape(-1, 3).tolist())
    me.update()
    o = bpy.data.objects.new(name, me)
    o.location = at
    o.rotation_euler = (0, 0, math.radians(yaw))
    o.scale = (scale,) * 3
    bpy.context.scene.collection.objects.link(o)
    return o


def plain(name, col, rough=.9, emit=0):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    b = m.node_tree.nodes.get('Principled BSDF')
    c = (*lin(hexrgb(col)), 1)
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = .1
    if emit:
        b.inputs['Emission Color'].default_value = c
        b.inputs['Emission Strength'].default_value = emit
    return m


def quad(pts, mat):
    me = bpy.data.meshes.new('q')
    me.from_pydata([tuple(p) for p in pts], [], [tuple(range(len(pts)))])
    me.materials.append(mat)
    o = bpy.data.objects.new('q', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def paper(col='#e9dfc9', wall=2.2):
    """The sheet's paper: a floor that curves up into a wall."""
    m = plain('paper', col)
    ys = [-12, wall] + [wall + 1.5 * math.sin(a) for a in np.linspace(.2, math.pi / 2, 8)] + [wall + 1.5]
    zs = [0, 0] + [1.5 - 1.5 * math.cos(a) for a in np.linspace(.2, math.pi / 2, 8)] + [14]
    v, f = [], []
    for y, z in zip(ys, zs):
        v += [(-30, y, z), (30, y, z)]
    for i in range(len(ys) - 1):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    me = bpy.data.meshes.new('paper')
    me.from_pydata(v, [], f)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(m)
    o = bpy.data.objects.new('paper', me)
    bpy.context.scene.collection.objects.link(o)


def light(kind, at, to=(0, 0, .9), power=100, col='#ffffff', size=1.0):
    l = bpy.data.lights.new('l', kind)
    l.energy = power
    l.color = tuple(lin(hexrgb(col)))
    if kind == 'AREA':
        l.size = size
    elif kind == 'SUN':
        l.angle = size
    else:
        l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def world(col, k):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (*lin(hexrgb(col)), 1)
    bg.inputs[1].default_value = k


def studio():
    world('#dfe6f2', .55)
    light('SUN', (-3, -5, 6), (0, 0, .5), 2.6, '#fff0d8', .18)
    light('SUN', (5, -2, 3), (0, 0, .8), .5, '#cfdcff', .5)
    light('SUN', (2, 6, 5), (0, 0, .8), 1.0, '#ffe2c0', .3)


def camera(at, to, mm=85, ortho=None):
    c = bpy.data.cameras.new('c')
    if ortho:
        c.type = 'ORTHO'
        c.ortho_scale = ortho
    else:
        c.lens = mm
    o = bpy.data.objects.new('c', c)
    o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def shoot(path, w, h, samples=32):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.cycles.samples = samples
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)
