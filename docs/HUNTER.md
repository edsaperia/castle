# The fault hunter

A script that makes many castles and looks through each for faults automatically, so that a fault seen once by eye (Ed's "Vaulting that doesn't connect properly", seed 427942) can be found in all the castles that have it, ranked, and pictured.

```
npm run hunt                      # 200 castles from seed 1, on every core
npm run hunt -- 40 1000 2         # 40 castles from seed 1000, on 2 processes
npm run hunt -- 8 1 4 16          # after 16 castles from seed 1, the next 8, added to the same report
HUNT_CHECKS=look,vaults npm run hunt -- 20
npm run hunt:pictures -- hunt-report/shots.json hunt-report/pictures
```

It writes `hunt-report/` (not committed): `report.md`, the faults ranked; `findings.json`, all of them; and `shots.json`, the worst three finds of each kind, which `hunt:pictures` takes from the player's eye on the built site. `hunt:pictures` needs a global Playwright, as `test/browser/offline.ts` does, and takes about a minute to make each castle in the browser, then a moment for each shot of it.

A castle takes about 45 s to make and hunt through, so 200 take about 40 minutes on four cores. Without the dense look, eight take a little over a minute, so a long hunt can be made in short runs: give each how many castles are done already.

## The castles

`tools/hunt/castles.ts`: the castles that people get, each settled from its seed as the page does it (`settle` in `src/castle/wish.ts`). In every four:

- two are the page's own, with nothing asked for: any symmetry and wall, with magic 2;
- one is built round the heist of its seed, as the page makes it while its *Heist* switch is on ([CRITICAL_ROUTE.md](CRITICAL_ROUTE.md));
- one was asked something of, in turn: grand rooms on a crag with a gatehouse, usual rooms and nothing grand, a coast with a moat, magic 3 with two stairwells, a river with a barbican, three scales, a gorge with many walkways and buttresses, a symmetric core with a porch, a small castle, and the smallest there is.

Seeds go up by 7,919 from the first. The report links to each castle by its own address.

## The checks

**A back of a face counts only where it shows.** The graphics chip draws no backs of faces, so the player sees the first front face along a look. Where one lies within 60 cm behind the back that was met first (a sheet of stone seen from both sides has two faces in one place; one wall's face pokes into another's from behind), nothing shows, and it is not counted (the vault builder's finding, #82). Every check that reports backs of faces, below, keeps to this.

Each is in `tools/hunt/`, takes a castle and gives findings: a kind, a place in plan (x and y on the ground, z up, in grid units of 2 m), what it is, and a size. Findings of one kind within 1 unit of each other are one fault. Each kind has a visibility, 1 to 3 (`finding.ts`), and the report ranks them by visibility times the share of castles that have them.

| Check | Finds | How |
|---|---|---|
| `look` | hole, back face, unseen room | `look` in `test/helpers/castleChecks.ts`: 60 looks from every cell of every room with a ceiling. A look that meets nothing where no outside is in sight is a hole; one that meets the back of a face sees through a crack into the stone; one that meets a room the page does not draw from there sees what will not be drawn. |
| `dense look` | back face | Looks from many more places in every room with a ceiling, on each of its storeys (it is noisy: after #82 the finds sampled in pictures were hairlines at columns and arches that do not show at walking distance, so judge by pictures): at the player's eye over the middle of each cell and a third and two thirds of the way to each corner, 160 ways, mostly up. It finds the gaps that the first `look` passes by, such as Ed's in seed 427942 (corridor-64, where a vault, a wall's end and the arch over a diagonal way fail to meet by a pushed-in corner), and takes most of the hunt's time: about 20 s a castle. |
| `vaults` | vault gap | Looks up at every ceiling, from the middle of each cell and half way to each corner, straight up and in two rings at 25° and 50°: it must meet the room's own ceiling from the front, or what can be seen from there. Under great arches over open space too, from what stands under them. |
| `vault seams` | vault seam | Looks straight up from either side of every way between two cells of one room, 5 cm from it, at the player's eye: the two cells' vaults must meet at one height (within 10 cm, beams of timber ceilings aside), both seen from the front. And round each corner that cells of one room share, from 3 to 40 cm off, whatever is seen must be seen from the front. |
| `vault steps` | vault step | Looks straight up from places 12 cm apart, kept 18 cm in from each cell's edges, away from arches and piers: two neighbours whose ceilings differ by more than 70 cm are where vaults or webs meet at different heights. |
| `z-fighting` | z-fighting | Faces of different materials in the same plane (within 1 mm), facing the same way and overlapping by more than 0.002 square units, flicker. The castle keeps faces that must not flicker 4 mm apart or more (a threshold is sunk 0.002 under its floor), which the depth buffer tells apart up to 40 units off, so those are not counted. |
| `floating` | floating piece | Joins each mesh's faces into pieces by the corners they share: a piece of up to 2,000 faces that comes within 1 cm of no other face, and of no land, touches nothing. Its size is how far it is from anything, in centimetres: a hair over a post does not show, and a stone in mid-air does. |
| `degenerate` | degenerate triangle | Triangles with no area, or a corner that is not a number. |
| `routes` | stuck on a route | `walkEveryRoute`'s walk on the castle on its land: up the road and each route to the top room. |
| `heist` | heist plan | In a castle built round a heist, the plan that the page tells, by the plan's own rules (`src/heist/checkPlan.ts`), one of which is that its ways can be walked. |
| `rooms` | room unreachable | Walks from the gate to one step inside every room but stairs, by the shortest way through the plan's openings and stairs, taking a way through a chamber last (a chamber's furniture keeps clear only of the plan's own routes). It walks from the middle of one way through to the next, as `walkTo` does, and where it sticks on one floor it looks for a way round on squares 8 cm across, each free if the player's body fits there with a floor under it. A find says which prop stands nearest. From one cell of a room to the next it goes round whatever stands on the open floor between them, or on past it: only doors, stairs and the steps into a sunken hall have to be gone through. It takes neither galleries nor straight stairs down, so a room that only those lead to is not walked to, and is no find. |
| `prop overlaps` | props overlap | Solid props' blocks, 1 cm smaller all round, that overlap. |
| `props in stone` | prop in stone | Solid props' blocks, 3 cm smaller and lifted 5 cm off the floor, that meet the stone. Doors and railings, which stand against walls, are left out. |
| `props in doorways` | prop in doorway | Solid props but doors in the way between two rooms: as wide as the way through (`wayThrough`), 40 cm out to each side, up to 2 m. |
| `road` | prop on road | Trees, and solid props, on the road up to the gate. |

## In `npm test`

`test/faultHunter.test.ts` plants a fault of each kind in a small castle (a block of stone in the air, a rug of slates on a floor, a piece taken out of a ceiling, a chest in a doorway, in a wall and in another chest, a tree on the road, a heist with no plan) and checks that the hunter finds it where it was planted, and not before. It also hunts three castles, one of each sort above, for the kinds of fault that hardly any castle has (holes, props in each other or in the stone, anything on the road, and a heist that breaks its rules), and fails on any. `test/foundByTheHunter.test.ts` keeps castles that had a fault it found. It keeps to vitest's own limits, 5 s for a test and 10 s for a hook: each castle's plan, stone and land are made in hooks of their own, and each check is a test of its own.

## What it does not do yet

- It finds what can be measured from the data. Faces poking through other faces, ribs that end in mid-air but touch something at their other end, and the moat and water against their banks are not looked for.
- The walk round is on one floor only: on a stair the walker goes straight, as the routes' own tests do.
- `look` and `vaults` look from fixed places, so a small crack seen only from somewhere else is missed.
