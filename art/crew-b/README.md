# The crew, design B: Bold shapes

For the contest in [issue #107](https://github.com/edsaperia/castle/issues/107). The fox is a blade, the mouse a ball, the bat a kite, the dachshund a loaf.

- `fox.py`, `mouse.py`, `bat.py`, `dachshund.py`: one animal each. Every facet is placed from named points; `build(expression)` returns the mesh.
- `shared.py`: the modelling kit, colours, the head layout all four share, eyes with lids, the six expressions, the guild's cowl, pin and back mark, the skeleton (two-bone reach for arms and legs), and rendering.
- `poses.py`: the telling poses and what they are posed against.
- `sheet.py fox [--draft]`: an animal's sheet. `crew.py together|game [--draft]`: the crew by torchlight, and from behind on a phone.
- `look.py`, `posesheet.py`: quick strips while working.
- `export.py DIR`: each animal as a skinned `.glb` with its skeleton. Expressions are not exported yet; they would be morph targets.

Needs Python 3.13 with `pip install bpy pillow shapely numpy`, and the Caladea and Inter fonts for the sheets. Pictures go to the folder in `CREW_OUT`.
