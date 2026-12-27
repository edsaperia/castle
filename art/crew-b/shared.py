"""Shared parts for the crew (design B, "Bold shapes"): a small polygon modelling kit, one head
topology that all four animals share, eyes with real lids, a skeleton with two-bone IK, and rendering.

Authoring coordinates are metres as (x, f, z): x to the character's left, f forward, z up.
Every facet is placed by hand from named points; nothing is remeshed or decimated.
Rotations are (pitch, tilt, turn) in degrees about the model's own axes:
pitch + nods forward, tilt + leans to the character's left, turn + turns to the character's left.
"""
import math, os, random
import numpy as np
from shapely.geometry import Polygon, box
from shapely.affinity import scale as sh_scale, translate as sh_translate

# --------------------------------------------------------------------------- colour
PALETTE = {
    # shared by the guild
    'ink': '#23263a', 'ink2': '#343955', 'bone': '#f3e7cf', 'brass': '#e0a63a', 'steel': '#b9c2cc',
    'black': '#14131c', 'white': '#fffaf0', 'stone': '#d9d2c4', 'stone2': '#c6bdac', 'stone3': '#e6e0d3', 'earth': '#6d4c38', 'earth2': '#855f45', 'door': '#7a4b2e', 'door2': '#64391f', 'flame': '#ffd257', 'rope': '#cdb58a',
    'mouth': '#5a1f2b', 'tongue': '#e2707a', 'teeth': '#fff6e2',
    'wood': '#8a5a37', 'strap': '#6b3f2c', 'strap2': '#8d5638',
    # fox
    'fox': '#e8682a', 'fox2': '#c94d1c', 'cream': '#fbe9cf', 'teal': '#1c7f86', 'teal3': '#166872', 'teal2': '#0f4f5b', 'gold': '#ffc93c',
    # mouse
    'mouse': '#a79a97', 'mouse2': '#857876', 'mousel': '#ded2c8', 'pink': '#f0a08f', 'mustard': '#f0b323', 'mustard2': '#b8791a',
    # bat
    'crown': '#ffe39a', 'bat': '#66527a', 'bat2': '#43364c', 'batl': '#94799e', 'violet': '#8d4fc4', 'violet2': '#5b2f8a', 'lilac': '#c58be0', 'lilac2': '#b277d2', 'amber': '#ffb52e',
    # dachshund
    'dog': '#4a2c26', 'dog2': '#35201f', 'tan': '#d98a45', 'grey': '#e9d9c4', 'red': '#c23a34', 'red2': '#8a2430', 'hazel': '#8a4b22',
}
KIND = {'brass': 'metal', 'crown': 'metal', 'steel': 'metal', 'black': 'dark', 'white': 'glow', 'gold': 'eye', 'amber': 'eye', 'flame': 'flame'}


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def P(p):
    return np.array([p[0], -p[1], p[2]], float)


def unit(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else v


# --------------------------------------------------------------------------- mesh
class Mesh:
    def __init__(self):
        self.v, self.w, self.f, self.c = [], [], [], []

    def vert(self, p, w):
        """p in authoring coordinates."""
        self.v.append(P(p)); self.w.append(w if isinstance(w, dict) else {w: 1.0}); return len(self.v) - 1

    def raw(self, p, w):
        self.v.append(np.array(p, float)); self.w.append(w if isinstance(w, dict) else {w: 1.0}); return len(self.v) - 1

    def face(self, idx, col):
        idx = [i for k, i in enumerate(idx) if i != idx[k - 1]]
        if len(idx) >= 3 and col:
            self.f.append(tuple(idx)); self.c.append(col)

    def tris(self):
        return sum(len(f) - 2 for f in self.f)

    def mirror(self, fn, *a, keep='LR', **k):
        """Run a builder for the left side, then add its mirror image with L bones renamed to R."""
        v0, f0 = len(self.v), len(self.f)
        fn(self, *a, **k)
        v1, f1 = len(self.v), len(self.f)
        for i in range(v0, v1):
            p = self.v[i].copy(); p[0] *= -1
            self.v.append(p)
            self.w.append({(b[:-1] + 'R' if b.endswith('L') else b): w for b, w in self.w[i].items()})
        for i in range(f0, f1):
            self.f.append(tuple(reversed([j + v1 - v0 for j in self.f[i]]))); self.c.append(self.c[i])
        if keep == 'R':
            del self.f[f0:f1]; del self.c[f0:f1]
        elif keep == 'L':
            del self.f[f1:]; del self.c[f1:]

    def loft(self, loops, col, closed=True):
        """Join loops (lists of vertex ids, same length) with quads. col: name or fn(row, seg)."""
        n = len(loops[0])
        for r in range(len(loops) - 1):
            for s in range(n if closed else n - 1):
                c = col(r, s) if callable(col) else col
                a, b = loops[r], loops[r + 1]
                t = (s + 1) % n
                self.face((a[s], a[t], b[t], b[s]), c)

    def ring(self, c, U, V, ru, rv, n, w, phase=0.0, power=1.0):
        ids = []
        for k in range(n):
            a = phase + 2 * math.pi * k / n
            cu, sv = math.cos(a), math.sin(a)
            if power != 1:
                cu = math.copysign(abs(cu) ** power, cu); sv = math.copysign(abs(sv) ** power, sv)
            ids.append(self.raw(c + U * ru * cu + V * rv * sv, w))
        return ids

    def tube(self, path, radii, n, col, w, ref=(0, 1, 0), start=None, cap0=False, cap1=True, phase=None, power=1.0):
        """Loft along a path. radii: number or (along ref, across). w: one per ring. start: an existing loop to grow from."""
        pts = [P(p) for p in path]
        ref = P(ref)
        loops = []
        if not isinstance(w, (list, tuple)):
            w = [w] * len(pts)
        phase = math.pi / n if phase is None else phase
        for i, c in enumerate(pts):
            d = unit((pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]))
            U = ref - d * ref.dot(d)
            U = unit(U) if np.linalg.norm(U) > 1e-4 else unit(np.cross(d, [1, 0, 0]))
            V = np.cross(d, U)
            r = radii[i]
            ru, rv = r if isinstance(r, tuple) else (r, r)
            if ru < 1e-4:
                loops.append([self.raw(c, w[i])] * n)
            else:
                loops.append(self.ring(c, U, V, ru, rv, n, w[i], phase, power))
        if start:
            s = start; best = None
            q = [self.v[i] for i in loops[0]]
            for rev in (0, 1):
                t = s[::-1] if rev else s
                for k in range(n):
                    tt = t[k:] + t[:k]
                    d = sum(np.linalg.norm(self.v[tt[j]] - q[j]) for j in range(n))
                    if best is None or d < best[0]:
                        best = (d, tt)
            loops.insert(0, list(best[1]))
        self.loft(loops, col)
        ce = (lambda r: col(r, 0)) if callable(col) else (lambda r: col)
        if cap0:
            self.face(loops[0][::-1], ce(0))
        if cap1 and loops[-1][0] != loops[-1][1]:
            self.face(loops[-1], ce(len(loops) - 2))
        return loops

    def sheet(self, grid, out, inn, thick, weights, trim=None, closed=False, quilt=False):
        """Cloth: grid[v][u] of points, hung from v=0. Two faces with a real edge. out/inn: name or fn(v, u)."""
        G = np.array([[P(p) for p in row] for row in grid])
        nv, nu = G.shape[:2]
        N = np.zeros_like(G)
        for i in range(nv):
            for j in range(nu):
                a = G[min(i + 1, nv - 1), j] - G[max(i - 1, 0), j]
                if closed:
                    b = G[i, (j + 1) % nu] - G[i, j - 1]
                else:
                    b = G[i, min(j + 1, nu - 1)] - G[i, max(j - 1, 0)]
                N[i, j] = unit(np.cross(a, b))
        A = [[self.raw(G[i, j], weights(i, j)) for j in range(nu)] for i in range(nv)]
        B = [[self.raw(G[i, j] - N[i, j] * thick, weights(i, j)) for j in range(nu)] for i in range(nv)]
        fo = out if callable(out) else (lambda i, j: out)
        fi = inn if callable(inn) else (lambda i, j: inn)
        for i in range(nv - 1):
            for j in range(nu if closed else nu - 1):
                k = (j + 1) % nu
                if quilt and 0 < i < nv - 2:        # split between the low corners, so each high one tops a diamond
                    q = (A[i][j], A[i + 1][j], A[i + 1][k], A[i][k])
                    for t3 in (((0, 1, 3), (1, 2, 3)) if (i + j) % 2 else ((0, 1, 2), (0, 2, 3))):
                        self.face(tuple(q[z] for z in t3), fo(i, j))
                        r = (B[i][j], B[i + 1][j], B[i + 1][k], B[i][k]); self.face(tuple(r[z] for z in t3[::-1]), fi(i, j))
                    continue
                else:
                    self.face((A[i][j], A[i + 1][j], A[i + 1][k], A[i][k]), fo(i, j))
                self.face((B[i][j], B[i][k], B[i + 1][k], B[i + 1][j]), fi(i, j))
        t = trim or (out if isinstance(out, str) else fo(nv - 2, 0))
        for j in range(nu if closed else nu - 1):
            k = (j + 1) % nu
            self.face((A[-1][j], B[-1][j], B[-1][k], A[-1][k]), t)
            self.face((A[0][j], A[0][k], B[0][k], B[0][j]), t)
        if not closed:
            for i in range(nv - 1):
                self.face((A[i][0], B[i][0], B[i + 1][0], A[i + 1][0]), t)
                self.face((A[i][-1], A[i + 1][-1], B[i + 1][-1], B[i][-1]), t)
        return A, B

    def prism(self, poly, C, U, V, N, d0, d1, col, w, side=None):
        """A flat shape (2D points in U, V) extruded from d0 to d1 along N. All frames in Blender axes."""
        a = [self.raw(C + U * u + V * v + N * d0, w) for u, v in poly]
        b = [self.raw(C + U * u + V * v + N * d1, w) for u, v in poly]
        self.face(b, col); self.face(a[::-1], side or col)
        for i in range(len(poly)):
            j = (i + 1) % len(poly)
            self.face((a[i], a[j], b[j], b[i]), side or col)

    def box(self, c, s, col, w, R=None):
        C = P(c); R = np.eye(3) if R is None else R
        x, y, z = s
        self.prism([(-x, -z), (x, -z), (x, z), (-x, z)], C, R @ np.array([1., 0, 0]), R @ np.array([0., 0, 1]), R @ np.array([0., -1, 0]), -y, y, col, w)

    def blob(self, loops_pts, col, w):
        """Free loft of explicit rings of authoring points; single-point rings close it."""
        n = max(len(l) for l in loops_pts)
        loops = []
        for l in loops_pts:
            if len(l) == 1:
                loops.append([self.vert(l[0], w)] * n)
            else:
                loops.append([self.vert(p, w) for p in l])
        self.loft(loops, col)
        return loops


# --------------------------------------------------------------------------- head: one topology for four animals
def head(m, p, col, S=1.0, bone='head', origin=(0, 0, 0), jaw=0., smile=0., teeth=False, smirk=None):
    """p: named half-points (x, f, z). col: names for the regions top, side, cheek, muzzle, back, chin, socket.
    One closed skin with a mouth cut; the jaw hangs on its own bone and turns by `jaw` degrees."""
    O = np.array(origin, float)
    p = {k: np.array(v, float) for k, v in p.items()}
    # expressions pull the mouth's corner and the cheek with it
    sR = smile if smirk is None else smirk       # `smirk`: the right corner's own smile
    mc0, ue0 = p['mc'], p['ue']
    for k, q in (('', smile), ('_R', sR)):
        p['mc' + k] = mc0 + np.array([.012 * abs(q), -.012 * q, .026 * q])
        p['ue' + k] = ue0 + np.array([.004, .0, .014]) * max(q, 0)
    f0 = len(m.f)
    ids = {}

    def V(name, mir=False):
        q = p.get(name + '_R', p[name]) if mir else p[name]
        key = (name, mir and q[0] > 1e-6)
        if key not in ids:
            x = q * S + O
            if key[1]:
                x = x * np.array([-1, 1, 1])
            ids[key] = m.vert(x, bone)
        return ids[key]

    def F(names, c):
        m.face([V(n) for n in names], c)
        m.face([V(n, True) for n in names][::-1], c)

    top, side, cheek, muz, back = col['top'], col['side'], col['cheek'], col['muzzle'], col['back']
    F(('nt', 'mt', 'mb', 'br'), col.get('bridge', top))
    F(('br', 'mb', 'ei', 'st'), col.get('bridge', top))
    F(('st', 'ei', 'bi', 'fh'), col.get('blaze', top))
    F(('fh', 'bi', 'bo'), top)
    F(('fh', 'bo', 'sk', 'cr'), top)
    F(('cr', 'sk', 'sb', 'bk'), back)
    F(('ei', 'eo', 'bo', 'bi'), col.get('socket', side))
    F(('ei', 'ue', 'eo'), col.get('socket2', col.get('socket', side)))
    F(('mt', 'ml', 'lm', 'mb'), col.get('tip', muz))
    F(('mb', 'lm', 'mc', 'ue'), muz)
    F(('mb', 'ue', 'ei'), col.get('tear', muz))
    F(('ue', 'mc', 'cl'), cheek)
    F(('ue', 'cl', 'ck'), cheek)
    F(('ue', 'ck', 'eo'), col.get('cheek2', cheek))
    F(('eo', 'ck', 'sk', 'bo'), side)
    F(('ck', 'cl', 'sb'), col.get('ruffback', cheek))
    F(('ck', 'sb', 'sk'), back)
    F(('cl', 'jb', 'nb', 'sb'), back)
    F(('bk', 'sb', 'nb'), back)
    F(('nt', 'mt', 'ml', 'nl'), col.get('tip', muz))
    F(('mc', 'jb', 'cl'), cheek)
    # roof of the mouth
    p['r1'] = np.array([0, p['lm'][1], p['lm'][2] + .012]); p['r2'] = np.array([0, p['mc'][1] - .01, p['lm'][2] + .012])
    F(('nl', 'ml', 'lm', 'r1'), 'mouth'); F(('r1', 'lm', 'mc', 'r2'), 'mouth'); F(('r2', 'mc', 'jb'), 'mouth')
    F(('jb', 'nb'), None)
    # jaw
    hinge = np.array([0, p['mc'][1] - .03, p['mc'][2]])
    a = math.radians(jaw)
    in_ = .86
    ml, lm, mc, jb = p['ml'], p['lm'], p['mc'], p['jb']
    d = p.get('jawd', np.array([0, 0, .035]))[2]
    j = {'jt': (0, p['nl'][1] - .02, ml[2] - .004), 'js': (ml[0] * in_, ml[1] - .015, ml[2] - .004), 'jm': (lm[0] * in_, lm[1], lm[2] - .004),
         'jc': (mc[0] * .93, mc[1], mc[2] - .006), 'kt': (0, p['nl'][1] - .035, ml[2] - d * .8), 'ks': (ml[0] * .6, ml[1] - .03, ml[2] - d * .8),
         'km': (lm[0] * .62, lm[1] - .01, lm[2] - d), 'kc': (mc[0] * .72, mc[1] - .03, mc[2] - d), 'k0': (0, lm[1] - .01, lm[2] - d * 1.12),
         'k1': (0, mc[1] - .03, mc[2] - d * 1.2), 't1': (0, lm[1], lm[2] - .012), 't2': (0, mc[1], mc[2] - .008)}
    for k, q in j.items():
        q = np.array(q, float)
        r = q - hinge
        if k in ('jc', 'kc', 'k1', 't2'):
            aa = a * .55
        else:
            aa = a
        p[k] = hinge + np.array([r[0], r[1] * math.cos(aa) + r[2] * math.sin(aa), r[2] * math.cos(aa) - r[1] * math.sin(aa)])
    p['kj'] = jb * np.array([.9, 1, 1])
    chin = col['chin']
    F(('jt', 'js', 'jm', 't1'), 'tongue' if jaw > 4 else 'mouth'); F(('t1', 'jm', 'jc', 't2'), 'mouth')
    F(('jt', 'js', 'ks', 'kt'), chin); F(('js', 'jm', 'km', 'ks'), chin); F(('jm', 'jc', 'kc', 'km'), chin)
    F(('kt', 'ks', 'km', 'k0'), chin); F(('k0', 'km', 'kc', 'k1'), chin); F(('k1', 'kc', 'jb', 'nb'), chin); F(('jc', 'mc', 'jb', 'kc'), chin)
    m.skin_faces = m.f[f0:]
    # the lip line: a dark strip from under the nose to past the corner, so a smile reads from far off
    for s in (1, -1):
        out = np.array([1, .25, 0])
        path = [p['nl'] + np.array([0, .003, 0]), p['ml'] + out * .002, p['lm'] + out * .003, (p['mc'] if s > 0 else p['mc_R']) + out * .003,
                (p['mc'] if s > 0 else p['mc_R']) + np.array([.03, -.028, .012 + .034 * (smile if s > 0 else sR)]) + out * .003]
        wd = [.004, .006, .007, .008, .001]
        ids2 = []
        for q, h in zip(path, wd):
            q1 = (q + np.array([0, 0, h * .9])) * S + O; q2 = (q - np.array([0, 0, h * .5])) * S + O
            for qq in (q1, q2):
                qq[0] *= s
            ids2.append((m.vert(q1, bone), m.vert(q2, bone)))
        for (a1, a2), (b1, b2) in zip(ids2, ids2[1:]):
            m.face((a1, b1, b2, a2), 'black')
    if teeth:   # clenched: a cream band behind the lips with dark gaps
        for s in (1, -1):
            pts = [np.array([0, ml[1] - .004, 0]), ml, lm, mc]
            for i in range(3):
                for k in range(2):
                    q0 = pts[i] + (pts[i + 1] - pts[i]) * (k / 2 + .06); q1 = pts[i] + (pts[i + 1] - pts[i]) * (k / 2 + .46)
                    zt = lambda f: ml[2] + (mc[2] - ml[2]) * max(0, min(1, (ml[1] - f) / (ml[1] - mc[1])))
                    dn = lambda f: -math.sin(a) * (f - hinge[1])
                    fv = []
                    for q, zz in ((q0, 0), (q1, 0), (q1, 1), (q0, 1)):
                        z = zt(q[1]) + (.004 if not zz else dn(q[1]) - .002)
                        fv.append(m.vert(np.array([q[0] * s * .97, q[1] - .003, z]) * np.array([S, S, S]) + O, bone))
                    m.face(fv, 'teeth')
    return {k: v * S + O for k, v in p.items()}


def nose(m, at, s, col='black', bone='head'):
    """A cut gem: wide on top, a point below."""
    x, f, z = at; a, b, c = s
    F = [(-a, .2 * b, 0), (-a * .55, 0, c * .55), (a * .55, 0, c * .55), (a, .2 * b, 0), (a * .35, .1 * b, -c * .6), (-a * .35, .1 * b, -c * .6)]
    front = [m.vert((x + u * .72, f + b + v * .3, z + w * .72), bone) for u, v, w in F]
    back = [m.vert((x + u, f - b * .9, z + w), bone) for u, v, w in F]
    m.face(front, col)
    m.loft([back, front], col)


# --------------------------------------------------------------------------- eyes and brows
EXPR0 = dict(lid=.2, tilt=.0, low=.0, smile_eye=.0, pupil=1., gaze=(0, 0), brow=0., btilt=0., jaw=0., smile=.15, teeth=False, tall=1., browR=None, smirk=None)


def eye(m, side, C, N, up, outline, size, e, cols, dome=.012, bone='head', pupil_r=(.4, .55), liner=1.16, liner_col='ink',
        lid_col='ink', low_col=None, slit=False, brow=None, shine=True):
    """An eye on a facet. Drawn as real layered geometry: liner, ball, iris, pupil, shine, lower lid, upper lid, brow.
    outline: unit polygon (u outward from the nose, v up). `side` 1 left, -1 right. C, N, up in authoring axes (left side)."""
    C, N, up = P(C), unit(P(N)), P(up)
    V = unit(up - N * up.dot(N)); U = unit(np.cross(V, N))
    if U[0] < 0:
        U = -U
    if side < 0:
        f = np.array([-1, 1, 1]); C, N, U, V = C * f, N * f, U * f, V * f
    w, h = size; h = h * e['tall']

    def put(u, v, off):
        r = min(1.3, u * u + v * v)
        return C + U * u * w + V * v * h + N * (dome * (1 - .8 * r) + off)

    def fill(poly, off, col):
        if poly.is_empty:
            return
        for g in getattr(poly, 'geoms', [poly]):
            if g.geom_type != 'Polygon' or g.area < 1e-3:
                continue
            m.face([m.raw(put(u, v, off), bone) for u, v in list(g.exterior.coords)[:-1]], col)

    O = Polygon(outline)
    fill(sh_scale(O, liner, liner * 1.04, origin=(0, 0)), -.004, liner_col)
    fill(O, .0, cols['ball'])
    gx, gy = e['gaze'][0] * side, e['gaze'][1]
    pr = (pupil_r[0] * e['pupil'], pupil_r[1] * e['pupil'])
    circ = lambda r, k=10, ph=.0: Polygon([(r[0] * math.cos(ph + 2 * math.pi * i / k), r[1] * math.sin(ph + 2 * math.pi * i / k)) for i in range(k)])
    if 'iris' in cols:
        ir = cols.get('iris_r', (pupil_r[0] * 1.6, pupil_r[1] * 1.6))
        fill(sh_translate(circ(ir, 12), gx, gy).intersection(O), .0012, cols['iris'])
    pu = Polygon([(0, -pr[1]), (pr[0], -pr[1] * .25), (pr[0], pr[1] * .25), (0, pr[1]), (-pr[0], pr[1] * .25), (-pr[0], -pr[1] * .25)]) if slit else circ(pr)
    fill(sh_translate(pu, gx, gy).intersection(O), .0024, 'black')
    if shine:
        q = Polygon([(-.13, 0), (0, -.17), (.13, 0), (0, .17)])
        fill(sh_translate(sh_scale(q, 1.25 * min(1, .35 + .65 * e['pupil']), 1.25 * min(1, .35 + .65 * e['pupil'])), gx - .12 * side * 1 + .0, gy + .3 * pr[1] / .5).intersection(O), .0036, 'white')
    big = 3.
    # lower lid: rises; with smile_eye it arches into a chevron
    lo = -1.05 + 1.0 * e['low']
    if e['low'] > .02 or e['smile_eye'] > 0:
        k = e['smile_eye']
        L = Polygon([(-big, -big), (big, -big), (big, lo - k * 1.6), (.35, lo + k * .45), (-.35, lo + k * .45), (-big, lo - k * 1.6)])
        fill(L.intersection(sh_scale(O, 1.06, 1.06, origin=(0, 0))), .006, low_col or lid_col)
    t = e['tilt']
    y = 1.02 - 1.95 * e['lid']
    UL = Polygon([(-big, big), (big, big), (big, y + t * big), (-big, y - t * big)])
    Ob = sh_scale(O, 1.1, 1.1, origin=(0, 0))
    fill(UL.intersection(Ob), .009, lid_col)
    # lash edge: a dark bar along the lid's edge
    bar = Polygon([(-big, y - t * big + .13), (big, y + t * big + .13), (big, y + t * big - .04), (-big, y - t * big - .04)])
    fill(bar.intersection(Ob), .0105, 'black')
    if brow:
        bw, bh, bz, bcol = brow['len'], brow['thick'], brow['off'], brow['col']
        lift = e['brow'] if side > 0 or e['browR'] is None else e['browR']
        a = math.radians(e['btilt'] + brow.get('rest', 0)); cy = bz + lift * brow.get('gain', .5) + .45 * (e['tall'] - 1); h = h / e['tall']
        pts = [(-bw, -bh * .55), (-bw * .9, bh * .5), (-bw * .1, bh), (bw, bh * .15), (bw * .2, -bh * .35)]
        cu = brow.get('u', 0)
        pts = [(cu + (x * w * math.cos(a) - yy * h * math.sin(a)) / w, cy + (x * w * math.sin(a) + yy * h * math.cos(a)) / h) for x, yy in pts]
        # laid on the skin itself, so it never floats off the brow
        def on_skin(u, v):
            q = C + U * u * w + V * v * h
            t = min([x for x in hit(m, q + N * .25, -N) if x < .40], default=0)
            return q + N * (.25 - t if t else -.01)
        pts2 = []
        for i, q in enumerate(pts):             # more corners, so it can bend
            r = pts[(i + 1) % len(pts)]; pts2 += [q, ((q[0] + r[0]) / 2, (q[1] + r[1]) / 2)]
        S0 = [on_skin(u, v) for u, v in pts2]
        c = on_skin(sum(u for u, _ in pts) / 5, sum(v for _, v in pts) / 5)
        th = brow.get('lift', .012)
        A = [m.raw(q + N * th * .6, bone) for q in S0]; B = [m.raw(q - N * .02, bone) for q in S0]; mid = m.raw(c + N * th * 1.5, bone)
        for i in range(len(A)):
            m.face((A[i], A[(i + 1) % len(A)], mid), bcol)
        m.loft([B, A], bcol)


def hit(m, o, d):
    """Distances along a ray to the head's own skin."""
    r = []
    for f in m.skin_faces:
        for i in range(1, len(f) - 1):
            a, b, c = m.v[f[0]], m.v[f[i]], m.v[f[i + 1]]; e1, e2 = b - a, c - a
            p = np.cross(d, e2); k = e1.dot(p)
            if abs(k) < 1e-12: continue
            t = o - a; u = t.dot(p) / k; q = np.cross(t, e1); v = d.dot(q) / k
            if u >= -1e-6 and v >= -1e-6 and u + v <= 1 + 1e-6 and e2.dot(q) / k > 0: r.append(e2.dot(q) / k)
    return r


# Six faces. Each is numbers only: lids, brows, pupils, mouth, jaw; `ears` turns the ear bones (pitch, tilt, turn; left side).
FACES = {
    'neutral': dict(),
    'alert': dict(lid=-.12, tilt=0., low=0., tall=1.2, pupil=.72, brow=1.25, btilt=-8, smile=-.15, jaw=3, ears=(16, -12, 0)),
    'sly': dict(lid=.52, tilt=.12, low=.3, pupil=1., gaze=(.4, .0), brow=.95, browR=-.35, btilt=4, smile=1.3, smirk=-.1, ears=(2, 12, 0)),
    'afraid': dict(lid=-.12, tilt=-.1, low=0., tall=1.22, pupil=.4, brow=1., btilt=-30, smile=-1.2, jaw=13, ears=(-34, 36, 0)),
    'delighted': dict(lid=-.05, tilt=0., low=.4, smile_eye=1., pupil=1.2, tall=1.1, gaze=(0, .16), brow=1.1, btilt=-10, smile=1.3, jaw=20, ears=(8, -10, 0)),
    'straining': dict(lid=.55, tilt=.1, low=.62, pupil=.7, brow=-.6, btilt=6, smile=-.6, jaw=11, teeth=True, ears=(-40, 22, 0)),
}


def face_of(mod, name):
    """The expression's numbers and the ears' turns, with the animal's own changes."""
    e = dict(FACES[name]); own = getattr(mod, 'FACES_OWN', {}).get(name, {}); e.update(own)
    p, t, y = e.pop('ears', (0, 0, 0)); g = getattr(mod, 'EAR_GAIN', (1, 1, 1))
    ears = {'ear1L': (p * g[0], t * g[1], y * g[2]), 'ear1R': (p * g[0], -t * g[1], -y * g[2]), 'ear2L': (p * .4 * g[0], t * .3 * g[1], 0), 'ear2R': (p * .4 * g[0], -t * .3 * g[1], 0)}
    return e, ears


ALMOND = [(-1.08, -.38), (-.5, -.68), (.15, -.62), (.7, -.2), (1.08, .5), (.55, .74), (-.1, .66), (-.68, .22)]
ROUND = [(math.cos(math.pi / 8 + math.pi * i / 5), math.sin(math.pi / 8 + math.pi * i / 5)) for i in range(10)]
DROOP = [(-.95, -.1), (-.6, -.72), (.0, -.92), (.62, -.72), (1.0, -.2), (.78, .45), (.25, .8), (-.4, .8), (-.8, .45)]


# --------------------------------------------------------------------------- ears
def ear(m, base, U, V, N, outline, fold, bulge, cols, bones, rim=.72, thick=.012, ribs=False, root=1.05):
    """A folded leaf. outline: 2D points from the inner base round the tip to the outer base (left side).
    bones: (lower, upper): the ear bends between them. cols: out, inn, rim."""
    b, U, V, N = P(base), unit(P(U)), unit(P(V)), unit(P(N))
    vmax = max(v for _, v in outline)
    n = len(outline)
    cu = sum(u for u, _ in outline) / n

    def w(v):
        t = max(0, min(1, (v / vmax - .3) / .4))
        return {bones[0]: 1 - t, bones[1]: t} if len(bones) > 1 else {bones[0]: 1}

    pt = lambda u, v, d: b + U * u + V * v + N * d
    O = [m.raw(pt(u, v, 0), w(v)) for u, v in outline]
    c0 = np.array([cu, vmax * .36])
    I = [m.raw(pt(c0[0] + (u - c0[0]) * rim, c0[1] + (v - c0[1]) * rim if i not in (0, n - 1) else v, -thick * .2), w(v)) for i, (u, v) in enumerate(outline)]
    fo = m.raw(pt(c0[0], c0[1], -fold), w(c0[1]))
    for i in range(n - 1):
        m.face((O[i], O[i + 1], I[i + 1], I[i]), cols['rim'])
        m.face((I[i], I[i + 1], fo), cols['inn'] if not ribs or i % 2 else cols.get('inn2', cols['inn']))
    m.face((I[-1], I[0], fo), cols['inn'])
    bk = m.raw(pt(cu, vmax * .3, -bulge), w(vmax * .3)); bk2 = m.raw(pt(cu, vmax * .02, -bulge * root), w(0))
    for i in range(n - 1):
        m.face((O[i + 1], O[i], bk), cols['out'])
    m.face((O[0], O[-1], bk), cols['out'])
    m.face((O[0], bk2, O[-1]), cols['out'])


# --------------------------------------------------------------------------- hands and feet
def paw_hand(m, wrist_loop, wrist, d, side_axis, palm, L, W, T, col, bone, fingers=3, tip=None, grip=.25):
    """A mitt that grows from the wrist's loop: a palm, chunky fingers and a thumb. Axes in authoring space, left hand."""
    A, D, S, N = P(wrist), unit(P(d)), unit(P(side_axis)), unit(P(palm))
    n = len(wrist_loop)
    au = lambda q: (q[0], -q[1], q[2])
    c1, c2 = A + D * L * .32, A + D * L * .62
    lp = m.tube([au(c1), au(c2)], [(W * .92, T), (W, T * .9)], n, col, [{bone: 1}] * 2, ref=au(S), start=wrist_loop)
    fw = W * 2 / fingers
    for i in range(fingers):
        o = (i - (fingers - 1) / 2) * fw * .98
        k = 1 - .12 * abs(i - (fingers - 1) / 2)
        a1 = grip * 1.3; a2 = a1 + grip * 1.7
        d1 = D * math.cos(a1) + N * math.sin(a1); d2 = D * math.cos(a2) + N * math.sin(a2)
        q0 = A + D * L * .5 + S * o * .9; q1 = q0 + d1 * L * .34 * k + S * o * .12; q2 = q1 + d2 * L * .26 * k
        m.tube([au(q0), au(q1), au(q2)], [(fw * .46, T * .72), (fw * .5, T * .74), (fw * .24, T * .36)], 4, (lambda r, s: tip if tip and r == 1 else col), {bone: 1}, ref=au(S), cap1=True, phase=math.pi / 4)
    q0 = A + D * L * .22 + S * W * .7; q1 = q0 + (D * .55 + S * .75 + N * .45) * L * .3; q2 = q1 + (D * .85 + S * .1 + N * .5) * L * .22
    m.tube([au(q0), au(q1), au(q2)], [T * .72, T * .66, T * .3], 4, (lambda r, s: tip if tip and r == 1 else col), {bone: 1}, ref=au(S), cap1=True, phase=math.pi / 4)


def paw_foot(m, start, ankle, L, W, H, col, bone, toe=None, sole=None, heel=.35):
    """A foot from the ankle's loop to three blunt toes, flat on the ground."""
    x, f, z = ankle
    n = len(start)
    m.tube([(x, f + L * .12, H * .95), (x, f + L * .5, H * .62), (x, f + L * .82, H * .5)], [(H * .78, W * .8), (H * .6, W), (H * .48, W * .92)], n, col, bone,
           ref=(0, 0, 1), start=start)
    m.tube([(x, f + L * .35, H * .3), (x, f - L * heel * .25, H * .34), (x, f - L * heel * .62, H * .42)], [(H * .3, W * .7), (H * .34, W * .62), (H * .16, W * .3)], 4, col, bone, ref=(0, 0, 1), phase=math.pi / 4)
    for i in (-1, 0, 1):
        m.tube([(x + i * W * .62, f + L * .74, H * .42), (x + i * W * .68, f + L * (1.0 - .05 * abs(i)), H * .36), (x + i * W * .68, f + L * (1.13 - .06 * abs(i)), H * .2)],
               [(H * .42, W * .36), (H * .36, W * .36), (H * .16, W * .2)], 4, toe or col, bone, ref=(0, 0, 1), phase=math.pi / 4)


# --------------------------------------------------------------------------- trunk
def trunk(m, rings, n, col, weights, shoulder_row, power=.9):
    """rings: (z, half width, half depth, centre f). Returns the loops, with holes left for the arms and the hips."""
    loops = []
    for (z, rx, rf, cf), w in zip(rings, weights):
        ids = []
        for k in range(n):
            a = 2 * math.pi * k / n
            s, c = math.sin(a), math.cos(a)
            ids.append(m.vert((rx * math.copysign(abs(s) ** power, s), cf + rf * math.copysign(abs(c) ** power, c), z), w))
        loops.append(ids)
    q = n // 4
    holes = {}
    for r in range(len(loops) - 1):
        for s in range(n):
            t = (s + 1) % n
            if r == shoulder_row and s in (q - 1, q, 3 * q - 1, 3 * q):
                continue
            m.face((loops[r][s], loops[r][t], loops[r + 1][t], loops[r + 1][s]), col(r, s) if callable(col) else col)
    a, b = loops[shoulder_row], loops[shoulder_row + 1]
    holes['armL'] = [a[q - 1], a[q], a[q + 1], b[q + 1], b[q], b[q - 1]]
    holes['armR'] = [a[3 * q - 1], a[3 * q], a[(3 * q + 1) % n], b[(3 * q + 1) % n], b[3 * q], b[3 * q - 1]]
    z, rx, rf, cf = rings[0]
    cr = m.vert((0, cf, z - rf * .35), weights[0])
    bt = loops[0]; h = n // 2
    holes['legL'] = [bt[i] for i in range(0, h + 1)] + [cr]
    holes['legR'] = [bt[i % n] for i in range(h, n + 1)] + [cr]
    return loops, holes


SUITS = {
    'spade': [(0, 1), (.8, -.05), (.62, -.5), (.2, -.36), (.36, -.9), (-.36, -.9), (-.2, -.36), (-.62, -.5), (-.8, -.05)],
    'heart': [(0, -1), (.85, .05), (.8, .55), (.4, .8), (0, .42), (-.4, .8), (-.8, .55), (-.85, .05)],
    'diamond': [(0, 1), (.7, 0), (0, -1), (-.7, 0)],
    'club': [(.18, -.3), (.32, -.95), (-.32, -.95), (-.18, -.3), (-.55, -.5), (-.9, -.15), (-.62, .22), (-.32, .2), (-.42, .6), (0, .95), (.42, .6), (.32, .2), (.62, .22), (.9, -.15), (.55, -.5)]}


def pin(m, at, bone, suit, r, N=(0, 1, .12), up=(0, 0, 1)):
    """The guild's pin: a brass card with the member's suit cut in ink."""
    C, n = P(at), unit(P(N)); V = unit(P(up) - n * P(up).dot(n)); Ux = np.cross(V, n)
    k = .28
    m.prism([(-r * .78, -r + r * k), (-r * .78 + r * k, -r), (r * .78 - r * k, -r), (r * .78, -r + r * k), (r * .78, r - r * k), (r * .78 - r * k, r), (-r * .78 + r * k, r), (-r * .78, r - r * k)], C, Ux, V, n, 0, .014, 'brass', bone)
    m.face([m.raw(C + Ux * x * r * .56 + V * y * r * .62 + n * .0155, bone) for x, y in SUITS[suit]], 'ink')


def hood_shell(m, rows, S, O, w, cols):
    """rows: half loops of points from the top centre round to the throat, from the inner lip to the back."""
    O = np.array(O); out = []
    for row in rows:
        L = [m.vert(np.array(q) * S + O, w(i)) for i, q in enumerate(row)]
        R = [L[0]] + [m.vert(np.array((-q[0], q[1], q[2])) * S + O, w(i)) for i, q in enumerate(row) if i]
        out.append((L, R))
    n = len(rows[0]) - 1
    for (a, a2), (b, b2), c in zip(out, out[1:], cols):
        for i in range(n):
            m.face((a[i], a[i + 1], b[i + 1], b[i]), c); m.face((a2[i], b2[i], b2[i + 1], a2[i + 1]), c)
    a, a2 = out[-1]
    for i in range(n):
        m.face((a[i], a[i + 1], a2[i + 1], a2[i]), cols[-1])


def belt(m, z, rx, rf, h, cf, col, w, n=12, power=.9):
    L = []
    for k2, dz in ((.86, -h), (1, -h), (1, h), (.86, h)):
        L.append([m.vert((rx * k2 * math.copysign(abs(math.sin(2 * math.pi * k / n)) ** power, math.sin(2 * math.pi * k / n)), cf + rf * k2 * math.copysign(abs(math.cos(2 * math.pi * k / n)) ** power, math.cos(2 * math.pi * k / n)), z + dz), w) for k in range(n)])
    m.loft(L[::-1], col)


def back_mark(m, at, N, up, suit, r, bone, col='bone'):
    """The suit again, large, on the back: this is what the player looks at."""
    C, n = P(at), unit(P(N)); V = unit(P(up) - n * P(up).dot(n)); Ux = np.cross(V, n)
    m.prism([(x * r, y * r) for x, y in SUITS[suit]], C, Ux, V, n, -.03, .008, col, bone)


def cowl(m, z, rows, w, out, inn, dip=.06, n=12):
    """The guild's garment: a short cape whose hem falls in four points, the same cut on everyone.
    rows: (z, half width, half depth, centre f) from the neck down."""
    g = [[(rx * math.sin(2 * math.pi * k / n), cf + rf * math.cos(2 * math.pi * k / n), zz - (dip if i == len(rows) - 1 and k % 3 == 0 else 0)) for k in range(n)] for i, (zz, rx, rf, cf) in enumerate(rows)]
    m.sheet(g, out, inn, .012, lambda v, u: w(v, math.sin(2 * math.pi * u / n)), trim=inn, closed=True)


# --------------------------------------------------------------------------- skeleton
def rot(p, t, y):
    p, t, y = map(math.radians, (p, t, y))
    X = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    Y = np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]])
    Z = np.array([[math.cos(y), -math.sin(y), 0], [math.sin(y), math.cos(y), 0], [0, 0, 1]])
    return Z @ Y @ X


def frame(d, pole):
    d = unit(d); q = unit(pole - d * pole.dot(d)); return np.array([d, q, np.cross(d, q)]).T


class Skeleton:
    def __init__(self, bones):
        """bones: list of (name, parent, head in authoring coordinates). Left ones ending in L are mirrored."""
        self.b = {}
        for n, p, h in bones:
            self.b[n] = (p, P(h))
            if n.endswith('L'):
                h2 = P(h); h2[0] *= -1
                self.b[n[:-1] + 'R'] = (p[:-1] + 'R' if p and p.endswith('L') else p, h2)
        self.tail = {}

    def solve(self, pose):
        R, T = {}, {}
        ik = pose.get('ik', {}); ab = pose.get('abs', {})
        pre = {}
        for n, (p, h) in self.b.items():
            if p is None:
                rt = pose.get('root', (0, 0, 0, 0, 0, 0))
                R[n] = rot(*rt[3:]); T[n] = h + P(rt[:3]); continue
            T[n] = T[p] + R[p] @ (h - self.b[p][1])
            if n in pre:
                R[n] = pre[n]; continue
            if n in ik:
                mid, end, target, pole = ik[n]
                tgt, pl = P(target), P(pole)
                hm, he = self.b[mid][1], self.b[end][1]
                l1, l2 = np.linalg.norm(hm - h), np.linalg.norm(he - hm)
                D = tgt - T[n]; dist = min(np.linalg.norm(D), (l1 + l2) * .999); dist = max(dist, abs(l1 - l2) * 1.05)
                D = unit(D)
                ca = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist); a = math.acos(max(-1, min(1, ca)))
                q = unit(pl - D * pl.dot(D))
                E = T[n] + D * l1 * math.cos(a) + q * l1 * math.sin(a)
                W = T[n] + D * dist
                rp = P((0, 1, 0)) if 'thigh' in n else P((.3 if n.endswith('L') else -.3, -1, 0))
                R[n] = frame(E - T[n], q) @ frame(hm - h, rp).T
                pre[mid] = frame(W - E, q) @ frame(he - hm, rp).T
                continue
            if n in pose.get('to', {}):      # point a bone at a place, by the shortest turn
                tip, tgt = pose['to'][n]
                a, b = unit(P(tip) - h), unit(P(tgt) - T[n]); v = np.cross(a, b); c = a.dot(b)
                K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
                R[n] = np.eye(3) + K + K @ K / (1 + c); continue
            if n in ab:
                R[n] = ab[n]; continue
            R[n] = R[p] @ rot(*pose[n]) if n in pose else R[p]
        return R, T

    def skin(self, m, pose):
        R, T = self.solve(pose)
        out = np.zeros((len(m.v), 3))
        for i, (v, w) in enumerate(zip(m.v, m.w)):
            s = sum(w.values())
            for b, k in w.items():
                if k:
                    out[i] += k / s * (T[b] + R[b] @ (v - self.b[b][1]))
        return out, R, T


def paw(mod, L, d, n=(0, 0, -1)):
    """Turn a paw so its fingers point along d and its palm faces n."""
    s = 1 if L == 'L' else -1
    return aim(d, n, mod.ARM_D * np.array([s, 1, 1]), mod.ARM_N * np.array([s, 1, 1]))


def aim(d, n, rest_d, rest_n):
    """Rotation that points a hand's rest direction and palm at a new direction and palm (authoring axes)."""
    return frame(P(d), P(n)) @ frame(P(rest_d), P(rest_n)).T


# --------------------------------------------------------------------------- Blender
_mats = {}


def reset():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def material(kind):
    import bpy
    if kind in _mats:
        return _mats[kind]
    mt = bpy.data.materials.new(kind); mt.use_nodes = True
    nt = mt.node_tree; b = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
    nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = {'matte': .85, 'metal': .32, 'gloss': .4, 'dark': .6, 'glow': .5, 'eye': .5, 'flame': .5}[kind]
    if kind == 'metal':
        b.inputs['Metallic'].default_value = .4
    if kind in ('glow', 'eye', 'flame'):
        nt.links.new(at.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = .5 if kind == 'glow' else (6 if kind == 'flame' else .16)
    if kind in ('matte', 'dark'):
        b.inputs['Specular IOR Level'].default_value = .25
    _mats[kind] = mt
    return mt


KINDS = ['flame', 'matte', 'metal', 'gloss', 'dark', 'glow', 'eye']


def to_blender(m, verts, name, loc=(0, 0, 0), yaw=0, jitter=.05, seed=1):
    import bpy
    me = bpy.data.meshes.new(name)
    R = rot(0, 0, yaw)
    me.from_pydata([tuple(R @ v + P(loc)) for v in verts], [], m.f)
    for k in KINDS:
        me.materials.append(material(k))
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    rnd = random.Random(seed)
    li = 0
    for poly, c in zip(me.polygons, m.c):
        poly.material_index = KINDS.index(KIND.get(c, 'matte'))
        g = 1 + (rnd.random() - .5) * 2 * jitter if KIND.get(c, 'matte') == 'matte' else 1
        col = [x * g for x in lin(PALETTE[c])] + [1]
        for l in poly.loop_indices:
            ca.data[l].color = col
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def clear():
    import bpy
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for me in list(bpy.data.meshes):
        bpy.data.meshes.remove(me)


def light(kind, loc, energy, color, size=1., target=(0, 0, .9)):
    import bpy
    from mathutils import Vector
    l = bpy.data.lights.new('l', kind); l.energy = energy; l.color = color
    if kind == 'AREA':
        l.size = size
    elif kind == 'POINT':
        l.shadow_soft_size = size
    elif kind == 'SUN':
        l.angle = size
    o = bpy.data.objects.new('l', l); o.location = P(loc)
    o.rotation_euler = (Vector(P(target)) - Vector(P(loc))).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o); return o


def camera(loc, target, lens=70, ortho=None):
    import bpy
    from mathutils import Vector
    c = bpy.data.cameras.new('c'); c.lens = lens
    if ortho:
        c.type = 'ORTHO'; c.ortho_scale = ortho
    o = bpy.data.objects.new('c', c); o.location = P(loc)
    o.rotation_euler = (Vector(P(target)) - Vector(P(loc))).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o; return o


def studio(h=1., catcher=True):
    """Soft daylight from the character's right front, cool fill, warm rim: facets must read."""
    import bpy
    light('AREA', (-2.2, 3.0, 3.2), 190, (1, .95, .87), 1.2, (0, 0, h * .6))
    light('AREA', (3.0, 1.6, 1.2), 34, (.75, .85, 1), 2.5, (0, 0, h * .6))
    light('AREA', (1.4, -2.6, 2.6), 120, (1, .86, .7), 1.2, (0, 0, h * .7))
    world((.55, .56, .62), .42)
    if catcher:
        floor(catch=True)


def world(c, s):
    import bpy
    w = bpy.context.scene.world or bpy.data.worlds.new('w'); bpy.context.scene.world = w
    w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*c, 1); bg.inputs[1].default_value = s


def floor(catch=False, z=0.):
    import bpy
    me = bpy.data.meshes.new('floor'); s = 8
    me.from_pydata([(-s, -s, z), (s, -s, z), (s, s, z), (-s, s, z)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('floor', me); o.is_shadow_catcher = catch
    bpy.context.scene.collection.objects.link(o); return o


def render(path, w, h, samples=48, transparent=True, exposure=0.):
    import bpy
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = samples > 4
    s.cycles.max_bounces = 4; s.cycles.use_adaptive_sampling = True
    s.render.film_transparent = transparent; s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = 100
    s.view_settings.view_transform = 'Standard'; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
