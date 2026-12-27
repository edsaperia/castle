# The castles' guards

Nine houses for the castles (issue #161), each an animal, whose guards wear the full dress of the Pope's Swiss Guard in the house's colours. They are made with the storybook crew's own kit ([art/storybook](../storybook/README.md)), so that guards and crew are of one world. The scripts are not part of the site; what they make is `src/guards/storybook/crumb.glb`, `dangle.glb` and `drool.glb`, and every house's arms in `src/materials/houseArms.ts` ([docs/GUARDS.md](../../docs/GUARDS.md)).

| File | What it is |
|---|---|
| `houses.py` | The list: each house's name, colours, body, blade and beast. A new house is a line here, a head and a figure. |
| `guard.py` | What they share: one skeleton, two bodies (stout and tall), doublet, sleeves, breeches, gaiters, ruff, morion, halberd, lantern. |
| `heads.py` | The nine heads, faces, and what hangs behind. |
| `arms.py` | The nine beasts as flat shapes, for flags, shields and buckles. |
| `acts.py` | Each one's habit, and how he looks knocked out. |
| `moves.py` | Their movements, whatever the house, and the habits of Crumb, Dangle and Drool. |
| `figure.py` | Writes a guard's file for the game, and film strips and measurements of his movements. |
| `livery.py` | Writes the houses' colours and beasts for the site. |
| `sheet.py`, `cost.py` | Still pictures, and the first estimate of what each would weigh. |

With the storybook's Python (its README says how; `bpy` too), and `GUARD_OUT` a folder outside the repository:

    python sheet.py card crumb; python sheet.py join crumb; python sheet.py far crumb      # GUARD_Q=.5 GUARD_N=8 for quick ones
    python sheet.py parade; python sheet.py cousins; python sheet.py distance; python cost.py

For the game, after a change to a colour, a hat or a movement:

    python figure.py crumb ../../src/guards/storybook/crumb.glb           # each house that has a file: some 10 seconds
    python livery.py ../../src/materials/houseArms.ts                     # the flags and shields
    python figure.py crumb --check                                        # the lowest of him in every clip: nothing under the floor
    python figure.py crumb --strip out.png --yaw 50 --frames 8 walk fall   # film strips

Another house's guard needs only its habit in `moves.py`, and a line in `src/guards/storybook/houses.ts`.
