// The great spit of Mousehold's kitchen as plain data (src/castle/machines/spit.ts, #263).
import { describe, expect, it } from 'vitest';
import { greatSpit, SPIT, type SpitPlace } from '../src/castle/machines/spit';
import { machineRefusals, type Part } from '../src/machines/machine';
import { outOfOrder, startMachine } from '../src/machines/run';
import { metres } from '../src/scale';

const yaw = 0.7;
const hearth = { foot: { x: 3, y: 0, z: -2 }, yaw };
/** On the next wall but one, so many units along, which faces the hearth's at a right angle. */
const waiterAt = (along: number) => ({ foot: { x: 3 - Math.sin(yaw) * along, y: 0, z: -2 - Math.cos(yaw) * along }, yaw: yaw + Math.PI / 2 });
const PLACE: SpitPlace = { kitchen: 'kitchen', hall: 'hall', hearth, waiter: waiterAt(3), storey: 2 };
const machine = greatSpit(PLACE);
const named = (parts: readonly Part[], id: string) => parts.find((one) => one.id === id)!;
const apart = ({ at: a }: Part, { at: b }: Part) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const going = (run: ReturnType<typeof startMachine>) => machine.parts.filter(({ id }) => run.stateOf(id) === 'going').map(({ id }) => id);

describe.each([['to the right', false], ['to the left', true]])('the great spit, its waiter %s', (_, isMirrored) => {
  const { parts, ...own } = greatSpit({ ...PLACE, waiter: waiterAt(isMirrored ? -3 : 3) });

  it('is a machine that nothing is wrong with', () => {
    expect(machineRefusals({ ...own, parts })).toEqual([]);
  });

  it.each([['fan', 'small cog'], ['small cog', 'great cog']])('has teeth that meet, and that go at one pace the other way: %s, %s', (one, other) => {
    const [a, b] = [named(parts, one), named(parts, other)];
    expect(apart(a, b)).toBeCloseTo(a.size + b.size, 6);
    expect(a.rate * a.size).toBeCloseTo(-b.rate * b.size, 6);
  });

  it('has its wheels on the hearth’s wall, within one side of a cell and clear of its corners, the last on the waiter’s side', () => {
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    const from = ({ at }: Part) => [at.x - hearth.foot.x, at.z - hearth.foot.z] as const;
    const out = (one: Part) => { const [x, z] = from(one); return x * cos - z * sin; };
    const along = (one: Part) => { const [x, z] = from(one); return -x * sin - z * cos; };
    for (const id of ['fan', 'small cog', 'great cog', 'spit wheel']) {
      const one = named(parts, id);
      expect(out(one), id).toBeCloseTo(metres(SPIT.front), 6);
      expect(Math.abs(along(one)) + one.size, id).toBeLessThan(metres(SPIT.wide) / 2);
      expect(one.at.y + one.size, id).toBeLessThan(PLACE.storey - metres(0.3));
    }
    expect(Math.sign(along(named(parts, 'great cog')))).toBe(isMirrored ? -1 : 1);
    expect(named(parts, 'dumb waiter').yaw).toBe(PLACE.waiter.yaw);
    expect(named(parts, 'hall bell').at.y).toBeGreaterThan(PLACE.storey);
  });
});

describe('the great spit, going', () => {
  it('has all of it going as one finds it, and the bell is in the hall', () => {
    const run = startMachine(machine);
    expect(going(run)).toHaveLength(machine.parts.length);
    expect([named(machine.parts, 'hall bell').room, outOfOrder([run])]).toEqual(['hall', []]);
  });

  it('comes to rest, all but the fire, when the flue is shut, and begins again when it is opened', () => {
    const run = startMachine(machine);
    run.fail('flue', 'shut');
    run.tick(6);
    expect(going(run)).toEqual(['kitchen fire']);
    run.mend('flue');
    run.tick(6);
    expect(going(run)).toHaveLength(machine.parts.length);
  });

  it('is found shut where that is asked, and the lever sets it going until dinner is up in the hall', () => {
    const run = startMachine(greatSpit({ ...PLACE, isShut: true }));
    run.tick(3);
    expect([going(run), run.movedOf('dumb waiter'), outOfOrder([run]).map(({ part: { id, room }, fault }) => [id, room, fault])]).toEqual([['kitchen fire'], 0, [['flue', 'kitchen', 'shut']]]);
    run.mend('flue');
    let seconds = 0;
    while (run.movedOf('dumb waiter') < 1 && seconds < 60) { run.tick(0.1); seconds += 0.1; }
    // Long enough to be watched, and not so long that one gives it up.
    expect(seconds).toBeGreaterThan(6);
    expect(seconds).toBeLessThan(14);
    expect(run.happenings.map(({ kind, part }) => `${part} ${kind}`)).toEqual(['flue mended', ...['flue', 'fan', 'small cog', 'great cog'].map((id) => `${id} goes`), ...run.happenings.slice(5, -1).map(({ kind, part }) => `${part} ${kind}`), 'dumb waiter there']);
  });

  it('has its fan spin, and nothing after it, while the small cog is gone', () => {
    const run = startMachine(machine);
    run.fail('small cog', 'missing');
    run.tick(6);
    expect(going(run)).toEqual(['kitchen fire', 'flue', 'fan']);
  });

  it('sends the waiter up, lets it wait, and brings it down, again and again; and where it stopped, it goes on', () => {
    const run = startMachine(machine);
    run.tick(9);
    expect(run.movedOf('dumb waiter')).toBe(1);
    run.tick(14);
    expect(run.movedOf('dumb waiter')).toBeLessThan(0.05);
    run.tick(40);
    const told = run.happenings.filter(({ part }) => part === 'dumb waiter').map(({ kind }) => kind);
    expect(told.slice(0, 4)).toEqual(['there', 'back', 'there', 'back']);
    while (run.movedOf('dumb waiter') < 0.3 || run.movedOf('dumb waiter') > 0.6) run.tick(0.1);
    run.fail('flue', 'shut');
    run.tick(8);
    const stopped = run.movedOf('dumb waiter');
    expect(stopped).toBeGreaterThan(0);
    run.tick(5);
    expect(run.movedOf('dumb waiter')).toBe(stopped);
    run.mend('flue');
    run.tick(5);
    expect(run.movedOf('dumb waiter')).not.toBe(stopped);
  });
});

it('a part that goes to and fro is refused without ends', () => {
  expect(machineRefusals({ name: 'spit', parts: [{ ...named(machine.parts, 'kitchen fire'), rests: 2 }] })).toEqual(['The kitchen fire goes to and fro, and has no ends, or goes back by itself.']);
});
