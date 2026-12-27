"""Each house's beast as arms: a few flat shapes in one colour (1), with what is cut out of it in the field's (0). Within -1 to 1, y up.
The same shapes go on the tabards, the flags and the shields."""
import math
import numpy as np


def oval(x, y, rx, ry, turn=0, n=16):
    t = np.arange(n) * 2 * math.pi / n; c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); u, v = np.cos(t) * rx, np.sin(t) * ry
    return np.stack([x + u * c - v * s, y + u * s + v * c], 1)


def stroke(pts, w0, w1=None, n=26):
    """A line through points, thick at one end and thinner at the other, as short convex pieces."""
    from crewkit import curve
    w1 = w0 if w1 is None else w1; p = curve(pts, n); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; q = np.stack([-t[:, 1], t[:, 0]], 1); w = np.linspace(w0, w1, n)[:, None] / 2
    return [np.array([p[i] + q[i] * w[i], p[i + 1] + q[i + 1] * w[i + 1], p[i + 1] - q[i + 1] * w[i + 1], p[i] - q[i] * w[i]]) for i in range(n - 1)] + [oval(*p[-1], w1 / 2, w1 / 2, n=8)]


def area(q): return .5 * sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))


def cut(poly):
    """Any outline, as triangles."""
    p = [np.array(x, float) for x in poly]
    if area(p) < 0: p = p[::-1]
    out = []; X = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(p) > 3:
        for i in range(len(p)):
            a, b, c = p[i - 1], p[i], p[(i + 1) % len(p)]
            if X(a, b, c) <= 1e-9: continue
            if any(X(a, b, q) >= 0 and X(b, c, q) >= 0 and X(c, a, q) >= 0 for q in p if q is not a and q is not b and q is not c): continue
            out.append(np.array([a, b, c])); p.pop(i); break
        else: break
    out.append(np.array(p)); return out


def both(poly): return [np.array(poly, float), np.array(poly, float)[::-1] * [-1, 1]]


def spiral(x, y, r0, r1, a0, a1, n=9, sx=1): return [(x + sx * math.cos(math.radians(a)) * r, y + math.sin(math.radians(a)) * r) for a, r in zip(np.linspace(a0, a1, n), np.linspace(r0, r1, n))]


def beasts():
    F = {}
    on = lambda *ps: [(q, 1) for p in ps for q in (p if isinstance(p, list) else [p])]
    off = lambda *ps: [(q, 0) for p in ps for q in (p if isinstance(p, list) else [p])]
    # a mouse sitting up over its tail
    F['mouse'] = on(stroke([(.30, -.62), (.72, -.66), (.86, -.22), (.58, .06), (.42, -.20), (.60, -.30)], .13, .07), oval(.10, -.36, .44, .42, 12), oval(-.16, .02, .34, .34), cut([(-.22, .30), (-.50, .22), (-.92, .02), (-.94, -.07), (-.66, -.16), (-.30, -.22), (0, .0)]),
                    oval(.12, .46, .36, .38), oval(-.06, -.74, .36, .10), stroke([(-.18, -.24), (-.40, -.34), (-.52, -.22)], .11, .08, 8), oval(-.95, -.02, .07, .07, n=10)) + off(oval(.11, .46, .18, .20), oval(-.42, .10, .065, .075, n=10))
    # a bat, wings out
    w = [(.10, .22), (.34, .52), (.62, .58), (1.0, .26), (.94, -.30), (.76, -.10), (.62, -.44), (.44, -.16), (.28, -.48), (.12, -.22)]
    F['bat'] = on(*[cut(q) for q in both(w)], oval(0, -.10, .21, .42), oval(0, .32, .24, .22), *both([(.03, .44), (.22, .40), (.25, .80)]), *[stroke([(s * .07, -.44), (s * .10, -.62)], .08, .06, 4) for s in (1, -1)]) + \
        off(oval(.09, .35, .05, .06, n=10), oval(-.09, .35, .05, .06, n=10), *[stroke([(s * .38, .44), (s * .60, -.02)], .022, .022, 4) for s in (1, -1)], *[stroke([(s * .52, .50), (s * .80, .04)], .022, .022, 4) for s in (1, -1)])
    # a hound's head, all ear and jowl
    F['hound'] = on(cut([(-.02, .62), (.34, .56), (.52, .20), (.60, -.40), (.66, -.92), (-.06, -.92), (-.10, -.52), (-.34, -.62), (-.62, -.60), (-.84, -.44), (-.90, -.10), (-.86, .12), (-.52, .18), (-.34, .48)]), oval(-.86, .06, .12, .10)) + \
        off(cut([(.10, .50), (.46, .38), (.62, -.10), (.58, -.62), (.34, -.80), (.12, -.62), (.06, -.10)])) + on(cut([(.16, .42), (.41, .32), (.54, -.12), (.50, -.58), (.33, -.71), (.18, -.57), (.13, -.08)])) + \
        off(oval(-.24, .17, .085, .06, -14, 10), stroke([(-.80, -.24), (-.50, -.22), (-.24, -.38), (-.16, -.56)], .035, .03, 10))
    # a goose, saying so
    F['goose'] = on(cut([(-.34, -.10), (-.10, .12), (.30, .10), (.92, .34), (.72, -.10), (.44, -.44), (.0, -.54), (-.34, -.42)]), stroke([(-.20, -.18), (-.40, .10), (-.22, .40), (-.40, .66)], .26, .20, 16), oval(-.42, .70, .19, .15, 10),
                    np.array([(-.52, .80), (-.54, .70), (-.94, .86)]), np.array([(-.52, .64), (-.50, .74), (-.88, .54)]), *[stroke([(x, -.46), (x - .02, -.80)], .06, .06, 4) for x in (.0, .24)], *[np.array([(x + .08, -.86), (x - .22, -.86), (x - .02, -.72)]) for x in (.0, .24)]) + \
        off(oval(-.44, .74, .04, .04, n=8), stroke([(-.02, -.16), (.26, -.26), (.62, -.02)], .045, .02, 10))
    # a cat's face, asleep
    F['cat'] = on(oval(0, -.06, .66, .54), *both([(.16, .36), (.62, .22), (.60, .80)]), *[stroke([(s * .40, y0), (s * 1.0, y1)], .085, .05, 4) for s in (1, -1) for y0, y1 in ((-.16, -.04), (-.26, -.30))]) + \
        off(*[stroke([(s * .14, .10), (s * .27, .0), (s * .42, .10)], .065, .055, 10) for s in (1, -1)], np.array([(-.08, -.16), (.08, -.16), (0, -.25)]), *[stroke([(0, -.24), (s * .06, -.36), (s * .19, -.34)], .04, .03, 8) for s in (1, -1)], *both([(.30, .40), (.51, .34), (.53, .62)]))
    # a ram's head
    F['ram'] = on(cut([(-.26, .34), (0, .44), (.26, .34), (.26, -.10), (.17, -.62), (0, -.74), (-.17, -.62), (-.26, -.10)]), *[stroke(spiral(s * .50, .06, .54, .10, 118, -330, 14, s), .27, .09, 30) for s in (1, -1)], oval(0, .46, .24, .16)) + \
        off(oval(.13, .06, .06, .05, n=10), oval(-.13, .06, .06, .05, n=10), stroke([(-.09, -.48), (0, -.55), (.09, -.48)], .04, .04, 6))
    # an owl, looking at you
    F['owl'] = on(oval(0, -.12, .56, .66), *both([(.06, .42), (.54, .30), (.58, .82)]), *[oval(s * .20, -.80, .15, .08) for s in (1, -1)], oval(0, .20, .54, .38)) + \
        off(oval(.23, .20, .21, .21), oval(-.23, .20, .21, .21), np.array([(-.08, .06), (.08, .06), (0, -.13)]), *[stroke([(x - .10, y), (x, y - .09), (x + .10, y)], .045, .045, 6) for x, y in ((0, -.24), (-.22, -.24), (.22, -.24), (-.11, -.40), (.11, -.40), (0, -.56))]) + on(oval(.23, .20, .11, .11), oval(-.23, .20, .11, .11))
    # a peacock in his pride
    fan = [(a, .92 - .05 * (i % 2)) for i, a in enumerate(np.linspace(-8, 188, 11))]; c = lambda a, r: (math.cos(math.radians(a)) * r, -.28 + math.sin(math.radians(a)) * r)
    F['peacock'] = on(*[stroke([(0, -.28), c(a, r * .9)], .04, .20, 5) for a, r in fan], *[oval(*c(a, r), .13, .13, n=12) for a, r in fan]) + off(*[oval(*c(a, r), .065, .065, n=10) for a, r in fan], oval(0, -.18, .27, .44)) + \
        on(oval(0, -.44, .20, .30), stroke([(0, -.40), (0, .06)], .17, .10, 6), oval(0, .10, .085, .08), *[stroke([(0, .14), (x, .28)], .02, .035, 3) for x in (-.09, 0, .09)], *[stroke([(s * .07, -.66), (s * .10, -.88)], .04, .04, 3) for s in (1, -1)])
    # a fox's face
    F['fox'] = on(cut([(0, -.84), (.26, -.40), (.80, -.10), (.62, .22), (.70, .86), (.24, .44), (-.24, .44), (-.70, .86), (-.62, .22), (-.80, -.10), (-.26, -.40)])) + \
        off(*[cut(q) for q in both([(.05, -.62), (.12, -.20), (.38, .04), (.66, -.06), (.24, -.32)])], *both([(.40, .42), (.56, .30), (.60, .64)]), *[np.array([(s * .14, .10), (s * .36, .20), (s * .32, .06)]) for s in (1, -1)]) + on(oval(0, -.76, .10, .08))
    return F


FIGURES = {}
FIGURES.update(beasts())


def draw(d, name, cx, cy, k, fig, field):
    """The beast in a picture (a PIL drawing), k pixels from its middle to its edge."""
    for q, tone in FIGURES[name]: d.polygon([(cx + x * k, cy - y * k) for x, y in q], fill=fig if tone else field)
