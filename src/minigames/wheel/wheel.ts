// Dog in the great wheel (docs/MACHINES.md, *The gate found shut*): she gets in and walks, and the castle's own machine does
// the rest. While she stands it stands, and stays where it is. Plain data; the machine's own time passes with the castle.
import type { MachineRun } from '../../machines/run';
import { judge, type Asked, type MinigameResult } from '../frame';

/** Seconds it is meant to take: the bridge takes about eleven. */
export const PAR = 18;
/** Getting in, seeing it land, and getting out again. */
const TAKES = { in: 1.3, there: 2.2, out: 1.1 } as const;
export type WheelPhase = 'in' | 'walks' | 'there' | 'out' | 'over';

export interface WheelWalk {
  readonly phase: WheelPhase;
  /** How far through a phase that has a length, from 0 to 1. */
  readonly through: number;
  readonly isTreading: boolean;
  /** How far the last of what it works has come, from 0 to 1. */
  readonly share: number;
  readonly seconds: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

export function startWheelWalk(run: Pick<MachineRun, 'machine' | 'movedOf' | 'faultOf' | 'mend' | 'fail'>, wheel: string): WheelWalk {
  const works = run.machine.parts.filter(({ kind, ends }) => kind === 'works' && ends).map(({ id }) => id);
  let phase: WheelPhase = 'in';
  let [since, seconds, isTreading] = [0, 0, false];
  let result: MinigameResult | undefined;
  const share = () => Math.min(...works.map((id) => run.movedOf(id)));
  const to = (next: WheelPhase) => { [phase, since] = [next, 0]; };
  /** What the wheel lacks is somebody in it. */
  const tread = (isOn: boolean) => {
    isTreading = isOn;
    if (isOn && run.faultOf(wheel) === 'missing') run.mend(wheel);
    else if (!isOn && !run.faultOf(wheel)) run.fail(wheel, 'missing');
  };
  return {
    get phase() { return phase; },
    get through() { return phase === 'walks' || phase === 'over' ? 0 : Math.min(1, since / TAKES[phase]); },
    get isTreading() { return isTreading; },
    get share() { return share(); },
    get seconds() { return seconds; },
    get result() { return result; },
    tick(step, { up, isHeld }) {
      if (phase === 'over') return;
      since += step;
      seconds += step;
      if (phase === 'walks') {
        tread(isHeld || up > 0.25);
        if (share() >= 1) to('there');
        return;
      }
      // Its catch has let go, and she slows.
      if (phase === 'there') tread(since < TAKES.there * 0.4);
      if (since < TAKES[phase]) return;
      if (phase === 'in') to('walks');
      else if (phase === 'there') to('out');
      else {
        to('over');
        result = judge({ seconds, par: PAR, noises: 0, mistakes: 0, clean: 0 });
      }
    },
  };
}
