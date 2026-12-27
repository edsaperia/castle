"""python export.py DIR: each animal as a .glb, one skinned mesh on a real skeleton, to show it can go into the game."""
import sys, os
from poses import MODS
from shared import *


def export(name, out):
    import bpy
    from mathutils import Vector
    reset(); mod = MODS[name]; m = mod.build(); ob = to_blender(m, m.v, name)
    ar = bpy.data.objects.new(name + '_rig', bpy.data.armatures.new('rig')); bpy.context.scene.collection.objects.link(ar)
    bpy.context.view_layer.objects.active = ar; bpy.ops.object.mode_set(mode='EDIT')
    for n, (p, h) in mod.SK.b.items():
        b = ar.data.edit_bones.new(n); b.head = Vector(h); kids = [q for q, (pp, _) in mod.SK.b.items() if pp == n]
        t = mod.SK.b[kids[0]][1] if kids else h + np.array([0, 0, .06]); b.tail = Vector(t) if np.linalg.norm(t - h) > .01 else Vector(h) + Vector((0, 0, .05))
        if p: b.parent = ar.data.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for i, w in enumerate(m.w):
        s = sum(w.values())
        for b, k in w.items():
            assert b in mod.SK.b, (name, b)
            g = ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b); g.add([i], k / s, 'REPLACE')
    ob.parent = ar; ob.modifiers.new('rig', 'ARMATURE').object = ar
    p = f'{out}/{name}.glb'; bpy.ops.export_scene.gltf(filepath=p, export_format='GLB')
    z = [v[2] for v in m.v]
    print(name, m.tris(), 'triangles', len(mod.SK.b), 'bones', max(len([1 for k in w.values() if k]) for w in m.w), 'weights at most', os.path.getsize(p) // 1024, 'KB')


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for n in MODS: export(n, sys.argv[1])
