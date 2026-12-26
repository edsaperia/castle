# The castle generator

How Castle Game makes a castle, as Ed and the coordinator agreed it on 2026-12-25/26. The discussion, with every question and answer, is [issue #5](https://github.com/edsaperia/castle/issues/5). The pictures are on the coordinator's page *Square and octagon grids* (panels 22–27 are this grid).

## The pipeline

A castle is made in stages, from the big picture down (Ed, question 10). Each stage takes the previous stage's output, and each can be tested on its own.

1. **Castle recipe → topology.** The recipe is the set of properties asked for, such as "a special room at the top, three paths to it, mirror symmetry" (Ed, question 11: "I want to be able to ask for a castle with a certain set of properties and then it can be generated"). Its contents will change as the game design iterates. The topology is a graph of **destination rooms** and the **paths** between them, with no shapes or sizes yet.
2. **Topology → floor plan.** The graph is laid out on the sketch grid, floor by floor, with the symmetry the recipe asks for. This stage sets the cuts.
3. **Floor plan → cells.** Each cell gets its pieces, chosen by rules about which pieces may sit next to which (Ed, question 3: "Modular grid").

The **seed** is a whole number. The same recipe and seed always give the same castle. The generator's output is plain data, kept apart from the code that draws it in 3D.

## The sketch grid

The grid follows Ed's pencil sketch (question 8): a cell that is half a square standing on its point and half an octagon. Ed's ruling, question 9: "Use the sketch grid".

- **Pieces of the plan, in plan view:** octagons with edge 1; diamonds (squares turned 45°) with edge 1; tilted squares (also turned 45°) with edge 1 + 1/√2 ≈ 1.707; and joining cells, which mix them.
- **Grid squares.** The ground is divided into upright grid squares of side H = (1 + √2)/2 ≈ 1.207, half an octagon's width. Number their corners with whole numbers (u, v). A corner where u and v are both even is the centre of a **main cell**. A corner where both are odd is the centre of a **gap cell**. The other corners are edge midpoints. Each grid square has one main-cell centre and one gap-cell centre at opposite corners. So it holds one quarter of each of those two cells, divided by one straight **cut**:
  - **even cut:** along the diagonal joining the square's two edge-midpoint corners. The two quarters are equal triangles, and all-even cuts make a tiling of tilted squares;
  - **octagon cut:** a line parallel to that diagonal, moved towards the gap-cell centre. It meets the square's edges 1/√2 from the gap-cell centre. The main cell's quarter is an octagon quarter and the gap cell's is a diamond quarter. All octagon cuts make the classic tiling (octagons on main cells, diamonds on gap cells);
  - **offset octagon cut:** the same, moved towards the main-cell centre instead. Octagons go on gap cells and diamonds on main cells, so the classic tiling shifts by one step.
- **Any mixture of cuts tiles**, because each grid square is divided independently and its two pieces fill it. Neighbouring squares with different cuts can divide their shared edge at different places. The outline of a cell there turns a corner on that edge, and one cell's straight side can run along two neighbours. A cell whose four quarters all have the same kind is pure: octagon, diamond or tilted square. A mixed cell is a **joining cell**. Ed's sketch is the *half octagon*: two quarters tilted square, two quarters octagon. It appears where octagon cuts meet even cuts along a line through main-cell centres (even numbers). Where the line runs through gap-cell centres (odd numbers), the gap cells on it are joining cells instead, with a step in their outline between the diamond quarters and the larger ones.
- **Floors.** Each cell rises into a column, stacked in floors. The floor height is 2 units, and one unit is 2 m (Ed, 2026-12-26), so a storey is 4 m.
- **Symmetry.** The grid has the symmetries of a square: mirrors across the axes and the diagonals, and half and quarter turns about a main-cell centre, at most eightfold. It has no threefold or sixfold turns. So three paths can be mirror-symmetric (one in the middle and two mirrored) but not three identical paths at 120°.
