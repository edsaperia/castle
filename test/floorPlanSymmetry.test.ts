import { describe, expect, it } from 'vitest';
import { canCross, createFloorPlan } from '../src/floorplan/createFloorPlan';
import { findCrossings } from '../src/floorplan/crossings';
import type { FloorPlan, Room } from '../src/floorplan/floorPlan';
import { completeCells, type Point } from '../src/grid/grid';
import { DEFAULT_RECIPE, type CastleRecipe, type CurtainWall, type Symmetry, type SymmetryDegree } from '../src/recipe/recipe';
import { gather, roomAt, spotKey, spotsOf, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

/**
 * What each kind does to a cell's two corner numbers, u across the plan and v up it, written out by hand. The front
 * gate looks down and to the left, so the mirror through it swaps the two numbers.
 */
const IMAGES: Record<Exclude<Symmetry, 'none'>, ((u: number, v: number) => [number, number])[]> = {
  mirror: [(u, v) => [v, u]],
  axisMirror: [(u, v) => [-u, v]],
  halfTurn: [(u, v) => [-u, -v]],
  quarterTurn: [(u, v) => [-v, u], (u, v) => [-u, -v], (u, v) => [v, -u]],
  twoMirrors: [(u, v) => [v, u], (u, v) => [-v, -u], (u, v) => [-u, -v]],
  fourMirrors: [(u, v) => [v, u], (u, v) => [-v, -u], (u, v) => [-u, v], (u, v) => [u, -v], (u, v) => [-v, u], (u, v) => [-u, -v], (u, v) => [v, -u]],
  // What holds exactly is its quarter turn.
  eightfold: [(u, v) => [-v, u], (u, v) => [-u, -v], (u, v) => [v, -u]],
};
type Kind = keyof typeof IMAGES;
const KINDS = Object.keys(IMAGES) as Kind[];
const DEGREES: SymmetryDegree[] = ['outline', 'routes', 'core', 'nearly', 'full'];
const WALLS: CurtainWall[] = ['square', 'octagonal', 'irregular', 'concentric'];

/** A cell's name, moved. Its family stays the same: both its numbers are even, or both odd. */
const move = (cell: string, image: (u: number, v: number) => [number, number]) => {
  const [family, at] = cell.split(':');
  const [u, v] = at.split(',').map(Number);
  // Adding 0 turns −0 into 0.
  return `${family}:${image(u, v).map((n) => n + 0).join(',')}`;
};

/** Every kind with every degree, over all the walls, 2 to 9 floors, and every number of paths the kind can have. */
const CASTLES = KINDS.flatMap((symmetry, k) => DEGREES.flatMap((symmetryDegree, d) => [0, 1].map((turn) => {
  const possible = { mirror: [2, 3, 5, 8], axisMirror: [2, 4, 6, 8], halfTurn: [2, 4, 6, 8], quarterTurn: [4, 8], twoMirrors: [2, 4, 6, 8], fourMirrors: [4, 8], eightfold: [4, 8] }[symmetry];
  const recipe: CastleRecipe = {
    ...DEFAULT_RECIPE, symmetry, symmetryDegree,
    curtainWall: symmetry === 'eightfold' ? (['octagonal', 'concentric'] as const)[(d + turn) % 2] : WALLS[(k + d + turn) % 4],
    floors: [4, 3, 6, 5, 2, 9, 4][(k * 2 + d + turn * 3) % 7],
    pathsToTopRoom: possible[(d + turn) % possible.length],
    otherDestinationRooms: [4, 8, 0, 12, 16][(k + d * 2 + turn) % 5],
  };
  const seed = k * 100 + d * 10 + turn;
  return { recipe, seed, plan: createFloorPlan(recipe, seed) };
})));
type Castle = (typeof CASTLES)[number];

/** Runs a check on every castle of some kind, and names the one that fails it. */
function every(check: (castle: Castle) => void, castles: Castle[] = CASTLES) {
  expect(castles.length).toBeGreaterThan(5);
  for (const castle of castles) {
    try {
      check(castle);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(castle.recipe)}, seed ${castle.seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}
const withDegree = (...degrees: SymmetryDegree[]) => CASTLES.filter(({ recipe }) => degrees.includes(recipe.symmetryDegree));
const imagesOf = ({ recipe }: Castle) => IMAGES[recipe.symmetry as Kind];

/** What stands on each floor of each cell: a room's kind, or solid wall. */
function kindsAt(plan: FloorPlan): Map<string, string> {
  return new Map([
    ...plan.rooms.flatMap((room) => spotsOf(room).map((key) => [key, room.kind] as const)),
    ...plan.floors.flatMap(({ floor, solid }) => solid.map((cell) => [spotKey({ floor, cell }), 'solid'] as const)),
  ]);
}
const moveKey = (key: string, image: (u: number, v: number) => [number, number]) => {
  const [floor, cell] = key.split('/');
  return `${floor}/${move(cell, image)}`;
};
/** The spots whose image does not hold the same kind of thing. */
const oddOnes = (kinds: Map<string, string>, image: (u: number, v: number) => [number, number], among: (cell: string) => boolean = () => true) =>
  [...kinds].filter(([key, kind]) => among(key.split('/')[1]) && kinds.get(moveKey(key, image)) !== kind).map(([key]) => key);
const roomNames = (rooms: readonly Room[], of: (cell: string) => string) => rooms.map(({ kind, floor, floorsHigh, cells }) => `${kind} ${floor} ${floorsHigh} ${cells.map(of).sort().join(' ')}`).sort();

describe('the kinds of symmetry', () => {
  it('covers 70 castles: 7 kinds, each to 5 degrees, twice', () => {
    expect(CASTLES).toHaveLength(70);
    for (const wall of WALLS) expect(CASTLES.filter(({ recipe }) => recipe.curtainWall === wall).length).toBeGreaterThanOrEqual(12);
  });

  it('hold for every room, way through, stair, tower and solid cell of a fully symmetric castle', () => {
    every((castle) => {
      const { plan } = castle;
      const shapes = new Map(completeCells(plan.floors[0].cuts).map(({ id, shape }) => [id, shape]));
      const used = new Set([...kindsAt(plan).keys()].map((key) => key.split('/')[1]));
      const same = (cell: string) => cell;
      const openings = (of: (cell: string) => string) => plan.openings.map(({ kind, floor, between }) => `${kind} ${floor} ${between.map(of).sort().join(' ')}`).sort();
      const stairs = (of: (cell: string) => string) => plan.stairs.map(({ kind, bottom }) => `${kind} ${bottom.floor} ${of(bottom.cell)}`).sort();
      const solid = (of: (cell: string) => string) => plan.floors.map((layout) => layout.solid.map(of).sort());
      for (const image of imagesOf(castle)) {
        const moved = (cell: string) => move(cell, image);
        expect(roomNames(plan.rooms, moved)).toEqual(roomNames(plan.rooms, same));
        expect(openings(moved)).toEqual(openings(same));
        expect(stairs(moved)).toEqual(stairs(same));
        expect(solid(moved)).toEqual(solid(same));
        expect([...used].filter((cell) => shapes.get(moved(cell)) !== shapes.get(cell))).toEqual([]);
        expect(moved(plan.crown.cell)).toBe(plan.crown.cell);
      }
    }, withDegree('full'));
  });

  it('eightfold: the wall is an octagon with eight equal corners and sides, nearly, and two towers on each side', () => {
    for (const curtainWall of ['octagonal', 'concentric'] as const) {
      for (const seed of [1, 2, 3]) {
        const plan = createFloorPlan({ symmetry: 'eightfold', pathsToTopRoom: 4, curtainWall }, seed);
        const shapes = new Map(completeCells(plan.floors[0].cuts).map(({ id, shape }) => [id, shape]));
        const H = (1 + Math.SQRT2) / 2;
        const towers = [...outline(plan)].filter((cell) => shapes.get(cell) === 'octagon').map((cell) => cell.split(':')[1].split(',').map((n) => Number(n) * H));
        // Eight corners, and two between each pair of them.
        expect(towers).toHaveLength(24);
        // Turned by 45°, every tower comes down almost on another: less than a sixth of a tower's width away.
        for (const [x, y] of towers) {
          const turned = [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2];
          expect(Math.min(...towers.map(([s, t]) => Math.hypot(turned[0] - s, turned[1] - t)))).toBeLessThan(0.4);
        }
        const corners = towers.map(([x, y]) => ({ x, y, out: Math.hypot(x, y), turn: Math.atan2(y, x) })).sort((p, q) => q.out - p.out).slice(0, 8).sort((p, q) => p.turn - q.turn);
        const sides = corners.map(({ x, y }, i) => Math.hypot(x - corners[(i + 1) % 8].x, y - corners[(i + 1) % 8].y));
        // Ten cells of 1 + 1/√2 on a straight side; seven slanting steps of 1 + √2 on the others.
        expect([...new Set(sides.map((side) => side.toFixed(2)))].sort()).toEqual(['16.90', '17.07']);
      }
    }
  });

  it('hold for no other kind of image: a half turn is no mirror, and a mirror no turn', () => {
    const differs = (symmetry: Kind, image: (u: number, v: number) => [number, number]) => {
      const { plan } = createFloorPlanFor(symmetry);
      return oddOnes(kindsAt(plan), image).length > 20;
    };
    expect(differs('halfTurn', (u, v) => [v, u])).toBe(true);
    expect(differs('quarterTurn', (u, v) => [v, u])).toBe(true);
    expect(differs('mirror', (u, v) => [-u, -v])).toBe(true);
    expect(differs('axisMirror', (u, v) => [v, u])).toBe(true);
    expect(differs('twoMirrors', (u, v) => [-v, u])).toBe(true);
  });

  it('give a gate on each image of the front, all leading into the one hall, and only the mirror through the gate just one', () => {
    const gates: Record<Kind, number> = { mirror: 1, axisMirror: 2, halfTurn: 2, quarterTurn: 4, twoMirrors: 2, fourMirrors: 4, eightfold: 4 };
    every((castle) => {
      const { plan, recipe } = castle;
      expect(plan.gates[0]).toEqual(plan.gate);
      expect(plan.gates).toHaveLength(recipe.symmetryDegree === 'outline' ? 1 : gates[recipe.symmetry as Kind]);
      const hall = plan.rooms.filter(({ kind }) => kind === 'gateHall');
      expect(hall).toHaveLength(1);
      for (const gate of plan.gates) {
        expect(hall[0].cells).toContain(gate.cell);
        // The way in points to the middle, and the gate's edge lies across it.
        const [[x1, y1], [x2, y2]] = gate.edge;
        const [mx, my]: Point = [(x1 + x2) / 2, (y1 + y2) / 2];
        expect(Math.hypot(mx + gate.inward[0] * Math.hypot(mx, my), my + gate.inward[1] * Math.hypot(mx, my))).toBeLessThan(1e-6);
        expect((x2 - x1) * gate.inward[0] + (y2 - y1) * gate.inward[1]).toBeCloseTo(0, 9);
      }
      if (recipe.symmetryDegree !== 'outline') {
        for (const image of imagesOf(castle)) expect(plan.gates.map(({ cell }) => move(cell, image)).sort()).toEqual(plan.gates.map(({ cell }) => cell).sort());
      }
    });
  });
});

function createFloorPlanFor(symmetry: Kind) {
  return { plan: createFloorPlan({ symmetry, pathsToTopRoom: 4 }, 5) };
}

/** The cells of the outside wall: those with nothing beyond them. */
function outline(plan: FloorPlan): Set<string> {
  const used = new Set([...kindsAt(plan).keys()].map((key) => key.split('/')[1]));
  return new Set([...used].filter((cell) => {
    const [u, v] = cell.split(':')[1].split(',').map(Number);
    return [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([du, dv]) => !used.has(`${u % 2 === 0 ? 'gap' : 'main'}:${u + du},${v + dv}`));
  }));
}

describe('the degrees of symmetry', () => {
  it('outline: the wall and its towers are symmetric, and the inside is not', () => {
    every((castle) => {
      const { plan } = castle;
      const wall = outline(plan);
      const shapes = new Map(completeCells(plan.floors[0].cuts).map(({ id, shape }) => [id, shape]));
      const towers = [...wall].filter((cell) => shapes.get(cell) === 'octagon');
      expect(towers.length).toBeGreaterThanOrEqual(8);
      for (const image of imagesOf(castle)) {
        expect([...wall].map((cell) => move(cell, image)).sort()).toEqual([...wall].sort());
        expect(towers.map((cell) => move(cell, image)).sort()).toEqual(towers.slice().sort());
        expect(oddOnes(kindsAt(plan), image).length).toBeGreaterThan(20);
      }
      expect(plan.core).toEqual([]);
    }, withDegree('outline'));
  });

  it('routes: the outline and every place, corridor and stair of the topology are symmetric, and the castle’s own rooms are not', () => {
    every((castle) => {
      const { plan } = castle;
      const asked = plan.rooms.filter(({ kind, place, connection }) => place !== null || connection !== null || kind === 'gateHall');
      const own = plan.rooms.filter((room) => !asked.includes(room));
      const wall = outline(plan);
      for (const image of imagesOf(castle)) {
        expect(roomNames(asked, (cell) => move(cell, image))).toEqual(roomNames(asked, (cell) => cell));
        expect([...wall].map((cell) => move(cell, image)).sort()).toEqual([...wall].sort());
        expect(roomNames(own, (cell) => move(cell, image))).not.toEqual(roomNames(own, (cell) => cell));
      }
    }, withDegree('routes'));
  });

  it('core: the keep, the hall and the way between them are symmetric on every floor, and the wings and their wall are not', () => {
    every((castle) => {
      const { plan } = castle;
      const core = new Set(plan.core);
      const kinds = kindsAt(plan);
      const inside = (kind: string) => plan.rooms.filter((room) => room.kind === kind).flatMap(({ cells }) => cells);
      expect(core.size).toBeGreaterThan(40);
      expect(inside('topRoom').filter((cell) => !core.has(cell))).toEqual([]);
      expect(inside('gateHall').filter((cell) => !core.has(cell))).toEqual([]);
      const wall = outline(plan);
      for (const image of imagesOf(castle)) {
        expect(plan.core.map((cell) => move(cell, image)).sort()).toEqual(plan.core.slice().sort());
        expect(oddOnes(kinds, image, (cell) => core.has(cell))).toEqual([]);
      }
      expect(imagesOf(castle).some((image) => oddOnes(kinds, image).length > 5)).toBe(true);
      expect(imagesOf(castle).some((image) => [...wall].some((cell) => !wall.has(move(cell, image))))).toBe(true);
    }, withDegree('core'));
  });

  it('nearly: every cell has the same kind of thing on it as its image, but some walls and doors differ', () => {
    every((castle) => {
      const { plan } = castle;
      const kinds = kindsAt(plan);
      const names = (of: (cell: string) => string) => new Set(plan.openings.map(({ kind, floor, between }) => `${kind} ${floor} ${between.map(of).sort().join(' ')}`));
      const all = names((cell) => cell);
      for (const image of imagesOf(castle)) {
        expect(oddOnes(kinds, image)).toEqual([]);
        const different = [...names((cell) => move(cell, image))].filter((name) => !all.has(name)).length;
        expect(different).toBeGreaterThan(0);
        expect(different / all.size).toBeLessThan(0.15);
      }
      expect(plan.mirrored).toBe(false);
    }, withDegree('nearly'));
  });
});

describe('a symmetric castle is still a castle', () => {
  it('gives every cell of a floor to one thing only, all of it inside the footprint', () => {
    every(({ plan }) => {
      const taken = [...plan.rooms.flatMap(spotsOf), ...plan.floors.flatMap(({ floor, solid }) => solid.map((cell) => spotKey({ floor, cell })))];
      expect(new Set(taken).size).toBe(taken.length);
      const cells = new Map(completeCells(plan.floors[0].cuts).map((cell) => [cell.id, cell]));
      const used = [...new Set(taken.map((key) => key.split('/')[1]))];
      expect(used.filter((cell) => !cells.has(cell))).toEqual([]);
      expect(Math.max(...used.flatMap((cell) => cells.get(cell)!.outline.map(([x, y]) => Math.hypot(x, y))))).toBeLessThanOrEqual(24);
    });
  });

  it('has its ways through on shared edges, and one stair door on each floor, on the same side', () => {
    every(({ plan }) => {
      const rooms = roomAt(plan);
      for (const { floor, between, edge: [p, q], kind } of plan.openings) {
        expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(1 - 1e-9);
        const [one, other] = between.map((cell) => rooms.get(spotKey({ floor, cell })));
        expect(one && other).toBeTruthy();
        expect(one === other).toBe(kind === 'open');
      }
      for (const { kind, bottom, top, room } of plan.stairs) {
        expect(top.floor).toBe(bottom.floor + 1);
        expect([bottom, top].map((spot) => rooms.get(spotKey(spot))!.id)).toEqual([room, room]);
        if (kind !== 'spiral') continue;
        const doors = [bottom, top].map(({ floor, cell }) => plan.openings.filter((opening) => opening.floor === floor && opening.between.includes(cell)));
        expect(doors.map(({ length }) => length)).toEqual([1, 1]);
        expect(doors[1][0].between.slice().sort()).toEqual(doors[0][0].between.slice().sort());
      }
    });
  });

  it('has every room within reach of the gate', () => {
    every(({ plan }) => {
      const found = walkable(walks(plan), spotKey(plan.gate));
      expect(plan.rooms.filter((room) => !room.cells.some((cell) => found.has(spotKey({ floor: room.floor, cell })))).map(({ id }) => id)).toEqual([]);
    });
  });

  it('has exactly as many separate routes as the recipe asks for, and names them', () => {
    every(({ plan, recipe }) => {
      const rooms = roomAt(plan);
      const isEnd = (key: string) => ['gateHall', 'topRoom'].includes(rooms.get(key)!.kind);
      const byCell = (key: string) => (isEnd(key) ? rooms.get(key)!.kind : key);
      const byRoom = (key: string) => (isEnd(key) ? rooms.get(key)!.kind : rooms.get(key)!.id);
      expect(countSeparatePaths(gather(walks(plan), byCell), 'gateHall', 'topRoom')).toBe(recipe.pathsToTopRoom);
      expect(countSeparatePaths(gather(walks(plan), byRoom), 'gateHall', 'topRoom')).toBe(recipe.pathsToTopRoom);
      const steps = new Set(walks(plan).flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
      expect(plan.routes).toHaveLength(recipe.pathsToTopRoom);
      const between = plan.routes.flatMap((route) => {
        const keys = route.map(spotKey);
        expect([keys[0], keys.at(-1)]).toEqual([spotKey(plan.gate), spotKey(plan.crown)]);
        expect(keys.slice(1).filter((key, i) => !steps.has(`${keys[i]} ${key}`))).toEqual([]);
        return keys.filter((key) => !isEnd(key));
      });
      expect(new Set(between).size).toBe(between.length);
    });
  });

  it('has a courtyard, and the destination rooms asked for', () => {
    every(({ plan, recipe }) => {
      expect(plan.rooms.filter(({ kind }) => kind === 'courtyard').length).toBeGreaterThan(0);
      expect(plan.rooms.filter(({ kind }) => kind === 'destinationRoom')).toHaveLength(recipe.otherDestinationRooms);
    });
  });

  it('is the same again from the same recipe and seed', () => {
    every(({ plan, recipe, seed }) => expect(createFloorPlan(recipe, seed)).toEqual(plan), CASTLES.filter(({ recipe }, i) => i % 4 === 0 && recipe.floors <= 5));
  });
});

describe('crossings in a symmetric castle', () => {
  it('can be had with these numbers of paths, from 3 floors up', () => {
    const possible: Record<Kind, number[]> = { mirror: [4, 5, 6, 7, 8], axisMirror: [4, 6, 8], halfTurn: [2, 4, 6, 8], quarterTurn: [4, 8], twoMirrors: [8], fourMirrors: [], eightfold: [4, 8] };
    const accepted: Record<Kind, number[]> = { mirror: [1, 2, 3, 4, 5, 6, 7, 8], axisMirror: [2, 4, 6, 8], halfTurn: [2, 4, 6, 8], quarterTurn: [4, 8], twoMirrors: [2, 4, 6, 8], fourMirrors: [4, 8], eightfold: [4, 8] };
    for (const symmetry of KINDS) {
      const can = (pathsToTopRoom: number, floors = 3, symmetryDegree: SymmetryDegree = 'full') => canCross({ ...DEFAULT_RECIPE, symmetry, symmetryDegree, pathsToTopRoom, floors });
      expect(accepted[symmetry].filter((paths) => can(paths))).toEqual(possible[symmetry]);
      expect(accepted[symmetry].filter((paths) => can(paths, 2))).toEqual([]);
      // With only the outline symmetric, the routes are free.
      expect([1, 2, 3].filter((paths) => can(paths, 3, 'outline'))).toEqual([2, 3]);
    }
  });

  it('are in every castle that can have one', () => {
    const eligible = CASTLES.filter(({ recipe }) => canCross(recipe));
    every(({ plan }) => {
      // Over the hall does not count, since every route starts there.
      const hall = new Set(plan.rooms.filter(({ kind }) => kind === 'gateHall').flatMap(spotsOf));
      const under = plan.routes.map((route) => new Set(route.map(spotKey).filter((key) => !hall.has(key))));
      const above = plan.routes.flatMap((route, i) => route.filter(({ floor, cell }) => under.some((other, j) => j !== i && other.has(spotKey({ floor: floor - 1, cell })))));
      expect(above.length).toBeGreaterThan(0);
    }, eligible);
  });

  it('never happen between four mirrors, though a route may pass over the hall that all of them start in', () => {
    every(({ plan }) => expect(findCrossings(plan)).toEqual([]), CASTLES.filter(({ recipe }) => recipe.symmetry === 'fourMirrors' && recipe.symmetryDegree !== 'outline'));
  });

  it('are what the half turn makes possible with 2 paths: a route passes over its own image', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const plan = createFloorPlan({ symmetry: 'halfTurn', pathsToTopRoom: 2 }, seed);
      const crossings = findCrossings(plan);
      expect(crossings.length).toBeGreaterThan(0);
      const isEnd = (key: string) => ['gateHall', 'topRoom'].includes(roomAt(plan).get(key)!.kind);
      const [one, other] = plan.routes.map((route) => route.map(spotKey).filter((key) => !isEnd(key)).sort());
      expect(one.map((key) => moveKey(key, (u, v) => [-u, -v])).sort()).toEqual(other);
      expect(findCrossings(createFloorPlan({ symmetry: 'mirror', pathsToTopRoom: 2 }, seed))).toEqual([]);
    }
  });
});
