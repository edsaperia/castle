// The pipes as the page plays them (docs/MINIGAMES.md, *The pipes*): the run on the castle's own wall, whose pieces turn there
// and whose water is the castle's; an eye that goes from behind Mouse to straight before it, and then out to the fountain.
import type { OpenCastle } from '../../castle/createCastle';
import { layPipes, turnBack, type PipeWall } from '../../castle/machines/pipeWall';
import { metres } from '../../scale';
import type { Round } from '../frame';
import { ease, evenly } from '../crane';
import type { Minigame, Playing, Seen } from '../minigame';
import { ENDS } from './measures';
import { startPipes, type PipesRun } from './pipes';
import { findPipesPlace, onPanel, onSquares, type PipesPlace } from './place';
import { createPipesEars } from './sounds';
import { createPipesView, type PipesView } from './view';
import { INTRO, resultWords, saysNow, TASK } from './words';

const [WAITS, COMES_IN] = [0.5, 0.8];

/** The pipes there as they are laid, running to the fountain as she comes to them. */
export function turning(place: PipesPlace, wall: PipeWall = turnBack(place.part)): Playing & { run: PipesRun; place: PipesPlace } {
  const { part, stand, close, behind, fountain } = place;
  const run = startPipes(wall.course, (on) => onSquares(place, on));
  const ears = createPipesEars(run, (square) => onPanel(part, square, metres(0.2)));
  let view: PipesView | undefined;
  let waited = 0;
  const comesIn = WAITS + COMES_IN;

  function camera(): Seen {
    if (fountain && run.since !== undefined && run.since > ENDS.looks) return { ...fountain, distance: 10 };
    const k = ease((waited - WAITS) / COMES_IN);
    return { ...evenly(behind, close, k), zoom: 1 + ((close.zoom ?? 1) - 1) * k, isWide: true, ...(k > 0.3 && { distance: 0 }) };
  }
  return {
    round: run.course.round,
    who: 'mouse',
    isByTouch: true,
    tick(seconds, asked) {
      if (waited < comesIn) waited += seconds;
      else run.tick(seconds, asked);
      // Those that are played, whatever has been put on the wall since: a heist that begins anew puts back the castle's own.
      Object.assign(wall, { course: run.course, turns: [...run.turns], shown: [...run.shown], filled: run.filled });
    },
    get body() { return { ...stand, standing: true, vy: 0, doing: run.since !== undefined ? { play: 'it gives', feels: 'delighted' as const } : { play: 'at a lock', feels: 'sly' as const } }; },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : saysNow(run);
      return { task: TASK, ...(now && { now }) };
    },
    intro: INTRO,
    button: 'Turn',
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Other pipes',
    counts: { clean: ['every pipe right first time', 'every pipe right first time'], mistakes: ['one shown', 'shown'] },
    get isSettled() { return run.since !== undefined; },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run); },
    ends: stand,
    get leaves() { return run.result && { room: place.room, crates: [], plates: [], fact: 'fountain dry' as const }; },
    others: [],
    heard: ears,
    draw(stage) { (view ??= createPipesView(stage, place)).draw(run); },
    dispose() { view?.dispose(); view = undefined; },
    run, place,
  };
}

/** A place found beforehand, on Mouse's way. */
export interface LaidPipes { readonly place: PipesPlace }

export const pipes: Minigame = {
  name: 'pipes',
  label: 'The pipes',
  begin(castle: OpenCastle, round: Round, seed: number, room) {
    const search = findPipesPlace(castle, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && turning(value, layPipes(value.part, round, seed));
    }
  },
  beginLaid: (_, laid) => turning((laid as LaidPipes).place),
};
