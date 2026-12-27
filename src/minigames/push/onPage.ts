// Dog's push as the page plays it: the run on its floor, turned into the dog's body, a camera high over the near end that
// sees all of it, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { createRng } from '../../rng';
import type { Minigame, Playing, Spot } from '../minigame';
import type { Round } from '../frame';
import { PUSH } from './measures';
import { hangersOf, pushFloorIn, squareAt, type PushFloor } from './place';
import { AHEAD, makePuzzle, type Way } from './puzzle';
import { startPush, type PushRun } from './run';
import { createPushEars } from './sounds';
import { createPushView, type PushView } from './view';
import { leftOf, resultWords, saysNow, taskOf } from './words';

/** How far the dog leans into a push, in radians. */
const LEAN = 0.35;

/** The world's yaw for a way on the floor. */
const yawOf = (floor: PushFloor, way: Way) => {
  const [c, r] = AHEAD[way];
  return Math.atan2(-(floor.right.x * c + floor.away.x * r), -(floor.right.z * c + floor.away.z * r));
};

export function pushing(floor: PushFloor, run: PushRun): Playing & { run: PushRun; floor: PushFloor } {
  let view: PushView | undefined;
  const ears = createPushEars(run);
  const spot = (): Spot => {
    const { moving, state, facing } = run;
    const from = squareAt(floor, moving ? moving.from.dog : state.dog);
    const to = squareAt(floor, moving ? moving.to.dog : state.dog);
    const k = moving ? Math.min(1, moving.done) : 0;
    return { x: from.x + (to.x - from.x) * k, y: from.y, z: from.z + (to.z - from.z) * k, yaw: yawOf(floor, facing) };
  };
  return {
    round: run.round,
    who: 'dachshund',
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { moving, holding } = run;
      const isDone = run.took < run.time;
      const isWorking = moving && moving.what !== 'walk';
      return {
        ...spot(), standing: true, vy: 0,
        // Leaning into a push with the whole body, and back from a pull, until there are clips of its own.
        doing: isDone ? { feels: 'delighted' as const, play: 'preen' }
          : isWorking ? { feels: 'straining' as const, play: 'creep', flies: { left: 0, up: moving.what === 'push' ? -LEAN : LEAN * 0.8 } }
          : holding ? { feels: 'straining' as const, isCarrying: true, flies: { left: 0, up: LEAN * 0.4 } } : {},
      };
    },
    camera: () => floor.camera,
    get says() {
      const now = saysNow(run);
      const left = leftOf(run);
      return { task: taskOf(run), ...(left && { left }), ...(now && { now }) };
    },
    intro: 'This lot needs shifting. Over to you, Dog.',
    get button() {
      if (run.holding) return 'Let go';
      return 'Take hold';
    },
    get actions() {
      return [
        { name: 'again', label: 'Again', key: 'KeyR' },
        { name: 'undo', label: 'Undo', key: 'KeyU', isOff: !run.canUndo },
      ];
    },
    act(name) {
      if (name === 'again') run.beginAgain();
      if (name === 'undo') run.undo();
    },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another room',
    counts: { clean: ['in the fewest pushes and pulls', 'in the fewest pushes and pulls'], mistakes: ['begun again once', 'times begun again'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords({ ...run.result, isHelped: run.help !== undefined }, run); },
    get ends() { return spot(); },
    others: [],
    heard: ears,
    draw(stage) { (view ??= createPushView(stage, floor, run)).draw(run); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run, floor,
  };
}

/**
 * The puzzle a floor has for a round and a seed: as hard as the round asks, or as near to it as a smaller floor allows,
 * by asking for a little less at a time.
 */
export function puzzleOn(floor: PushFloor, round: Round, seed: number) {
  const { crates, best } = PUSH[round];
  const rng = createRng((seed * 4451 + round * 131) ^ 0x2f1);
  for (let less = 0; less <= best[0] - 3; less += 2) {
    const puzzle = makePuzzle(floor.open, floor.width, floor.height, floor.entry, less > best[0] / 2 ? Math.min(crates, 2) : crates, [best[0] - less, best[1] - less], rng, 6);
    if (puzzle) return puzzle;
  }
  return undefined;
}

export const push: Minigame = {
  name: 'push',
  label: 'The push',
  begin(castle: OpenCastle, round, seed, room) {
    const floor = pushFloorIn(castle.dressed.storeys, castle.dressed.workRooms, castle.level, round, seed, room, hangersOf(castle.dressed.lamps));
    const puzzle = floor && puzzleOn(floor, round, seed);
    return floor && puzzle && pushing(floor, startPush(puzzle, round, PUSH[round].par));
  },
};
