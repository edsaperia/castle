// The page's sketches: each feature on cells of the sketch grid, with the cuts that make those cells.
import { completeCells, H, makeCutMap, type Cell, type Cut, type Point, type Region } from '../grid/grid';
import { arcadeOpening, cellWalls, doorway, lancet, type ArchShape, type Opening } from './arches';
import { battlements, wallWalk } from './battlements';
import { highBridge } from './bridges';
import { buttress, flyingButtress } from './buttresses';
import { cathedral, cathedralPlan } from './cathedral';
import { gallery } from './galleries';
import { FIGURE_HEIGHT, FLOOR_HEIGHT as FLOOR, FLOOR_SLAB, LONG_EDGE, WALL_THICKNESS } from './measures';
import { covering, figure, prism, slopedPrism, type Part } from './parts';
import { edgesOf, facesTowards, insetOutline, sidesOf } from './plan';
import { broachSpire, octagonalSpire, pinnacles } from './spires';
import { spiralStair, straightStair } from './stairs';
import { ribVault } from './vaults';

export interface Sketch {
  readonly id: string;
  readonly name: string;
  /** How it fits the grid, in a line. */
  readonly fit: string;
  /** Where the camera looks from, in plan coordinates (z up). */
  readonly from: readonly [number, number, number];
  /** What the button that takes the covering off calls it, and whether it starts on. */
  readonly cover?: { readonly name: string; readonly on: boolean };
  build(): SketchModel;
}

export interface SketchModel {
  /** The cells the feature stands on, and every cell round them, drawn as lines on the ground. */
  readonly cells: readonly Cell[];
  readonly around: readonly Cell[];
  readonly parts: readonly Part[];
}

const centreOf = ({ u, v }: Cell): Point => [u * H, v * H];
const EAST: Point = [Math.SQRT1_2, Math.SQRT1_2];
const NORTH: Point = [-Math.SQRT1_2, Math.SQRT1_2];
const SOUTH: Point = [Math.SQRT1_2, -Math.SQRT1_2];
/** A point by its distances along the grid's two diagonals, the ways a row of tilted squares runs. */
const diagonal = (east: number, north: number): Point => [east * EAST[0] + north * NORTH[0], east * EAST[1] + north * NORTH[1]];
/** The ground plan names cells by steps along the diagonals; this gives the cell's id. */
const tiltedId = (east: number, north: number) => {
  const [u, v] = [east - north, east + north];
  return `${u % 2 === 0 ? 'main' : 'gap'}:${u},${v}`;
};
const person = (p: Point, base = 0) => figure(p, base, FIGURE_HEIGHT);
const floorOf = (cell: Cell): Part => ({ tone: 'floor', geometry: prism(cell.outline, -0.06, 0) });

/** Lays out a region and picks the cells a sketch stands on, in the order asked for. */
function layOut(region: Region, cutOf: (u: number, v: number) => Cut, ids: readonly string[]) {
  const around = completeCells(makeCutMap(region, cutOf));
  const cells = ids.map((id) => {
    const cell = around.find((each) => each.id === id);
    if (!cell) throw new Error(`no complete cell ${id}`);
    return cell;
  });
  return { around, cells };
}

const patch = (reach: number): Region => ({ u0: -reach, v0: -reach, columns: 2 * reach, rows: 2 * reach });
const octagonAlone = () => layOut(patch(2), () => 'octagon', ['main:0,0']);
const squareAlone = () => layOut(patch(2), () => 'even', ['main:0,0']);
/** An octagon at (0, 0) and a tilted square at (4, 0), with joining cells between. */
const octagonAndSquare = () => layOut({ u0: -2, v0: -3, columns: 8, rows: 6 }, (u) => (u < 2 ? 'octagon' : 'even'), ['main:0,0', 'main:4,0']);
const squareRow = (count: number, rows: readonly number[] = [0]) => {
  const ids = rows.flatMap((north) => Array.from({ length: count }, (_, east) => tiltedId(east, north)));
  return layOut({ u0: -3, v0: -2, columns: count + 5, rows: count + 5 }, () => 'even', ids);
};
const alternately = (i: number): ArchShape => (i % 2 === 0 ? 'round' : 'pointed');

/** A vault, on walls with an arch in every edge long enough for one. */
function vaulted(cell: Cell, base = 0, top = FLOOR): Part[] {
  return [
    ...cellWalls(cell.outline, base, top - base, (_, length) => (length < 0.8 ? [] : [arcadeOpening(length, 'pointed')])),
    ...ribVault(insetOutline(cell.outline, WALL_THICKNESS), centreOf(cell), { base, top }),
  ];
}

const doorways = (): SketchModel => {
  const { around, cells } = octagonAndSquare();
  return {
    around, cells,
    parts: [
      ...cells.flatMap((cell) => [
        floorOf(cell),
        ...cellWalls(cell.outline, 0, FLOOR, (i, length) => [doorway(length, alternately(i))]),
        ...person(centreOf(cell)),
      ]),
    ],
  };
};

const arcades = (): SketchModel => {
  const { around, cells } = layOut(
    { u0: -3, v0: -3, columns: 9, rows: 9 }, (u, v) => (u < 1 && v < 1 ? 'octagon' : 'even'),
    ['main:0,0', 'main:2,2', 'gap:3,3', 'main:4,4'],
  );
  return {
    around, cells,
    parts: cells.flatMap((cell, index) => [
      floorOf(cell),
      // The octagon has an arch on every edge; the row is open to its next bay and has an arcade down each side.
      ...cellWalls(cell.outline, 0, FLOOR, (i, length) =>
        (index === 0 ? [arcadeOpening(length, alternately(i))]
          : facesTowards(cell.outline, i, NORTH) ? [arcadeOpening(length, 'round')]
            : facesTowards(cell.outline, i, SOUTH) ? [arcadeOpening(length, 'pointed')] : null)),
      ...(index === 1 ? person(centreOf(cell)) : []),
    ]),
  };
};

const vaultOver = (lay: () => ReturnType<typeof layOut>) => (): SketchModel => {
  const { around, cells } = lay();
  return { around, cells, parts: cells.flatMap((cell) => [floorOf(cell), ...vaulted(cell), ...person(centreOf(cell))]) };
};

/** Four octagons and the diamond between them, joined into one room two floors high. */
const joinedHall = (): SketchModel => {
  const { around, cells } = layOut({ u0: -2, v0: -2, columns: 6, rows: 6 }, () => 'octagon', ['main:0,0', 'main:2,0', 'main:2,2', 'main:0,2', 'gap:1,1']);
  const top = 2 * FLOOR;
  const parts = cells.flatMap((cell, index): Part[] => {
    const { outline, neighbours } = sidesOf(cell, cells);
    const joined = neighbours.map((id) => id !== undefined);
    return [
      floorOf(cell),
      ...cellWalls(outline, 0, FLOOR, (i, length) => (joined[i] ? null : i % 2 === 0 ? [doorway(length, 'pointed')] : [])),
      ...cellWalls(outline, FLOOR, FLOOR, (i) => (joined[i] ? null : [lancet(0.42, 0.1, 0.78 * FLOOR)])),
      ...ribVault(insetOutline(outline, joined.map((is) => (is ? 0 : WALL_THICKNESS))), centreOf(cell), { base: 0, top }),
      ...(index < 2 ? person(centreOf(cell)) : []),
    ];
  });
  return { around, cells, parts };
};

/** A ring of twelve tilted squares, two floors high, round a court of four that is open to the sky. */
const courtyard = (): SketchModel => {
  const steps = [0, 1, 2, 3];
  const places = steps.flatMap((north) => steps.map((east) => ({ east, north })));
  const isCourt = ({ east, north }: { east: number; north: number }) => east % 3 !== 0 && north % 3 !== 0;
  const { around, cells } = layOut({ u0: -5, v0: -2, columns: 10, rows: 10 }, () => 'even', places.map(({ east, north }) => tiltedId(east, north)));
  const court = new Set(cells.filter((_, i) => isCourt(places[i])).map(({ id }) => id));
  const parts = cells.flatMap((cell, index): Part[] => {
    if (court.has(cell.id)) return [floorOf(cell), ...(index === 5 ? person(centreOf(cell)) : [])];
    const { outline, neighbours } = sidesOf(cell, cells);
    const facesCourt = neighbours.map((id) => id !== undefined && court.has(id));
    const outside = neighbours.map((id) => id === undefined);
    const outer = (floor: number) => cellWalls(outline, floor * FLOOR, FLOOR, (i) =>
      (outside[i] ? [floor === 0 && index === 1 ? doorway(LONG_EDGE, 'pointed') : lancet(0.3, 0.6, 0.72 * FLOOR)] : null));
    return [
      floorOf(cell),
      ...gallery(outline, 0, (i) => facesCourt[i]),
      ...outer(0), ...outer(1),
      ...covering([
        { tone: 'floor', geometry: prism(cell.outline, 2 * FLOOR - FLOOR_SLAB, 2 * FLOOR) },
        ...battlements(outline, 2 * FLOOR, (i) => outside[i]),
      ]),
    ];
  });
  return { around, cells, parts };
};

const spiralStairSketch = (): SketchModel => {
  const { around, cells } = octagonAlone();
  const [cell] = cells;
  const landing = 6;
  const near = (i: number) => i === 5 || i === 6 || i === 7 || i === 4;
  const wall = (i: number, length: number): Opening[] => (i === landing ? [doorway(length, 'pointed')] : i === 2 ? [lancet(0.24, 0.8, 1.6)] : []);
  const walls = [0, 1].flatMap((floor) => [
    ...cellWalls(cell.outline, floor * FLOOR, FLOOR, (i, length) => (near(i) ? null : wall(i, length))),
    ...covering(cellWalls(cell.outline, floor * FLOOR, FLOOR, (i, length) => (near(i) ? wall(i, length) : null))),
  ]);
  return { around, cells, parts: [floorOf(cell), ...walls, ...spiralStair(cell.outline, centreOf(cell), landing, 0, 2), ...person([0.1, -0.75])] };
};

const straightStairSketch = (): SketchModel => {
  const { around, cells } = squareRow(3);
  const [top] = cells.slice(2);
  return {
    around, cells,
    parts: [
      ...cells.map(floorOf),
      // The back wall is on the side away from the camera; the stair climbs along it, over two cells.
      ...cells.flatMap((cell) => cellWalls(cell.outline, 0, 2 * FLOOR, (i) => (facesTowards(cell.outline, i, SOUTH) ? [] : null))),
      ...straightStair(diagonal(-LONG_EDGE / 2, -LONG_EDGE / 2), diagonal(1.5 * LONG_EDGE, -LONG_EDGE / 2), 0),
      ...cellWalls(top.outline, 0, FLOOR - FLOOR_SLAB, (i, length) => (facesTowards(top.outline, i, SOUTH) ? null : [arcadeOpening(length, 'pointed')])),
      { tone: 'floor', geometry: prism(top.outline, FLOOR - FLOOR_SLAB, FLOOR) },
      ...person(diagonal(LONG_EDGE / 2, 0.55 * LONG_EDGE)),
      ...person(centreOf(top), FLOOR),
    ],
  };
};

const battlementsSketch = (): SketchModel => {
  const octagonCuts = (u: number, v: number) => (u === 0 || u === -1) && (v === 0 || v === -1);
  const { around, cells } = layOut(
    { u0: -3, v0: -3, columns: 9, rows: 9 }, (u, v) => (octagonCuts(u, v) ? 'octagon' : 'even'),
    ['main:0,0', 'gap:1,1', 'main:2,2', 'gap:3,3'],
  );
  const [tower, ...curtain] = cells;
  const deck = 2 * FLOOR;
  const blind = (length: number): Opening[] => [arcadeOpening(length, 'pointed')];
  return {
    around, cells,
    parts: [
      ...cells.map(floorOf),
      ...cellWalls(tower.outline, 0, 3 * FLOOR, () => [lancet(0.16, 4.7, 5.5)]),
      wallWalk(tower.outline, 3 * FLOOR),
      { tone: 'floor', geometry: prism(insetOutline(tower.outline, WALL_THICKNESS), 3 * FLOOR - 0.35, 3 * FLOOR - 0.25) },
      ...battlements(tower.outline, 3 * FLOOR),
      ...curtain.flatMap((cell): Part[] => {
        const { outline, neighbours } = sidesOf(cell, cells);
        const outside = neighbours.map((id) => id === undefined);
        const walls = (base: number) => cellWalls(outline, base, FLOOR, (i, length) => (outside[i] ? blind(length) : null));
        return [
          ...walls(0), ...walls(FLOOR),
          { tone: 'wall', geometry: prism(insetOutline(outline, outside.map((is) => (is ? WALL_THICKNESS : 0))), 0, deck) },
          { tone: 'floor', geometry: prism(cell.outline, deck, deck + 0.02) },
          ...battlements(outline, deck, (i) => outside[i]),
        ];
      }),
      ...person(centreOf(curtain[1]), deck),
      ...person([-0.8, 0], 3 * FLOOR),
    ],
  };
};

const gallerySketch = (): SketchModel => {
  const { around, cells } = squareRow(3, [0, 1]);
  return {
    around, cells,
    parts: cells.flatMap((cell, i): Part[] => {
      const isGallery = i >= 3;
      return [
        floorOf(cell),
        // The hall, to the south, is open to the full two floors, so it needs only its floor here.
        ...(isGallery ? gallery(cell.outline, 0, (edge) => facesTowards(cell.outline, edge, SOUTH)) : []),
        ...(isGallery ? [0, 1].flatMap((floor) =>
          cellWalls(cell.outline, floor * FLOOR, FLOOR, (edge) => (facesTowards(cell.outline, edge, NORTH) ? [lancet(0.4, 0.5, 0.75 * FLOOR)] : null))) : []),
        ...(i === 1 ? person(centreOf(cell)) : []),
        ...(i === 4 ? person(diagonal(LONG_EDGE * 1.23, LONG_EDGE * 0.8), FLOOR) : []),
      ];
    }),
  };
};

const buttressSketch = (): SketchModel => {
  const { around, cells } = squareRow(3);
  const height = 1.5 * FLOOR;
  const foot = (east: number) => diagonal((east - 1 / 2) * LONG_EDGE, -LONG_EDGE / 2);
  return {
    around, cells,
    parts: [
      ...cells.flatMap((cell) => [
        floorOf(cell),
        ...cellWalls(cell.outline, 0, height, (edge) => (facesTowards(cell.outline, edge, SOUTH) ? [lancet(0.56, 0.7, 2.4)] : null)),
      ]),
      ...[0, 1, 2, 3].map((east) => buttress(foot(east), SOUTH, 0, height)),
      ...person(diagonal(LONG_EDGE, -LONG_EDGE)),
    ],
  };
};

const flyingButtressSketch = (): SketchModel => {
  const { around, cells } = squareRow(2, [0, -1]);
  const eaves = FLOOR;
  const rise = 0.3 * FLOOR;
  return {
    around, cells,
    parts: [
      ...cells.flatMap((cell, i): Part[] => {
        const isNave = i < 2;
        if (isNave) {
          return [
            floorOf(cell),
            ...cellWalls(cell.outline, 0, FLOOR, (edge, length) => (facesTowards(cell.outline, edge, SOUTH) ? [arcadeOpening(length, 'pointed')] : null)),
            ...cellWalls(cell.outline, FLOOR, FLOOR, (edge) => (facesTowards(cell.outline, edge, SOUTH) ? [lancet(0.6, 0.42 * FLOOR, 0.82 * FLOOR)] : null)),
          ];
        }
        const roofAt = (p: Point) => eaves + 0.03 + rise * (1 + ((p[0] * NORTH[0] + p[1] * NORTH[1]) + LONG_EDGE / 2) / LONG_EDGE);
        return [
          floorOf(cell),
          ...cellWalls(cell.outline, 0, FLOOR, (edge) => (facesTowards(cell.outline, edge, SOUTH) ? [lancet(0.6, 0.45, 0.8 * FLOOR)] : null)),
          ...covering([{ tone: 'roof', geometry: slopedPrism(cell.outline, eaves, roofAt) }]),
        ];
      }),
      ...[0, 1, 2].flatMap((east) => flyingButtress(diagonal((east - 1 / 2) * LONG_EDGE, -LONG_EDGE / 2), SOUTH, LONG_EDGE, 0, eaves, 1.86 * FLOOR)),
      ...person(diagonal(LONG_EDGE / 2, -2.6 * LONG_EDGE)),
    ],
  };
};

/** A tower two floors high under a spire, with belfry openings in the upper floor. */
const spireOn = (lay: () => ReturnType<typeof layOut>, spire: (cell: Cell, base: number) => Part[], openings: (length: number) => Opening[]) =>
  (): SketchModel => {
    const { around, cells } = lay();
    const [cell] = cells;
    return {
      around, cells,
      parts: [
        floorOf(cell),
        ...cellWalls(cell.outline, 0, FLOOR, (i, length) => (i === 3 ? [doorway(length, 'pointed')] : [])),
        ...cellWalls(cell.outline, FLOOR, FLOOR, (_, length) => openings(length)),
        ...spire(cell, 2 * FLOOR),
        ...person([1.6, -1.9]),
      ],
    };
  };

const bridgeSketch = (): SketchModel => {
  const { around, cells } = layOut({ u0: -2, v0: -2, columns: 10, rows: 4 }, () => 'octagon', ['main:0,0', 'main:6,0']);
  const deck = 3 * FLOOR;
  const door = doorway(1, 'pointed');
  return {
    around, cells,
    parts: [
      ...cells.flatMap((cell, index): Part[] => {
        const facing = edgesOf(cell.outline).findIndex(({ from, to }) => {
          const x = index === 0 ? H : 6 * H - H;
          return Math.abs(from[0] - x) < 1e-9 && Math.abs(to[0] - x) < 1e-9;
        });
        return [
          floorOf(cell),
          ...cellWalls(cell.outline, 0, deck, (i) => (i === facing ? [] : [lancet(0.18, 1.2, 1.9), lancet(0.18, 3.6, 4.4)])),
          ...cellWalls(cell.outline, deck, FLOOR, (i) => [i === facing ? door : lancet(0.4, 0.4, 0.8 * FLOOR)]),
          ...octagonalSpire(cell.outline, centreOf(cell), deck + FLOOR, 2.6 * FLOOR, 0.2),
          ...pinnacles(cell.outline, deck + FLOOR, 1.2),
        ];
      }),
      ...highBridge([H, -1 / 2], [5 * H, -1 / 2], 1, deck),
      ...person([3 * H, 0], deck),
      ...person([3 * H, -1.2]),
    ],
  };
};

const cathedralSketch = (): SketchModel => {
  const { cells, around } = cathedralPlan();
  return { cells: cells.map(({ cell }) => cell), around, parts: [...cathedral(), ...person(diagonal(-9.4, 0))] };
};

export const SKETCHES: readonly Sketch[] = [
  {
    id: 'cathedral', name: 'Cathedral', from: [0.2, -1, 0.75], cover: { name: 'Roofs and vaults', on: true },
    fit: 'A nave, aisles and transepts of tilted squares, running along the grid’s diagonal. An octagon makes the crossing tower, and three quarters of another the apse.',
    build: cathedralSketch,
  },
  {
    id: 'doorways', name: 'Doorways', from: [0.35, -1, 0.75],
    fit: 'Round and pointed doorways in turn: 0.6 wide on an octagon’s edge of 1, and 1 wide on a tilted square’s edge of 1.707.',
    build: doorways,
  },
  {
    id: 'arcades', name: 'Arcades', from: [0.9, -0.75, 0.6],
    fit: 'Each arch fills its edge but for half a pier at each end: 0.66 wide on an edge of 1, and 1.367 wide on an edge of 1.707.',
    build: arcades,
  },
  {
    id: 'octagon-vault', name: 'Octagon vault', from: [0.45, -1, 0.95], cover: { name: 'Webs', on: false },
    fit: 'Eight ribs from the octagon’s corners to its middle, with a pointed arch on every edge.',
    build: vaultOver(octagonAlone),
  },
  {
    id: 'square-vault', name: 'Square vault', from: [0.45, -1, 0.95], cover: { name: 'Webs', on: false },
    fit: 'A four-part vault on a tilted square. Its diagonal ribs are true half circles, and it needs a wall or arch on all four edges.',
    build: vaultOver(squareAlone),
  },
  {
    id: 'half-octagon-vault', name: 'Half octagon vault', from: [0.2, -1, 1], cover: { name: 'Webs', on: false },
    fit: 'The joining cell from Ed’s sketch, with seven ribs to one middle. Its two edges of 0.5 are too short for an arch, so they stay solid.',
    build: vaultOver(() => layOut(patch(2), (u) => (u < 0 ? 'even' : 'octagon'), ['main:0,0'])),
  },
  {
    id: 'joined-hall', name: 'Joined hall', from: [0.5, -1, 1.1], cover: { name: 'Webs', on: false },
    fit: 'Four octagons and the diamond between them, joined into one room two floors high. Each cell keeps its own vault, and columns stand only where cells meet.',
    build: joinedHall,
  },
  {
    id: 'courtyard', name: 'Courtyard', from: [0.1, -1, 1.15], cover: { name: 'Roof walk', on: true },
    fit: 'Twelve tilted squares ring a court of four that is open to the sky. The ring carries the arches, so the court itself needs nothing.',
    build: courtyard,
  },
  {
    id: 'spiral-stair', name: 'Spiral stair', from: [0.15, -1, 0.7], cover: { name: 'Near walls', on: false },
    fit: 'One turn of the octagon climbs one floor: a landing on one side, then three steps to each of the other seven. Every floor’s door is on the same side.',
    build: spiralStairSketch,
  },
  {
    id: 'straight-stair', name: 'Straight stair', from: [-0.75, 0.9, 0.6],
    fit: 'Twenty steps across two tilted squares climb one floor, along the wall. The third square is the landing.',
    build: straightStairSketch,
  },
  {
    id: 'battlements', name: 'Battlements', from: [0.95, -0.8, 0.6],
    fit: 'Two crenels on an edge of 1 and three on an edge of 1.707, with a merlon turning every corner. The curtain wall is one cell thick, with its walk on top.',
    build: battlementsSketch,
  },
  {
    id: 'gallery', name: 'Gallery', from: [0.9, -0.85, 0.55],
    fit: 'An upper walkway along a row of tilted squares, with two arches above each wide one, open to a hall two floors high.',
    build: gallerySketch,
  },
  {
    id: 'buttress', name: 'Buttress', from: [1, -0.6, 0.5],
    fit: 'Buttresses stand where two cells meet along an outside wall, and reach 0.45 past the edge into the cell outside.',
    build: buttressSketch,
  },
  {
    id: 'flying-buttress', name: 'Flying buttress', from: [1, -0.35, 0.35], cover: { name: 'Aisle roof', on: true },
    fit: 'Each half arch leaps one tilted square, 1.707, from the high wall to a pier that stands 0.4 past the aisle’s outer edge.',
    build: flyingButtressSketch,
  },
  {
    id: 'octagonal-spire', name: 'Octagonal spire', from: [0.45, -1, 0.35],
    fit: 'Eight faces on the octagon’s eight edges, with a pinnacle in every corner.',
    build: spireOn(octagonAlone,
      (cell, base) => [...octagonalSpire(cell.outline, centreOf(cell), base, 3 * FLOOR, 0.2), ...pinnacles(cell.outline, base, 1.3)],
      () => [lancet(0.4, 0.3, 0.85 * FLOOR)]),
  },
  {
    id: 'broach-spire', name: 'Broach spire', from: [0.8, -1, 0.35],
    fit: 'Square at the foot, and octagonal once its four broaches die into it. Its octagon has edges of 0.67, not the grid’s 1.',
    build: spireOn(squareAlone,
      (cell, base) => broachSpire(cell.outline, centreOf(cell), base, 2.3 * FLOOR),
      () => [0.3, 0.7].map((at) => lancet(0.42, 0.3, 0.85 * FLOOR, at))),
  },
  {
    id: 'high-bridge', name: 'High bridge', from: [0.35, -1, 0.3],
    fit: 'One round arch between the facing edges of two octagon towers, over two empty cells, with a walkway one edge wide.',
    build: bridgeSketch,
  },
];
