"""python sheet.py fox: renders every panel of an animal's sheet and lays it out as a playing card.
Panels are cached in CREW_OUT/panels; `python sheet.py fox --draft` renders them small and quick."""
import sys, os, subprocess, json
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('CREW_OUT', '/tmp/crew-b')
W = 2400; M = 60; PAPER = (240, 232, 216); PAPER2 = (229, 219, 200); INKC = (35, 38, 58)
ACC = {'fox': (28, 127, 134), 'mouse': (201, 142, 20), 'bat': (125, 66, 180), 'dachshund': (186, 48, 44)}
TITLE = {'fox': ('The Fox', 'the assassin, a blade'), 'mouse': ('The Mouse', 'the lockpick, a ball'), 'bat': ('The Bat', 'the shadow, a kite'), 'dachshund': ('The Dachshund', 'the old hand, a loaf')}
TALL = {'fox': '1.8 m to the hood, 2.1 m to the ear tips', 'mouse': '1.1 m to the hood, 1.2 m to the ear tips', 'bat': '1.4 m, 1.85 m with the ears, 3 m across the wings', 'dachshund': '1.6 m upright, 0.6 m at the shoulder on all fours'}
FACE_LABEL = ['neutral', 'alert', 'sly', 'afraid', 'delighted', 'straining']
VIEW = {'front': 0, 'three-quarter': -35, 'side': -90, 'back': 180}


def font(size, bold=False, serif=False):
    return ImageFont.truetype('/usr/share/fonts/truetype/crosextra/Caladea-Bold.ttf' if serif else f"/usr/share/fonts/opentype/inter/Inter-{'SemiBold' if bold else 'Medium'}.otf", size)


def jobs(n):
    """name -> (kind, argument, width, height)."""
    from poses import POSES
    j = {'hero': ('hero', None, 800, 1210)}
    for v in VIEW: j['view_' + v] = ('view', v, 372, 540)
    for f in FACE_LABEL: j['face_' + f] = ('face', f, 490, 480)
    ps = list(POSES[n]); w = (W - 2 * M - 20 * (len(ps) - 1)) // len(ps)
    for k in ps: j['pose_' + k] = ('pose', k, w, 560)
    for k in ('idle', 'sneaking', 'running', 'climbing', 'own'): j['sil_' + k] = ('sil', k, 330, 330)
    return j


def do(n, names, scale, samples):
    import numpy as np
    from shared import reset, studio, camera, render, to_blender, face_of, rot
    from poses import place, POSES, MODS
    from posesheet import frame_camera
    mod = MODS[n]; J = jobs(n)
    for nm in names:
        kind, arg, w, h = J[nm]; w, h = int(w * scale), int(h * scale); path = f'{OUT}/panels/{n}_{nm}.png'
        reset(); H = mod.HEIGHT
        if kind == 'view':
            e, ears = face_of(mod, 'neutral'); m = mod.build(e); v, R, T = mod.SK.skin(m, {**ears, **mod.IDLE}); to_blender(m, v, n, yaw=VIEW[arg]); studio(H)
            z = TOPS[n]; camera((0, 6, z / 2 + .8), (0, 0, z / 2), ortho=z * 1.12); render(path, w, h, samples)
        elif kind == 'face':
            e, ears = face_of(mod, arg); m = mod.build(e); v, R, T = mod.SK.skin(m, {**ears, **{k: x for k, x in mod.IDLE.items() if k not in ('ear1L', 'ear1R')}, 'head': (2, 0, 0), 'neck': (0, 0, 0)}); to_blender(m, v, n, yaw=-22); studio(H)
            z = mod.FACEZ if hasattr(mod, 'FACEZ') else T['head'][2] + .17; camera((0, 4, z + .25), (0, 0, z), ortho=getattr(mod, 'FACEW', .92)); render(path, w, h, samples)
        elif kind in ('pose', 'hero'):
            k = arg or 'idle'; m, B = place(n, k, bounds=True); studio(POSES[n][k].get('top', H)); frame_camera(B, w, h, 1.1 if kind == 'pose' else 1.22); render(path, w, h, samples)
        elif kind == 'sil':
            m, B = place(n, arg, bounds=True, scene=False, yaw=POSES[n][arg].get('sil')); frame_camera(B, w, h, 1.12, elev=.02); render(path, w * 2, h * 2, 2)


TOPS = {'fox': 2.2, 'mouse': 1.6, 'bat': 1.96, 'dachshund': 1.78}


def compose(n, scale):
    from poses import POSES
    J = jobs(n); S = lambda x: int(x * scale)
    A = ACC[n]; Hh = 3050
    im = Image.new('RGB', (S(W), S(Hh)), INKC); d = ImageDraw.Draw(im)
    f = lambda s, **k: font(max(8, S(s)), **k)

    def panel(nm, x, y, bg=PAPER, sil=False, r=26):
        _, _, w, h = J[nm]; p = Image.open(f'{OUT}/panels/{n}_{nm}.png').convert('RGBA').resize((S(w), S(h)), Image.LANCZOS)
        b = Image.new('RGB', p.size, bg)
        if sil:
            a = p.getchannel('A'); b.paste(Image.new('RGB', p.size, (20, 20, 28)), (0, 0), a)
        else:
            b.paste(p, (0, 0), p)
        mk = Image.new('L', p.size, 0); ImageDraw.Draw(mk).rounded_rectangle((0, 0, p.size[0] - 1, p.size[1] - 1), S(r), fill=255)
        im.paste(b, (S(x), S(y)), mk)

    def text(x, y, t, s, c=(243, 231, 207), anchor='la', **k):
        d.text((S(x), S(y)), t, font=f(s, **k), fill=c, anchor=anchor)

    def suit(x, y, r, name, c):
        from shared import SUITS
        d.polygon([(S(x + u * r), S(y - v * r)) for u, v in SUITS[name]], fill=c)
    from poses import MODS
    su = MODS[n].SUIT
    # the hero, as a card
    d.rounded_rectangle((S(M), S(M), S(M + 800), S(M + 1210)), S(44), fill=(250, 245, 234))
    panel('hero', M, M, (250, 245, 234), r=44)
    for x, y, q in ((M + 58, M + 72, 1), (M + 742, M + 1138, -1)):
        suit(x, y, 34 * q, su, A)
    x0 = M + 850
    text(x0, M + 6, TITLE[n][0], 110, serif=True); text(x0 + 4, M + 140, TITLE[n][1], 44, c=tuple(min(255, int(q * 1.25 + 40)) for q in A))
    text(x0 + 4, M + 204, TALL[n], 32, c=(170, 172, 190))
    pal = PAL[n]
    from shared import PALETTE
    for i, c in enumerate(pal):
        d.rounded_rectangle((S(x0 + 4 + i * 74), S(M + 262), S(x0 + 66 + i * 74), S(M + 306)), S(8), fill=PALETTE[c], outline=(90, 94, 120))
    y = M + 340
    for i, v in enumerate(VIEW):
        x = x0 + i * 372; panel('view_' + v, x, y, r=0) if 0 else None
    d.rounded_rectangle((S(x0), S(y), S(W - M), S(y + 580)), S(26), fill=PAPER)
    for i, v in enumerate(VIEW):
        x = x0 + i * 358
        p = Image.open(f'{OUT}/panels/{n}_view_{v}.png').convert('RGBA').resize((S(358), S(520)), Image.LANCZOS); im.paste(p, (S(x), S(y + 8)), p)
        text(x + 179, y + 550, v, 28, c=INKC, anchor='mm', bold=True)
    y = M + 950   # silhouettes
    w = (W - M - x0 - 4 * 16) / 5
    for i, k in enumerate(('idle', 'sneaking', 'running', 'climbing', 'own')):
        p = f'sil_{k}'; J[p] = ('sil', k, int(w), int(w)); panel(p, x0 + i * (w + 16), y, PAPER2, sil=True)
    y = M + 1250
    fw = (W - 2 * M - 5 * 16) / 6
    for i, k in enumerate(FACE_LABEL):
        J['face_' + k] = ('face', k, int(fw), int(fw * 480 / 490)); xx = M + i * (fw + 16); panel('face_' + k, xx, y); text(xx + fw / 2, y + fw * .98 + 26, k, 30, anchor='mm', bold=True)
    y += fw + 70
    ps = list(POSES[n]); per = 3
    pw = (W - 2 * M - 20 * (len(ps) - 1)) / len(ps)
    for i, k in enumerate(ps):
        lab = POSES[n][k].get('label', k); J['pose_' + k] = ('pose', k, int(pw), int(pw * 560 / J['pose_' + k][2])); xx = M + i * (pw + 20); panel('pose_' + k, xx, y); hh = J['pose_' + k][3]
        text(xx + pw / 2, y + hh + 28, lab, 28, anchor='mm', bold=True)
    end = y + hh + 70
    im = im.crop((0, 0, S(W), S(end))); im.save(f'{OUT}/{n}_sheet.jpg', quality=90); print(im.size)


PAL = {'fox': ['fox', 'cream', 'teal', 'ink', 'gold', 'brass'], 'mouse': ['mouse', 'pink', 'mustard', 'ink2', 'bone', 'brass'], 'bat': ['bat', 'bone', 'violet', 'lilac', 'ink', 'amber'], 'dachshund': ['dog', 'tan', 'red', 'red2', 'ink', 'brass']}

if __name__ == '__main__':
    n = sys.argv[1]; draft = '--draft' in sys.argv; os.makedirs(OUT + '/panels', exist_ok=True)
    scale, samples = (.5, 10) if draft else (1., 32)
    if '--do' in sys.argv:
        do(n, sys.argv[sys.argv.index('--do') + 1].split(','), scale, samples)
    elif '--compose' in sys.argv:
        compose(n, scale)
    else:
        only = [a.split('=')[1] for a in sys.argv if a.startswith('--only=')]
        names = [k for k in jobs(n) if not only or any(k.startswith(o) for o in only[0].split(','))]
        do(n, names, scale, samples); compose(n, scale)
