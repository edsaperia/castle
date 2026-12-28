// The clock of a castle with a great tower (docs/MACHINES.md, *The clock*): what it strikes, what is heard and hidden by
// that, and how it stands in Belfry Crag.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { CLOCK_BELLS, hastenTo, HOUR, strikes, strokesAt, untilItStrikes } from '../src/machines/clock';
import { COVER, underMachines } from '../src/machines/cover';
import { createMachineEars } from '../src/machines/ears';
import { machineRefusals, type Machine, type Part } from '../src/machines/machine';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine } from '../src/machines/run';
import { teethOf } from '../src/props/machineParts';
import { askedMachines } from '../src/castle/drawnBridges';

const part = (id: string, kind: Part['kind'], more: Partial<Part> = {}): Part => ({ id, kind, room: 'tower', at: { x: 0, y: 0, z: 0 }, yaw: 0, size: 1, rate: 1, ...more });
const small: Machine = {
  name: 'clock',
  parts: [
    part('weight', 'weight'),
    part('pendulum', 'pendulum', { needs: ['pulling'], by: ['weight'], rate: Math.PI }),
    part('hands', 'hands', { room: null, needs: ['turning'], by: ['pendulum'], rate: 1 / HOUR }),
    ...[CLOCK_BELLS.hour, ...CLOCK_BELLS.quarters].map((id, i) => part(id, 'bell', { size: 0.5 / (i + 1), rate: 0, needs: ['turning'], by: ['hands'] })),
  ],
};
/** What is struck in so many seconds from an hour on: which bell, and when. */
function struck(from: number, seconds: number) {
  const run = startMachine(small);
  run.put('hands', from);
  const tend = strikes(run);
  const heard: [string, number][] = [];
  let told = 0;
  for (let t = 0; t < seconds; t += 0.1) {
    run.tick(0.1);
    tend(0.1);
    for (const { kind, part: id, number } of run.happenings) if (kind === 'rings' && number > told) { heard.push([id, t]); told = number; }
  }
  return heard;
}

describe('what a clock strikes', () => {
  it('is two small bells for each quarter gone, and the great bell once for each hour, twelve at noon and at midnight', () => {
    expect([1, 2, 3].map((quarter) => strokesAt(5, quarter).map(({ bell }) => bell[0]).join(''))).toEqual(['sm', 'smsm', 'smsmsm']);
    expect([0, 1, 5, 12, 13, 23, 24].map((hour) => strokesAt(hour, 0).length)).toEqual([12, 1, 5, 12, 1, 11, 12]);
    expect(new Set(strokesAt(3, 0).map(({ bell }) => bell))).toEqual(new Set(['great bell']));
  });

  it('comes as the hands come to it, and four times in a quarter of an hour', () => {
    // From three seconds before five.
    const heard = struck(5 - 3 / HOUR, 16);
    expect(heard.map(([bell]) => bell)).toEqual(Array(5).fill('great bell'));
    expect(heard[0][1]).toBeCloseTo(3, 0);
    expect(heard[4][1] - heard[3][1]).toBeCloseTo(1.9, 0);
    expect(struck(5 + 1 / HOUR, HOUR).filter(([bell]) => bell === 'small bell')).toHaveLength(1 + 2 + 3);
  });

  it('is nothing for the hours that it is put past, nor while it stands still', () => {
    const run = startMachine(small);
    const tend = strikes(run);
    run.put('hands', 17.6);
    tend(0.1);
    run.tick(1);
    tend(1);
    expect(run.happenings).toEqual([]);
    expect(untilItStrikes(run)).toBeCloseTo(0.15 * HOUR - 1, 0);
    run.fail('pendulum', 'broken');
    run.tick(1);
    expect(untilItStrikes(run)).toBeUndefined();
  });

  it('can be put on to strike the third quarter in a few seconds, and is never put back', () => {
    const run = startMachine(small);
    const tend = strikes(run);
    run.put('hands', 17.2);
    tend(0.1);
    hastenTo(run, 11);
    expect(untilItStrikes(run)).toBeCloseTo(11, 6);
    hastenTo(run, 20);
    expect(untilItStrikes(run)).toBeCloseTo(11, 6);
    // Its six strokes, and nothing before them for the quarters it was put past.
    let first: number | undefined;
    for (let t = 0; t < 24; t += 0.1) { tend(0); run.tick(0.1); tend(0.1); if (run.happenings.some(({ kind }) => kind === 'rings')) first ??= t; }
    expect(first).toBeCloseTo(11, 0);
    expect(run.happenings.filter(({ kind }) => kind === 'rings').map(({ part: id }) => id)).toEqual(['small bell', 'middle bell', 'small bell', 'middle bell', 'small bell', 'middle bell']);
    run.put('hands', 17.8);
    hastenTo(run, 11);
    expect(run.movedOf('hands')).toBeCloseTo(18.75 - 11 / HOUR, 9);
  });

  it('is heard as a bell, the larger the lower, and the pendulum at the end of each swing', () => {
    const run = startMachine(small);
    const ears = createMachineEars([run]);
    ears();
    const ticks = Array.from({ length: 50 }, () => { run.tick(0.1); return ears(); }).flat();
    expect(ticks.map(({ name }) => name)).toEqual(Array(5).fill('bow is ready'));
    run.ring('great bell');
    run.ring('small bell');
    const [great, little] = ears();
    expect([great.name, little.name, great.room]).toEqual(['bell rings', 'bell rings', undefined]);
    expect(great.pitch).toBeLessThan(little.pitch);
    expect(ears()).toEqual([]);
  });

  it('hides a noise for two seconds from each stroke', () => {
    const [castle, run] = [{}, startMachine(small)];
    setMachinesInPlay(castle, [run]);
    const crash = { carries: 8 };
    expect(underMachines(castle, crash).carries).toBe(8);
    run.ring('great bell');
    expect(underMachines(castle, crash).carries).toBe(8 * COVER.carries);
    expect(underMachines({}, crash).carries).toBe(8);
    run.tick(COVER.seconds + 0.1);
    expect(underMachines(castle, crash).carries).toBe(8);
    setMachinesInPlay(castle, undefined);
  });
});

const belfry = castleNamed('belfry-crag')!.recipe;
describe.each([1, 2, 3, 4, 7, 10, 12, 20])('the clock of Belfry Crag, seed %i', (seed) => {
  let plan: FloorPlan;
  let castle: DressedCastle;
  let own: Map<string, Part>;
  beforeAll(() => { plan = planFor(settle(belfry, seed), seed, true).plan; }, 60_000);
  beforeAll(() => {
    castle = dressCastle(plan);
    own = new Map(castle.machines[0]?.parts.map((one) => [one.id, one]));
  }, 60_000);

  it('is there, whole, and goes', () => {
    expect(askedMachines(castle).map(({ name }) => name)).toEqual(['clock']);
    expect(machineRefusals(castle.machines[0])).toEqual([]);
    const run = startMachine(castle.machines[0]);
    for (const { id } of castle.machines[0].parts) expect(run.stateOf(id), id).toBe('going');
    // The train out, and the hands stand still.
    run.fail('going train', 'missing');
    run.tick(5);
    expect(['great wheel', 'hands', 'great bell'].map(run.stateOf)).toEqual(['going', 'still', 'still']);
  });

  it('has its works in the bell tower, and its bells are the tower’s', () => {
    for (const { id, room, at } of own.values()) {
      expect(room, id).toBe(id === 'hands' ? null : castle.bells!.room);
      if (room) expect(castle.storeys.at(castle.storeys.floorAt(at.y, castle.storeys.cellAt(at.x, -at.z)), castle.storeys.cellAt(at.x, -at.z)), id).toMatchObject({ id: room });
    }
    expect(['great bell', 'middle bell', 'small bell'].map((id) => own.get(id)!.size)).toEqual(castle.bells!.bells.map(({ radius }) => radius));
  });

  it('has wheels whose teeth stand in each other’s gaps', () => {
    for (const { id, by: [driver] = [], kind, at, size, starts = 0, rate, what } of own.values()) {
      const last = own.get(driver)!;
      if (kind !== 'cog' || last.kind !== 'cog' || last.what !== what) continue;
      const [dx, dy, dz] = [at.x - last.at.x, at.y - last.at.y, at.z - last.at.z];
      expect(Math.hypot(dx, dy, dz), id).toBeCloseTo(size + last.size, 5);
      expect(rate * teethOf(size), id).toBeCloseTo(-last.rate * teethOf(last.size), 6);
      // The way to it, as the wheel itself has it: to its right, and up, or for one that lies flat to the wall.
      const right = dx * Math.cos(last.yaw) - dz * Math.sin(last.yaw);
      const up = what ? -(dx * Math.sin(last.yaw) + dz * Math.cos(last.yaw)) : dy;
      const towards = Math.atan2(up, right);
      const meets = teethOf(last.size) * (towards - (last.starts ?? 0)) + teethOf(size) * (towards + Math.PI - starts) - Math.PI;
      expect(Math.cos(meets), id).toBeCloseTo(1, 5);
    }
  });

  it('tells the hour outside on a clear wall high over the roofs, with no window behind it', () => {
    const face = castle.clockFace!;
    const { at, yaw, size } = own.get('hands')!;
    expect([at.x, -at.z, at.y]).toEqual([...face.at]);
    expect([Math.sin(yaw), -Math.cos(yaw)]).toEqual([expect.closeTo(face.out[0], 9), expect.closeTo(face.out[1], 9)]);
    expect(face.floor).toBeGreaterThan(plan.recipe.floors);
    const side = castle.storeys.cells.get(face.cell)!.sides[face.side];
    expect(size * 2).toBeLessThan(side.length);
    for (const floor of [face.floor, face.floor + 1]) {
      expect(castle.storeys.standing(floor, face.cell, side)).toEqual({ kind: 'wall', opening: null });
      expect(castle.storeys.at(floor, side.beyond)).toBeUndefined();
    }
    expect(castle.windows.filter((one) => one.cell === face.cell && one.side === face.side && one.top > at.y - size)).toEqual([]);
  });

  it('has shafts that stay inside the tower all the way to the wall behind the face', () => {
    const { storeys, bells } = castle;
    for (const { id, kind, what, at, yaw, size } of own.values()) {
      if (kind !== 'shaft' || what) continue;
      for (let t = -0.49; t < 0.5; t += 0.02) {
        const [x, y] = [at.x + Math.sin(yaw) * size * t, -at.z - Math.cos(yaw) * size * t];
        expect(storeys.at(castle.clockFace!.floor, storeys.cellAt(x, y)), `${id} at ${t.toFixed(2)}`).toMatchObject({ id: bells!.room });
      }
    }
  });

  it('has shafts that pass its bells’ beams', () => {
    const { at } = own.get('shaft')!;
    for (const { at: [bx, by], along } of castle.bells!.bells) expect(Math.abs((at.x - bx) * along[1] - (-at.z - by) * along[0])).toBeGreaterThan(0.1);
  });
});
