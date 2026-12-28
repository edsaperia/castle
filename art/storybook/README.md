# The storybook crew's files

These scripts make `src/crew/storybook/fox.glb`, `mouse.glb`, `bat.glb` and `dachshund.glb`: each animal's model, its skeleton, its clips and the shapes of its face. How the game plays them is in [docs/CREW.md](../../docs/CREW.md), *An animal from a model file*. Nothing here is part of the site.

## Running them

The shape, the skeleton and the clips are all worked out by these scripts, with numpy. Blender itself is needed only by `render.py`, for drawing pictures; it also opens the files with its own importer, bones and faces and all, but not the clips, which are written in a way of the game's own (docs/CREW.md). Made with Python 3.13, kept outside the repository:

```
python3.13 -m venv ~/castle-art && ~/castle-art/bin/pip install numpy pillow   # and bpy, for render.py
cd art/storybook
~/castle-art/bin/python export.py fox ../../src/crew/storybook/fox.glb      # makes the file: about 10 seconds
~/castle-art/bin/python measure.py fox                                    # what each clip does, in metres and degrees
~/castle-art/bin/python strip.py fox walk.png --yaw 60 --frames 10 walk run # film strips of clips, by name
```

After `export.py`, run `npx vitest run test/storybook.test.ts`, and see it as the game plays it: `node test/browser/crewFilm.ts out.png fox 1.57 10 "Walking@1/.065"` (a pose's name on `crew.html`, the second it begins and the seconds between pictures; `^` after the name for its face).

## The files

| File | What it is |
|---|---|
| `crewkit.py` | The modelling kit: lofted shapes, a sculpted head, eyes with lids, paws, cloth that hangs, and `Pose`, which bends a skeleton. Any animal can use it. |
| `guild.py`, `render.py` | Colours and pictures shared with the contest's drawings (issue #107). |
| `acting.py` | What clips are made with: curves through keys, feet that stay where they are put, paws put on things, tail and cloth, taking a thing from a table (`Taking`), and going from pose to pose (`through`). |
| `fox_shape.py`, `mouse_shape.py`, `bat_shape.py`, `dachshund_shape.py` | An animal: bones, how it is built, and what trails and hangs. The `make` in each is the first drawing of it, which only `strip.py` and `measure.py` still use; the bat's is his third outfit, for he was drawn again from nothing. He is in metres, and most of his clips are the fox's, played on his bones (`as_the_fox` in `bat_moves.py`). |
| `fox_moves.py`, `mouse_moves.py`, `bat_moves.py`, `dachshund_moves.py` | Its clips, a function each. |
| `rogue.py`, `fox_rogue.py`, `mouse_rogue.py`, `bat_rogue.py`, `dachshund_rogue.py` | What the crew wear: the kit of clothes they share, and each one's wardrobe. |
| `faces.py` | What their heads are lofted with, what each feeling does to a face, and the hoods. |
| `painted.py` | The heads of all four: flat painted shapes on a lofted skull, and the eyes, which are soft at the lids, round in the white and lit from within. |
| `outfits.py` | Which of the five outfits, from rags to banded mail, an animal is made in. The third is in its own file, with its clips. `export.py fox ../../src/crew/storybook/outfits/fox1.glb --outfit 1` writes another, with no clips. |
| `friends.py` | What any of them does with another (behind bars, a hug, catching what is dropped), made once for all four: each `_moves.py` says at its end how its animal is built and dressed (`Kin`). |
| `export.py` | Writes the file. A clip's `near` lets its keys be fewer where exactness is not needed. |
| `strip.py`, `measure.py` | Film strips, and measurements: into the floor or a wall, paws off a hold, feet that slip, and the fastest turn of any bone, which shows a joint that flips. |

## Another animal

Copy `fox_shape.py` and `fox_moves.py`. Its bones may be any; keep the names of the clips, which the game asks for, and the names the game hangs things on (`handL`, `handR`, `head`, `chest`). One that goes on all fours also says where its mouth holds things (`MOUTH_AT`), and `isOnFours` in its temper. `export.py` writes what those two files hold.
