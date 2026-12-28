import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { createGreatDoors, greatDoorsOf, type GreatDoor } from '../src/castle/greatDoors';
import { withShutWays, type ShutWay } from '../src/castle/shutWays';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick, type Player } from '../src/player/movement';
import { USUAL_RECIPE } from './helpers/usualRecipe';

// One behind a gatehouse's passage and one at a porch, as `entrance` asks.
describe.each(['gatehouse', 'porch'] as const)('the great doors of a castle with a %s', (entrance) => {
  let all: GreatDoor[];
  let [stone, level] = [] as unknown as [Level, Level];
  const shut = new Set<ShutWay>();
  beforeAll(() => {
    const dressed = dressCastle(firstPlan({ ...USUAL_RECIPE, entrance }, 7));
    all = greatDoorsOf(dressed);
    stone = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), ...castleSolids(dressed)]);
    level = withShutWays(stone, shut);
  }, 60_000);

  /** Walks straight on from so far out before the gate, or behind it, `aside` of its middle, and says how far through it got: over 0 is out. */
  function walkOn({ doorway: { at: [x, y, z], out }, along }: GreatDoor, from: number, aside: number): number {
    const at = [x + out[0] * from + along[0] * aside, y + out[1] * from + along[1] * aside];
    const way = from > 0 ? -1 : 1;
    let player: Player = placePlayer(at[0], z + 0.05, -at[1], Math.atan2(-out[0] * way, out[1] * way));
    for (let i = 0; i < 60 * 9; i++) player = tick(level, player, { right: 0, forward: 1, fast: false });
    return (player.x - x) * out[0] + (-player.z - y) * out[1];
  }

  it('have a small door 0.36 wide in the right one, and all the rest is shut', () => {
    expect(all.length).toBeGreaterThan(0);
    for (const { small: [from, to], shuts, doorway } of all) {
      expect(to - from).toBeCloseTo(0.36, 9);
      // Each leaf is 0.6125 wide, from its hinge 0.615 from the middle: the small door ends 0.07 short of its free side.
      expect(from).toBeCloseTo(0.0725, 6);
      expect(shuts).toHaveLength(4);
      expect(doorway.leaves.map(({ hand }) => hand)).toEqual(['left', 'right']);
    }
  });

  it('stop nobody by day', () => {
    const doors = createGreatDoors(all, shut);
    doors.put(false);
    expect([shut.size, doors.share]).toEqual([0, 1]);
    expect(walkOn(all[0], 1.6, 0)).toBeLessThan(-0.5);
  });

  it('let whoever walks straight at them in by the small door at night, wherever between the walls, and out again', () => {
    const doors = createGreatDoors(all, shut);
    doors.put(true);
    expect(shut.size).toBe(all.length * 4);
    for (const aside of [-0.4, -0.2, 0, 0.2, 0.4]) {
      expect(walkOn(all[0], 1.6, aside), `in, ${aside} aside`).toBeLessThan(-0.5);
      expect(walkOn(all[0], -1.3, aside), `out, ${aside} aside`).toBeGreaterThan(0.5);
    }
  });

  it('are thrown open over a moment, and shut again as they were', () => {
    const doors = createGreatDoors(all, shut);
    doors.put(true);
    doors.open();
    doors.tick(0.8);
    expect(doors.share).toBeCloseTo(0.5, 6);
    expect(shut.size).toBeGreaterThan(0);
    doors.tick(1);
    expect([doors.share, shut.size]).toEqual([1, 0]);
    doors.again();
    expect([doors.share, shut.size]).toEqual([0, all.length * 4]);
    // Already done, as the crew are seen getting away.
    doors.open(true);
    expect([doors.share, shut.size]).toEqual([1, 0]);
  });
});

it('are left alone where a machine winds the gate', () => {
  const dressed = dressCastle(firstPlan(DEMO_RECIPE, 1));
  const before = greatDoorsOf(dressed).length;
  const wound = { ...dressed, machines: [{ name: 'treadwheel', parts: [{ what: 'portcullis' }] }] } as unknown as Parameters<typeof greatDoorsOf>[0];
  expect(greatDoorsOf(wound)).toHaveLength(before - 1);
});
