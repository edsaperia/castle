// Bearbridge's vault (#407): a strongroom that lies behind the mill's water, dug with the wet cellar (src/castle/wetCellar.ts), whose
// door opens once Dog has stopped the mill and the last of the water has run off, and shuts if the river is let in again.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withGateWorks } from '../src/castle/machines/gateWorks';
import { withShutWays, type ShutWay } from '../src/castle/shutWays';
import { openStrongroom, type Strongroom } from '../src/castle/strongroom';
import { isDry, STANDING_WATER, withWetCellar } from '../src/castle/wetCellar';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import { heistRecipe } from '../src/heist/writeAsk';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { HAND_WHEEL } from '../src/minigames/sluice/place';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, tick, type Player } from '../src/player/movement';

const planOf = (seed: number, strongroom: 'none' | 'mill') => planFor(settle({ ...castleNamed('bearbridge')!.recipe, strongroom }, seed), seed, true).plan;

it.each([1, 3])('is found by a heist that is sent there, seed %i, for it is dug before the ways are answered', (seed) => {
  const recipe = settle(castleNamed('bearbridge')!.recipe, seed);
  const asked = heistRecipe(recipe, seed);
  const route = asked.criticalRoute!;
  const last = route.stops.at(-1)!.id;
  const stops = route.stops.map((stop) => (stop.id === last ? { ...stop, purpose: 'strongroom' as const, where: { height: 'ground' as const } } : stop));
  const plan = createFloorPlan({ ...asked, criticalRoute: { ...route, stops } }, seed, { digLast: withWetCellar });
  expect(plan.strongroom).toBeDefined();
  expect(plan.critical!.stops.at(-1)).toMatchObject({ given: true, room: plan.strongroom!.room });
  const way = plan.critical!.ways.find(({ asked: { to } }) => to === last)!;
  expect(way).toMatchObject({ given: true });
  expect((way as { rooms: string[] }).rooms.slice(-2)).toEqual([plan.wetCellar!.room, plan.strongroom!.room]);
}, 30_000);

describe.each([1, 3, 6])('the vault of Bearbridge, seed %i', (seed) => {
  let [bare, plan, dressed, level, run, strong] = [] as unknown as [FloorPlan, FloorPlan, DressedCastle, Level, MachineRun, Strongroom];
  beforeAll(() => { bare = planOf(seed, 'none'); }, 60_000);
  beforeAll(() => { plan = planOf(seed, 'mill'); }, 60_000);
  beforeAll(() => { dressed = dressCastle(plan); }, 60_000);
  beforeAll(() => {
    const shut = new Set<ShutWay>();
    run = startMachine(dressed.machines.find(({ name }) => name === 'mill')!);
    setMachinesInPlay(dressed, [run]);
    strong = openStrongroom({ dressed }, shut)!;
    level = withShutWays(withGateWorks(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -9, 0), ...castleSolids(dressed)]), dressed, plan), shut);
  }, 60_000);
  afterAll(() => setMachinesInPlay(dressed, undefined));
  const pass = (seconds: number, player: Player) => { for (let t = 0; t < seconds; t += 1 / 30) { run.tick(1 / 30); strong.tick(1 / 30, player); } };
  /** Somebody at the head of the stair. */
  const above = () => { const { to } = run.part(STANDING_WATER); return placePlayer(to!.x, 0.02, to!.z); };

  it('lies behind the wet cellar, with no other way in', () => {
    const { room, before, between: [inside, outside] } = plan.strongroom!;
    const own = (id: string) => plan.rooms.find((one) => one.id === id)!;
    expect(before).toBe(plan.wetCellar!.room);
    expect(own(room)).toMatchObject({ purpose: 'strongroom', floor: 0 });
    expect([own(room).cells.includes(inside), own(before).cells.includes(outside)]).toEqual([true, true]);
    const ways = plan.openings.filter(({ floor, between }) => floor === 0 && between.filter((cell) => own(room).cells.includes(cell)).length === 1);
    expect(ways).toHaveLength(1);
    expect(plan.critical!.stops.map(({ given }) => given)).toEqual(bare.critical!.stops.map(({ given }) => given));
  });

  it('is shut while its water stands, opens once that is gone, and shuts as the river comes in again', () => {
    pass(5, above());
    expect(strong.share).toBe(0);
    run.fail(HAND_WHEEL, 'shut');
    let isEarly = false;
    for (let t = 0; t < 30 && !isDry(run.movedOf(STANDING_WATER)); t += 0.2) { pass(0.2, above()); isEarly ||= strong.share > 0 && run.movedOf(STANDING_WATER) > 0.1; }
    expect(isEarly).toBe(false);
    pass(3, above());
    expect(strong.share).toBe(1);
    run.mend(HAND_WHEEL);
    pass(12, above());
    expect(strong.share).toBe(0);
  });

  it('is walked into, from the foot of the stair to its stand, when the way is dry', () => {
    run.fail(HAND_WHEEL, 'shut');
    pass(24, above());
    const { door: { at: [x, y, z], out: [ox, oy] }, stand } = strong.place;
    let player = placePlayer(x + ox * 0.7, z + 0.02, -(y + oy * 0.7), Math.atan2(ox, -oy));
    for (let t = 0; t < 2; t += 1 / 60) { player = tick(level, player, { ...STAND_STILL, forward: 1 }); strong.tick(1 / 60, player); }
    expect(strong.isEntered).toBe(true);
    expect(Math.hypot(stand[0] - x, stand[1] - y)).toBeGreaterThan(1);
    // Once somebody has been in it stands open for good.
    run.mend(HAND_WHEEL);
    pass(12, player);
    expect(strong.share).toBe(1);
  });
});
