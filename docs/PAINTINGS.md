# Paintings

Ed, 2026-12-26: "more and better paintings, tapestry designs, etc." Every picture is painted by code from a seed; none is copied from a real work.

## Subjects

`src/materials/paintings/`, one scene to a subject, each a function from a point of the picture to its colour:

| Subject | What varies with the seed | File |
|---|---|---|
| Portrait | a bust lit from one side: skin, eyes, the face's breadth, length and jaw, its turn, age, beard; hair (short, long, bob, curls, none); headwear (crown, circlet, cap, hood, veil, feathered hat); collar (fur, ruff, chain, lace, armour); behind (dark, curtain, an arched window onto the land, a wall) | `portraits.ts` |
| Landscape | season (spring, summer, autumn, winter), sky (morning, noon, evening, storm), mountains with snow, a lake that mirrors the land, a small castle, trees of the season | `landscapes.ts` |
| Castle view | the same land, with a white castle large in the middle distance flying its house's flag | `landscapes.ts` |
| Seascape | one to three ships under sail, waves and their crests, the sun on the water, a headland with a white tower | `landscapes.ts` |
| Still life | fruit, grapes, a goblet or a jug of flowers, a hung bird or a loaf, on a table half covered with cloth | `stillLife.ts` |
| Hunt | riders, hounds and a stag or a hare at a wood's edge | `stories.ts` |
| Battle | two houses' riders and ranks under their banners, smoke over the field | `stories.ts` |
| Devotional | under a round or pointed arch on a gold ground: one robed figure with a halo, standing or seated, perhaps with two others beside it or two kneeling, lilies; stars, gold or a far land behind | `stories.ts` |

`scenery.ts` has what several share: skies, ridges, mountains, trees, a castle far off, figures put in place (`src/materials/figures.ts`, which the tapestries use too).

## The painter

`oils.ts` paints a scene in strokes and ages it:

- The scene is worked out once for each pixel and softened a little, so that no edge is cut to the pixel.
- About 60 strokes across, whatever the picture's size, each longer than wide along a slow flow, of one colour a little warmer or cooler than the next. Where the scene changes sharply under a stroke, as round an eye, the scene shows through, so that small things still read.
- A warm ground shows where strokes part. Bristles leave ridges along each stroke, and pale paint stands thicker than dark, for the light to catch (the picture's relief).
- An amber varnish, darker towards the edges, and fine cracks. How old each subject looks is in `LOOKS` in `index.ts`: a devotional panel is the darkest, a seascape the least.

## Frames and sizes

`src/paintingFitting.ts` is plain data, for the floor plan to use; `painting` in `src/props/furnishings.ts` builds one.

| Frame | Made of |
|---|---|
| Gilt | the frame the castle always had: a moulded section in gilding |
| Dark wood | a flat section with one step, nearly black |
| Carved | a deeper gilt section whose round part rises and falls in leaves along each side, a boss on each corner and a crest on top |

| Size | Upright | Wide | Pixels on the longer side |
|---|---|---|---|
| Small panel | 0.22 × 0.28 | 0.3 × 0.22 | 128 |
| Canvas | 0.36 × 0.46 | 0.48 × 0.37 | 169 to 198 |
| Great canvas | 0.6 × 0.8 | 1 × 0.7 | 298 to 384 |

Sizes are overall, frame and all, in grid units (2 m). A portrait, a still life and a devotional panel are upright; the rest are wide. The castle's walls are nearly all about 0.5 long (an octagon's side) or 1.2 (a tilted square's) once the piers at their ends are clear, so a canvas of either shape fits the narrower and a great canvas the wider. Pixels are 480 to a grid unit of the picture inside the frame, at least 128 and at most 384 (`paintingPixels`); the frame's width differs, so each size has a range.

## A castle's own

`collectionOf(seed)` gives the twelve paintings a castle owns:

- **Three portraits of its house**, in its colours (`housesOf` in `src/materials/flags.ts`) with its arms on the wall behind them, in matching frames; the head of the house on a great canvas. Two hang on the widest free walls of the great hall's floor.
- **Nine others**: no subject more than twice, a stranger's portrait every fourth, two great canvases and two small panels.
- A painting has **one size and one frame** wherever it hangs, so it is painted once however many rooms have it.
- A battle and a view of the castle carry the house's banners, so they are the castle's own. **Every other picture comes from a pool** of six for each subject and size, which every castle draws from, so the next castle often owns some of the same pictures and they are not painted again.

`furnish.ts` hangs them: never the same picture twice in one room, the least hung first, and a great canvas only in a hall, gallery, solar or the top room, on a wall 0.2 wider than it with nothing before it. In the demo castles about 250 paintings hang, each of the twelve in 15 to 45 places. A wall with something low before it gets a canvas or a panel, whose foot clears it.

## Altarpieces

For chapels (the chapel builder's ask, #78): `altarpiece` in `src/props/altarpiece.ts` is three gilt-framed upright panels on a low gilt base, the middle twice as wide as each wing, the wings turned 0.3 radians towards the room on their hinges (`open: 0` lays them flat). `fitAltarpiece` in `src/paintingFitting.ts` gives the largest that fits the space over an altar: a wing at most 0.36 wide and at least 0.12, each panel 2.4 times as tall as a wing is wide, a frame of a tenth of a wing all round. The middle shows one figure seated or blessing, sometimes with two kneeling before it; each wing one figure in prayer, the two wings' mantles alike (`altarpiecePictures`). In the castle it is the furnishing kind `'Altarpiece'`, made by `models.ts` like any other, its `version` choosing its pictures.

## Showing them

`furnishings.html` has a *Painting* with every subject and a *House portrait*, each in one frame, as large as the wall allows, and an *Altarpiece* with its wings open or flat. The old `landscapePicture` and `portraitPicture` (`src/materials/pictures.ts`) are kept for `materials.html` and the light page.

## Tests

`test/paintings.test.ts`: the same choice gives the same picture; four seeds of each subject give four pictures; a house's portrait wears its field; each frame is what it says; a castle's set is the same again for its seed with no two alike; no room has one picture twice; the great hall shows the house; and a whole set is painted in under 1.5 s (`[timed]`).
