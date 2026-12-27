"""Makes the page's files from what room.py rendered: src/tavern/pictures/<tavern>/*.webp, shapes.bin and shapes.json.

    python art/tavern/paint.py <folder from room.py> [--strokes 5] [--quality 82] [--tavern corner]

Needs numpy, opencv-python-headless, Pillow and OpenEXR. Each picture is one light's, on one layer, painted over with brush strokes that
follow the forms: the strokes are found once, from all the lights together, so that every light has the same.
"""
import argparse
import json
import os
import re

import cv2
import numpy as np
import OpenEXR
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument('folder')
parser.add_argument('--strokes', type=float, default=5)
parser.add_argument('--quality', type=int, default=92)
parser.add_argument('--tavern', default='corner')
parser.add_argument('--out', help='instead of src/tavern/pictures/<tavern>')
args = parser.parse_args()
args.out = args.out or os.path.join(os.path.dirname(__file__), '../../src/tavern/pictures', args.tavern)
os.makedirs(args.out, exist_ok=True)

LIGHTS = ('candle', 'fire', 'moon')
# How strong each is in the picture that the strokes are found from, and how large its file is beside the candle's.
MIX = {'candle': 1.0, 'fire': 0.7, 'moon': 1.0}
SHARE = {'candle': 1.0, 'fire': 0.6, 'moon': 0.6}


def read(name):
    with OpenEXR.File(os.path.join(args.folder, f'{name}.exr')) as file:
        return next(iter(file.channels().values())).pixels.astype(np.float32)


def spread(picture, there, reach=40):
    """Carries colours out over the edge of what there is, for the shapes that go a little past it."""
    filled, known = picture * there[..., None], there.astype(np.float32)
    done, weight = filled.copy(), known.copy()
    size = 1
    while size < reach:
        size *= 2
        wide = cv2.GaussianBlur(filled, (0, 0), size)
        mass = cv2.GaussianBlur(known, (0, 0), size)
        fresh = (weight < 0.02) & (mass > 1e-4)
        done[fresh] = wide[fresh] / mass[fresh][:, None]
        weight[fresh] = 1
    edge = (known > 0) & (known < 0.98)
    done[edge] = done[edge] / known[edge][:, None]
    return done


def strokes(pictures, guide, radius):
    """The anisotropic Kuwahara filter: every place takes the most even of the eight sectors round it, stretched along the form."""
    if radius < 1:
        return pictures
    high, wide = guide.shape
    gx, gy = cv2.Sobel(guide, cv2.CV_32F, 1, 0), cv2.Sobel(guide, cv2.CV_32F, 0, 1)
    e, f, g = (cv2.GaussianBlur(x, (0, 0), 3) for x in (gx * gx, gx * gy, gy * gy))
    root = np.sqrt((e - g) ** 2 + 4 * f * f)
    long, short = (e + g + root) / 2, (e + g - root) / 2
    angle = np.arctan2(-(long - e), f)  # along the form, not across it
    angle = np.where(np.abs(f) + np.abs(long - e) < 1e-9, 0, angle)
    even = np.where(long + short > 1e-9, (long - short) / (long + short + 1e-9), 0)
    a, b = (radius * (1 + even)).astype(np.float32), (radius / (1 + even)).astype(np.float32)
    cos, sin = np.cos(angle).astype(np.float32), np.sin(angle).astype(np.float32)
    sectors = 8
    total = [np.zeros((high, wide, pictures.shape[2]), np.float32) for _ in range(sectors)]
    ones, first, second = (np.zeros((sectors, high, wide), np.float32) for _ in range(3))
    yy, xx = np.mgrid[0:high, 0:wide].astype(np.float32)
    steps = [k / 4 for k in range(-4, 5)]
    for u in steps:
        for v in steps:
            far = u * u + v * v
            if far > 1.0:
                continue
            x, y = a * u * cos - b * v * sin, a * u * sin + b * v * cos
            here = cv2.remap(pictures, xx + x, yy + y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            light = cv2.remap(guide, xx + x, yy + y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
            if here.ndim == 2:
                here = here[..., None]
            way = float(np.arctan2(v, u))
            for k in range(sectors):
                off = abs((way - k * 2 * np.pi / sectors + np.pi) % (2 * np.pi) - np.pi)
                share = 1.0 if far < 1e-9 else max(0.0, 1 - off / (2 * np.pi / sectors)) ** 1.0
                share *= float(np.exp(-far * 1.2))
                if share <= 0:
                    continue
                total[k] += here * share
                ones[k] += share
                first[k] += light * share
                second[k] += light * light * share
    out, mass = np.zeros_like(pictures), np.zeros((high, wide), np.float32)
    for k in range(sectors):
        mean = first[k] / ones[k]
        rough = np.sqrt(np.maximum(second[k] / ones[k] - mean * mean, 0))
        weight = 1 / (1 + (rough * 160) ** 4)
        out += total[k] / ones[k][..., None] * weight[..., None]
        mass += weight
    return out / mass[..., None]


# The plan between two scenes has the corner's pictures by its own code, and any other tavern's with that tavern.
TABLES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/heist/scenes/pictures') if args.tavern == 'corner' else args.out
tables = [kind for kind in ('above', 'slant') if os.path.exists(os.path.join(args.folder, f'{kind}-candle.exr'))]
for kind in tables:
    # The table from straight over the plan, or aslant (room.py --above, --slant): one picture, lit as the page lights the room, for nothing moves in it.
    burns = {'candle': 2.3, 'fire': 0.5, 'moon': 1.2}
    if args.tavern != 'corner':
        # As the page burns them in that tavern's room.
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/tavern/taverns.ts')) as file:
            said = re.search(rf"^  {args.tavern}: .*burns: {{ candle: ([\d.]+), fire: ([\d.]+), moon: ([\d.]+) }}", file.read(), re.M)
        burns = dict(zip(('candle', 'fire', 'moon'), map(float, said.groups())))
        burns['moon'] = min(burns['moon'], 1.5)     # the sheet is the same blue on every table
    lit = sum(read(f'{kind}-{light}')[..., :3] * burns[light] for light in LIGHTS)
    root = np.cbrt(np.maximum(lit, 0))
    painted = strokes(root, np.sqrt(np.clip(lit @ np.array([0.3, 0.55, 0.15], np.float32), 0, 1.5)), args.strokes * lit.shape[1] / 2048 * 0.55) ** 3
    # Bright wax rolls off, and does not burn out.
    painted = np.where(painted > 0.6, 0.6 + 0.4 * (1 - np.exp(-(painted - 0.6) / 0.4)), painted)
    eye = np.where(painted <= 0.0031308, painted * 12.92, 1.055 * np.power(np.maximum(painted, 1e-6), 1 / 2.4) - 0.055)
    Image.fromarray(np.clip(eye * 255 + np.random.default_rng(3).normal(0, 0.5, eye.shape[:2])[..., None] + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(TABLES, f'{kind}.webp'), quality=min(args.quality, 84), method=6)
    print(f"{kind}.webp: {os.path.getsize(os.path.join(TABLES, f'{kind}.webp')) / 1024:.1f} kB")
if tables:
    raise SystemExit()

meta = {'pictures': {}}
with open(os.path.join(args.folder, 'shapes.json')) as file:
    shapes = json.load(file)

for layer in ('room', 'front'):
    given = {light: read(f'{layer}-{light}') for light in LIGHTS}
    alpha = given['candle'][..., 3]
    high, wide = alpha.shape
    cut = {light: spread(picture[..., :3], picture[..., 3]) for light, picture in given.items()}
    # The front layer is only the part of the picture that it takes up.
    box = shapes['frontBox'] if layer == 'front' else [0, 0, 1, 1]
    meta['pictures'][layer] = {'at': [round(v, 5) for v in box], 'most': {}}
    # Squared off as the eye has it, so that strokes are found as readily in the dark as in the light.
    whole = sum(cut[light] * MIX[light] for light in LIGHTS)
    guide = np.sqrt(np.clip(whole @ np.array([0.3, 0.55, 0.15], np.float32), 0, 1.5))
    # In several goes, or the memory runs short.
    # Cube roots, for most of the picture is dark, and a file has as many steps for the light as for the dark.
    stack = np.dstack([np.cbrt(np.maximum(cut[light], 0)) for light in LIGHTS])
    radius = args.strokes * wide / (box[2] - box[0]) / 2048 * (0.32 if layer == 'front' else 0.9)
    painted = np.dstack([strokes(stack[..., k:k + 3], guide, radius) for k in range(0, 9, 3)])
    for k, light in enumerate(LIGHTS):
        root = painted[..., k * 3:k * 3 + 3]
        # The candle's own wax would take all the steps, so it is cut off where it is white anyway.
        most = min(1.15, float(np.quantile(root.max(axis=2), 0.9985)))
        meta['pictures'][layer]['most'][light] = round(most, 4)
        flat = np.clip(root / most, 0, 1)
        if SHARE[light] < 1:
            flat = cv2.resize(flat, None, fx=SHARE[light], fy=SHARE[light], interpolation=cv2.INTER_AREA)
        # A breath of noise hides the steps between the darkest tones.
        noise = np.random.default_rng(3).normal(0, 0.5, flat.shape[:2])[..., None]
        Image.fromarray(np.clip(flat * 255 + noise + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(args.out, f'{layer}-{light}.webp'), quality=args.quality, method=6, use_sharp_yuv=True)

# The shapes: each corner once, whole numbers of 1/4000 m, and the corners of each triangle.
STEP = 1 / 4000
blob, parts = b'', {}
for part, size in (('room', 3), ('front', 3), ('plan', 3)):
    corners = np.array(shapes[part], np.float32).reshape(-1, 3)
    if part == 'plan':
        corners = np.hstack([corners, np.array(shapes['planUv'], np.float32).reshape(-1, 2)])
    whole = np.round(corners / STEP).astype(np.int32)
    whole = np.clip(whole, -32767, 32767).astype(np.int16)
    unique, index = np.unique(whole, axis=0, return_inverse=True)
    index = index.reshape(-1)
    assert len(unique) < 65536, part
    parts[part] = {'corners': len(unique), 'size': unique.shape[1], 'triangles': len(index) // 3}
    blob += unique.astype('<i2').tobytes() + index.astype('<u2').tobytes()
with open(os.path.join(args.out, 'shapes.bin'), 'wb') as file:
    file.write(blob)
with open(os.path.join(args.out, 'shapes.json'), 'w') as file:
    json.dump({**{key: shapes[key] for key in ('camera', 'lookAt', 'field', 'aspect')}, 'step': STEP, 'parts': parts, **meta}, file, indent=1)
    file.write('\n')
for name in sorted(os.listdir(args.out)):
    print(f'{os.path.getsize(os.path.join(args.out, name)) / 1024:7.1f} kB  {name}')
print(parts)
