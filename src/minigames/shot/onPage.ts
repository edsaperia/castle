// The shot as the page plays it: the run in its room, turned into a body with a raised bow, a camera over its shoulder,
// and words.
import type { OpenCastle } from '../../castle/createCastle';
import { metres } from '../../scale';
import type { Minigame, Playing } from '../minigame';
import { SHOT, WIND } from './measures';
import { rangeIn, type Range } from './place';
import { startShot, type ShotRun } from './shot';
import { createShotEars } from './sounds';
import { createShotView, type ShotView } from './view';
import { resultWords, saysNow, taskOf } from './words';

/** A sack is let fall no further than this, as it is drawn. */
const LOWEST_FLOOR = metres(12);

function play({ level }: OpenCastle, range: Range): Playing & { run: ShotRun } {
  const run = startShot(range, level);
  const { feet } = range;
  let view: ShotView | undefined;
  const ears = createShotEars(run, ({ x, y, z }) => level.surfaceBelow(x, z, y, y - LOWEST_FLOOR) ?? feet.y);
  const loosedAt = () => run.happenings.filter(({ kind }) => kind === 'loosed').at(-1)?.at ?? -1;
  return {
    round: range.round,
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { yaw, pitch, time } = run;
      return { ...feet, yaw, standing: true, vy: 0, doing: { aim: { yaw, pitch }, ...(time - loosedAt() < 0.1 && { shot: true }) } };
    },
    camera: () => ({ ...run.camera, yaw: run.yaw, pitch: run.pitch }),
    get says() {
      const now = saysNow(run);
      return { task: taskOf(range, run.hitAt), left: run.bolts === 1 ? 'one bolt' : run.bolts ? `${run.bolts} bolts` : 'no bolts', ...(now && { now }) };
    },
    intro: range.marks.some(({ kind }) => kind === 'lantern') ? 'Too much light in here. So Fox puts it out.' : 'Fox has brought the crossbow.',
    isPointed: true,
    get button() { return run.winding > 0 ? 'Winding' : run.steady <= 0.2 ? 'Hold' : SHOT[range.round].shows && !run.isOn ? 'Aim' : 'Let go'; },
    get meter() { return run.breath; },
    meterName: 'Breath',
    get aim() { return { steady: run.steady, isOn: run.isOn, ready: 1 - run.winding / WIND }; },
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another place',
    counts: { clean: ['one dead centre', 'dead centre'], mistakes: ['one bolt wasted', 'bolts wasted'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.hitAt.filter((one) => one === undefined).length, range.marks.length); },
    ends: { ...feet, yaw: range.yaw },
    others: [],
    heard: ears,
    draw(stage, seconds) { (view ??= createShotView(stage, run)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const shot: Minigame = {
  name: 'shot',
  label: 'The shot',
  begin(castle, round, seed, room) {
    const range = rangeIn(castle.dressed.storeys, castle.level, round, seed, room);
    return range && play(castle, range);
  },
};
