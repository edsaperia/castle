# The puzzle box (`src/minigames/box/`)

One of [the minigames](../MINIGAMES.md).

Mouse's third, and rough (#222): bars that slide past each other, the classic of the car park, as the **bolts** in the lid of a box. Each slides along its own length, under the finger, as far as the others let it. **With the gold one all the way to the right** the box opens by itself. A bolt in the way of one that is pushed shakes; *Undo* takes back a slide, *Again* all of them. One bolt moved twice in a row has made one slide.

The fewest slides are 3 or 4, 5 or 6, 7 or 8, 9 to 11 and 12 to 15 in the five rounds, and the par 25, 40, 55, 75 and 90 s. After one and a quarter times the par the next bolt to slide shines, with where to, worked out from wherever one has got to.

The **lids** (`lids.ts`, 24 for a round, and each the other way up as well) are made beforehand by `npm run boxes` (`tools/box/make.ts`, 15 s), so nothing has to be looked for as it begins; a test solves every one. The box stands on a metre of clear floor (`src/minigames/bench.ts`, which the next two share).
