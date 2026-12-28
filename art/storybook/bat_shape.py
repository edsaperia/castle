"""The bat's shape: the shadow, with the climber's rope across him (Ed, 2026-12-28, issue #165). A lanky youth with a fruit bat's head, in
baggy trousers and a hood that his fringe falls out from, second tallest of the crew; and his wings are on his back, so that his arms are free.
His places are written in metres, and `build` puts them in units of the fox's size, so that what the fox does he can do too.
"""
import numpy as np
from crewkit import *

SCALE = 1.155          # metres in a unit
# the sole: the ball it rolls over, the heel it lands on, the ankle, and the tips of its toes, from the point under the ankle
SOLE = tuple(A(*p) / SCALE for p in ((0, -.125, 0), (0, .068, 0), (0, 0, .075), (0, -.212, .010)))       # of his shoes, a size too big
NEAR = .012            # how near its clips' keys keep what trails, in the file
STILL = 5e-5           # metres a corner has to move for a face to say so
HANGS = ()             # what hangs straight down from wherever it is
HEAD, MID = .92, A(0, -.055, 1.305)       # how large his head is, and the middle of it

_L = {
    'arm': ('chest', (.165, .010, 1.100)), 'fore': ('arm', (.285, .030, .882)), 'hand': ('fore', (.372, -.020, .676)),
    'fing': ('hand', tuple(A(.372, -.02, .676) + unit(A(.087, -.05, -.206)) * .074)),
    'thigh': ('hips', (.085, 0, .690)), 'shin': ('thigh', (.095, -.020, .385)), 'foot': ('shin', (.100, .020, .075)),
    'ear': ('head', tuple(MID + A(.100, .020, .120) * HEAD)),
}
BONES = {
    'root': (None, (0, 0, .730)), 'hips': ('root', (0, 0, .730)), 'spine': ('hips', (0, .01, .860)), 'chest': ('spine', (0, .01, .990)),
    'neck': ('chest', (0, 0, 1.155)), 'head': ('neck', (0, -.01, 1.200)), 'hood': ('head', (0, 0, 1.300)), 'cowl': ('chest', (0, .09, 1.150)),
}
for s, sg in (('L', 1), ('R', -1)):
    BONES |= {k + s: (p if p in ('chest', 'hips', 'head') else p + s, (sg * x, y, z)) for k, (p, (x, y, z)) in _L.items()}
# His shoes come off to hang by his feet, and are then round his neck by their laces: each of the two is folded away when it is not wanted.
for s in 'LR':
    BONES |= {'shoe' + s: ('foot' + s, BONES['foot' + s][1]), 'cuff' + s: ('shin' + s, BONES['foot' + s][1])}
BONES['pair'] = ('chest', (0, 0, 1.160))
BONES['sash'] = ('hips', (-.105, -.100, .765))

# A wing: an upper arm and a forearm of its own, and five long fingers from its wrist, the first of them the one beside his back.
ROOT = A(.075, .085, 1.060)
WING = ('wing', 'span', 'ray0', 'ray1', 'ray2', 'ray3', 'ray4')
LONG = (.235, .320, .84, .84, .80, .72, .62)
# Which way each of those goes: folded, as a cloak, and spread. Of his left one, as his chest has it.
FOLDED = tuple(unit(A(*d)) for d in ((.41, .50, -.76), (.05, -.14, .98), (-.17, .03, -.70), (-.09, .07, -.83), (.01, .09, -.85), (.10, .06, -.77), (.17, -.03, -.62)))
SPREAD = tuple(unit(A(*d)) for d in ((.95, .20, -.05), (.86, -.02, .50), (-.52, -.02, -.80), (-.02, .06, -1), (.42, .06, -.88), (.76, .04, -.56), (.98, .00, -.12)))
for s, sg in (('L', 1), ('R', -1)):
    m = A(sg, 1, 1)
    elbow = ROOT + FOLDED[0] * LONG[0]
    wrist = elbow + FOLDED[1] * LONG[1]
    BONES |= {'wing' + s: ('chest', tuple(ROOT * m)), 'span' + s: ('wing' + s, tuple(elbow * m)), **{f'ray{i}{s}': ('span' + s, tuple(wrist * m)) for i in range(5)}}

RIG0 = Rig(BONES)                                                   # in metres
RIG = Rig({k: (p, x / SCALE) for k, (p, x) in RIG0.bones.items()})
ARM = {s: (f'arm{s}', f'fore{s}', f'hand{s}') for s in 'LR'}
LEG = {s: (f'thigh{s}', f'shin{s}', f'foot{s}') for s in 'LR'}
# what is left behind when it moves: which of the game's springs a bone follows, and how much of it, up and aside
TRAILS = {**{f'ray{i}{s}': ('cape', .45, .4) for i in range(5) for s in 'LR'}, 'sash': ('scarf', .7, .7)}

# What his ears do with each feeling; the rest of a face is in his wardrobe.
FACES = {'neutral': dict(ear=(4, 6, 0)), 'alert': dict(ear=(-14, -6, 0)), 'sly': dict(ear=(4, 12, 0)), 'afraid': dict(ear=(46, 26, 0)), 'delighted': dict(ear=(-10, -4, 0)), 'straining': dict(ear=(34, 14, 0))}


def build(M):
    """The finished model, from metres to units."""
    M.V = [v / SCALE for v in M.V]
    M.rig = RIG


def make(*a, **k):
    """As he is dressed in the game to begin with."""
    import sys
    import bat_rogue
    return bat_rogue.make(sys.modules[__name__], 3)(*a, **k)
