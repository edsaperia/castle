# The crew, design A: Storybook

Concept models for the contest in issue #107. Not used by the game.

- `fox.py`, `mouse.py`, `bat.py`, `dachshund.py`: one animal each: its skeleton, its body and clothes, its six faces and five poses.
- `crewkit.py`: what they share: soft shapes for sculpting heads, bodies whose limbs grow out of the trunk as one skin, eyes with lids, mouths, paws, hanging cloth, and flat shapes cut to lie on the facets.
- `guild.py`: the shared colours. `props.py`: what the poses need. `crew.py`: the crew together. `sheet.py`: an animal's sheet. `render.py`: Blender's part.
- `sheets.sh` draws everything into `out/`; its first lines say what it needs (Python with `bpy`, `numpy` and `pillow`, and two open fonts).
- `try.py` and `close.py`: quick looks while working.

A model is bent into a pose by its bones' weights; nothing is sculpted again for a pose. Capes and scarves are settled by a small cloth solver, which in the game would be spring bones.
