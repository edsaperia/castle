# Who is at home

Part of [the heist](../HEIST.md).

Every castle has one reason for being mostly empty, and it is the countdown's reason too: they wake, or they come home ([#429](https://github.com/edsaperia/castle/issues/429)). A castle says which in its recipe (`household`, and `&household=` in an address).

**`on the lake`: Goosemere's geese** (`src/castle/geese.ts`, drawn by the `geese` feature, the goose herself in `src/props/goose.ts`). Eight of them are out on the water until breakfast, one behind another from the largest to the smallest, and the last is always a little behind.

- **Where:** the nearest open water that is seen from the castle's side towards it, at three heights, over the land and its trees.
- **In the briefing** the time that there is, the last of what Fox says, is told over a shot of them from across the lake, with the castle behind (`shotOfLake`). From the wall or the flight round the castle they are too small and too far off to be made out by one who does not look for them.
- **When the countdown runs out** they all look round at once, but for the last, who notices a moment later. The honk is heard through every wall, with *Blown!*. They run along the water and are up, fly round outside the walls, never over them, and go in at the front gate, whose great doors are thrown open for them if they are shut. By the time the first is there, in 13 to 25 s, the crew has long been caught, for a plan that is blown is over in some four seconds; they are seen on their way by whoever is outside.
- **Until then** one of them says something along the line now and then, which is heard only out of doors.
- **When the heist begins again** they are back on the lake.
- **One of them didn't go** (`src/castle/stayedBehind.ts`): she sits on a cushion by the fire of the hall where breakfast is laid, off everybody's way if there is such a place, with her head under her wing, in the ninth egg's cosy. She hears, stirs, wakes and sees as whoever else is asleep in a castle does ([ASLEEP.md](../ASLEEP.md), `curled`): nobody who creeps, and anybody who runs. Fox's words for her are `GOOSE_SAYS` (`lightSleeper.ts`).
- **What they left** (`layBreakfast` and `standByDoor` in `src/castle/furnish.ts`): breakfast for eight, an egg each under a striped cosy, from the largest to the smallest, and one egg cup too many, whose egg is eaten (`src/props/tables.ts`); and eight pairs of slippers in a row just inside a door to a court or out of the castle (`src/props/slippers.ts`, sized in `src/slippersFitting.ts`). Both are where most of the crew's ways go by: the castle's own great hall is passed by one way in eight at most, so breakfast is in the hall that the heist asked for.

**`out hunting`: Houndsmoor's hounds** ([#429](https://github.com/edsaperia/castle/issues/429)), on a clear autumn morning, all of them, until the horns come home. Nobody is asleep; what is left says that they went, and in haste (`layBreakfast` and `standByDoor` in `src/castle/furnish.ts`, as for the geese):

- **Breakfast, half eaten** (`isLeft`, `src/props/tables.ts`), for seven, on the table that most of the crew's ways go by: chops with a bite out or only the bone, crusts, every third mug knocked over, and one plate licked quite clean. It is told of over a shot of it, as the last of the briefing (`whereTheyAre`, `src/tavern/opening.ts`).
- **The boot racks** (`src/props/bootRack.ts`, sized in `src/bootsFitting.ts`): one just inside a door to a court or out of the castle, and one more on each way of the heist's that goes by nothing of the hunt (`goHunting`; asked by `waysWithout`, as Bearbridge's honey is). Each has places for seven pairs or fewer, with the mud that they left; a lead or two on its pegs; and something nobody took: a boot and a glove, a boar spear, or a glove. A room is known by it: *a room with an empty boot rack*.
- **The weapon racks** are bare but for one weapon.
- It is as light indoors by day as where the house is asleep (`DAY_INDOORS`).

**Asleep: Belfry Crag's bats and Owlscar's owls by day, Bearbridge's bears until spring, and Mousehold's mice by night** ([ASLEEP.md](../ASLEEP.md)). As the countdown runs out all of them wake at once, but for the mice, who only turn over.
