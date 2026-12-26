# Light from the windows

How `src/lighting/` makes shafts of light from windows and pools of light where they land, for any sky (Ed, 2026-12-26: "I'd like to see shafts of light from the windows, is there a straightforward way to do this cheaply"). The page is `light.html`.

## Using it

```ts
const windows = [{ ...windowOfProp(windowProp, reveal), sides: roomSides(plan, floor, ceiling), isHero: true }];
const lights = createWindowLights(windows, { stoneOf });
scene.add(lights.object);
lights.show(sky);                    // when the sky changes
renderer.shadowMap.needsUpdate = true;
lights.draw(seconds, camera);        // before each picture
```

- `windowOfProp` reads the glass from a window made in `src/props/windows.ts`, once it is in its place. `reveal` is how far the glass is set back from the wall's inner face. An opening without glass can be written by hand, with `plainPicture(outline, colour)` as its picture.
- `roomSides` gives a room's floor and walls from its plan. The plan must be **convex**, as an octagon, a diamond, a square or a half octagon is. Nothing else in the room stops a side window's light.
- `stoneOf` says what a side is made of, so that a pool shows the stone under it.
- `camera.userData.pixelsHigh`, the height of the picture in pixels, sizes the dust.

## How it works

1. **Decisions**, as plain numbers in the plan's coordinates (`shaft.ts`, `pools.ts`): `shaftThrough` gives the shaft's direction, colour, strength and the part of the glass that the wall's thickness leaves clear, or no shaft. `poolsOf` follows the glass's corners along the light to each side of the room and cuts the result to that side.
2. **Shafts** (`windowLights.ts`): one box for each window, slanted along the light. For each pixel the shader works out exactly where the line of sight enters and leaves the shaft, stopping at the floor and walls. The brightness is the thickness of lit air between, so there are no hard edges and nothing is stepped along. The colour is the average along a line across the glass, worked out once for every line when the window is made (`chordPicture.ts`).
3. **Dust**: 260 points in each shaft, moved by the graphics chip.
4. **Pools**: for most windows, a flat patch just clear of the stone, showing the glass, more blurred the further its light has come. For a **hero window**, a real lamp instead (`pictureLight.ts`) that throws the glass picture and shadows on everything in the room.
5. **Eyes**: light from outside is shown brighter when the whole sky is dim (`eyesUsedTo`), so that moonlight can be seen. Candles are not changed.

## Things to know

- A hero window's lamp is worked out for every pixel of every lit material, in every room. Use one or two, and only for the room in sight. A change in the number of lamps rebuilds all the materials, which can stall for a moment, so change it out of sight.
- `pictureLight.ts` changes one line of Three.js's own shader, which would light the rest of the lamp's cone in white. A test fails if a new version of Three.js no longer has that line.
- `hasPools: false` leaves the pools out, for a scene whose own light falls through its windows, and `haze` thins the air where many shafts meet. The castle uses both (docs/CASTLE.md, *Light*).
- Nothing outside is known: a tower or hill that should shade a window does not.
