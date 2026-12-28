// The room for the mill of a castle by a river (docs/CRITICAL_ROUTE.md, *The mill*): asked for by its heist as a stop of
// Dog's, and laid out on the bank with nothing over the river before it.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { millWallOf } from '../src/castle/machines/millPlace';
import { Storeys } from '../src/castle/storeys';
import { settle } from '../src/castle/wish';
import type { FloorPlan, Room } from '../src/floorplan/floorPlan';
import type { HeistStop } from '../src/heist/ask';
import { planInHooks } from './helpers/castleInHooks';
import { nameRooms } from '../src/heist/places';
import { heistRecipe, writeAsk } from '../src/heist/writeAsk';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const asked = (seed: number, hasMill = true) => writeAsk(seed, 4, 3, 'everyRound', null, 0, 'none', true, false, false, false, false, hasMill);

describe('a heist that asks for a mill', () => {
  it('has it at one stop of Dog’s, on the ground floor, in nearly every heist of four', () => {
    const mills = SEEDS.map((seed) => {
      const { stops, places = [] } = asked(seed);
      const own = stops.filter(({ purpose }) => purpose === 'mill');
      expect(own.length, `seed ${seed}`).toBeLessThanOrEqual(1);
      expect(places.filter(({ is }) => is === 'mill').map(({ by }) => by), `seed ${seed}`).toEqual(own.map(({ id }) => [{ who: 'dachshund', at: id }]));
      for (const stop of own) expect(stop).toMatchObject({ who: 'dachshund', isOnly: true, where: { height: 'ground' } });
      return own.length;
    });
    expect(mills.reduce((sum, one) => sum + one, 0)).toBeGreaterThanOrEqual(190);
  });

  it('takes nothing from a round: each that has it has as much to take as without, or more, and no two things are the same', () => {
    const thingsIn = (stops: readonly HeistStop[], round: number) => stops.filter((stop) => stop.round === round && stop.thing).length;
    for (const seed of SEEDS) {
      const [withIt, without] = [asked(seed).stops, asked(seed, false).stops];
      expect(withIt.map(({ who, round }) => `${who} ${round}`)).toEqual(without.map(({ who, round }) => `${who} ${round}`));
      for (const round of [1, 2, 3]) expect(thingsIn(withIt, round), `seed ${seed}, round ${round}`).toBeGreaterThanOrEqual(thingsIn(without, round));
      const things = withIt.flatMap(({ thing }) => thing ?? []);
      expect(new Set(things).size, `seed ${seed}`).toBe(things.length);
    }
  });

  it('is only one by a river, whose recipe has a mill', () => {
    const { recipe } = castleNamed('bearbridge')!;
    const has = (more: object) => heistRecipe({ ...settle(recipe, 5), ...more }, 5).criticalRoute!.places?.some(({ is }) => is === 'mill') ?? false;
    expect([has({}), has({ siteKind: 'gorge' }), has({ machine: 'none' }), has({ machine: 'clock' })]).toEqual([true, false, false, false]);
  });
});

describe('Bearbridge’s plan', () => {
  const { recipe } = castleNamed('bearbridge')!;
  // Planned in hooks, a step in each: with a crossing asked for, a castle is dressed as well to see that it has its mill.
  describe.each([1, 2, 4, 8, 9, 11, 12, 13, 15, 19, 20, 21, 22, 28, 34])('castle %i', (seed) => {
    let plan: FloorPlan;
    planInHooks(settle(recipe, seed), seed, true, (planned) => { plan = planned.plan; });
    it('has the mill, on the bank that the gate is on, with a wall for its wheel', () => {
      const place = plan.critical!.places!.find(({ asked: { is } }) => is === 'mill')!;
      if (!place.given) throw new Error(place.why);
      // Across the river is where the two numbers of a cell's name add up to more than nothing.
      const across = (cell: string) => cell.split(':')[1].split(',').map(Number).reduce((sum, one) => sum + one, 0);
      const room = plan.rooms.find(({ id }) => id === place.rooms[0])!;
      expect(Math.max(...room.cells.map(across))).toBe(-6);
      // And that is where the machine finds its wall, with floor for the hoist and the hand wheel.
      const wall = millWallOf(new Storeys(plan))!;
      expect([wall.room.id, wall.hasHoist, wall.handSides.length > 0]).toEqual([room.id, true, true]);
    });
  });

  describe.each([1, 2, 4, 8])('castle %i, its spiral stairs', (seed) => {
    let plan: FloorPlan;
    planInHooks(settle(recipe, seed), seed, true, (planned) => { plan = planned.plan; });
    it('have a doorway at each end', () => {
      const spirals = plan.stairs.filter(({ kind }) => kind === 'spiral').flatMap(({ bottom, top }) => [bottom, top]);
      expect(spirals.filter(({ floor, cell }) => !plan.openings.some((one) => one.floor === floor && one.between.includes(cell)))).toEqual([]);
    });
  });
});

describe.each([5, 7, 10, 14, 20])('the mill of Bearbridge, seed %i', (seed) => {
  let [plan, dressed, room] = [] as unknown as [FloorPlan, DressedCastle, Room];
  beforeAll(() => { plan = planFor(settle(castleNamed('bearbridge')!.recipe, seed), seed, true).plan; });
  beforeAll(() => { dressed = dressCastle(plan); room = plan.rooms.find(({ purpose }) => purpose === 'mill')!; });

  it('has a room of its own on the bank, of four cells or more, where Dog has a stop', () => {
    const place = plan.critical!.places!.find(({ asked: { is } }) => is === 'mill')!;
    if (!place.given) throw new Error(place.why);
    expect(place.rooms).toEqual([room.id]);
    expect(place.by[0].who).toBe('dachshund');
    expect(room.floor).toBe(1);
    expect(room.cells.length).toBeGreaterThanOrEqual(4);
    const named = nameRooms(dressed).get(room.id)!;
    expect(named.name).toBe('mill');
    // The miller's chest is flat on top, for something to lie on.
    if (dressed.furnishings.pieces.some((piece) => piece.room === room.id && dressed.furnishings.models[piece.model].kind === 'Chest')) expect(named.source?.on).toBe('the chest');
  });

  it('has all of the machine there, with its wheel over open water', () => {
    const mill = dressed.machines.find(({ name }) => name === 'mill')!;
    const part = (id: string) => mill.parts.find((one) => one.id === id)!;
    for (const id of ['millstones', 'sack hoist', 'hand wheel']) expect(part(id).room, id).toBe(room.id);
    // Three cells of river along the wall and two out, open to the sky: 10 m by 6.8.
    const { storeys } = dressed;
    const { at } = mill.parts.find(({ kind }) => kind === 'water wheel')!;
    const cell = storeys.cellAt(at.x, -at.z)!;
    const next = (id: string) => storeys.cells.get(id)!.sides.flatMap(({ beyond }) => (beyond ? [beyond] : []));
    const over = plan.rooms.filter(({ openToSky }) => !openToSky);
    const isOpen = (id: string) => storeys.isOverChannel(id) && over.every(({ cells }) => !cells.includes(id)) && plan.floors.every(({ floor }) => storeys.at(floor, id) === undefined);
    const beside = next(cell).filter((id) => isOpen(id));
    expect(isOpen(cell)).toBe(true);
    expect(beside.length).toBeGreaterThanOrEqual(3);
  });
});
