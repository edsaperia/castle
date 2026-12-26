# Dentils and carved mouldings

Dentils are the small square blocks in a row under a ledge (Ed, 2026-12-26: "dentils"). They are carved from the castle's white stone, by code, and they mark its grander parts: plain ranges have none.

| File | What it does |
|---|---|
| `src/dentilFitting.ts` | Their sizes, and how a whole number of them fills a length |
| `src/materials/dentils.ts` | The picture of a course, for those far off |
| `src/castle/dentils.ts` | Which walls have them, as plain data, and those inside as stone |
| `src/castle/dentilsView.ts` | Drawing those outside: the picture, and blocks near the player |
| `src/castle/mouldings.ts` | String courses, and the mouldings over windows and doorways |
| `src/castle/wallEnds.ts` | Where a floor's walls meet and have piers, shared with `dressCastle.ts` |

## Where they are

- **Under the ledge at the top of outside walls and towers**, below the battlements.
- **Over the front arch of a gatehouse**, and at the eaves of a porch.
- **Over a doorway in the open to a great hall, a destination room or the top room**, under a small cornice of their own, where the wall goes on up over it. Few castles have such a doorway.
- **Round tall rooms inside**, under the ledge at the foot of the upper storey: the crown's room always, and great halls, tall destination rooms and gate halls by the castle's choice. The ledge goes on over doorways there. Windows through both storeys break it, as before.
- **On the mantels of fireplaces**, smaller, in rooms of the kinds that have them.

A wall outside goes by the room behind it, or the highest room under it. Each castle chooses by kind of room (`DENTIL_SHARES`), all of a kind or none, so that both of its wings are alike:

| Over | Castles that have them |
|---|---|
| The top room | all |
| Great halls | 85% |
| Destination rooms, gate halls and gatehouses | 70% |
| Tower rooms | 55% |
| Open stairwells | 40% |
| Stair towers | 25% |
| Chambers | 12% |
| Corridors and bare curtain walls | none |

## Sizes

| | On walls | On a mantel |
|---|---|---|
| From block to block, about | 20 cm | 11 cm |
| Block | 12 cm wide, 14 cm high | 6.6 cm wide, 7 cm high |
| Stands out | 7 cm outside, 10 cm inside | 4.5 cm |

Each length has a whole number of blocks with half a gap at each end, so a course goes on without a break where a wall goes straight on. It stops at the piers. Outside, the ledge over it stands out 10 cm. The narrow band under the blocks ends 3 cm above where a banner may begin (`UNDER_LEDGE` in `cloths.ts`).

## String courses and hoods

The walls of the same kinds of room have two more carved lines, all part of the walls' own stone, at no more draws:

- **String courses**: a line 14 cm high that stands out 6 cm, with a sloping top, between one storey and the next of an outside wall. It stops at piers, windows, slits, banners, and what grows or hangs on the wall. It is made after those (`features.ts`), so nothing has to make way for it. It is left out where a roof or a walk meets the wall there.
- **Hoods**: a second moulding round the point of a window outside, past its flat one, down to 20 cm below the foot of the arch. It stands out 10 cm. Tall rooms have them inside over their doorways too, where they stop higher up, clear of the doors that stand open beside them.

## Near and far

- **Every course outside is one flat picture**, a hair in front of the wall, and all of a castle's are drawn at once.
- **Within 32 m of the player (20 m on a phone) real blocks stand before the picture**, also drawn at once: at most 1,400 (700), whole courses, nearest first. A block covers just what is painted of it, so the picture never has to change, and it goes on making the dark between the blocks.
- **Those inside are part of their room's own stone**, and cost no more draws.

## Known limits

- String courses and hoods are drawn in full, near and far.
- Outside blocks throw no shadows. The dark under and between them is painted.
- Broken wall-tops keep theirs, as they keep their ledge.
