// The clockwork as the page plays it: the run on works laid out on a bench in a real room, an eye that goes from behind
// Mouse's shoulder to over them and back, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { benchPlaceIn, onBench, type BenchPlace } from '../bench';
import { ease, evenly } from '../crane';
import type { Minigame, Playing, Seen } from '../minigame';
import { gateIn, type Gate } from '../gate';
import { startCogs, type CogsRun } from './cogs';
import { BENCH, HIGH, LIFTS, MIDDLE, RUNS, UNIT } from './measures';
import { createCogsEars } from './sounds';
import { createCogsView, type CogsView } from './view';
import { INTRO, INTRO_FOR_GRILLE, resultWords, saysNow, taskOf } from './words';
import { layWorks, type Works } from './works';

const [WAITS, COMES_IN, GOES_BACK] = [0.5, 0.8, 0.9];

export const cogsPlaceIn = (castle: Pick<OpenCastle, 'dressed' | 'level'>, seed: number, room?: string): BenchPlace | undefined => benchPlaceIn(castle, BENCH, seed, room);

/** `gate` is the grille that it lifts, if there is one. */
export function starting(place: BenchPlace, works: Works, gate?: Gate): Playing & { run: CogsRun; place: BenchPlace; gate?: Gate } {
  const { at, over, behind, stand } = place;
  const run = startCogs(works, (on) => {
    const own = onBench(place, BENCH, on);
    return own && { x: own.x / UNIT + MIDDLE.x, y: own.y / UNIT + MIDDLE.y };
  }, gate !== undefined);
  const ears = createCogsEars(run, { x: at.x, y: at.y + HIGH, z: at.z });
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
    const back = run.since === undefined ? 0 : ease((run.since - (RUNS.over - GOES_BACK)) / GOES_BACK);
    const k = Math.min(ease((waited - WAITS) / COMES_IN), 1 - back);
    // From part of the way in, the eye is where Mouse's own head is.
    return { ...evenly(behind, over, k, { x: at.x, y: at.y + HIGH, z: at.z }), ...(k > 0.2 && { distance: 0 }) };
  }
  return {
    round: works.round,
    who: 'mouse',
    isByTouch: true,
    tick(seconds, asked) {
      if (waited < comesIn) waited += seconds;
      else run.tick(seconds, asked);
    },
    get body() {
      return { ...stand, standing: true, vy: 0, doing: run.since !== undefined ? { play: 'it gives', feels: 'delighted' as const } : { play: 'at a lock', feels: 'sly' as const } };
    },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : saysNow(run);
      return { task: taskOf(works), ...(now && { now }) };
    },
    intro: gate ? INTRO_FOR_GRILLE : INTRO,
    button: 'Take',
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another clock',
    counts: { clean: ['every cog right first time', 'every cog right first time'], mistakes: ['one shown', 'shown'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result); },
    ends: stand,
    ...(gate && { shuts: gate.shuts }),
    get leaves() { return run.result && { room: place.room, crates: [], plates: [], fact: gate ? 'grille up' as const : 'clock runs' as const }; },
    others: [],
    heard: ears,
    draw(stage, seconds) { (view ??= createCogsView(stage, place, run, gate)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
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
  beginLaid(_, laid) {
    const { place, works, gate } = laid as { place: BenchPlace; works: Works; gate?: Gate };
    return starting(place, works, gate);
  },
};
