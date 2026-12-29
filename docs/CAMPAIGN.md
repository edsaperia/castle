# The campaign

Seven castles on a road, from small to large. Winning one opens the next, and the better the loot the more stars (Ed, 2026-12-27, [#161](https://github.com/edsaperia/castle/issues/161)). It is what https://edsaperia.github.io/castle/ opens on, and the heist's own site. The code is `src/campaign/`.

## What the player sees

1. **The map** (`map.html`): a map as in the front of an old fantasy book, in pen and thin washes on parchment (Ed, 2026-12-27: "like a classic fantasy map, not a blueprint"). All of it is drawn from the first visit, for the crew are not exploring (Ed, 2026-12-29): the whole land, the road, and every castle and tavern, in plain ink. Colour, names and arms come with the road. The castles that are open are links with a name, their house's arms and their stars. By each is its own tavern, with its windows lit, each nicer than the last. The next to try has its name in red, and light all round its tavern. One further on has a *?* in its shield, and no name, no stars and no rumour (Ed: "Please remove the rumours"): nothing says whose it is, neither its flag nor the small thing by it, nor what is read out, so that Foxhall is found out last. Wherever a friend is still locked up they can be seen behind bars. The crew stand as pawns on the road, at the tavern of the furthest castle open. A castle that is not open answers a press too: *"Our bat is in there somewhere. Mousehold first."*, or *"Not yet. Mousehold first."* (`farWords`).
2. **A press on a castle** goes to its tavern (one that is won first shows its card: its stars, what the next would take, and the way there; a press anywhere beside the card only closes it), where the castle is made behind the table as always. There is nothing to choose but the controls: the castle has its own hour, weather and hardness. *‹ Back to the map* is by the plan, with an arrow back and not the one of a card that opens.
3. **Home** from the heist, the stars come first, then what the next star would take. If the castle opened another, *On to Belfry Crag* leads to the map, where whoever was freed joins and the pawns walk on along the road, some three seconds, and the colour goes with them to the next castle. A press on the map has them there at once, and with `prefers-reduced-motion` they are there from the start.
4. **Every try is another castle** of the same kind: *Once more*, *Try again: another castle* and the cog's *New castle* all take a new seed, and *Start again* is not there.
5. ***Free play*** is any castle by its seed, with every choice at the table, and nothing is kept of it. It and *Only walk* are small slips in the map's corner, smaller than the castle to play next.
6. **Leaving in the middle:** the cog's *Back to the map* and *New castle* ask first (`leaveAsk.ts`) while a heist is under way (*The heist is not over. Leave now, and nothing is kept of it.*, with *Stay* and *Leave the heist*), for free play too. Before the clock starts, and once it is over, they act at once. *Start again*, which is the same castle again, never asks.

## The castles

`castles.ts` is the one list. The map, the addresses and the castle's page all follow it, so a new name, order or size is one line.

| | Castle | House (`house`) | Where | Across | Who plays | Rounds | How hard | Frees | Guards |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Mousehold | mice (`crumb`) | a meadow in a wood | 56 m | Fox | 2 | Easy | Mouse | 0 |
| 2 | Belfry Crag | bats (`dangle`) | a crag | 64 m | + Mouse | 2 | Easy | Bat | 1 |
| 3 | Houndsmoor | hounds (`drool`) | an open moor | 72 m | + Bat | 2 | Usual | Dog | 1 |
| 4 | Goosemere | geese (`honk`) | its own water | 88 m | all four | 3 | Usual | | 1 |
| 5 | Bearbridge | bears (`scratch`) | across a river | 96 m | all four | 3 | Usual | | 2 |
| 6 | Owlscar | owls (`hoot`) | across a gorge, in falling snow | 96 m | all four | 3 | Hard | | 2 |
| 7 | Foxhall | foxes (`swank`) | a crag, two rings of wall | 112 m | all four | 3 | Hard | | 3 |

- **Guards** is `watches`: the most scenes past the guards that a heist has there, in its later rounds first. A guard's round needs space, so every castle has large rooms, Mousehold too since its walks were made short, for ways that go through rooms and not along corridors: with usual ones, Belfry Crag, Houndsmoor and Goosemere had one in 1, 0 and 5 castles of 12, and with large ones in 13, 14 and 16 of 16.
- **What the house can afford** (`means`) grows along the road, from poor to richest, so that the treasure is worth more than what stands about the place ([FURNISHINGS.md](FURNISHINGS.md), *A house's means*).
- **Our mouse is at home at Mousehold**, shut in her own room (`keptIn: 'own room'`); the friends of the next two castles are in a dungeon.
- **A machine** (`machine`): Mousehold has a great spit, Belfry Crag a clock, and Owlscar a lift with a star clock at its head ([MACHINES.md](MACHINES.md)).
- **A vault** (`strongroom`): Owlscar's opens as its star clock strikes twelve, and its heist ends there ([STRONGROOM.md](STRONGROOM.md)).
- **The grand feature** (`grandFeature`) is what each is remembered by, and its heist goes through it ([CRITICAL_ROUTE.md](CRITICAL_ROUTE.md#grand-features)): Mousehold's kitchen, Belfry Crag's bell tower, Houndsmoor's hall, Goosemere's cloister, Bearbridge's hall over the river, and the open stairwells of Owlscar and Foxhall.
- **Green ground** (`ground: 'green'`): away from the crags and the winter, no castle stands in snow. Where its land is high, the snow line is higher.
- **The house** is in the recipe: its arms are on the castle's flags, banners and shields, and on the map (`arms.ts`), and its animals are its guards ([GUARDS.md](GUARDS.md)).
- **Who plays** follows from the paths to the top room (`heistRecipe`).
- **The ids** (`mousehold`) are what players' stars are kept by. Never use one again for another castle. Where one has to change, put the old one in the castle's `was`: its stars and its addresses go on, as Bearbridge's do from `peacock-bridge`. Its tavern is by the new id (`NEAR` in `src/tavern/tables.ts`).
- **Where they stand** on the map is by their order, in `SPOTS` (`drawMap.ts`), and each has a drawing of its own, by its id: `castlePictures.ts`, with the small thing to find by it (Mousehold's haystack is a wedge of cheese), and `tavernPictures.ts`. The castles are castles and nothing but, each plainly larger than the last (Ed, 2026-12-27: "They should just look like progressively larger castles"), and the crest says whose each is, its stone has a tint of its own (`STONES`, by its roofs' `ROOFS`), and the eye goes to its one grand feature (#213); how wide and high each may be is `wideOf` and `tall`. Both are made from `shapes.ts`, with the map's pen (`pen.ts`, strokes with a nib's thick and thin). They follow the recipes by eye, not by rule, so a castle that is made larger or moved to other land wants its drawing looked at. A new castle needs a drawing of each: `test/mapPictures.test.ts` says so. The road finds its own way from one tavern to the next (`roadPoints`), and the woods keep clear of all of it. The land itself (mountains, woods, coast, river, names, milestones) is `land.ts`; what is in it belongs to the castle nearest, and has its colour and its name with it (`inked`). What is in plain ink has the class `is-plain`, and `map.css` says how that looks; on the walk each thing has `data-at`, how much of the road is behind the crew as its colour comes. What tells whose a castle is, in its own drawing, goes in a `tell`.
- **The sheet** is a picture, `parchment.webp`, made by `art/map/parchment.py`, and the lettering is IM Fell English (`fell-italic.woff2`, cut down to plain English letters, figures and stops, so an accented name needs it made again; its licence, `fell-licence.txt`, is beside it). Both are kept offline with the rest of the site.
- **All but Foxhall ask for `climbingTower`**, a tower outside their wall for the fox to climb, to an open window ([FLOORPLAN.md](FLOORPLAN.md#the-climbing-tower-climbingtowerts)). Foxhall has such a window by itself; with two rings of walls no tower has a place.
- **Every recipe asks for `loot: 'everyRound'`**, so that no round is without something to take, and for a `hoard` by its own id: its own loot ([heist/prizes.md](heist/prizes.md)).

### Why each is empty

Every castle has one reason for being mostly empty, and it is the countdown's reason too: they wake, or they come home (`atHome.ts`; [#429](https://github.com/edsaperia/castle/issues/429)). Fox says it last in the briefing: *"They're all out hunting, until the horns come home."* What ends it is heard on its way, nearer each time: at half and at a quarter of what the scene began with (`shareBetween`, `countdown.ts`; only in a scene that begins with at least 160 seconds on the clock), and then at half a minute left and at ten seconds, when whoever is asleep in the castle stirs (`stirAll`, `src/guards/live.ts`); a castle can have a word shown at half a minute as well (`soon`), as *One of them is turning over.* or *That's their horn.*; and as the time runs out it is the word over the picture, in place of *Blown!*, and what is heard for as long as they run. A castle of free play has no such reason, and has *Blown!* and the bell.

| Castle | Where they are, and until when | The word | Heard |
|---|---|---|---|
| Mousehold | in bed, until the kitchen gets up to bake | *They're up!* | pans |
| Belfry Crag | asleep, until the bell at dusk | *The bell!* | its own great bell |
| Houndsmoor | out hunting, until the horns come home | *The horns!* | a hunting horn |
| Goosemere | out on the lake, until breakfast | *They're back!* | geese |
| Bearbridge | asleep until spring, or until one of them turns over | *They're awake!* | a bear |
| Owlscar | asleep, until the sun goes down | *Sundown!* | owls |
| Foxhall | at the ball, until midnight | *Midnight!* | the bell |

Each reason has its hour (`at` in `atHome.ts`): by day in Belfry Crag, Houndsmoor and Owlscar, in winter in Bearbridge. While a castle is at another hour (`castles.ts`), nothing is said of it there, and it is *Blown!* and the bell, as in any castle; so a castle whose hour is changed has its reason with it.

## Winning, and stars

All of it is `verdictOn` in `verdict.ts`, from what the plan set out for and how the heist ended.

| | |
|---|---|
| not won | the plan was blown, somebody was left behind, or the friend locked up there is not free (`story.freed`) |
| ★ won | everybody is home, however early they left, even with nothing |
| ★★ | and something is out from deeper than the first round |
| ★★★ | and everything is: every thing in its rooms, and the great prize |

**Where the game is learnt** (`isLearnt`, Mousehold; #161): its clock gives twice as much for each scene the first time (`LEARNING.first`), and half as much again after each try there that was blown (`eachBlown`), up to three (`mostBlown`): 2, 3, 4.5, 6.75 times the times of its hardness. A win takes none of it away, for it is never less for having been good. The record keeps each castle's blown tries (`blownIn`, `blew`), counted once for each plan. Two fresh players made seven tries at it, and nobody took anything. **Till it is won once, it is the same Mousehold** (`seedOf`, X238): its retry keeps the last try's seed, and so the same castle and plan, so that what was learnt helps; the button at home says *Try Mousehold again*. The other castles are new each time. **A castle whose last try came home blown is tried again from inside**, from the map as from the table (`wasBlown`; [TAVERN.md](TAVERN.md)): the record keeps each castle's last try, its seed and whether it was blown (`lastAt`, `tried`). The blown screen says *"Not this time. Get out before the time runs out, with anything at all, and it's ours."*, for *"Leave while there is time, and the castle is won"* read to two players as won.

There is no sum in it, for no thing has a number ([heist/prizes.md](heist/prizes.md)). **The stars are the map's, and nowhere else** (Ed, 2026-12-28: "And the stars aren't diegetic; just UI on the map"): nobody in the story speaks of them, and home shows none. Coming back to the map from a castle won, its new stars land there (`?from=mousehold&had=1`). Pressed, a castle that has been won opens a card (`#card` in `mapPage.ts`) with its stars, what the next would take (`NEXT_STAR`), and the way to its tavern; one that has not goes straight there.

## What is kept

One entry in the browser's own storage, `castle campaign`: `{ "version": 1, "stars": { "mousehold": 2 } }`. Nothing is sent anywhere. Which castles are open, who is in the crew and where they stand are worked out from it each time (`record.ts`).

- **Another version of the game** may have other castles. A star of a castle not known here is left as it is, and so is anything else in the entry. A castle put in before one already won is open.
- **What cannot be read** is moved to `castle campaign unread`, and the campaign begins again.
- **A browser that keeps nothing** plays it for that visit.
- Safari may clear a site's storage after seven days without a visit, unless it is on the home screen.

## Addresses

`./?castle=mousehold` is a castle's tavern (with `&heist` on the castle's own site, whose map is at `/castle/map.html`); a seed after it gives that very castle. `./?free` is free play on the heist's site; on the castle's own that is `./?heist`, and `./?free` is a castle only to walk in. The cog in every castle has *Back to the map*. `map.html?from=mousehold` is the map, with the crew walking on from there.

## Not there yet

- The table seats all four, whoever plays.
- The leather that the crew earn from the third castle on.

## Checks

- `test/campaign.test.ts`: every castle can be asked for at 20 seeds; who joins when; the verdicts; what is kept, by other versions too; the map.
- `test/mapPictures.test.ts`: every castle and tavern has a drawing of its own, that keeps to its place on the map.
- `test/heistSite.test.ts`: the bare address opens on the map, which loads nothing of the castle's.
- `node test/browser/campaign.ts [folder for pictures]`: the whole loop by touch: a friend let out of the jail and a castle won, the next opened and blown, tried again, and free play. Named castles are played to the crown.
