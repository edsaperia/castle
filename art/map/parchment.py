"""The sheet that the campaign's map is drawn on: an old skin, stained, folded and torn at its edges, with nothing on it.

  python parchment.py ../../src/campaign/parchment.webp

Made by numbers alone, from one seed, with numpy, scipy and pillow. The ink is the page's own (src/campaign/).
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

WIDE, HIGH = 1600, 740
R = np.random.default_rng(1607)


def cloud(size, stretch=1.):
    """Soft noise, from about -1 to 1, whose lumps are so many pixels across."""
    n = gaussian_filter(R.standard_normal((HIGH, WIDE)), (size, size * stretch), mode='wrap')
    return n / n.std() / 2.2


y, x = np.mgrid[0:HIGH, 0:WIDE].astype(float)
tone = .50 * cloud(120) + .34 * cloud(42) + .20 * cloud(14) + .10 * cloud(4)
fibres = .10 * cloud(.8, 9) + .06 * cloud(1.1, .3)

# The edge: ragged, with a few tears and a bitten corner, and dark where hands have been.
rag = 9 + 5 * cloud(22) + 2.6 * cloud(5) + 1.2 * cloud(1.6)
edge = np.minimum.reduce([x, WIDE - 1 - x, y, HIGH - 1 - y]) - rag
for (tx, ty, dx, dy, long, wide) in ((1048, 0, .12, 1, 54, 9), (398, HIGH, -.2, -1, 44, 8), (WIDE, 262, -1, .16, 48, 8), (0, 556, 1, -.1, 34, 7)):
    along = ((x - tx) * dx + (y - ty) * dy) / np.hypot(dx, dy)
    off = np.abs((x - tx) * dy - (y - ty) * dx) / np.hypot(dx, dy) + 1.6 * cloud(5)
    edge = np.minimum(edge, np.maximum(off - wide * (1 - along / long), along - long))
edge = np.minimum(edge, np.hypot(x - WIDE - 6, y - HIGH - 4) - 58 - 5 * cloud(9))
whole = np.clip(edge / 1.6 + .5, 0, 1)
worn = np.exp(-np.maximum(edge, 0) / 26) * .62 + np.exp(-np.maximum(edge, 0) / 95) * .34 + np.exp(-np.maximum(edge, 0) / 5) * .55

# Folded in three and then in two, long ago.
folds = np.zeros_like(x)
for at, line in ((WIDE / 3 + 5, x + 3 * cloud(70)), (WIDE * 2 / 3 - 8, x + 3 * cloud(70)), (HIGH / 2 + 4, y + 3 * cloud(70))):
    d = line - at
    folds += -.30 * np.exp(-(d / 1.6) ** 2) + .16 * np.exp(-((d - 4) / 4.5) ** 2) - .13 * np.exp(-((d + 7) / 9) ** 2)

# Somebody's cup, somebody else's, and a few drops.
stains = np.zeros_like(x)
for cx, cy, r, much in ((1392, 92, 46, .30), (1436, 118, 45, .16), (292, 664, 39, .20)):
    d = np.hypot(x - cx, y - cy) + 2.2 * cloud(9)
    stains += much * np.exp(-((d - r) / 2.6) ** 2) * (.55 + .45 * np.clip(cloud(30) + .6, 0, 1.4)) + much * .22 * (d < r)
for _ in range(26):
    cx, cy, r = R.uniform(40, WIDE - 40), R.uniform(40, HIGH - 40), R.uniform(1.5, 7)
    d = np.hypot(x - cx, y - cy)
    stains += R.uniform(.06, .2) * (.6 * np.exp(-((d - r) / 1.4) ** 2) + .5 * np.clip(r - d, 0, 1))

light = 1 + .085 * tone + .5 * fibres * .5 + .55 * folds * .6
dark = np.clip(worn + stains * .9 + .10 * np.clip(cloud(75) - .4, 0, 2), 0, 1)
skin = np.array([233, 211, 165.])
brown = np.array([112, 68, 30.])
rgb = skin * light[..., None] * (1 - .62 * dark[..., None]) + brown * .62 * dark[..., None]
rgb[..., 2] -= 6 * tone
out = np.dstack([np.clip(rgb, 0, 255), whole * 255]).astype('uint8')
Image.fromarray(out, 'RGBA').save(sys.argv[1], quality=62, alpha_quality=70, method=6)
