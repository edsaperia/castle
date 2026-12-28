// The tower that a heist's fox goes up in the campaign's small castles (docs/FLOORPLAN.md, *The climbing tower*).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { planCellsOf } from '../src/architecture/planCells';
import { castleNamed } from '../src/campaign/castles';
import { buildLand, castleSolids, planFor } from '../src/castle/createCastle';
import { climbWindowOf, dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { withClimbingTower } from '../src/floorplan/climbingTower';
import type { Channel, FloorPlan } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Climb } from '../src/minigames/climb/holds';
import { heistRecipe } from '../src/heist/writeAsk';
import { climbToWindow } from '../src/minigames/climb/onPage';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { play, playerNamed } from './helpers/climbers';
import { planInHooks } from './helpers/castleInHooks';
import { roomAt, walkable, walks } from './helpers/floorPlans';
import { MOUSEHOLD_BEFORE } from './helpers/mouseholdBefore';

const recipeOf = (id: string, seed: number) => settle(castleNamed(id)!.recipe, seed);
const heistPlan = (id: string, seed: number) => planFor(recipeOf(id, seed), seed, true).plan;
/** Goosemere as it was before it had a cloister: 80 m across, where some castles have few places for a tower. */
const smallerRecipe = (seed: number) => ({ ...recipeOf('goosemere', seed), size: 20, grandFeature: 'none', cloisters: 0 } as const);
/** A cell's place in rows and columns, one apart from cell to cell, and its name again. */
const placeOf = (cell: string) => { const [u, v] = cell.split(':')[1].split(',').map(Number); return [(u + v) / 2, (v - u) / 2]; };
const cellAt = ([a, b]: readonly number[]) => `${(a - b) % 2 === 0 ? 'main' : 'gap'}:${a - b},${a + b}`;

/** What is wrong with a castle's tower, in words. The rules are those of the brief (#200), written out by hand. */
function faults(plan: FloorPlan): string[] {
  const tower = plan.climbingTower;
  if (!tower) return ['there is none'];
  const found: string[] = [];
  const say = (isWrong: boolean, words: string) => { if (isWrong) found.push(words); };
  const at = roomAt(plan);
  const solid = new Set(plan.floors.flatMap(({ floor, solid }) => solid.map((cell) => `${floor}/${cell}`)));
  const isTaken = (floor: number, cell: string) => at.has(`${floor}/${cell}`) || solid.has(`${floor}/${cell}`);
  const top = plan.floors.length;
  const places = tower.cells.map(placeOf);
  // Its back row, along the wall, and then its front one.
  const wide = places.length / 2;
  const out = [0, 1].map((k) => places[wide][k] - places[0][k]);
  const step = (cell: number[], far: number) => cell.map((one, k) => one + out[k] * far);
  const window = plan.rooms.find(({ id }) => id === tower.window)!;
  say(window.floor !== (top === 3 || plan.recipe.house === 'drool' ? 3 : 4), `its window is on floor ${window.floor} of ${top}`);
  say(new Set(plan.rooms.map(({ id }) => id)).size !== plan.rooms.length, 'two rooms have one name');
  say(new Set(tower.cells).size !== places.length || (wide !== 3 && wide !== 2), `it is ${wide} cells wide`);
  for (const back of places.slice(0, wide)) say(at.get(`2/${cellAt(step(back, -1))}`)?.kind !== 'wallWalk', 'it does not stand against the curtain wall');
  for (const cell of tower.cells) {
    say(!solid.has(`1/${cell}`), 'its foot is not solid');
    for (let floor = 2; floor <= window.floor; floor++) say(!isTaken(floor, cell), `floor ${floor} is not whole`);
  }
  // Nothing before its front for three cells, over 10 m, on any floor.
  for (const front of places.slice(wide)) for (const far of [1, 2, 3]) for (let floor = 1; floor <= top; floor++) say(isTaken(floor, cellAt(step(front, far))), 'something stands before it');
  const [[px, py], [qx, qy]] = plan.gate.edge;
  const middle = [0, 1].map((k) => (places[0][k] + places.at(-1)![k]) / 2);
  const [x, y] = [(middle[0] - middle[1]) * 1.2071, (middle[0] + middle[1]) * 1.2071];
  say(Math.hypot(x - (px + qx) / 2, y - (py + qy) / 2) < 9, 'it is by the gate');
  say(!walkable(walks(plan), `1/${plan.gate.cell}`).has(`${window.floor}/${window.cells[0]}`), 'its room cannot be walked to');
  return [...new Set(found)];
}

describe('the climbing tower', () => {
  // A castle along the edge of its site needs its land first, which takes most of a second.
  it.each([
    ...['mousehold', 'belfry-crag'].flatMap((id) => Array.from({ length: 10 }, (_, i) => [id, 1 + i * 2, 2] as const)),
    ...[1, 2, 3, 4, 5, 6].map((from) => ['houndsmoor', from, 1] as const),
  ])('stands in %s, from seed %i on for %i: outside its wall, away from the gate, over nothing but ground', (id, from, count) => {
    for (let seed = from; seed < from + count; seed++) expect(faults(heistPlan(id, seed)), `seed ${seed}`).toEqual([]);
  });

  it.each(['mousehold', 'belfry-crag'].flatMap((id) => [1, 2, 3, 4].map((seed) => [id, seed] as const)))('always has the window that is climbed to: %s, seed %i', (id, seed) => {
    const plan = heistPlan(id, seed);
    expect(climbWindowOf(plan)?.room).toBe(plan.climbingTower!.window);
  });

  // A castle that asks for a machine and crossings may be planned twice, and dressed each time, to keep its machine (createCastle.ts, planFor): so in hooks.
  describe.each(['bearbridge', 'goosemere'].flatMap((id) => Array.from({ length: 20 }, (_, i) => [id, 1 + i] as const)))('in %s, seed %i', (id, seed) => {
    let plan: FloorPlan;
    planInHooks(recipeOf(id, seed), seed, true, (planned) => { plan = planned.plan; });
    it('stands outside its wall, away from the gate, over nothing but ground', () => {
      expect(faults(plan)).toEqual([]);
    });
    if (seed <= 4) {
      it('always has the window that is climbed to', () => {
        expect(climbWindowOf(plan)?.room).toBe(plan.climbingTower!.window);
      });
    }
  });

  describe('in Goosemere, seed 3, whose own castle has none near enough', () => {
    let plan: FloorPlan;
    planInHooks({ ...smallerRecipe(3), highBridges: 0 }, 3, true, (planned) => { plan = planned.plan; });
    it('is no long walk from the fox’s first room', () => {
      expect(plan.seed).not.toBe(3);
      expect(climbWindowOf(plan)!.way.length).toBeLessThan(42);
    });
  });

  describe.each([['mousehold', 1], ['belfry-crag', 2], ['goosemere', 1], ['bearbridge', 2]] as const)('in %s, seed %i', (id, seed) => {
    let [asked, without] = [] as unknown as [FloorPlan, FloorPlan];
    planInHooks(recipeOf(id, seed), seed, true, (planned) => { asked = planned.plan; });
    // The same heist, written for a tower, in a castle without one: and without its crossings, where its machine needed it to be (createCastle.ts, planFor).
    beforeAll(() => { without = planFor({ ...heistRecipe({ ...recipeOf(id, seed), crossings: asked.recipe.crossings }, asked.seed), climbingTower: 'none' }, asked.seed).plan; });
    it('is all there is new in a castle that asks for it: its rooms, its ways, its answer to the heist and its dungeon are the same without', () => {
    expect(asked.seed).toBe(without.seed);
    expect(without.climbingTower).toBeUndefined();
    expect(asked.rooms.slice(0, without.rooms.length)).toEqual(without.rooms);
    expect(asked.rooms.length - without.rooms.length).toBe(asked.climbingTower!.rooms.length + 1);
    expect(asked.openings.slice(0, without.openings.length)).toEqual(without.openings);
    for (const part of ['critical', 'dungeon', 'underground', 'routes', 'crown', 'gate', 'walkways', 'air'] as const) expect(asked[part], part).toEqual(without[part]);
    });
  });

  it('takes the corners off the cells beside its stair, and leaves every other cell of the castle the shape it was', () => {
    for (const seed of [1, 2, 3, 4, 5, 8]) {
      // Without the choice among a few castles, which looks at the tower too.
      const recipe = { ...recipeOf('mousehold', seed), shortWalks: 0 };
      const plan = planFor(recipe, seed, true).plan;
      const without = planFor({ ...recipe, climbingTower: 'none' }, seed, true).plan;
      const [now, before] = [plan, without].map(({ floors }) => planCellsOf(floors[0].cuts));
      const [a, b] = placeOf(plan.rooms.find(({ id }) => id === plan.climbingTower!.stair)!.cells[0]);
      const changed = [...before.keys()].filter((id) => JSON.stringify(now.get(id)!.cell.outline) !== JSON.stringify(before.get(id)!.cell.outline));
      expect(changed.sort(), `seed ${seed}`).toEqual([[a, b], [a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]].map(cellAt).sort());
      expect(plan.openings.slice(0, without.openings.length)).toEqual(without.openings);
      for (const { floor, solid } of without.floors) expect(plan.floors[floor - 1].solid.slice(0, solid.length)).toEqual(solid);
    }
  });

  describe('goes elsewhere on the wall', () => {
    /** Mousehold as it is before its tower is put on it, and the middle of the tower's front, in plan. */
    const bare = planFor({ ...recipeOf('mousehold', 2), climbingTower: 'none' }, 2, true).plan;
    const usual = withClimbingTower(bare).climbingTower!;
    const centres = usual.cells.map((id) => planCellsOf(bare.floors[0].cuts).get(id)!.centre);
    const cellsOf = (plan: FloorPlan) => withClimbingTower(plan).climbingTower?.cells.join();

    it('when something stands three cells before its front', () => {
      const [back, front] = [usual.cells[1], usual.cells[4]].map(placeOf);
      const before = cellAt(front.map((one, k) => one + (one - back[k]) * 3));
      const built = { ...bare, floors: bare.floors.map((one) => (one.floor === 1 ? { ...one, solid: [...one.solid, before] } : one)) };
      expect(cellsOf(built)).not.toBe(usual.cells.join());
    });

    it('when a river runs there', () => {
      const [x, y] = centres[4];
      // Channels run through the middle: this one towards the tower, and no wider than a cell.
      const channel: Channel = { kind: 'river', lowest: 2, keepOnBridge: false, angle: Math.atan2(y, x), halfWidth: 0.5, cells: [], bridges: [] };
      expect(cellsOf({ ...bare, channel })).not.toBe(usual.cells.join());
    });

    it('when the secret passage goes out under it', () => {
      const [[bx, by], [fx, fy]] = [centres[1], centres[4]];
      const length = Math.hypot(fx - bx, fy - by);
      const out = [(fx - bx) / length, (fy - by) / length] as const;
      const from = [bx - out[0] * 4, by - out[1] * 4] as const;
      const wayUnder = { room: 'cellar-1', cell: '', beyond: '', edge: [from, from] as [Point, Point], out, clearAt: 4 };
      expect(cellsOf({ ...bare, underground: { ...bare.underground!, wayUnder } })).not.toBe(usual.cells.join());
    });
  });

  // A castle each, so that each has its own time.
  it.each([1, 2, 3, 4, 5])('is three cells wide where it can be: Mousehold, seed %i', (seed) => {
    expect(heistPlan('mousehold', seed).climbingTower!.cells).toHaveLength(6);
  });

  describe('in a smaller Goosemere, seed 32', () => {
    let plan: FloorPlan;
    planInHooks(smallerRecipe(32), 32, true, (planned) => { plan = planned.plan; });
    it('is two cells wide where the wall has no long flat stretch near enough', () => {
      expect(plan.climbingTower!.cells).toHaveLength(4);
    });
  });

  it('is only in a heist’s castle', () => {
    expect(planFor(recipeOf('mousehold', 1), 1).plan.climbingTower).toBeUndefined();
  });

  // The way on from this castle's window goes right through the great hall, which a player knows by its long table.
  it('leaves the rooms of the heist what they are known by, where the way on from its window goes through them', () => {
    const { plan, climbTo, furnishings: { models, pieces } } = dressCastle(planFor(settle({ ...MOUSEHOLD_BEFORE, grandFeature: 'none' }, 19), 19, true).plan);
    const hall = plan.rooms.find(({ purpose }) => purpose === 'great hall')!;
    expect(climbTo!.way.filter(({ floor, cell }) => floor === hall.floor && hall.cells.includes(cell)).length).toBeGreaterThan(2);
    expect(pieces.filter(({ room, model }) => room === hall.id && models[model].kind === 'Trestle table')).toHaveLength(1);
  });

  it.each([1, 2, 3, 4])('is on the side that the road comes from, to be seen on the way in: Mousehold, seed %i', (seed) => {
    const recipe = recipeOf('mousehold', seed);
    const planned = planFor(recipe, seed, true);
    const { ground } = buildLand(recipe, seed, planned);
    const { climbingTower, gate: { edge: [p, q], inward: [ix, iy] } } = planned.plan;
    /** How far to the right of the gate a place is, as one comes out. */
    const aside = ([x, y]: readonly number[]) => (x - (p[0] + q[0]) / 2) * -iy + (y - (p[1] + q[1]) / 2) * ix;
    const [a, b] = placeOf(climbingTower!.cells[4]);
    // To where its first bend ends.
    const { at } = ground.approach!.path[ground.approach!.posts];
    expect(Math.sign(aside(at))).toBe(Math.sign(aside([a - b, a + b])));
  });

  describe('of Mousehold', () => {
    let dressed: DressedCastle;
    let level: Level;
    let climb: Climb;
    beforeAll(() => { dressed = dressCastle(heistPlan('mousehold', 2)); });
    beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
    beforeAll(() => { climb = climbToWindow({ dressed, level }, 1, 2)!; });

    it('has 9 m from the ground to its open window, and stands a storey over it', () => {
      const open = dressed.windows.filter(({ isOpen }) => isOpen === 'climb');
      expect(open).toHaveLength(1);
      expect(open[0].foot * 2).toBeGreaterThan(8);
      expect(open[0].foot * 2).toBeLessThan(10);
      expect(dressed.climbTo!.wall.low).toBe(0);
      for (const cell of dressed.plan.climbingTower!.cells) expect(dressed.storeys.at(4, cell)).toBe('solid');
    });

    it('has the fox told, as it comes in, that its way is down the stair and along the wall', () => {
      const graph = buildNavGraph(dressed.storeys);
      while (!clearJoins(graph, level)(1000));
      const { plan } = planFromAnswer(dressed, graph, level)!;
      expect(plan.beats[0].stages[0].words).toMatch(/^The spiral stair .*: down one floor, to the first floor, then along the wall\.$/);
    });

    it('is climbed for 6 m or more, and comes out in its highest room', () => {
      expect(climb.wall.goal).toBe('window');
      expect((climb.top.v - climb.holds[0].v) * 2).toBeGreaterThan(6);
      const run = play(climb, playerNamed('careful', climb, 1));
      expect(run.result).toBeDefined();
      const { x, y, z } = climb.top.arrival;
      expect(dressed.storeys.under(x, y, z)).toMatchObject({ id: dressed.plan.climbingTower!.window });
    });
  });
});
