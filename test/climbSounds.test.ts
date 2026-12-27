import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { startClimb, type ClimbKind, type ClimbRun, type Doing } from '../src/minigames/climb/climb';
import { layHolds, type Climb } from '../src/minigames/climb/holds';
import { createClimbEars, type HeardOnWall } from '../src/minigames/climb/sounds';
import { playerNamed, TICK } from './helpers/climbers';
import { flatWall } from './helpers/flatWall';

const climbOf = (round: 1 | 3 | 5, seed: number): Climb => layHolds(flatWall(), round, seed)!;
/** A run that stands still, for one thing to happen in at a time. */
function staged(climb = climbOf(1, 1)) {
  const happenings: { kind: ClimbKind; number: number; at: number }[] = [];
  const state = { climb, happenings, doing: { kind: 'holds', hold: 1, since: 0 } as Doing, spot: { u: 3, v: 2.5 }, time: 0, streak: 0, guard: undefined as ClimbRun['guard'], stride: 0 };
  const ears = createClimbEars(state as unknown as ClimbRun, () => state.stride);
  return {
    state,
    hear: (animal = 'fox') => ears(animal),
    tell(kind: ClimbKind, animal = 'fox') {
      happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: 0 });
      return ears(animal);
    },
  };
}
const names = (heard: readonly HeardOnWall[]) => heard.map(({ name }) => name);

describe('what is heard of the climb', () => {
  it('is each thing that happens, once', () => {
    const { tell, hear } = staged();
    expect(names(tell('leap'))).toEqual(['leap']);
    expect(hear()).toEqual([]);
    expect(names(tell('hook'))).toEqual(['hook thrown']);
    expect(names(tell('swing'))).toEqual(['hook bites']);
    expect(names(tell('tears'))).toEqual(['ivy tears']);
    expect(names(tell('lands'))).toEqual(['landing', 'step on stone']);
    // Only the guard's boots say that he comes.
    expect(tell('guard')).toEqual([]);
  });

  it('is on the hold that is caught', () => {
    const { state, tell } = staged();
    const on = (kind: string) => {
      state.climb = { ...state.climb };
      const hold = state.climb.holds.findIndex((one) => one.kind === kind);
      expect(hold, kind).toBeGreaterThanOrEqual(0);
      state.doing = { kind: 'holds', hold, since: 0 };
      return names(tell('catch'));
    };
    expect(on('stone')).toEqual(['paws catch']);
    expect(on('ledge')).toEqual(['paws catch', 'step on stone']);
  });

  it('is higher with each clean spring in a row, to a limit, and lower for the dachshund than the mouse', () => {
    const pitch = (streak: number, animal = 'fox') => {
      const { state, tell } = staged();
      state.streak = streak;
      return tell('spring', animal)[0].pitch;
    };
    expect(pitch(3)).toBeGreaterThan(pitch(1) * 1.1);
    expect(pitch(7)).toBeGreaterThan(pitch(3) * 1.1);
    expect(pitch(40)).toBe(pitch(7));
    expect(pitch(1, 'dachshund')).toBeLessThan(pitch(1, 'fox'));
    expect(pitch(1, 'mouse')).toBeGreaterThan(pitch(1, 'fox'));
  });

  it('is a loose stone that lands at the foot of the wall, later from higher up', () => {
    const land = (v: number) => {
      const { state, tell } = staged();
      state.spot = { u: 3, v };
      const [breaks, lands] = tell('crumbles');
      expect([breaks.name, lands.name]).toEqual(['stone breaks', 'stone lands']);
      expect(lands.on).toEqual({ u: 3, v: 0, who: 'stone' });
      return lands.after!;
    };
    // 5 m and 1.25 m, at 9.81 m/s².
    expect(land(2.5)).toBeCloseTo(1.01, 2);
    expect(land(0.625)).toBeCloseTo(0.505, 2);
    expect(land(40)).toBeLessThan(2);
  });

  it('is the guard, where he is: his boots, and his question', () => {
    const { state, hear, tell } = staged();
    state.guard = { u: 6, way: 1, isLooking: false };
    expect(hear()).toEqual([]);
    state.stride = 0.7;
    const [boot, ...more] = hear();
    expect(more).toEqual([]);
    expect(boot).toMatchObject({ name: 'step on gravel', on: { u: 6, v: 0, who: 'guard' } });
    expect(hear()).toEqual([]);
    state.guard = { u: 7, way: 1, isLooking: true };
    expect(tell('heard')).toMatchObject([{ name: 'who is there', on: { u: 7, v: 0, who: 'guard' } }]);
  });

  it('creaks at each end of a swing, and as a rope pulls', () => {
    const { state, hear } = staged();
    const swing = (turning: number) => {
      state.doing = { kind: 'swings', beam: 0, rope: 1, angle: 0, turning };
      return names(hear());
    };
    expect([1, 0.5, -0.5, -1, 0.5].map(swing)).toEqual([[], [], ['rope creaks'], [], ['rope creaks']]);
    state.doing = { kind: 'is pulled up' };
    const pulls = Array.from({ length: 30 }, () => { state.time += 0.1; return names(hear()); }).flat();
    expect(new Set(pulls)).toEqual(new Set(['rope creaks']));
    expect(pulls.length).toBeGreaterThanOrEqual(3);
    expect(pulls.length).toBeLessThanOrEqual(5);
  });

  it('is the whole of a real climb, with nothing missed and nothing twice', () => {
    for (const [round, seed, who] of [[1, 2, 'practised'], [3, 3, 'careful'], [5, 4, 'poor']] as const) {
      const run = startClimb(climbOf(round, seed));
      const player = playerNamed(who, run.climb, seed);
      const ears = createClimbEars(run, () => 0);
      const [heard, told]: string[][] = [[], []];
      let last = 0;
      for (let i = 0; i < 300 * 60 && !run.result; i++) {
        run.tick(TICK, i ? player(run) : NOTHING_ASKED);
        for (const { kind, number } of run.happenings) if (number > last) told.push(kind);
        last = run.happenings.at(-1)?.number ?? 0;
        // A page draws fewer pictures than there are ticks.
        if (i % 3 === 0 || run.result) heard.push(...names(ears('fox')));
      }
      expect(run.result).toBeDefined();
      const count = (all: string[], name: string) => all.filter((one) => one === name).length;
      expect(count(told, 'catch')).toBeGreaterThan(3);
      for (const [kind, name] of [['catch', 'paws catch'], ['spring', 'clean spring'], ['crumbles', 'stone lands'], ['hook', 'hook thrown'], ['heard', 'who is there'], ['lands', 'landing'], ['tears', 'ivy tears']]) expect(count(heard, name), `${kind}, round ${round}`).toBe(count(told, kind));
    }
  });
});
