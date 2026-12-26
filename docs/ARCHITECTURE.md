# Architectural features on the sketch grid

What we learned by building each feature on the grid's cells: what it stands on, its sizes, what it needs from its neighbours, and what didn't fit. It is raw material for the piece rules (stage 3 of [GENERATOR.md](GENERATOR.md)); it is not the rules, and the shapes are sketches, not final art.

The sketches are on the page `architecture.html`, one button each. The code is `src/architecture/`, and the page's list is `sketches.ts` there.

Sizes are in grid units: an octagon's edge is 1 and a tilted square's 1.707. To picture them, take a unit as 2 m. An octagon is then 4.8 m across, and the red figure, 0.85 tall, is a person of 1.7 m. That scale is a proposal too.

## Floor height

**Proposed: 2** (4 m). It is one constant, `FLOOR_HEIGHT` in `src/architecture/measures.ts`. These three heights were built and compared:

| | 1.707 (a tilted square's edge) | **2** | 2.414 (an octagon's width) |
|---|---|---|---|
| Bottom of the ribs, square vault | 0.57, waist high | 0.86, head high | 1.28 |
| Spiral stair, one turn, 22 risers | 0.078 each | 0.091 each (18 cm) | 0.110 each (22 cm, steep) |
| Straight stair over two tilted squares | 27° | 30° | 35° |
| Proportion of a tilted-square room | a cube | a little tall | tall |

At 1.707 the vaults come down too low to walk near the walls. At 2.414 everything works, but the stairs are steep and the lower rooms lose their sense of closeness. A room can be several floors high in any case, so the floor height need not make rooms grand.

## Rules that came up everywhere

- **A wall belongs to one cell** and stands inside its outline, 0.12 thick. Two rooms that share an edge need one wall between them, so something must decide which cell carries it. In these sketches the taller or more important room does.
- **Rooms join cells.** A room is a set of cells. Its walls are the edges whose neighbour is not in the room; every other edge is open. `sidesOf` in `plan.ts` works this out for any mixture of cuts, dividing an edge where its neighbour changes.
- **Rooms differ in height.** A wall between a two-floor room and a one-floor room is an arcade below and a window above. A room open to the sky has no vault, so it needs nothing from its neighbours except a wall or arcade round it.
- **Straight lines follow the diagonals.** Tilted squares line up in rows at 45° to the grid's numbering, so long straight walls, naves and curtain walls run that way. A row of octagons lines up along the numbering instead, but its outside wall is scalloped.
- **Edges of 0.5 appear** where cuts change along a line. No door, window or arch fits them. They want solid wall.

## Features

### Arches: doorways and arcades

- **Stands on:** any edge of 1 or 1.707.
- **Sizes:** a doorway is 0.6 wide on an edge of 1 and 1 wide on 1.707. An arcade's arch leaves half a pier, 0.17, at each end, so it is 0.66 or 1.367 wide, and two bays in a row share a pier of 0.34.
- **Needs:** an arcade needs its neighbour along the wall to be an arcade or a solid pier, or it ends on half a pier.
- **Didn't fit:** a true pointed arch (as tall above its springing as √3/2 of its width) on the longer edge would come within a hand of the next floor, so the arcade's is pressed down to 1.0 of rise. Round arches on the two edges reach different heights from the same springing; pointed ones can be made to match, which is a reason to prefer pointed arches where edges mix.

### Vaults

- **Stand on:** any cell. A rib rises from each corner to the middle, and a curved web covers each edge.
- **Sizes:** every rib of one vault rises as far as the shortest is long, so that rib is a true quarter circle. The rise is 1.037 over a tilted square, 1.177 over an octagon and 1.037 over the half octagon. The middle is 0.1 below the floor above.
- **Need:** a wall or an open arch on every edge, and something at every corner to carry a rib: a shaft on a wall, or a column where cells are open to each other.
- **The half octagon works.** It has seven ribs, unequal, meeting off the centre of the shape but looking natural. Its two edges of 0.5 are solid.
- **Taller rooms** keep the same vault on taller shafts.
- **Didn't fit:**
  - **Vaults side by side don't meet** when their cells differ. In the joined hall the octagons' ribs start at 2.72 and the diamond's at 3.19, so along a shared open edge there are two arches, one above the other, with a gap. The piece rules need one agreed arch for each *edge*, which both cells' vaults then follow.
  - A cell with a step in its outline (a gap cell on a line of odd numbers) has an edge that points straight at its middle, and no web can cover that. Beside the cathedral's crossing, the plain square vault is used instead and cut short at the octagon.

### Staircases

- **Spiral stair:** stands in one octagon. One side is a level landing, and the other seven have three steps each: 21 steps and 22 risers of 0.091 for one floor. Every floor's door is on the same side, one above another. It needs doors only on the landing's side, and the cell above and below must be stair too.
- **Straight stair:** 20 risers of 0.1 over two tilted squares (3.414), 0.9 wide, along a wall. It needs a third cell at the top for a landing and open space above both of its own, so it takes two cells on two floors.
- **Didn't fit:** a straight stair over one tilted square would climb at 50°, a ladder. Across an octagon and diamonds it would be too narrow: the diamond between is 1 wide with its walls.

### Battlements and wall-walks

- **Stand on:** any outside edge, at the top of a wall.
- **Sizes:** 2 crenels on an edge of 1 (repeating every 0.5), 3 on 1.707 (every 0.569) and 1 on 0.5. A merlon turns every corner. The parapet is 0.3 high at the crenels and 0.65 at the merlons.
- **Need:** a walk behind. A curtain wall one tilted square thick has 1.5 of clear walk; an octagon tower has a ring 0.4 wide round its roof.
- **Didn't fit:** the two repeats differ by 14%, since 1 and 1.707 have no small common measure. It is hard to see unless you look for it. The wall-walk and the tower's top are not joined by a door or steps here.

### Galleries

- **Stand on:** a row of tilted squares beside a taller room, or a ring of them round a court.
- **Sizes:** a wide arch below and two arches above on each edge of 1.707, with a parapet of 0.4.
- **Need:** the room beside it must be at least two floors high, or open to the sky. The gallery cell carries both walls. It needs a stair somewhere along it.
- **Didn't fit:** at the inside corner of a ring, the two walls belong to different cells and touch only along a line, leaving a small notch behind the corner. A corner pier in the ring's corner cell would fill it.

### Buttresses and flying buttresses

- **Plain buttress:** stands where two cells meet along an outside wall. It is 0.26 wide and reaches 0.45 past the edge.
- **Flying buttress:** its half arch crosses one tilted square, 1.707, to a pier that reaches 0.4 past the aisle's outer edge. It is 0.16 thick, half in each of two neighbouring bays.
- **Need:** the cell outside must be open ground or a low roof. The flyer also needs the aisle to be at least one floor lower than the wall it props, with the aisle's roof meeting the wall below 0.3 of a floor.
- **Didn't fit:** both stand in a cell they don't own. The rules need a way for one cell to claim part of another.

### Spires and pinnacles

- **Octagonal spire:** stands on an octagon, 3 floors high here. With pinnacles it starts 0.2 in from the edge, which leaves them a ledge.
- **Broach spire:** stands on a tilted square, 2.3 floors high. Four half pyramids fill the square's corners and die into the octagon at 0.36 of the height.
- **Pinnacles:** 0.18 wide, in any corner of a tower's top, inside the outline.
- **Need:** nothing above. The tower below must reach clear of the roofs beside it.
- **Didn't fit:** the broach spire's octagon has edges of 0.67, not the grid's 1. It lines up with the grid's octagon in direction but is only two thirds of its size, so a tilted square cannot turn into a full octagon cell further up.

### High bridge

Not in the first list; added after Ed's reference pictures (2026-12-26), which all have tall slim towers and arches high up between them.

- **Stands on:** the facing edges of two octagon towers in a row, over two empty cells. It is one edge, 1, wide.
- **Sizes:** a round arch spanning 4.828, its top 0.3 below the walkway.
- **Needs:** towers at least one floor above the walkway, a doorway on the facing edge at that floor, and nothing tall in between.

### Joined hall and courtyard

Added for Ed's note that rooms will join cells, vary in height and may be open to the sky (2026-12-26).

- **Joined hall:** four octagons and the diamond between them, two floors high. The only columns are at the diamond's four corners, so it reads as one room, but the way from one octagon to the next is an opening of 1 between piers.
- **Courtyard:** twelve tilted squares, two floors of gallery, round a court of four with no roof.

## The cathedral

Twenty-one cells: a nave of four, eight aisle bays, two west towers, four transept bays, a choir, a crossing and an apse. The high rooms are two floors and the aisles one.

**What fits very well**

- Changing the cuts of four grid squares turns the crossing into an octagon. Its four diagonal edges face the nave, the choir and the transepts. Its other four edges land exactly on the corners where those rooms meet, which is where a crossing's piers belong.
- Changing three grid squares at the east end gives an apse that is three quarters of an octagon, joined to the choir along a full edge of 1.707.
- Flying buttresses land between bays, where the vault's ribs come down.

**What doesn't**

- **The nave is as narrow as its aisles.** A real nave is about twice as wide. One octagon can only sit in the middle of an odd number of rows, so a nave two cells wide could not line up with this crossing.
- **The crossing's arches are narrow:** 0.76 wide, against 1.467 between the nave's walls, so the crossing feels more like a gateway than an open space.
- **It must run along the diagonal.** East is up and to the right in plan.
- **The apse bulges** past the choir on both sides, leaving a thin wedge between it and the end of each choir aisle.
- **The west towers** stand in line with the aisles and are no wider than them.
