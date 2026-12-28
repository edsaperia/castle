// Dog in the great wheel (docs/MACHINES.md, *The gate found shut*): she gets in and walks, and the castle's own machine does
// the rest. Standing up, the bridge is hard to start; the further it leans the more it pulls, and she has to ease off before
// it runs away with her and lands with a bang. Plain data; the machine's own time passes with the castle.
import type { MachineRun } from '../../machines/run';
import { gradeOf, judge, type Asked, type MinigameResult, type Round } from '../frame';

/** Seconds it is meant to take. */
export const PAR = 18;
/** Getting in, seeing it land, and getting out again. */
const TAKES = { in: 1.8, there: 2.8, out: 1.1 } as const;
/** Flung about, she sits there a while before she knows which way up she is. */
const DIZZY = 5;
/** How the wheel's pace changes in a second: as she walks, as she stands and digs in, and by the bridge's weight, at its most as it comes to lie. */
const [WALKS, DIGS] = [1.1, 2.2] as const;
const WEIGHS: Readonly<Record<Round, number>> = { 1: 0.7, 2: 0.9, 3: 1, 4: 1.1, 5: 1.2 };
/** It pulls from here on: so far down, of 1. */
const PULLS_FROM = 0.25;
/** And harder still for the last of it. */
export const NEARLY = 0.72;
const LAST = 0.35;
/** Past this pace she is off her feet; and it goes on so. Under the other, it lands softly. */
export const RUNS = 2.6;
const AWAY = 3.1;
const SOFT = 1.35;
/** Before it pulls, walking is no faster than this. */
const STEADY = 1.25;
/** The best that a bang can be. */
const LOUD = 0.5;

export type WheelPhase = 'in' | 'walks' | 'there' | 'out' | 'over';
/** How it landed. */
export type Landing = 'softly' | 'heavily' | 'with a bang';

export interface WheelWalk {
  readonly phase: WheelPhase;
  /** How far through a phase that has a length, from 0 to 1. */
  readonly through: number;
  readonly isTreading: boolean;
  /** Seconds since it ran away with her, while it has. */
  readonly awayFor: number | undefined;
  /** The wheel's pace: 1 is a brisk walk. */
  readonly pace: number;
  /** How far the last of what it works has come, from 0 to 1. */
  readonly share: number;
  readonly landed: Landing | undefined;
  readonly seconds: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

export function startWheelWalk(run: Pick<MachineRun, 'machine' | 'movedOf' | 'faultOf' | 'mend' | 'fail' | 'pace'>, wheel: string, round: Round = 1): WheelWalk {
  const works = run.machine.parts.filter(({ kind, ends }) => kind === 'works' && ends).map(({ id }) => id);
  let phase: WheelPhase = 'in';
  let [since, seconds, isTreading, pace] = [0, 0, false, 0];
  let away: number | undefined;
  let landed: Landing | undefined;
  let result: MinigameResult | undefined;
  const takes = (): number => (phase === 'walks' || phase === 'over' ? 0 : phase === 'there' && landed === 'with a bang' ? DIZZY : TAKES[phase]);
  const share = () => Math.min(...works.map((id) => run.movedOf(id)));
  const to = (next: WheelPhase) => { [phase, since] = [next, 0]; };
  /** What the wheel lacks, standing, is somebody who walks in it. */
  const turn = (isOn: boolean) => {
    if (isOn && run.faultOf(wheel) === 'missing') run.mend(wheel);
    else if (!isOn && !run.faultOf(wheel)) run.fail(wheel, 'missing');
    run.pace = isOn ? pace : 1;
  };
  function walk(step: number) {
    const far = share();
    const pull = WEIGHS[round] * Math.max(0, (far - PULLS_FROM) / (1 - PULLS_FROM)) + (far > NEARLY ? LAST : 0);
    if (away !== undefined) { away += step; pace = Math.min(AWAY, pace + step * 2); }
    else {
      pace = Math.max(0, pace + (isTreading ? (pull > 0 || pace < STEADY ? WALKS : 0) : pace > 0 ? -DIGS : 0) * step + (pace > 0 ? pull * step : 0));
      if (pace > RUNS) away = 0;
    }
    turn(pace > 0.05);
    if (far < 1) return;
    landed = away !== undefined ? 'with a bang' : pace > SOFT ? 'heavily' : 'softly';
    to('there');
  }
  return {
    get phase() { return phase; },
    get through() { return phase === 'walks' || phase === 'over' ? 0 : Math.min(1, since / takes()); },
    get isTreading() { return isTreading; },
    get awayFor() { return away; },
    get pace() { return pace; },
    get share() { return share(); },
    get landed() { return landed; },
    get seconds() { return seconds; },
    get result() { return result; },
    tick(step, { up, isHeld }) {
      if (phase === 'over') return;
      since += step;
      seconds += step;
      if (phase === 'walks') {
        isTreading = away === undefined && (isHeld || up > 0.25);
        walk(step);
        return;
      }
      isTreading = false;
      // Its catch has let go, and the wheel slows.
      if (phase === 'there') { pace = Math.max(0, pace - step * 2); turn(pace > 0.05); }
      if (since < takes()) return;
      if (phase === 'in') to('walks');
      else if (phase === 'there') { away = undefined; to('out'); }
      else {
        to('over');
        const own = judge({ seconds, par: PAR, noises: landed === 'with a bang' ? 2 : 0, mistakes: landed === 'heavily' ? 1 : 0, clean: landed === 'softly' ? 1 : 0 });
        // Quick it may have been, but not well done.
        const quality = landed === 'with a bang' ? Math.min(own.quality, LOUD) : own.quality;
        result = { ...own, quality, grade: gradeOf(quality) };
      }
    },
  };
}
