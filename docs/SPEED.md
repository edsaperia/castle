# Speed pass 2: the plan

Measured on 2026-12-26 on `main` at `b1299a2` (furnished chambers, gardens, river castles and the grand demo in). Nothing is built yet: the code waits for "Castle features as plug-ins" (#63). What the page already does for speed is in [CASTLE.md](CASTLE.md), *Speed*.

## In short

- **Drawing:** the page draws about five times as much as can be seen. In courts, halls and before the gate, about four fifths of the triangles and five sixths of the separate draws belong to things that are wholly behind walls. Leaving those out comes first.
- **Loading:** the first castle takes about 5.0 s on the build machine, against 4.3 s after #49. Most of the difference is planning the larger grand castles.
- **Not a problem:** the page's own work between pictures, and hitches while walking.

## How far to trust the figures

- The view is a phone's in landscape, 844 × 390. The machine has four cores and **no graphics chip**: it draws in software. Counts of triangles and draws are exact. Times only compare one build with another here, and **no phone has been timed**.
- The time that one kind of thing takes (trees, grass, water, furniture, light shafts) **could not be measured**. Times for the same picture swing by 80 to 110 ms out of 200 to 300 ms, which is more than any one kind costs. So the fixes are ordered by counts, not by time.

## Where the drawing goes

Seed 12, a demo castle of 446 rooms, over 564 views:

| Place | Triangles, middle view | Worst view | Draws, middle view | Worst view |
|---|---|---|---|---|
| Great hall | 345,000 | 468,000 | 304 | 446 |
| Bridge | 330,000 | 426,000 | 298 | 454 |
| Courtyard | 305,000 | 421,000 | 290 | 433 |
| Tower room | 262,000 | 385,000 | 222 | 447 |
| Gate hall | 250,000 | 403,000 | 198 | 439 |
| Wall-walk | 236,000 | 391,000 | 218 | 450 |
| Before the gate | 194,000 | 370,000 | 144 | 397 |
| Corridor | 159,000 | 431,000 | 195 | 461 |
| Chamber | 116,000 | 404,000 | 110 | 463 |

**What can be seen of it.** Here a thing counts as in sight when at least one pixel of it is. Grass blades, water, light shafts, flames, the soft shadows under furniture and the sky are left out. The figures are the share of the triangles drawn that belong to things in sight:

| Place | Seed 12 | Seed 5, by a river | Seed 3 |
|---|---|---|---|
| Before the gate | 24% | 29% | 26% |
| Courtyard | 21% | 17% | 19% |
| Great hall | 14% | 57% | 14% |
| Corridor | 10% | 5% | 31% |
| Chamber | 17% | 27% | 13% |
| Wall-walk | 24% | 28% | 31% |

By kind, seed 12, the average of 105 views:

| Kind | Triangles drawn | In sight |
|---|---|---|
| Stone outside | 58,700 | 36% |
| Furnishings, with garden pieces and furniture | 34,600 | 6% |
| Stone in rooms | 24,000 | 26% |
| Doors | 21,900 | 5% |
| Ground and hills | 21,900 | 13% |
| Trees | 17,200 | 7% |
| Cloths | 8,400 | 22% |
| Lamps | 5,400 | 20% |
| Railings | 4,900 | 7% |
| Glass | 2,200 | 29% |

Of what was left out, water comes to 10,000 to 17,000 triangles in the worst views, grass blades to 3,000 to 18,000 (in one draw) and the soft shadows to at most 6,300. The castle's shadows are drawn once for each castle, so they cost a picture only their lookup.

**Why so much.** `sight.ts` thinks in plan, so it lets in rooms above and below. Once a way out is in front of the player, everything outside that is in the direction of view is drawn, whatever stands before it. Furnishings and doors that share a shape are drawn for every room in sight at once, whichever way the player looks.

**Time for a picture.** The worst views take 200 to 300 ms in software. Roughly 60 to 75% of that grows with the number of pixels, and the rest (70 to 90 ms) with the shapes. A graphics chip divides its time differently. The page's own work to hand over a worst view is 4 to 5 ms.

**Walking.** Over 92 s and 5,529 pictures, with the drawing itself left out, the page's own work took 0.9 ms in the middle case and 4.1 ms at the 99th percentile. Two pictures took over 16.7 ms and none over 50 ms.

## Where the loading goes

The first castle, at phone size, three runs of each build in turn:

| | After #49 | Now |
|---|---|---|
| Castle ready to walk, middle run | 4.3 s | 5.0 s |
| Runs | 3.8 to 4.6 s | 4.9 to 5.3 s |
| The plan (thread) | 0.6 to 0.7 s | 1.6 to 1.7 s |
| The stone (thread) | 2.1 to 2.6 s | 2.4 to 2.5 s |
| Putting it together | not compared | 0.7 to 1.0 s |
| Furnishing, after it can be walked | not compared | 2.9 to 3.3 s |

The plan and then the stone, on one thread, are what everything else waits for. Within the plan, about two thirds of the time goes on laying out floors, with retries (one run under a profiler).

If every texture and picture were painted in no time, the castle would be ready in about 4.1 s in place of 5.0 s (three runs, not taken in turn with the others). That is the most that keeping painted pictures on the device could gain here.

## The fixes, in order

The gains are estimates until built, except where a measurement is named. "Same look" means that no picture should change. "After #63" means that the fix touches `src/castle/` code that the plug-ins move.

| | Fix | Expected gain | Look | When |
|---|---|---|---|---|
| 1 | **Leave out what walls and floors hide.** For each place the player can stand, a thread works out by casting rays through the stone which rooms and which patches of the outside can be seen, after the castle is shown. Until it is done, everything is drawn as now. | About half the triangles and draws in courts, halls and before the gate. The tables' four fifths is the ceiling, as a place sees more than one view does. | Same, if nothing is wrongly left out: the test compares pictures with and without it from many places | After #63 |
| 2 | **Leave out furnishings, doors, railings and garden pieces room by room** and by direction of view, in place of all that share a shape | Most of the 61,000 triangles these three kinds average, of which about 6% are in sight. Overlaps with 1. | Same | After #63 |
| 3 | **Plan the grand castles faster**, giving the very same plans | Up to about 0.8 s of the first castle's 5.0 s, if planning gets back to half its time | Same castles, byte for byte | **Now**: it is in `src/floorplan/` |
| 4 | **Fewer separate draws**: join the distant hills, the soft shadows and neighbouring outside patches of one material | Perhaps 40 to 60 of the 400 or more draws in the worst views; fewer once 1 is in | Same | After #63 |
| 5 | **Simpler far things**: far trees as flat pictures or fewer sides, small furnishings left out or simplified far off | Trees are up to 39,000 triangles in the worst views; perhaps half | Slight change far off: a call for Ed | After #63 |
| 6 | **Cheaper shading far off**: no fine relief or lamp detail beyond some distance | Aims at the 60 to 75% that grows with pixels; the size cannot be told without a phone | Slight change far off: a call for Ed | After #63 |
| 7 | **Keep painted pictures on the device between visits** | At most 0.8 s of 5.0 s on later visits, for 11 MB of wall textures and 16 MB of one castle's furnishing pictures, compressed (glass not counted) | Same | After #63, if Ed says yes |

- **Order.** 3 can start while #63 is being built. 1 and 2 follow as one pull request, since they share their test. Then everything is measured again, as 4 to 6 gain less when less is drawn.
- **Water and grass** have no fix of their own: they are few triangles and few draws, and what they cost in pixels could not be measured here. A report from a phone would settle it.
- **The risk in 1** is a thing that shows late or not at all. A wide margin, and a test that compares pictures, guard against it. If the margin has to be so wide that little is left out, the fallback is to cull by floor and by doorway in three dimensions, which gains less.
