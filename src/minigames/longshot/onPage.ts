// The long shot as the page plays it: Fox at the great crossbow on the battlements, the picture at the shoulder, then at
// the spyglass, and then with the bolt.
import { metres } from '../../scale';
import type { Minigame, Playing } from '../minigame';
import { startLongShot, type LongRun } from './longshot';
import { findRange, type Range } from './place';
import { beginLaid } from './laid';
import { longShotSceneIn } from './scene';
import { createLongShotEars } from './sounds';
import { createLongShotView, type LongShotView } from './view';
import { resultWords, saysNow, TASK } from './words';

/** `leaves`: a hit leaves the line as a rope of the castle's, which is drawn as one, so once it is taut it is not drawn here too. */
export function play(range: Range, leaves = false): Playing & { run: LongRun } {
  const run = startLongShot(range);
  let view: LongShotView | undefined;
  const { feet } = range;
  return {
    round: range.round,
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { yaw, pitch, flown } = run;
      // Behind the bow, its end at the shoulder.
      return { x: feet.x + Math.sin(yaw) * metres(0.55), y: feet.y, z: feet.z + Math.cos(yaw) * metres(0.55), yaw, standing: true, vy: 0, doing: { aim: { yaw, pitch }, ...(flown && flown.gone < 0.03 && { shot: true }) } };
    },
    camera() {
      const away = Math.max(run.glass, run.flown ? 1 : 0);
      return { ...run.camera, body: Math.max(0, 1 - away * 3) };
    },
    isCutTo: true,
    get says() {
      const now = saysNow(run);
      return { task: TASK, left: 'one bolt', ...(now && { now }) };
    },
    intro: 'One bolt. One was all we could carry.',
    get button() { return run.flown ? 'Away' : run.glass > 0.7 ? 'Let go' : 'Hold'; },
    get meter() { return run.flown ? undefined : run.breath; },
    meterName: 'Breath',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another roof',
    counts: { clean: ['by a whisker', 'by a whisker'], mistakes: ['missed', 'missed'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.flown?.isHit ?? false, run.flown !== undefined); },
    ends: { ...feet, yaw: run.yaw },
    others: [],
    heard: createLongShotEars(run),
    draw(stage, seconds) { (view ??= createLongShotView(stage, range, leaves)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const longshot: Minigame = {
  name: 'longshot',
  label: 'The long shot',
  begin(castle, round, seed, room) {
    // On a roof over a river, the whole scene: put together, shot, and the rope across. Elsewhere, the shot alone, from
    // the battlements at a post beyond the castle.
    const scene = room === undefined ? longShotSceneIn(castle, round, seed) : undefined;
    if (scene) return scene;
    const search = findRange(castle.dressed.storeys, castle.level, round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && play(value);
    }
  },
  // Looked up as it begins, for `laid.ts` plays this file's own `play`.
  beginLaid: (castle, laid) => beginLaid(castle, laid),
};
