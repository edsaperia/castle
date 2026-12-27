"""A close look at mouths: python close.py out.png who:face ..."""
import importlib, sys
from render import *
fresh(int(__import__('os').environ.get('TH', 4))); studio(); paper()
it = sys.argv[2:]
for i, a in enumerate(it):
    w, e = a.split(':')[:2]
    yaw = float((a.split(':') + ['0'])[2]) if a.count(':') > 1 else 0
    c = importlib.import_module(w)
    f = c.make(e).finish(c.stand(e))
    put(f, (i * .62, 0, 2 - c.HEAD), yaw)
n = len(it)
camera(((n - 1) * .31, -14, 1.96), ((n - 1) * .31, 0, 1.96), ortho=.62 * n)
shoot(sys.argv[1], 400 * n, 430, 10)
