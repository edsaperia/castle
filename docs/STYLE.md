# Style: painterly or as before

Ed, 2026-12-26 19:52 UTC: "Try a much more painterly texture style on everything." Earlier he had asked for "a bit of a painterly look"; this tries much more. It is a trial, so it can be switched:

- **In the castle's cog:** *Style: Painterly / As before*. The device remembers the choice (`localStorage`, key `castle style`). Changing it loads the page again, on the same castle, because the textures are painted when the page loads.
- **In the address:** `?style=painterly` or `?style=before`, which outranks the device's choice. `materials.html` takes it too.
- **The default** is `DEFAULT_STYLE` in `src/style.ts`, *As before* until Ed chooses.

## What changes

1. **Textures** (`src/materials/painterly.ts`). Everything painted with `brushwork` (the library's materials, the furniture, arms, flags, carpets, bookshelves, stained glass and the rest) takes the painterly brush instead:
   - strokes twice the size, laid one over another in a random order, square-ended, with ends ragged where the bristles ran dry;
   - they follow the form: along a wall's or a floor's courses (`form: 'along'` in the look), up a roof's slope or a blade of grass (`form: 'up'`), along the grain of wood (`upright`), and turning slowly elsewhere;
   - each stroke is one colour, the average of a patch round its middle within its own stone, so small marks are lost but each stone keeps its tone;
   - colour broken into dabs: lighter strokes warmer, darker ones cooler;
   - the bristles' marks in the colour and in the relief, so they catch the light.
   The average colour of each material is kept (a test holds the ashlar to within 3 in 255), so the castle stays as white as before.
2. **The whole picture** (`src/render/paintPass.ts`). The scene is drawn into a picture of its own, and a filter paints that onto the screen: each pixel takes the calmest of four patches round it (a Kuwahara filter), so detail goes into flat shapes while edges stay; in the deepest shadow the patches are blended, so edges are lost there; a faint painter's line darkens strong edges in the light; lights are warmed and shadows cooled; and a canvas weave and grain lie over it, measured in the page's own pixels. A computer uses five taps across (25 in all) with smoothed edges; a phone three (9 in all), spread further, and no smoothing, since the filter blends the stair-steps.

Anything not painted by `brushwork`, such as the land, the trees and the water, which are coloured by their shaders, changes only through the filter.

## How a thread knows

`paintStyle()` is the style the thread paints in. The page sets it from the address and the device before anything is painted, and every order to another thread carries it (`src/castle/worker.ts`), so a new task needs nothing extra. A new texture painted with `brushwork` takes both styles by itself.

## Checks

- `test/painterly.test.ts`: the choice and its memory; each material the same for the same seed, without a seam, and different from *as before*; the stone as white; strokes along the courses and up the slope; no paint carried between panes; all painted in under 5 seconds `[timed]`.
- `test/fastPainting.test.ts` still holds *as before* to the very same pixels.
- `node test/browser/styles.ts - switch` checks the cog's choice and that it is remembered; `node test/browser/styles.ts <folder> [phone]` takes the same views in both styles with frame times. CI runs neither.
