# Textures that repeat less

Every material is a picture that covers 1 to 4 m and then repeats. Over a long wall the same dark stones came round again and again, and the eye found the grid at once. Ed, 2026-12-26: "making wall, roof, floor, and other common textures less obviously repeating. I think there are efficient tricks to do this".

## How

What one sees of a surface from a few metres off is which stones are dark and which are pale ("different tones on the blocks themselves"). So the picture still repeats, joints and all, but **the tones do not**.

- **Tones** (ashlar wall, carved stone, rubble wall, flagstones, chequered tiles, planks, slates, meadow grass, gravel, box hedge). A second, smaller picture holds four patterns of light and dark over the very same stones: the lightness and the hue that the surface was painted with, and two spare ones of the same strength (`src/materials/tones.ts`). The shader takes the first two off and puts back a mix of all four. The mix turns slowly as one goes along the wall, by four waves that never agree at a whole number of repeats (`src/materials/variedMaterial.ts`). The spare stones go under the same brush strokes as the colours, so they have the same ragged edges.
- **Patches** (rough timber). It has no joints to keep, so it is laid on from another part of its picture every so often, one part fading into the next.
- Two kinds of tile keep their own colours and wear; only the lightness of whole tiles changes.
- Iron, gilding and the tapestry cloth are left as they were: they cover small things, or have a figure that is meant to repeat.
- The land's rock needs nothing: its grain is worked out for each pixel from noise that does not repeat. Its grass has tones as the stone has ([CASTLE.md](CASTLE.md), *Grass*).

Turning or mirroring each repeat was not used: stones are cut by the edge of the picture, so their halves would no longer meet. Several versions of each picture, as the carpets have, would have cost 2.7 MB more for each version of each stone; this costs 0.35 MB for each material.

## Using it

A material from the library has it already. To show a library material's pictures with another kind of Three.js material, as the castle does: `lessRepeated(material, varietyOf(library.get(name)))`, last, after anything else that sets `onBeforeCompile`. Cloning a material loses it.

A new surface made of separate stones says which pixel belongs to which in `pieces`, and is named in `VARIED` in `library.ts`.

## Copper

`src/materials/copper.ts`, for pipes, tanks, flues, pans, weights and gutters. Up its picture it goes from polished copper to plain, to brown in the hollows, to verdigris, and back again, so whoever shapes a thing says how each part has worn: `worn(0)` is a bright edge, about 0.25 plain, 0.5 brown, and over 0.6 green. `addCopper` in `src/props/copperWork.ts` works that out from the way each part faces, and from where it is `wet`: `wetAt` greens the joints one gives it, with runs below them. The polished edge gives off a very little light, to be followed across a dark room.

## Measured

`test/repetition.test.ts` reads each material's own shader and compares the tones at 500 places with those a whole number of repeats away: 1 is the same again, 0 is nothing in common. Every surface measured 1.00 before. What is left close by is the joints, which stay where they are.

## Whose castle it is

Each of the campaign's castles is built of a stone of its own (Ed, 2026-12-27: they "can also have slightly different stone, floor, and roof textures (colour tint, stone size and pattern)"). It goes by the house in the castle's recipe: `src/materials/houseStone.ts` has a `HouseStone` for each, with the tint, size and pattern of its walls, its carved stone, its paving, its tiled floors, its boards and its roofs. A castle that is nobody's, or a house's that has none there (cats and sheep), has `USUAL_STONE`, and its pictures are to the byte what they were before, but for the tiles.

| Castle | Walls | Roofs | Hall floors | Paving |
|---|---|---|---|---|
| Mousehold | warm cream, small stones | blue-grey shingles | brown and cream | small odd slabs |
| Belfry Crag | grey, narrow blocks in tall courses | burnt orange tiles | charcoal and buff | rows of slabs |
| Houndsmoor | sandy, long low blocks, uneven | blue slates | blue and sand | broad flags |
| Goosemere | cool white, very regular | red tiles with round ends | red and white | herringbone |
| Bearbridge | honey, big heavy blocks | golden stone tiles | dark green and honey | great slabs |
| Owlscar | blue-white, thin slabs | pale grey | charcoal and white | long narrow flags |
| Foxhall | the darkest, large smooth blocks | dark bronze | black and white | pale squares with small black ones at their corners |

- **All are still pale, smooth castles.** Carved stone is a little lighter than its walls, by about as much in each.
- **Roofs lean to the house's colour**, as on the campaign's map, but duller: slates and tiles that happen to be so.
- **The halls' tiles are large, 1.14 m, and lie to the castle's grid** (`src/grid/chequer.ts`; Ed, 2026-12-27: "if the puzzle has a grid, can that be the floor of the castle itself"): three to the way from one cell's middle to the next, so that a tile is under the middle of every cell and a row of them runs out through the middle of every slanted doorway, which in the castles looked at is every one. Great halls, gate halls, top rooms, half of the other destination rooms and nearly half of the chambers of five cells or more have them (`src/castle/floorOf.ts`), and no rug lies on them.
- **To change one**, change its lines in `houseStone.ts`. A wall's courses and a roof's courses are even in number, and a herringbone's cells a multiple of six, or the picture shows a seam where it repeats. `test/houseStone.test.ts` looks for one.
- **Only one castle's set is ever in memory.** Every house's pictures are of one size and cover as much, so a page that makes a castle for another house paints them over the last ones (`rebuild` in `castleMaterials.ts`).
- **By moonlight the tints nearly go.** What tells castles apart then is their livery.
- The far-off dentils are painted in the house's carved stone (`src/materials/dentils.ts`).
