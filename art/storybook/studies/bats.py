"""Three studies of Bat in clay (issue #165), to choose from before he is modelled: `python bats.py fruit|long|broad <folder> 30 stand,hang`, with Blender's `bpy`."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay import *
rnd = random.Random(7)
def round_(c, r, z, n, out=1., down=-.9, phase=0., arc=(0, 360), long=1.):
    """Locks round a neck or a body: roots on an oval at height z, lying out and down."""
    for i in range(n):
        g = math.radians(arc[0] + (arc[1] - arc[0]) * (i + phase) / n); d = A(math.sin(g), -math.cos(g), 0)
        yield A(c[0], c[1], z) + d * A(r[0], r[1], 0) + A(0, 0, rnd.uniform(-.006, .006)), (d * out + A(0, 0, down)) * long
def rows(R, c, out, down): return [q for k, (z, r, n, l) in enumerate(R) for q in round_(c, r, z, n, out, down, .5 * k, long=l)]
def both(h, spots): return [(h(s * x, y, z), (s * a, b, c)) for (x, y, z), (a, b, c) in spots for s in ((1, -1) if x else (1,))]
def at_(H): return lambda x, y, z: tuple(H + A(x, y, z))

def feet(hang, low, cy, x=.075, leg=.030):
    global LOW; LOW = low
    for s in (1, -1):
        if hang:
            link(tube([(s * .032, cy, low + .05), (s * .038, cy, low - .07), (s * .042, cy, low - .125)], [.028, .017, .013], 10), 'leg', CLAY()); foot((s * .042, cy - .004, low - .138), s, (s * .1, -.75, -.55), .046)
        else:
            melt([tube([(s * x, cy + .01, low + .10), (s * x, cy, .052), (s * x, cy - .01, .030)], [leg * 1.5, leg, leg * .8], 12)], 'leg', smooth=3); foot((s * (x + .004), cy - .030, .022), s, (s * .28, -1, 0), .062)
    if hang: link(tube([(-.30, cy - .040, low - .172), (.30, cy - .040, low - .172)], [.018, .018], 14), 'perch', HORN())

def wings(hang, z, low, top, mid, cy=.02, neck=.84, front=(6, 12), thumb=.060, wrist=(.88, .20), flare=1.16, gap=.030):
    zm = (z + low) / 2
    if not hang:
        prof = [(z + .02, top[0] * neck, top[1] * neck), (z - .03, top[0] * (neck + .24), top[1] * (neck + .23)), (z - .11, mid[0] * 1.02, mid[1] * 1.02), (zm - .02, mid[0] * 1.10, mid[1] * 1.10), (low, mid[0] * flare, mid[1] * flare * 1.04), (low - .1, mid[0] * flare, mid[1] * flare * 1.06)]
        for s, f in zip((1, -1), front): cloak(prof, z + .015, low, s, f, cy=cy, thumb=thumb, wrist=wrist, over=.012 if s > 0 else 0, finger=.0095)
    else:
        prof = [(z + .02, top[0] * neck, top[1] * neck), (z - .04, top[0] * (neck + .25), top[1] * (neck + .25)), (z - .15, mid[0] * 1.00, mid[1] * 1.02), (zm - .02, mid[0] * .88, mid[1] * .90), (low + .06, mid[0] * .50, mid[1] * .54), (low - .05, mid[0] * .24, mid[1] * .27)]
        cloak(prof, z + .015, low - .04, 1, -16, cy=cy, over=.012, hem=.03, thumb=thumb, wrist=(.80, .18), finger=.0095); cloak(prof, z + .015, low - .035, -1, 6, cy=cy, hem=.03, thumb=thumb, wrist=(.86, .16), finger=.0095)

def fruit(hang=False):
    """A fruit bat: a little fox's muzzle, great eyes that are all pupil, and a ruff that he has sunk into."""
    h = at_(A(0, -.070, .640))
    core = [ball(h(0, .03, .020), (.158, .150, .142)), ball(h(0, -.050, -.010), (.122, .110, .098)), ball(h(0, -.125, -.046), (.060, .080, .050)), ball(h(0, -.182, -.058), (.036, .040, .032)),
            *[ball(h(s * .092, -.020, -.050), (.070, .085, .062)) for s in (1, -1)], ball(h(0, -.115, -.078), (.042, .075, .022))]
    fur(core, both(h, [((.150, -.01, -.050), (.9, .3, -.55)), ((.162, .02, -.010), (.9, .5, -.25)), ((.130, -.035, -.088), (.75, .1, -.8))]), 'head', .050, .024, smooth=7)
    melt([ball(h(0, -.216, -.046), (.023, .016, .015))] + [ball(h(s * .013, -.223, -.047), (.011, .010, .011)) for s in (1, -1)], 'nose', NOSE(), .003, 3)
    link(tube([h(-.046, -.140, -.086), h(-.020, -.190, -.086), h(0, -.208, -.074), h(.020, -.190, -.086), h(.046, -.140, -.086)], [.001, .0028, .0032, .0028, .001], 7), 'mouth', NOSE())
    for s in (1, -1):
        eye(h(s * .076, -.088, .010), .060, (s * .34, -1, -.02), lid=.34, tilt=s * 3, lidk=1.05)
        ear(s, h(s * .088, .020, .125), h(s * .170, .050, .285), .058, .55, (s * .35, -1, .1), [(0, .66), (.18, .94), (.4, 1), (.65, .82), (.85, .50), (1, .06)])
    c = (0, .03)
    fur([ball((0, .035, .535), (.165, .150, .085)), ball((0, .035, .47), (.185, .170, .09))], rows([(.560, (.140, .125), 13, .85), (.530, (.165, .150), 15, 1.0), (.485, (.180, .165), 16, 1.05)], c, .85, -.75), 'ruff', .082, .036)
    melt([ball((0, .03, .30), (.185, .175, .20) if not hang else (.165, .158, .16))], 'body')
    wings(hang, .500, .082 if not hang else .05, (.170, .160), (.200, .190), front=(-7, 1)); feet(hang, .082 if not hang else .05, .02)

def long_eared(hang=False):
    """A long-eared bat: a ball of fluff, a very small face, and the ears."""
    h = at_(A(0, -.105, .500))
    core = [ball(h(0, .03, .012), (.118, .108, .100)), ball(h(0, -.055, -.022), (.066, .056, .044)), *[ball(h(s * .036, -.072, -.030), (.036, .034, .028)) for s in (1, -1)], *[ball(h(s * .068, -.015, -.018), (.054, .060, .050)) for s in (1, -1)], ball(h(0, -.070, -.054), (.032, .034, .015))]
    fur(core, both(h, [((.104, -.005, -.034), (.9, .3, -.45)), ((.112, .02, .0), (1, .4, -.1)), ((.086, -.028, -.060), (.8, .1, -.75))]), 'head', .044, .021, smooth=4, vox=.0045)
    link(ball(h(0, -.114, -.010), (.0185, .014, .0145)), 'nose', NOSE())
    link(tube([h(-.032, -.100, -.052), h(-.014, -.108, -.044), h(0, -.108, -.038), h(.014, -.108, -.044), h(.032, -.100, -.052)], [.001, .0024, .0026, .0024, .001], 7), 'mouth', NOSE())
    for s in (1, -1):
        eye(h(s * .056, -.070, .022), .037, (s * .30, -1, .03), lid=.33, tilt=s * 9, lidk=1.07)
        ear(s, h(s * .054, .010, .078), h(s * .175, .060, .540), .096, .62, (s * .30, -1, .12), [(0, .46), (.08, .72), (.25, .95), (.45, 1), (.65, .92), (.82, .68), (.93, .40), (1, .07)], ribs=9, bend=(s * .035, .02, 0), tragus=.15)
    fur([ball((0, .03, .285), (.232, .215, .205) if not hang else (.205, .19, .19))], rows([(.440, (.130, .120), 12, .85), (.395, (.185, .170), 15, .95), (.335, (.218, .200), 17, 1.0), (.265, (.228, .210), 17, 1.0), (.195, (.210, .195), 15, .9), (.140, (.165, .155), 11, .7)] if not hang else [(.440, (.120, .110), 12, .7)], (0, .03), .75, -.8), 'ball', .066, .036)
    wings(hang, .415, .090 if not hang else -.03, (.222, .206), (.262, .244), cy=.035, neck=.62, front=(26, 26), thumb=.052, wrist=(.90, .20), flare=1.10); feet(hang, .10 if not hang else -.03, .02, .080)

def broad(hang=False):
    """The one of the drawing: broad and low, his lids half down, and a bat's snub nose on him."""
    h = at_(A(0, -.080, .600))
    core = [ball(h(0, .03, .008), (.205, .160, .138)), ball(h(0, -.070, -.040), (.110, .080, .060)), *[ball(h(s * .042, -.116, -.050), (.046, .040, .034)) for s in (1, -1)], ball(h(0, -.108, -.016), (.040, .044, .032)), *[ball(h(s * .128, -.015, -.045), (.088, .105, .076)) for s in (1, -1)], ball(h(0, -.100, -.078), (.044, .044, .020))]
    fur(core, both(h, [((.200, -.01, -.045), (1, .3, -.35)), ((.182, -.03, -.085), (.9, .1, -.7)), ((.212, .02, -.005), (1, .35, -.05)), ((.150, -.045, -.108), (.65, 0, -.9))]), 'head', .058, .030, smooth=6)
    # A snub nose, turned up, its nostrils to be seen.
    melt([ball(h(0, -.156, -.018), (.026, .015, .017)), *[ball(h(s * .015, -.158, -.022), (.014, .012, .013)) for s in (1, -1)], tube([h(0, -.150, -.010), h(0, -.146, .002), h(0, -.136, .010)], [.013, .010, .004], 10)], 'nose', mat('nose2', (.20, .175, .165), .45), .003, 3)
    for s in (1, -1):
        link(ball(h(s * .0115, -.170, -.024), (.0048, .003, .0055)), 'nostril', NOSE())
        link(tube([h(0, -.152, -.054), h(s * .022, -.156, -.066), h(s * .046, -.148, -.066), h(s * .062, -.134, -.064)], [.0028, .0034, .0028, .001], 7), 'mouth', NOSE())
        eye(h(s * .092, -.092, .014), .060, (s * .28, -1, -.06), lid=.50, tilt=s * 2, iris=(.55, .21, .02), pupil=.74, lidk=1.07)
        ear(s, h(s * .118, .030, .095), h(s * .350, .060, .350), .165, .50, (s * .22, -1, .0), [(0, .34), (.1, .62), (.3, .94), (.52, 1), (.74, .84), (.90, .50), (1, .10)], ribs=5, tragus=.09)
    link(tube([h(-.032, -.152, -.062), h(-.033, -.156, -.076), h(-.033, -.154, -.088)], [.0075, .0055, .0008], 8), 'fang', HORN())
    fur([ball((0, .03, .47), (.185, .160, .085))], rows([(.505, (.150, .130), 13, .9), (.460, (.185, .165), 16, 1.0)], (0, .025), .8, -.85), 'collar', .070, .034)
    fur([ball((0, .03, .28), (.205, .182, .19))], [] if hang else [q for i in range(4) for q in round_((0, .03), (.196 - .012 * (i == 3), .176), .385 - .068 * i, 5, .35, -.9, .5 * i, (-34, 34))], 'body', .052, .030)
    wings(hang, .465, .082 if not hang else .02, (.190, .168), (.222, .195), front=(9, 15), thumb=.058); feet(hang, .082 if not hang else .02, .02, .085)
SIZE = (480, 700)
MAKE = {'fruit': fruit, 'long': long_eared, 'broad': broad}
GROWN = 1.25          # what brings them to the size of the others, in metres
if __name__ == '__main__':
    who, out, sm = sys.argv[1], sys.argv[2], int(sys.argv[3]); SIZE = (840, 1000) if sm > 20 else (420, 500)
    for pose in sys.argv[4].split(','):
        rnd.seed(7); fresh(); MAKE[who](pose == 'hang')
        M = Matrix.Scale(GROWN, 4)
        if pose == 'hang': M = Matrix.Translation((0, 0, 1.42 + (LOW - .172) * GROWN)) @ Matrix.Rotation(math.pi, 4, 'Y') @ M
        for o in list(bpy.context.scene.collection.objects): o.matrix_world = M @ o.matrix_world
        for n, t in (('front', 0), ('three', 38), ('side', 90)):
            if len(sys.argv) > 5 and n not in sys.argv[5]: continue
            for black in ((False, True) if sm > 20 else (False,)): shot(f'{out}/{who}-{pose}-{n}{"-black" * black}.png', (0, 0, .70 if pose == 'stand' else .64), t, wide=1.6, size=SIZE, samples=sm, black=black)
