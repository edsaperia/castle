import { describe, expect, it } from 'vitest';
import { spectrum } from '../src/music/measure';
import { WIND } from '../src/minigames/shot/measures';
import type { Mark, Range } from '../src/minigames/shot/place';
import { startShot, type ShotKind, type ShotRun } from '../src/minigames/shot/shot';
import { createShotEars } from '../src/minigames/shot/sounds';
import { effect, rateOf } from '../src/sounds/effects';
import type { HeardAt } from '../src/sounds/ears';
import { bareHall, hallRange, shooter, TICK } from './helpers/shooters';

const mark = (kind: Mark['kind'], x: number): Mark => ({ kind, hook: { x, y: 2, z: 0 }, chain: 0.775, out: { x: 0, y: 0, z: 1 }, swing: 0, phase: 0 });
/** A run that stands still, for one thing to happen in at a time. */
function staged() {
  const range: Range = { round: 4, seed: 1, feet: { x: 0, y: 0, z: 5 }, yaw: 0, pitch: 0, room: 'hall', marks: [mark('lantern', 1), mark('rope', 2), mark('bell', 3)] };
  const state = {
    range, time: 0, steady: 0, breath: 1, bolts: 3, happenings: [] as { kind: ShotKind; number: number; at: number }[],
    hitAt: [undefined, undefined, undefined] as (number | undefined)[], quarrels: { bolts: [] as { state: string; at: object }[], next: 1 },
    middle: (i: number) => ({ x: range.marks[i].hook.x, y: 1.6, z: 0 }),
  };
  const ears = createShotEars(state as unknown as ShotRun, () => 0);
  return {
    state,
    hear: (animal = 'fox') => ears(animal),
    tell(kind: ShotKind) {
      state.happenings.push({ kind, number: (state.happenings.at(-1)?.number ?? 0) + 1, at: state.time });
      return ears('fox');
    },
    hit(i: number, kind: 'hit' | 'centre' = 'hit') {
      state.hitAt[i] = state.time;
      return this.tell(kind);
    },
  };
}
const names = (heard: readonly HeardAt[]) => heard.map(({ name }) => name);

describe('what is heard of the shot', () => {
  it('is each mark’s own, from where it is, once', () => {
    const own = staged();
    const lantern = own.hit(0);
    expect(names(lantern)).toEqual(['glass breaks', 'flame goes out']);
    for (const { at } of lantern) expect(at).toEqual({ x: 1, y: 1.6, z: 0 });
    const rope = own.hit(1);
    expect(names(rope)).toEqual(['rope is cut', 'sack lands']);
    // The sack falls 1.225 from its rope's end, 4.9 times the seconds squared: half a second.
    expect(rope[1]).toMatchObject({ at: { x: 2, y: 0, z: 0 } });
    expect(rope[1].after).toBeCloseTo(0.5, 5);
    const bell = own.hit(2);
    expect(names(bell)).toEqual(['bell rings']);
    expect(bell[0].at).toEqual({ x: 3, y: 1.6, z: 0 });
    expect(own.hear()).toEqual([]);
  });

  it('is louder dead centre', () => {
    const [plain, centre] = (['hit', 'centre'] as const).map((kind) => staged().hit(2, kind)[0].loud);
    expect(centre).toBeCloseTo(plain * 1.25, 5);
  });

  it('is the bow, wound for as long as it takes, and not wound with no bolt left', () => {
    const { state, tell } = staged();
    const [looses, winds] = tell('loosed');
    expect([looses.name, winds.name]).toEqual(['bow looses', 'bow winds']);
    // The last of its clicks, 0.9 to 1 s in as it was made, falls just before it is ready.
    const last = winds.after! + 0.95 / winds.pitch;
    expect(last).toBeGreaterThan(WIND - 0.3);
    expect(last).toBeLessThan(WIND);
    expect(names(tell('wound'))).toEqual(['bow is ready']);
    state.bolts = 0;
    expect(names(tell('loosed'))).toEqual(['bow looses']);
  });

  it('is a wasted bolt where it struck, and not where another still flies', () => {
    const { state, tell } = staged();
    state.quarrels.bolts.push({ state: 'stuck', at: { x: 9, y: 1, z: 1 } }, { state: 'flying', at: { x: 0, y: 0, z: 0 } });
    expect(tell('missed')).toMatchObject([{ name: 'bolt on stone', at: { x: 9, y: 1, z: 1 } }]);
  });

  it('is the breath, drawn and let go once, and a heart that quickens as it runs out', () => {
    const { state, hear, tell } = staged();
    state.steady = 0.5;
    expect(names(hear())).toEqual(['breath in']);
    const beats = (breath: number) => {
      state.breath = breath;
      let count = 0;
      for (let i = 0; i < 300; i++) {
        state.time += TICK;
        const heard = names(hear());
        expect(heard.every((name) => name === 'heart beats')).toBe(true);
        count += heard.length;
      }
      return count;
    };
    const [slow, quick] = [beats(1), beats(0.1)];
    // In five seconds: every 0.85 s, and every 0.41 s.
    expect(slow).toBeGreaterThanOrEqual(5);
    expect(slow).toBeLessThanOrEqual(7);
    expect(quick).toBeGreaterThanOrEqual(11);
    state.steady = 0;
    expect(names(hear())).toEqual(['breath out']);
    expect(hear()).toEqual([]);
    // Out of breath, it is a gasp in its place.
    state.steady = 0.5;
    hear();
    expect(names(tell('gasps')).filter((name) => name !== 'heart beats')).toEqual(['gasps']);
    state.steady = 0;
    expect(hear()).toEqual([]);
  });

  it('is the whole of a real shot, with nothing missed and nothing twice', () => {
    for (const [round, who] of [[1, 'practised'], [4, 'practised'], [5, 'poor']] as const) {
      const range = hallRange(round, 2);
      const run = startShot(range, bareHall());
      const player = shooter(who, range, 2);
      const ears = createShotEars(run, () => 0);
      const [heard, told]: string[][] = [[], []];
      let last = 0;
      for (let i = 0; i < 180 * 60 && !run.result; i++) {
        run.tick(TICK, player(run));
        for (const { kind, number } of run.happenings) if (number > last) told.push(kind);
        last = run.happenings.at(-1)?.number ?? 0;
        if (i % 3 === 0 || run.result) heard.push(...names(ears('fox')));
      }
      const count = (all: string[], ...some: string[]) => all.filter((one) => some.includes(one)).length;
      expect(count(told, 'loosed')).toBeGreaterThan(0);
      expect(count(heard, 'bow looses')).toBe(count(told, 'loosed'));
      expect(count(heard, 'bow is ready')).toBe(count(told, 'wound'));
      expect(count(heard, 'bolt on stone')).toBe(count(told, 'missed'));
      expect(count(heard, 'glass breaks', 'rope is cut', 'bell rings')).toBe(count(told, 'hit', 'centre'));
      expect(count(heard, 'gasps')).toBe(count(told, 'gasps'));
    }
  });
});

const RATE = rateOf('bell rings');
describe('the bell', () => {
  it('has a bell’s tones: its note, the octaves either side of it and a minor third over it', () => {
    const own = effect('bell rings', 0);
    const powers = spectrum(own, 32768, 600);
    const at = (hertz: number) => {
      const middle = (hertz * 32768) / RATE;
      return Math.max(...powers.slice(Math.floor(middle * 0.985), Math.ceil(middle * 1.015)));
    };
    for (const tone of [293.5, 587, 698.5, 1174]) expect(at(tone), `${tone} Hz`).toBeGreaterThan(100 * at(tone * 1.09));
  });

  it('rings on for some seconds, and dies away', () => {
    const own = effect('bell rings', 1);
    const loud = (from: number) => Math.sqrt(own.slice(from * RATE, (from + 0.3) * RATE).reduce((sum, x) => sum + x * x, 0));
    expect(loud(2) / loud(0.1)).toBeGreaterThan(0.08);
    expect(loud(2) / loud(0.1)).toBeLessThan(0.5);
    expect(loud(4.6)).toBeLessThan(loud(3) * 0.3);
  });
});
