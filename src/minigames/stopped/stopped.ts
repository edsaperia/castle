// The guard who goes to see why his wheel has stopped (docs/MACHINES.md): he is winding the bridge up for the night, and Dog,
// behind the wheel, has hold of its drum. He gets out, looks at it, smells it, tries it with a foot; and then his lantern and
// halberd go down on the floor, and he pushes with all he has. Let go of then, it whips round, off its catch, and the bridge's
// own weight has it, with him inside: he lets it down himself. It is read from him: nothing else says when. Plain data; the
// machine's own time passes with the castle.
import type { MachineRun } from '../../machines/run';
import { createRng } from '../../rng';
import { judge, type Asked, type Happening, type MinigameResult, type Round } from '../frame';

/** Seconds it is meant to take. */
export const PAR = 24;
/** What he does outside, before he means it: in an order that is never the same. */
export const TRIES = ['looks', 'smells', 'foot in'] as const;
export type StoppedPhase = 'winds' | 'wonders' | 'gets out' | (typeof TRIES)[number] | 'lays down' | 'climbs in' | 'tries' | 'spits' | 'heaves' | 'gives up' | 'it goes' | 'whips' | 'runs' | 'lands' | 'dizzy' | 'over';
/** Seconds that each takes; those of 0 have lengths of their own. */
export const TAKES: Readonly<Record<StoppedPhase, number>> = {
  winds: 0, wonders: 1, 'gets out': 1, looks: 0, smells: 0, 'foot in': 1.7, 'lays down': 0.9, 'climbs in': 0.9, tries: 1.1, spits: 0.8, heaves: 0, 'gives up': 1, 'it goes': 1.3, whips: 0.45, runs: 0, lands: 1.4, dizzy: 2.8, over: 0,
};
/** How long he looks, or smells, at the least and the most. */
const [LEAST, MOST] = [1.3, 2.1] as const;
/** How long he pushes, the first time and after. The first round's first is slow, for a stranger to see it come (the coordinator, on #505). */
export const HEAVES: Readonly<Record<Round, readonly [number, number]>> = { 1: [3.6, 2.4], 2: [2.6, 2], 3: [2.2, 1.7], 4: [1.9, 1.5], 5: [1.6, 1.3] };
/** From the second round he does not always mean it at once: so many times, at the most, he only treads at it first, and thinks again (a stranger: "round 2 felt no harder"). */
const TRIES_FIRST: Readonly<Record<Round, number>> = { 1: 0, 2: 1, 3: 2, 4: 2, 5: 2 };
/** So long it has stood before he wonders; and so much longer each time that it has fooled him, up to three. */
const [STANDS, SLOWER] = [0.7, 0.5] as const;
/** The wheel's pace as he winds the bridge up, as it whips round under him, and as it runs down with him, at first and at its most. */
const [WINDS, WHIPS, FROM, GAINS, AWAY] = [-0.55, -2.4, 0.5, 2.1, 3] as const;
/** So far down is the bridge as she comes, of 1. */
export const FOUND_AT = 0.4;

/** The bridge half up, and all that goes with it. */
export function halfWay(run: Pick<MachineRun, 'machine' | 'put'>): void {
  for (const { id, ends } of run.machine.parts) if (ends) run.put(id, FOUND_AT);
}

export interface StoppedRun {
  readonly phase: StoppedPhase;
  /** How far through it he is, from 0 to 1. */
  readonly through: number;
  readonly isHeld: boolean;
  /** Whether his things are on the floor. */
  readonly hasLaid: boolean;
  /** How far the last of what the wheel works has come. */
  readonly share: number;
  readonly mistakes: number;
  readonly seconds: number;
  readonly happenings: readonly Happening<StoppedPhase | 'holds' | 'lets go'>[];
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Pick<Asked, 'isHeld'>): void;
}

export function startStopped(run: Pick<MachineRun, 'machine' | 'movedOf' | 'faultOf' | 'mend' | 'fail' | 'put' | 'pace'>, wheel: string, round: Round, seed: number): StoppedRun {
  const rng = createRng((seed * 3301 + round * 71) ^ 0x5b1);
  const works = run.machine.parts.filter(({ ends, kind }) => ends && kind === 'works').map(({ id }) => id);
  const share = () => Math.min(...works.map((id) => run.movedOf(id)));
  let phase: StoppedPhase = 'winds';
  let [since, lasts, seconds, stood, mistakes, times] = [0, 0, 0, 0, 0, 0];
  let [isHeld, hasLaid] = [false, false];
  /** The button was down from before: it holds nothing till it has been let go. */
  let isFresh = false;
  let left: StoppedPhase[] = [];
  /** How often he has still to try it before he pushes. */
  let tries = 0;
  let last: StoppedPhase | undefined;
  let result: MinigameResult | undefined;
  const happenings: Happening<StoppedPhase | 'holds' | 'lets go'>[] = [];
  let number = 0;
  const tell = (kind: StoppedPhase | 'holds' | 'lets go') => { happenings.push({ kind, number: ++number, at: seconds }); if (happenings.length > 40) happenings.shift(); };
  const between = (least: number, most: number) => least + (most - least) * rng();
  function to(next: StoppedPhase) {
    [phase, since] = [next, 0];
    lasts = next === 'looks' || next === 'smells' ? between(LEAST, MOST) : next === 'heaves' ? HEAVES[round][Math.min(1, times++)] : TAKES[next];
    if (next === 'lays down') hasLaid = true;
    if (next === 'it goes') hasLaid = false;
    tell(next);
  }
  /** What the wheel is stopped by, or that nothing stops it. */
  const stop = (by: 'jammed' | 'missing' | undefined) => {
    if (by === undefined) { if (run.faultOf(wheel)) run.mend(wheel); } else if (run.faultOf(wheel) !== by) run.fail(wheel, by);
  };
  /** Two or three of the three, never the one he ended with last time first; one is enough, once he has been round it before. */
  function plans(): StoppedPhase[] {
    const all = [...TRIES].map((one) => ({ one, by: one === last ? 2 : rng() })).sort((a, b) => a.by - b.by).map(({ one }) => one);
    const own = all.slice(0, times === 0 ? 2 : 1 + Math.floor(rng() * 3));
    last = own.at(-1);
    return own;
  }
  const isIn = () => phase === 'winds' || phase === 'wonders';
  const isDown = () => phase === 'whips' || phase === 'runs' || phase === 'lands' || phase === 'dizzy' || phase === 'over';

  halfWay(run);
  stop(undefined);
  run.pace = WINDS;

  return {
    get phase() { return phase; },
    get through() { return lasts === 0 ? 0 : Math.min(1, since / lasts); },
    get isHeld() { return isHeld; },
    get hasLaid() { return hasLaid; },
    get share() { return share(); },
    get mistakes() { return mistakes; },
    get seconds() { return seconds; },
    happenings,
    get result() { return result; },
    tick(step, asked) {
      if (phase === 'over') return;
      seconds += step;
      since += step;
      if (!asked.isHeld) isFresh = true;
      const was = isHeld;
      isHeld = asked.isHeld && isFresh && !isDown();
      if (isHeld !== was && !isDown()) tell(isHeld ? 'holds' : 'lets go');

      if (phase === 'whips') { run.pace = WHIPS; stop(undefined); if (since >= lasts) to('runs'); return; }
      if (phase === 'runs') {
        run.pace = Math.min(AWAY, FROM + GAINS * since);
        if (share() >= 1) { run.pace = 1; to('lands'); }
        return;
      }
      if (phase === 'lands') { if (since >= lasts) { stop('missing'); to('dizzy'); } return; }
      if (phase === 'dizzy') {
        if (since < lasts) return;
        to('over');
        result = judge({ seconds, par: PAR, noises: 0, mistakes, clean: mistakes === 0 ? 1 : 0 });
        return;
      }
      if (isIn()) {
        // He only treads on, if it goes again before he is out of it.
        stop(isHeld ? 'jammed' : undefined);
        run.pace = WINDS;
        stood = isHeld ? stood + step : 0;
        if (!isHeld) { if (phase === 'wonders') to('winds'); return; }
        if (phase === 'winds' && stood >= STANDS + SLOWER * Math.min(3, mistakes)) to('wonders');
        else if (phase === 'wonders' && since >= lasts) to('gets out');
        return;
      }
      if (phase === 'heaves' && !isHeld) return to('whips');
      // With nobody in it, its catch holds it: it only gives a turn, for him to see.
      stop(isHeld ? 'jammed' : 'missing');
      if (!isHeld && phase !== 'it goes') {
        if (phase !== 'gives up') mistakes++;
        return to('it goes');
      }
      if (since < lasts) return;
      if (phase === 'it goes') { stood = 0; to('winds'); }
      else if (phase === 'gets out') { left = plans(); to(left.shift()!); }
      else if (phase === 'lays down') { tries = Math.floor(rng() * (TRIES_FIRST[round] + 1)); to('climbs in'); }
      else if (phase === 'climbs in' || phase === 'spits') to(tries-- > 0 ? 'tries' : 'heaves');
      else if (phase === 'tries') to('spits');
      else if (phase === 'heaves') to('gives up');
      else if (phase === 'gives up') { hasLaid = false; to('gets out'); }
      else to(left.shift() ?? 'lays down');
    },
  };
}
