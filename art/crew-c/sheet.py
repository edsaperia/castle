"""The pictures to hand in. python sheet.py animal fox | crew | game | join fox ; CREW_OUT is where they go."""
import sys, importlib
from shared import *
from PIL import Image, ImageDraw, ImageFont
OUT = os.environ.get('CREW_OUT', '.'); Q = float(os.environ.get('CREW_Q', 1)); N = int(os.environ.get('CREW_N', 40))
CREW = ('fox', 'mouse', 'bat', 'dachshund'); FACES = ('neutral', 'alert', 'sly', 'afraid', 'delighted', 'straining')
WHO = dict(fox=('THE FOX', 'the assassin', '1.63 m to the hood, 1.83 m to the ear tips, up on its toes'), mouse=('THE MOUSE', 'the lockpick', '0.94 m to the hood, 1.06 m to the ear tips, on its haunches'),
    bat=('THE BAT', 'the shadow', '1.08 m to the crown, 1.44 m to the ear tips; 2.8 m across the wings'), dachshund=('THE DACHSHUND', 'the old hand', '0.60 m at the back, 0.81 m to the crown; 1.55 m sat up'))
def P(n): os.makedirs(f'{OUT}/parts', exist_ok=True); return f'{OUT}/parts/{n}.png'
def snap(name, w, h, n=None): shoot(P(name), int(w * Q), int(h * Q), n or N)
def rest(A, expr='neutral', face=False):
    r, ps = A.build(expr); p = Pose(r); A.stand(p); h = A.face(expr)['hp'] if face else (0, 0, 0)
    if face: p.R['head'] = p.R.get('head', np.eye(3)) @ euler(*h); p.G = {}
    return [p.apply(m) for m in ps] + (A.after(p) if hasattr(A, 'after') else [])
ANG = (0, 38, 90, 180)
def vw(A): return getattr(A, 'WIDTHS', (560, 640, 680, 520))
def animal(a, part='all'):
    A = importlib.import_module(a); base = rest(A); hi = max(frame(base, (), t, 5, 0, w / 700, go=False) for t, w in zip(ANG, vw(A)))
    if part in ('all', 'views'):
        for i, (ang, w) in enumerate(zip(ANG, vw(A))):
            start(N); studio((0, 0, .7), 1., ang=ang); draw(base); frame(base, (), ang, 5, hi, w / 700); snap(f'{a}_view{i}', w, 700)
        for i, x in enumerate(FACES):
            start(N); ps = rest(A, x, True); c = A.HEAD + A.HC + V(0, 0, getattr(A, 'DROP', 0)); studio(c, .5, ang=26, floor=False); world(PAPER, .75); draw(ps); t = math.radians(26); camera(c + V(math.sin(t), -math.cos(t), .08) * 4, c, ortho=A.HO); snap(f'{a}_face{i}', 400, 400)
    if part in ('all', 'poses'):
        for i, n in enumerate(A.NAMES):
            ps, props, cam, p = figure(A, n); start(N); studio(np.vstack([m.v for m in ps]).mean(0), 1., ang=cam['ang']); draw(ps); draw(props, 'prop'); frame(ps, props if cam.get('see') else (), cam['ang'], cam.get('el', 7), cam['h'], 800 / 640); snap(f'{a}_pose{i}', 800, 640)
            start(4); world('#cfc8ba', 1); draw(ps, black=True); frame(ps, (), cam['ang'], cam.get('el', 7), 0, 1.2); snap(f'{a}_dark{i}', 400, 333, 8)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'
def font(k, bold=False):
    f = FONT.replace('.ttf', '-Bold.ttf') if bold else FONT
    try: return ImageFont.truetype(f, int(k * Q))
    except OSError: return ImageFont.load_default(int(k * Q))
def join(a):
    A = importlib.import_module(a); q = lambda v: int(v * Q); W, H = 2400, 150 + 700 + 60 + 400 + 60 + 2 * 700 + 333 + 40
    im = Image.new('RGB', (q(W), q(H)), PAPER); d = ImageDraw.Draw(im); ink = '#262a3d'
    def put(n, x, y): im.paste(Image.open(P(n)).convert('RGB'), (q(x), q(y)))
    def say(t, x, y, k=26, b=False, c=ink): d.text((q(x), q(y)), t, font=font(k, b), fill=c)
    n, role, tall = WHO[a]; say(n, 50, 34, 64, True, A.OWN); say(role, 60 + d.textlength(n, font=font(64, True)) / Q + 20, 62, 36); say(tall, 2350 - d.textlength(tall, font=font(26)) / Q, 72, 26)
    y = 150
    for i in range(4): put(f'{a}_view{i}', sum(vw(A)[:i]), y)
    y += 700
    for i, x in enumerate(FACES): put(f'{a}_face{i}', i * 400, y + 10); say(x.capitalize(), i * 400 + 30, y + 416)
    y += 490
    for i, n in enumerate(A.NAMES):
        X, Y = i % 3 * 800, y + i // 3 * 700; put(f'{a}_pose{i}', X, Y); say(A.NAMES[n], X + 30, Y + 648)
    y += 1400
    for i in range(6): put(f'{a}_dark{i}', i * 400, y)
    im.crop((0, 0, q(W), q(y + 333))).save(f'{OUT}/{a}.jpg', quality=88)

# ------------------------------------------------------------------ a room of the castle
def hall(depth=1.9, w=4.8, h=3.4, arch=True):
    """Pale ashlar, a dark arch behind, slabs underfoot."""
    import random; q = random.Random(7); m = Mesh(); tone = lambda: q.choice(['#dcd6c8', '#d3ccbc', '#e2dccf', '#cbc3b2', '#d8d0c0'])
    inside = lambda x, z: arch and ((abs(x - .55) < .82 and z < 1.7) or math.hypot(x - .55, z - 1.7) < .82)
    H = .34
    for i in range(int(h / H) + 1):
        x = -w - (.3 if i % 2 else 0)
        while x < w:
            b = q.uniform(.5, .74); z = i * H
            L, R_ = x, x + b
            if arch and z < 2.52:
                e = .84 if z < 1.7 else math.sqrt(max(0, .84 ** 2 - (z - 1.7) ** 2))
                if L < .55 < R_ and e > 0: m = m + box(((R_ + max(L, .55 + e)) / 2, depth + .15, z + H / 2), (max(.01, R_ - .55 - e), .3, H - .01), tone(), 'stone') if R_ > .55 + e else m; R_ = min(R_, .55 - e)
                elif .55 - e < R_ <= .55: R_ = .55 - e
                elif .55 <= L < .55 + e: L = .55 + e
            if R_ - L > .02: m = m + box(((L + R_) / 2, depth + .15 - q.uniform(0, .015), z + H / 2), (R_ - L - .010, .3, H - .010), tone(), 'stone')
            x += b
    if arch:
        K = 13; y0, y1 = depth - .17, depth + .2
        for k in range(K):
            a, b = math.pi * (k + .02) / K, math.pi * (k + .98) / K; v = [(.55 + math.cos(t) * r, y, 1.7 + math.sin(t) * r) for y in (y0, y1) for t, r in ((a, .82), (a, 1.12 + .04 * (k % 2)), (b, 1.12 + .04 * (k % 2)), (b, .82))]
            m = m + Mesh(v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], '#e6e0d3' if k % 2 else '#dbd4c5', 'stone')
        for x0, x1, z0, z1 in ((-w, -.36, 0, 2.7), (1.46, w, 0, 2.7), (-w, w, 2.7, h)): m = m + box(((x0 + x1) / 2, depth + .33, (z0 + z1) / 2), (x1 - x0, .1, z1 - z0), '#bdb5a4', 'stone')
        for x in (-.38, 1.48):
            for i in range(5): m = m + box((x, depth - .02, .17 + .34 * i), (.29, .34, .33), '#e6e0d3', 'stone')
    for i in range(12):
        for j in range(-11, 12): m = m + box((j * .62 + (.31 if i % 2 else 0), depth - .3 - i * .62, -.05 + q.uniform(-.004, .004)), (.61, .61, .1), q.choice(['#b9b09f', '#afa695', '#c2b9a8']), 'stone')
    m = m + box((0, depth + .35, h / 2), (2 * w, .02, h * 1.2), '#c9c1b0', 'stone') if not arch else m; return m
def torch(at):
    a = V(at); m = box(a + V(0, .10, -.05), (.10, .04, .26), '#3a3638', 'metal') + tube([a + V(0, .1, -.1), a + V(0, 0, -.16), a + V(0, -.02, 0)], .014, 5, '#3a3638', 'metal') + tube([a + V(0, -.02, -.16), a + V(0, -.02, .10), a + V(0, -.02, .16)], [.020, .034, .052], 7, '#5a3d2a', 'leather')
    f = Mesh()
    for r, h, c in ((.052, .30, '#ff7a1c'), (.034, .22, '#ffc04a')):
        f = f + tube([a + V(0, -.02 - (.02 if r < .04 else 0), .15), a + V(0, -.02 - (.02 if r < .04 else 0), .15 + h * .35), a + V(.015, -.02, .15 + h)], [r * .7, r, .002], 6, c, 'glow')
    return m, f
def placed(ms, at=(0, 0, 0), turn=0): return [m.copy().turn(rot('z', turn)).move(at) for m in ms]
def crew(w=2000, h=1250):
    start(int(N * 2)); world('#1c2740', .34); draw([hall()], 'hall', .035); t, f = torch((-1.30, 1.62, 1.95)); draw([t, f], 'torch', 0)
    light('POINT', (-1.30, 1.30, 2.3), (0, 0, 0), 75, '#ff9440', .10); light('AREA', (-2.2, -3.4, 2.3), (0, 0, .7), 105, '#ffb870', .9); light('AREA', (3.2, -3.0, 2.2), (.6, 0, .6), 62, '#a9c0ff', 1.); light('AREA', (.3, -5.0, 1.2), (.2, 0, .7), 34, '#ffd0a0', 1.); light('AREA', (2.2, 1.5, 2.6), (.6, .2, .6), 60, '#a9c0ff', .5); light('AREA', (.55, 3.6, 2.6), (.5, .3, .6), 100, '#7fa4ff', .8)
    draw([box((0, 5, 1.5), (9, .1, 6), '#1d2d55', 'flat')], 'night', 0)
    for a, n, at, turn in (('fox', 'idle', (-.72, .45, 0), 10), ('bat', 'flourish', (.62, .50, 0), -4), ('mouse', 'idle', (-1.38, -.42, 0), 24), ('dachshund', 'idle', (.62, -.62, 0), -56)):
        A = importlib.import_module(a); ps, pr, cam, p = figure(A, n); draw(placed(ps + pr, at, turn), a)
    camera((-.05, -6.9, 1.2), (-.05, 0, .92), fov=20.5); snap('crew', w, h, int(N * 2)); Image.open(P('crew')).convert('RGB').save(f'{OUT}/crew.jpg', quality=90)
GAME = dict(fox='idle', mouse='idle', bat='idle', dachshund='idle')
def game(a, w=844, h=390):
    """As in the game: from 2.8 m behind and a little above, on a phone held sideways."""
    A = importlib.import_module(a); start(N); world('#22304f', .55); draw([hall(4.0, 6.4, 4.2)], 'hall', .035); t, f = torch((-1.05, 3.72, 1.95)); draw([t, f], 'torch', 0)
    r, ps = A.build('neutral'); p = Pose(r); getattr(A, 'walk', A.stand)(p); fig = [p.apply(m) for m in ps] + (A.after(p) if hasattr(A, 'after') else []); draw(placed(fig, (0, 0, 0), 180), a)
    light('POINT', (-1.05, 3.4, 2.3), (0, 0, 0), 75, '#ff9a45', .1); light('POINT', (.30, .8, 1.25), (0, 0, 0), 18, '#ffbf7a', .1); light('AREA', (2.4, -2.6, 3.2), (0, 0, .7), 95, '#b4c8ff', 1.2); light('AREA', (-2.0, -2.2, 2.2), (0, 0, .7), 40, '#ffc48a', 1.)
    draw([box((0, 7, 1.5), (14, .1, 8), '#14203c', 'flat')], 'night', 0); low = {'fox': 0, 'bat': -.12, 'mouse': -.25, 'dachshund': -.25}[a]
    camera((.42, -2.75, 1.95 + low), (.36, 1.5, .95 + low), fov=48); snap(f'game_{a}', w, h)
def gamejoin(w=844, h=390):
    q = lambda v: int(v * Q); im = Image.new('RGB', (q(w * 2 + 12), q(h * 2 + 12)), '#111')
    for i, a in enumerate(CREW): im.paste(Image.open(P(f'game_{a}')).convert('RGB'), (q(i % 2 * (w + 12)), q(i // 2 * (h + 12))))
    im.save(f'{OUT}/game.jpg', quality=88)
def lineup(w=2000, h=1000):
    """The four side by side, and as black shapes at the size of a thumb."""
    fs = []; x = -1.55
    for a, at, t in (('fox', -1.62, 14), ('bat', -.62, 10), ('mouse', .22, 10), ('dachshund', 1.30, 62)): A = importlib.import_module(a); fs.append(placed(rest(A), (at, 0, 0), t))
    start(N); studio((0, 0, .9), 1.4); 
    for f in fs: draw(f)
    camera((0, -9, 1.2), (0, 0, .92), ortho=4.7); snap('line', w, h); start(4); world('#e9e4da', 1)
    for f in fs: draw(f, black=True)
    camera((0, -9, 1.2), (0, 0, .92), ortho=4.7); snap('linedark', 1000, 500, 8)
    im = Image.open(P('line')).convert('RGB'); k = Image.open(P('linedark')).convert('RGB'); o = Image.new('RGB', (im.width, im.height + k.height), '#e9e4da'); o.paste(im, (0, 0)); o.paste(k, ((im.width - k.width) // 2, im.height)); o.save(f'{OUT}/line.jpg', quality=88)
def gait(a, n=8, w=300, h=250):
    """Eight moments of its walk, seen from the side."""
    A = importlib.import_module(a); r, ps = A.build('neutral')
    for i in range(n):
        p = Pose(r); how = A.gait(p, i / n) or {}; m = [p.apply(x) for x in ps] + (A.after(p, how.get('wings')) if hasattr(A, 'after') else []); start(N); studio((0, 0, .8), 1., ang=78); draw(m); H = {'fox': 2.0, 'mouse': 1.25, 'bat': 1.45, 'dachshund': 1.62}[a]; t = math.radians(78); y0 = {'fox': .22, 'mouse': .12, 'bat': .05, 'dachshund': -.05}[a]
        c = V(0, y0, H * .42); camera(c + V(math.sin(t), -math.cos(t), .06) * 20, c, ortho=H * w / h); snap(f'{a}_gait{i}', w, h)
def gaitjoin(n=8, w=300, h=250):
    q = lambda v: int(v * Q); im = Image.new('RGB', (q(w * n), q(4 * (h + 44))), PAPER); d = ImageDraw.Draw(im)
    for j, (a, t) in enumerate((('fox', 'The fox prowls: feet on one line, hips swinging, head still, tail a beat behind'), ('mouse', 'The mouse scurries: hind feet together, front feet together, back arching and stretching'), ('bat', 'The bat stilts along on its wrists, rolling from side to side'), ('dachshund', 'The dachshund trots: diagonal pairs, level back, ears and tail keeping their own time'))):
        d.text((q(20), q(j * (h + 44) + 8)), t, font=font(24), fill='#262a3d')
        for i in range(n): im.paste(Image.open(P(f'{a}_gait{i}')).convert('RGB'), (q(i * w), q(j * (h + 44) + 44)))
    im.save(f'{OUT}/gaits.jpg', quality=88)
if __name__ == '__main__':
    k = sys.argv[1]
    if k == 'animal': animal(sys.argv[2], *(sys.argv[3:4]))
    elif k in ('join', 'game', 'gait'): globals()[k](sys.argv[2])
    else: globals()[k]()
