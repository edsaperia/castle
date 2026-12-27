# The castles' guards

Still pictures for Ed (issue #161): nine houses, each an animal, whose guards wear the full dress of the Pope's Swiss Guard in the house's colours. They are made with the storybook crew's own kit ([art/storybook](../storybook/README.md)), so that guards and crew are of one world. Nothing here is part of the site yet.

| File | What it is |
|---|---|
| `houses.py` | The list: each house's name, colours, body, blade and beast. A new house is a line here, a head and a figure. |
| `guard.py` | What they share: one skeleton, two bodies (stout and tall), doublet, sleeves, breeches, gaiters, ruff, morion, halberd, lantern. |
| `heads.py` | The nine heads, faces, and what hangs behind. |
| `arms.py` | The nine beasts as flat shapes, for flags, shields and buckles. |
| `acts.py` | Each one's habit, and how he looks knocked out. |
| `sheet.py`, `cost.py` | The pictures, and what each would weigh in the game. |

With the storybook's Python (its README says how; `bpy` too), and `GUARD_OUT` a folder outside the repository:

    python sheet.py card crumb; python sheet.py join crumb; python sheet.py far crumb      # GUARD_Q=.5 GUARD_N=8 for quick ones
    python sheet.py parade; python sheet.py cousins; python sheet.py distance; python cost.py
