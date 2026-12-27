# Buttresses, and flying buttresses to walk under

Piers against the castle's outside walls, and arches from its tall walls over to piers beyond (Ed, 2026-12-26: "It's cool when there are flying buttresses on higher levels and you can walk under them on high up open paths"). The recipe asks for them: `buttresses` is `none`, `some` or `many`. It is none unless asked for, and the page's own recipe has some.

| File | What it does |
|---|---|
| `src/castle/buttresses.ts` | Where they stand, as plain data (`dressed.buttresses`), and their stone |
| `src/castle/features/buttresses.ts` | All of that as a feature of the castle |

The shapes began as the sketches in `src/architecture/buttresses.ts`.

## What there is

- **Buttresses** stand where two bays of a straight wall meet, between the windows: 52 cm wide, and up to 84 cm out from the wall at the foot, in one to three stages with a sloping ledge over each. Some runs of them go on up past the battlements to a **pinnacle**. They are on the curtain wall, in courts, over low roofs and along wall-walks. Where the space before the wall is one cell wide they reach only 48 cm out, so that at least 1.4 m is left to walk past.
- **Flying buttresses** cross one cell, 3.4 m, from a wall two storeys high or more to a pier at the corner beyond. The arch leaves its pier 2.3 m over what one walks on. The tallest walls can have a second arch over the first. Every pier ends in a pinnacle. There are four kinds, by what they are carried over:

| Over | What the pier stands on |
|---|---|
| a wall-walk, or another walk high up | the outside of the wall that carries the walk: a buttress from the ground or from a lower roof, that goes on up past the battlements |
| a court | the ground, free on every side, with the way under the arch beside the wall |
| a bridge | the bridge's own pier, by a corbel on its side |
| a low roof | the outside of the low building, as in a cathedral with aisles. Nobody walks there |

## Where they go

They are placed once the walls, windows, roofs, doors, railings and torches are known, so nothing of the castle makes way for them: its rooms and its routes are the same without. A place is left bare where a door's open leaf, a torch, a railing, a gatehouse or an outside stair is in the way, or where there is nothing for a pier to stand on.

Joints side by side on one wall, with the same storeys, are a **run**, and a run has buttresses at every joint that has space for one, or at none. The seed decides it by what the run is like: its height, its length and how far it is from the castle's middle. The images of a run in any symmetry are alike in all of these, so they go the same way.

What comes later keeps clear of them: gardens and grass of what stands on the ground, banners and string courses of the wall behind them, and flags and pennants of all that stands up among them (`standingUp`). A walk with flying buttresses has few pennants.

## What it costs

Their stone is part of the outside's own patches, so they cost no draw of their own, and placing and building them takes about 15 ms.

## Known limits

- Every run is regular, so a long curtain wall can have twenty in a row.
- Over the land outside there are no flying ones, only buttresses.
- Ivy grows behind a buttress, and goes on at its other side.
