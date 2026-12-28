// The long shot put together as the page plays it (#276, docs/LONG_SHOT.md): the lock's run on the crossbow's puzzle,
// laid out on clear floor (on the roof, once a heist asks for it there), an eye that comes from behind Mouse's shoulder to
// straight over the lute and back, Fox who comes to put the umbrella in, and words. `?minigame=fit&crossbow` plays it.
import type { OpenCastle } from '../../../castle/createCastle';
import { metres } from '../../../scale';
import { benchPlaceIn, type Bench, type BenchPlace } from '../../bench';
import { ease, evenly } from '../../crane';
import type { MinigameResult, Round } from '../../frame';
import type { Playing, Seen } from '../../minigame';
import { crossbowPuzzle } from './puzzle';
import { createCrossbowView, metresPerHand, type CrossbowView } from './view';
import { startFit, type FitRun } from '../fit';
import { EYE, FIT, LOOKS, TELLS_WRONG } from '../measures';
import { createFitEars } from '../sounds';

/**
 * All of it lies on the roof, and Mouse stands back from the lute's middle, out of the picture. The picture is some
 * 5 m by 2.5 m of floor, so as much of it as can be is clear: 1.8 m round its middle, or where no room has that, 1.2 m,
 * or in a castle of small rooms 0.8 m, with the room's things at the picture's edges.
 */
export const BENCH: Bench = { clear: metres(1.8), top: 0, stands: metres(1.5), eye: { far: metres(2.2), tip: 0, beyond: 0 } };
const LESS_CLEAR = metres(1.2);
export const LEAST_CLEAR = metres(0.8);
/** Fox comes in from beside Mouse to behind the neck, so far back from the lute's middle, to put the umbrella in. */
const FOX = { from: metres(1.6), to: metres(1.05), aside: metres(0.45) } as const;
/** What has just happened is said for so long, in seconds. */
const SAID_FOR = 1.8;

export const INTRO = 'And Mouse puts it together.';
export const TASK = 'The skis, the line and the bottle, each into its strap.';

export function crossbowSaysNow(run: FitRun): string | undefined {
  const { happenings, time, homes, puzzle: { pieces } } = run;
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  const outcome = happenings.filter(({ kind }) => kind !== 'over its place' && kind !== 'taken').at(-1);
  const latest = (kind: string) => outcome?.kind === kind && time - outcome.at < SAID_FOR;
  if (has('bolt')) return 'And Fox puts in the bolt.';
  if (has('full')) return 'Bow, string and spyglass.';
  if (latest('helped')) return 'That one found its own strap.';
  if (latest('nearly')) return `Nearly. A little ${run.nearly}.`;
  if (latest('slips')) return 'It doesn’t go there.';
  if (!has('turned')) return run.paws.isByKeys ? 'R turns a piece. Space takes it, and lets it go.' : 'Tap a piece to turn it. Drag it into its strap.';
  if (time - (happenings.at(-1)?.at ?? 0) > TELLS_WRONG && run.isSpoilt) return 'Something’s in the wrong place. Take it out again.';
  if (homes === pieces.length - 1) return 'One more.';
  return undefined;
}

export function crossbowResultWords({ mistakes, clean }: MinigameResult, pieces: number): string {
  if (mistakes > 0) return mistakes > pieces / 2 ? 'Together, in the end.' : 'Together, with a little help.';
  if (clean === pieces) return 'Together, and every piece right first time.';
  return 'Together, and nobody the wiser.';
}

export function puttingTogether(place: BenchPlace, round: Round, seed: number): Playing & { run: FitRun; place: BenchPlace } {
  const run = startFit(crossbowPuzzle(seed));
  const { at, stand, behind, away, right } = place;
  const ears = createFitEars(run, at);
  let view: CrossbowView | undefined;
  let waited = 0;
  const comesIn = LOOKS.waits + LOOKS.comesIn;

  /** Straight over the lute, as far up as the picture asks: the lock's own eye, laid on its back. */
  const over = () => ({ x: at.x, y: at.y + metres(metresPerHand(run) * EYE * run.back), z: at.z, yaw: stand.yaw, pitch: 0.001 - Math.PI / 2 });
  function camera(): Seen {
    // It stays over the crossbow, whole, until the lock's door would be half open, so that it is seen with the bolt in.
    const k = Math.min(ease((waited - LOOKS.waits) / LOOKS.comesIn), 1 - ease((run.door - 0.5) * 2));
    return { ...evenly(behind, over(), k, at), ...(k > 0.4 && { distance: 0 }) };
  }
  const foxAt = () => {
    const k = ease(run.bolt * 2);
    const back = FOX.from + (FOX.to - FOX.from) * k;
    const aside = FOX.aside * (1 - k);
    return { x: at.x - away.x * back + right.x * aside, y: at.y, z: at.z - away.z * back + right.z * aside, yaw: stand.yaw };
  };

  return {
    round,
    who: 'mouse',
    isByTouch: true,
    tick(seconds, asked) {
      if (waited < comesIn) waited += seconds;
      else run.tick(seconds, asked);
    },
    get body() {
      const isFull = run.took < run.time;
      return { ...stand, standing: true, vy: 0, doing: isFull ? { play: 'it gives', feels: 'delighted' as const } : { play: 'at a lock', feels: 'sly' as const } };
    },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : crossbowSaysNow(run);
      const left = run.puzzle.pieces.length - run.homes;
      return { task: TASK, left: left === 0 ? 'whole' : left === 1 ? 'one piece left' : `${left} pieces left`, ...(now && { now }) };
    },
    intro: INTRO,
    button: 'Take',
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another place',
    counts: { clean: ['one piece right first time', 'pieces right first time'], mistakes: ['one found its own strap', 'found their own straps'] },
    get result() { return run.result; },
    get verdict() { return run.result && crossbowResultWords(run.result, run.puzzle.pieces.length); },
    ends: stand,
    others: [],
    get friends() { return [{ who: 'fox', at: foxAt(), doing: run.bolt > 0 && run.bolt < 1 ? { play: 'take', tableAt: 0.6, feels: 'sly' as const } : { feels: 'alert' as const } }]; },
    heard: ears,
    draw(stage) { (view ??= createCrossbowView(stage, { at, yaw: stand.yaw }, run)).draw(run); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
    place,
  };
}

/** Begins it on clear floor somewhere in the castle, for `?minigame=fit&crossbow`; it is the same for every round. */
export function crossbowIn(castle: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number, room?: string): Playing | undefined {
  const place = [BENCH.clear, LESS_CLEAR, LEAST_CLEAR].reduce<BenchPlace | undefined>((found, clear) => found ?? benchPlaceIn(castle, { ...BENCH, clear }, seed, room), undefined);
  return place && puttingTogether(place, round, seed);
}

/** The par it is played to: the lock's round 2, whatever the heist's round. */
export const CROSSBOW_PAR = FIT[2].par;
