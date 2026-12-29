# The player

A person who walks through a level: the terrain and the sketched buildings now, the generated castle later. The page is `walk.html`; `walk.html?seed=12` opens a given terrain. The code is `src/player/`, and the ground it is tried on is `src/walk/`.

The player is a fox, seen from behind in third person or through its eyes in first ([FOX.md](FOX.md)).

## Sizes and paces (`measures.ts`)

| | |
|---|---|
| Eye height | 1.6 m |
| Head room needed | 1.75 m |
| Width | 0.5 m |
| Highest step | 0.4 m, about two stairs |
| Highest hop, onto a piece of furniture | 0.55 m |
| Walk / faster pace / crouched | 1.4 m/s / 3.5 m/s / 0.9 m/s |

The step is two stairs high because, near the middle of a spiral stair, the body is over two treads at once.

**A spiral stair is gone round by pushing forward** (`src/player/winding.ts`): on its steps the walk turns with them, up or down, towards the line it is best walked on, 1.24 m from its middle, at up to 2.6 radians a second. Before, two strangers went down one floor in 12 and 18 moves, a turn and half a step at a time, facing brown wall. It does so only for one who faces within 72° of the way of the steps (40° on a landing, where one may want its door) and pushes forward, and not for a third of a second after a turn by hand; at the foot and at the head it lets go. In a heist the page knows where the way leaves the stair (`offAt`), and then pushing forward leads from the one door on to the right steps, and at the right landing out at the other. Only the page's own walk does it, in either view: not the minigames, nor the guards. On the heist's own way it takes whoever comes on to a landing round to the steps from up to 166° off, for a door may face the wrong way along them.

**There the stick goes by the picture too** (`steerRound`), as it does everywhere else: the camera looks well aside of the way the animal faces, and by the facing alone a push at what was seen could go back up, or under the steps. Whoever pushes within 109° of straight on goes the way that is known, if the heist knows one and they do not plainly mean the other; they turn to the steps first and then walk on, and keep to that way round until they let go of the stick or hold it more than 57° over.

## How it moves (`movement.ts`)

- **Ticks.** Movement is worked out 60 times a second, in steps of the same length however fast pictures are drawn, so the same inputs always give the same path. `walk.ts` turns real time into ticks, and smooths the view between them and up steps.
- **The body** is an upright cylinder that starts one step's height above the feet. What is lower passes under it and is stepped on to. What is higher pushes the body away, level, which makes it slide along walls.
- **Going round** (`wayRound`). Square on, it finds an opening up to 38 cm past its side. Sliding alone stops a body dead on what it meets square on: a doorway's jamb, the edge of an open leaf, a pillar. So when something keeps it below 0.7 of its pace, it looks for a way that its whole body can walk, and steps that way at the same pace, until it is past:
  - **round to an opening** close by: up to 0.48 m to either side for one who walks square on, 0.8 m for one who already heads that way, and 0.32 m back against that. An opening is somewhere the body could go on for 0.64 m, with ground under it, so no recess and no drop counts. The least turn is taken, and of two ways the nearer.
  - **on through a doorway** it is in already, along its sides and off any moulding or leaf that stands out into it, where sliding would creep.
  - **It is quick** because it asks from the nearest whole centimetre and keeps the answer, which so still depends only on where the body is and where it wants to go. Leaning on a wall costs about as much as before.
  - It is only ever moved as walking moves it, so it goes through nothing. Along a plain wall it slides as before. Someone who walks past a doorway goes on past, unless they have drifted more than half their body into it.
- **Past a frame that stands out** (`pastTheEnd`, #414). Where going round finds no opening and the body is held outright, going along a wall at a slant, it is let past what holds it, a doorway's moulding or the shaft where a wall ends, by the least turn that is clear on one side only. Whoever walks square at a wall is held by it as ever. Trying the way through a doorway before the wider turns of going round frees more places by a door, but fewer arrive: of 12,141 stretches walked in twelve heists 11,301 do, and by that 11,160 to 11,255 (`npm run holds`, with arrivals counted).
- **Out of the corner behind an open door** (`outOfCorner`, #220). A leaf that stands open into a room makes a corner with the wall beside its doorway, and whoever walks at the doorway from that side goes into it and is held there by the moulding, a metre from the way round, as two fresh players were. So in that corner, wanting towards the hinge, the body is walked out along the leaf to its free end, and across it until it is a body's width over on the doorway's side, at the same pace; from there it goes on as it wants, down the leaf and through. It does so only where the way it wants meets the leaf itself, and never crouched: whoever creeps behind an open door to hide there goes where they mean to. Walking upright at a place in that corner takes one round the leaf instead. It steers only where its way out is open (#415): in a doorway by the leaves of a pair, a body's width from a hinge, it took the doorway for its corner and steered into the jamb, and a player stood there with no way moving him; there the body now goes as it wants (`test/doorLeaves.test.ts`). And whoever goes by the leaf's end, clear of it, is let go by: they are past the corner before they are as far in as its end. It had pushed them back each time that they came over the leaf's line, and in Mousehold 39 a walk straight to the way out stood there for good (`test/pieces.test.ts`).
- **A hop onto something low** (`hopOnto`, #220). Walking at a piece of furniture from 0.4 m to 0.55 m high, and held by it, the body hops: off the ground just high enough for its lowest part to clear the top, and so drawn in the air, and down onto it. Only from the floor the piece stands on, so nothing is climbed by a stack (onto a crate by a step, and no further onto a table beside it); never onto stone, so no parapet, balustrade, sill or kerb is crossed; never onto anything that can be knocked over; and never crouched, so whoever creeps behind a pew to hide stays behind it. Only the furniture of rooms is hopped onto (`furnishings`, `chapel`, `crypts`, `dungeon`). In the castles as they are, that is truckle beds alone (223 in twelve castles): pews, tables, chests and beds are met as blocks 0.8 m high and more. The level knows its pieces (`Level.pieces`, from `src/castle/pieceLevel.ts`); a level made of geometry alone has none, and nothing changes there.
- **The ground** is looked for straight down from one step up. While standing, the feet follow it down by up to a step; further than that is a fall. A place where the body would not fit is never entered. But one can come down in one, between pieces that stand closer than the body is thick, and then no push moved it (Bat among a library's furniture; in Goosemere's bedchamber, a globe, a dresser and a chest). So there the way one pushes leads to the nearest place where the body stands freely, within 80 cm, to which its middle goes through nothing (`squeezeOut`). It looks in one way of 16 each tick: all of them in every tick took 6 ms, for as long as there was no way out.
- **Slopes** up to about 58° can be climbed, which follows from the step and the body's width.

## The level (`level.ts`, `meshLevel.ts`)

The movement asks a level only two questions: what surface is below a place, and what is the nearest thing to the body. `createMeshLevel(geometries)` answers them for any Three.js geometries, given in the drawing's coordinates (y up). It keeps their triangles in a bounding volume hierarchy, from the library three-mesh-bvh. Anything that must be solid goes in, drawn or not.

It can also say where a line first meets a surface (`cast`), which only the prototypes ask ([PROTOTYPES.md](PROTOTYPES.md)).

A castle's level also knows its pieces (`pieces`): the boxes of furniture one may hop onto and the leaves that stand open, by a grid, made by `piecesOf(dressed)` and added by `withPieces`. Whatever wraps a level hands them on.

To put the player in another level: `createWalk(createMeshLevel(geometries), placePlayer(x, y, z, yaw))`, then `look`, `advance` and `view` for each picture.

## Controls (`controls.ts`, `sticks.ts`, `settings.ts`, `controlsOnPage.ts`)

- **Computer:** W A S D or the arrow keys, Shift for the faster pace, Space to jump, C to crouch or stand, and the mouse once the page has been clicked. Esc lets the mouse go.
- **Phone, held sideways:** a touch on the left half of the screen, about the ring of the **move stick** (within some 140 px of its middle, and all below and outside that), takes the stick; anywhere else it **looks round**. It was all of the left half, and a stranger's swipe there "hardly turned", for it walked sideways. The ring comes to where the thumb lands, and follows it past the rim. A full push is 56 px; the first 15% is the dead zone. A full push of the move stick is the faster pace. The round **Crouch** and **Jump** buttons in the bottom right corner crouch and stand, and jump ([FOX.md](FOX.md)). In a heist neither is there: each comes up where it is of use, with what else can be done ([DEEDS.md](DEEDS.md)).
- **Looking round is a trackpad's** (Ed: "Distance from center as absolute movement rather than turning speed, with multiple swipes to turn around"). The view turns as far as the finger goes, wherever it began, and rests when it rests. A swipe to the right looks right, and one up looks up. 422 px is half a turn: half the width of a common phone held sideways. It is the same for each pixel on every phone, and so for each centimetre. A hint, "Swipe to look", shows until the first swipe, clear of every round button. *Swipe to look* goes for good once a finger has looked round, and for this visit once it has been in sight for 12 s of a castle that is there to be seen (#415).
- **With the phone's rotation locked** the page is drawn sideways: see below.
- **In third person** swipes turn the camera round the fox, and the stick moves it relative to the camera; the fox turns to face the way it goes ([FOX.md](FOX.md)).
- **Sensitivities** are in the castle's cog, and kept on the device (`settings.ts`). *Look*, 25% to 300%, is how far a swipe turns, and the mouse too. *Move*, 70% to 200%, is how soon the move stick is at a full push: 80 px to 28 px. The paces never change. *Invert up and down* holds for swipes and the mouse. `walk.html` heeds them too, but has no sliders.
- **Touches are numbered by the browser,** and Safari's numbers on an iPhone are often below 0. A number says only which touch it is: none of them means "no touch".
- **A browser may never say that a touch has ended.** So a side of the screen whose finger is not on the glass any more, by the browser's own count of fingers, is let go. `controls.touches` keeps the last of what was heard, for the debug info.

## The page drawn sideways (`drawnPage.ts`, `turnedSliders.ts`, the end of `walkPage.css`)

Ed: "do we need the 'turn your phone on its side to walk?' Why not just draw everything sideways?" So where a touch device's page is taller than it is wide, the castle's page and `walk.html` are drawn turned a quarter clockwise, and a phone held sideways with its rotation locked just works: **the top of the phone to the left**. A page already wider than tall is left alone.

- **The stylesheet turns `body`**, and with it all that is fixed to the page. An open dialog is lifted out of the page by the browser, so it is turned by itself.
- **Sizes and margins** are those of the page as it is drawn: `--drawn-wide`, `--drawn-high` and `--safe-top`, `-right`, `-bottom` and `-left`, never `vw`, `vh` or `env(safe-area-…)`, which are the phone's own. `test/drawnPage.test.ts` refuses those in every stylesheet that the castle's page may use.
- **Places** come from `page.placeOf(event)`, never from `clientX` and `clientY`. The sticks, the halves of the screen and the record of touches use it. What a browser works out for itself (which button is under a finger, which way a menu scrolls) it does on the turned page.
- **Sliders** are the exception: Chrome takes a drag along a turned one for a scroll. So there `turnedSliders.ts` moves them.
- **When the phone turns its own page**, part way through, the drawing keeps its size, and the player, the castle and the open menu stay. A thumb on the glass is let go, and has to land again.
- **What a page cannot turn:** the keyboard, the lists that a phone opens for a choice (in *Choose a castle*), its share and copy bubbles, the clock and the home bar. They show as the phone is held upright: the keyboard comes in from the drawn page's right, and the clock is at its left. The swipe that leaves an app is from the foot of the phone, the drawn page's right edge.
- It needs container units, so iOS 16 or later.

## The practice ground (`src/walk/`)

The cathedral sketch stands on the castle site, which is levelled for it. It has no stair, so two towers with spiral stairs, joined by a high bridge, stand to its north. Invisible barriers keep the player out of water deeper than 1 m and on the map. Trees stop the player at the trunk; the branches do not.

## Prototypes

`walk.advance(seconds, wish, own)` takes, in each tick, `own(player)` in place of walking: that is how a climb or a rope moves the player ([PROTOTYPES.md](PROTOTYPES.md)).

## Known limits

- **Jumping** leaves the ground at 3.13 m/s, which rises half a metre and is 0.64 s in the air: enough to get on to a box 0.6 m high. A head against something stops the rise. A jump pressed in a picture too short for a tick is kept for the next. There is no swimming. Crouching does not make the body any shorter: it collides as a standing one.
- **Bat's wings** (`Wish.wings`, `GLIDE_FALL`): with the jump button or Space held down, whoever plays Bat comes down no faster than 1 m/s and goes on at his own pace, some 14 m from a storey up. They take him no higher than a jump does. The button in the corner says *Glide* in the air, and *Jump* on the ground. In a heist it is under the thumb in the air; and at an edge that his way goes over it is at the edge ([WAYS.md](WAYS.md), *Over the edge*), where he leaps higher (`Wish.leap`), and Fox tells of his wings once, as he first comes to one.
- Moving things (doors, lifts) are not catered for: the level is fixed once built.
