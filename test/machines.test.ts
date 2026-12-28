// The castle's machines as plain data (docs/MACHINES.md): what drives what, and how a change runs along them.
import { describe, expect, it } from 'vitest';
import type { DressedCastle } from '../src/castle/dressCastle';
import { machineRefusals, type Machine, type Part } from '../src/machines/machine';
import { machinesInPlay, setMachinesInPlay } from '../src/machines/live';
import { outOfOrder, startMachine, type MachineRun } from '../src/machines/run';
import { dressedInHooks } from './helpers/castleInHooks';

const part = (id: string, kind: Part['kind'], more: Partial<Part> = {}): Part => ({ id, kind, room: 'hall', at: { x: 0, y: 0, z: 0 }, yaw: 0, size: 1, rate: 1, ...more });
/** Water shut behind a sluice: a wheel, a shaft and a bridge wait for it. */
const mill = (more: Partial<Part> = {}): Machine => ({
  name: 'mill',
  // Not in the order they drive each other in.
  parts: [
    part('bridge', 'works', { what: 'drawbridge', needs: ['turning'], by: ['shaft'], after: 0.5, rate: 0.25, ends: true, ...more }),
    part('shaft', 'shaft', { needs: ['turning'], by: ['wheel'], after: 0.5, rate: -2 }),
    part('wheel', 'water wheel', { needs: ['water'], by: ['sluice'], after: 1 }),
    part('sluice', 'sluice', { room: null, fault: 'shut' }),
  ],
});
const states = (run: MachineRun) => Object.fromEntries(run.machine.parts.map(({ id }) => [id, run.stateOf(id)]));
const told = (run: MachineRun) => run.happenings.map(({ kind, part: id }) => `${id} ${kind}`);

describe('a machine as it is written down', () => {
  it('is refused where a part is driven by nothing that gives what it needs, twice there, or by itself', () => {
    expect(machineRefusals(mill())).toEqual([]);
    expect(machineRefusals({ name: 'clock', parts: [] })).toEqual(['The clock has no parts.']);
    expect(machineRefusals({ name: 'clock', parts: [part('cog', 'cog', { needs: ['turning'], by: ['wheel'] })] })).toEqual(['The cog is driven by the wheel, which is not there.', 'The cog needs turning, and nothing gives it.']);
    expect(machineRefusals({ name: 'clock', parts: [part('fire', 'fire'), part('cog', 'cog', { needs: ['turning'], by: ['fire'] })] })).toEqual(['The cog needs turning, and nothing gives it.']);
    expect(machineRefusals({ name: 'clock', parts: [part('a', 'cog'), part('a', 'cog')] })).toEqual(['Two parts of the clock have the same name.']);
    expect(machineRefusals({ name: 'clock', parts: [part('a', 'cog', { needs: ['turning'], by: ['b'] }), part('b', 'cog', { needs: ['turning'], by: ['a'] })] })).toEqual(['The clock drives itself.']);
    expect(machineRefusals({ name: 'clock', parts: [part('a', 'basin', { back: 1 })] })).toEqual(['The a goes back, and has no ends.']);
  });
});

describe('a machine going', () => {
  it('stands still behind the one part that is out of order, which it names', () => {
    const run = startMachine(mill());
    run.tick(5);
    expect(states(run)).toEqual({ bridge: 'still', shaft: 'still', wheel: 'still', sluice: 'shut' });
    expect(outOfOrder([run]).map(({ part: { id, room }, fault }) => ({ id, room, fault }))).toEqual([{ id: 'sluice', room: null, fault: 'shut' }]);
    expect([run.movedOf('bridge'), run.happenings]).toEqual([0, []]);
  });

  it('begins part by part once that is mended, each after its own moment, until the bridge is down', () => {
    const run = startMachine(mill());
    run.mend('sluice');
    run.tick(0.9);
    expect(states(run)).toEqual({ bridge: 'still', shaft: 'still', wheel: 'still', sluice: 'going' });
    run.tick(0.3);
    expect(states(run)).toEqual({ bridge: 'still', shaft: 'still', wheel: 'going', sluice: 'going' });
    run.tick(10);
    expect(states(run)).toEqual({ bridge: 'going', shaft: 'going', wheel: 'going', sluice: 'going' });
    expect(told(run)).toEqual(['sluice mended', 'sluice goes', 'wheel goes', 'shaft goes', 'bridge goes', 'bridge there']);
    expect([run.movedOf('bridge'), run.speedOf('bridge'), run.speedOf('shaft'), outOfOrder([run])]).toEqual([1, 0, 1, []]);
    // The other way about from what drives it.
    expect(run.movedOf('shaft')).toBeLessThan(-10);
  });

  it('comes to rest in the same order when a part fails, and what came down stays down', () => {
    const run = startMachine(mill());
    run.mend('sluice');
    run.tick(12);
    run.fail('wheel', 'broken');
    run.tick(0.1);
    expect(states(run)).toEqual({ bridge: 'going', shaft: 'going', wheel: 'broken', sluice: 'going' });
    run.tick(3);
    expect(states(run)).toEqual({ bridge: 'still', shaft: 'still', wheel: 'broken', sluice: 'going' });
    expect([run.movedOf('bridge'), run.speedOf('shaft')]).toEqual([1, 0]);
  });

  it('lets one go back that is not held: a basin that empties', () => {
    const run = startMachine(mill({ back: 0.5 }));
    run.mend('sluice');
    run.tick(12);
    run.fail('sluice', 'shut');
    run.tick(3);
    expect(run.movedOf('bridge')).toBeCloseTo(0.5, 0);
    run.tick(3);
    expect([run.movedOf('bridge'), told(run).at(-1)]).toEqual([0, 'bridge back']);
  });

  it('has been going all along where nothing is wrong, with the bridge down', () => {
    const run = startMachine({ name: 'mill', parts: mill().parts.map(({ fault: _, ...own }) => own) });
    expect(states(run)).toEqual({ bridge: 'going', shaft: 'going', wheel: 'going', sluice: 'going' });
    expect([run.movedOf('bridge'), run.speedOf('wheel'), run.happenings]).toEqual([1, 1, []]);
  });

  it('is the same on a slow phone as on a quick one', () => {
    const [slow, quick] = [startMachine(mill()), startMachine(mill())];
    for (const run of [slow, quick]) run.mend('sluice');
    for (let i = 0; i < 12; i++) slow.tick(0.25);
    for (let i = 0; i < 60; i++) quick.tick(0.05);
    expect(slow.movedOf('wheel')).toBeCloseTo(quick.movedOf('wheel'), 6);
    expect(told(slow)).toEqual(told(quick));
  });

  it('is found by the castle it is in, until that is gone', () => {
    const [castle, other, runs] = [{}, {}, [startMachine(mill())]];
    setMachinesInPlay(castle, runs);
    expect([machinesInPlay(castle), machinesInPlay(other)]).toEqual([runs, []]);
    setMachinesInPlay(other, undefined);
    expect(machinesInPlay(castle)).toBe(runs);
    setMachinesInPlay(castle, undefined);
    expect(machinesInPlay(castle)).toEqual([]);
  });
});

describe('the machines of a castle', () => {
  let dressed: DressedCastle;
  dressedInHooks({ size: 14, floors: 2, otherDestinationRooms: 1, pathsToTopRoom: 1 }, 3, false, (own) => { dressed = own; });
  it('are none unless its recipe asks for one', () => {
    expect(dressed.machines).toEqual([]);
  });
});
