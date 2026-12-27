"""Quick look while working: python look.py fox [body|face] -> a strip of pictures."""
import sys, importlib, os
from shared import *
from PIL import Image
VIEWS = {'front': 0, 'tq': -35, 'side': -90, 'back': 180, 'btq': 145, 'tql': 35}
OUT = os.environ.get('CREW_OUT', '/tmp/crew-b'); os.makedirs(OUT, exist_ok=True)


def strip(name, items, w=300, h=470, samples=10, bg=(238, 230, 214), wide=1.25):
    """items: (view, pose, expression, 'face' or None)."""
    mod = importlib.import_module(name); ims = []
    for it in items:
        view, pose, expr, crop = (list(it) + [None] * 4)[:4]
        reset(); m = mod.build(expr); v, R, T = mod.SK.skin(m, pose if pose is not None else mod.IDLE)
        to_blender(m, v, name, yaw=view if isinstance(view, (int, float)) else VIEWS[view])
        H = mod.HEIGHT; studio(H)
        if crop == 'face':
            z = getattr(mod, 'FACEZ', T['head'][2] + .12)
            camera((0, 4, z + .15), (0, 0, z), ortho=getattr(mod, 'FACEW', .85))
        else:
            camera((0, 6, H * .5 + .75), (0, 0, H * .52), ortho=H * wide)
        p = f'{OUT}/_{os.getpid()}.png'
        render(p, w, h if crop != 'face' else w, samples)
        im = Image.open(p); b = Image.new('RGB', im.size, bg); b.paste(im, (0, 0), im); ims.append(b)
    print(name, m.tris(), 'tris')
    o = Image.new('RGB', (sum(i.width for i in ims), max(i.height for i in ims)), bg); x = 0
    for i in ims:
        o.paste(i, (x, 0)); x += i.width
    return o


if __name__ == '__main__':
    n = sys.argv[1]; k = sys.argv[2:] or ['body', 'face']; r = []
    if 'body' in k:
        r.append(strip(n, [('front',), ('tq',), ('side',), ('back',)]))
    if 'face' in k:
        r.append(strip(n, [('front', None, None, 'face'), ('tq', None, None, 'face'), ('side', None, None, 'face')], w=400))
    if 'expr' in k:
        mod = importlib.import_module(n); its = []
        for x in FACES:
            e, ears = face_of(mod, x); its.append((-20, {**mod.IDLE, **ears}, e, 'face'))
        a = strip(n, its, w=400); r += [a.crop((0, 0, 1200, 400)), a.crop((1200, 0, 2400, 400))]
    o = Image.new('RGB', (1200, sum(i.height for i in r))); y = 0
    for i in r:
        o.paste(i, (0, y)); y += i.height
    o.save(f'{OUT}/{n}.png')
