// The clockwork as the page plays it: the run on works laid out on a bench in a real room, an eye that goes from behind
// Mouse's shoulder to over them and back, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { heightOf, type Carrier } from '../../castle/carriers';
import { callLift } from '../../castle/machines/lift';
import { CLOCK_BENCH, mendTrain, takeApart, trainOf } from '../../castle/machines/clockTrain';
import type { Part } from '../../machines/machine';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { benchPlaceIn, onBench, type BenchPlace } from '../bench';
import { ease, evenly } from '../crane';
import type { Minigame, Playing, Seen } from '../minigame';
import { gateIn, type Gate } from '../gate';
import { startCogs, type CogsRun } from './cogs';
import { BENCH, GOES, LIFTS, MIDDLE, RUNS, UNIT } from './measures';
import { createCogsEars } from './sounds';
import { createCogsView, type CogsView } from './view';
import { INTRO, INTRO_FOR_CLOCK, INTRO_FOR_GRILLE, INTRO_FOR_LIFT, resultWords, saysNow, taskOf } from './words';
import { layWorks, type Works } from './works';

const [WAITS, COMES_IN, GOES_BACK] = [0.5, 0.8, 0.9];

export const cogsPlaceIn = (castle: Pick<OpenCastle, 'dressed' | 'level'>, seed: number, room?: string): BenchPlace | undefined => benchPlaceIn(castle, BENCH, seed, room);

/** The castle's own clock, whose train it is. */
export interface OnClock { readonly dressed: object; readonly part: Part; readonly lift?: DrivenLift }
export interface DrivenLift { readonly carrier: Carrier; readonly from: { readonly x: number; readonly y: number; readonly z: number } }
/** What is laid for a heist. */
export interface LaidCogs { readonly place: BenchPlace; readonly works: Works; readonly gate?: Gate; /** The part of the castle's clock that it is, if that is where it is. */ readonly part?: Part; /** The lift that it drives, and where that is seen from as it goes. */ readonly lift?: DrivenLift }

/** So far up the picture looks as the clock goes: along its shaft, past the weight and the pendulum. */
const UP = 0.62;

/** `gate` is the grille that it lifts, if there is one; `clock` is where it is no bench, but the castle's clock. */
export function starting(place: BenchPlace, works: Works, gate?: Gate, clock?: OnClock): Playing & { run: CogsRun; place: BenchPlace; gate?: Gate } {
  const { at, over, behind, stand } = place;
  const bench = clock ? CLOCK_BENCH : BENCH;
  const top = { x: at.x, y: at.y + bench.top, z: at.z };
  const up: View = { ...behind, pitch: UP };
  /** The lift, as it goes down. */
  const atLift = ({ carrier, from }: DrivenLift): View => {
    const { at: foot } = carrier;
    const [dx, dy, dz] = [foot.x - from.x, heightOf(carrier) + metres(0.7) - from.y, foot.z - from.z];
    return { ...from, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  };
  if (clock) {
    takeApart(clock.part);
    trainOf(clock.part).isPlayed = true;
  }
  const run = startCogs(works, (on) => {
    const own = onBench(place, bench, on);
    return own && { x: own.x / UNIT + MIDDLE.x, y: own.y / UNIT + MIDDLE.y };
  }, gate ? 'grille' : clock ? 'clock' : 'bell');
  const ears = createCogsEars(run, top);
  let isGoing = false;
  let view: CogsView | undefined;
  let waited = 0;
  const waits = gate ? LIFTS.first : WAITS;
  const comesIn = waits + COMES_IN;

  function camera(): Seen {
    if (gate) {
      // From the grille to the works, and to the grille again as it goes up.
      const k = run.since === undefined ? ease((waited - waits) / COMES_IN) : 1 - ease((run.since - LIFTS.goes) / LIFTS.comes);
      return { ...evenly(gate.seen, over, k), ...(k > 0.35 && { distance: 0 }) };
    }
    if (clock && run.since !== undefined) {
      // Up from the works along the shaft, to where its bells are.
      const k = ease((run.since - GOES.looks) / GOES.comes);
      return { ...evenly(over, clock.lift ? atLift(clock.lift) : up, k), ...(k < 0.65 && { distance: 0 }) };
    }
    const back = run.since === undefined ? 0 : ease((run.since - (RUNS.over - GOES_BACK)) / GOES_BACK);
    const k = Math.min(ease((waited - WAITS) / COMES_IN), 1 - back);
    // From part of the way in, the eye is where Mouse's own head is.
    return { ...evenly(behind, over, k, top), ...(k > 0.2 && { distance: 0 }) };
  }
  return {
    round: works.round,
    who: 'mouse',
    isByTouch: true,
    tick(seconds, asked) {
      if (waited < comesIn) waited += seconds;
      else run.tick(seconds, asked);
      if (clock && !isGoing && run.happenings.some(({ kind }) => kind === 'goes')) {
        isGoing = true;
        if (clock.lift) callLift(clock.dressed);
        mendTrain(clock.dressed, clock.part, run.placed, run.fixed[0], GOES.strikes);
      }
    },
    get body() {
      return { ...stand, standing: true, vy: 0, doing: run.since !== undefined ? { play: 'it gives', feels: 'delighted' as const } : { play: 'at a lock', feels: 'sly' as const } };
    },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : saysNow(run, clock?.lift !== undefined);
      return { task: taskOf(works), ...(now && { now }) };
    },
    intro: gate ? INTRO_FOR_GRILLE : clock?.lift ? INTRO_FOR_LIFT : clock ? INTRO_FOR_CLOCK : INTRO,
    button: 'Take',
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another clock',
    counts: { clean: ['every cog right first time', 'every cog right first time'], mistakes: ['one shown', 'shown'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result); },
    // Turned to the grille that has gone up: the way on.
    ends: gate ? { ...stand, yaw: Math.atan2(stand.x - gate.at.x, stand.z - gate.at.z) } : stand,
    ...(gate && { shuts: gate.shuts }),
    get leaves() { return run.result && { room: place.room, crates: [], plates: [], fact: gate ? 'grille up' as const : 'clock runs' as const }; },
    others: [],
    heard: ears,
    draw(stage, seconds) { (view ??= createCogsView(stage, place, run, gate, clock && bench.top)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
      if (clock) trainOf(clock.part).isPlayed = false;
    },
    run, place, ...(gate && { gate }),
  };
}

export const cogs: Minigame = {
  name: 'cogs',
  label: 'The clockwork',
  begin(castle, round, seed, room) {
    const place = cogsPlaceIn(castle, seed, room);
    return place && starting(place, layWorks(round, seed), gateIn(castle, place));
  },
  beginLaid({ dressed }, laid) {
    const { place, works, gate, part, lift } = laid as LaidCogs;
    return starting(place, works, gate, part && { dressed, part, lift });
  },
  stand(laid) {
    const { part } = laid as LaidCogs;
    if (part) takeApart(part);
    return undefined;
  },
};
