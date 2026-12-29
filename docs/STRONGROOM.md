# The strongroom

A vault in the last three castles, behind a great door that nobody opens alone ([issue #407](https://github.com/edsaperia/castle/issues/407)). In the code it is the **strongroom**, for a `vault` there is a ribbed ceiling; a player reads *vault*.

**As it is now:** the room, its door, and the last scene of all three castles' heists there: Owlscar's, Bearbridge's and Foxhall's.

## The room

`src/floorplan/strongroom.ts` chooses it among the rooms of a plan that is finished and dug, as the dungeon is, where the recipe says `strongroom` (`none`, or what opens its door):

- a chamber, cellar or store room on the castle's lowest floor that has one, of 2 to 6 cells, with one doorway and nothing else made of it: no stair, gallery, passage or arch;
- the best of them has its door in a room that somebody's way leads through, is behind a wide doorway, and has few outside walls. Where the clock opens it, it is near the stairwell.

The plan has it as `plan.strongroom`: `{ room, floor, before, between, edge }`, `before` being the room that its door is seen from, and the room's `purpose` is `strongroom`. **Choosing it moves nothing of the finished plan.** A castle that has one is another than the same seed without, though, for its heist asks for other rooms. Of castles 1 to 24, all of Bearbridge's and Foxhall's have one, and all of Owlscar's but the 19th: that heist ends in the top room, as any other does. Each of all three castles' can be walked to from the gate with all its furniture standing, through the doorway and up to the stand (`test/strongroom.test.ts`): where the straight ways of the guards' and the heist's graph are cut by furniture, or by a buttress a hand's breadth too near, it is led round what stands there, as the way to the dungeon is (`src/guards/wayRound.ts`).

It has no window, no fire and no mousehole, and nobody breaks through its walls. In it are chests, and floor kept clear in the cell furthest from the door for a **stand** (`standIn`).

## The door

`src/castle/strongroom.ts`, drawn by `src/castle/features/strongroom.ts` from `src/props/strongroomDoor.ts`: one leaf of iron with a brass wheel on it, hung where a leaf stands clear when it is open.

- **It is the castle's own.** `castle.strongroom` has it, and it is solid while it is shut, before a heist and after it and in *Only walk*.
- **What opens it** is a line in `OPENS`, asked in every picture: whether the door is to stand open now. When that ends it shuts again, but on nobody who is in the doorway.
- **Once somebody has been in** it stands open for good (`isEntered`), until the heist begins again (`put(false)`).

## Bearbridge's, behind the water

`strongroom: 'mill'`. It is dug with the mill's wet cellar ([MACHINES.md](MACHINES.md), *The wet cellar*; `digWetCellar`), as a room of 4 cells behind it with no other way in, and not chosen among the plan's own rooms. While the mill goes, the river stands in the cellar and the door is under water. Once Dog has hauled the sluice shut and the last of it has run off, the door opens; if the river is let in again before anybody has been in, it shuts.

Its stair is as near the mill as there is space for: within 28 m of it, or where there is none, within 50 m (`WET`). It is never dug where nobody comes from the gate, nor from where the millworks stand; a castle with no other place for it has neither the cellar nor the vault, for water that hides nothing is a promise broken, and its heist ends in the top room. With the hall over the river all of seeds 1 to 24 have it. The great door is mostly straight ahead of one who comes down the stair, or 1.7 m to a side of that, and now and then round the corner. No blind door is in either room, for it would be taken for the vault’s. **It is dug last of all as the castle is laid out** (`digLast` of `createFloorPlan`), and where a heist asks for a stop there (`purpose: 'strongroom'`) its ways are answered after that, so it is found.

## Foxhall's

Its opener is `family`: all four of the crew open it, by hand, one after another at the one door (`src/heist/allFour.ts`). The plan has one last stop there, Bat's; `withAllFour` makes four scenes of it, so that only Bat walks there and the others are at the door:

| | Scene | What it is |
|---|---|---|
| **Bat** | `pass` | takes the key from its nail, by a doorway early on the way (`keyOnWay`), and brings it to Mouse. What there is on that way is Bat's |
| **Mouse** | `lock` | the lock, round 2 (`src/minigames/fit/greatDoor.ts`), on the door beside its wheel |
| **Dog** | `haul` | the door itself, round 1, for the lock is just behind it and the crown still to come (`src/minigames/haul/`): the sluice's haul with a door on the chain. It stands ajar as far as she has it, and is solid until she lets go; then it swings open for good, seen from the side away from its hinges |
| **Fox** | `pick up` | in, and the crown off its hook from over a sleeping cousin, round 3: the steady paw ([minigames/paw.md](minigames/paw.md)). The crown is Fox's as that is over |

- **No plan between the four** (`opensTheNext`, [heist/telling.md](heist/telling.md)): all of it is told before Bat's, and from him to the lock, to Dog and to Fox is only a cut to a wide shot, 3 s, with what the next one does. The first to play it was sent back to the table twice, between scenes at one door, and lost the thread.
- **Bat's lantern** (`src/castle/doorLantern.ts`) stands on the floor beside the door from the end of Bat's scene, on the side that the door does not swing over, and lights it for the three who come after. It is one of the room's own lamps, put out until then. A room with six lamps already is lit by those. In the lock and the haul a small light is on whoever is at it besides, from the side that they are seen from.
- **Nobody is kept out:** each scene is over once its game is, played or left, and the door is open once Dog's is (`ended` in `vault.ts`), or as Fox's begins, if the castle has no floor for Dog's.
- **Of the 14 different castles of seeds 1 to 23, all 14 have all four,** and `checkPlan` finds nothing wrong with any. Bat's way with the key is 41 to 403 m, about 200 in the middle one.
- **Keys first** (`placeRough`): one of Fox's scenes in an earlier round has the steady paw as it is everywhere, on a sleeper's keys. 11 of those 14 have one; in the others none of those scenes has a place for it.
- **The cousin is a guest, asleep from the ball** (`isGuest` of a sleeper, [ASLEEP.md](ASLEEP.md)): no halberd, and nothing wakes him. He has red fur, as Fox has (`inRed`), and his brush lies out beside the chair (`tailAside`), where the house's guards are silver: the first to play it took him for a badger. He, his supper table with its candle, his chair and the crown are the castle's own, to be seen once the door is open; the steady paw draws the hook and the crown itself while it is played (`setCrownPlayed`), and he stirs by its asking. The hook grows by an arm out of the post of his chair (`src/props/crookedHook.ts`).
- **To try it:** `?castle=foxhall&try=vault&seed=4` on the heist's site begins with Bat and the key, and `try=fit` and `try=haul` at the door. By themselves, `?castle=foxhall&minigame=` with `fit`, `haul` or `paw`. `node test/browser/allFour.ts` plays all of it.

- **His wall** (`src/castle/crownHook.ts`): the one furthest from the door with 1.6 m for his table and 2.75 m of floor before it. It is chosen from the plan, before the room is furnished, so that the chests stand elsewhere: all 14 of the different castles of seeds 1 to 23 have one, where only 12 had when it was looked for afterwards.
- **The way to it from the door** is kept clear of what would stand in it (`wayToHook`): in Foxhall 18 crates cut it off for the plan.
- **Never a sunken room** (`findStrongroom`): that has a ledge along its walls, where the table would be.
- **`standIn` is not where the crown is.** The two other castles' prizes are on a stand there; Foxhall's hangs at `crownHookIn`.

## Another castle's

1. A name for what opens it in `STRONGROOM_OPENERS` (`src/recipe/recipe.ts`), and its line in `OPENS`.
2. `strongroom: '<that name>'` in the castle's recipe in `src/campaign/castles.ts`.
3. If it wants another place than that (below the river's level, under the oldest tower), a term for it in `findStrongroom`, by `plan.recipe.strongroom`.

**In a heist's plan** its door is an entry in `doors` with `lock: 'strongroom'` and its `opener`, whose `by` is the beat that sets going what opens it, and whose `for` is the beat that goes in. The links leave its solid part and its drawing to the castle.

## The last scene

Only for a door that a heist has a way to open: those in `VAULTS_IN_HEISTS` (`src/recipe/recipe.ts`), which are Owlscar's `clock`, Bearbridge's `mill` and Foxhall's `family`. With any other the great prize is in the top room and the heist ends there. **To have another's:** its opener in that list, its words in `VAULT_LINES`, and in `vault.ts` the beat that sets going what opens it, as the door's `by`.

- **Asked for** by `writeAsk.ts` (`vault`) as the last stop, for the purpose `strongroom`, on the ground; never whoever's work opens it (`OPENERS`): Mouse at the clock, Dog at the mill. **Foxhall is asked for its crown room instead,** as before its heist ended in the vault, and `toFamilysVault` (`vaultStop.ts`) turns that stop to the vault, and to Bat, as the plan is told. Asked for the vault itself it was another castle, with 3.1 stretches of corridor between two stops in place of 2.2. No way before that leads through its top room, as in a castle whose prize is there. Where the castle has none, `criticalAnswer.ts` gives the top room.
- **The great prize** stands there (`prizeRoomOf`), and the best of the rest is higher up. The top room is then a room as any other, with no stand in it.
- **The offer before it** is by its name (`vaultNext` in `rounds.ts`): *We leave now with the telescope, or we try the vault for the sun and planets.* On its button and on the plan: *Try the vault*.
- **Before Mouse's scene** at the clock it is told what that is to the vault: *She sets it going, so that our dog can ride up in the lift. And when it strikes, it opens the vault.*
- **At the table** it is the last thing told before the time there is: *The vault is last. It will open when the clock strikes twelve, and shut when it stops.*
- **What is said of it** is in `src/heist/vaultWords.ts`, by what opens it. At the great door it is said within 4 m of it, on its outside (`isAtDoor`), and not by the room: two of 24 of Owlscar's open off a stairwell, where nothing was said, and at another it took the place of the way across a hall.
- **It is seen as one comes to it:** the camera leans over the shoulder within 8 m of it, in any castle's room for its great prize (`src/heist/beforePrize.ts`), by the same lean as for what can fall ([CLATTER.md](CLATTER.md)). Straight behind, Bat's head hid the orrery all the way there.

**Owlscar's** (`src/heist/vault.ts`): Mouse sets the star clock going with her cogs, as the lift needs too, and the door's `by` is that scene. In the last scene the clock is put on to strike twelve (`strikeTwelveIn`) some 7 s after they would be there at a walk, once anything that is to be played on the way is over. The strokes are heard all over the castle (`strongroomEars`), and the door stands open for as long as they last, some 21 s. Whoever misses it has the next quarter 18 s later, and the ones after that, which are shorter; nobody is stuck. If the clock was left standing, it has been seen to since.

**Bearbridge's, in a heist:** Dog stops the mill, by the sluice ([minigames/sluice.md](minigames/sluice.md)), on her last stop there before the vault's (`src/heist/millStop.ts`), and the door's `by` is that. The river runs off from before the vault in 14 s, and the door stands open from then on: nothing is to be in time for. If the sluice was left, or the castle had no place for it, the mill is stopped as the last scene begins, so nobody ever stands before the water with no way on. Of castles 1 to 24 all end there, and in all Dog is at the mill before. **Where its stair is dug** (`digBy`): never where one could not come from the gate, as behind the top room (castle 14), or in a small court that the steps up its wall fill (castle 13).

**What the striking hides:** what a hung bell does ([MACHINES.md](MACHINES.md)): a noise made within 10 m of the clock.

**To try it:** `?castle=owlscar&try=vault` on the heist's site begins with the last scene, all the way of it. `?castle=bearbridge&try=vault` the same. `node test/browser/vault.ts` plays Owlscar's, missed once and then gone in by.
