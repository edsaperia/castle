// The geese of Goosemere, out on the lake in a line until breakfast (src/castle/geese.ts): on open water that the castle looks
// out on, one behind another with the last a little behind, and home by the gate once the time is up.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { buildLand, planFor, type Outdoors, type Planned } from '../src/castle/createCastle';
import { entrancesOf, inFrame } from '../src/castle/entrances';
import { createFlock, GEESE, shotOfLake, type Flock, type GeeseOut } from '../src/castle/geese';
import { settle } from '../src/castle/wish';
import { heightAt } from '../src/terrain/heightfield';
import { turnTo } from '../src/sums';
import * as THREE from 'three';

const goosemere = castleNamed('goosemere')!.recipe;
const STEP = 1 / 30;
const TIME_IS_UP = true;
const run = (flock: Flock, seconds: number, isTimeUp = false) => Array.from({ length: Math.round(seconds / STEP) }, () => flock.advance(STEP, isTimeUp)).flat();

describe.each([1, 5, 9, 12, 14, 20])('the geese of Goosemere, seed %i', (seed) => {
  let planned: Planned;
  let outdoors: Outdoors;
  let out: GeeseOut;
  beforeAll(() => { planned = planFor(settle(goosemere, seed), seed, true); });
  beforeAll(() => {
    outdoors = buildLand(settle(goosemere, seed), seed, planned);
    out = outdoors.onLand.geese!;
  });
  /** How deep the lake is at a place, and how high the ground is. */
  const landAt = (x: number, z: number) => {
    const { ground: { terrain: { field }, toPlan } } = outdoors;
    const at = new THREE.Vector3(x, 0, z).applyMatrix4(toPlan.clone().invert());
    return new THREE.Vector3(at.x, heightAt(field, at.x, -at.z), at.z).applyMatrix4(toPlan).y;
  };

  it('are on the water, all the way round', () => {
    const flock = createFlock(out, seed);
    for (let k = 0; k < 60; k++) {
      run(flock, 3);
      for (const { x, y, z } of flock.geese) expect(y - landAt(x, z)).toBeGreaterThan(0);
    }
  });

  it('go one behind another, the last further behind than any', () => {
    const flock = createFlock(out, seed);
    run(flock, 20);
    const { middle } = out.round;
    const ways = flock.geese.map(({ x, z }) => Math.atan2(z - middle.z, x - middle.x));
    const gaps = ways.slice(1).map((way, i) => turnTo(way, ways[i]));
    for (const gap of gaps) expect(gap).toBeGreaterThan(0);
    expect(gaps.at(-1)!).toBeGreaterThan(Math.max(...gaps.slice(0, -1)) * 1.5);
  });

  it('are heard at once when the time is up, and all look to the castle before any of them goes', () => {
    const flock = createFlock(out, seed);
    run(flock, 10);
    const before = flock.geese.map(({ x, z }) => [x, z]);
    const [first] = flock.advance(STEP, TIME_IS_UP);
    expect(first.name).toBe('honk honks');
    // No wall keeps it out, and it is heard from the furthest lake.
    expect(first.room).toBeUndefined();
    expect(first.far!).toBeGreaterThan(Math.hypot(out.round.middle.x, out.round.middle.z) + 30);
    run(flock, GEESE.turns - STEP * 2, TIME_IS_UP);
    flock.geese.forEach(({ x, z, yaw }, i) => {
      expect(Math.hypot(x - before[i][0], z - before[i][1])).toBeLessThan(0.05);
      // But for the last, who has not noticed yet.
      if (i < flock.geese.length - 1) expect(Math.abs(turnTo(yaw, Math.atan2(-(out.home[0].x - x), -(out.home[0].z - z))))).toBeLessThan(0.1);
    });
  });

  it('come home over the land and in at the gate, none upon another, the smallest last', () => {
    const flock = createFlock(out, seed);
    run(flock, 10);
    const [gate] = entrancesOf(planned.plan);
    let [seconds, left] = [0, flock.geese];
    for (; flock.in < GEESE.tall.length && seconds < 60; seconds += STEP) {
      left = flock.geese;
      flock.advance(STEP, TIME_IS_UP);
      for (const [i, one] of flock.geese.entries()) {
        const [u, v] = inFrame(gate, one.x, -one.z);
        // Before the gate they are on the bridge or its road, which the ground is not told of.
        if (Math.abs(u) > 1 || v > 12) expect(one.y).toBeGreaterThan(landAt(one.x, one.z) - 0.05);
        if (seconds > 3 && v > 6) for (const other of flock.geese.slice(i + 1)) expect(Math.hypot(one.x - other.x, one.y - other.y, one.z - other.z)).toBeGreaterThan(0.5);
      }
    }
    expect(seconds).toBeLessThan(40);
    expect(left).toHaveLength(1);
    expect(left[0].tall).toBe(GEESE.tall.at(-1));
    expect(flock.isAtGate).toBe(true);
    const [u, v] = inFrame(gate, left[0].x, -left[0].z);
    expect(Math.abs(u)).toBeLessThan(0.1);
    expect(v).toBeLessThan(0.5);
  });

  it('are filmed from across the water, over it, with nothing of the land before them', () => {
    const { middle, radius } = out.round;
    for (const share of [0, 0.5, 1]) {
      const { x, y, z, yaw } = shotOfLake(out, share);
      expect(y - landAt(x, z)).toBeGreaterThan(0.3);
      expect(Math.hypot(x - middle.x, z - middle.z)).toBeGreaterThan(radius + 2);
      expect(Math.abs(turnTo(yaw, Math.atan2(-(middle.x - x), -(middle.z - z))))).toBeLessThan(0.01);
      for (let k = 0.1; k < 0.95; k += 0.05) expect(y + (middle.y - y) * k).toBeGreaterThan(landAt(x + (middle.x - x) * k, z + (middle.z - z) * k));
    }
    // And the castle behind them.
    expect(out.from.hasCastle).toBe(true);
  });

  it('are back on the lake when the heist begins again', () => {
    const flock = createFlock(out, seed);
    run(flock, 12, TIME_IS_UP);
    run(flock, 1);
    expect(flock.geese).toHaveLength(GEESE.tall.length);
    expect(flock.isComing || flock.isAtGate).toBe(false);
  });
});

it('nobody is out on the lake where the castle does not say so', () => {
  const recipe = { ...settle(goosemere, 1), household: 'any' } as const;
  expect(buildLand(recipe, 1, planFor(recipe, 1)).onLand.geese).toBeNull();
});
