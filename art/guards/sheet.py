"""The pictures of the houses. python sheet.py card crumb | parade | cousins | far | join ; GUARD_OUT is where they go.
GUARD_Q (size) and GUARD_N (samples) make quick ones."""
import sys, os
from acts import *
from render import *
import arms
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.environ.get('GUARD_OUT', '.'); Q = float(os.environ.get('GUARD_Q', 1)); NS = int(os.environ.get('GUARD_N', 28)); os.makedirs(OUT + '/parts', exist_ok=True)
PART = lambda n: f'{OUT}/parts/{n}.png'
TEXT = {      # who they are; the habit; the knock-out; what it is good for in play
    'crumb': ('Mice. Stout, white, and moustached to the ears.', 'Stops for biscuits', 'At each end of his round he sets down lantern and fork, and nibbles: four seconds, eyes shut.', 'Rung like a bell', 'His helmet goes DONG. He turns round twice and lies down with his feet up.'),
    'dangle': ('Bats. On duty right way up, and off it the wrong way.', 'Rests upside down', 'Half his round he hangs from a beam with his lantern beside him, so the light falls from above and the floor by the wall is dark.', 'Still holding on', 'His arms drop, and nothing else does. He sleeps where he hangs.'),
    'drool': ('Bloodhounds. Very sad, and very thorough.', 'Follows his nose', 'He goes nose down along the way you came, wherever it went, and never once looks up.', 'Down like a rug', 'He folds from the front, tail last. The tail wags.'),
    'honk': ('Geese. They have a drill for everything.', 'Calls the next one', 'One honk, and the next goose along comes to look, and honks. They see well to both sides and badly straight ahead.', 'The neck goes last', 'He sits, and his neck comes down in a slow curl on to his own hat.'),
    'nod': ('Cats. They were told it was a day job.', 'Falls asleep on his feet', 'Three snores and he wakes with a start, looks once each way, and is off again.', 'No change', 'He sits down. It is hard to say when it happened.'),
    'fleece': ('Sheep. If one goes, they all go.', 'Follows the one in front', 'They walk in a line. Only the first looks where he is going, and nobody looks back.', 'Quietly, in wool', 'He goes over with a soft sort of bump and lies there with his feet up. Nobody hears.'),
    'hoot': ('Owls. They stand still. That is the trouble.', 'His head goes all the way round', 'He never moves from his place: his head turns, slowly, right round, and stops where it began. Only the light in his hand stays put.', 'Runs down', 'His head goes round twice more by itself, and he sits.'),
    'preen': ('Peacocks. The post has a mirror. They asked.', 'Stops at every mirror', 'And at every polished breastplate. Up goes the tail, and he sees nothing else for five seconds: nor can anybody see past him.', 'Faints beautifully', 'A sigh, half a turn, and down on his front, with his tail over him like a blanket.'),
    'swank': ("Foxes. Fox's own family. They don't mention him.", 'Nose in the air', 'Drill to the inch, always on time. He looks over anything lower than his own chin.', 'Sits down in his ruff', 'His legs go out before him, quite straight, and his plume comes down last.'),
}
FONTS = '/usr/share/fonts/truetype/'


def font(k, bold=False):
    for f in ((FONTS + 'freefont/FreeSerifBold.ttf') if bold else (FONTS + 'freefont/FreeSerif.ttf'), FONTS + 'dejavu/DejaVuSerif.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, int(k * Q))
    return ImageFont.load_default()


def tint(c, k): return '#%02x%02x%02x' % tuple(int(255 * v) for v in mix(c, '#fff6e4', k))


def lin3(c): return (*lin(hexrgb(c)), 1)


def studio2(ground, night=False):
    fresh(4); paper(ground, wall=5)
    if not night: studio()
    else:
        world('#8f9cc8', .85); light('SUN', (-3, -5, 6), (0, 0, .5), 2.6, '#fff0dc', .2); light('SUN', (4, 4, 5), (0, 0, .8), 1.0, '#b9c8ff', .3)


def frame(fs, yaw, w, h, el=6, margin=1.12, least=0, shift=0):
    """An even camera that takes in the figures, turned by yaw."""
    P0 = np.vstack([g['P'].reshape(-1, 3) for g in fs]) @ rz(yaw).T; e = rad(el); d = A(0, -math.cos(e), math.sin(e)); up = A(0, math.sin(e), math.cos(e)); y = P0 @ up; x = P0[:, 0]
    H = max(np.ptp(y) * margin, np.ptp(x) * margin * h / w, least); c = A(1, 0, 0) * ((x.max() + x.min()) / 2) + up * ((y.max() + y.min()) / 2 + shift * H) + d * 18; camera(tuple(c), tuple(c - d), ortho=H * max(w / h, 1))


def snap(n, w, h, s=None): shoot(PART(n), int(w * Q), int(h * Q), s or NS)


def mirror(at, yaw):
    m = bpy.data.materials.new('mirror'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .02; b.inputs['Base Color'].default_value = (.86, .92, 1, 1)
    t = np.linspace(0, 2 * math.pi, 28, endpoint=False); R = rz(yaw); quad([tuple(R @ A(math.cos(a) * .50, 0, 1.15 + math.sin(a) * .98) + A(*at)) for a in t], m)
    M = Model(PROP); M.tube([(math.cos(a) * .53, .02, 1.15 + math.sin(a) * 1.01) for a in np.linspace(0, 2 * math.pi, 25)], [.045] * 25, 'root', BRASS, n=6, mat=METAL)
    for g in (1, -1): M.box((g * .34, .05, .14), (.08, .42, .28), 'root', BRASS, mat=METAL, taper=.5)
    return moved(M.finish(Pose(PROP)), R, at)


def card(k):
    hs = HOUSES[k]; a, b = hs['colours']; soft = tint({'swank': '#c9b78a', 'hoot': '#b9b3c4', 'preen': '#a9c46a', 'nod': '#dba0bd'}.get(k, hs['panel'][0]), .62)
    # the guard
    f = figure(k); studio2(soft); [put(g, yaw=26) for g in f]; frame(f, 26, 700, 860, 5, 1.08); snap(k + '_front', 700, 860)
    f = figure(k); studio2(soft); [put(g, yaw=207) for g in f]; frame(f, 207, 460, 560, 5, 1.08); snap(k + '_back', 460, 560)
    # the habit
    y = {'hoot': 0, 'preen': 40, 'drool': 38, 'fleece': 62, 'honk': 40}.get(k, 24); f = act(k, 0); studio2(tint(soft, .1)); allf = list(f)
    if k == 'honk': allf += [moved(g, rz(-118), A(-1.15, -.95, 0)) for g in act(k, 0)]
    if k == 'fleece':
        for i in (1, 2): allf += [moved(g, np.eye(3), A(.02 * i, .74 * i, 0)) for g in figure(k, marching, 'asleep')]

    for g in allf: put(g, yaw=y)
    if k == 'preen':
        q = rz(y) @ A(0, -1.55, 0); n = unit(unit(-q) + A(.10, -1, 0)); m = mirror(tuple(q), math.degrees(math.atan2(n[0], -n[1]))); put(m); allf.append(moved(m, rz(-y)))
    frame([g for i, g in enumerate(allf) if i != 1 and not (k == 'honk' and i == 5) and not (k == 'fleece' and i % 3 == 1)] if k != 'dangle' else [allf[0], allf[2]], y, 700, 560, 7 if k != 'preen' else 5, 1.16); snap(k + '_habit', 700, 560)
    # knocked out
    y = {'crumb': 82, 'fleece': 55, 'drool': 32, 'preen': 28}.get(k, 26); f = act(k, 1); studio2('#5a659a', True); [put(g, yaw=y) for g in f]
    frame([g for i, g in enumerate(f) if not (k == 'dangle' and i == 2)], y, 700, 560, 36 if k == 'preen' else 14, 1.16); snap(k + '_out', 700, 560)


def shield(d, x, y, w, field, fig, name, edge=BRASS):
    """A shield for a wall."""
    h = w * 1.18; t = np.linspace(0, 1, 14); out = [(-.5, 0), (.5, 0)] + [(.5 * math.cos(q * math.pi / 2) ** .8, .42 + .58 * math.sin(q * math.pi / 2)) for q in t] + [(-.5 * math.cos(q * math.pi / 2) ** .8, .42 + .58 * math.sin(q * math.pi / 2)) for q in t[::-1]]
    p = [(x + u * w, y + v * h) for u, v in out]; d.polygon(p, fill=field); d.line(p + [p[0]], fill=edge, width=max(2, int(w * .035)), joint='curve'); arms.draw(d, fig, x, y + h * .44, w * .37, name, field)


def flag(d, x, y, w, hs):
    """A flag on its pole: the beast by the pole, and the coat's two colours to the end of it."""
    a, b = hs['colours']; f, g = hs['panel']; h = w * .60; n = 40; top = lambda t: y + math.sin(t * 7) * h * .05 * t; pt = lambda t, v: (x + t * w, top(t) + v * h)
    band = lambda t0, t1, v0, v1, c: d.polygon([pt(t, v0) for t in np.linspace(t0, t1, 14)] + [pt(t, v1) for t in np.linspace(t1, t0, 14)], fill=c)
    for i in range(4): band(.5, 1.0, i / 4, (i + 1) / 4 + .004, (a, b)[i % 2])
    band(0, .53, 0, 1, f); arms.draw(d, hs['figure'], x + w * .265, top(.26) + h * .5, h * .37, g, f); d.line([pt(t, 0) for t in np.linspace(0, 1, 20)] + [pt(1, 1)] + [pt(t, 1) for t in np.linspace(1, 0, 20)], fill=tint('#5a4a40', .25), width=max(1, int(2 * Q)))
    d.rectangle((x - w * .035, y - h * .16, x - w * .002, y + h * 1.55), fill=WOOD); d.ellipse((x - w * .055, y - h * .28, x + w * .02, y - h * .10), fill=BRASS)


def wrap(d, s, f, w):
    out, line = [], ''
    for x in s.split():
        if d.textlength((line + ' ' + x).strip(), font=f) > w: out.append(line); line = x
        else: line = (line + ' ' + x).strip()
    return out + [line]


def join(k):
    hs = HOUSES[k]; who, h1, h2, o1, o2 = TEXT[k]; W, H = 2000, 1010; q = lambda v: int(v * Q); im = Image.new('RGB', (q(W), q(H)), '#f6eedd'); d = ImageDraw.Draw(im); ink = '#2f2a33'

    def pic(n, x, y, w, h):
        p = Image.open(PART(n)).convert('RGB').resize((q(w), q(h))); m = Image.new('L', p.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, p.width - 1, p.height - 1), q(16), fill=255); im.paste(p, (q(x), q(y)), m)

    def say(s, x, y, k_, bold=False, w=None, col=ink, gap=1.18):
        f = font(k_, bold)
        for l in (wrap(d, s, f, q(w)) if w else [s]): d.text((q(x), q(y)), l, font=f, fill=col); y += k_ * gap
        return y
    say(f"House {hs['name']}", 40, 18, 78, True); say(who, 44, 104, 33, col='#5d5560'); y = 160
    pic(k + '_front', 40, y, 660, 811); pic(k + '_back', 730, y + 455, 290, 356)
    flag(d, q(765), q(y + 40), q(440), hs); shield(d, q(1132), q(y + 500), q(200), hs['panel'][0], hs['figure'], hs['panel'][1])
    for n, Y, t, w in ((k + '_habit', y, h1, h2), (k + '_out', y + 412, o1, o2)): pic(n, 1255, Y, 499, 399); yy = say(t, 1772, Y + 4, 32, True, 205, gap=1.05); say(w, 1772, yy + 6, 25, w=205, gap=1.12)
    im.save(f'{OUT}/{k}.jpg', quality=90)


CAMERA_FOV = float(os.environ.get('GUARD_FOV', 60))


def corridor(long=22, w=3.6):
    """A long pale passage, as the castle's are."""
    import random; r = random.Random(5); M = Model(PROP); tone = lambda: r.choice(['#cfc8ba', '#c6bfb0', '#d7d0c3', '#bdb5a6'])
    for i in range(int(long / .8) + 6):
        for g in (1, -1):
            for j in range(8): M.box((g * (w / 2 + .1), -4.8 + i * .8 + (.4 if j % 2 else 0), .2 + .4 * j), (.2 + r.uniform(0, .02), .785, .385), 'root', tone(), mat=CLOTH, soft=.05)
        for x in range(4): M.box((-w / 2 + w / 8 + x * w / 4, -4.8 + i * .8, -.05), (w / 4 - .012, .788, .1), 'root', r.choice(['#a39a8b', '#988f80', '#aea596']), mat=CLOTH, soft=.05)
    for i in range(12):
        for j in range(8): M.box((-w / 2 + .3 + (i % 6) * .6, long - .1, .2 + .4 * j), (.59, .2, .385), 'root', tone(), mat=CLOTH, soft=.05) if i < 6 else None
    return M.finish(Pose(PROP))


def crew_model(name):
    import importlib; st = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'storybook'); sys.path.insert(0, st) if st not in sys.path else None
    from acting import load
    F, MV = load(name); M = F.make('neutral'); c = MV.CLIPS['stand']['pose'](0.0); p = getattr(c, 'p', c); f = M.finish(p); k = F.SCALE; f['P'] = f['P'] * k
    # the crossbow is folded away in the game
    if name == 'fox':
        hide = np.array([any(M.W[i].get('bow', 0) > 0 for i in t[:3]) for t in M.T] + [False] * (f['tris'] - f['base'])); f = {**f, **{q: f[q][~hide] for q in ('P', 'N', 'K', 'M')}}
    return f


def lamps(k, at=(0, 0, 0), yaw=0, power=26):
    """The light a guard's lantern throws."""
    f = figure(k); g = f[2]; c = rz(yaw) @ g['P'].reshape(-1, 3).mean(0) + A(*at); light('POINT', tuple(c + A(0, 0, -.02)), power=power, col='#ffb458', size=.09); return f


def far(k):
    """From behind the player's shoulder, the guard 15 m off with his back to us, by lantern light: as the game's camera sees it, and the middle of that, larger."""
    fresh(4); world('#1b2547', .30); put(corridor(24)); D = 15.0
    f = lamps(k, (1.15, D, 0), 0, 1); [put(moved(g, rz(180)), (1.15, D, 0), 0) for g in f]
    c = rz(180) @ f[2]['P'].reshape(-1, 3).mean(0) + A(1.15, D, 0); light('POINT', tuple(c), power=34, col='#ffb458', size=.09)
    for y in (4.5, 12.0, 19.0): light('POINT', (-1.45, y, 2.1), power=30, col='#ff9d48', size=.12)
    fox = crew_model('fox'); put(moved(fox, rz(180))); light('POINT', (.3, .6, 1.2), power=9, col='#ffca8a', size=.08); light('AREA', (1.2, -2.5, 3), (0, 0, 1), 25, '#8fa6e6', 1.2)
    camera((.4, -2.75, 1.85), (.36, 8, 1.15), 50); cam = bpy.context.scene.camera.data; cam.sensor_fit = 'VERTICAL'; cam.angle = rad(CAMERA_FOV); snap(k + '_game', 1688, 780, NS)
    from bpy_extras.object_utils import world_to_camera_view as seen
    p = seen(bpy.context.scene, bpy.context.scene.camera, Vector((1.2, D, .95))); im = Image.open(PART(k + '_game')).convert('RGB'); w, h = im.size; cw = int(w * .105); ch = int(cw * .72); cx, cy = int(p.x * w), int((1 - p.y) * h)
    im.crop((cx - cw // 2, cy - ch // 2, cx + cw // 2, cy + ch // 2)).resize((int(500 * Q), int(360 * Q)), Image.LANCZOS).save(PART(k + '_far'))


ORDER = ['crumb', 'dangle', 'drool', 'honk', 'preen', 'hoot', 'swank', 'nod', 'fleece']      # as the campaign meets them (issue #161), and two to spare


def parade():
    """All nine, in line, the seven of the campaign first."""
    studio2('#e9dcc0'); x = 0; all_ = []; xs = []
    for i, k in enumerate(ORDER):
        x += .56; f = [moved(g, rz(16), A(x, .0, 0)) for g in figure(k)]; xs.append((k, x)); all_ += f; x += .56 + (.18 if k == 'preen' else 0); [put(g) for g in f]
    frame(all_, 0, 2400, 700, 4, 1.03, shift=-.02); snap('parade', 2400, 700)
    im = Image.open(PART('parade')).convert('RGB'); o = Image.new('RGB', (im.width, im.height + int(78 * Q)), '#f6eedd'); o.paste(im, (0, 0)); d = ImageDraw.Draw(o); P0 = np.vstack([g['P'].reshape(-1, 3) for g in all_]); m, w = (P0[:, 0].max() + P0[:, 0].min()) / 2, bpy.context.scene.camera.data.ortho_scale
    for k, x in xs: n = HOUSES[k]['name']; f = font(46, True); d.text((((x - m) / w + .5) * im.width - d.textlength(n, font=f) / 2, im.height + 8 * Q), n, font=f, fill='#2f2a33')
    o.save(OUT + '/parade.jpg', quality=90)


def cousins():
    """Each of the crew beside the guard of its own kind, before and behind, by candlelight."""
    for j, yaw in enumerate((18, 200)):
        studio2('#4a4456', True); x = 0; all_ = []
        for c, k in (('mouse', 'crumb'), ('bat', 'dangle'), ('dachshund', 'drool'), ('fox', 'swank')):
            for f, dx in (([crew_model(c)], .46), (figure(k), .62)): x += dx; g2 = [moved(g, rz(yaw), A(x, 0, 0)) for g in f]; all_ += g2; [put(g) for g in g2]; x += dx * .85
            x += .30
        frame(all_, 0, 2400, 620, 5, 1.03); snap(f'cousins{j}', 2400, 620)
    a, b = (Image.open(PART(f'cousins{j}')).convert('RGB') for j in (0, 1)); o = Image.new('RGB', (a.width, a.height * 2 + int(8 * Q)), '#f6eedd'); o.paste(a, (0, 0)); o.paste(b, (0, a.height + int(8 * Q))); o.save(OUT + '/cousins.jpg', quality=90)


def distance():
    """All nine backs at 15 m, as large as the middle of the picture on a phone, and one whole picture."""
    q = lambda v: int(v * Q); im = Image.new('RGB', (q(2000), q(1330)), '#f6eedd'); d = ImageDraw.Draw(im); g = Image.open(PART('crumb_game')).convert('RGB').resize((q(1160), q(536))); im.paste(g, (q(0), q(0))); f = font(30)
    for i, k in enumerate(ORDER):
        x, y = ((1180 + (i % 2) * 412, i // 2 * 0) if i < 2 else (((i - 2) % 4) * 502, 0)); p = Image.open(PART(k + '_far')).convert('RGB').resize((q(395), q(284)))
        X, Y = [(1185, 0), (1600, 0), (1185, 330), (1600, 330)][i] if i < 4 else ((i - 4) * 401, 660); im.paste(p, (q(X), q(Y))); d.text((q(X + 6), q(Y + 286)), HOUSES[k]['name'], font=f, fill='#2f2a33')
    d.text((q(6), q(544)), 'The whole picture, on a phone held sideways. The guard is 15 m off, to the right of the ears.', font=f, fill='#5d5560'); im.crop((0, 0, q(2000), q(985))).save(OUT + '/distance.jpg', quality=90)


if __name__ == '__main__': globals()[sys.argv[1]](*sys.argv[2:])
