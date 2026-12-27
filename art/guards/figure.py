"""A house's guard as the storybook's exporter wants an animal: its shape (`shape`) and its clips (`moves`, moves.py).

    python figure.py crumb ../../src/guards/storybook/crumb.glb      writes the file the game reads: some 10 seconds
    python figure.py crumb --strip out.png walk run                  film strips of clips, by name (--yaw, --frames as strip.py)
"""
import sys, types
import houses, heads
from houses import *

BUTT = .034          # how far a halberd's foot goes below where its shaft begins
SOLE = A(0, -.105, 0), A(0, .038, 0), A(0, 0, .05), A(0, -.135, .004)


def treat(hs):
    """What a house's guard has with him for a quiet moment, seen only in clips that say so."""
    M = Model(PROP); c = A(-.050, 0, 0)      # (Preen's, his tail in a fan, is on his hips: heads.py)
    if hs['beast'] == 'mice':
        M.disc(c, .072, 9, 'root', '#c98a45', thick=.03, mat=FUR); M.disc(c + A(0, .002, 0), .072, 9, 'root', '#c98a45', normal=(0, 1, 0), thick=.02, mat=FUR)
        for x, z in ((.02, .03), (-.03, .01), (.015, -.03)): M.box(c + A(x, -.028, z), (.016, .010, .016), 'root', '#5b3420')
    return M


def join(M, prop, bone, at, R=np.eye(3)):
    """A model of its own, put on a bone of another: one mesh, so one draw, and still a thing that can be put down."""
    v = [M.vert(R @ p + at, bone) for p in np.array(prop.V)] if prop.V else []
    for a, b, c, col, mat, soft, _ in prop.T: M.tri(v[a], v[b], v[c], col, mat, soft)


def shape(key):
    hs = HOUSES[key]; B = Body(hs['body'][0], **hs['body'][1]); F = types.ModuleType(f'{key}_shape'); F.B, F.HS, F.KEY = B, hs, key
    F.SCALE, F.NEAR, F.STILL, F.FLOP, F.ELBOW = 1.0, .006, 2e-4, 0, .06
    F.RIG, F.HANGS = B.rig, ('lantern', 'halberd', 'keys', *(() if 'treat' in B.b else ('treat',)))      # turned as the world has it, and not as his hand does
    F.SOLE = tuple(A(p[0], p[1] * B.b['foot'], p[2]) for p in SOLE)
    F.ARM = {s: (f'arm{s}', f'fore{s}', f'hand{s}') for s in 'LR'}; F.LEG = {s: (f'thigh{s}', f'shin{s}', f'foot{s}') for s in 'LR'}; F.TAIL = [f'tail{i}' for i in range(5)]
    F.TRAILS = {**{b: (f'tail{i // 2}', .3, .3) for i, b in enumerate(F.TAIL)}, **{f'cape{s}1': ('cape', .5, .3) for s in 'LMR'}, **{f'cape{s}2': ('cape', .4, .3) for s in 'LMR'}}
    F.FACES = {'neutral': {**FACE, **heads.PROUD}, **{k: {**FACE, **heads.FACES[k]} for k in ('awake', 'asleep', 'dazed', 'pleased')}}; F.FEELINGS = ('awake', 'asleep', 'dazed', 'pleased')
    if key == 'honk': F.FACES['honking'] = {**F.FACES['awake'], 'jaw': 34}; F.FEELINGS += ('honking',)
    F.HOLD = B.rig.hold = B.sh - B.b['arm'] * .42 + BUTT      # how high up the halberd his hand is

    def make(face, folds=None):
        M, *_ = houses.make(key, F.FACES[face] if isinstance(face, str) else face, folds=folds); M.cape = None
        join(M, halberd(hs), 'halberd', B.rig.at('halberd') - A(0, 0, F.HOLD - BUTT), rz(180)); join(M, lantern(hs), 'lantern', B.rig.at('lantern') + A(0, 0, -.01)); join(M, treat(hs), 'treat', B.rig.at('treat'))
        keyring(M, B)
        if key == 'preen': heads.peacock_behind(M, B, hs, fan='treat')
        M.rig = B.rig
        return M
    M = make('neutral'); F.LOW = min((p - B.H0)[2] for p, w in zip(M.V, M.W) if 'helmet' in w)      # the lowest of his helmet, plume and all
    F.make = make; return F


def as_played(c):
    """A clip's pose with what is put down where it lies, and the treat out of sight until it is out, as the game shows them."""
    own = c['pose']

    def pose(t):
        p = own(t); o = dict(getattr(p, 'p', p).solve()); now = t * c['seconds']
        for b, (t0, t1, at, R) in (c['puts'] or {}).items():
            if t0 <= now <= t1: o[b] = (np.asarray(R), A(*at))
        if not c.get('jail'): o['keys'] = (np.zeros((3, 3)), A(0, 0, .3))
        if c['shows'] is None or now < c['shows']: o['treat'] = (np.zeros((3, 3)), A(0, 0, .3))
        return types.SimpleNamespace(solve=lambda: o)
    return pose


def main():
    key, out, *more = sys.argv[1:]; import moves
    F = shape(key); sys.modules[f'{key}_shape'] = F; sys.modules[f'{key}_moves'] = moves.of(F); sys.argv = [sys.argv[0], key, out]
    if out == '--check':
        import strip
        bones = np.array([strip.BONES.index(max(w, key=w.get)) for w in strip.BASE.W]); own = ~np.isin(bones, [strip.BONES.index(b) for b in ('halberd', 'lantern', 'treat')])
        for n, c in strip.CLIPS.items():
            pose = as_played(c); P = [strip.bent(pose(i / 24)) for i in range(25)]; V = [strip.bent(c['pose'](i / 24)) for i in range(25)]
            low = min((p[own, 2].min(), i) for i, p in enumerate(P)); prop = min((p[~own, 2].min(), i) for i, p in enumerate(P)); worst = strip.BONES[bones[own][np.argmin(P[low[1]][own, 2])]]; fast = max(np.linalg.norm(a - b, axis=1)[own].max() for a, b in zip(V, V[1:])) / (c['seconds'] / 24)
            print(f"{key} {n:15s} lowest {low[0]:6.3f} ({worst}, {low[1]}/24)  what he holds {prop[0]:6.3f} ({prop[1]}/24)  fastest {fast:5.1f} m/s")
        return
    if out == '--strip':
        import strip
        for c in strip.CLIPS.values(): c['pose'] = as_played(c)
        at = moves.STOOL; seated = [strip.slab((at[0] - .17, at[1] - .17, .40), (at[0] + .17, at[1] + .17, moves.SEAT), '#8d6a44'), strip.slab((-.75, moves.EDGE - .68, moves.TABLE - .05), (.75, moves.EDGE, moves.TABLE), '#a07c52')]
        sets = strip.sets; strip.sets = lambda n: seated if strip.CLIPS[n].get('jail') else sets(n)
        o = {}
        while more[1:] and more[1].startswith('--'): o[more[1][2:]] = int(more[2]); del more[1:3]
        strip.strip(more[1:] or list(strip.CLIPS), **o).save(more[0])
    else:
        import export
        export.main(out)


if __name__ == '__main__': main()
