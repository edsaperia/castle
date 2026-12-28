# The strongroom

A vault in the last three castles, behind a great door that nobody opens alone ([issue #407](https://github.com/edsaperia/castle/issues/407)). In the code it is the **strongroom**, for a `vault` there is a ribbed ceiling; a player reads *vault*.

**As it is now:** the room, its door, Owlscar's way to open it, and the crown inside Foxhall's. The heist does not go there yet.

## The room

`src/floorplan/strongroom.ts` chooses it among the rooms of a plan that is finished and dug, as the dungeon is, where the recipe says `strongroom` (`none`, or what opens its door):

- a chamber, cellar or store room on the castle's lowest floor that has one, of 2 to 6 cells, with one doorway and nothing else made of it: no stair, gallery, passage or arch;
- the best of them has its door in a room that somebody's way leads through, is behind a wide doorway, and has few outside walls. Where the clock opens it, it is near the stairwell.

The plan has it as `plan.strongroom`: `{ room, floor, before, between, edge }`, `before` being the room that its door is seen from, and the room's `purpose` is `strongroom`. **The rest of the castle is just the same without it,** and planning takes no longer. Of castles 1 to 20 each, all 60 of Bearbridge, Owlscar and Foxhall have one.

It has no window, no fire and no mousehole, and nobody breaks through its walls. In it are chests, and floor kept clear in the cell furthest from the door for a **stand** (`standIn`).

## The door

`src/castle/strongroom.ts`, drawn by `src/castle/features/strongroom.ts` from `src/props/strongroomDoor.ts`: one leaf of iron with a brass wheel on it, hung where a leaf stands clear when it is open.

- **It is the castle's own.** `castle.strongroom` has it, and it is solid while it is shut, before a heist and after it and in *Only walk*.
- **What opens it** is a line in `OPENS`, asked in every picture: whether the door is to stand open now. When that ends it shuts again, but on nobody who is in the doorway.
- **Once somebody has been in** it stands open for good (`isEntered`), until the heist begins again (`put(false)`).

## Bearbridge's, behind the water

`strongroom: 'mill'`. It is dug with the mill's wet cellar ([MACHINES.md](MACHINES.md), *The wet cellar*; `digWetCellar`), as a room of 4 cells behind it with no other way in, and not chosen among the plan's own rooms. While the mill goes, the river stands in the cellar and the door is under water. Once Dog has hauled the sluice shut and the last of it has run off, the door opens; if the river is let in again before anybody has been in, it shuts.

Of the page's Bearbridges 1 to 20, 19 have it, its stair no more than 28 m from the mill and as near as there is space for; seed 20 has neither the cellar nor the vault, for water that hides nothing is a promise broken. In 10 the great door is straight ahead of one who comes down the stair, in 6 more 1.7 m to a side of that, and in 3 round the corner. No blind door is in either room, for it would be taken for the vault’s. **It is dug after the heist's route is answered,** so a stop there (`purpose: 'strongroom'`) is not found yet: whoever sends the last scene to it digs it before the answer.

## Foxhall's

Its opener is `family`: all four of the crew are to open it, Bat with the key, Mouse at the lock, Dog hauling the wheel on the door, and Fox goes in. **So far there is what is inside:** the crown on its hook, over a sleeping cousin, which is the steady paw ([MINIGAMES.md](MINIGAMES.md)). Nothing opens the door yet but beginning that by itself.

- **His wall** (`src/castle/crownHook.ts`): the one furthest from the door with 1.6 m for his table and 2.75 m of floor before it. It is chosen from the plan, before the room is furnished, so that the chests stand elsewhere: all 17 of the different castles of seeds 3 to 23 have one, where only 12 had when it was looked for afterwards.
- **Never a sunken room** (`findStrongroom`): that has a ledge along its walls, where the table would be.
- **`standIn` is not where the crown is.** The two other castles' prizes are on a stand there; Foxhall's hangs at `crownHookIn`.

## Another castle's

1. A name for what opens it in `STRONGROOM_OPENERS` (`src/recipe/recipe.ts`) and its line in `OPENS`.
2. `strongroom: '<that name>'` in the castle's recipe in `src/campaign/castles.ts`.
3. If it wants another place than that (below the river's level, under the oldest tower), a term for it in `findStrongroom`, by `plan.recipe.strongroom`.

**In a heist's plan** its door is an entry in `doors` with `lock: 'strongroom'`, whose `by` is the beat that sets going what opens it, and whose `for` is the beat that goes in. The links leave its solid part and its drawing to the castle.
