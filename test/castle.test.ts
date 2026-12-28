import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { readAddress, writeAddress } from '../src/castle/address';
import { castleSolids, createCastle, DEMO_RECIPE, firstPlan, startBefore } from '../src/castle/createCastle';
import { fromLine } from '../src/castle/garden';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { looksOut, Sightlines } from '../src/castle/sight';
import { settle } from '../src/castle/wish';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { createMeshLevel } from '../src/player/meshLevel';
import { readRecipe, type RecipeRequest } from '../src/recipe/recipe';
import { each, facesOf, look, flatGround } from './helpers/castleChecks';
import { waypointsOf, walkTo, wayUp } from './helpers/walkRoutes';
import { expectWithin } from './helpers/pace';

/** Whole castles on their land, one on each kind of site. */
const ON_LAND = ([['valley', 1], ['crag', 2], ['coast', 3]] as const).map(([siteKind, seed]) => createCastle({ ...DEMO_RECIPE, siteKind }, seed));

/** Castles of other shapes and sizes, on flat ground. */
const RECIPES: [RecipeRequest, number][] = [
  [{ floors: 2, pathsToTopRoom: 1, otherDestinationRooms: 0 }, 5],
  [{ floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 4 }, 6],
  [{ floors: 4, pathsToTopRoom: 3, otherDestinationRooms: 4, symmetry: 'mirror' }, 7],
  [{ floors: 7, pathsToTopRoom: 5, otherDestinationRooms: 12 }, 8],
  [{ floors: 12, pathsToTopRoom: 4, otherDestinationRooms: 10, symmetry: 'mirror' }, 9],
  [{ floors: 5, pathsToTopRoom: 7, otherDestinationRooms: 6, symmetry: 'mirror' }, 10],
];
const ON_THE_FLAT = RECIPES.map(([recipe, seed]) => {
  const plan = firstPlan(recipe, seed);
  const dressed = dressCastle(plan);
  return { plan, dressed, level: createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]), start: startBefore(plan), ground: null };
});
const EVERY = [...ON_LAND, ...ON_THE_FLAT];

const HEIGHT = 0.875; // the player, 1.75 m
const HALF_WIDTH = 0.125; // 0.25 m
const STEP = 0.2; // the highest step, 0.4 m

describe('walking the dressed castle', () => {
  // One test for each castle, so that each walk has vitest's 5 s to itself; all nine together took over 5 s on CI.
  it.each(EVERY.map((castle) => [`${JSON.stringify(castle.plan.recipe)}, seed ${castle.plan.seed}`, castle] as const))('goes from before the gate along every route to the top room: %s', (_, castle) => {
    expect(EVERY).toHaveLength(9);
    each([castle], ({ plan, level, start, ground }) => {
      expect(plan.routes).toHaveLength(plan.recipe.pathsToTopRoom);
      const topFloor = (plan.recipe.floors - 1) * 2;
      plan.routes.forEach((route, i) => {
        let player;
        try {
          ({ player } = walkTo(level, start, [...wayUp(plan, ground?.approach ?? null), ...waypointsOf(plan, route)]));
        } catch (error) {
          (error as Error).message = `route ${i + 1}: ${(error as Error).message}`;
          throw error;
        }
        expect(player.y).toBeCloseTo(topFloor, 2);
        // At the edge of the cell the crown stands in, which reaches no more than half an octagon's width (1.207) from it.
        expect(Math.hypot(player.x - plan.crown.at[0], player.z + plan.crown.at[1])).toBeLessThan(1.27);
      });
    });
  });

  it('starts near the end of the road, facing along it; or 14 m before a gate that has no road', () => {
    each([...ON_LAND, ON_THE_FLAT[0]], ({ plan, start, ground }) => {
      const { gate: { edge: [p, q], inward } } = plan;
      const [gx, gy] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (ground) {
        const { path } = ground.approach!;
        const place = path.length - 7;
        expect([start.x, -start.z]).toEqual([expect.closeTo(path[place].at[0], 9), expect.closeTo(path[place].at[1], 9)]);
        // Towards the place six treads on, nearer to the gate.
        const [dx, dy] = [path[place - 6].at[0] - start.x, path[place - 6].at[1] + start.z];
        const far = Math.hypot(dx, dy);
        expect(far).toBeGreaterThan(2);
        expect(Math.hypot(gx - start.x, gy + start.z)).toBeGreaterThan(14);
        expect([-Math.sin(start.yaw), Math.cos(start.yaw)]).toEqual([expect.closeTo(dx / far, 6), expect.closeTo(dy / far, 6)]);
        return;
      }
      const [dx, dy] = [gx - start.x, gy + start.z];
      expect([dx, dy]).toEqual([expect.closeTo(inward[0] * 7, 6), expect.closeTo(inward[1] * 7, 6)]);
      expect([-Math.sin(start.yaw), Math.cos(start.yaw)]).toEqual([expect.closeTo(inward[0], 6), expect.closeTo(inward[1], 6)]);
    });
  });
});

describe('the ways through', () => {
  it('are all wide and high enough for the player, with nothing in them and a floor under them', () => {
    let [ways, besideDoors, besideStairs] = [0, 0, 0];
    each(EVERY, ({ plan, level, dressed }) => {
      const edges = [...plan.openings, { floor: 1, edge: plan.gate.edge, kind: 'gate' as const, between: [plan.gate.cell, 'outside'] }];
      for (const { floor, edge: [p, q], kind, between } of edges) {
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        // Within a sunken hall the floor is lower.
        const [one, other] = between.map((cell) => (floor === 1 ? dressed.storeys.sunken.get(cell) : undefined));
        const base = (floor - 1) * 2 - (one && other ? one.depth : 0);
        const [nx, ny] = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
        const inFlight = between.every((cell) => dressed.storeys.at(floor, cell) === dressed.storeys.at(floor, between[0]))
          && plan.stairs.some(({ room, kind: stair }) => stair === 'straight' && plan.rooms.find(({ id }) => id === room)!.cells.includes(between[0]) && Math.abs(plan.rooms.find(({ id }) => id === room)!.floor - floor + 0.5) < 1);
        if (inFlight) continue;
        ways++;
        // A table can stand along two open cells that no route goes through. There is room to pass beside it.
        const middle = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const;
        const { models, pieces } = dressed.furnishings;
        const table = kind === 'open' && pieces.find(({ model, at, block, facing }) => models[model].kind === 'Trestle table'
          && at[2] === base && Math.hypot(at[0] - middle[0], at[1] - middle[1]) < block!.to
          // And it really lies through here, not in the next row.
          && Math.abs((middle[0] - at[0]) * Math.sin(facing) - (middle[1] - at[1]) * Math.cos(facing)) < 0.1);
        if (table) {
          expect(plan.routes.flat().filter((spot) => spot.floor === floor && between.includes(spot.cell))).toEqual([]);
          const [ex, ey] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
          for (const side of [-0.475, 0.475]) {
            expect(level.nearest(middle[0] + ex * side, -(middle[1] + ey * side), base + STEP, base + HEIGHT, HALF_WIDTH), `beside the table between ${between.join(' and ')} on floor ${floor}`).toBeUndefined();
          }
          continue;
        }
        // A fountain or a hedge can stand between two open cells of a court that no route goes through. That every door of the
        // court still leads to every other is tested in garden.test.ts.
        const court = dressed.storeys.at(floor, between[0]);
        const isInCourt = kind === 'open' && typeof court === 'object' && court.kind === 'courtyard' && dressed.storeys.at(floor, between[1]) === court;
        // A light well takes the middle of its cell. That one gets past it is tried in castleUnderground.test.ts.
        if (isInCourt && plan.underground?.lightWells.some(({ cell }) => between.includes(cell))) {
          expect(plan.routes.flat().filter((spot) => spot.floor === floor && between.includes(spot.cell))).toEqual([]);
          continue;
        }
        if (isInCourt && dressed.garden.covered.some((ground) => fromLine(middle, ground) < ground.radius + 0.3)) {
          expect(plan.routes.flat().filter((spot) => spot.floor === floor && between.includes(spot.cell))).toEqual([]);
          continue;
        }
        // The leaf of an open door can stand at one end of a long open side that no route goes through. A clear 1 m is left to pass it.
        const leaf = kind === 'open' && dressed.doors.pieces.some(({ block, at }) => block && at[2] === base && Math.hypot(at[0] - middle[0], at[1] - middle[1]) < 0.7);
        const isWalked = plan.routes.some((route) => route.some((spot, i) => i > 0 && spot.floor === floor && between.includes(spot.cell) && between.includes(route[i - 1].cell) && spot.cell !== route[i - 1].cell));
        // Furniture may stand in the open middle of a chamber, off every route. That every way into such a room can still
        // be walked to from every other, and to each piece, is tried in castleFurniture.test.ts, what a chapel keeps clear in chapel.test.ts, and that all of a crypt is come to in castleUnderground.test.ts.
        const chamber = dressed.storeys.at(floor, between[0]);
        if (kind === 'open' && !isWalked && typeof chamber === 'object' && (pieces.some(({ room, model }) => room === chamber.id && models[model].furniture) || [...dressed.chapel.pieces, ...dressed.crypts.pieces].some(({ room }) => room === chamber.id))) continue;
        // So can a stair up a court's wall, which takes up half of the cells it stands in. Beside that a clear 80 cm is left.
        const stair = kind === 'open' && floor === 1 && plan.walkways.some(({ kind: one, sides }) => one === 'outsideStair' && sides.some(({ cell }) => between.includes(cell)));
        if ((leaf || stair) && !isWalked && length > 1.5) {
          const [ex, ey] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
          const isFree = (side: number, reach = 0.25) => [-0.24, -0.12, 0, 0.12, 0.24].every((across) =>
            level.nearest(middle[0] + ex * side + nx * across, -(middle[1] + ey * side + ny * across), base + STEP, base + HEIGHT, reach) === undefined);
          if (!isFree(0, HALF_WIDTH)) { if (stair) besideStairs++; else besideDoors++; }
          expect([-0.4, -0.35, -0.3, -0.2, 0, 0.2, 0.3, 0.35, 0.4].some((side) => isFree(side, stair ? 0.2 : 0.25)), `beside the door or the stair between ${between.join(' and ')} on floor ${floor}`).toBe(true);
          continue;
        }
        // The crown's own stand is a little further in than this.
        for (const across of between.includes(plan.crown.cell) ? [-0.12, 0, 0.12] : [-0.24, -0.12, 0, 0.12, 0.24]) {
          const [x, z] = [(p[0] + q[0]) / 2 + nx * across, -((p[1] + q[1]) / 2 + ny * across)];
          const where = `${kind} between ${between.join(' and ')} on floor ${floor}`;
          const ground = level.surfaceBelow(x, z, base + STEP + 0.05, base - STEP - 0.05);
          expect(ground, `the floor in the ${where}`).toBeDefined();
          expect(level.nearest(x, z, ground! + STEP + 1e-4, ground! + HEIGHT, HALF_WIDTH), `what is in the way in the ${where}`).toBeUndefined();
        }
      }
    });
    expect(ways).toBeGreaterThan(5000);
    expect(besideDoors).toBeLessThan(ways / 50);
    expect(besideStairs).toBeLessThan(ways / 100);
  });
});

describe('the crown', () => {
  it('stands in the top room, on the top floor, in reach of the player', () => {
    each(EVERY, ({ plan, dressed, level }) => {
      const [x, y, z] = dressed.crown;
      expect(z).toBe((plan.recipe.floors - 1) * 2);
      const under = dressed.storeys.at(plan.recipe.floors, dressed.storeys.cellAt(x, y));
      expect(under).toMatchObject({ kind: 'topRoom' });
      // The stand is there to be met, waist high.
      expect(level.nearest(x + 0.3, -y, z + 0.3, z + 0.5, 0.2)).toBeDefined();
    });
  });
});

describe('windows', () => {
  it('light the top room from at least four sides, over the roofs beside it', () => {
    each(EVERY, ({ plan, dressed }) => {
      const topRoom = plan.rooms.find(({ kind }) => kind === 'topRoom')!;
      const own = dressed.windows.filter(({ room }) => room === topRoom.id);
      expect(new Set(own.map(({ cell, side }) => `${cell} ${side}`)).size).toBeGreaterThanOrEqual(4);
    });
  });
});

describe('what is seen', () => {
  // One test for each castle, for each to have a test's own 5 s.
  const SOME = [ON_LAND[0], ON_LAND[1], ON_THE_FLAT[3]].map((castle) => [`${JSON.stringify(castle.plan.recipe)}, seed ${castle.plan.seed}`, castle] as const);

  it.each(SOME)('has no holes in walls, floors and ceilings, and hardly ever a face seen from behind: %s', (_, one) => {
    each([one], (castle) => {
      const sightlines = new Sightlines(castle.dressed.storeys);
      let [rays, backs] = [0, 0];
      const holes: string[] = [];
      let last = { at: '', outside: false };
      look(castle, ({ room, x, y, feet }, hit) => {
        rays++;
        if (hit?.isBack) backs++;
        if (last.at !== `${x} ${y} ${feet}`) last = { at: `${x} ${y} ${feet}`, outside: sightlines.from(x, y, feet).outside };
        if (!hit && !last.outside) holes.push(room);
      });
      expect(rays).toBeGreaterThan(40_000);
      expect(holes).toEqual([]);
      expect(backs / rays).toBeLessThan(0.0005);
    });
  });

  it.each(SOME)('is always among the rooms that are drawn: %s', (_, one) => {
    each([one], (castle) => {
      const sightlines = new Sightlines(castle.dressed.storeys);
      let drawn = 0;
      let last = { at: '', sight: sightlines.from(0, 0, 0) };
      const missing = new Set<string>();
      let looks = 0;
      look(castle, ({ room, x, y, feet }, hit) => {
        if (last.at !== `${x} ${y} ${feet}`) {
          last = { at: `${x} ${y} ${feet}`, sight: sightlines.from(x, y, feet) };
          drawn += last.sight.rooms.size;
          looks++;
        }
        if (hit && !(hit.owner === 'outside' ? last.sight.outside : last.sight.rooms.has(hit.owner))) missing.add(`${hit.owner} from ${room}`);
      });
      expect([...missing]).toEqual([]);
      // And it is few of the castle's 250 rooms and more.
      expect(castle.dressed.rooms.size).toBeGreaterThan(250);
      expect(drawn / looks).toBeLessThan(40);
    });
  });
});

describe('looking out', () => {
  const away = { rooms: new Set<string>(), outside: true };
  const half = Math.PI / 4;
  // The player's yaw is 0 facing plan north (0, 1), and grows to the left.
  const north = { yaw: 0, pitch: 0 };

  it('is when a way out is in front, and not when it is behind', () => {
    const waysOut = [[[0.2, 1], [-0.2, 1]]] as [[number, number], [number, number]][]; // due north
    const sight = { ...away, waysOut };
    expect(looksOut(sight, north, half)).toBe(true);
    expect(looksOut(sight, { yaw: Math.PI, pitch: 0 }, half)).toBe(false);
    expect(looksOut(sight, { yaw: Math.PI / 2, pitch: 0 }, half)).toBe(false); // west
    expect(looksOut(sight, { yaw: Math.PI, pitch: 0.9 }, half)).toBe(true); // looking steeply up takes in what is behind
    // One due south goes past straight behind an eye that faces north.
    const behind = { ...away, waysOut: [[[-0.2, -1], [0.2, -1]]] as [[number, number], [number, number]][] };
    expect(looksOut(behind, north, half)).toBe(false);
    expect(looksOut(behind, { yaw: Math.PI, pitch: 0 }, half)).toBe(true);
  });

  it('is always so in the open, and never with no way out in sight', () => {
    expect(looksOut({ ...away, waysOut: null }, north, half)).toBe(true);
    expect(looksOut({ outside: false, waysOut: [] }, north, half)).toBe(false);
  });

  it('never misses the outside, wherever a level look really meets it', () => {
    const [castle] = ON_LAND;
    const sightlines = new Sightlines(castle.dressed.storeys);
    const { tree, owners } = facesOf(castle.dressed);
    const ray = new THREE.Ray();
    let met = 0;
    for (const room of castle.plan.rooms) {
      if (room.openToSky || room.kind === 'stairTower' || room.kind === 'straightStair') continue;
      const [x, y] = castle.dressed.storeys.cells.get(room.cells[0])!.centre;
      const feet = (room.floor - 1) * 2;
      const sight = sightlines.from(x + 0.03, y - 0.02, feet);
      for (let i = 0; i < 48; i++) {
        const yaw = (i / 48) * 2 * Math.PI;
        ray.origin.set(x + 0.03, feet + 0.8, -(y - 0.02));
        ray.direction.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        const hit = tree.raycastFirst(ray, THREE.DoubleSide);
        if (hit && owners[hit.faceIndex!] !== 'outside') continue;
        met++;
        expect(looksOut(sight, { yaw, pitch: 0 }, 0.01), `${room.id}, facing ${yaw}`).toBe(true);
      }
    }
    expect(met).toBeGreaterThan(100);
  });
});

describe('making a castle', () => {
  let again: DressedCastle;
  beforeAll(() => { again = dressCastle(firstPlan({ ...DEMO_RECIPE, siteKind: 'valley' }, 1)); });

  it('gives the same castle again for the same recipe and seed, and another for another seed', () => {
    // ON_LAND's first castle is { ...DEMO_RECIPE, siteKind: 'valley' } and seed 1, made by createCastle: plan, then dressing.
    // Making it once more here, rather than two castles afresh, keeps this test well inside its time.
    const [once] = ON_LAND;
    const shapes = ({ rooms, outside, windows, crown }: DressedCastle) => ({ rooms: [...rooms], outside, windows, crown });
    expect(shapes(again)).toEqual(shapes(once.dressed));
    // The dressing follows from the plan alone, as the line above shows; so another seed's other plan is another castle.
    const other = firstPlan({ ...DEMO_RECIPE, siteKind: 'valley' }, 2);
    expect(other.rooms).not.toEqual(once.plan.rooms);
  });

  it('takes under 5 seconds, land and all [timed]', () => {
    expectWithin('a castle, land and all', 5000, () => createCastle(DEMO_RECIPE, 11));
  });

  it('goes on to the next seed by itself when one is refused', () => {
    // With so few searches allowed, some of these seeds have no plan.
    const [recipe, options] = [{ floors: 6, pathsToTopRoom: 6 }, { searches: 400 }];
    const made = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      try {
        return createFloorPlan(recipe, seed, options).seed;
      } catch {
        return null;
      }
    });
    const refused = made.findIndex((seed, i) => seed === null && made.slice(i).some((later) => later !== null));
    expect(refused).toBeGreaterThanOrEqual(0);
    expect(firstPlan(recipe, refused + 1, options).seed).toBe(made.slice(refused).find((seed) => seed !== null));
  });

  it('refuses a recipe that cannot be read, saying why', () => {
    expect(() => firstPlan({ floors: 1 }, 1)).toThrow('A castle needs at least 2 floors');
  });
});

describe('the address', () => {
  it('asks for nothing, and any seed, when it says nothing', () => {
    expect(readAddress('')).toEqual({ recipe: {}, sky: {} });
  });

  it('sets the recipe and the seed', () => {
    const { recipe, seed, sky } = readAddress('?seed=12&floors=5&paths=3&rooms=0&symmetry=mirror&wall=square&site=crag&entrance=porch&arches=1&buttresses=many');
    expect({ recipe: settle(recipe, 12), seed, sky }).toEqual({
      // With one path on each side of the mirror, both climb by a stairwell, and none is left to go down.
      seed: 12, sky: {}, recipe: { floors: 5, pathsToTopRoom: 3, otherDestinationRooms: 0, symmetry: 'mirror', curtainWall: 'square', siteKind: 'crag', entrance: 'porch', roomSizes: 'large', chapel: 'long', greatArches: 1, greatTowers: 2, stairwells: 1, descents: 0, magic: 2, walkways: 'some', cloisters: 1, buttresses: 'many', floorsBelow: 1 },
    });
  });

  it('leads back to the same castle, whatever its site and however that was chosen', () => {
    for (let seed = 1; seed < 40; seed++) {
      for (const siteKind of [undefined, 'valley', 'crag', 'river', 'gorge'] as const) {
        const recipe = settle({ ...DEMO_RECIPE, magic: 0, curtainWall: 'square', ...(siteKind && { siteKind }) }, seed);
        const { recipe: read, seed: own } = readAddress(writeAddress('', recipe, seed));
        expect(own).toBe(seed);
        expect(settle(read, seed)).toEqual(recipe);
      }
    }
    // A site that the address named stays in it, for the castles after this one too.
    expect(readAddress(writeAddress('?site=river', { ...DEMO_RECIPE, siteKind: 'river' }, 14)).recipe.siteKind).toBe('river');
  });
});

describe('the site of a castle that names none', () => {
  it('is across a river for one seed in eight, across a gorge for one in eight, and in a valley for the rest', () => {
    const plain: RecipeRequest = { ...DEMO_RECIPE, curtainWall: 'square' };
    const sites = Array.from({ length: 8000 }, (_, seed) => settle(plain, seed).siteKind);
    const share = (kind: string) => sites.filter((one) => one === kind).length / sites.length;
    expect(Math.abs(share('river') - 1 / 8)).toBeLessThan(0.012);
    expect(Math.abs(share('gorge') - 1 / 8)).toBeLessThan(0.012);
    expect(new Set(sites)).toEqual(new Set(['river', 'gorge', 'valley']));
    expect(Array.from({ length: 50 }, (_, seed) => settle(plain, seed).siteKind)).toEqual(sites.slice(0, 50));
  });

  it('is one that its recipe can have, and a site that is named is kept', () => {
    // With the same on all four sides there is no way for water through the castle.
    const recipe: RecipeRequest = { ...DEMO_RECIPE, symmetry: 'quarterTurn', curtainWall: 'square', descents: 0 };
    expect((['valley', 'river', 'gorge'] as const).map((siteKind) => readRecipe({ ...recipe, siteKind }).ok)).toEqual([true, false, false]);
    for (let seed = 0; seed < 40; seed++) {
      expect(settle(recipe, seed).siteKind).toBe('valley');
      expect(settle({ ...DEMO_RECIPE, siteKind: 'coast' }, seed).siteKind).toBe('coast');
    }
  });
});
