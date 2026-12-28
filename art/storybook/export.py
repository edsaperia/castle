"""Writes a figure for the game: python export.py fox ../../src/crew/storybook/fox.glb

A standard GLB file (any viewer, and Blender's own importer, opens it): one mesh on a skeleton, its faces as shape keys
and its stitches and patches as a small picture. Its clips are numbers in a way of our own, for the game's reader only. Besides, each triangle has its own colour and how softly
it is shaded, in the mesh's `extras`, which the game's reader (src/crew/storybook/readModel.ts) uses for the look of folded felt.
"""
import io
import json
import math
import struct
import sys
import numpy as np
from PIL import Image, ImageDraw
from acting import load
from crewkit import CLOTH, FUR, hexrgb, unit, A

Q = np.array([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], float)      # to the game's axes: it faces -z, its right is +x, up is +y
F, MOVES = load(sys.argv[1])
# An outfit's file has no clips: the game takes them from the animal's own.
OUTFIT = int(sys.argv[sys.argv.index('--outfit') + 1]) if '--outfit' in sys.argv else 3
from outfits import OWN, dressed
dressed(F, OUTFIT)
CLIPS = MOVES.CLIPS
place = lambda p: (np.asarray(p, float) @ Q.T) * F.SCALE
SIZE = 512
lin = lambda c: np.where(c <= .04045, c / 12.92, ((np.clip(c, 0, None) + .055) / 1.055) ** 2.4)

# the shapes a face is made from: whole feelings, and the small things any face does
N = F.FACES['neutral']
SHAPES = {k: F.FACES[k] for k in getattr(F, 'FEELINGS', ('alert', 'sly', 'afraid', 'delighted', 'straining'))}
SHAPES['blink'] = {**N, 'up': -14, 'low': -16, 'tilt': 0, 'ltilt': 0, 'browL': 10, 'browR': -2}
GLANCE = 0
if not hasattr(F, 'FEELINGS'):      # one whose file names its own has those alone, and a blink
  # One that looks to its left as it stands has no way further to go there: its shape is how it looks to its right, turned about, and the
  # game takes no more than a little of it to the left (`eyesLeft` in performer.ts).
  GLANCE = N.get('look', (0, 0))[0]
  SHAPES['look left'] = {**N, 'look': (-GLANCE if GLANCE > .2 else GLANCE + .5, 0)}
  SHAPES['look up'] = {**N, 'look': (GLANCE, .42), 'up': 40}
  SHAPES['speak'] = {**N, 'jaw': 17, 'smile': .3, 'skew': .2}


class Full(Exception):
    pass


def told_of(c):
    """What else a clip says of itself: the face it is played with, what is seen only in it, and what is put down meanwhile, from when to when, and where."""
    return {k: c[k] for k in ('face', 'shows') if c.get(k) is not None} | ({'puts': {b: [round(t0, 3), round(t1, 3), *(round(float(v), 4) for v in (*place(at), *quat(Q @ R @ Q.T)))] for b, (t0, t1, at, R) in c['puts'].items()}} if c.get('puts') else {})


def landings(pose, pictures=96):
    """How far through a clip each foot comes down on the floor (and each front paw, of one that goes on them), for the sound of it."""
    from strip import BONES, WT, bent
    foot = [WT[:, [BONES.index(b) for b in on if b in BONES]].sum(1) > .5 for on in (('footL',), ('footR',), ('handL', 'fingL'), ('handR', 'fingR'))]
    drawn = [bent(pose(i / pictures)) for i in range(pictures)]
    down = np.array([[P[on, 2].min() * F.SCALE < .008 for on in foot] for P in drawn])
    return sorted(round(i / pictures, 3) for i in range(pictures) for k in range(4) if down[i, k] and not down[i - 1, k])


def picture(M):
    """The painted cloth, as large as it goes in the picture."""
    for size in (1, .9, .8, .7, .6, .5, .45, .4):
        try:
            return painted(M, size)
        except Full:
            pass
    raise Full


def painted(M, size):
    """Each surface that has flat shapes on it, laid out flat; white elsewhere."""
    big = 3
    im = Image.new('RGB', (SIZE * big, SIZE * big), '#ffffff')
    d = ImageDraw.Draw(im)
    where = {}
    surfs = []
    for s, *_ in M.D:
        if s not in surfs:
            surfs.append(s)
    x, y, tall = 6, 6, 0
    cols = {i: t[3] for i, t in enumerate(M.T)}
    at = {}
    for i, t in enumerate(M.T):
        at.setdefault(t[6], []).append(i)
    for s in surfs:
        R, C = s.idx.shape
        used = [q for q, *_ in ((p[1],) for p in M.D if p[0] is s)]
        lo, hi = max(0, int(np.floor(min(p[:, 1].min() for p in used)))), min(R - 1, int(np.ceil(max(p[:, 1].max() for p in used))))
        if s is not M.cape:
            r0, r1 = lo, hi
        else:
            r0, r1 = 0, R - 1
        n = C if s.closed else C - 1
        cw, ch = getattr(M, 'cape_cell', (40, 50)) if s is M.cape else (27, 34)
        cw, ch = cw * size, ch * size
        # Beside the last one if there is room, and under it if not.
        if x + n * cw + 6 > SIZE:
            x, y, tall = 6, y + tall + 14, 0
        tall = max(tall, (r1 - r0) * ch)
        if y + tall + 14 >= SIZE or x + n * cw + 6 > SIZE:
            raise Full
        where[id(s)] = (x, y, cw, ch, r0, r1, n)
        sid = M.S.index(s)
        for (r, c), cell in s.cells.items():
            if r0 <= r < r1:
                k = next(M.T[i][3] for i in at[sid] if set(M.T[i][:3]) == set(cell[0][0]))
                box = [x + c * cw, y + (r - r0) * ch, x + (c + 1) * cw, y + (r + 1 - r0) * ch]
                # A little past its edges, so that nothing of the next bleeds in.
                e = [4 if c == 0 else 0, 4 if r == r0 else 0, 4 if c == n - 1 else 0, 4 if r == r1 - 1 else 0]
                d.rectangle([(box[0] - e[0]) * big, (box[1] - e[1]) * big, (box[2] + e[2]) * big, (box[3] + e[3]) * big], fill=k)
        x += n * cw + 14
    for s, poly, col, lift, mat in M.D:
        x0, y0, cw, ch, r0, r1, n = where[id(s)]
        for shift in ((-n, 0, n) if s.closed else (0,)):
            p = [((x0 + (u + shift) * cw), y0 + (v - r0) * ch) for u, v in poly]
            if max(a for a, _ in p) < x0 - 4 or min(a for a, _ in p) > x0 + n * cw + 4:
                continue
            q = Image.new('L', im.size, 0)
            ImageDraw.Draw(q).polygon([(a * big, b * big) for a, b in p], fill=255)
            ImageDraw.Draw(q).rectangle([(x0 + n * cw + 4) * big, 0, SIZE * big, SIZE * big], fill=0)
            ImageDraw.Draw(q).rectangle([0, 0, (x0 - 4) * big, SIZE * big], fill=0)
            im.paste(Image.new('RGB', im.size, col if isinstance(col, str) else '#%02x%02x%02x' % tuple(int(v * 255) for v in col)), (0, 0), q)
    im = im.resize((SIZE, SIZE), Image.LANCZOS)
    out = io.BytesIO()
    im.quantize(64, method=Image.MEDIANCUT, dither=Image.NONE).save(out, 'PNG', optimize=True)
    return out.getvalue(), where


class Glb:
    def __init__(self):
        self.bytes, self.views, self.accs = bytearray(), [], []
        self.shared, self.at = None, 0

    def view(self, data, target=None):
        while len(self.bytes) % 4:
            self.bytes.append(0)
        if self.shared is not None and target is None:
            # A clip's numbers are all in one view, which says less in words.
            self.at = len(self.bytes) - self.views[self.shared]['byteOffset']
            self.bytes += data
            self.views[self.shared]['byteLength'] = self.at + len(data)
            return self.shared
        self.at = 0
        self.views.append({'buffer': 0, 'byteOffset': len(self.bytes), 'byteLength': len(data), **({'target': target} if target else {})})
        self.bytes += data
        return len(self.views) - 1

    def acc(self, a, kind, normalized=False, target=None, bounds=False):
        a = np.ascontiguousarray(a)
        code = {np.dtype('f4'): 5126, np.dtype('u2'): 5123, np.dtype('u1'): 5121, np.dtype('i2'): 5122}[a.dtype]
        n = a.reshape(len(a), -1)
        v = self.view(a.tobytes(), target)
        self.accs.append({'bufferView': v, **({'byteOffset': self.at} if self.at else {}), 'componentType': code, 'count': len(a), 'type': kind, **({'normalized': True} if normalized else {}),
                          **({'min': n.min(0).tolist(), 'max': n.max(0).tolist()} if bounds else {})})
        return len(self.accs) - 1

    def sparse(self, a):
        """Changes of place, most of them none: only those that are."""
        a = a.astype('f4')
        i = np.where(np.abs(a).max(1) > F.STILL)[0]
        iv, vv = self.view(i.astype('u2').tobytes()), self.view(a[i].tobytes())
        self.accs.append({'componentType': 5126, 'count': len(a), 'type': 'VEC3', 'min': a.min(0).tolist(), 'max': a.max(0).tolist(),
                          'sparse': {'count': len(i), 'indices': {'bufferView': iv, 'componentType': 5123}, 'values': {'bufferView': vv}}})
        return len(self.accs) - 1


def quat(R):
    """x, y, z, w of a turn."""
    t = np.trace(R)
    if t > 0:
        s = np.sqrt(t + 1) * 2
        q = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(R)))
        j, k = (i + 1) % 3, (i + 2) % 3
        s = np.sqrt(1 + R[i, i] - R[j, j] - R[k, k]) * 2
        q = [0, 0, 0, (R[k, j] - R[j, k]) / s]
        q[i], q[j], q[k] = s / 4, (R[j, i] + R[i, j]) / s, (R[k, i] + R[i, k]) / s
    return np.array(q) / np.linalg.norm(q)


def in_three(turns):
    """Turns as three numbers each: the largest of the four is left out, for the rest give it, and which it was is in the last bits of
    the first two. A turn and its negative are one, so the one left out is always positive."""
    out = np.zeros((len(turns), 3), 'i2')
    for i, q in enumerate(turns):
        w = int(np.abs(q).argmax())
        rest = np.delete(q * (1 if q[w] > 0 else -1), w) / np.linalg.norm(q)
        n = np.clip(np.round(rest * math.sqrt(2) * 16383), -16383, 16383).astype(int) * 2
        out[i] = n + [w & 1, w >> 1, 0]
    return out


def main(out):
    M = F.make('neutral')
    rng = np.random.default_rng(11)
    png, where = picture(M)
    bones = list(F.RIG.bones)
    g = Glb()

    # Corners on painted cloth have their own place in the picture, so a seam has two of each.
    WHITE = (SIZE - 8, SIZE - 8)
    verts, new, tris, colours, soft = {}, [], [], [], []

    def vert(i, uv=WHITE):
        k = (i, uv)
        if k not in verts:
            verts[k] = len(new)
            new.append(k)
        return verts[k]
    painted = {}
    for s in M.S:
        if id(s) in where:
            x, y, cw, ch, r0, r1, n = where[id(s)]
            for (r, c), cell in s.cells.items():
                if r0 <= r < r1:
                    for vi, uv in cell:
                        painted[tuple(vi)] = [(round(x + u * cw, 2), round(y + (v - r0) * ch, 2)) for u, v in uv]
    for a, b, c, col, mat, sf, sid in M.T:
        k = hexrgb(col) if isinstance(col, str) else col
        uv = painted.get((a, b, c))
        if uv:
            k = np.ones(3) * .955
        if mat in (FUR, CLOTH):
            k = k * (1 + rng.uniform(-.045, .045)) + (0 if uv else rng.uniform(-.008, .008, 3))
        tris.append([vert(i, uv[j]) if uv else vert(i) for j, i in enumerate((a, b, c))])
        colours.append(np.clip(k, 0, 1))
        soft.append(sf)
    old = np.array([i for i, _ in new])
    P = place(M.V)[old]
    T, K = np.array(tris), np.array(colours)
    vc, vk = np.zeros_like(P), np.zeros(len(P))
    for j in range(3):
        np.add.at(vc, T[:, j], lin(K)), np.add.at(vk, T[:, j], 1)
    vc /= vk[:, None]
    J, W = np.zeros((len(P), 4), 'u1'), np.zeros((len(P), 4))
    for i, o in enumerate(old):
        w = sorted(M.W[o].items(), key=lambda x: -x[1])[:4]
        for j, (b, v) in enumerate(w):
            J[i, j], W[i, j] = bones.index(b), v
    W /= W.sum(1, keepdims=True)
    W8 = np.round(W * 255)
    W8[:, 0] += 255 - W8.sum(1)
    attrs = {
        'POSITION': g.acc(P.astype('f4'), 'VEC3', target=34962, bounds=True),
        'TEXCOORD_0': g.acc((np.array([uv for _, uv in new]) / SIZE).astype('f4'), 'VEC2', target=34962),
        'COLOR_0': g.acc(np.c_[np.round(vc * 255), np.full(len(P), 255)].astype('u1'), 'VEC4', True, 34962),
        'JOINTS_0': g.acc(J, 'VEC4', target=34962), 'WEIGHTS_0': g.acc(W8.astype('u1'), 'VEC4', True, 34962)}
    indices = g.acc(T.astype('u2').reshape(-1), 'SCALAR', target=34963)
    faces = g.acc(np.c_[np.round(K * 255), np.round(np.array(soft) * 255)].astype('u1'), 'VEC4', True)
    targets = []
    base = place(M.V)
    for name, face in SHAPES.items():
        v = F.make(face, folds=M.folded)
        assert [t[:3] for t in v.T] == [t[:3] for t in M.T], name
        about = -1 if name == 'look left' and GLANCE > .2 else 1
        targets.append({'POSITION': g.sparse(about * (place(v.V) - base)[old])})

    nodes = []
    for b in bones:
        par = F.RIG.bones[b][0]
        at = place(F.RIG.at(b)) - (place(F.RIG.at(par)) if par else 0)
        kids = [bones.index(c) for c in bones if F.RIG.bones[c][0] == b]
        nodes.append({'name': b, 'translation': [round(float(v), 5) for v in at], **({'children': kids} if kids else {})})
    nodes.append({'name': sys.argv[1].title(), 'mesh': 0, 'skin': 0})
    ibm = np.tile(np.eye(4), (len(bones), 1, 1))
    ibm[:, :3, 3] = -np.array([place(F.RIG.at(b)) for b in bones])
    inverse = g.acc(ibm.transpose(0, 2, 1).astype('f4'), 'MAT4')

    # The clips are written as numbers and not as glTF's own animations, whose words were two fifths of the file. For each track,
    # one bone's turns or its moves in one clip: the bone (and 32768 if it is its moves), how many keys it has, and where they
    # begin. Its keys are evenly spread over the clip, and one alone stands for all of it.
    about, told, tracks, turns, moves = {}, {}, [], [], []
    for name, c in (CLIPS if OUTFIT == OWN else {}).items():
        n = c['frames'] + 1
        R, move = {b: [] for b in bones}, []
        for i in range(n):
            t = i / (n - 1)
            p = c['pose'](t % 1 if c['loops'] else t)
            p = getattr(p, 'p', p)
            S = p.solve()
            for b in bones:
                par = F.RIG.bones[b][0]
                own = S[b][0] if par is None or b in F.HANGS else S[par][0].T @ S[b][0]
                R[b].append(quat(Q @ own @ Q.T))
            move.append(place(S['root'][1]) - place(F.RIG.at('root')))
        first = len(tracks)

        def fewest(vals, near):
            """The fewest even keys that a straight line between them does not leave by more than `near`."""
            for k in (12, 8, 6, 4, 3, 2):
                if (n - 1) % k:
                    continue
                x = np.arange(n)
                line = np.stack([np.interp(x, x[::k], vals[::k, j]) for j in range(vals.shape[1])], 1)
                if np.abs(line - vals).max() < near:
                    return k
            return 1

        def add(bone, vals, isMove, still, rest, near=.0008):
            if still and np.abs(vals[0] - rest).max() < max(1e-3, 0 if isMove else near * .4):
                return
            vals = vals[:1] if still else vals[::fewest(vals, near)]
            data = vals.astype('f4') if isMove else in_three(vals)
            into = moves if isMove else turns
            # What stands still is often the same from clip to clip: a paw held shut is told once.
            key = (isMove, data.tobytes())
            if key not in told:
                told[key] = len(into)
                into.extend(data)
            tracks.append((bone + 32768 * isMove, len(data), told[key]))
        for i, b in enumerate(bones):
            q = np.array(R[b])
            for k in range(1, n):        # the short way round
                if q[k] @ q[k - 1] < 0:
                    q[k] *= -1
            # What trails need not be as exact as what holds on.
            near = (F.NEAR if b in F.TRAILS or b.startswith('ear') else .0022) * c['near']
            add(i, q, False, np.abs(q - q[0]).max() < near * .36, np.array([0, 0, 0, 1.]), near)
        move = np.array(move)
        add(0, move + np.array(nodes[0]['translation']), True, np.abs(move - move[0]).max() < 1e-4, np.array(nodes[0]['translation']))
        # Half a metre from its place is away from it, as beyond a sill: nothing can be blended with that.
        away = [bool(np.linalg.norm(move[i]) > .5) for i in (0, -1)]
        about[name] = {'tracks': len(tracks) - first, 'seconds': round(c['seconds'], 4), 'loops': c['loops'], **({'goes': round(c['goes'], 4)} if c['goes'] else {}), **({'lands': landings(c['pose'])} if name in ('walk', 'run', 'creep') else {}),
                       **({'marks': c['marks']} if c['marks'] else {}), **told_of(c), **({'isAway': away} if any(away) else {})}
    assert len(turns) < 65536 and len(moves) < 65536
    told = [g.view(np.array(x, kind).tobytes()) for x, kind in ((tracks, 'u2'), (turns, 'i2'), (moves, 'f4'))] if about else None

    g.shared = None
    image = g.view(png)
    skull = max(p[2] for p, w in zip(M.V, M.W) if set(w) == {'head'} and abs(p[0]) < .05)
    FACE_OF = {'neutral': N, **SHAPES}
    ear = {k: [round(float(v), 1) for v in FACE_OF[k].get('ear', (0, 0, 0))[:2]] + ([round(float(FACE_OF[k]['flop'] - F.FLOP), 1)] if 'flop' in FACE_OF[k] else []) for k in ('neutral', *list(SHAPES)[:5])}
    doc = {
        'asset': {'version': '2.0', 'generator': 'art/storybook/export.py'},
        'scene': 0, 'scenes': [{'nodes': [0, len(bones)]}], 'nodes': nodes,
        'meshes': [{'name': sys.argv[1].title(), 'primitives': [{'attributes': attrs, 'indices': indices, 'material': 0, 'targets': targets, 'extras': {'faces': faces}}],
                    'weights': [0] * len(targets), 'extras': {'targetNames': list(SHAPES)}}],
        'materials': [{'name': sys.argv[1].title(), 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .85}}],
        'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
        'images': [{'bufferView': image, 'mimeType': 'image/png'}],
        'skins': [{'joints': list(range(len(bones))), 'skeleton': 0, 'inverseBindMatrices': inverse}],
        'extras': {**({'clips': about, 'tracks': told[0], 'turns': told[1], 'inThree': True, 'moves': told[2]} if about else {}), 'hangs': list(F.HANGS), 'ears': ear, 'trails': {b: [s, round(u, 3), round(x, 3)] for b, (s, u, x) in F.TRAILS.items()}, 'crownAt': [round(float(v), 4) for v in place((0, 0, skull))], 'backAt': [round(float(v), 4) for v in place((0, .16, F.RIG.at('chest')[2] + .12))],
                   # Where one that goes on all fours has what it carries: in its mouth.
                   **({'mouthAt': [round(float(v), 4) for v in place(F.MOUTH_AT)]} if hasattr(F, 'MOUTH_AT') else {})},
        'accessors': g.accs, 'bufferViews': g.views, 'buffers': [{'byteLength': 0}],
    }
    while len(g.bytes) % 4:
        g.bytes.append(0)
    doc['buffers'][0]['byteLength'] = len(g.bytes)
    j = json.dumps(doc, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    body = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(g.bytes)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(g.bytes), 0x004E4942) + bytes(g.bytes)
    open(out, 'wb').write(body)
    print(f'{len(T)} triangles, {len(P)} corners, {len(bones)} bones, {len(targets)} face shapes, {len(about)} clips, picture {len(png) // 1024} KB, words {len(j) // 1024} KB, in all {len(body) / 1000:.0f} KB')


if __name__ == '__main__':
    main(sys.argv[2])
