"""Quick looks: python try.py fox out.png turn|faces|pose [names]"""
import importlib, sys, time
import numpy as np
from render import *
from guild import EXPRESSIONS
who, out, kind = sys.argv[1:4]
names = sys.argv[4:]
c = importlib.import_module(who)
t = time.time()
fresh(int(__import__('os').environ.get('TH', 2)))
studio(); paper()
K = getattr(c, 'ZOOM', 1.0)
if kind == 'turn':
    f = c.make(names[0] if names else 'neutral').finish(c.stand(names[0] if names else 'neutral'))
    print(who, 'triangles', f['tris'], 'flat shapes', f['tris'] - f['base'])
    for i, yaw in enumerate((0, -40, -90, 180)):
        put(f, ((i - 1.5) * 1.15 / K, 0, 0), yaw)
    camera((0, -14, 1.55), (0, 0, .85 / K), ortho=4.8 / K)
    shoot(out, 1100, 468, 8)
elif kind == 'faces':
    names = names or EXPRESSIONS
    h = c.HEAD
    rows = (len(names) + 2) // 3
    for i, e in enumerate(names):
        f = c.make(e).finish(c.stand(e))
        z = f['P'].mean(1)[:, 2]
        k = z > h - c.HEADW * .37
        f = {q: (v[k] if isinstance(v, np.ndarray) else v) for q, v in f.items()}
        put(f, ((i % 3 - 1) * c.HEADW, 0, 5 + (rows - 1 - i // 3) * c.HEADW * .93), (-30, 0, 30)[i % 3])
    m = 5 + h + (rows - 1) * c.HEADW * .465 + .04
    camera((0, -14, m + .3), (0, 0, m), ortho=c.HEADW * 3.0)
    shoot(out, 1100, int(1100 / 3 * .95 * rows), 8)
else:
    n = len(names)
    w = getattr(c, 'POSEW', 1.3)
    for i, p in enumerate(names):
        m, pose, yaw, props = c.pose(p)
        x = (i - (n - 1) / 2) * w
        put(m.finish(pose), (x, 0, 0), yaw)
        for q in props:
            put(q, (x, 0, 0), yaw)
    camera((0, -14, 2.2), (0, 0, .85), ortho=w * n)
    shoot(out, 1200, int(1200 / n * 1.9 / w) , 8)
print(round(time.time() - t, 1), 's')
