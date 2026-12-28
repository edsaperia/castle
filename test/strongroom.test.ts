// The strongroom of a castle that has one (src/floorplan/strongroom.ts, src/castle/strongroom.ts): a low room with one way in,
// that nothing else of the castle is changed for, and its great door, shut until what opens it does.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withShutWays, type ShutWay } from '../src/castle/shutWays';
import { openStrongroom, strongroomIn, type Strongroom } from '../src/castle/strongroom';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { withStrongroom } from '../src/floorplan/strongroom';
import { CLOCK_BELLS } from '../src/machines/clock';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import type { Level } from '../src/player/level';
import { placePlayer, STAND_STILL, tick, type Player } from '../src/player/movement';
import { STRONGROOM_OPENERS } from '../src/recipe/recipe';
import { firstCastleInHooks } from './helpers/firstCastle';
import { pagePlan, standOn, waysIn, type WaysIn } from './helpers/pagePlan';
import { dressedInHooks } from './helpers/castleInHooks';

const planOf = (id: string, seed: number, strongroom: 'clock'): FloorPlan => planFor(settle({ ...castleNamed(id)!.recipe, strongroom }, seed), seed, true).plan;

describe.each([['bearbridge', 1], ['bearbridge', 2], ['bearbridge', 3], ['owlscar', 2], ['owlscar', 3], ['owlscar', 14], ['foxhall', 3], ['foxhall', 5], ['foxhall', 6]] as const)('the strongroom of %s %i', (id, seed) => {
  let own: FloorPlan;
  beforeAll(() => { own = planOf(id, seed, 'clock'); }, 60_000);

  it('is a small low room of the castle with one way in, seen from a room that is walked by', () => {
    const { room: name, before, floor, between: [inside, outside] } = own.strongroom!;
    const room = own.rooms.find((one) => one.id === name)!;
    expect(room).toMatchObject({ purpose: 'strongroom', floor, floorsHigh: 1, openToSky: false });
    expect(floor).toBeLessThanOrEqual(2);
    expect(room.cells.length).toBeLessThanOrEqual(6);
    const ways = own.openings.filter((way) => way.floor === floor && way.between.some((cell) => room.cells.includes(cell)) && !way.between.every((cell) => room.cells.includes(cell)));
    expect(ways).toHaveLength(1);
    expect(new Set(ways[0].between)).toEqual(new Set([inside, outside]));
    expect(own.rooms.find((one) => one.id === before)!.cells).toContain(outside);
    expect(own.stairs.some(({ bottom, top }) => [bottom, top].some((end) => end.floor === floor && room.cells.includes(end.cell)))).toBe(false);
  });

  it('is chosen in a finished plan, of which it changes nothing but what that room is for', () => {
    const { strongroom: _, ...rest } = own;
    const bare: FloorPlan = { ...rest, rooms: rest.rooms.map((room) => (room.id === own.strongroom!.room ? { ...room, purpose: undefined } : room)) };
    const again = withStrongroom(bare);
    expect(again.strongroom).toEqual(own.strongroom);
    expect({ ...again, rooms: again.rooms.filter(({ id }) => id !== own.strongroom!.room) }).toEqual({ ...own, rooms: own.rooms.filter(({ id }) => id !== own.strongroom!.room) });
    expect(withStrongroom({ ...bare, recipe: { ...bare.recipe, strongroom: 'none' } }).strongroom).toBeUndefined();
  });
});

function isWalkedTo(dressed: DressedCastle, own: ReturnType<typeof standOn>) {
  const { graph, level } = own;
  const { door, stand: [sx, sy, foot] } = strongroomIn(dressed)!;
  const gate = dressed.plan.rooms.find(({ kind }) => kind === 'gateHall')!.id;
  const seen = new Set(graph.room.flatMap((room, i) => (room === gate && graph.next[i].length ? [i] : [])));
  for (const here of seen) for (const next of graph.next[here]) seen.add(next);
  expect(seen.has(graph.strong!)).toBe(true);
  // From the doorway on by the floor itself, to the stand and to a step before the door, for one a little wider than any of the crew.
  const at = (i: number, j: number) => [door.at[0] + i * 0.1, door.at[1] + j * 0.1] as const;
  const reached = new Set(['0 0']);
  let [nearest, before] = [Infinity, 0];
  for (const spot of reached) {
    const [i, j] = spot.split(' ').map(Number);
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const [x, y] = at(a, b);
      const [far, out] = [Math.hypot(x - door.at[0], y - door.at[1]), (x - door.at[0]) * door.out[0] + (y - door.at[1]) * door.out[1]];
      if (reached.has(`${a} ${b}`) || far > 9 || (far < 1.3 && out > 0.9)) continue;
      if (level.nearest(x, -y, foot + 0.21, foot + 0.85, 0.17) || level.surfaceBelow(x, -y, foot + 0.3, foot - 0.3) === undefined) continue;
      reached.add(`${a} ${b}`);
      if (far < 1.3) before = Math.max(before, out);
      nearest = Math.min(nearest, Math.hypot(x - sx, y - sy));
    }
  }
  expect(nearest).toBeLessThan(0.5);
  expect(before).toBeGreaterThan(0.7);
}

// With all that stands in its rooms (`clearJoins`), and the doorway by itself, whose door is shut when the way is looked for.
describe.each([['foxhall', 3], ['foxhall', 4], ['foxhall', 18], ['foxhall', 23], ['owlscar', 1], ['owlscar', 2]] as const)('the way to the strongroom of %s %i', (id, seed) => {
  let [dressed, own] = [] as unknown as [DressedCastle, ReturnType<typeof standOn>];
  dressedInHooks(settle(castleNamed(id)!.recipe, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { own = standOn(dressed); }, 60_000);

  it('can be walked from the gate, through its door and right up to its stand', () => isWalkedTo(dressed, own));
});

describe('the way to the strongroom of the first Bearbridges that have one', () => {
  let four: readonly { dressed: DressedCastle; own: ReturnType<typeof standOn> }[] = [];
  firstCastleInHooks({ what: 'a strongroom', id: 'bearbridge', least: 4, has: ({ plan, dressed = dressCastle(plan) }) => (plan.strongroom ? { dressed, own: standOn(dressed) } : undefined) }, (_, __, all) => { four = all; });

  it('can be walked from the gate, through its door and right up to its stand', () => {
    for (const { dressed, own } of four) isWalkedTo(dressed, own);
  });
});

describe('its door', () => {
  let [dressed, stone, strong] = [] as unknown as [DressedCastle, Level, Strongroom];
  let [level, runs]: [Level, MachineRun[]] = [undefined!, []];
  const shut = new Set<ShutWay>();
  beforeAll(() => { dressed = dressCastle(planOf('owlscar', 2, 'clock')); }, 60_000);
  beforeAll(() => { stone = standOn(dressed).level; }, 60_000);
  beforeAll(() => {
    runs = dressed.machines.map((machine) => startMachine(machine));
    setMachinesInPlay(dressed, runs);
    strong = openStrongroom({ dressed }, shut)!;
    level = withShutWays(stone, shut);
  });
  const clock = () => runs.find(({ machine }) => machine.name === 'star clock')!;
  /** Somebody before it, so far out, turned to it. */
  const before = (far: number): Player => {
    const { at: [x, y, z], out: [ox, oy] } = strong.place.door;
    return placePlayer(x + ox * far, z + 0.02, -(y + oy * far), Math.atan2(ox, -oy));
  };
  const inwards = ({ x, z }: Player) => { const { at, out } = strong.place.door; return -((x - at[0]) * out[0] + (-z - at[1]) * out[1]); };
  /** Lets time pass, with somebody who walks straight on, or stands. */
  function pass(player: Player, seconds: number, isWalking: boolean): Player {
    for (let t = 0; t < seconds; t += 1 / 60) {
      for (const run of runs) run.tick(1 / 60);
      strong.tick(1 / 60, player);
      if (isWalking) player = tick(level, player, { ...STAND_STILL, forward: 1 });
    }
    return player;
  }

  it('is shut to whoever walks at it, and stays so', () => {
    expect(inwards(pass(before(1.2), 4, true))).toBeLessThan(0);
    expect([strong.share, strong.isEntered, shut.has(strong.place.door)]).toEqual([0, false, true]);
  });

  it('opens as the star clock strikes, and shuts again after it if nobody has gone in', () => {
    const player = before(1.2);
    clock().ring(CLOCK_BELLS.hour);
    pass(player, 2, false);
    expect([strong.share, shut.has(strong.place.door)]).toEqual([1, false]);
    pass(player, 6, false);
    expect([strong.share, shut.has(strong.place.door)]).toEqual([0, true]);
  });

  it('lets somebody in while it stands open, to its stand, and is open for good then', () => {
    clock().ring(CLOCK_BELLS.hour);
    let player = pass(before(0.9), 2, false);
    clock().ring(CLOCK_BELLS.hour);
    player = pass(player, 2.5, true);
    expect(inwards(player)).toBeGreaterThan(0.3);
    expect(strong.isEntered).toBe(true);
    pass(player, 20, false);
    expect(strong.share).toBe(1);
    strong.put(false);
    expect([strong.share, strong.isEntered]).toEqual([0, false]);
  });

  it('has floor to stand on before its stand', () => {
    const [x, y, z] = strong.place.stand;
    const around = Array.from({ length: 16 }, (_, k) => [x + Math.cos((k * Math.PI) / 8) * 0.45, -y + Math.sin((k * Math.PI) / 8) * 0.45] as const);
    expect(around.filter(([px, pz]) => stone.surfaceBelow(px, pz, z + 0.3, z - 0.3) !== undefined && !stone.nearest(px, pz, z + 0.2, z + 0.7, 0.16)).length).toBeGreaterThanOrEqual(6);
  });
});

it('has a way to open it for each opener that a recipe can name', async () => {
  const { OPENS } = await import('../src/castle/strongroom');
  expect(Object.keys(OPENS)).toEqual([...STRONGROOM_OPENERS]);
});

describe('a heist where it stands shut from the start, as the page has it', () => {
  let [dressed, level, graph, ways] = [] as unknown as [DressedCastle, Level, ReturnType<typeof standOn>['graph'], WaysIn];
  let door: Strongroom['place']['door'];
  beforeAll(() => { dressed = dressCastle(planOf('owlscar', 14, 'clock')); }, 60_000);
  beforeAll(() => {
    const shut = new Set<ShutWay>();
    ({ level, graph } = standOn(dressed));
    door = openStrongroom({ dressed }, shut)!.place.door;
    level = withShutWays(level, shut);
  }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, level, graph); }, 60_000);

  it('hangs no sign in its doorway, though the door is as flat as a wall', () => {
    const { signs = [] } = pagePlan(dressed, level, graph, ways);
    expect(signs.length).toBeGreaterThan(5);
    expect(signs.filter(({ at }) => Math.hypot(at.x - door.at[0], at.z + door.at[1]) < door.half + 0.05 && Math.abs(at.y - door.at[2] - 1) < 1)).toEqual([]);
  });
});
