"""One animal's sheet, in parts so that parts can be drawn at once.

  python sheet.py fox turn | faces 0..5 | cells 0..5 | page     (parts go to out/, the page to out/fox.jpg)
"""
import importlib
import os
import sys
import numpy as np
from guild import EXPRESSIONS

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
os.makedirs(OUT, exist_ok=True)
W = 2000
PAPER = dict(fox='#cfddd3', mouse='#ecdcb4', bat='#dacde0', dachshund='#e6cfbd')
SAY = {
    'fox': ('The assassin', 'Vain, smooth, patient. It has sewn its tail tip into a sock, because the white gives it away. The sock is a little short.',
            [('Idle', 'there is always something silver to look into'), ('Sneaking', 'scarf up, belly low, the tail following after'), ('Running', 'long and level; the tail steers'),
             ('Climbing', 'as if the wall had been put there for it'), ('Only the fox', 'folds itself into its own tail, and waits')]),
    'mouse': ('The lockpick', 'Nervous, quick, brave when it counts. The hood was cut for somebody bigger, with a pocket for each ear. Its tail holds the keys, so that they cannot ring.',
              [('Idle', 'wrings its paws, and counts the exits'), ('Sneaking', 'bent double over the keys, so that they keep quiet'), ('Running', 'everything at once'),
               ('Climbing', 'one eye open, to see if it is over'), ('Only the mouse', 'forgets to be afraid, given a lock')]),
    'bat': ('The shadow', 'Awkward on its feet, graceful off them, and a little theatrical. The cloak is its wings, patched where castles have caught them.',
            [('Idle', 'holds the pose until somebody looks'), ('Sneaking', 'behind its own wing, which hides nothing'), ('Running', 'three bad steps, and then the air takes it'),
             ('Climbing', 'hates this'), ('Only the bat', 'at home, upside down')]),
    'dachshund': ('The old hand', 'Digs, plans, and has done all this before. The coat has a pocket for everything, and it does the mending for all four of them.',
                  [('Idle', 'reads the plan again; it was right the first time'), ('Sneaking', 'long and low, one paw in the air until it is sure'), ('Running', 'down on all fours, and suddenly very fast'),
                   ('Climbing', 'paw over paw, complaining'), ('Only the dachshund', 'goes under')]),
}
FACES = ['Neutral', 'Alert', 'Sly', 'Afraid', 'Delighted', 'Straining']


def bounds(fs, tilt=0):
    p = np.concatenate([f['P'].reshape(-1, 3) for f in fs])
    return p.min(0), p.max(0)


def start(who):
    from render import fresh, studio, paper
    fresh(int(os.environ.get('TH', 1)))
    studio()
    paper(PAPER[who], wall=3.0)


def turned(f, yaw):
    from crewkit import rz
    g = dict(f)
    g['P'], g['N'] = f['P'] @ rz(yaw).T, f['N'] @ rz(yaw).T
    return g


SP = int(os.environ.get('SP', 40))


def turn(who):
    from render import put, camera, shoot
    c = importlib.import_module(who)
    start(who)
    f = c.make('neutral').finish(c.stand('neutral'))
    print(who, 'triangles in the model', f['base'], '; with stitches, patches and the keyhole', f['tris'])
    x, fs = 0, []
    for yaw in (0, -38, -90, 180):
        g = turned(f, yaw)
        lo, hi = bounds([g])
        put(g, (x - lo[0], 0, 0))
        x += hi[0] - lo[0] + .16
    top = bounds([f])[1][2]
    w = x - .16 + .24
    h = max(top + .24, w * .38)
    s = max(w, h / .42)
    cx = (x - .16) / 2
    cz = s * .42 / 2 - .11
    camera((cx, -14, cz + 1.2), (cx, 0, cz), ortho=s)
    shoot(f'{OUT}/{who}-turn.png', W, int(W * .42), SP)


def face(who, i):
    from render import put, camera, shoot
    c = importlib.import_module(who)
    start(who)
    e = EXPRESSIONS[i]
    f = c.make(e).finish(c.stand(e))
    put(f, (0, 0, 0), (-26, 0, 26)[i % 3])
    s = c.HEADW * 1.03
    camera((0, -14, c.HEAD + .9), (0, 0, c.HEAD + .01), ortho=s)
    shoot(f'{OUT}/{who}-face{i}.png', 660, 640, SP)


POSES = ['idle', 'sneak', 'run', 'climb', 'own']


def cell(who, i):
    from render import put, camera, shoot
    c = importlib.import_module(who)
    if i == 5:
        from render import fresh, plain, quad, world
        fresh(int(os.environ.get('TH', 1)))
        world(PAPER[who], 1.0)
        f = c.make('neutral').finish(c.stand('neutral'))
        x = 0
        for yaw in (0, -90):
            g = turned(f, yaw)
            lo, hi = bounds([g])
            put(g, (x - lo[0], 0, 0), black=True)
            x += hi[0] - lo[0] + .14
        x -= .14
        z0, z1 = 0, bounds([f])[1][2]
        x0, x1 = 0, x
    else:
        start(who)
        m, p, yaw, props = c.pose(POSES[i])
        f = turned(m.finish(p), yaw)
        put(f)
        qs = [turned(q, yaw) for q in props]
        for q in qs:
            put(q)
        lo, hi = bounds([f])
        x0, x1, z0, z1 = lo[0], hi[0], max(min(lo[2], 0), -.02), hi[2]
        if who == 'dachshund' and i == 4:
            x1 += .22
    s = max((x1 - x0) * 1.10, (z1 - z0) * 1.13 * 660 / 700)
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    camera((cx, -14, cz + 1.7), (cx, 0, cz), ortho=s)
    shoot(f'{OUT}/{who}-cell{i}.png', 660, 700, 12 if i == 5 else SP)


def page(who):
    from PIL import Image, ImageDraw, ImageFont
    d = os.environ.get('FONTS', '.')
    fell = lambda n: ImageFont.truetype(f'{d}/a.ttf', n)

    def ale(n, w=450):
        f = ImageFont.truetype(f'{d}/c.ttf', n)
        f.set_variation_by_axes([w])
        return f
    c = importlib.import_module(who)
    ink, soft = '#2d2a33', '#6a6268'
    back = '#f6efe0'
    H = 250 + int(W * .42) + 2 * 720 + 2 * 850 + 60
    im = Image.new('RGB', (W, H), back)
    g = ImageDraw.Draw(im)
    job, say, poses = SAY[who]
    g.text((40, 14), c.TITLE, font=fell(116), fill=ink)
    x = 40 + g.textlength(c.TITLE, font=fell(116)) + 36
    top = dict(fox=(1.45, 'its head', 1.62, 'its ears'), mouse=(.95, 'the hood', 1.03, 'its ears'), bat=(1.12, 'its head', 1.32, 'its ears'), dachshund=(1.45, 'the cap', 1.58, 'flame'))[who]
    g.text((x, 72), f'{job}.  {top[0]:.2f} m to the top of {top[1]}, {top[2]:.2f} with {top[3]}', font=ale(42, 500), fill=soft)
    f = ale(38)
    words, line, y = say.split(), '', 148
    for w in words + [None]:
        if w is None or g.textlength(line + ' ' + w, font=f) > W - 80:
            g.text((40, y), line, font=f, fill=ink)
            y += 46
            line = ''
        line = (line + ' ' + (w or '')).strip()
    y = 250

    def paste(p, x, y, r=14):
        m = Image.open(p).convert('RGB')
        k = Image.new('L', m.size, 0)
        ImageDraw.Draw(k).rounded_rectangle((0, 0, m.width - 1, m.height - 1), r, fill=255)
        im.paste(m, (x, y), k)
        return m.height
    y += paste(f'{OUT}/{who}-turn.png', 0, y, 0) + 20
    for i in range(6):
        x = 5 + (i % 3) * 665
        yy = y + (i // 3) * 712
        paste(f'{OUT}/{who}-face{i}.png', x, yy)
        g.text((x + 330, yy + 646), FACES[i], font=ale(40, 600), fill=ink, anchor='ma')
    y += 2 * 712 + 14
    for i in range(6):
        x = 5 + (i % 3) * 665
        yy = y + (i // 3) * 830
        paste(f'{OUT}/{who}-cell{i}.png', x, yy)
        a, b = poses[i] if i < 5 else ('By its outline', 'from in front, and from the side')
        g.text((x + 330, yy + 704), a, font=ale(40, 600), fill=ink, anchor='ma')
        g.text((x + 330, yy + 752), b, font=ale(31), fill=soft, anchor='ma')
    y += 2 * 830
    im.crop((0, 0, W, y + 10)).save(f'{OUT}/{who}.jpg', quality=88)


if __name__ == '__main__':
    who, part = sys.argv[1:3]
    if part == 'turn':
        turn(who)
    elif part == 'page':
        page(who)
    else:
        for i in sys.argv[3:]:
            (face if part == 'faces' else cell)(who, int(i))
