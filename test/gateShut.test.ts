// The gate that is found shut (docs/MACHINES.md): Dog, just out of Houndsmoor's dungeon, walks its bridge down.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import type { OpenCastle } from '../src/castle/createCastle';
import { withGateWorks } from '../src/castle/machines/gateWorks';
import { isWheelLeft } from '../src/guards/live';
import { placeGames } from '../src/heist/games';
import type { Plan } from '../src/heist/plan';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { stand, wheel, type LaidWheel } from '../src/minigames/wheel/onPage';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const WALKS = { ...NOTHING_ASKED, isHeld: true };

for (const seed of [3, 5]) describe(`the gate of Houndsmoor, seed ${seed}, found shut`, () => {
  let castle: HeistCastle;
  let plan: Plan;
  let run: MachineRun;
  heistInHooks(seed, (own) => { castle = own; }, castleNamed('houndsmoor')!.recipe);
  beforeAll(() => {
    const placing = placeGames(castle.plan, castle.dressed, castle.level, castle.names);
    let now = placing.next();
    while (!now.done) now = placing.next();
    plan = now.value;
    setMachinesInPlay(castle.dressed, [(run = startMachine(castle.dressed.machines[0]))]);
  }, 60_000);
  afterAll(() => setMachinesInPlay(castle.dressed, undefined));
  const beat = () => plan.beats.find(({ game }) => game?.name === 'wheel')!;
  const laid = () => beat().game!.laid as LaidWheel;
  const pass = (seconds: number, each: () => void = () => {}) => { for (let t = 0; t < seconds; t += 1 / 60) { each(); run.tick(1 / 60); } };
  /** Whether anybody can go through the gate at the height of their middle. */
  const isShut = () => { const { x, y, z } = laid().gate; return withGateWorks(castle.level, castle.dressed, castle.dressed.storeys.plan).nearest(x, z, y + 0.1, y + 0.5, 0.15) !== undefined; };

  it('is Dog’s first work once she is out, and the plan says whom it is for', () => {
    expect(beat()).toMatchObject({ who: 'dachshund', round: 2, kind: 'walk' });
    expect(castle.names.get(beat().where.room)!.kind).toBe('gateHall');
    expect(beat().links).toEqual([expect.objectContaining({ kind: 'door', beat: plan.beats.length - 1, words: 'Dog lets the bridge down, for our way out.' })]);
  });

  it('is down until they go deeper, and then shut, with nobody in the wheel, until she has walked it down', () => {
    const standing = stand(laid(), castle);
    pass(1);
    expect([isShut(), isWheelLeft(castle.dressed)]).toEqual([false, false]);
    // They go deeper.
    standing.comes!();
    pass(3);
    expect([isShut(), isWheelLeft(castle.dressed), run.movedOf('drawbridge')]).toEqual([true, true, 0]);
    const own = wheel.beginLaid!(castle as unknown as OpenCastle, laid())!;
    pass(4, () => own.tick(1 / 60, NOTHING_ASKED));
    expect(own.says.now).toBe('Hold to walk.');
    expect(run.movedOf('drawbridge')).toBe(0);
    // Half way she rests, and it stays there.
    pass(6, () => own.tick(1 / 60, WALKS));
    pass(1.5, () => own.tick(1 / 60, NOTHING_ASKED));
    const half = run.movedOf('drawbridge');
    expect(half).toBeGreaterThan(0.1);
    expect(half).toBeLessThan(0.9);
    pass(3, () => own.tick(1 / 60, NOTHING_ASKED));
    expect(run.movedOf('drawbridge')).toBe(half);
    pass(14, () => own.tick(1 / 60, WALKS));
    expect(own.result).toMatchObject({ mistakes: 0, noises: 0 });
    // Out of it again, on the floor where nothing is in her way.
    const { x, y, z } = own.ends;
    expect(castle.level.nearest(x, z, y + 0.06, y + 0.5, 0.12)).toBeUndefined();
    standing.open();
    pass(3);
    expect([isShut(), isWheelLeft(castle.dressed), run.movedOf('drawbridge')]).toEqual([false, true, 1]);
  });

  it('opens by itself, its guard back in it, for whoever leaves before she has', () => {
    const first = stand(laid(), castle);
    const standing = stand(laid(), castle);
    standing.comes!();
    // What stood there for a plan that is gone has no more say.
    first.open();
    pass(1);
    expect(isShut()).toBe(true);
    standing.open();
    pass(14);
    expect([isShut(), isWheelLeft(castle.dressed)]).toEqual([false, false]);
  });
});
