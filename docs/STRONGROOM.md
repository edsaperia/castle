# The strongroom

A vault in the last three castles, behind a great door that nobody opens alone ([issue #407](https://github.com/edsaperia/castle/issues/407)). In the code it is the **strongroom**, for a `vault` there is a ribbed ceiling; a player reads *vault*.

**As it is now:** the room, its door, Owlscar's way to open it with the heist's last scene there, and the crown inside Foxhall's. The heists of the other two do not go there yet.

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

Of the page's Bearbridges 1 to 20, 19 have it, its stair no more than 28 m from the mill and as near as there is space for; seed 20 has neither the cellar nor the vault, for water that hides nothing is a promise broken. In 10 the great door is straight ahead of one who comes down the stair, in 6 more 1.7 m to a side of that, and in 3 round the corner. No blind door is in either room, for it would be taken for the vault’s. **It is dug last of all as the castle is laid out** (`digLast` of `createFloorPlan`), and where a heist asks for a stop there (`purpose: 'strongroom'`) its ways are answered after that, so it is found.

## Foxhall's

Its opener is `family`: all four of the crew are to open it, Bat with the key, Mouse at the lock, Dog hauling the wheel on the door, and Fox goes in. **So far there is what is inside:** the crown on its hook, over a sleeping cousin, which is the steady paw ([MINIGAMES.md](MINIGAMES.md)). Nothing opens the door yet but beginning that by itself.

- **His wall** (`src/castle/crownHook.ts`): the one furthest from the door with 1.6 m for his table and 2.75 m of floor before it. It is chosen from the plan, before the room is furnished, so that the chests stand elsewhere: all 17 of the different castles of seeds 3 to 23 have one, where only 12 had when it was looked for afterwards.
- **Never a sunken room** (`findStrongroom`): that has a ledge along its walls, where the table would be.
- **`standIn` is not where the crown is.** The two other castles' prizes are on a stand there; Foxhall's hangs at `crownHookIn`.

## Another castle's

1. A name for what opens it in `STRONGROOM_OPENERS` (`src/recipe/recipe.ts`), and its line in `OPENS`.
2. `strongroom: '<that name>'` in the castle's recipe in `src/campaign/castles.ts`.
3. If it wants another place than that (below the river's level, under the oldest tower), a term for it in `findStrongroom`, by `plan.recipe.strongroom`.

**In a heist's plan** its door is an entry in `doors` with `lock: 'strongroom'` and its `opener`, whose `by` is the beat that sets going what opens it, and whose `for` is the beat that goes in. The links leave its solid part and its drawing to the castle.

## The last scene

Only for a door that a heist has a way to open: those in `VAULTS_IN_HEISTS` (`src/recipe/recipe.ts`), which is Owlscar's `clock` so far. With any other the great prize is in the top room and the heist ends there. **To have another's:** its opener in that list, its words in `VAULT_LINES`, and in `vault.ts` the beat that sets going what opens it, as the door's `by`.

- **Asked for** by `writeAsk.ts` (`hasStrongroom`) as the last stop, for the purpose `strongroom`, on the ground; never Mouse's, who is at what opens it. Where the castle has none, `criticalAnswer.ts` gives the top room.
- **The great prize** stands there (`prizeRoomOf`), and the best of the rest is higher up. The top room is then a room as any other, with no stand in it.
- **The offer before it** is by its name (`vaultNext` in `rounds.ts`): *We leave now with the astrolabe, or we try the vault for the orrery.* On its button and on the plan: *Try the vault*.
- **Before Mouse's scene** at the clock its goal says what the clock is to the vault: *Next, our mouse will start the clock that opens the vault.* (`CLOCK_DOES` in `liftWords.ts`). The lift, which it drives too, is told of at the clock.
- **At the table** it is the last thing told before the time there is: *The vault is last. It will open when the clock strikes twelve, and shut when it stops.*
- **What is said of it** is in `src/heist/vaultWords.ts`, by what opens it.
- **It is seen as one comes to it:** the camera leans over the shoulder within 8 m of it, in any castle's room for its great prize (`src/heist/beforePrize.ts`), by the same lean as for what can fall ([CLATTER.md](CLATTER.md)). Straight behind, Bat's head hid the orrery all the way there.

**Owlscar's** (`src/heist/vault.ts`): Mouse sets the star clock going with her cogs, as the lift needs too, and the door's `by` is that scene. In the last scene the clock is put on to strike twelve (`strikeTwelveIn`) some 7 s after they would be there at a walk, once anything that is to be played on the way is over. The strokes are heard all over the castle (`strongroomEars`), and the door stands open for as long as they last, some 21 s. Whoever misses it has the next quarter 18 s later, and the ones after that, which are shorter; nobody is stuck. If the clock was left standing, it has been seen to since.

**What the striking hides:** what a hung bell does ([MACHINES.md](MACHINES.md)): a noise made within 10 m of the clock.

**To try it:** `?castle=owlscar&try=vault` on the heist's site begins with the last scene, all the way of it. `node test/browser/vault.ts` plays it, missed once and then gone in by.
