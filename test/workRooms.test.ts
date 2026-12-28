import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { OUTDOORS } from '../src/castle/doors';
import type { Furnishing } from '../src/castle/furnish';
import type { WorkUse } from '../src/castle/workRooms';
import type { Room } from '../src/floorplan/floorPlan';
import { createMeshLevel } from '../src/player/meshLevel';
import { BODY_RADIUS } from '../src/player/measures';
import type { RecipeRequest } from '../src/recipe/recipe';
import type { Level } from '../src/player/level';
import { USUAL_RECIPE } from './helpers/usualRecipe';
import { partsOf, walkedFloor } from './helpers/walkedFloor';
import { WORK_KINDS } from './helpers/workKinds';
import type { FloorPlan } from '../src/floorplan/floorPlan';

const MIRROR: RecipeRequest = { ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' };
interface Made { name: string; castle: DressedCastle; solid: Level }
/** Two grand castles and three usual ones. */
const CASTLES: readonly [string, RecipeRequest, number][] = [['grand 2', DEMO_RECIPE, 2], ['grand 4', DEMO_RECIPE, 4], ['usual 1', USUAL_RECIPE, 1], ['usual 3', USUAL_RECIPE, 3], ['mirror 8', MIRROR, 8]];
const kindsIn = ({ furnishings: { models, pieces } }: DressedCastle, room: string) => pieces.filter((piece) => piece.room === room).map(({ model }) => models[model].kind);
const spot = ({ at: [x, y], facing }: Furnishing, across: number, out: number) => [x + Math.cos(facing) * out - Math.sin(facing) * across, y + Math.sin(facing) * out + Math.cos(facing) * across] as const;

describe('the rooms that work is done in', () => {
  // Each castle planned, dressed and made solid in hooks of its own, for all five in one took over a third of a minute.
  const made: Made[] = [];
  CASTLES.forEach(([name, recipe, seed], i) => {
    let [plan, castle] = [] as unknown as [FloorPlan, DressedCastle];
    beforeAll(() => { plan = firstPlan(recipe, seed); });
    beforeAll(() => { castle = dressCastle(plan); });
    beforeAll(() => { made[i] = { name, castle, solid: createMeshLevel(castleSolids(castle)) }; });
  });
  const roomsFor = ({ workRooms, plan }: DressedCastle, use: WorkUse): Room[] => plan.rooms.filter(({ id }) => workRooms.get(id)?.use === use);
  const isCourt = ({ storeys }: DressedCastle, floor: number, cell: string) => { const there = storeys.at(floor, cell); return typeof there === 'object' && there.openToSky; };

  it('are one kitchen on the floor of a great hall, one stable with a way out to a court, and store rooms near the kitchen', () => {
    for (const { name, castle } of made) {
      const { plan, storeys } = castle;
      const [[kitchen, ...kitchens], [stable, ...stables], stores] = (['kitchen', 'stable', 'store room'] as const).map((use) => roomsFor(castle, use));
      expect([kitchens, stables], name).toEqual([[], []]);
      expect(plan.rooms.some(({ kind, floor }) => kind === 'greatHall' && floor === kitchen.floor), name).toBe(true);
      expect(stable.floor, name).toBe(1);
      expect(plan.openings.some(({ floor, kind, between }) => floor === 1 && kind !== 'open' && between.some((cell) => stable.cells.includes(cell)) && between.some((cell) => isCourt(castle, 1, cell))), name).toBe(true);
      expect(stores.length, name).toBeGreaterThan(0);
      const middle = (room: Room) => [0, 1].map((k) => room.cells.reduce((sum, id) => sum + storeys.cells.get(id)!.centre[k], 0) / room.cells.length);
      for (const store of stores) expect(Math.hypot(...middle(store).map((v, k) => v - middle(kitchen)[k])), name).toBeLessThan(16);
    }
  });

  it('have what they are for', () => {
    for (const { name, castle } of made) {
      const [kitchen] = roomsFor(castle, 'kitchen');
      const [stable] = roomsFor(castle, 'stable');
      expect(kindsIn(castle, kitchen.id).filter((kind) => kind === 'Kitchen hearth'), name).toHaveLength(1);
      expect(kindsIn(castle, kitchen.id).length, name).toBeGreaterThanOrEqual(3);
      expect(kindsIn(castle, stable.id), name).toContain('Stalls');
      // Straw on every cell.
      expect(kindsIn(castle, stable.id).filter((kind) => kind === 'Straw'), name).toHaveLength(stable.cells.length);
      for (const { id } of roomsFor(castle, 'store room')) expect(kindsIn(castle, id).some((kind) => ['Barrels', 'Sacks', 'Crates', 'Bottle rack', 'Ropes', 'Firewood', 'Chest'].includes(kind)), name).toBe(true);
    }
    // Between them, all there is.
    const all = new Set(made.flatMap(({ castle }) => castle.furnishings.pieces.map(({ model }) => castle.furnishings.models[model].kind as string)));
    for (const kind of WORK_KINDS) expect(all, kind).toContain(kind);
  });

  it('are floored with stone', () => {
    for (const { name, castle } of made) {
      for (const id of castle.workRooms.keys()) {
        const materials = castle.rooms.get(id)!.map(({ material }) => material);
        expect(materials, name).toContain('Flagstone floor');
      }
    }
  });

  it('are lit by the kitchen’s own hearth, and are dim where things are stored', () => {
    for (const { name, castle } of made) {
      const [kitchen] = roomsFor(castle, 'kitchen');
      const { fires, models, pieces } = castle.furnishings;
      expect(fires.map(({ room }) => room), name).toEqual([kitchen.id]);
      const hearth = pieces.find(({ model }) => models[model].kind === 'Kitchen hearth')!;
      // In front of it: it is 1.05 m deep, or 0.525 units.
      const [x, y] = spot(hearth, 0, 0.525);
      expect(fires[0].light).toEqual([expect.closeTo(x, 5), expect.closeTo(y, 5), hearth.at[2] + 0.35]);
      // A room has six lights at most.
      expect(castle.lamps.filter(({ room }) => room === kitchen.id).length, name).toBeLessThan(6);
      for (const { id } of roomsFor(castle, 'store room')) expect(castle.lamps.some(({ room }) => room === id), name).toBe(false);
    }
  });

  it('have no door between the stable and its court', () => {
    for (const { name, castle } of made) {
      const [stable] = roomsFor(castle, 'stable');
      const { plan, doors } = castle;
      for (const { floor, kind, between, edge: [p, q] } of plan.openings) {
        if (floor !== 1 || kind === 'open' || !between.some((cell) => stable.cells.includes(cell)) || !between.some((cell) => isCourt(castle, 1, cell))) continue;
        const [x, y] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const near = doors.pieces.filter(({ room, at }) => (room === stable.id || room === OUTDOORS) && at[2] < 1 && Math.hypot(at[0] - x, at[1] - y) < 0.7);
        expect(near, name).toEqual([]);
      }
    }
  });

  it('let one into a stall as far as its manger, and not through its sides', () => {
    let count = 0;
    for (const { castle, solid } of made) {
      const { models, pieces } = castle.furnishings;
      for (const piece of pieces.filter(({ model }) => models[model].kind === 'Stalls')) {
        const { width } = models[piece.model];
        const base = piece.at[2];
        const isMet = (across: number, out: number) => { const [x, y] = spot(piece, across, out); return solid.nearest(x, -y, base + 0.2, base + 0.85, BODY_RADIUS) !== undefined; };
        // Two stalls to 2.6 m and one to 1.4 m, each with 0.08 m of boards: their middles are 0.63 units and 0 from the row's.
        const middles = width > 1 ? [-0.315, 0.315] : [0];
        for (const middle of middles) {
          expect([0.75, 0.9, 1.05].map((out) => isMet(middle, out))).toEqual([false, false, false]);
          expect(isMet(middle, 0.2)).toBe(true);
        }
        for (const side of [-1, 1]) expect(isMet(side * (width / 2 - 0.02), 0.9)).toBe(true);
        count += middles.length;
      }
    }
    expect(count).toBeGreaterThan(5);
  });

  it('stand clear of one another, with floor to walk on by each piece', () => {
    for (const { name, castle, solid } of made) {
      const { models, pieces } = castle.furnishings;
      for (const id of castle.workRooms.keys()) {
        const room = castle.plan.rooms.find((one) => one.id === id)!;
        const floor = walkedFloor(castle, room, solid);
        const isReached = floor.reached(floor.ways.find((way) => way));
        for (const piece of pieces.filter((one) => one.room === id && one.block)) {
          const { from, to, width } = piece.block!;
          const round = [[0, to + 0.2], [-width / 4, to + 0.2], [width / 4, to + 0.2], [0, from - 0.2], [-width / 2 - 0.2, (from + to) / 2], [width / 2 + 0.2, (from + to) / 2]];
          expect(round.some(([across, out]) => isReached(floor.near(...spot(piece, across, out), 0.13))), `${models[piece.model].kind} in ${id}, ${name}`).toBe(true);
        }
      }
    }
  });

  it('take few enough different pieces to be drawn quickly', () => {
    for (const { name, castle } of made) expect(castle.furnishings.models.filter(({ kind }) => WORK_KINDS.has(kind)).length, name).toBeLessThanOrEqual(36);
  });
});

describe('a library', () => {
  let castle: DressedCastle;
  beforeAll(() => { castle = dressCastle(firstPlan(DEMO_RECIPE, 5)); }, 60_000);

  it('has tall cases along its walls, and mostly a table to read at and a ladder', () => {
    const libraries = castle.plan.rooms.map(({ id }) => kindsIn(castle, id)).filter((kinds) => kinds.includes('Tall bookcase'));
    expect(libraries.length).toBeGreaterThan(6);
    const share = (kind: string) => libraries.filter((kinds) => kinds.some((one) => one === kind)).length / libraries.length;
    expect(share('Reading table')).toBeGreaterThan(0.5);
    expect(share('Bookcase and ladder')).toBeGreaterThan(0.5);
    expect(share('Lectern')).toBeGreaterThan(0.5);
    const cases = libraries.flat().filter((kind) => kind === 'Tall bookcase' || kind === 'Bookcase and ladder').length;
    expect(cases / libraries.length).toBeGreaterThan(2.5);
  });
});

// In the first of each pair a table and shelves once cut a door off from the rest of a library. Each castle is made a step
// in each hook, for made in the test it took a third of the test's time.
describe.each<[string, RecipeRequest, number]>([['grand 1', DEMO_RECIPE, 1], ['grand 9', DEMO_RECIPE, 9], ['mirror 8', MIRROR, 8], ['mirror 10', MIRROR, 10]])('every room’s ways, in castle %s', (_, recipe, seed) => {
  let [plan, castle, full, bare] = [] as unknown as [FloorPlan, DressedCastle, Level, Level];
  beforeAll(() => { plan = firstPlan(recipe, seed); });
  beforeAll(() => { castle = dressCastle(plan); });
  beforeAll(() => { full = createMeshLevel(castleSolids(castle)); });
  beforeAll(() => { bare = createMeshLevel(castleSolids({ ...castle, furnishings: { models: [], pieces: [], candles: [], fires: [] } })); });
  it('can be walked between, for all that stands there', () => {
    let count = 0;
    for (const room of castle.plan.rooms) {
      if (room.openToSky || room.kind === 'corridor' || /stair/i.test(room.kind)) continue;
      const floor = walkedFloor(castle, room, full);
      if (floor.ways.length < 2) continue;
      count++;
      const parts = partsOf(floor);
      if (parts > 1) expect(parts, room.id).toBe(partsOf(walkedFloor(castle, room, bare)));
    }
    expect(count).toBeGreaterThan(10);
  }, 20_000);
});
