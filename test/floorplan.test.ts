import { describe, expect, it } from 'vitest';
import { canCross, createFloorPlan } from '../src/floorplan/createFloorPlan';
import { findCrossings } from '../src/floorplan/crossings';
import type { FloorPlan, Opening } from '../src/floorplan/floorPlan';
import { completeCells, type Cell, type Point } from '../src/grid/grid';
import { DEFAULT_RECIPE, type CastleRecipe, type Symmetry } from '../src/recipe/recipe';
import { createTopology } from '../src/topology/createTopology';
import { gather, roomAt, spotKey, spotsOf, walkable, walks } from './helpers/floorPlans';
import { countSeparatePaths } from './helpers/separatePaths';

/** Every number of paths with floors from the fewest to the most, both symmetries, and from 0 to 24 other rooms. */
const CASTLES = [2, 3, 4, 5, 7, 9, 12].flatMap((floors, i) => [1, 2, 3, 4, 5, 6, 7, 8].map((pathsToTopRoom) => {
  const symmetry: Symmetry = (i + pathsToTopRoom) % 2 ? 'none' : 'mirror';
  const recipe: CastleRecipe = { ...DEFAULT_RECIPE, floors, pathsToTopRoom, symmetry, otherDestinationRooms: (floors * 5 + pathsToTopRoom * 7) % 25 };
  const seed = floors * 100 + pathsToTopRoom * 10;
  return { recipe, seed, plan: createFloorPlan(recipe, seed) };
})).concat([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
  const recipe: CastleRecipe = { ...DEFAULT_RECIPE, floors: 4, otherDestinationRooms: 4, pathsToTopRoom: 3, symmetry: 'none' };
  return { recipe, seed, plan: createFloorPlan(recipe, seed) };
}));

type Castle = (typeof CASTLES)[number];

/** Runs a check on every castle, and names the one that fails it. */
function everyCastle(check: (plan: FloorPlan, castle: Castle) => void, castles = CASTLES) {
  expect(castles.length).toBeGreaterThan(20);
  for (const castle of castles) {
    try {
      check(castle.plan, castle);
    } catch (error) {
      (error as Error).message = `${JSON.stringify(castle.recipe)}, seed ${castle.seed}: ${(error as Error).message}`;
      throw error;
    }
  }
}

const distance = ([x, y]: Point, [s, t]: Point) => Math.hypot(x - s, y - t);
/** Whether a stretch from p to q lies along a cell's outline. */
const isOnOutline = ({ outline }: Cell, p: Point, q: Point) => outline.some((from, i) => {
  const to = outline[(i + 1) % outline.length];
  return [p, q].every((r) => Math.abs(distance(from, r) + distance(r, to) - distance(from, to)) < 1e-9);
});
const only = <T>(items: T[]): T => {
  expect(items).toHaveLength(1);
  return items[0];
};
const kindOf = (plan: FloorPlan, kind: string) => plan.rooms.filter((room) => room.kind === kind);

describe('a floor plan’s cells', () => {
  it('covers 64 castles', () => expect(CASTLES).toHaveLength(64));

  it('are real cells of the sketch grid, given to one room each, and none of them both a room and solid', () => {
    everyCastle((plan) => {
      expect(plan.floors.map(({ floor }) => floor)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].slice(0, plan.recipe.floors));
      const cells = plan.floors.map(({ cuts }) => new Set(completeCells(cuts).map(({ id }) => id)));
      const taken = [...plan.rooms.flatMap(spotsOf), ...plan.floors.flatMap(({ floor, solid }) => solid.map((cell) => spotKey({ floor, cell })))];
      expect(new Set(taken).size).toBe(taken.length);
      const unknown = taken.filter((key) => !cells[Number(key.split('/')[0]) - 1]?.has(key.split('/')[1]));
      expect(unknown).toEqual([]);
    });
  });

  it('stand inside the footprint, a disc of radius 24, unless a different one is asked for', () => {
    const furthest = (plan: FloorPlan) => {
      const used = new Set([...plan.rooms.flatMap(({ cells }) => cells), ...plan.floors.flatMap(({ solid }) => solid)]);
      return Math.max(...completeCells(plan.floors[0].cuts).filter(({ id }) => used.has(id)).flatMap(({ outline }) => outline.map(([x, y]) => Math.hypot(x, y))));
    };
    everyCastle((plan) => {
      expect(plan.footprint.radius).toBe(24);
      expect(furthest(plan)).toBeLessThanOrEqual(24);
      expect(furthest(plan)).toBeGreaterThan(20);
    });
    for (const radius of [22, 28, 32]) expect(furthest(createFloorPlan({}, 1, { radius }))).toBeLessThanOrEqual(radius);
    expect(furthest(createFloorPlan({ size: 28 }, 1))).toBe(furthest(createFloorPlan({}, 1, { radius: 28 })));
  });

  it('are octagons where there is a spiral stair, and tilted squares under a straight one', () => {
    let straight = 0;
    everyCastle((plan) => {
      const shapes = new Map(completeCells(plan.floors[0].cuts).map(({ id, shape }) => [id, shape]));
      for (const { kind, room } of plan.stairs) {
        const { cells } = only(plan.rooms.filter(({ id }) => id === room));
        expect(cells.map((cell) => shapes.get(cell))).toEqual(kind === 'spiral' ? ['octagon'] : ['tiltedSquare', 'tiltedSquare']);
        if (kind === 'straight') straight++;
      }
    });
    expect(straight).toBeGreaterThan(20);
  });
});

describe('openings', () => {
  it('are on an edge that both cells share, at least 1 long', () => {
    everyCastle((plan) => {
      const cells = new Map(completeCells(plan.floors[0].cuts).map((cell) => [cell.id, cell]));
      const wrong = plan.openings.filter(({ between, edge: [p, q] }) =>
        distance(p, q) < 1 - 1e-9 || !between.every((id) => isOnOutline(cells.get(id)!, p, q)));
      expect(wrong).toEqual([]);
    });
  });

  it('are open inside a room, and a doorway or an arcade between two', () => {
    everyCastle((plan) => {
      const rooms = roomAt(plan);
      const wrong = plan.openings.filter(({ floor, kind, between: [one, other] }: Opening) => {
        const [a, b] = [rooms.get(spotKey({ floor, cell: one })), rooms.get(spotKey({ floor, cell: other }))];
        return !a || !b || (a === b) !== (kind === 'open');
      });
      expect(wrong).toEqual([]);
    });
  });

  it('are on the same side of a spiral stair at the top as at the bottom', () => {
    everyCastle((plan) => {
      for (const { bottom, top } of plan.stairs.filter(({ kind }) => kind === 'spiral')) {
        const doors = [bottom, top].map(({ floor, cell }) => only(plan.openings.filter((o) => o.floor === floor && o.between.includes(cell))).edge);
        expect(doors[1]).toEqual(doors[0]);
      }
    });
  });
});

describe('walking the castle', () => {
  it('reaches every room from the gate', () => {
    everyCastle((plan) => {
      const found = walkable(walks(plan), spotKey(plan.gate));
      // A hall's upper storey is air, and so is the space over a straight stair's foot.
      const unreached = plan.rooms.filter((room) => !room.cells.some((cell) => found.has(spotKey({ floor: room.floor, cell }))));
      expect(unreached.map(({ id }) => id)).toEqual([]);
    });
  });

  it('climbs from one floor to the next, and only by stairs', () => {
    everyCastle((plan) => {
      expect(plan.stairs.length).toBeGreaterThanOrEqual((plan.recipe.floors - 1) * plan.recipe.pathsToTopRoom);
      for (const { room, bottom, top } of plan.stairs) {
        expect(top).toEqual({ floor: bottom.floor + 1, cell: bottom.cell });
        expect(roomAt(plan).get(spotKey(bottom))!.id).toBe(room);
        expect(roomAt(plan).get(spotKey(top))!.id).toBe(room);
      }
    }, CASTLES.filter((_, i) => i % 3 === 0));
  });

  /** One name for the whole gate hall and one for the whole top room, whose cells all the routes share. */
  const ends = (plan: FloorPlan) => {
    const shared = new Map(plan.rooms.filter(({ kind }) => kind === 'gateHall' || kind === 'topRoom').flatMap((room) => spotsOf(room).map((key) => [key, room.kind])));
    return (key: string) => shared.get(key) ?? key;
  };

  it('has as many separate routes from the gate hall to the top room as the recipe asks for, counted cell by cell', () => {
    everyCastle((plan) => {
      expect(countSeparatePaths(gather(walks(plan), ends(plan)), 'gateHall', 'topRoom')).toBe(plan.recipe.pathsToTopRoom);
    });
  });

  it('has as many when no two may even go through the same room', () => {
    everyCastle((plan) => {
      const rooms = roomAt(plan);
      const name = (key: string) => (['gateHall', 'topRoom'].includes(rooms.get(key)!.kind) ? rooms.get(key)!.kind : rooms.get(key)!.id);
      expect(countSeparatePaths(gather(walks(plan), name), 'gateHall', 'topRoom')).toBe(plan.recipe.pathsToTopRoom);
    });
  });

  it('names those routes: each can be walked from the gate to the crown, and no two share a cell between the halls', () => {
    everyCastle((plan) => {
      const steps = new Set(walks(plan).flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));
      const rooms = roomAt(plan);
      expect(plan.routes).toHaveLength(plan.recipe.pathsToTopRoom);
      const between: string[] = [];
      for (const route of plan.routes) {
        const keys = route.map(spotKey);
        expect([keys[0], keys.at(-1)]).toEqual([spotKey(plan.gate), spotKey(plan.crown)]);
        expect(keys.slice(1).filter((key, i) => !steps.has(`${keys[i]} ${key}`))).toEqual([]);
        between.push(...keys.filter((key) => !['gateHall', 'topRoom'].includes(rooms.get(key)!.kind)));
      }
      expect(new Set(between).size).toBe(between.length);
    });
  });
});

describe('the topology on the plan', () => {
  it('gives every place one room, on its own floor and of its own kind', () => {
    everyCastle((plan, { recipe, seed }) => {
      const { places } = createTopology(recipe, seed);
      const kinds = { entrance: ['gateHall'], topRoom: ['topRoom'], destinationRoom: ['destinationRoom'], junction: ['corridor'], waypoint: ['corridor'] };
      const found = plan.rooms.flatMap(({ place, floor }) => (place ? [`${place} on ${floor}`] : [])).sort();
      expect(found).toEqual(places.map(({ id, floor }) => `${id} on ${floor}`).sort());
      for (const { id, kind } of places) expect(kinds[kind]).toContain(plan.rooms.find(({ place }) => place === id)!.kind);
    });
  });

  it('joins the places the topology joins, and no others', () => {
    everyCastle((plan, { recipe, seed }) => {
      const { connections } = createTopology(recipe, seed);
      const wanted = connections.map(({ from, to }) => [from, to].sort().join(' – ')).sort();
      const rooms = roomAt(plan);
      // From each place, walk through corridors and stairs until the next place.
      const next = new Map<string, Set<string>>();
      for (const [a, b] of walks(plan)) {
        const [one, other] = [rooms.get(a)!, rooms.get(b)!];
        if (one === other) continue;
        for (const [from, to] of [[one.id, other.id], [other.id, one.id]]) next.set(from, (next.get(from) ?? new Set()).add(to));
      }
      const byId = new Map(plan.rooms.map((room) => [room.id, room]));
      const found = new Set<string>();
      for (const start of plan.rooms.filter(({ place }) => place)) {
        const seen = new Set([start.id]);
        for (const here of seen) {
          for (const there of next.get(here) ?? []) {
            const { place } = byId.get(there)!;
            if (!place) seen.add(there);
            else if (place !== start.place) found.add([start.place!, place].sort().join(' – '));
          }
        }
      }
      expect([...found].sort()).toEqual(wanted);
    }, CASTLES.filter(({ recipe }) => recipe.symmetry === 'none'));
  });

  it('leaves the rooms beside the paths off every route', () => {
    let beside = 0;
    everyCastle((plan, { recipe, seed }) => {
      const { paths } = createTopology(recipe, seed);
      const walked = new Set(plan.routes.flat().map(spotKey));
      const onRoute = kindOf(plan, 'destinationRoom').filter((room) => spotsOf(room).some((key) => walked.has(key))).map(({ place }) => place);
      expect(kindOf(plan, 'destinationRoom')).toHaveLength(recipe.otherDestinationRooms);
      expect(onRoute.sort()).toEqual(paths.flat().filter((id) => id.startsWith('room-')).sort());
      beside += recipe.otherDestinationRooms - onRoute.length;
      // And the castle has rooms of its own, whatever the recipe asks for.
      expect(kindOf(plan, 'chamber').length).toBeGreaterThan(5);
    });
    expect(beside).toBeGreaterThan(100);
  });
});

describe('the castle’s parts', () => {
  it('has its gate at ground level, in the outside wall, with the gate hall behind it', () => {
    everyCastle((plan) => {
      const { gate } = plan;
      expect(gate.floor).toBe(1);
      expect(only(kindOf(plan, 'gateHall')).cells).toContain(gate.cell);
      const [middle, further] = [0.1, -0.1].map((step): Point => [0, 1].map((axis) =>
        (gate.edge[0][axis] + gate.edge[1][axis]) / 2 + step * gate.inward[axis]) as unknown as Point);
      const inside = (point: Point, { outline }: Cell) => outline.every((p, i) => {
        const q = outline[(i + 1) % outline.length];
        return (q[0] - p[0]) * (point[1] - p[1]) - (q[1] - p[1]) * (point[0] - p[0]) > 0;
      });
      const cells = completeCells(plan.floors[0].cuts);
      expect(cells.filter((cell) => inside(middle, cell)).map(({ id }) => id)).toEqual([gate.cell]);
      const outside = cells.filter((cell) => inside(further, cell)).map(({ id }) => id);
      const used = new Set([...plan.rooms.flatMap((room) => room.cells), ...plan.floors.flatMap(({ solid }) => solid)]);
      expect(outside.filter((id) => used.has(id))).toEqual([]);
    });
  });

  it('has its top room on the top floor, with the crown in it', () => {
    everyCastle((plan, { recipe }) => {
      const room = only(kindOf(plan, 'topRoom'));
      expect(room.floor).toBe(recipe.floors);
      expect(plan.crown.floor).toBe(recipe.floors);
      expect(room.cells).toContain(plan.crown.cell);
    });
  });

  it('has a courtyard, open to the sky, and a wall-walk on the curtain wall', () => {
    everyCastle((plan) => {
      expect(kindOf(plan, 'courtyard').length).toBeGreaterThan(0);
      expect(kindOf(plan, 'courtyard').every(({ openToSky, floor }) => openToSky && floor === 1)).toBe(true);
      expect(kindOf(plan, 'wallWalk').length).toBeGreaterThan(0);
    });
  });
});

describe('crossings', () => {
  const eligible = CASTLES.filter(({ recipe: { floors, pathsToTopRoom, symmetry } }) =>
    floors >= 3 && pathsToTopRoom >= (symmetry === 'none' ? 2 : 4));

  it('are asked for with 2 or more paths and 3 or more floors, or 4 or more mirrored paths', () => {
    expect(CASTLES.filter(({ recipe }) => canCross(recipe))).toEqual(eligible);
  });

  it('happen at least once in every such castle: one route passes straight above another', () => {
    everyCastle((plan) => {
      expect(findCrossings(plan).length).toBeGreaterThan(0);
      // Counted again here, from the routes alone.
      const under = plan.routes.map((route) => new Set(route.map(spotKey)));
      const above = plan.routes.flatMap((route, i) => route.filter(({ floor, cell }) =>
        under.some((other, j) => j !== i && other.has(spotKey({ floor: floor - 1, cell })))));
      expect(above.length).toBeGreaterThanOrEqual(1);
    }, eligible);
  });

  it('are found on a plan written by hand, and not where the lower route is on a stair or in the hall', () => {
    const [high, low] = [[{ floor: 2, cell: 'a' }, { floor: 2, cell: 'b' }], [{ floor: 1, cell: 'b' }, { floor: 1, cell: 'c' }]];
    const stair = { id: 's', kind: 'stairTower' as const, floor: 1, floorsHigh: 2, openToSky: false, cells: ['b'], place: null, connection: null };
    expect(findCrossings({ rooms: [], routes: [high, low] })).toEqual([{ cell: 'b', floor: 2, over: 0, under: 1 }]);
    expect(findCrossings({ rooms: [stair], routes: [high, low] })).toEqual([]);
    expect(findCrossings({ rooms: [{ ...stair, kind: 'gateHall', floorsHigh: 1 }], routes: [high, low] })).toEqual([]);
  });
});

describe('mirror symmetry', () => {
  /** The mirror line is the diagonal x = y, which swaps a cell's two corner numbers. */
  const image = (cell: string) => cell.replace(/(-?\d+),(-?\d+)/, '$2,$1');

  it('maps the rooms, openings, solid cells and stairs onto themselves', () => {
    everyCastle((plan) => {
      expect(plan.mirrored).toBe(true);
      const rooms = (of: (cell: string) => string) => plan.rooms.map(({ kind, floor, floorsHigh, cells }) => `${kind} ${floor} ${floorsHigh} ${cells.map(of).sort().join(' ')}`).sort();
      const openings = (of: (cell: string) => string) => plan.openings.map(({ kind, floor, between }) => `${kind} ${floor} ${between.map(of).sort().join(' ')}`).sort();
      const solid = (of: (cell: string) => string) => plan.floors.map((layout) => layout.solid.map(of).sort());
      const stairs = (of: (cell: string) => string) => plan.stairs.map(({ kind, bottom }) => `${kind} ${bottom.floor} ${of(bottom.cell)}`).sort();
      for (const part of [rooms, openings, solid, stairs]) expect(part(image)).toEqual(part((cell) => cell));
      expect([image(plan.gate.cell), image(plan.crown.cell)]).toEqual([plan.gate.cell, plan.crown.cell]);
    }, CASTLES.filter(({ recipe }) => recipe.symmetry === 'mirror'));
  });

  it('maps the first route onto the last', () => {
    everyCastle((plan) => {
      const reflected = plan.routes.map((route) => new Set(route.map(({ floor, cell }) => spotKey({ floor, cell: image(cell) }))));
      expect(reflected.map(({ size }) => size)).toEqual(plan.routes.map(({ length }) => length).reverse());
    }, CASTLES.filter(({ recipe }) => recipe.symmetry === 'mirror'));
  });
});

describe('the seed', () => {
  it('gives the same plan again', () => {
    everyCastle((plan, { recipe, seed }) => expect(createFloorPlan(recipe, seed)).toEqual(plan), CASTLES.filter(({ recipe }) => recipe.floors <= 4 && recipe.pathsToTopRoom <= 6));
  });

  it('gives a different plan for a different seed', () => {
    const plans = CASTLES.slice(-8).map(({ plan }) => JSON.stringify(plan.rooms));
    expect(new Set(plans).size).toBe(8);
  });
});

describe('what cannot be made', () => {
  it('is refused, saying why', () => {
    expect(() => createFloorPlan({ floors: 1 }, 1)).toThrow('A castle needs at least 2 floors');
    expect(() => createFloorPlan({}, 1, { radius: 10 })).toThrow('The footprint’s radius must be from 14 to 32 units. This one is 10.');
  });

  it('is refused when no layout is found in good time, naming the seed and what to try', () => {
    expect(() => createFloorPlan({ pathsToTopRoom: 8 }, 5, { searches: 10 })).toThrow(
      'No floor plan was found for this recipe with seed 5. Try another seed, or fewer paths or other destination rooms.');
  });
});
