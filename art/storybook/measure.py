"""Measures an animal's clips (python measure.py fox): how far into the floor, the wall or the ceiling anything goes, whether the paws are on it, and whether
a foot on the ground stays where it is put. Metres throughout. It asserts nothing; the game's own tests do (test/storybook.test.ts)."""
import numpy as np
from strip import BASE, BONES, CEILING, CLIPS, F, ROPE_END, WALL, WT, bent

SCALE = F.SCALE

HIDE = np.array([w.get('bow', 0) > 0 for w in BASE.W])
on = lambda *names: (WT[:, [BONES.index(n) for n in names]].sum(1) > .5) & ~HIDE
HANDS, FEET = on('handL', 'handR', 'fingL', 'fingR'), on('footL', 'footR')
L, PAW = on('footL'), on('handL', 'fingL')
solved = lambda pose: getattr(pose, 'p', pose).solve()
for n, c in CLIPS.items():
    P = np.array([bent(c['pose'](i / 24 if c['loops'] else i / 23)) for i in range(24)]) * SCALE
    Q = P[:, ~HIDE]
    s = f"{n:14s} low {Q[..., 2].min():+.3f} ({max(BASE.W[np.where(~HIDE)[0][Q[..., 2].min(0).argmin()]].items(), key=lambda w: w[1])[0]})"
    if n.startswith('cl'):
        w = WALL * SCALE
        i = Q[..., 1].min(1).argmin()
        k = np.where(~HIDE)[0][Q[i][:, 1].argmin()]
        s += f"  into the wall {w - Q[..., 1].min():+.3f} ({max(BASE.W[k], key=BASE.W[k].get)}), paws short of it {P[:, HANDS][..., 1].min(1).max() - w:+.3f}, feet {P[:, FEET][..., 1].min(1).max() - w:+.3f}"
    if n.startswith('hang'):
        w = CEILING * SCALE
        i = Q[..., 2].max(1).argmax()
        k = np.where(~HIDE)[0][Q[i][:, 2].argmax()]
        s += f"  into the ceiling {Q[..., 2].max() - w:+.3f} ({max(BASE.W[k], key=BASE.W[k].get)}), paws {P[:, HANDS][..., 2].max(1).min() - w:+.3f}, feet {P[:, FEET][..., 2].max(1).min() - w:+.3f}"
    if n.startswith('rope'):
        r = np.hypot(P[..., 0], P[..., 1])
        head = on('head', 'neck', 'chest', 'spine', 'hips')
        up = P[..., 2] > ROPE_END * SCALE
        s += f"  paws from the rope {[round(float(r[i][HANDS].min()), 3) for i in (0, 8, 16)]}, highest {P[:, HANDS][..., 2].max():.2f}, head from it {min(r[i][head & up[i]].min() for i in range(24) if (head & up[i]).any()):.3f}"
    if n in ('walk', 'run', 'creep'):
        g = c['goes'] / 24
        # Whatever of the left foot, or of the left front paw of one on all fours, is on the floor in two pictures running has gone back by just the ground's pace.
        slips = []
        for i in range(24):
            a, b = P[i][L | PAW], P[(i + 1) % 24][L | PAW]
            d = (a[:, 2] < .006) & (b[:, 2] < .006)
            if d.any():
                slips.append(np.abs((b - a)[d][:, 1] - g).max())
        s += f"  slips {max(slips) * 1000:.1f} mm a picture of {g * 1000:.0f}; on the floor {len(slips)} of 24; soles from {P[:, FEET][..., 2].min(1).min():+.3f} to {P[:, FEET][..., 2].min(1).max():+.3f}"
    # The fastest any bone but the tail's turns, in degrees in a 60th of a second.
    n60 = max(2, round(c['seconds'] * 60))
    turns = [{b: R for b, (R, _) in solved(c['pose'](i / n60)).items()} for i in range(n60 + 1)]
    fast = max((np.degrees(np.arccos(np.clip((np.trace(a[b].T @ q[b]) - 1) / 2, -1, 1))), b) for a, q in zip(turns, turns[1:]) for b in a if not b.startswith('tail'))
    s += f"  fastest {fast[0]:.0f} deg ({fast[1]})"
    s += f"  high {Q[..., 2].max():.2f}"
    print(s)
