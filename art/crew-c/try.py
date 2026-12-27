"""Quick looks while working: python try.py head fox out.jpg"""
import sys, importlib; from shared import *
from PIL import Image
OUT = os.environ.get('CREW_OUT', '.')
def strip(jobs, path, w, h, cols, samples=24):
    """jobs: functions that put a scene up; the pictures side by side."""
    ims = []
    for i, j in enumerate(jobs):
        start(samples); j(); p = f'{OUT}/_{os.getpid()}_{i}.png'; shoot(p, w, h); ims.append(Image.open(p).convert('RGB')); os.remove(p)
    rows = -(-len(ims) // cols); im = Image.new('RGB', (w * cols, h * rows), '#cfc8ba')
    for i, x in enumerate(ims): im.paste(x, (i % cols * w, i // cols * h))
    im.save(path, quality=90)
def headjob(A, expr, ang, el=4, ortho=.62):
    def go():
        r, ps = A.build(expr); ps = ps + (A.after(Pose(r)) if hasattr(A, 'after') else []); c = A.HEAD + getattr(A, 'HC', V(0, -.02, .06)); c = c + V(0, 0, getattr(A, 'DROP', 0))
        studio(c, .45, False); world(PAPER, .8); draw(ps); a = math.radians(ang); d = V(math.sin(a), -math.cos(a), math.sin(math.radians(el))); camera(c + d * 3, c, ortho=getattr(A, 'HO', ortho)); print(tris(ps))
    return go
def bodyjob(A, ang, el=5, expr='neutral', pose=None, **k):
    def go():
        r, ps = A.build(expr); p = Pose(r)
        if pose: r, ps, p = A.pose(pose)
        ps = [p.apply(x) for x in ps] + (A.after(p) if hasattr(A, 'after') and not pose else []); hi = max(x.v[:, 2].max() for x in ps); allv = np.vstack([x.v for x in ps]); c = (allv.max(0) + allv.min(0)) / 2; h = k.get('h') or max(np.ptp(allv[:, 2]), .75 * np.ptp(allv[:, 1])) * 1.12
        studio(c, 1., ang=ang); draw(ps); a = math.radians(ang); camera(c + V(math.sin(a), -math.cos(a), math.sin(math.radians(el))) * 6, c, ortho=h); print(ang, tris(ps), hi)
    return go
def posejob(A, name, asp=1.05):
    def go():
        ps, props, cam, p = figure(A, name); studio(np.vstack([x.v for x in ps]).mean(0), 1., ang=cam['ang']); draw(ps); draw(props, 'prop'); frame(ps, cam.get('see', ()) and props, cam['ang'], cam.get('el', 7), cam['h'], asp)
    return go
if __name__ == '__main__':
    A = importlib.import_module(sys.argv[2]); k = sys.argv[1]
    if k == 'head': strip([headjob(A, 'neutral', a) for a in (0, 35, 90, 160)], sys.argv[3], 420, 480, 4)
    if k == 'faces': strip([headjob(A, x, 28) for x in ('neutral', 'alert', 'sly', 'afraid', 'delighted', 'straining')], sys.argv[3], 400, 400, 6, 8)
    if k == 'body': strip([bodyjob(A, a) for a in (0, 40, 90, 180)], sys.argv[3], 440, 560, 4, 20)
    if k == 'both': strip([bodyjob(A, a) for a in (0, 40, 90, 180)] + [headjob(A, 'neutral', a) for a in (0, 35, 90, 160)], sys.argv[3], 440, 520, 4, 10)
    if k == 'poses': strip([posejob(A, a) for a in A.POSES], sys.argv[3], 420, 400, 3, 8)
