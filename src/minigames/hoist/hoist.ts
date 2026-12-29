// The guard who goes up with the hoist (docs/MACHINES.md): Dog has the mill's hand wheel. Let go of, its sluice drops and the
// mill stops, and he comes to see why. In the end he lays his things down and hangs on the hoist's rope with all his weight;
// hauled in then, the river turns it all again and the rope takes him up; and let go while he is high, it leaves him there,
// with the mill stopped. The river takes two seconds either way, by the machine itself. Plain data.
import type { MachineRun } from '../../machines/run';
import { createRng } from '../../rng';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';
import { HAND_WHEEL } from '../sluice/place';

export const HOIST = 'sack hoist';
/** Seconds it is meant to take. */
export const PAR = 26;
/** What he does before he means it, in an order that is never the same: a look up at the hoist, one at the stones, and a tug with his things still in his paws. */
export const TRIES = ['looks up', 'looks round', 'comes near'] as const;
export type HoistPhase = 'works' | 'wonders' | 'comes' | (typeof TRIES)[number] | 'lays down' | 'takes hold' | 'hauls' | 'gives up' | 'it goes' | 'rides' | 'drops off' | 'let down' | 'stuck' | 'over';
/** Seconds that each takes; those of 0 last as long as something else does. */
export const TAKES: Readonly<Record<HoistPhase, number>> = {
  works: 0, wonders: 1, comes: 1, 'looks up': 1.2, 'looks round': 1.2, 'comes near': 1.1, 'lays down': 0.9, 'takes hold': 0.6, hauls: 0, 'gives up': 1.1, 'it goes': 1.4, rides: 0, 'drops off': 1.8, 'let down': 1.2, stuck: 2.8, over: 0,
};
/** How long he hangs on it, the first time and after: always longer than the river takes to come. */
export const HAULS_FOR: Readonly<Record<Round, readonly [number, number]>> = { 1: [5.4, 4.2], 2: [4.2, 3.6], 3: [3.8, 3.3], 4: [3.5, 3.1], 5: [3.3, 3] };
/** How fast it all turns meanwhile: the faster, the sooner she has to think of letting go. */
const PACES: Readonly<Record<Round, number>> = { 1: 2, 2: 2.3, 3: 2.7, 4: 3, 5: 3.2 };
/** Up as far as this, of 1, he does not dare to let go of the rope. */
export const HIGH = 0.55;
/** From so high, of 1, his feet are well off the floor, and he kicks: let go now, says that, and he does so for just as long as it would leave him up there. */
const KICKS_FROM = 0.4;
/** Let go of, the hoist goes on for so many seconds of its pace: some two, slowing as it ends (measured in the machine). */
const RUNS_ON = 1.85;
/** It goes, or stands, by its own pace. */
const [GOES, STANDS] = [0.3, 0.03] as const;
/** So long after the sluice has dropped he wonders, as he hears it all run down; and so much longer each time it has gone wrong, up to three. */
const [NOTICES, SLOWER] = [0.9, 0.4] as const;
/** He slides the rope down to him so fast, wherever it had stopped. */
const COMES_DOWN = 1.2;

export interface HoistRun {
  readonly phase: HoistPhase;
  /** How far through it he is, from 0 to 1. */
  readonly through: number;
  readonly isHeld: boolean;
  readonly hasLaid: boolean;
  /** How high the rope's end is, of 1. */
  readonly high: number;
  /** On his way up or down, whether it would leave him up there if she let go now. */
  readonly isKicking: boolean;
  readonly mistakes: number;
  readonly seconds: number;
  readonly happenings: readonly Happening<HoistPhase | 'holds' | 'lets go'>[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Pick<Asked, 'isHeld'>): void;
}

/** How high it is, of 1, after so many trips up and down. */
export const highAt = (moved: number): number => (1 - Math.cos(moved * Math.PI)) / 2;

export function startHoist(run: Pick<MachineRun, 'part' | 'movedOf' | 'speedOf' | 'faultOf' | 'mend' | 'fail' | 'put' | 'pace' | 'bare'>, round: Round, seed: number): HoistRun {
  const rng = createRng((seed * 4397 + round * 53) ^ 0x2f7);
  let phase: HoistPhase = 'works';
  let [since, lasts, seconds, stood, mistakes, times] = [0, 0, 0, 0, 0, 0];
  let [isHeld, hasLaid, wasHigh] = [false, false, false];
  let left: HoistPhase[] = [];
  let last: HoistPhase | undefined;
  let result: MinigameResult | undefined;
  const happenings: Happening<HoistPhase | 'holds' | 'lets go'>[] = [];
  let number = 0;
  const tell = (kind: HoistPhase | 'holds' | 'lets go') => { happenings.push({ kind, number: ++number, at: seconds }); if (happenings.length > 40) happenings.shift(); };
  const high = () => highAt(run.movedOf(HOIST));
  function to(next: HoistPhase) {
    [phase, since] = [next, 0];
    lasts = next === 'hauls' ? HAULS_FOR[round][Math.min(1, times++)] : TAKES[next] * (next === 'looks up' || next === 'looks round' ? 0.85 + 0.4 * rng() : 1);
    if (next === 'lays down') hasLaid = true;
    if (next === 'it goes') hasLaid = false;
    if (next === 'rides') wasHigh = false;
    if (next === 'works') stood = 0;
    tell(next);
  }
  /** One of the three the very first time, for whoever has not seen it yet waits for it; else one or two, never first what he ended with last. */
  function plans(): HoistPhase[] {
    const all = [...TRIES].map((one) => ({ one, by: one === last ? 2 : rng() })).sort((a, b) => a.by - b.by).map(({ one }) => one);
    const own = all.slice(0, times === 0 && round === 1 ? 1 : 1 + Math.floor(rng() * 2));
    last = own.at(-1);
    return own;
  }
  /** All that comes after he has been let down, or has fallen. */
  const again = () => { mistakes++; };

  run.mend(HAND_WHEEL);
  run.bare(HOIST, true);
  run.put(HOIST, 0);
  run.pace = PACES[round];

  return {
    get phase() { return phase; },
    get through() { return lasts === 0 ? 0 : Math.min(1, since / lasts); },
    get isHeld() { return isHeld; },
    get hasLaid() { return hasLaid; },
    get high() { return high(); },
    get isKicking() { return phase === 'rides' && high() > KICKS_FROM && highAt(run.movedOf(HOIST) + (isHeld ? run.part(HOIST).rate * run.pace * RUNS_ON : 0)) >= HIGH; },
    get mistakes() { return mistakes; },
    get seconds() { return seconds; },
    happenings,
    get result() { return result; },
    tick(step, asked) {
      if (phase === 'over') return;
      seconds += step;
      since += step;
      // A heist that begins meanwhile puts everything back on.
      run.bare(HOIST, true);
      const was = isHeld;
      isHeld = asked.isHeld && phase !== 'stuck';
      if (isHeld !== was) tell(isHeld ? 'holds' : 'lets go');
      if (isHeld) run.mend(HAND_WHEEL); else if (!run.faultOf(HAND_WHEEL)) run.fail(HAND_WHEEL, 'shut');
      const [goes, stands] = [run.speedOf(HOIST) > GOES, run.speedOf(HOIST) < STANDS];

      if (phase === 'works') {
        stood = isHeld ? 0 : stood + step;
        if (stood >= NOTICES + SLOWER * Math.min(3, mistakes)) to('wonders');
        return;
      }
      if (phase === 'rides') {
        wasHigh ||= high() > HIGH;
        // Down on his own feet again, he steps off.
        if (wasHigh && high() < 0.12) { again(); return to('let down'); }
        if (stands && since > 0.5) { if (high() >= HIGH) return to('stuck'); again(); to('drops off'); }
        return;
      }
      if (phase === 'stuck') {
        if (since < lasts) return;
        to('over');
        result = judge({ seconds, par: PAR, noises: 0, mistakes, clean: mistakes === 0 ? 1 : 0 });
        return;
      }
      if (phase === 'hauls' || phase === 'takes hold') {
        // He has it down to where he can reach, wherever it had stopped.
        const moved = run.movedOf(HOIST);
        const floor = 2 * Math.round(moved / 2);
        if (!goes && moved !== floor) run.put(HOIST, moved + Math.sign(floor - moved) * Math.min(Math.abs(floor - moved), COMES_DOWN * step));
        if (goes && phase === 'hauls') { run.put(HOIST, 0); return to('rides'); }
        if (goes) { again(); return to('it goes'); }
      } else if (goes && phase !== 'it goes' && phase !== 'drops off' && phase !== 'let down' && (phase !== 'wonders' || isHeld)) {
        // Still running down as he wonders, it is not going again.
        if (phase !== 'wonders') again();
        return to('it goes');
      }
      if (since < lasts) return;
      if (phase === 'it goes') to('works');
      else if (phase === 'wonders') to('comes');
      else if (phase === 'comes') { left = plans(); to(left.shift()!); }
      else if (phase === 'lays down') to('takes hold');
      else if (phase === 'takes hold') to('hauls');
      else if (phase === 'hauls') to('gives up');
      else if (phase === 'let down') to(goes ? 'it goes' : 'takes hold');
      else if (phase === 'gives up' || phase === 'drops off') { left = plans(); to(left.shift()!); }
      else to(left.shift() ?? (hasLaid ? 'takes hold' : 'lays down'));
    },
  };
}
