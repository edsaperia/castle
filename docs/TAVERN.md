# The tavern

The game's opening scene (#94): "The four meet in a smoky corner of a tavern to plan their heist; they sit round a table with the blueprint on it. This is the opening scene; you can adjust settings and start the heist, which then cuts to their entrances." (Ed, 2026-12-27.) The page is `tavern.html`; the code is `src/tavern/`, and the room is made by the scripts in `art/tavern/`.

So far it is the scene by itself. The settings, the start, the briefing and the return to the table come after it.

## What is seen

A corner of a tavern at night, by the light of one candle, a fire out of the picture to the right, and the moon. Through the window is a castle on its hill. All four begin bent over the plan, and then look about, at each other or at whoever speaks. The fox leans in from its chair with a paw on the plan, the mouse is up on a cask to see over the table, the bat hangs from the beam, and the dachshund has a stool, and nods off now and then. An empty stool stands on the viewer's side. The plan on the table is a real castle's, drawn in line by line. Nobody smokes: the smoke is the fire's.

## How the picture is made

**The room is painted beforehand, one light at a time.** `room.py` models it in Blender and renders it three times, with only the candle, only the fire and only the moon, with all the light that comes back off the walls. The page lays these pictures over plain shapes, from the place they were rendered from, and adds them up. So:

- each light flickers by itself, and the candle can be blown out;
- the camera can move a little, and near things move against far ones;
- a phone looks up three pictures for each pixel, and works out no light.

There are two layers, for nothing must be missing behind the crew or the table: the `room`, and the `front` (the table, what is on it, and the empty stool).

**The crew are the game's own figures, drawn live** (`src/crew/`), lit by the same three lights in their own shader. Their shadows by the candle are live too: how far each is from the candle is drawn into a small picture as a fish's eye would see it from there, and the walls look it up. Their shadows by the fire are in the pictures.

**The finish** brings the light into a painting's range, and brushes over all of it together: each pixel takes the most even of the four quarters round it.

| File | What it is |
|---|---|
| `places.json`, `places.ts` | Where the camera, the table, the candle, the seats and the rest are, in metres; the scripts read the same file |
| `lights.ts` | How strong each light is, second by second |
| `room.ts` | The pictures laid on the shapes, and the look-up of the crew's shadows |
| `crewAtTable.ts` | How each of the four sits, where its paws are and what it looks at: plain numbers |
| `crew.ts` | The four drawn, lit, turning their heads, and their shadows |
| `planSheet.ts` | The plan: a castle's blueprint drawn on the sheet (`src/castle/blueprintView.ts` holds the pen) |
| `smoke.ts` | The candle's flame and halo, and four sheets of smoke that drift through the light |
| `finish.ts` | The brush over the whole picture |
| `tavern.ts` | All of it together, with the camera: what a page uses |
| `tavernPage.ts`, `tavern.css` | The page |
| `pictures/` | Made by the scripts; not to be edited |

## Its sound

The theme as a band in the corner plays it, the fire, and a few people talking, from the first tap: [MUSIC.md](MUSIC.md), *The opening*, which also has the calls for the candle and the flight.

## Making the pictures again

After a change to `room.py`, or to where anything is in `places.json`, or to the crew's looks (for the fire's shadows of them). It takes some eight minutes on four cores.

```
python -m venv blender && blender/bin/pip install bpy numpy opencv-python-headless Pillow OpenEXR   # Python 3.13
node art/tavern/crew.ts /tmp/crew.obj                                   # the crew as they sit
blender/bin/python art/tavern/room.py /tmp/tavern --wide 2200 --front-wide 4000 --samples 20 --crew /tmp/crew.obj
blender/bin/python art/tavern/paint.py /tmp/tavern
```

To try things out, `--wide 900 --samples 16` takes under a minute. `test/tavern.test.ts` fails when the pictures were made with the camera somewhere else.

`paint.py` finds brush strokes that follow the forms (an anisotropic Kuwahara filter), from all three lights together, so that each has the same strokes. It writes each light's picture as WebP, as cube roots, since most of it is dark, and the shapes, without Blender's bevels and bumps, as whole numbers.

## Other animals at the table

The seats ask only for what any animal in `src/crew/` can do: the shared pose, the bones `head`, `hips`, `handL` and `handR`, and to hang from a ceiling. The arms are worked out by trying, so that the paws rest where they should whatever the arms' length. New models of the plain kind take the seats without a change here; run the scripts again for the fire's shadows. The four at the table are still the plain ones: the storybook crew come from files, after the figures are fitted, and their legs are shorter ([CREW.md](CREW.md), *Not done*).

## What it takes

- **To fetch:** about 480 kB of pictures and shapes, and 27 kB of code (11 kB packed) besides Three.js.
- **To draw:** 38,000 triangles in 14 draws, of which the crew are two thirds, for they are drawn twice, once for their shadows. Posing them takes a tenth of a millisecond on a computer. At most 30 pictures a second, at up to 1.75 pixels to a point.
- **To keep:** by reckoning, some 90 MB of graphics memory on a phone, most of it for the smooth edges. `dispose` gives it all back.
- It has not been tried on a real phone.

## Checks

- `test/tavern.test.ts`: the pictures were made from where things are; the four are on their seats, with their paws on the table and the fox's on the plan, the bat on its beam, and nobody in anybody; where they look; the flicker; the size of it all.
- `node test/browser/tavern.ts [folder]`: the built page at a phone's size both ways up and a computer's, each view, the candle out, no errors, and what a picture takes. CI does not run it.

## The page's address

`?seed=12`, and a recipe, as the castle's page has. For pictures: `still=20` stops the time at 20 s, `drawn` has the plan done, `view=plan`, `over the plan` (straight down on it, till it fills the picture: the way out to the castle), `fox`, `mouse`, `bat` or `dachshund` moves the camera, `speaker=mouse` has the others look, and `candle=out`.
