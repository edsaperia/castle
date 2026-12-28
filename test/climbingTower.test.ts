// The tower that a heist's fox goes up in the campaign's small castles (docs/FLOORPLAN.md, *The climbing tower*).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { planCellsOf } from '../src/architecture/planCells';
import { castleNamed } from '../src/campaign/castles';
import { buildLand, castleSolids, planFor, type Outdoors } from '../src/castle/createCastle';
import { roundStops } from '../src/castle/climbWindow';
import { climbWindowOf, dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { isRoom } from '../src/castle/storeys';
import { settle } from '../src/castle/wish';
import { withClimbingTower } from '../src/floorplan/climbingTower';
import type { Channel, FloorPlan, Room } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Climb } from '../src/minigames/climb/holds';
import { heistRecipe } from '../src/heist/writeAsk';
import { climbToWindow } from '../src/minigames/climb/onPage';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { play, playerNamed } from './helpers/climbers';
import { castlesInHooks, eachInHooks, firstCastleInHooks, firstInHooks, inMost, type Made } from './helpers/firstCastle';
import { roomAt, walkable, walks } from './helpers/floorPlans';

const recipeOf = (id: string, seed: number) => settle(castleNamed(id)!.recipe, seed);
/** Goosemere as it was before it had a cloister: 80 m across, where some castles have few places for a tower. */
const smaller = { ...castleNamed('goosemere')!.recipe, size: 20, grandFeature: 'none', cloisters: 0 } as const;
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

/** The first castles of each that has one, planned once for all that is asked of them. */
const plans = {} as Record<string, readonly Made<FloorPlan>[]>;
const HOW_MANY = [['mousehold', 8], ['belfry-crag', 10], ['houndsmoor', 6], ['goosemere', 12], ['bearbridge', 12]] as const;
for (const [id, count] of HOW_MANY) castlesInHooks(count, { id }, (all) => { plans[id] = all; });
const IDS = HOW_MANY.map(([id]) => id);

describe('the climbing tower', () => {
  it.each(IDS)('stands in the castles of %s: outside its wall, away from the gate, over nothing but ground', (id) => {
    // In a few of Goosemere's the wall has no place for one, as in its 23, and the fox goes in over the battlements.
    inMost(plans[id], id === 'goosemere' ? 9 : plans[id].length, (plan) => expect(faults(plan)).toEqual([]));
  });

  it.each(IDS)('always has the window that is climbed to: %s', (id) => {
    const some = plans[id].filter(({ made }) => made.climbingTower).slice(0, 4);
    inMost(some, some.length, (plan) => expect(climbWindowOf(plan)?.room).toBe(plan.climbingTower!.window));
  });

  describe('in a smaller Goosemere, whose own castle has none near enough', () => {
    let plan: FloorPlan;
    firstCastleInHooks({ what: 'none near enough, so that another is taken', wish: smaller, among: 40, has: ({ plan: made }, seed) => (made.seed === seed ? undefined : made) }, (found) => { plan = found; });
    it('is no long walk from the fox’s first room', () => {
      expect(climbWindowOf(plan)!.way.length).toBeLessThan(42);
    });
  });

  describe.each(['mousehold', 'belfry-crag', 'goosemere', 'bearbridge'])('in the first castle of %s that has one', (id) => {
    let [asked, without] = [] as unknown as [FloorPlan, FloorPlan];
  // The same heist, written for a tower, in a castle without one: and without its crossings, where its machine needed it to be (createCastle.ts, planFor).
    beforeAll(() => {
      const { made, asked: seed } = plans[id].find((one) => one.made.climbingTower)!;
      // Both before anything is dug for the heist, as Bearbridge's vault is, once the tower stands.
      const recipe = heistRecipe({ ...recipeOf(id, seed), crossings: made.recipe.crossings }, made.seed);
      asked = planFor(recipe, made.seed).plan;
      without = planFor({ ...recipe, climbingTower: 'none' }, made.seed).plan;
    });
    it('is all there is new in a castle that asks for it: its rooms, its ways, its answer to the heist and its dungeon are the same without', () => {
    expect(asked.seed).toBe(without.seed);
    expect(without.climbingTower).toBeUndefined();
    expect(asked.rooms.slice(0, without.rooms.length)).toEqual(without.rooms);
    expect(asked.rooms.length - without.rooms.length).toBe(asked.climbingTower!.rooms.length + 1);
    // The doorway that is walled up for Dog is the last of all, after the tower's own.
    const [now, before] = [asked, without].map(({ openings, walledUp }) => openings.filter((one) => JSON.stringify(one) !== JSON.stringify(walledUp)));
    expect(now.slice(0, before.length)).toEqual(before);
    expect(asked.walledUp).toEqual(without.walledUp);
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

    it('and is two cells wide, by all the same rules, where no place is left for three', () => {
      let built = bare;
      let tower = usual;
      for (let tries = 0; tower.cells.length === 6 && tries < 60; tries++) {
        const [back, front] = [tower.cells[1], tower.cells[4]].map(placeOf);
        const before = cellAt(front.map((one, k) => one + (one - back[k]) * 2));
        built = { ...built, floors: built.floors.map((one) => (one.floor === 1 ? { ...one, solid: [...one.solid, before] } : one)) };
        tower = withClimbingTower(built).climbingTower!;
      }
      expect(tower.cells).toHaveLength(4);
      expect(faults(withClimbingTower(built))).toEqual([]);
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

  it('is three cells wide where it can be', () => {
    inMost(plans.mousehold, 6, (plan) => expect(plan.climbingTower!.cells).toHaveLength(6));
  });

  it('is only in a heist’s castle', () => {
    expect(planFor(recipeOf('mousehold', 1), 1).plan.climbingTower).toBeUndefined();
  });

  describe('from whose window the way on goes through the great hall', () => {
    let castles: readonly { room: Room; dressed: DressedCastle }[];
    firstInHooks({ what: 'the hall on that way', least: 3, among: 8, has: (nth) => {
      const { made: plan } = plans.mousehold[nth - 1];
      const room = plan.rooms.find(({ purpose }) => purpose === 'great hall');
      return room && climbWindowOf(plan)?.way.some(({ floor, cell }) => floor === room.floor && room.cells.includes(cell)) ? { room, dressed: dressCastle(plan) } : undefined;
    } }, (_, __, all) => { castles = all; });

    // In a few the ways of the others go along every row of it, and it has none (`grandFeature.test.ts`).
    it('leaves it what it is known by, its long table', () => {
      const tables = castles.map(({ room: hall, dressed: { furnishings: { models, pieces } } }) => pieces.filter(({ room, model }) => room === hall.id && models[model].kind === 'Trestle table').length);
      expect(Math.max(...tables)).toBeGreaterThan(0);
    });

    it('keeps no floor clear for it but where it comes in and goes out, however far it goes through', () => {
      const [{ room, dressed: { storeys } }] = castles;
      // Right through the hall by a line of its cells, each beside the last, from the room before it.
      const isIn = (cell: string) => room.cells.includes(cell);
      const besideOf = (cell: string) => storeys.cells.get(cell)!.sides.flatMap(({ beyond }) => (beyond ? [beyond] : []));
      const outside = room.cells.flatMap(besideOf).find((cell) => !isIn(cell) && isRoom(storeys.at(room.floor, cell)))!;
      const way = [outside, besideOf(outside).find(isIn)!];
      while (way.length < 6) { const next = besideOf(way.at(-1)!).find((cell) => isIn(cell) && !way.includes(cell)); if (!next) break; way.push(next); }
      expect(way.length).toBeGreaterThan(4);
      const kept = roundStops(storeys, way.map((cell) => ({ floor: room.floor, cell }))).flat().map(({ cell }) => cell);
      expect(kept).toEqual(way.slice(0, 2));
    });
  });

  describe('with the land made', () => {
    let lands: readonly Made<{ plan: FloorPlan; ground: Outdoors['ground'] }>[];
    eachInHooks(4, () => plans.mousehold, (plan, seed) => ({ plan, ground: buildLand(recipeOf('mousehold', seed), seed, { plan }).ground }), (all) => { lands = all; });
    it('is on the side that the road comes from, to be seen on the way in', () => {
      inMost(lands, 4, ({ plan: { climbingTower, gate: { edge: [p, q], inward: [ix, iy] } }, ground }) => {
        /** How far to the right of the gate a place is, as one comes out. */
        const aside = ([x, y]: readonly number[]) => (x - (p[0] + q[0]) / 2) * -iy + (y - (p[1] + q[1]) / 2) * ix;
        const [a, b] = placeOf(climbingTower!.cells[4]);
        // To where its first bend ends.
        const { at } = ground.approach!.path[ground.approach!.posts];
        expect(Math.sign(aside(at))).toBe(Math.sign(aside([a - b, a + b])));
      });
    });
  });

  describe('of Mousehold', () => {
    let dressed: DressedCastle;
    let level: Level;
    let climb: Climb;
    beforeAll(() => { dressed = dressCastle(plans.mousehold[0].made); });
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
      expect(plan.beats[0].stages[0].words).toMatch(/^The spiral stair.*: down one floor, to the first floor, then along the wall\.$/);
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
