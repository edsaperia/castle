"""Shared tools for design C, "True to the animal" (issue #107).

Characters face -Y, Z is up, +X is the character's left (names end L), units are metres.
Every surface is laid by hand as rings of points, so each facet is placed on purpose.
Colour borders (a fox's white mask, a trim) are cut into the mesh as real edges.
A small skeleton with linear skinning and two-bone reach poses it; Blender only draws.
"""
import math, os, sys
import numpy as np

# ------------------------------------------------------------------ small maths
def V(*a): return np.array(a if len(a) > 1 else a[0], float)
def unit(v):
    v = np.asarray(v, float); n = np.linalg.norm(v); return v / n if n > 1e-12 else v
def lerp(a, b, t): return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t
def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rot(axis, deg):
    a = unit({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}.get(axis, axis) if isinstance(axis, str) else axis)
    t = math.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K
def euler(x=0, y=0, z=0):
    """Pitch about x (positive: the front goes up... see `R`), then roll about y, then turn about z."""
    return rot('z', z) @ rot('y', y) @ rot('x', x)
def srgb(h):
    """'#rrggbb' to linear."""
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def curve(xs, ys, x):
    """Smooth monotone-ish interpolation (PCHIP) of a table."""
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(np.asarray(xs, float), np.asarray(ys, float), axis=0)(x)
def spline(pts, n):
    """n points evenly spread along a smooth curve through pts."""
    from scipy.interpolate import CubicSpline
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    if len(pts) == 2: return np.linspace(pts[0], pts[1], n)
    cs = CubicSpline(d, pts); q = cs(np.linspace(0, d[-1], 200))
    e = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, e[-1], n), e, q[:, i]) for i in range(3)], 1)

# ------------------------------------------------------------------ meshes
class Mesh:
    def __init__(s, v=(), f=(), c='#888888', m='fur'):
        s.v = np.array(v, float).reshape(-1, 3); s.f = [tuple(x) for x in f]
        s.c = [c] * len(s.f); s.m = [m] * len(s.f); s.w = [{} for _ in s.v]; s.smooth = False; s.shade = None
    def copy(s):
        o = Mesh(s.v.copy(), s.f); o.c = list(s.c); o.m = list(s.m); o.w = [dict(x) for x in s.w]; o.smooth = s.smooth; o.shade = s.shade; return o
    def __add__(s, o):
        r = s.copy(); n = len(r.v); r.v = np.vstack([r.v, o.v]); r.f += [tuple(i + n for i in x) for x in o.f]
        r.c += o.c; r.m += o.m; r.w += [dict(x) for x in o.w]; return r
    def move(s, d): s.v = s.v + V(d); return s
    def turn(s, R, about=(0, 0, 0)): a = V(about); s.v = (s.v - a) @ np.asarray(R).T + a; return s
    def size(s, k, about=(0, 0, 0)): a = V(about); s.v = (s.v - a) * np.asarray(k, float) + a; return s
    def bend(s, fn): s.v = np.array([fn(p) for p in s.v], float); return s
    def bump(s, at, r, by, both=True):
        """Pull the surface near `at` by the vector `by`, fading out at r."""
        for sx in ((1, -1) if both and abs(at[0]) > 1e-6 else (1,)):
            a = V(at) * [sx, 1, 1]; b = V(by) * [sx, 1, 1]
            k = np.clip(1 - np.linalg.norm(s.v - a, axis=1) / r, 0, 1); k = k * k * (3 - 2 * k)
            s.v = s.v + k[:, None] * b
        return s
    def mirror(s):
        o = s.copy(); o.v = o.v * [-1, 1, 1]; o.f = [tuple(reversed(x)) for x in o.f]
        sw = lambda n: n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]] if n.endswith(('.L', '.R')) else n
        o.w = [{sw(k): x for k, x in d.items()} for d in o.w]; return o
    def both(s): return s + s.mirror()
    def flip(s): s.f = [tuple(reversed(x)) for x in s.f]; return s
    def paint(s, c, where=None, m=None):
        """c: a colour, or a function of a face's middle."""
        for i, f in enumerate(s.f):
            p = s.v[list(f)].mean(0)
            if where is None or where(p):
                s.c[i] = c(p) if callable(c) else c
                if m: s.m[i] = m
        return s
    def tri(s):
        F, C, M_ = [], [], []
        for f, c, m in zip(s.f, s.c, s.m):
            if len(f) == 3: q = [f]
            elif len(f) == 4:
                a, b, d, e = f; P = s.v
                da = np.linalg.norm(P[a] - P[d]); db = np.linalg.norm(P[b] - P[e])
                # the shorter diagonal; on a tie, by position, so that the two sides match
                q = [(a, b, d), (a, d, e)] if da < db - 1e-6 or (abs(da - db) <= 1e-6 and abs(P[a][0]) + abs(P[d][0]) <= abs(P[b][0]) + abs(P[e][0])) else [(a, b, e), (b, d, e)]
            else: q = [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)]
            for t in q:
                if len(set(t)) == 3 and np.linalg.norm(np.cross(s.v[t[1]] - s.v[t[0]], s.v[t[2]] - s.v[t[0]])) > 1e-9:
                    F.append(t); C.append(c); M_.append(m)
        s.f, s.c, s.m = F, C, M_; return s
    def weld(s, eps=1e-5):
        key = {}; idx = []; keep = []
        for i, p in enumerate(s.v):
            k = tuple(np.round(p / eps).astype(int))
            if k not in key: key[k] = len(keep); keep.append(i)
            idx.append(key[k])
        s.v = s.v[keep]; s.w = [s.w[i] for i in keep]; s.f = [tuple(idx[i] for i in f) for f in s.f]; return s
    def cut(s, fn, c, m=None, only=None, snap=.22):
        """Cut the faces along fn(point) = 0 and give those where fn > 0 the colour c."""
        s.tri(); d = np.array([fn(p) for p in s.v], float)
        E = {tuple(sorted((f[i], f[(i + 1) % 3]))) for f in s.f for i in range(3)}
        mv = {}
        for a, b in E:
            if d[a] * d[b] < 0:
                t = d[a] / (d[a] - d[b])
                for i, tt, j in ((a, t, b), (b, 1 - t, a)):
                    if tt < snap and (i not in mv or tt < mv[i][0]): mv[i] = (tt, s.v[i] + (s.v[j] - s.v[i]) * tt)
        for i, (_, p) in mv.items(): s.v[i] = p; d[i] = 0
        new, vs, ws = {}, list(s.v), s.w
        def mid(a, b):
            k = tuple(sorted((a, b)))
            if k not in new:
                t = d[a] / (d[a] - d[b]); new[k] = len(vs); vs.append(vs[a] + (vs[b] - vs[a]) * t)
                ws.append(dict(ws[a]))
            return new[k]
        F, C, M_ = [], [], []
        for f, c0, m0 in zip(s.f, s.c, s.m):
            sg = [0 if abs(d[i]) < 1e-9 else (1 if d[i] > 0 else -1) for i in f]
            def put(t, side):
                yes = side > 0 and (only is None or (isinstance(c0, str) and c0 in only))
                F.append(t); C.append(c if yes else c0); M_.append(m if yes and m else m0)
            if min(sg) >= 0 or max(sg) <= 0: put(f, sum(sg)); continue
            for k in range(3):
                a, b, e = f[k], f[(k + 1) % 3], f[(k + 2) % 3]; x, y, z = sg[k], sg[(k + 1) % 3], sg[(k + 2) % 3]
                if x == 0 and y * z < 0:
                    p = mid(b, e); put((a, b, p), y); put((a, p, e), z); break
                if x * y < 0 and x * z < 0:
                    p, q = mid(a, b), mid(a, e); put((a, p, q), x); put((p, b, e), y); put((p, e, q), y); break
        s.v = np.array(vs); s.f, s.c, s.m = F, C, M_; s.w = ws; return s
    def hit(s, o, d, far=False):
        """Where a ray meets the surface: point and normal."""
        o, d = V(o), unit(d); best = None
        for f in s.f:
            for i in range(1, len(f) - 1):
                a, b, c = s.v[f[0]], s.v[f[i]], s.v[f[i + 1]]; e1, e2 = b - a, c - a; p = np.cross(d, e2); det = e1 @ p
                if abs(det) < 1e-14: continue
                t = o - a; u = t @ p / det
                if u < -1e-7 or u > 1 + 1e-7: continue
                q = np.cross(t, e1); w = d @ q / det
                if w < -1e-7 or u + w > 1 + 1e-7: continue
                k = e2 @ q / det
                if k > 1e-9 and (best is None or (k > best[0]) == far): best = (k, unit(np.cross(e1, e2)))
        if best is None: return None
        n = best[1]; return o + d * best[0], (n if n @ d < 0 else -n) if not far else (n if n @ d > 0 else -n)

def loft(rings, c='#888888', m='fur', caps=(True, True), closed=True):
    """Rings of equal length, joined; order each ring anticlockwise seen from the far end looking back."""
    n = len(rings[0]); v = np.vstack(rings); f = []
    for r in range(len(rings) - 1):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n; f.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    s = Mesh(v, f, c, m)
    for end, r in ((0, 0), (1, len(rings) - 1)):
        if caps[end] and closed:
            k = len(s.v); s.v = np.vstack([s.v, np.mean(rings[r], 0)]); s.w.append({})
            for i in range(n):
                a, b = r * n + i, r * n + (i + 1) % n
                s.f.append((b, a, k) if end == 0 else (a, b, k)); s.c.append(c); s.m.append(m)
    return s
def frames(path, up=(0, 0, 1)):
    path = np.asarray(path, float); T = np.gradient(path, axis=0); out = []; prev = None
    for t in T:
        t = unit(t); u = V(up) if prev is None else prev; u = u - t * (u @ t)
        if np.linalg.norm(u) < 1e-3: u = V(0, 1, 0) - t * t[1]
        u = unit(u); prev = u; out.append((t, np.cross(u, t), u))
    return out
def tube(path, r, n=8, c='#888888', m='fur', up=(0, 0, 1), caps=(True, True), phase=0., shape=None):
    """A tube along a path; r: one radius, or a list of radii or of (across, along up)."""
    path = np.asarray(path, float); R = []
    rr = [r] * len(path) if np.isscalar(r) else r
    for k, (p, (t, s, u)) in enumerate(zip(path, frames(path, up))):
        a, b = (rr[k], rr[k]) if np.isscalar(rr[k]) else rr[k]
        R.append([p + s * a * math.cos(q) * (shape(k, q) if shape else 1) + u * b * math.sin(q) * (shape(k, q) if shape else 1) for q in (phase + 2 * math.pi * i / n for i in range(n))])
    return loft(np.array(R), c, m, caps)
def ovals(stations, ys, half=(0, 28, 56, 84, 112, 146, 180), c='#888888', m='fur', caps=(True, True)):
    """A head or trunk along Y. stations: y, top, bottom, half width, height of the widest, squareness."""
    S = np.array(stations, float); o = np.argsort(S[:, 0]); S = S[o]; R = []
    for y in ys:
        _, zt, zb, w, zm, e = np.r_[y, curve(S[:, 0], S[:, 1:], y)]; pts = []
        for a in list(half) + [360 - h for h in half[-2:0:-1]]:
            t = math.radians(a); sx, cz = math.sin(t), math.cos(t); q = 2 / e
            x = w * abs(sx) ** q * (1 if sx > 0 else -1) if abs(sx) > 1e-9 else 0; h = (zt - zm) if cz > 0 else (zm - zb)
            pts.append((x, y, zm + h * abs(cz) ** q * (1 if cz > 0 else -1)))
        R.append(pts)
    return loft(np.array(R), c, m, caps).flip()
def ball(at, r, n=8, k=5, c='#888888', m='fur'):
    r = np.broadcast_to(r, 3); R = []
    for i in range(1, k):
        t = math.pi * i / k
        R.append([V(at) + r * V(math.sin(t) * math.cos(q), math.sin(t) * math.sin(q), -math.cos(t)) for q in (2 * math.pi * j / n for j in range(n))])
    s = loft(np.array(R), c, m, (True, True)); s.v[-2] = V(at) - r * [0, 0, 1]; s.v[-1] = V(at) + r * [0, 0, 1]; return s
def box(at, size, c='#888888', m='leather', R=None, taper=1.):
    a, b, h = np.array(size, float) / 2; q = [(-a, -b), (a, -b), (a, b), (-a, b)]
    s = loft(np.array([[(x, y, -h) for x, y in q], [(x * taper, y * taper, h) for x, y in q]]), c, m)
    if R is not None: s.turn(R)
    return s.move(at)
def sheet(grid, thick=.006, c='#333333', lining=None, m='cloth', trim=None, edge=None, inward=None, lined=99):
    """Cloth: a grid of points (rows down, columns across) with a lining and turned edges.
    trim(r, c) of a face gives another colour for it."""
    G = np.array(grid, float); a, b = G.shape[:2]; N = np.zeros_like(G)
    du = np.gradient(G, axis=1); dv = np.gradient(G, axis=0); N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    if inward is not None:                       # make N point to the outside
        if np.sum((G - V(inward)) * N) < 0: N = -N; fl = True
        else: fl = False
    else: fl = False
    lining = lining or c; edge = edge or c
    s = Mesh(np.vstack([G.reshape(-1, 3), (G - N * thick).reshape(-1, 3)]), [], c, m); o = a * b
    def q(i, j): return i * b + j
    def add(f, col):
        s.f.append(tuple(reversed(f)) if fl else f); s.c.append(col); s.m.append(m)
    for i in range(a - 1):
        for j in range(b - 1):
            col = (trim(i, j) if trim else None) or c
            add((q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)), col)
            if i < lined: add((o + q(i, j), o + q(i + 1, j), o + q(i + 1, j + 1), o + q(i, j + 1)), lining)
    for i in range(a - 1):
        for j, d in ((0, 1), (b - 1, -1)):
            f = (q(i, j), q(i + 1, j), o + q(i + 1, j), o + q(i, j)); add(f if d > 0 else tuple(reversed(f)), edge)
    for j in range(b - 1):
        for i, d in ((0, -1), (a - 1, 1)):
            f = (q(i, j), q(i, j + 1), o + q(i, j + 1), o + q(i, j)); add(tuple(reversed(f)) if d > 0 else f, edge)
    # winding of the rims follows the grid; fix by test against the sheet's own normal is not needed: both sides are drawn
    return s
def tuft(root, tip, width, c, side=(1, 0, 0), lift=.35, m='fur'):
    """A lock of fur: a slim faceted blade, five corners."""
    root, tip = V(root), V(tip); d = tip - root; s = unit(V(side) - unit(d) * (V(side) @ unit(d))); n = np.cross(s, unit(d))
    b = root + d * .35
    return Mesh([root - s * width * .35, root + s * width * .35, b + s * width * .5, tip, b - s * width * .5, b + n * width * lift, b - n * width * lift],
        [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5), (1, 0, 6), (2, 1, 6), (3, 2, 6), (4, 3, 6), (0, 4, 6)], c, m)

# ------------------------------------------------------------------ faces
def eye(r, at, look=(0, -1, 0), up=(0, 0, 1), iris='#d9912b', pupil=(24, 24), ring=46, gaze=(0, 0), dark='#160f10', white=None,
        lid='#c8642a', line='#1a1113', open_=1., lower=0., tilt=0., shine=1., n=10, lidw=1.05, side=1, rim=62, flat=.74):
    """An eye that can act. gaze: degrees to its left and up. open_: upper lid (1 open, 0 shut, over 1 wide).
    lower: how far the lower lid is raised, 0 to 1. tilt: degrees, positive drops the inner corner (sly), negative the outer (afraid)."""
    shut = float(smooth(.45, .15, open_)); ball_k = 1 - .16 * shut; lidw = lidw - .05 * shut; bulge = 1 - shut
    look = unit(look); up = unit(V(up) - look * (V(up) @ look)); sx = np.cross(look, up)  # sx: the eye's right seen from outside-in
    B = np.stack([sx, look, up], 1)
    def P(p): return V(at) + r * (B @ (V(p) * [1, flat, 1]))
    def cone(ax, ay, off, k=1.):
        g = rot((0, 0, 1), off[0]) @ rot((1, 0, 0), off[1]); out = []
        for i in range(n):
            q = 2 * math.pi * i / n; h = math.hypot(math.sin(math.radians(ax)) * math.cos(q), math.sin(math.radians(ay)) * math.sin(q))
            out.append(P(ball_k * k * (g @ V(math.sin(math.radians(ax)) * math.cos(q), math.sqrt(max(0, 1 - h * h)), math.sin(math.radians(ay)) * math.sin(q)))))
        return out
    g = (gaze[0] * 1., gaze[1] * 1.)
    rings = [cone(pupil[0], pupil[1], g), cone(ring, ring, g), cone(86, 86, (0, 0))]
    s = Mesh([P(ball_k * rot((0, 0, 1), g[0]) @ rot((1, 0, 0), g[1]) @ V(0, 1, 0))], [], dark, 'eye'); s.v = np.vstack([s.v] + rings); s.w = [{} for _ in s.v]
    for i in range(n):
        j = (i + 1) % n; s.f.append((0, 1 + j, 1 + i)); s.c.append('#0a0708'); s.m.append('eye')
        for k, col in enumerate((iris, white or dark)):
            a, b = 1 + k * n, 1 + (k + 1) * n; s.f.append((a + i, a + j, b + j, b + i)); s.c.append(col if not callable(col) else col(i / n)); s.m.append('eye')
    s.smooth = True
    # catch-lights sit on the ball and stay up and to the character's right as the eye turns
    if shine:
        top = lerp(-52, rim, min(open_, 1)); bot = lerp(-rim, 14, lower)
        for (dx, dz, rr) in ((-20 * 1, 22, 11 * shine), (16, -20, 5 * shine)):
            if dz + gaze[1] * .5 + rr * .5 > top - abs(tilt) * .4 or dz + gaze[1] * .5 - rr * .5 < bot: continue
            q = V(math.sin(math.radians(dx + g[0] * .5)), 0, math.sin(math.radians(dz + g[1] * .5))); q[1] = math.sqrt(1 - q[0] ** 2 - q[2] ** 2)
            c0 = q * 1.015; a = unit(np.cross(q, (0, 0, 1))); b = np.cross(a, q); k = math.sin(math.radians(rr)); h = Mesh([P(c0 + (a * math.cos(t) + b * math.sin(t)) * k) for t in (2 * math.pi * i / 6 for i in range(6))], [(0, 1, 2, 3, 4, 5)], '#ffffff', 'shine')
            s = s + h
    # lids: skins that slide over the ball about its cross axis, with a dark edge
    def lidskin(edge, back, tilt, upper):
        e1 = edge + (9 if upper else -6); rows = [back, lerp(back, e1, .36), lerp(back, e1, .70), e1, edge]; R = []; T = rot((0, 1, 0), tilt * side)
        for k, a in enumerate(rows):
            rad = lidw + (.0, .05, .06, .03, .015)[k] * bulge; row = []
            for i in range(n // 2 + 2):
                t = math.pi * i / (n // 2 + 1); a_ = math.radians(float(a))
                w = math.sin(t); e = V(-math.cos(t), w * math.cos(a_), w * math.sin(a_)) * rad; row.append(P(T @ e))
            R.append(row)
        L = loft(np.array(R), lid, 'fur', (False, False), closed=False)
        if not upper: L.flip()
        nn = n // 2 + 1
        for k in range(len(L.f)):
            if k >= nn * 3: L.c[k] = line
        return L
    s = s + lidskin(lerp(-52, rim, open_) if open_ <= 1 else rim + (open_ - 1) * 60, 100, tilt, True) + lidskin(lerp(-rim, 14, lower), -100, tilt * .5, False)
    return s
def ribbon(points, width, c, m='fur', normal=None, lift=.002):
    """A tapering strip through points (each with its own normal), for mouths, seams and straps."""
    P = [V(p) for p, _ in points]; N = [unit(n) for _, n in points]; T = np.gradient(np.array(P), axis=0); v = []; f = []
    w = [width] * len(P) if np.isscalar(width) else width
    for p, n, t, k in zip(P, N, T, w):
        s = unit(np.cross(n, t)); v += [p + n * lift + s * k / 2, p + n * lift - s * k / 2]
    for i in range(len(P) - 1): f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    return Mesh(v, f, c, m)
def strap(points, width, thick, c, m='leather'):
    """A belt or strap with thickness lying on a surface: points with normals."""
    P = [V(p) for p, _ in points]; N = [unit(n) for _, n in points]; T = np.gradient(np.array(P), axis=0); R = []
    for p, n, t in zip(P, N, T):
        s = unit(np.cross(n, t)); h = s * width / 2; R.append([p - h - n * thick, p + h - n * thick, p + h + n * thick, p - h + n * thick])
    return loft(np.array(R), c, m)
def ear(base, tip, width, depth, out, c, inner, rows=6, tipc=None, tipat=.7, prof=None, face=(0, -1, 0), curl=0., rim=.8, m='fur'):
    """A cupped ear. face: the way its hollow looks. prof: half width along its length, 0 to 1."""
    base, tip = V(base), V(tip); ax = tip - base; L = np.linalg.norm(ax); ax /= L; face = unit(V(face) - ax * (V(face) @ ax)); side = np.cross(ax, face)
    prof = prof or (lambda t: math.sin(math.pi * min(1, .36 + .64 * t) ) ** .8 if t < 1 else 0)
    v = []; ts = np.linspace(0, 1, rows + 1)
    for t in ts[:-1]:
        w = width * prof(t); p = base + ax * L * t + V(out) * math.sin(math.pi * t) + face * curl * t * t; d = depth * (1 - t * .75)
        v += [p + side * w, p - side * w, p - face * d + side * w * .5, p - face * d - side * w * .5, p + side * w * rim + face * .002, p - side * w * rim + face * .002, p - face * d * .55]
    v.append(tip + face * curl); T = len(v) - 1; s = Mesh(v, [], c, m)
    def add(f, col): s.f.append(f); s.c.append(col); s.m.append(m)
    for r in range(rows):
        a = r * 7; last = r == rows - 1; b = a + 7; oc = tipc if tipc and ts[r] >= tipat - 1e-6 else c
        for i, j, col in ((0, 2, oc), (2, 3, oc), (3, 1, oc), (4, 0, oc), (1, 5, oc), (6, 4, inner), (5, 6, inner)):
            add((a + j, a + i, T) if last else (a + j, a + i, b + i, b + j), col)
    return s.flip()

# ------------------------------------------------------------------ skeleton
class Rig:
    def __init__(s): s.b = {}
    def bone(s, name, parent, head, tail): s.b[name] = (parent, V(head), V(tail)); return s
    def pair(s, name, parent, head, tail):
        for e, k in (('.L', 1), ('.R', -1)):
            p = parent[:-2] + e if parent.endswith('.L') else parent
            s.bone(name + e, p, V(head) * [k, 1, 1], V(tail) * [k, 1, 1])
    def weigh(s, mesh, names, power=4.):
        """Bind to the nearest of the named bones, with soft joins."""
        for i, p in enumerate(mesh.v):
            d = []
            for n in names:
                _, a, b = s.b[n]; t = np.clip((p - a) @ (b - a) / max((b - a) @ (b - a), 1e-9), 0, 1); d.append(np.linalg.norm(p - a - (b - a) * t) + 1e-4)
            w = np.array(d) ** -power; w /= w.sum(); w[w < .04] = 0; w /= w.sum()
            mesh.w[i] = {n: x for n, x in zip(names, w) if x > 0}
        return mesh
class Pose:
    """Rotations by bone, each about its own head in its parent's frame (axes: the rest pose's X, Y, Z)."""
    def __init__(s, rig, root=(0, 0, 0), turn=None): s.rig = rig; s.R = {}; s.root = V(root); s.turn = np.eye(3) if turn is None else turn; s.pivot = V(0, 0, 0); s.G = {}
    def set(s, name, x=0, y=0, z=0, mat=None):
        s.R[name] = mat if mat is not None else euler(x, y, z); s.G = {}; return s
    def pair(s, name, x=0, y=0, z=0): s.set(name + '.L', x, y, z); return s.set(name + '.R', x, -y, -z)
    def world(s, name):
        if name is None: return s.turn, s.root + s.pivot - s.turn @ s.pivot
        if name in s.G: return s.G[name]
        p, h, _ = s.rig.b[name]; PR, Pt = s.world(p); R = PR @ s.R.get(name, np.eye(3)); t = PR @ h + Pt - R @ h
        s.G[name] = (R, t); return R, t
    def at(s, name, p=None, tail=False):
        R, t = s.world(name); q = s.rig.b[name][2 if tail else 1] if p is None else V(p); return R @ q + t
    def face(s, name, R):
        """Give a bone a rotation in the world's axes, whatever its parents do."""
        PR, _ = s.world(s.rig.b[name][0]); return s.set(name, mat=PR.T @ R)
    def reach(s, a, b, target, pole, hinge=(1, 0, 0), roll=0):
        """Two bones a, b reach so that b's tail is at target, bending towards pole."""
        s.R.pop(a, None); s.R.pop(b, None); s.G = {}
        _, ha, _ = s.rig.b[a]; _, hb, tb = s.rig.b[b]; A = s.at(a); T = V(target); l1 = np.linalg.norm(hb - ha); l2 = np.linalg.norm(tb - hb)
        d = T - A; L = np.clip(np.linalg.norm(d), abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3); d = unit(d); T = A + d * L
        x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); y = math.sqrt(max(0, l1 * l1 - x * x)); q = V(pole) - A; q = unit(q - d * (q @ d)); K = A + d * x + q * y
        n = unit(np.cross(d, q))
        def F(z, h): z = unit(z); h = unit(h - z * (h @ z)); return np.stack([h, np.cross(z, h), z], 1)
        # the hinge in the rest pose, signed so that it agrees with the bend already in the limb
        h0 = unit(np.cross(unit(tb - ha), hb - ha - unit(tb - ha) * ((hb - ha) @ unit(tb - ha)))) if np.linalg.norm(np.cross(tb - ha, hb - ha)) > 1e-3 else V(hinge)
        for name, r0, w in ((a, hb - ha, K - A), (b, tb - hb, T - K)): s.face(name, F(w, n) @ F(r0, h0).T)
        return s
    def apply(s, mesh):
        o = mesh.copy(); G = {n: s.world(n) for n in s.rig.b}; out = []
        for p, w in zip(o.v, o.w):
            if not w: R, t = s.world(None); out.append(R @ p + t); continue
            q = np.zeros(3)
            for n, k in w.items(): R, t = G[n]; q += k * (R @ p + t)
            out.append(q)
        o.v = np.array(out); return o
def rigid(mesh, bone): mesh.w = [{bone: 1.} for _ in mesh.v]; return mesh

# ------------------------------------------------------------------ the guild's things
INK, INK2, BRASS, LEATHER = '#262a3d', '#363b52', '#d9a441', '#4a3128'
def moth(at, normal, up=(0, 0, 1), s=.05, c=BRASS):
    """The guild's badge: a moth in brass, for it works by night and comes to the candle."""
    n = unit(normal); u = unit(V(up) - n * (V(up) @ n)); x = np.cross(u, n); P = lambda a, b, h: V(at) + (x * a + u * b + n * h) * s
    v, f = [], []
    for k in (1, -1):
        o = len(v); v += [P(0, .32, .28), P(.95 * k, .62, .05), P(1.0 * k, .1, .05), P(.45 * k, -.05, .16), P(.62 * k, -.62, .05), P(.16 * k, -.6, .06), P(0, -.3, .28)]
        f += [t if k < 0 else t[::-1] for t in ((o, o + 1, o + 3), (o + 1, o + 2, o + 3), (o, o + 3, o + 6), (o + 3, o + 4, o + 5), (o + 3, o + 5, o + 6))]
    w = Mesh(v, f, c, 'metal'); b = tube([P(0, .5, .2), P(0, .2, .3), P(0, -.62, .1)], [.05 * s, .15 * s, .03 * s], 4, '#f0c868', 'metal', up=n, caps=(False, False))
    return w + b

# ------------------------------------------------------------------ drawing
def tris(meshes): return sum(max(1, len(f) - 2) for m in meshes for f in m.f)
_mats = {}
def start(samples=48):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear()
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5; sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.render.image_settings.file_format = 'PNG'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; return sc
MATS = dict(fur=(.85, 0, .25), cloth=(.9, 0, .15), leather=(.5, 0, 0), metal=(.32, .9, 0), eye=(.12, 0, 0), skin=(.55, 0, 0), wing=(.6, 0, 0), stone=(.9, 0, 0))
def material(m):
    import bpy
    if m in _mats: return _mats[m]
    k = bpy.data.materials.new(m); k.use_nodes = True; nt = k.node_tree; b = nt.nodes['Principled BSDF']; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
    if m in ('shine', 'glow', 'flat'):
        nt.nodes.remove(b); e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Strength'].default_value = {'shine': 1.1, 'glow': 9, 'flat': 1}[m]
        nt.links.new(a.outputs['Color'], e.inputs['Color']); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    else:
        r, me, sh = MATS[m]; nt.links.new(a.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
        b.inputs['Sheen Weight'].default_value = sh; b.inputs['Sheen Roughness'].default_value = .5
        if m == 'skin' or m == 'wing': b.inputs['Subsurface Weight'].default_value = .25; b.inputs['Subsurface Radius'].default_value = (.03, .01, .008)
    _mats[m] = k; return k
_cc = {}
def draw(meshes, name='m', tint=.05, black=False, seed=3):
    """Give the meshes to Blender. tint: how much each facet's tone differs from its neighbour's."""
    import bpy
    out = []
    for i, s in enumerate(meshes):
        bake(s)
        me = bpy.data.meshes.new(f'{name}{i}'); me.from_pydata([tuple(p) for p in s.v], [], [tuple(f) for f in s.f]); names = sorted(set(s.m)) if not black else ['flat']
        for n in names: me.materials.append(material(n))
        at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); k = 0; buf = np.ones((len(me.loops), 4), np.float32)
        for p, f, c, mm in zip(me.polygons, s.f, s.c, s.m):
            mid = s.v[list(f)].mean(0); h = math.sin(abs(mid[0]) * 917.3 + mid[1] * 531.7 + mid[2] * 1291.1 + seed) * 43758.5453; h -= math.floor(h)
            if black: col = np.zeros(3) + .006
            else:
                if isinstance(c, str): c = _cc.setdefault(c, srgb(c))
                col = np.array(c) * (1 + (h - .5) * 2 * tint) if mm not in ('eye', 'shine', 'glow') else np.array(c)
            buf[p.loop_start:p.loop_start + p.loop_total, :3] = col if s.shade is None or black else np.outer(s.shade[list(f)], col); p.material_index = 0 if black else names.index(mm); p.use_smooth = s.smooth
        at.data.foreach_set('color', buf.ravel()); o = bpy.data.objects.new(f'{name}{i}', me); bpy.context.collection.objects.link(o); out.append(o)
    return out
def look_at(o, target):
    from mathutils import Vector
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()
def light(kind, at, target, energy, col='#ffffff', size=1.):
    import bpy
    l = bpy.data.lights.new('l', kind); l.energy = energy; l.color = srgb(col)
    if kind == 'AREA': l.size = size
    elif kind == 'SUN': l.angle = size
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l); o.location = at; bpy.context.collection.objects.link(o); look_at(o, target); return o
def camera(at, target, fov=None, ortho=None):
    import bpy
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); o.location = at; bpy.context.collection.objects.link(o); look_at(o, target)
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    else: c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov or 30)
    bpy.context.scene.camera = o; return o
def world(col, strength=1.):
    import bpy
    b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*srgb(col), 1); b.inputs[1].default_value = strength
def shoot(path, w, h, samples=None):
    import bpy
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.filepath = path
    if samples: sc.cycles.samples = samples
    so = os.dup(1); dn = os.open(os.devnull, os.O_WRONLY); os.dup2(dn, 1)
    try: bpy.ops.render.render(write_still=True)
    finally: os.dup2(so, 1); os.close(dn); os.close(so)
PAPER = '#cfc8ba'
def studio(centre=(0, 0, .9), scale=1., floor=True, ang=0, paper=PAPER):
    """Plain, soft light for the sheets, turning with the camera: a warm key, a cool fill, and a rim so that dark cloth keeps its shape."""
    world('#dfe3ea', .50); c = V(centre); k = scale; T = rot('z', ang); L = lambda *a: c + T @ V(*a) * k
    light('AREA', L(-2.2, -3., 2.6), c, 150 * k * k, '#fff0dc', 1.6 * k); light('AREA', L(3., -2., .8), c, 42 * k * k, '#cfdcff', 2. * k)
    light('AREA', L(1.8, 2.2, 2.4), c, 120 * k * k, '#e6ecff', 1. * k); light('AREA', L(-2.4, 2., 1.2), c, 50 * k * k, '#ffe2bd', 1. * k)
    if floor:
        prof = [(-60, 0), (2.6, 0)] + [(2.6 + 2.4 * math.sin(t), 2.4 - 2.4 * math.cos(t)) for t in np.linspace(.15, math.pi / 2, 10)] + [(5.0, 14)]; at = V(c[0], c[1], 0)
        m = loft(np.array([[at + T @ V(x, y, z) for x in (-14, 14)] for y, z in prof]), paper, 'stone', (False, False), closed=False); m.smooth = True; draw([m], 'floor', 0)
def frame(meshes, props=(), ang=0, el=6, h=0, aspect=1., margin=1.10, dist=24, go=True):
    """An orthographic camera that takes in all of a figure."""
    a, e = math.radians(ang), math.radians(el); d = V(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)); right = V(math.cos(a), math.sin(a), 0); up = np.cross(d, right)
    P = np.vstack([m.v for m in list(meshes) + list(props)]); x, y = P @ right, P @ up; c = right * (x.max() + x.min()) / 2 + up * (y.max() + y.min()) / 2 + d * (P @ d).mean()
    H = max(h, np.ptp(y) * margin, np.ptp(x) * margin / aspect)
    if not go: return H
    camera(c + d * dist, c, ortho=H if aspect <= 1 else H * aspect); return c, H
def bake(mesh):
    """Settle colours given as functions of place, before posing moves the faces."""
    mesh.c = [c(mesh.v[list(f)].mean(0)) if callable(c) else c for c, f in zip(mesh.c, mesh.f)]; return mesh
def fan(roots, tips, c, thick=.012, valley=.45, out=(1, 0, 0), m='fur', back=None):
    """A ruff: locks of fur growing from one line and joined at their roots. len(tips) == len(roots) - 1."""
    R = [V(p) for p in roots]; T = [V(p) for p in tips]; n = len(T); out = unit(out); v = []; f = []; col = []
    vals = [lerp(R[0], T[0], valley)] + [lerp(R[i], (T[i - 1] + T[i]) / 2, valley) for i in range(1, n)] + [lerp(R[-1], T[-1], valley)]
    for i in range(n):
        o = len(v); mid = (R[i] + R[i + 1]) / 2 * .5 + (vals[i] + vals[i + 1]) / 2 * .5
        v += [R[i], R[i + 1], vals[i + 1], T[i], vals[i], mid + out * thick, mid - out * thick]
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 0)):
            f += [(o + a, o + b, o + 5), (o + b, o + a, o + 6)]; k = c[i] if isinstance(c, (list, tuple)) else c; col += [k, back or k]
    s = Mesh(v, f, '#fff', m); s.c = col; return s

def limb(pts, radii, n, c, rings=8, m='fur', up=(0, -1, 0), caps=(True, True), phase=0., at=None):
    """A tube through a few points; radii are given at evenly spread places along it."""
    P = spline(pts, rings); q = np.linspace(0, 1, len(radii)) if at is None else at
    return tube(P, [tuple(np.broadcast_to(x, 2)) for x in curve(q, np.array([np.broadcast_to(r, 2) for r in radii], float), np.linspace(0, 1, rings))], n, c, m, up=up, caps=caps, phase=phase)
def paw(wrist, tip, palm, s, c, curl=20., spread=1., pad=None, thumb=1, fingers=3, long=1., claw=None):
    """A hand-like paw: a palm, long toes and a thumb for holding. palm: the way the palm looks. thumb: the side it is on."""
    w = V(wrist); d = unit(V(tip) - w); pn = unit(V(palm) - d * (V(palm) @ d)); sd = np.cross(d, pn) * thumb; out = []
    k = w + d * s * .95
    p = loft(np.array([[q + sd * a * x + pn * b * y for x, y in ((-.7, -.7), (.7, -.7), (1, 0), (.7, .7), (-.7, .7), (-1, 0))] for q, a, b in ((w - d * s * .1, .36 * s, .33 * s), (w + d * s * .45, .58 * s, .36 * s), (k, .52 * s, .26 * s))]), c); out.append(p)
    if pad: p.paint(pad, lambda q: (q - w) @ pn > .1 * s and (q - w) @ d > .2 * s)
    def digit(root, dr, r, l, cu, ax):
        P = [root]; q = dr
        for i in range(2): P.append(P[-1] + q * l * (.55 if i == 0 else .5)); q = rot(ax, cu) @ q
        P[-1] = P[-1] + q * l * .15
        out.append(tube(P, [r * 1.1, r * 1.15, r * .55], 3, c, up=pn, caps=(False, True), phase=-math.pi / 2))
        if claw: out.append(tube([P[-1] - q * l * .1, P[-1] + q * l * .3], [r * .4, r * .05], 3, claw))
    ax = np.cross(d, pn)
    for i in range(fingers):
        o = (i - (fingers - 1) / 2) / max(1, (fingers - 1) / 2); dr = unit(d + sd * o * .26 * spread); dr = rot(ax, curl * .5) @ dr
        digit(k - d * s * .12 + sd * o * .36 * s, dr, .19 * s, s * long * (1. if abs(o) < .5 else .86), curl, ax)
    dr = unit(d * .75 + sd * .8 + pn * (.25 + curl / 120)); digit(w + d * s * .3 + sd * .42 * s, dr, .17 * s, s * .7 * long, curl * .6, unit(np.cross(dr, pn - sd * .6)))
    r = out[0]
    for x in out[1:]: r = r + x
    return r
def foot(ball, s, c, toes=4, splay=0., claw=None, high=1.):
    """A paw on the ground, toes towards -Y."""
    b = V(ball); r = loft(np.array([[b + V(x * w, y, h + z * hh) * s for x, z in ((-1, 0), (-.75, .8), (0, 1.1), (.75, .8), (1, 0), (.7, -.55), (-.7, -.55))] for y, w, hh, h in ((.75, .30, .32, .36), (.30, .48, .42 * high, .38), (-.25, .60, .40 * high, .30))]), c).flip()
    for i in range(toes):
        o = (i - (toes - 1) / 2) / ((toes - 1) / 2); q = b + V(o * .42, -.25, .20) * s; e = q + V(o * .10 + splay * .1, -.62 + abs(o) * .16, -.02) * s
        r = r + tube([q + V(0, .15, .05) * s, lerp(q, e, .55) + V(0, 0, .10 * high) * s, e], [.20 * s, .235 * s, .12 * s], 3, c, up=(0, 0, 1), caps=(False, True), phase=math.pi / 2)
        if claw: k = e + V(0, .03, 0) * s; r = r + Mesh([k + V(-.06, 0, .02) * s, k + V(.06, 0, .02) * s, k + V(0, 0, .09) * s, e + V(o * .03, -.17, -.09) * s], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], claw)
    return r.turn(rot('z', splay * 1.), b)
def joined(ms):
    r = ms[0]
    for m in ms[1:]: r = r + m
    return r
def ringed(mesh_hit, pts): return [q for q in pts if q is not None]
def orient(mesh):
    """Turn every closed part's faces outwards."""
    import bpy, bmesh
    mesh.tri(); me = bpy.data.meshes.new('o'); me.from_pydata([tuple(p) for p in mesh.v], [], mesh.f); bm = bmesh.new(); bm.from_mesh(me); vi = bm.verts.layers.int.new('i'); fi = bm.faces.layers.int.new('i')
    for v in bm.verts: v[vi] = v.index
    for f in bm.faces: f[fi] = f.index
    if not getattr(mesh, 'keep', False) and set(mesh.m) <= {'fur', 'cloth'} and len(mesh.f) > 60: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0058)      # slivers left by the cuts
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.index_update(); vs = list(bm.verts); fs = list(bm.faces); mesh.v = np.array([v.co[:] for v in vs]); mesh.w = [mesh.w[v[vi]] for v in vs]; mesh.shade = None if mesh.shade is None else np.array([mesh.shade[v[vi]] for v in vs])
    mesh.c = [mesh.c[f[fi]] for f in fs]; mesh.m = [mesh.m[f[fi]] for f in fs]; mesh.f = [tuple(v.index for v in f.verts) for f in fs]; bm.free(); bpy.data.meshes.remove(me); return mesh
def finish(parts, near=.075, rays=26):
    """Leave out the facets that lie close under others (skin beneath clothes), which nobody can see."""
    import bpy
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    vs, fs = [], []
    for p in parts:
        bake(p); orient(p); slim(p); o = len(vs); vs += [tuple(x) for x in p.v]; fs += [tuple(i + o for i in f) for f in p.f]
    T = BVHTree.FromPolygons(vs, fs); D = []
    for i in range(rays):
        z = 1 - (i + .5) / rays * .97; a = i * 2.39996; k = math.sqrt(1 - z * z); D.append((k * math.cos(a), k * math.sin(a), z))
    D = np.array(D)
    for p in parts:
        if getattr(p, 'keep', False): continue
        ok = []
        for f in p.f:
            A = p.v[list(f)]; n = np.cross(A[1] - A[0], A[2] - A[0]); ln = np.linalg.norm(n)
            if ln < 1e-10: ok.append(False); continue
            n /= ln; x = unit(np.cross(n, (0.3, .5, .8))); B = np.stack([x, np.cross(n, x), n], 1); see = False
            for q in (A.mean(0), A[0] * .8 + A[1] * .1 + A[2] * .1, A[1] * .8 + A[0] * .1 + A[2] * .1, A[2] * .8 + A[1] * .1 + A[0] * .1):
                for d in D:
                    if T.ray_cast(Vector(q + n * 4e-4), Vector(B @ d), near)[0] is None: see = True; break
                if see: break
            ok.append(see)
        p.f = [f for f, k in zip(p.f, ok) if k]; p.c = [f for f, k in zip(p.c, ok) if k]; p.m = [f for f, k in zip(p.m, ok) if k]
    return parts
def stud(at, r, c=BRASS, out=(0, -1, 0)):
    """A button: four facets."""
    n = unit(out); x = unit(np.cross(n, (0.01, .02, 1))); y = np.cross(n, x); a = V(at)
    return Mesh([a + x * r, a + y * r, a - x * r, a - y * r, a + n * r * .7], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], c, 'metal')
# ------------------------------------------------------------------ shared pieces of a face
def on(base, x, z, back=False, y=-.6):
    """The point of a head's front seen at (x, z), stepping in until there is one."""
    q = None; k = 0
    while q is None and k < 60: q = base.hit((x, y, z), (0, 1, 0)); z -= .004; x *= .985; k += 1
    return q
def side(base, y, z, s=1): return base.hit((s * .5, y, z), (-s, 0, 0))
def mouthline(base, y0, y1, z0, sag, smile, up=.03, w=.006, c='#2a1512', n=8):
    pts = []
    for t in np.linspace(0, 1, n):
        q = side(base, lerp(y0, y1 + .012 * smile, t), z0 - sag * math.sin(math.pi * t * .8) + smile * up * t ** 2.5)
        if q or pts: pts.append(q or pts[-1])
    m = ribbon(pts, list(w * np.array([.6, .85, 1, 1, 1, 1, .85, .35]))[:len(pts)], c, lift=.0025); return m + m.mirror()
def brows(base, x0, x1, z, lift, tilt, c, r=(.003, .008, .007, .001), arch=.012, out=.003):
    """tilt over 0 frowns (inner end down), under 0 worries."""
    r_ = None; LF, TF = lift, tilt
    for s in (1, -1):
        P = []; lift = LF[0 if s > 0 else 1] if isinstance(LF, tuple) else LF; tilt = TF[0 if s > 0 else 1] if isinstance(TF, tuple) else TF
        for t in np.linspace(0, 1, 4):
            p, n = on(base, s * lerp(x0, x1, t), z + arch * math.sin(math.pi * t) + lift * .009 + tilt * .016 * (t - .45)); P.append(p + n * out)
        b = tube(P, list(r), 4, c, up=(0, -1, 0)); r_ = b if r_ is None else r_ + b
    return r_
def key(p, d, up, L, c='#5b5a60', w=1.):
    """An old key: a ring bow, a shank and a toothed bit."""
    d = unit(d); u = unit(V(up) - d * (V(up) @ d)); n = np.cross(d, u); p = V(p); k = L * w; r = .13 * k
    ring = [p + d * r * 1.1 * math.cos(a) + u * r * math.sin(a) for a in np.linspace(0, 2 * math.pi, 7)]
    s = tube(ring, .032 * k, 3, c, 'metal', up=n, caps=(False, False)); s = s + tube([p + d * r, p + d * L], .030 * k, 4, c, 'metal', up=n, caps=(False, True)) + box((0, 0, 0), (.05 * L, .09 * k, .09 * k), c, 'metal', R=np.stack([d, n, u], 1)).move(p + d * (r + .07 * L))
    for a, h in ((.80, .16), (.92, .20)): s = s + box((0, 0, 0), (.09 * L, .028 * k, h * k), c, 'metal', R=np.stack([d, n, u], 1)).move(p + d * L * a + u * h * k * .5)
    return s
def cached(fn):
    """Remember built characters between runs, by the text of the scripts and the arguments."""
    import hashlib, pickle, functools, inspect
    here = os.path.dirname(os.path.abspath(__file__)); src = b''.join(open(f, 'rb').read() for f in (__file__, inspect.getsourcefile(fn)))
    @functools.wraps(fn)
    def go(*a, **k):
        d = os.path.join(os.environ.get('CREW_OUT', '/tmp'), 'cache'); os.makedirs(d, exist_ok=True); p = os.path.join(d, hashlib.md5(src + repr((a, sorted(k.items()))).encode()).hexdigest())
        if os.path.exists(p): return pickle.load(open(p, 'rb'))
        r = fn(*a, **k); pickle.dump(r, open(p, 'wb')); return r
    return go
def badge(at, n, s=.044, c=BRASS):
    """The guild's badge: the brass moth on a night-blue roundel with a brass rim."""
    n = unit(n); u = unit(V(0, 0, 1) - n * n[2]); x = np.cross(u, n); at = V(at); R = lambda r, h: [at + (x * math.cos(a) + u * math.sin(a)) * r * s + n * h * s for a in (2 * math.pi * (i + .5) / 8 for i in range(8))]
    d = loft(np.array([R(1.34, -.25), R(1.34, .12), R(1.12, .16)]), c, 'metal', (False, True))
    for i in range(16, 24): d.c[i], d.m[i] = '#1b2036', 'cloth'
    return d + moth(at + n * s * .16, n, s=s * .98, c='#f0bf55')
def squash(r, parts, z0, z1, k):
    """Shorten the legs: heights between z0 and z1 shrink to k of themselves, all above comes down with them."""
    f = lambda z: np.where(z < z0, z, np.where(z < z1, z0 + (z - z0) * k, z - (z1 - z0) * (1 - k)))
    for p in parts: p.v = p.v.copy(); p.v[:, 2] = f(p.v[:, 2])
    for n, (a, h, t) in r.b.items(): r.b[n] = (a, V(h[0], h[1], f(h[2])), V(t[0], t[1], f(t[2])))
    return parts
# ------------------------------------------------------------------ poses
def aim(d0, n0, d1, n1):
    """The turn that takes direction d0 to d1, and n0 as near as it can to n1."""
    def F(d, n): d = unit(d); n = unit(V(n) - d * (V(n) @ d)); return np.stack([d, n, np.cross(d, n)], 1)
    return F(d1, n1) @ F(d0, n0).T
def plant(p, e, at, R=None, pole=None, chain=('thigh', 'shin', 'foot'), toes=None, toeR=None):
    """Put the tip of a limb's last bone at a place, that bone turned by R; the two above it reach there."""
    a, b, c = (n + e for n in chain); R = np.eye(3) if R is None else R; _, h, t = p.rig.b[c]
    A = p.at(a); at = V(at); w = at - R @ (t - h); s = 1 if e == '.L' else -1
    p.reach(a, b, w, A + V(pole) if pole is not None else A + V(s * .1, -1, 0)); p.face(c, R)
    if toes: p.face(toes + e, np.eye(3) if toeR is None else toeR)
def hold(p, e, wrist, d, palm, pole, d0=None, palm0=None, chain=('arm', 'fore', 'hand')):
    """Put a wrist at a place, with the hand pointing along d and its palm facing `palm`."""
    a, b, c = (n + e for n in chain); s = 1 if e == '.L' else -1; _, h, t = p.rig.b[c]
    p.reach(a, b, wrist, p.at(a) + V(pole)); p.face(c, aim(t - h if d0 is None else V(d0) * [s, 1, 1], V(palm0 if palm0 is not None else (-1, 0, 0)) * [s, 1, 1], d, palm))
def chainpose(p, names, x=0, y=0, z=0):
    """Bend a run of bones; each value is one number or a list."""
    g = lambda v, i: v[i] if isinstance(v, (list, tuple)) else v
    for i, n in enumerate(names): p.set(n, g(x, i), g(y, i), g(z, i))
def figure(A, name):
    """A character in one of its poses: meshes in the world, and how to look at it."""
    expr, curl, fn, cam = A.POSES[name]; r, ps = A.build(expr, curl, **cam.get('build', {})); p = Pose(r); how = fn(p) or {}
    out = [p.apply(m) for m in ps]
    if hasattr(A, 'after'): out += A.after(p, how.get('wings'))
    return out, how.get('props', []), cam, p
STONE, STONE2, WOOD = '#d9d2c4', '#c4bbaa', '#7a5638'
def wall(y, x0, x1, z0, z1, c=STONE, c2=STONE2):
    """A piece of wall to climb: courses of blocks, each a little proud or shy."""
    out = Mesh(); h = .30; k = 0
    for i, z in enumerate(np.arange(z0, z1 - .01, h)):
        x = x0 - (.22 if i % 2 else 0)
        while x < x1 - .01:
            a, b = max(x, x0), min(x + .52, x1); k += 1
            if b - a > .05: q = ((k * 7919) % 13) / 13; out = out + box(((a + b) / 2, y - .1 - .012 * q, z + h / 2), (b - a - .012, .2, h - .012), c if k % 3 else c2, 'stone')
            x += .52
    return out
def rope(x, y, z0, z1, r=.014): return tube([(x + .004 * math.sin(i), y, z) for i, z in enumerate(np.linspace(z0, z1, 14))], r, 5, '#c9ac78', 'cloth', up=(0, 1, 0))
def candle(at, up=(0, 0, 1), s=1.):
    """A brass candlestick with a lit candle."""
    u = unit(up); a = V(at); q = lambda h: a + u * h * s
    m = tube([q(-.10), q(-.085), q(-.07), q(-.03), q(.0), q(.04), q(.07), q(.085)], [.055 * s, .058 * s, .016 * s, .020 * s, .012 * s, .014 * s, .034 * s, .036 * s], 8, BRASS, 'metal', up=(0, 1, .01))
    m = m + tube([q(.085), q(.19)], .016 * s, 6, '#f3ead4', up=(0, 1, .01)); return m + tube([q(.195), q(.215), q(.265)], [.006 * s, .015 * s, .001], 5, '#ffb347', 'glow', up=(0, 1, .01))
def follow(p, names, pts):
    """Lay a run of bones along a line of points, as a tail is laid round a rope."""
    P = spline([p.at(names[0])] + [V(q) for q in pts], 120); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s = 0; at = P[0]
    for n in names:
        _, h, t = p.rig.b[n]; L = np.linalg.norm(t - h); s = min(s + L, d[-1]); q = V(*[np.interp(s, d, P[:, i]) for i in range(3)]); w = unit(q - at) if np.linalg.norm(q - at) > 1e-4 else w
        p.face(n, aim(t - h, (1, 0, 0), w, (0, 0, 1) if abs(w[2]) < .8 else (1, 0, 0)) if False else least(t - h, w)); at = p.at(n, tail=True)
def least(a, b):
    """The smallest turn from a to b."""
    a, b = unit(a), unit(b); c = np.cross(a, b); n = np.linalg.norm(c); return np.eye(3) if n < 1e-8 else rot(c / n, math.degrees(math.atan2(n, a @ b)))
def teeth(base, y0, y1, z0, sag, w=.020, n=6, c='#fff8ea'):
    """Clenched teeth, for effort: a pale band under the lip, with gaps."""
    r = None
    for i in range(n):
        a, b = lerp(0, 1, (i + .06) / n), lerp(0, 1, (i + .94) / n); P = []
        for t in (a, b):
            q = side(base, lerp(y0, y1, t), z0 - sag * math.sin(math.pi * t * .8)); P.append((q[0] + q[1] * .005 - V(0, 0, w * .45), q[1])) if q else None
        if len(P) == 2: m = ribbon(P, w * (1 - .4 * a), c, lift=.002); r = m if r is None else r + m
    B = [side(base, lerp(y0 - .004, y1 + .010, t), z0 - sag * math.sin(math.pi * t * .8)) for t in np.linspace(0, 1, 5)]; B = [(q - V(0, 0, w * .45), k) for q, k in (x for x in B if x)]
    r = r + ribbon(B, w * 1.55, '#3a1418', lift=.0035); return r + r.mirror()
def slim(mesh, ratio=.72):
    """Thin out limbs, paws and trunks, which can spare it; heads, cloth and eyes stay as laid."""
    n = sum(len(f) - 2 for f in mesh.f)
    if getattr(mesh, 'keep', False) or n < 85 or set(mesh.m) - {'fur', 'skin'} or any(any(k.startswith('tail') for k in w) or 'head' in w or 'ear.L' in w or 'ear.R' in w or 'neck' in w for w in mesh.w): return mesh
    import bpy
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    me = bpy.data.meshes.new('s'); me.from_pydata([tuple(p) for p in mesh.v], [], mesh.f); o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); v = np.array([x.co[:] for x in m.vertices]); f = [tuple(p.vertices) for p in m.polygons]; e.to_mesh_clear()
    T = BVHTree.FromPolygons([tuple(p) for p in mesh.v], mesh.f); near = [T.find_nearest(Vector(v[list(q)].mean(0)))[2] for q in f]; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    mesh.c = [mesh.c[i] for i in near]; mesh.m = [mesh.m[i] for i in near]; mesh.w = [dict(mesh.w[int(np.argmin(((mesh.v - p) ** 2).sum(1)))]) for p in v]; mesh.v, mesh.f = v, f; return mesh
def cycle(t, stride, lift, duty=.6):
    """A paw through one step, t from 0 to 1: how far back it is (+Y is behind), how high, and its heel's angle."""
    t %= 1.
    if t < duty: k = t / duty; return stride * (k - .5), 0., 50 * float(smooth(.65, 1, k))
    k = (t - duty) / (1 - duty); return stride * (.5 - k * k * (3 - 2 * k)), lift * math.sin(math.pi * k), 50 * (1 - k) ** 2
