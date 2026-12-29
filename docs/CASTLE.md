# The combined castle

The whole pipeline in one castle you can walk through: `index.html`. The site's bare address opens on the campaign's map ([CAMPAIGN.md](CAMPAIGN.md)); with anything after it, such as `?free` or a seed, it is this page (`castle.html` sends older links there, address and all). A recipe and a seed become a topology, a floor plan and a terrain; `src/castle/` dresses the plan as solid stone, puts it on the land and draws it. You start on the road to the front gate, at the edge of the forest, and the crown is in the top room.

While a castle is made, the page draws its **blueprint**: the curtain wall, the rooms floor by floor from the ground up, the stairs, and each path from the front gate to the crown. The plan is ready long before the rest, so this only fills the wait, and it is cut short when the castle is ready.

The **cog** in the top-right corner holds the page's options: full screen, start again, new castle, choose a castle, the sensitivity of the controls ([PLAYER.md](PLAYER.md)), copy debug info, check for updates ([OFFLINE.md](OFFLINE.md)), the seed and the version. It closes by the cog, a press anywhere else, or Esc.

Every visit makes another castle. Where nothing is asked for, its seed chooses its symmetry, its curtain wall and its site, and the rest is the page's own recipe, with magic 2 ([below](#the-castle-where-nothing-is-asked-for)). **Choose a castle** opens a form for the recipe: floors, paths, other destination rooms, the kind of symmetry and how much it holds for, the curtain wall, all the grand things of [FLOORPLAN.md](FLOORPLAN.md), the site and the entrance. The symmetry, the wall and the site are *any* to begin with. What the player sets is kept: a recipe that can't be had is refused there, with the reason. What they leave alone gives way if it has no place, and once the symmetry and the wall are both chosen the form says what the castle goes without.

The recipe and the seed can also be set in the address: `?seed=12&floors=5&paths=3&rooms=6&symmetry=quarterTurn&degree=core&wall=octagonal&site=crag&entrance=gatehouse`, with the grand things as `&sizes=grand&chapel=long&arches=2&towers=2&rise=3&wells=1&descents=1&scales=2&magic=1&walkways=many&cloisters=1&buttresses=many&below=2`, the castle's size and a heist's rounds, scenes past the guards, rooms where the crew cross, how many of them Fox looks down into, whether its walks are to be short, whether the crew go by ways of their own, high bridge asked for, loot, tower to climb, grand feature and captive as `&size=14&rounds=2&watches=1&crossings=1&overlooks=1&shortwalks=1&ownways=1&highbridges=1&loot=everyRound&hoard=foxhall&climb=one&feature=great%20hall&frees=mouse`, what the house can afford as `&means=poor`, a captive shut in their own room as `&kept=own%20room`, and ground that is never under snow as `&ground=green` (the form has none of them; `feature` is *great hall*, *great tower*, *cloister*, *great kitchen* or *stairwell*, which is asked for with `wells=1`), and so can the sky: `&season=winter&weather=snow&time=dusk`. What the address leaves out of the sky is rolled from the seed, the six times of day at equal chances. A seed with no floor plan is passed over for the next one, with the same recipe.

The seed shown on the page is a link to that very castle, and *Copy debug info* holds the same address. It always names the symmetry and the wall, and whatever else the seed alone would not give. An address that names a seed and nothing else gives another castle than it did before 27 December 2026; one that names every property still gives the same. One that names its rooms' `sizes` has no long chapel unless it says `chapel=long`, and nothing below the ground unless it says `below=1` or `2`, for there was neither before. *New castle* after such a link rolls the symmetry and the wall afresh, unless the form chose them; an address that names them without a seed asks for them of every castle.

## The castle where nothing is asked for

`wish.ts`. Ed, 2026-12-27: "The default should be level 2 magic and random symmetry and random curtain wall". An address or the form gives a **wish**: only what is named. `settle(wish, seed)` makes a whole recipe of it:

1. **The site** is rolled first: one castle in eight is across a river, one in eight across a gorge, and the rest stand in a valley.
2. **The symmetry** is one that can stand there, and **the wall** one that goes with both. Few symmetries can stand across water, and an eightfold castle needs a wall with eight sides, so equal chances at each roll would not be even overall. `choicesFor` works out the chances that are: each of the eight symmetries, *none* among them, in one castle in eight, and each of the four walls in one in four.
3. **The rest gives way**, where all of it would be refused or hardly ever has a plan. What was asked for by name never does.

| Symmetry | Wall | What the page's own recipe goes without |
|---|---|---|
| none, half turn | any | nothing |
| mirror, either way | concentric | routes that go down |
| two mirrors | square, octagonal, irregular | routes that go down |
| two mirrors | concentric | routes that go down, open stairwells, large rooms |
| quarter turn, eightfold | any | routes that go down, open stairwells |
| four mirrors | octagonal | routes that go down, open stairwells |
| four mirrors | square | those, and large rooms |
| four mirrors | irregular | those, and great towers |
| four mirrors | concentric | routes that go down, open stairwells, great arches, great towers, and so magic |

A quarter turn could keep its stairwells, four of them, but then half the seeds or more have no plan and a plan takes seconds to find, against 0.2 s. With what is left, 240 seeds (5001 and every 7,919th after it) all gave a castle, and 30 of them only at a later seed, against 2 with the recipe before. Four mirrors within a wall along the site's edge take longest: on some sites no great arch fits, and that shows only after all 150 tries. Giving up sooner would change other seeds' castles, for some are found only after 30 or more. Planning took 0.25 s in the middle and 4.9 s at most on the build machine, against 0.11 s and 1.0 s.

## From plan to stone

| File | What it does |
|---|---|
| `storeys.ts` | Reads the floor plan: what is at each cell of each floor, and what stands on each of its sides |
| `dressCastle.ts` | Goes through every cell of every floor and gives it its walls, piers, floor, ceiling, windows, roof, and then has each feature made |
| `wish.ts`, `address.ts`, `chooser.ts` | What the page's castle has where nothing is asked for ([above](#the-castle-where-nothing-is-asked-for)), and the address and the form that ask |
| `feature.ts`, `features.ts`, `features/` | What a feature of the castle is, the list of them all, and one file for each ([Adding a feature](#adding-a-feature)) |
| `halfWall.ts`, `ceilings.ts`, `stairs.ts`, `roofs.ts` | The shapes |
| `greatVaults.ts`, `vaultBays.ts`, `undersides.ts` | The wide vaults under great arches and over high halls, and the stone under a tower on a tower; how their bays are laid out; and each cell's share of them |
| `chapel.ts` | Which room is the chapel (the one that the floor plan laid out as a long chapel, if it did, or else the longest tall destination room, falling back to smaller ones), which way is east in it, and where its altar, pews, pulpit, lectern, font and tomb stand, clear of routes, doors, fireplaces, window sills and the ways between its cells. A pulpit needs a room two storeys high, for its sounding board |
| `heads.ts` | Where a column's head meets the foot of the vault over it, for both (#303): the abacus under the lowest rib that starts on the column, a springer as wide as it up to the ribs' tops where they start, and a stilt as thick as the column under a rib that only passes over. The vault over it (`ceilings.vault`, told the reach by `dressCastle.reachAt`) lies level out to the abacus's rim and only rises from there, each rib, arch and web in its own direction, so the bundle is as wide as the abacus where it starts. It still starts at the middle beside an octagon (#82's shapes), on a light well (whose shaft is cut where the vault always was) against a wall under a vault a storey high (where furniture stands close by under it) and in a stairwell (where the star clock's shafts go up by the vault); along a wall the web lies level to the rim too |
| `compoundPier.ts`, `vaultRibs.ts` | Compound pillars in grand rooms (great halls, gate halls, the top room, any room over a storey high), each cell drawing its corner's share, with a shaft under each rib and arch; and the wide vaults' ribs along their creases and arches, springing from those shafts |
| `overChannel.ts` | The vaults and piers under all that stands over a river or a gorge |
| `pits.ts`, `cutOut.ts`, `lightWells.ts` | Where the castle goes down through the ground, the holes cut there, and the light wells ([UNDERGROUND.md](UNDERGROUND.md)) |
| `wells.ts`, `flights.ts` | Open stairwells: the plan's rooms joined into one space, and the flights, landings and balustrades in it |
| `walkways.ts` | Galleries, balconies, stairs up the walls of courts, and all stone balustrades ([WALKWAYS.md](WALKWAYS.md)) |
| `buttresses.ts` | Buttresses against the outside walls, and flying buttresses over walks, courts, bridges and low roofs ([BUTTRESSES.md](BUTTRESSES.md)) |
| `cloisters.ts` | The arches of cloisters, with a low wall and a slender column in each |
| `ruins.ts`, `plantPictures.ts` | Its age: broken wall-tops and towers, fallen stones, and the plants on its ledges |
| `furnish.ts` | Which furnishings stand and hang in which room, as plain data |
| `workRooms.ts` | Which rooms are the kitchen, the stable and the store rooms ([FURNITURE.md](FURNITURE.md)) |
| `floorOf.ts`, `slabs.ts` | What each room's floor is of. Half the destination rooms, and many chambers, mostly the larger, have **slab floors**: square flagstones 67 cm across with dark joints, all in one lattice through the castle, turned an eighth as its long walls are, and never under a carpet. A trap floor is played on them ([minigames/trap.md](minigames/trap.md)) |
| `chambers.ts`, `footprint.ts` | What each chamber is for, and where its furniture stands, measured on its floor ([FURNITURE.md](FURNITURE.md)) |
| `lanes.ts` | The floor of each room that is kept clear to walk on: before its doorways, between them, and through its necks ([FURNITURE.md](FURNITURE.md)) |
| `doors.ts` | Its doors, gates and portcullises, open and closed, as plain data ([DOORS.md](DOORS.md)) |
| `entrances.ts`, `entranceStone.ts` | What stands before each gate, as plain data, and its stone: gatehouses, drawbridges, barbicans, and porches with their steps ([ENTRANCES.md](ENTRANCES.md)) |
| `approach.ts` | The road up to the front gate, over the land as it lies, from the nearest wood |
| `grounds.ts` | The lawns and garden plots on the flat land round the castle ([GROUNDS.md](GROUNDS.md)) |
| `planting.ts`, `maze.ts`, `plantingView.ts` | What is planted in those plots ([PLANTING.md](PLANTING.md)) |
| `weathering.ts`, `outerWalls.ts`, `rainStreaks.ts`, `wallPlants.ts`, `onWallsView.ts` | Weathered stone, and ivy, wisteria and roses on the walls ([WEATHERING.md](WEATHERING.md)) |
| `grilles.ts` | Closed gates and portcullises between two spaces, seen through from both sides ([DOORS.md](DOORS.md)) |
| `sleepers.ts` | Whoever of the house is asleep by day, and their drawn curtains ([ASLEEP.md](ASLEEP.md)) |
| `railings.ts` | Iron railings and tall gates outside: forecourts, round courts and across them ([RAILINGS.md](RAILINGS.md)) |
| `models.ts`, `furnishingsView.ts` | Those furnishings made from `src/props/` and taken apart into plain data, and their drawing |
| `meshData.ts` | Collects the faces as plain arrays, by material |
| `daylight.ts` | Works out how much soft light reaches each corner of each room |
| `skyShade.ts` | How much of the sky's light reaches each corner of the outside |
| `lamps.ts`, `lampsView.ts` | Where the candles, torches and fires are, and their drawing |
| `copies.ts` | Many copies of one shape drawn at once, each in its own room's light, and all flames |
| `glassTiles.ts`, `glassSheet.ts` | Which stained glass is in which window, and its pictures |
| `castleLight.ts` | The shader that lights the stone |
| `carriedLight.ts` | The player's own light, stronger in a heist |
| `shafts.ts` | Light shafts from the windows near the player |
| `cloths.ts`, `clothsView.ts` | Its flags, pennants and banners, and their drawing ([FLAGS.md](FLAGS.md)) |
| `sight.ts` | Which rooms can be seen from a place |
| `ground.ts` | Turns the land so that the front gate faces the easiest way up, levels it under the walls and before each gate, cuts the moat, and shapes it to the road |
| `land.ts`, `landView.ts` | The ground in as few triangles as look right from where the player is, and the trees |
| `garden.ts`, `gardenStone.ts` | What stands in the courts and before the gates, and its shapes ([GARDENS.md](GARDENS.md)) |
| `paving.ts` | Which ground in the open is paved |
| `litProps.ts` | The light on each door, railing and furnishing |
| `grass.ts`, `grassView.ts` | Where blades of grass stand round the player, and the drawing of them and of the turf |
| `createCastle.ts` | All of that together, with the player's level and starting place |
| `tasks.ts`, `worker.ts`, `workshop.ts`, `packed.ts` | The slow parts as tasks with plain data in and out, and the threads that do them |
| `diagnostic.ts` | What `?debug` in the address shows |
| `blueprint.ts`, `blueprintView.ts` | The plan as lines in the order they are drawn, and the drawing of them |
| `chooser.ts`, `address.ts` | The form for the recipe, and the page's address |
| `castleView.ts`, `castleMaterials.ts` | The drawing |

It reads the floor plan only through what `FloorPlan` promises.

## Adding a feature

A feature is one thing that a castle has, such as its doors, its lamps or its garden. To add one:

1. **Its files.** Put what it is and where it goes in `src/castle/<name>.ts`, as plain data, and its shapes and pictures in `src/props/` and `src/materials/`, as for any other piece.
2. **`src/castle/features/<name>.ts`**, which says how the castle uses it. Fill in only the parts it needs (`src/castle/feature.ts` has them all):

   | Part | Where it runs | What it gives |
   |---|---|---|
   | `vaults` | the stone's thread, before the walls | the undersides of what it carries over open space |
   | `make` | the stone's thread, once the walls stand | its plain data, and any stone, through `outsideAt(place)`, `inRoom(room)` or `addOutside(name, maker)` |
   | `props` | the stone's thread | many copies of a few models. They are lit, solid and drawn with no more work |
   | `lights` | the stone's thread and the page | its lamps |
   | `meshes` | the stone's thread | what its `view` draws outside by itself, to be shaded as the stone is |
   | `solids` | the stone's thread | what else the player meets of it, besides its stone and its props |
   | `land` | the land's thread | cells to make level, its data once the land is laid, stone in the open, what is only seen there, and what is solid |
   | `paint` | another thread | one picture for the castle's seed |
   | `view` | the page | what to draw, what to do when the player sees something else, and what moves |

3. **One line in `src/castle/features.ts`**, at its place in the order they are made: it can read what those before it made, as `made.lamps`.

```ts
// src/castle/features/beehives.ts
declare module '../feature' {
  interface Made { beehives: Beehives }
}

export const beehives = feature({
  name: 'beehives',
  make: ({ storeys, chance, made: { garden } }) => placeBeehives(storeys, chance, garden),
  props: (own) => own,
});
```

`declare module` gives what it makes its type: the castle then has it as `dressed.beehives`, for tests and for its own `view`. What `make` gives goes from one thread to another, so it is plain data. A model that is a new kind of prop also goes in `furnish.ts` (its kind) and `models.ts` (how it is made).

These parts are not features, and stay in files of their own:

- **Walls, floors, roofs, windows and the plants on ledges** (`dressCastle.ts`): each is cut to fit the others, cell by cell.
- **The shape of the land** (`ground.ts`): the moat, the road's bed and the level ground change the same heights, and each depends on the others. A feature can ask for level ground with `land.level`.
- **The land, its lawns and grass, the glass and the light through it** (`castleView.ts`): they are drawn for the whole castle at once.
- **Closed gates between two spaces** (`grilles.ts`) and **ways that lead nowhere**: they decide what the walls are, so they are chosen first.

## Rules it follows

- **Half a wall to each cell** (Ed's ruling A3). Each cell draws its own half, 0.12 thick, of every wall round it. Open air has cells too, and they draw the outer halves. So the same code makes the inside and the outside, and every wall is 0.24 (48 cm) thick.
- **A pier at every corner where walls meet.** It covers the walls' ends, and carries the vault's ribs. Where a wall just runs straight on there is none, unless it carries a rib.
- **One agreed arch for each shared edge.** Its size comes only from the edge's length and what kind of way it is (`wayThrough` in `measures.ts`), so both halves always match. Vaults that are open to each other meet along the same arch.
- **Beside an octagon**, a cell has one side pushed in and a corner of 45°. Its vault is the plain square one, cut short there, and an arcade next to such a corner is narrower. The octagon's side is then split between two such cells. Over each half that is open to it, the octagon's arch and the cell's own rib cross, with stone between them, and a rib along the arch goes only as far as that. A wall that ends half way along the side goes right up into the octagon's vault, and a solid block stands under the foot of the cell's rib there.
- **The top room is two floors high.** Nothing stands over it. Roofs beside it stay low, so it has windows all round.
- **Towers:** an octagon that stands out from what is beside it rises a bare storey or two over the roofs, to a battlement and a spire. Tower and turret roofs flare at the foot, as in the Holyrood painting.
- **Roofs** rise from every free edge of a stretch of roof, up to 1.8, and so make their own hips and valleys.
- **What has nothing under it**, a bridge or an overhanging room, stands on round arches and on piers down to the first thing that can carry them.

- **Every gate** of a castle that is symmetric about its middle can be walked in by, with paving, two torches (or lanterns) and great doors standing open ([DOORS.md](DOORS.md)), through a gatehouse or up the steps of a porch ([ENTRANCES.md](ENTRANCES.md)).
- **An irregular wall** follows the edge of the very site it stands on, so there the land is made before the plan.

## Grand architecture

Everything the floor plan's grand dials ask for is drawn. The page's own recipe has two great arches, an open stairwell, two great towers and large rooms, magic 2, and routes that go down a floor once, where its symmetry and wall leave space for them; and some walkways at height and a cloister ([WALKWAYS.md](WALKWAYS.md)), and some buttresses, with flying ones to walk under ([BUTTRESSES.md](BUTTRESSES.md)). Below the ground it has one floor, of crypts and cellars, with halls half sunk and light wells ([UNDERGROUND.md](UNDERGROUND.md)).

- **Great arches.** The block of rooms stands on vaults from pier to pier, with arches on all four sides that meet in creases. Each bay is at most 3 cells (10 m) long, and its piers stand where the plan says: on the ground, or on the roof of what is below. Half piers stand against the walls at its ends. The vaults spring at least 2.4 m over the ground, so one can walk under them.
- **A vault is a height for every place in plan,** made of flat facets, and each cell takes its own share of it (`undersideOf`). So it fits any shape of cells, octagons and all, and neighbours always meet.
- **High halls** of castles with large or grand rooms (two floors high or more, and 9 cells or more) have the same wide vaults and no columns, but for piers where they are over 3 cells broad both ways. Their windows are cut to fit under the arches, and their chandeliers hang low on long chains. Halls in other castles keep their columns.
- **Open stairwells** are one room from floor to vault, however many the plan has (`withOpenWells`). Each storey's flight goes up along two walls with a level corner between. Balustrades run along the open sides, four slim columns stand round the middle, and one chandelier hangs down it.
- **Magic.** Arches stand on nothing at their middles; a stairwell in a court has the same flights with nothing round them; and the stone under a tower on a tower spreads from its stem like a mushroom.

## Over a river or a gorge

One castle in eight stands across a river and one in eight across a gorge, by its seed, where neither the address nor the form names a site (`settle` in `wish.ts`; Ed, 2026-12-26: one in four). The rest stand in a valley, as does any whose recipe has no way for water through it. What the seed chooses for a castle across water is a symmetry and a wall that can stand there.

With the site `river` or `gorge` the plan has a channel through its middle ([FLOORPLAN.md](FLOORPLAN.md)), and the land has the water.

- **The castle is turned** so that the two lie along each other. That leaves two ways round, and the front gate takes the bank with the easier way up.
- **The land in the channel is left as it was.** Only the ground to either side is levelled.
- **Everything over the channel stands on vaults** like a great arch's, from the banks to one row of piers in midstream. They stand in the river, or on the bed of the gorge 18 m down. The plan says where the piers of the great bridges stand. A corridor's narrow bridge gets piers here too, though the plan has none for it.
- **Nobody falls in.** Courts end at a parapet along the water. Outside, deep water and a gorge's cliffs are out of bounds. Inside the castle there are no such bounds, for its own walls and floors are enough, also where a lake reaches in under it.
- **Shade:** the sky's light reaches down into the channel, and gets less the deeper it goes.

## Furnishings

Each room has a use, by its kind and by chance: a feast, a library, a solar, a gallery, a guard hall, a kitchen, a stable, a store room, or nothing much. That decides its tables, carpets, bookshelves, tapestries, paintings, banners, chair or desk, all from `src/props/` (docs/FURNISHINGS.md), its shields, weapons and armour ([ARMS.md](ARMS.md)), and the furniture of its chambers, which are bedchambers, studies, bath rooms and more ([FURNITURE.md](FURNITURE.md)).

- **Nothing solid stands on a route,** or in a cell with a way through one of its sides. There is room to pass between a table and the piers beside it, for which a table is met as a block a little narrower than its benches.
- **What is on a wall** keeps clear of its piers, and of the next wall where that leans in over a sharp corner.
- **Pieces that are the same are one model,** made once and drawn together. A castle has about 1,000 pieces of some 45 models. They come in a moment after the castle does, while the player is still outside.
- **What is small on a table** is drawn only within 5 units, on at most two tables of a size.
- Table candles have flames, but the room's own lamps give the light.

## Spiral stairs

A spiral stair is the castle's tightest room, and was the darkest (#213). Now there is something in sight from every step going up, on the wall before it or the next wall up the turn, a light in every turn, and no two turns of a castle are alike, so that one knows which stair one is on (`test/spiralStairs.test.ts`).

- **Windows** climb with the steps: on an outside wall, by chance on half of the turn's floors, each with its sill a little over the step before it. They have no glass, to see out of; they let in more of the sky than glass would, which brightens the steps before them, and the sun's shafts do not come through them (`shafts.ts`).
- **About two walls in three** have something, and no more: every window, and of the other walls as few as leave something in sight from every step (`choosePeeps` in `dressCastle.ts`). Of those an **opening** where there can be one and the last was not one, else a **niche**, and every turn has a niche.
- **Openings** (`Peep`) are slits into the room beside, too narrow for anybody, which the sightlines see through as the game does (`sightlinesOf` in `sight.ts`). A room seen through one always has a lamp: a torch on the wall across from it, or one hung over its middle where it has no wall to spare (`lamps.ts`).
- **What stands in a niche** differs (`src/nicheFitting.ts`, made in `src/props/nicheThings.ts`): a candle or an oil lamp, which light the steps before them, a small carved head, a jug or the house's shield. No two in a row up a stair are alike; the shield is in at most one of four, and only where it hangs no higher than arms do; every turn has a light, and of any three niches one at least. Past three lights in a stair only a turn that has none gets one, for a room is lit by its first six lamps.
- A niche's back is a little short of the wall's middle, so that what the room behind has in its own half of the wall, such as the foot of a vault, never shows in it.
- Where a wall's feature would not fit under the floor above, it goes on the same wall a storey up, where the turn has climbed to it.
- **The runner** up every turn is in the house's livery: a plain field in its first colour, a gold border down both edges, and its beast small and whole on every seventh tread, upright to whoever comes up (`src/props/stairRunner.ts`, `src/materials/stairRunner.ts`). It is laid by length and never stretched, and stairs of one shape share one.

## The kitchen's chimney

A castle whose chimney smokes is a castle with somebody in it. Over the hearth of a castle's kitchen a tall stack of its white stone, with two pots, comes out of the roof (`src/castle/chimneys.ts`): its flue is taken to go up in the hearth's own wall. Where a bridge or a court is in the way it leans aside in its first storey, and goes up through the bay beside. It keeps clear of the spires and of the ropeway's windows. Each of the campaign's castles has one.

Its smoke is one draw (`chimneySmoke.ts`), worked out on the graphics chip from the time: it rises, spreads and goes with the wind that the flags have, darker than a bright sky and paler than a dark one. Where a machine is on the hearth, it smokes as that flue draws ([MACHINES.md](MACHINES.md)).

## Age

Ed asked for a castle that is "not (entirely) ruined". So age is an accent, and only outside: about one tower in eight has lost its spire and stands open and jagged, with its stones on the ground below; one free wall-top in fourteen is broken; grass, shrubs and flowers grow on some ledges and along the foot of the walls, and ivy hangs or climbs here and there ([WEATHERING.md](WEATHERING.md)). The tower over the crown is always whole. Plants can be walked through.

## Grass

Ed asked for "grass texture for surrounds" with a "cheap 3D effect if you think it looks good".

- **Turf** is the material *Meadow grass* (`src/materials/grass.ts`), rough grass seen from above, kept from looking repeated as the stone is ([TEXTURES.md](TEXTURES.md)). It lies wherever the land has grass: each point of the ground carries its shares of dry, plain and lush grass (`grasses` in `groundCover`), and turf fades out into rock, sand, scrub and snow with them. It is not looked up where a pixel covers a whole tuft, about 20 units off, for there it is all one colour.
- **The season** changes those three grasses' colours (`src/render/grassColours.ts`): fresh green, the land's own green, straw, and a dull grey green. The hills beyond the map follow, and so, a little, do the plants on the ledges. Snow lies above the land's snow line, in every season, as before.
- **Blades** stand within 5 units of the player, 4 on a phone, in tufts of four. They are plain triangles with no picture, all drawn at once, in the colour of the ground at their feet. With distance there are fewer, and they sink into the ground, so none is seen to come or go. They bend in the sky's wind, the same way as the flags. None stands on paving, indoors, in water or against a wall. They are worked out one square of ground at a time, and always the same.

## Snow

In winter snow lies on all that faces up under the open sky: the land, the trees, the roofs, battlements and ledges, the courts, the garden and its well (`src/castle/snow.ts`; `hasSnow` of a sky, `src/sky/sky.ts`: in winter, unless it rains).

- **It is put on as a thing is drawn,** over whatever that is made of, just before the light falls on it. Every corner of the castle's stone knows already how much of the sky gets to it, and which way it faces, so nothing is painted or built for it, and a castle is the same castle in the snow. In every other season it costs one comparison.
- **None** under a roof or an arch, on the face of a wall, on water, on cloth that hangs, or on bare earth and sand by the water. On the mountains it is on the ledges, from 3 units over the castle's own ground, for a river's bed is rock too. The blades of grass are not drawn.
- **Not yet:** none falls, in Owlscar either, though its weather is snow; steps in it sound as on grass; nobody leaves a track.

## Light

Ed asked for a dim castle, helped by candles, where "daylight through stained glass is the brightest light". Everything that lights a stone is one of these.

- **The sky's soft light** comes in by the windows and the ways out, and spills on from room to room. How much gets to each corner of each face is worked out when the castle is made.
- **The sun or moon** shines in through the windows by the scene's one shadow map: the glass throws no shadow. What it lights takes the glass's colours from a second map, drawn once from where the sun is, with only the glass in it. So coloured light falls on floors, walls, columns and stairs in every room, for one more look-up in a picture.
- **Lamps**: chandeliers in halls, torches in corridors and on stairs, candelabra in corners, and fireplaces. About half the rooms have one, and every chamber that a route goes through, by the way: torches on the walls nearest to it. Each doorway that a way goes through has a lamp within 5 m where a wall near it is free for a torch (but for lit rooms that a heist asked for, kitchens and stables, which want their walls), for nobody is to look for the way on in the dark; the rest of a room keeps its dark corners. Each stone is lit by the lamps of its own room only, at most 6, worked out for each pixel. They are looked up by the room's number, which each corner carries, so 100 lamps cost no more than 6, and none shines through a wall.
- **Lanterns** show the castle's own stone by night: iron ones on brackets, either side of the front gate (on a gatehouse's towers, on a porch's corner buttresses, or over a plain gate's doors), beside the window that a heist's climber comes in by, and by the vine nearest Foxhall's gate. Their light is only 60 cm out from the wall, so it falls along the stone, and is gone after 14 m. At most 8 lamps (`MOST_LAMPS_OUTSIDE`) light what is in the open, for each of them is worked out for every pixel there: where two torches at every other gate would be too many, those gates have one each.
- **The player's own light** (Ed: "The player should cast a little light in front of them") is a candle's, held low and ahead, that turns with the view and flickers like the others. It reaches 6 m, and a quarter as strongly behind. Each spot takes less of it the more light it has already, so it matters in the dark and hardly shows by day, in lit halls or on the colours under stained glass. It lights everything that Three.js lights, the land and the grass too, and costs one more small sum for each pixel within its reach.
- **Shafts** come from the nearest 6 windows that the light shines through, 3 on a phone, by `src/lighting/` with its pools left out.
- **Eyes** get used to the dark: indoors, light from outside counts for more under a dim sky, so that moonlight shows.
- **Outside, the sky's light is not even.** Each corner gets the share of the sky it can see, worked out when the castle is made: less at the foot of a wall, in a corner, under a ledge or an arch, low down, and in a narrow court. The faces are divided near the foot and the ledge for that to show.
- **Under cloud the light still has a side:** a wall that faces the sun or moon gets up to 36% more than one side on to it, and one that faces away that much less. Under a clear sky it is 16%.
- **The stone stands in its land:** under a covered sky a wall of the palest stone is held to 72% of the brightness of the sky behind it, or white stone would glow. Under a clear sky nothing is held back.
- **From outside**, the glass is dark by day, and by night the candles show through it.

**The glass** is the glazing and branching tracery of `src/props/` (docs/FURNISHINGS.md, *Stained glass*). A castle has three of its designs, one of each tier: its richest in the great hall, the top room and the destination rooms, its middle one in chambers, tower rooms and the gate hall, and its plainest in passages and stairs (`GLASS_TIER` in `glassTiles.ts`). All its pictures are on one sheet, so all its windows are one material.

## Speed

- **Other threads** do the slow work, four of them (`workshop.ts`). Everything waits for the stone, so its thread makes the plan and the stone and nothing else. The second paints textures; the third the glass, then textures; the fourth grows the land, paints what the features `paint` (the flags), lays the land and works out how the player meets the stone. The land is grown before there is a plan, and the plan is made once and handed on.
- **Memory**, which is what an iPhone closes a page for (#267). A thread is let go, with all it holds, as soon as nothing more is asked of it: the stone's when the stone is handed over, the others once the castle is furnished; another castle starts them again. How the player meets the castle keeps each place once however many faces meet there (`mergeSolids`), the crew's faces are worked out from their files' short lists and shared by all who are drawn from one file, and the shadow map has no picture in colour beside it. What the page still holds twice, once for itself and once for the graphics chip, it needs: Three.js draws from it again when the graphics have been taken away.
- **The furnishings** are asked for once the castle is shown: started sooner, they take the few cores a phone has from the castle itself. Three threads make them, sorted so that no picture is painted twice.
- **The painting is quick but plain at heart:** `brushwork`, `noiseField` and `normalMap` must give the very numbers of their plain versions, kept in `test/helpers/plainPainting.ts`, or every texture would change.
- **`?debug`** says how long each stage and each thread's task took.
- **The castle is made ready to draw** a piece at a time, and lets a picture in between two pieces only once it has worked for 40 ms since the last (`pause` in `castleView.ts`). It used to after each of its 52 features, and each let the tavern's picture in, which on a slow phone takes a long while: at a quarter speed Mousehold's *putting it together* took 20 s, and now takes 7, and from *Let's go* to the climb the seven castles of the campaign went from 43 s to 26 s on average. The table's pictures come half as often meanwhile (#267).
- **The ground** is halved into smaller triangles only where its height, colour or slope would look wrong from where the player stands: about 50,000 triangles in place of 204,800, laid again every 6 units. Neighbouring triangles always agree on whether to halve the side they share, so there are no gaps.
- **Rock's grain** on the ground, which is slow noise, is worked out only where the ground is bare and near enough to show it.
- **Trees** more than 22 units off are four-sided cones.
- Only the rooms in sight are drawn. `sight.ts` looks out from the player's cell through each way in turn, between its two sides and between its foot and its top, whichever way the head is turned. The outside and the land are drawn only when a way out is in front of the player. A closed gate or portcullis counts as a way here: what is behind its bars is drawn. The windows are not seen through.
- What the castle's own walls hide outside is left out too: patches of its stone, the ground, trees, water and hills, and doors with the rooms behind them. `outlook.ts` sends level rays from the eye over the plan, 2,048 to a full turn, the way the player faces and a little to each side, in the open or out through the ways, and keeps for each how high the solid stone it has passed hides what is behind. What stands outside knows from its thread how low and high it is in each square of the plan (`extents.ts`). It errs one way only: something hidden may be drawn, but nothing in sight is left out. It is worked out again after every 12 cm of the way, or a turn of 6°. Whoever adds stone outside with `outsideAt` or `addOutside` gets this for nothing. `test/outlook.test.ts` checks it against looks that really meet the stone.
- Of the furniture, doors, railings, garden pieces, planted plots, plants on the walls and lamps, only those are drawn that can be seen through the ways into their room, or past the castle outside, and that are in front of the player or a little to either side. A picture in which all of this is worked out again takes about 3 ms of the page's time on the build machine, against 1 ms for any other. The nearest lamps and tables are still the ones drawn in full, whichever way the player looks.
- All the stone, glass and iron of one material is one draw, indoors and out (`stoneView.ts`). Its corners lie in one array, put together on the stone's thread (`shareCorners`), and each room's part and each patch of 3.6 units outside is a stretch of one list of corners. `batch.ts` draws just the stretches in sight, the nearest first, without sending anything new to the graphics chip. The ground, the water, the hills and the dark doors are drawn in the same way.
- The sky's light in the rooms is worked out once, for each corner of each face, so that it costs nothing to draw.
- Shadows are drawn once for each castle, and once more if a phone has taken the graphics away and given them back (`drawSunlight`; `node test/browser/graphicsLost.ts`). A feature that chooses its own corners to draw says how all of it is drawn, by `showAll`.
- Lamps of one kind are drawn all at once: the nearest 3 in full, and the rest in a far simpler shape.
- While the player stands still, only 24 pictures a second are drawn, for the flames, the cloths, the grass, the water and the dust.
- If pictures come slowly, they are drawn with fewer pixels, as on `walk.html`.

## When something goes wrong

A phone has no console, so the page says it itself.

- **A castle that cannot be made** is told with the reason, also when a thread cannot start, dies, or hands over something that cannot be read. The next castle gets a new thread in place of the failed one. After 30 seconds the page says what it still waits for.
- **After that**, a notice over the view tells of a picture that cannot be drawn, of graphics that the browser has taken away, and, for 10 seconds, of furnishings that cannot be made. One failed picture does not stop the walk.
- **`?debug` in the address** (`&debug` after other things) shows a panel in the top-left corner: how far the making has got, the first errors, where the player is, what the move stick does and what the walk is told, the graphics chip, and the browser. It is made to be screenshot.
- **Copy debug info**, in the cog, copies all of that as text to paste, with the version, the address and the castle, the sky, the last walk (and whether it got anywhere), the last touches, the sensitivities, and which kept version the page is ([OFFLINE.md](OFFLINE.md)). Where the browser will not copy, the text is shown to be copied by hand. Nothing is sent anywhere.
- **`node test/browser/iphone.ts [folder for screenshots, or -] [swipes]`** checks this in a real Chromium that imitates what is known of an iPhone. It takes three to five minutes (`swipes` tries only looking round, and `sideways` only the page drawn sideways), and GitHub runs only `iphone.ts - heist`, the heist's words. Run it all after a change to the controls or to these messages.

## Known limits

- On the build machine, which has four processor cores and draws without a graphics chip, the first castle of a visit takes about 3.5 s to make, and the next ones about 2 s. The blueprint is drawn meanwhile, and the page stands still only for about a second at the very end, when the graphics chip is given the new castle.
- Fireplaces have no chimneys, but for the kitchen's.
- The furnishings and the doors throw no shadows.
- Lamps throw no shadows. Nor does the player's own light, so a little of it can fall on a floor beyond a wall.
- Blades of grass throw no shadows, and the player walks through them. When it snows, none lies on the grass below the snow line.
- Light through two windows in a row takes the colours of the first only.
- What stands on arches, such as a bridge or what is over a river or a gorge, hides nothing outside, though much of it could.
- Doors in the open that are more than 18 units off, or on another side, show a plain dimness inside.
