# The strongroom

A vault in the last three castles, behind a great door that nobody opens alone ([issue #407](https://github.com/edsaperia/castle/issues/407)). In the code it is the **strongroom**, for a `vault` there is a ribbed ceiling; a player reads *vault*.

**As it is now:** the room, its door, Owlscar's way to open it, and the heist's last scene there. Bearbridge's and Foxhall's are still to come.

## The room

`src/floorplan/strongroom.ts` chooses it among the rooms of a plan that is finished and dug, as the dungeon is, where the recipe says `strongroom` (`none`, or what opens its door):

- a chamber, cellar or store room on the castle's lowest floor that has one, of 2 to 6 cells, with one doorway and nothing else made of it: no stair, gallery, passage or arch;
- the best of them has its door in a room that somebody's way leads through, is behind a wide doorway, and has few outside walls. Where the clock opens it, it is near the stairwell.

The plan has it as `plan.strongroom`: `{ room, floor, before, between, edge }`, `before` being the room that its door is seen from, and the room's `purpose` is `strongroom`. **Choosing it moves nothing of the finished plan.** A castle that has one is another than the same seed without, though, for its heist asks for other rooms. Of castles 1 to 24, all of Bearbridge's and Foxhall's have one, and all of Owlscar's but the 19th: that heist ends in the top room, as any other does. Each can be walked to from the gate with all its furniture standing, through the doorway and up to the stand (`test/strongroom.test.ts`).

It has no window, no fire and no mousehole, and nobody breaks through its walls. In it are chests, and floor kept clear in the cell furthest from the door for a **stand** (`standIn`).

## The door

`src/castle/strongroom.ts`, drawn by `src/castle/features/strongroom.ts` from `src/props/strongroomDoor.ts`: one leaf of iron with a brass wheel on it, hung where a leaf stands clear when it is open.

- **It is the castle's own.** `castle.strongroom` has it, and it is solid while it is shut, before a heist and after it and in *Only walk*.
- **What opens it** is a line in `OPENS`, asked in every picture: whether the door is to stand open now. When that ends it shuts again, but on nobody who is in the doorway.
- **Once somebody has been in** it stands open for good (`isEntered`), until the heist begins again (`put(false)`).

## Another castle's

1. A name for what opens it in `STRONGROOM_OPENERS` (`src/recipe/recipe.ts`), its line in `OPENS`, and its words in `VAULT_LINES` (`src/heist/vaultWords.ts`).
2. `strongroom: '<that name>'` in the castle's recipe in `src/campaign/castles.ts`.
3. If it wants another place than that (below the river's level, under the oldest tower), a term for it in `findStrongroom`, by `plan.recipe.strongroom`.

**In a heist's plan** its door is an entry in `doors` with `lock: 'strongroom'` and its `opener`, whose `by` is the beat that sets going what opens it, and whose `for` is the beat that goes in. The links leave its solid part and its drawing to the castle.

## The last scene

- **Asked for** by `writeAsk.ts` (`hasStrongroom`) as the last stop, for the purpose `strongroom`, on the ground; never Mouse's, who is at what opens it. Where the castle has none, `criticalAnswer.ts` gives the top room.
- **The great prize** stands there (`prizeRoomOf`), and the best of the rest is higher up. The top room is then a room as any other, with no stand in it.
- **The offer before it** is by its name (`vaultNext` in `rounds.ts`): *We leave now with the astrolabe, or we try the vault for the orrery.* On its button and on the plan: *Try the vault*.
- **At the table** it is the last thing told before the time there is: *The vault is last. It will open when the clock strikes twelve, and shut when it stops.*
- **What is said of it** is in `src/heist/vaultWords.ts`, by what opens it.

**Owlscar's** (`src/heist/vault.ts`): Mouse sets the star clock going with her cogs, as the lift needs too, and the door's `by` is that scene. In the last scene the clock is put on to strike twelve (`strikeTwelveIn`) some 7 s after they would be there at a walk, once anything that is to be played on the way is over. The strokes are heard all over the castle, and the door stands open for as long as they last, some 21 s. Whoever misses it has the next quarter 18 s later, and the ones after that, which are shorter; nobody is stuck. If the clock was left standing, it has been seen to since.

**What the striking hides:** what a hung bell does ([MACHINES.md](MACHINES.md)): a noise made within 10 m of the clock.

**To try it:** `?castle=owlscar&try=vault` on the heist's site begins with the last scene, all the way of it. `node test/browser/vault.ts` plays it, missed once and then gone in by.
