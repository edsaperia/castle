# Inside the walls

Ed, 2026-12-27 ([issue #273](https://github.com/edsaperia/castle/issues/273)): "mouse goes through pipes and cracks". This is the cracks: a way of Mouse's own through any castle, and a minigame of remembering it. Rough.

## The hollow walls (`src/castle/insideWalls.ts`)

The castle's walls are half a metre thick, and there is nothing in them. `hollowWalls(storeys, floor)` gives those of one storey: each from corner to corner of the plan, with the rooms on either side of it, and which walls meet at each corner. **A doorway, an arch, a grille or a gate breaks a wall off,** and so does a door that leads nowhere. What is left is one large maze on every floor, made by the plan itself: nothing is laid out for it.

## The mouseholes (`src/castle/mouseholes.ts`)

A small arch with a worn rim at the foot of a wall, in one room of three (seven of ten in the castles of the mice), and in every room of a heist's Mouse's ways that has space for it, never where the others go (strangers took one there for the mouse door), clear of the furniture and the doors. They are a feature of every castle, `mouseholes`, there whether or not anybody goes in. The dark in one is painted on the wall: nothing is cut.

**Two are made for a look** (`holesToLook`, `src/castle/lookOuts.ts`): where Mouse walks to a room to take something, one is in a room that she comes through on that floor and one in the thing's own room, for a way inside the walls between them, 7 to 28 m long, that goes by a wall which the thing is seen from. That is worked out once the furniture stands, so nothing else of the castle changes for it. Of 66 heists (the campaign's seven castles at seeds 1, 2, 3, 4, 5 and 9, and castles 1 to 24), 30 have a way inside the walls, and 11 of those a look, seven of them at the crown (batch 31, 2026-12-28). With the holes as they fell it was one of 66. The rest have no fork on such a way, no free wall, or doors all round. **In Mousehold there is none:** Mouse is let out there for one walk, and the top room is on a floor that she never comes to.

**Somebody lives in six of ten** (`src/castle/holeEyes.ts`). Come within 2.6 m of one, on its side of the wall, and a pair of eyes opens in the dark of it and blinks. They are gone from anybody who runs, and from Fox, Bat or Dog within 0.8 m. Mouse can stand still before one, facing it: she stoops and looks in for 3.4 s, seen from beside the hole, and is looked at, and then they are gone. In a heist she does so by *Peek* ([PEEK.md](PEEK.md)), for as long as it is held. Once for each hole.

**None is without an answer** (#429). In Houndsmoor 7 the hole beside where Mouse begins is only there, with nobody in it, under the green shield that the first words name; a player stood 35 seconds at it. Now whichever hole Mouse tries, by standing before it or by pushing at it or at its wall a step aside, for 0.4 s, she stoops to it: for 3.4 s where somebody lives (in a heist, only by *Peek*), and for 1.3 s where nobody does, or does any more. In a heist she says so too, once each time that she comes to it (`src/heist/holeWords.ts`): *“Only a mousehole. Not our way,” says the mouse*, or *“Not yet,”* at one that a later scene of the heist goes in by. The hole that is her way just now is left to its game. The others get no answer, for none of them would think to go in.

## The game (`src/minigames/walls/`)

Fox tells Mouse the way by what lies there: *Sharp left at the web, left at the key, then right at the spoon.* She goes in, and from then on it is seen with her own eyes, 25 cm over the floor.

**What there is in there** (`inside.ts`; its shapes in `src/props/lostThings.ts`):

- **One lost thing at each fork of the way,** half as large again as life, in the middle, with the arrows beside it, and no two alike: a spoon, a button, a candle, a web, a cheese, a key or dice. So what she remembers is what she sees.
- **Beams** across the way, about every 2.4 m, that she ducks under.
- **Light by the cracks** into the rooms beside: warm, on the floor and in the air, with dust in it.
- **Dog's nose** (`noseBy`): where Dog is in the castle and free, and has space, she waits outside by a fork with her nose in at a crack of the right way on. Then Fox does not tell the turn: *…then where the dog's nose is.* Mouse has to look; it is placed only where it is seen from the fork, past any corner. *Good girl.* It is at the last fork that suits. Back from a wrong way it is not seen, and the turn is told. Nobody goes by in the room Dog waits in; and where there is space for only one of them, it is the boots, for those are what players asked for.
- **What she is here for** (`glimpse.ts`): in a heist, one of its things that are still to be taken, seen by a crack of its own, with gold light on the floor before it and a gold shine round the thing. *Gold light, at a crack. Stop and look.* She is told of it from 2.4 m, slows down by herself for it, and stood still within 70 cm she puts her eye to it, and it comes nearer: *The crown. There it is. Nearly.* Going by costs nothing, and gains nothing. The crack is where the thing is seen best: 2.2 to 11 m off, no more than 43° round, with nothing between but the edge of what it stands on. **A way that has one is chosen before others,** for it is worth more than one fork (`findMaze`), and a heist looks for such a place over all of Mouse's beats (`hasBetter`, `src/heist/games.ts`). The things are where the castle has them, and none is moved for this.
- **Somebody's boots** (`passer.ts`): one goes by in rounds 1 and 2, and two in the harder ones, each beside one of the longest free stretches, of 1.8 m at least, of a room that is neither the one she leaves nor the one she comes to. He sets out towards her as she comes on to it. *Boots! Keep still till he is past.* She is told of him from 4 m. Stood still, she puts her eye to the nearest crack, and sees him come, **stop level with her and turn to the wall** for 1.2 s, though he has heard nothing (*He has stopped. Not a whisker!*), and go on. If she moves within 1.25 m of him he bangs on the wall (*Bang! He heard her.*): **the wall jumps**, bits of it come down before her and lie there, and she cowers for 1.8 s, whatever is pushed, and it is a noise, as any other. Once each; and he never finds her.
- **Four fresh players** shaped this. The first two, who saw nobody, found the way between the forks empty and asked for boots to freeze for. The next two froze, and saw mostly stone: they asked for real boots, seen squarely, that stop; for a second scare; and that being heard should cost something.

- **A fifth** played it in a heist and by itself, with the guard who stops and with the crown. Seen, *huge yellow and blue legs* that stopped at the crack were *properly tense and funny, the best thing in either game*; but the first guard was behind a cupboard, a dark blur, so now he goes only where he is seen from the wall. The crown *made me want to get out and take it*. They had not read the way, which the first words hid: it is in those now. Clear 3 and 4, fun 3 and 4.

- **Push** to go on. She goes round a bend by herself, at half her pace, and the view turns no faster than 2.4 radians a second.
- **Where there are more, she stops,** and an arrow stands before her for each, round what lies there as the hours stand round a clock. Push the way that it points. A stick held on from the way there means straight on after 1.3 s, and the arrow ahead swells and turns gold meanwhile; where none of the ways is straight on she is told: *Let go, then point the way.*
- **A wrong way ends in rubble,** one or two walls on, and never in sight from the corner. Pull back to turn round; the way is then told anew, for she faces another way.
- **"Ask again"** (R) tells what is left of it, from where she is and as she faces, or that the way is behind her. It counts as a slip.
- After 1.2 times the par, one who stands for 5 s is shown the way.

| Round | Choices, at most | A wrong way is blocked after | The way stays written up |
|---|---|---|---|
| 1 | 2 | 1 wall | yes |
| 2 | 3 | 1 | until the first choice |
| 3 | 4 | 1 | until the first choice |
| 4 | 5 | 2 | until the first choice |
| 5 | 6 | 2 | until the first choice |

The par is 4 s, 1.35 m a second and 2.5 s for each choice. The numbers are in `measures.ts`; none has been ruled on.

**What it lays** (`maze.ts`): the shortest way from one room's hole to another's over the hollow walls, and at some of its corners the other walls there as wrong ways. Two that would be told by the same word never stay open together. So all is a tree, and the turns can be told from anywhere in it.

**What is drawn** (`view.ts`): the inside of those walls, over the castle. It is drawn twice, first only as distance, so that the piers in the corners don't stand in the way. The castle shows through the cracks: a room is seen by them as it is, from low down.

## In a heist

`src/heist/games/walls.ts`: in at the hole of a room on Mouse's way, and out in one that the way comes to later, so it is a way and not a detour. 16 of castles 1 to 24 have one for her.

## Not there yet

- **It is a kind of way where a heist asks for it** (`crawled`, [WAYS.md](WAYS.md)): the castle is dressed for it then. Elsewhere it is placed as a minigame, wherever there is a place for it.
- **Only on one floor.** The pipes and shafts of the machines (#263) are to take her up and down.
- **The cracks are not seen from the rooms.**
- Nobody in a room hears her.
