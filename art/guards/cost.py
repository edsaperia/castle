"""What each house's guard would weigh in the game, worked out from the crew's own files (src/crew/storybook/*.glb): 32 bytes a corner, 6 a triangle,
a picture of 5 KB, 9 KB of words, 4.5 KB a face shape, and 5 KB a clip. python cost.py"""
import sys
from acts import *
both, each = [], []
for k, hs in HOUSES.items():
    B = Body(hs['body'][0], **hs['body'][1]); M = Model(B.rig); coat(M, B, hs); buckle(M, B, hs); limbs(M, B, hs, feather=hs.get('feather', False)); body = len(M.T)
    M, _, _ = make(k); used = lambda m: len({i for t in m.T for i in t[:3]}); p = [f(hs) for f in (halberd, lantern)]; t = len(M.T) + sum(len(m.T) for m in p); c = used(M) + sum(used(m) for m in p)
    kb = (c * 1.08 * 32 + t * 6) / 1000 + 5 + 9 + 4 * 4.5; both.append(body); print(f"{hs['name']:8s} {hs['body'][0]:6s} height {max(p[2] for p in M.V):.2f}  body {body}  in all {t} triangles, {c} corners, {kb:.0f} KB"); each.append(kb)
print('movements: 14 clips', 14 * 5, 'KB a body')
