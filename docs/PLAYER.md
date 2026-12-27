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
| Walk / faster pace / crouched | 1.4 m/s / 3.5 m/s / 0.9 m/s |

The step is two stairs high because, near the middle of a spiral stair, the body is over two treads at once.

## How it moves (`movement.ts`)

- **Ticks.** Movement is worked out 60 times a second, in steps of the same length however fast pictures are drawn, so the same inputs always give the same path. `walk.ts` turns real time into ticks, and smooths the view between them and up steps.
- **The body** is an upright cylinder that starts one step's height above the feet. What is lower passes under it and is stepped on to. What is higher pushes the body away, level, which makes it slide along walls.
- **The ground** is looked for straight down from one step up. While standing, the feet follow it down by up to a step; further than that is a fall. A place where the body would not fit is never entered.
- **Slopes** up to about 58° can be climbed, which follows from the step and the body's width.

## The level (`level.ts`, `meshLevel.ts`)

The movement asks a level only two questions: what surface is below a place, and what is the nearest thing to the body. `createMeshLevel(geometries)` answers them for any Three.js geometries, given in the drawing's coordinates (y up). It keeps their triangles in a bounding volume hierarchy, from the library three-mesh-bvh. Anything that must be solid goes in, drawn or not.

It can also say where a line first meets a surface (`cast`), which only the prototypes ask ([PROTOTYPES.md](PROTOTYPES.md)).

To put the player in another level: `createWalk(createMeshLevel(geometries), placePlayer(x, y, z, yaw))`, then `look`, `advance` and `view` for each picture.

## Controls (`controls.ts`, `sticks.ts`, `settings.ts`, `controlsOnPage.ts`)

- **Computer:** W A S D or the arrow keys, Shift for the faster pace, Space to jump, C to crouch or stand, and the mouse once the page has been clicked. Esc lets the mouse go.
- **Phone, held sideways:** a touch on the left half of the screen is the **move stick**, and on the right half it **looks round**. The ring comes to where the thumb lands, and follows it past the rim. A full push is 56 px; the first 15% is the dead zone. A full push of the move stick is the faster pace. The round **Crouch** and **Jump** buttons in the bottom right corner crouch and stand, and jump ([FOX.md](FOX.md)).
- **Looking round is a trackpad's** (Ed: "Distance from center as absolute movement rather than turning speed, with multiple swipes to turn around"). The view turns as far as the finger goes, wherever it began, and rests when it rests. A swipe to the right looks right, and one up looks up. 422 px is half a turn: half the width of a common phone held sideways. It is the same for each pixel on every phone, and so for each centimetre. A hint, "Swipe to look", shows until the first swipe.
- **In third person** swipes turn the camera round the fox, and the stick moves it relative to the camera; the fox turns to face the way it goes ([FOX.md](FOX.md)).
- **Sensitivities** are in the castle's cog, and kept on the device (`settings.ts`). *Look*, 25% to 300%, is how far a swipe turns, and the mouse too. *Move*, 70% to 200%, is how soon the move stick is at a full push: 80 px to 28 px. The paces never change. *Invert up and down* holds for swipes and the mouse. `walk.html` heeds them too, but has no sliders.
- **Touches are numbered by the browser,** and Safari's numbers on an iPhone are often below 0. A number says only which touch it is: none of them means "no touch".
- **A browser may never say that a touch has ended.** So a side of the screen whose finger is not on the glass any more, by the browser's own count of fingers, is let go. `controls.touches` keeps the last of what was heard, for the debug info.

## The practice ground (`src/walk/`)

The cathedral sketch stands on the castle site, which is levelled for it. It has no stair, so two towers with spiral stairs, joined by a high bridge, stand to its north. Invisible barriers keep the player out of water deeper than 1 m and on the map. Trees stop the player at the trunk; the branches do not.

## Prototypes

`walk.advance(seconds, wish, own)` takes, in each tick, `own(player)` in place of walking: that is how a climb or a rope moves the player ([PROTOTYPES.md](PROTOTYPES.md)).

## Known limits

- **Jumping** leaves the ground at 3.13 m/s, which rises half a metre and is 0.64 s in the air: enough to get on to a box 0.6 m high. A head against something stops the rise. A jump pressed in a picture too short for a tick is kept for the next. There is no swimming. Crouching does not make the body any shorter: it collides as a standing one.
- Moving things (doors, lifts) are not catered for: the level is fixed once built.
