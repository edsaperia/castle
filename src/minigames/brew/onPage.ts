// The recipe as the page plays it: the run on a bench in a real room, an eye that goes from behind
// Mouse's shoulder to over it and back, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { benchPlaceIn, onBench, type BenchPlace } from '../bench';
import { ease, evenly } from '../crane';
import type { Round } from '../frame';
import type { Minigame, Playing, Seen } from '../minigame';
import { startBrew, type BrewRun } from './brew';
import { BENCH, DONE, HIGH, MIDDLE, UNIT } from './measures';
import { createBrewEars } from './sounds';
import { createBrewView, type BrewView } from './view';
import { INTRO, resultWords, saysNow, taskOf } from './words';

const [WAITS, COMES_IN, GOES_BACK] = [0.5, 0.8, 0.9];

export const brewPlaceIn = (castle: Pick<OpenCastle, 'dressed' | 'level'>, seed: number, room?: string): BenchPlace | undefined => benchPlaceIn(castle, BENCH, seed, room);

export function brewing(place: BenchPlace, round: Round, seed: number): Playing & { run: BrewRun; place: BenchPlace } {
  const { at, over, behind, stand } = place;
  const run = startBrew(round, seed, (on) => {
    const own = onBench(place, BENCH, on);
    return own && { x: own.x / UNIT + MIDDLE.x, y: own.y / UNIT + MIDDLE.y };
  });
  const ears = createBrewEars(run, { x: at.x, y: at.y + HIGH, z: at.z });
  let view: BrewView | undefined;
  let waited = 0;
  const comesIn = WAITS + COMES_IN;

  function camera(): Seen {
    const back = run.since === undefined ? 0 : ease((run.since - (DONE.over - GOES_BACK)) / GOES_BACK);
    const k = Math.min(ease((waited - WAITS) / COMES_IN), 1 - back);
    // From part of the way in, the eye is where Mouse's own head is.
    return { ...evenly(behind, over, k, { x: at.x, y: at.y + HIGH, z: at.z }), ...(k > 0.2 && { distance: 0 }) };
  }
  return {
    round,
    who: 'mouse',
    isByTouch: true,
    tick(seconds, asked) {
      if (waited < comesIn) waited += seconds;
      else run.tick(seconds, asked);
    },
    get body() {
      return { ...stand, standing: true, vy: 0, doing: run.since !== undefined ? { play: 'sit', seat: 0, feels: 'delighted' as const } : { play: 'at a lock', feels: 'sly' as const } };
    },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : saysNow(run);
      return { task: taskOf(round), ...(run.tries.length > 0 && { left: run.tries.length === 1 ? 'one try' : `${run.tries.length} tries` }), ...(now && { now }) };
    },
    intro: INTRO,
    button: 'Take',
    // It is turning, and there is nothing more to do, nor to leave.
    get isDone() { return run.since !== undefined; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another recipe',
    counts: { clean: ['one try', 'tries'], mistakes: ['one given away', 'given away'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result); },
    ends: stand,
    get leaves() { return run.result && { room: place.room, crates: [], plates: [], fact: 'potion made' as const }; },
    others: [],
    heard: ears,
    draw(stage, seconds) { (view ??= createBrewView(stage, place, run)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run, place,
  };
}

export const brew: Minigame = {
  name: 'brew',
  label: 'The recipe',
  begin(castle, round, seed, room) {
    const place = brewPlaceIn(castle, seed, room);
    return place && brewing(place, round, seed);
  },
  beginLaid(_, laid) {
    const { place, round, seed } = laid as { place: BenchPlace; round: Round; seed: number };
    return brewing(place, round, seed);
  },
};
