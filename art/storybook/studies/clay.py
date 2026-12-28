"""Clay in Blender: soft lumps melted together, ears, wings that fold round as a cloak, eyes; and a picture of them. Faces -y, z up, metres."""
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector as V, Matrix, Euler
A = lambda *p: np.array(p, float)
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, col, rough=.75, emit=False, coat=0.):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    return m
CLAY = lambda: mat('clay', (.40, .385, .37))
WINGC = lambda: mat('wing', (.31, .295, .285), .6)
DARK = lambda: mat('dark', (.012, .009, .008), .06, coat=1.)
HORN = lambda: mat('horn', (.62, .60, .56), .4)
NOSE = lambda: mat('nose', (.10, .09, .088), .3)
def link(me, name, m, smooth=True):
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.clear(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = smooth
    return o
def ball(c, r, rot=(0, 0, 0), seg=56):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    r = (r,) * 3 if np.isscalar(r) else r
    M = Matrix.Translation(V(c)) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*r, 1))
    bm.transform(M); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); return me
def tube(P, R, n=12, tip=True):
    """A smooth limb through P, as thick as R there."""
    P = [V(p) for p in P]; K = 5; Q, S = [], []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(K + (i == len(P) - 2)):
            t = k / K; Q.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); S.append(R[i] * (1 - t) + R[i + 1] * t)
    bm = bmesh.new(); rows = []; up = V((.13, .2, 1)).normalized()
    for i, q in enumerate(Q):
        d = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); x = d.cross(up)
        x = (x if x.length > .1 else d.cross(V((1, 0, 0)))).normalized(); up = x.cross(d).normalized()
        rows.append([bm.verts.new(q + (x * math.cos(a) + up * math.sin(a)) * S[i]) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); return me
def melt(parts, name, m=None, vox=.0065, smooth=9, amount=.5):
    """Lumps made one, and their joins rubbed smooth."""
    bm = bmesh.new()
    for p in parts: bm.from_mesh(p)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(me, name, m or CLAY())
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = vox; r.use_smooth_shade = True
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = amount; s.iterations = smooth
    return o
def sheet(P, name, m, thick=.006, sub=2):
    """A sheet through a grid of places, with a thickness."""
    P = np.array(P); R, C = P.shape[:2]; me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in P.reshape(-1, 3)], [], [(r * C + c, r * C + c + 1, (r + 1) * C + c + 1, (r + 1) * C + c) for r in range(R - 1) for c in range(C - 1)])
    o = link(me, name, m); s = o.modifiers.new('k', 'SOLIDIFY'); s.thickness = thick; s.offset = 0
    if sub: q = o.modifiers.new('q', 'SUBSURF'); q.levels = q.render_levels = sub
    return o
def lock(p, d, long, wide, rnd):
    p, d = V(p), V(d); L = d.length * long * rnd.uniform(.8, 1.2); d = d.normalized(); w = wide * rnd.uniform(.85, 1.2)
    side = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * .10
    return tube([p - d * L * .7, p, p + (d + side) * L * .5 + V((0, 0, -.05 * L)), p + (d + side * 1.6) * L + V((0, 0, -.16 * L))], [w * .9, w, w * .74, w * .10], 9)
def fur(core, spots, name='fur', long=.06, wide=.03, seed=3, vox=.0055, smooth=3, m=None):
    """Fur in clay: locks melted into the lump that they grow on, so that only their ends stand clear."""
    rnd = random.Random(seed)
    return melt(list(core) + [lock(p, d, long, wide, rnd) for p, d in spots], name, m, vox, smooth, .5)
def ear(sd, base, tip, wide, cup=.5, face=(0, -1, 0), prof=None, ribs=0, name='ear', bend=(0, 0, 0), thick=.011, tragus=0.):
    """A hollow leaf from base to tip. prof: how wide it is along itself."""
    base, tip = V(base), V(tip); d = tip - base; L = d.length; d.normalize(); f = V(face); f = (f - d * f.dot(d)).normalized(); s = d.cross(f)
    prof = prof or [(0, .42), (.15, .74), (.4, 1), (.62, .97), (.82, .68), (.94, .34), (1, .03)]
    T, C, P = np.linspace(0, 1, 16), np.linspace(-1, 1, 11), []
    for t in T:
        w = np.interp(t, *zip(*prof)) * wide; row = []
        for c in C:
            deep = cup * w * (1 - c * c) * (1.25 - .7 * t)
            rib = .0035 * math.cos(t * ribs * 2 * math.pi) * (1 - c * c) if ribs else 0
            row.append(tuple(base + d * (L * t) + s * (w * c) - f * (deep + rib) + V(bend) * t * t))
        P.append(row)
    o = sheet(P, name, CLAY(), thick)
    if tragus:
        q = base + d * L * .06 + f * .006
        sheet([[tuple(q + d * tragus * t + s * w * c * .13 * tragus + f * .004) for c in (-1, 0, 1)] for t, w in ((0, 1), (.4, .95), (.75, .6), (1, .1))], 'tragus', CLAY(), .007)
    return o
def eye(c, r, look, lid=.0, tilt=0., low=0., iris=None, lidk=1.10, pupil=.62):
    """A round eye that looks along `look`; lid: how far it is shut from above (0..1); tilt: its slant, in degrees; low: from below."""
    look = V(look).normalized(); link(ball(c, r, seg=40), 'eye', DARK())
    q = look.to_track_quat('-Y', 'Z').to_matrix().to_4x4(); c = V(c)
    if iris:
        for k, (m, a) in enumerate(((mat('iris', iris, .25, coat=1.), 58), (DARK(), 58 * pupil))):
            bm = bmesh.new(); rr = r * (1.012 + .012 * k); rows = [[bm.verts.new((rr * math.sin(math.radians(b)) * math.cos(t), -rr * math.cos(math.radians(b)), rr * math.sin(math.radians(b)) * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)] for b in np.linspace(1, a, 8)]
            for x, y in zip(rows, rows[1:]):
                for i in range(40): bm.faces.new((x[i], x[(i + 1) % 40], y[(i + 1) % 40], y[i]))
            bm.faces.new(rows[0]); bm.transform(Matrix.Translation(c) @ q); me = bpy.data.meshes.new('i'); bm.to_mesh(me); bm.free(); link(me, 'iris', m)
    def shell(a0, a1, sgn):
        # A piece of a larger ball, from behind over the top to its edge, which is level and not straight.
        P = []
        for b in np.linspace(a0, a1, 9):
            P.append([(lambda x, e: tuple(c + q @ Matrix.Rotation(math.radians(tilt), 4, 'Y') @ V((r * lidk * math.sin(x), -r * lidk * math.cos(x) * math.cos(e), sgn * r * lidk * math.cos(x) * math.sin(e)))))(math.radians(x), math.radians(b)) for x in np.linspace(-88, 88, 13)])
        sheet(P, 'lid', CLAY(), r * .10, 1)
    if lid: shell(150, 90 - 150 * lid, 1)
    if low: shell(130, 90 - 110 * low, -1)
def cloak(prof, z0, z1, sd, front=8, ribs=(.10, .33, .56, .78, .97), wrist=(.90, .10), cy=0., hem=.055, dip=.10, over=0., thumb=.05, elbow=True, name='wing', finger=.0085, fold=0., open_=0., tail=0., lean=0., big=1.):
    """One wing folded round him: from the middle of his back to his front, on fingers that come from the wrist, its hem hollowed between them. prof: (z, across, deep)."""
    Z = [p[0] for p in prof][::-1]; X = [p[1] for p in prof][::-1]; Y = [p[2] for p in prof][::-1]
    def at(u, v, out=0.):
        g = math.radians(180 - (180 - front - open_ * max(0, v - .25) ** 1.4) * u); z = z0 + (z1 - z0) * v - tail * (1 - u) ** 1.5 * max(0, v) ** 2; x, y = np.interp(z, Z, X) + out + over * u, np.interp(z, Z, Y) + out + over * u
        return A(sd * math.sin(g) * x, -math.cos(g) * y + cy + lean * (z0 - z), z)
    wu, wv = wrist; n = 34; ends = list(ribs)
    def rib_u(e, v): return wu + (e - wu) * min(1, max(0, (v - wv) / (1 - wv))) ** .8 if v > wv else wu + (e - wu) * 0
    P = []
    for v in np.linspace(0, 1, 26):
        row = []
        for u in np.linspace(0, 1, n):
            # Between two fingers it is slack, and its hem is cut up.
            us = [0.] + [rib_u(e, v) for e in ends] + [1.]; dd = 0
            for a, b in zip(us, us[1:]):
                if a <= u <= b and b - a > .03: dd = math.sin(math.pi * (u - a) / (b - a)) * min(1, (b - a) / .2)
            up = 0
            es = [0.] + ends + [1.]
            for a, b in zip(es, es[1:]):
                if a <= u <= b and b - a > .03: up = math.sin(math.pi * (u - a) / (b - a)) * min(1, (b - a) / .2)
            row.append(at(u, v - (hem * up / abs(z1 - z0)) * v ** 3, -dip * .16 * dd * min(1, v * 1.5)))
        P.append(row)
    sheet(P, name, WINGC(), .006, 1)
    bones = [tube([at(wu + (rib_u(e, v) - wu), v, .004) for v in np.linspace(wv, .995, 7)], [finger * 1.25] + [finger * (1 - .09 * i) for i in range(1, 7)], 8) for e in ends]
    # His arm along the top of it: from the shoulder over to the wrist.
    bones.append(tube([at(.42, .03, -.004), at(.58, .045, .006), at(.76, .06, .010), at(wu, wv, .008)], [.020 * big, .024 * big, .021 * big, .022 * big], 10)); bones.append(ball(at(wu, wv, .010), .025 * big))
    melt(bones, 'fingers', WINGC(), .004, 4)
    w = at(wu, wv, .024); u = A(-sd * .25, -.45, .9); link(tube([w - u * .02, w + u * thumb * .45, w + u * thumb * .85 + A(0, -.012, 0), w + u * thumb + A(0, -.034, -.006)], [.012 * big, .010 * big, .007 * big, .0012], 9), 'thumb', HORN())
    return at
def foot(c, sd, d=(0, -1, 0), long=.055, m=None, k=1.):
    c, d = V(c), V(d).normalized(); s = d.cross(V((0, 0, 1))) if abs(d.z) < .9 else V((1, 0, 0)); parts = [ball(c, (.026 * k, .030 * k, .020 * k))]
    for i in (-1.1, -.37, .37, 1.1):
        w = (d + s * i * .42).normalized(); e = c + w * long; parts.append(tube([c + w * .01, c + w * long * .6 + V((0, 0, .008)), e], [.011 * k, .0095 * k, .008 * k], 8))
        link(tube([e - w * .006, e + w * .012 * k + V((0, 0, .002)), e + w * .024 * k + V((0, 0, -.012 * k))], [.0062 * k, .005 * k, .0008], 7), 'claw', HORN())
    melt(parts, 'foot', m or WINGC(), .004, 3)
def shot(path, at=(0, 0, .5), turn=0., size=(480, 600), wide=1.35, black=False, samples=40, high=.06):
    """A picture straight on, from `turn` degrees round, `wide` metres high, or its outline."""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1 if black else samples; sc.cycles.use_denoising = not black; sc.cycles.device = 'CPU'
    sc.render.threads_mode = 'FIXED'; sc.render.threads = 3; sc.render.resolution_x, sc.render.resolution_y = size; sc.view_settings.view_transform = 'Standard'
    for o in list(sc.collection.objects):
        if o.name.startswith('rig_'): bpy.data.objects.remove(o)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = wide * max(1, size[0] / size[1]); co = bpy.data.objects.new('rig_c', cam); sc.collection.objects.link(co); sc.camera = co
    a = math.radians(turn); d = V((math.sin(a), -math.cos(a), high)).normalized(); co.location = V(at) + d * 6; co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (1, 1, 1, 1) if black else (.62, .60, .56, 1); bg.inputs[1].default_value = 1 if black else .55
    sc.view_layers[0].material_override = None
    if black:
        k = bpy.data.materials.get('black') or bpy.data.materials.new('black'); k.use_nodes = True; nt = k.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (0, 0, 0, 1); nt.links.new(e.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0]); sc.view_layers[0].material_override = k
    else:
        for ang, up, en, s, col in ((-45, 1.0, 3.2, .35, (1, .95, .88)), (60, .35, .9, .9, (.85, .9, 1)), (170, .8, 2.2, .3, (1, .93, .84))):
            L = bpy.data.lights.new('l', 'SUN'); L.energy = en; L.angle = s; L.color = col; lo = bpy.data.objects.new('rig_l', L); sc.collection.objects.link(lo)
            b = a + math.radians(ang); lo.rotation_euler = (-V((math.sin(b), -math.cos(b), up))).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
