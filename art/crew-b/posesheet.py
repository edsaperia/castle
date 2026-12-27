"""python posesheet.py fox [key ...]: the poses in a row, small, while working."""
import sys, os
from poses import *
from PIL import Image
OUT = os.environ.get('CREW_OUT', '/tmp/crew-b')


def frame_camera(B, w, h, pad=1.1, elev=.16, lens=None):
    """An orthographic camera ahead of the scene that fits the animal's own points."""
    c = (B.min(0) + B.max(0)) / 2; ex = B.max(0) - B.min(0)
    hw, hh = ex[0] * pad, (ex[2] * math.cos(elev) + ex[1] * math.sin(elev)) * pad
    s = max(hw, hh * w / h) if w >= h else max(hh, hw * h / w)
    camera((c[0], -c[1] + 6 * math.cos(elev), c[2] + 6 * math.sin(elev)), (c[0], -c[1], c[2]), ortho=s)


def shot(name, key, w=330, h=420, samples=10, path=None, bg=(238, 230, 214), pad=1.12):
    d = POSES[name][key]; reset(); m, B = place(name, key, bounds=True)
    studio(d.get('top', MODS[name].HEIGHT)); frame_camera(B, w, h, pad)
    p = path or f'{OUT}/_{os.getpid()}.png'; render(p, w, h, samples)
    if path: return
    im = Image.open(p); b = Image.new('RGB', im.size, bg); b.paste(im, (0, 0), im); return b


if __name__ == '__main__':
    n = sys.argv[1]; ks = sys.argv[2:] or list(POSES[n]); ims = [shot(n, k) for k in ks]
    o = Image.new('RGB', (330 * len(ims), 420))
    for i, im in enumerate(ims): o.paste(im, (330 * i, 0))
    o.save(f'{OUT}/{n}_poses.png')
