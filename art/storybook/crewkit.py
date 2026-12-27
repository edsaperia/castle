"""The shared kit for the crew of design A, Storybook.

Everything is plain numbers until the last step. A character is a `Model`: vertices with bone weights,
triangles with a colour each, and flat shapes (stitches, patches, the guild's keyhole) that are cut to
lie exactly on the facets under them. `Model.finish(pose)` bends it; `render.py` hands it to Blender.

Axes: a character faces -y, its left is +x, up is +z, in metres.
"""
import math
import numpy as np

A = lambda *v: np.array(v, float)
rad = math.radians


def unit(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else v * 0


def rx(d):
    c, s = math.cos(rad(d)), math.sin(rad(d))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(d):
    c, s = math.cos(rad(d)), math.sin(rad(d))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(d):
    c, s = math.cos(rad(d)), math.sin(rad(d))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def euler(x=0, y=0, z=0):
    """x: nods forward (+), y: leans to its left (+), z: turns to its left (+)."""
    return rz(z) @ ry(y) @ rx(x)


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hexrgb(h):
    h = h.lstrip('#')
    return A(*[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mix(a, b, t):
    return hexrgb(a) * (1 - t) + hexrgb(b) * t if isinstance(a, str) else a * (1 - t) + b * t


def curve(pts, n):
    """A smooth curve through the points, as n points evenly spaced."""
    pts = np.array(pts, float)
    p = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, 24, endpoint=False):
            a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
            out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(pts[-1])
    out = np.array(out)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
    q = np.linspace(0, s[-1], n)
    return np.stack([np.interp(q, s, out[:, k]) for k in range(out.shape[1])], 1)


# ---------------------------------------------------------------- soft shapes, for sculpting the heads

def ell(c, r, tilt=0):
    """An ellipsoid: centre, radii, tilted `tilt` degrees nose down."""
    c, r, m = A(*c), A(*r), rx(tilt)

    def f(p):
        q = (p - c) @ m
        k0 = np.linalg.norm(q / r, axis=-1)
        k1 = np.linalg.norm(q / (r * r), axis=-1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    return f


def both(*fs):
    """The same shape on both sides."""
    def f(p):
        q = p * A(-1, 1, 1)
        return np.minimum.reduce([g(p) for g in fs] + [g(q) for g in fs])
    return f


def blend(*parts):
    """parts: (shape, k); k is how softly it melts into those before it; negative k cuts instead."""
    def f(p):
        d = parts[0][0](p)
        for g, k in parts[1:]:
            e = g(p)
            if k > 0:
                h = np.maximum(k - np.abs(d - e), 0) / k
                d = np.minimum(d, e) - h * h * k / 4
            else:
                k2 = -k
                h = np.maximum(k2 - np.abs(d + e), 0) / k2
                d = np.maximum(d, -e) + h * h * k2 / 4
        return d
    return f


def cast(f, o, d, far=.9):
    """How far from o along each d the outside of the shape is."""
    o, d = np.broadcast_arrays(np.asarray(o, float), np.asarray(d, float))
    ts = np.linspace(0, far, 220)
    s = f(o[..., None, :] + d[..., None, :] * ts[:, None])
    inside = s < 0
    last = np.where(inside.any(-1), inside.shape[-1] - 1 - np.argmax(inside[..., ::-1], -1), 0)
    lo, hi = ts[last], ts[np.minimum(last + 1, len(ts) - 1)]
    for _ in range(14):
        m = (lo + hi) / 2
        ins = f(o + d * m[..., None]) < 0
        lo, hi = np.where(ins, m, lo), np.where(ins, hi, m)
    return o + d * lo[..., None]


# ---------------------------------------------------------------- skeleton

class Rig:
    def __init__(self, bones):
        """bones: name -> (parent, place)"""
        self.bones = {k: (p, A(*x)) for k, (p, x) in bones.items()}

    def at(self, b):
        return self.bones[b][1]


class Pose:
    """A pose: turns of bones, and paws or feet put where they are wanted (inverse kinematics)."""

    def __init__(self, rig, at=(0, 0, 0), turn=(0, 0, 0), **rots):
        self.rig, self.rots = rig, {k: euler(*v) if len(v) == 3 and np.ndim(v) == 1 else np.array(v) for k, v in rots.items()}
        self.move, self.turn = A(*at), euler(*turn)
        self.solved = None

    def solve(self):
        if self.solved is None:
            self.solved = {}
            for b in self.rig.bones:
                self._one(b)
        return self.solved

    def _one(self, b, world=None):
        par, h = self.rig.bones[b]
        if par is None:
            R, p = self.turn, h + self.move
        else:
            Rp, pp = self.solved[par]
            R, p = Rp, Rp @ (h - self.rig.at(par)) + pp
        self.solved[b] = (world if world is not None else R @ self.rots.get(b, np.eye(3)), p)

    def _below(self, b):
        """Works out again all bones under b."""
        for c, (par, _) in self.rig.bones.items():
            if par == b:
                self._one(c)
                self._below(c)

    def where(self, b, rest=None):
        R, p = self.solve()[b]
        return p if rest is None else R @ (A(*rest) - self.rig.at(b)) + p

    def reach(self, limb, target, bend, end=None, rest_bend=(0, 1, 0)):
        """Puts the last of three bones at target, the middle joint towards `bend`; end: how the last is turned (world)."""
        self.solve()
        a, b, c = limb
        ra, rb, rc = (self.rig.at(k) for k in limb)
        l1, l2 = np.linalg.norm(rb - ra), np.linalg.norm(rc - rb)
        pa, t = self.solved[a][1], A(*target)
        v = t - pa
        D = np.clip(np.linalg.norm(v), abs(l1 - l2) + .01, (l1 + l2) * .999)
        d = unit(v)
        x = (l1 * l1 - l2 * l2 + D * D) / (2 * D)
        y = math.sqrt(max(l1 * l1 - x * x, 0))
        B = A(*bend)
        side = unit(B - d * B.dot(d))
        pb = pa + d * x + side * y
        pc = pa + d * D

        def frame(d, s):
            s = unit(s - d * s.dot(d))
            return np.stack([d, s, np.cross(d, s)], 1)
        rs = A(*rest_bend)
        Ra = frame(unit(pb - pa), side) @ frame(unit(rb - ra), rs).T
        Rb = frame(unit(pc - pb), side) @ frame(unit(rc - rb), rs).T
        self._one(a, Ra)
        self._one(b, Rb)
        self._one(c, None if end is None else np.array(end))
        if end is None:
            self.solved[c] = (Rb, self.solved[c][1])
        self._below(c)
        return self

    def paw(self, s, d, palm):
        """How a paw is turned when its fingers point along d with the palm facing `palm`."""
        sg = 1 if s == 'L' else -1

        def frame(d, p):
            d = unit(A(*d))
            p = unit(A(*p) - d * A(*p).dot(d))
            return np.stack([d, p, np.cross(d, p)], 1)
        r = self.rig.at('hand' + s) - self.rig.at('fore' + s)
        return frame(d, palm) @ frame(r, (-sg * .8, 0, -.4)).T

    def chain(self, bones, pts, twist=None):
        """Lays a chain of bones (a tail) along a curve, as seen when the whole body is upright."""
        self.solve()
        Rp = self.turn
        P = curve(pts, len(bones) + 1)
        rest = [self.rig.at(b) for b in bones]
        rest.append(rest[-1] + (rest[-1] - rest[-2]))
        for i, b in enumerate(bones):
            d0, d1 = unit(rest[i + 1] - rest[i]), Rp @ unit(P[i + 1] - P[i])
            self._one(b, turn_to(d0, d1) if i == 0 or True else None)
        self._below(bones[-1])
        return self


def turn_to(a, b):
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), a.dot(b)
    if c < -.9999:
        return rz(180)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


# ---------------------------------------------------------------- the model

FUR, METAL, EYE, GLOW, CLOTH = 0, 1, 2, 3, 4


class Surf:
    """A grid of vertices, rows by columns; flat shapes are laid on it in (column, row) numbers."""

    def __init__(self, idx, closed, soft):
        self.idx, self.closed, self.soft, self.cells = np.array(idx), closed, soft, {}

    def row(self, r):
        return list(self.idx[r])


class Model:
    def __init__(self, rig, folds=None):
        """folds: how another model folded its squares into triangles, to fold this one the same way."""
        self.rig = rig
        self.folds, self.folded = folds, []
        self.V, self.W, self.T, self.S, self.D, self.posts = [], [], [], [], [], []
        self.rng = np.random.default_rng(7)

    # -- vertices and triangles
    def vert(self, p, w):
        self.V.append(np.array(p, float))
        self.W.append({w: 1.0} if isinstance(w, str) else dict(w))
        return len(self.V) - 1

    def tri(self, a, b, c, col, mat=FUR, soft=.45, sid=-1):
        if a != b and b != c and a != c:
            self.T.append((a, b, c, col, mat, soft, sid))

    def grid(self, P, w, col, closed=True, mat=FUR, first=None, last=None, skip=(), soft=.45, flip=False, diag=None):
        """P: rows x columns x 3. w: a bone, or weights by row, or f(r, c). col: a colour, colours by band, or f(r, c)."""
        P = np.asarray(P, float)
        R, C = P.shape[:2]
        rows = []
        for r in range(R):
            if r == 0 and first is not None:
                rows.append(list(first))
                continue
            if r == R - 1 and last is not None:
                rows.append(list(last))
                continue
            ww = [w(r, c) if callable(w) else (w if isinstance(w, (str, dict)) else w[r]) for c in range(C)]
            rows.append([self.vert(P[r, c], ww[c]) for c in range(C)])
        s = Surf(rows, closed, soft)
        sid = len(self.S)
        self.S.append(s)
        for r in range(R - 1):
            for c in range(C if closed else C - 1):
                if (r, c) in skip:
                    continue
                k = col(r, c) if callable(col) else (col if isinstance(col, (str, np.ndarray)) else col[r])
                if k is None:
                    continue
                c2 = (c + 1) % C
                q = [rows[r][c], rows[r][c2], rows[r + 1][c2], rows[r + 1][c]]
                uv = [(c, r), (c + 1, r), (c + 1, r + 1), (c, r + 1)]
                p = [self.V[i] for i in q]
                if diag is not None:
                    d = diag(r, c)
                else:
                    d = np.linalg.norm(p[0] - p[2]) <= np.linalg.norm(p[1] - p[3]) * 1.0001
                    if closed and abs(np.linalg.norm(p[0] - p[2]) - np.linalg.norm(p[1] - p[3])) < 1e-6:
                        d = c < C / 2
                if self.folds is not None:
                    d = self.folds[len(self.folded)]
                self.folded.append(bool(d))
                ts = [(0, 1, 2), (0, 2, 3)] if d else [(0, 1, 3), (1, 2, 3)]
                cell = []
                for t in ts:
                    if flip:
                        t = t[::-1]
                    self.tri(*[q[i] for i in t], k, mat, soft, sid)
                    cell.append(([q[i] for i in t], [uv[i] for i in t]))
                s.cells[(r, c)] = cell
        return s

    def cap(self, loop, p, w, col, mat=FUR, soft=.45, flip=False):
        """Closes a loop with a point."""
        m = self.vert(p, w)
        n = len(loop)
        for i in range(n):
            a, b = loop[i], loop[(i + 1) % n]
            self.tri(*((a, b, m) if not flip else (b, a, m)), col(i) if callable(col) else col, mat, soft)
        return m

    # -- tubes: arms, legs, tails, fingers
    def tube(self, path, radii, w, col, n=8, up=(0, 0, 1), first=None, tip=None, base=False, phase=0., mat=FUR, soft=.45, tipcol=None):
        """A tube along points; radii: numbers or (across, thick). first: a loop of vertices it grows out of."""
        path = np.array(path, float)
        R = len(path)
        d = np.array([unit(path[min(i + 1, R - 1)] - path[max(i - 1, 0)]) for i in range(R)])
        e1 = np.zeros((R, 3))
        u = A(*up)
        e = unit(np.cross(u, d[0]) if abs(unit(u).dot(d[0])) < .98 else np.cross(A(0, 1, 0), d[0]))
        for i in range(R):
            e = unit(e - d[i] * e.dot(d[i]))
            e1[i] = e
        e2 = np.cross(d, e1)
        sign = 1
        if first is not None:
            q = np.array([self.V[i] for i in first])
            q = q - q.mean(0)
            a = np.unwrap(np.arctan2(q @ e2[0], q @ e1[0]))
            sign = 1 if a[-1] > a[0] else -1
            phase = np.mean(a - sign * np.arange(len(first)) * 2 * math.pi / len(first))
            n = len(first)
        th = phase + sign * np.arange(n) * 2 * math.pi / n
        P = []
        for i in range(R):
            r = radii[i] if np.ndim(radii[i]) else (radii[i], radii[i])
            P.append(path[i] + np.outer(np.cos(th) * r[0], e1[i]) + np.outer(np.sin(th) * r[1], e2[i]))
        s = self.grid(P, w, col, True, mat, first=first, soft=soft, flip=sign < 0)
        last = col[-1] if isinstance(col, (list, tuple)) else (col(R - 2, 0) if callable(col) else col)
        ww = w if isinstance(w, (str, dict)) else (w[-1] if not callable(w) else w(R - 1, 0))
        if tip is not None:
            self.cap(s.row(-1), path[-1] + d[-1] * tip, ww, tipcol or last, mat, soft, flip=sign < 0)
        if base:
            w0 = w if isinstance(w, (str, dict)) else (w[0] if not callable(w) else w(0, 0))
            self.cap(s.row(0), path[0], w0, col[0] if isinstance(col, (list, tuple)) else (col(0, 0) if callable(col) else col), mat, soft, flip=sign > 0)
        return s

    def hole(self, s, r0, r1, c0, c1):
        """The loop round a block of cells left out of a grid, in the order of its columns, then up, back and down."""
        C = s.idx.shape[1]
        I = lambda r, c: s.idx[r][c % C]
        return [I(r0, c) for c in range(c0, c1)] + [I(r, c1) for r in range(r0, r1)] + \
               [I(r1, c) for c in range(c1, c0, -1)] + [I(r, c0) for r in range(r1, r0, -1)]

    # -- flat shapes on a grid
    def decal(self, s, poly, col, lift=.0025, mat=CLOTH):
        self.D.append((s, np.array(poly, float), col, lift, mat))

    def line(self, s, pts, width, col, lift=.0025, mat=CLOTH, aspect=1.0, taper=True):
        """A drawn line; aspect: a row's height over a column's width, so that the line keeps its width."""
        p = np.array(pts, float) * A(1, aspect)
        n = len(p)
        t = np.array([unit(p[min(i + 1, n - 1)] - p[max(i - 1, 0)]) for i in range(n)])
        nn = np.stack([-t[:, 1], t[:, 0]], 1)
        for i in range(n - 1):
            w0, w1 = ((width if not taper or 0 < i else width * .35), (width if not taper or i < n - 2 else width * .35))
            q = [p[i] + nn[i] * w0 / 2, p[i + 1] + nn[i + 1] * w1 / 2, p[i + 1] - nn[i + 1] * w1 / 2, p[i] - nn[i] * w0 / 2]
            self.decal(s, np.array(q) / A(1, aspect), col, lift, mat)

    def stitches(self, s, a, b, n, col='#e9dcbc', width=.09, fill=.55, lift=.003, aspect=1.0):
        a, b = A(*a), A(*b)
        for i in range(n):
            t0, t1 = (i + .5 - fill / 2) / n, (i + .5 + fill / 2) / n
            self.line(s, [lerp(a, b, t0), lerp(a, b, t1)], width, col, lift, aspect=aspect, taper=False)

    def patch(self, s, c, size, col, turn=0, aspect=1.0, stitch='#e9dcbc', lift=.003, sew=True):
        """A square of another's cloth, sewn on at (column, row) c."""
        k = np.array([(-1, -.9), (.92, -1), (1, .95), (-.95, 1)]) * size / 2
        r = rz(turn)[:2, :2]
        q = (k @ r.T) / A(1, aspect) + A(*c)
        self.decal(s, q, col, lift)
        if sew:
            for i in range(4):
                a, b = q[i], q[(i + 1) % 4]
                m = A(*c)
                a, b = m + (a - m) * 1.0, m + (b - m) * 1.0
                for t in (.25, .75):
                    p = lerp(a, b, t)
                    d = unit((p - m) * A(1, aspect))
                    self.line(s, [p - d / A(1, aspect) * size * .085, p + d / A(1, aspect) * size * .085], size * .07, stitch, lift + .001, aspect=aspect, taper=False)

    def keyhole(self, s, c, size, col='#efe2c0', aspect=1.0, lift=.004, back=None, down=True):
        """The guild's sign, size high, centred on (column, row) c."""
        k = size / 2
        aspect = -aspect if down else aspect      # rows that count downwards
        if back:
            t = np.linspace(0, 2 * math.pi, 12, endpoint=False) + .2
            self.decal(s, np.stack([np.cos(t), np.sin(t)], 1) * k * 1.55 / A(1, aspect) + A(*c), back, lift - .0015)
        t = np.linspace(0, 2 * math.pi, 9, endpoint=False) + math.pi / 9
        q = np.stack([np.cos(t) * .56, np.sin(t) * .56 + .42], 1) * k
        self.decal(s, q / A(1, aspect) + A(*c), col, lift)
        q = np.array([(-.2, .3), (.2, .3), (.52, -1), (-.52, -1)]) * k
        self.decal(s, q / A(1, aspect) + A(*c), col, lift + .0004)

    # -- small solid things
    def box(self, c, size, w, col, R=np.eye(3), mat=FUR, soft=.1, taper=1.0):
        x, y, z = A(*size) / 2
        P = [[(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z)], [(-x * taper, -y * taper, z), (x * taper, -y * taper, z), (x * taper, y * taper, z), (-x * taper, y * taper, z)]]
        P = np.array(P) @ np.asarray(R).T + A(*c)
        s = self.grid(P, w, col, True, mat, soft=soft)
        a, b = s.row(1), s.row(0)
        for q, k in ((a, 0), (b[::-1], 1)):
            self.tri(q[0], q[1], q[2], col, mat, soft)
            self.tri(q[0], q[2], q[3], col, mat, soft)
        return s

    def ball(self, c, r, w, col, n=8, rows=4, mat=FUR, R=np.eye(3), soft=.45):
        r = A(*r) if np.ndim(r) else A(r, r, r)
        P = []
        for i in range(1, rows):
            a = math.pi * i / rows - math.pi / 2
            t = np.arange(n) * 2 * math.pi / n
            P.append(np.stack([np.cos(t) * math.cos(a), np.sin(t) * math.cos(a), np.full(n, math.sin(a))], 1) * r @ np.asarray(R).T + A(*c))
        s = self.grid(P, w, col, True, mat, soft=soft)
        self.cap(s.row(0), np.asarray(R) @ (A(0, 0, -1) * r) + A(*c), w, col if not callable(col) else col(0, 0), mat, soft, flip=True)
        self.cap(s.row(-1), np.asarray(R) @ (A(0, 0, 1) * r) + A(*c), w, col if not callable(col) else col(rows - 3, 0), mat, soft)
        return s

    def disc(self, c, r, n, w, col, normal=(0, -1, 0), thick=.012, mat=METAL, up=(0, 0, 1), hole=None, soft=.1):
        """A round badge or button; hole: the colour of a keyhole in it."""
        nrm = unit(A(*normal))
        u = unit(A(*up) - nrm * A(*up).dot(nrm))
        s = np.cross(u, nrm)
        t = np.arange(n) * 2 * math.pi / n + math.pi / n
        ring = np.outer(np.cos(t), s) + np.outer(np.sin(t), u)
        c = A(*c)
        P = [c + ring * r, c + ring * r * .86 + nrm * thick]
        g = self.grid(P, w, col, True, mat, soft=soft)
        self.cap(g.row(1), c + nrm * thick * 1.1, w, col, mat, soft)
        if hole:
            k = r * .62
            f = c + nrm * (thick * 1.1 + .002)
            t = np.arange(7) * 2 * math.pi / 7 + .22
            v = [self.vert(f + s * math.cos(a) * k * .5 + u * (math.sin(a) * k * .5 + k * .35), w) for a in t]
            for i in range(1, 6):
                self.tri(v[0], v[i], v[i + 1], hole, CLOTH, .1)
            v = [self.vert(f + s * x * k + u * y * k + nrm * .0004, w) for x, y in ((-.18, .2), (.18, .2), (.46, -.9), (-.46, -.9))]
            v = v[::-1]
            self.tri(v[0], v[1], v[2], hole, CLOTH, .1)
            self.tri(v[0], v[2], v[3], hole, CLOTH, .1)

    def key(self, c, L, w, R=np.eye(3), col='#c99a3c', big=False):
        """A key hanging down from c, L long, flat in x-z."""
        R = np.asarray(R)
        c = A(*c)
        r = L * .2
        t = np.arange(6) * 2 * math.pi / 6 + math.pi / 6
        for sy in (1,):
            o = [np.array([(math.cos(a) * r, y, math.sin(a) * r - r) for a in t]) for y in (-L * .035, L * .035)]
            i = [np.array([(math.cos(a) * r * .5, y, math.sin(a) * r * .5 - r) for a in t]) for y in (-L * .035, L * .035)]
            self.grid(np.array([i[0], o[0], o[1], i[1], i[0]]) @ R.T + c, w, col, True, METAL, soft=.15, flip=False)
        self.box(R @ A(0, 0, -L * .68) + c, (L * .075, L * .075, L * .64), w, col, R, METAL)
        self.box(R @ A(L * .1, 0, -L * .92) + c, (L * .16, L * .06, L * .09), w, col, R, METAL)
        self.box(R @ A(L * .085, 0, -L * .77) + c, (L * .13, L * .06, L * .07), w, col, R, METAL)

    def swell(self, start, about, k):
        """Makes everything added since vertex number `start` k times as large about a place."""
        about = A(*about)
        for i in range(start, len(self.V)):
            self.V[i] = about + (self.V[i] - about) * k

    # -- finishing
    def finish(self, pose):
        """The model bent into a pose: corners with places, normals and colours, ready to draw."""
        S = pose.solve()
        B = {k: (R, p - R @ self.rig.at(k)) for k, (R, p) in S.items()}
        V = np.array(self.V)
        out = np.zeros_like(V)
        for b, (R, t) in B.items():
            w = np.array([x.get(b, 0) for x in self.W])
            m = w > 0
            if m.any():
                out[m] += w[m, None] * (V[m] @ R.T + t)
        tot = np.array([sum(x.values()) for x in self.W])
        out /= tot[:, None]
        for f in self.posts:
            f(out, pose)
        T = np.array([t[:3] for t in self.T])
        fn = np.cross(out[T[:, 1]] - out[T[:, 0]], out[T[:, 2]] - out[T[:, 0]])
        vn = np.zeros_like(out)
        for k in range(3):
            np.add.at(vn, T[:, k], fn)
        vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-12)[:, None]
        fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]
        rng = np.random.default_rng(11)
        P, N, K, M = [], [], [], []
        for (a, b, c, col, mat, soft, sid), n in zip(self.T, fn):
            k = hexrgb(col) if isinstance(col, str) else col
            if mat in (FUR, CLOTH):
                k = k * (1 + rng.uniform(-.045, .045)) + rng.uniform(-.008, .008, 3)
            P.append(out[[a, b, c]])
            N.append(n * (1 - soft) + vn[[a, b, c]] * soft)
            K.append(k)
            M.append(mat)
        fi = {tuple(t[:3]): i for i, t in enumerate(self.T)}
        base = len(P)
        for s, poly, col, lift, mat in self.D:
            k = hexrgb(col) if isinstance(col, str) else col
            u0, v0 = np.floor(poly.min(0)).astype(int)
            u1, v1 = np.ceil(poly.max(0)).astype(int)
            C = s.idx.shape[1]
            for r in range(v0, v1 + 1):
                for c in range(u0, u1 + 1):
                    cell = s.cells.get((r, c % C if s.closed else c))
                    if not cell:
                        continue
                    sh = c - c % C if s.closed else 0
                    for vi, uv in cell:
                        uv = np.array(uv, float) + A(sh, 0)
                        piece = clip(poly, uv)
                        if len(piece) < 3:
                            continue
                        n = N[fi[tuple(vi)]]
                        pv = out[list(vi)]
                        fnn = fn[fi[tuple(vi)]]
                        bc = [bary(uv, q) for q in piece]
                        vv = vn[list(vi)]
                        pp = [b @ pv + unit(b @ vv) * lift for b in bc]      # the smooth normal, so that pieces meet over a fold
                        nn = [b @ n for b in bc]
                        for i in range(1, len(pp) - 1):
                            tri = [pp[0], pp[i], pp[i + 1]]
                            nv = [nn[0], nn[i], nn[i + 1]]
                            if np.cross(tri[1] - tri[0], tri[2] - tri[0]).dot(fnn) < 0:
                                tri, nv = tri[::-1], nv[::-1]
                            P.append(np.array(tri))
                            N.append(np.array(nv))
                            K.append(k)
                            M.append(mat)
        N = np.array(N)
        N /= np.maximum(np.linalg.norm(N, axis=2), 1e-12)[..., None]
        return dict(P=np.array(P), N=N, K=np.clip(np.array(K), 0, 1), M=np.array(M), base=base, tris=len(P))


def bary(uv, q):
    a, b, c = uv
    d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    x = ((b[1] - c[1]) * (q[0] - c[0]) + (c[0] - b[0]) * (q[1] - c[1])) / d
    y = ((c[1] - a[1]) * (q[0] - c[0]) + (a[0] - c[0]) * (q[1] - c[1])) / d
    return A(x, y, 1 - x - y)


def clip(poly, tri):
    if np.cross(np.r_[tri[1] - tri[0], 0], np.r_[tri[2] - tri[0], 0])[2] < 0:
        tri = tri[::-1]
    out = [p for p in poly]
    for i in range(3):
        a, b = tri[i], tri[(i + 1) % 3]
        e = b - a
        side = [e[0] * (p[1] - a[1]) - e[1] * (p[0] - a[0]) for p in out]
        new = []
        for j in range(len(out)):
            p, q, sp, sq = out[j], out[(j + 1) % len(out)], side[j], side[(j + 1) % len(out)]
            if sp >= 0:
                new.append(p)
            if (sp > 1e-9 and sq < -1e-9) or (sp < -1e-9 and sq > 1e-9):
                new.append(p + (q - p) * sp / (sp - sq))
        out = new
        if len(out) < 3:
            return []
    ar = sum(out[i][0] * out[(i + 1) % len(out)][1] - out[(i + 1) % len(out)][0] * out[i][1] for i in range(len(out)))
    return out if abs(ar) > 1e-5 else []


# ---------------------------------------------------------------- cloth that hangs

def hang(P0, rest, pinned, balls, wind=(0, 0, 0), stiff=1.0, steps=140, gravity=1.0, floor=.01, shear=.6, bend=.15):
    """Lets a grid of cloth settle: kept to its lengths, over balls and capsules ((p, q, rp, rq))."""
    P = P0.copy()
    prev = P.copy()
    R, C = P.shape[:2]
    pin = P0.copy()
    I = np.arange(R * C).reshape(R, C)
    links = []

    def add(a, b, k):
        links.append((a.ravel(), b.ravel(), k))
    add(I[:-1:2], I[1::2], 1), add(I[1:-1:2], I[2::2], 1)
    add(I[:, :-1:2], I[:, 1::2], stiff), add(I[:, 1:-1:2], I[:, 2::2], stiff)
    for r0 in (0, 1):
        for c0 in (0, 1):
            add(I[r0:-1:2, c0:-1:2], I[r0 + 1::2, c0 + 1::2], shear)
            add(I[r0:-1:2, c0 + 1::2], I[r0 + 1::2, c0:-1:2][:, :I[r0:-1:2, c0 + 1::2].shape[1]], shear)
    for k in range(4):
        add(I[k:-2:4], I[k + 2::4], bend), add(I[:, k:-2:4], I[:, k + 2::4], bend)
    rf = rest.reshape(-1, 3)
    L = [np.linalg.norm(rf[a] - rf[b], axis=1) for a, b, _ in links]
    P, prev, pinf, pinned = P.reshape(-1, 3), prev.reshape(-1, 3), pin.reshape(-1, 3), pinned.ravel()
    g = A(0, 0, -9.8 * gravity) + A(*wind)
    for step in range(steps):
        v = (P - prev) * .93
        prev = P.copy()
        P = P + v + g * .012 ** 2 * 1.6
        for _ in range(6):
            for (a, b, k), l in zip(links, L):
                d = P[b] - P[a]
                n = np.linalg.norm(d, axis=1) + 1e-9
                x = d * ((n - l) / n * .5 * k)[:, None]
                P[a] += x
                P[b] -= x
            P[pinned] = pinf[pinned]
        for p, q, rp, rq in balls:
            ab = q - p
            t = np.clip((P - p) @ ab / max(ab @ ab, 1e-9), 0, 1)
            c = p + t[:, None] * ab
            r = rp + (rq - rp) * t
            d = P - c
            n = np.linalg.norm(d, axis=1) + 1e-9
            m = (n < r) & ~pinned
            P[m] = c[m] + d[m] / n[m, None] * r[m, None]
        P[:, 2] = np.maximum(P[:, 2], floor)
        P[pinned] = pinf[pinned]
    return P.reshape(R, C, 3)


def push(P, balls):
    """Moves cloth out of what is under it."""
    P = P.copy()
    for p, q, rp, rq in balls:
        ab = q - p
        t = np.clip((P - p) @ ab / max(ab @ ab, 1e-9), 0, 1)
        d = P - (p + t[..., None] * ab)
        n = np.linalg.norm(d, axis=-1) + 1e-9
        r = rp + (rq - rp) * t
        P = np.where((n < r)[..., None], P - d + d / n[..., None] * r[..., None], P)
    return P


# ---------------------------------------------------------------- faces

FACE = dict(up=48, low=-52, tilt=0, ltilt=0, look=(0, 0), iris=1.0, pupil=1.0, brow=0, browtilt=0, browbend=0,
            jaw=0, smile=0, teeth=0, tongue=1, ear=(0, 0, 0), earL=None, earR=None, puff=0, nose=0, squash=0, scarf=0,
            upL=None, upR=None, lowL=None, lowR=None, browL=None, browR=None)


def eye(M, side, c, n, size, face, skin, iris, bone='head', up=(0, 0, 1), lash='#2a1c1c', white='#f7efdf', pupil='#1c1216',
        iris_r=52, pupil_r=32, brow=None, brow_len=(-50, 62), brow_beta=86, brow_out=1.16, brow_thick=.022, thick=1.13,
        lowskin=None, slant=0, morph=None, shine=(-.42, .5), lash_w=11, lash_tip=0, skin_at=None, brow_low=False):
    """An eye with lids that close over it. side: 1 its left, -1 its right. size: (half width, half height, bulge)."""
    n = unit(A(*n))
    u = unit(A(*up) - n * A(*up).dot(n))
    r = np.cross(u, n) * 1.0      # to the eye's right as seen, that is towards +x for a face looking at -y
    if r[0] < 0:
        r = -r
    out = r * side                # away from the nose
    if slant:
        a = rad(slant)
        out, u = out * math.cos(a) + u * math.sin(a), u * math.cos(a) - out * math.sin(a)
    c = A(*c)
    w, h, d = size
    mf = morph or (lambda p: p)

    def at(s, k=1.0):
        s = np.asarray(s, float) * k
        return mf(c + s[..., :1] * out * w + s[..., 1:2] * u * h + s[..., 2:] * n * d)

    ccw = side > 0

    def lid(al, be):
        al, be = np.radians(al), np.radians(be)
        return np.stack([np.sin(al), np.cos(al) * np.sin(be), np.cos(al) * np.cos(be)], -1)

    # the white
    t = np.arange(12) * 2 * math.pi / 12
    P = [np.stack([np.sin(a) * np.cos(t), np.sin(a) * np.sin(t), np.full(12, np.cos(a))], 1) for a in np.radians([95, 60])]
    s = M.grid(at(np.array(P)), bone, white, True, EYE, soft=1, flip=not ccw)
    M.cap(s.row(-1), at(A(0, 0, 1)), bone, white, EYE, 1, flip=not ccw)
    # iris, pupil and light, as caps on the ball about where it looks
    lx, lz = face['look']
    g = unit(A(lx * side, lz, 1))
    e1 = unit(np.cross(A(0, 1, 0), g))
    e2 = np.cross(g, e1)

    def disc(rr, k, col, mat, m=10, centre=None, ring2=None):
        gg = g if centre is None else centre
        a1 = unit(np.cross(A(0, 1, 0), gg))
        a2 = np.cross(gg, a1)
        t = np.arange(m) * 2 * math.pi / m
        a = rad(rr)
        q = gg * math.cos(a) + (np.outer(np.cos(t), a1) + np.outer(np.sin(t), a2)) * math.sin(a)
        ids = [M.vert(p, bone) for p in at(q, k)]
        if m >= 8:
            a = rad(rr * .55)
            q = gg * math.cos(a) + (np.outer(np.cos(t), a1) + np.outer(np.sin(t), a2)) * math.sin(a)
            i2 = [M.vert(p, bone) for p in at(q, k)]
            for i in range(m):
                j = (i + 1) % m
                f = [(ids[i], ids[j], i2[j]), (ids[i], i2[j], i2[i])]
                for x in f:
                    cc = col if ring2 is None or math.sin(t[i]) > -.2 else ring2
                    M.tri(*(x if ccw else x[::-1]), cc, mat, 1)
            ids = i2
        M.cap(ids, at(gg, k), bone, col, mat, 1, flip=not ccw)
    # lids
    S = 'L' if side > 0 else 'R'
    upA = face['up' + S] if face.get('up' + S) is not None else face['up']
    loA = face['low' + S] if face.get('low' + S) is not None else face['low']
    al = np.array([-88, -58, -28, 0, 28, 58, 88.])
    tl, tl2 = face['tilt'], face['ltilt']
    bu = upA + tl * np.sin(np.radians(al))          # tilt > 0: the inner end comes down (sly, cross)
    bl = loA + tl2 * np.sin(np.radians(al))
    bl = np.minimum(bl, bu)
    # The same points in every face, so that one face can melt into another: under a shut lid they are drawn in.
    if True:
        gap = (bu - bl).max()
        sunk, unlit = (.80 if gap <= 15 else 1.0), (.78 if gap <= 26 else 1.0)
        disc(iris_r * face['iris'] * (1 if sunk == 1 else .4), 1.034 * sunk, iris if isinstance(iris, str) else iris[0], EYE, 10, ring2=None if isinstance(iris, str) else iris[1])
        disc(pupil_r * face['iris'] * face['pupil'] * (1 if sunk == 1 else .4), 1.066 * sunk, pupil, EYE, 8)
        for size, way in ((9.5, 1), (4.5, -.75)):
            lit = unit(g + A(shine[0] * side * way, shine[1] * way, 0))
            # A light that a lid has come down over is put out.
            high = math.degrees(math.atan2(lit[1], lit[2]))
            over = high > np.interp(math.degrees(math.asin(lit[0])), al, bu) - 1 - size * .9 or high < np.interp(math.degrees(math.asin(lit[0])), al, bl) + 6
            disc(size, .78 if over else 1.095 * unlit, '#ffffff', GLOW, 6 if way == 1 else 5, lit)
    top = 118
    rows = [lid(al, lerp(np.full(7, float(top)), bu, t)) for t in (0, .36, .7, 1)]
    M.grid(at(np.array(rows), thick), bone, skin, False, FUR, soft=.7, flip=ccw)
    k = lash_tip * np.clip(np.sin(np.radians(al)), 0, 1)[:, None]
    e = [lid(al, bu), lid(al, bu - lash_w), lid(al, bu - lash_w)]
    e = np.array([at(e[0], thick), at(lid(al, bu - lash_w * np.cos(np.radians(al)) ** .5), thick + .015 + k), at(e[2], .98)])
    M.grid(e, bone, lash, False, FUR, soft=.3, flip=ccw)
    k = thick * .985
    M.grid(np.array([at(lid(al, bl), .98)] + [at(lid(al, lerp(bl, np.full(7, -112.), t)), k) for t in (0, .36, .7, 1)]), bone,
           lambda r, c: lash if r == 0 else (lowskin or skin), False, FUR, soft=.7, flip=ccw)
    if brow:
        a = np.linspace(*brow_len, 5)
        b0 = brow_beta + (face['brow' + S] if face.get('brow' + S) is not None else face['brow'])
        x = np.linspace(-1, 1, 5)
        b = b0 - face['browtilt'] * x      # browtilt > 0: the inner end rises (worried)
        b = b + face['browbend'] * (1 - x * x)
        # in the plane of the face, standing out from it
        th = brow_thick * np.array([.75, 1.1, 1.1, .8, .25])
        mid = np.stack([np.sin(np.radians(a)), np.sin(np.radians(np.clip(b, 0, 90))) + np.maximum(b - 90, 0) / 57 - .0 * x * x, np.cos(np.radians(a)) * .45 + .25], -1)
        mid[:, 1] -= .18 * x * x
        m = at(mid * A(1, 1, 1) * A(1, brow_out, 1))
        if b0 - brow_beta < -28:
            # squeezed down on to the shut lid
            al, be = np.linspace(-52, 52, 5), 40 - face['browtilt'] * x * .8
            m = at(lid(al, be), thick + .06)
            th = th * 1.25
        elif brow_low:
            # heavy brows that sit right on the lids
            al, be = np.linspace(-50, 54, 5), 70 + (b0 - brow_beta) * .75 - face['browtilt'] * x + face['browbend'] * (1 - x * x) * .6 - 5 * x * x
            m = at(lid(al, be), thick + .05)
        elif skin_at:
            # lay it on the forehead, wherever the face has moved it to
            f, o = skin_at
            d = m - o
            d /= np.linalg.norm(d, axis=1)[:, None]
            m = cast(f, np.zeros(3), d) + o + d * brow_thick * .35
        cs = []
        for i in range(5):
            cs.append([m[i] - u * th[i], m[i] + n * th[i] * .9, m[i] + u * th[i], m[i] - n * th[i]])
        s = M.grid(np.array(cs), bone, brow, True, FUR, soft=.35, flip=not ccw)
        M.cap(s.row(0), m[0], bone, brow, FUR, .3, flip=ccw)
        M.cap(s.row(-1), m[-1] + (m[-1] - m[-2]) * .35, bone, brow, FUR, .3, flip=not ccw)


def ear(M, side, base, along, face_dir, rows, w, back, inner, rim=None, soft=.45, dish=.5, thick=.02, tipcol=None, tipn=0, wide=.42):
    """An ear. rows: (how far along, half width, how far it curls forward). Its hollow faces face_dir.
    w: weights by row. Returns the grid: columns 0-3 are its back."""
    along = unit(A(*along))
    f = unit(A(*face_dir) - along * A(*face_dir).dot(along))
    s = np.cross(along, f)
    if s[0] * side < 0:
        s = -s
    base = A(*base)
    P = []
    for i, (t, hw, fw) in enumerate(rows):
        c = base + along * t + f * fw
        th = max(thick, hw * .3)
        P.append([c + s * hw + f * 0, c + s * hw * max(.55, wide * 1.12) - f * th, c - s * hw * max(.55, wide * 1.12) - f * th, c - s * hw, c - s * hw * wide - f * th * (1 - dish) * .2 - f * th * dish, c + s * hw * wide - f * th * (1 - dish) * .2 - f * th * dish])
    n = len(rows)
    fl = (np.cross(s, f).dot(along) > 0)

    def col(r, c):
        if c < 3:
            return tipcol if tipcol and r >= n - 1 - tipn else back
        return inner if c == 4 or rim is None else rim
    g = M.grid(np.array(P), w, col, True, FUR, soft=soft, flip=fl)
    M.cap(g.row(-1), np.mean(P[-1], 0) + along * rows[-1][1] * .5, w if isinstance(w, (str, dict)) else w[-1], tipcol or back, FUR, soft, flip=fl)
    return g


def paw(M, side, wrist, d, palm, bone, col, curl=.25, size=1.0, pad=None, thumb=True, spread=1.0, fingers=3, claw=None, flen=1.0, fbone=None):
    """A soft paw: a palm, three stubby fingers and a thumb. d: which way it points; palm: which way the palm faces.
    curl 0 open, 1 a fist."""
    d = unit(A(*d))
    p = unit(A(*palm) - d * A(*palm).dot(d))
    x = np.cross(d, p)      # across the palm
    if x.dot(A(0, -1, 0)) < 0:
        x = -x              # towards the thumb
    w = A(*wrist)
    k = size
    path = [w - d * .012 * k, w + d * .025 * k, w + d * .068 * k]
    s = M.tube(path, [(.03 * k, .026 * k), (.046 * k, .032 * k), (.045 * k, .025 * k)], bone, col, n=8, up=p, tip=.008 * k, phase=math.pi / 8)

    def digit(o, dd, L, r, cu, n=4, fb=fbone or bone):
        a = 0
        pts = [o]
        q = o
        for j, f in enumerate((.55, .45)):
            a += cu * (55, 95)[j]
            q = q + (dd * math.cos(rad(a)) + p * math.sin(rad(a))) * L * f
            pts.append(q)
        M.tube(pts, [r, r * 1.1, r * .78], fb, col, n=n, up=p, tip=r * .5, tipcol=claw, soft=.6)
    for i in range(fingers):
        t = (i - (fingers - 1) / 2) * (2 / max(fingers - 1, 1) if fingers > 1 else 0)
        o = w + d * (.062 - .008 * t * t) * k + x * t * .031 * k
        digit(o, unit(d + x * t * .2 * spread), (.062 - .006 * abs(t)) * k * flen, .0185 * k, curl)
    if thumb:
        digit(w + d * .022 * k + x * .036 * k, unit(d * .55 + x * .8 + p * (.1 + .5 * curl)), .055 * k * flen, .0175 * k, curl * .6, fb=bone)
    return s


def rings(rows, n, cy=0., phase=0.):
    """Rings up a body. rows: (height, half width, how far in front, how far behind). Column 0 is in front, then to its left."""
    th = np.arange(n) * 2 * math.pi / n + phase
    c = np.cos(th)
    return np.array([np.stack([np.sin(th) * w, cy - c * np.where(c > 0, f, b), np.full(n, float(z))], 1) for z, w, f, b in rows])


def rounds(f, axis, n=16):
    """Rings of a head, cast on to its shape. axis: (place on the axis, how far the ring opens from straight ahead).
    Column 0 is under the chin, n/2 on top; the columns up to n/2 are its left side."""
    th = np.arange(n) * 2 * math.pi / n
    P = []
    for o, a in axis:
        d = np.stack([np.sin(th) * math.sin(rad(a)), np.full(n, -math.cos(rad(a))), -np.cos(th) * math.sin(rad(a))], 1)
        P.append(cast(f, A(*o), d))
    return np.array(P)


def pull(P, moves):
    """Pulls single points of a head out, the same on both sides: (row, column, how far)."""
    n = P.shape[1]
    for r, j, d in moves:
        P[r, j] += A(*d)
        if j % (n // 2):
            P[r, n - j] += A(*d) * A(-1, 1, 1)
    return P


def jaw(M, hinge, prof, turn, fur, inside, tongue, tip=.012, flat=2.4, bone='head', cols=6):
    """The lower jaw: a scoop on a hinge. prof: (how far forward, half width, depth, how high its rim is)."""
    J = rx(turn)
    P = []
    for y, w, z, up in prof:
        t = np.linspace(-1, 1, cols)
        row = [A(x * w, -y, up - z * (1 - abs(x) ** flat)) for x in t]
        row += [A(w * .5, -y, up - .004), A(-w * .5, -y, up - .004)]
        P.append(row)
    P = np.array(P) @ J.T + A(*hinge)
    g = M.grid(P, bone, lambda r, c: fur if c < cols - 1 else (inside if c != cols else tongue), True, FUR, flip=False)
    M.cap(g.row(-1), P[-1].mean(0) + J @ A(0, -tip, 0), bone, fur, FUR)
    if True:
        # the dark of the open mouth, between the lips; shut, it is folded away inside
        rim = lambda R: np.array([A(-w * .84, -y, up) for y, w, z, up in prof] + [A(0, -prof[-1][0] + tip * .3, prof[-1][3])] + [A(w * .84, -y, up) for y, w, z, up in prof[::-1]]) @ R.T + A(*hinge)
        a, b = rim(np.eye(3)), rim(J)
        if turn <= 3:
            c = A(*hinge) - A(0, prof[-1][0] * .45, -.012)
            a, b = c + (a - c) * .35, c + (b - c) * .35
        M.grid(np.array([a + A(0, 0, .004), lerp(a, b, .58), b]), bone, lambda r, c: tongue if r == 1 and abs(c - (len(a) - 2) / 2) < 2.1 else inside, False, FUR, soft=.6)
    return g


def leg_loops(M, body, n=12, z=.47, y=.01, w='hips'):
    """Splits the bottom ring of a body into two loops for the legs to grow from."""
    c = M.vert((0, y, z), w)
    r = body.row(0)
    h = n // 2
    return r[0:h + 1] + [c], r[h:n] + [r[0], c]


def strip(M, rest, bone, col, back, post):
    """A loose piece of cloth with two sides, that `post(places, pose)` settles."""
    g = M.grid(rest, bone, col, False, CLOTH)
    g2 = M.grid(rest, bone, back, False, CLOTH, flip=True)

    def f(out, pose):
        q = post(out[g.idx], pose)
        n = np.cross(np.gradient(q, axis=1), np.gradient(q, axis=0))
        n /= np.linalg.norm(n, axis=2)[..., None] + 1e-9
        out[g.idx] = q
        out[g2.idx] = q - n * .005
    M.posts.append(f)
    return g


def _mouth(skull, H, bend, oy, z, a, k=1.0):
    """Points on a muzzle at height z, all round it: a is 0 in front, 90 at its left side."""
    a = np.radians(a)
    o = np.stack([np.zeros_like(a), np.full_like(a, oy), z], -1)
    d = np.stack([np.sin(a), -np.cos(a), np.zeros_like(a)], -1)
    p = cast(skull, o, d)
    return bend(o + (p - o) * k + H)


def lips(M, skull, H, bend, oy, z0, left, right, reach=104, col='#4a2323', w=.0038, dip=0., bone='head', n=11, out=.003, gape=0.):
    """The line of a shut mouth: one clean curve. left, right: how far each corner lifts (metres). gape: how far its lower edge comes
    down in the middle, to meet the open jaw."""
    a = np.linspace(-reach, reach, n)
    t = np.abs(np.sin(np.radians(a))) / math.sin(rad(min(reach, 90)))
    z = z0 + np.where(a > 0, left, right) * t ** 2.2 - dip * np.exp(-(a / 26) ** 2)
    th = w * np.interp(np.abs(a), [0, reach * .55, reach * .9, reach], [.8, 1.0, .9, .25])
    P = np.array([_mouth(skull, H, bend, oy, z + th, a), _mouth(skull, H, bend, oy, z - th - gape * np.cos(np.radians(a) * 90 / reach) ** .7, a)])
    c = H + A(0, oy, z0)
    d = P - c
    # Open, it stands clear of the muzzle's flat faces, which bulge between its points.
    far = np.array([[.35], [1.]]) * gape * .52 * np.cos(np.radians(a) * 90 / reach) ** .5 if gape else 0
    P = P + d / np.linalg.norm(d, axis=2)[..., None] * (out + far)[..., None] if gape else P + d / np.linalg.norm(d, axis=2)[..., None] * out
    M.grid(P, bone, col, False, CLOTH, flip=True, soft=1)


def gritted(M, skull, H, bend, oy, z0, reach=74, h=.030, k=.95, n=9, bone='head', shown=True):
    """Clenched teeth: a band that follows the muzzle, just inside the lip; not shown, it is folded away inside."""
    a = np.linspace(-reach, reach, n)
    top = _mouth(skull, H, bend, oy, np.full(n, z0), a, k if shown else .55)
    low = top - A(0, 0, 1) * ((h if shown else .004) * np.cos(np.radians(a * .75)))[:, None]
    lift = .006 if shown else .012
    M.grid(np.array([top + A(0, 0, lift), low + A(0, 0, 0 if shown else .012)]), bone, lambda r, c: TOOTH_ if c % 2 else '#e9dcc2', False, EYE, flip=True, soft=.5)


TOOTH_ = '#fff6e4'


def mouth_point(skull, H, bend, oy, z, a):
    return _mouth(skull, H, bend, oy, np.array([float(z)]), np.array([float(a)]))[0]
