import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import { createWheelGuard } from '../src/guards/wheelGuard';
import type { Machine } from '../src/machines/machine';
import { startMachine } from '../src/machines/run';
import { TREADWHEEL_FLOOR, TREADWHEEL_LIP } from '../src/machines/wheels';
import { TREADWHEEL } from '../src/props/treadwheel';
import { metres } from '../src/scale';

const WHEEL = { id: 'wheel', kind: 'treadwheel', room: 'hall', at: { x: 3, y: metres(TREADWHEEL_FLOOR + TREADWHEEL_LIP), z: -2 }, yaw: 0.7, size: metres(1.5), rate: 0.74 } as const;
const machine: Machine = { name: 'treadwheel', parts: [WHEEL] };

function begin(rate: number = WHEEL.rate) {
  const run = startMachine({ ...machine, parts: [{ ...WHEEL, rate }] });
  const guard = createWheelGuard(run, { ...WHEEL, rate });
  const states: string[] = [];
  const go = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      run.tick(1 / 30);
      guard.tick(1 / 30);
      if (states.at(-1) !== guard.state) states.push(guard.state);
    }
  };
  return { run, guard, go, states };
}

describe('the guard in the wheel', () => {
  it('treads as fast as it turns, facing the way its floor comes from', () => {
    for (const rate of [0.74, -0.74]) {
      const { guard, go, run } = begin(rate);
      go(3);
      expect(guard.body).toMatchObject({ act: { clip: 'treads' } });
      expect(guard.body.speed).toBeCloseTo(0.74 * metres(TREADWHEEL_FLOOR));
      // At its lowest the floor goes along the wheel's own z, against its turn: he walks the other way.
      const floor = -Math.sign(run.speedOf('wheel') * rate);
      const ahead = [-Math.sin(guard.body.yaw), -Math.cos(guard.body.yaw)];
      expect(Math.sign(ahead[0] * Math.sin(WHEEL.yaw) + ahead[1] * Math.cos(WHEEL.yaw))).toBe(-floor);
    }
  });

  it('gets out when it stops, looks at it from both sides, and waits', () => {
    const { run, guard, go, states } = begin();
    run.fail('wheel', 'jammed');
    go(25);
    expect(states).toEqual(['treading', 'walking', 'looking', 'walking', 'looking', 'walking', 'waiting']);
    expect([guard.isIn, guard.body.act]).toEqual([false, undefined]);
    expect(guard.body.y).toBeCloseTo(0);
    // It is mended: he is in it again before it goes.
    run.mend('wheel');
    go(0.5);
    expect(run.speedOf('wheel')).toBeLessThan(0.1);
    go(6);
    expect([guard.state, run.stateOf('wheel')]).toEqual(['treading', 'going']);
    expect(run.speedOf('wheel')).toBe(1);
  });

  it('goes through nothing of the wheel on his way round it', () => {
    const { run, guard, go } = begin();
    run.fail('wheel', 'jammed');
    let nearest = Infinity;
    for (let t = 0; t < 25; t += 0.1) {
      go(0.1);
      const { x, y, z } = guard.body;
      if (y > 0.01 || guard.isIn) continue;
      const [dx, dz] = [x - WHEEL.at.x, z - WHEEL.at.z];
      const [along, on] = [dx * Math.cos(WHEEL.yaw) - dz * Math.sin(WHEEL.yaw), dx * Math.sin(WHEEL.yaw) + dz * Math.cos(WHEEL.yaw)].map((v) => v / metres(1));
      const aside = Math.max(-TREADWHEEL.wide / 2 - along, along - TREADWHEEL.trestles[1], 0);
      const before = Math.max(Math.abs(on) - TREADWHEEL.rim, 0);
      nearest = Math.min(nearest, Math.hypot(aside, before));
    }
    expect(nearest).toBeGreaterThan(0.3);
  });

  it('can be sent off, and then it stands until he is back, or somebody else has it', () => {
    const { run, guard, go } = begin();
    const far = { x: 9, y: 0, z: 1 };
    go(1);
    guard.sendOff([far]);
    go(18);
    expect(guard.state).toBe('away');
    expect([guard.body.x, guard.body.z]).toEqual([far.x, far.z]);
    expect([run.stateOf('wheel'), run.faultOf('wheel')]).toEqual(['broken', 'missing']);
    // Dog has it.
    guard.leaveItTo(true);
    run.mend('wheel');
    go(3);
    expect([run.speedOf('wheel'), guard.state]).toEqual([1, 'away']);
    guard.leaveItTo(false);
    go(1);
    expect(run.faultOf('wheel')).toBe('missing');
    guard.comeBack();
    go(20);
    expect([guard.state, run.speedOf('wheel')]).toEqual(['treading', 1]);
  });
});

it('no way that a guard’s round goes by leads out by the front gate, so a shut one stops nobody on his round', () => {
  for (const seed of [3, 5]) {
    const { plan } = planFor(settle(castleNamed('houndsmoor')!.recipe, seed), seed, true);
    for (const { cell, floor, edge } of plan.gates) {
      const same = plan.openings.filter((one) => one.floor === floor && one.between.includes(cell) && one.edge.flat().every((v, i) => Math.abs(v - edge.flat()[i]) < 1e-6 || Math.abs(v - [...edge[1], ...edge[0]][i]) < 1e-6));
      expect(same).toEqual([]);
    }
  }
});
