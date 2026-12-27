// Dog's push as the page plays it: the run on its floor, turned into the dog's body, a camera that rises from behind the
// dog's shoulder to high over the floor as the room's lid comes off, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { createRng } from '../../rng';
import type { Minigame, Playing, Spot } from '../minigame';
import type { Round } from '../frame';
import { PUSH, SQUARE } from './measures';
import { pushFloorIn, squareAt, type PushFloor } from './place';
import { AHEAD, makePuzzle, type Way } from './puzzle';
import { PROUD, startPush, type PushRun } from './run';
import type { View } from '../../player/walk';
import { detoursOf, playGreedily } from './greedy';
import { createPushEars } from './sounds';
import { createPushView, type PushView } from './view';
import { leftOf, resultWords, saysNow, taskOf } from './words';

/** So long after the last try at a crate that won't go, the dog still leans on it, in seconds. */
const LEANS = 0.7;
/**
 * How long the camera takes to rise as the lid comes off, at the start, and to come down again at the end, in seconds:
 * the solved floor is seen for the rest of the time the dog stands proud.
 */
const RISE = 1.2;
const DOWN = 0.9;
/** With a grille, the camera comes down to see it in so long, while it goes up. */
const TO_GRILLE = 1;
/** The lid comes off over the first share of the camera's way up, and goes on again over the last share of its way down. */
const LID_SHARE = 0.6;

/** Smoothly from 0 to 1. */
const ease = (k: number) => {
  const t = Math.min(1, Math.max(0, k));
  return t * t * (3 - 2 * t);
};
/** Where a view looks at the floor, and how far off that is. */
const lookedAt = (view: View, floorY: number) => {
  const ahead = { x: -Math.sin(view.yaw) * Math.cos(view.pitch), y: Math.sin(view.pitch), z: -Math.cos(view.yaw) * Math.cos(view.pitch) };
  const far = Math.max(0.3, (floorY - view.y) / Math.min(-0.05, ahead.y));
  return { x: view.x + ahead.x * far, z: view.z + ahead.z * far, far };
};
/**
 * Between two views as a crane moves: what is looked at goes evenly across the floor, the camera turns evenly, and its
 * distance and how narrowly it sees go up or down by the same share in each moment, so that it neither leaps nor lingers.
 */
export const between = (from: View, to: View, k: number, floorY: number): View => {
  const [a, b] = [lookedAt(from, floorY), lookedAt(to, floorY)];
  const turn = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
  const [yaw, pitch] = [from.yaw + turn * k, from.pitch + (to.pitch - from.pitch) * k];
  const far = a.far * (b.far / a.far) ** k;
  const zoom = (from.zoom ?? 1) * ((to.zoom ?? 1) / (from.zoom ?? 1)) ** k;
  const [x, z] = [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
  return {
    x: x + Math.sin(yaw) * Math.cos(pitch) * far, y: floorY - Math.sin(pitch) * far, z: z + Math.cos(yaw) * Math.cos(pitch) * far,
    yaw, pitch, zoom, sightFrom: to.sightFrom ?? from.sightFrom,
  };
};

/** The world's yaw for a way on the floor. */
const yawOf = (floor: PushFloor, way: Way) => {
  const [c, r] = AHEAD[way];
  return Math.atan2(-(floor.right.x * c + floor.away.x * r), -(floor.right.z * c + floor.away.z * r));
};

export function pushing(floor: PushFloor, run: PushRun): Playing & { run: PushRun; floor: PushFloor } {
  let view: PushView | undefined;
  /** How far up the camera is, 0 low behind the dog and 1 high over the floor; and how far the lid is off, a little ahead of it. */
  let [lift, off] = [0, 0];
  const ears = createPushEars(run, floor.grille !== undefined);
  const { sightFrom } = floor.camera;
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
      // Still pushing at one that won't go: it is told again every 0.6 s for as long as the stick holds into it.
      const last = run.happenings.at(-1);
      const isLeaning = !moving && last?.kind === 'blocked' && run.time - last.at < LEANS;
      return {
        ...spot(), standing: true, vy: 0,
        // Dog's own movements (#190): shoulder to it, teeth on it, leaning on one that won't go, and proud at the end. An
        // animal without one goes on as if it were not asked.
        doing: isDone ? { feels: 'delighted' as const, play: 'proud' }
          : isWorking ? { feels: 'straining' as const, play: moving.what === 'push' ? 'push' : 'pull' }
          : isLeaning ? { feels: 'straining' as const, play: 'lean on it' }
          : holding ? { feels: 'straining' as const, isCarrying: true } : {},
      };
    },
    camera() {
      const done = run.took < run.time ? run.time - run.took : 0;
      const seen = floor.grille?.seen;
      // With a grille, down at once as the last crate lands, to see it go up; without, the floor is looked at a while first.
      lift = done > 0 ? 1 - ease(seen ? done / TO_GRILLE : (done - (PROUD - DOWN)) / DOWN) : ease(run.time / RISE);
      // The lid is off before the camera is up, and on again only once it is down: none of the room is ever across the picture.
      // Coming down to a grille it goes further, from over the room to in it, so the lid stays off longer.
      off = ease(lift / (done > 0 && seen ? LID_SHARE / 2.5 : LID_SHARE));
      // Down at the end to facing the grille, or to behind the dog where it is now, as it came in.
      // Over the dog's shoulder where it stands, if the grille can be seen from there; or from the best place on the floor.
      const low = done > 0 && seen ? floor.grille?.over?.[run.state.dog] ?? seen : done > 0 ? (() => {
        const { x, z } = spot();
        const [dx, dz] = [floor.close.x - floor.origin.x - floor.right.x * floor.entry * SQUARE, floor.close.z - floor.origin.z - floor.right.z * floor.entry * SQUARE];
        return { ...floor.close, x: x + dx, z: z + dz };
      })() : floor.close;
      return lift >= 1 ? floor.camera : between({ ...low, sightFrom }, floor.camera, lift, floor.origin.y);
    },
    get says() {
      const now = saysNow(run, floor.grille !== undefined);
      const left = leftOf(run);
      return { task: taskOf(run, floor.grille !== undefined), ...(left && { left }), ...(now && { now }) };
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
    get leaves() {
      if (!run.result) return undefined;
      const { state, puzzle: { board } } = run;
      return {
        room: floor.room,
        crates: state.crates.map((crate) => squareAt(floor, crate)),
        plates: board.plates.map((plate) => ({ at: squareAt(floor, plate), held: state.crates.includes(plate) })),
        ...(floor.grille && { fact: 'grille up' as const }),
      };
    },
    others: [],
    heard: ears,
    draw(stage) { (view ??= createPushView(stage, floor, run)).draw(run, off); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run, floor,
  };
}

/** How a round's puzzle is made to need thought: barrels laid in it, and a greedy player given three times the par to finish. */
export const thinkingFor = (round: Round) => ({ most: PUSH[round].par * 3, stones: PUSH[round].stones, layouts: PUSH[round].layouts, detoursOf, play: playGreedily });

/**
 * The puzzle a floor has for a round and a seed: as hard as the round asks, or as near to it as a smaller floor allows,
 * by asking for a little less at a time.
 */
export function puzzleOn(floor: PushFloor, round: Round, seed: number) {
  const { crates, best } = PUSH[round];
  const rng = createRng((seed * 4451 + round * 131) ^ 0x2f1);
  for (let less = 0; less <= best[0] - 3; less += 2) {
    const puzzle = makePuzzle(floor.open, floor.width, floor.height, floor.entry, less > best[0] / 2 ? Math.min(crates, 2) : crates, [best[0] - less, best[1] - less], rng, 6, thinkingFor(round));
    if (puzzle) return puzzle;
  }
  return undefined;
}

export const push: Minigame = {
  name: 'push',
  label: 'The push',
  begin(castle: OpenCastle, round, seed, room, ask) {
    const floor = pushFloorIn(castle.dressed.storeys, castle.dressed.workRooms, castle.level, round, seed, room, ask?.kind === 'plate' ? ask.grille : undefined);
    const puzzle = floor && puzzleOn(floor, round, seed);
    return floor && puzzle && pushing(floor, startPush(puzzle, round, PUSH[round].par));
  },
};
