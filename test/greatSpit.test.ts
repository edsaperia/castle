// The great spit of Mousehold's kitchen (docs/MACHINES.md, #263): as plain data, and in the castles that have it.
import { beforeAll, describe, expect, it } from 'vitest';
import { distance } from '../src/architecture/plan';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { greatSpit, ringsForDinner, type SpitPlace } from '../src/castle/machines/spit';
import { spitWallsOf } from '../src/castle/machines/spitPlace';
import { settle } from '../src/castle/wish';
import { carriesUnder, COVER } from '../src/machines/cover';
import { createMachineEars } from '../src/machines/ears';
import { machineRefusals, type Part } from '../src/machines/machine';
import { outOfOrder, startMachine } from '../src/machines/run';
import { teethOf } from '../src/props/machineParts';
import { metres } from '../src/scale';
import { SPIT } from '../src/spitMeasures';

const yaw = 0.7;
const hearth = { foot: { x: 3, y: 0, z: -2 }, yaw };
/** Before a wall so many units along to the right, which faces the hearth's at a right angle. */
const waiterAt = (along: number) => ({ foot: { x: 3 + Math.cos(yaw) * along, y: 0, z: -2 - Math.sin(yaw) * along }, yaw: yaw - Math.PI / 2 });
const PLACE: SpitPlace = { kitchen: 'kitchen', hall: 'hall', hearth, waiter: waiterAt(3), storey: 2 };
const machine = greatSpit(PLACE);
const named = (parts: readonly Part[], id: string) => parts.find((one) => one.id === id)!;
const apart = ({ at: a }: Part, { at: b }: Part) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const going = (run: ReturnType<typeof startMachine>) => run.machine.parts.filter(({ id }) => run.stateOf(id) === 'going').map(({ id }) => id);

describe.each([['to the right', 3], ['to the left', -3]])('the great spit, its waiter %s', (_, along) => {
  const own = greatSpit({ ...PLACE, waiter: waiterAt(along) });

  it('is a machine that nothing is wrong with', () => { expect(machineRefusals(own)).toEqual([]); });

  it.each([['fan', 'small cog'], ['small cog', 'great cog']])('has teeth that meet, and that go by tooth for tooth the other way: %s, %s', (one, other) => {
    const [a, b] = [named(own.parts, one), named(own.parts, other)];
    expect(apart(a, b)).toBeCloseTo(a.size + b.size, 6);
    expect(a.rate * teethOf(a.size)).toBeCloseTo(-b.rate * teethOf(b.size), 6);
  });

  it('has its wheels on the hearth’s wall, between the piers and under the beams, the last on the waiter’s side', () => {
    const from = ({ at }: Part) => [at.x - hearth.foot.x, at.z - hearth.foot.z] as const;
    const out = (one: Part) => { const [x, z] = from(one); return x * Math.sin(yaw) + z * Math.cos(yaw); };
    const across = (one: Part) => { const [x, z] = from(one); return x * Math.cos(yaw) - z * Math.sin(yaw); };
    for (const id of ['fan', 'small cog', 'great cog', 'spit wheel']) {
      const one = named(own.parts, id);
      expect(out(one), id).toBeCloseTo(metres(SPIT.front), 6);
      expect(Math.abs(across(one)) + one.size, id).toBeLessThan(metres(SPIT.wide) / 2);
      expect(one.at.y + one.size, id).toBeLessThan(metres(3.4));
    }
    expect(Math.sign(across(named(own.parts, 'great cog')))).toBe(Math.sign(along));
    expect(named(own.parts, 'dinner bell').at.y).toBeGreaterThan(PLACE.storey);
  });
});

describe('the great spit, going', () => {
  it('has all of it going as one finds it, with the waiter below', () => {
    const run = startMachine(machine);
    expect(going(run)).toHaveLength(machine.parts.length);
    expect([named(machine.parts, 'dinner bell').room, run.movedOf('dumb waiter'), outOfOrder([run])]).toEqual(['hall', 0, []]);
  });

  it('comes to rest, all but the fire, when the flue is shut, and begins again when it is opened', () => {
    const run = startMachine(machine);
    run.fail('flue', 'shut');
    run.tick(8);
    expect([going(run), run.movedOf('lever')]).toEqual([['kitchen fire'], 0]);
    run.mend('flue');
    run.tick(8);
    expect([going(run).length, run.movedOf('lever')]).toEqual([machine.parts.length, 1]);
  });

  it('is found shut where that is asked, and once it is opened dinner is up in the hall within a quarter of a minute', () => {
    const run = startMachine(greatSpit({ ...PLACE, isShut: true }));
    const tend = ringsForDinner(run);
    run.tick(3);
    expect([going(run), run.movedOf('dumb waiter'), outOfOrder([run]).map(({ part: { id, room }, fault }) => [id, room, fault])]).toEqual([['kitchen fire'], 0, [['flue', 'kitchen', 'shut']]]);
    run.mend('flue');
    let seconds = 0;
    while (run.rungAgo('dinner bell') === Infinity && seconds < 60) { run.tick(0.1); tend(0.1); seconds += 0.1; }
    // Long enough to be watched, and not so long that one gives it up.
    expect(seconds).toBeGreaterThan(6);
    expect(seconds).toBeLessThan(15);
    expect(run.movedOf('waiter in the hall')).toBe(1);
  });

  it('has its fan spin, and nothing after it, while the small cog is gone', () => {
    const run = startMachine(machine);
    run.fail('small cog', 'missing');
    run.tick(8);
    expect(going(run).sort()).toEqual(['fan', 'flue', 'kitchen fire', 'lever']);
  });

  it('sends the waiter up and down again and again, the tray in the kitchen and in the hall as one, and rings once for each time it is up', () => {
    const run = startMachine(machine);
    const tend = ringsForDinner(run);
    let [rings, most, last] = [0, 0, 0];
    for (let k = 0; k < 1000; k++) {
      run.tick(0.1);
      tend(0.1);
      expect(run.movedOf('waiter in the hall')).toBe(run.movedOf('dumb waiter'));
      most = Math.max(most, Math.abs(run.movedOf('dinner bell')));
      const number = run.happenings.filter(({ kind }) => kind === 'rings').at(-1)?.number ?? 0;
      if (number !== last) { rings++; last = number; }
    }
    // Seven seconds up, five there, seven down and five below.
    expect(rings).toBe(4);
    expect(most).toBeGreaterThan(0.2);
  });

  it('goes on from where it stopped', () => {
    const run = startMachine(machine);
    run.tick(3);
    run.fail('flue', 'shut');
    run.tick(8);
    const stopped = run.movedOf('dumb waiter');
    expect(stopped).toBeGreaterThan(0.2);
    expect(stopped).toBeLessThan(1);
    run.tick(5);
    expect(run.movedOf('dumb waiter')).toBe(stopped);
    run.mend('flue');
    run.tick(6);
    expect(run.movedOf('dumb waiter')).toBeGreaterThan(stopped);
  });
});

describe('the great spit, heard', () => {
  it('clicks, creaks and is set down at each end, and its bell is heard near the hall and not all over the castle', () => {
    const run = startMachine(machine);
    const [tend, ears] = [ringsForDinner(run), createMachineEars([run])];
    const heard = Array.from({ length: 480 }, () => { run.tick(0.05); tend(0.05); return ears(); }).flat();
    const of = (name: string) => heard.filter((one) => one.name === name);
    expect(of('bell rings')).toHaveLength(1);
    expect(of('bell rings')[0].far).toBeLessThan(metres(40));
    expect(of('put down').map(({ room }) => room)).toEqual(['hall', 'kitchen']);
    expect(of('rope creaks').length).toBeGreaterThanOrEqual(6);
    expect(of('bow is ready').length).toBeGreaterThan(20);
  });

  it('hides a noise near its bell for a moment, and none further off', () => {
    const run = startMachine(machine);
    const { at } = named(machine.parts, 'dinner bell');
    const far = { ...at, x: at.x + metres(15) };
    expect(carriesUnder([run], at)).toBe(1);
    run.ring('dinner bell');
    expect([carriesUnder([run], at), carriesUnder([run], far), carriesUnder([run])]).toEqual([COVER.carries, 1, 1]);
    run.tick(3);
    expect(carriesUnder([run], at)).toBe(1);
  });
});

it('a part that goes to and fro is refused without ends', () => {
  expect(machineRefusals({ name: 'spit', parts: [{ ...named(machine.parts, 'kitchen fire'), rests: 2 }] })).toEqual(['The kitchen fire goes to and fro, and has no ends, or goes back by itself.']);
});

describe.each([1, 4, 7, 11, 16, 17])('the kitchen of Mousehold, seed %i', (seed) => {
  let castle: DressedCastle;
  beforeAll(() => { castle = dressCastle(planFor(settle(castleNamed('mousehold')!.recipe, seed), seed, true).plan); }, 60_000);

  it('has the great spit on a wall of its own, with nothing else in its way', () => {
    const { kitchen, hearth: wall, hall, waiter } = spitWallsOf(castle.storeys)!;
    expect(castle.machines.map(({ name }) => name)).toEqual(['spit']);
    const { models, pieces } = castle.furnishings;
    const inKitchen = pieces.filter(({ room }) => room === kitchen.id);
    const hearths = inKitchen.filter(({ model }) => models[model].kind === 'Kitchen hearth');
    expect(hearths.map(({ model }) => models[model].furniture!.design)).toEqual(['Great spit']);
    expect(distance([hearths[0].at[0], hearths[0].at[1]], wall.middle)).toBeLessThan(0.25);
    expect(castle.windows.filter((one) => one.floor === 1 && one.cell === wall.cell && one.side === wall.side)).toEqual([]);
    if (!waiter || !hall) return;
    // Neither a window nor furniture where the waiter goes up, in either room.
    expect(castle.windows.filter((one) => one.floor <= 2 && one.cell === waiter.cell && one.side === waiter.side)).toEqual([]);
    // Banners hang high over it.
    const at = [waiter.middle[0] + waiter.inwards[0] * 0.23, waiter.middle[1] + waiter.inwards[1] * 0.23] as const;
    for (const { room, at: [x, y, z] } of [...pieces, ...castle.lamps.map((lamp) => ({ room: lamp.room, at: lamp.at }))]) if (z < metres(6.6) && (room === kitchen.id || room === hall.id)) expect(distance([x, y], [...at])).toBeGreaterThan(0.3);
  });
});
