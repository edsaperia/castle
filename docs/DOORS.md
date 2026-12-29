# Doors, gates and portcullises

Doors stand open in the ways that people walk. Closed ones of wood decorate walls that lead nowhere, and closed ones of iron stand between two spaces, to be seen through (Ed, 2026-12-26: "where it makes sense they should have open doors. Big double doors are cool, as are big doors with small doors set in them. Raised and lowered portcullis. Gates. The closed ones act as decorations on walls", and of gates and portcullises, "I intended these to be placed on walls where there are rooms on the other side so both sides can see through"). In a heist a few of them are shut, for whoever is played to open ([heist/latched.md](heist/latched.md)), or barred or locked ([heist/links.md](heist/links.md)). They are in the walkable castle, and one at a time on `furnishings.html`.

| File | What it does |
|---|---|
| `src/doorFitting.ts` | How leaves, a wicket, bars and gratings fill an arched way, and where an open leaf stands. Plain numbers |
| `src/props/doors.ts` | The shapes: a planked leaf, an iron gate's leaf and a portcullis; `doorIn` puts a whole one in its way, for the page |
| `src/castle/doors.ts` | Which go where in a castle, as plain data |
| `src/castle/grilles.ts` | Which walls have a closed gate or portcullis to see through |

## Sizes

In grid units, 2 m each. An `ArchedWay` is a way's width, where its arch springs and its top, so each piece follows the castle's own arches.

| Piece | Size |
|---|---|
| Leaf | fills its way, or half of it, but for 0.005 at each side; 0.035 thick, 0.085 with its ironwork and timbers; planks near 0.1 wide. It hangs 0.015 over the floor, to clear carpets |
| How many leaves | two where the way is over 0.95 wide, unless it is asked for otherwise; none under 0.3 |
| Mouse door | 0.23 × 0.31, over a step of 0.025, in the middle of an ordinary leaf with 0.06 of it at least to each side |
| Wicket | 0.36 × 0.85, over a step of 0.06, with 0.07 of the big leaf round it: near the free side of one of two leaves, or in the middle of one alone |
| Iron gate | bars near 0.065 apart in a frame, and a row of rings between two rails |
| Portcullis | bars near 0.17 apart both ways, in squares, with spikes of 0.075 |
| Raised portcullis | its points hang at 0.6 of the arch's height, and never lower than 0.975 (1.95 m) |

In the castle:

| Way | Width | One leaf | Two leaves, each | Portcullis |
|---|---|---|---|---|
| Gate | 1.24 | | 0.6125, 6 planks or 8 bars | 7 uprights, 9 crossbars |
| Wide doorway | 0.86 | 0.85, 9 planks | 0.4225, 4 planks or 6 bars | |
| Narrow doorway | 0.56 | 0.55, 6 planks or 7 bars | | |
| Wide arcade | 1.307 | | | 8 uprights, 9 crossbars |

## Open doors

- **Each gate** has great doors, studded, with a wicket in one, and a portcullis drawn up into its arch, but at a palace's porch. A gatehouse has a second portcullis in its front arch, and its doors stand along its passage ([ENTRANCES.md](ENTRANCES.md)). These doors open outwards: straight inside a front gate the routes always turn aside, through where the leaves would stand.
- **Every other door opens into a room** rather than a corridor, and into the grander of two rooms. Never into a stair.
- **Grand rooms** (the gate hall, a great hall, the top room and the other destination rooms) have studded doors with scrolls on their straps, double where the way is wide.
- **Rooms of one or two cells** have a single leaf, however wide the way, and larger ones double doors.
- **Ways to a court or a wall-walk** have iron gates in three cases of ten. So do a few on the ground floor.
- **No door at all**: a third of the ways between two plain chambers and at stairs; any place where no leaf fits; and every arcade, but that one wide arcade in seven on the two lowest floors has a raised portcullis. There is never anything between parts of one room.

`hangDoors` tries a leaf swung right back against the wall, then less and less far, down to straight in. It takes the first place clear of:

- walls, piers and their bases, mouldings, windows, and the vault with its ribs (`vaultOver` in `ceilings.ts`)
- 0.4 all the way from the middle of each cell to each of its ways
- the sides within a room that a route goes through; any other long one keeps at least 1.1 m clear
- lamps, the crown, and other leaves

**No leaf stands where it hides its own doorway** (#414): not between it and another way out of the room, within 18 m (`hides`). It is swung to the other side or into the other room, first where it lies across no open side of the room, where one would have less room to go by (`isAcross`), and a way with no such place for one has no door. A fresh player had walked past a door twice with the open leaf before it. Of 5,107 doorways as another way sees them 52 are still hidden, by another doorway's leaf or a gate's, where it was 338, for 1% fewer doors.

**A door that leads nowhere says so** when it is pushed at, as every shut thing does (`neverOpen`; [heist/links.md](heist/links.md), *Pushing at something shut*): *"Shut. And not our way."* So do grilles.

What furnishes a room gives way to doors: a piece that a leaf would touch is left out (`clearOfDoors`), and so is a table that a door leaves no room to pass.

## Closed doors of wood

Each stands in a **blind arch**: a recess 0.12 deep, cut only in the near half of the wall, with the same moulding as a real way, and the dark between its planks. They are chosen before the windows, lamps and furnishings, which leave their walls alone.

- **At night the great doors are shut** (Ed, 2026-12-28: "is the small door ever open while the big door is closed?"), at every gate but one that a machine winds, and the small door in the right one stands open, with the hall's light coming out by it. One goes in and out by that: the solid of the shut doors leans in towards it on both sides, so whoever walks at them slides along to it. Fox, who is taller than it with his ears, ducks as he goes through. A guard sees through it and no more. They are the gate's own leaves, hung shut (`src/castle/greatDoors.ts`, `ownLeaves.ts`), with a second face to the outside. The page shuts them when its sky is at night. In a heist the crew throw them open as they leave. While they stand between the camera and whoever goes in by the small door, they are not drawn and the camera goes through them, or there is nothing but wood to see.
- **Mouse doors:** in the house of Crumb, which are mice, every wooden door that stands open has one, wherever there is space. In other castles a quarter of the plain single ones that hang on the left. Those in a heist's shut door open ([heist/links.md](heist/links.md)).
- **Great doors** with a wicket at the end of each great hall, on the wall furthest from its ways in.
- **Ends of corridors** with no room behind: double doors at half of them.
- **A few plain walls** of other rooms with no room behind, at most one to a room.

## Closed gates and portcullises

A **grille** is a way right through a wall between two real spaces, shut with bars. Both sides see through it, and nobody passes. The plan knows nothing of grilles, so its routes and ways in stay as they were: they belong to `Storeys`, which gives the wall an opening of the kind `grille` (as wide as a doorway) or `greatGrille` (as wide as a gate). From that the dressing cuts both halves of the wall, `sight.ts` draws what is behind, and windows, lamps and what hangs on walls keep away.

| Where | What | At most |
|---|---|---|
| From an upper storey down into a great hall | iron gate | 3 |
| A corridor or hall, and a court | portcullis | 4 |
| The gate hall, and a corridor or chamber | portcullis | 2 |
| A great hall, and a corridor or chamber | wide iron gate | 3 |
| The top room or another destination room, and a corridor or chamber | iron gate | 3 |
| Two corridors that do not meet there | iron gate | 3 |

- They are on long sides only, between square corners, at least 8 m apart on a floor and never one over another.
- Indoors there is one between two rooms at most, and none where a door already joins them.
- No table stands in the cells beside one, so that one can walk up to it.
- **Light** passes, as it does through a doorway but for the share that the bars take: 0.65 of the way counts as open (`OPEN_BETWEEN_BARS`). It is worked out once, when the castle is made, and costs nothing to draw. Lamps light their own room, as everywhere, and a little of them spills through.
- **None is on a stair**: a spiral's steps and a straight flight stand against the walls where one would be.

## Drawing

A leaf is one model for each size, style and hand, drawn with the furnishings (`models.ts`, `furnishingsView.ts`), so all leaves of a kind in sight are two draws. A castle has about 20 such models. Closed ones and open leaves are met as blocks. Rooms behind a grille are drawn when it is in sight, so a view through several of them has more to draw.

## Known limits

- Like the furnishings, they throw no shadows, and arrive a moment after the stone.
- An open leaf set out from the wall, to clear a shaft's base, shows a gap of up to 20 cm by its hinges.
- Doors to rooms are as wide as their ways, 1.72 m at most: only the gates, the great grilles and the blind arches are larger.
- A grille's bars take one light, from the side they front, and throw no shadow.

## A leaf that hides its doorway

An open leaf is not drawn where it comes between the camera and the player (`src/castle/seeThrough.ts`, [FOX.md](FOX.md)). Nor, since a stranger in Bearbridge took the leaf for the way in, "and the real doorway was hidden beside it", in two cases more (`leavesBefore`), with the player within 4 m of the doorway:

- **It stands before its own doorway,** over 3 of 5 places in it: at any door.
- **It stands broadside beside a slit of its doorway,** which is seen less than half as wide as the leaf, and looks like a door that is shut: only at the doorway that the heist's way goes through next. At every door, ten to fifteen leaves a minute would come and go; so it is some four to six.

It stays where nothing of the doorway is in plain sight, for then it is all that says a door is there. Two fresh players, each given one of every pair of pictures: beside a slit, both ways of drawing in four pictures each, they chose the real doorway in 2 of 4 with the leaf drawn and in 4 of 4 without, but were less sure of it (2 of 5, from 3).
