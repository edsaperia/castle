"""Bat, second tallest (Ed, 2026-12-28: "Fruit bat, but he should be the second tallest; redraw and adjust proportions"), in clay and in metres."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bats import *
import bats
def head(at, k, lid=.34):
    h = lambda x, y, z: tuple(A(*at) + A(x, y, z) * k); B = lambda c, r: ball(c, tuple(q * k for q in r))
    core = [B(h(0, .03, .020), (.150, .150, .142)), B(h(0, -.050, -.010), (.118, .110, .098)), B(h(0, -.130, -.046), (.057, .076, .048)), B(h(0, -.182, -.058), (.035, .038, .031)),
            *[B(h(s * .086, -.020, -.050), (.066, .085, .062)) for s in (1, -1)], B(h(0, -.122, -.078), (.040, .078, .021))]
    fur(core, both(h, [((.142, -.01, -.050), (.9, .3, -.55)), ((.152, .02, -.010), (.9, .5, -.25)), ((.122, -.035, -.088), (.75, .1, -.8))]), 'head', .050 * k, .024 * k, smooth=7, vox=.0065)
    melt([B(h(0, -.214, -.046), (.023, .016, .015))] + [B(h(s * .013, -.221, -.047), (.011, .010, .011)) for s in (1, -1)], 'nose', NOSE(), .003, 3)
    link(tube([h(-.046, -.144, -.086), h(-.020, -.188, -.086), h(0, -.206, -.074), h(.020, -.188, -.086), h(.046, -.144, -.086)], [.001, .0034, .0038, .0034, .001], 7), 'mouth', NOSE())
    for s in (1, -1):
        eye(h(s * .073, -.090, .010), .056 * k, (s * .34, -1, -.02), lid=lid, tilt=s * 4, lidk=1.05)
        ear(s, h(s * .084, .020, .122), h(s * .168, .050, .300), .058 * k, .55, (s * .35, -1, .1), [(0, .66), (.18, .94), (.4, 1), (.65, .82), (.85, .50), (1, .06)], thick=.013)
def stand():
    k = 1.28; head((0, -.115, 1.295), k)
    c = (0, .012)
    # The ruff that he has sunk into, on narrow shoulders.
    fur([ball((0, .015, 1.165), (.150, .140, .095)), ball((0, .03, 1.09), (.165, .150, .10))], rows([(1.205, (.135, .125), 13, .9), (1.165, (.160, .148), 15, 1.0), (1.105, (.172, .160), 16, 1.1)], c, .80, -.85), 'ruff', .098, .041)
    # A long lean body, fluffy down its front.
    core = [ball((0, .035, 1.00), (.135, .118, .16)), ball((0, .045, .80), (.128, .115, .20)), ball((0, .05, .60), (.122, .115, .13))]
    fur(core, [q for i in range(6) for q in round_((0, .04), (.124, .112), 1.0 - .075 * i, 5, .35, -1., .5 * i, (-46, 46))], 'body', .070, .032)
    # Legs that are all shin, bent a little back as a bat's are, and long clawed feet.
    for s in (1, -1):
        melt([ball((s * .060, .05, .56), (.060, .068, .085)), tube([(s * .062, .045, .56), (s * .072, .010, .38), (s * .074, .055, .20), (s * .076, .030, .050)], [.056, .036, .023, .022], 12)], 'leg', smooth=4); foot((s * .078, .005, .026), s, (s * .24, -1, 0), .080, k=1.25)
    prof = [(1.185, .125, .118), (1.12, .195, .165), (1.03, .214, .184), (.85, .206, .184), (.60, .228, .214), (.40, .275, .262), (.10, .345, .335)]
    for s, f in ((1, -5), (-1, 3)): cloak(prof, 1.175, .33, s, f, cy=.035, thumb=.078, wrist=(.86, .155), over=.012 if s > 0 else 0, finger=.0115, open_=30, tail=.12, hem=.085, lean=.03, big=1.25, dip=.22, ribs=(.0, .16, .36, .57, .78, .97))
def hung():
    # Asleep, in his own upright: turned over by whoever draws him.
    k = 1.28; head((0, -.105, 1.11), k, .34)
    fur([ball((0, .015, .955), (.140, .130, .085)), ball((0, .03, .89), (.150, .140, .09))], rows([(.985, (.125, .115), 13, .9), (.945, (.150, .138), 15, 1.0)], (0, .012), .8, -.8), 'ruff', .090, .040)
    melt([ball((0, .03, .62), (.13, .12, .26))], 'body')
    prof = [(.955, .125, .118), (.89, .185, .165), (.76, .200, .180), (.56, .176, .164), (.34, .118, .112), (.18, .062, .062), (.05, .050, .050)]
    cloak(prof, .945, .16, 1, -16, cy=.03, over=.014, hem=.035, thumb=.078, wrist=(.80, .16), finger=.0115, big=1.25); cloak(prof, .945, .165, -1, 6, cy=.03, hem=.035, thumb=.078, wrist=(.86, .145), finger=.0115, big=1.25)
    for s in (1, -1):
        link(tube([(s * .030, .03, .30), (s * .038, .03, .10), (s * .044, .03, .030)], [.030, .021, .017], 10), 'leg', CLAY()); foot((s * .044, .025, .014), s, (s * .1, -.75, -.55), .058, k=1.25)
    link(tube([(-.34, -.018, -.026), (.34, -.018, -.026)], [.021, .021], 14), 'perch', HORN())
if __name__ == '__main__':
    out, sm = sys.argv[1], int(sys.argv[2]); z = (640, 1000) if sm > 20 else (384, 600)
    for pose in sys.argv[3].split(','):
        bats.rnd.seed(7); fresh(); (stand if pose == 'stand' else hung)()
        if pose == 'hang':
            for o in list(bpy.context.scene.collection.objects): o.matrix_world = Matrix.Translation((0, 0, 1.80)) @ Matrix.Rotation(math.pi, 4, 'Y') @ o.matrix_world
        for n, t, up in (('front', 0, .06), ('side', 90, .06), ('back', 180, .32)) if pose == 'stand' else (('front', 0, .06),):
            for black in ((False, True) if sm > 20 and n != 'back' else (False,)): shot(f'{out}/tall-{pose}-{n}{"-black" * black}.png', (0, 0, .92), t, wide=2.1, size=z, samples=sm, black=black, high=up)
